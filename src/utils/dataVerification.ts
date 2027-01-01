import {
  Club,
  ClubStaffCategory,
  Coach,
  DataSourceConnector,
  DataVerificationStatus,
  MocambolaState,
  Player,
} from '../types';

export const VERIFICATION_META: Record<
  DataVerificationStatus,
  { label: string; badgeClass: string; short: string }
> = {
  verificado: {
    label: 'Verificado',
    short: 'Verificado',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  pendente_verificacao: {
    label: 'Pendente de verificação',
    short: 'Pendente',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  desactualizado: {
    label: 'Desactualizado',
    short: 'Desactualizado',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  nao_disponivel: {
    label: 'Informação ainda não disponível',
    short: 'Não disponível',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export const STAFF_CATEGORY_LABELS: Record<ClubStaffCategory, string> = {
  direcao: 'Direcção',
  equipa_tecnica: 'Equipa Técnica',
  equipa_medica: 'Equipa Médica',
};

export const REGISTRATION_STATUS_LABELS: Record<
  NonNullable<Player['registrationStatus']>,
  string
> = {
  plantel_atual: 'Plantel actual',
  epoca_anterior: 'Época anterior',
  transferido: 'Transferido',
  sem_vinculo: 'Sem vínculo confirmado',
};

export const DEFAULT_DATA_SOURCES: DataSourceConnector[] = [
  {
    id: 'src-fmf',
    name: 'Federação Moçambicana de Futebol (FMF)',
    category: 'federacao',
    accessStatus: 'requer_autorizacao',
    termsNote:
      'Não existe API pública aberta confirmada. A integração automática depende de autorização formal e credenciais institucionais da FMF.',
  },
  {
    id: 'src-lmf',
    name: 'Liga Moçambicana de Futebol (LMF)',
    category: 'liga',
    accessStatus: 'requer_autorizacao',
    termsNote:
      'Requer protocolo de partilha de dados oficiais (calendários, fichas de jogo e listas de jogadores inscritos no Moçambola).',
  },
  {
    id: 'src-fifa-connect',
    name: 'FIFA Connect (Registos Federativos)',
    category: 'registo_oficial',
    accessStatus: 'requer_autorizacao',
    termsNote:
      'Integração prevista para dados sincronizados pela federação mediante aprovação e protecção de dados pessoais.',
  },
  {
    id: 'src-clubes',
    name: 'Bases de Dados Oficiais dos Clubes',
    category: 'clube',
    accessStatus: 'disponivel_manual',
    termsNote:
      'Os administradores autorizados de cada clube podem submeter e actualizar plantéis, equipas técnicas, dirigentes e fotos oficiais sujeitos a validação.',
  },
  {
    id: 'src-import-json',
    name: 'Importação Verificada (JSON)',
    category: 'plataforma_publica',
    accessStatus: 'disponivel_manual',
    termsNote:
      'Permite carregar lotes provenientes de fontes autorizadas com pré-visualização, detecção de duplicados e validação administrativa obrigatória.',
  },
];

export function getVerificationStatus(
  meta?: { verificationStatus?: DataVerificationStatus }
): DataVerificationStatus {
  return meta?.verificationStatus || 'pendente_verificacao';
}

export function getPlayerRegistrationStatus(
  player: Player
): NonNullable<Player['registrationStatus']> {
  if (player.registrationStatus) return player.registrationStatus;
  return 'plantel_atual';
}

export function getPlayerVerification(player: Player): DataVerificationStatus {
  if (player.dataMeta?.verificationStatus) return player.dataMeta.verificationStatus;
  if (player.fifaSyncStatus === 'sincronizado') return 'verificado';
  if (player.name.trim().toLowerCase() === 'vago') return 'nao_disponivel';
  return 'pendente_verificacao';
}

export function getCoachVerification(coach: Coach): DataVerificationStatus {
  return coach.dataMeta?.verificationStatus || 'pendente_verificacao';
}

export function getClubVerification(club: Club): DataVerificationStatus {
  return club.dataMeta?.verificationStatus || 'pendente_verificacao';
}

export function normalizePersonName(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export interface DuplicateCandidateGroup {
  key: string;
  entityType: 'jogador' | 'treinador' | 'dirigente';
  normalizedName: string;
  items: { id: string; name: string; clubId: string; extra?: string }[];
}

export function detectDuplicateProfiles(
  state: Pick<MocambolaState, 'players' | 'coaches' | 'clubStaff'>
): DuplicateCandidateGroup[] {
  const groups: DuplicateCandidateGroup[] = [];

  const scan = (
    entityType: 'jogador' | 'treinador' | 'dirigente',
    entries: { id: string; name: string; clubId: string; extra?: string }[]
  ) => {
    const map = new Map<string, { id: string; name: string; clubId: string; extra?: string }[]>();
    for (const item of entries) {
      const norm = normalizePersonName(item.name);
      if (!norm || norm === 'vago' || norm.length < 3) continue;
      const arr = map.get(norm) || [];
      arr.push(item);
      map.set(norm, arr);
    }
    for (const [norm, items] of map.entries()) {
      if (items.length > 1) {
        groups.push({
          key: `${entityType}:${norm}`,
          entityType,
          normalizedName: norm,
          items,
        });
      }
    }
  };

  scan(
    'jogador',
    state.players.map((p) => ({
      id: p.id,
      name: p.fullName || p.name,
      clubId: p.clubId,
      extra: `${p.position} · #${p.number}`,
    }))
  );
  scan(
    'treinador',
    state.coaches.map((c) => ({
      id: c.id,
      name: c.name,
      clubId: c.clubId,
      extra: c.license,
    }))
  );
  scan(
    'dirigente',
    (state.clubStaff || []).map((st) => ({
      id: st.id,
      name: st.fullName,
      clubId: st.clubId,
      extra: st.roleTitle,
    }))
  );

  return groups;
}

export function formatCareerHistoryLine(entry: string): {
  season: string;
  clubName: string;
  competitionName: string;
} {
  const yearMatch = entry.match(/\b(19|20)\d{2}(?:[-/](?:\d{2}|\d{4}))?\b/);
  const season = yearMatch ? yearMatch[0] : '—';
  const cleaned = yearMatch ? entry.replace(yearMatch[0], '').replace(/[()\-–·:]+/g, ' ').trim() : entry.trim();
  return {
    season,
    clubName: cleaned || entry,
    competitionName: 'Informação ainda não disponível',
  };
}
