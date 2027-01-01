import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  ListOrdered,
  MapPin,
  MinusCircle,
  Pencil,
  PlusSquare,
  RefreshCw,
  Search,
  SquarePen,
  X,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useMocambola } from '../../store/MocambolaContext';
import { Competition, CompetitionCategory, Match, MatchStatus } from '../../types';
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
  const [divisionFilter, setDivisionFilter] = useState('');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [showEvents, setShowEvents] = useState(true);
  const [showRulesStrip, setShowRulesStrip] = useState(false);

  // Admin inline edit & delete modals
  const [editingMatch, setEditingMatch] = useState<Match | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const boardCompetitions = competitionsOverride || state.competitions;
  const boardMatches = matchesOverride || state.matches;

  const selectedComp: Competition | undefined =
    selectedCompId && selectedCompId !== 'all'
      ? boardCompetitions.find((c) => c.id === selectedCompId)
      : undefined;

  // All matches scoped by competition selector (before secondary filters), ordered cleanly 1st -> last round
  const compScopedMatches = useMemo(() => {
    const list =
      selectedCompId === 'all'
        ? boardMatches
        : boardMatches.filter((m) => m.competitionId === selectedCompId);
    return [...list].sort(
      (a, b) => a.round - b.round || a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
    );
  }, [boardMatches, selectedCompId]);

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

  // Sync month when competition changes so calendar shows real matches immediately
  useEffect(() => {
    setViewYear(defaultMonthDate.getFullYear());
    setViewMonth(defaultMonthDate.getMonth());
    setSelectedDay(null);
    setSeriesFilter('');
    setProvinceFilter('');
    setRoundFilter('');
    setDivisionFilter('');
  }, [selectedCompId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Distinct categories from competitions
  const categoryOptions = useMemo(() => {
    const set = new Set<CompetitionCategory>();
    boardCompetitions.forEach((c) => {
      if (selectedCompId === 'all' || c.id === selectedCompId) {
        set.add(c.category);
      }
    });
    return Array.from(set);
  }, [boardCompetitions, selectedCompId]);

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

  // Distinct division tiers from competitions
  const divisionOptions = useMemo(() => {
    const set = new Set<string>();
    boardCompetitions.forEach((c) => {
      if (selectedCompId === 'all' || c.id === selectedCompId) {
        set.add(c.divisionTier || (c.category === 'ii_divisao' ? 'ii_divisao' : 'i_divisao'));
      }
    });
    return Array.from(set);
  }, [boardCompetitions, selectedCompId]);

  // Distinct round numbers sorted ascending 1 -> Última Jornada
  const roundOptions = useMemo(() => {
    const set = new Set<number>();
    for (const m of compScopedMatches) {
      set.add(m.round);
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [compScopedMatches]);

  // Matches filtered by search, category, series, division, province, round, date range
  const gridMatches = useMemo(() => {
    const q = teamQuery.trim().toLowerCase();
    return compScopedMatches.filter((m) => {
      const comp = getCompetition(m.competitionId);
      if (categoryFilter && comp?.category !== categoryFilter) return false;
      const divTier = comp?.divisionTier || (comp?.category === 'ii_divisao' ? 'ii_divisao' : 'i_divisao');
      if (divisionFilter && divTier !== divisionFilter) return false;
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
  }, [compScopedMatches, categoryFilter, divisionFilter, seriesFilter, roundFilter, provinceFilter, fromDate, toDate, teamQuery, getClub, getCompetition, getStadium, t, tDynamic]);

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

  // Grouped by division tier then round ordered 1 -> last round
  const groupedByDivisionAndRound = useMemo(() => {
    const divMap = new Map<string, Map<number, Match[]>>();
    for (const m of gridMatches) {
      const comp = getCompetition(m.competitionId);
      const div = comp?.divisionTier || (comp?.category === 'ii_divisao' ? 'ii_divisao' : 'i_divisao');
      let roundMap = divMap.get(div);
      if (!roundMap) {
        roundMap = new Map<number, Match[]>();
        divMap.set(div, roundMap);
      }
      const arr = roundMap.get(m.round) || [];
      arr.push(m);
      roundMap.set(m.round, arr);
    }

    // Sort divisions: i_divisao first, ii_divisao second, others after
    const divOrder = ['i_divisao', 'ii_divisao', 'regional', 'provincial', 'distrital', 'taca', 'especial'];
    const sortedDivs = Array.from(divMap.keys()).sort((a, b) => {
      const idxA = divOrder.indexOf(a);
      const idxB = divOrder.indexOf(b);
      return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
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
              customLabels.length === 1 && selectedCompId !== 'all'
                ? customLabels[0]
                : `${t('calBoard.roundPrefix')} ${round}`,
            minDate,
            maxDate,
            hasPendingFirstDivKickoff,
            matches: sorted,
          };
        });

      const divLabel =
        division === 'i_divisao'
          ? 'I Divisão (Moçambola)'
          : division === 'ii_divisao'
          ? 'II Divisão'
          : division === 'provincial'
          ? 'Fases Provinciais'
          : division === 'distrital'
          ? 'Fases Distritais'
          : division === 'taca'
          ? 'Taça de Moçambique'
          : division.toUpperCase();

      return {
        division,
        divLabel,
        rounds,
      };
    });
  }, [gridMatches, getCompetition, selectedCompId, t, tDynamic]);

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
    setDivisionFilter('');
    setSelectedDay(null);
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

  return (
    <div className="space-y-4">
      {/* Top Header: Title + Competition selector (matching reference layout) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {!hideTopTitle ? (
          <h1 className="font-display font-extrabold text-2xl sm:text-[28px] tracking-tight text-[#1E293B]">
            {t('calBoard.title')}
          </h1>
        ) : (
          <div className="text-sm font-bold text-[#334155]">{t('calBoard.title')}</div>
        )}

        <div className="relative min-w-[230px] max-w-full sm:max-w-[340px]">
          <select
            aria-label={t('calendar.leagueLabel')}
            value={selectedCompId}
            onChange={(e) => onChangeCompId(e.target.value)}
            className="w-full appearance-none bg-white border border-[#D1D5DB] rounded-md px-3.5 py-2.5 pr-9 text-xs font-bold uppercase tracking-wide text-[#1E293B] shadow-sm hover:border-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1CA64C]/30 cursor-pointer"
          >
            {allowAllComps && (
              <option value="all">{t('calBoard.allComps')}</option>
            )}
            {boardCompetitions.map((c) => {
              const lc = tComp(c);
              return (
                <option key={c.id} value={c.id}>
                  {c.category === 'africano' ? '🌍 ' : ''}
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
            aria-label="Divisão"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="bg-white border border-[#D1D5DB] rounded-md px-2.5 py-1.5 text-xs font-semibold text-[#1E293B] focus:outline-none focus:border-[#1CA64C] cursor-pointer"
          >
            <option value="">Todas as Divisões (I, II...)</option>
            {divisionOptions.map((div) => (
              <option key={div} value={div}>
                {div === 'i_divisao'
                  ? 'I Divisão (Moçambola)'
                  : div === 'ii_divisao'
                  ? 'II Divisão'
                  : div === 'provincial'
                  ? 'Fase Provincial'
                  : div === 'taca'
                  ? 'Taça'
                  : div.toUpperCase()}
              </option>
            ))}
          </select>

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
            <div className="bg-white border border-[#E2E8F0] rounded-lg py-12 text-center text-xs text-[#64748B]">
              {t('calBoard.noMatches')}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByDivisionAndRound.map((divGroup) => {
                return (
                  <div key={divGroup.division} className="space-y-3.5">
                    {/* Division Header (I Divisão, II Divisão, etc.) */}
                    <div className="bg-[#0B6633] text-white px-4 py-2 rounded-md font-display font-black text-sm sm:text-base tracking-wide flex items-center justify-between shadow-xs">
                      <span>🏆 {divGroup.divLabel}</span>
                      <span className="text-xs bg-white/20 px-2 py-0.5 rounded font-bold">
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
