import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileDown,
  Info,
  ListOrdered,
  Loader2,
  MapPin,
  MinusCircle,
  Pencil,
  PlusSquare,
  RefreshCw,
  Search,
  SquarePen,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useMocambola } from '../../store/MocambolaContext';
import { Competition, CompetitionCategory, Gender, Match, MatchStatus, SportType } from '../../types';
import {
  CALENDAR_GENDERS,
  downloadCalendarA4Pdf,
  getCalendarDivisionMeta,
  getCalendarSportMeta,
  resolveCalendarDivision,
  resolveCalendarGender,
  resolveCalendarSport,
} from '../../utils/calendarPdf';
import { CURRENT_SEASON_START_YEAR } from '../../utils/football';
import { ClubCrest } from './ClubCrest';

const LOCALE_MAP: Record<string, string> = {
  pt: 'pt-PT',
  en: 'en-GB',
  fr: 'fr-FR',
  ar: 'ar-EG',
  sw: 'sw-KE',
};

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y || CURRENT_SEASON_START_YEAR, (m || 1) - 1, d || 1);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getMonthGridDays(year: number, month: number): { date: Date; iso: string; inMonth: boolean }[] {
  const firstOfMonth = new Date(year, month, 1);
  const startOffset = firstOfMonth.getDay(); // 0 = Sunday
  const gridStart = new Date(year, month, 1 - startOffset);
  const cells: { date: Date; iso: string; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const cellDate = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    cells.push({
      date: cellDate,
      iso: toIsoDate(cellDate),
      inMonth: cellDate.getMonth() === month,
    });
  }
  // Trim trailing week if entirely outside month and we already have 35+ cells
  const lastWeekStart = 35;
  if (cells.slice(lastWeekStart).every((c) => !c.inMonth)) {
    return cells.slice(0, 35);
  }
  return cells;
}

function getPillColor(match: Match, idx: number): string {
  if (match.status === 'em_direto') return 'bg-[#E3245B]';
  if (match.status === 'adiado') return 'bg-[#D97706]';
  if (match.status === 'terminado') return idx % 2 === 0 ? 'bg-[#3AA832]' : 'bg-[#1D7A2A]';
  return 'bg-[#181A1B]';
}

function getRowNumberColor(match: Match): string {
  if (match.status === 'em_direto') return 'text-[#E3245B]';
  if (match.status === 'terminado') return 'text-[#1CA64C]';
  if (match.status === 'adiado') return 'text-[#D97706]';
  return 'text-[#475569]';
}

export interface MatchCalendarBoardProps {
  mode: 'admin' | 'public';
  selectedCompId: string;
  onChangeCompId: (compId: string) => void;
  competitionsOverride?: Competition[];
  matchesOverride?: Match[];
  allowAllComps?: boolean;
  canEdit?: boolean;
  onSelectMatch?: (match: Match) => void;
  onSelectClub?: (clubId: string) => void;
  onAddManual?: () => void;
  onToggleGenerator?: () => void;
  onSaveMatch?: (match: Match) => void;
  onDeleteMatch?: (matchId: string) => void;
  hideTopTitle?: boolean;
}

export const MatchCalendarBoard: React.FC<MatchCalendarBoardProps> = ({
  mode,
  selectedCompId,
  onChangeCompId,
  competitionsOverride,
  matchesOverride,
  allowAllComps = false,
  canEdit = false,
  onSelectMatch,
  onSelectClub,
  onAddManual,
  onToggleGenerator,
  onSaveMatch,
  onDeleteMatch,
  hideTopTitle = false,
}) => {
  const {
    state,
    language,
    t,
    tCat,
    tComp,
    tFmt,
    tStatus,
    tDynamic,
    getClub,
    getCompetition,
    getStadium,
  } = useMocambola();

  const locale = LOCALE_MAP[language] || 'pt-PT';

  const [viewMode, setViewMode] = useState<'rounds' | 'board'>(mode === 'public' ? 'rounds' : 'board');
  const [teamQuery, setTeamQuery] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [seriesFilter, setSeriesFilter] = useState('');
  const [provinceFilter, setProvinceFilter] = useState('');
  const [roundFilter, setRoundFilter] = useState('');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showEvents, setShowEvents] = useState(true);
  const [showRulesStrip, setShowRulesStrip] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  // Admin inline edit & delete modals
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const boardCompetitions = competitionsOverride || state.competitions;
  const boardMatches = matchesOverride || state.matches;

  const initialCompObj =
    selectedCompId && selectedCompId !== 'all'
      ? boardCompetitions.find((c) => c.id === selectedCompId)
      : undefined;

  const [selectedSport, setSelectedSport] = useState<'' | SportType>(() =>
    initialCompObj ? resolveCalendarSport(initialCompObj) : ''
  );
  const [selectedGender, setSelectedGender] = useState<'' | Exclude<Gender, 'Misto'>>(() =>
    initialCompObj ? resolveCalendarGender(initialCompObj) : ''
  );
  const [selectedDivision, setSelectedDivision] = useState<string>(() =>
    initialCompObj ? resolveCalendarDivision(initialCompObj) : ''
  );
  const [selectedSeason, setSelectedSeason] = useState<string>(() =>
    initialCompObj?.season || ''
  );

  // Precompute match count per competition ID for fast, accurate hierarchy badges
  const matchCountByComp = useMemo(() => {
    const allowedIds = new Set(boardCompetitions.map((c) => c.id));
    const counts = new Map<string, number>();
    for (const m of boardMatches) {
      if (!allowedIds.has(m.competitionId)) continue;
      counts.set(m.competitionId, (counts.get(m.competitionId) || 0) + 1);
    }
    return counts;
  }, [boardCompetitions, boardMatches]);

  // Keep full 4-level hierarchy synced when parent passes a specific competition ID
  useEffect(() => {
    if (selectedCompId && selectedCompId !== 'all') {
      const compObj = boardCompetitions.find((c) => c.id === selectedCompId);
      if (compObj) {
        setSelectedSport(resolveCalendarSport(compObj));
        setSelectedGender(resolveCalendarGender(compObj));
        setSelectedDivision(resolveCalendarDivision(compObj));
        setSelectedSeason(compObj.season || '');
      }
    }
  }, [selectedCompId, boardCompetitions]);

  // LEVEL 1: Available Modalidades (Futebol, Basquetebol, Futsal, ...)
  const availableSports = useMemo(() => {
    const map = new Map<
      SportType,
      { id: SportType; comps: Competition[]; matchCount: number; genders: Set<Exclude<Gender, 'Misto'>> }
    >();
    for (const c of boardCompetitions) {
      const sport = resolveCalendarSport(c);
      if (!map.has(sport)) {
        map.set(sport, { id: sport, comps: [], matchCount: 0, genders: new Set() });
      }
      const entry = map.get(sport)!;
      entry.comps.push(c);
      entry.genders.add(resolveCalendarGender(c));
      entry.matchCount += matchCountByComp.get(c.id) || 0;
    }
    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        meta: getCalendarSportMeta(entry.id),
      }))
      .sort((a, b) => a.meta.order - b.meta.order || a.meta.label.localeCompare(b.meta.label, locale));
  }, [boardCompetitions, matchCountByComp, locale]);

  // Competitions strictly scoped to selected Modalidade
  const sportCompetitions = useMemo(() => {
    if (!selectedSport) return [];
    return boardCompetitions.filter((c) => resolveCalendarSport(c) === selectedSport);
  }, [boardCompetitions, selectedSport]);

  // LEVEL 2: Available Géneros strictly within selected Modalidade
  const availableGenders = useMemo(() => {
    const map = new Map<
      Exclude<Gender, 'Misto'>,
      { id: Exclude<Gender, 'Misto'>; label: string; description: string; comps: Competition[]; matchCount: number; divisions: Set<string> }
    >();
    for (const c of sportCompetitions) {
      const gender = resolveCalendarGender(c);
      if (!map.has(gender)) {
        const meta = CALENDAR_GENDERS.find((g) => g.id === gender) || {
          id: gender,
          label: gender,
          description: '',
        };
        map.set(gender, {
          id: gender,
          label: meta.label,
          description: meta.description,
          comps: [],
          matchCount: 0,
          divisions: new Set(),
        });
      }
      const entry = map.get(gender)!;
      entry.comps.push(c);
      entry.divisions.add(resolveCalendarDivision(c));
      entry.matchCount += matchCountByComp.get(c.id) || 0;
    }
    return Array.from(map.values()).sort((a, b) => (a.id === 'Masculino' ? -1 : b.id === 'Masculino' ? 1 : 0));
  }, [sportCompetitions, matchCountByComp]);

  // Competitions strictly scoped to selected Modalidade + Género
  const genderCompetitions = useMemo(() => {
    if (!selectedSport || !selectedGender) return [];
    return sportCompetitions.filter((c) => resolveCalendarGender(c) === selectedGender);
  }, [sportCompetitions, selectedSport, selectedGender]);

  // LEVEL 3: Available Divisões strictly within selected Modalidade + Género
  const availableDivisions = useMemo(() => {
    const map = new Map<
      string,
      { id: string; comps: Competition[]; matchCount: number; seasons: Set<string> }
    >();
    for (const c of genderCompetitions) {
      const divId = resolveCalendarDivision(c);
      if (!map.has(divId)) {
        map.set(divId, { id: divId, comps: [], matchCount: 0, seasons: new Set() });
      }
      const entry = map.get(divId)!;
      entry.comps.push(c);
      if (c.season) entry.seasons.add(c.season);
      entry.matchCount += matchCountByComp.get(c.id) || 0;
    }
    return Array.from(map.values())
      .map((entry) => ({
        ...entry,
        meta: getCalendarDivisionMeta(entry.id),
      }))
      .sort((a, b) => a.meta.order - b.meta.order || a.meta.label.localeCompare(b.meta.label, locale));
  }, [genderCompetitions, matchCountByComp, locale]);

  // Competitions strictly scoped to selected Modalidade + Género + Divisão
  const divisionCompetitions = useMemo(() => {
    if (!selectedSport || !selectedGender || !selectedDivision) return [];
    return genderCompetitions.filter((c) => resolveCalendarDivision(c) === selectedDivision);
  }, [genderCompetitions, selectedSport, selectedGender, selectedDivision]);

  // LEVEL 4: Available Épocas Desportivas strictly within selected Modalidade + Género + Divisão
  const availableSeasons = useMemo(() => {
    const map = new Map<string, { season: string; comps: Competition[]; matchCount: number }>();
    for (const c of divisionCompetitions) {
      const season = c.season || 'Atual';
      if (!map.has(season)) {
        map.set(season, { season, comps: [], matchCount: 0 });
      }
      const entry = map.get(season)!;
      entry.comps.push(c);
      entry.matchCount += matchCountByComp.get(c.id) || 0;
    }
    return Array.from(map.values()).sort((a, b) => b.season.localeCompare(a.season));
  }, [divisionCompetitions, matchCountByComp]);

  const effectiveSeason = useMemo(() => {
    if (selectedSeason && availableSeasons.some((s) => s.season === selectedSeason)) {
      return selectedSeason;
    }
    return availableSeasons[0]?.season || '';
  }, [selectedSeason, availableSeasons]);

  // Competitions strictly scoped to Modalidade + Género + Divisão + Época
  const scopedCompetitions = useMemo(() => {
    if (!effectiveSeason) return divisionCompetitions;
    return divisionCompetitions.filter((c) => (c.season || 'Atual') === effectiveSeason);
  }, [divisionCompetitions, effectiveSeason]);

  const effectiveCompId = useMemo(() => {
    if (selectedCompId && selectedCompId !== 'all') {
      if (scopedCompetitions.some((c) => c.id === selectedCompId)) {
        return selectedCompId;
      }
    }
    if (scopedCompetitions.length === 1) {
      return scopedCompetitions[0].id;
    }
    return 'all';
  }, [selectedCompId, scopedCompetitions]);

  // In admin mode, lock parent compId strictly to the single active competition so add/generate never cross-contaminates
  useEffect(() => {
    if (
      mode === 'admin' &&
      selectedSport &&
      selectedGender &&
      selectedDivision &&
      scopedCompetitions.length === 1 &&
      selectedCompId !== scopedCompetitions[0].id
    ) {
      onChangeCompId(scopedCompetitions[0].id);
    }
  }, [mode, selectedSport, selectedGender, selectedDivision, scopedCompetitions, selectedCompId, onChangeCompId]);

  const selectedComp: Competition | undefined =
    effectiveCompId !== 'all'
      ? scopedCompetitions.find((c) => c.id === effectiveCompId)
      : undefined;

  // All matches strictly scoped to Modalidade -> Género -> Divisão -> Época -> (Competição)
  const compScopedMatches = useMemo(() => {
    const allowedIds = new Set(scopedCompetitions.map((c) => c.id));
    const list =
      effectiveCompId === 'all'
        ? boardMatches.filter((m) => allowedIds.has(m.competitionId))
        : boardMatches.filter((m) => m.competitionId === effectiveCompId);
    return [...list].sort(
      (a, b) => a.round - b.round || a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
    );
  }, [boardMatches, scopedCompetitions, effectiveCompId]);

  // Determine initial month that actually has matches for great first impression
  const defaultMonthDate = useMemo(() => {
    const todayDate = parseIsoDate(TODAY_ISO);
    const todayPrefix = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}`;
    if (compScopedMatches.some((m) => m.date.startsWith(todayPrefix))) {
      return new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
    }
    if (compScopedMatches.length > 0) {
      const monthCounts = new Map<string, number>();
      for (const m of compScopedMatches) {
        const key = m.date.slice(0, 7);
        monthCounts.set(key, (monthCounts.get(key) || 0) + 1);
      }
      let bestMonth = compScopedMatches[0].date.slice(0, 7);
      let bestCount = -1;
      for (const [k, count] of monthCounts.entries()) {
        if (count > bestCount) {
          bestCount = count;
          bestMonth = k;
        }
      }
      const [y, mo] = bestMonth.split('-').map(Number);
      return new Date(y, (mo || 1) - 1, 1);
    }
    return new Date(todayDate.getFullYear(), todayDate.getMonth(), 1);
  }, [compScopedMatches]);

  const [viewYear, setViewYear] = useState(() => defaultMonthDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(() => defaultMonthDate.getMonth());

  // Sync month whenever any hierarchy level changes
  useEffect(() => {
    setViewYear(defaultMonthDate.getFullYear());
    setViewMonth(defaultMonthDate.getMonth());
    setSelectedDay(null);
    setSeriesFilter('');
    setProvinceFilter('');
    setRoundFilter('');
  }, [effectiveCompId, selectedSport, selectedGender, selectedDivision, effectiveSeason]); // eslint-disable-line react-hooks/exhaustive-deps

  // Distinct categories from competitions in selected scope
  const categoryOptions = useMemo(() => {
    const set = new Set<CompetitionCategory>();
    scopedCompetitions.forEach((c) => {
      if (effectiveCompId === 'all' || c.id === effectiveCompId) {
        set.add(c.category);
      }
    });
    return Array.from(set);
  }, [scopedCompetitions, effectiveCompId]);

  // Distinct series / groups / rounds
  const seriesOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of compScopedMatches) {
      const label = m.roundLabel ? tDynamic(m.roundLabel) : `${t('calBoard.roundPrefix')} ${m.round}`;
      set.add(label);
    }
    return Array.from(set);
  }, [compScopedMatches, t, tDynamic]);

  // Distinct provinces from match stadiums / home clubs
  const provinceOptions = useMemo(() => {
    const set = new Set<string>();
    for (const m of compScopedMatches) {
      const stadium = getStadium(m.stadiumId);
      const home = getClub(m.homeClubId);
      const prov = stadium?.province || home?.province || stadium?.city;
      if (prov) set.add(prov);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, locale));
  }, [compScopedMatches, getStadium, getClub, locale]);

  // Distinct round numbers sorted ascending 1 -> Última Jornada
  const roundOptions = useMemo(() => {
    const set = new Set<number>();
    for (const m of compScopedMatches) {
      set.add(m.round);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [compScopedMatches]);

  // Matches filtered by search, category, series, province, round, date range
  const gridMatches = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return compScopedMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      if (categoryFilter && comp?.category !== categoryFilter) return false;
      const seriesLabel = m.roundLabel ? tDynamic(m.roundLabel) : `${t('calBoard.roundPrefix')} ${m.round}`;
      if (seriesFilter && seriesLabel !== seriesFilter) return false;
      if (roundFilter && String(m.round) !== roundFilter) return false;
      const stadium = getStadium(m.stadiumId);
      const home = getClub(m.homeClubId);
      const prov = stadium?.province || home?.province || stadium?.city || '';
      if (provinceFilter && prov !== provinceFilter) return false;
      if (fromDate && m.date < fromDate) return false;
      if (toDate && m.date > toDate) return false;
      if (q) {
        const away = getClub(m.awayClubId);
        const hay = `${home?.name || ''} ${home?.shortName || ''} ${away?.name || ''} ${away?.shortName || ''} ${stadium?.name || ''} ${stadium?.city || ''} ${prov}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [compScopedMatches, categoryFilter, seriesFilter, roundFilter, provinceFilter, fromDate, toDate, teamQuery, getClub, getCompetition, getStadium, t, tDynamic]);

  // Left filtered list also respects selectedDay when user clicks a calendar cell
  const listMatches = useMemo(() => {
    if (!selectedDay) return gridMatches;
    return gridMatches.filter((m) => m.date === selectedDay);
  }, [gridMatches, selectedDay]);

  // Group left list by round + date ("Jornada 1 - 15 ago. 2027")
  const groupedList = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' });
    const map = new Map<string, { header: string; matches: Match[] }>();
    for (const m of listMatches) {
      const roundText = m.roundLabel ? tDynamic(m.roundLabel) : `${t('calBoard.roundPrefix')} ${m.round}`;
      const dateText = fmt.format(parseIsoDate(m.date));
      const key = `${m.competitionId}|${m.round}|${m.roundLabel || ''}|${m.date}`;
      if (!map.has(key)) {
        map.set(key, { header: `${roundText} - ${dateText}`, matches: [] });
      }
      map.get(key)!.matches.push(m);
    }
    return Array.from(map.entries()).map(([key, val]) => ({ key, ...val }));
  }, [listMatches, locale, t, tDynamic]);

  // Grouped by division tier then round ordered 1 -> last round (using canonical resolver)
  const groupedByDivisionAndRound = useMemo(() => {
    const divMap = new Map<string, Map<number, Match[]>>();
    for (const m of gridMatches) {
      const comp = getCompetition(m.competitionId);
      const div = resolveCalendarDivision(comp);
      let roundMap = divMap.get(div);
      if (!roundMap) {
        roundMap = new Map<number, Match[]>();
        divMap.set(div, roundMap);
      }
      const arr = roundMap.get(m.round) || [];
      arr.push(m);
      roundMap.set(m.round, arr);
    }

    const sortedDivs = Array.from(divMap.keys()).sort((a, b) => {
      return getCalendarDivisionMeta(a).order - getCalendarDivisionMeta(b).order;
    });

    return sortedDivs.map((division) => {
      const roundMap = divMap.get(division)!;
      const rounds = Array.from(roundMap.entries())
        .sort(([rA], [rB]) => rA - rB)
        .map(([round, matches]) => {
          const sorted = [...matches].sort(
            (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
          );
          const dates = sorted.map((m) => m.date).sort();
          const minDate = dates[0];
          const maxDate = dates[dates.length - 1];
          const customLabels = Array.from(
            new Set(sorted.map((m) => (m.roundLabel ? tDynamic(m.roundLabel) : '')).filter(Boolean))
          );
          const hasPendingFirstDivKickoff = sorted.some(
            (m) => m.competitionId === 'comp-mocambola-2026' && m.round === 1
          );
          return {
            round,
            title:
              customLabels.length === 1 && effectiveCompId !== 'all'
                ? customLabels[0]
                : `${t('calBoard.roundPrefix')} ${round}`,
            minDate,
            maxDate,
            hasPendingFirstDivKickoff,
            matches: sorted,
          };
        });

      const meta = getCalendarDivisionMeta(division);
      return {
        division,
        divLabel: meta.label,
        rounds,
      };
    });
  }, [gridMatches, getCompetition, effectiveCompId, t, tDynamic]);

  // Map day ISO -> matches for right monthly calendar grid
  const matchesByDay = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of gridMatches) {
      const arr = map.get(m.date) || [];
      arr.push(m);
      map.set(m.date, arr);
    }
    return map;
  }, [gridMatches]);

  const monthCells = useMemo(() => getMonthGridDays(viewYear, viewMonth), [viewYear, viewMonth]);

  const monthHeading = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    return fmt.format(new Date(viewYear, viewMonth, 1));
  }, [locale, viewYear, viewMonth]);

  const weekdayHeaders = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    // Jan 3, 2027 is a Sunday
    return Array.from({ length: 7 }, (_, i) => fmt.format(new Date(2027, 0, 3 + i)).replace('.', ''));
  }, [locale]);

  const compactDateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short' }),
    [locale]
  );

  const fullDateFmt = useMemo(
    () => new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric' }),
    [locale]
  );

  const handleResetFilters = () => {
    setTeamQuery('');
    setFromDate('');
    setToDate('');
    setCategoryFilter('');
    setSeriesFilter('');
    setProvinceFilter('');
    setRoundFilter('');
    setSelectedDay(null);
  };

  const handleSelectSport = (sport: SportType) => {
    setSelectedSport(sport);
    setSelectedGender('');
    setSelectedDivision('');
    setSelectedSeason('');
    onChangeCompId('all');
    handleResetFilters();
  };

  const handleSelectGender = (gender: Exclude<Gender, 'Misto'>) => {
    setSelectedGender(gender);
    setSelectedDivision('');
    setSelectedSeason('');
    onChangeCompId('all');
    handleResetFilters();
  };

  const handleSelectDivision = (divId: string) => {
    setSelectedDivision(divId);
    const matching = genderCompetitions.filter((c) => resolveCalendarDivision(c) === divId);
    const seasons = Array.from(new Set(matching.map((c) => c.season || 'Atual'))).sort((a, b) =>
      b.localeCompare(a)
    );
    const nextSeason = seasons[0] || '';
    setSelectedSeason(nextSeason);
    const finalMatches = matching.filter((c) => (c.season || 'Atual') === nextSeason);
    onChangeCompId(finalMatches.length === 1 ? finalMatches[0].id : 'all');
    handleResetFilters();
  };

  const handleSelectSeason = (season: string) => {
    setSelectedSeason(season);
    const finalMatches = divisionCompetitions.filter((c) => (c.season || 'Atual') === season);
    onChangeCompId(finalMatches.length === 1 ? finalMatches[0].id : 'all');
    handleResetFilters();
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const sportMeta = getCalendarSportMeta(selectedSport || 'futebol');
      const divMeta = getCalendarDivisionMeta(selectedDivision || 'i_divisao');
      const genderLabel = selectedGender || 'Masculino';
      const summaryParts: string[] = [];
      if (roundFilter) summaryParts.push(`Jornada ${roundFilter}`);
      if (provinceFilter) summaryParts.push(provinceFilter);
      if (teamQuery.trim()) summaryParts.push(`Pesquisa: "${teamQuery.trim()}"`);

      await downloadCalendarA4Pdf({
        sportLabel: sportMeta.label,
        genderLabel,
        divisionId: divMeta.id,
        divisionLabel: divMeta.label,
        competitionName: selectedComp ? tComp(selectedComp).name : undefined,
        seasonLabel: effectiveSeason || undefined,
        filterSummary: summaryParts.length > 0 ? summaryParts.join(' · ') : undefined,
        matches: gridMatches,
        clubs: state.clubs,
        competitions: scopedCompetitions,
        stadiums: state.stadiums,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const d = parseIsoDate(TODAY_ISO);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    setSelectedDay(null);
  };

  const handleJumpNextMatch = () => {
    const upcoming = compScopedMatches.find((m) => m.status === 'agendado' || m.status === 'em_direto');
    const target = upcoming || compScopedMatches[compScopedMatches.length - 1];
    if (target) {
      const d = parseIsoDate(target.date);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
      setSelectedDay(target.date);
    }
  };

  const handleRowPrimaryClick = (m: Match) => {
    if (mode === 'admin' && canEdit && onSaveMatch) {
      const comp = getCompetition(m.competitionId);
      if (!comp?.archived) {
        setEditingMatch({ ...m });
        return;
      }
    }
    if (onSelectMatch) onSelectMatch(m);
  };

  const isSelectedCompArchived = Boolean(selectedComp?.archived);
  const canMutate = mode === 'admin' && canEdit && !isSelectedCompArchived;
  let runningIndex = 0;

  const activeSportMeta = selectedSport ? getCalendarSportMeta(selectedSport) : null;
  const activeDivMeta = selectedDivision ? getCalendarDivisionMeta(selectedDivision) : null;
  const isHierarchyComplete = Boolean(selectedSport && selectedGender && selectedDivision);
  const fullHierarchyLabel = [
    activeSportMeta?.label,
    selectedGender,
    activeDivMeta?.label,
    effectiveSeason,
  ]
    .filter(Boolean)
    .join(' · ');

  // Step-by-step selector: Modalidade -> Género -> Divisão -> Época -> Calendário
  if (!isHierarchyComplete && availableSports.length > 0) {
    const activeStep = !selectedSport ? 1 : !selectedGender ? 2 : 3;

    return (
      <div className="space-y-5">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 sm:p-7 shadow-xs space-y-6">
          {/* Header + Breadcrumb Steps */}
          <div className="pb-4 border-b border-[#E2E8F0] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#0B6633] mb-1">
                  <Trophy className="w-3.5 h-3.5" />
                  Calendários Independentes por Modalidade, Género e Divisão
                </span>
                <h2 className="font-display font-extrabold text-2xl sm:text-[28px] tracking-tight text-[#1E293B]">
                  {activeStep === 1 && '1. Selecione a Modalidade'}
                  {activeStep === 2 && `2. Selecione o Género (${activeSportMeta?.label})`}
                  {activeStep === 3 && `3. Selecione a Divisão (${activeSportMeta?.label} · ${selectedGender})`}
                </h2>
                <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                  Cada modalidade, género, divisão e época tem o seu próprio calendário exclusivo, sem misturar jogos de competições diferentes.
                </p>
              </div>
              {activeStep > 1 && (
                <button
                  type="button"
                  onClick={() => {
                    if (activeStep === 3) {
                      setSelectedGender('');
                      setSelectedDivision('');
                    } else {
                      setSelectedSport('');
                      setSelectedGender('');
                      setSelectedDivision('');
                    }
                    setSelectedSeason('');
                    onChangeCompId('all');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#E2E8F0] text-xs font-bold text-[#1E293B] cursor-pointer shrink-0 self-start sm:self-center"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Voltar</span>
                </button>
              )}
            </div>

            {/* Interactive 4-step breadcrumb strip */}
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => {
                  setSelectedSport('');
                  setSelectedGender('');
                  setSelectedDivision('');
                  setSelectedSeason('');
                  onChangeCompId('all');
                }}
                className={`px-2.5 py-1 rounded border transition-colors cursor-pointer ${
                  activeStep === 1
                    ? 'bg-[#0B6633] text-white border-[#0B6633]'
                    : 'bg-[#ECFDF5] text-[#0B6633] border-[#BBF7D0]'
                }`}
              >
                1. Modalidade{activeSportMeta ? `: ${activeSportMeta.label}` : ''}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <button
                type="button"
                disabled={!selectedSport}
                onClick={() => {
                  if (!selectedSport) return;
                  setSelectedGender('');
                  setSelectedDivision('');
                  setSelectedSeason('');
                  onChangeCompId('all');
                }}
                className={`px-2.5 py-1 rounded border transition-colors ${
                  activeStep === 2
                    ? 'bg-[#0B6633] text-white border-[#0B6633] cursor-pointer'
                    : selectedGender
                    ? 'bg-[#ECFDF5] text-[#0B6633] border-[#BBF7D0] cursor-pointer'
                    : 'bg-[#F8FAFC] text-[#94A3B8] border-[#E2E8F0] cursor-not-allowed'
                }`}
              >
                2. Género{selectedGender ? `: ${selectedGender}` : ''}
              </button>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span
                className={`px-2.5 py-1 rounded border ${
                  activeStep === 3
                    ? 'bg-[#0B6633] text-white border-[#0B6633]'
                    : 'bg-[#F8FAFC] text-[#94A3B8] border-[#E2E8F0]'
                }`}
              >
                3. Divisão
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />
              <span className="px-2.5 py-1 rounded border bg-[#F8FAFC] text-[#94A3B8] border-[#E2E8F0]">
                4. Época & Calendário
              </span>
            </div>
          </div>

          {/* STEP 1: Modalidade */}
          {activeStep === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableSports.map(({ id, meta, comps, matchCount, genders }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => handleSelectSport(id)}
                  className="group text-start rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] hover:bg-white hover:border-[#0B6633] hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded text-[11px] font-extrabold uppercase tracking-wide ${meta.badgeClass}`}
                      >
                        {meta.shortLabel}
                      </span>
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        {Array.from(genders).join(' · ')}
                      </span>
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-[#0F172A] group-hover:text-[#0B6633] transition-colors">
                      {meta.label}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                      {meta.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#334155] tabular-nums">
                      {comps.length} {comps.length === 1 ? 'competição' : 'competições'} · {matchCount}{' '}
                      {matchCount === 1 ? 'jogo' : 'jogos'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-extrabold text-[#0B6633] group-hover:translate-x-0.5 transition-transform">
                      Escolher
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* STEP 2: Género */}
          {activeStep === 2 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {availableGenders.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleSelectGender(g.id)}
                  className="group text-start rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] hover:bg-white hover:border-[#0B6633] hover:shadow-md p-6 transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-extrabold uppercase tracking-wide ${
                          g.id === 'Feminino'
                            ? 'bg-[#9D174D] text-white'
                            : 'bg-[#0B4A9E] text-white'
                        }`}
                      >
                        <Users className="w-3.5 h-3.5" />
                        {g.label}
                      </span>
                      <span className="text-[11px] font-semibold text-[#64748B]">
                        {activeSportMeta?.label}
                      </span>
                    </div>
                    <h3 className="font-display font-extrabold text-xl text-[#0F172A] group-hover:text-[#0B6633] transition-colors">
                      {activeSportMeta?.label} {g.label}
                    </h3>
                    <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                      {g.description} ({g.divisions.size} {g.divisions.size === 1 ? 'divisão' : 'divisões'} separadas)
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#334155] tabular-nums">
                      {g.comps.length} {g.comps.length === 1 ? 'competição' : 'competições'} · {g.matchCount}{' '}
                      {g.matchCount === 1 ? 'jogo' : 'jogos'}
                    </span>
                    <span className="inline-flex items-center gap-1 font-extrabold text-[#0B6633] group-hover:translate-x-0.5 transition-transform">
                      Ver Divisões
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* STEP 3: Divisão */}
          {activeStep === 3 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {availableDivisions.map(({ id, meta, comps, matchCount, seasons }) => {
                const seasonText = Array.from(seasons).join(' / ');
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectDivision(id)}
                    className="group text-start rounded-xl border border-[#E2E8F0] bg-[#FAFBFD] hover:bg-white hover:border-[#0B6633] hover:shadow-md p-5 transition-all flex flex-col justify-between gap-4 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded text-[11px] font-extrabold uppercase tracking-wide ${meta.badgeClass}`}
                        >
                          {meta.shortLabel}
                        </span>
                        {seasonText && (
                          <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                            {seasonText}
                          </span>
                        )}
                      </div>
                      <h3 className="font-display font-extrabold text-lg text-[#0F172A] group-hover:text-[#0B6633] transition-colors">
                        {meta.label}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                        {activeSportMeta?.label} · {selectedGender} — {meta.description}
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#334155] tabular-nums">
                        {matchCount === 0
                          ? 'Sem jogos agendados'
                          : `${comps.length} ${comps.length === 1 ? 'competição' : 'competições'} · ${matchCount} ${matchCount === 1 ? 'jogo' : 'jogos'}`}
                      </span>
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#0B6633] group-hover:translate-x-0.5 transition-transform">
                        Abrir
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Official Notice Banner */}
        <div className="rounded-lg border border-amber-300 bg-gradient-to-r from-amber-50 via-[#FFFBEB] to-emerald-50/70 px-4 py-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
              <Info className="w-4 h-4" />
            </div>
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
                {t('calBoard.noticeBadge')}
              </p>
              <p className="text-xs sm:text-[13px] font-semibold text-[#1E293B] leading-snug">
                {t('calBoard.noticeQualifier')}
              </p>
              <p className="text-xs sm:text-[13px] font-bold text-[#92400E] leading-snug">
                {t('calBoard.noticeFirstDiv')}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Strict 4-Level Hierarchy Bar: Modalidade -> Género -> Divisão -> Época */}
      <div className="bg-white border border-[#E2E8F0] rounded-lg p-3 shadow-xs space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setSelectedSport('');
                setSelectedGender('');
                setSelectedDivision('');
                setSelectedSeason('');
                onChangeCompId('all');
                handleResetFilters();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#D1D5DB] bg-[#F8FAFC] hover:bg-[#E2E8F0] text-xs font-bold text-[#1E293B] cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>Modalidades</span>
            </button>

            <div className="h-5 w-px bg-[#E2E8F0] hidden sm:block" />

            {/* Modalidade switcher */}
            <div className="inline-flex flex-wrap items-center gap-1">
              {availableSports.map(({ id, meta }) => {
                const active = selectedSport === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => handleSelectSport(id)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? `${meta.badgeClass} border-transparent`
                        : 'bg-white border-[#D1D5DB] text-[#334155] hover:border-[#0B6633]'
                    }`}
                  >
                    {meta.shortLabel}
                  </button>
                );
              })}
            </div>

            <ChevronRight className="w-3.5 h-3.5 text-[#94A3B8]" />

            {/* Género switcher */}
            <div className="inline-flex items-center gap-1">
              {availableGenders.map((g) => {
                const active = selectedGender === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => handleSelectGender(g.id)}
                    className={`px-2.5 py-1 rounded text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? g.id === 'Feminino'
                          ? 'bg-[#9D174D] text-white border-transparent'
                          : 'bg-[#0B4A9E] text-white border-transparent'
                        : 'bg-white border-[#D1D5DB] text-[#334155] hover:border-[#0B6633]'
                    }`}
                  >
                    {g.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Época Desportiva selector */}
            {availableSeasons.length > 0 && (
              <select
                aria-label="Selecionar Época Desportiva"
                value={effectiveSeason}
                onChange={(e) => handleSelectSeason(e.target.value)}
                className="bg-[#F8FAFC] border border-[#CBD5E1] rounded-md px-2.5 py-1.5 text-xs font-bold text-[#1E293B] focus:outline-none focus:border-[#0B6633] cursor-pointer"
              >
                {availableSeasons.map((s) => (
                  <option key={s.season} value={s.season}>
                    Época {s.season}
                  </option>
                ))}
              </select>
            )}

            {/* Download PDF (A4) CTA */}
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-[#0B6633] hover:bg-[#094D26] disabled:opacity-60 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
              title="Descarregar este calendário exclusivo em PDF (papel A4)"
            >
              {exportingPdf ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>{exportingPdf ? 'A gerar PDF…' : 'Descarregar PDF (A4)'}</span>
            </button>
          </div>
        </div>

        {/* Divisão switcher strictly scoped to Modalidade + Género */}
        <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center gap-1.5">
          <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64748B] me-1">
            Divisão:
          </span>
          {availableDivisions.map(({ id, meta, matchCount }) => {
            const active = selectedDivision === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectDivision(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? `${meta.badgeClass} border-transparent shadow-xs`
                    : 'bg-white border-[#D1D5DB] text-[#334155] hover:border-[#0B6633]'
                }`}
              >
                <span>{meta.shortLabel}</span>
                <span
                  className={`text-[10px] font-extrabold tabular-nums px-1.5 py-0.5 rounded ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F1F5F9] text-[#475569]'
                  }`}
                >
                  {matchCount}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Top Header: Exclusive Calendar Title + Scoped Competition selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!hideTopTitle ? (
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-[26px] tracking-tight text-[#1E293B]">
              {fullHierarchyLabel || t('calBoard.title')}
            </h1>
            <p className="text-xs text-[#64748B] font-medium mt-0.5">
              {gridMatches.length} {gridMatches.length === 1 ? 'jogo' : 'jogos'} neste calendário exclusivo · Sem mistura entre modalidades, géneros ou divisões
            </p>
          </div>
        ) : (
          <div className="text-sm font-bold text-[#334155]">
            {fullHierarchyLabel || t('calBoard.title')}
          </div>
        )}

        {scopedCompetitions.length > 0 && (
          <div className="relative min-w-[230px] max-w-full sm:max-w-[360px]">
            <select
              aria-label={t('calendar.leagueLabel')}
              value={effectiveCompId}
              onChange={(e) => onChangeCompId(e.target.value)}
              className="w-full appearance-none bg-white border border-[#D1D5DB] rounded-md px-3.5 py-2.5 pr-9 text-xs font-bold uppercase tracking-wide text-[#1E293B] shadow-sm hover:border-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1CA64C]/30 cursor-pointer"
            >
              {scopedCompetitions.length > 1 && (
                <option value="all">Todas as provas desta divisão/época</option>
              )}
              {scopedCompetitions.map((c) => {
                const lc = tComp(c);
                return (
                  <option key={c.id} value={c.id}>
                    {lc.name}
                    {c.archived
                      ? ` — ${t('comp.archivedConsulta')}`
                      : c.awaitingTeamsUpdate
                      ? ` — ${t('comp.standbyTeams')}`
                      : ''}
                  </option>
                );
              })}
            </select>
            <span className="pointer-events-none absolute inset-y-0 end-3 flex items-center text-[#64748B] text-[10px]">
              ▼
            </span>
          </div>
        )}
      </div>

      {/* Action Toolbar: View mode switcher + Search + Province + Round + Minimal line icon buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
          <div className="inline-flex rounded-md border border-[#D1D5DB] bg-white overflow-hidden shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('rounds')}
              className={`px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                viewMode === 'rounds'
                  ? 'bg-[#0B6633] text-white'
                  : 'text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              <ListOrdered className="w-3.5 h-3.5" />
              <span>{t('calBoard.roundsView')}</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('board')}
              className={`px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors border-s border-[#D1D5DB] ${
                viewMode === 'board'
                  ? 'bg-[#363A38] text-white'
                  : 'text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>{t('calBoard.boardView')}</span>
            </button>
          </div>

          <div className="relative w-full sm:w-[230px]">
            <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute start-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={teamQuery}
              onChange={(e) => setTeamQuery(e.target.value)}
              placeholder={t('calBoard.searchPlaceholderFull')}
              className="w-full bg-white border border-[#D1D5DB] rounded-md ps-8 pe-7 py-1.5 text-xs text-[#1E293B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#1CA64C]"
            />
            {teamQuery && (
              <button
                type="button"
                onClick={() => setTeamQuery('')}
                className="absolute end-2 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#1E293B] cursor-pointer"
                aria-label={t('common.clear')}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label={t('calBoard.provinceLabel')}
            value={provinceFilter}
            onChange={(e) => setProvinceFilter(e.target.value)}
            className="bg-white border border-[#D1D5DB] rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#1E293B] focus:outline-none focus:border-[#1CA64C] cursor-pointer"
          >
            <option value="">{t('calBoard.allProvinces')}</option>
            {provinceOptions.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>

          <select
            aria-label={t('calBoard.roundLabel')}
            value={roundFilter}
            onChange={(e) => setRoundFilter(e.target.value)}
            className="bg-white border border-[#D1D5DB] rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#1E293B] focus:outline-none focus:border-[#1CA64C] cursor-pointer"
          >
            <option value="">{t('calBoard.allRounds')}</option>
            {roundOptions.map((r) => (
              <option key={r} value={String(r)}>
                {t('calBoard.roundPrefix')} {r}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1.5 text-[#1E293B] shrink-0">
          <button
            type="button"
            onClick={handleResetFilters}
            title={t('calBoard.refreshTip')}
            className="p-2 rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
          >
            <RefreshCw className="w-[18px] h-[18px]" strokeWidth={1.7} />
          </button>

          {canMutate && onAddManual && (
            <button
              type="button"
              onClick={onAddManual}
              title={t('calBoard.addTip')}
              className="p-2 rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
            >
              <PlusSquare className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>
          )}

          {canMutate && onToggleGenerator && (
            <button
              type="button"
              onClick={onToggleGenerator}
              title={t('calBoard.generateTip')}
              className="p-2 rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
            >
              <SquarePen className="w-[18px] h-[18px]" strokeWidth={1.7} />
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowRulesStrip((v) => !v)}
            title={t('calBoard.rulesTip')}
            className={`p-2 rounded-md transition-colors cursor-pointer ${
              showRulesStrip ? 'bg-[#363A38] text-white' : 'hover:bg-[#E2E8F0]'
            }`}
          >
            <CalendarClock className="w-[18px] h-[18px]" strokeWidth={1.7} />
          </button>

          <button
            type="button"
            onClick={handleJumpNextMatch}
            title={t('calBoard.clockTip')}
            className="p-2 rounded-md hover:bg-[#E2E8F0] transition-colors cursor-pointer"
          >
            <Clock className="w-[18px] h-[18px]" strokeWidth={1.7} />
          </button>
        </div>
      </div>

      {/* Official 2027 Moçambola Calendar Information Banner */}
      <div className="rounded-lg border border-amber-300 bg-gradient-to-r from-amber-50 via-[#FFFBEB] to-emerald-50/70 px-4 py-3 shadow-xs">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0 mt-0.5">
            <Info className="w-4 h-4" />
          </div>
          <div className="space-y-1 min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider text-amber-900">
              {t('calBoard.noticeBadge')}
            </p>
            <p className="text-xs sm:text-[13px] font-semibold text-[#1E293B] leading-snug">
              {t('calBoard.noticeQualifier')}
            </p>
            <p className="text-xs sm:text-[13px] font-bold text-[#92400E] leading-snug">
              {t('calBoard.noticeFirstDiv')}
            </p>
          </div>
        </div>
      </div>

      {/* Collapsible competition rules summary */}
      {showRulesStrip && (
        <div className="bg-sky-50 border border-sky-200 rounded-md px-4 py-2.5 text-xs text-sky-900 flex flex-wrap items-center justify-between gap-2">
          {selectedComp ? (
            <>
              <span>
                {t('calendar.activeRules')} <strong>{tFmt(selectedComp.format)}</strong> ·{' '}
                {selectedComp.clubIds.length} {t('home.teamsCount')} · {selectedComp.totalRounds}{' '}
                {t('calendar.plannedRounds')} ({selectedComp.pointsWin}/{selectedComp.pointsDraw}/
                {selectedComp.pointsLoss})
              </span>
              <span className="font-bold text-sky-800">
                {compScopedMatches.length} {t('calendar.scheduledMatches')}
              </span>
            </>
          ) : (
            <span>
              {t('calBoard.allComps')} · <strong>{compScopedMatches.length}</strong>{' '}
              {t('calendar.scheduledMatches')}
            </span>
          )}
        </div>
      )}

      {viewMode === 'rounds' ? (
        /* ORGANIZED 1.ª À ÚLTIMA JORNADA VIEW WITH CAMPO & PROVÍNCIA */
        <div className="space-y-4">
          {/* Quick Round Jump Pills */}
          {roundOptions.length > 1 && (
            <div className="bg-white border border-[#E2E8F0] rounded-lg px-3.5 py-2.5 flex flex-wrap items-center gap-1.5 shadow-xs">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#475569] me-1">
                {t('calBoard.jumpRound')}:
              </span>
              <button
                type="button"
                onClick={() => setRoundFilter('')}
                className={`px-2.5 py-1 rounded text-[11px] font-bold transition-colors cursor-pointer ${
                  roundFilter === ''
                    ? 'bg-[#111318] text-white'
                    : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]'
                }`}
              >
                {t('calBoard.allRounds')}
              </button>
              {roundOptions.map((r) => {
                const active = roundFilter === String(r);
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoundFilter(active ? '' : String(r))}
                    className={`px-2 py-1 rounded text-[11px] font-extrabold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B6633] text-white shadow-xs'
                        : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#1E293B] hover:border-[#0B6633]'
                    }`}
                  >
                    J{r}
                  </button>
                );
              })}
            </div>
          )}

          {groupedByDivisionAndRound.length === 0 ? (
            <div className="bg-white border border-[#E2E8F0] rounded-lg py-12 px-4 text-center space-y-2">
              <p className="text-sm font-bold text-[#1E293B]">
                Ainda não existem jogos agendados para {fullHierarchyLabel || 'esta competição'}.
              </p>
              <p className="text-xs text-[#64748B]">
                Este calendário é exclusivo e permanece separado de todas as outras modalidades, géneros e divisões.
              </p>
              {canMutate && onAddManual && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={onAddManual}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#0B6633] hover:bg-[#094D26] text-white text-xs font-bold cursor-pointer"
                  >
                    <PlusSquare className="w-3.5 h-3.5" />
                    <span>Agendar primeiro jogo</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByDivisionAndRound.map((divGroup) => {
                return (
                  <div key={divGroup.division} className="space-y-3.5">
                    {/* Exclusive hierarchy header */}
                    <div className="bg-[#0B6633] text-white px-4 py-2 rounded-md font-display font-black text-sm sm:text-base tracking-wide flex flex-wrap items-center justify-between gap-2 shadow-xs">
                      <span>
                        🏆 {activeSportMeta?.label} · {selectedGender} · {divGroup.divLabel}
                        {effectiveSeason ? ` (${effectiveSeason})` : ''}
                      </span>
                      <span className="text-xs bg-white/20 px-2 py-0.5 rounded font-bold tabular-nums">
                        {divGroup.rounds.reduce((acc, r) => acc + r.matches.length, 0)} Jogos
                      </span>
                    </div>
                    <div className="space-y-4 ps-1 sm:ps-2">
                      {divGroup.rounds.map((block) => {
                        return (
                          <section
                            key={`${divGroup.division}-${block.round}`}
                            className="bg-white border border-[#E2E8F0] rounded-lg overflow-hidden shadow-xs"
                          >
                            <div className="bg-[#111318] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2.5">
                                <h2 className="font-display font-extrabold text-sm sm:text-base tracking-wide">
                                  {block.title}
                                </h2>
                                {block.hasPendingFirstDivKickoff && (
                                  <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/60 text-amber-200 text-[10px] font-bold uppercase tracking-wide">
                                    {t('calBoard.kickoffPending')}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 text-[11px]">
                                {block.minDate && (
                                  <span className="text-white/80 font-medium tabular-nums">
                                    {block.minDate === block.maxDate
                                      ? fullDateFmt.format(parseIsoDate(block.minDate))
                                      : `${compactDateFmt.format(parseIsoDate(block.minDate))} – ${fullDateFmt.format(
                                          parseIsoDate(block.maxDate)
                                        )}`}
                                  </span>
                                )}
                                <span className="px-2 py-0.5 rounded bg-[#0B6633] text-white font-bold tabular-nums">
                                  {block.matches.length}{' '}
                                  {block.matches.length === 1 ? t('calBoard.gameCount') : t('calBoard.gamesCount')}
                                </span>
                              </div>
                            </div>
                            <div className="divide-y divide-[#E2E8F0]">
                              {block.matches.map((m, idx) => {
                                const home = getClub(m.homeClubId);
                                const away = getClub(m.awayClubId);
                                const comp = getCompetition(m.competitionId);
                                const lc = comp ? tComp(comp) : undefined;
                                const stadium = getStadium(m.stadiumId);
                                const campoName = stadium?.name || t('clubPortal.notDisclosed');
                                const provName =
                                  stadium?.country && stadium.country !== 'Moçambique'
                                    ? `${stadium.province || stadium.city}, ${stadium.country}`
                                    : stadium?.province || home?.province || stadium?.city || 'Moçambique';
                                const editableRow = mode === 'admin' && canEdit && !comp?.archived;
                                return (
                                  <div
                                    key={m.id}
                                    onClick={() => handleRowPrimaryClick(m)}
                                    className={`px-3.5 sm:px-4 py-3 grid grid-cols-1 lg:grid-cols-[175px_1fr_92px_1fr_250px] items-center gap-2.5 hover:bg-[#F8FAFC] transition-colors ${
                                      onSelectMatch || editableRow ? 'cursor-pointer' : ''
                                    }`}
                                  >
                                    {/* Date, time & competition label */}
                                    <div className="text-[11px] text-[#475569] min-w-0">
                                      <div className="flex items-center gap-1.5 font-bold text-[#1E293B] tabular-nums">
                                        <span className="w-5 text-[10px] font-extrabold text-[#94A3B8]">
                                          #{idx + 1}
                                        </span>
                                        <span>{fullDateFmt.format(parseIsoDate(m.date))}</span>
                                        <span>·</span>
                                        <span>{m.time}</span>
                                      </div>
                                      <p className="text-[10.5px] font-semibold text-[#0B6633] truncate mt-0.5 ps-6">
                                        {lc?.name || m.competitionId}
                                        {m.roundLabel ? ` · ${tDynamic(m.roundLabel)}` : ''}
                                      </p>
                                    </div>
                                    {/* Home team: full name + initials badge + official crest */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        if (onSelectClub && home) {
                                          e.stopPropagation();
                                          onSelectClub(home.id);
                                        }
                                      }}
                                      title={home?.name || m.homeClubId}
                                      className={`flex items-center lg:justify-end gap-2 min-w-0 text-start lg:text-end ${
                                        onSelectClub ? 'cursor-pointer hover:text-[#0B6633]' : ''
                                      }`}
                                    >
                                      <div className="flex items-center lg:justify-end gap-1.5 min-w-0">
                                        <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                                          {home?.name || m.homeClubId}
                                        </span>
                                        <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase tracking-wider text-[#0F172A] shrink-0">
                                          {home?.shortName || m.homeClubId.toUpperCase()}
                                        </span>
                                      </div>
                                      {home ? (
                                        <ClubCrest
                                          clubId={home.id}
                                          logoUrl={home.logoUrl}
                                          shortName={home.shortName}
                                          primaryColor={home.primaryColor}
                                          secondaryColor={home.secondaryColor}
                                          shieldStyle={home.shieldStyle}
                                          size={38}
                                        />
                                      ) : (
                                        <div className="w-[38px] h-[38px] rounded-full bg-[#E2E8F0] shrink-0" />
                                      )}
                                    </button>
                                    {/* Score / Vs badge */}
                                    <div className="flex flex-col items-center justify-center shrink-0">
                                      <span
                                        className={`px-3 py-1 rounded font-display font-extrabold text-sm tabular-nums ${
                                          m.status === 'em_direto'
                                            ? 'bg-[#E3245B] text-white'
                                            : m.status === 'terminado'
                                            ? 'bg-[#111318] text-white'
                                            : m.status === 'adiado'
                                            ? 'bg-amber-100 text-amber-900 text-[11px]'
                                            : 'bg-[#ECFDF5] border border-[#BBF7D0] text-[#0B6633]'
                                        }`}
                                      >
                                        {m.status === 'agendado'
                                          ? t('calBoard.vs')
                                          : m.status === 'adiado'
                                          ? tStatus('adiado')
                                          : `${m.homeScore} - ${m.awayScore}`}
                                      </span>
                                      <span className="text-[10px] font-semibold text-[#64748B] mt-0.5">
                                        {m.broadcast || tStatus(m.status)}
                                      </span>
                                    </div>
                                    {/* Away team: official crest + initials badge + full name */}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        if (onSelectClub && away) {
                                          e.stopPropagation();
                                          onSelectClub(away.id);
                                        }
                                      }}
                                      title={away?.name || m.awayClubId}
                                      className={`flex items-center gap-2 min-w-0 text-start ${
                                        onSelectClub ? 'cursor-pointer hover:text-[#0B6633]' : ''
                                      }`}
                                    >
                                      {away ? (
                                        <ClubCrest
                                          clubId={away.id}
                                          logoUrl={away.logoUrl}
                                          shortName={away.shortName}
                                          primaryColor={away.primaryColor}
                                          secondaryColor={away.secondaryColor}
                                          shieldStyle={away.shieldStyle}
                                          size={38}
                                        />
                                      ) : (
                                        <div className="w-[38px] h-[38px] rounded-full bg-[#E2E8F0] shrink-0" />
                                      )}
                                      <div className="flex items-center gap-1.5 min-w-0">
                                        <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase tracking-wider text-[#0F172A] shrink-0">
                                          {away?.shortName || m.awayClubId.toUpperCase()}
                                        </span>
                                        <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                                          {away?.name || m.awayClubId}
                                        </span>
                                      </div>
                                    </button>
                                    {/* Campo & Província + Admin actions */}
                                    <div className="flex items-center justify-between lg:justify-end gap-2 min-w-0 border-t lg:border-t-0 pt-2 lg:pt-0 border-[#F1F5F9]">
                                      <div className="flex items-start gap-1.5 min-w-0 text-start lg:text-end">
                                        <MapPin className="w-3.5 h-3.5 text-[#0B6633] shrink-0 mt-0.5 lg:order-2" />
                                        <div className="min-w-0 leading-tight lg:order-1">
                                          <p className="text-[11.5px] font-bold text-[#0F172A] truncate">
                                            {t('calBoard.venueField')}: {campoName}
                                          </p>
                                          <p className="text-[11px] font-semibold text-[#64748B] truncate">
                                            {t('calBoard.provinceField')}: {provName}
                                          </p>
                                        </div>
                                      </div>
                                      {editableRow && (
                                        <div
                                          className="flex items-center gap-1 shrink-0 ps-1"
                                          onClick={(e) => e.stopPropagation()}
                                        >
                                          {onSaveMatch && (
                                            <button
                                              type="button"
                                              onClick={() => setEditingMatch({ ...m })}
                                              title={t('calBoard.editMatch')}
                                              className="p-1 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                                            >
                                              <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                                            </button>
                                          )}
                                          {onDeleteMatch && (
                                            <button
                                              type="button"
                                              onClick={() => setConfirmDeleteId(m.id)}
                                              title={t('calBoard.deleteMatch')}
                                              className="p-1 text-[#475569] hover:text-[#DC2626] cursor-pointer"
                                            >
                                              <MinusCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
                                            </button>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          </section>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Split 2-Column Layout: Filtered List + Monthly Grid */
        <div className="grid grid-cols-1 xl:grid-cols-[minmax(420px,46%)_1fr] gap-5 items-start">
          {/* LEFT PANEL: Calendário filtrado */}
          <section className="bg-white border border-[#E2E8F0] rounded-sm overflow-hidden shadow-xs">
            <div className="bg-[#363A38] text-white text-center py-2.5 px-4 text-sm font-semibold tracking-wide">
              {t('calBoard.filteredTitle')}
            </div>

            {/* Filter grid */}
            <div className="p-3.5 border-b border-[#E5E7EB] space-y-2.5 text-xs bg-white">
              <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
                <label htmlFor="cal-from" className="font-bold text-[#1E293B] whitespace-nowrap">
                  {t('calBoard.from')}
                </label>
                <input
                  id="cal-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1 text-xs text-[#334155] bg-white focus:outline-none focus:border-[#1CA64C]"
                />
                <label htmlFor="cal-to" className="font-bold text-[#1E293B] whitespace-nowrap">
                  {t('calBoard.to')}
                </label>
                <input
                  id="cal-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1 text-xs text-[#334155] bg-white focus:outline-none focus:border-[#1CA64C]"
                />
              </div>

              <div className="grid grid-cols-[auto_1fr_auto_1fr] items-center gap-2">
                <label htmlFor="cal-cat" className="font-bold text-[#1E293B] whitespace-nowrap">
                  {t('calBoard.category')}
                </label>
                <select
                  id="cal-cat"
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1 text-xs text-[#334155] bg-white focus:outline-none focus:border-[#1CA64C]"
                >
                  <option value="">{t('calBoard.selectPlaceholder')}</option>
                  {categoryOptions.map((cat) => (
                    <option key={cat} value={cat}>
                      {tCat(cat)}
                    </option>
                  ))}
                </select>

                <label htmlFor="cal-series" className="font-bold text-[#1E293B] whitespace-nowrap">
                  {t('calBoard.series')}
                </label>
                <select
                  id="cal-series"
                  value={seriesFilter}
                  onChange={(e) => setSeriesFilter(e.target.value)}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1 text-xs text-[#334155] bg-white focus:outline-none focus:border-[#1CA64C]"
                >
                  <option value="">{t('calBoard.selectPlaceholder')}</option>
                  {seriesOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              {selectedDay && (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5 text-[11px] text-emerald-900 font-semibold">
                  <span>
                    {t('calBoard.selectedDayFilter')}:{' '}
                    <strong>{compactDateFmt.format(parseIsoDate(selectedDay))}</strong> ({listMatches.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedDay(null)}
                    className="text-emerald-800 underline hover:text-emerald-950 cursor-pointer"
                  >
                    {t('calBoard.clearDay')}
                  </button>
                </div>
              )}
            </div>

            {/* Match list grouped by Round - Date pill */}
            <div className="p-3 space-y-3.5 max-h-[680px] overflow-y-auto bg-white">
              {groupedList.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  {t('calBoard.noMatches')}
                </div>
              ) : (
                groupedList.map((group) => (
                  <div key={group.key} className="space-y-2">
                    {/* Centered round-date pill header */}
                    <div className="flex justify-center">
                      <span className="inline-block px-4 py-1 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-xs font-extrabold text-[#1E293B] shadow-[0_1px_1px_rgba(0,0,0,0.03)]">
                        {group.header}
                      </span>
                    </div>

                    {/* Pill match rows with Campo & Província footer */}
                    <div className="space-y-2">
                      {group.matches.map((m) => {
                        runningIndex += 1;
                        const rowNum = runningIndex;
                        const home = getClub(m.homeClubId);
                        const away = getClub(m.awayClubId);
                        const comp = getCompetition(m.competitionId);
                        const stadium = getStadium(m.stadiumId);
                        const campoName = stadium?.name || t('clubPortal.notDisclosed');
                        const provName =
                          stadium?.country && stadium.country !== 'Moçambique'
                            ? `${stadium.province || stadium.city}, ${stadium.country}`
                            : stadium?.province || home?.province || stadium?.city || 'Moçambique';
                        const editableRow = mode === 'admin' && canEdit && !comp?.archived;
                        const shortDate = compactDateFmt.format(parseIsoDate(m.date));

                        return (
                          <div
                            key={m.id}
                            onClick={() => handleRowPrimaryClick(m)}
                            className={`rounded-2xl bg-[#F6F7F8] hover:bg-white border border-[#E5E7EB] hover:border-[#CBD5E1] px-2.5 sm:px-3 py-1.5 transition-colors shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${
                              onSelectMatch || editableRow ? 'cursor-pointer' : ''
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              {/* Row index number */}
                              <span
                                className={`w-5 text-center text-[11px] font-extrabold tabular-nums shrink-0 ${getRowNumberColor(
                                  m
                                )}`}
                              >
                                {rowNum}
                              </span>

                              {/* Home crest */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (onSelectClub && home) {
                                    e.stopPropagation();
                                    onSelectClub(home.id);
                                  }
                                }}
                                className={`shrink-0 ${onSelectClub ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
                                aria-label={home?.name || m.homeClubId}
                              >
                                {home ? (
                                  <ClubCrest
                                    clubId={home.id}
                                    logoUrl={home.logoUrl}
                                    shortName={home.shortName}
                                    primaryColor={home.primaryColor}
                                    secondaryColor={home.secondaryColor}
                                    shieldStyle={home.shieldStyle}
                                    size={38}
                                  />
                                ) : (
                                  <div className="w-[38px] h-[38px] rounded-full bg-[#E2E8F0]" />
                                )}
                              </button>

                              {/* Home club initials + name */}
                              <div className="flex-1 min-w-0 text-center leading-tight" title={home?.name || m.homeClubId}>
                                <span className="block text-[11.5px] font-black tracking-wider uppercase text-[#0F172A]">
                                  {home?.shortName || m.homeClubId.toUpperCase()}
                                </span>
                                <span className="block text-[9.5px] font-medium text-[#475569] truncate">
                                  {home?.name || m.homeClubId}
                                </span>
                              </div>

                              {/* Center Vs. / Score + Date + Time */}
                              <div className="w-[62px] sm:w-[70px] shrink-0 text-center leading-tight tabular-nums">
                                {m.status === 'agendado' ? (
                                  <>
                                    <span
                                      className={`block text-[11px] font-extrabold ${
                                        rowNum % 2 === 0 ? 'text-[#EAB308]' : 'text-[#1CA64C]'
                                      }`}
                                    >
                                      {t('calBoard.vs')}
                                    </span>
                                    <span className="block text-[9.5px] font-medium text-[#64748B]">
                                      {shortDate}
                                    </span>
                                    <span className="block text-[9.5px] font-semibold text-[#475569]">
                                      {m.time}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <span
                                      className={`block text-xs font-extrabold ${
                                        m.status === 'em_direto' ? 'text-[#E3245B]' : 'text-[#1E293B]'
                                      }`}
                                    >
                                      {m.homeScore} - {m.awayScore}
                                    </span>
                                    <span className="block text-[9px] font-semibold text-[#64748B]">
                                      {m.status === 'em_direto'
                                        ? tStatus(m.status)
                                        : shortDate}
                                    </span>
                                    {m.status !== 'em_direto' && (
                                      <span className="block text-[9px] text-[#94A3B8]">{m.time}</span>
                                    )}
                                  </>
                                )}
                              </div>

                              {/* Away club initials + name */}
                              <div className="flex-1 min-w-0 text-center leading-tight" title={away?.name || m.awayClubId}>
                                <span className="block text-[11.5px] font-black tracking-wider uppercase text-[#0F172A]">
                                  {away?.shortName || m.awayClubId.toUpperCase()}
                                </span>
                                <span className="block text-[9.5px] font-medium text-[#475569] truncate">
                                  {away?.name || m.awayClubId}
                                </span>
                              </div>

                              {/* Away crest */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  if (onSelectClub && away) {
                                    e.stopPropagation();
                                    onSelectClub(away.id);
                                  }
                                }}
                                className={`shrink-0 ${onSelectClub ? 'cursor-pointer hover:scale-105 transition-transform' : ''}`}
                                aria-label={away?.name || m.awayClubId}
                              >
                                {away ? (
                                  <ClubCrest
                                    clubId={away.id}
                                    logoUrl={away.logoUrl}
                                    shortName={away.shortName}
                                    primaryColor={away.primaryColor}
                                    secondaryColor={away.secondaryColor}
                                    shieldStyle={away.shieldStyle}
                                    size={38}
                                  />
                                ) : (
                                  <div className="w-[38px] h-[38px] rounded-full bg-[#E2E8F0]" />
                                )}
                              </button>

                              {/* Right Admin Edit / Delete Icons */}
                              {editableRow && (
                                <div
                                  className="flex items-center gap-1 shrink-0 ps-1"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  {onSaveMatch && (
                                    <button
                                      type="button"
                                      onClick={() => setEditingMatch({ ...m })}
                                      title={t('calBoard.editMatch')}
                                      className="p-1 text-[#475569] hover:text-[#1E293B] cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" strokeWidth={1.8} />
                                    </button>
                                  )}
                                  {onDeleteMatch && (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(m.id)}
                                      title={t('calBoard.deleteMatch')}
                                      className="p-1 text-[#475569] hover:text-[#DC2626] cursor-pointer"
                                    >
                                      <MinusCircle className="w-3.5 h-3.5" strokeWidth={1.8} />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Campo & Província subline */}
                            <div className="mt-1 pt-1 border-t border-[#E2E8F0]/70 flex items-center justify-center gap-1 text-[10.5px] text-[#475569]">
                              <MapPin className="w-3 h-3 text-[#0B6633] shrink-0" />
                              <span className="truncate font-medium">
                                {campoName} · <strong className="text-[#1E293B]">{provName}</strong>
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          {/* RIGHT PANEL: Calendário geral (Monthly Grid) */}
          <section className="bg-white border border-[#E2E8F0] rounded-sm overflow-hidden shadow-xs">
            <div className="bg-[#363A38] text-white text-center py-2.5 px-4 text-sm font-semibold tracking-wide">
              {t('calBoard.generalTitle')}
            </div>

            <div className="p-3.5 sm:p-4 space-y-3.5">
              {/* Green toggle switch: Mostrar eventos */}
              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  role="switch"
                  aria-checked={showEvents}
                  onClick={() => setShowEvents((v) => !v)}
                  className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors cursor-pointer ${
                    showEvents ? 'bg-[#1CA64C]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`inline-block h-4.5 w-4.5 rounded-full bg-white shadow transform transition-transform ${
                      showEvents ? 'translate-x-6.5 rtl:-translate-x-6.5' : 'translate-x-1 rtl:-translate-x-1'
                    }`}
                  />
                </button>
                <span className="text-xs font-extrabold text-[#1E293B]">
                  {t('calBoard.showEvents')}
                </span>
              </div>

              {/* Month title + Today & Prev/Next controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <h2 className="text-lg sm:text-xl font-normal text-[#1E293B] capitalize">
                  {monthHeading}
                </h2>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleGoToday}
                    className="px-3 py-1.5 rounded bg-[#2B3440] hover:bg-[#1E293B] text-white text-xs font-semibold cursor-pointer transition-colors"
                  >
                    {t('calBoard.today')}
                  </button>
                  <div className="inline-flex rounded overflow-hidden">
                    <button
                      type="button"
                      onClick={handlePrevMonth}
                      aria-label={t('calBoard.prevMonth')}
                      className="px-2.5 py-1.5 bg-[#2B3440] hover:bg-[#1E293B] text-white cursor-pointer transition-colors border-e border-white/15"
                    >
                      <ChevronLeft className="w-4 h-4 rtl:rotate-180" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextMonth}
                      aria-label={t('calBoard.nextMonth')}
                      className="px-2.5 py-1.5 bg-[#2B3440] hover:bg-[#1E293B] text-white cursor-pointer transition-colors"
                    >
                      <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Monthly Grid */}
              <div className="border-r border-b border-[#E5E7EB] overflow-x-auto">
                <div className="min-w-[520px]">
                  {/* Weekday headers */}
                  <div className="grid grid-cols-7 bg-white border-t border-l border-[#E5E7EB]">
                    {weekdayHeaders.map((dayName, i) => (
                      <div
                        key={`${dayName}-${i}`}
                        className="py-1.5 text-center text-[11px] font-bold text-[#2563EB] lowercase border-r border-[#E5E7EB] last:border-r-0"
                      >
                        {dayName}
                      </div>
                    ))}
                  </div>

                  {/* Day cells */}
                  <div className="grid grid-cols-7">
                    {monthCells.map((cell) => {
                      const dayMatches = matchesByDay.get(cell.iso) || [];
                      const isToday = cell.iso === TODAY_ISO;
                      const isSelected = cell.iso === selectedDay;

                      return (
                        <div
                          key={cell.iso}
                          onClick={() =>
                            setSelectedDay((prev) => (prev === cell.iso ? null : cell.iso))
                          }
                          className={`min-h-[96px] border-t border-l border-[#E5E7EB] p-1 flex flex-col gap-0.5 cursor-pointer transition-colors ${
                            isSelected
                              ? 'bg-emerald-50 ring-1 ring-inset ring-[#1CA64C]'
                              : isToday
                              ? 'bg-amber-50/50'
                              : cell.inMonth
                              ? 'bg-white hover:bg-[#F8FAFC]'
                              : 'bg-[#FAFAFA] hover:bg-[#F1F5F9]'
                          }`}
                        >
                          {/* Day number top-right */}
                          <div className="flex justify-end mb-0.5">
                            <span
                              className={`text-[11px] tabular-nums leading-none px-1 py-0.5 rounded ${
                                isToday
                                  ? 'bg-[#1CA64C] text-white font-bold'
                                  : cell.inMonth
                                  ? 'text-[#334155] font-medium'
                                  : 'text-[#94A3B8]'
                              }`}
                            >
                              {cell.date.getDate()}
                            </span>
                          </div>

                          {/* Stacked match pills with club logos & initials */}
                          {showEvents && dayMatches.slice(0, 3).map((m, idx) => {
                            const h = getClub(m.homeClubId);
                            const a = getClub(m.awayClubId);
                            const std = getStadium(m.stadiumId);
                            const prov = std?.province || h?.province || std?.city || '';
                            const hInitials = (h?.shortName || m.homeClubId).slice(0, 5).toUpperCase();
                            const aInitials = (a?.shortName || m.awayClubId).slice(0, 5).toUpperCase();
                            const midText =
                              m.status === 'agendado' ? 'vs' : `${m.homeScore}-${m.awayScore}`;

                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleRowPrimaryClick(m);
                                }}
                                title={`${h?.name || m.homeClubId} (${hInitials}) vs ${a?.name || m.awayClubId} (${aInitials}) · ${m.time}${
                                  std?.name ? ` · ${std.name}${prov ? ` (${prov})` : ''}` : ''
                                }`}
                                className={`w-full flex items-center justify-between gap-1 text-[9px] font-bold text-white px-1 py-[2px] rounded-[2px] hover:opacity-90 cursor-pointer ${getPillColor(
                                  m,
                                  idx
                                )}`}
                              >
                                <span className="inline-flex items-center gap-0.5 min-w-0">
                                  {h && (
                                    <ClubCrest
                                      clubId={h.id}
                                      logoUrl={h.logoUrl}
                                      shortName={h.shortName}
                                      primaryColor={h.primaryColor}
                                      secondaryColor={h.secondaryColor}
                                      shieldStyle={h.shieldStyle}
                                      size={14}
                                      className="hover:scale-100 rounded-[2px]"
                                    />
                                  )}
                                  <span className="truncate font-extrabold tracking-tight">{hInitials}</span>
                                </span>
                                <span className="shrink-0 opacity-90 text-[8.5px] font-semibold tabular-nums">
                                  {midText}
                                </span>
                                <span className="inline-flex items-center gap-0.5 min-w-0">
                                  <span className="truncate font-extrabold tracking-tight">{aInitials}</span>
                                  {a && (
                                    <ClubCrest
                                      clubId={a.id}
                                      logoUrl={a.logoUrl}
                                      shortName={a.shortName}
                                      primaryColor={a.primaryColor}
                                      secondaryColor={a.secondaryColor}
                                      shieldStyle={a.shieldStyle}
                                      size={14}
                                      className="hover:scale-100 rounded-[2px]"
                                    />
                                  )}
                                </span>
                              </button>
                            );
                          })}

                          {/* Red count badge matching reference image */}
                          {showEvents && dayMatches.length > 0 && (
                            <div className="mt-auto pt-0.5 flex items-center justify-start">
                              <span
                                title={`${dayMatches.length} ${t('calBoard.matchesOnDay')}`}
                                className="inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#DC3545] text-white text-[9px] font-extrabold tabular-nums leading-none"
                              >
                                {dayMatches.length}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* Inline Admin Edit Match Modal */}
      {editingMatch && onSaveMatch && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setEditingMatch(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => {
              e.preventDefault();
              onSaveMatch(editingMatch);
              setEditingMatch(null);
            }}
            className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-lg overflow-hidden text-xs shadow-xl"
          >
            <div className="bg-[#363A38] text-white px-4 py-3 flex items-center justify-between">
              <h3 className="font-display font-bold text-sm">
                {t('calBoard.editMatch')}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="flex items-center justify-between bg-[#F8FAFC] border border-[#E2E8F0] rounded p-2.5 font-bold text-[#1E293B]">
                <span>{getClub(editingMatch.homeClubId)?.name || editingMatch.homeClubId}</span>
                <span className="text-[#1CA64C]">{t('calBoard.vs')}</span>
                <span>{getClub(editingMatch.awayClubId)?.name || editingMatch.awayClubId}</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matches.round')}</span>
                  <input
                    type="number"
                    min={1}
                    value={editingMatch.round}
                    onChange={(e) =>
                      setEditingMatch({ ...editingMatch, round: Number(e.target.value) || 1 })
                    }
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.date')}</span>
                  <input
                    type="date"
                    value={editingMatch.date}
                    onChange={(e) => setEditingMatch({ ...editingMatch, date: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.time')}</span>
                  <input
                    type="time"
                    value={editingMatch.time}
                    onChange={(e) => setEditingMatch({ ...editingMatch, time: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matches.stadium')}</span>
                  <select
                    value={editingMatch.stadiumId}
                    onChange={(e) =>
                      setEditingMatch({ ...editingMatch, stadiumId: e.target.value })
                    }
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                  >
                    {state.stadiums.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.province || s.city})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.status')}</span>
                  <select
                    value={editingMatch.status}
                    onChange={(e) =>
                      setEditingMatch({
                        ...editingMatch,
                        status: e.target.value as MatchStatus,
                      })
                    }
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                  >
                    {(['agendado', 'em_direto', 'terminado', 'adiado'] as MatchStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {tStatus(st)}
                        </option>
                      )
                    )}
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="font-semibold block mb-1">
                    {getClub(editingMatch.homeClubId)?.shortName || t('common.homeTeam')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editingMatch.homeScore}
                    onChange={(e) =>
                      setEditingMatch({ ...editingMatch, homeScore: Number(e.target.value) || 0 })
                    }
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">
                    {getClub(editingMatch.awayClubId)?.shortName || t('common.awayTeam')}
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={editingMatch.awayScore}
                    onChange={(e) =>
                      setEditingMatch({ ...editingMatch, awayScore: Number(e.target.value) || 0 })
                    }
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('calBoard.broadcast')}</span>
                  <input
                    type="text"
                    value={editingMatch.broadcast || ''}
                    onChange={(e) =>
                      setEditingMatch({ ...editingMatch, broadcast: e.target.value || undefined })
                    }
                    placeholder="TVM"
                    className="w-full border border-[#CBD5E1] rounded px-2 py-1.5"
                  />
                </label>
              </div>
              {getStadium(editingMatch.stadiumId) && (
                <p className="text-[11px] text-[#64748B]">
                  {getStadium(editingMatch.stadiumId)?.name} ·{' '}
                  {getStadium(editingMatch.stadiumId)?.province || getStadium(editingMatch.stadiumId)?.city}
                </p>
              )}
            </div>
            <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingMatch(null)}
                className="px-3.5 py-1.5 border border-[#CBD5E1] bg-white rounded font-semibold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-[#1CA64C] hover:bg-[#158A3E] text-white rounded font-bold cursor-pointer"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Clean in-page Delete Confirm Modal (no window.confirm) */}
      {confirmDeleteId && onDeleteMatch && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-sm p-5 space-y-4 text-xs shadow-xl"
          >
            <p className="font-bold text-sm text-[#1E293B]">{t('calBoard.confirmDelete')}</p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteId(null)}
                className="px-3.5 py-1.5 border border-[#CBD5E1] bg-white rounded font-semibold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteMatch(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-4 py-1.5 bg-[#DC2626] hover:bg-[#B91C1C] text-white rounded font-bold cursor-pointer"
              >
                {t('common.delete')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
