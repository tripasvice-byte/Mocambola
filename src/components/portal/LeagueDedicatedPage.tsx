import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BarChart2,
  Calendar,
  ChevronRight,
  GraduationCap,
  Layers,
  Lock,
  MapPin,
  Newspaper,
  PlayCircle,
  ShieldCheck,
  Shirt,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import {
  LeagueLevel,
  Match,
  MediaItem,
  NewsArticle,
  Player,
} from '../../types';
import { isLeagueLevelBlockedForPublic } from '../../utils/competitionEngine';
import {
  computeGroupedStandings,
  computeStandings,
  getLeagueMeta,
  LEAGUE_LEVELS,
  MOZAMBIQUE_DISTRICTS,
  PROVINCES,
} from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';

type LeaguePageTab =
  | 'resumo'
  | 'jogos'
  | 'classificacoes'
  | 'clubes'
  | 'jogadores'
  | 'noticias';

interface LeagueDedicatedPageProps {
  league: LeagueLevel;
  onSwitchLeague: (league: LeagueLevel) => void;
  onBackHome: () => void;
  onSelectClub: (clubId: string) => void;
  onSelectPlayer: (player: Player) => void;
  onSelectMatch: (match: Match) => void;
  onSelectNews: (article: NewsArticle) => void;
  onSelectMedia: (media: MediaItem) => void;
  onOpenAdmin?: (league: LeagueLevel) => void;
}

const TERRITORIAL_PROVINCES = PROVINCES.filter((p) => p !== 'Nacional');

const SOURCE_LABELS: Record<string, string> = {
  fifa_connect: 'FIFA Connect',
  fmf: 'FMF',
  clube: 'Clube',
  provincial_distrital: 'Provincial / Distrital',
  formacao: 'Formação / Escolar',
};

export const LeagueDedicatedPage: React.FC<LeagueDedicatedPageProps> = ({
  league,
  onSwitchLeague,
  onBackHome,
  onSelectClub,
  onSelectPlayer,
  onSelectMatch,
  onSelectNews,
  onSelectMedia,
  onOpenAdmin,
}) => {
  const { state, isStaffSession, getClub, getStadium, tPos, tShortDate, tStatus } =
    useMocambola();

  const [activeTab, setActiveTab] = useState<LeaguePageTab>('resumo');
  const [provinceFilter, setProvinceFilter] = useState<string>('');
  const [districtFilter, setDistrictFilter] = useState<string>('');
  const [schoolFilter, setSchoolFilter] = useState<string>('');
  const [matchStatusFilter, setMatchStatusFilter] = useState<
    'all' | 'em_direto' | 'agendado' | 'terminado'
  >('all');
  const [selectedCompId, setSelectedCompId] = useState<string>('');
  const [playerQuery, setPlayerQuery] = useState<string>('');

  const handleLeagueSwitch = (nextLeague: LeagueLevel) => {
    setProvinceFilter('');
    setDistrictFilter('');
    setSchoolFilter('');
    setSelectedCompId('');
    setPlayerQuery('');
    setMatchStatusFilter('all');
    setActiveTab('resumo');
    onSwitchLeague(nextLeague);
  };

  const scoped = useScopedLeagueData({
    league,
    province: league === 'nacional' ? undefined : provinceFilter || undefined,
    district:
      league === 'distrital' || league === 'escolar'
        ? districtFilter || undefined
        : undefined,
    schoolId: league === 'escolar' ? schoolFilter || undefined : undefined,
  });

  const meta = getLeagueMeta(league);

  const availableDistricts = useMemo(() => {
    if (provinceFilter && MOZAMBIQUE_DISTRICTS[provinceFilter]) {
      return MOZAMBIQUE_DISTRICTS[provinceFilter];
    }
    return Object.values(MOZAMBIQUE_DISTRICTS).flat();
  }, [provinceFilter]);

  const availableSchools = useMemo(() => {
    return scoped.schools;
  }, [scoped.schools]);

  const activeCompetition = useMemo(() => {
    if (selectedCompId) {
      const hit = scoped.competitions.find((c) => c.id === selectedCompId);
      if (hit) return hit;
    }
    return (
      scoped.competitions.find((c) => c.status === 'ativa' && !c.archived) ||
      scoped.competitions[0]
    );
  }, [scoped.competitions, selectedCompId]);

  const standings = useMemo(() => {
    if (!activeCompetition) return [];
    return computeStandings(activeCompetition, scoped.matches, scoped.clubs);
  }, [activeCompetition, scoped.matches, scoped.clubs]);

  const groupedStandings = useMemo(() => {
    if (!activeCompetition) return [];
    return computeGroupedStandings(activeCompetition, scoped.matches, scoped.clubs);
  }, [activeCompetition, scoped.matches, scoped.clubs]);

  const sortedMatches = useMemo(() => {
    const filtered = scoped.matches.filter((m) =>
      matchStatusFilter === 'all' ? true : m.status === matchStatusFilter
    );
    return [...filtered].sort((a, b) => {
      if (a.status === 'em_direto' && b.status !== 'em_direto') return -1;
      if (b.status === 'em_direto' && a.status !== 'em_direto') return 1;
      if (a.status === 'agendado' && b.status !== 'agendado') return -1;
      if (b.status === 'agendado' && a.status !== 'agendado') return 1;
      return b.date.localeCompare(a.date);
    });
  }, [scoped.matches, matchStatusFilter]);

  const filteredPlayers = useMemo(() => {
    const q = playerQuery.trim().toLowerCase();
    const list = q
      ? scoped.players.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            (p.internalId && p.internalId.toLowerCase().includes(q)) ||
            (p.fifaId && p.fifaId.toLowerCase().includes(q))
        )
      : scoped.players;
    return [...list].sort(
      (a, b) => b.goals * 2 + b.assists - (a.goals * 2 + a.assists)
    );
  }, [scoped.players, playerQuery]);

  const publishedNews = useMemo(
    () =>
      scoped.news
        .filter((n) => !n.status || n.status === 'publicado')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [scoped.news]
  );

  const publishedMedia = useMemo(
    () => scoped.media.filter((m) => !m.status || m.status === 'publicado'),
    [scoped.media]
  );

  const tabs: {
    id: LeaguePageTab;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'resumo', label: 'Resumo da Liga', icon: Layers },
    { id: 'jogos', label: 'Jogos & Resultados', count: scoped.matches.length, icon: Calendar },
    { id: 'classificacoes', label: 'Classificações', count: scoped.competitions.length, icon: BarChart2 },
    {
      id: 'clubes',
      label: league === 'escolar' ? 'Escolas & Equipas' : 'Clubes',
      count: scoped.clubs.length,
      icon: league === 'escolar' ? GraduationCap : Shirt,
    },
    { id: 'jogadores', label: 'Jogadores', count: scoped.players.length, icon: Users },
    {
      id: 'noticias',
      label: 'Notícias & Vídeos',
      count: publishedNews.length + publishedMedia.length,
      icon: Newspaper,
    },
  ];

  return (
    <div className="bg-[#F4F6F9]/25 min-h-[75vh]">
      <div className="w-full px-4 sm:px-5 lg:px-6 py-5 space-y-5 max-w-[1440px] mx-auto">
        {/* TOP NAVIGATION STRIP: 4 INDEPENDENT LEAGUE PAGES */}
        <div className="rounded-2xl bg-white border border-[#E5E7EB] shadow-xs p-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-[#F8FAFC] hover:bg-[#EEF2F6] text-xs font-bold text-[#111827] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Portal Geral</span>
            </button>

            <div className="h-5 w-px bg-[#E5E7EB] hidden sm:block" />

            <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Páginas Independentes de Liga">
              {LEAGUE_LEVELS.map((lv) => {
                const isSelected = lv.id === league;
                const blocked = isLeagueLevelBlockedForPublic(lv.id, state);
                return (
                  <button
                    key={lv.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    title={blocked ? `${lv.label} — Em Desenvolvimento` : lv.label}
                    onClick={() => handleLeagueSwitch(lv.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-all cursor-pointer ${
                      isSelected
                        ? `${lv.badgeClass} border-transparent shadow-sm`
                        : blocked
                        ? 'bg-amber-50 border-amber-200 text-amber-800 hover:bg-amber-100'
                        : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#111827]'
                    }`}
                  >
                    {lv.id === 'escolar' ? (
                      <GraduationCap className="w-3.5 h-3.5" />
                    ) : (
                      <Trophy className="w-3.5 h-3.5" />
                    )}
                    <span>{lv.label}</span>
                    {blocked && <Lock className="w-3 h-3 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {isStaffSession && onOpenAdmin && (
            <button
              type="button"
              onClick={() => onOpenAdmin(league)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#111827] hover:bg-[#1F2937] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#F5C518]" />
              <span>Gerir {meta.label}</span>
            </button>
          )}
        </div>

        {/* DEDICATED LEAGUE HERO BANNER */}
        <section
          className="relative rounded-2xl overflow-hidden shadow-md text-white p-5 sm:p-7"
          style={{
            background: `linear-gradient(125deg, #09111E 0%, ${meta.accentHex} 88%)`,
          }}
        >
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md bg-white/15 border border-white/20 text-[11px] font-extrabold uppercase tracking-wider">
                <Lock className="w-3 h-3 text-[#F5C518]" />
                <span>Página Independente · Apenas {meta.label}</span>
              </div>
              <h1 className="font-display font-extrabold text-2xl sm:text-4xl leading-tight">
                {meta.label}
              </h1>
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {meta.description}. Todos os clubes, equipas, jogadores, jogos, classificações e notícias apresentados nesta página pertencem exclusivamente a esta competição.
              </p>
            </div>

            {/* KPI SUMMARY STRICTLY FOR THIS LEAGUE */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
              <div className="rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  Competições
                </p>
                <p className="font-display font-extrabold text-2xl tabular-nums mt-0.5">
                  {scoped.competitions.length}
                </p>
              </div>
              <div className="rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  {league === 'escolar' ? 'Equipas / Escolas' : 'Clubes'}
                </p>
                <p className="font-display font-extrabold text-2xl tabular-nums mt-0.5">
                  {league === 'escolar' ? `${scoped.clubs.length} / ${scoped.schools.length}` : scoped.clubs.length}
                </p>
              </div>
              <div className="rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  Jogadores
                </p>
                <p className="font-display font-extrabold text-2xl tabular-nums mt-0.5">
                  {scoped.players.length}
                </p>
              </div>
              <div className="rounded-xl bg-black/30 border border-white/15 px-3.5 py-2.5 text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-white/70">
                  Jogos
                </p>
                <p className="font-display font-extrabold text-2xl tabular-nums mt-0.5">
                  {scoped.matches.length}
                </p>
              </div>
            </div>
          </div>

          {/* TERRITORIAL FILTERS STRICTLY FOR NON-NATIONAL LEAGUES */}
          {league !== 'nacional' && (
            <div className="mt-5 pt-4 border-t border-white/15 flex flex-wrap items-center gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-white/90">
                <MapPin className="w-3.5 h-3.5 text-[#F5C518]" />
                Filtro Territorial ({meta.shortLabel}):
              </span>

              <select
                aria-label="Filtrar por Província"
                value={provinceFilter}
                onChange={(e) => {
                  setProvinceFilter(e.target.value);
                  setDistrictFilter('');
                  setSchoolFilter('');
                }}
                className="text-xs rounded-lg px-3 py-1.5 bg-white text-[#111827] font-bold border border-white/30"
              >
                <option value="">Todas as Províncias</option>
                {TERRITORIAL_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              {(league === 'distrital' || league === 'escolar') && (
                <select
                  aria-label="Filtrar por Distrito"
                  value={districtFilter}
                  onChange={(e) => {
                    setDistrictFilter(e.target.value);
                    setSchoolFilter('');
                  }}
                  className="text-xs rounded-lg px-3 py-1.5 bg-white text-[#111827] font-bold border border-white/30"
                >
                  <option value="">Todos os Distritos</option>
                  {availableDistricts.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              )}

              {league === 'escolar' && (
                <select
                  aria-label="Filtrar por Escola"
                  value={schoolFilter}
                  onChange={(e) => setSchoolFilter(e.target.value)}
                  className="text-xs rounded-lg px-3 py-1.5 bg-white text-[#111827] font-bold border border-white/30 max-w-[260px]"
                >
                  <option value="">Todas as Escolas ({availableSchools.length})</option>
                  {availableSchools.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name} ({sc.district})
                    </option>
                  ))}
                </select>
              )}

              {(provinceFilter || districtFilter || schoolFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    setProvinceFilter('');
                    setDistrictFilter('');
                    setSchoolFilter('');
                  }}
                  className="text-[11px] font-bold text-[#F5C518] hover:underline cursor-pointer"
                >
                  Limpar filtro territorial
                </button>
              )}
            </div>
          )}
        </section>

        {/* SECTION TABS INSIDE THIS INDEPENDENT LEAGUE PAGE */}
        <div className="bg-white rounded-2xl border border-[#E5E7EB] p-2 flex flex-wrap gap-1.5 shadow-xs">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? `${meta.badgeClass} shadow-xs`
                    : 'text-[#374151] hover:bg-[#F3F4F6]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.count !== undefined && (
                  <span
                    className={`px-1.5 py-0.2 rounded text-[10px] tabular-nums ${
                      active
                        ? 'bg-black/25 text-white'
                        : 'bg-[#E5E7EB] text-[#374151]'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* TAB 1: RESUMO EXCLUSIVO DA LIGA */}
        {activeTab === 'resumo' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left 2 Columns: Jogos & Classificação Rápida */}
            <div className="lg:col-span-2 space-y-5">
              {/* Próximos Jogos & Resultados desta Liga */}
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-extrabold text-lg text-[#0B1220]">
                    Jogos & Resultados · {meta.label}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('jogos')}
                    className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                  >
                    Ver todos →
                  </button>
                </div>

                {sortedMatches.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-6 text-center bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
                    Nenhum jogo registado nesta liga / seleção territorial.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {sortedMatches.slice(0, 4).map((m) => {
                      const home = getClub(m.homeClubId);
                      const away = getClub(m.awayClubId);
                      const comp = scoped.competitions.find((c) => c.id === m.competitionId);
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => onSelectMatch(m)}
                          className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633]/50 bg-[#FAFBFD] hover:bg-white p-3.5 text-start transition-all cursor-pointer space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                            <span className="text-[#5A6270] truncate">
                              {comp?.shortName || meta.shortLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded uppercase ${
                                m.status === 'em_direto'
                                  ? 'bg-red-100 text-red-700'
                                  : m.status === 'terminado'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {m.status === 'em_direto'
                                ? 'Em Direto'
                                : m.status === 'terminado'
                                ? 'Terminado'
                                : `${tShortDate(m.date)} · ${m.time}`}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-xs font-bold">
                            <span className="flex items-center gap-1.5 min-w-0">
                              {home && (
                                <ClubCrest
                                  clubId={home.id}
                                  logoUrl={home.logoUrl}
                                  shortName={home.shortName}
                                  primaryColor={home.primaryColor}
                                  secondaryColor={home.secondaryColor}
                                  shieldStyle={home.shieldStyle}
                                  size={32}
                                />
                              )}
                              <span className="truncate">{home?.shortName || m.homeClubId}</span>
                            </span>
                            <span className="px-2.5 py-1 rounded bg-[#111827] text-white text-xs font-extrabold tabular-nums">
                              {m.status === 'agendado' ? 'vs' : `${m.homeScore} - ${m.awayScore}`}
                            </span>
                            <span className="flex items-center gap-1.5 min-w-0 justify-end">
                              <span className="truncate">{away?.shortName || m.awayClubId}</span>
                              {away && (
                                <ClubCrest
                                  clubId={away.id}
                                  logoUrl={away.logoUrl}
                                  shortName={away.shortName}
                                  primaryColor={away.primaryColor}
                                  secondaryColor={away.secondaryColor}
                                  shieldStyle={away.shieldStyle}
                                  size={32}
                                />
                              )}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Notícias Exclusivas desta Liga */}
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-extrabold text-lg text-[#0B1220]">
                    Notícias · {meta.label}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('noticias')}
                    className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                  >
                    Ver todas →
                  </button>
                </div>

                {publishedNews.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-6 text-center bg-[#F8FAFC] rounded-xl border border-dashed border-[#CBD5E1]">
                    Sem notícias publicadas ainda em {meta.label}.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {publishedNews.slice(0, 4).map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => onSelectNews(art)}
                        className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633]/50 bg-white overflow-hidden text-start flex flex-col cursor-pointer transition-all"
                      >
                        {art.imageUrl && (
                          <img
                            src={art.imageUrl}
                            alt={art.title}
                            className="w-full h-32 object-cover"
                          />
                        )}
                        <div className="p-3 space-y-1">
                          <span className="text-[10px] font-bold uppercase text-[#0B6633]">
                            {art.category} · {tShortDate(art.date)}
                          </span>
                          <p className="font-display font-bold text-sm text-[#111827] line-clamp-2">
                            {art.title}
                          </p>
                          <p className="text-[11px] text-[#5A6270] line-clamp-2">
                            {art.summary}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Classificação + Artilheiros da Liga */}
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-base text-[#0B1220]">
                    Classificação
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('classificacoes')}
                    className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                  >
                    Tabela completa
                  </button>
                </div>

                {activeCompetition && standings.length > 0 ? (
                  <>
                    <p className="text-[11px] font-semibold text-[#5A6270] truncate">
                      {activeCompetition.name}
                    </p>
                    <table className="w-full text-xs tabular-nums">
                      <thead>
                        <tr className="text-[10px] text-[#6B7280] border-b border-[#E5E7EB]">
                          <th className="py-1.5 text-left">#</th>
                          <th className="py-1.5 text-left">Equipa</th>
                          <th className="py-1.5 text-center">J</th>
                          <th className="py-1.5 text-right">Pts</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F3F5]">
                        {standings.slice(0, 8).map((row) => {
                          const cl = getClub(row.clubId);
                          return (
                            <tr
                              key={row.clubId}
                              onClick={() => onSelectClub(row.clubId)}
                              className="hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <td className="py-2 font-bold text-[#5A6270]">{row.position}</td>
                              <td className="py-2">
                                <span className="flex items-center gap-1.5 font-semibold text-[#111827]">
                                  {cl && (
                                    <ClubCrest
                                      clubId={cl.id}
                                      logoUrl={cl.logoUrl}
                                      shortName={cl.shortName}
                                      primaryColor={cl.primaryColor}
                                      secondaryColor={cl.secondaryColor}
                                      shieldStyle={cl.shieldStyle}
                                      size={28}
                                    />
                                  )}
                                  <span className="truncate max-w-[135px]">
                                    {cl?.shortName || row.shortName}
                                  </span>
                                </span>
                              </td>
                              <td className="py-2 text-center text-[#5A6270]">{row.played}</td>
                              <td className="py-2 text-right font-extrabold text-[#0B6633]">
                                {row.points}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </>
                ) : (
                  <p className="text-xs text-[#64748B] py-4 text-center">
                    Sem classificação disponível nesta liga.
                  </p>
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display font-extrabold text-base text-[#0B1220]">
                    Jogadores em Destaque
                  </h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('jogadores')}
                    className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                  >
                    Plantéis →
                  </button>
                </div>

                {filteredPlayers.length === 0 ? (
                  <p className="text-xs text-[#64748B] py-4 text-center">
                    Nenhum jogador registado nesta liga.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {filteredPlayers.slice(0, 5).map((p) => {
                      const cl = getClub(p.clubId);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onSelectPlayer(p)}
                          className="w-full rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] p-2.5 flex items-center justify-between gap-2 text-start cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {p.photoUrl ? (
                              <img
                                src={p.photoUrl}
                                alt={p.name}
                                className="w-9 h-9 rounded-full object-cover border border-[#E5E7EB] shrink-0"
                              />
                            ) : (
                              <div className="w-9 h-9 rounded-full bg-[#F1F5F9] flex items-center justify-center shrink-0">
                                <User className="w-4 h-4 text-[#64748B]" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#111827] truncate">{p.name}</p>
                              <p className="text-[11px] text-[#5A6270] truncate">
                                {cl?.shortName || p.clubId} · {tPos(p.position)}
                              </p>
                            </div>
                          </div>
                          <span className="text-[11px] font-extrabold text-[#0B6633] tabular-nums shrink-0">
                            {p.goals}G · {p.assists}A
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: JOGOS & RESULTADOS EXCLUSIVOS DA LIGA */}
        {activeTab === 'jogos' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                Jogos & Resultados · {meta.label}
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    ['all', 'Todos'],
                    ['em_direto', 'Em Direto'],
                    ['agendado', 'Calendário'],
                    ['terminado', 'Resultados'],
                  ] as const
                ).map(([st, label]) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setMatchStatusFilter(st)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                      matchStatusFilter === st
                        ? `${meta.badgeClass} border-transparent`
                        : 'bg-white border-[#D1D5DB] text-[#374151]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {sortedMatches.length === 0 ? (
              <p className="text-xs text-[#64748B] py-10 text-center">
                Nenhum jogo encontrado nesta liga com o filtro selecionado.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {sortedMatches.map((m) => {
                  const home = getClub(m.homeClubId);
                  const away = getClub(m.awayClubId);
                  const comp = scoped.competitions.find((c) => c.id === m.competitionId);
                  const stadium = getStadium(m.stadiumId);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onSelectMatch(m)}
                      className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] bg-[#FAFBFD] hover:bg-white p-4 text-start space-y-2.5 cursor-pointer transition-all"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                        <span className="text-[#0B6633] truncate">
                          {comp?.name || meta.label} · J{m.round}
                        </span>
                        <span className="text-[#64748B] tabular-nums shrink-0">
                          {tShortDate(m.date)} · {m.time}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          {home && (
                            <ClubCrest
                              clubId={home.id}
                              logoUrl={home.logoUrl}
                              shortName={home.shortName}
                              primaryColor={home.primaryColor}
                              secondaryColor={home.secondaryColor}
                              shieldStyle={home.shieldStyle}
                              size={40}
                            />
                          )}
                          <div className="min-w-0">
                            <span className="block text-[10.5px] font-black uppercase tracking-wider text-[#0B6633]">
                              {home?.shortName || m.homeClubId}
                            </span>
                            <span className="block font-bold text-sm text-[#111827] truncate">
                              {home?.name || m.homeClubId}
                            </span>
                          </div>
                        </div>
                        <span className="px-3 py-1 rounded-lg bg-[#111827] text-white font-extrabold text-sm tabular-nums shrink-0">
                          {m.status === 'agendado' ? 'vs' : `${m.homeScore} - ${m.awayScore}`}
                        </span>
                        <div className="flex items-center gap-2 min-w-0 flex-1 justify-end">
                          <div className="min-w-0 text-right">
                            <span className="block text-[10.5px] font-black uppercase tracking-wider text-[#0B6633]">
                              {away?.shortName || m.awayClubId}
                            </span>
                            <span className="block font-bold text-sm text-[#111827] truncate">
                              {away?.name || m.awayClubId}
                            </span>
                          </div>
                          {away && (
                            <ClubCrest
                              clubId={away.id}
                              logoUrl={away.logoUrl}
                              shortName={away.shortName}
                              primaryColor={away.primaryColor}
                              secondaryColor={away.secondaryColor}
                              shieldStyle={away.shieldStyle}
                              size={40}
                            />
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {stadium?.name || 'Campo por definir'} ·{' '}
                        {stadium?.province || home?.province || stadium?.city || 'Moçambique'} · {m.status}
                      </p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: CLASSIFICAÇÕES EXCLUSIVAS DA LIGA */}
        {activeTab === 'classificacoes' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                  Classificações · {meta.label}
                </h2>
                <p className="text-xs text-[#5A6270]">
                  Apenas competições pertencentes a {meta.label}
                </p>
              </div>
              {scoped.competitions.length > 0 && (
                <select
                  aria-label="Escolher competição"
                  value={activeCompetition?.id || ''}
                  onChange={(e) => setSelectedCompId(e.target.value)}
                  className="text-xs border border-[#D1D5DB] rounded-lg px-3 py-2 bg-white font-bold text-[#111827]"
                >
                  {scoped.competitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.season})
                    </option>
                  ))}
                </select>
              )}
            </div>

            {activeCompetition && groupedStandings.length > 0 ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between flex-wrap gap-2 text-[11px]">
                  <span
                    className={`px-2.5 py-1 rounded font-bold border ${
                      activeCompetition.homologated
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-amber-50 border-amber-300 text-amber-800'
                    }`}
                  >
                    {activeCompetition.homologated
                      ? '✓ Classificação Oficial Homologada'
                      : 'Classificação Desportiva Provisória'}
                  </span>
                </div>
                {groupedStandings.map((grpBlock) => (
                  <div key={grpBlock.group.id} className="space-y-2">
                    {groupedStandings.length > 1 && (
                      <h3 className="font-display font-bold text-base text-[#0B1220]">
                        {grpBlock.group.name}
                      </h3>
                    )}
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs tabular-nums">
                        <thead>
                          <tr className="bg-[#F8FAFC] text-[#475569] border-y border-[#E5E7EB]">
                            <th className="py-2.5 px-3 text-left">#</th>
                            <th className="py-2.5 px-2 text-left">Equipa / Clube</th>
                            <th className="py-2.5 px-2 text-center">J</th>
                            <th className="py-2.5 px-2 text-center">V</th>
                            <th className="py-2.5 px-2 text-center">E</th>
                            <th className="py-2.5 px-2 text-center">D</th>
                            <th className="py-2.5 px-2 text-center">GM</th>
                            <th className="py-2.5 px-2 text-center">GS</th>
                            <th className="py-2.5 px-2 text-center">DG</th>
                            <th className="py-2.5 px-3 text-right">Pts</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {grpBlock.rows.map((row) => {
                            const cl = getClub(row.clubId);
                            const dotClass =
                              row.zoneStatus === 'campeao'
                                ? 'bg-emerald-600'
                                : row.zoneStatus === 'qualificado'
                                ? 'bg-sky-600'
                                : row.zoneStatus === 'despromocao'
                                ? 'bg-red-600'
                                : 'bg-amber-400';
                            return (
                              <tr
                                key={row.clubId}
                                onClick={() => onSelectClub(row.clubId)}
                                className="hover:bg-[#F8FAFC] cursor-pointer"
                              >
                                <td className="py-2.5 px-3 font-extrabold text-[#111827]">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className={`w-2 h-2 rounded-full ${dotClass}`} />
                                    {row.position}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2">
                                  <span className="flex items-center gap-2 font-bold text-[#111827]">
                                    {cl && (
                                      <ClubCrest
                                        clubId={cl.id}
                                        logoUrl={cl.logoUrl}
                                        shortName={cl.shortName}
                                        primaryColor={cl.primaryColor}
                                        secondaryColor={cl.secondaryColor}
                                        shieldStyle={cl.shieldStyle}
                                        size={32}
                                      />
                                    )}
                                    <span>{cl?.name || row.shortName}</span>
                                    {(row.adminLosses ?? 0) > 0 && (
                                      <span className="text-[10px] bg-red-100 text-red-700 px-1.5 py-0.5 rounded font-bold">
                                        Adm.
                                      </span>
                                    )}
                                  </span>
                                </td>
                                <td className="py-2.5 px-2 text-center">{row.played}</td>
                                <td className="py-2.5 px-2 text-center">{row.won}</td>
                                <td className="py-2.5 px-2 text-center">{row.drawn}</td>
                                <td className="py-2.5 px-2 text-center">{row.lost}</td>
                                <td className="py-2.5 px-2 text-center">{row.goalsFor}</td>
                                <td className="py-2.5 px-2 text-center">{row.goalsAgainst}</td>
                                <td className="py-2.5 px-2 text-center">{row.goalDiff}</td>
                                <td className="py-2.5 px-3 text-right font-extrabold text-[#0B6633]">
                                  {row.points}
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
            ) : (
              <p className="text-xs text-[#64748B] py-10 text-center">
                Nenhuma tabela classificativa disponível para {meta.label}.
              </p>
            )}
          </div>
        )}

        {/* TAB 4: CLUBES / EQUIPAS / ESCOLAS EXCLUSIVAS DA LIGA */}
        {activeTab === 'clubes' && (
          <div className="space-y-5">
            {league === 'escolar' && scoped.schools.length > 0 && (
              <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
                <h2 className="font-display font-extrabold text-lg text-[#0B1220] flex items-center gap-2">
                  <GraduationCap className="w-5 h-5 text-[#7C3AED]" />
                  <span>Escolas Participantes ({scoped.schools.length})</span>
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {scoped.schools.map((sc) => (
                    <div
                      key={sc.id}
                      className="rounded-xl border border-purple-200 bg-purple-50/40 p-3.5 space-y-1"
                    >
                      <p className="font-display font-bold text-sm text-[#111827]">{sc.name}</p>
                      <p className="text-[11px] font-semibold text-[#7C3AED]">
                        {sc.province} · {sc.district}
                      </p>
                      {sc.director && (
                        <p className="text-[11px] text-[#5A6270]">Director: {sc.director}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
              <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                {league === 'escolar' ? 'Equipas Escolares' : `Clubes · ${meta.label}`} (
                {scoped.clubs.length})
              </h2>

              {scoped.clubs.length === 0 ? (
                <p className="text-xs text-[#64748B] py-10 text-center">
                  Nenhum clube ou equipa registada em {meta.label}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {scoped.clubs.map((cl) => {
                    const sch = cl.schoolId ? scoped.allSchoolsMap.get(cl.schoolId) : undefined;
                    const playersCount = scoped.players.filter((p) => p.clubId === cl.id).length;
                    return (
                      <button
                        key={cl.id}
                        type="button"
                        onClick={() => onSelectClub(cl.id)}
                        className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] bg-[#FAFBFD] hover:bg-white p-4 text-start flex items-center justify-between gap-3 transition-all cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ClubCrest
                            clubId={cl.id}
                            logoUrl={cl.logoUrl}
                            shortName={cl.shortName}
                            primaryColor={cl.primaryColor}
                            secondaryColor={cl.secondaryColor}
                            shieldStyle={cl.shieldStyle}
                            size={64}
                          />
                          <div className="min-w-0">
                            <p className="font-display font-bold text-sm text-[#111827] truncate">
                              {cl.name}
                            </p>
                            <p className="text-[11px] text-[#5A6270] truncate">
                              {cl.province}
                              {cl.district ? ` · ${cl.district}` : ''}
                              {sch ? ` · ${sch.shortName}` : ''}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#E5E7EB] text-[#374151]">
                                {playersCount} jogadores
                              </span>
                              {cl.internalId && (
                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                                  {cl.internalId}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-[#94A3B8] shrink-0" />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: JOGADORES EXCLUSIVOS DA LIGA */}
        {activeTab === 'jogadores' && (
          <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                  Jogadores · {meta.label} ({filteredPlayers.length})
                </h2>
                <p className="text-xs text-[#5A6270]">
                  Fichas independentes do MOÇAMBOLA (com identificador interno e ligação opcional FIFA ID).
                </p>
              </div>
              <input
                type="text"
                value={playerQuery}
                onChange={(e) => setPlayerQuery(e.target.value)}
                placeholder="Pesquisar jogador, ID interno ou FIFA ID..."
                className="text-xs border border-[#D1D5DB] rounded-lg px-3 py-2 bg-white min-w-[230px]"
              />
            </div>

            {filteredPlayers.length === 0 ? (
              <p className="text-xs text-[#64748B] py-10 text-center">
                Nenhum jogador encontrado em {meta.label}.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {filteredPlayers.map((p) => {
                  const cl = getClub(p.clubId);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectPlayer(p)}
                      className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] bg-[#FAFBFD] hover:bg-white p-3.5 text-start flex items-center gap-3 cursor-pointer transition-all"
                    >
                      {p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={p.name}
                          className="w-14 h-14 rounded-full object-cover border-2 border-[#0B6633]/30 shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-full bg-[#E2E8F0] flex items-center justify-center shrink-0">
                          <User className="w-6 h-6 text-[#64748B]" />
                        </div>
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-display font-bold text-sm text-[#111827] truncate">
                            #{p.number} {p.name}
                          </p>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 shrink-0">
                            {tPos(p.position)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A6270] truncate">
                          {cl?.name || p.clubId} · {p.nationality} · {tStatus(p.status)}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="font-extrabold text-[#0B6633]">
                            {p.goals}G / {p.assists}A
                          </span>
                          {p.internalId && (
                            <span className="font-mono px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200">
                              {p.internalId}
                            </span>
                          )}
                          {p.fifaId && (
                            <span className="font-mono px-1.5 py-0.2 rounded bg-sky-50 text-sky-800 border border-sky-200">
                              FIFA: {p.fifaId}
                            </span>
                          )}
                          {p.registrationSource && (
                            <span className="px-1.5 py-0.2 rounded bg-gray-100 text-gray-700">
                              {SOURCE_LABELS[p.registrationSource] || p.registrationSource}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 6: NOTÍCIAS & MULTIMÉDIA EXCLUSIVAS DA LIGA */}
        {activeTab === 'noticias' && (
          <div className="space-y-5">
            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
              <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                Notícias · {meta.label} ({publishedNews.length})
              </h2>
              {publishedNews.length === 0 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">
                  Sem notícias registadas exclusivamente em {meta.label}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {publishedNews.map((art) => (
                    <button
                      key={art.id}
                      type="button"
                      onClick={() => onSelectNews(art)}
                      className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] bg-white overflow-hidden text-start flex flex-col cursor-pointer transition-all"
                    >
                      {art.imageUrl && (
                        <img
                          src={art.imageUrl}
                          alt={art.title}
                          className="w-full h-36 object-cover"
                        />
                      )}
                      <div className="p-3.5 space-y-1.5">
                        <span className="text-[10px] font-bold uppercase text-[#0B6633]">
                          {art.category} · {tShortDate(art.date)}
                        </span>
                        <h3 className="font-display font-bold text-sm text-[#111827] line-clamp-2">
                          {art.title}
                        </h3>
                        <p className="text-xs text-[#5A6270] line-clamp-2">{art.summary}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E5E7EB] p-4 sm:p-5 space-y-3">
              <h2 className="font-display font-extrabold text-xl text-[#0B1220]">
                Vídeos & Fotos · {meta.label} ({publishedMedia.length})
              </h2>
              {publishedMedia.length === 0 ? (
                <p className="text-xs text-[#64748B] py-8 text-center">
                  Sem conteúdos multimédia registados em {meta.label}.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {publishedMedia.map((med) => (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => onSelectMedia(med)}
                      className="rounded-xl border border-[#E5E7EB] hover:border-[#0B6633] bg-white overflow-hidden text-start cursor-pointer transition-all"
                    >
                      <div className="p-3.5 flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg bg-[#0B6633]/10 text-[#0B6633] flex items-center justify-center shrink-0">
                          <PlayCircle className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-[10px] font-bold uppercase text-[#5A6270]">
                            {med.type} · {med.date}
                          </p>
                          <p className="font-display font-bold text-sm text-[#111827] truncate">
                            {med.title}
                          </p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
