import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Flag,
  GraduationCap,
  Lock,
  MapPin,
  Megaphone,
  Newspaper,
  Play,
  RotateCcw,
  Shield,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import heroStadiumBall from '../../assets/images/hero_stadium_ball_1798279996810.jpg';
import newsTrainingPlayers from '../../assets/images/news_training_players_1798279998389.jpg';
import newsPitchAction from '../../assets/images/news_pitch_action_1798279999067.jpg';
import newsStadiumAerial from '../../assets/images/news_stadium_aerial_1798280000021.jpg';
import mediaMatchDuel from '../../assets/images/media_match_duel_1798279998726.jpg';
import liveFlagFans from '../../assets/images/live_flag_fans_1798279998555.jpg';
import womenMatchDuel from '../../assets/images/women_match_duel_1798792627511.jpg';
import womenPlayerInterview from '../../assets/images/women_player_interview_1798792627379.jpg';
import womenTeamCelebration from '../../assets/images/women_team_celebration_1798792626649.jpg';
import womenAttackAction from '../../assets/images/women_attack_action_1798792627854.jpg';
import { useLiveNow } from '../../hooks/useLiveNow';
import { useMocambola } from '../../store/MocambolaContext';
import { LeagueLevel, Match, MediaItem, NewsArticle, Player, PortalPageId } from '../../types';
import {
  isCompetitionBlockedForPublic,
  isLeagueLevelBlockedForPublic,
  isPlayerBlockedForPublic,
} from '../../utils/competitionEngine';
import {
  computeStandings,
  getCompetitionLeagueScope,
  getLiveMatchClock,
  LEAGUE_LEVELS,
  MOZAMBIQUE_DISTRICTS,
  PROVINCES,
  resolveOriginInfo,
} from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';
import { BrandMark } from '../shared/BrandMark';
import { FavoriteTeamHub, GuestBasicBanner } from './FavoriteTeamHub';
import { TopScorersShowcase } from './TopScorersShowcase';

interface PortalHomeProps {
  onNavigate: (
    page: PortalPageId,
    opts?: {
      matchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
      clubId?: string;
      competitionId?: string;
      leagueLevel?: LeagueLevel;
    }
  ) => void;
  onOpenAdmin: () => void;
  onSelectMatch: (match: Match) => void;
  onSelectNews: (article: NewsArticle) => void;
  onSelectMedia: (item: MediaItem) => void;
  onSelectPlayer: (player: Player) => void;
  onOpenAuth: (mode?: 'register' | 'login', reason?: string) => void;
  onOpenNotifications: () => void;
  onOpenChangeTeam: () => void;
}

const NEWS_FALLBACK_PHOTOS = [
  newsTrainingPlayers,
  newsPitchAction,
  newsStadiumAerial,
  mediaMatchDuel,
  heroStadiumBall,
];

const HERO_FALLBACK_PHOTOS = [
  heroStadiumBall,
  mediaMatchDuel,
  newsStadiumAerial,
  newsTrainingPlayers,
  newsPitchAction,
];

const MEDIA_FALLBACK_PHOTOS = [
  mediaMatchDuel,
  newsPitchAction,
  liveFlagFans,
  newsTrainingPlayers,
  newsStadiumAerial,
];

const WOMEN_FALLBACK_PHOTOS = [
  womenMatchDuel,
  womenPlayerInterview,
  womenTeamCelebration,
  womenAttackAction,
];

const OBSOLETE_ASSET_RE = /(image_(08de1745|3e61d8f2|463f03f6|407973db)\.png|women_soccer_)/i;

function newsBadgeClasses(category: NewsArticle['category']): string {
  switch (category) {
    case 'Transferências':
      return 'bg-[#0B6633] text-white';
    case 'Moçambola':
    case 'Taça':
      return 'bg-[#0B4A9E] text-white';
    case 'Comunicado':
      return 'bg-[#0B6633] text-white';
    case 'Feminino':
      return 'bg-pink-700 text-white';
    case 'Formação':
      return 'bg-[#E02424] text-white';
    default:
      return 'bg-[#0B6633] text-white';
  }
}

export const PortalHome: React.FC<PortalHomeProps> = ({
  onNavigate,
  onSelectMatch,
  onSelectNews,
  onSelectMedia,
  onSelectPlayer,
  onOpenAuth,
  onOpenNotifications,
  onOpenChangeTeam,
}) => {
  const {
    state,
    publicUser,
    getClub,
    getCompetition,
    t,
    tShortDate,
    tNewsCat,
    tStatus,
    tNews,
    tMedia,
    tComp,
    tDynamic,
  } = useMocambola();
  const [heroSlide, setHeroSlide] = useState(0);
  const [heroPaused, setHeroPaused] = useState(false);
  const [highlightsPage, setHighlightsPage] = useState(0);
  const [leagueFilter, setLeagueFilter] = useState<'all' | LeagueLevel>('all');
  const [provinceFilter, setProvinceFilter] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('');

  useEffect(() => {
    setHeroSlide(0);
    setHighlightsPage(0);
  }, [leagueFilter, provinceFilter, districtFilter]);

  const getItemOrigin = (params: {
    competitionId?: string;
    clubId?: string;
    leagueScope?: LeagueLevel;
    province?: string;
    district?: string;
    schoolId?: string;
  }) =>
    resolveOriginInfo({
      ...params,
      competitions: state.competitions,
      clubs: state.clubs,
      schools: state.schools,
    });

  const matchesActiveFilter = (origin: ReturnType<typeof resolveOriginInfo>) => {
    if (leagueFilter === 'all' && isLeagueLevelBlockedForPublic(origin.league, state)) return false;
    if (leagueFilter !== 'all' && origin.league !== leagueFilter) return false;
    if (
      leagueFilter !== 'all' &&
      leagueFilter !== 'nacional' &&
      provinceFilter &&
      origin.province !== provinceFilter
    ) {
      return false;
    }
    if (
      (leagueFilter === 'distrital' || leagueFilter === 'escolar') &&
      districtFilter &&
      origin.district !== districtFilter
    ) {
      return false;
    }
    return true;
  };

  // Public-only editorial lists (across active public leagues when 'all', or filtered)
  const publishedNews = useMemo(
    () =>
      state.news
        .filter((n) => !n.status || n.status === 'publicado')
        .filter((n) =>
          matchesActiveFilter(
            getItemOrigin({
              competitionId: n.competitionId,
              clubId: n.clubId,
              leagueScope: n.leagueScope,
              province: n.province,
              district: n.district,
              schoolId: n.schoolId,
            })
          )
        )
        .map((n) => tNews(n)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.news, state.competitions, state.clubs, state.schools, state.leagueVisibility, tNews, leagueFilter, provinceFilter, districtFilter]
  );

  const publishedMedia = useMemo(
    () =>
      state.media
        .filter((m) => !m.status || m.status === 'publicado')
        .filter((m) =>
          matchesActiveFilter(
            getItemOrigin({
              competitionId: m.competitionId,
              clubId: m.clubId,
              leagueScope: m.leagueScope,
              province: m.province,
              district: m.district,
              schoolId: m.schoolId,
            })
          )
        )
        .map((m) => tMedia(m)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.media, state.competitions, state.clubs, state.schools, state.leagueVisibility, tMedia, leagueFilter, provinceFilter, districtFilter]
  );

  // Featured hero carousel slides (up to 6 published/featured articles across selected competitions)
  const heroSlides = useMemo(() => {
    const featured = publishedNews.filter((n) => n.featured);
    const others = publishedNews.filter((n) => !n.featured);
    return [...featured, ...others].slice(0, 6);
  }, [publishedNews]);

  useEffect(() => {
    if (heroSlides.length <= 1 || heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroSlide((prev) => (prev + 1) % heroSlides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroSlides.length, heroPaused]);

  const activeSlideIndex = heroSlides.length ? heroSlide % heroSlides.length : 0;
  const activeHero = heroSlides[activeSlideIndex];
  const activeHeroClub = activeHero?.clubId ? getClub(activeHero.clubId) : undefined;
  const activeHeroOrigin = activeHero
    ? getItemOrigin({
        competitionId: activeHero.competitionId,
        clubId: activeHero.clubId,
        leagueScope: activeHero.leagueScope,
        province: activeHero.province,
        district: activeHero.district,
        schoolId: activeHero.schoolId,
      })
    : undefined;

  // Latest News block: 1 lead card + 3 stacked compact cards
  const latestNewsPool = useMemo(() => {
    const nonHero = activeHero
      ? publishedNews.filter((n) => n.id !== activeHero.id)
      : publishedNews;
    return (nonHero.length >= 4 ? nonHero : publishedNews).slice(0, 4);
  }, [publishedNews, activeHero]);

  const leadLatestNews = latestNewsPool[0];
  const compactLatestNews = latestNewsPool.slice(1, 4);

  // Competitions: prefer active national league; if in Jan 1 standby mode with no matches yet, consult archived past season cleanly
  const activeNationalComp = useMemo(
    () => state.competitions.find((c) => !c.archived && c.category === 'nacional'),
    [state.competitions]
  );
  const archivedNationalComp = useMemo(
    () => state.competitions.find((c) => c.archived && c.category === 'nacional'),
    [state.competitions]
  );
  const isStandbySeasonAwaitingTeams = useMemo(() => {
    if (!activeNationalComp || !activeNationalComp.awaitingTeamsUpdate) return false;
    return !state.matches.some((m) => m.competitionId === activeNationalComp.id);
  }, [activeNationalComp, state.matches]);

  const mocComp = useMemo(() => {
    const found =
      (isStandbySeasonAwaitingTeams && archivedNationalComp
        ? archivedNationalComp
        : activeNationalComp) ||
      state.competitions.find((c) => c.id === 'comp-mocambola-2026') ||
      state.competitions[0];
    return found ? tComp(found) : undefined;
  }, [isStandbySeasonAwaitingTeams, archivedNationalComp, activeNationalComp, state.competitions, tComp]);
  const tacaComp = useMemo(() => {
    const found =
      state.competitions.find((c) => !c.archived && c.category === 'taca') ||
      state.competitions.find((c) => c.category === 'taca');
    return found ? tComp(found) : undefined;
  }, [state.competitions, tComp]);

  // Filtered domestic competitions matching current public filter bar
  const filteredCompetitions = useMemo(
    () =>
      state.competitions.filter((c) => {
        if (c.category === 'africano') return false;
        if (c.archived) return false;
        if (isCompetitionBlockedForPublic(c, state)) return false;
        return matchesActiveFilter(
          getItemOrigin({
            competitionId: c.id,
            leagueScope: c.leagueScope,
            province: c.province,
            district: c.district,
            schoolId: c.schoolId,
          })
        );
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.competitions, state.clubs, state.schools, state.leagueVisibility, leagueFilter, provinceFilter, districtFilter]
  );

  const standingsComp = useMemo(() => {
    if (leagueFilter === 'all' || leagueFilter === 'nacional') {
      return mocComp;
    }
    const found =
      filteredCompetitions.find((c) => state.matches.some((m) => m.competitionId === c.id)) ||
      filteredCompetitions[0];
    return found ? tComp(found) : mocComp;
  }, [leagueFilter, mocComp, filteredCompetitions, state.matches, tComp]);

  const standingsCompOrigin = standingsComp
    ? getItemOrigin({
        competitionId: standingsComp.id,
        leagueScope: standingsComp.leagueScope,
        province: standingsComp.province,
        district: standingsComp.district,
        schoolId: standingsComp.schoolId,
      })
    : undefined;

  const mocStandings = useMemo(
    () => (standingsComp ? computeStandings(standingsComp, state.matches, state.clubs) : []),
    [standingsComp, state.matches, state.clubs]
  );

  const filteredCompIds = useMemo(
    () => new Set(filteredCompetitions.map((c) => c.id)),
    [filteredCompetitions]
  );

  // Provincial, district, and school competitions feeding MOÇAMBOLA (excluding blocked levels)
  const provincialComps = useMemo(() => {
    const items = state.competitions
      .filter((c) => {
        if (c.archived || c.category === 'africano') return false;
        if (isCompetitionBlockedForPublic(c, state)) return false;
        const scope = getCompetitionLeagueScope(c);
        if (leagueFilter === 'all') {
          return scope === 'provincial' || scope === 'distrital' || scope === 'escolar';
        }
        return filteredCompIds.has(c.id);
      })
      .map((c) => tComp(c));
    return items.slice(0, 9);
  }, [state.competitions, state.leagueVisibility, tComp, leagueFilter, filteredCompIds]);

  // Top-performing Mozambican players from active public domestic clubs ("Rumo aos Mambas")
  const mambasStandouts = useMemo(() => {
    const publicPlayers = state.players.filter((p) => !isPlayerBlockedForPublic(p, state.clubs, state));
    const mozPlayers = publicPlayers.filter((p) => {
      const nat = (p.nationality || '').toLowerCase();
      return nat.includes('moçamb') || nat.includes('mocamb') || nat.includes('mozamb');
    });
    const pool = mozPlayers.length >= 3 ? mozPlayers : publicPlayers;
    return [...pool]
      .sort((a, b) => b.goals * 2 + b.assists - (a.goals * 2 + a.assists))
      .slice(0, 3);
  }, [state.players, state.clubs, state.leagueVisibility]);

  // Featured Match (live match preferred in selected scope, else latest finished, else fallback)
  const featuredMatch = useMemo(() => {
    const scopedList = state.matches.filter((m) => filteredCompIds.has(m.competitionId));
    const liveScoped = scopedList.find((m) => m.status === 'em_direto');
    if (liveScoped) return liveScoped;
    const prefMatches = standingsComp
      ? scopedList.filter((m) => m.competitionId === standingsComp.id)
      : scopedList;
    const finished = [...(prefMatches.length ? prefMatches : scopedList)]
      .filter((m) => m.status === 'terminado')
      .sort((a, b) => b.date.localeCompare(a.date));
    if (finished[0]) return finished[0];
    return scopedList[0] || state.matches[0];
  }, [state.matches, standingsComp, filteredCompIds]);

  const rawFeaturedComp = featuredMatch ? getCompetition(featuredMatch.competitionId) : standingsComp;
  const featuredComp = rawFeaturedComp ? tComp(rawFeaturedComp) : undefined;
  const featuredHome = featuredMatch ? getClub(featuredMatch.homeClubId) : undefined;
  const featuredAway = featuredMatch ? getClub(featuredMatch.awayClubId) : undefined;
  const featuredOrigin = featuredMatch
    ? getItemOrigin({ competitionId: featuredMatch.competitionId, clubId: featuredMatch.homeClubId })
    : undefined;
  const nowMs = useLiveNow(Boolean(featuredMatch && featuredMatch.status === 'em_direto' && !featuredMatch.livePausedAt));
  const featuredLiveClock = featuredMatch && featuredMatch.status === 'em_direto' ? getLiveMatchClock(featuredMatch, nowMs) : null;

  // Upcoming Matches & Recent Results integrated across the 4 competitions (or active filter)
  const upcomingPool = useMemo(() => {
    const scoped = state.matches.filter(
      (m) => m.id !== featuredMatch?.id && filteredCompIds.has(m.competitionId)
    );
    const scheduled = scoped
      .filter((m) => m.status === 'agendado')
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    const others = scoped
      .filter((m) => m.status !== 'agendado')
      .sort((a, b) => b.date.localeCompare(a.date));

    // When 'all' leagues are active, interleave matches from active public competitions
    if (leagueFilter === 'all') {
      const pickByLeague = (list: Match[]) => {
        const out: Match[] = [];
        const used = new Set<string>();
        const levels: LeagueLevel[] = (['nacional', 'provincial', 'distrital', 'escolar'] as LeagueLevel[]).filter(
          (lv) => !isLeagueLevelBlockedForPublic(lv, state)
        );
        levels.forEach((lv) => {
          const hit = list.find((m) => {
            const c = getCompetition(m.competitionId);
            return c && getCompetitionLeagueScope(c) === lv && !used.has(m.id);
          });
          if (hit) {
            out.push(hit);
            used.add(hit.id);
          }
        });
        list.forEach((m) => {
          if (!used.has(m.id)) out.push(m);
        });
        return out;
      };
      return pickByLeague([...scheduled, ...others]).slice(0, 12);
    }

    return [...scheduled, ...others].slice(0, 12);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.matches, state.leagueVisibility, featuredMatch?.id, filteredCompIds, leagueFilter]);

  const upcomingMatchesCard = useMemo(() => upcomingPool.slice(0, 3), [upcomingPool]);

  const highlightChunkSize = 3;
  const totalHighlightPages = Math.max(1, Math.ceil(upcomingPool.length / highlightChunkSize));
  const safeHighlightPage = highlightsPage % totalHighlightPages;
  const visibleHighlights = upcomingPool.slice(
    safeHighlightPage * highlightChunkSize,
    safeHighlightPage * highlightChunkSize + highlightChunkSize
  );

  // Multimedia Spotlight (1 main video + 2 photo cards)
  const featuredVideoItem = useMemo(
    () =>
      publishedMedia.find((m) => m.type === 'video' || m.type === 'destaque') ||
      publishedMedia[0],
    [publishedMedia]
  );

  const photoItems = useMemo(() => {
    const photos = publishedMedia.filter((m) => m.type === 'foto');
    const rest = publishedMedia.filter((m) => m.id !== featuredVideoItem?.id);
    const pool = [...photos, ...rest].filter((m, idx, arr) => arr.findIndex((x) => x.id === m.id) === idx);
    return pool.slice(0, 2);
  }, [publishedMedia, featuredVideoItem?.id]);

  const extraPhotosCount = useMemo(
    () => Math.max(12, publishedMedia.length * 6 + 2),
    [publishedMedia.length]
  );

  // Top 4 awarded scorers (consults past-season archive during Jan 1 standby mode; hides blocked distrital/escolar players)
  const topScorers = useMemo(() => {
    const publicPlayers = state.players.filter((p) => !isPlayerBlockedForPublic(p, state.clubs, state));
    if (isStandbySeasonAwaitingTeams && standingsComp?.archived) {
      const archive = state.playerSeasonArchives?.find((a) => a.season === standingsComp.season);
      if (archive && archive.players.length > 0) {
        const archiveMap = new Map(archive.players.map((e) => [e.playerId, e]));
        const restored = publicPlayers
          .filter((p) => archiveMap.has(p.id) || standingsComp.clubIds.includes(p.clubId))
          .map((p) => {
            const entry = archiveMap.get(p.id);
            return entry
              ? {
                  ...p,
                  clubId: entry.clubId,
                  goals: entry.goals,
                  assists: entry.assists,
                  shots: entry.shots,
                  passes: entry.passes,
                  minutes: entry.minutes,
                  saves: entry.saves,
                  yellowCards: entry.yellowCards,
                  redCards: entry.redCards,
                }
              : p;
          });
        return [...restored].sort((a, b) => b.goals - a.goals).slice(0, 4);
      }
    }
    const pool = standingsComp
      ? publicPlayers.filter((p) => standingsComp.clubIds.includes(p.clubId))
      : publicPlayers;
    return [...pool].sort((a, b) => b.goals - a.goals).slice(0, 4);
  }, [state.players, state.clubs, state.leagueVisibility, state.playerSeasonArchives, isStandbySeasonAwaitingTeams, standingsComp]);

  // 9-Tile Horizontal Quick Access Bar matching visual reference
  const quickBarItems: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    iconClass: string;
    customIcon?: React.ReactNode;
    action: () => void;
  }[] = [
    {
      label: `MOÇAMBOLA ${t('home.principalSuffix')}`,
      icon: Trophy,
      customIcon: <BrandMark size={28} />,
      iconClass: 'text-amber-500',
      action: () => onNavigate('standings', { competitionId: mocComp?.id }),
    },
    {
      label: t('homeNat.provTile'),
      icon: MapPin,
      iconClass: 'text-[#0B6633]',
      action: () => {
        const el = document.getElementById('fases-provinciais');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else onNavigate('competitions');
      },
    },
    {
      label: t('homeNat.mambasTile'),
      icon: Flag,
      iconClass: 'text-[#C8102E]',
      action: () => {
        const el = document.getElementById('selecao-mambas');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        else onNavigate('players');
      },
    },
    {
      label: t('home.tacaMocambique'),
      icon: Trophy,
      iconClass: 'text-amber-600',
      action: () => onNavigate('standings', { competitionId: tacaComp?.id || 'comp-taca-2026' }),
    },
    {
      label: t('nav.standings'),
      icon: BarChart3,
      iconClass: 'text-[#0B6633]',
      action: () => onNavigate('standings', { competitionId: mocComp?.id }),
    },
    {
      label: t('matches.results'),
      icon: Calendar,
      iconClass: 'text-[#0B6633]',
      action: () => onNavigate('matches', { matchesTab: 'resultados' }),
    },
    {
      label: t('nav.clubs'),
      icon: Users,
      iconClass: 'text-[#0B6633]',
      action: () => onNavigate('clubs'),
    },
    {
      label: t('nav.players'),
      icon: User,
      iconClass: 'text-[#0B6633]',
      action: () => onNavigate('players'),
    },
    {
      label: t('nav.media'),
      icon: Camera,
      iconClass: 'text-[#0B6633]',
      action: () => onNavigate('media'),
    },
  ];

  const isWomenFootballItem = (item?: {
    category?: string;
    competitionId?: string;
    clubId?: string;
    title?: string;
  }) => {
    if (!item) return false;
    if (item.category === 'Feminino') return true;
    const club = item.clubId ? getClub(item.clubId) : undefined;
    if (club?.isWomen) return true;
    const comp = item.competitionId ? getCompetition(item.competitionId) : undefined;
    if (comp?.gender === 'Feminino' || /fem/i.test(item.competitionId || '')) return true;
    return /\bfeminin[ao]s?\b|\bliga feminina\b|\btoureiras\b/i.test(item.title || '');
  };

  const assetKey = (url: string) =>
    (url.split('/').pop() || url).replace(/-[A-Za-z0-9_-]{6,}(\.\w+)$/, '$1');

  const isWomenPhotoUrl = (url: string) =>
    WOMEN_FALLBACK_PHOTOS.includes(url) || /^women_/i.test(assetKey(url));

  const pickNonRepeatingPhoto = (
    pool: string[],
    startIdx: number,
    usedPhotos?: Set<string>
  ): string => {
    if (usedPhotos) {
      for (let offset = 0; offset < pool.length; offset++) {
        const candidate = pool[(startIdx + offset) % pool.length];
        if (!usedPhotos.has(assetKey(candidate))) {
          usedPhotos.add(assetKey(candidate));
          return candidate;
        }
      }
    }
    const chosen = pool[startIdx % pool.length];
    usedPhotos?.add(assetKey(chosen));
    return chosen;
  };

  const pickWomenPhoto = (title: string | undefined, idx: number, usedPhotos?: Set<string>) => {
    const text = (title || '').toLowerCase();
    let preferred: string | undefined;
    if (/entrevista|cidália|cuta/.test(text)) preferred = womenPlayerInterview;
    else if (/lichinga|celebra|festa/.test(text)) preferred = womenTeamCelebration;
    else if (/black bulls|sitoe|toureiras/.test(text)) preferred = womenAttackAction;
    else if (/duelo|líderes|costa do sol/.test(text)) preferred = womenMatchDuel;

    if (preferred && (!usedPhotos || !usedPhotos.has(assetKey(preferred)))) {
      usedPhotos?.add(assetKey(preferred));
      return preferred;
    }
    return pickNonRepeatingPhoto(WOMEN_FALLBACK_PHOTOS, idx, usedPhotos);
  };

  const getNewsImg = (
    article: NewsArticle | undefined,
    fallbackIdx: number,
    pool: string[],
    usedPhotos?: Set<string>
  ) => {
    if (!article) return pickNonRepeatingPhoto(pool, fallbackIdx, usedPhotos);
    const explicit = article.imageUrl && !OBSOLETE_ASSET_RE.test(article.imageUrl) ? article.imageUrl : undefined;
    if (isWomenFootballItem(article)) {
      if (explicit && isWomenPhotoUrl(explicit)) {
        usedPhotos?.add(assetKey(explicit));
        return explicit;
      }
      return pickWomenPhoto(article.title, fallbackIdx, usedPhotos);
    }
    if (explicit) {
      usedPhotos?.add(assetKey(explicit));
      return explicit;
    }
    return pickNonRepeatingPhoto(pool, fallbackIdx, usedPhotos);
  };

  const getMediaImg = (item: MediaItem | undefined, fallbackIdx: number, usedPhotos?: Set<string>) => {
    if (!item) return pickNonRepeatingPhoto(MEDIA_FALLBACK_PHOTOS, fallbackIdx, usedPhotos);
    const isVideoUrl =
      !!item.mediaUrl &&
      (item.mediaUrl.startsWith('data:video') || /\.(mp4|webm|ogg)(\?|$)/i.test(item.mediaUrl));
    const explicit =
      item.mediaUrl && !isVideoUrl && !OBSOLETE_ASSET_RE.test(item.mediaUrl)
        ? item.mediaUrl
        : undefined;
    if (isWomenFootballItem(item)) {
      if (explicit && isWomenPhotoUrl(explicit)) {
        usedPhotos?.add(assetKey(explicit));
        return explicit;
      }
      return pickWomenPhoto(item.title, fallbackIdx, usedPhotos);
    }
    if (explicit) {
      usedPhotos?.add(assetKey(explicit));
      return explicit;
    }
    return pickNonRepeatingPhoto(MEDIA_FALLBACK_PHOTOS, fallbackIdx, usedPhotos);
  };

  const usedPortalPhotos = new Set<string>();
  const resolvedHeroImg = getNewsImg(activeHero, activeSlideIndex, HERO_FALLBACK_PHOTOS, usedPortalPhotos);
  const resolvedLeadNewsImg = getNewsImg(leadLatestNews, 0, NEWS_FALLBACK_PHOTOS, usedPortalPhotos);
  const resolvedCompactNewsImgs = compactLatestNews.map((article, idx) =>
    getNewsImg(article, idx + 1, NEWS_FALLBACK_PHOTOS, usedPortalPhotos)
  );
  const resolvedFeaturedVideoImg = getMediaImg(featuredVideoItem, 0, usedPortalPhotos);
  const resolvedPhotoGalleryImgs = photoItems.map((item, idx) =>
    getMediaImg(item, idx + 1, usedPortalPhotos)
  );

  return (
    <div className="bg-[#F4F6F9]/25">
      <div className="w-full px-4 sm:px-5 lg:px-6 py-5 space-y-5">
        {isStandbySeasonAwaitingTeams && activeNationalComp && (
          <div className="rounded-xl border border-amber-200 bg-amber-50/95 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 shadow-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 text-[#0B6633] shrink-0" />
              <p className="leading-snug">
                <strong>
                  {activeNationalComp.season} {t('home.standbyTitle')}:
                </strong>{' '}
                {t('home.standbyDesc')} ({mocComp?.season}).
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('standings', { competitionId: mocComp?.id })}
                className="px-3 py-1.5 rounded-lg bg-[#0B6633] hover:bg-[#085228] text-white font-bold transition-colors cursor-pointer"
              >
                {t('home.consultSeason')} {mocComp?.season}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('competitions')}
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold transition-colors cursor-pointer"
              >
                {t('home.viewComps')}
              </button>
            </div>
          </div>
        )}
        {/* PUBLIC COMPETITIONS FILTER BAR (ALL 4 LEAGUES INTEGRATED WITHOUT LOGIN) */}
        <section className="rounded-2xl bg-white border border-[#E5E7EB] shadow-xs px-4 py-3 flex flex-col gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0B6633]">
                <Filter className="w-3.5 h-3.5" />
                Competições Integradas
              </span>
              <span className="text-[11px] text-[#6B7280] font-medium">
                Consulta pública livre · Nacional, Provincial, Distrital e Jogos Escolares
              </span>
            </div>

            {(leagueFilter !== 'all' || provinceFilter || districtFilter) && (
              <button
                type="button"
                onClick={() => {
                  setLeagueFilter('all');
                  setProvinceFilter('');
                  setDistrictFilter('');
                }}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0B6633] hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Limpar filtros
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setLeagueFilter('all');
                setProvinceFilter('');
                setDistrictFilter('');
              }}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                leagueFilter === 'all'
                  ? 'bg-[#111827] border-[#111827] text-white'
                  : 'bg-[#F8FAFC] border-[#D1D5DB] text-[#374151] hover:border-[#111827]'
              }`}
            >
              Todas as Competições
            </button>

            {LEAGUE_LEVELS.map((lv) => {
              const active = leagueFilter === lv.id;
              const blocked = isLeagueLevelBlockedForPublic(lv.id, state);
              return (
                <button
                  key={lv.id}
                  type="button"
                  title={blocked ? `${lv.label} — Em Desenvolvimento` : lv.label}
                  onClick={() => {
                    if (blocked) {
                      onNavigate('league', { leagueLevel: lv.id });
                      return;
                    }
                    setLeagueFilter(lv.id);
                    if (lv.id === 'nacional') {
                      setProvinceFilter('');
                      setDistrictFilter('');
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer ${
                    blocked
                      ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                      : active
                      ? `${lv.badgeClass} border-transparent shadow-xs`
                      : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#0B6633]'
                  }`}
                >
                  {lv.id === 'escolar' && <GraduationCap className="w-3.5 h-3.5" />}
                  <span>{lv.label}</span>
                  {blocked && <Lock className="w-3 h-3 shrink-0" />}
                </button>
              );
            })}

            {leagueFilter !== 'all' && leagueFilter !== 'nacional' && (
              <div className="flex flex-wrap items-center gap-2 ms-auto">
                <select
                  aria-label={t('common.province')}
                  value={provinceFilter}
                  onChange={(e) => {
                    setProvinceFilter(e.target.value);
                    setDistrictFilter('');
                  }}
                  className="text-xs border border-[#D1D5DB] rounded-lg px-2.5 py-1.5 bg-white font-semibold text-[#111827]"
                >
                  <option value="">Todas as Províncias</option>
                  {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>

                {(leagueFilter === 'distrital' || leagueFilter === 'escolar') && (
                  <select
                    aria-label="Distrito"
                    value={districtFilter}
                    onChange={(e) => setDistrictFilter(e.target.value)}
                    className="text-xs border border-[#D1D5DB] rounded-lg px-2.5 py-1.5 bg-white font-semibold text-[#111827]"
                  >
                    <option value="">Todos os Distritos</option>
                    {(provinceFilter && MOZAMBIQUE_DISTRICTS[provinceFilter]
                      ? MOZAMBIQUE_DISTRICTS[provinceFilter]
                      : Object.values(MOZAMBIQUE_DISTRICTS).flat()
                    ).map((d) => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                )}
              </div>
            )}

            {leagueFilter !== 'all' && (
              <button
                type="button"
                onClick={() => onNavigate('league', { leagueLevel: leagueFilter })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-extrabold transition-colors cursor-pointer ms-auto"
              >
                <span>Abrir Página Independente</span>
                <ChevronRight className="w-3.5 h-3.5 text-[#F5C518]" />
              </button>
            )}
          </div>
        </section>

        {/* ROW 1: HERO NEWS SLIDER + (FEATURED MATCH & UPCOMING MATCHES) */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.68fr_1fr] gap-5 items-stretch">
          {/* LEFT: FEATURED NEWS SLIDER */}
          <div
            onMouseEnter={() => setHeroPaused(true)}
            onMouseLeave={() => setHeroPaused(false)}
            className="relative rounded-2xl overflow-hidden shadow-md bg-[#0B1220] min-h-[340px] sm:min-h-[395px] group"
          >
            <img
              src={resolvedHeroImg}
              alt={activeHero?.title || 'MOÇAMBOLA'}
              className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#070D19]/90 via-[#070D19]/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#070D19]/85 via-transparent to-transparent" />

            {/* Left / Right Arrows */}
            {heroSlides.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setHeroSlide((i) => (i - 1 + heroSlides.length) % heroSlides.length)
                  }
                  aria-label={t('home.prevSlide')}
                  className="absolute start-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() => setHeroSlide((i) => (i + 1) % heroSlides.length)}
                  aria-label={t('home.nextSlide')}
                  className="absolute end-3 top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-black/45 hover:bg-black/75 text-white flex items-center justify-center border border-white/15 transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            {/* Foreground Text & Yellow CTA */}
            {activeHero ? (
              <div className="relative z-[5] w-full h-full p-6 sm:p-9 lg:px-14 flex flex-col justify-end items-start text-start">
                <div className="flex flex-wrap items-center gap-2 mb-3">
                  <span className="inline-flex w-fit px-2.5 py-0.5 rounded bg-[#0B6633] text-white text-[11px] font-extrabold uppercase tracking-wider shadow">
                    {tNewsCat(activeHero.category)}
                  </span>
                  {activeHeroOrigin && (
                    <span className={`inline-flex w-fit px-2.5 py-0.5 rounded text-[11px] font-extrabold shadow ${activeHeroOrigin.badgeClass}`}>
                      {activeHeroOrigin.originText}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onSelectNews(activeHero)}
                  className="text-start cursor-pointer group/title"
                >
                  <h1 className="font-display font-extrabold text-2xl sm:text-4xl text-white leading-[1.08] max-w-xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)] group-hover/title:text-[#F5C518] transition-colors">
                    {activeHero.title}
                  </h1>
                </button>
                <p className="mt-2.5 text-xs sm:text-sm text-white/90 leading-relaxed max-w-lg line-clamp-2 drop-shadow">
                  {activeHero.summary}
                </p>

                <div className="mt-4 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onSelectNews(activeHero)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-xs font-extrabold shadow-md transition-colors cursor-pointer"
                  >
                    <span>{t('home.readNews')}</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <span className="text-[11px] text-white/80 font-medium">
                    {tShortDate(activeHero.date)} · {activeHero.author}
                    {activeHeroClub ? ` · ${activeHeroClub.shortName}` : ''}
                  </span>
                </div>
              </div>
            ) : (
              <div className="relative z-[5] w-full h-full p-6 sm:p-9 flex flex-col justify-end items-start text-start">
                <p className="font-display font-bold text-xl text-white">
                  Sem notícias publicadas para este filtro territorial.
                </p>
              </div>
            )}

            {/* Pagination Dots */}
            {heroSlides.length > 1 && (
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5">
                {heroSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    onClick={() => setHeroSlide(idx)}
                    aria-label={`Slide ${idx + 1}`}
                    className={`h-2 rounded-full transition-all cursor-pointer ${
                      idx === activeSlideIndex ? 'w-5 bg-[#F5C518]' : 'w-2 bg-white/55 hover:bg-white'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* RIGHT COLUMN: FEATURED MATCH CARD + UPCOMING MATCHES CARD */}
          <div className="flex flex-col gap-4">
            {/* Card 1: Jogo em Destaque */}
            {featuredMatch && (
              <div className="rounded-2xl bg-white shadow-sm border border-[#E5E7EB] overflow-hidden flex flex-col">
                <div className="px-4 py-3 border-b border-[#EEF2F6] flex items-center justify-between gap-2 bg-[#FAFBFD]">
                  <div className="flex items-center gap-2 min-w-0">
                    <Trophy className="w-4 h-4 text-[#0B6633] shrink-0" />
                    <h2 className="font-display font-bold text-base text-[#0B1220] truncate">
                      {t('home.featuredMatch')}
                    </h2>
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded text-[11px] font-extrabold shrink-0 tabular-nums ${
                      featuredMatch.status === 'em_direto'
                        ? 'bg-[#E02424] text-white'
                        : 'bg-[#0B6633] text-white'
                    }`}
                  >
                    {tStatus(featuredMatch.status)}
                    {featuredMatch.status === 'em_direto' && featuredLiveClock
                      ? ` · ${featuredLiveClock.mmss} (${featuredLiveClock.badgeText})`
                      : ''}
                  </span>
                </div>

                <div className="p-4 flex flex-col items-center text-center gap-3">
                  {featuredOrigin && (
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${featuredOrigin.badgeClass}`}>
                      {featuredOrigin.originText}
                    </span>
                  )}
                  <p className="text-[11px] font-semibold text-[#5A6270]">
                    {featuredComp?.shortName || 'MOÇAMBOLA'} –{' '}
                    {featuredMatch.roundLabel
                      ? tDynamic(featuredMatch.roundLabel)
                      : `${t('matches.round')} ${featuredMatch.round}`}
                  </p>

                  <div
                    onClick={() => onSelectMatch(featuredMatch)}
                    className="w-full grid grid-cols-[1fr_auto_1fr] items-center gap-2 cursor-pointer group/score"
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (featuredHome) onNavigate('clubs', { clubId: featuredHome.id });
                      }}
                      className="flex items-center justify-end gap-2 min-w-0 hover:text-[#0B6633] cursor-pointer"
                    >
                      <span className="font-bold text-xs sm:text-sm text-[#111827] truncate">
                        {featuredHome?.shortName || featuredMatch.homeClubId}
                      </span>
                      {featuredHome && (
                        <ClubCrest
                          clubId={featuredHome.id}
                          logoUrl={featuredHome.logoUrl}
                          shortName={featuredHome.shortName}
                          primaryColor={featuredHome.primaryColor}
                          secondaryColor={featuredHome.secondaryColor}
                          shieldStyle={featuredHome.shieldStyle}
                          size={52}
                        />
                      )}
                    </button>

                    <div className="px-3.5 py-1.5 rounded-lg bg-[#F1F5F9] border border-[#E2E8F0] font-display font-extrabold text-xl text-[#0B1220] tabular-nums group-hover/score:border-[#0B6633] transition-colors">
                      {featuredMatch.status === 'agendado'
                        ? featuredMatch.time
                        : `${featuredMatch.homeScore} – ${featuredMatch.awayScore}`}
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (featuredAway) onNavigate('clubs', { clubId: featuredAway.id });
                      }}
                      className="flex items-center gap-2 min-w-0 hover:text-[#0B6633] cursor-pointer"
                    >
                      {featuredAway && (
                        <ClubCrest
                          clubId={featuredAway.id}
                          logoUrl={featuredAway.logoUrl}
                          shortName={featuredAway.shortName}
                          primaryColor={featuredAway.primaryColor}
                          secondaryColor={featuredAway.secondaryColor}
                          shieldStyle={featuredAway.shieldStyle}
                          size={52}
                        />
                      )}
                      <span className="font-bold text-xs sm:text-sm text-[#111827] truncate">
                        {featuredAway?.shortName || featuredMatch.awayClubId}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectMatch(featuredMatch)}
                    className="inline-flex items-center justify-center gap-1.5 px-5 py-2 rounded-lg bg-[#0B6633] hover:bg-[#085229] text-white text-xs font-bold shadow-xs transition-colors cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>
                      {featuredMatch.status === 'em_direto'
                        ? t('home.watchLive')
                        : t('matches.results')}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Card 2: Próximos Jogos */}
            <div className="relative rounded-2xl bg-white shadow-sm border border-[#E5E7EB] overflow-hidden flex-1 flex flex-col">
              <div className="px-4 py-3 border-b border-[#EEF2F6] flex items-center justify-between gap-2 bg-[#FAFBFD]">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-[#0B6633] text-white inline-flex items-center justify-center">
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="font-display font-bold text-base text-[#0B1220]">
                    {t('home.upcomingMatches')}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('matches', { matchesTab: 'calendario' })}
                  className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                >
                  {t('home.viewCalendar')} →
                </button>
              </div>

              <div className="divide-y divide-[#F1F5F9] px-3 py-1 flex-1 flex flex-col justify-around">
                {upcomingMatchesCard.map((match) => {
                  const home = getClub(match.homeClubId);
                  const away = getClub(match.awayClubId);
                  const mOrigin = getItemOrigin({ competitionId: match.competitionId, clubId: match.homeClubId });
                  return (
                    <div
                      key={match.id}
                      onClick={() => onSelectMatch(match)}
                      className="py-2.5 px-1.5 flex items-center justify-between gap-2 hover:bg-[#F8FAFC] rounded-lg cursor-pointer transition-colors text-xs"
                    >
                      <div className="flex flex-col items-start gap-0.5 min-w-0 shrink-0">
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#5A6270] whitespace-nowrap tabular-nums">
                          <Calendar className="w-3 h-3 text-[#9CA3AF]" />
                          {tShortDate(match.date)} · {match.time}
                        </span>
                        <span className={`px-1.5 py-[1px] rounded text-[9px] font-bold truncate max-w-[140px] ${mOrigin.badgeClass}`}>
                          {mOrigin.originText}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 min-w-0 justify-end">
                        <div className="flex items-center gap-1 min-w-0">
                          {home && (
                            <ClubCrest
                              clubId={home.id}
                              logoUrl={home.logoUrl}
                              shortName={home.shortName}
                              primaryColor={home.primaryColor}
                              secondaryColor={home.secondaryColor}
                              shieldStyle={home.shieldStyle}
                              size={30}
                            />
                          )}
                          <span className="font-bold text-[#111827] truncate max-w-[68px]">
                            {home?.shortName || match.homeClubId}
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-[#6B7280]">vs</span>
                        <div className="flex items-center gap-1 min-w-0">
                          {away && (
                            <ClubCrest
                              clubId={away.id}
                              logoUrl={away.logoUrl}
                              shortName={away.shortName}
                              primaryColor={away.primaryColor}
                              secondaryColor={away.secondaryColor}
                              shieldStyle={away.shieldStyle}
                              size={30}
                            />
                          )}
                          <span className="font-bold text-[#111827] truncate max-w-[68px]">
                            {away?.shortName || match.awayClubId}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {upcomingMatchesCard.length === 0 && (
                  <p className="py-6 text-center text-xs text-[#6B7280]">{t('home.noScheduled')}</p>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ROW 2: 9-TILE HORIZONTAL QUICK ACCESS & COMPETITIONS STRIP */}
        <section className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {quickBarItems.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.label}
                type="button"
                onClick={tile.action}
                className="relative group bg-white rounded-xl border border-[#E5E7EB] shadow-xs px-2.5 py-3.5 flex flex-col items-center justify-center gap-2 hover:border-[#0B6633]/45 hover:bg-[#ECFDF5]/60 hover:-translate-y-0.5 transition-all cursor-pointer"
              >
                {tile.customIcon ? (
                  <div className="h-6 flex items-center justify-center group-hover:scale-110 transition-transform">
                    {tile.customIcon}
                  </div>
                ) : (
                  <Icon className={`w-6 h-6 ${tile.iconClass} group-hover:scale-110 transition-transform`} />
                )}
                <span className="text-[11px] font-bold text-[#111827] text-center leading-tight line-clamp-2">
                  {tile.label}
                </span>
              </button>
            );
          })}
        </section>

        {/* ROW 3: 3-COLUMN BENTO (ÚLTIMAS NOTÍCIAS | CLASSIFICAÇÃO | MULTIMÉDIA EM DESTAQUE) */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.3fr_1.05fr_1.1fr] gap-5 items-stretch">
          {/* COLUMN 1: ÚLTIMAS NOTÍCIAS (ALWAYS PUBLICLY ACCESSIBLE) */}
          <div className="rounded-2xl bg-white shadow-sm border border-[#E5E7EB] p-4 flex flex-col">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <div className="flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[#0B6633]" />
                <h2 className="font-display font-extrabold text-lg text-[#0B1220]">
                  {t('home.latestNews')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('news')}
                className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
              >
                {t('home.viewAll')} →
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1.05fr_1fr] gap-3.5 flex-1">
              {/* Lead Latest News Card */}
              {leadLatestNews && (() => {
                const leadOrigin = getItemOrigin({
                  competitionId: leadLatestNews.competitionId,
                  clubId: leadLatestNews.clubId,
                  leagueScope: leadLatestNews.leagueScope,
                  province: leadLatestNews.province,
                  district: leadLatestNews.district,
                  schoolId: leadLatestNews.schoolId,
                });
                return (
                <button
                  type="button"
                  onClick={() => onSelectNews(leadLatestNews)}
                  className="group rounded-xl border border-[#EEF2F6] bg-[#FAFBFD] overflow-hidden flex flex-col text-start hover:border-[#CBD5E1] hover:shadow-sm transition-all cursor-pointer"
                >
                  <div className="relative h-44 sm:h-48 w-full bg-[#111827] overflow-hidden shrink-0">
                    <img
                      src={resolvedLeadNewsImg}
                      alt={leadLatestNews.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span
                      className={`absolute bottom-2.5 start-2.5 px-2.5 py-0.5 rounded text-[10px] font-bold shadow ${newsBadgeClasses(
                        leadLatestNews.category
                      )}`}
                    >
                      {tNewsCat(leadLatestNews.category)}
                    </span>
                    <span className={`absolute top-2.5 start-2.5 px-2 py-0.5 rounded text-[9.5px] font-bold shadow max-w-[90%] truncate ${leadOrigin.badgeClass}`}>
                      {leadOrigin.originText}
                    </span>
                  </div>
                  <div className="p-3.5 flex flex-col justify-between flex-1">
                    <h3 className="font-display font-extrabold text-sm sm:text-base text-[#111827] leading-snug line-clamp-3 group-hover:text-[#0B6633] transition-colors">
                      {leadLatestNews.title}
                    </h3>
                    <div className="mt-3 flex items-center gap-1.5 text-[11px] text-[#6B7280]">
                      <Clock className="w-3 h-3 shrink-0" />
                      <span>{tShortDate(leadLatestNews.date)}</span>
                    </div>
                  </div>
                </button>
                );
              })()}

              {/* 3 Stacked Compact News Rows */}
              <div className="flex flex-col justify-between gap-2.5">
                {compactLatestNews.map((article, idx) => {
                  const artOrigin = getItemOrigin({
                    competitionId: article.competitionId,
                    clubId: article.clubId,
                    leagueScope: article.leagueScope,
                    province: article.province,
                    district: article.district,
                    schoolId: article.schoolId,
                  });
                  return (
                  <button
                    key={article.id}
                    type="button"
                    onClick={() => onSelectNews(article)}
                    className="group flex items-start gap-3 p-2 rounded-xl border border-[#EEF2F6] bg-[#FAFBFD] hover:border-[#CBD5E1] hover:bg-white text-start transition-all cursor-pointer flex-1"
                  >
                    <div className="w-24 h-20 rounded-lg overflow-hidden bg-[#111827] shrink-0">
                      <img
                        src={resolvedCompactNewsImgs[idx]}
                        alt={article.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1 mb-1">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${newsBadgeClasses(
                            article.category
                          )}`}
                        >
                          {tNewsCat(article.category)}
                        </span>
                        <span className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold truncate max-w-[155px] ${artOrigin.badgeClass}`}>
                          {artOrigin.originText}
                        </span>
                      </div>
                      <h3 className="font-bold text-xs text-[#111827] leading-snug line-clamp-2 group-hover:text-[#0B6633] transition-colors">
                        {article.title}
                      </h3>
                      <div className="mt-1.5 flex items-center gap-1 text-[10px] text-[#6B7280]">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{tShortDate(article.date)}</span>
                      </div>
                    </div>
                  </button>
                  );
                })}
                {latestNewsPool.length === 0 && (
                  <p className="text-xs text-[#6B7280] py-6 text-center">
                    Sem notícias publicadas neste filtro.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* COLUMN 2: CLASSIFICAÇÃO DO MOÇAMBOLA */}
          <div className="relative rounded-2xl bg-white shadow-sm border border-[#E5E7EB] p-4 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-4 h-4 text-[#0B6633] shrink-0" />
                  <h2 className="font-display font-extrabold text-lg text-[#0B1220] truncate">
                    {standingsComp?.shortName || t('home.standingsTitle')}
                  </h2>
                </div>
                {standingsCompOrigin && (
                  <span className={`inline-block mt-1 px-2 py-0.5 rounded text-[9.5px] font-bold ${standingsCompOrigin.badgeClass}`}>
                    {standingsCompOrigin.originText}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigate('standings', { competitionId: standingsComp?.id })}
                className="text-xs font-bold text-[#0B6633] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('home.viewFullStandings')} →
              </button>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#4B5563] border-y border-[#E5E7EB]">
                    <th className="py-2 ps-2 pe-1 text-start font-bold">#</th>
                    <th className="py-2 px-1 text-start font-bold">{t('standings.club')}</th>
                    <th className="py-2 px-1 text-center font-bold">{t('standings.played')}</th>
                    <th className="py-2 px-1 text-center font-bold">{t('standings.won')}</th>
                    <th className="py-2 px-1 text-center font-bold">{t('standings.drawn')}</th>
                    <th className="py-2 px-1 text-center font-bold">{t('standings.lost')}</th>
                    <th className="py-2 px-1 text-center font-bold">{t('standings.gd')}</th>
                    <th className="py-2 ps-1 pe-2 text-end font-bold">{t('standings.pts')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {mocStandings.slice(0, 5).map((row) => {
                    const club = getClub(row.clubId);
                    return (
                      <tr
                        key={row.clubId}
                        onClick={() => onNavigate('clubs', { clubId: row.clubId })}
                        className="hover:bg-[#F8FAFC] cursor-pointer transition-colors"
                      >
                        <td className="py-3 ps-2 pe-1 font-bold text-[#111827]">
                          {row.position}
                        </td>
                        <td className="py-3 px-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {club && (
                              <ClubCrest
                                clubId={club.id}
                                logoUrl={club.logoUrl}
                                shortName={club.shortName}
                                primaryColor={club.primaryColor}
                                secondaryColor={club.secondaryColor}
                                shieldStyle={club.shieldStyle}
                                size={32}
                              />
                            )}
                            <span className="font-bold text-[#111827] truncate max-w-[125px]">
                              {club?.shortName || row.shortName}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-1 text-center text-[#374151]">{row.played}</td>
                        <td className="py-3 px-1 text-center text-[#374151]">{row.won}</td>
                        <td className="py-3 px-1 text-center text-[#374151]">{row.drawn}</td>
                        <td className="py-3 px-1 text-center text-[#374151]">{row.lost}</td>
                        <td className="py-3 px-1 text-center text-[#374151]">
                          {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                        </td>
                        <td className="py-3 ps-1 pe-2 text-end font-extrabold text-[#0B1220]">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* COLUMN 3: MULTIMÉDIA EM DESTAQUE */}
          <div className="relative rounded-2xl bg-white shadow-sm border border-[#E5E7EB] p-4 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Megaphone className="w-4 h-4 text-[#0B6633] shrink-0" />
                <h2 className="font-display font-extrabold text-lg text-[#0B1220] truncate">
                  {t('home.featuredMedia')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('media')}
                className="text-xs font-bold text-[#0B6633] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t('home.viewMore')} →
              </button>
            </div>

            <div className="flex-1 flex flex-col gap-3">
              {/* Top Video Highlight */}
              {featuredVideoItem && (() => {
                const vidOrigin = getItemOrigin({
                  competitionId: featuredVideoItem.competitionId,
                  clubId: featuredVideoItem.clubId,
                  leagueScope: featuredVideoItem.leagueScope,
                  province: featuredVideoItem.province,
                  district: featuredVideoItem.district,
                  schoolId: featuredVideoItem.schoolId,
                });
                return (
                <button
                  type="button"
                  onClick={() => onSelectMedia(featuredVideoItem)}
                  className="group relative rounded-xl overflow-hidden bg-[#0B1220] min-h-[168px] flex-1 text-start cursor-pointer"
                >
                  <img
                    src={resolvedFeaturedVideoImg}
                    alt={featuredVideoItem.title}
                    className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                  <span className={`absolute top-2.5 start-2.5 z-10 px-2 py-0.5 rounded text-[9.5px] font-bold shadow max-w-[85%] truncate ${vidOrigin.badgeClass}`}>
                    {vidOrigin.originText}
                  </span>
                  <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/55 border-2 border-white text-white flex items-center justify-center group-hover:bg-[#0B6633] transition-colors">
                    <Play className="w-5 h-5 fill-current ms-0.5" />
                  </span>
                  {featuredVideoItem.duration && (
                    <span className="absolute bottom-8 end-2.5 px-1.5 py-0.5 rounded bg-black/80 text-white text-[10px] font-bold tabular-nums">
                      {featuredVideoItem.duration}
                    </span>
                  )}
                  <div className="relative z-10 h-full p-3 flex items-end">
                    <p className="text-xs font-bold text-white line-clamp-1 drop-shadow">
                      {featuredVideoItem.title}
                    </p>
                  </div>
                </button>
                );
              })()}

              {/* Bottom 2 Side-by-Side Photo Gallery Cards */}
              {photoItems.length > 0 && (
              <div className="grid grid-cols-2 gap-3 h-[104px]">
                {photoItems.map((item, idx) => {
                  const pOrigin = getItemOrigin({
                    competitionId: item.competitionId,
                    clubId: item.clubId,
                    leagueScope: item.leagueScope,
                    province: item.province,
                    district: item.district,
                    schoolId: item.schoolId,
                  });
                  return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectMedia(item)}
                    className="group relative rounded-xl overflow-hidden bg-[#0B1220] text-start cursor-pointer"
                  >
                    <img
                      src={resolvedPhotoGalleryImgs[idx]}
                      alt={item.title}
                      className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                    <span className={`absolute top-1.5 start-1.5 z-10 px-1.5 py-0.5 rounded text-[8.5px] font-bold shadow max-w-[90%] truncate ${pOrigin.badgeClass}`}>
                      {pOrigin.leagueLabel}
                    </span>
                    <div className="relative z-10 h-full p-2.5 flex items-end justify-between gap-1">
                      {idx === 0 ? (
                        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-white drop-shadow">
                          <Camera className="w-3.5 h-3.5 shrink-0" />
                          <span>{t('home.photoGalleryLabel')}</span>
                        </span>
                      ) : (
                        <span className="ms-auto px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold tabular-nums">
                          +{extraPhotosCount} {t('home.photosWord')}
                        </span>
                      )}
                    </div>
                  </button>
                  );
                })}
              </div>
              )}

              {!featuredVideoItem && photoItems.length === 0 && (
                <p className="text-xs text-[#6B7280] py-10 text-center">
                  Sem conteúdos multimédia publicados neste filtro.
                </p>
              )}
            </div>
          </div>
        </section>

        {/* ROW 4: DARK GREEN STADIUM STRIP — PRÓXIMOS DESTAQUES */}
        <section className="relative rounded-2xl overflow-hidden shadow-md px-4 sm:px-6 py-4 text-white bg-gradient-to-r from-[#022010] via-[#0A5E30] to-[#022010]">
          <img
            src={liveFlagFans}
            alt=""
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity"
          />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center gap-4">
            <div className="flex items-center justify-between lg:justify-start gap-2.5 shrink-0">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-white/90 shrink-0" />
                <h2 className="font-display font-bold text-base sm:text-lg whitespace-nowrap">
                  {t('home.upcomingHighlights')}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() =>
                  setHighlightsPage((p) => (p - 1 + totalHighlightPages) % totalHighlightPages)
                }
                aria-label={t('home.prev')}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 flex-1 min-w-0">
                {visibleHighlights.map((match) => {
                  const home = getClub(match.homeClubId);
                  const away = getClub(match.awayClubId);
                  const rawComp = getCompetition(match.competitionId);
                  const comp = rawComp ? tComp(rawComp) : undefined;
                  const hOrigin = getItemOrigin({ competitionId: match.competitionId, clubId: match.homeClubId });
                  return (
                    <button
                      key={match.id}
                      type="button"
                      onClick={() => onSelectMatch(match)}
                      className="bg-white text-[#111827] rounded-xl px-4 py-2.5 shadow-sm hover:shadow-md hover:border-[#F5C518] border border-white/90 transition-all text-center cursor-pointer"
                    >
                      <span className={`inline-block px-1.5 py-[1px] rounded text-[9px] font-bold mb-1 max-w-full truncate ${hOrigin.badgeClass}`}>
                        {hOrigin.originText}
                      </span>
                      <p className="text-[11px] font-extrabold text-[#0B6633] truncate">
                        {comp?.shortName || 'MOÇAMBOLA'} ·{' '}
                        {match.roundLabel
                          ? tDynamic(match.roundLabel)
                          : `${t('matches.round')} ${match.round}`}
                      </p>
                      <p className="text-[10px] font-medium text-[#5A6270] tabular-nums">
                        {tShortDate(match.date)} · {match.time}
                      </p>
                      <div className="mt-1.5 flex items-center justify-center gap-2 text-xs font-bold">
                        <span className="truncate max-w-[82px]">
                          {home?.shortName || match.homeClubId}
                        </span>
                        {home && (
                          <ClubCrest
                            clubId={home.id}
                            logoUrl={home.logoUrl}
                            shortName={home.shortName}
                            primaryColor={home.primaryColor}
                            secondaryColor={home.secondaryColor}
                            shieldStyle={home.shieldStyle}
                            size={30}
                          />
                        )}
                        <span className="text-[10px] font-extrabold text-[#6B7280]">
                          {match.status === 'agendado' ? 'x' : `${match.homeScore}-${match.awayScore}`}
                        </span>
                        {away && (
                          <ClubCrest
                            clubId={away.id}
                            logoUrl={away.logoUrl}
                            shortName={away.shortName}
                            primaryColor={away.primaryColor}
                            secondaryColor={away.secondaryColor}
                            shieldStyle={away.shieldStyle}
                            size={30}
                          />
                        )}
                        <span className="truncate max-w-[82px]">
                          {away?.shortName || match.awayClubId}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setHighlightsPage((p) => (p + 1) % totalHighlightPages)}
                aria-label={t('home.next')}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* FASES PROVINCIAIS E DISTRITAIS (ACESSO AO MOÇAMBOLA) */}
        <section
          id="fases-provinciais"
          className="scroll-mt-24 rounded-2xl bg-white shadow-sm border border-[#E5E7EB] p-4 sm:p-5 space-y-4"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-[#0B6633] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>{t('homeNat.provEyebrow')}</span>
              </p>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0B1220] mt-0.5">
                {t('homeNat.provTitle')}
              </h2>
              <p className="text-xs text-[#5A6270] mt-0.5 max-w-2xl">
                {t('homeNat.provDesc')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('competitions')}
              className="text-xs font-bold text-[#0B6633] hover:underline whitespace-nowrap cursor-pointer"
            >
              {t('homeNat.viewAllComps')} →
            </button>
          </div>

          {/* Percurso do Futebol Nacional */}
          <div className="flex flex-wrap items-center gap-1.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl px-3 py-2 text-[11px]">
            <span className="font-bold text-[#475569] me-1">{t('homeNat.pathwayLabel')}:</span>
            {[
              { label: 'Jogos Escolares', cls: 'bg-purple-50 text-[#7C3AED] border-purple-200' },
              { label: t('homeNat.pathDistrital'), cls: 'bg-white text-[#334155] border-[#CBD5E1]' },
              { label: t('homeNat.pathProvincial'), cls: 'bg-emerald-50 text-[#0B6633] border-emerald-200' },
              { label: t('homeNat.pathPoule'), cls: 'bg-emerald-100 text-[#064E26] border-emerald-300' },
              { label: t('homeNat.pathMocambola'), cls: 'bg-[#0B6633] text-white border-[#0B6633]' },
              { label: t('homeNat.pathMambas'), cls: 'bg-[#111827] text-[#F5C518] border-[#111827]' },
            ].map((step, idx, arr) => (
              <React.Fragment key={step.label}>
                <span className={`px-2.5 py-0.5 rounded-md border font-bold whitespace-nowrap ${step.cls}`}>
                  {step.label}
                </span>
                {idx < arr.length - 1 && (
                  <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8] shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>

          {provincialComps.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {provincialComps.map((comp) => {
                const table = computeStandings(comp, state.matches, state.clubs);
                const leader = table[0];
                const leaderClub = leader ? getClub(leader.clubId) : undefined;
                const compOrigin = getItemOrigin({
                  competitionId: comp.id,
                  leagueScope: comp.leagueScope,
                  province: comp.province,
                  district: comp.district,
                  schoolId: comp.schoolId,
                });

                return (
                  <button
                    key={comp.id}
                    type="button"
                    onClick={() => onNavigate('standings', { competitionId: comp.id })}
                    className="group rounded-xl border border-[#E5E7EB] bg-[#FAFBFD] hover:bg-white hover:border-[#0B6633]/50 hover:shadow-sm p-3.5 text-start flex flex-col justify-between gap-3 transition-all cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] mb-1.5">
                        <span className={`px-2 py-0.5 rounded font-bold truncate max-w-[78%] ${compOrigin.badgeClass}`}>
                          {compOrigin.originText}
                        </span>
                        <span className="text-[#64748B] font-semibold shrink-0">{comp.season}</span>
                      </div>
                      <h3 className="font-display font-bold text-sm text-[#0B1220] leading-snug group-hover:text-[#0B6633] transition-colors line-clamp-2">
                        {comp.name}
                      </h3>
                    </div>

                    <div className="space-y-2 pt-2 border-t border-[#E5E7EB]">
                      <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A6270] tabular-nums">
                        <span className="font-semibold">
                          {comp.clubIds.length} {t('homeNat.clubsCount')}
                        </span>
                        <span className="font-semibold">
                          {t('homeNat.roundShort')} {comp.currentRound}/{comp.totalRounds}
                        </span>
                      </div>

                      {leader && (
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex items-center gap-1.5 min-w-0">
                            {leaderClub && (
                              <ClubCrest
                                clubId={leaderClub.id}
                                logoUrl={leaderClub.logoUrl}
                                shortName={leaderClub.shortName}
                                primaryColor={leaderClub.primaryColor}
                                secondaryColor={leaderClub.secondaryColor}
                                shieldStyle={leaderClub.shieldStyle}
                                size={28}
                              />
                            )}
                            <span className="text-[11px] text-[#64748B]">{t('homeNat.leader')}:</span>
                            <span className="font-bold text-[#111827] truncate">
                              {leaderClub?.shortName || leader.shortName}
                            </span>
                          </span>
                          <span className="font-extrabold text-[#0B6633] tabular-nums shrink-0">
                            {leader.points} {t('standings.pts')}
                          </span>
                        </div>
                      )}

                      <div className="text-[11px] font-bold text-[#0B6633] flex items-center gap-1 pt-0.5">
                        <span>{t('homeNat.viewStandings')}</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-[#64748B] py-4">{t('homeNat.noProvComps')}</p>
          )}
        </section>

        {/* SELEÇÃO NACIONAL DE MOÇAMBIQUE — OS MAMBAS */}
        <section
          id="selecao-mambas"
          className="scroll-mt-24 relative rounded-2xl overflow-hidden shadow-md bg-gradient-to-br from-[#061A10] via-[#0B2E1B] to-[#111318] text-white"
        >
          {/* National Colors Top Accent Stripe */}
          <div className="h-1.5 w-full grid grid-cols-4">
            <div className="bg-[#0B6633]" />
            <div className="bg-[#111318]" />
            <div className="bg-[#F5C518]" />
            <div className="bg-[#C8102E]" />
          </div>

          <img
            src={liveFlagFans}
            alt=""
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20 mix-blend-luminosity"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#061A10]/95 via-[#0B2E1B]/80 to-[#111318]/90" />

          <div className="relative z-10 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-center">
            {/* Left Editorial Block */}
            <div className="space-y-4">
              <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                <Flag className="w-3.5 h-3.5 text-[#C8102E]" />
                <span>{t('homeNat.mambasEyebrow')}</span>
              </div>

              <div>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-white leading-none">
                  {t('homeNat.mambasTitle')}
                </h2>
                <p className="mt-3 text-xs sm:text-sm text-white/85 leading-relaxed max-w-xl">
                  {t('homeNat.mambasDesc')}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-300">
                    {t('homeNat.mambasStadiumLabel')}
                  </p>
                  <p className="text-xs font-extrabold text-white mt-0.5 leading-snug">
                    {t('homeNat.mambasStadiumVal')}
                  </p>
                </div>
                <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#F5C518]">
                    {t('homeNat.mambasEntityLabel')}
                  </p>
                  <p className="text-xs font-extrabold text-white mt-0.5 leading-snug">
                    {t('homeNat.mambasEntityVal')}
                  </p>
                </div>
                <div className="rounded-xl bg-white/8 border border-white/12 px-3 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-rose-300">
                    {t('homeNat.mambasBaseLabel')}
                  </p>
                  <p className="text-xs font-extrabold text-white mt-0.5 leading-snug">
                    {t('homeNat.mambasBaseVal')}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('players')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-xs font-extrabold shadow transition-colors cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>{t('homeNat.mambasExplorePlayers')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('news')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Newspaper className="w-3.5 h-3.5" />
                  <span>{t('homeNat.mambasNationalNews')}</span>
                </button>
              </div>
            </div>

            {/* Right Column: Top Mozambican Players in Domestic Competitions */}
            <div className="rounded-2xl bg-black/35 border border-white/15 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-white flex items-center gap-1.5">
                    <Shield className="w-4 h-4 text-[#F5C518]" />
                    <span>{t('homeNat.mambasSpotlightTitle')}</span>
                  </h3>
                  <p className="text-[11px] text-white/70 mt-0.5">
                    {t('homeNat.mambasSpotlightSub')}
                  </p>
                </div>
              </div>

              <div className="space-y-2">
                {mambasStandouts.map((player, idx) => {
                  const club = getClub(player.clubId);
                  return (
                    <button
                      key={player.id}
                      type="button"
                      onClick={() => onSelectPlayer(player)}
                      className="w-full rounded-xl bg-white/8 hover:bg-white/15 border border-white/10 px-3 py-2.5 flex items-center justify-between gap-3 text-start transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-full bg-[#F5C518] text-[#0B1220] text-[11px] font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        {club && (
                          <ClubCrest
                            clubId={club.id}
                            logoUrl={club.logoUrl}
                            shortName={club.shortName}
                            primaryColor={club.primaryColor}
                            secondaryColor={club.secondaryColor}
                            shieldStyle={club.shieldStyle}
                            size={36}
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-white truncate">
                            {player.name}
                          </p>
                          <p className="text-[11px] text-white/70 truncate">
                            {club?.shortName || player.clubId} · {player.position}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] font-extrabold tabular-nums shrink-0">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                          {player.goals} {t('homeNat.goalsShort')}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-[#F5C518]/20 text-[#F5C518] border border-[#F5C518]/30">
                          {player.assists} {t('homeNat.assistsShort')}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* PERSONALIZED FAVORITE TEAM HUB OR GUEST REGISTRATION NOTICE */}
        {publicUser ? (
          <FavoriteTeamHub
            onOpenClubPortal={(clubId) => onNavigate('clubs', { clubId })}
            onChangeTeam={onOpenChangeTeam}
            onOpenNotifications={onOpenNotifications}
            onSelectMatch={onSelectMatch}
            onSelectNews={onSelectNews}
          />
        ) : (
          <GuestBasicBanner
            onOpenRegister={() => onOpenAuth('register')}
            onOpenLogin={() => onOpenAuth('login')}
          />
        )}

        {/* TOP 4 AWARDED SCORERS SHOWCASE */}
        <div className="relative rounded-2xl overflow-hidden pb-1">
          <TopScorersShowcase
            players={topScorers}
            title={t('home.topScorers')}
            subtitle={`${standingsComp?.shortName || 'MOÇAMBOLA'}${standingsComp?.archived ? ` · ${t('comp.archivedConsulta')} (${standingsComp.season})` : ''}`}
            onSelectPlayer={onSelectPlayer}
            action={
              <button
                type="button"
                onClick={() => onNavigate('stats')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
              >
                <span>{t('home.viewAll')} →</span>
              </button>
            }
          />
        </div>
      </div>
    </div>
  );
};
