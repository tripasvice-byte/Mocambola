import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Database,
  FileText,
  HardDrive,
  Info,
  Layers,
  ListChecks,
  Pencil,
  Server,
  ShieldCheck,
  ShieldPlus,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId, Competition } from '../../types';
import { CURRENT_SEASON } from '../../utils/football';

export interface DashboardLicenseSummary {
  id: string;
  entityId: string;
  plan: string;
  status: 'Ativa' | 'Suspensa' | 'A Renovar';
  validUntil: string;
  annualFeeMzn: number;
  paid: boolean;
}

export interface DashboardTicketSummary {
  id: string;
  institution: string;
  subject: string;
  priority: 'Alta' | 'Média' | 'Normal';
  status: 'Aberto' | 'Em Análise' | 'Resolvido';
  createdAt: string;
}

interface ActivityFeedItem {
  id: string;
  title: string;
  at: string;
  timestampMs: number;
  kind: 'club_new' | 'club_edit' | 'calendar' | 'user' | 'backup' | 'division';
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function formatRelativeTimePt(isoOrDate: string, nowMs: number): string {
  if (!isoOrDate) return '—';
  const parsed = new Date(isoOrDate.length === 10 ? `${isoOrDate}T12:00:00Z` : isoOrDate);
  const ms = parsed.getTime();
  if (Number.isNaN(ms)) return isoOrDate;

  const diffMs = Math.max(0, nowMs - ms);
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora mesmo';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} ${diffHours === 1 ? 'hora' : 'horas'}`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    const hh = String(parsed.getHours()).padStart(2, '0');
    const mm = String(parsed.getMinutes()).padStart(2, '0');
    return `ontem, ${hh}:${mm}`;
  }
  const day = String(parsed.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${day} ${monthNames[parsed.getMonth()]}`;
}

function formatDayShortPt(date: Date): string {
  const day = String(date.getDate()).padStart(2, '0');
  const monthNames = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${day} ${monthNames[date.getMonth()]}`;
}

function getDivisionLabel(comp: Competition): string {
  if (comp.divisionTier === 'i_divisao') return '1.ª Divisão';
  if (comp.divisionTier === 'ii_divisao' || comp.category === 'ii_divisao') return '2.ª Divisão';
  if (comp.divisionTier === 'iii_divisao') return '3.ª Divisão';
  if (comp.divisionTier === 'provincial' || comp.category === 'provincial') return 'Provincial';
  if (comp.divisionTier === 'regional' || comp.category === 'regional') return 'Regional';
  if (comp.category === 'africano') return 'Continental';
  return 'Nacional';
}

function getCompetitionStatusDisplay(comp: Competition): {
  label: string;
  dotClass: string;
  textClass: string;
  bgClass: string;
} {
  if (comp.status === 'ativa') {
    return {
      label: 'Em curso',
      dotClass: 'bg-emerald-500',
      textClass: 'text-emerald-800',
      bgClass: 'bg-emerald-50 border-emerald-200',
    };
  }
  if (comp.status === 'em_desenvolvimento') {
    return {
      label: 'Inscrições',
      dotClass: 'bg-blue-500',
      textClass: 'text-blue-800',
      bgClass: 'bg-blue-50 border-blue-200',
    };
  }
  if (comp.status === 'concluida') {
    return {
      label: 'Concluída',
      dotClass: 'bg-indigo-500',
      textClass: 'text-indigo-800',
      bgClass: 'bg-indigo-50 border-indigo-200',
    };
  }
  if (comp.status === 'arquivada' || comp.status === 'desativada') {
    return {
      label: 'Arquivada',
      dotClass: 'bg-slate-400',
      textClass: 'text-slate-700',
      bgClass: 'bg-slate-100 border-slate-200',
    };
  }
  return {
    label: 'Planeada',
    dotClass: 'bg-slate-400',
    textClass: 'text-slate-700',
    bgClass: 'bg-slate-100 border-slate-200',
  };
}

export const PlatformOwnerDashboardView: React.FC<{
  licenses: DashboardLicenseSummary[];
  tickets: DashboardTicketSummary[];
  onNavigateModule: (mod: AdminModuleId, subTab?: string) => void;
}> = ({ licenses, tickets, onNavigateModule }) => {
  const { state } = useMocambola();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);

  useEffect(() => {
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  // Build real available seasons list from state
  const availableSeasons = useMemo(() => {
    const set = new Set<string>();
    set.add(CURRENT_SEASON);
    for (const c of state.competitions) {
      if (c.season) set.add(c.season);
    }
    for (const e of state.clubEnrollments || []) {
      if (e.season) set.add(e.season);
    }
    for (const s of state.archivedSeasons || []) {
      if (s) set.add(s);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [state.competitions, state.clubEnrollments, state.archivedSeasons]);

  const [selectedSeason, setSelectedSeason] = useState<string>(() =>
    availableSeasons.includes(CURRENT_SEASON) ? CURRENT_SEASON : availableSeasons[0] || CURRENT_SEASON
  );

  useEffect(() => {
    if (!availableSeasons.includes(selectedSeason) && availableSeasons.length > 0) {
      setSelectedSeason(availableSeasons[0]);
    }
  }, [availableSeasons, selectedSeason]);

  // Exclude archived/removed categories (jogos escolares / distritais) strictly
  const officialCompetitions = useMemo(
    () =>
      state.competitions.filter(
        (c) => c.category !== 'escolar' && c.category !== 'distrital'
      ),
    [state.competitions]
  );

  // Filter competitions by selected season (fallback to all official if none match season label)
  const seasonCompetitions = useMemo(() => {
    const exact = officialCompetitions.filter((c) => c.season === selectedSeason);
    const source = exact.length > 0 ? exact : officialCompetitions;
    const priority = (c: Competition) => {
      if (c.divisionTier === 'i_divisao') return 0;
      if (c.divisionTier === 'ii_divisao' || c.category === 'ii_divisao') return 1;
      if (c.shortName.toLowerCase().includes('taça') && !c.shortName.toLowerCase().includes('super')) return 2;
      if (c.shortName.toLowerCase().includes('supertaça')) return 3;
      if (c.category === 'nacional') return 4;
      if (c.category === 'provincial') return 5;
      return 6;
    };
    return [...source].sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name));
  }, [officialCompetitions, selectedSeason]);

  const featuredCompetitions = useMemo(() => seasonCompetitions.slice(0, 4), [seasonCompetitions]);

  // Strict per-division season summary metrics
  const seasonCompIds = useMemo(
    () => new Set(seasonCompetitions.map((c) => c.id)),
    [seasonCompetitions]
  );

  const seasonMatches = useMemo(
    () => state.matches.filter((m) => seasonCompIds.has(m.competitionId)),
    [state.matches, seasonCompIds]
  );

  const scheduledMatchesCount = seasonMatches.filter((m) => m.status === 'agendado').length;
  const finishedMatchesCount = seasonMatches.filter((m) => m.status === 'terminado').length;

  const activeDivisionsCount = useMemo(() => {
    const tiers = new Set<string>();
    for (const c of seasonCompetitions) {
      if (c.status === 'arquivada' || c.status === 'desativada') continue;
      if (c.divisionTier) tiers.add(c.divisionTier);
      else tiers.add(c.category);
    }
    return tiers.size;
  }, [seasonCompetitions]);

  const enrolledClubsSeasonCount = useMemo(() => {
    const enrolled = (state.clubEnrollments || []).filter((e) => e.season === selectedSeason);
    if (enrolled.length > 0) {
      return new Set(enrolled.map((e) => e.clubId)).size;
    }
    const clubIds = new Set<string>();
    for (const c of seasonCompetitions) {
      for (const id of c.clubIds || []) clubIds.add(id);
    }
    return clubIds.size || state.clubs.length;
  }, [state.clubEnrollments, selectedSeason, seasonCompetitions, state.clubs.length]);

  const firstDivClubCount = useMemo(() => {
    const c1 = seasonCompetitions.find((c) => c.divisionTier === 'i_divisao');
    return c1?.clubIds.length || 0;
  }, [seasonCompetitions]);

  const secondDivClubCount = useMemo(() => {
    const c2 = seasonCompetitions.find(
      (c) => c.divisionTier === 'ii_divisao' || c.category === 'ii_divisao'
    );
    return c2?.clubIds.length || 0;
  }, [seasonCompetitions]);

  const activeCompetitionsCount = seasonCompetitions.filter((c) => c.status === 'ativa').length;
  const activeUsersCount = state.users.filter((u) => u.status === 'ativo').length;
  const activeLicensesCount = licenses.filter((l) => l.status === 'Ativa').length;

  // Storage footprint (real bytes serialized)
  const storageKb = useMemo(() => {
    try {
      return Math.round(new Blob([JSON.stringify(state)]).size / 1024);
    } catch {
      return 0;
    }
  }, [state]);

  // Real 30-day platform activity chart built strictly from real dated events
  const activitySeries = useMemo(() => {
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const buckets: { dateKey: string; label: string; count: number }[] = [];
    const indexByDate = new Map<string, number>();

    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(todayMidnight - i * MS_PER_DAY);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      indexByDate.set(key, buckets.length);
      buckets.push({
        dateKey: key,
        label: formatDayShortPt(d),
        count: 0,
      });
    }

    const record = (raw?: string) => {
      if (!raw) return;
      const key = raw.slice(0, 10);
      const idx = indexByDate.get(key);
      if (idx !== undefined) {
        buckets[idx].count += 1;
      }
    };

    for (const log of state.auditLogs || []) record(log.createdAt);
    for (const h of state.officialClubHistory || []) record(h.at);
    for (const d of state.divisionCorrectionLog || []) record(d.timestamp);
    for (const b of state.officialClubBackups || []) record(b.at);
    for (const m of state.matches) record(m.date);
    for (const n of state.news) record(n.date);
    for (const t of state.transfers) record(t.date);

    const maxCount = Math.max(0, ...buckets.map((b) => b.count));
    const totalEvents = buckets.reduce((sum, b) => sum + b.count, 0);
    const axisMax = Math.max(4, Math.ceil(maxCount / 4) * 4);
    return { buckets, maxCount, totalEvents, axisMax };
  }, [
    state.auditLogs,
    state.officialClubHistory,
    state.divisionCorrectionLog,
    state.officialClubBackups,
    state.matches,
    state.news,
    state.transfers,
  ]);

  // Real merged recent activities list (latest 5 entries)
  const recentActivities = useMemo<ActivityFeedItem[]>(() => {
    const items: ActivityFeedItem[] = [];

    for (const h of state.officialClubHistory || []) {
      const ms = new Date(h.at).getTime();
      items.push({
        id: `hist-${h.id}`,
        title:
          h.operationType === 'registo_inicial'
            ? `Novo clube registado: ${h.clubName}`
            : `Informações do clube actualizadas: ${h.clubName}`,
        at: h.at,
        timestampMs: Number.isNaN(ms) ? 0 : ms,
        kind: h.operationType === 'registo_inicial' ? 'club_new' : 'club_edit',
      });
    }

    for (const log of state.auditLogs || []) {
      const ms = new Date(log.createdAt).getTime();
      const lower = log.action.toLowerCase();
      let kind: ActivityFeedItem['kind'] = 'user';
      if (lower.includes('calendário') || lower.includes('jogo')) kind = 'calendar';
      else if (lower.includes('backup') || lower.includes('cópia')) kind = 'backup';
      else if (lower.includes('clube')) kind = 'club_edit';
      items.push({
        id: `audit-${log.id}`,
        title: log.target ? `${log.action}: ${log.target}` : log.action,
        at: log.createdAt,
        timestampMs: Number.isNaN(ms) ? 0 : ms,
        kind,
      });
    }

    for (const corr of state.divisionCorrectionLog || []) {
      const ms = new Date(corr.timestamp).getTime();
      items.push({
        id: `div-${corr.id}`,
        title: corr.description,
        at: corr.timestamp,
        timestampMs: Number.isNaN(ms) ? 0 : ms,
        kind: 'division',
      });
    }

    for (const b of state.officialClubBackups || []) {
      const ms = new Date(b.at).getTime();
      items.push({
        id: `bak-${b.id}`,
        title: `Cópia de segurança concluída: ${b.clubName}`,
        at: b.at,
        timestampMs: Number.isNaN(ms) ? 0 : ms,
        kind: 'backup',
      });
    }

    return items.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 5);
  }, [state.officialClubHistory, state.auditLogs, state.divisionCorrectionLog, state.officialClubBackups]);

  // Real operational alerts derived from current state
  const alerts = useMemo(() => {
    const list: {
      id: string;
      text: string;
      severity: 'error' | 'warning' | 'info';
      targetMod: AdminModuleId;
      subTab?: string;
    }[] = [];

    const nowMs = Date.now();
    const expiringLicenses = licenses.filter((l) => {
      if (l.status === 'A Renovar') return true;
      const validMs = new Date(l.validUntil).getTime();
      return !Number.isNaN(validMs) && validMs - nowMs <= 30 * MS_PER_DAY;
    });
    if (expiringLicenses.length > 0) {
      list.push({
        id: 'alert-licenses',
        text: `${expiringLicenses.length} subscrição(ões) a expirar nos próximos 30 dias.`,
        severity: 'warning',
        targetMod: 'platform_subscriptions',
        subTab: 'licenses',
      });
    }

    const openTickets = tickets.filter((t) => t.status !== 'Resolvido');
    if (openTickets.length > 0) {
      list.push({
        id: 'alert-tickets',
        text: `${openTickets.length} pedido(s) de suporte pendente(s) de resolução.`,
        severity: 'error',
        targetMod: 'platform_support',
      });
    }

    const clubsWithoutLogo = state.clubs.filter((c) => !c.logoUrl);
    if (clubsWithoutLogo.length > 0) {
      list.push({
        id: 'alert-logos',
        text: `${clubsWithoutLogo.length} clube(s) sem logótipo personalizado carregado.`,
        severity: 'info',
        targetMod: 'clubs',
      });
    }

    const crossDivLogs = (state.divisionCorrectionLog || []).length;
    if (crossDivLogs > 0) {
      list.push({
        id: 'alert-divisions',
        text: `${crossDivLogs} correcção(ões) de separação entre divisões registada(s).`,
        severity: 'info',
        targetMod: 'platform_institutions',
        subTab: 'enrollments',
      });
    }

    const scheduledPendingCount = state.matches.filter((m) => m.status === 'agendado').length;
    if (list.length < 3 && scheduledPendingCount > 0) {
      list.push({
        id: 'alert-matches',
        text: `${scheduledPendingCount} jogo(s) agendado(s) à espera de homologação de resultado.`,
        severity: 'info',
        targetMod: 'matches',
      });
    }

    return list;
  }, [licenses, tickets, state.clubs, state.divisionCorrectionLog, state.matches]);

  const nowMs = Date.now();
  const backupCount = (state.officialClubBackups || []).length;

  const quickActions: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    mod: AdminModuleId;
    subTab?: string;
  }[] = [
    { label: 'Registar Clube', icon: ShieldPlus, mod: 'clubs' },
    { label: 'Gerir Competições', icon: Trophy, mod: 'competitions' },
    { label: 'Gerir Inscrições', icon: ClipboardList, mod: 'platform_institutions', subTab: 'enrollments' },
    { label: 'Adicionar Utilizador', icon: UserPlus, mod: 'platform_security', subTab: 'users' },
    { label: 'Ver Calendário', icon: CalendarDays, mod: 'calendar' },
    { label: 'Lançar Resultados', icon: ListChecks, mod: 'matches' },
    { label: 'Ver Classificação', icon: BarChart3, mod: 'standings' },
    { label: 'Gerar Relatório', icon: FileText, mod: 'platform_reports' },
  ];

  const renderActivityIcon = (kind: ActivityFeedItem['kind']) => {
    switch (kind) {
      case 'club_new':
        return <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />;
      case 'club_edit':
        return <Pencil className="w-4 h-4 text-blue-600 shrink-0" />;
      case 'calendar':
        return <CalendarDays className="w-4 h-4 text-indigo-600 shrink-0" />;
      case 'backup':
        return <Database className="w-4 h-4 text-amber-600 shrink-0" />;
      case 'division':
        return <Layers className="w-4 h-4 text-emerald-700 shrink-0" />;
      default:
        return <Users className="w-4 h-4 text-sky-600 shrink-0" />;
    }
  };

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Header Welcome + Season Selector */}
      <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="font-display font-extrabold text-2xl sm:text-[26px] tracking-tight text-[#0F172A] leading-tight">
            Bem-vindo ao Painel Administrativo da MOÇAMBOLA
          </h1>
          <p className="text-sm text-[#475569]">
            Gestão central da plataforma, competições, clubes, utilizadores e serviços.
          </p>
        </div>

        <label className="flex items-center gap-3 bg-white border border-[#CBD5E1] rounded-lg px-3.5 py-2 shrink-0 hover:border-[#1D4ED8] transition-colors">
          <CalendarDays className="w-5 h-5 text-[#1E3A8A] shrink-0" />
          <div className="flex flex-col min-w-[130px]">
            <span className="text-[11px] font-medium text-[#64748B] leading-none mb-1">
              Época Desportiva
            </span>
            <select
              aria-label="Seleccionar época desportiva"
              value={selectedSeason}
              onChange={(e) => setSelectedSeason(e.target.value)}
              className="text-sm font-bold text-[#0F172A] bg-transparent focus:outline-none cursor-pointer tabular-nums pr-2"
            >
              {availableSeasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </label>
      </section>

      {/* Row 1: 4 Real KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateModule('clubs')}
          className="text-start bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#475569]">Clubes e Equipas</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-display font-extrabold text-2xl text-[#0F172A] tabular-nums">
                {state.clubs.length}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                {firstDivClubCount} 1.ª · {secondDivClubCount} 2.ª
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('competitions')}
          className="text-start bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg bg-[#FEF3C7] text-[#D97706] flex items-center justify-center shrink-0">
            <Trophy className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#475569]">Competições</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-display font-extrabold text-2xl text-[#0F172A] tabular-nums">
                {seasonCompetitions.length}
              </span>
              <span className="text-[11px] font-medium text-[#475569] tabular-nums whitespace-nowrap">
                {activeCompetitionsCount} em curso
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('platform_security', 'users')}
          className="text-start bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#475569]">Utilizadores</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-display font-extrabold text-2xl text-[#0F172A] tabular-nums">
                {state.users.length}
              </span>
              <span className="text-[11px] font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                {activeUsersCount} activos
              </span>
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateModule('platform_subscriptions', 'licenses')}
          className="text-start bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg bg-[#EFF6FF] text-[#1D4ED8] flex items-center justify-center shrink-0">
            <CreditCard className="w-6 h-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-medium text-[#475569]">Subscrições Activas</p>
            <div className="flex items-baseline justify-between gap-2 mt-0.5">
              <span className="font-display font-extrabold text-2xl text-[#0F172A] tabular-nums">
                {activeLicensesCount}
              </span>
              <span className="text-[11px] font-medium text-[#475569] tabular-nums whitespace-nowrap">
                de {licenses.length} licenças
              </span>
            </div>
          </div>
        </button>
      </section>

      {/* Row 2: Quick Actions + Featured Competitions by Division */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <Zap className="w-4 h-4 text-[#0F172A]" />
            <h2 className="font-display font-bold text-base text-[#0F172A]">Acessos Rápidos</h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 flex-1">
            {quickActions.map((action) => {
              const Icon = action.icon;
              return (
                <button
                  key={action.label}
                  type="button"
                  onClick={() => onNavigateModule(action.mod, action.subTab)}
                  className="bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#93C5FD] rounded-lg px-2.5 py-3.5 flex flex-col items-center justify-center gap-2 text-center transition-colors cursor-pointer group"
                >
                  <Icon className="w-5 h-5 text-[#1E3A8A] group-hover:text-[#1D4ED8] shrink-0" />
                  <span className="text-[12px] font-semibold text-[#1E293B] leading-tight">
                    {action.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#0F172A]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Competições em Destaque
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('competitions')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              Ver todas <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#475569] font-semibold border-b border-[#E2E8F0]">
                  <th className="py-2.5 px-3 text-start rounded-tl-md">Competição</th>
                  <th className="py-2.5 px-3 text-start">Divisão</th>
                  <th className="py-2.5 px-3 text-end rounded-tr-md">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {featuredCompetitions.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-8 text-center text-[#64748B]">
                      Nenhuma competição registada para a época {selectedSeason}.
                    </td>
                  </tr>
                ) : (
                  featuredCompetitions.map((comp) => {
                    const st = getCompetitionStatusDisplay(comp);
                    return (
                      <tr
                        key={comp.id}
                        onClick={() => onNavigateModule('competitions')}
                        className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                      >
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Trophy
                              className={`w-4 h-4 shrink-0 ${
                                comp.divisionTier === 'i_divisao'
                                  ? 'text-red-600'
                                  : comp.divisionTier === 'ii_divisao'
                                  ? 'text-amber-500'
                                  : 'text-slate-500'
                              }`}
                            />
                            <span className="font-semibold text-[#0F172A] truncate">
                              {comp.name}
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#475569] font-medium whitespace-nowrap">
                          {getDivisionLabel(comp)}
                        </td>
                        <td className="py-3 px-3 text-end whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${st.bgClass} ${st.textClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`} />
                            {st.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Row 3: 30-Day Activity Bar Chart + Recent Activities */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-[#0F172A]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Actividade da Plataforma{' '}
                <span className="text-xs font-normal text-[#64748B]">(últimos 30 dias)</span>
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#475569] tabular-nums">
              {activitySeries.totalEvents} registo(s)
            </span>
          </div>

          <div className="relative flex-1 min-h-[205px] flex gap-2 pt-2">
            {/* Y-axis ticks */}
            <div className="flex flex-col justify-between text-[11px] text-[#64748B] tabular-nums pb-6 text-end w-8 shrink-0">
              <span>{activitySeries.axisMax}</span>
              <span>{Math.round(activitySeries.axisMax * 0.75)}</span>
              <span>{Math.round(activitySeries.axisMax * 0.5)}</span>
              <span>{Math.round(activitySeries.axisMax * 0.25)}</span>
              <span>0</span>
            </div>

            {/* Chart plot */}
            <div className="flex-1 flex flex-col min-w-0">
              <div className="relative flex-1 border-b border-[#CBD5E1] flex items-end gap-[3px]">
                {/* Horizontal gridlines */}
                {[0.25, 0.5, 0.75, 1].map((fraction) => (
                  <div
                    key={fraction}
                    className="pointer-events-none absolute inset-x-0 border-t border-[#F1F5F9]"
                    style={{ bottom: `${fraction * 100}%` }}
                  />
                ))}

                {activitySeries.buckets.map((bucket, idx) => {
                  const pct =
                    activitySeries.axisMax > 0
                      ? Math.max(bucket.count > 0 ? 6 : 0, (bucket.count / activitySeries.axisMax) * 100)
                      : 0;
                  const isHovered = hoveredBarIdx === idx;
                  return (
                    <div
                      key={bucket.dateKey}
                      className="relative flex-1 h-full flex items-end justify-center group"
                      onMouseEnter={() => setHoveredBarIdx(idx)}
                      onMouseLeave={() => setHoveredBarIdx(null)}
                    >
                      {isHovered && (
                        <div className="absolute bottom-full mb-1.5 z-10 px-2 py-1 rounded bg-[#0F172A] text-white text-[10px] font-semibold whitespace-nowrap shadow-sm tabular-nums pointer-events-none">
                          {bucket.label}: {bucket.count}
                        </div>
                      )}
                      <div
                        className={`w-full rounded-t-[2px] transition-colors ${
                          isHovered ? 'bg-[#1D4ED8]' : 'bg-[#3B82F6]'
                        }`}
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                  );
                })}
              </div>

              {/* X-axis sparse labels */}
              <div className="flex justify-between items-center text-[10px] text-[#64748B] pt-2 tabular-nums">
                {[0, 5, 10, 15, 20, 25, 29].map((i) => (
                  <span key={i}>{activitySeries.buckets[i]?.label || ''}</span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <ClipboardList className="w-4 h-4 text-[#0F172A]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Actividades Recentes
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('platform_security', 'audit')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              Ver todas <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#F1F5F9] flex-1">
            {recentActivities.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#64748B]">
                Ainda não existem actividades registadas nesta sessão.
              </div>
            ) : (
              recentActivities.map((item) => (
                <div
                  key={item.id}
                  className="py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {renderActivityIcon(item.kind)}
                    <span className="text-[#1E293B] font-medium truncate">{item.title}</span>
                  </div>
                  <span className="text-[11px] text-[#64748B] whitespace-nowrap tabular-nums shrink-0">
                    {formatRelativeTimePt(item.at, nowMs)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Row 4: Service Status + Alerts + Season Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Service Status */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5">
          <div className="flex items-center gap-2 mb-3">
            <Server className="w-4 h-4 text-[#0F172A]" />
            <h2 className="font-display font-bold text-base text-[#0F172A]">Estado dos Serviços</h2>
          </div>

          <div className="divide-y divide-[#F1F5F9] text-xs">
            {[
              {
                label: 'Plataforma Web',
                icon: ShieldCheck,
                statusText: isOnline ? 'Online' : 'Offline',
                ok: isOnline,
              },
              {
                label: 'Base de Dados',
                icon: Database,
                statusText: isOnline ? 'Online' : 'Local',
                ok: isOnline,
              },
              {
                label: 'Armazenamento (Ficheiros)',
                icon: HardDrive,
                statusText: `${storageKb} KB`,
                ok: true,
              },
              {
                label: 'Cópias de Segurança',
                icon: Database,
                statusText: backupCount > 0 ? `Activa (${backupCount})` : 'Local',
                ok: true,
              },
            ].map((srv) => {
              const Icon = srv.icon;
              return (
                <div key={srv.label} className="py-2.5 flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[#1E293B] font-medium">
                    <Icon className="w-3.5 h-3.5 text-[#475569] shrink-0" />
                    {srv.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 text-[11px] font-semibold whitespace-nowrap ${
                      srv.ok ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    <span
                      className={`w-2 h-2 rounded-full ${
                        srv.ok ? 'bg-emerald-500' : 'bg-amber-500'
                      }`}
                    />
                    {srv.statusText}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Alerts & Notifications */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#0F172A]" />
              <h2 className="font-display font-bold text-base text-[#0F172A]">
                Alertas e Notificações
              </h2>
              {alerts.length > 0 && (
                <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                  {alerts.length}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onNavigateModule('platform_security', 'audit')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline cursor-pointer whitespace-nowrap"
            >
              Ver todas <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#F1F5F9] text-xs flex-1">
            {alerts.length === 0 ? (
              <div className="py-6 text-center text-[#64748B]">
                Sem alertas pendentes no momento.
              </div>
            ) : (
              alerts.slice(0, 3).map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => onNavigateModule(alert.targetMod, alert.subTab)}
                  className="w-full py-2.5 flex items-start gap-2.5 text-start hover:bg-[#F8FAFC] rounded px-1 -mx-1 transition-colors cursor-pointer"
                >
                  {alert.severity === 'error' ? (
                    <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" />
                  ) : alert.severity === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-[#D97706] shrink-0 mt-0.5" />
                  ) : (
                    <Info className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" />
                  )}
                  <span className="text-[#1E293B] font-medium leading-snug">{alert.text}</span>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Season Summary */}
        <div className="lg:col-span-4 bg-white border border-[#E2E8F0] rounded-xl p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="w-4 h-4 text-[#0F172A]" />
            <h2 className="font-display font-bold text-base text-[#0F172A] tabular-nums">
              Resumo da Época {selectedSeason}
            </h2>
          </div>

          <div className="grid grid-cols-4 divide-x divide-[#F1F5F9] flex-1 items-center text-center">
            <div className="px-1.5">
              <p className="text-[11px] font-medium text-[#475569] leading-tight min-h-[28px] flex items-center justify-center">
                Divisões activas
              </p>
              <p className="font-display font-extrabold text-2xl text-[#1D4ED8] mt-1 tabular-nums">
                {activeDivisionsCount}
              </p>
            </div>
            <div className="px-1.5">
              <p className="text-[11px] font-medium text-[#475569] leading-tight min-h-[28px] flex items-center justify-center">
                Clubes inscritos
              </p>
              <p className="font-display font-extrabold text-2xl text-[#16A34A] mt-1 tabular-nums">
                {enrolledClubsSeasonCount}
              </p>
            </div>
            <div className="px-1.5">
              <p className="text-[11px] font-medium text-[#475569] leading-tight min-h-[28px] flex items-center justify-center">
                Jogos agendados
              </p>
              <p className="font-display font-extrabold text-2xl text-[#7E22CE] mt-1 tabular-nums">
                {scheduledMatchesCount}
              </p>
            </div>
            <div className="px-1.5">
              <p className="text-[11px] font-medium text-[#475569] leading-tight min-h-[28px] flex items-center justify-center">
                Jogos realizados
              </p>
              <p className="font-display font-extrabold text-2xl text-[#0284C7] mt-1 tabular-nums">
                {finishedMatchesCount}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
