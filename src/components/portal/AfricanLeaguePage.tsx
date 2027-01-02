import React, { useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Calendar,
  Flag,
  Globe,
  History,
  Home,
  LayoutGrid,
  MapPin,
  Shield,
  Swords,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AFRICAN_COUNTRIES,
  AFRICAN_PAST_CHAMPIONS,
  CAF_GROUPS_DEFINITION,
} from '../../data/africanClubsData';
import { useMocambola } from '../../store/MocambolaContext';
import { Match, Player } from '../../types';
import { computeStandings, CURRENT_SEASON } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';
import { EditorialVisual } from '../shared/EditorialVisual';
import { TopScorersShowcase } from './TopScorersShowcase';

export type CafTabId =
  | 'inicio'
  | 'clubes'
  | 'preliminar'
  | 'grupos'
  | 'eliminatorias'
  | 'calendario'
  | 'classificacao'
  | 'estatisticas'
  | 'historico';

interface AfricanLeaguePageProps {
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: Player) => void;
  onSelectMatch: (match: Match) => void;
  onOpenAdmin: () => void;
}

export const AfricanLeaguePage: React.FC<AfricanLeaguePageProps> = ({
  onSelectClub,
  onSelectPlayer,
  onSelectMatch,
  onOpenAdmin,
}) => {
  const {
    state,
    t,
    tDate,
    tShortDate,
    tStatus,
    tNewsCat,
    tComp,
    tNews,
    tDynamic,
    getClub,
    getStadium,
  } = useMocambola();

  const [tab, setTab] = useState<CafTabId>('inicio');
  const [countryFilter, setCountryFilter] = useState('ALL');
  const [calPhaseFilter, setCalPhaseFilter] = useState<'all' | 'prelim' | 'groups' | 'ko'>('all');
  const [calClubFilter, setCalClubFilter] = useState('ALL');

  const cafComp = useMemo(() => {
    const raw =
      state.competitions.find((c) => c.id === 'comp-caf-2026' || c.category === 'africano') ||
      state.competitions[0];
    return raw ? tComp(raw) : raw;
  }, [state.competitions, tComp]);

  const countryFlagMap = useMemo(
    () => new Map(AFRICAN_COUNTRIES.map((c) => [c.name, c.flag])),
    []
  );

  // Strictly CAF-only matches (separated from domestic Moçambola matches)
  const cafMatches = useMemo(() => {
    if (!cafComp) return [];
    return state.matches
      .filter((m) => m.competitionId === cafComp.id)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [state.matches, cafComp]);

  const preliminaryMatches = useMemo(
    () =>
      cafMatches.filter(
        (m) => m.round === 0 || (m.roundLabel || '').toLowerCase().includes('preliminar')
      ),
    [cafMatches]
  );

  const groupStageMatches = useMemo(
    () =>
      cafMatches.filter((m) => {
        const lbl = (m.roundLabel || '').toLowerCase();
        return (
          m.round > 0 &&
          !lbl.includes('preliminar') &&
          !lbl.includes('quartos') &&
          !lbl.includes('meias') &&
          !lbl.includes('final')
        );
      }),
    [cafMatches]
  );

  const knockoutMatches = useMemo(
    () =>
      cafMatches.filter((m) => {
        const lbl = (m.roundLabel || '').toLowerCase();
        return lbl.includes('quartos') || lbl.includes('meias') || lbl.includes('final');
      }),
    [cafMatches]
  );

  // Group tables (4 groups x 4 clubs) computed strictly from groupStageMatches
  const groupTables = useMemo(() => {
    if (!cafComp) return [];
    return CAF_GROUPS_DEFINITION.map((grp) => {
      const slicedComp = { ...cafComp, clubIds: grp.clubIds };
      const rows = computeStandings(slicedComp, groupStageMatches, state.clubs, 'geral');
      const grpMatches = groupStageMatches.filter(
        (m) => grp.clubIds.includes(m.homeClubId) && grp.clubIds.includes(m.awayClubId)
      );
      return {
        groupName: grp.groupName,
        clubIds: grp.clubIds,
        rows,
        matches: grpMatches,
      };
    });
  }, [cafComp, groupStageMatches, state.clubs]);

  // All CAF participating & registered continental domestic clubs
  const cafParticipatingIds = useMemo(() => {
    const ids = new Set<string>(cafComp?.clubIds || []);
    CAF_GROUPS_DEFINITION.forEach((g) => g.clubIds.forEach((id) => ids.add(id)));
    cafMatches.forEach((m) => {
      ids.add(m.homeClubId);
      ids.add(m.awayClubId);
    });
    return ids;
  }, [cafComp, cafMatches]);

  const allContinentalClubs = useMemo(() => {
    return state.clubs
      .filter((c) => (c.country && c.country !== 'Moçambique') || cafParticipatingIds.has(c.id))
      .filter((c) => countryFilter === 'ALL' || (c.country || 'Moçambique') === countryFilter)
      .sort((a, b) => {
        const aGroup = cafParticipatingIds.has(a.id) ? 0 : 1;
        const bGroup = cafParticipatingIds.has(b.id) ? 0 : 1;
        if (aGroup !== bGroup) return aGroup - bGroup;
        return (b.africanTitles || 0) - (a.africanTitles || 0) || a.name.localeCompare(b.name);
      });
  }, [state.clubs, cafParticipatingIds, countryFilter]);

  const cafNews = useMemo(
    () =>
      state.news
        .filter(
          (n) =>
            (!n.status || n.status === 'publicado') &&
            (n.competitionId === 'comp-caf-2026' || n.title.toLowerCase().includes('caf'))
        )
        .map((n) => tNews(n))
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.news, tNews]
  );

  // Top scorers strictly among CAF clubs
  const cafScorers = useMemo(() => {
    return state.players
      .filter((p) => cafParticipatingIds.has(p.clubId))
      .sort((a, b) => b.goals - a.goals || b.assists - a.assists)
      .slice(0, 15);
  }, [state.players, cafParticipatingIds]);

  // Team continental performance rankings across all finished CAF matches
  const cafTeamPerformance = useMemo(() => {
    if (!cafComp) return [];
    const compSnapshot = {
      ...cafComp,
      clubIds: Array.from(cafParticipatingIds),
    };
    return computeStandings(compSnapshot, cafMatches, state.clubs, 'geral').filter(
      (r) => r.played > 0
    );
  }, [cafComp, cafParticipatingIds, cafMatches, state.clubs]);

  // Calendar filtered strictly within CAF
  const filteredCalendarMatches = useMemo(() => {
    return cafMatches.filter((m) => {
      const lbl = (m.roundLabel || '').toLowerCase();
      if (calPhaseFilter === 'prelim') {
        if (!(m.round === 0 || lbl.includes('preliminar'))) return false;
      } else if (calPhaseFilter === 'groups') {
        if (
          m.round === 0 ||
          lbl.includes('preliminar') ||
          lbl.includes('quartos') ||
          lbl.includes('meias') ||
          lbl.includes('final')
        ) {
          return false;
        }
      } else if (calPhaseFilter === 'ko') {
        if (!(lbl.includes('quartos') || lbl.includes('meias') || lbl.includes('final'))) {
          return false;
        }
      }
      if (
        calClubFilter !== 'ALL' &&
        m.homeClubId !== calClubFilter &&
        m.awayClubId !== calClubFilter
      ) {
        return false;
      }
      return true;
    });
  }, [cafMatches, calPhaseFilter, calClubFilter]);

  const calendarGroupedByDate = useMemo(() => {
    const map = new Map<string, Match[]>();
    for (const m of filteredCalendarMatches) {
      const arr = map.get(m.date) || [];
      arr.push(m);
      map.set(m.date, arr);
    }
    return Array.from(map.entries());
  }, [filteredCalendarMatches]);

  const tabs: { id: CafTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'inicio', label: t('caf.tabHome'), icon: <Home className="w-3.5 h-3.5" /> },
    { id: 'clubes', label: t('caf.tabClubs'), icon: <Shield className="w-3.5 h-3.5" /> },
    { id: 'preliminar', label: t('caf.tabPreliminary'), icon: <Flag className="w-3.5 h-3.5" /> },
    { id: 'grupos', label: t('caf.tabGroups'), icon: <LayoutGrid className="w-3.5 h-3.5" /> },
    { id: 'eliminatorias', label: t('caf.tabKnockout'), icon: <Swords className="w-3.5 h-3.5" /> },
    { id: 'calendario', label: t('caf.tabCalendar'), icon: <Calendar className="w-3.5 h-3.5" /> },
    { id: 'classificacao', label: t('caf.tabStandings'), icon: <Trophy className="w-3.5 h-3.5" /> },
    { id: 'estatisticas', label: t('caf.tabStats'), icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: 'historico', label: t('caf.tabHistory'), icon: <History className="w-3.5 h-3.5" /> },
  ];

  const renderMatchCard = (m: Match) => {
    const home = getClub(m.homeClubId);
    const away = getClub(m.awayClubId);
    const stadium = getStadium(m.stadiumId);
    return (
      <div
        key={m.id}
        onClick={() => onSelectMatch(m)}
        className="bg-white border border-[#E4E6EB] hover:border-[#111318] rounded-[3px] p-4 transition-colors cursor-pointer"
      >
        <div className="flex items-center justify-between gap-2 text-[11px] text-[#5A6270] pb-2 mb-3 border-b border-[#F1F3F5]">
          <span className="font-bold text-emerald-700">
            {m.roundLabel ? tDynamic(m.roundLabel) : `${t('matches.round')} ${m.round}`}
          </span>
          <span>
            {tDate(m.date)} · {m.time}
          </span>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (home) onSelectClub(home.id);
            }}
            className="flex items-center justify-end gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-right"
          >
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#111318] truncate block">
                {home?.shortName || m.homeClubId}
              </span>
              <span className="text-[10px] text-[#5A6270] truncate block">
                {home?.country ? `${countryFlagMap.get(home.country) || ''} ${home.country}` : '🇲🇿 Moçambique'}
              </span>
            </div>
            {home && (
              <ClubCrest
                clubId={home.id}
                logoUrl={home.logoUrl}
                shortName={home.shortName}
                primaryColor={home.primaryColor}
                secondaryColor={home.secondaryColor}
                shieldStyle={home.shieldStyle}
                size={26}
              />
            )}
          </button>

          <span
            className={`px-3 py-1 rounded-[2px] font-display font-extrabold text-base tabular-nums ${
              m.status === 'em_direto'
                ? 'bg-[#FF4B44] text-white'
                : m.status === 'terminado'
                ? 'bg-[#111318] text-white'
                : 'bg-[#F1F3F5] text-[#111318]'
            }`}
          >
            {m.status === 'agendado' ? m.time : `${m.homeScore} – ${m.awayScore}`}
          </span>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (away) onSelectClub(away.id);
            }}
            className="flex items-center gap-2 min-w-0 hover:text-[#FF4B44] cursor-pointer text-left"
          >
            {away && (
              <ClubCrest
                clubId={away.id}
                logoUrl={away.logoUrl}
                shortName={away.shortName}
                primaryColor={away.primaryColor}
                secondaryColor={away.secondaryColor}
                shieldStyle={away.shieldStyle}
                size={26}
              />
            )}
            <div className="min-w-0">
              <span className="text-xs font-bold text-[#111318] truncate block">
                {away?.shortName || m.awayClubId}
              </span>
              <span className="text-[10px] text-[#5A6270] truncate block">
                {away?.country ? `${countryFlagMap.get(away.country) || ''} ${away.country}` : '🇲🇿 Moçambique'}
              </span>
            </div>
          </button>
        </div>

        <div className="mt-3 pt-2 border-t border-[#F1F3F5] flex items-center justify-between text-[11px] text-[#5A6270]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {stadium ? `${stadium.name} (${stadium.city})` : '—'}
            </span>
          </span>
          <span className="font-semibold text-[#111318] shrink-0">{tStatus(m.status)}</span>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-[80vh]">
      {/* CAF CONTINENTAL IDENTITY HERO */}
      <section className="bg-[#081510] text-white border-b border-emerald-900/60">
        <div className="w-full px-4 sm:px-5 lg:px-6 py-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[2px] bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-xs font-bold tracking-wide">
              <Globe className="w-3.5 h-3.5" />
              <span>{t('caf.editionInfo')}</span>
            </div>
            <h1 className="font-display font-extrabold text-3xl sm:text-4xl tracking-tight leading-tight">
              {t('caf.sectionBanner')}
            </h1>
            <p className="text-xs sm:text-sm text-white/75 max-w-4xl">
              {t('caf.sectionSub')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setTab('clubes')}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-[3px] transition-colors cursor-pointer"
            >
              {t('caf.tabClubs')} ({allContinentalClubs.length})
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="px-4 py-2 bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-semibold rounded-[3px] transition-colors cursor-pointer"
            >
              {t('african.selectChampions')}
            </button>
          </div>
        </div>
      </section>

      {/* 9-TAB NAVIGATION BAR */}
      <div className="bg-white border-b border-[#E4E6EB] sticky top-[50px] md:top-[92px] z-30">
        <div className="w-full px-4 sm:px-5 lg:px-6 py-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[3px] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-700 text-white'
                    : 'text-[#374151] hover:bg-[#F5F6F8] hover:text-[#111318]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SECTION CONTENT */}
      <div className="w-full px-4 sm:px-5 lg:px-6 py-6">
        {/* 1. PÁGINA INICIAL CAF */}
        {tab === 'inicio' && (
          <div className="space-y-8">
            {/* Edition Summary KPIs */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 tabular-nums">
              {[
                { label: t('caf.tabClubs'), value: cafComp?.clubIds.length || 16 },
                { label: t('caf.phaseGroups'), value: CAF_GROUPS_DEFINITION.length },
                { label: t('caf.tabCalendar'), value: cafMatches.length },
                { label: t('african.country'), value: AFRICAN_COUNTRIES.length },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 flex items-center justify-between"
                >
                  <span className="text-xs font-semibold text-[#5A6270]">{kpi.label}</span>
                  <span className="font-display font-extrabold text-3xl text-emerald-700">
                    {kpi.value}
                  </span>
                </div>
              ))}
            </div>

            {/* Featured Matches */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-bold text-xl text-[#111318]">
                  {t('caf.featuredMatches')}
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('calendario')}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  {t('caf.tabCalendar')} →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {cafMatches.slice(0, 4).map(renderMatchCard)}
              </div>
            </section>

            {/* Groups Preview */}
            <section>
              <div className="flex items-center justify-between mb-3">
                <h2 className="font-display font-bold text-xl text-[#111318]">
                  {t('caf.groupsPreview')}
                </h2>
                <button
                  type="button"
                  onClick={() => setTab('grupos')}
                  className="text-xs font-semibold text-emerald-700 hover:underline cursor-pointer"
                >
                  {t('caf.tabGroups')} →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
                {groupTables.map((grp) => (
                  <div
                    key={grp.groupName}
                    className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden"
                  >
                    <div className="bg-[#0B1712] text-white px-4 py-2.5 flex items-center justify-between">
                      <span className="font-display font-bold text-sm">{grp.groupName}</span>
                      <span className="text-[11px] text-emerald-300 font-semibold">
                        Top 2 → {t('caf.quarterFinals')}
                      </span>
                    </div>
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                          <th className="py-2 pl-3 pr-1 text-left">#</th>
                          <th className="py-2 px-1 text-left">{t('standings.club')}</th>
                          <th className="py-2 px-1 text-center">{t('standings.played')}</th>
                          <th className="py-2 px-1 text-center">{t('standings.gd')}</th>
                          <th className="py-2 pl-1 pr-3 text-right">{t('standings.pts')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F5]">
                        {grp.rows.map((r) => {
                          const c = getClub(r.clubId);
                          return (
                            <tr
                              key={r.clubId}
                              onClick={() => onSelectClub(r.clubId)}
                              className="hover:bg-[#F8F9FA] cursor-pointer"
                            >
                              <td className="py-2 pl-3 pr-1 font-bold text-emerald-700">
                                {r.position}
                              </td>
                              <td className="py-2 px-1">
                                <div className="flex items-center gap-2">
                                  {c && (
                                    <ClubCrest
                                      clubId={c.id}
                                      logoUrl={c.logoUrl}
                                      shortName={c.shortName}
                                      primaryColor={c.primaryColor}
                                      secondaryColor={c.secondaryColor}
                                      shieldStyle={c.shieldStyle}
                                      size={18}
                                    />
                                  )}
                                  <span className="font-semibold text-[#111318] truncate">
                                    {c?.country ? `${countryFlagMap.get(c.country) || ''} ` : '🇲🇿 '}
                                    {r.shortName}
                                  </span>
                                </div>
                              </td>
                              <td className="py-2 px-1 text-center">{r.played}</td>
                              <td className="py-2 px-1 text-center">
                                {r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}
                              </td>
                              <td className="py-2 pl-1 pr-3 text-right font-extrabold text-[#111318]">
                                {r.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ))}
              </div>
            </section>

            {/* Continental News */}
            {cafNews.length > 0 && (
              <section>
                <h2 className="font-display font-bold text-xl text-[#111318] mb-3">
                  {t('news.title')} — CAF
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {cafNews.map((article) => (
                    <article
                      key={article.id}
                      className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden flex flex-col"
                    >
                      <EditorialVisual
                        theme={article.visualTheme}
                        label={article.tagLine || 'CAF'}
                        compact
                        className="w-full h-36"
                      />
                      <div className="p-4 flex-1 flex flex-col justify-between">
                        <div>
                          <p className="text-[11px] text-[#5A6270] mb-1">
                            <span className="font-bold text-emerald-700">
                              {tNewsCat(article.category)}
                            </span>{' '}
                            · {tDate(article.date)}
                          </p>
                          <h3 className="font-bold text-sm text-[#111318] leading-snug mb-1.5">
                            {article.title}
                          </h3>
                          <p className="text-xs text-[#5A6270] line-clamp-3">{article.summary}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* 2. CLUBES PARTICIPANTES */}
        {tab === 'clubes' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-[#111318]">
                  {t('caf.tabClubs')} ({allContinentalClubs.length})
                </h2>
                <p className="text-xs text-[#5A6270]">{t('clubPortal.clickToOpenClub')}</p>
              </div>
              <select
                aria-label={t('african.country')}
                value={countryFilter}
                onChange={(e) => setCountryFilter(e.target.value)}
                className="text-xs font-semibold border border-[#D1D5DB] rounded px-3 py-2 bg-white"
              >
                <option value="ALL">{t('caf.allCountriesFilter')}</option>
                {AFRICAN_COUNTRIES.map((c) => (
                  <option key={c.code} value={c.name}>
                    {c.flag} {c.name} ({c.officialLanguage})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5 gap-4">
              {allContinentalClubs.map((c) => {
                const cStadium = getStadium(c.stadiumId);
                const cFlag = c.country ? countryFlagMap.get(c.country) || '🌍' : '🇲🇿';
                const inGroups = cafComp?.clubIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onSelectClub(c.id)}
                    className="bg-white border border-[#E4E6EB] hover:border-emerald-700 rounded-[3px] p-4 flex flex-col items-center text-center transition-colors cursor-pointer"
                  >
                    <ClubCrest
                      clubId={c.id}
                      logoUrl={c.logoUrl}
                      shortName={c.shortName}
                      primaryColor={c.primaryColor}
                      secondaryColor={c.secondaryColor}
                      shieldStyle={c.shieldStyle}
                      size={54}
                      className="mb-3"
                    />
                    <h3 className="font-bold text-sm text-[#111318] leading-snug">{c.name}</h3>
                    <p className="text-[11px] text-[#5A6270] mt-1">
                      {cFlag} {c.city} · {c.country || 'Moçambique'}
                    </p>
                    <p className="text-[11px] text-[#5A6270] truncate max-w-full mt-0.5">
                      {cStadium?.name || t('clubs.officialStadium')}
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 mt-2.5">
                      {inGroups && (
                        <span className="px-2 py-0.5 rounded-[2px] bg-emerald-50 border border-emerald-200 text-emerald-700 text-[10px] font-bold">
                          {cafComp?.season || CURRENT_SEASON}
                        </span>
                      )}
                      {c.africanTitles ? (
                        <span className="px-2 py-0.5 rounded-[2px] bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold tabular-nums">
                          🏆 {c.africanTitles} CAF
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* 3. FASE PRELIMINAR */}
        {tab === 'preliminar' && (
          <div className="space-y-4">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4">
              <h2 className="font-display font-bold text-xl text-[#111318]">
                {t('caf.preliminaryTitle')}
              </h2>
              <p className="text-xs text-[#5A6270] mt-0.5">{t('caf.preliminaryDesc')}</p>
            </div>

            {preliminaryMatches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {preliminaryMatches.map(renderMatchCard)}
              </div>
            ) : (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-8 text-center text-sm text-[#5A6270]">
                {t('matches.noMatchesFound')}
              </div>
            )}
          </div>
        )}

        {/* 4. FASE DE GRUPOS */}
        {tab === 'grupos' && (
          <div className="space-y-6">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4">
              <h2 className="font-display font-bold text-xl text-[#111318]">
                {t('caf.groupsTitle')}
              </h2>
              <p className="text-xs text-[#5A6270] mt-0.5">{t('caf.editionInfo')}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {groupTables.map((grp) => (
                <section
                  key={grp.groupName}
                  className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden flex flex-col"
                >
                  <div className="bg-[#0B1712] text-white px-4 py-3 flex items-center justify-between">
                    <h3 className="font-display font-bold text-base">{grp.groupName}</h3>
                    <span className="text-[11px] text-emerald-300 font-semibold">
                      4 {t('home.teamsCount')}
                    </span>
                  </div>

                  <table className="w-full text-xs tabular-nums border-b border-[#E4E6EB]">
                    <thead>
                      <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                        <th className="py-2 pl-3 pr-1 text-left">#</th>
                        <th className="py-2 px-1 text-left">{t('standings.club')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.played')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.won')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.drawn')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.lost')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.gd')}</th>
                        <th className="py-2 pl-1 pr-3 text-right">{t('standings.pts')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F3F5]">
                      {grp.rows.map((row) => {
                        const c = getClub(row.clubId);
                        return (
                          <tr
                            key={row.clubId}
                            onClick={() => onSelectClub(row.clubId)}
                            className="hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            <td className="py-2 pl-3 pr-1 font-bold text-emerald-700">
                              {row.position}
                            </td>
                            <td className="py-2 px-1">
                              <div className="flex items-center gap-2">
                                {c && (
                                  <ClubCrest
                                    clubId={c.id}
                                    logoUrl={c.logoUrl}
                                    shortName={c.shortName}
                                    primaryColor={c.primaryColor}
                                    secondaryColor={c.secondaryColor}
                                    shieldStyle={c.shieldStyle}
                                    size={18}
                                  />
                                )}
                                <span className="font-semibold text-[#111318] truncate">
                                  {c?.country ? `${countryFlagMap.get(c.country) || ''} ` : '🇲🇿 '}
                                  {row.shortName}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-1 text-center">{row.played}</td>
                            <td className="py-2 px-1 text-center">{row.won}</td>
                            <td className="py-2 px-1 text-center">{row.drawn}</td>
                            <td className="py-2 px-1 text-center">{row.lost}</td>
                            <td className="py-2 px-1 text-center">{row.goalDiff}</td>
                            <td className="py-2 pl-1 pr-3 text-right font-extrabold text-[#111318]">
                              {row.points}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <div className="divide-y divide-[#F1F3F5] bg-[#FAFAFA]">
                    {grp.matches.map((m) => {
                      const h = getClub(m.homeClubId);
                      const a = getClub(m.awayClubId);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMatch(m)}
                          className="w-full px-3.5 py-2 flex items-center justify-between text-[11px] hover:bg-white cursor-pointer"
                        >
                          <span className="text-[#5A6270] w-16 text-left shrink-0">
                            {tShortDate(m.date)}
                          </span>
                          <span className="font-semibold text-[#111318] truncate flex-1 text-center">
                            {h?.shortName} vs {a?.shortName}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#111318] text-white font-bold tabular-nums shrink-0 ml-2">
                            {m.status === 'agendado' ? m.time : `${m.homeScore}–${m.awayScore}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        )}

        {/* 5. FASE A ELIMINAR */}
        {tab === 'eliminatorias' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4">
              <h2 className="font-display font-bold text-xl text-[#111318]">
                {t('caf.knockoutTitle')}
              </h2>
            </div>

            {[
              {
                title: t('caf.quarterFinals'),
                matches: knockoutMatches.filter((m) =>
                  (m.roundLabel || '').toLowerCase().includes('quartos')
                ),
              },
              {
                title: t('caf.semiFinals'),
                matches: knockoutMatches.filter((m) =>
                  (m.roundLabel || '').toLowerCase().includes('meias')
                ),
              },
              {
                title: t('caf.final'),
                matches: knockoutMatches.filter(
                  (m) => (m.roundLabel || '').toLowerCase() === 'final'
                ),
              },
            ].map((stage) => (
              <section key={stage.title} className="space-y-3">
                <h3 className="font-display font-bold text-base text-[#111318] border-b border-[#E4E6EB] pb-1.5">
                  {stage.title}
                </h3>
                {stage.matches.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {stage.matches.map(renderMatchCard)}
                  </div>
                ) : (
                  <p className="text-xs text-[#5A6270]">{t('matches.noMatchesFound')}</p>
                )}
              </section>
            ))}
          </div>
        )}

        {/* 6. CALENDÁRIO EXCLUSIVO CAF */}
        {tab === 'calendario' && (
          <div className="space-y-5">
            <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-bold text-xl text-[#111318]">
                  {t('caf.tabCalendar')}
                </h2>
                <p className="text-xs text-emerald-700 font-semibold mt-0.5">
                  {t('caf.distinctNotice')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={t('caf.filterPhase')}
                  value={calPhaseFilter}
                  onChange={(e) =>
                    setCalPhaseFilter(e.target.value as 'all' | 'prelim' | 'groups' | 'ko')
                  }
                  className="text-xs font-semibold border border-[#D1D5DB] rounded px-3 py-2 bg-white"
                >
                  <option value="all">{t('caf.allPhases')}</option>
                  <option value="prelim">{t('caf.phasePrelim')}</option>
                  <option value="groups">{t('caf.phaseGroups')}</option>
                  <option value="ko">{t('caf.phaseKnockout')}</option>
                </select>

                <select
                  aria-label={t('caf.filterClub')}
                  value={calClubFilter}
                  onChange={(e) => setCalClubFilter(e.target.value)}
                  className="text-xs font-semibold border border-[#D1D5DB] rounded px-3 py-2 bg-white"
                >
                  <option value="ALL">{t('players.allClubs')}</option>
                  {state.clubs
                    .filter((c) => cafParticipatingIds.has(c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {calendarGroupedByDate.length === 0 ? (
              <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-8 text-center text-sm text-[#5A6270]">
                {t('matches.noMatchesFound')}
              </div>
            ) : (
              <div className="space-y-5">
                {calendarGroupedByDate.map(([date, matches]) => (
                  <section key={date} className="space-y-2.5">
                    <h3 className="font-display font-bold text-sm text-[#111318] flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-emerald-700" />
                      <span>{tDate(date)}</span>
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {matches.map(renderMatchCard)}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 7. CLASSIFICAÇÃO CAF */}
        {tab === 'classificacao' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {groupTables.map((grp) => (
                <div
                  key={grp.groupName}
                  className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden"
                >
                  <div className="bg-[#0B1712] text-white px-4 py-2.5 font-display font-bold text-base">
                    {grp.groupName}
                  </div>
                  <table className="w-full text-xs tabular-nums">
                    <thead>
                      <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                        <th className="py-2 pl-3 pr-1 text-left">#</th>
                        <th className="py-2 px-1 text-left">{t('standings.club')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.played')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.won')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.drawn')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.lost')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.gf')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.ga')}</th>
                        <th className="py-2 px-1 text-center">{t('standings.gd')}</th>
                        <th className="py-2 pl-1 pr-3 text-right">{t('standings.pts')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F3F5]">
                      {grp.rows.map((r) => {
                        const c = getClub(r.clubId);
                        return (
                          <tr
                            key={r.clubId}
                            onClick={() => onSelectClub(r.clubId)}
                            className="hover:bg-[#F8F9FA] cursor-pointer"
                          >
                            <td className="py-2 pl-3 pr-1 font-bold text-emerald-700">
                              {r.position}
                            </td>
                            <td className="py-2 px-1">
                              <div className="flex items-center gap-1.5">
                                {c && (
                                  <ClubCrest
                                    clubId={c.id}
                                    logoUrl={c.logoUrl}
                                    shortName={c.shortName}
                                    primaryColor={c.primaryColor}
                                    secondaryColor={c.secondaryColor}
                                    shieldStyle={c.shieldStyle}
                                    size={18}
                                  />
                                )}
                                <span className="font-semibold text-[#111318] truncate">
                                  {r.shortName}
                                </span>
                              </div>
                            </td>
                            <td className="py-2 px-1 text-center">{r.played}</td>
                            <td className="py-2 px-1 text-center">{r.won}</td>
                            <td className="py-2 px-1 text-center">{r.drawn}</td>
                            <td className="py-2 px-1 text-center">{r.lost}</td>
                            <td className="py-2 px-1 text-center">{r.goalsFor}</td>
                            <td className="py-2 px-1 text-center">{r.goalsAgainst}</td>
                            <td className="py-2 px-1 text-center">{r.goalDiff}</td>
                            <td className="py-2 pl-1 pr-3 text-right font-extrabold text-[#111318]">
                              {r.points}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 8. ESTATÍSTICAS CAF */}
        {tab === 'estatisticas' && (
          <div className="space-y-6">
            {cafScorers.length > 0 && (
              <TopScorersShowcase
                players={cafScorers.slice(0, 4)}
                title={t('caf.topScorersTitle')}
                onSelectPlayer={onSelectPlayer}
              />
            )}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Scorers */}
            <section className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden">
              <div className="bg-[#0B1712] text-white px-4 py-3 flex items-center justify-between">
                <h2 className="font-display font-bold text-base">{t('caf.topScorersTitle')}</h2>
                <Users className="w-4 h-4 text-emerald-300" />
              </div>
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                    <th className="py-2.5 pl-3 pr-1 text-left">#</th>
                    <th className="py-2.5 px-2 text-left">{t('players.player')}</th>
                    <th className="py-2.5 px-2 text-left">{t('standings.club')}</th>
                    <th className="py-2.5 px-2 text-center">{t('stats.assists')}</th>
                    <th className="py-2.5 pl-2 pr-3 text-right">{t('stats.goals')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {cafScorers.map((p, idx) => {
                    const c = getClub(p.clubId);
                    return (
                      <tr
                        key={p.id}
                        onClick={() => onSelectPlayer(p)}
                        className="hover:bg-[#F8F9FA] cursor-pointer"
                      >
                        <td className="py-2.5 pl-3 pr-1 font-bold text-[#5A6270]">{idx + 1}</td>
                        <td className="py-2.5 px-2 font-semibold text-[#111318]">{p.name}</td>
                        <td className="py-2.5 px-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (c) onSelectClub(c.id);
                            }}
                            className="inline-flex items-center gap-1.5 hover:text-emerald-700 cursor-pointer"
                          >
                            {c && (
                              <ClubCrest
                                clubId={c.id}
                                logoUrl={c.logoUrl}
                                shortName={c.shortName}
                                primaryColor={c.primaryColor}
                                secondaryColor={c.secondaryColor}
                                shieldStyle={c.shieldStyle}
                                size={16}
                              />
                            )}
                            <span>{c?.shortName || p.clubId}</span>
                          </button>
                        </td>
                        <td className="py-2.5 px-2 text-center text-[#5A6270]">{p.assists}</td>
                        <td className="py-2.5 pl-2 pr-3 text-right font-extrabold text-sm text-emerald-700">
                          {p.goals}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>

            {/* Continental Team Performance */}
            <section className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden">
              <div className="bg-[#0B1712] text-white px-4 py-3 flex items-center justify-between">
                <h2 className="font-display font-bold text-base">
                  {t('caf.teamPerformanceTitle')}
                </h2>
                <BarChart3 className="w-4 h-4 text-emerald-300" />
              </div>
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                    <th className="py-2.5 pl-3 pr-1 text-left">#</th>
                    <th className="py-2.5 px-2 text-left">{t('standings.club')}</th>
                    <th className="py-2.5 px-1 text-center">{t('standings.played')}</th>
                    <th className="py-2.5 px-1 text-center">{t('standings.won')}</th>
                    <th className="py-2.5 px-1 text-center">{t('standings.gf')}</th>
                    <th className="py-2.5 px-1 text-center">{t('standings.ga')}</th>
                    <th className="py-2.5 pl-1 pr-3 text-right">{t('standings.pts')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {cafTeamPerformance.map((row) => {
                    const c = getClub(row.clubId);
                    return (
                      <tr
                        key={row.clubId}
                        onClick={() => onSelectClub(row.clubId)}
                        className="hover:bg-[#F8F9FA] cursor-pointer"
                      >
                        <td className="py-2.5 pl-3 pr-1 font-bold text-[#5A6270]">
                          {row.position}
                        </td>
                        <td className="py-2.5 px-2 font-semibold text-[#111318]">
                          <div className="flex items-center gap-1.5">
                            {c && (
                              <ClubCrest
                                clubId={c.id}
                                logoUrl={c.logoUrl}
                                shortName={c.shortName}
                                primaryColor={c.primaryColor}
                                secondaryColor={c.secondaryColor}
                                shieldStyle={c.shieldStyle}
                                size={16}
                              />
                            )}
                            <span>{row.shortName}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-1 text-center">{row.played}</td>
                        <td className="py-2.5 px-1 text-center text-emerald-700 font-bold">
                          {row.won}
                        </td>
                        <td className="py-2.5 px-1 text-center">{row.goalsFor}</td>
                        <td className="py-2.5 px-1 text-center">{row.goalsAgainst}</td>
                        <td className="py-2.5 pl-1 pr-3 text-right font-extrabold text-[#111318]">
                          {row.points}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
            </div>
          </div>
        )}

        {/* 9. HISTÓRICO DE CAMPEÕES AFRICANOS */}
        {tab === 'historico' && (
          <div className="bg-white border border-[#E4E6EB] rounded-[3px] overflow-hidden">
            <div className="bg-[#0B1712] text-white px-5 py-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-400" />
                <h2 className="font-display font-bold text-lg">{t('caf.historyTitle')}</h2>
              </div>
              <span className="text-xs text-emerald-300 font-semibold">CAF Champions League</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs tabular-nums">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                    <th className="py-3 pl-4 pr-2 text-left">{t('caf.seasonCol')}</th>
                    <th className="py-3 px-2 text-left">{t('caf.championCol')}</th>
                    <th className="py-3 px-2 text-center">{t('caf.finalScoreCol')}</th>
                    <th className="py-3 px-2 text-left">{t('caf.runnerUpCol')}</th>
                    <th className="py-3 pl-2 pr-4 text-right">{t('african.country')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {AFRICAN_PAST_CHAMPIONS.map((item) => {
                    const champ = getClub(item.championId);
                    const runner = getClub(item.runnerUpId);
                    const cFlag = countryFlagMap.get(item.country) || '🌍';
                    return (
                      <tr key={item.season} className="hover:bg-[#F8F9FA]">
                        <td className="py-3 pl-4 pr-2 font-bold text-[#111318]">{item.season}</td>
                        <td className="py-3 px-2">
                          <button
                            type="button"
                            onClick={() => champ && onSelectClub(champ.id)}
                            className="inline-flex items-center gap-2 font-bold text-[#111318] hover:text-emerald-700 cursor-pointer"
                          >
                            {champ && (
                              <ClubCrest
                                clubId={champ.id}
                                logoUrl={champ.logoUrl}
                                shortName={champ.shortName}
                                primaryColor={champ.primaryColor}
                                secondaryColor={champ.secondaryColor}
                                shieldStyle={champ.shieldStyle}
                                size={20}
                              />
                            )}
                            <span>🏆 {champ?.name || item.championId}</span>
                          </button>
                        </td>
                        <td className="py-3 px-2 text-center font-display font-bold text-sm">
                          {item.score}
                        </td>
                        <td className="py-3 px-2">
                          <button
                            type="button"
                            onClick={() => runner && onSelectClub(runner.id)}
                            className="inline-flex items-center gap-2 font-semibold text-[#5A6270] hover:text-[#111318] cursor-pointer"
                          >
                            {runner && (
                              <ClubCrest
                                clubId={runner.id}
                                logoUrl={runner.logoUrl}
                                shortName={runner.shortName}
                                primaryColor={runner.primaryColor}
                                secondaryColor={runner.secondaryColor}
                                shieldStyle={runner.shieldStyle}
                                size={18}
                              />
                            )}
                            <span>{runner?.name || item.runnerUpId}</span>
                          </button>
                        </td>
                        <td className="py-3 pl-2 pr-4 text-right text-[#5A6270]">
                          {cFlag} {item.country}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
