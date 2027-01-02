export type ClubAdminTab =
  | 'dashboard'
  | 'profile'
  | 'squad'
  | 'competitions'
  | 'matches'
  | 'news'
  | 'media'
  | 'documents'
  | 'stadium'
  | 'users'
  | 'reports'
  | 'settings';

export interface ClubTaskItem {
  id: string;
  clubId: string;
  title: string;
  dueLabel: string;
  urgency: 'hoje' | 'pendente' | 'normal';
  done: boolean;
  targetTab: ClubAdminTab;
}

export interface ClubDocumentItem {
  id: string;
  clubId: string;
  title: string;
  category: 'Licença Desportiva' | 'Seguro' | 'Certidão' | 'Acta' | 'Contrato' | 'Outro';
  fileName: string;
  fileSizeKb: number;
  validUntil?: string;
  status: 'Válido' | 'A expirar' | 'Pendente';
  dataUrl?: string;
  uploadedBy: string;
  uploadedAt: string;
}

export interface ClubEnrollmentRequest {
  id: string;
  clubId: string;
  competitionId: string;
  competitionName: string;
  divisionLabel: string;
  season: string;
  notes: string;
  status: 'Pendente de Validação' | 'Em Análise' | 'Documentação Necessária';
  requestedBy: string;
  requestedAt: string;
}

export interface ClubMatchPrepRecord {
  matchId: string;
  clubId: string;
  convokedPlayerIds: string[];
  kitColor: 'Principal' | 'Alternativo' | 'Terceiro';
  arrivalTime: string;
  captainName: string;
  notes: string;
  ready: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface ClubAuditEntry {
  id: string;
  clubId: string;
  kind: 'clube' | 'atleta' | 'tecnico' | 'noticia' | 'imagem' | 'documento' | 'inscricao' | 'jogo' | 'utilizador' | 'config';
  action: string;
  target: string;
  actorName: string;
  actorRole: string;
  at: string;
}

export interface ClubInfrastructureItem {
  id: string;
  clubId: string;
  name: string;
  condition: 'Operacional' | 'Manutenção' | 'Em Obras';
  notes: string;
}

export interface ClubAdminPreferences {
  clubId: string;
  publicEmailVisible: boolean;
  publicPhone: string;
  autoMatchPrepReminderDays: number;
  defaultKitHome: string;
  defaultKitAway: string;
}

export interface ClubAdminLocalStore {
  tasks: ClubTaskItem[];
  documents: ClubDocumentItem[];
  enrollmentRequests: ClubEnrollmentRequest[];
  matchPreps: Record<string, ClubMatchPrepRecord>;
  audit: ClubAuditEntry[];
  infrastructure: ClubInfrastructureItem[];
  preferences: Record<string, ClubAdminPreferences>;
}

const CLUB_ADMIN_STORAGE_KEY = 'mocambola_club_admin_portal_v1';

export function loadClubAdminStore(): ClubAdminLocalStore {
  try {
    const raw = localStorage.getItem(CLUB_ADMIN_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ClubAdminLocalStore>;
      return {
        tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
        documents: Array.isArray(parsed.documents) ? parsed.documents : [],
        enrollmentRequests: Array.isArray(parsed.enrollmentRequests) ? parsed.enrollmentRequests : [],
        matchPreps: parsed.matchPreps && typeof parsed.matchPreps === 'object' ? parsed.matchPreps : {},
        audit: Array.isArray(parsed.audit) ? parsed.audit : [],
        infrastructure: Array.isArray(parsed.infrastructure) ? parsed.infrastructure : [],
        preferences: parsed.preferences && typeof parsed.preferences === 'object' ? parsed.preferences : {},
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    tasks: [],
    documents: [],
    enrollmentRequests: [],
    matchPreps: {},
    audit: [],
    infrastructure: [],
    preferences: {},
  };
}

export function saveClubAdminStore(store: ClubAdminLocalStore): void {
  try {
    localStorage.setItem(CLUB_ADMIN_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export function formatDatePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const days = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${days[d.getDay()]}, ${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatShortDatePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}`;
}

export function formatRelativeTimePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const now = new Date();
  const timeStr = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  const isSameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (isSameDay) return `Hoje, ${timeStr}`;
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === y.getFullYear() &&
    d.getMonth() === y.getMonth() &&
    d.getDate() === y.getDate()
  ) {
    return `Ontem, ${timeStr}`;
  }
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]}, ${timeStr}`;
}

export function getDivisionLabel(tier?: string, category?: string): string {
  if (tier === '1_divisao') return '1.ª Divisão';
  if (tier === '2_divisao') return '2.ª Divisão';
  if (category === 'taca') return 'Taça Nacional';
  if (category === 'supertaca') return 'Supertaça';
  if (category === 'provincial') return 'Provincial';
  if (category === 'distrital') return 'Distrital';
  return 'Nacional';
}
