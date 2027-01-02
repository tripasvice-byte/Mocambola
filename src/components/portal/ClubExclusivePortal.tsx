import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Film,
  Globe,
  History,
  Home,
  MapPin,
  Newspaper,
  Plane,
  Play,
  ShieldAlert,
  Trophy,
  User,
  Users,
  Video,
  X,
} from 'lucide-react';
import { AFRICAN_COUNTRIES, AFRICAN_PAST_CHAMPIONS } from '../../data/africanClubsData';
import { useMocambola } from '../../store/MocambolaContext';
import { Club, Match, MediaItem, NewsArticle, Player, PlayerPosition, StandingRow } from '../../types';
import { canEditClubLineup, computeStandings } from '../../utils/football';
import { isInstitutionalRole } from '../../utils/auth';
import {
  getClubVerification,
  getCoachVerification,
  getPlayerRegistrationStatus,
  getVerificationStatus,
  VERIFICATION_META,
} from '../../utils/dataVerification';
import { ClubCrest } from '../shared/ClubCrest';
import {
  assignSquadToFormation,
  FieldPitchLineup,
  getDefaultFormationForClub,
  getRealPositionBadge,
  loadSavedClubLineup,
} from '../shared/FieldPitchLineup';
import { EditorialVisual } from '../shared/EditorialVisual';
import { MediaDetailModal, NewsDetailModal } from '../shared/DetailModals';
import { PersonProfileModal, ProfilePersonPayload } from '../shared/PersonProfileModal';
import { ClubAboutCard } from './ClubAboutCard';
import { ClubGeneralStatus } from './ClubGeneralStatus';
import { buildClubTheme } from '../../utils/clubTheme';
import { computePlayerDisciplineSummary } from '../../utils/disciplineEngine';

export type ClubTabId =
  | 'visao'
  | 'calendario'
  | 'resultados'
  | 'plantel'
  | 'estatisticas'
  | 'noticias'
  | 'historia';

const FOLLOWED_STORAGE_KEY = 'mocambola_followed_clubs_v1';

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function hasWholeToken(haystack: string, needle: string, caseSensitive = false): boolean {
  const clean = needle.trim();
  if (!clean) return false;
  const flags = caseSensitive ? 'u' : 'iu';
  const re = new RegExp(
    `(^|[^\\p{L}\\p{N}])${escapeRegExp(clean)}(?=$|[^\\p{L}\\p{N}])`,
    flags
  );
  return re.test(haystack);
}

function extractCoreClubName(name: string, allowStripWomenSuffix: boolean): string {
  let cleaned = name
    .replace(/^(Clube Desportivo|Grupo Desportivo|Associação|CD|AD|FC|SC)\s+/i, '')
    .replace(/\s+(FC|SC)$/i, '')
    .trim();
  if (allowStripWomenSuffix) {
    cleaned = cleaned.replace(/\s+(Feminino|Fem\.?)$/i, '').trim();
  }
  return cleaned;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16),
      g: parseInt(clean.slice(2, 4), 16),
      b: parseInt(clean.slice(4, 6), 16),
    };
  }
  return null;
}

function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = [rgb.r, rgb.g, rgb.b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getAccessibleClubColors(primaryColor: string, secondaryColor: string) {
  const pLum = getRelativeLuminance(primaryColor);
  const sLum = getRelativeLuminance(secondaryColor);

  // Use primaryColor for solid pill background unless it is nearly white
  let badgeBg = primaryColor || '#111318';
  if (pLum > 0.85) {
    badgeBg = sLum < 0.75 ? secondaryColor : '#111318';
  }
  const badgeBgLum = getRelativeLuminance(badgeBg);
  const badgeText = badgeBgLum > 0.45 ? '#111318' : '#FFFFFF';
  const accentTint = pLum > 0.85 ? (sLum < 0.75 ? secondaryColor : '#111318') : primaryColor;
  return { badgeBg, badgeText, accentTint };
}

interface VenueStats {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: ('V' | 'E' | 'D')[];
}

function summarizeMatchesForClub(matches: Match[], clubId: string): VenueStats {
  const finished = matches
    .filter((m) => m.status === 'terminado' && (m.homeClubId === clubId || m.awayClubId === clubId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.round - b.round);

  let won = 0;
  let drawn = 0;
  let lost = 0;
  let goalsFor = 0;
  let goalsAgainst = 0;
  const form: ('V' | 'E' | 'D')[] = [];

  for (const m of finished) {
    const isHome = m.homeClubId === clubId;
    const gf = isHome ? m.homeScore : m.awayScore;
    const ga = isHome ? m.awayScore : m.homeScore;
    goalsFor += gf;
    goalsAgainst += ga;
    if (gf > ga) {
      won += 1;
      form.push('V');
    } else if (gf === ga) {
      drawn += 1;
      form.push('E');
    } else {
      lost += 1;
      form.push('D');
    }
  }

  return {
    played: finished.length,
    won,
    drawn,
    lost,
    goalsFor,
    goalsAgainst,
    goalDiff: goalsFor - goalsAgainst,
    points: won * 3 + drawn,
    form,
  };
}

interface ClubExclusivePortalProps {
  club: Club;
  activeTab: ClubTabId;
  onChangeTab: (tab: ClubTabId) => void;
  onBack: () => void;
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: Player) => void;
  onSelectMatch: (match: Match) => void;
  onOpenStandings: (competitionId: string) => void;
  onSelectNews?: (article: NewsArticle) => void;
  onSelectMedia?: (item: MediaItem) => void;
}

export const ClubExclusivePortal: React.FC<ClubExclusivePortalProps> = ({
  club,
  activeTab,
  onChangeTab,
  onBack,
  onSelectClub,
  onSelectPlayer,
  onSelectMatch,
  onOpenStandings,
  onSelectNews,
  onSelectMedia,
}) => {
  const {
    state,
    activeUser,
    publicUser,
    isStaffSession,
    savePlayer,
    updateClubTeamPhoto,
    t,
    tDate,
    tShortDate,
    tStatus,
    tNewsCat,
    tMediaType,
    tCat,
    tComp,
    tNews,
    tMedia,
    tDynamic,
    getClub,
    getStadium,
    getCompetition,
  } = useMocambola();

  const [selectedNews, setSelectedNews] = useState<NewsArticle | null>(null);
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [selectedPerson, setSelectedPerson] = useState<ProfilePersonPayload | null>(null);
  const [teamPhotoModalOpen, setTeamPhotoModalOpen] = useState(false);
  const [photoDraftUrl, setPhotoDraftUrl] = useState(club.teamPhotoUrl || '');
  const [photoDraftCaption, setPhotoDraftCaption] = useState(club.teamPhotoCaption || '');
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [regStatusFilter, setRegStatusFilter] = useState<NonNullable<Player['registrationStatus']>>('plantel_atual');
  const [newsFilterMode, setNewsFilterMode] = useState<'all' | 'news' | 'videos'>('all');

  const canManageTeamPhoto =
    isInstitutionalRole(activeUser.role) &&
    (activeUser.role !== 'Administrador do Clube' || activeUser.clubId === club.id);

  const signedInStaff = isStaffSession ? publicUser || activeUser : null;
  const canEditLineup = canEditClubLineup(signedInStaff, club.id);

  useEffect(() => {
    setPhotoDraftUrl(club.teamPhotoUrl || '');
    setPhotoDraftCaption(club.teamPhotoCaption || '');
    setPhotoError(null);
    setRegStatusFilter('plantel_atual');
  }, [club.id, club.teamPhotoUrl, club.teamPhotoCaption]);

  const handleOpenNews = (article: NewsArticle) => {
    if (onSelectNews) {
      onSelectNews(article);
    } else {
      setSelectedNews(article);
    }
  };

  const handleOpenMedia = (item: MediaItem) => {
    if (onSelectMedia) {
      onSelectMedia(item);
    } else {
      setSelectedMedia(item);
    }
  };

  const [calendarScope, setCalendarScope] = useState<'all' | 'national' | 'caf'>('all');
  const [venueFilter, setVenueFilter] = useState<'all' | 'casa' | 'fora'>('all');
  const [seasonFilter, setSeasonFilter] = useState<string>('all');
  const [isFilterUpdating, setIsFilterUpdating] = useState(false);
  const filterRequestSeqRef = React.useRef(0);
  const [followedIds, setFollowedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(FOLLOWED_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(FOLLOWED_STORAGE_KEY, JSON.stringify(followedIds));
    } catch {
      // ignore
    }
  }, [followedIds]);

  // Reset scope filters cleanly when switching clubs
  useEffect(() => {
    filterRequestSeqRef.current += 1;
    setCalendarScope('all');
    setVenueFilter('all');
    setSeasonFilter('all');
    setIsFilterUpdating(false);
  }, [club.id]);

  const applyFilterChange = (updater: () => void) => {
    const seq = ++filterRequestSeqRef.current;
    setIsFilterUpdating(true);
    updater();
    window.requestAnimationFrame(() => {
      if (filterRequestSeqRef.current === seq) {
        setIsFilterUpdating(false);
      }
    });
  };

  const isFollowed = followedIds.includes(club.id);
  const toggleFollow = () => {
    setFollowedIds((prev) =>
      prev.includes(club.id) ? prev.filter((id) => id !== club.id) : [...prev, club.id]
    );
  };

  const countryFlagMap = useMemo(
    () => new Map(AFRICAN_COUNTRIES.map((c) => [c.name, c.flag])),
    []
  );
  const flag = club.country ? countryFlagMap.get(club.country) || '🌍' : '🇲🇿';
  const stadium = getStadium(club.stadiumId);
  const coach = useMemo(
    () => state.coaches.find((co) => co.clubId === club.id),
    [state.coaches, club.id]
  );
  const squad = useMemo(
    () => state.players.filter((p) => p.clubId === club.id).sort((a, b) => a.number - b.number),
    [state.players, club.id]
  );

  const [selectedFormation, setSelectedFormation] = useState<string>(() => {
    return loadSavedClubLineup(club.id)?.formationId || getDefaultFormationForClub(club.id, squad);
  });
  const [lineFilter, setLineFilter] = useState<'ALL' | PlayerPosition>('ALL');
  const [groupByBand, setGroupByBand] = useState<boolean>(true);
  const squadDetailsRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSelectedFormation(loadSavedClubLineup(club.id)?.formationId || getDefaultFormationForClub(club.id, squad));
    setLineFilter('ALL');
  }, [club.id]);

  const formationLayout = useMemo(
    () => assignSquadToFormation(squad, selectedFormation, loadSavedClubLineup(club.id)?.slotPlayerIds),
    [squad, selectedFormation, club.id]
  );

  const clubStaff = useMemo(
    () => (state.clubStaff || []).filter((st) => st.clubId === club.id),
    [state.clubStaff, club.id]
  );

  const squadCountsByReg = useMemo(() => {
    const counts: Record<NonNullable<Player['registrationStatus']>, number> = {
      plantel_atual: 0,
      epoca_anterior: 0,
      transferido: 0,
      sem_vinculo: 0,
    };
    for (const p of squad) {
      counts[getPlayerRegistrationStatus(p)] += 1;
    }
    return counts;
  }, [squad]);

  const activeRegSquad = useMemo(
    () => squad.filter((p) => getPlayerRegistrationStatus(p) === regStatusFilter),
    [squad, regStatusFilter]
  );

  const filteredSquad = useMemo(() => {
    if (lineFilter === 'ALL') return activeRegSquad;
    return activeRegSquad.filter((p) => p.position === lineFilter);
  }, [activeRegSquad, lineFilter]);

  const { badgeBg, badgeText, accentTint } = useMemo(
    () => getAccessibleClubColors(club.primaryColor, club.secondaryColor),
    [club.primaryColor, club.secondaryColor]
  );

  const clubTheme = useMemo(
    () => buildClubTheme(club.primaryColor, club.secondaryColor),
    [club.primaryColor, club.secondaryColor]
  );

  const suspendedSquadCount = useMemo(
    () => squad.filter((p) => computePlayerDisciplineSummary(state, p).isSuspended).length,
    [squad, state]
  );

  // Competitions this club belongs to
  const clubCompetitions = useMemo(
    () => state.competitions.filter((comp) => comp.clubIds.includes(club.id)).map((c) => tComp(c)),
    [state.competitions, club.id, tComp]
  );

  // Choose primary league competition (prefer Nacional / Feminino / Provincial over CAF if both exist)
  const primaryLeagueComp = useMemo(() => {
    return (
      clubCompetitions.find((c) => c.category === 'nacional') ||
      clubCompetitions.find((c) => c.category === 'feminino') ||
      clubCompetitions.find((c) => c.category === 'provincial') ||
      clubCompetitions.find((c) => c.category === 'africano') ||
      clubCompetitions[0]
    );
  }, [clubCompetitions]);

  // All club matches strictly from state
  const allClubMatches = useMemo(() => {
    return state.matches
      .filter((m) => m.homeClubId === club.id || m.awayClubId === club.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [state.matches, club.id]);

  const availableSeasons = useMemo(() => {
    const set = new Set<string>();
    for (const c of clubCompetitions) {
      if (c.season) set.add(c.season);
    }
    for (const m of allClubMatches) {
      const comp = getCompetition(m.competitionId);
      if (comp?.season) set.add(comp.season);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [clubCompetitions, allClubMatches, getCompetition]);

  const seasonClubMatches = useMemo(() => {
    if (seasonFilter === 'all') return allClubMatches;
    return allClubMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      return comp?.season === seasonFilter;
    });
  }, [allClubMatches, seasonFilter, getCompetition]);

  const nationalMatches = useMemo(() => {
    return seasonClubMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      return comp?.category !== 'africano';
    });
  }, [seasonClubMatches, getCompetition]);

  const cafMatches = useMemo(() => {
    return seasonClubMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      return comp?.category === 'africano';
    });
  }, [seasonClubMatches, getCompetition]);

  // Standings table for primary competition
  const primaryStandings: StandingRow[] = useMemo(() => {
    if (!primaryLeagueComp) return [];
    if (primaryLeagueComp.category === 'africano') {
      // Group stage calculation for CAF so group standings remain accurate
      const groupMatches = state.matches.filter(
        (m) =>
          m.competitionId === primaryLeagueComp.id &&
          !m.roundLabel?.includes('Preliminar') &&
          !m.roundLabel?.includes('Quartos') &&
          !m.roundLabel?.includes('Meias') &&
          !m.roundLabel?.includes('Final')
      );
      return computeStandings(primaryLeagueComp, groupMatches, state.clubs, 'geral');
    }
    return computeStandings(primaryLeagueComp, state.matches, state.clubs, 'geral');
  }, [primaryLeagueComp, state.matches, state.clubs]);

  const clubStandingRow = primaryStandings.find((r) => r.clubId === club.id);

  // Overall, Home, Away stats strictly computed from club matches
  const primaryCompMatches = useMemo(
    () =>
      primaryLeagueComp
        ? allClubMatches.filter((m) => m.competitionId === primaryLeagueComp.id)
        : allClubMatches,
    [allClubMatches, primaryLeagueComp]
  );
  const overallStats = useMemo(() => {
    const base = primaryCompMatches.length > 0 ? primaryCompMatches : allClubMatches;
    return summarizeMatchesForClub(base, club.id);
  }, [primaryCompMatches, allClubMatches, club.id]);

  const nationalStats = useMemo(
    () => summarizeMatchesForClub(nationalMatches, club.id),
    [nationalMatches, club.id]
  );
  const cafStats = useMemo(
    () => summarizeMatchesForClub(cafMatches, club.id),
    [cafMatches, club.id]
  );

  const last5Matches = useMemo(() => {
    return [...allClubMatches]
      .filter((m) => m.status === 'terminado')
      .sort((a, b) => b.date.localeCompare(a.date) || b.round - a.round)
      .slice(0, 5);
  }, [allClubMatches]);

  const last5Codes = useMemo(() => {
    return [...last5Matches]
      .reverse()
      .map((m) => {
        const isHome = m.homeClubId === club.id;
        const gf = isHome ? m.homeScore : m.awayScore;
        const ga = isHome ? m.awayScore : m.homeScore;
        return gf > ga ? 'V' : gf === ga ? 'E' : 'D';
      });
  }, [last5Matches, club.id]);

  const nextMatch = useMemo(() => {
    return (
      allClubMatches.find((m) => m.status === 'em_direto') ||
      allClubMatches.find((m) => m.status === 'agendado')
    );
  }, [allClubMatches]);

  // Top 5 slice of standings (keeping selected club visible)
  const top5Standings = useMemo(() => {
    if (primaryStandings.length <= 5) return primaryStandings;
    const idx = primaryStandings.findIndex((r) => r.clubId === club.id);
    if (idx === -1 || idx < 5) return primaryStandings.slice(0, 5);
    return [...primaryStandings.slice(0, 4), primaryStandings[idx]];
  }, [primaryStandings, club.id]);

  // Club news matched strictly for the selected club from real state.news (zero cross-club/city leakage)
  const clubNews = useMemo(() => {
    const clubCompIds = new Set(clubCompetitions.map((c) => c.id));
    const coreName = extractCoreClubName(club.name, Boolean(club.isWomen));
    const isShortAcronym =
      club.shortName.length <= 4 && club.shortName === club.shortName.toUpperCase();

    return state.news
      .filter((n) => {
        if (n.status && n.status !== 'publicado') return false;
        if (n.clubId) return n.clubId === club.id;
        if (n.competitionId && !clubCompIds.has(n.competitionId)) return false;
        const hay = `${n.title}\n${n.summary}\n${n.content}`;
        if (hasWholeToken(hay, club.name)) return true;
        if (coreName.length >= 6 && hasWholeToken(hay, coreName)) return true;
        if (club.shortName.length >= 3) {
          if (isShortAcronym) {
            if (hasWholeToken(hay, club.shortName, true)) return true;
          } else if (hasWholeToken(hay, club.shortName)) {
            return true;
          }
        }
        return false;
      })
      .map((n) => tNews(n))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.news, club, clubCompetitions, tNews]);

  // Club videos & highlights matched strictly for the selected club from real state.media
  const clubVideos = useMemo(() => {
    const clubCompIds = new Set(clubCompetitions.map((c) => c.id));
    const coreName = extractCoreClubName(club.name, Boolean(club.isWomen));
    const isShortAcronym =
      club.shortName.length <= 4 && club.shortName === club.shortName.toUpperCase();

    return state.media
      .filter((m) => {
        if (m.status && m.status !== 'publicado') return false;
        if (m.type !== 'video' && m.type !== 'destaque') return false;
        if (m.clubId) return m.clubId === club.id;
        if (m.competitionId && !clubCompIds.has(m.competitionId)) return false;
        if (!club.isWomen && m.category.toLowerCase() === 'feminino') return false;
        const hay = `${m.title}\n${m.description}`;
        if (hasWholeToken(hay, club.name)) return true;
        if (coreName.length >= 6 && hasWholeToken(hay, coreName)) return true;
        if (club.shortName.length >= 3) {
          if (isShortAcronym) {
            if (hasWholeToken(hay, club.shortName, true)) return true;
          } else if (hasWholeToken(hay, club.shortName)) {
            return true;
          }
        }
        return false;
      })
      .map((m) => tMedia(m))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [state.media, club, clubCompetitions, tMedia]);

  // Filtered matches by competition scope only (within active season)
  const scopeOnlyMatches = useMemo(() => {
    return seasonClubMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      const isCaf = comp?.category === 'africano';
      if (calendarScope === 'national' && isCaf) return false;
      if (calendarScope === 'caf' && !isCaf) return false;
      return true;
    });
  }, [seasonClubMatches, calendarScope, getCompetition]);

  // Filtered matches by venue only (within active season) — used for dynamic competition button counts
  const venueOnlyMatches = useMemo(() => {
    return seasonClubMatches.filter((m) => {
      if (venueFilter === 'casa' && m.homeClubId !== club.id) return false;
      if (venueFilter === 'fora' && m.awayClubId !== club.id) return false;
      return true;
    });
  }, [seasonClubMatches, venueFilter, club.id]);

  // Combined Competition + Venue + Season matches
  const scopedMatches = useMemo(() => {
    return scopeOnlyMatches.filter((m) => {
      if (venueFilter === 'casa' && m.homeClubId !== club.id) return false;
      if (venueFilter === 'fora' && m.awayClubId !== club.id) return false;
      return true;
    });
  }, [scopeOnlyMatches, venueFilter, club.id]);

  // Dynamic match counts for Calendário & Estatísticas (reflecting current counterpart filter, no mixed criteria)
  const matchScopeCounts = useMemo(() => {
    let national = 0;
    let caf = 0;
    for (const m of venueOnlyMatches) {
      const comp = getCompetition(m.competitionId);
      if (comp?.category === 'africano') caf += 1;
      else national += 1;
    }
    return { all: venueOnlyMatches.length, national, caf };
  }, [venueOnlyMatches, getCompetition]);

  const matchVenueCounts = useMemo(() => {
    let casa = 0;
    let fora = 0;
    for (const m of scopeOnlyMatches) {
      if (m.homeClubId === club.id) casa += 1;
      else if (m.awayClubId === club.id) fora += 1;
    }
    return { all: scopeOnlyMatches.length, casa, fora };
  }, [scopeOnlyMatches, club.id]);

  // Group scoped schedule by round/stage label for Calendar tab
  const calendarByRound = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of scopedMatches) {
      const comp = getCompetition(m.competitionId);
      const locComp = comp ? tComp(comp) : undefined;
      const prefix = locComp?.category === 'africano' ? 'CAF' : locComp?.shortName || '';
      const roundName = m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`;
      const key = `${prefix} · ${roundName}`;
      const arr = map.get(key) || [];
      arr.push(m);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [scopedMatches, getCompetition, t, tComp, tDynamic]);

  // Played / live results matching active filters
  const finishedResults = useMemo(() => {
    return [...scopedMatches]
      .filter((m) => m.status === 'terminado' || m.status === 'em_direto')
      .sort((a, b) => b.date.localeCompare(a.date) || b.round - a.round);
  }, [scopedMatches]);

  // Accurate results-only counts for Resultados tab (always equals exact results matching filter)
  const resultScopeCounts = useMemo(() => {
    const playedInVenue = venueOnlyMatches.filter(
      (m) => m.status === 'terminado' || m.status === 'em_direto'
    );
    let national = 0;
    let caf = 0;
    for (const m of playedInVenue) {
      const comp = getCompetition(m.competitionId);
      if (comp?.category === 'africano') caf += 1;
      else national += 1;
    }
    return { all: playedInVenue.length, national, caf };
  }, [venueOnlyMatches, getCompetition]);

  const resultVenueCounts = useMemo(() => {
    const playedInScope = scopeOnlyMatches.filter(
      (m) => m.status === 'terminado' || m.status === 'em_direto'
    );
    let casa = 0;
    let fora = 0;
    for (const m of playedInScope) {
      if (m.homeClubId === club.id) casa += 1;
      else if (m.awayClubId === club.id) fora += 1;
    }
    return { all: playedInScope.length, casa, fora };
  }, [scopeOnlyMatches, club.id]);

  // Filtered competitions & stats for Estatísticas tab
  const filteredCompetitions = useMemo(() => {
    return clubCompetitions.filter((c) => {
      if (seasonFilter !== 'all' && c.season !== seasonFilter) return false;
      if (calendarScope === 'national' && c.category === 'africano') return false;
      if (calendarScope === 'caf' && c.category !== 'africano') return false;
      return true;
    });
  }, [clubCompetitions, seasonFilter, calendarScope]);

  const filteredStatsSummary = useMemo(
    () => summarizeMatchesForClub(scopedMatches, club.id),
    [scopedMatches, club.id]
  );

  const filteredHomeStats = useMemo(
    () =>
      summarizeMatchesForClub(
        scopeOnlyMatches.filter((m) => m.homeClubId === club.id),
        club.id
      ),
    [scopeOnlyMatches, club.id]
  );

  const filteredAwayStats = useMemo(
    () =>
      summarizeMatchesForClub(
        scopeOnlyMatches.filter((m) => m.awayClubId === club.id),
        club.id
      ),
    [scopeOnlyMatches, club.id]
  );

  const filteredStandingsComp = useMemo(() => {
    if (calendarScope === 'caf') {
      return filteredCompetitions.find((c) => c.category === 'africano');
    }
    if (calendarScope === 'national') {
      return (
        filteredCompetitions.find((c) => c.category === 'nacional') ||
        filteredCompetitions.find((c) => c.category === 'feminino') ||
        filteredCompetitions.find((c) => c.category === 'provincial') ||
        filteredCompetitions[0]
      );
    }
    return (
      filteredCompetitions.find((c) => c.id === primaryLeagueComp?.id) ||
      filteredCompetitions[0]
    );
  }, [filteredCompetitions, calendarScope, primaryLeagueComp]);

  const filteredStandingsRows = useMemo(() => {
    if (!filteredStandingsComp) return [];
    const compMatches = state.matches.filter((m) => {
      if (m.competitionId !== filteredStandingsComp.id) return false;
      if (venueFilter === 'casa') return m.homeClubId === club.id || m.awayClubId === club.id ? m.homeClubId === club.id : true;
      if (venueFilter === 'fora') return m.homeClubId === club.id || m.awayClubId === club.id ? m.awayClubId === club.id : true;
      return true;
    });
    const mode = venueFilter === 'casa' ? 'casa' : venueFilter === 'fora' ? 'fora' : 'geral';
    if (filteredStandingsComp.category === 'africano') {
      const groupMatches = compMatches.filter(
        (m) =>
          !m.roundLabel?.includes('Preliminar') &&
          !m.roundLabel?.includes('Quartos') &&
          !m.roundLabel?.includes('Meias') &&
          !m.roundLabel?.includes('Final')
      );
      return computeStandings(filteredStandingsComp, groupMatches, state.clubs, mode);
    }
    return computeStandings(filteredStandingsComp, state.matches, state.clubs, mode);
  }, [filteredStandingsComp, state.matches, state.clubs, venueFilter, club.id]);

  const cafHasNoRegisteredData = useMemo(
    () =>
      calendarScope === 'caf' &&
      cafMatches.length === 0 &&
      !clubCompetitions.some((c) => c.category === 'africano'),
    [calendarScope, cafMatches.length, clubCompetitions]
  );

  const hasNonDefaultFilters =
    calendarScope !== 'all' || venueFilter !== 'all' || seasonFilter !== 'all';

  const resetAllPortalFilters = () => {
    applyFilterChange(() => {
      setCalendarScope('all');
      setVenueFilter('all');
      setSeasonFilter('all');
    });
  };

  // Past CAF achievements for História tab
  const pastCafWins = useMemo(
    () => AFRICAN_PAST_CHAMPIONS.filter((c) => c.championId === club.id || c.runnerUpId === club.id),
    [club.id]
  );

  const overviewSchedulePreview = useMemo(() => {
    const finishedTail = allClubMatches.filter((m) => m.status === 'terminado').slice(-2);
    const upcomingHead = allClubMatches.filter((m) => m.status !== 'terminado').slice(0, 3);
    const combined = [...finishedTail, ...upcomingHead];
    return combined.length ? combined : allClubMatches.slice(0, 5);
  }, [allClubMatches]);

  const tabs: { id: ClubTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'visao', label: t('clubPortal.tabOverview'), icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'calendario', label: t('clubPortal.tabCalendar'), icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'resultados', label: t('clubPortal.tabResults'), icon: <CheckCircle2 className="w-3.5 h-3.5" /> },
    { id: 'plantel', label: t('clubPortal.tabSquad'), icon: <Users className="w-3.5 h-3.5" /> },
    { id: 'estatisticas', label: t('clubPortal.tabStats'), icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'noticias', label: t('clubPortal.tabNews'), icon: <Newspaper className="w-3.5 h-3.5" /> },
    { id: 'historia', label: t('clubPortal.tabHistory'), icon: <History className="w-3.5 h-3.5" /> },
  ];

  const statDisplay = clubStandingRow || overallStats;

  return (
    <div className="min-h-[80vh]">
      {/* CLUB IDENTITY BANNER HERO (Team / Family Photo / Starting XI) */}
      <section
        className={`relative overflow-hidden border-b border-white/10 ${
          club.teamPhotoUrl ? 'py-4 sm:py-5' : 'min-h-[220px] sm:min-h-[250px] flex items-end'
        }`}
        style={{
          background: `linear-gradient(125deg, #090C11 0%, #0F141D 48%, ${accentTint} 165%)`,
        }}
      >
        {/* Subtle ambient glow when official team photo is present, without overlapping the crisp photo */}
        {club.teamPhotoUrl && (
          <img
            src={club.teamPhotoUrl}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20 blur-xl scale-105 select-none"
          />
        )}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background: club.teamPhotoUrl
              ? `linear-gradient(110deg, rgba(9,12,17,0.90) 0%, rgba(9,12,17,0.72) 55%, rgba(9,12,17,0.82) 100%)`
              : `radial-gradient(circle at 82% 20%, ${accentTint} 0%, transparent 52%), radial-gradient(circle at 18% 85%, ${club.secondaryColor} 0%, transparent 45%)`,
          }}
        />
        <div className={`relative z-10 w-full px-4 sm:px-5 lg:px-6 text-white ${club.teamPhotoUrl ? '' : 'pt-5 pb-7'}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/90 hover:text-white bg-black/30 backdrop-blur-xs px-2.5 py-1 rounded transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" /> {t('clubs.backAll')}
            </button>

            <div className="flex flex-wrap items-center gap-2">
              {canManageTeamPhoto && (
                <button
                  type="button"
                  onClick={() => {
                    setPhotoDraftUrl(club.teamPhotoUrl || '');
                    setPhotoDraftCaption(club.teamPhotoCaption || '');
                    setPhotoError(null);
                    setTeamPhotoModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[2px] text-[11px] font-bold bg-black/55 hover:bg-black/80 border border-white/25 text-white transition-colors cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>{club.teamPhotoUrl ? t('clubPortal.changeTeamPhoto') : t('clubPortal.applyTeamPhoto')}</span>
                </button>
              )}
              {clubCompetitions.map((comp) => (
                <span
                  key={comp.id}
                  className="px-2.5 py-1 rounded-[2px] text-[11px] font-semibold bg-white/10 border border-white/15 text-white/90 whitespace-nowrap"
                >
                  {comp.category === 'africano' ? '🌍 ' : ''}
                  {comp.shortName} · {comp.season}
                </span>
              ))}
            </div>
          </div>

          <div
            className={
              club.teamPhotoUrl
                ? 'grid grid-cols-1 lg:grid-cols-[minmax(320px,1fr)_minmax(380px,540px)] xl:grid-cols-[minmax(340px,1fr)_minmax(420px,580px)] items-center gap-5 lg:gap-7'
                : 'block'
            }
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-5 min-w-0">
              <div className="shrink-0 p-2 rounded-[4px] bg-white/5 border border-white/15 w-fit">
                <ClubCrest
                  clubId={club.id}
                  logoUrl={club.logoUrl}
                  shortName={club.shortName}
                  primaryColor={club.primaryColor}
                  secondaryColor={club.secondaryColor}
                  shieldStyle={club.shieldStyle}
                  size={club.teamPhotoUrl ? 96 : 112}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display font-extrabold text-3xl sm:text-4xl lg:text-[40px] leading-[1.08] tracking-tight text-white">
                    {club.name}
                  </h1>
                  <CheckCircle2 className="w-5 h-5 text-sky-400 shrink-0" />
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 mt-2">
                  <span className="font-display font-bold text-lg text-white/85 tracking-wide">
                    {club.shortName}
                  </span>
                  <span className="text-xs text-white/75 flex items-center gap-1.5">
                    <span>{flag}</span>
                    <span>
                      {club.city}
                      {club.country && club.country !== 'Moçambique'
                        ? `, ${club.country}`
                        : `, Moçambique`}
                    </span>
                  </span>
                  {stadium && (
                    <span className="text-xs text-white/70 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {stadium.name}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 mt-3.5">
                  {primaryLeagueComp && (
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[2px] text-[11px] font-bold tracking-wide"
                      style={{ backgroundColor: badgeBg, color: badgeText }}
                    >
                      {primaryLeagueComp.name} | {t('comp.season')} {primaryLeagueComp.season}
                    </span>
                  )}
                  {club.titles > 0 && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-white/10 border border-white/15 text-amber-300 text-[11px] font-semibold tabular-nums">
                      <Trophy className="w-3 h-3" /> {club.titles} {t('clubs.nationalTitles')}
                    </span>
                  )}
                  {club.africanTitles ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] bg-white/10 border border-white/15 text-emerald-300 text-[11px] font-semibold tabular-nums">
                      <Globe className="w-3 h-3" /> {club.africanTitles} {t('clubs.cafTitles')}
                    </span>
                  ) : null}
                  {(() => {
                    const v = VERIFICATION_META[getClubVerification(club)];
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-[2px] border text-[10px] font-bold ${v.badgeClass}`}
                      >
                        {getClubVerification(club) === 'verificado' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <ShieldAlert className="w-3 h-3" />
                        )}
                        {t(`dataVer.${getClubVerification(club)}`)}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>

            {club.teamPhotoUrl ? (
              <div className="rounded-[4px] overflow-hidden border border-white/25 bg-[#090C11] shadow-2xl">
                <img
                  src={club.teamPhotoUrl}
                  alt={`Foto oficial da equipa — ${club.name}`}
                  decoding="sync"
                  fetchPriority="high"
                  className="w-full h-auto max-h-[340px] sm:max-h-[390px] object-contain mx-auto block select-none"
                />
                <div className="px-3 py-1.5 bg-black/80 border-t border-white/10 text-[10.5px] font-semibold text-white/95 text-center sm:text-right">
                  {club.teamPhotoCaption || `${t('clubPortal.teamPhotoDefaultCaption')} · ${club.shortName}`}
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-center justify-end">
                <span className="px-2.5 py-1 rounded bg-black/45 backdrop-blur-xs border border-white/15 text-[10px] font-semibold text-white/90">
                  {t('clubPortal.teamPhotoUnavailable')}
                </span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* PERMANENT CLUB TAB NAVIGATION BAR */}
      <div className="bg-white border-b sticky top-[50px] md:top-[92px] z-30" style={{ borderColor: clubTheme.cardBorder }}>
        <div className="w-full px-4 sm:px-5 lg:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((tabItem) => {
            const active = activeTab === tabItem.id;
            return (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => onChangeTab(tabItem.id)}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-[3px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'shadow-xs'
                    : 'text-[#374151] hover:bg-[#F5F6F8] hover:text-[#111318]'
                }`}
                style={
                  active
                    ? {
                        background: `linear-gradient(125deg, ${clubTheme.headerStart}, ${clubTheme.headerEnd})`,
                        color: clubTheme.headerText,
                      }
                    : undefined
                }
              >
                {tabItem.icon}
                <span>{tabItem.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* MAIN CLUB CONTENT */}
      <div className="w-full px-4 sm:px-5 lg:px-6 py-6">
        {/* ================= TAB 1: VISÃO GERAL (PERSONALIZED CLUB DOSSIER + BENTO) ================= */}
        {activeTab === 'visao' && (
          <div className="space-y-5">
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_310px] gap-5 items-start">
              {/* MAIN DOSSIER: PERSONALIZED "SOBRE O CLUBE" + 3 DIGITAL DOSSIER AREAS */}
              <ClubAboutCard
                club={club}
                flag={flag}
                stadium={stadium}
                coach={coach}
                clubStaff={clubStaff}
                squad={squad}
                clubCompetitions={clubCompetitions}
                entityName={state.entities.find((e) => e.id === club.entityId)?.name}
                pastCafWins={pastCafWins}
                isFollowed={isFollowed}
                onToggleFollow={toggleFollow}
                onOpenTab={(tab) => onChangeTab(tab)}
                onSelectPerson={(person) => setSelectedPerson(person)}
                onSelectPlayer={onSelectPlayer}
              />

              {/* RIGHT SIDEBAR: TOP 5 STANDINGS + LATEST CLUB NEWS (PERSONALIZED WITH CLUB LOGO COLORS) */}
              <aside className="space-y-4">
                {/* Top 5 Standings */}
                <div
                  className="bg-white border rounded-[3px] overflow-hidden shadow-xs"
                  style={{ borderColor: clubTheme.cardBorder }}
                >
                  <div
                    className="px-4 py-3 border-b"
                    style={{
                      background: `linear-gradient(125deg, ${clubTheme.headerStart} 0%, ${clubTheme.headerEnd} 100%)`,
                      color: clubTheme.headerText,
                      borderColor: clubTheme.rowBorder,
                    }}
                  >
                    <h3 className="font-display font-bold text-base">
                      {t('clubPortal.top5Standings')}
                    </h3>
                    {primaryLeagueComp && (
                      <p className="text-[11px] opacity-85">{primaryLeagueComp.name}</p>
                    )}
                  </div>

                  {top5Standings.length > 0 ? (
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr
                          className="text-[#475569] border-b"
                          style={{ backgroundColor: clubTheme.softSurface, borderColor: clubTheme.rowBorder }}
                        >
                          <th className="py-2 pl-3 pr-1 text-left">#</th>
                          <th className="py-2 px-1 text-left">{t('standings.club')}</th>
                          <th className="py-2 pl-1 pr-3 text-right">{t('standings.pts')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F5]">
                        {top5Standings.map((row) => {
                          const rowClub = getClub(row.clubId);
                          const isSelf = row.clubId === club.id;
                          return (
                            <tr
                              key={row.clubId}
                              onClick={() => onSelectClub(row.clubId)}
                              className={`cursor-pointer transition-colors ${
                                isSelf ? 'font-bold' : 'hover:bg-[#F8F9FA]'
                              }`}
                              style={
                                isSelf
                                  ? {
                                      backgroundColor: clubTheme.rowBg,
                                      boxShadow: `inset 3px 0 0 ${clubTheme.iconBg}`,
                                    }
                                  : undefined
                              }
                            >
                              <td
                                className="py-2 pl-3 pr-1 font-bold"
                                style={{ color: isSelf ? clubTheme.labelAccent : '#5A6270' }}
                              >
                                {row.position}
                              </td>
                              <td className="py-2 px-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  {rowClub && (
                                    <ClubCrest
                                      clubId={rowClub.id}
                                      logoUrl={rowClub.logoUrl}
                                      shortName={rowClub.shortName}
                                      primaryColor={rowClub.primaryColor}
                                      secondaryColor={rowClub.secondaryColor}
                                      shieldStyle={rowClub.shieldStyle}
                                      size={26}
                                    />
                                  )}
                                  <span className="truncate text-[#111318]">{row.shortName}</span>
                                </div>
                              </td>
                              <td
                                className="py-2 pl-1 pr-3 text-right font-extrabold"
                                style={{ color: isSelf ? clubTheme.labelAccent : '#111318' }}
                              >
                                {row.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  ) : (
                    <p className="p-4 text-xs text-[#5A6270] text-center">{t('home.noData')}</p>
                  )}

                  {primaryLeagueComp && (
                    <button
                      type="button"
                      onClick={() => onOpenStandings(primaryLeagueComp.id)}
                      className="w-full py-2.5 text-xs font-bold border-t hover:underline cursor-pointer transition-colors"
                      style={{
                        color: clubTheme.labelAccent,
                        backgroundColor: clubTheme.softSurface,
                        borderColor: clubTheme.rowBorder,
                      }}
                    >
                      {t('clubPortal.viewFullTable')}
                    </button>
                  )}
                </div>

                {/* Latest Club News */}
                <div
                  className="bg-white border rounded-[3px] overflow-hidden shadow-xs"
                  style={{ borderColor: clubTheme.cardBorder }}
                >
                  <div
                    className="px-4 py-3 border-b"
                    style={{
                      background: `linear-gradient(125deg, ${clubTheme.headerStart} 0%, ${clubTheme.headerEnd} 100%)`,
                      color: clubTheme.headerText,
                      borderColor: clubTheme.rowBorder,
                    }}
                  >
                    <h3 className="font-display font-bold text-base">
                      {t('clubPortal.latestClubNews')}
                    </h3>
                  </div>

                  <div className="divide-y divide-[#F1F3F5]">
                    {clubNews.slice(0, 4).map((article) => (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => handleOpenNews(article)}
                        className="w-full p-3.5 text-left hover:bg-[#F8F9FA] transition-colors cursor-pointer"
                      >
                        <span
                          className="text-[10px] font-bold"
                          style={{ color: clubTheme.labelAccent }}
                        >
                          {tNewsCat(article.category)} · {tDate(article.date)}
                        </span>
                        <p className="text-xs font-bold text-[#111318] leading-snug mt-0.5 line-clamp-2">
                          {article.title}
                        </p>
                      </button>
                    ))}
                    {clubNews.length === 0 && (
                      <p className="p-4 text-xs text-[#5A6270] text-center">
                        {t('clubPortal.noClubNews')}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onChangeTab('noticias')}
                    className="w-full py-2.5 text-xs font-bold border-t hover:underline cursor-pointer transition-colors"
                    style={{
                      color: clubTheme.labelAccent,
                      backgroundColor: clubTheme.softSurface,
                      borderColor: clubTheme.rowBorder,
                    }}
                  >
                    {t('clubPortal.viewAllNews')}
                  </button>
                </div>
              </aside>
            </div>

            {/* BELOW DOSSIER: GENERAL STATUS + STATS OVERVIEW + NEXT MATCH + LAST 5 + SCHEDULE PREVIEW */}
            <div className="min-w-0 space-y-5">
              <ClubGeneralStatus club={club} squad={squad} suspendedCount={suspendedSquadCount} />

              {/* Club Overview Stats Grid */}
              <div
                className="bg-white border rounded-[3px] p-4 shadow-xs"
                style={{ borderColor: clubTheme.cardBorder }}
              >
                <div
                  className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b"
                  style={{ borderColor: clubTheme.rowBorder }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-5 rounded-full shrink-0"
                      style={{ backgroundColor: clubTheme.iconBg }}
                    />
                    <h2 className="font-display font-bold text-lg text-[#111318]">
                      {t('clubPortal.overviewTitle')}
                    </h2>
                  </div>
                  {primaryLeagueComp && (
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: clubTheme.labelAccent }}
                    >
                      {primaryLeagueComp.name}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[150px_1fr] gap-3">
                  {/* Standing position box */}
                  <div
                    className="border rounded-[3px] p-3.5 flex flex-col items-center justify-center text-center"
                    style={{
                      backgroundColor: clubTheme.rowBg,
                      borderColor: clubTheme.rowBorder,
                    }}
                  >
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: clubTheme.labelAccent }}
                    >
                      {t('clubPortal.standing')}
                    </span>
                    <span
                      className="font-display font-extrabold text-4xl leading-tight mt-1 tabular-nums"
                      style={{ color: clubTheme.labelAccent }}
                    >
                      {clubStandingRow ? `${clubStandingRow.position}.º` : '—'}
                    </span>
                    <span className="text-[11px] text-[#5A6270] mt-1">
                      ({primaryLeagueComp?.shortName || tCat('nacional')})
                    </span>
                  </div>

                  {/* 4x2 Metrics Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 tabular-nums">
                    {[
                      { label: t('standings.played'), value: statDisplay.played, tone: 'text-[#111318]' },
                      { label: t('stats.victories'), value: statDisplay.won, tone: 'text-emerald-700' },
                      { label: t('standings.drawn'), value: statDisplay.drawn, tone: 'text-[#5A6270]' },
                      { label: t('standings.lost'), value: statDisplay.lost, tone: 'text-red-600' },
                      { label: t('stats.goalsFor'), value: statDisplay.goalsFor, tone: 'text-[#111318]' },
                      { label: t('stats.goalsAgainst'), value: statDisplay.goalsAgainst, tone: 'text-[#111318]' },
                      {
                        label: t('stats.goalDiff'),
                        value:
                          statDisplay.goalDiff > 0 ? `+${statDisplay.goalDiff}` : statDisplay.goalDiff,
                        tone: statDisplay.goalDiff >= 0 ? 'text-emerald-700' : 'text-red-600',
                      },
                      { label: t('common.points'), value: statDisplay.points, tone: 'text-[#111318]' },
                    ].map((kpi) => (
                      <div
                        key={kpi.label}
                        className="border rounded-[3px] px-2.5 py-2 text-center flex flex-col justify-center"
                        style={{
                          backgroundColor: clubTheme.softSurface,
                          borderColor: clubTheme.rowBorder,
                        }}
                      >
                        <span className="text-[10px] font-semibold text-[#5A6270] truncate">
                          {kpi.label}
                        </span>
                        <span className={`font-display font-extrabold text-xl mt-0.5 ${kpi.tone}`}>
                          {kpi.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Next Match + Last 5 Results Split */}
              <div className="grid grid-cols-1 md:grid-cols-[1.35fr_1fr] gap-4">
                {/* Next Match */}
                <div
                  className="bg-white border rounded-[3px] p-4 flex flex-col justify-between shadow-xs"
                  style={{ borderColor: clubTheme.cardBorder }}
                >
                  <div
                    className="flex items-center justify-between gap-2 pb-2 mb-3 border-b"
                    style={{ borderColor: clubTheme.rowBorder }}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-1.5 h-4 rounded-full shrink-0"
                        style={{ backgroundColor: clubTheme.iconBg }}
                      />
                      <h3 className="font-display font-bold text-base text-[#111318]">
                        {t('clubPortal.nextMatch')}
                      </h3>
                    </div>
                    {nextMatch && (
                      <span
                        className="text-[11px] font-bold"
                        style={{ color: clubTheme.labelAccent }}
                      >
                        {nextMatch.roundLabel
                          ? tDynamic(nextMatch.roundLabel)
                          : `${t('matches.round')} ${nextMatch.round}`}
                      </span>
                    )}
                  </div>

                  {nextMatch ? (
                    (() => {
                      const home = getClub(nextMatch.homeClubId);
                      const away = getClub(nextMatch.awayClubId);
                      const mStadium = getStadium(nextMatch.stadiumId);
                      const mComp = getCompetition(nextMatch.competitionId);
                      return (
                        <div className="space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6270]">
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="w-3.5 h-3.5" style={{ color: clubTheme.labelAccent }} />
                              {tDate(nextMatch.date)}, {nextMatch.time}
                            </span>
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: clubTheme.labelAccent }} />
                              <span className="truncate">{mStadium?.name || club.city}</span>
                            </span>
                          </div>

                          <div
                            className="flex items-center justify-between gap-2 py-2.5 rounded-[3px] px-3 border"
                            style={{
                              backgroundColor: clubTheme.softSurface,
                              borderColor: clubTheme.rowBorder,
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => home && onSelectClub(home.id)}
                              className="flex flex-col items-center text-center flex-1 min-w-0 hover:opacity-80 cursor-pointer"
                            >
                              {home && (
                                <ClubCrest
                                  clubId={home.id}
                                  logoUrl={home.logoUrl}
                                  shortName={home.shortName}
                                  primaryColor={home.primaryColor}
                                  secondaryColor={home.secondaryColor}
                                  shieldStyle={home.shieldStyle}
                                  size={48}
                                />
                              )}
                              <span className="text-xs font-bold text-[#111318] mt-1 truncate max-w-full">
                                {home?.shortName || nextMatch.homeClubId}
                              </span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onSelectMatch(nextMatch)}
                              className="px-3.5 py-1.5 rounded font-display font-bold text-sm transition-opacity hover:opacity-90 cursor-pointer shrink-0 tabular-nums shadow-xs"
                              style={
                                nextMatch.status === 'em_direto'
                                  ? { backgroundColor: '#FF4B44', color: '#FFFFFF' }
                                  : { backgroundColor: clubTheme.iconBg, color: clubTheme.iconText }
                              }
                            >
                              {nextMatch.status === 'em_direto'
                                ? `${nextMatch.homeScore} – ${nextMatch.awayScore}`
                                : 'VS'}
                            </button>

                            <button
                              type="button"
                              onClick={() => away && onSelectClub(away.id)}
                              className="flex flex-col items-center text-center flex-1 min-w-0 hover:opacity-80 cursor-pointer"
                            >
                              {away && (
                                <ClubCrest
                                  clubId={away.id}
                                  logoUrl={away.logoUrl}
                                  shortName={away.shortName}
                                  primaryColor={away.primaryColor}
                                  secondaryColor={away.secondaryColor}
                                  shieldStyle={away.shieldStyle}
                                  size={48}
                                />
                              )}
                              <span className="text-xs font-bold text-[#111318] mt-1 truncate max-w-full">
                                {away?.shortName || nextMatch.awayClubId}
                              </span>
                            </button>
                          </div>

                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-[#5A6270] font-medium">
                              {mComp?.shortName || ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => onSelectMatch(nextMatch)}
                              className="font-bold hover:underline cursor-pointer"
                              style={{ color: clubTheme.labelAccent }}
                            >
                              {t('home.viewPreview')} →
                            </button>
                          </div>
                        </div>
                      );
                    })()
                  ) : (
                    <p className="text-xs text-[#5A6270] py-6 text-center">
                      {t('clubs.noMatches')}
                    </p>
                  )}
                </div>

                {/* Last 5 Results */}
                <div
                  className="bg-white border rounded-[3px] p-4 flex flex-col justify-between shadow-xs"
                  style={{ borderColor: clubTheme.cardBorder }}
                >
                  <div
                    className="pb-2 mb-3 border-b flex items-center gap-2"
                    style={{ borderColor: clubTheme.rowBorder }}
                  >
                    <span
                      className="w-1.5 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: clubTheme.iconBg }}
                    />
                    <h3 className="font-display font-bold text-base text-[#111318]">
                      {t('clubPortal.last5')}
                    </h3>
                  </div>

                  {last5Codes.length > 0 ? (
                    <div className="space-y-3">
                      <div className="flex items-center justify-center gap-2 py-2">
                        {last5Codes.map((code, i) => (
                          <span
                            key={i}
                            className={`w-9 h-9 rounded-[3px] inline-flex items-center justify-center font-display font-extrabold text-sm text-white ${
                              code === 'V'
                                ? 'bg-emerald-600'
                                : code === 'E'
                                ? 'bg-[#6B7280]'
                                : 'bg-red-600'
                            }`}
                          >
                            {code === 'V'
                              ? t('standings.won')
                              : code === 'E'
                              ? t('standings.drawn')
                              : t('standings.lost')}
                          </span>
                        ))}
                      </div>
                      <div className="space-y-1 text-[11px] border-t pt-2" style={{ borderColor: clubTheme.rowBorder }}>
                        {last5Matches.slice(0, 3).map((m) => {
                          const isHome = m.homeClubId === club.id;
                          const opp = getClub(isHome ? m.awayClubId : m.homeClubId);
                          return (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() => onSelectMatch(m)}
                              className="w-full flex items-center justify-between py-0.5 text-left hover:underline cursor-pointer"
                            >
                              <span className="truncate text-[#374151]">
                                {isHome ? t('clubPortal.homeCondition') : t('clubPortal.awayCondition')} vs{' '}
                                <span className="font-semibold">{opp?.shortName}</span>
                              </span>
                              <span
                                className="font-bold tabular-nums shrink-0 ml-2"
                                style={{ color: clubTheme.labelAccent }}
                              >
                                {m.homeScore}–{m.awayScore}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-[#5A6270] py-6 text-center">
                      {t('clubs.noMatches')}
                    </p>
                  )}
                </div>
              </div>

              {/* Season Schedule Preview Table */}
              <div
                className="bg-white border rounded-[3px] overflow-hidden shadow-xs"
                style={{ borderColor: clubTheme.cardBorder }}
              >
                <div
                  className="px-4 py-3 border-b flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: clubTheme.softSurface,
                    borderColor: clubTheme.rowBorder,
                  }}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-1.5 h-4 rounded-full shrink-0"
                      style={{ backgroundColor: clubTheme.iconBg }}
                    />
                    <h3 className="font-display font-bold text-base text-[#111318]">
                      {t('clubPortal.seasonCalendar')}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeTab('calendario')}
                    className="text-xs font-bold hover:underline cursor-pointer"
                    style={{ color: clubTheme.labelAccent }}
                  >
                    {t('clubPortal.viewFullCalendar')}
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                        <th className="py-2.5 pl-4 pr-2 text-left">{t('matches.round')}</th>
                        <th className="py-2.5 px-2 text-left">{t('common.date')}</th>
                        <th className="py-2.5 px-2 text-left">{t('clubPortal.opponent')}</th>
                        <th className="py-2.5 px-2 text-left hidden sm:table-cell">
                          {t('clubPortal.venue')}
                        </th>
                        <th className="py-2.5 px-2 text-center">{t('clubPortal.condition')}</th>
                        <th className="py-2.5 px-2 text-center">{t('clubPortal.result')}</th>
                        <th className="py-2.5 pl-2 pr-4 text-right">{t('common.status')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F3F5]">
                      {overviewSchedulePreview.map((m) => {
                        const isHome = m.homeClubId === club.id;
                        const opp = getClub(isHome ? m.awayClubId : m.homeClubId);
                        const mStadium = getStadium(m.stadiumId);
                        const mComp = getCompetition(m.competitionId);
                        return (
                          <tr
                            key={m.id}
                            onClick={() => onSelectMatch(m)}
                            className="hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            <td className="py-2.5 pl-4 pr-2 font-bold text-[#111318]">
                              <div>{m.roundLabel ? tDynamic(m.roundLabel) : `J${m.round}`}</div>
                              {mComp && (
                                <div className="text-[10px] font-medium text-[#5A6270]">
                                  {mComp.category === 'africano' ? 'CAF' : tComp(mComp).shortName}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-[#5A6270] whitespace-nowrap">
                              {tShortDate(m.date)}, {m.time}
                            </td>
                            <td className="py-2.5 px-2">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (opp) onSelectClub(opp.id);
                                }}
                                className="inline-flex items-center gap-1.5 font-semibold text-[#111318] hover:underline cursor-pointer"
                              >
                                {opp && (
                                  <ClubCrest
                                    clubId={opp.id}
                                    logoUrl={opp.logoUrl}
                                    shortName={opp.shortName}
                                    primaryColor={opp.primaryColor}
                                    secondaryColor={opp.secondaryColor}
                                    shieldStyle={opp.shieldStyle}
                                    size={28}
                                  />
                                )}
                                <span>{opp?.shortName || (isHome ? m.awayClubId : m.homeClubId)}</span>
                              </button>
                            </td>
                            <td className="py-2.5 px-2 text-[#5A6270] hidden sm:table-cell truncate max-w-[160px]">
                              {mStadium?.name || '—'}
                            </td>
                            <td className="py-2.5 px-2 text-center">
                              {isHome ? t('clubPortal.homeCondition') : t('clubPortal.awayCondition')}
                            </td>
                            <td className="py-2.5 px-2 text-center font-bold text-[#111318]">
                              {m.status === 'agendado' ? '–' : `${m.homeScore} – ${m.awayScore}`}
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right">
                              <span
                                className={`inline-block px-2 py-0.5 rounded-[2px] text-[10px] font-semibold ${
                                  m.status === 'terminado'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : m.status === 'em_direto'
                                    ? 'bg-[#FF4B44] text-white'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
                                {tStatus(m.status)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                      {overviewSchedulePreview.length === 0 && (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-[#5A6270]">
                            {t('clubs.noMatches')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 2: CALENDÁRIO EXCLUSIVO ================= */}
        {activeTab === 'calendario' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#111318]">
                    {t('clubPortal.tabCalendar')} — {club.name}
                  </h2>
                  <p className="text-xs text-[#5A6270]">
                    {t('caf.distinctNotice')} · Contadores baseados nos jogos da época seleccionada ({scopedMatches.length})
                  </p>
                </div>

                {availableSeasons.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="club-cal-season" className="text-[11px] font-semibold text-[#5A6270]">
                      Época:
                    </label>
                    <select
                      id="club-cal-season"
                      value={seasonFilter}
                      onChange={(e) => applyFilterChange(() => setSeasonFilter(e.target.value))}
                      className="px-2.5 py-1.5 rounded border border-[#D1D5DB] bg-[#F8F9FA] text-xs font-semibold text-[#111318] cursor-pointer"
                    >
                      <option value="all">Todas as Épocas</option>
                      {availableSeasons.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {/* National vs CAF competition filter */}
                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allCompsScope'), matchScopeCounts.all],
                      ['national', t('clubPortal.nationalScope'), matchScopeCounts.national],
                      ['caf', t('clubPortal.cafScope'), matchScopeCounts.caf],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = calendarScope === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setCalendarScope(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#111318] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>

                {/* Home / Away filter */}
                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allVenues'), matchVenueCounts.all],
                      ['casa', t('clubPortal.homeCondition'), matchVenueCounts.casa],
                      ['fora', t('clubPortal.awayCondition'), matchVenueCounts.fora],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = venueFilter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setVenueFilter(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FF4B44] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {hasNonDefaultFilters && (
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F1F3F5] text-[11px] text-[#5A6270]">
                  <span>
                    Filtros activos:{' '}
                    <strong className="text-[#111318]">
                      {calendarScope === 'all'
                        ? t('clubPortal.allCompsScope')
                        : calendarScope === 'national'
                        ? t('clubPortal.nationalScope')
                        : t('clubPortal.cafScope')}
                    </strong>{' '}
                    ·{' '}
                    <strong className="text-[#111318]">
                      {venueFilter === 'all'
                        ? t('clubPortal.allVenues')
                        : venueFilter === 'casa'
                        ? t('clubPortal.homeCondition')
                        : t('clubPortal.awayCondition')}
                    </strong>
                    {seasonFilter !== 'all' ? ` · Época ${seasonFilter}` : ''}
                  </span>
                  <button
                    type="button"
                    onClick={resetAllPortalFilters}
                    className="font-bold text-[#FF4B44] hover:underline cursor-pointer"
                  >
                    Repor filtros
                  </button>
                </div>
              )}
            </div>

            {calendarByRound.length === 0 ? (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-10 text-center space-y-2.5">
                <p className="text-sm font-semibold text-[#111318]">
                  {cafHasNoRegisteredData
                    ? 'Ainda não existem informações disponíveis para esta competição.'
                    : 'Não foram encontrados jogos para os filtros seleccionados.'}
                </p>
                <p className="text-xs text-[#5A6270]">
                  {cafHasNoRegisteredData
                    ? `${club.shortName} não possui jogos ou inscrições registadas na Liga dos Campeões CAF nesta época.`
                    : 'Experimente alterar o filtro de competição, local (Casa/Fora) ou época.'}
                </p>
                {hasNonDefaultFilters && (
                  <button
                    type="button"
                    onClick={resetAllPortalFilters}
                    className="mt-1 inline-flex items-center px-3.5 py-1.5 rounded bg-[#111318] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                  >
                    Repor todos os filtros
                  </button>
                )}
              </div>
            ) : (
              <div className={`space-y-4 transition-opacity ${isFilterUpdating ? 'opacity-60' : 'opacity-100'}`}>
                {calendarByRound.map(([roundTitle, matches]) => (
                  <section
                    key={roundTitle}
                    className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden"
                  >
                    <div className="bg-[#F8F9FA] border-b border-[#E4E6EB] px-4 py-2.5 flex items-center justify-between">
                      <h3 className="font-display font-bold text-sm text-[#111318]">
                        {roundTitle}
                      </h3>
                      <span className="text-[11px] font-semibold text-[#5A6270] tabular-nums">
                        {matches.length}{' '}
                        {matches.length === 1 ? t('matches.gameSingular') : t('matches.gamePlural')}
                      </span>
                    </div>

                    <div className="divide-y divide-[#F1F3F5]">
                      {matches.map((m) => {
                        const isHome = m.homeClubId === club.id;
                        const opp = getClub(isHome ? m.awayClubId : m.homeClubId);
                        const mStadium = getStadium(m.stadiumId);
                        const mComp = getCompetition(m.competitionId);
                        const isCaf = mComp?.category === 'africano';
                        return (
                          <div
                            key={m.id}
                            onClick={() => onSelectMatch(m)}
                            className="px-4 py-3 grid grid-cols-1 md:grid-cols-[150px_110px_1fr_110px_170px] items-center gap-3 hover:bg-[#F8F9FA] cursor-pointer text-xs"
                          >
                            <div>
                              <span className="font-bold text-[#111318] block">
                                {tDate(m.date)}
                              </span>
                              <span className="text-[#5A6270] flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" /> {m.time}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold ${
                                  isHome
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-sky-50 text-sky-700 border border-sky-200'
                                }`}
                              >
                                {isHome ? t('clubPortal.homeCondition') : t('clubPortal.awayCondition')}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold ${
                                  isCaf
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : 'bg-[#F1F3F5] text-[#374151]'
                                }`}
                              >
                                {isCaf ? 'CAF' : mComp?.shortName || 'NAC'}
                              </span>
                            </div>

                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[#5A6270] text-[11px]">
                                {isHome ? 'vs' : '@'}
                              </span>
                              {opp && (
                                <ClubCrest
                                  clubId={opp.id}
                                  logoUrl={opp.logoUrl}
                                  shortName={opp.shortName}
                                  primaryColor={opp.primaryColor}
                                  secondaryColor={opp.secondaryColor}
                                  shieldStyle={opp.shieldStyle}
                                  size={32}
                                />
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (opp) onSelectClub(opp.id);
                                }}
                                className="font-bold text-sm text-[#111318] hover:text-[#FF4B44] truncate cursor-pointer text-left"
                              >
                                {opp?.name || (isHome ? m.awayClubId : m.homeClubId)}
                              </button>
                            </div>

                            <div className="flex items-center md:justify-center">
                              <span
                                className={`px-3 py-1 rounded-[2px] font-display font-extrabold text-base tabular-nums ${
                                  m.status === 'em_direto'
                                    ? 'bg-[#FF4B44] text-white'
                                    : m.status === 'terminado'
                                    ? 'bg-[#111318] text-white'
                                    : 'bg-[#F1F3F5] text-[#111318]'
                                }`}
                              >
                                {m.status === 'agendado'
                                  ? m.time
                                  : `${m.homeScore} – ${m.awayScore}`}
                              </span>
                            </div>

                            <div className="hidden md:flex items-center justify-end gap-1.5 text-[11px] text-[#5A6270] truncate">
                              <MapPin className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{mStadium?.name || club.city}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 3: RESULTADOS ================= */}
        {activeTab === 'resultados' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#111318]">
                    {t('clubPortal.tabResults')} — {club.name}
                  </h2>
                  <p className="text-xs text-[#5A6270] tabular-nums">
                    {finishedResults.length}{' '}
                    {finishedResults.length === 1
                      ? t('matches.resultSingular')
                      : t('matches.resultPlural')}{' '}
                    · Contadores baseados em resultados disputados
                  </p>
                </div>

                {availableSeasons.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="club-res-season" className="text-[11px] font-semibold text-[#5A6270]">
                      Época:
                    </label>
                    <select
                      id="club-res-season"
                      value={seasonFilter}
                      onChange={(e) => applyFilterChange(() => setSeasonFilter(e.target.value))}
                      className="px-2.5 py-1.5 rounded border border-[#D1D5DB] bg-[#F8F9FA] text-xs font-semibold text-[#111318] cursor-pointer"
                    >
                      <option value="all">Todas as Épocas</option>
                      {availableSeasons.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allCompsScope'), resultScopeCounts.all],
                      ['national', t('clubPortal.nationalScope'), resultScopeCounts.national],
                      ['caf', t('clubPortal.cafScope'), resultScopeCounts.caf],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = calendarScope === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setCalendarScope(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#111318] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allVenues'), resultVenueCounts.all],
                      ['casa', t('clubPortal.homeCondition'), resultVenueCounts.casa],
                      ['fora', t('clubPortal.awayCondition'), resultVenueCounts.fora],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = venueFilter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setVenueFilter(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FF4B44] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {finishedResults.length === 0 ? (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-10 text-center space-y-2.5">
                <p className="text-sm font-semibold text-[#111318]">
                  {cafHasNoRegisteredData
                    ? 'Ainda não existem informações disponíveis para esta competição.'
                    : 'Não foram encontrados jogos para os filtros seleccionados.'}
                </p>
                {hasNonDefaultFilters && (
                  <button
                    type="button"
                    onClick={resetAllPortalFilters}
                    className="inline-flex items-center px-3.5 py-1.5 rounded bg-[#111318] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                  >
                    Repor todos os filtros
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] divide-y divide-[#E4E6EB]">
                {finishedResults.map((m) => {
                  const home = getClub(m.homeClubId);
                  const away = getClub(m.awayClubId);
                  const isHome = m.homeClubId === club.id;
                  const gf = isHome ? m.homeScore : m.awayScore;
                  const ga = isHome ? m.awayScore : m.homeScore;
                  const badge = gf > ga ? 'V' : gf === ga ? 'E' : 'D';
                  const mComp = getCompetition(m.competitionId);
                  const mStadium = getStadium(m.stadiumId);
                  const goals = m.events.filter(
                    (ev) => ev.type === 'golo' || ev.type === 'penalti'
                  );

                  return (
                    <div
                      key={m.id}
                      onClick={() => onSelectMatch(m)}
                      className="p-4 hover:bg-[#F8F9FA] cursor-pointer transition-colors"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#5A6270] mb-2">
                        <span className="font-semibold text-[#111318]">
                          {mComp?.category === 'africano' ? '🌍 CAF' : (mComp ? tComp(mComp).shortName : '')} ·{' '}
                          {m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`} · {tDate(m.date)}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> {mStadium?.name || club.city}
                        </span>
                      </div>

                      <div className="grid grid-cols-[1fr_auto_1fr_auto] items-center gap-3">
                        <div className="flex items-center justify-end gap-2 min-w-0">
                          <span
                            className={`text-sm truncate ${
                              m.homeClubId === club.id ? 'font-extrabold text-[#111318]' : 'font-semibold text-[#374151]'
                            }`}
                          >
                            {home?.name || m.homeClubId}
                          </span>
                          {home && (
                            <ClubCrest
                              clubId={home.id}
                              logoUrl={home.logoUrl}
                              shortName={home.shortName}
                              primaryColor={home.primaryColor}
                              secondaryColor={home.secondaryColor}
                              shieldStyle={home.shieldStyle}
                              size={36}
                            />
                          )}
                        </div>

                        <span
                          className={`px-3.5 py-1 rounded-[2px] font-display font-extrabold text-lg tabular-nums ${
                            m.status === 'em_direto'
                              ? 'bg-[#FF4B44] text-white'
                              : 'bg-[#111318] text-white'
                          }`}
                        >
                          {m.homeScore} – {m.awayScore}
                        </span>

                        <div className="flex items-center gap-2 min-w-0">
                          {away && (
                            <ClubCrest
                              clubId={away.id}
                              logoUrl={away.logoUrl}
                              shortName={away.shortName}
                              primaryColor={away.primaryColor}
                              secondaryColor={away.secondaryColor}
                              shieldStyle={away.shieldStyle}
                              size={36}
                            />
                          )}
                          <span
                            className={`text-sm truncate ${
                              m.awayClubId === club.id ? 'font-extrabold text-[#111318]' : 'font-semibold text-[#374151]'
                            }`}
                          >
                            {away?.name || m.awayClubId}
                          </span>
                        </div>

                        <span
                          className={`w-7 h-7 rounded-[2px] inline-flex items-center justify-center font-display font-extrabold text-xs text-white ${
                            badge === 'V'
                              ? 'bg-emerald-600'
                              : badge === 'E'
                              ? 'bg-[#6B7280]'
                              : 'bg-red-600'
                          }`}
                        >
                          {badge === 'V'
                            ? t('standings.won')
                            : badge === 'E'
                            ? t('standings.drawn')
                            : t('standings.lost')}
                        </span>
                      </div>

                      {goals.length > 0 && (
                        <div className="mt-2.5 pt-2 border-t border-[#F1F3F5] flex flex-wrap gap-2 text-[11px] text-[#5A6270]">
                          {goals.map((g) => (
                            <span key={g.id} className="bg-[#F8F9FA] px-2 py-0.5 rounded border border-[#E4E6EB]">
                              ⚽ {g.playerName} ({g.minute}&apos;)
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 4: PLANTEL & EQUIPA TÉCNICA ================= */}
        {activeTab === 'plantel' && (
          <div className="space-y-6">
            {/* NEW TACTICAL PITCH BOARD (matching attached layout) */}
            <FieldPitchLineup
              club={club}
              squad={squad}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              selectedFormation={selectedFormation}
              activeBandFilter={lineFilter}
              canEdit={canEditLineup}
              editorUser={signedInStaff ? { name: signedInStaff.name, role: signedInStaff.role } : null}
              onChangeFormation={setSelectedFormation}
              onChangeBandFilter={setLineFilter}
              onSelectPlayer={onSelectPlayer}
              onSavePlayer={savePlayer}
              onNavigateTab={(tab) => onChangeTab(tab)}
              onScrollToDetails={() =>
                squadDetailsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              onExit={onBack}
            />

            {/* Plantel e Equipa Técnica — Header + Clickable Profiles */}
            <div
              ref={squadDetailsRef}
              className="bg-white border border-[#E4E6EB] rounded-[3px] p-5 space-y-5 print:hidden"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E4E6EB]">
                <h2 className="font-display font-bold text-lg text-[#111318]">
                  {t('clubPortal.squadAndStaff')}
                </h2>
                <span className="text-[11px] text-[#5A6270]">
                  {t('clubPortal.clickPersonHint')}
                </span>
              </div>

              {/* Treinador Principal */}
              {coach ? (
                <button
                  type="button"
                  onClick={() => setSelectedPerson({ kind: 'coach', data: coach })}
                  className="w-full text-left flex flex-col sm:flex-row sm:items-center gap-4 p-3.5 rounded border border-[#E4E6EB] bg-[#F8FAFC] hover:border-[#0B6633] transition-colors cursor-pointer"
                >
                  {coach.photoUrl ? (
                    <img
                      src={coach.photoUrl}
                      alt={coach.name}
                      className="w-16 h-16 rounded-md object-cover border border-[#CBD5E1] shrink-0 bg-white"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-md border border-[#CBD5E1] bg-slate-200 flex flex-col items-center justify-center text-slate-500 shrink-0">
                      <User className="w-6 h-6" />
                      <span className="text-[8px] font-semibold text-center leading-tight px-1">
                        {t('clubPortal.noPhotoShort')}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display font-extrabold text-xl text-[#111318]">
                        {coach.name}
                      </h3>
                      <span className="px-2 py-0.5 rounded bg-[#022C16] text-white text-[10px] font-bold">
                        {coach.roleTitle || t('clubPortal.headCoachRole')}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-white border border-[#E4E6EB] text-[10px] font-bold text-[#111318]">
                        {coach.license}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold ${
                          VERIFICATION_META[getCoachVerification(coach)].badgeClass
                        }`}
                      >
                        {t(`dataVer.${getCoachVerification(coach)}`)}
                      </span>
                    </div>
                    <p className="text-xs text-[#5A6270] mt-1">
                      {coach.nationality || t('clubPortal.nationalityUnavailable')}
                      {coach.experienceYears > 0 ? ` · ${coach.experienceYears} ${t('clubPortal.experienceYears')}` : ''}
                    </p>
                    <p className="text-[11px] font-bold text-[#0B6633] mt-1">
                      {t('clubPortal.viewPersonProfile')}
                    </p>
                  </div>
                </button>
              ) : (
                <p className="text-xs text-[#64748B] italic">
                  {t('clubPortal.headCoachUnavailable')}
                </p>
              )}

              {/* Direcção, Equipa Técnica & Equipa Médica */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {(['direcao', 'equipa_tecnica', 'equipa_medica'] as const).map((cat) => {
                  const members = clubStaff.filter((m) => m.category === cat);
                  return (
                    <div key={cat} className="border border-[#E4E6EB] rounded p-3 bg-[#FAFAFA] space-y-2">
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#111318] border-b border-[#E4E6EB] pb-1.5">
                        {t(`staffCat.${cat}`)}
                      </h3>
                      {members.length === 0 ? (
                        <p className="text-[11px] text-[#64748B] italic">
                          {cat === 'direcao' && club.president
                            ? t('clubPortal.presidentPendingProfile').replace('{name}', club.president)
                            : t('clubPortal.infoUnavailable')}
                        </p>
                      ) : (
                        <div className="space-y-1.5">
                          {members.map((m) => {
                            const vm = VERIFICATION_META[getVerificationStatus(m.dataMeta)];
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => setSelectedPerson({ kind: 'staff', data: m })}
                                className="w-full text-left flex items-center gap-2.5 p-2 rounded bg-white border border-[#E4E6EB] hover:border-[#0B6633] cursor-pointer"
                              >
                                {m.photoUrl ? (
                                  <img
                                    src={m.photoUrl}
                                    alt={m.fullName}
                                    className="w-9 h-9 rounded-md object-cover border border-[#CBD5E1] shrink-0"
                                  />
                                ) : (
                                  <div className="w-9 h-9 rounded-md bg-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                                    <User className="w-4 h-4" />
                                  </div>
                                )}
                                <div className="min-w-0 flex-1">
                                  <p className="font-bold text-xs text-[#111318] truncate">{m.fullName}</p>
                                  <p className="text-[10px] text-[#5A6270] truncate">{m.roleTitle}</p>
                                  <span className={`inline-block mt-0.5 px-1.5 py-0 rounded border text-[9px] font-bold ${vm.badgeClass}`}>
                                    {t(`dataVer.${getVerificationStatus(m.dataMeta)}`)}
                                  </span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Complete Squad Roster with Real Data, Pitch Line/Band, Physicals & Individual Stats */}
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden print:hidden">
              <div className="px-4 py-3 border-b border-[#E4E6EB] flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#111318]">
                    {t('clubs.squadTitle')} — {t(`regStatus.${regStatusFilter}`)} ({filteredSquad.length})
                  </h2>
                  <span className="text-xs text-[#5A6270]">
                    {t('clubPortal.squadSummary')} · {t('clubPortal.activeSystem')}: <strong>{formationLayout.formation.label}</strong>
                  </span>
                </div>

                {/* Registration Status Separator (never mix previous seasons with current squad) */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['plantel_atual', 'epoca_anterior', 'transferido', 'sem_vinculo'] as const).map((rs) => (
                    <button
                      key={rs}
                      type="button"
                      onClick={() => setRegStatusFilter(rs)}
                      className={`px-2.5 py-1 rounded text-[11px] font-bold border transition-colors cursor-pointer ${
                        regStatusFilter === rs
                          ? 'bg-[#0B6633] border-[#0B6633] text-white'
                          : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {t(`regStatus.${rs}`)} ({squadCountsByReg[rs]})
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Pitch line filter */}
                  <div className="flex items-center border border-[#D1D5DB] rounded-[2px] overflow-hidden bg-white">
                    {(['ALL', 'GR', 'DEF', 'MED', 'AVA'] as const).map((pos) => (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => setLineFilter(pos)}
                        className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                          lineFilter === pos
                            ? 'bg-[#111318] text-white'
                            : 'text-[#374151] hover:bg-[#F3F4F6]'
                        }`}
                      >
                        {pos === 'ALL' ? t('clubPortal.allFilter') : pos}
                      </button>
                    ))}
                  </div>

                  {/* Grouping toggle */}
                  <div className="flex items-center border border-[#D1D5DB] rounded-[2px] overflow-hidden bg-white">
                    <button
                      type="button"
                      onClick={() => setGroupByBand(true)}
                      className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        groupByBand
                          ? 'bg-[#FF4B44] text-white'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {t('clubPortal.byBand')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupByBand(false)}
                      className={`px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                        !groupByBand
                          ? 'bg-[#FF4B44] text-white'
                          : 'text-[#374151] hover:bg-[#F3F4F6]'
                      }`}
                    >
                      {t('clubPortal.byNumber')}
                    </button>
                  </div>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs tabular-nums">
                  <thead>
                    <tr className="bg-[#111318] text-white">
                      <th className="py-3 pl-4 pr-2 text-left w-10">#</th>
                      <th className="py-3 px-2 text-left">{t('players.player')}</th>
                      <th className="py-3 px-2 text-left">{t('clubPortal.colLineBand')}</th>
                      <th className="py-3 px-2 text-center">{t('common.position')}</th>
                      <th className="py-3 px-2 text-left">{t('admin.nationality')}</th>
                      <th className="py-3 px-2 text-center">{t('players.age')}</th>
                      <th className="py-3 px-2 text-center">{t('clubPortal.colHeightFoot')}</th>
                      <th className="py-3 px-2 text-center">{t('stats.goals')}</th>
                      <th className="py-3 px-2 text-center">{t('stats.assists')}</th>
                      <th className="py-3 px-2 text-center">{t('clubPortal.colSaves')}</th>
                      <th className="py-3 px-2 text-center">{t('stats.minutes')}</th>
                      <th className="py-3 px-2 text-center">{t('clubPortal.colCards')}</th>
                      <th className="py-3 pl-2 pr-4 text-right">{t('common.status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F3F5]">
                    {(() => {
                      const renderRow = (p: Player) => {
                        const bandInfo = formationLayout.playerBandMap.get(p.id);
                        return (
                          <tr
                            key={p.id}
                            onClick={() => onSelectPlayer(p)}
                            className="hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            <td className="py-2.5 pl-4 pr-2 font-bold text-[#5A6270]">{p.number}</td>
                            <td className="py-2.5 px-2 font-semibold text-[#111318]">
                              <div className="flex items-center gap-2.5">
                                {p.photoUrl ? (
                                  <img
                                    src={p.photoUrl}
                                    alt={p.name}
                                    className="w-7 h-7 rounded-full object-cover border border-[#E4E6EB] shrink-0"
                                  />
                                ) : (
                                  <div
                                    className="w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0"
                                    style={{ backgroundColor: badgeBg, color: badgeText }}
                                  >
                                    {p.name.slice(0, 2).toUpperCase()}
                                  </div>
                                )}
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <span className="truncate">{p.name}</span>
                                    {bandInfo?.isStarter && (
                                      <span className="px-1.5 py-0.5 rounded-[2px] bg-emerald-50 border border-emerald-200 text-[9px] font-extrabold text-emerald-700 uppercase">
                                        {t('clubPortal.starterBadge')}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="py-2.5 px-2 whitespace-nowrap">
                              {bandInfo ? (
                                <span className="text-[11px] font-semibold text-[#111318]">
                                  {t('clubPortal.bandWord')} {bandInfo.bandIndex} · {bandInfo.short}{' '}
                                  <span className="text-[#5A6270] font-normal">({bandInfo.label})</span>
                                </span>
                              ) : (
                                <span className="text-[#5A6270]">—</span>
                              )}
                            </td>
                            <td className="py-2.5 px-2 text-center font-semibold text-[#374151]">
                              <span className="inline-block px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[10.5px] font-bold text-[#0F2A56]">
                                {getRealPositionBadge(p)}
                              </span>
                            </td>
                            <td className="py-2.5 px-2 text-[#5A6270] whitespace-nowrap">{p.nationality}</td>
                            <td className="py-2.5 px-2 text-center">{p.age}</td>
                            <td className="py-2.5 px-2 text-center text-[#5A6270] whitespace-nowrap">
                              {p.heightCm} cm · {p.preferredFoot}
                            </td>
                            <td className="py-2.5 px-2 text-center font-bold">{p.goals}</td>
                            <td className="py-2.5 px-2 text-center">{p.assists}</td>
                            <td className="py-2.5 px-2 text-center text-[#5A6270]">
                              {p.position === 'GR' ? p.saves : '—'}
                            </td>
                            <td className="py-2.5 px-2 text-center text-[#5A6270]">{p.minutes}&apos;</td>
                            <td className="py-2.5 px-2 text-center whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold">
                                <span className="text-amber-600">{p.yellowCards}{t('clubPortal.yellowCardShort')}</span>
                                <span className="text-[#9CA3AF]">/</span>
                                <span className="text-red-600">{p.redCards}{t('clubPortal.redCardShort')}</span>
                              </span>
                            </td>
                            <td className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                              <span
                                className={`text-[11px] font-semibold ${
                                  p.status === 'ativo'
                                    ? 'text-emerald-700'
                                    : p.status === 'lesionado'
                                    ? 'text-amber-600'
                                    : 'text-red-600'
                                }`}
                              >
                                {tStatus(p.status)}
                              </span>
                            </td>
                          </tr>
                        );
                      };

                      if (filteredSquad.length === 0) {
                        return (
                          <tr>
                            <td colSpan={13} className="py-8 text-center text-[#5A6270]">
                              {t('clubs.noPlayers')}
                            </td>
                          </tr>
                        );
                      }

                      if (!groupByBand) {
                        return filteredSquad.map(renderRow);
                      }

                      const bandGroups: { pos: PlayerPosition; title: string; colorClass: string }[] = [
                        { pos: 'GR', title: t('clubPortal.band1Title'), colorClass: 'border-l-amber-500' },
                        { pos: 'DEF', title: t('clubPortal.band2Title'), colorClass: 'border-l-sky-600' },
                        { pos: 'MED', title: t('clubPortal.band3Title'), colorClass: 'border-l-emerald-600' },
                        { pos: 'AVA', title: t('clubPortal.band4Title'), colorClass: 'border-l-[#FF4B44]' },
                      ];

                      return bandGroups.map((grp) => {
                        const groupPlayers = filteredSquad
                          .filter((p) => p.position === grp.pos)
                          .sort((a, b) => {
                            const aStart = formationLayout.starterIds.has(a.id) ? 0 : 1;
                            const bStart = formationLayout.starterIds.has(b.id) ? 0 : 1;
                            if (aStart !== bStart) return aStart - bStart;
                            return a.number - b.number;
                          });
                        if (groupPlayers.length === 0) return null;
                        return (
                          <React.Fragment key={grp.pos}>
                            <tr className={`bg-[#F8F9FA] border-l-4 ${grp.colorClass}`}>
                              <td
                                colSpan={13}
                                className="py-2 pl-3 pr-4 text-[11px] font-display font-extrabold uppercase tracking-wider text-[#111318]"
                              >
                                {grp.title}{' '}
                                <span className="ml-1.5 font-normal text-[#5A6270]">
                                  ({groupPlayers.length} {groupPlayers.length > 1 ? t('clubPortal.athletesWord') : t('clubPortal.athleteWord')})
                                </span>
                              </td>
                            </tr>
                            {groupPlayers.map(renderRow)}
                          </React.Fragment>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ================= TAB 5: ESTATÍSTICAS DO CLUBE ================= */}
        {activeTab === 'estatisticas' && (
          <div className="space-y-6">
            {/* Unified Dynamic Competition + Venue + Season Filter Bar */}
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display font-bold text-xl text-[#111318]">
                    {t('clubPortal.tabStats')} — {club.name}
                  </h2>
                  <p className="text-xs text-[#5A6270] tabular-nums">
                    Estatísticas recalculadas em tempo real para {scopedMatches.length} jogo(s) ({filteredStatsSummary.played} disputado(s))
                  </p>
                </div>

                {availableSeasons.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="club-stats-season" className="text-[11px] font-semibold text-[#5A6270]">
                      Época:
                    </label>
                    <select
                      id="club-stats-season"
                      value={seasonFilter}
                      onChange={(e) => applyFilterChange(() => setSeasonFilter(e.target.value))}
                      className="px-2.5 py-1.5 rounded border border-[#D1D5DB] bg-[#F8F9FA] text-xs font-semibold text-[#111318] cursor-pointer"
                    >
                      <option value="all">Todas as Épocas</option>
                      {availableSeasons.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allCompsScope'), matchScopeCounts.all],
                      ['national', t('clubPortal.nationalScope'), matchScopeCounts.national],
                      ['caf', t('clubPortal.cafScope'), matchScopeCounts.caf],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = calendarScope === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setCalendarScope(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#111318] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-1 rounded border border-[#D1D5DB] bg-[#F8F9FA] p-1">
                  {(
                    [
                      ['all', t('clubPortal.allVenues'), matchVenueCounts.all],
                      ['casa', t('clubPortal.homeCondition'), matchVenueCounts.casa],
                      ['fora', t('clubPortal.awayCondition'), matchVenueCounts.fora],
                    ] as const
                  ).map(([id, label, count]) => {
                    const active = venueFilter === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => applyFilterChange(() => setVenueFilter(id))}
                        className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#FF4B44] text-white shadow-xs'
                            : 'text-[#374151] hover:bg-white'
                        }`}
                      >
                        {label} <span className="tabular-nums">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {scopedMatches.length === 0 ? (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-10 text-center space-y-2.5">
                <p className="text-sm font-semibold text-[#111318]">
                  {cafHasNoRegisteredData
                    ? 'Ainda não existem informações disponíveis para esta competição.'
                    : 'Não foram encontrados jogos para os filtros seleccionados.'}
                </p>
                {hasNonDefaultFilters && (
                  <button
                    type="button"
                    onClick={resetAllPortalFilters}
                    className="inline-flex items-center px-3.5 py-1.5 rounded bg-[#111318] text-white text-xs font-bold hover:opacity-90 cursor-pointer"
                  >
                    Repor todos os filtros
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* Season / Filter Total Performance Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 tabular-nums">
                  {(() => {
                    const scopedWinRate =
                      filteredStatsSummary.played > 0
                        ? Math.round((filteredStatsSummary.won / filteredStatsSummary.played) * 100)
                        : 0;
                    return [
                      { label: t('standings.played'), value: filteredStatsSummary.played },
                      { label: t('stats.victories'), value: filteredStatsSummary.won },
                      { label: t('standings.drawn'), value: filteredStatsSummary.drawn },
                      { label: t('standings.lost'), value: filteredStatsSummary.lost },
                      { label: t('stats.goalsFor'), value: filteredStatsSummary.goalsFor },
                      { label: t('stats.goalsAgainst'), value: filteredStatsSummary.goalsAgainst },
                      {
                        label: t('stats.goalDiff'),
                        value:
                          filteredStatsSummary.goalDiff > 0
                            ? `+${filteredStatsSummary.goalDiff}`
                            : filteredStatsSummary.goalDiff,
                      },
                      { label: t('clubPortal.winRate'), value: `${scopedWinRate}%` },
                    ];
                  })().map((stat) => (
                    <div
                      key={stat.label}
                      className="bg-white border border-[#E4E6EB] rounded-[3px] p-3.5 text-center"
                    >
                      <p className="text-[11px] font-semibold text-[#5A6270]">{stat.label}</p>
                      <p className="font-display font-extrabold text-2xl text-[#111318] mt-1">
                        {stat.value}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Home vs Away Performance Split (reflecting active competition & season filter) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      key: 'casa' as const,
                      title: t('clubPortal.homePerformance'),
                      icon: <Home className="w-4 h-4 text-emerald-700" />,
                      data: filteredHomeStats,
                    },
                    {
                      key: 'fora' as const,
                      title: t('clubPortal.awayPerformance'),
                      icon: <Plane className="w-4 h-4 text-sky-700" />,
                      data: filteredAwayStats,
                    },
                  ].map((block) => {
                    const dimmed = venueFilter !== 'all' && venueFilter !== block.key;
                    const emphasized = venueFilter === block.key;
                    return (
                      <div
                        key={block.title}
                        className={`bg-white border rounded-[3px] p-5 transition-opacity ${
                          emphasized
                            ? 'border-[#111318] ring-1 ring-[#111318]'
                            : dimmed
                            ? 'border-[#E4E6EB] opacity-55'
                            : 'border-[#E4E6EB]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#E4E6EB]">
                          <div className="flex items-center gap-2">
                            {block.icon}
                            <h3 className="font-display font-bold text-base text-[#111318]">
                              {block.title}
                            </h3>
                          </div>
                          {emphasized && (
                            <span className="text-[10px] font-bold uppercase text-[#FF4B44]">
                              Filtro activo
                            </span>
                          )}
                        </div>
                        <div className="grid grid-cols-4 gap-2 text-center tabular-nums">
                          <div className="bg-[#F8F9FA] rounded p-2">
                            <span className="text-[10px] text-[#5A6270] block">{t('standings.played')}</span>
                            <span className="font-display font-bold text-lg">{block.data.played}</span>
                          </div>
                          <div className="bg-[#F8F9FA] rounded p-2">
                            <span className="text-[10px] text-emerald-700 block">{t('standings.won')}</span>
                            <span className="font-display font-bold text-lg text-emerald-700">
                              {block.data.won}
                            </span>
                          </div>
                          <div className="bg-[#F8F9FA] rounded p-2">
                            <span className="text-[10px] text-[#5A6270] block">{t('standings.drawn')}</span>
                            <span className="font-display font-bold text-lg">{block.data.drawn}</span>
                          </div>
                          <div className="bg-[#F8F9FA] rounded p-2">
                            <span className="text-[10px] text-red-600 block">{t('standings.lost')}</span>
                            <span className="font-display font-bold text-lg text-red-600">
                              {block.data.lost}
                            </span>
                          </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between text-xs text-[#5A6270] tabular-nums">
                          <span>
                            {t('stats.goalsFor')}: <strong className="text-[#111318]">{block.data.goalsFor}</strong>
                          </span>
                          <span>
                            {t('stats.goalsAgainst')}: <strong className="text-[#111318]">{block.data.goalsAgainst}</strong>
                          </span>
                          <span>
                            {t('common.points')}: <strong className="text-[#111318]">{block.data.points}</strong>
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Corresponding Standings & Participating Teams for Selected Scope */}
                {filteredStandingsComp && filteredStandingsRows.length > 0 && (
                  <div className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden">
                    <div className="px-4 py-3 bg-[#F8F9FA] border-b border-[#E4E6EB] flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display font-bold text-base text-[#111318]">
                          Classificação Correspondente — {filteredStandingsComp.name}
                        </h3>
                        <p className="text-[11px] text-[#5A6270]">
                          {filteredStandingsComp.clubIds.length} equipas participantes · Modo:{' '}
                          {venueFilter === 'casa'
                            ? 'Jogos em Casa'
                            : venueFilter === 'fora'
                            ? 'Jogos Fora'
                            : 'Geral'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenStandings(filteredStandingsComp.id)}
                        className="text-xs font-bold text-[#FF4B44] hover:underline cursor-pointer"
                      >
                        {t('clubPortal.viewFullTable')}
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs tabular-nums">
                        <thead>
                          <tr className="border-b border-[#E4E6EB] text-[#5A6270] bg-white">
                            <th className="py-2 pl-4 pr-2 text-left">#</th>
                            <th className="py-2 px-2 text-left">{t('standings.club')}</th>
                            <th className="py-2 px-2 text-center">{t('standings.played')}</th>
                            <th className="py-2 px-2 text-center">{t('standings.won')}</th>
                            <th className="py-2 px-2 text-center">{t('standings.drawn')}</th>
                            <th className="py-2 px-2 text-center">{t('standings.lost')}</th>
                            <th className="py-2 px-2 text-center">DG</th>
                            <th className="py-2 pl-2 pr-4 text-right">{t('standings.pts')}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F3F5]">
                          {filteredStandingsRows.slice(0, 8).map((row) => {
                            const rc = getClub(row.clubId);
                            const isSelf = row.clubId === club.id;
                            return (
                              <tr
                                key={row.clubId}
                                onClick={() => onSelectClub(row.clubId)}
                                className={`cursor-pointer ${
                                  isSelf ? 'font-bold' : 'hover:bg-[#F8F9FA]'
                                }`}
                                style={isSelf ? { backgroundColor: clubTheme.rowBg } : undefined}
                              >
                                <td className="py-2 pl-4 pr-2 font-bold">{row.position}</td>
                                <td className="py-2 px-2">
                                  <div className="flex items-center gap-2">
                                    {rc && (
                                      <ClubCrest
                                        clubId={rc.id}
                                        logoUrl={rc.logoUrl}
                                        shortName={rc.shortName}
                                        primaryColor={rc.primaryColor}
                                        secondaryColor={rc.secondaryColor}
                                        shieldStyle={rc.shieldStyle}
                                        size={22}
                                      />
                                    )}
                                    <span className="truncate">{row.clubName}</span>
                                  </div>
                                </td>
                                <td className="py-2 px-2 text-center">{row.played}</td>
                                <td className="py-2 px-2 text-center text-emerald-700">{row.won}</td>
                                <td className="py-2 px-2 text-center">{row.drawn}</td>
                                <td className="py-2 px-2 text-center text-red-600">{row.lost}</td>
                                <td className="py-2 px-2 text-center">
                                  {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                                </td>
                                <td className="py-2 pl-2 pr-4 text-right font-extrabold">{row.points}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* National vs CAF Performance Breakdown */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {(calendarScope === 'all' || calendarScope === 'national') && nationalMatches.length > 0 && (
                    <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                      <h3 className="font-display font-bold text-base text-[#111318] mb-2">
                        {t('clubPortal.nationalScope')}
                      </h3>
                      <p className="text-xs text-[#5A6270] tabular-nums">
                        {nationalStats.played} {t('matches.gamePlural')} · {nationalStats.won}{' '}
                        {t('standings.won')} · {nationalStats.drawn} {t('standings.drawn')} ·{' '}
                        {nationalStats.lost} {t('standings.lost')} · {nationalStats.goalsFor}:
                        {nationalStats.goalsAgainst} ({nationalStats.points} {t('common.points')})
                      </p>
                    </div>
                  )}
                  {(calendarScope === 'all' || calendarScope === 'caf') && cafMatches.length > 0 && (
                    <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                      <h3 className="font-display font-bold text-base text-[#111318] mb-2 flex items-center gap-1.5">
                        <Globe className="w-4 h-4 text-emerald-700" />
                        <span>{t('clubPortal.cafScope')}</span>
                      </h3>
                      <p className="text-xs text-[#5A6270] tabular-nums">
                        {cafStats.played} {t('matches.gamePlural')} · {cafStats.won}{' '}
                        {t('standings.won')} · {cafStats.drawn} {t('standings.drawn')} ·{' '}
                        {cafStats.lost} {t('standings.lost')} · {cafStats.goalsFor}:
                        {cafStats.goalsAgainst} ({cafStats.points} {t('common.points')})
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Squad Statistical Leaders */}
            {squad.length > 0 && (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                <h3 className="font-display font-bold text-lg text-[#111318] pb-2.5 mb-3 border-b border-[#E4E6EB]">
                  {t('clubPortal.squadSummary')}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {[
                    {
                      title: t('stats.goals'),
                      list: [...squad].sort((a, b) => b.goals - a.goals).slice(0, 5),
                      metric: 'goals' as const,
                    },
                    {
                      title: t('stats.assists'),
                      list: [...squad].sort((a, b) => b.assists - a.assists).slice(0, 5),
                      metric: 'assists' as const,
                    },
                  ].map((col) => (
                    <div key={col.title} className="border border-[#E4E6EB] rounded-[3px] overflow-hidden">
                      <div className="bg-[#F8F9FA] px-3.5 py-2 border-b border-[#E4E6EB] text-xs font-bold text-[#111318]">
                        {col.title}
                      </div>
                      <div className="divide-y divide-[#F1F3F5]">
                        {col.list.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => onSelectPlayer(p)}
                            className="w-full px-3.5 py-2 flex items-center justify-between text-xs hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            <span className="font-semibold text-[#111318]">
                              #{p.number} {p.name}
                            </span>
                            <span className="font-display font-extrabold text-base text-[#111318] tabular-nums">
                              {p[col.metric]}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ================= TAB 6: NOTÍCIAS E VÍDEOS EXCLUSIVOS DO CLUBE ================= */}
        {activeTab === 'noticias' && (
          <div className="space-y-6">
            {/* Top Bar with Filter Pills */}
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-[3px] flex items-center justify-center text-white shrink-0 shadow-xs"
                  style={{ backgroundColor: club.primaryColor || '#111318' }}
                >
                  <Newspaper className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="font-display font-bold text-base text-[#111318] leading-tight">
                    {t('clubPortal.tabNews')} & {t('clubPortal.videosOfficial')} — {club.name}
                  </h2>
                  <p className="text-xs text-[#5A6270] mt-0.5">
                    Notícias exclusivas, resumos de jogos, transmissões e entrevistas do clube
                  </p>
                </div>
              </div>

              {/* Quick Filter: All / News / Videos */}
              <div className="flex items-center gap-1.5 self-start sm:self-auto bg-[#F5F6F8] p-1 rounded-[3px] border border-[#E4E6EB]">
                <button
                  type="button"
                  onClick={() => setNewsFilterMode('all')}
                  className={`px-3 py-1 rounded-[2px] text-xs font-semibold transition-colors cursor-pointer ${
                    newsFilterMode === 'all'
                      ? 'bg-white text-[#111318] shadow-xs font-bold'
                      : 'text-[#5A6270] hover:text-[#111318]'
                  }`}
                >
                  Todos ({clubNews.length + clubVideos.length})
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterMode('news')}
                  className={`px-3 py-1 rounded-[2px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    newsFilterMode === 'news'
                      ? 'bg-white text-[#111318] shadow-xs font-bold'
                      : 'text-[#5A6270] hover:text-[#111318]'
                  }`}
                >
                  <Newspaper className="w-3.5 h-3.5 text-[#FF4B44]" />
                  <span>Notícias ({clubNews.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setNewsFilterMode('videos')}
                  className={`px-3 py-1 rounded-[2px] text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer ${
                    newsFilterMode === 'videos'
                      ? 'bg-white text-[#111318] shadow-xs font-bold'
                      : 'text-[#5A6270] hover:text-[#111318]'
                  }`}
                >
                  <Video className="w-3.5 h-3.5 text-[#FF4B44]" />
                  <span>Vídeos ({clubVideos.length})</span>
                </button>
              </div>
            </div>

            {/* Section 1: Club Exclusive News */}
            {(newsFilterMode === 'all' || newsFilterMode === 'news') && (
              <section className="bg-white border border-[#E4E6EB] rounded-[3px] p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E4E6EB]">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-4 h-4 text-[#FF4B44]" />
                    <h3 className="font-display font-bold text-base text-[#111318]">
                      {t('clubPortal.clubNewsTabTitle')} ({clubNews.length})
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#5A6270] font-medium">
                    Artigos oficiais e comunicados
                  </span>
                </div>

                {clubNews.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {clubNews.map((article) => (
                      <button
                        key={article.id}
                        type="button"
                        onClick={() => handleOpenNews(article)}
                        className="group text-left border border-[#E4E6EB] rounded-[3px] overflow-hidden bg-white hover:border-[#111318] transition-all flex flex-col cursor-pointer shadow-xs hover:shadow-sm"
                      >
                        {article.imageUrl ? (
                          <div className="w-full h-36 overflow-hidden bg-[#111318]">
                            <img
                              src={article.imageUrl}
                              alt={article.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        ) : (
                          <EditorialVisual
                            theme={article.visualTheme}
                            label={tNewsCat(article.category)}
                            compact
                            className="w-full h-36"
                          />
                        )}
                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between text-[11px] text-[#5A6270] mb-2">
                              <span className="font-bold text-[#FF4B44]">
                                {tNewsCat(article.category)}
                              </span>
                              <span>{tDate(article.date)}</span>
                            </div>
                            <h4 className="font-bold text-sm text-[#111318] leading-snug group-hover:text-[#FF4B44] transition-colors line-clamp-2 mb-2">
                              {article.title}
                            </h4>
                            <p className="text-xs text-[#5A6270] line-clamp-2 leading-relaxed">
                              {article.summary || article.content}
                            </p>
                          </div>
                          <div className="pt-3 mt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px]">
                            <span className="text-[#5A6270] truncate max-w-[140px]">
                              {article.author}
                            </span>
                            <span className="font-bold text-[#111318] group-hover:text-[#FF4B44] flex items-center gap-1">
                              {t('news.readMore')} →
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 px-4 bg-[#FAFAFA] rounded-[3px] border border-dashed border-[#D1D5DB]">
                    <Newspaper className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-[#374151]">
                      {t('clubPortal.noClubNews')}
                    </p>
                    <p className="text-[11px] text-[#6B7280] mt-1">
                      Novos comunicados e artigos deste clube serão apresentados aqui assim que publicados.
                    </p>
                  </div>
                )}
              </section>
            )}

            {/* Section 2: Club Exclusive Videos & Highlights */}
            {(newsFilterMode === 'all' || newsFilterMode === 'videos') && (
              <section className="bg-white border border-[#E4E6EB] rounded-[3px] p-5 shadow-xs">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-[#E4E6EB]">
                  <div className="flex items-center gap-2">
                    <Video className="w-4 h-4 text-[#FF4B44]" />
                    <h3 className="font-display font-bold text-base text-[#111318]">
                      Vídeos e Destaques Audiovisuais ({clubVideos.length})
                    </h3>
                  </div>
                  <span className="text-[11px] text-[#5A6270] font-medium">
                    Resumos alargados, golos e entrevistas
                  </span>
                </div>

                {clubVideos.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {clubVideos.map((video) => (
                      <button
                        key={video.id}
                        type="button"
                        onClick={() => handleOpenMedia(video)}
                        className="group text-left border border-[#E4E6EB] rounded-[3px] overflow-hidden bg-white hover:border-[#111318] transition-all flex flex-col cursor-pointer shadow-xs hover:shadow-sm"
                      >
                        <div className="relative w-full h-40 overflow-hidden bg-[#111318]">
                          {video.mediaUrl ? (
                            <img
                              src={video.mediaUrl}
                              alt={video.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <EditorialVisual
                              theme={video.visualTheme}
                              label={tNewsCat(video.category)}
                              showPlayIcon={false}
                              className="w-full h-40"
                            />
                          )}
                          {/* Play overlay */}
                          <div className="absolute inset-0 bg-black/35 flex items-center justify-center group-hover:bg-black/25 transition-colors">
                            <div className="w-11 h-11 rounded-full bg-white/95 text-[#111318] flex items-center justify-center shadow-lg group-hover:scale-110 group-hover:bg-[#FF4B44] group-hover:text-white transition-all">
                              <Play className="w-5 h-5 fill-current ml-0.5" />
                            </div>
                          </div>
                          {/* Duration badge */}
                          <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-[2px] bg-black/80 text-white text-[10px] font-bold tabular-nums">
                            {video.duration}
                          </span>
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center gap-2 text-[11px] text-[#5A6270] mb-2">
                              <span className="font-bold text-[#FF4B44]">
                                {tMediaType(video.type)}
                              </span>
                              <span>·</span>
                              <span>{tDate(video.date)}</span>
                              <span>·</span>
                              <span className="tabular-nums">
                                {video.views.toLocaleString('pt-PT')} views
                              </span>
                            </div>
                            <h4 className="font-bold text-sm text-[#111318] leading-snug group-hover:text-[#FF4B44] transition-colors line-clamp-2 mb-2">
                              {video.title}
                            </h4>
                            <p className="text-xs text-[#5A6270] line-clamp-2 leading-relaxed">
                              {video.description}
                            </p>
                          </div>
                          <div className="pt-3 mt-3 border-t border-[#F1F3F5] flex items-center justify-between text-[11px]">
                            <span className="font-semibold text-[#5A6270]">
                              {tNewsCat(video.category)}
                            </span>
                            <span className="font-bold text-[#FF4B44] flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                              <Play className="w-3 h-3 fill-current" />
                              Assistir vídeo
                            </span>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 px-4 bg-[#FAFAFA] rounded-[3px] border border-dashed border-[#D1D5DB]">
                    <Film className="w-8 h-8 text-[#9CA3AF] mx-auto mb-2" />
                    <p className="text-xs font-semibold text-[#374151]">
                      Sem vídeos registados exclusivamente para este clube no momento.
                    </p>
                    <p className="text-[11px] text-[#6B7280] mt-1">
                      Os resumos de jogos, conferências e transmissões do clube estarão disponíveis aqui.
                    </p>
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        {/* ================= TAB 7: HISTÓRIA & CONQUISTAS ================= */}
        {activeTab === 'historia' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {/* Institutional Heritage */}
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                <h2 className="font-display font-bold text-lg text-[#111318] pb-2.5 mb-4 border-b border-[#E4E6EB]">
                  {t('clubPortal.historyHeritage')}
                </h2>
                <dl className="space-y-3 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-[#F1F3F5]">
                    <dt className="text-[#5A6270]">{t('common.name')}</dt>
                    <dd className="font-bold text-[#111318]">{club.name}</dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F1F3F5]">
                    <dt className="text-[#5A6270]">{t('clubPortal.shortNameLabel')}</dt>
                    <dd className="font-bold text-[#111318]">{club.shortName}</dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F1F3F5]">
                    <dt className="text-[#5A6270]">{t('clubs.founded')}</dt>
                    <dd className="font-bold text-[#111318] tabular-nums">{club.founded}</dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F1F3F5]">
                    <dt className="text-[#5A6270]">{t('common.city')}</dt>
                    <dd className="font-bold text-[#111318]">
                      {flag} {club.city} ({club.country || 'Moçambique'})
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[#F1F3F5]">
                    <dt className="text-[#5A6270]">{t('clubPortal.stadium')}</dt>
                    <dd className="font-bold text-[#111318]">
                      {stadium?.name || '—'}
                    </dd>
                  </div>
                  <div className="flex justify-between py-1.5">
                    <dt className="text-[#5A6270]">{t('clubs.president')}</dt>
                    <dd className="font-bold text-[#111318]">{club.president}</dd>
                  </div>
                </dl>
              </div>

              {/* Titles Won */}
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                <h2 className="font-display font-bold text-lg text-[#111318] pb-2.5 mb-4 border-b border-[#E4E6EB] flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>{t('clubPortal.titlesWon')}</span>
                </h2>
                <div className="grid grid-cols-2 gap-3 mb-4 tabular-nums">
                  <div className="bg-[#F8F9FA] border border-[#E4E6EB] rounded-[3px] p-4 text-center">
                    <Trophy className="w-6 h-6 text-amber-500 mx-auto mb-1" />
                    <p className="font-display font-extrabold text-3xl text-[#111318]">
                      {club.titles}
                    </p>
                    <p className="text-[11px] font-semibold text-[#5A6270] mt-0.5">
                      {t('clubs.nationalTitles')}
                    </p>
                  </div>
                  <div className="bg-[#F8F9FA] border border-[#E4E6EB] rounded-[3px] p-4 text-center">
                    <Globe className="w-6 h-6 text-emerald-600 mx-auto mb-1" />
                    <p className="font-display font-extrabold text-3xl text-[#111318]">
                      {club.africanTitles || 0}
                    </p>
                    <p className="text-[11px] font-semibold text-[#5A6270] mt-0.5">
                      {t('clubs.cafTitles')}
                    </p>
                  </div>
                </div>

                {pastCafWins.length > 0 && (
                  <div className="space-y-1.5 text-xs">
                    {pastCafWins.map((entry) => {
                      const isWinner = entry.championId === club.id;
                      const other = getClub(isWinner ? entry.runnerUpId : entry.championId);
                      return (
                        <div
                          key={entry.season}
                          className="flex items-center justify-between px-3 py-2 bg-[#F8F9FA] border border-[#E4E6EB] rounded"
                        >
                          <span className="font-bold text-[#111318]">
                            {entry.season} ·{' '}
                            {isWinner
                              ? t('clubPortal.cafChampionBadge')
                              : t('clubPortal.cafFinalistBadge')}
                          </span>
                          <span className="text-[#5A6270] tabular-nums">
                            {entry.score} vs {other?.shortName || ''}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Career Records & System Competitions */}
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
              <h2 className="font-display font-bold text-lg text-[#111318] pb-2.5 mb-4 border-b border-[#E4E6EB]">
                {t('clubPortal.careerRecords')}
              </h2>
              <div className="flex flex-wrap gap-2">
                {clubCompetitions.map((comp) => (
                  <div
                    key={comp.id}
                    className="px-3.5 py-2 rounded-[3px] bg-[#F8F9FA] border border-[#E4E6EB] text-xs"
                  >
                    <span className="font-bold text-[#111318] block">{comp.name}</span>
                    <span className="text-[11px] text-[#5A6270]">
                      {tCat(comp.category)} · {comp.season} · {tStatus(comp.status)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Preserved Season History & Promotion/Relegation Movements */}
            {((club.seasonHistory && club.seasonHistory.length > 0) ||
              (club.movementLog && club.movementLog.length > 0)) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {club.seasonHistory && club.seasonHistory.length > 0 && (
                  <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                    <h2 className="font-display font-bold text-base text-[#111318] pb-2.5 mb-3 border-b border-[#E4E6EB]">
                      {t('clubPortal.historyBySeason')}
                    </h2>
                    <div className="space-y-2 text-xs">
                      {[...club.seasonHistory].reverse().map((entry, idx) => (
                        <div
                          key={`${entry.season}-${entry.competitionId}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded bg-[#F8F9FA] border border-[#E4E6EB]"
                        >
                          <div>
                            <p className="font-bold text-[#111318]">
                              {entry.season} · {entry.competitionName}
                            </p>
                            <p className="text-[11px] text-[#5A6270]">
                              {tCat(entry.category)}
                              {entry.finalPosition ? ` · ${entry.finalPosition}${t('clubPortal.placeSuffix')}` : ''}
                              {typeof entry.points === 'number' ? ` · ${entry.points} pts` : ''}
                            </p>
                          </div>
                          {entry.outcome && (
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                entry.outcome === 'promovido'
                                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                  : entry.outcome === 'despromovido'
                                  ? 'bg-red-50 text-red-800 border border-red-200'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {entry.outcome === 'promovido'
                                ? t('clubPortal.outcomePromoted')
                                : entry.outcome === 'despromovido'
                                ? t('clubPortal.outcomeRelegated')
                                : entry.outcome === 'campeao'
                                ? t('clubPortal.outcomeChampion')
                                : t('clubPortal.outcomeRetained')}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {club.movementLog && club.movementLog.length > 0 && (
                  <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5">
                    <h2 className="font-display font-bold text-base text-[#111318] pb-2.5 mb-3 border-b border-[#E4E6EB]">
                      {t('clubPortal.movementHistory')}
                    </h2>
                    <div className="space-y-2 text-xs">
                      {[...club.movementLog].reverse().map((mv) => (
                        <div
                          key={mv.id}
                          className="px-3 py-2 rounded bg-[#F8F9FA] border border-[#E4E6EB]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-bold ${
                                mv.type === 'promocao' ? 'text-[#0B6633]' : 'text-red-700'
                              }`}
                            >
                              {mv.type === 'promocao' ? t('clubPortal.movementPromotion') : t('clubPortal.movementRelegation')} ·{' '}
                              {mv.season} → {mv.nextSeason}
                            </span>
                            <span className="text-[10px] text-[#64748B] tabular-nums">
                              {mv.decidedAt.slice(0, 10)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#374151] mt-0.5">
                            {mv.fromCompetitionName} → <strong>{mv.toCompetitionName}</strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {selectedNews && (
        <NewsDetailModal article={selectedNews} onClose={() => setSelectedNews(null)} />
      )}
      {selectedMedia && (
        <MediaDetailModal item={selectedMedia} onClose={() => setSelectedMedia(null)} />
      )}
      {selectedPerson && (
        <PersonProfileModal
          person={selectedPerson}
          onClose={() => setSelectedPerson(null)}
          onSelectClub={onSelectClub}
        />
      )}
      {teamPhotoModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => setTeamPhotoModalOpen(false)}
        >
          <div
            className="bg-white border border-[#CBD5E1] rounded-md w-full max-w-lg overflow-hidden text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#022C16] text-white">
              <h3 className="font-display font-bold text-base">
                {t('clubPortal.officialPhotoModalTitle')} — {club.shortName}
              </h3>
              <button
                type="button"
                onClick={() => setTeamPhotoModalOpen(false)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              {photoError && (
                <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-900 font-semibold">
                  {photoError}
                </div>
              )}
              <div className="relative h-36 rounded overflow-hidden border border-[#CBD5E1] bg-[#0F172A]">
                {photoDraftUrl ? (
                  <img
                    src={photoDraftUrl}
                    alt={club.shortName}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-white/60">
                    {t('clubPortal.teamPhotoUnavailable')}
                  </div>
                )}
              </div>
              <label className="block">
                <span className="font-semibold block mb-1">{t('clubPortal.photoUploadLabel')}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') setPhotoDraftUrl(reader.result);
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">{t('clubPortal.photoUrlLabel')}</span>
                <input
                  value={photoDraftUrl.startsWith('data:') ? '' : photoDraftUrl}
                  placeholder="https://..."
                  onChange={(e) => setPhotoDraftUrl(e.target.value)}
                  className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">{t('clubPortal.photoCaptionLabel')}</span>
                <input
                  value={photoDraftCaption}
                  onChange={(e) => setPhotoDraftCaption(e.target.value)}
                  placeholder={`${t('clubPortal.teamPhotoDefaultCaption')} · ${club.name}`}
                  className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
                />
              </label>
            </div>
            <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  const res = updateClubTeamPhoto(club.id, '', '');
                  if (!res.ok) {
                    setPhotoError(res.error || t('clubPortal.photoRemoveErr'));
                    return;
                  }
                  setTeamPhotoModalOpen(false);
                }}
                className="px-3 py-1.5 rounded border border-red-200 text-red-700 font-semibold cursor-pointer"
              >
                {t('clubPortal.photoRemoveBtn')}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTeamPhotoModalOpen(false)}
                  className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white font-semibold cursor-pointer"
                >
                  {t('clubPortal.photoCancelBtn')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const res = updateClubTeamPhoto(club.id, photoDraftUrl, photoDraftCaption);
                    if (!res.ok) {
                      setPhotoError(res.error || t('clubPortal.photoSaveErr'));
                      return;
                    }
                    setTeamPhotoModalOpen(false);
                  }}
                  className="px-4 py-1.5 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold cursor-pointer"
                >
                  {t('clubPortal.photoSaveBannerBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
