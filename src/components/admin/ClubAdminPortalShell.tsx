import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileText,
  FolderOpen,
  History,
  Home,
  Image as ImageIcon,
  LogOut,
  MapPin,
  Menu,
  Newspaper,
  Pencil,
  Plus,
  Settings,
  Shield,
  Trophy,
  Upload,
  UserCheck,
  UserCircle2,
  Users,
  Video,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { CURRENT_SEASON, uid } from '../../utils/football';
import { Match } from '../../types';
import { BrandMark } from '../shared/BrandMark';
import { ClubCrest } from '../shared/ClubCrest';
import { ClubMediaHubModule } from './ClubMediaHubModule';
import {
  ClubAdminLocalStore,
  ClubAdminTab,
  ClubAuditEntry,
  ClubTaskItem,
  formatDatePt,
  formatRelativeTimePt,
  getDivisionLabel,
  loadClubAdminStore,
  saveClubAdminStore,
} from './clubAdminStorage';
import {
  CLUB_AUDIT_ICONS,
  ClubCompetitionsView,
  ClubDocumentsView,
  ClubMatchesView,
  ClubProfileView,
  ClubReportsView,
  ClubSettingsView,
  ClubSquadView,
  ClubStadiumView,
  ClubUsersView,
  MatchDetailsModal,
  MatchPrepModal,
} from './ClubAdminSubViews';

interface NavEntry {
  id: ClubAdminTab;
  label: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_ITEMS: NavEntry[] = [
  { id: 'dashboard', label: 'Painel Principal', icon: Home },
  { id: 'profile', label: 'Registo e Dados do Clube', icon: FileText },
  { id: 'squad', label: 'Equipas e Plantéis', icon: Users },
  { id: 'competitions', label: 'Competições e Inscrições', icon: Trophy },
  { id: 'matches', label: 'Jogos e Resultados', icon: CalendarDays },
  { id: 'news', label: 'Notícias e Comunicação', icon: Newspaper },
  { id: 'media', label: 'Imagens e Vídeos', icon: ImageIcon },
  { id: 'documents', label: 'Documentos e Licenças', icon: FolderOpen },
  { id: 'stadium', label: 'Estádio e Infra-estruturas', icon: Building2 },
  { id: 'users', label: 'Gestão de Utilizadores', icon: UserCheck },
  { id: 'reports', label: 'Relatórios do Clube', icon: BarChart3 },
  { id: 'settings', label: 'Configurações do Clube', icon: Settings },
];

export const ClubAdminPortalShell: React.FC<{
  onExitAdmin: () => void;
  onOpenPublicClub?: (clubId: string) => void;
}> = ({ onExitAdmin, onOpenPublicClub }) => {
  const { state, activeUser, getClub } = useMocambola();
  const lockedClubId = activeUser.clubId || '';
  const club = lockedClubId ? getClub(lockedClubId) : undefined;

  const [activeTab, setActiveTab] = useState<ClubAdminTab>('dashboard');
  const [squadSub, setSquadSub] = useState<'players' | 'coaches'>('players');
  const [squadAutoNew, setSquadAutoNew] = useState(false);
  const [mediaInitialTab, setMediaInitialTab] = useState<'news' | 'images' | 'videos'>('news');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [prepMatch, setPrepMatch] = useState<Match | null>(null);
  const [detailMatch, setDetailMatch] = useState<Match | null>(null);
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);

  const [store, setStore] = useState<ClubAdminLocalStore>(() => loadClubAdminStore());
  const headerRef = useRef<HTMLDivElement | null>(null);

  const availableSeasons = useMemo(() => {
    const s = new Set<string>([CURRENT_SEASON]);
    state.competitions.forEach((c) => {
      if (c.season) s.add(c.season);
    });
    return Array.from(s).sort((a, b) => b.localeCompare(a));
  }, [state.competitions]);

  const [selectedSeason, setSelectedSeason] = useState<string>(() => availableSeasons[0] || CURRENT_SEASON);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setAccountOpen(false);
      }
      setQuickOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const notify = (msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    window.setTimeout(() => setToast(null), 3500);
  };

  const updateStore = (updater: (prev: ClubAdminLocalStore) => ClubAdminLocalStore) => {
    setStore((prev) => {
      const next = updater(prev);
      saveClubAdminStore(next);
      return next;
    });
  };

  const logAudit = (kind: ClubAuditEntry['kind'], action: string, target: string) => {
    if (!club) return;
    const entry: ClubAuditEntry = {
      id: uid('caud'),
      clubId: club.id,
      kind,
      action,
      target,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      at: new Date().toISOString(),
    };
    updateStore((prev) => ({
      ...prev,
      audit: [entry, ...prev.audit].slice(0, 120),
    }));
  };

  // Club-scoped datasets (strictly isolated to activeUser.clubId)
  const clubPlayers = useMemo(
    () => (club ? state.players.filter((p) => p.clubId === club.id) : []),
    [state.players, club]
  );

  const clubCoaches = useMemo(
    () => (club ? state.coaches.filter((c) => c.clubId === club.id) : []),
    [state.coaches, club]
  );

  const clubMatches = useMemo(() => {
    if (!club) return [];
    const compIdsInSeason = new Set(
      state.competitions.filter((c) => c.season === selectedSeason).map((c) => c.id)
    );
    return state.matches.filter(
      (m) =>
        (m.homeClubId === club.id || m.awayClubId === club.id) &&
        (compIdsInSeason.size === 0 || compIdsInSeason.has(m.competitionId))
    );
  }, [state.matches, state.competitions, club, selectedSeason]);

  const clubCompetitions = useMemo(() => {
    if (!club) return [];
    const compIdsFromMatches = new Set(clubMatches.map((m) => m.competitionId));
    return state.competitions.filter((c) => {
      if (c.season !== selectedSeason) return false;
      const inMatch = compIdsFromMatches.has(c.id);
      const inTeamIds = Array.isArray(c.clubIds) && c.clubIds.includes(club.id);
      return inMatch || inTeamIds;
    });
  }, [state.competitions, clubMatches, club, selectedSeason]);

  const clubNews = useMemo(
    () => (club ? state.news.filter((n) => n.clubId === club.id) : []),
    [state.news, club]
  );

  const clubMedia = useMemo(
    () => (club ? state.media.filter((m) => m.clubId === club.id) : []),
    [state.media, club]
  );

  const clubUsers = useMemo(
    () => (club ? state.users.filter((u) => u.clubId === club.id) : []),
    [state.users, club]
  );

  const clubStadium = useMemo(
    () => (club ? state.stadiums.find((s) => s.id === club.stadiumId) : undefined),
    [state.stadiums, club]
  );

  const nextMatch = useMemo(() => {
    const upcoming = clubMatches
      .filter((m) => m.status !== 'terminado')
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
    return upcoming[0] || null;
  }, [clubMatches]);

  // Seed default club tasks once from real pending conditions
  const clubTasks = useMemo<ClubTaskItem[]>(() => {
    if (!club) return [];
    const stored = store.tasks.filter((t) => t.clubId === club.id);
    if (stored.length > 0) return stored;
    const defaults: ClubTaskItem[] = [];
    if (!club.logoUrl) {
      defaults.push({
        id: `task-logo-${club.id}`,
        clubId: club.id,
        title: 'Carregar logótipo oficial do clube',
        dueLabel: 'Hoje',
        urgency: 'hoje',
        done: false,
        targetTab: 'profile',
      });
    }
    if (nextMatch) {
      defaults.push({
        id: `task-prep-${nextMatch.id}`,
        clubId: club.id,
        title: `Preparar convocatória (${nextMatch.roundLabel || `Jornada ${nextMatch.round}`})`,
        dueLabel: `Até ${nextMatch.date.slice(8, 10)}/${nextMatch.date.slice(5, 7)}`,
        urgency: 'normal',
        done: Boolean(store.matchPreps[nextMatch.id]?.ready),
        targetTab: 'matches',
      });
    }
    defaults.push(
      {
        id: `task-docs-${club.id}`,
        clubId: club.id,
        title: 'Validar licenças e documentos dos atletas',
        dueLabel: 'Pendente',
        urgency: 'pendente',
        done: store.documents.some((d) => d.clubId === club.id),
        targetTab: 'documents',
      },
      {
        id: `task-news-${club.id}`,
        clubId: club.id,
        title: 'Publicar notícia ou comunicado da jornada',
        dueLabel: 'Pendente',
        urgency: 'pendente',
        done: clubNews.some((n) => n.status === 'publicado'),
        targetTab: 'news',
      }
    );
    return defaults;
  }, [club, store.tasks, store.matchPreps, store.documents, nextMatch, clubNews]);

  const toggleTask = (task: ClubTaskItem) => {
    if (!club) return;
    updateStore((prev) => {
      const existingForClub = prev.tasks.filter((t) => t.clubId === club.id);
      const base = existingForClub.length > 0 ? prev.tasks : [...prev.tasks, ...clubTasks];
      return {
        ...prev,
        tasks: base.map((t) => (t.id === task.id ? { ...t, done: !t.done } : t)),
      };
    });
    logAudit('config', task.done ? 'Tarefa reaberta' : 'Tarefa concluída', task.title);
  };

  const pendingTasksCount = clubTasks.filter((t) => !t.done).length;

  const clubAudit = useMemo(() => {
    if (!club) return [];
    return store.audit.filter((a) => a.clubId === club.id);
  }, [store.audit, club]);

  // Combine audit log with real recent news/media entries if audit is empty
  const recentActivities = useMemo<ClubAuditEntry[]>(() => {
    if (clubAudit.length > 0) return clubAudit;
    if (!club) return [];
    const fallback: ClubAuditEntry[] = [];
    clubNews.slice(0, 2).forEach((n) => {
      fallback.push({
        id: `n-${n.id}`,
        clubId: club.id,
        kind: 'noticia',
        action: n.status === 'publicado' ? 'Notícia publicada' : 'Notícia registada',
        target: n.title,
        actorName: n.author,
        actorRole: 'Comunicação',
        at: n.date,
      });
    });
    clubMedia.slice(0, 2).forEach((m) => {
      fallback.push({
        id: `m-${m.id}`,
        clubId: club.id,
        kind: 'imagem',
        action: m.type === 'video' ? 'Vídeo adicionado' : 'Imagem publicada na galeria',
        target: m.title,
        actorName: m.author || activeUser.name,
        actorRole: 'Multimédia',
        at: m.date,
      });
    });
    return fallback;
  }, [clubAudit, club, clubNews, clubMedia, activeUser.name]);

  // Role breakdown chips matching wireframe
  const roleCounts = useMemo(() => {
    const adminCount = clubUsers.filter((u) => u.role === 'Administrador do Clube').length;
    const teamCount = clubUsers.filter((u) => u.role === 'Treinador' || u.role === 'TI do Clube').length;
    const commsCount = clubUsers.filter(
      (u) => u.role === 'Editor do Clube' || u.role === 'Gestor de Multimédia' || u.role === 'Jornalista'
    ).length;
    const otherCount = Math.max(0, clubUsers.length - adminCount - teamCount - commsCount);
    return { adminCount, teamCount, commsCount, otherCount };
  }, [clubUsers]);

  if (!club) {
    return (
      <div className="flex-1 bg-[#F4F7FB] p-8 flex items-center justify-center">
        <div className="bg-white border border-slate-200 rounded-xl p-8 max-w-md text-center shadow-sm space-y-3">
          <Shield className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="font-display font-bold text-lg text-[#0B1F3A]">Clube não associado</h2>
          <p className="text-xs text-slate-600">
            Esta conta de Administrador do Clube ainda não tem um clube associado. Contacte a administração da plataforma MOÇAMBOLA.
          </p>
          <button
            type="button"
            onClick={onExitAdmin}
            className="px-4 py-2 text-xs font-bold bg-[#0B2347] text-white rounded-lg cursor-pointer"
          >
            Voltar ao Portal
          </button>
        </div>
      </div>
    );
  }

  const publishedNewsCount = clubNews.filter((n) => n.status === 'publicado').length;
  const galleryImagesCount = clubMedia.filter((m) => m.type === 'foto' || m.type === 'destaque').length;

  const openQuickNav = (tab: ClubAdminTab, opts?: { squad?: 'players' | 'coaches'; autoNew?: boolean; media?: 'news' | 'images' | 'videos' }) => {
    if (opts?.squad) setSquadSub(opts.squad);
    if (opts?.autoNew) setSquadAutoNew(true);
    if (opts?.media) setMediaInitialTab(opts.media);
    setActiveTab(tab);
    setSidebarOpen(false);
    setQuickOpen(false);
  };

  const baseProps = {
    club,
    selectedSeason,
    clubPlayers,
    clubCoaches,
    clubMatches,
    clubCompetitions,
    clubUsers,
    store,
    updateStore,
    logAudit,
    notify,
  };

  return (
    <div className="relative flex-1 min-h-0 bg-[#F4F7FB] text-[#0B1F3A] flex">
      {/* Toast feedback */}
      {toast && (
        <div
          className={`fixed bottom-5 end-5 z-[60] px-4 py-2.5 rounded-lg text-xs font-semibold shadow-lg border ${
            toast.tone === 'err'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-[#071A36] text-white border-sky-700'
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Navy Sidebar (matching wireframe) */}
      <aside
        className={`fixed inset-y-0 start-0 z-50 w-[268px] bg-gradient-to-b from-[#071A36] via-[#092145] to-[#041024] text-white flex flex-col border-e border-[#1E3A8A]/35 transition-transform lg:sticky lg:top-[94px] lg:z-20 lg:self-start lg:h-[calc(100vh-94px)] lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={34} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-[15px] tracking-tight leading-none">MOÇAMBOLA</p>
              <p className="text-[9.5px] font-medium text-sky-200/80 mt-1 truncate uppercase tracking-wider">
                Plataforma do Futebol Moçambicano
              </p>
            </div>
          </div>
          <button type="button" onClick={() => setSidebarOpen(false)} className="lg:hidden p-1 text-white/70 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Locked Club Identity Block */}
        <div className="px-4 py-4 border-b border-white/10 shrink-0 space-y-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-1 rounded-lg bg-white/10 border border-white/15 shrink-0">
              <ClubCrest
                clubId={club.id}
                logoUrl={club.logoUrl}
                shortName={club.shortName}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                shieldStyle={club.shieldStyle}
                size={40}
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-white truncate leading-snug">{club.name}</p>
              <p className="text-[11px] text-sky-200/85 truncate">Administrador do Clube</p>
              <p className="text-[10.5px] text-emerald-300 font-semibold flex items-center gap-1.5 mt-0.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Clube Activo
              </p>
            </div>
          </div>

          {onOpenPublicClub && (
            <button
              type="button"
              onClick={() => onOpenPublicClub(club.id)}
              className="w-full px-3 py-1.5 rounded-lg border border-white/25 bg-white/5 hover:bg-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>Ver Página Pública</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* 12 Wireframe Nav Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-0.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === 'news') setMediaInitialTab('news');
                  if (item.id === 'media') setMediaInitialTab('images');
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full px-3 py-2.5 rounded-lg text-[12.5px] flex items-center justify-between gap-2 text-start transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1D6FEB] text-white font-bold shadow-sm'
                    : 'text-slate-200 hover:bg-white/8 hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">{item.label}</span>
                </span>
                {!active && <ChevronRight className="w-3.5 h-3.5 opacity-45 shrink-0" />}
              </button>
            );
          })}
        </nav>

        {/* Bottom Exit */}
        <div className="p-3 border-t border-white/10 shrink-0">
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full px-3 py-2 rounded-lg text-xs font-semibold text-sky-100 hover:bg-white/10 flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sair para o Portal Público</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Navy Header Bar */}
        <header
          ref={headerRef}
          className="h-14 bg-[#0B2347] text-white border-b border-[#1E3A8A]/40 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-[94px] z-30"
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 rounded-md hover:bg-white/10 cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Shield className="w-4 h-4 text-sky-300 shrink-0 hidden sm:block" />
            <h1 className="font-display font-bold text-sm sm:text-base truncate">
              Área do Clube – Administrador
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Season Selector */}
            <label className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-xs">
              <span className="text-sky-200 font-medium">Época:</span>
              <select
                value={selectedSeason}
                onChange={(e) => setSelectedSeason(e.target.value)}
                className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
              >
                {availableSeasons.map((s) => (
                  <option key={s} value={s} className="text-slate-900">
                    {s}
                  </option>
                ))}
              </select>
            </label>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setAccountOpen(false);
                }}
                className="relative p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Notificações"
              >
                <Bell className="w-4 h-4" />
                {pendingTasksCount > 0 && (
                  <span className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-red-500 text-[10px] font-bold flex items-center justify-center">
                    {pendingTasksCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute end-0 mt-2 w-72 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-xl overflow-hidden z-40">
                  <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 text-xs font-bold text-[#0B1F3A]">
                    Alertas e Tarefas Pendentes ({pendingTasksCount})
                  </div>
                  <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto">
                    {clubTasks.filter((t) => !t.done).length === 0 ? (
                      <p className="p-4 text-xs text-slate-500 text-center">Sem tarefas pendentes.</p>
                    ) : (
                      clubTasks
                        .filter((t) => !t.done)
                        .map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(t.targetTab);
                              setNotifOpen(false);
                            }}
                            className="w-full px-3.5 py-2.5 text-start hover:bg-slate-50 text-xs cursor-pointer"
                          >
                            <p className="font-semibold text-slate-900">{t.title}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{t.dueLabel}</p>
                          </button>
                        ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/10 text-xs cursor-pointer"
              >
                <UserCircle2 className="w-6 h-6 text-sky-200" />
                <span className="hidden md:inline font-semibold max-w-[160px] truncate">{activeUser.name}</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>
              {accountOpen && (
                <div className="absolute end-0 mt-2 w-56 bg-white text-slate-800 rounded-xl border border-slate-200 shadow-xl overflow-hidden z-40">
                  <div className="px-3.5 py-2.5 border-b border-slate-100">
                    <p className="text-xs font-bold text-[#0B1F3A] truncate">{activeUser.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{activeUser.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('settings');
                      setAccountOpen(false);
                    }}
                    className="w-full px-3.5 py-2 text-start text-xs hover:bg-slate-50 cursor-pointer"
                  >
                    Configurações e Histórico
                  </button>
                  <button
                    type="button"
                    onClick={onExitAdmin}
                    className="w-full px-3.5 py-2 text-start text-xs text-red-600 hover:bg-red-50 border-t border-slate-100 cursor-pointer"
                  >
                    Sair para o Portal
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1380px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Top Title + CTAs */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="font-display font-extrabold text-2xl text-[#0B1F3A] tracking-tight">
                    Painel do Clube
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Gestão completa do clube, equipas, competições, conteúdo e documentação.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openQuickNav('squad', { squad: 'players', autoNew: true })}
                    className="px-3.5 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1557C0] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Registar Atleta
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickNav('news', { media: 'news' })}
                    className="px-3.5 py-2 rounded-lg bg-[#6D4AFF] hover:bg-[#5A38EA] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nova Notícia
                  </button>
                  <button
                    type="button"
                    onClick={() => openQuickNav('media', { media: 'images' })}
                    className="px-3.5 py-2 rounded-lg bg-[#138A36] hover:bg-[#0F702B] text-white text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Carregar Imagem
                  </button>
                  <div className="relative" onMouseDown={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => setQuickOpen((o) => !o)}
                      className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0B1F3A] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      Ações Rápidas
                      <ChevronDown className="w-3.5 h-3.5" />
                    </button>
                    {quickOpen && (
                      <div className="absolute end-0 mt-1.5 w-48 bg-white rounded-xl border border-slate-200 shadow-xl py-1 z-30 text-xs">
                        <button type="button" onClick={() => openQuickNav('profile')} className="w-full px-3.5 py-2 text-start hover:bg-slate-50 cursor-pointer">
                          Editar Dados e Logótipo
                        </button>
                        <button type="button" onClick={() => openQuickNav('squad', { squad: 'coaches', autoNew: true })} className="w-full px-3.5 py-2 text-start hover:bg-slate-50 cursor-pointer">
                          Registar Técnico
                        </button>
                        <button type="button" onClick={() => openQuickNav('documents')} className="w-full px-3.5 py-2 text-start hover:bg-slate-50 cursor-pointer">
                          Carregar Documento
                        </button>
                        <button type="button" onClick={() => openQuickNav('reports')} className="w-full px-3.5 py-2 text-start hover:bg-slate-50 cursor-pointer">
                          Exportar Relatórios CSV
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 5 Soft-Tinted KPI Cards (exact wireframe palette) */}
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
                {[
                  {
                    label: 'Atletas Registados',
                    value: clubPlayers.length,
                    sub: `${clubPlayers.filter((p) => p.status === 'ativo').length} activos`,
                    bg: 'bg-[#EEF5FF] border-[#D6E6FF]',
                    iconBg: 'text-[#1D6FEB]',
                    icon: Users,
                    onClick: () => openQuickNav('squad', { squad: 'players' }),
                  },
                  {
                    label: 'Equipa Técnica',
                    value: clubCoaches.length,
                    sub: 'Registados',
                    bg: 'bg-[#F5F0FF] border-[#E4D9FF]',
                    iconBg: 'text-[#7C3AED]',
                    icon: ClipboardCheck,
                    onClick: () => openQuickNav('squad', { squad: 'coaches' }),
                  },
                  {
                    label: 'Competições Inscritas',
                    value: clubCompetitions.length,
                    sub: `Época ${selectedSeason}`,
                    bg: 'bg-[#FFF7E6] border-[#FDE6B8]',
                    iconBg: 'text-[#D97706]',
                    icon: Trophy,
                    onClick: () => openQuickNav('competitions'),
                  },
                  {
                    label: 'Notícias Publicadas',
                    value: publishedNewsCount,
                    sub: `${clubNews.length} no total`,
                    bg: 'bg-[#ECFDF3] border-[#C6F6D9]',
                    iconBg: 'text-[#15803D]',
                    icon: Newspaper,
                    onClick: () => openQuickNav('news', { media: 'news' }),
                  },
                  {
                    label: 'Imagens na Galeria',
                    value: galleryImagesCount,
                    sub: `${clubMedia.filter((m) => m.type === 'video').length} vídeos`,
                    bg: 'bg-[#FDF2F8] border-[#FBCFE8]',
                    iconBg: 'text-[#DB2777]',
                    icon: ImageIcon,
                    onClick: () => openQuickNav('media', { media: 'images' }),
                  },
                ].map((kpi) => {
                  const Icon = kpi.icon;
                  return (
                    <button
                      key={kpi.label}
                      type="button"
                      onClick={kpi.onClick}
                      className={`border ${kpi.bg} rounded-xl p-4 text-start flex items-center gap-3.5 hover:shadow-sm transition-shadow cursor-pointer`}
                    >
                      <div className="shrink-0">
                        <Icon className={`w-7 h-7 ${kpi.iconBg}`} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11.5px] font-semibold text-slate-600 truncate">{kpi.label}</p>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <span className="font-display font-extrabold text-2xl text-[#0B1F3A] tabular-nums leading-none">
                            {kpi.value}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500 truncate">{kpi.sub}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Main 2-Column Wireframe Grid */}
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
                {/* LEFT COLUMN (8 cols) */}
                <div className="xl:col-span-8 space-y-5">
                  {/* Meus Jogos (Próximos) */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A] flex items-center gap-2">
                        <CalendarDays className="w-4 h-4 text-[#0B2347]" />
                        Meus Jogos (Próximos)
                      </h3>
                      <button
                        type="button"
                        onClick={() => openQuickNav('matches')}
                        className="text-xs font-bold text-[#1D6FEB] hover:underline cursor-pointer"
                      >
                        Ver Calendário →
                      </button>
                    </div>

                    {nextMatch ? (() => {
                      const home = getClub(nextMatch.homeClubId);
                      const away = getClub(nextMatch.awayClubId);
                      const comp = state.competitions.find((c) => c.id === nextMatch.competitionId);
                      const st = state.stadiums.find((s) => s.id === (nextMatch.stadiumId || home?.stadiumId));
                      return (
                        <div className="border border-slate-200 rounded-xl overflow-hidden">
                          <div className="px-4 py-2 bg-[#EBF3FF] text-center text-xs font-bold text-[#1D4ED8]">
                            {comp?.name || 'Moçambola'} – {getDivisionLabel(comp?.divisionTier, comp?.category)} |{' '}
                            {nextMatch.roundLabel || `Jornada ${nextMatch.round}`}
                          </div>
                          <div className="p-5 flex flex-col sm:flex-row items-center justify-around gap-5">
                            <div className="flex flex-col items-center gap-2 w-36 text-center">
                              <ClubCrest
                                clubId={home?.id}
                                logoUrl={home?.logoUrl}
                                shortName={home?.shortName || 'CLB'}
                                primaryColor={home?.primaryColor || '#0D47A1'}
                                secondaryColor={home?.secondaryColor || '#fff'}
                                shieldStyle={home?.shieldStyle || 'classic'}
                                size={56}
                              />
                              <p className="text-xs font-extrabold text-[#0B1F3A] leading-tight">
                                {home?.name || nextMatch.homeClubId}
                              </p>
                            </div>

                            <div className="bg-slate-50 border border-slate-200 rounded-lg px-5 py-3 text-center space-y-1">
                              <p className="text-xs font-bold text-[#0B1F3A] flex items-center justify-center gap-1.5">
                                <CalendarDays className="w-3.5 h-3.5 text-[#1D6FEB]" />
                                {formatDatePt(nextMatch.date)}
                              </p>
                              <p className="text-sm font-extrabold text-[#0B1F3A] flex items-center justify-center gap-1.5 tabular-nums">
                                <Clock className="w-3.5 h-3.5 text-slate-500" />
                                {nextMatch.time}
                              </p>
                            </div>

                            <div className="flex flex-col items-center gap-2 w-36 text-center">
                              <ClubCrest
                                clubId={away?.id}
                                logoUrl={away?.logoUrl}
                                shortName={away?.shortName || 'CLB'}
                                primaryColor={away?.primaryColor || '#0D47A1'}
                                secondaryColor={away?.secondaryColor || '#fff'}
                                shieldStyle={away?.shieldStyle || 'classic'}
                                size={56}
                              />
                              <p className="text-xs font-extrabold text-[#0B1F3A] leading-tight">
                                {away?.name || nextMatch.awayClubId}
                              </p>
                            </div>
                          </div>
                          <p className="text-center text-xs text-slate-600 pb-3.5 flex items-center justify-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            {st ? `${st.name} – ${st.city}` : 'Estádio por confirmar'}
                          </p>
                          <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-center gap-3">
                            <button
                              type="button"
                              onClick={() => setDetailMatch(nextMatch)}
                              className="px-5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-[#0B1F3A] cursor-pointer"
                            >
                              Ver Detalhes
                            </button>
                            <button
                              type="button"
                              onClick={() => setPrepMatch(nextMatch)}
                              className="px-5 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1557C0] text-xs font-bold text-white flex items-center gap-1.5 cursor-pointer"
                            >
                              <ClipboardCheck className="w-3.5 h-3.5" />
                              Preparar Jogo
                            </button>
                          </div>
                        </div>
                      );
                    })() : (
                      <div className="p-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-xl">
                        Nenhum próximo jogo agendado para {club.name} na época {selectedSeason}.
                      </div>
                    )}
                  </section>

                  {/* Gestão Rápida (8 Tiles) */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 shadow-xs">
                    <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A]">Gestão Rápida</h3>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        { label: 'Dados do Clube', desc: 'Editar registo, contactos, logótipo e cores', icon: Building2, color: 'text-[#1D6FEB]', onClick: () => openQuickNav('profile') },
                        { label: 'Plantel', desc: 'Gerir atletas, camisolas e estado desportivo', icon: Users, color: 'text-[#2563EB]', onClick: () => openQuickNav('squad', { squad: 'players' }) },
                        { label: 'Equipa Técnica', desc: 'Registar e gerir treinador, adjuntos e staff', icon: UserCheck, color: 'text-[#0D9488]', onClick: () => openQuickNav('squad', { squad: 'coaches' }) },
                        { label: 'Competições', desc: 'Inscrições, divisões e acompanhamento', icon: Trophy, color: 'text-[#D97706]', onClick: () => openQuickNav('competitions') },
                        { label: 'Notícias', desc: 'Criar, editar e publicar notícias do clube', icon: Newspaper, color: 'text-[#1D6FEB]', onClick: () => openQuickNav('news', { media: 'news' }) },
                        { label: 'Galeria', desc: 'Carregar e organizar imagens e álbuns', icon: ImageIcon, color: 'text-[#2563EB]', onClick: () => openQuickNav('media', { media: 'images' }) },
                        { label: 'Vídeos', desc: 'Adicionar e gerir vídeos do clube', icon: Video, color: 'text-[#4F46E5]', onClick: () => openQuickNav('media', { media: 'videos' }) },
                        { label: 'Documentos', desc: 'Licenças, declarações e ficheiros oficiais', icon: FolderOpen, color: 'text-[#0284C7]', onClick: () => openQuickNav('documents') },
                      ].map((tile) => {
                        const Icon = tile.icon;
                        return (
                          <button
                            key={tile.label}
                            type="button"
                            onClick={tile.onClick}
                            className="border border-slate-200 hover:border-[#1D6FEB] hover:bg-blue-50/40 rounded-xl p-3.5 text-center flex flex-col items-center gap-1.5 transition-colors cursor-pointer"
                          >
                            <Icon className={`w-6 h-6 ${tile.color}`} />
                            <p className="text-xs font-extrabold text-[#0B1F3A]">{tile.label}</p>
                            <p className="text-[10.5px] text-slate-500 leading-snug">{tile.desc}</p>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Últimas Actividades do Clube */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A] flex items-center gap-2">
                        <History className="w-4 h-4 text-[#0B2347]" />
                        Últimas Actividades do Clube
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAuditModalOpen(true)}
                        className="text-xs font-bold text-[#1D6FEB] hover:underline cursor-pointer"
                      >
                        Ver todas →
                      </button>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {recentActivities.length === 0 ? (
                        <p className="py-5 text-center text-xs text-slate-500">
                          As alterações administrativas efectuadas neste painel ficarão registadas aqui.
                        </p>
                      ) : (
                        recentActivities.slice(0, 5).map((act) => {
                          const Icon = CLUB_AUDIT_ICONS[act.kind] || FileText;
                          return (
                            <div key={act.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <Icon className="w-4 h-4 text-[#1D6FEB] shrink-0" />
                                <p className="text-slate-800 truncate">
                                  <span className="font-semibold">{act.action}:</span> {act.target}
                                </p>
                              </div>
                              <span className="text-[11px] text-slate-500 shrink-0 tabular-nums">
                                {formatRelativeTimePt(act.at)}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>
                </div>

                {/* RIGHT COLUMN (4 cols) */}
                <div className="xl:col-span-4 space-y-5">
                  {/* Tarefas Pendentes */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A]">Tarefas Pendentes</h3>
                      <span className="min-w-6 h-6 px-1.5 rounded-full bg-red-600 text-white text-[11px] font-bold flex items-center justify-center tabular-nums">
                        {pendingTasksCount}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {clubTasks.map((task) => (
                        <div key={task.id} className="py-2.5 flex items-start justify-between gap-2.5 text-xs">
                          <label className="flex items-start gap-2 cursor-pointer flex-1 min-w-0">
                            <input
                              type="checkbox"
                              checked={task.done}
                              onChange={() => toggleTask(task)}
                              className="mt-0.5 rounded border-slate-300 text-[#1D6FEB]"
                            />
                            <span className={task.done ? 'line-through text-slate-400' : 'text-slate-800 font-medium'}>
                              {task.title}
                            </span>
                          </label>
                          <span
                            className={`text-[11px] font-semibold shrink-0 ${
                              task.done
                                ? 'text-emerald-600'
                                : task.urgency === 'hoje' || task.urgency === 'pendente'
                                ? 'text-red-600'
                                : 'text-slate-500'
                            }`}
                          >
                            {task.done ? 'Feito' : task.dueLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Informações do Clube */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A]">Informações do Clube</h3>
                      <button
                        type="button"
                        onClick={() => openQuickNav('profile')}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0B1F3A] flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Editar
                      </button>
                    </div>
                    <div className="flex items-start gap-3.5">
                      <ClubCrest
                        clubId={club.id}
                        logoUrl={club.logoUrl}
                        shortName={club.shortName}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        shieldStyle={club.shieldStyle}
                        size={64}
                      />
                      <div className="text-xs space-y-1 min-w-0">
                        <p className="font-extrabold text-sm text-[#0B1F3A] leading-snug">{club.name}</p>
                        <p className="text-slate-600">
                          <span className="text-slate-400">Sigla:</span> <strong className="text-slate-800">{club.shortName}</strong>
                        </p>
                        <p className="text-slate-600">
                          <span className="text-slate-400">Fundação:</span> <strong className="text-slate-800">{club.founded || '—'}</strong>
                        </p>
                        <p className="text-slate-600">
                          <span className="text-slate-400">Província:</span> <strong className="text-slate-800">{club.province || '—'}</strong>
                        </p>
                        <p className="text-slate-600">
                          <span className="text-slate-400">Estádio:</span> <strong className="text-slate-800">{clubStadium?.name || '—'}</strong>
                        </p>
                        <p className="text-slate-600">
                          <span className="text-slate-400">Capacidade:</span>{' '}
                          <strong className="text-slate-800">
                            {clubStadium?.capacity ? clubStadium.capacity.toLocaleString('pt-PT') : '—'}
                          </strong>
                        </p>
                      </div>
                    </div>
                  </section>

                  {/* Estado da Inscrição */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A]">Estado da Inscrição</h3>
                      <span className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {clubCompetitions.length > 0 ? 'Inscrito' : 'Sem inscrição'}
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {clubCompetitions.length === 0 ? (
                        <p className="py-3 text-xs text-slate-500">Nenhuma competição confirmada para {selectedSeason}.</p>
                      ) : (
                        clubCompetitions.map((comp) => (
                          <div key={comp.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                            <span className="flex items-center gap-2 font-semibold text-slate-800 min-w-0">
                              <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                              <span className="truncate">
                                {comp.name} ({comp.season})
                              </span>
                            </span>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          </div>
                        ))
                      )}
                    </div>
                  </section>

                  {/* Acessos e Permissões */}
                  <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display font-extrabold text-[15px] text-[#0B1F3A]">Acessos e Permissões</h3>
                      <button
                        type="button"
                        onClick={() => openQuickNav('users')}
                        className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-bold text-[#0B1F3A] flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="w-3 h-3" />
                        Gerir
                      </button>
                    </div>
                    <p className="text-xs text-slate-600">
                      Utilizadores do clube: <strong className="text-[#0B1F3A] tabular-nums">{clubUsers.length}</strong>
                    </p>
                    <div className="grid grid-cols-2 gap-2 text-[11.5px] font-bold">
                      <div className="px-2.5 py-2 rounded-lg bg-[#EBF3FF] text-[#1D4ED8] text-center">
                        Administrador ({roleCounts.adminCount})
                      </div>
                      <div className="px-2.5 py-2 rounded-lg bg-[#F5F0FF] text-[#6D28D9] text-center">
                        Equipa Técnica ({roleCounts.teamCount})
                      </div>
                      <div className="px-2.5 py-2 rounded-lg bg-[#ECFDF3] text-[#15803D] text-center">
                        Comunicação ({roleCounts.commsCount})
                      </div>
                      <div className="px-2.5 py-2 rounded-lg bg-[#FFF7E6] text-[#B45309] text-center">
                        Outros ({roleCounts.otherCount})
                      </div>
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'profile' && <ClubProfileView {...baseProps} onOpenPublicClub={onOpenPublicClub} />}
          {activeTab === 'squad' && (
            <ClubSquadView
              {...baseProps}
              initialSection={squadSub}
              autoOpenNew={squadAutoNew}
              onConsumedAutoOpen={() => setSquadAutoNew(false)}
            />
          )}
          {activeTab === 'competitions' && <ClubCompetitionsView {...baseProps} />}
          {activeTab === 'matches' && (
            <ClubMatchesView
              {...baseProps}
              onOpenDetailsMatch={(m) => setDetailMatch(m)}
              onOpenPrepMatch={(m) => setPrepMatch(m)}
            />
          )}
          {(activeTab === 'news' || activeTab === 'media') && (
            <ClubMediaHubModule
              initialTab={activeTab === 'news' ? 'news' : mediaInitialTab}
              onOpenPublicClub={onOpenPublicClub}
            />
          )}
          {activeTab === 'documents' && <ClubDocumentsView {...baseProps} />}
          {activeTab === 'stadium' && <ClubStadiumView {...baseProps} />}
          {activeTab === 'users' && <ClubUsersView {...baseProps} />}
          {activeTab === 'reports' && <ClubReportsView {...baseProps} />}
          {activeTab === 'settings' && <ClubSettingsView {...baseProps} />}
        </main>
      </div>

      {/* Match Prep Modal */}
      {prepMatch && (
        <MatchPrepModal
          match={prepMatch}
          club={club}
          clubPlayers={clubPlayers}
          existing={store.matchPreps[prepMatch.id]}
          actorName={activeUser.name}
          onClose={() => setPrepMatch(null)}
          onSave={(record) => {
            updateStore((prev) => ({
              ...prev,
              matchPreps: { ...prev.matchPreps, [record.matchId]: record },
            }));
            logAudit('jogo', 'Preparação de jogo guardada', `${record.convokedPlayerIds.length} convocados`);
            notify('Preparação de jogo guardada com sucesso.');
            setPrepMatch(null);
          }}
        />
      )}

      {/* Match Details Modal */}
      {detailMatch && <MatchDetailsModal match={detailMatch} onClose={() => setDetailMatch(null)} />}

      {/* Full Audit Modal */}
      {auditModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl w-full max-w-xl max-h-[80vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between shrink-0">
              <h3 className="font-bold text-sm">Histórico Completo de Actividades – {club.shortName}</h3>
              <button type="button" onClick={() => setAuditModalOpen(false)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
              {recentActivities.length === 0 ? (
                <p className="p-8 text-center text-xs text-slate-500">Sem registos no histórico.</p>
              ) : (
                recentActivities.map((entry) => (
                  <div key={entry.id} className="px-5 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{entry.action}</span>
                      <span className="text-[11px] text-slate-400 shrink-0">{formatRelativeTimePt(entry.at)}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {entry.target} · {entry.actorName} ({entry.actorRole})
                    </p>
                  </div>
                ))
              )}
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button type="button" onClick={() => setAuditModalOpen(false)} className="px-4 py-1.5 text-xs font-bold bg-[#0B2347] text-white rounded-lg cursor-pointer">
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
