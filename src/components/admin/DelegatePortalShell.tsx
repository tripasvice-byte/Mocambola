import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  Eye,
  FileText,
  FolderOpen,
  Headphones,
  Home,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Paperclip,
  Pencil,
  Plus,
  Search,
  Settings,
  Shield,
  Trash2,
  Upload,
  UserCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { isInstitutionalRole } from '../../utils/auth';
import { CURRENT_SEASON, downloadCsv, uid } from '../../utils/football';
import { Competition, Match } from '../../types';
import { BrandMark } from '../shared/BrandMark';
import { ClubCrest } from '../shared/ClubCrest';
import { MatchesAdminModule } from './AdminCoreModules';
import { AccountSecurityModule, usePlatformSettings } from './PlatformOwnerModules';

type DelegateTab =
  | 'dashboard'
  | 'matches'
  | 'live_sheet'
  | 'reports'
  | 'incidents'
  | 'documents'
  | 'comms'
  | 'calendar'
  | 'regulations'
  | 'support'
  | 'profile';

interface DelegateReport {
  id: string;
  matchId: string;
  delegateId: string;
  status: 'rascunho' | 'entregue';
  attendance: string;
  pitchCondition: 'Excelente' | 'Bom' | 'Razoável' | 'Deficiente';
  securityRating: 'Excelente' | 'Adequado' | 'Insuficiente';
  punctualityOk: boolean;
  refereeNotes: string;
  generalNotes: string;
  submittedAt: string;
}

interface DelegateIncident {
  id: string;
  matchId: string;
  delegateId: string;
  category: 'Segurança' | 'Adeptos' | 'Relvado' | 'Atraso' | 'Disciplina' | 'Médico';
  severity: 'Alta' | 'Média' | 'Baixa';
  minute: string;
  description: string;
  createdAt: string;
}

interface DelegateDocument {
  id: string;
  matchId: string;
  delegateId: string;
  fileName: string;
  fileSizeKb: number;
  category: 'Relatório' | 'Acta' | 'Checklist' | 'Foto' | 'Outro';
  uploadedAt: string;
  dataUrl?: string;
}

interface DelegateLocalStore {
  reports: DelegateReport[];
  incidents: DelegateIncident[];
  documents: DelegateDocument[];
  readNoticeIds: string[];
}

const DELEGATE_STORE_KEY = 'mocambola_delegate_portal_v1';

function loadDelegateStore(): DelegateLocalStore {
  try {
    const raw = localStorage.getItem(DELEGATE_STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DelegateLocalStore>;
      return {
        reports: Array.isArray(parsed.reports) ? parsed.reports : [],
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        readNoticeIds: Array.isArray(parsed.readNoticeIds) ? parsed.readNoticeIds : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return { reports: [], incidents: [], documents: [], readNoticeIds: [] };
}

function formatDatePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${days[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function formatShortDatePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function getCompetitionDisplayLabel(c: Competition): string {
  if (c.divisionTier === 'i_divisao') return `${c.shortName || c.name} – 1.ª Divisão`;
  if (c.divisionTier === 'ii_divisao' || c.category === 'ii_divisao') {
    return `${c.shortName || c.name} – 2.ª Divisão`;
  }
  return c.name;
}

export const DelegatePortalShell: React.FC<{ onExitAdmin: () => void }> = ({ onExitAdmin }) => {
  const {
    state,
    activeUser,
    authenticatedUser,
    setActiveUserId,
    getClub,
    getStadium,
    getCompetition,
    tRole,
  } = useMocambola();
  const [platformSettings, setPlatformSettings] = usePlatformSettings();

  const canSwitchProfile = !authenticatedUser || authenticatedUser.role === 'Administrador Global';

  const [activeTab, setActiveTab] = useState<DelegateTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [showAllMatchesFallback, setShowAllMatchesFallback] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const topBarRef = useRef<HTMLDivElement | null>(null);

  const [store, setStore] = useState<DelegateLocalStore>(() => loadDelegateStore());

  useEffect(() => {
    try {
      localStorage.setItem(DELEGATE_STORE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
  }, [store]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (topBarRef.current && !topBarRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  // Real official competitions (excluding removed categories)
  const officialCompetitions = useMemo(
    () =>
      state.competitions.filter(
        (c) => c.category !== 'escolar' && c.category !== 'distrital'
      ),
    [state.competitions]
  );

  // Real seasons list
  const availableSeasons = useMemo(() => {
    const set = new Set<string>([CURRENT_SEASON]);
    for (const c of officialCompetitions) {
      if (c.season) set.add(c.season);
    }
    for (const s of state.archivedSeasons || []) {
      if (s) set.add(s);
    }
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [officialCompetitions, state.archivedSeasons]);

  const [selectedSeason, setSelectedSeason] = useState<string>(() =>
    availableSeasons.includes(CURRENT_SEASON) ? CURRENT_SEASON : availableSeasons[0] || CURRENT_SEASON
  );

  const seasonCompetitions = useMemo(() => {
    const filtered = officialCompetitions.filter((c) => c.season === selectedSeason);
    const list = filtered.length > 0 ? filtered : officialCompetitions;
    return [...list].sort((a, b) => {
      const rank = (c: Competition) =>
        c.divisionTier === 'i_divisao'
          ? 0
          : c.divisionTier === 'ii_divisao' || c.category === 'ii_divisao'
          ? 1
          : 2;
      return rank(a) - rank(b) || a.name.localeCompare(b.name);
    });
  }, [officialCompetitions, selectedSeason]);

  const [selectedCompId, setSelectedCompId] = useState<string>(
    () => seasonCompetitions[0]?.id || 'all'
  );

  useEffect(() => {
    if (selectedCompId !== 'all' && !seasonCompetitions.some((c) => c.id === selectedCompId)) {
      setSelectedCompId(seasonCompetitions[0]?.id || 'all');
    }
  }, [seasonCompetitions, selectedCompId]);

  const selectedCompetition = useMemo(
    () => seasonCompetitions.find((c) => c.id === selectedCompId),
    [seasonCompetitions, selectedCompId]
  );

  // All matches in the selected season/competition (strict division separation!)
  const competitionMatches = useMemo(() => {
    const compIds =
      selectedCompId === 'all'
        ? new Set(seasonCompetitions.map((c) => c.id))
        : new Set([selectedCompId]);
    return state.matches.filter((m) => compIds.has(m.competitionId));
  }, [state.matches, selectedCompId, seasonCompetitions]);

  // Matches strictly assigned to this delegate
  const assignedMatches = useMemo(() => {
    const mine = competitionMatches.filter(
      (m) =>
        m.delegateId === activeUser.id ||
        (m.delegateName &&
          m.delegateName.toLowerCase().trim() === activeUser.name.toLowerCase().trim())
    );
    return mine.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [competitionMatches, activeUser.id, activeUser.name]);

  const displayedMatches = useMemo(() => {
    const base =
      assignedMatches.length > 0 || !showAllMatchesFallback
        ? assignedMatches
        : [...competitionMatches].sort(
            (a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)
          );
    const q = globalSearch.trim().toLowerCase();
    if (!q) return base;
    return base.filter((m) => {
      const h = getClub(m.homeClubId);
      const a = getClub(m.awayClubId);
      const s = getStadium(m.stadiumId);
      return (
        (h?.name || '').toLowerCase().includes(q) ||
        (a?.name || '').toLowerCase().includes(q) ||
        (s?.name || '').toLowerCase().includes(q) ||
        `jornada ${m.round}`.includes(q)
      );
    });
  }, [assignedMatches, competitionMatches, showAllMatchesFallback, globalSearch, getClub, getStadium]);

  const nextMatch = useMemo(() => {
    const live = displayedMatches.find((m) => m.status === 'em_direto');
    if (live) return live;
    const upcoming = displayedMatches.find((m) => m.status === 'agendado');
    return upcoming || displayedMatches[0];
  }, [displayedMatches]);

  const upcomingMatchesList = useMemo(() => {
    const scheduled = displayedMatches.filter(
      (m) => m.status === 'agendado' || m.status === 'em_direto'
    );
    return (scheduled.length > 0 ? scheduled : displayedMatches).slice(0, 3);
  }, [displayedMatches]);

  // Delegate reports keyed by matchId
  const reportsByMatchId = useMemo(() => {
    const map = new Map<string, DelegateReport>();
    for (const r of store.reports) {
      map.set(r.matchId, r);
    }
    return map;
  }, [store.reports]);

  // Real KPI calculations for this delegate & selected competition
  const deliveredReportsCount = useMemo(() => {
    let count = 0;
    for (const m of assignedMatches) {
      const rep = reportsByMatchId.get(m.id);
      if (rep?.status === 'entregue' || (m.status === 'terminado' && m.validated)) {
        count += 1;
      }
    }
    return count;
  }, [assignedMatches, reportsByMatchId]);

  const pendingReportsCount = useMemo(
    () => Math.max(0, assignedMatches.length - deliveredReportsCount),
    [assignedMatches.length, deliveredReportsCount]
  );

  const relatedIncidentsCount = useMemo(() => {
    const matchIds = new Set(assignedMatches.map((m) => m.id));
    const clubIds = new Set<string>();
    const compIds = new Set<string>();
    for (const m of assignedMatches) {
      clubIds.add(m.homeClubId);
      clubIds.add(m.awayClubId);
      compIds.add(m.competitionId);
    }
    const localCount = store.incidents.filter((i) => matchIds.has(i.matchId) || assignedMatches.length === 0).length;
    const disciplineCount = state.discipline.filter(
      (d) => compIds.has(d.competitionId) && clubIds.has(d.clubId)
    ).length;
    return localCount + disciplineCount;
  }, [assignedMatches, store.incidents, state.discipline]);

  // Real communications / notices
  const delegateNotices = useMemo(() => {
    const items: {
      id: string;
      tag: 'Importante' | 'Comunicado' | 'Informação';
      title: string;
      message: string;
      date: string;
    }[] = [];

    for (const n of state.notifications.slice(0, 8)) {
      items.push({
        id: `notif-${n.id}`,
        tag: n.priority === 'urgente' ? 'Importante' : n.priority === 'alta' ? 'Comunicado' : 'Informação',
        title: n.title,
        message: n.message,
        date: n.createdAt.slice(0, 10),
      });
    }
    if (items.length < 3) {
      for (const art of state.news.slice(0, 3 - items.length)) {
        items.push({
          id: `news-${art.id}`,
          tag: 'Comunicado',
          title: art.title,
          message: art.summary,
          date: art.date,
        });
      }
    }
    return items;
  }, [state.notifications, state.news]);

  const unreadNoticesCount = useMemo(
    () => delegateNotices.filter((n) => !store.readNoticeIds.includes(n.id)).length,
    [delegateNotices, store.readNoticeIds]
  );

  // Recent reports rows (finished or drafted/delivered matches)
  const recentReportRows = useMemo(() => {
    const source = [...displayedMatches].sort((a, b) => b.date.localeCompare(a.date));
    return source.slice(0, 4).map((m) => {
      const rep = reportsByMatchId.get(m.id);
      const status: 'Entregue' | 'Pendente' | 'Rascunho' =
        rep?.status === 'entregue' || (m.status === 'terminado' && m.validated)
          ? 'Entregue'
          : rep?.status === 'rascunho'
          ? 'Rascunho'
          : 'Pendente';
      return { match: m, report: rep, status };
    });
  }, [displayedMatches, reportsByMatchId]);

  // Modal / editor state for Report & Incident
  const [reportDraftMatchId, setReportDraftMatchId] = useState<string>('');
  const [reportForm, setReportForm] = useState<Omit<DelegateReport, 'id' | 'matchId' | 'delegateId' | 'submittedAt'>>({
    status: 'rascunho',
    attendance: '',
    pitchCondition: 'Bom',
    securityRating: 'Adequado',
    punctualityOk: true,
    refereeNotes: '',
    generalNotes: '',
  });
  const [showReportModal, setShowReportModal] = useState(false);

  const [incidentDraft, setIncidentDraft] = useState<{
    matchId: string;
    category: DelegateIncident['category'];
    severity: DelegateIncident['severity'];
    minute: string;
    description: string;
  }>({
    matchId: '',
    category: 'Segurança',
    severity: 'Média',
    minute: '',
    description: '',
  });
  const [showIncidentModal, setShowIncidentModal] = useState(false);

  const [docMatchId, setDocMatchId] = useState<string>('');
  const [docCategory, setDocCategory] = useState<DelegateDocument['category']>('Relatório');
  const [ticketSubject, setTicketSubject] = useState('');

  const openReportEditor = (match: Match) => {
    const existing = reportsByMatchId.get(match.id);
    setReportDraftMatchId(match.id);
    setReportForm({
      status: existing?.status || 'rascunho',
      attendance: existing?.attendance || (match.attendance ? String(match.attendance) : ''),
      pitchCondition: existing?.pitchCondition || 'Bom',
      securityRating: existing?.securityRating || 'Adequado',
      punctualityOk: existing ? existing.punctualityOk : true,
      refereeNotes: existing?.refereeNotes || '',
      generalNotes: existing?.generalNotes || '',
    });
    setShowReportModal(true);
  };

  const handleSaveReport = (submitFinal: boolean) => {
    if (!reportDraftMatchId) return;
    const entry: DelegateReport = {
      id: reportsByMatchId.get(reportDraftMatchId)?.id || uid('rep'),
      matchId: reportDraftMatchId,
      delegateId: activeUser.id,
      ...reportForm,
      status: submitFinal ? 'entregue' : 'rascunho',
      submittedAt: new Date().toISOString(),
    };
    setStore((prev) => ({
      ...prev,
      reports: [entry, ...prev.reports.filter((r) => r.matchId !== reportDraftMatchId)],
    }));
    setShowReportModal(false);
    showToast(
      submitFinal
        ? 'Relatório do jogo submetido com sucesso.'
        : 'Rascunho do relatório guardado.'
    );
  };

  const handleSaveIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = incidentDraft.matchId || nextMatch?.id || '';
    if (!targetId || !incidentDraft.description.trim()) return;
    const entry: DelegateIncident = {
      id: uid('inc'),
      matchId: targetId,
      delegateId: activeUser.id,
      category: incidentDraft.category,
      severity: incidentDraft.severity,
      minute: incidentDraft.minute.trim(),
      description: incidentDraft.description.trim(),
      createdAt: new Date().toISOString(),
    };
    setStore((prev) => ({ ...prev, incidents: [entry, ...prev.incidents] }));
    setIncidentDraft({ ...incidentDraft, minute: '', description: '' });
    setShowIncidentModal(false);
    showToast('Ocorrência registada com sucesso.');
  };

  const handleDownloadMatchForm = (match?: Match) => {
    const home = match ? getClub(match.homeClubId) : undefined;
    const away = match ? getClub(match.awayClubId) : undefined;
    const stadium = match ? getStadium(match.stadiumId) : undefined;
    const comp = match ? getCompetition(match.competitionId) : selectedCompetition;
    downloadCsv(
      `formulario-delegado-${match ? `j${match.round}` : 'modelo'}.csv`,
      ['Campo', 'Valor'],
      [
        ['Competicao', comp?.name || ''],
        ['Epoca', selectedSeason],
        ['Jornada', match ? String(match.round) : ''],
        ['Data', match?.date || ''],
        ['Hora', match?.time || ''],
        ['Equipa Casa', home?.name || ''],
        ['Equipa Visitante', away?.name || ''],
        ['Estadio / Campo', stadium?.name || ''],
        ['Delegado de Jogo', activeUser.name],
        ['Assistencia Estimada', ''],
        ['Estado do Relvado', 'Excelente / Bom / Razoavel / Deficiente'],
        ['Avaliacao de Seguranca', 'Excelente / Adequado / Insuficiente'],
        ['Ocorrencias / Observacoes', ''],
      ]
    );
    showToast('Formulário oficial descarregado em CSV.');
  };

  const handleAttachDocument = (file: File) => {
    const targetId = docMatchId || nextMatch?.id || 'geral';
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    const saveDoc = (dataUrl?: string) => {
      const entry: DelegateDocument = {
        id: uid('doc'),
        matchId: targetId,
        delegateId: activeUser.id,
        fileName: file.name,
        fileSizeKb: sizeKb,
        category: docCategory,
        uploadedAt: new Date().toISOString(),
        dataUrl,
      };
      setStore((prev) => ({ ...prev, documents: [entry, ...prev.documents] }));
      showToast(`Documento "${file.name}" anexado.`);
    };
    if (file.size <= 350 * 1024) {
      const reader = new FileReader();
      reader.onload = () => saveDoc(typeof reader.result === 'string' ? reader.result : undefined);
      reader.onerror = () => saveDoc(undefined);
      reader.readAsDataURL(file);
    } else {
      saveDoc(undefined);
    }
  };

  const markAllNoticesRead = () => {
    setStore((prev) => ({
      ...prev,
      readNoticeIds: Array.from(new Set([...prev.readNoticeIds, ...delegateNotices.map((n) => n.id)])),
    }));
  };

  const navItems: {
    id: DelegateTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'dashboard', label: 'Painel Principal', icon: Home },
    { id: 'matches', label: 'Meus Jogos', icon: CalendarDays },
    { id: 'reports', label: 'Relatórios de Jogos', icon: FileText },
    { id: 'incidents', label: 'Ocorrências e Incidentes', icon: AlertTriangle },
    { id: 'documents', label: 'Documentos e Formulários', icon: FolderOpen },
    { id: 'comms', label: 'Comunicações', icon: Mail, badge: unreadNoticesCount },
    { id: 'calendar', label: 'Calendário da Competição', icon: CalendarDays },
    { id: 'regulations', label: 'Regulamentos', icon: BookOpen },
    { id: 'support', label: 'Suporte Técnico', icon: Headphones },
  ];

  const nextHome = nextMatch ? getClub(nextMatch.homeClubId) : undefined;
  const nextAway = nextMatch ? getClub(nextMatch.awayClubId) : undefined;
  const nextStadium = nextMatch
    ? getStadium(nextHome?.stadiumId || nextMatch.stadiumId) || getStadium(nextMatch.stadiumId)
    : undefined;
  const nextComp = nextMatch ? getCompetition(nextMatch.competitionId) : selectedCompetition;

  return (
    <div className="relative flex-1 min-h-0 bg-[#F4F7FB] text-[#0F172A] flex">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Navy Sidebar */}
      <aside
        className={`fixed inset-y-0 start-0 z-50 w-[264px] bg-gradient-to-b from-[#071A36] via-[#092145] to-[#041024] text-white flex flex-col border-e border-[#1E3A8A]/40 transition-transform lg:sticky lg:top-[94px] lg:z-20 lg:self-start lg:h-[calc(100vh-94px)] lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('dashboard');
              setSidebarOpen(false);
            }}
            className="flex items-center gap-2.5 text-start min-w-0 cursor-pointer"
          >
            <BrandMark size={38} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-base tracking-tight leading-none">
                MOÇAMBOLA
              </p>
              <p className="text-[10px] text-sky-200/80 mt-1 truncate">
                Plataforma do Futebol Moçambicano
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-white/75 hover:text-white cursor-pointer"
            aria-label="Fechar menu"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Role Identity Box */}
        <div className="px-3 pt-3 pb-2 shrink-0">
          <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg border border-white/25 bg-white/5">
            <UserCheck className="w-5 h-5 text-white shrink-0" />
            <div className="min-w-0">
              <p className="text-[13px] font-bold text-white leading-tight truncate">
                Delegado de Jogo
              </p>
              <p className="text-[10px] text-sky-200/80 truncate">{activeUser.name}</p>
            </div>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-2 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id || (item.id === 'matches' && activeTab === 'live_sheet');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setSidebarOpen(false);
                }}
                className={`w-full px-3.5 py-2.5 rounded-lg text-[12.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-start ${
                  isActive
                    ? 'bg-[#1D6FEB] text-white font-bold shadow-xs'
                    : 'text-slate-200 hover:bg-white/8 hover:text-white font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="w-4 h-4 shrink-0 opacity-90" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#DC2626] text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </nav>

        {/* Bottom Account Links */}
        <div className="p-3 border-t border-white/10 space-y-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('profile');
              setSidebarOpen(false);
            }}
            className={`w-full px-3.5 py-2 rounded-lg text-[12.5px] flex items-center gap-2.5 cursor-pointer transition-colors ${
              activeTab === 'profile'
                ? 'bg-[#1D6FEB] text-white font-bold'
                : 'text-slate-200 hover:bg-white/8 font-medium'
            }`}
          >
            <UserCircle2 className="w-4 h-4 shrink-0" />
            <span>Meu Perfil & Segurança</span>
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full px-3.5 py-2 rounded-lg text-[12.5px] flex items-center gap-2.5 text-slate-200 hover:bg-red-500/20 hover:text-red-200 font-medium cursor-pointer transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Terminar Sessão</span>
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Navy Top Bar */}
        <header
          ref={topBarRef}
          className="h-[60px] bg-[#0B2244] text-white px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-[50px] md:top-[94px] z-20 border-b border-white/10"
        >
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ms-1.5 rounded hover:bg-white/10 cursor-pointer"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="h-5 w-px bg-white/20 hidden lg:block" aria-hidden="true" />
            <h1 className="font-display font-bold text-base sm:text-lg tracking-tight truncate">
              Área do Delegado de Jogo
            </h1>
          </div>

          <div className="relative flex-1 max-w-sm hidden md:block">
            <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Pesquisar..."
              aria-label="Pesquisar jogos ou relatórios"
              className="w-full h-9 ps-9 pe-3 rounded-lg bg-white text-[#0F172A] placeholder:text-[#64748B] text-xs focus:outline-none focus:ring-2 focus:ring-[#3B82F6]"
            />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((p) => !p);
                  setAccountOpen(false);
                }}
                aria-label="Notificações"
                className="relative w-9 h-9 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadNoticesCount > 0 && (
                  <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {unreadNoticesCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute end-0 top-full mt-2 w-72 bg-white text-[#0F172A] border border-[#CBD5E1] rounded-lg shadow-lg z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between">
                    <span className="text-xs font-bold">Avisos e Comunicados</span>
                    <button
                      type="button"
                      onClick={markAllNoticesRead}
                      className="text-[10px] font-semibold text-[#1D4ED8] hover:underline cursor-pointer"
                    >
                      Marcar lidas
                    </button>
                  </div>
                  <div className="divide-y divide-[#F1F5F9] max-h-64 overflow-y-auto">
                    {delegateNotices.slice(0, 4).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => {
                          setActiveTab('comms');
                          setNotifOpen(false);
                        }}
                        className="w-full px-3.5 py-2.5 text-start hover:bg-[#F8FAFC] cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-[#0F172A] line-clamp-1">{n.title}</p>
                        <p className="text-[10px] text-[#64748B] mt-0.5">{formatShortDatePt(n.date)}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <span className="h-5 w-px bg-white/20 hidden sm:block" aria-hidden="true" />

            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountOpen((p) => !p);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 hover:bg-white/10 rounded-lg px-2 py-1 cursor-pointer"
              >
                <UserCircle2 className="w-7 h-7 text-white shrink-0" />
                <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
                  Delegado de Jogo
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-white/80 hidden sm:block" />
              </button>

              {accountOpen && (
                <div className="absolute end-0 top-full mt-2 w-64 bg-white text-[#0F172A] border border-[#CBD5E1] rounded-lg shadow-lg z-40 overflow-hidden text-xs">
                  <div className="px-3.5 py-2.5 border-b border-[#F1F5F9]">
                    <p className="font-bold truncate">{activeUser.name}</p>
                    <p className="text-[11px] text-[#64748B] truncate">{activeUser.email}</p>
                  </div>
                  {canSwitchProfile && (
                    <div className="px-3.5 py-2.5 border-b border-[#F1F5F9] space-y-1">
                      <span className="text-[10px] font-semibold text-[#64748B] block">
                        Mudar perfil de simulação
                      </span>
                      <select
                        aria-label="Mudar perfil de simulação"
                        value={activeUser.id}
                        onChange={(e) => {
                          setActiveUserId(e.target.value);
                          setAccountOpen(false);
                        }}
                        className="w-full text-[11px] border border-[#CBD5E1] rounded px-2 py-1.5 bg-[#F8FAFC]"
                      >
                        {state.users
                          .filter((u) => isInstitutionalRole(u.role))
                          .map((u) => (
                            <option key={u.id} value={u.id}>
                              {tRole(u.role)} ({u.name})
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('profile');
                        setAccountOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-start hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Meu Perfil & Segurança
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onExitAdmin();
                        setAccountOpen(false);
                      }}
                      className="w-full px-3.5 py-2 text-start text-[#DC2626] font-semibold hover:bg-red-50 cursor-pointer flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" /> Terminar Sessão
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Scroll Content */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto space-y-5">
          {toast && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>{toast}</span>
            </div>
          )}

          {/* Header & Filters */}
          {activeTab !== 'profile' && activeTab !== 'live_sheet' && (
            <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h2 className="font-display font-extrabold text-2xl sm:text-[26px] text-[#0F172A] leading-tight">
                  Bem-vindo, Delegado de Jogo
                </h2>
                <p className="text-sm text-[#475569] mt-0.5">
                  Gerir, acompanhar e reportar os jogos sob a sua responsabilidade.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0 text-xs">
                <label className="flex items-center gap-2">
                  <span className="font-semibold text-[#334155]">Época:</span>
                  <select
                    aria-label="Época"
                    value={selectedSeason}
                    onChange={(e) => setSelectedSeason(e.target.value)}
                    className="h-9 border border-[#CBD5E1] rounded-lg px-3 bg-white font-semibold text-[#0F172A] tabular-nums"
                  >
                    {availableSeasons.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-2">
                  <span className="font-semibold text-[#334155]">Competição:</span>
                  <select
                    aria-label="Competição"
                    value={selectedCompId}
                    onChange={(e) => setSelectedCompId(e.target.value)}
                    className="h-9 border border-[#CBD5E1] rounded-lg px-3 bg-white font-semibold text-[#0F172A] max-w-[260px]"
                  >
                    {seasonCompetitions.map((c) => (
                      <option key={c.id} value={c.id}>
                        {getCompetitionDisplayLabel(c)}
                      </option>
                    ))}
                    <option value="all">Todas as Competições</option>
                  </select>
                </label>
              </div>
            </section>
          )}

          {/* =============== DASHBOARD TAB =============== */}
          {activeTab === 'dashboard' && (
            <div className="space-y-5">
              {/* Row 1: 4 Soft Tinted KPI Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('matches')}
                  className="text-start bg-[#EAF2FF] border border-[#BFDBFE] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg bg-white/80 text-[#2563EB] flex items-center justify-center shrink-0">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#1E3A8A]">Jogos Atribuídos</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F172A] tabular-nums leading-tight">
                      {assignedMatches.length}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="text-start bg-[#E9F9EE] border border-[#BBF7D0] hover:border-[#16A34A] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg bg-white/80 text-[#16A34A] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#166534]">Relatórios Entregues</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F172A] tabular-nums leading-tight">
                      {deliveredReportsCount}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('reports')}
                  className="text-start bg-[#FFF8E6] border border-[#FDE68A] hover:border-[#D97706] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg bg-white/80 text-[#D97706] flex items-center justify-center shrink-0">
                    <Clock className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#92400E]">Relatórios Pendentes</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F172A] tabular-nums leading-tight">
                      {pendingReportsCount}
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab('incidents')}
                  className="text-start bg-[#FFECEC] border border-[#FECACA] hover:border-[#DC2626] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-lg bg-white/80 text-[#DC2626] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#991B1B]">Ocorrências Registadas</p>
                    <p className="font-display font-extrabold text-3xl text-[#0F172A] tabular-nums leading-tight">
                      {relatedIncidentsCount}
                    </p>
                  </div>
                </button>
              </section>

              {/* Strict unassigned-matches notice */}
              {assignedMatches.length === 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900">
                  <span>
                    Não existem jogos atribuídos directamente a <strong>{activeUser.name}</strong>{' '}
                    nesta competição.
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAllMatchesFallback((prev) => !prev)}
                    className="px-3 py-1.5 rounded-md bg-white border border-amber-300 font-semibold hover:bg-amber-100 cursor-pointer"
                  >
                    {showAllMatchesFallback
                      ? 'Mostrar apenas atribuídos'
                      : 'Pré-visualizar jogos da competição'}
                  </button>
                </div>
              )}

              {/* Row 2: Next Assigned Match + Upcoming List */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Próximo Jogo Atribuído */}
                <div className="lg:col-span-8 bg-white border border-[#CBD5E1] rounded-xl overflow-hidden flex flex-col">
                  <div className="bg-[#133463] text-white px-4 py-2.5 flex items-center gap-2 font-display font-bold text-sm">
                    <CalendarDays className="w-4 h-4 shrink-0" />
                    <span>Próximo Jogo Atribuído</span>
                  </div>

                  {!nextMatch ? (
                    <div className="p-8 text-center text-xs text-[#64748B] flex-1 flex items-center justify-center">
                      Nenhum jogo disponível para a selecção actual.
                    </div>
                  ) : (
                    <div className="p-4 grid grid-cols-1 md:grid-cols-12 gap-4 flex-1 items-stretch">
                      {/* Matchup Card */}
                      <div className="md:col-span-7 flex flex-col justify-between gap-4 border border-[#E2E8F0] rounded-lg p-4">
                        <div className="text-xs font-bold text-[#0F172A] pb-2 border-b border-[#F1F5F9]">
                          {nextComp ? getCompetitionDisplayLabel(nextComp) : 'Competição'}
                          <span className="text-[#94A3B8] mx-2">|</span>
                          <span className="tabular-nums">Jornada {nextMatch.round}</span>
                        </div>

                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2">
                          <div className="flex flex-col items-center text-center gap-2 min-w-0">
                            {nextHome && (
                              <ClubCrest
                                clubId={nextHome.id}
                                logoUrl={nextHome.logoUrl}
                                shortName={nextHome.shortName}
                                primaryColor={nextHome.primaryColor}
                                secondaryColor={nextHome.secondaryColor}
                                shieldStyle={nextHome.shieldStyle}
                                size={54}
                              />
                            )}
                            <span className="font-display font-bold text-sm text-[#0F172A] leading-tight">
                              {nextHome?.name || nextMatch.homeClubId}
                            </span>
                          </div>

                          <span className="px-3.5 py-1.5 rounded-md bg-[#E2E8F0] text-[#0F172A] font-display font-extrabold text-sm tabular-nums">
                            {nextMatch.status === 'agendado'
                              ? 'VS'
                              : `${nextMatch.homeScore} – ${nextMatch.awayScore}`}
                          </span>

                          <div className="flex flex-col items-center text-center gap-2 min-w-0">
                            {nextAway && (
                              <ClubCrest
                                clubId={nextAway.id}
                                logoUrl={nextAway.logoUrl}
                                shortName={nextAway.shortName}
                                primaryColor={nextAway.primaryColor}
                                secondaryColor={nextAway.secondaryColor}
                                shieldStyle={nextAway.shieldStyle}
                                size={54}
                              />
                            )}
                            <span className="font-display font-bold text-sm text-[#0F172A] leading-tight">
                              {nextAway?.name || nextMatch.awayClubId}
                            </span>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] text-[#334155] border-t border-[#F1F5F9] pt-2.5 tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="w-3.5 h-3.5 text-[#133463]" />
                              {formatDatePt(nextMatch.date)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#133463]" />
                              {nextMatch.time}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Shield className="w-3.5 h-3.5 text-[#133463]" />
                              {nextStadium?.name || 'Estádio da equipa da casa'}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3.5 h-3.5 text-[#133463]" />
                              {nextStadium?.city || nextHome?.city || nextStadium?.province || 'Moçambique'}
                            </span>
                          </div>

                          <div className="bg-[#EAF2FF] border border-[#BFDBFE] rounded-md px-3 py-2 flex items-center gap-2 text-xs text-[#1E3A8A]">
                            <Users className="w-4 h-4 shrink-0" />
                            <span>
                              A sua função: <strong>Delegado de Jogo</strong>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Ações do Jogo */}
                      <div className="md:col-span-5 flex flex-col gap-2">
                        <div className="flex items-center gap-2 pb-2 border-b border-[#F1F5F9] text-sm font-display font-bold text-[#0F172A]">
                          <Settings className="w-4 h-4 text-[#1D4ED8]" />
                          <span>Ações do Jogo</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openReportEditor(nextMatch)}
                          className="w-full py-2.5 px-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <FileText className="w-4 h-4" />
                          Preencher Relatório do Jogo
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setIncidentDraft((d) => ({ ...d, matchId: nextMatch.id }));
                            setShowIncidentModal(true);
                          }}
                          className="w-full py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4 text-[#334155]" />
                          Registar Ocorrências
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDocMatchId(nextMatch.id);
                            setActiveTab('documents');
                          }}
                          className="w-full py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Paperclip className="w-4 h-4 text-[#334155]" />
                          Anexar Documentos
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab('live_sheet')}
                          className="w-full py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-[#334155]" />
                          Consultar Ficha do Jogo
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadMatchForm(nextMatch)}
                          className="w-full py-2.5 px-3 rounded-lg bg-white hover:bg-[#F8FAFC] border border-[#CBD5E1] text-[#0F172A] text-xs font-semibold flex items-center gap-2 transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4 text-[#334155]" />
                          Download de Formulários
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Meus Jogos (Próximos) */}
                <div className="lg:col-span-4 bg-white border border-[#CBD5E1] rounded-xl overflow-hidden flex flex-col">
                  <div className="bg-[#133463] text-white px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display font-bold text-sm">
                      <CalendarDays className="w-4 h-4 shrink-0" />
                      Meus Jogos (Próximos)
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('matches')}
                      className="text-[11px] font-semibold text-sky-200 hover:text-white cursor-pointer"
                    >
                      Ver todos
                    </button>
                  </div>

                  <div className="divide-y divide-[#F1F5F9] flex-1">
                    {upcomingMatchesList.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[#64748B]">
                        Sem jogos próximos para mostrar.
                      </div>
                    ) : (
                      upcomingMatchesList.map((m) => {
                        const h = getClub(m.homeClubId);
                        const a = getClub(m.awayClubId);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setActiveTab('live_sheet')}
                            className="w-full px-4 py-3.5 text-start hover:bg-[#F8FAFC] flex items-center justify-between gap-2 transition-colors cursor-pointer"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F172A] tabular-nums">
                                Jornada {m.round}
                              </p>
                              <p className="text-[11px] text-[#64748B] mt-0.5 flex items-center gap-1 tabular-nums">
                                <CalendarDays className="w-3 h-3 shrink-0" />
                                {formatShortDatePt(m.date)} – {m.time}
                              </p>
                              <p className="text-xs font-semibold text-[#1E293B] mt-1 truncate">
                                {h?.shortName || m.homeClubId} vs {a?.shortName || m.awayClubId}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  m.status === 'em_direto'
                                    ? 'bg-red-100 text-red-700'
                                    : m.status === 'terminado'
                                    ? 'bg-slate-100 text-slate-700'
                                    : 'bg-emerald-100 text-emerald-800'
                                }`}
                              >
                                {m.status === 'em_direto'
                                  ? 'Em Curso'
                                  : m.status === 'terminado'
                                  ? 'Concluído'
                                  : 'Confirmado'}
                              </span>
                              <ChevronRight className="w-4 h-4 text-[#64748B]" />
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              {/* Row 3: Recent Reports + Notices */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                {/* Relatórios Recentes */}
                <div className="lg:col-span-7 bg-white border border-[#CBD5E1] rounded-xl overflow-hidden flex flex-col">
                  <div className="bg-[#133463] text-white px-4 py-2.5 flex items-center gap-2 font-display font-bold text-sm">
                    <FileText className="w-4 h-4 shrink-0" />
                    <span>Relatórios Recentes</span>
                  </div>

                  <div className="overflow-x-auto flex-1">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F1F5F9] text-[#334155] border-b border-[#E2E8F0]">
                        <tr>
                          <th className="py-2.5 px-3 text-start font-semibold">Jornada</th>
                          <th className="py-2.5 px-3 text-start font-semibold">Jogo</th>
                          <th className="py-2.5 px-3 text-start font-semibold">Data</th>
                          <th className="py-2.5 px-3 text-start font-semibold">Estado</th>
                          <th className="py-2.5 px-3 text-end font-semibold">Acções</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {recentReportRows.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-[#64748B]">
                              Sem relatórios disponíveis nesta selecção.
                            </td>
                          </tr>
                        ) : (
                          recentReportRows.map(({ match, status }) => {
                            const h = getClub(match.homeClubId);
                            const a = getClub(match.awayClubId);
                            return (
                              <tr key={match.id} className="hover:bg-[#F8FAFC]">
                                <td className="py-2.5 px-3 font-semibold text-[#0F172A] tabular-nums whitespace-nowrap">
                                  Jornada {match.round}
                                </td>
                                <td className="py-2.5 px-3 text-[#1E293B] font-medium">
                                  {h?.shortName || match.homeClubId} vs {a?.shortName || match.awayClubId}
                                </td>
                                <td className="py-2.5 px-3 text-[#64748B] tabular-nums whitespace-nowrap">
                                  {formatShortDatePt(match.date)}
                                </td>
                                <td className="py-2.5 px-3 whitespace-nowrap">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                      status === 'Entregue'
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : status === 'Rascunho'
                                        ? 'bg-blue-100 text-blue-800'
                                        : 'bg-amber-100 text-amber-900'
                                    }`}
                                  >
                                    {status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-end">
                                  <button
                                    type="button"
                                    onClick={() => openReportEditor(match)}
                                    title={status === 'Entregue' ? 'Ver relatório' : 'Preencher relatório'}
                                    aria-label={status === 'Entregue' ? 'Ver relatório' : 'Preencher relatório'}
                                    className="p-1.5 rounded hover:bg-[#E2E8F0] text-[#1E3A8A] cursor-pointer"
                                  >
                                    {status === 'Entregue' ? (
                                      <Eye className="w-4 h-4" />
                                    ) : (
                                      <Pencil className="w-4 h-4" />
                                    )}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Avisos e Comunicados */}
                <div className="lg:col-span-5 bg-white border border-[#CBD5E1] rounded-xl overflow-hidden flex flex-col">
                  <div className="bg-[#133463] text-white px-4 py-2.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 font-display font-bold text-sm">
                      <Bell className="w-4 h-4 shrink-0" />
                      Avisos e Comunicados
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveTab('comms')}
                      className="text-[11px] font-semibold text-sky-200 hover:text-white cursor-pointer"
                    >
                      Ver todos
                    </button>
                  </div>

                  <div className="divide-y divide-[#F1F5F9] flex-1">
                    {delegateNotices.slice(0, 3).map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setActiveTab('comms')}
                        className="w-full px-4 py-3 text-start hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              n.tag === 'Importante'
                                ? 'bg-red-100 text-red-700'
                                : n.tag === 'Comunicado'
                                ? 'bg-blue-100 text-blue-700'
                                : 'bg-sky-100 text-sky-800'
                            }`}
                          >
                            {n.tag}
                          </span>
                          <span className="text-[11px] text-[#64748B] tabular-nums">
                            {formatShortDatePt(n.date)}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-[#0F172A] leading-snug line-clamp-2">
                          {n.title}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* =============== MEUS JOGOS TAB =============== */}
          {activeTab === 'matches' && (
            <div className="bg-white border border-[#CBD5E1] rounded-xl overflow-hidden">
              <div className="bg-[#133463] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-sm">
                  Meus Jogos ({displayedMatches.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('live_sheet')}
                  className="px-3 py-1.5 rounded bg-[#1D6FEB] hover:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  Abrir Consola em Tempo Real
                </button>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {displayedMatches.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#64748B]">
                    Sem jogos atribuídos para os filtros seleccionados.
                  </div>
                ) : (
                  displayedMatches.map((m) => {
                    const h = getClub(m.homeClubId);
                    const a = getClub(m.awayClubId);
                    const s = getStadium(h?.stadiumId || m.stadiumId) || getStadium(m.stadiumId);
                    return (
                      <div
                        key={m.id}
                        className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-xs hover:bg-[#F8FAFC]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-bold text-[#133463] tabular-nums w-20 shrink-0">
                            Jornada {m.round}
                          </span>
                          <div className="flex items-center gap-2 min-w-0">
                            {h && (
                              <ClubCrest
                                clubId={h.id}
                                logoUrl={h.logoUrl}
                                shortName={h.shortName}
                                primaryColor={h.primaryColor}
                                secondaryColor={h.secondaryColor}
                                shieldStyle={h.shieldStyle}
                                size={22}
                              />
                            )}
                            <span className="font-bold text-[#0F172A] truncate">
                              {h?.shortName || m.homeClubId}{' '}
                              {m.status === 'agendado' ? 'vs' : `${m.homeScore}–${m.awayScore}`}{' '}
                              {a?.shortName || m.awayClubId}
                            </span>
                            {a && (
                              <ClubCrest
                                clubId={a.id}
                                logoUrl={a.logoUrl}
                                shortName={a.shortName}
                                primaryColor={a.primaryColor}
                                secondaryColor={a.secondaryColor}
                                shieldStyle={a.shieldStyle}
                                size={22}
                              />
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-[#64748B] tabular-nums">
                            {formatShortDatePt(m.date)} · {m.time} · {s?.name || '—'}
                          </span>
                          <button
                            type="button"
                            onClick={() => openReportEditor(m)}
                            className="px-3 py-1.5 rounded bg-[#15803D] hover:bg-[#166534] text-white font-semibold cursor-pointer"
                          >
                            Relatório
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* =============== FICHA DO JOGO / TEMPO REAL =============== */}
          {activeTab === 'live_sheet' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="px-3 py-1.5 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
              >
                ← Voltar ao Painel Principal
              </button>
              <MatchesAdminModule />
            </div>
          )}

          {/* =============== RELATÓRIOS TAB =============== */}
          {activeTab === 'reports' && (
            <div className="bg-white border border-[#CBD5E1] rounded-xl overflow-hidden">
              <div className="bg-[#133463] text-white px-4 py-3 font-display font-bold text-sm">
                Relatórios de Jogos ({displayedMatches.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F1F5F9] text-[#334155] border-b border-[#E2E8F0]">
                    <tr>
                      <th className="py-2.5 px-4 text-start font-semibold">Jornada</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Jogo</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Data</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Estado</th>
                      <th className="py-2.5 px-4 text-end font-semibold">Acção</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {displayedMatches.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[#64748B]">
                          Nenhum jogo encontrado.
                        </td>
                      </tr>
                    ) : (
                      displayedMatches.map((m) => {
                        const rep = reportsByMatchId.get(m.id);
                        const h = getClub(m.homeClubId);
                        const a = getClub(m.awayClubId);
                        const status =
                          rep?.status === 'entregue' || (m.status === 'terminado' && m.validated)
                            ? 'Entregue'
                            : rep?.status === 'rascunho'
                            ? 'Rascunho'
                            : 'Pendente';
                        return (
                          <tr key={m.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-4 font-bold tabular-nums">Jornada {m.round}</td>
                            <td className="py-3 px-3 font-medium">
                              {h?.name || m.homeClubId} vs {a?.name || m.awayClubId}
                            </td>
                            <td className="py-3 px-3 tabular-nums text-[#64748B]">
                              {formatShortDatePt(m.date)}
                            </td>
                            <td className="py-3 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                                  status === 'Entregue'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : status === 'Rascunho'
                                    ? 'bg-blue-100 text-blue-800'
                                    : 'bg-amber-100 text-amber-900'
                                }`}
                              >
                                {status}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-end">
                              <button
                                type="button"
                                onClick={() => openReportEditor(m)}
                                className="px-3 py-1.5 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-semibold cursor-pointer"
                              >
                                {status === 'Entregue' ? 'Ver / Editar' : 'Preencher'}
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* =============== OCORRÊNCIAS TAB =============== */}
          {activeTab === 'incidents' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#CBD5E1] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-[#0F172A]">
                    Ocorrências e Incidentes
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Registo de incidentes de segurança, adeptos, relvado ou atrasos.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIncidentModal(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Registar Ocorrência
                </button>
              </div>

              <div className="bg-white border border-[#CBD5E1] rounded-xl divide-y divide-[#F1F5F9] text-xs">
                {store.incidents.length === 0 ? (
                  <div className="py-10 text-center text-[#64748B]">
                    Nenhuma ocorrência registada pelo delegado.
                  </div>
                ) : (
                  store.incidents.map((inc) => {
                    const match = state.matches.find((m) => m.id === inc.matchId);
                    const h = match ? getClub(match.homeClubId) : undefined;
                    const a = match ? getClub(match.awayClubId) : undefined;
                    return (
                      <div key={inc.id} className="px-4 py-3.5 flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1">
                          <p className="font-bold text-[#0F172A]">
                            {inc.category} ·{' '}
                            <span
                              className={
                                inc.severity === 'Alta'
                                  ? 'text-red-700'
                                  : inc.severity === 'Média'
                                  ? 'text-amber-700'
                                  : 'text-slate-600'
                              }
                            >
                              Gravidade {inc.severity}
                            </span>
                            {inc.minute ? ` · Min ${inc.minute}'` : ''}
                          </p>
                          <p className="text-[#334155]">{inc.description}</p>
                          <p className="text-[11px] text-[#64748B]">
                            {h && a ? `${h.shortName} vs ${a.shortName}` : inc.matchId} ·{' '}
                            {formatShortDatePt(inc.createdAt)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setStore((prev) => ({
                              ...prev,
                              incidents: prev.incidents.filter((i) => i.id !== inc.id),
                            }))
                          }
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                          aria-label="Eliminar ocorrência"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* =============== DOCUMENTOS TAB =============== */}
          {activeTab === 'documents' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#CBD5E1] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Categoria do documento"
                    value={docCategory}
                    onChange={(e) => setDocCategory(e.target.value as DelegateDocument['category'])}
                    className="h-9 border border-[#CBD5E1] rounded-lg px-3 bg-white font-semibold"
                  >
                    {(['Relatório', 'Acta', 'Checklist', 'Foto', 'Outro'] as const).map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white font-bold cursor-pointer">
                    <Upload className="w-4 h-4" /> Anexar Ficheiro
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleAttachDocument(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => handleDownloadMatchForm(nextMatch)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] hover:bg-[#F8FAFC] font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" /> Descarregar Formulário Oficial (CSV)
                </button>
              </div>

              <div className="bg-white border border-[#CBD5E1] rounded-xl divide-y divide-[#F1F5F9] text-xs">
                {store.documents.length === 0 ? (
                  <div className="py-10 text-center text-[#64748B]">
                    Ainda não existem documentos anexados.
                  </div>
                ) : (
                  store.documents.map((doc) => (
                    <div key={doc.id} className="px-4 py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">{doc.fileName}</p>
                        <p className="text-[11px] text-[#64748B] tabular-nums">
                          {doc.category} · {doc.fileSizeKb} KB · {formatShortDatePt(doc.uploadedAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {doc.dataUrl && (
                          <a
                            href={doc.dataUrl}
                            download={doc.fileName}
                            className="p-1.5 rounded hover:bg-[#F1F5F9] text-[#1D4ED8]"
                            aria-label="Descarregar"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setStore((prev) => ({
                              ...prev,
                              documents: prev.documents.filter((d) => d.id !== doc.id),
                            }))
                          }
                          className="p-1.5 rounded hover:bg-red-50 text-red-600 cursor-pointer"
                          aria-label="Remover"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* =============== COMUNICAÇÕES TAB =============== */}
          {activeTab === 'comms' && (
            <div className="bg-white border border-[#CBD5E1] rounded-xl overflow-hidden">
              <div className="bg-[#133463] text-white px-4 py-3 flex items-center justify-between">
                <span className="font-display font-bold text-sm">
                  Avisos e Comunicados ({delegateNotices.length})
                </span>
                <button
                  type="button"
                  onClick={markAllNoticesRead}
                  className="text-xs font-semibold text-sky-200 hover:text-white cursor-pointer"
                >
                  Marcar todas como lidas
                </button>
              </div>
              <div className="divide-y divide-[#F1F5F9]">
                {delegateNotices.map((n) => {
                  const isRead = store.readNoticeIds.includes(n.id);
                  return (
                    <div
                      key={n.id}
                      className={`px-4 py-3.5 text-xs ${isRead ? 'bg-white' : 'bg-[#F8FBFF]'}`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            n.tag === 'Importante'
                              ? 'bg-red-100 text-red-700'
                              : n.tag === 'Comunicado'
                              ? 'bg-blue-100 text-blue-700'
                              : 'bg-sky-100 text-sky-800'
                          }`}
                        >
                          {n.tag}
                        </span>
                        <span className="text-[11px] text-[#64748B] tabular-nums">
                          {formatShortDatePt(n.date)}
                        </span>
                      </div>
                      <p className="font-bold text-[#0F172A]">{n.title}</p>
                      <p className="text-[#475569] mt-0.5">{n.message}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* =============== CALENDÁRIO TAB =============== */}
          {activeTab === 'calendar' && (
            <div className="bg-white border border-[#CBD5E1] rounded-xl overflow-hidden">
              <div className="bg-[#133463] text-white px-4 py-3 font-display font-bold text-sm">
                Calendário — {selectedCompetition ? getCompetitionDisplayLabel(selectedCompetition) : 'Competição'}
              </div>
              <div className="divide-y divide-[#F1F5F9] text-xs">
                {competitionMatches.length === 0 ? (
                  <div className="py-10 text-center text-[#64748B]">
                    Sem jogos registados para esta competição.
                  </div>
                ) : (
                  [...competitionMatches]
                    .sort((a, b) => a.round - b.round || a.date.localeCompare(b.date))
                    .slice(0, 40)
                    .map((m) => {
                      const h = getClub(m.homeClubId);
                      const a = getClub(m.awayClubId);
                      const s = getStadium(h?.stadiumId || m.stadiumId) || getStadium(m.stadiumId);
                      return (
                        <div
                          key={m.id}
                          className="px-4 py-3 flex flex-wrap items-center justify-between gap-2"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-bold text-[#133463] tabular-nums w-20 shrink-0">
                              Jornada {m.round}
                            </span>
                            <span className="font-semibold text-[#0F172A] truncate">
                              {h?.shortName || m.homeClubId}{' '}
                              {m.status === 'agendado' ? 'vs' : `${m.homeScore}–${m.awayScore}`}{' '}
                              {a?.shortName || m.awayClubId}
                            </span>
                          </div>
                          <span className="text-[11px] text-[#64748B] tabular-nums">
                            {formatShortDatePt(m.date)} · {m.time} · {s?.name || '—'}
                          </span>
                        </div>
                      );
                    })
                )}
              </div>
            </div>
          )}

          {/* =============== REGULAMENTOS TAB =============== */}
          {activeTab === 'regulations' && (
            <div className="space-y-4">
              {seasonCompetitions.map((comp) => (
                <div
                  key={comp.id}
                  className="bg-white border border-[#CBD5E1] rounded-xl p-5 space-y-2 text-xs"
                >
                  <h3 className="font-display font-bold text-base text-[#0F172A]">
                    {getCompetitionDisplayLabel(comp)}
                  </h3>
                  <p className="text-[#475569] leading-relaxed whitespace-pre-line">
                    {comp.regulations ||
                      'Regulamento oficial conforme as normas da Federação Moçambicana de Futebol (FMF). Prazo de entrega do relatório do delegado: até 24 horas após o apito final.'}
                  </p>
                </div>
              ))}
            </div>
          )}

          {/* =============== SUPORTE TÉCNICO TAB =============== */}
          {activeTab === 'support' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!ticketSubject.trim()) return;
                  setPlatformSettings({
                    ...platformSettings,
                    tickets: [
                      {
                        id: uid('tkt'),
                        institution: `Delegado de Jogo · ${activeUser.name}`,
                        subject: ticketSubject.trim(),
                        priority: 'Alta',
                        status: 'Aberto',
                        createdAt: new Date().toISOString().slice(0, 10),
                      },
                      ...platformSettings.tickets,
                    ],
                  });
                  setTicketSubject('');
                  showToast('Pedido de suporte enviado ao Administrador da Plataforma.');
                }}
                className="bg-white border border-[#CBD5E1] rounded-xl p-4 flex flex-wrap gap-2.5 text-xs"
              >
                <input
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Descreva o pedido de suporte técnico..."
                  className="flex-1 min-w-[220px] border border-[#CBD5E1] rounded-lg px-3 py-2"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#133463] hover:bg-[#1D4ED8] text-white font-bold cursor-pointer"
                >
                  Enviar Pedido
                </button>
              </form>

              <div className="bg-white border border-[#CBD5E1] rounded-xl divide-y divide-[#F1F5F9] text-xs">
                {platformSettings.tickets.map((tkt) => (
                  <div key={tkt.id} className="px-4 py-3 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#0F172A]">{tkt.subject}</p>
                      <p className="text-[11px] text-[#64748B]">
                        {tkt.institution} · {tkt.createdAt}
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        tkt.status === 'Resolvido'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {tkt.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =============== PERFIL TAB =============== */}
          {activeTab === 'profile' && (
            <AccountSecurityModule variant="federation" onExitAdmin={onExitAdmin} />
          )}
        </main>
      </div>

      {/* =============== MODAL: RELATÓRIO DO JOGO =============== */}
      {showReportModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white border border-[#CBD5E1] rounded-xl max-w-xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl">
            <div className="bg-[#133463] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <h3 className="font-display font-bold text-base">Relatório Oficial do Delegado</h3>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">
                    Assistência Estimada
                  </span>
                  <input
                    type="number"
                    min={0}
                    value={reportForm.attendance}
                    onChange={(e) => setReportForm({ ...reportForm, attendance: e.target.value })}
                    placeholder="Ex.: 12500"
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Estado do Relvado</span>
                  <select
                    value={reportForm.pitchCondition}
                    onChange={(e) =>
                      setReportForm({
                        ...reportForm,
                        pitchCondition: e.target.value as DelegateReport['pitchCondition'],
                      })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="Excelente">Excelente</option>
                    <option value="Bom">Bom</option>
                    <option value="Razoável">Razoável</option>
                    <option value="Deficiente">Deficiente</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">
                    Avaliação de Segurança
                  </span>
                  <select
                    value={reportForm.securityRating}
                    onChange={(e) =>
                      setReportForm({
                        ...reportForm,
                        securityRating: e.target.value as DelegateReport['securityRating'],
                      })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="Excelente">Excelente</option>
                    <option value="Adequado">Adequado</option>
                    <option value="Insuficiente">Insuficiente</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 pt-5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={reportForm.punctualityOk}
                    onChange={(e) =>
                      setReportForm({ ...reportForm, punctualityOk: e.target.checked })
                    }
                    className="w-4 h-4 accent-[#15803D]"
                  />
                  <span className="font-semibold text-[#0F172A]">
                    Início e intervalo pontuais
                  </span>
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#334155] block mb-1">
                  Observações sobre a Arbitragem
                </span>
                <textarea
                  rows={2}
                  value={reportForm.refereeNotes}
                  onChange={(e) => setReportForm({ ...reportForm, refereeNotes: e.target.value })}
                  className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-[#334155] block mb-1">
                  Observações Gerais e Ocorrências
                </span>
                <textarea
                  rows={3}
                  value={reportForm.generalNotes}
                  onChange={(e) => setReportForm({ ...reportForm, generalNotes: e.target.value })}
                  className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => handleSaveReport(false)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-xs font-semibold cursor-pointer"
              >
                Guardar Rascunho
              </button>
              <button
                type="button"
                onClick={() => handleSaveReport(true)}
                className="px-4 py-2 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-bold cursor-pointer"
              >
                Submeter Relatório
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =============== MODAL: REGISTAR OCORRÊNCIA =============== */}
      {showIncidentModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveIncident}
            className="bg-white border border-[#CBD5E1] rounded-xl max-w-md w-full overflow-hidden shadow-xl"
          >
            <div className="bg-[#DC2626] text-white px-5 py-3.5 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Registar Ocorrência</h3>
              <button
                type="button"
                onClick={() => setShowIncidentModal(false)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Categoria</span>
                  <select
                    value={incidentDraft.category}
                    onChange={(e) =>
                      setIncidentDraft({
                        ...incidentDraft,
                        category: e.target.value as DelegateIncident['category'],
                      })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-2 bg-white"
                  >
                    {(['Segurança', 'Adeptos', 'Relvado', 'Atraso', 'Disciplina', 'Médico'] as const).map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      )
                    )}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Gravidade</span>
                  <select
                    value={incidentDraft.severity}
                    onChange={(e) =>
                      setIncidentDraft({
                        ...incidentDraft,
                        severity: e.target.value as DelegateIncident['severity'],
                      })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="Alta">Alta</option>
                    <option value="Média">Média</option>
                    <option value="Baixa">Baixa</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#334155] block mb-1">
                  Minuto (opcional)
                </span>
                <input
                  value={incidentDraft.minute}
                  onChange={(e) => setIncidentDraft({ ...incidentDraft, minute: e.target.value })}
                  placeholder="Ex.: 67"
                  className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-[#334155] block mb-1">Descrição</span>
                <textarea
                  required
                  rows={3}
                  value={incidentDraft.description}
                  onChange={(e) =>
                    setIncidentDraft({ ...incidentDraft, description: e.target.value })
                  }
                  placeholder="Descreva a ocorrência observada..."
                  className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowIncidentModal(false)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-bold cursor-pointer"
              >
                Guardar Ocorrência
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
