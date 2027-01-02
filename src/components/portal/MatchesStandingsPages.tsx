import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, FileDown, Filter, Loader2, MapPin } from 'lucide-react';
import { AFRICAN_COUNTRIES } from '../../data/africanClubsData';
import { TODAY_ISO } from '../../data/seedData';
import { useLiveNow } from '../../hooks/useLiveNow';
import { useMocambola } from '../../store/MocambolaContext';
import { Match, Player, SportType } from '../../types';
import {
  downloadCalendarA4Pdf,
  getCalendarDivisionMeta,
  getCalendarSportMeta,
  resolveCalendarDivision,
  resolveCalendarGender,
  resolveCalendarSport,
} from '../../utils/calendarPdf';
import { computeGroupedStandings, DEFAULT_TIEBREAKERS, getLiveMatchClock, TIEBREAKER_LABELS } from '../../utils/football';
import { isCompetitionBlockedForPublic, isPlayerBlockedForPublic } from '../../utils/competitionEngine';
import { ClubCrest } from '../shared/ClubCrest';
import { MatchCalendarBoard } from '../shared/MatchCalendarBoard';
import { TopScorersShowcase } from './TopScorersShowcase';

export const MatchesPage: React.FC<{
  initialTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
  initialCompetitionId?: string;
  onSelectMatch: (m: Match) => void;
  onSelectClub?: (clubId: string) => void;
  onRequireAuth?: (reason?: string) => void;
}> = ({ initialTab = 'calendario', initialCompetitionId = 'all', onSelectMatch, onSelectClub }) => {
  const { state, t, tDate, tStatus, tComp, tDynamic, getClub, getCompetition, getStadium } = useMocambola();
  const [tab, setTab] = useState<'hoje' | 'direto' | 'resultados' | 'calendario'>(initialTab);
  const [compFilter, setCompFilter] = useState(initialCompetitionId || 'all');
  const [groupBy, setGroupBy] = useState<'competicao' | 'data'>('competicao');
  const [calendarView, setCalendarView] = useState<'board' | 'list'>('board');
  const [listSport, setListSport] = useState<SportType | ''>('');
  const [listGender, setListGender] = useState<'Masculino' | 'Feminino' | ''>('');
  const [listDivision, setListDivision] = useState<string>('');
  const [listSeason, setListSeason] = useState<string>('');
  const [exportingPdf, setExportingPdf] = useState(false);
  const [resultRound, setResultRound] = useState<string>('latest');
  const [resultDate, setResultDate] = useState<string>('all');
  const hasLiveMatches = useMemo(
    () => state.matches.some((m) => m.status === 'em_direto' && !m.livePausedAt),
    [state.matches]
  );
  const nowMs = useLiveNow(hasLiveMatches);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  React.useEffect(() => {
    if (initialCompetitionId) setCompFilter(initialCompetitionId);
  }, [initialCompetitionId]);

  const visibleCompetitions = useMemo(
    () => state.competitions.filter((c) => !isCompetitionBlockedForPublic(c, state)),
    [state.competitions, state.leagueVisibility]
  );

  const visibleCompIds = useMemo(
    () => new Set(visibleCompetitions.map((c) => c.id)),
    [visibleCompetitions]
  );

  const availableListSports = useMemo(() => {
    const set = new Set<SportType>();
    for (const c of visibleCompetitions) set.add(resolveCalendarSport(c));
    return Array.from(set)
      .map((s) => getCalendarSportMeta(s))
      .sort((a, b) => a.order - b.order);
  }, [visibleCompetitions]);

  const effectiveListSport: SportType = useMemo(() => {
    if (listSport && availableListSports.some((s) => s.id === listSport)) return listSport;
    return availableListSports[0]?.id || 'futebol';
  }, [listSport, availableListSports]);

  const listSportCompetitions = useMemo(
    () => visibleCompetitions.filter((c) => resolveCalendarSport(c) === effectiveListSport),
    [visibleCompetitions, effectiveListSport]
  );

  const availableListGenders = useMemo(() => {
    const set = new Set<'Masculino' | 'Feminino'>();
    for (const c of listSportCompetitions) set.add(resolveCalendarGender(c));
    return Array.from(set).sort((a, b) => (a === 'Masculino' ? -1 : b === 'Masculino' ? 1 : 0));
  }, [listSportCompetitions]);

  const effectiveListGender: 'Masculino' | 'Feminino' = useMemo(() => {
    if (listGender && availableListGenders.includes(listGender)) return listGender;
    return availableListGenders[0] || 'Masculino';
  }, [listGender, availableListGenders]);

  const listGenderCompetitions = useMemo(
    () => listSportCompetitions.filter((c) => resolveCalendarGender(c) === effectiveListGender),
    [listSportCompetitions, effectiveListGender]
  );

  const availableListDivisions = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of listGenderCompetitions) {
      const divId = resolveCalendarDivision(c);
      map.set(divId, (map.get(divId) || 0) + 1);
    }
    return Array.from(map.keys())
      .map((id) => getCalendarDivisionMeta(id))
      .sort((a, b) => a.order - b.order);
  }, [listGenderCompetitions]);

  const effectiveListDivision = useMemo(() => {
    if (listDivision && availableListDivisions.some((d) => d.id === listDivision)) {
      return listDivision;
    }
    return availableListDivisions[0]?.id || 'i_divisao';
  }, [listDivision, availableListDivisions]);

  const listDivisionOnlyCompetitions = useMemo(
    () => listGenderCompetitions.filter((c) => resolveCalendarDivision(c) === effectiveListDivision),
    [listGenderCompetitions, effectiveListDivision]
  );

  const availableListSeasons = useMemo(
    () =>
      Array.from(new Set(listDivisionOnlyCompetitions.map((c) => c.season || 'Atual'))).sort((a, b) =>
        b.localeCompare(a)
      ),
    [listDivisionOnlyCompetitions]
  );

  const effectiveListSeason = useMemo(() => {
    if (listSeason && availableListSeasons.includes(listSeason)) return listSeason;
    return availableListSeasons[0] || '';
  }, [listSeason, availableListSeasons]);

  const listDivisionCompetitions = useMemo(
    () =>
      tab === 'calendario' && calendarView === 'list'
        ? listDivisionOnlyCompetitions.filter(
            (c) => !effectiveListSeason || (c.season || 'Atual') === effectiveListSeason
          )
        : visibleCompetitions,
    [tab, calendarView, listDivisionOnlyCompetitions, effectiveListSeason, visibleCompetitions]
  );

  // Base finished matches for Resultados filters
  const baseResults = useMemo(() => {
    let list = state.matches.filter(
      (m) => m.status === 'terminado' && visibleCompIds.has(m.competitionId)
    );
    if (compFilter !== 'all') {
      list = list.filter((m) => m.competitionId === compFilter);
    }
    return list;
  }, [state.matches, compFilter, visibleCompIds]);

  const availableResultRounds = useMemo(
    () => Array.from(new Set(baseResults.map((m) => m.round))).sort((a, b) => b - a),
    [baseResults]
  );

  const effectiveResultRound = useMemo(() => {
    if (resultRound === 'all') return 'all';
    if (resultRound === 'latest' || !availableResultRounds.includes(Number(resultRound))) {
      return availableResultRounds.length > 0 ? String(availableResultRounds[0]) : 'all';
    }
    return resultRound;
  }, [resultRound, availableResultRounds]);

  const resultsAfterRound = useMemo(() => {
    if (effectiveResultRound === 'all') return baseResults;
    const roundNum = Number(effectiveResultRound);
    return baseResults.filter((m) => m.round === roundNum);
  }, [baseResults, effectiveResultRound]);

  const availableResultDates = useMemo(
    () => Array.from(new Set(resultsAfterRound.map((m) => m.date))).sort((a, b) => b.localeCompare(a)),
    [resultsAfterRound]
  );

  const effectiveResultDate = useMemo(() => {
    if (resultDate !== 'all' && availableResultDates.includes(resultDate)) {
      return resultDate;
    }
    return 'all';
  }, [resultDate, availableResultDates]);

  const filtered = useMemo(() => {
    if (tab === 'resultados') {
      let list = [...resultsAfterRound];
      if (effectiveResultDate !== 'all') {
        list = list.filter((m) => m.date === effectiveResultDate);
      }
      return list.sort(
        (a, b) => b.round - a.round || b.date.localeCompare(a.date) || a.time.localeCompare(b.time)
      );
    }
    let list = state.matches.filter((m) => visibleCompIds.has(m.competitionId));
    if (tab === 'calendario' && calendarView === 'list') {
      const divCompIds = new Set(listDivisionCompetitions.map((c) => c.id));
      list = list.filter((m) => divCompIds.has(m.competitionId));
    }
    if (compFilter !== 'all') {
      list = list.filter((m) => m.competitionId === compFilter);
    }
    if (tab === 'hoje') {
      list = list.filter((m) => m.date === TODAY_ISO);
    } else if (tab === 'direto') {
      list = list.filter((m) => m.status === 'em_direto');
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [state.matches, visibleCompIds, listDivisionCompetitions, calendarView, compFilter, tab, resultsAfterRound, effectiveResultDate]);

  const handleDownloadListPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    try {
      const sportMeta = getCalendarSportMeta(effectiveListSport);
      const divMeta = getCalendarDivisionMeta(effectiveListDivision);
      const selectedComp =
        compFilter !== 'all' ? listDivisionCompetitions.find((c) => c.id === compFilter) : undefined;
      await downloadCalendarA4Pdf({
        sportLabel: sportMeta.label,
        genderLabel: effectiveListGender,
        divisionId: divMeta.id,
        divisionLabel: divMeta.label,
        competitionName: selectedComp ? tComp(selectedComp).name : undefined,
        seasonLabel: effectiveListSeason || undefined,
        matches: filtered,
        clubs: state.clubs,
        competitions: listDivisionCompetitions,
        stadiums: state.stadiums,
      });
    } finally {
      setExportingPdf(false);
    }
  };

  // Group results hierarchically by Jornada -> Date
  const groupedResultsByRoundAndDate = useMemo(() => {
    const roundMap = new Map<number, Map<string, Match[]>>();
    for (const m of filtered) {
      let dateMap = roundMap.get(m.round);
      if (!dateMap) {
        dateMap = new Map<string, Match[]>();
        roundMap.set(m.round, dateMap);
      }
      const arr = dateMap.get(m.date) || [];
      arr.push(m);
      dateMap.set(m.date, arr);
    }
    return Array.from(roundMap.entries())
      .sort(([rA], [rB]) => rB - rA)
      .map(([round, dateMap]) => ({
        round,
        dates: Array.from(dateMap.entries()).sort(([dA], [dB]) => dB.localeCompare(dA)),
      }));
  }, [filtered]);

  // Group by date
  const groupedByDate = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of filtered) {
      const arr = map.get(m.date) || [];
      arr.push(m);
      map.set(m.date, arr);
    }
    return Array.from(map.entries());
  }, [filtered]);

  // Group by competition & rounds/groups (sorted cleanly from 1.ª to Última Jornada)
  const groupedByCompetition = useMemo(() => {
    const map = new Map<
      string,
      {
        competitionName: string;
        rounds: Map<string, { roundNum: number; matches: Match[] }>;
      }
    >();
    const sortedFiltered = [...filtered].sort(
      (a, b) => a.round - b.round || a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
    );
    for (const m of sortedFiltered) {
      const comp = getCompetition(m.competitionId);
      const compName = comp ? tComp(comp).name : m.competitionId;
      let entry = map.get(m.competitionId);
      if (!entry) {
        entry = { competitionName: compName, rounds: new Map() };
        map.set(m.competitionId, entry);
      }
      const roundKey = m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`;
      let roundEntry = entry.rounds.get(roundKey);
      if (!roundEntry) {
        roundEntry = { roundNum: m.round, matches: [] };
        entry.rounds.set(roundKey, roundEntry);
      }
      roundEntry.matches.push(m);
    }
    return Array.from(map.entries()).map(([compId, val]) => ({
      compId,
      competitionName: val.competitionName,
      rounds: Array.from(val.rounds.entries())
        .sort(([, a], [, b]) => a.roundNum - b.roundNum)
        .map(([roundKey, rVal]) => [roundKey, rVal.matches, rVal.roundNum] as [string, Match[], number]),
    }));
  }, [filtered, getCompetition, t, tComp, tDynamic]);

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E4E6EB]">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-[#111318]">
            {t('matches.title')}
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            {t('matches.desc')}
          </p>
        </div>
        {!(tab === 'calendario' && calendarView === 'board') && (
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'calendario' && calendarView === 'list' && (
              <>
                <select
                  aria-label="Selecionar Modalidade"
                  value={effectiveListSport}
                  onChange={(e) => {
                    setListSport(e.target.value as SportType);
                    setListGender('');
                    setListDivision('');
                    setListSeason('');
                    setCompFilter('all');
                  }}
                  className="text-xs font-bold border border-[#CBD5E1] text-[#0F172A] rounded px-3 py-2 bg-white cursor-pointer"
                >
                  {availableListSports.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Selecionar Género"
                  value={effectiveListGender}
                  onChange={(e) => {
                    setListGender(e.target.value as 'Masculino' | 'Feminino');
                    setListDivision('');
                    setListSeason('');
                    setCompFilter('all');
                  }}
                  className="text-xs font-bold border border-[#CBD5E1] text-[#0F172A] rounded px-3 py-2 bg-white cursor-pointer"
                >
                  {availableListGenders.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Selecionar Divisão"
                  value={effectiveListDivision}
                  onChange={(e) => {
                    setListDivision(e.target.value);
                    setListSeason('');
                    setCompFilter('all');
                  }}
                  className="text-xs font-bold border border-[#0B6633] text-[#0B6633] rounded px-3 py-2 bg-[#ECFDF5] cursor-pointer"
                >
                  {availableListDivisions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
                {availableListSeasons.length > 0 && (
                  <select
                    aria-label="Selecionar Época"
                    value={effectiveListSeason}
                    onChange={(e) => {
                      setListSeason(e.target.value);
                      setCompFilter('all');
                    }}
                    className="text-xs font-bold border border-[#CBD5E1] text-[#0F172A] rounded px-3 py-2 bg-white cursor-pointer"
                  >
                    {availableListSeasons.map((season) => (
                      <option key={season} value={season}>
                        Época {season}
                      </option>
                    ))}
                  </select>
                )}
              </>
            )}
            <select
              aria-label={t('matches.allCompetitions')}
              value={compFilter}
              onChange={(e) => {
                setCompFilter(e.target.value);
                setResultRound('latest');
                setResultDate('all');
              }}
              className="text-xs font-medium border border-[#D1D5DB] rounded px-3 py-2 bg-white min-w-[210px]"
            >
              <option value="all">{t('matches.allCompetitions')}</option>
              {listDivisionCompetitions.map((c) => {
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
          </div>
        )}
      </div>

      {/* Tabs + Group toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['calendario', t('matches.calendar')],
              ['hoje', t('matches.today')],
              ['direto', t('matches.live')],
              ['resultados', t('matches.results')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`px-4 py-2 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer inline-flex items-center gap-1.5 ${
                tab === id
                  ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                  : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#111318]'
              }`}
            >
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === 'calendario' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-[#D1D5DB] bg-white overflow-hidden">
              <button
                onClick={() => setCalendarView('board')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  calendarView === 'board' ? 'bg-[#363A38] text-white' : 'text-[#5A6270] hover:bg-[#F8F9FA]'
                }`}
              >
                {t('calBoard.boardView')}
              </button>
              <button
                onClick={() => setCalendarView('list')}
                className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  calendarView === 'list' ? 'bg-[#363A38] text-white' : 'text-[#5A6270] hover:bg-[#F8F9FA]'
                }`}
              >
                {t('calBoard.classicView')}
              </button>
            </div>
            {calendarView === 'list' && (
              <>
                <div className="inline-flex rounded border border-[#D1D5DB] bg-white overflow-hidden">
                  <button
                    onClick={() => setGroupBy('competicao')}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      groupBy === 'competicao' ? 'bg-[#111318] text-white' : 'text-[#5A6270] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    {t('matches.byComp')}
                  </button>
                  <button
                    onClick={() => setGroupBy('data')}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      groupBy === 'data' ? 'bg-[#111318] text-white' : 'text-[#5A6270] hover:bg-[#F8F9FA]'
                    }`}
                  >
                    {t('matches.byDate')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadListPdf}
                  disabled={exportingPdf}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#0B6633] hover:bg-[#094D26] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <FileDown className="w-3.5 h-3.5" />
                  )}
                  <span>{exportingPdf ? 'A gerar PDF…' : 'PDF (A4)'}</span>
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Split Calendar Board separated by division */}
      {tab === 'calendario' && calendarView === 'board' && (
        <div className="mb-6">
          <MatchCalendarBoard
            mode="public"
            selectedCompId={compFilter}
            onChangeCompId={(id) => {
              setCompFilter(id);
              setResultRound('latest');
              setResultDate('all');
            }}
            competitionsOverride={visibleCompetitions}
            allowAllComps={true}
            canEdit={false}
            onSelectMatch={onSelectMatch}
            onSelectClub={onSelectClub}
          />
        </div>
      )}

      {/* Jornada & Dia dropdown bar for Resultados */}
      {tab === 'resultados' && (
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] px-4 py-3 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#111318]">
              <Filter className="w-3.5 h-3.5 text-[#FF4B44]" />
              {t('matches.filterResults')}
            </span>

            {/* Jornada Dropdown */}
            <label className="flex items-center gap-1.5 text-xs text-[#5A6270]">
              <span className="font-semibold">{t('matches.round')}:</span>
              <select
                aria-label={t('matches.round')}
                value={effectiveResultRound}
                onChange={(e) => {
                  setResultRound(e.target.value);
                  setResultDate('all');
                }}
                className="text-xs font-semibold text-[#111318] border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-[#F8F9FA] hover:border-[#111318] cursor-pointer"
              >
                {availableResultRounds.map((r, idx) => (
                  <option key={r} value={String(r)}>
                    {t('matches.round')} {r}{idx === 0 ? ` (${t('matches.latest')})` : ''}
                  </option>
                ))}
                <option value="all">{t('matches.allRounds')}</option>
              </select>
            </label>

            {/* Dia / Data Dropdown */}
            <label className="flex items-center gap-1.5 text-xs text-[#5A6270]">
              <span className="font-semibold">{t('matches.day')}:</span>
              <select
                aria-label={t('matches.day')}
                value={effectiveResultDate}
                onChange={(e) => setResultDate(e.target.value)}
                className="text-xs font-semibold text-[#111318] border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-[#F8F9FA] hover:border-[#111318] cursor-pointer"
              >
                <option value="all">{t('matches.allDays')} ({resultsAfterRound.length})</option>
                {availableResultDates.map((d) => {
                  const count = resultsAfterRound.filter((m) => m.date === d).length;
                  return (
                    <option key={d} value={d}>
                      {tDate(d)} ({count})
                    </option>
                  );
                })}
              </select>
            </label>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#5A6270]">
            <span className="font-semibold text-[#111318] tabular-nums">
              {filtered.length} {filtered.length === 1 ? t('matches.resultSingular') : t('matches.resultPlural')}
            </span>
            {(effectiveResultRound !== 'all' || effectiveResultDate !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setResultRound('all');
                  setResultDate('all');
                }}
                className="text-[#FF4B44] font-semibold hover:underline cursor-pointer"
              >
                {t('matches.viewAllRounds')}
              </button>
            )}
          </div>
        </div>
      )}

      {tab === 'calendario' && calendarView === 'board' ? null : filtered.length === 0 ? (
        <div className="border border-[#E4E6EB] rounded-md p-10 text-center text-sm text-[#5A6270] bg-white">
          {t('matches.noMatchesFound')}
        </div>
      ) : tab === 'resultados' ? (
        <div className="space-y-6">
          {groupedResultsByRoundAndDate.map(({ round, dates }) => {
            const totalInRound = dates.reduce((acc, [, ms]) => acc + ms.length, 0);
            return (
              <section
                key={round}
                className="border border-[#E4E6EB] rounded-[3px] bg-white overflow-hidden shadow-xs"
              >
                <div className="bg-[#111318] text-white px-5 py-3 flex items-center justify-between">
                  <h2 className="font-display font-bold text-base">
                    {t('matches.round')} {round}
                  </h2>
                  <span className="text-xs bg-[#FF4B44] text-white px-2.5 py-0.5 rounded font-semibold tabular-nums">
                    {totalInRound} {totalInRound === 1 ? t('matches.gameSingular') : t('matches.gamePlural')}
                  </span>
                </div>

                <div className="p-4 space-y-5">
                  {dates.map(([date, matches]) => (
                    <div key={date} className="space-y-2">
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#5A6270] bg-[#F8F9FA] px-3 py-1.5 rounded border border-[#E4E6EB] flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-[#FF4B44]" />
                          {tDate(date)}
                        </span>
                        <span className="tabular-nums">
                          {matches.length} {matches.length === 1 ? t('matches.resultSingular') : t('matches.resultPlural')}
                        </span>
                      </h3>

                      <div className="border border-[#E4E6EB] rounded-[3px] divide-y divide-[#E4E6EB] bg-white">
                        {matches.map((m) => {
                          const h = getClub(m.homeClubId);
                          const a = getClub(m.awayClubId);
                          const rawComp = getCompetition(m.competitionId);
                          const comp = rawComp ? tComp(rawComp) : undefined;
                          const stadium = getStadium(m.stadiumId);
                          return (
                            <div
                              key={m.id}
                              onClick={() => onSelectMatch(m)}
                              className="w-full px-4 py-3 grid grid-cols-1 md:grid-cols-[190px_1fr_112px_1fr_170px] items-center gap-3 hover:bg-[#F8F9FA] transition-colors text-left cursor-pointer"
                            >
                              <div className="text-[11px] text-[#5A6270] truncate">
                                <span
                                  className={`font-semibold block truncate ${
                                    comp?.category === 'africano' ? 'text-emerald-700' : 'text-[#111318]'
                                  }`}
                                >
                                  {comp?.category === 'africano' ? '🌍 ' : ''}
                                  {comp?.shortName || m.competitionId}
                                </span>
                                <span>{m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`} · {m.time}</span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  if (onSelectClub && h) {
                                    e.stopPropagation();
                                    onSelectClub(h.id);
                                  }
                                }}
                                className="flex items-center md:justify-end gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-right"
                              >
                                <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                                  {h?.name || m.homeClubId}
                                </span>
                                {h && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                                    {h.shortName}
                                  </span>
                                )}
                                {h && (
                                  <ClubCrest
                                    clubId={h.id}
                                    logoUrl={h.logoUrl}
                                    shortName={h.shortName}
                                    primaryColor={h.primaryColor}
                                    secondaryColor={h.secondaryColor}
                                    shieldStyle={h.shieldStyle}
                                    size={34}
                                  />
                                )}
                              </button>

                              <div className="flex flex-col items-center justify-center">
                                <span className="px-3 py-1 rounded-[2px] font-display font-extrabold text-lg leading-none tabular-nums bg-[#111318] text-white">
                                  {m.homeScore} – {m.awayScore}
                                </span>
                                <span className="text-[10px] text-[#5A6270] mt-1">
                                  {m.validated ? t('delegate.validated') : tStatus('terminado')}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={(e) => {
                                  if (onSelectClub && a) {
                                    e.stopPropagation();
                                    onSelectClub(a.id);
                                  }
                                }}
                                className="flex items-center gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-left"
                              >
                                {a && (
                                  <ClubCrest
                                    clubId={a.id}
                                    logoUrl={a.logoUrl}
                                    shortName={a.shortName}
                                    primaryColor={a.primaryColor}
                                    secondaryColor={a.secondaryColor}
                                    shieldStyle={a.shieldStyle}
                                    size={34}
                                  />
                                )}
                                {a && (
                                  <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                                    {a.shortName}
                                  </span>
                                )}
                                <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                                  {a?.name || m.awayClubId}
                                </span>
                              </button>

                              <div className="flex items-start md:justify-end gap-1.5 text-[11px] text-[#5A6270] min-w-0">
                                {m.validated ? (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5 md:order-2" />
                                ) : (
                                  <MapPin className="w-3.5 h-3.5 text-[#0B6633] shrink-0 mt-0.5 md:order-2" />
                                )}
                                <div className="min-w-0 leading-tight md:text-right md:order-1">
                                  <span className="block font-semibold text-[#111318] truncate">
                                    {stadium?.name || t('clubPortal.notDisclosed')}
                                  </span>
                                  <span className="block text-[10.5px] text-[#5A6270] truncate">
                                    {stadium
                                      ? stadium.country && stadium.country !== 'Moçambique'
                                        ? `${stadium.province || stadium.city}, ${stadium.country}`
                                        : stadium.province || h?.province || stadium.city
                                      : h?.province || 'Moçambique'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      ) : groupBy === 'competicao' && tab === 'calendario' ? (
        <div className="space-y-6">
          <div className="rounded-lg border border-amber-300 bg-amber-50/80 px-4 py-3 text-xs space-y-1">
            <p className="font-extrabold uppercase tracking-wider text-amber-900">
              {t('calBoard.noticeBadge')}
            </p>
            <p className="font-semibold text-[#111318]">{t('calBoard.noticeQualifier')}</p>
            <p className="font-bold text-amber-900">{t('calBoard.noticeFirstDiv')}</p>
          </div>
          {groupedByCompetition.map(({ compId, competitionName, rounds }) => (
            <div key={compId} className="border border-[#E4E6EB] rounded-[3px] bg-white overflow-hidden shadow-xs">
              <div className="bg-[#111318] text-white px-5 py-3 flex items-center justify-between">
                <h2 className="font-display font-bold text-base">{competitionName}</h2>
                <span className="text-xs bg-[#FF4B44] text-white px-2 py-0.5 rounded font-semibold">{t('matches.groupsPhases')}</span>
              </div>
              <div className="divide-y divide-[#E4E6EB] p-4 space-y-4">
                {rounds.map(([roundKey, matches, roundNum]) => (
                  <div key={roundKey} className="space-y-2 pt-2 first:pt-0">
                    <div className="bg-[#F8F9FA] px-3 py-1.5 rounded border border-[#E4E6EB] flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-xs uppercase tracking-wider text-[#5A6270]">
                        {roundKey} ({matches.length} {matches.length === 1 ? t('matches.gameSingular') : t('matches.gamePlural')})
                      </h3>
                      {compId === 'comp-mocambola-2026' && roundNum === 1 && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase">
                          {t('calBoard.kickoffPending')}
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {matches.map((m: Match) => {
                        const h = getClub(m.homeClubId);
                        const a = getClub(m.awayClubId);
                        const stadium = getStadium(m.stadiumId);
                        const campoName = stadium?.name || t('clubPortal.notDisclosed');
                        const provName = stadium
                          ? stadium.country && stadium.country !== 'Moçambique'
                            ? `${stadium.province || stadium.city}, ${stadium.country}`
                            : stadium.province || h?.province || stadium.city
                          : h?.province || 'Moçambique';
                        return (
                          <div
                            key={m.id}
                            onClick={() => onSelectMatch(m)}
                            className="w-full px-4 py-3 grid grid-cols-1 md:grid-cols-[150px_1fr_112px_1fr_230px] items-center gap-3 bg-white hover:bg-[#F8F9FA] border border-[#E4E6EB] rounded-[3px] transition-colors text-left cursor-pointer"
                          >
                            <div className="text-[11px] text-[#5A6270]">
                              <span className="font-semibold text-[#111318] block">{tDate(m.date)}</span>
                              <span>{m.time}</span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                if (onSelectClub && h) {
                                  e.stopPropagation();
                                  onSelectClub(h.id);
                                }
                              }}
                              className="flex items-center md:justify-end gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-right"
                            >
                              <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                                {h?.name || m.homeClubId}
                              </span>
                              {h && (
                                <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                                  {h.shortName}
                                </span>
                              )}
                              {h && (
                                <ClubCrest
                                  clubId={h.id}
                                  logoUrl={h.logoUrl}
                                  shortName={h.shortName}
                                  primaryColor={h.primaryColor}
                                  secondaryColor={h.secondaryColor}
                                  shieldStyle={h.shieldStyle}
                                  size={34}
                                />
                              )}
                            </button>

                            <div className="flex flex-col items-center justify-center">
                              <span
                                className={`px-3 py-1 rounded-[2px] font-display font-extrabold text-lg leading-none tabular-nums ${
                                  m.status === 'em_direto'
                                    ? 'bg-[#FF4B44] text-white'
                                    : m.status === 'terminado'
                                    ? 'bg-[#111318] text-white'
                                    : 'bg-[#F1F3F5] text-[#111318]'
                                }`}
                              >
                                {m.status === 'agendado' ? m.time : `${m.homeScore} – ${m.awayScore}`}
                              </span>
                              <span className="text-[10px] text-[#5A6270] mt-1 tabular-nums">
                                {m.status === 'em_direto'
                                  ? (() => {
                                      const lc = getLiveMatchClock(m, nowMs);
                                      return `${lc.mmss} (${lc.badgeText}) ${t('matches.liveMin')}`;
                                    })()
                                  : tStatus(m.status)}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                if (onSelectClub && a) {
                                  e.stopPropagation();
                                  onSelectClub(a.id);
                                }
                              }}
                              className="flex items-center gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-left"
                            >
                              {a && (
                                <ClubCrest
                                  clubId={a.id}
                                  logoUrl={a.logoUrl}
                                  shortName={a.shortName}
                                  primaryColor={a.primaryColor}
                                  secondaryColor={a.secondaryColor}
                                  shieldStyle={a.shieldStyle}
                                  size={34}
                                />
                              )}
                              {a && (
                                <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                                  {a.shortName}
                                </span>
                              )}
                              <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                                {a?.name || m.awayClubId}
                              </span>
                            </button>

                            <div className="flex items-start md:justify-end gap-1.5 text-[11px] text-[#5A6270] min-w-0">
                              <MapPin className="w-3.5 h-3.5 text-[#0B6633] shrink-0 mt-0.5 md:order-2" />
                              <div className="min-w-0 leading-tight md:text-right md:order-1">
                                <span className="block font-semibold text-[#111318] truncate">
                                  {campoName}
                                </span>
                                <span className="block text-[10.5px] text-[#5A6270] truncate">
                                  {provName}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map(([date, matches]: [string, Match[]]) => (
            <section key={date}>
              <h2 className="font-display font-bold text-base text-[#111318] mb-2.5 flex items-center gap-2">
                <span>{tDate(date)}</span>
                {date === TODAY_ISO && (
                  <span className="text-xs font-sans font-semibold text-[#FF4B44]">{t('matches.todayTag')}</span>
                )}
              </h2>
              <div className="border border-[#E4E6EB] rounded-[3px] divide-y divide-[#E4E6EB] bg-white">
                {matches.map((m) => {
                  const h = getClub(m.homeClubId);
                  const a = getClub(m.awayClubId);
                  const rawComp = getCompetition(m.competitionId);
                  const comp = rawComp ? tComp(rawComp) : undefined;
                  const stadium = getStadium(m.stadiumId);
                  return (
                    <div
                      key={m.id}
                      onClick={() => onSelectMatch(m)}
                      className="w-full px-4 py-3 grid grid-cols-1 md:grid-cols-[190px_1fr_112px_1fr_170px] items-center gap-3 hover:bg-[#F8F9FA] transition-colors text-left cursor-pointer"
                    >
                      <div className="text-[11px] text-[#5A6270] truncate">
                        <span
                          className={`font-semibold block truncate ${
                            comp?.category === 'africano' ? 'text-emerald-700' : 'text-[#111318]'
                          }`}
                        >
                          {comp?.category === 'africano' ? '🌍 ' : ''}
                          {comp?.shortName || m.competitionId}
                        </span>
                        <span>{m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`}</span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          if (onSelectClub && h) {
                            e.stopPropagation();
                            onSelectClub(h.id);
                          }
                        }}
                        className="flex items-center md:justify-end gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-right"
                      >
                        <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                          {h?.name || m.homeClubId}
                        </span>
                        {h && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                            {h.shortName}
                          </span>
                        )}
                        {h && (
                          <ClubCrest
                            clubId={h.id}
                            logoUrl={h.logoUrl}
                            shortName={h.shortName}
                            primaryColor={h.primaryColor}
                            secondaryColor={h.secondaryColor}
                            shieldStyle={h.shieldStyle}
                            size={34}
                          />
                        )}
                      </button>

                      <div className="flex flex-col items-center justify-center">
                        <span
                          className={`px-3 py-1 rounded-[2px] font-display font-extrabold text-lg leading-none tabular-nums ${
                            m.status === 'em_direto'
                              ? 'bg-[#FF4B44] text-white'
                              : m.status === 'terminado'
                              ? 'bg-[#111318] text-white'
                              : m.status === 'cancelado'
                              ? 'bg-red-100 text-red-800 text-xs'
                              : m.status === 'adiado'
                              ? 'bg-amber-100 text-amber-800 text-xs'
                              : 'bg-[#F1F3F5] text-[#111318]'
                          }`}
                        >
                          {m.status === 'agendado'
                            ? m.time
                            : m.status === 'cancelado'
                            ? 'CANCELADO'
                            : m.status === 'adiado'
                            ? 'ADIADO'
                            : `${m.homeScore} – ${m.awayScore}`}
                        </span>
                        <span className="text-[10px] text-[#5A6270] mt-1 tabular-nums">
                          {m.status === 'em_direto'
                            ? (() => {
                                const lc = getLiveMatchClock(m, nowMs);
                                return `${lc.mmss} (${lc.badgeText}) ${t('matches.liveMin')}`;
                              })()
                            : m.status === 'terminado'
                            ? m.administrativeResult?.applied
                              ? 'Decisão Adm. (3–0)'
                              : m.validated
                              ? t('delegate.validated')
                              : tStatus('terminado')
                            : m.status === 'cancelado' || m.status === 'adiado'
                            ? tStatus(m.status)
                            : m.broadcast || tStatus('agendado')}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          if (onSelectClub && a) {
                            e.stopPropagation();
                            onSelectClub(a.id);
                          }
                        }}
                        className="flex items-center gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-left"
                      >
                        {a && (
                          <ClubCrest
                            clubId={a.id}
                            logoUrl={a.logoUrl}
                            shortName={a.shortName}
                            primaryColor={a.primaryColor}
                            secondaryColor={a.secondaryColor}
                            shieldStyle={a.shieldStyle}
                            size={34}
                          />
                        )}
                        {a && (
                          <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] border border-[#CBD5E1] text-[10px] font-black uppercase text-[#111318] shrink-0">
                            {a.shortName}
                          </span>
                        )}
                        <span className="text-sm font-semibold text-[#111318] hover:text-[#FF4B44] truncate">
                          {a?.name || m.awayClubId}
                        </span>
                      </button>

                      <div className="flex items-start md:justify-end gap-1.5 text-[11px] text-[#5A6270] min-w-0">
                        {m.validated ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5 md:order-2" />
                        ) : (
                          <MapPin className="w-3.5 h-3.5 text-[#0B6633] shrink-0 mt-0.5 md:order-2" />
                        )}
                        <div className="min-w-0 leading-tight md:text-right md:order-1">
                          <span className="block font-semibold text-[#111318] truncate">
                            {stadium?.name || t('clubPortal.notDisclosed')}
                          </span>
                          <span className="block text-[10.5px] text-[#5A6270] truncate">
                            {stadium
                              ? stadium.country && stadium.country !== 'Moçambique'
                                ? `${stadium.province || stadium.city}, ${stadium.country}`
                                : stadium.province || h?.province || stadium.city
                              : h?.province || 'Moçambique'}
                          </span>
                        </div>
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
  );
};

export const StandingsPage: React.FC<{
  initialCompetitionId?: string;
  onSelectClub: (clubId: string) => void;
  onSelectMatch: (m: Match) => void;
}> = ({ initialCompetitionId, onSelectClub, onSelectMatch }) => {
  const { state, t, tCat, tFmt, tDate, tComp, tDynamic, getClub, getEntity } = useMocambola();
  const countryFlagMap = useMemo(
    () => new Map(AFRICAN_COUNTRIES.map((c) => [c.name, c.flag])),
    []
  );
  const visibleStandingsComps = useMemo(
    () => state.competitions.filter((c) => !isCompetitionBlockedForPublic(c, state)),
    [state.competitions, state.leagueVisibility]
  );

  const [compId, setCompId] = useState(
    initialCompetitionId && state.competitions.some((c) => c.id === initialCompetitionId)
      ? initialCompetitionId
      : visibleStandingsComps.find((c) => c.category === 'nacional' && !c.archived)?.id ||
          'comp-mocambola-2026'
  );
  const [mode, setMode] = useState<'geral' | 'casa' | 'fora'>('geral');

  React.useEffect(() => {
    if (initialCompetitionId && state.competitions.some((c) => c.id === initialCompetitionId)) {
      setCompId(initialCompetitionId);
    }
  }, [initialCompetitionId, state.competitions]);

  const rawComp = state.competitions.find((c) => c.id === compId) || visibleStandingsComps[0] || state.competitions[0];
  const comp = rawComp ? tComp(rawComp) : undefined;
  const entity = getEntity(comp?.entityId);
  const archivedNational = useMemo(
    () => state.competitions.find((c) => c.archived && c.category === 'nacional'),
    [state.competitions]
  );

  const groupedStandings = useMemo(
    () => (comp ? computeGroupedStandings(comp, state.matches, state.clubs, mode) : []),
    [comp, state.matches, state.clubs, mode]
  );

  const cupMatches = useMemo(
    () => (comp ? state.matches.filter((m) => m.competitionId === comp.id) : []),
    [comp, state.matches]
  );

  if (!comp) return null;

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E4E6EB]">
        <div>
          <p className="text-xs font-semibold text-[#FF4B44]">
            {tCat(comp.category)} · {comp.season} · {tFmt(comp.format)}
            {comp.archived
              ? ` · ${t('comp.archivedConsulta')}`
              : comp.awaitingTeamsUpdate
              ? ` · ${t('comp.standbyTeams')}`
              : ''}
          </p>
          <h1 className="font-display font-extrabold text-3xl text-[#111318] mt-0.5">
            {t('nav.standings')} — {comp.name}
          </h1>
          <p className="text-xs text-[#5A6270] mt-1">
            {t('standings.org')}: {entity?.name || 'FMF'} · {t('standings.autoCalc')}
          </p>
        </div>
        <select
          aria-label={t('calendar.leagueLabel')}
          value={compId}
          onChange={(e) => setCompId(e.target.value)}
          className="text-xs font-medium border border-[#D1D5DB] rounded px-3 py-2 bg-white min-w-[250px]"
        >
          {visibleStandingsComps.map((c) => {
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
      </div>

      {comp.archived && (
        <div className="mb-5 rounded border border-slate-300 bg-slate-50 px-4 py-3 text-xs text-slate-700 font-semibold">
          {t('comp.archivedConsulta')} ({comp.season})
        </div>
      )}

      {comp.awaitingTeamsUpdate && !comp.archived && (
        <div className="mb-5 rounded border border-amber-300 bg-amber-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
          <span>
            <strong>{comp.season} {t('home.standbyTitle')}</strong> {t('home.standbyDesc')}
          </span>
          {archivedNational && (
            <button
              type="button"
              onClick={() => setCompId(archivedNational.id)}
              className="px-3 py-1.5 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold cursor-pointer"
            >
              {t('home.consultSeason')} {archivedNational.season}
            </button>
          )}
        </div>
      )}

      {comp.format === 'eliminatoria' ? (
        <div>
          <p className="text-sm text-[#5A6270] mb-4">
            {t('standings.knockoutDesc')}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {cupMatches.map((m) => {
              const h = getClub(m.homeClubId);
              const a = getClub(m.awayClubId);
              return (
                <button
                  key={m.id}
                  onClick={() => onSelectMatch(m)}
                  className="border border-[#E4E6EB] rounded-[3px] p-4 bg-white hover:border-[#111318] text-left transition-colors cursor-pointer"
                >
                  <p className="text-[11px] font-semibold text-[#FF4B44] mb-2">
                    {m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`} · {tDate(m.date)}
                  </p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{h?.name || m.homeClubId}</span>
                      <span className="font-display font-bold text-lg tabular-nums">
                        {m.status === 'agendado' ? '–' : m.homeScore}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-sm">{a?.name || m.awayClubId}</span>
                      <span className="font-display font-bold text-lg tabular-nums">
                        {m.status === 'agendado' ? '–' : m.awayScore}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['geral', t('standings.overall')],
                  ['casa', t('standings.home')],
                  ['fora', t('standings.away')],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  onClick={() => setMode(id)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-colors cursor-pointer ${
                    mode === id
                      ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                      : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#111318]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <span
              className={`px-2.5 py-1 rounded text-[11px] font-bold border ${
                comp.homologated
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                  : 'bg-amber-50 border-amber-300 text-amber-800'
              }`}
            >
              {comp.homologated ? '✓ Classificação Oficial Homologada' : 'Classificação Desportiva Provisória'}
            </span>
          </div>

          <div className="space-y-6">
            {groupedStandings.map((grpBlock) => (
              <div key={grpBlock.group.id} className="space-y-2">
                {groupedStandings.length > 1 && (
                  <h2 className="font-display font-bold text-lg text-[#111318]">
                    {grpBlock.group.name}
                  </h2>
                )}
                <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="bg-[#111318] text-white">
                        <th className="py-3 pl-4 pr-2 text-left font-semibold w-12">{t('standings.pos')}</th>
                        <th className="py-3 px-2 text-left font-semibold">{t('standings.club')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.played')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.won')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.drawn')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.lost')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.gf')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.ga')}</th>
                        <th className="py-3 px-2 text-center font-semibold">{t('standings.gd')}</th>
                        <th className="py-3 px-3 text-center font-semibold">{t('standings.pts')}</th>
                        <th className="py-3 pl-2 pr-4 text-right font-semibold">{t('standings.form')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6EB]">
                      {grpBlock.rows.map((row) => {
                        const club = getClub(row.clubId);
                        const isChamp = row.zoneStatus === 'campeao';
                        const isQual = row.zoneStatus === 'qualificado';
                        const isRel = row.zoneStatus === 'despromocao';
                        const zoneDot = isChamp
                          ? 'bg-emerald-600'
                          : isQual
                          ? 'bg-sky-600'
                          : isRel
                          ? 'bg-red-600'
                          : 'bg-amber-400';

                        return (
                          <tr
                            key={row.clubId}
                            onClick={() => onSelectClub(row.clubId)}
                            className="hover:bg-[#F8F9FA] cursor-pointer transition-colors"
                          >
                            <td className="py-2.5 pl-4 pr-2 font-bold">
                              <span className="inline-flex items-center gap-1.5">
                                <span className={`w-2 h-2 rounded-full shrink-0 ${zoneDot}`} />
                                <span
                                  className={
                                    isChamp
                                      ? 'text-emerald-700'
                                      : isQual
                                      ? 'text-sky-700'
                                      : isRel
                                      ? 'text-red-600'
                                      : 'text-[#5A6270]'
                                  }
                                >
                                  {row.position}
                                </span>
                              </span>
                            </td>
                            <td className="py-2.5 px-2">
                              <div className="flex items-center gap-2.5">
                                {club && (
                                  <ClubCrest
                                    clubId={club.id}
                                    logoUrl={club.logoUrl}
                                    shortName={club.shortName}
                                    primaryColor={club.primaryColor}
                                    secondaryColor={club.secondaryColor}
                                    shieldStyle={club.shieldStyle}
                                    size={30}
                                  />
                                )}
                                <span className="font-semibold text-[#111318] whitespace-nowrap">
                                  {club?.country && club.country !== 'Moçambique'
                                    ? `${countryFlagMap.get(club.country) || '🌍'} `
                                    : ''}
                                  {row.clubName}
                                </span>
                                {(row.adminLosses ?? 0) > 0 && (
                                  <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-bold whitespace-nowrap">
                                    Adm.
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="py-2.5 px-2 text-center">{row.played}</td>
                            <td className="py-2.5 px-2 text-center">{row.won}</td>
                            <td className="py-2.5 px-2 text-center">{row.drawn}</td>
                            <td className="py-2.5 px-2 text-center">{row.lost}</td>
                            <td className="py-2.5 px-2 text-center">{row.goalsFor}</td>
                            <td className="py-2.5 px-2 text-center">{row.goalsAgainst}</td>
                            <td className="py-2.5 px-2 text-center font-medium">
                              {row.goalDiff > 0 ? `+${row.goalDiff}` : row.goalDiff}
                            </td>
                            <td className="py-2.5 px-3 text-center font-extrabold text-sm text-[#111318]">
                              {row.points}
                            </td>
                            <td className="py-2.5 pl-2 pr-4">
                              <div className="flex items-center justify-end gap-1">
                                {row.form.map((f, i) => (
                                  <span
                                    key={i}
                                    className={`w-5 h-5 rounded-[2px] inline-flex items-center justify-center text-[10px] font-bold text-white ${
                                      f === 'V'
                                        ? 'bg-emerald-600'
                                        : f === 'E'
                                        ? 'bg-amber-500'
                                        : 'bg-red-600'
                                    }`}
                                  >
                                    {f}
                                  </span>
                                ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-4 text-xs text-[#5A6270]">
            <span className="font-semibold text-emerald-700 inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Campeão
            </span>
            {(comp.promotionSlots ?? 0) > 0 || comp.cafChampionsSlots + comp.cafConfedSlots > 0 ? (
              <span className="font-semibold text-sky-700 inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-sky-600" /> Qualificado ({comp.promotionTarget || 'Fase/Escala seguinte'})
              </span>
            ) : null}
            <span className="font-semibold text-amber-700 inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> Manutenção
            </span>
            {comp.relegationSlots > 0 && (
              <span className="font-semibold text-red-700 inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Despromoção ({comp.relegationSlots} vaga{comp.relegationSlots > 1 ? 's' : ''})
              </span>
            )}
          </div>
          <p className="mt-2 text-[11px] text-[#5A6270]">
            <strong>Critérios de desempate:</strong>{' '}
            {(comp.tiebreakers && comp.tiebreakers.length > 0 ? comp.tiebreakers : DEFAULT_TIEBREAKERS)
              .map((c, i) => `${i + 1}.º ${TIEBREAKER_LABELS[c]}`)
              .join(' · ')}
          </p>
        </>
      )}
    </div>
  );
};

export const StatsPage: React.FC<{
  initialCompetitionId?: string;
  onSelectPlayer: (p: Player) => void;
  onSelectClub?: (clubId: string) => void;
}> = ({ initialCompetitionId = 'comp-mocambola-2026', onSelectPlayer, onSelectClub }) => {
  const { state, t, tPos, tComp, getClub } = useMocambola();
  const [compId, setCompId] = useState(initialCompetitionId || 'all');
  const [selectedArchiveSeason, setSelectedArchiveSeason] = useState<'current' | string>('current');
  const [metric, setMetric] = useState<'goals' | 'assists' | 'shots' | 'passes' | 'minutes' | 'saves' | 'yellowCards'>('goals');
  const archives = state.playerSeasonArchives || [];

  const metricLabels: Record<typeof metric, string> = {
    goals: t('stats.goals'),
    assists: t('stats.assists'),
    shots: t('stats.shots'),
    passes: t('stats.passes'),
    minutes: t('stats.minutes'),
    saves: t('stats.saves'),
    yellowCards: t('stats.yellowCards'),
  };

  const visibleStatsComps = useMemo(
    () => state.competitions.filter((c) => !isCompetitionBlockedForPublic(c, state)),
    [state.competitions, state.leagueVisibility]
  );

  const visiblePlayersPool = useMemo(
    () => state.players.filter((p) => !isPlayerBlockedForPublic(p, state.clubs, state)),
    [state.players, state.clubs, state.leagueVisibility]
  );

  const seasonPlayers = useMemo(() => {
    if (selectedArchiveSeason === 'current') return visiblePlayersPool;
    const archive = archives.find((a) => a.season === selectedArchiveSeason);
    if (!archive) return visiblePlayersPool;
    const baseMap = new Map(visiblePlayersPool.map((p) => [p.id, p]));
    return archive.players
      .filter((ap) => baseMap.has(ap.playerId))
      .map((ap) => {
        const base = baseMap.get(ap.playerId);
        return {
          id: ap.playerId,
          name: ap.name,
          number: ap.number,
          position: ap.position,
          nationality: base?.nationality || 'Moçambique',
          age: base?.age || 24,
          heightCm: base?.heightCm || 178,
          preferredFoot: base?.preferredFoot || ('Direito' as const),
          clubId: ap.clubId,
          status: base?.status || ('ativo' as const),
          photoUrl: base?.photoUrl,
          goals: ap.goals,
          assists: ap.assists,
          shots: ap.shots,
          passes: ap.passes,
          minutes: ap.minutes,
          saves: ap.saves,
          yellowCards: ap.yellowCards,
          redCards: ap.redCards,
          history: base?.history || [],
        } satisfies Player;
      });
  }, [visiblePlayersPool, archives, selectedArchiveSeason]);

  const ranked = useMemo(() => {
    const comp = compId !== 'all' ? state.competitions.find((c) => c.id === compId) : undefined;
    const pool = comp ? seasonPlayers.filter((p) => comp.clubIds.includes(p.clubId)) : seasonPlayers;
    return [...pool].sort((a, b) => b[metric] - a[metric]);
  }, [seasonPlayers, state.competitions, compId, metric]);

  const selectedComp = compId !== 'all' ? state.competitions.find((c) => c.id === compId) : undefined;

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E4E6EB]">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-[#111318]">
            {t('stats.title')}
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            {t('stats.desc')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {archives.length > 0 && (
            <select
              aria-label={t('comp.season')}
              value={selectedArchiveSeason}
              onChange={(e) => setSelectedArchiveSeason(e.target.value)}
              className="text-xs font-semibold border border-[#0B6633] rounded px-3 py-2 bg-white text-[#0B6633]"
            >
              <option value="current">{t('comp.currentSeason')}</option>
              {archives.map((a) => (
                <option key={a.season} value={a.season}>
                  {t('comp.archivedConsulta')} · {a.season}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label={t('matches.allCompetitions')}
            value={compId}
            onChange={(e) => setCompId(e.target.value)}
            className="text-xs font-medium border border-[#D1D5DB] rounded px-3 py-2 bg-white min-w-[230px]"
          >
            <option value="all">{t('matches.allCompetitions')}</option>
            {visibleStatsComps.map((c) => {
              const lc = tComp(c);
              return (
                <option key={c.id} value={c.id}>
                  {lc.name}{c.archived ? ` — ${t('comp.archivedConsulta')}` : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      <div className="flex items-center gap-1.5 mb-6 overflow-x-auto no-scrollbar">
        {(Object.keys(metricLabels) as (keyof typeof metricLabels)[]).map((k) => (
          <button
            key={k}
            onClick={() => setMetric(k)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              metric === k
                ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#111318]'
            }`}
          >
            {metricLabels[k]}
          </button>
        ))}
      </div>

      {metric === 'goals' && ranked.length > 0 && (
        <div className="mb-6">
          <TopScorersShowcase
            players={ranked.slice(0, 4)}
            title={t('home.topScorers')}
            subtitle={
              selectedComp
                ? tComp(selectedComp).name
                : t('matches.allCompetitions')
            }
            onSelectPlayer={onSelectPlayer}
          />
        </div>
      )}

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="bg-[#111318] text-white">
              <th className="py-3 pl-4 pr-2 text-left font-semibold w-12">#</th>
              <th className="py-3 px-2 text-left font-semibold">{t('players.player')}</th>
              <th className="py-3 px-2 text-left font-semibold">{t('standings.club')}</th>
              <th className="py-3 px-2 text-center font-semibold">{t('common.position')}</th>
              <th className="py-3 px-2 text-center font-semibold">{t('stats.goals')}</th>
              <th className="py-3 px-2 text-center font-semibold">{t('stats.assists')}</th>
              <th className="py-3 px-2 text-center font-semibold">{t('common.min')}</th>
              <th className="py-3 pl-2 pr-4 text-right font-semibold text-[#FF4B44]">
                {metricLabels[metric]}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {ranked.slice(0, 25).map((p, idx) => {
              const club = getClub(p.clubId);
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelectPlayer(p)}
                  className="hover:bg-[#F8F9FA] cursor-pointer transition-colors"
                >
                  <td className="py-2.5 pl-4 pr-2 font-bold text-[#5A6270]">{idx + 1}</td>
                  <td className="py-2.5 px-2 font-semibold text-[#111318]">
                    <div className="flex items-center gap-2">
                      {p.photoUrl && (
                        <img src={p.photoUrl} alt={p.name} className="w-6 h-6 rounded-full object-cover border border-[#E4E6EB] shrink-0" />
                      )}
                      <span>{p.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        if (onSelectClub && club) {
                          e.stopPropagation();
                          onSelectClub(club.id);
                        }
                      }}
                      className="flex items-center gap-2 hover:text-[#FF4B44] cursor-pointer text-left"
                    >
                      {club && (
                        <ClubCrest
                          clubId={club.id}
                          logoUrl={club.logoUrl}
                          shortName={club.shortName}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          shieldStyle={club.shieldStyle}
                          size={28}
                        />
                      )}
                      <span className="text-[#374151] hover:text-[#FF4B44]">{club?.name || p.clubId}</span>
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-center text-[#5A6270]">{tPos(p.position)}</td>
                  <td className="py-2.5 px-2 text-center">{p.goals}</td>
                  <td className="py-2.5 px-2 text-center">{p.assists}</td>
                  <td className="py-2.5 px-2 text-center">{p.minutes}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right font-extrabold text-sm text-[#111318]">
                    {p[metric]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
