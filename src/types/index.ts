export type CompetitionCategory =
  | 'nacional'
  | 'regional'
  | 'ii_divisao'
  | 'provincial'
  | 'distrital'
  | 'escolar'
  | 'taca'
  | 'feminino'
  | 'formacao'
  | 'amador'
  | 'particular'
  | 'africano';

export type SportType = 'futebol' | 'basquetebol' | 'futsal';

export type DivisionTier =
  | 'i_divisao'
  | 'ii_divisao'
  | 'iii_divisao'
  | 'regional'
  | 'provincial'
  | 'distrital'
  | 'taca'
  | 'especial';

export type TiebreakerCriterion =
  | 'confronto_direto_pontos'
  | 'confronto_direto_dg'
  | 'diferenca_golos'
  | 'golos_marcados'
  | 'vitorias'
  | 'menos_golos_sofridos';

export type LeagueLevel = 'nacional' | 'provincial' | 'distrital' | 'escolar';

export type AfricanLanguage = 'pt' | 'en' | 'fr' | 'ar' | 'sw';

export type CompetitionFormat =
  | 'liga_duas_voltas'
  | 'liga_uma_volta'
  | 'eliminatoria'
  | 'grupos_eliminatoria';

export type CompetitionStatus =
  | 'ativa'
  | 'planeada'
  | 'concluida'
  | 'em_desenvolvimento'
  | 'desativada'
  | 'arquivada';

export type Gender = 'Masculino' | 'Feminino' | 'Misto';

export type AgeGroup = 'Sénior' | 'Sub-20' | 'Sub-17' | 'Sub-17 Escolar' | 'Sub-15' | 'Sub-13' | 'Veteranos';

export type ShieldStyle = 'classic' | 'stripes' | 'sash' | 'halves' | 'circle' | 'chevron';

export type PlayerPosition = 'GR' | 'DEF' | 'MED' | 'AVA';

export type PlayerStatus = 'ativo' | 'lesionado' | 'suspenso';

export type MatchStatus = 'agendado' | 'em_direto' | 'terminado' | 'adiado' | 'cancelado';

export type MatchEventType =
  | 'golo'
  | 'penalti'
  | 'autogolo'
  | 'amarelo'
  | 'segundo_amarelo'
  | 'vermelho'
  | 'falta'
  | 'substituicao';

export type UserRole =
  | 'Administrador Global'
  | 'Administrador da Entidade Organizadora'
  | 'Gestor de Competição'
  | 'Administrador do Clube'
  | 'Editor do Clube'
  | 'Jornalista'
  | 'Gestor de Multimédia'
  | 'Treinador'
  | 'TI do Clube'
  | 'Árbitro'
  | 'Delegado de Jogo'
  | 'Visitante'
  | 'Jornalista ou Editor'
  | 'Adepto';

export type AdminModuleId =
  | 'dashboard'
  | 'competitions'
  | 'clubs'
  | 'players'
  | 'coaches'
  | 'calendar'
  | 'matches'
  | 'standings'
  | 'stats'
  | 'referees'
  | 'delegates'
  | 'access_pathway'
  | 'discipline'
  | 'transfers'
  | 'stadiums'
  | 'news'
  | 'media'
  | 'reports'
  | 'users'
  | 'platform_config'
  | 'platform_institutions'
  | 'platform_security'
  | 'platform_subscriptions'
  | 'platform_infra'
  | 'platform_maintenance'
  | 'platform_reports'
  | 'platform_support'
  | 'owner_account'
  | 'federation_settings'
  | 'federation_account'
  | 'schools'
  | 'school_teams'
  | 'league_switch'
  | 'fifa_connect';

export type PortalPageId =
  | 'home'
  | 'league'
  | 'matches'
  | 'standings'
  | 'stats'
  | 'clubs'
  | 'players'
  | 'competitions'
  | 'access_pathway'
  | 'african_league'
  | 'transfers'
  | 'news'
  | 'media';

export interface OrganizingEntity {
  id: string;
  name: string;
  shortName: string;
  level: 'global' | 'nacional' | 'provincial' | 'distrital' | 'escolar' | 'especial';
  province: string;
  parentId?: string;
  president: string;
  email: string;
}

export interface CompetitionGroup {
  id: string;
  name: string;
  zone?: 'Zona Norte' | 'Zona Centro' | 'Zona Sul' | 'Nacional';
  clubIds: string[];
}

export interface PromotionDecisionRecord {
  id: string;
  clubId: string;
  position: number;
  points: number;
  groupName?: string;
  targetCompetitionId?: string;
  targetTierLabel: string;
  licensingApproved: boolean;
  clubEligible: boolean;
  disciplinaryClear: boolean;
  homologated: boolean;
  eligible: boolean;
  approved: boolean;
  decisionNote?: string;
  decidedBy: string;
  decidedAt: string;
}

export interface Competition {
  id: string;
  name: string;
  shortName: string;
  category: CompetitionCategory;
  sport?: SportType;
  divisionTier?: DivisionTier;
  ageGroup: AgeGroup;
  gender: Gender;
  season: string;
  format: CompetitionFormat;
  entityId: string;
  province: string;
  status: CompetitionStatus;
  pointsWin: number;
  pointsDraw: number;
  pointsLoss: number;
  cafChampionsSlots: number;
  cafConfedSlots: number;
  relegationSlots: number;
  promotionSlots?: number;
  promotionTarget?: string;
  relegationTarget?: string;
  tiebreakers?: TiebreakerCriterion[];
  groups?: CompetitionGroup[];
  homologated?: boolean;
  homologatedAt?: string;
  homologatedBy?: string;
  promotionDecisions?: PromotionDecisionRecord[];
  regulations: string;
  clubIds: string[];
  currentRound: number;
  totalRounds: number;
  archived?: boolean;
  awaitingTeamsUpdate?: boolean;
  archivedAt?: string;
  promotedClubIds?: string[];
  relegatedClubIds?: string[];
  district?: string;
  schoolId?: string;
  leagueScope?: LeagueLevel;
  targetCompetitionId?: string;
  sourceCompetitionIds?: string[];
  publicDisabledReason?: string;
}

export interface ClubSeasonHistoryEntry {
  season: string;
  competitionId: string;
  competitionName: string;
  category: CompetitionCategory;
  province: string;
  district?: string;
  finalPosition?: number;
  points?: number;
  outcome: 'campeao' | 'promovido' | 'manutencao' | 'despromovido' | 'qualificado' | 'participante';
  movedToCompetitionId?: string;
  movedToCompetitionName?: string;
  recordedAt: string;
  recordedBy?: string;
}

export interface ClubMovementRecord {
  id: string;
  clubId?: string;
  clubName?: string;
  season: string;
  nextSeason: string;
  fromCompetitionId: string;
  fromCompetitionName: string;
  toCompetitionId: string;
  toCompetitionName: string;
  type: 'promocao' | 'despromocao' | 'enquadramento_territorial';
  position?: number;
  points?: number;
  decidedBy: string;
  decidedAt: string;
  note?: string;
}

export interface LeagueMovementProposal {
  id: string;
  type: 'despromocao' | 'promocao';
  clubId: string;
  clubName: string;
  province: string;
  district?: string;
  fromCompetitionId: string;
  fromCompetitionName: string;
  toCompetitionId: string;
  toCompetitionName: string;
  toCompetitionWillBeCreated?: boolean;
  season: string;
  nextSeason: string;
  position: number;
  points: number;
  status: 'pendente' | 'validada' | 'executada' | 'rejeitada' | 'bloqueada';
  blockingReasons: string[];
  warnings?: string[];
  decidedBy?: string;
  decidedAt?: string;
  note?: string;
}

export type LeagueVisibilityStatus = 'ativa' | 'desativada' | 'em_desenvolvimento' | 'arquivada';

export interface School {
  id: string;
  name: string;
  shortName: string;
  code?: string;
  province: string;
  district: string;
  city?: string;
  address?: string;
  director?: string;
  email?: string;
  phone?: string;
  contactEmail?: string;
  contactPhone?: string;
  studentCount?: number;
  teamsCount?: number;
  badgeUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  founded?: number;
  status?: 'ativo' | 'inativo';
}

export interface Club {
  id: string;
  name: string;
  shortName: string;
  city: string;
  province: string;
  district?: string;
  country?: string;
  founded: number;
  primaryColor: string;
  secondaryColor: string;
  shieldStyle: ShieldStyle;
  stadiumId: string;
  president: string;
  email: string;
  entityId: string;
  isWomen?: boolean;
  isSchoolTeam?: boolean;
  schoolId?: string;
  leagueScope?: LeagueLevel;
  titles: number;
  isAfricanChampion?: boolean;
  africanTitles?: number;
  internalId?: string;
  fifaClubId?: string;
  logoUrl?: string;
  nickname?: string;
  motto?: string;
  website?: string;
  socialLinks?: {
    facebook?: string;
    youtube?: string;
    instagram?: string;
    x?: string;
  };
  licensingApproved?: boolean;
  clubEligible?: boolean;
  seasonHistory?: ClubSeasonHistoryEntry[];
  movementLog?: ClubMovementRecord[];
  teamPhotoUrl?: string;
  teamPhotoCaption?: string;
  historySummary?: string;
  dataMeta?: DataSourceMeta;
  officialProtected?: boolean;
  officialVersion?: number;
  officialUpdatedAt?: string;
  officialUpdatedBy?: string;
  officialUpdatedByRole?: string;
  officialSyncedToCloud?: boolean;
}

export type ClubSaveSource =
  | 'initial_registration'
  | 'manual_authorized'
  | 'sync_automatic'
  | 'restore_backup';

export interface ClubSaveOptions {
  source?: ClubSaveSource;
  reason?: string;
}

export interface OfficialClubHistoryEntry {
  id: string;
  clubId: string;
  clubName: string;
  version: number;
  operationType:
    | 'registo_inicial'
    | 'atualizacao_autorizada'
    | 'restauracao_backup'
    | 'atualizacao_foto_equipa'
    | 'protecao_ativada'
    | 'bloqueio_sobrescrita';
  changedFields: string[];
  summary: string;
  reason?: string;
  previousLogoRef?: string;
  newLogoRef?: string;
  actorName: string;
  actorRole: string;
  actorEmail?: string;
  at: string;
  syncedToCloud?: boolean;
}

export interface OfficialClubBackupSnapshot {
  id: string;
  clubId: string;
  clubName: string;
  version: number;
  backupReason: string;
  snapshot: Partial<Club>;
  createdByName: string;
  createdByRole: string;
  createdByEmail?: string;
  at: string;
  syncedToCloud?: boolean;
}

export type DataVerificationStatus =
  | 'verificado'
  | 'pendente_verificacao'
  | 'desactualizado'
  | 'nao_disponivel';

export interface DataSourceMeta {
  sourceName?: string;
  sourceUrl?: string;
  verificationStatus?: DataVerificationStatus;
  lastUpdatedAt?: string;
  verifiedBy?: string;
  notes?: string;
}

export interface CareerTenureEntry {
  season: string;
  clubId?: string;
  clubName: string;
  competitionName?: string;
  role?: string;
  status?: 'atual' | 'anterior' | 'transferido' | 'sem_vinculo';
  verified?: boolean;
}

export interface PlayerSeasonStatsEntry {
  season: string;
  competitionId?: string;
  competitionName: string;
  clubId?: string;
  clubName?: string;
  appearances?: number;
  starts?: number;
  minutes?: number;
  goals?: number;
  assists?: number;
  yellowCards?: number;
  redCards?: number;
}

export type ClubStaffCategory = 'direcao' | 'equipa_tecnica' | 'equipa_medica';

export interface ClubStaffMember {
  id: string;
  internalId?: string;
  clubId: string;
  fullName: string;
  roleTitle: string;
  category: ClubStaffCategory;
  nationality?: string;
  photoUrl?: string;
  season?: string;
  status: 'ativo' | 'anterior' | 'suspenso' | 'sem_vinculo';
  achievements?: string[];
  careerHistory?: CareerTenureEntry[];
  dataMeta?: DataSourceMeta;
}

export interface DataSourceConnector {
  id: string;
  name: string;
  category: 'federacao' | 'liga' | 'clube' | 'registo_oficial' | 'plataforma_publica';
  accessStatus: 'ligada' | 'requer_autorizacao' | 'disponivel_manual' | 'indisponivel';
  endpointUrl?: string;
  lastSyncAt?: string;
  termsNote: string;
}

export interface ProfileAuditRecord {
  id: string;
  entityType: 'clube' | 'jogador' | 'treinador' | 'dirigente';
  entityId: string;
  entityName: string;
  field: string;
  action: string;
  actorName: string;
  actorRole: string;
  at: string;
}

export interface Team {
  id: string;
  clubId: string;
  name: string;
  ageGroup: AgeGroup;
  gender: Gender;
  coachId?: string;
}

export interface Player {
  id: string;
  name: string;
  number: number;
  position: PlayerPosition;
  nationality: string;
  age: number;
  heightCm: number;
  preferredFoot: 'Direito' | 'Esquerdo' | 'Ambos';
  clubId: string;
  teamId?: string;
  status: PlayerStatus;
  photoUrl?: string;
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  minutes: number;
  saves: number;
  yellowCards: number;
  redCards: number;
  history: string[];
  leagueScope?: LeagueLevel;
  schoolId?: string;
  internalId?: string;
  fifaId?: string;
  birthDate?: string;
  registrationSource?: PlayerRegistrationSource;
  fifaSyncStatus?: FifaSyncStatus;
  fifaSyncedAt?: string;
  tacticalRole?: string;
  fullName?: string;
  sportingName?: string;
  squadSeason?: string;
  registrationStatus?: 'plantel_atual' | 'epoca_anterior' | 'transferido' | 'sem_vinculo';
  appearances?: number;
  starts?: number;
  careerHistory?: CareerTenureEntry[];
  seasonStats?: PlayerSeasonStatsEntry[];
  dataMeta?: DataSourceMeta;
}

export type PlayerRegistrationSource =
  | 'fifa_connect'
  | 'fmf'
  | 'clube'
  | 'provincial_distrital'
  | 'formacao';

export type FifaSyncStatus =
  | 'aguardar_configuracao'
  | 'sincronizado'
  | 'associado'
  | 'pendente';

export interface FifaConnectPlayerRecord {
  id: string;
  internalId: string;
  fifaId?: string;
  fullName: string;
  normalizedName: string;
  nationality: string;
  birthDate?: string;
  position: PlayerPosition;
  photoUrl?: string;
  clubInternalId?: string;
  fifaClubId?: string;
  clubName?: string;
  registrationSource: PlayerRegistrationSource;
  syncStatus: FifaSyncStatus;
  sportsHistory: string[];
  ownerUid: string;
  updatedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FifaConnectClubRecord {
  id: string;
  internalId: string;
  fifaClubId?: string;
  name: string;
  shortName?: string;
  province?: string;
  country: string;
  syncStatus: FifaSyncStatus;
  ownerUid: string;
  updatedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FifaConnectSyncLogRecord {
  id: string;
  mode: 'manual' | 'automatico' | 'incremental' | 'teste_ligacao' | 'associacao_interna';
  status: 'aguardar_configuracao' | 'sucesso' | 'parcial' | 'erro';
  message: string;
  playersImported: number;
  clubsImported: number;
  recordsUpdated: number;
  duplicatesPrevented: number;
  errorCount: number;
  errorDetails: string[];
  ownerUid: string;
  triggeredByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface FifaConnectConfigRecord {
  id: string;
  autoSyncEnabled: boolean;
  syncIntervalMinutes: number;
  incrementalCursor?: string;
  connectionStatus: 'aguardar_configuracao' | 'ligado' | 'erro';
  lastSyncStatus?: string;
  ownerUid: string;
  updatedByEmail: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Coach {
  id: string;
  name: string;
  license: 'CAF Pro' | 'CAF A' | 'CAF B' | 'CAF C' | 'Nacional' | 'Licença Escolar N1' | 'Licença Escolar N2';
  nationality: string;
  clubId: string;
  experienceYears: number;
  status: 'ativo' | 'disponivel' | 'suspenso';
  photoUrl?: string;
  history: string[];
  leagueScope?: LeagueLevel;
  schoolId?: string;
  roleTitle?: string;
  roleCategory?: ClubStaffCategory;
  careerHistory?: CareerTenureEntry[];
  achievements?: string[];
  dataMeta?: DataSourceMeta;
}

export interface MatchEvent {
  id: string;
  minute: number;
  type: MatchEventType;
  clubId: string;
  playerId?: string;
  playerName: string;
  detail?: string;
  reason?: string;
  competitionId?: string;
  season?: string;
  validated?: boolean;
  recordedAt?: string;
  recordedBy?: string;
  annulled?: boolean;
  annulledReason?: string;
  annulledBy?: string;
  annulledAt?: string;
  correctedBy?: string;
  correctedAt?: string;
  originalType?: MatchEventType;
  originalMinute?: number;
}

export interface CompetitionDisciplineRules {
  id: string;
  competitionId: string;
  season: string;
  yellowCardLimit: number;
  yellowAccumulationBanMatches: number;
  requireValidationForYellowBan: boolean;
  secondYellowBanMatches: number;
  secondYellowCountsTowardYellowAccumulation: boolean;
  directRedDefaultMinBan: number;
  requireValidationForDirectRed: boolean;
  carryoverBetweenCompetitions: boolean;
  carryoverBetweenSeasons: boolean;
  configured: boolean;
  automaticBlockingActive: boolean;
  updatedAt?: string;
  updatedBy?: string;
  notes?: string;
}

export type DisciplinarySanctionOrigin =
  | 'acumulacao_amarelos'
  | 'segundo_amarelo'
  | 'vermelho_directo'
  | 'processo_disciplinar';

export type DisciplinarySanctionStatus =
  | 'pendente_validacao'
  | 'em_cumprimento'
  | 'cumprida'
  | 'anulada';

export interface DisciplinarySanction {
  id: string;
  playerId: string;
  playerName: string;
  clubId: string;
  competitionId: string;
  season: string;
  origin: DisciplinarySanctionOrigin;
  triggerMatchId?: string;
  triggerEventId?: string;
  triggerDate?: string;
  triggerMinute?: number;
  reason: string;
  matchesBanned: number;
  status: DisciplinarySanctionStatus;
  validatedBy?: string;
  validatedAt?: string;
  validationNote?: string;
  legacyCaseId?: string;
}

export interface DisciplinaryAppealRecord {
  id: string;
  sanctionId: string;
  playerId: string;
  playerName: string;
  clubId: string;
  competitionId: string;
  season: string;
  submittedBy: string;
  submittedAt: string;
  grounds: string;
  decision: 'pendente' | 'mantida' | 'reduzida' | 'anulada';
  adjustedMatchesBanned?: number;
  decisionNote?: string;
  decidedBy?: string;
  decidedAt?: string;
}

export interface CardAuditEntry {
  id: string;
  action:
    | 'registo'
    | 'segundo_amarelo_auto'
    | 'corrigido'
    | 'anulado'
    | 'sancao_validada'
    | 'recurso_registado'
    | 'recurso_decidido'
    | 'regulamento_atualizado';
  matchId?: string;
  eventId?: string;
  sanctionId?: string;
  competitionId?: string;
  season?: string;
  playerId?: string;
  playerName?: string;
  clubId?: string;
  actorName: string;
  actorRole: string;
  at: string;
  details: string;
}

export interface AdministrativeMatchDecision {
  applied: boolean;
  penalizedClubId: string;
  winnerClubId: string;
  originalHomeScore: number;
  originalAwayScore: number;
  reason: string;
  responsibleEntity: string;
  decidedAt: string;
  decidedBy: string;
}

export interface Match {
  id: string;
  competitionId: string;
  round: number;
  roundLabel?: string;
  groupName?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  stadiumId: string;
  homeClubId: string;
  awayClubId: string;
  homeScore: number;
  awayScore: number;
  status: MatchStatus;
  cancelReason?: string;
  administrativeResult?: AdministrativeMatchDecision;
  minute?: number;
  liveStartedAt?: number;
  livePausedAt?: number;
  extraTimeMinutes?: number;
  validated: boolean;
  refereeId?: string;
  delegateId?: string;
  delegateName?: string;
  broadcast?: string;
  attendance?: number;
  events: MatchEvent[];
  report?: string;
  homePossession?: number;
  homeShots?: number;
  awayShots?: number;
  homeCorners?: number;
  awayCorners?: number;
  homeCalledUpIds?: string[];
  awayCalledUpIds?: string[];
}

export interface Referee {
  id: string;
  name: string;
  category: 'FIFA' | 'Nacional' | 'Provincial' | 'Distrital';
  province: string;
  matchesOfficiated: number;
  status: 'ativo' | 'indisponivel';
  phone: string;
}

export type DelegateCategory =
  | 'FMF Nacional'
  | 'FMF Provincial'
  | 'FMF Distrital'
  | 'Comissário CAF/FIFA';

export interface MatchDelegate {
  id: string;
  name: string;
  category: DelegateCategory;
  province: string;
  city?: string;
  stadiumIds: string[]; // campos/estádios onde atua
  phone: string;
  email: string;
  licenseNumber: string;
  experienceYears: number;
  matchesAssigned: number;
  status: 'ativo' | 'em_servico' | 'indisponivel';
  appointedBy: string;
  notes?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export interface DisciplinaryCase {
  id: string;
  playerName: string;
  clubId: string;
  competitionId: string;
  offense: string;
  sanction: string;
  matchesBanned: number;
  fineMzn: number;
  date: string;
  status: 'aberto' | 'em_cumprimento' | 'concluido';
}

export interface Transfer {
  id: string;
  playerId?: string;
  playerName: string;
  position: PlayerPosition;
  fromClubId: string;
  toClubId: string;
  type: 'definitiva' | 'emprestimo' | 'livre';
  feeMzn: string;
  date: string;
  season: string;
  status: 'concluida' | 'pendente' | 'rejeitada';
}

export interface Stadium {
  id: string;
  name: string;
  city: string;
  province: string;
  country?: string;
  capacity: number;
  surface: 'Relva Natural' | 'Relva Sintética' | 'Híbrida';
  lighting: boolean;
  status: 'operacional' | 'manutencao' | 'interdito';
}

export type NewsCategory =
  | 'Moçambola'
  | 'Taça'
  | 'Feminino'
  | 'Formação'
  | 'Comunicado'
  | 'Transferências';

export type VisualTheme = 'coral' | 'pitch' | 'floodlight' | 'gold' | 'navy' | 'crimson' | 'emerald';

export type EditorialStatus = 'rascunho' | 'pendente' | 'publicado' | 'rejeitado';

export interface NewsMediaAttachment {
  id: string;
  type: 'image' | 'video';
  url: string;
  name?: string;
  duration?: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: NewsCategory;
  author: string;
  date: string;
  featured: boolean;
  competitionId?: string;
  clubId?: string;
  status?: EditorialStatus;
  submittedBy?: string;
  reviewNote?: string;
  imageUrl?: string;
  attachments?: NewsMediaAttachment[];
  visualTheme: VisualTheme;
  tagLine?: string;
  leagueScope?: LeagueLevel;
  province?: string;
  district?: string;
  schoolId?: string;
}

export interface MediaItem {
  id: string;
  title: string;
  type: 'video' | 'foto' | 'destaque';
  category: NewsCategory;
  duration: string;
  date: string;
  views: number;
  description: string;
  visualTheme: VisualTheme;
  competitionId?: string;
  clubId?: string;
  status?: EditorialStatus;
  mediaUrl?: string;
  galleryCount?: number;
  author?: string;
  featured?: boolean;
  leagueScope?: LeagueLevel;
  province?: string;
  district?: string;
  schoolId?: string;
}

export type SystemNotificationType =
  | 'golo'
  | 'jogo'
  | 'cartao'
  | 'noticia'
  | 'transferencia'
  | 'disciplina'
  | 'multimedia'
  | 'competicao';

export interface PublicNotificationPrefs {
  goals: boolean;
  matches: boolean;
  cards: boolean;
  news: boolean;
  transfers: boolean;
  onlyFavoriteTeam: boolean;
  soundEnabled: boolean;
  browserPush: boolean;
}

export interface SystemNotification {
  id: string;
  type: SystemNotificationType;
  title: string;
  message: string;
  createdAt: string;
  clubIds?: string[];
  competitionId?: string;
  matchId?: string;
  newsId?: string;
  mediaId?: string;
  priority: 'urgente' | 'alta' | 'normal';
  readByUserIds: string[];
}

export interface UserInteractionItem {
  id: string;
  type: 'noticia_guardada' | 'comentario' | 'sondagem' | 'equipa_favorita' | 'competicao_favorita' | 'perfil';
  title: string;
  detail?: string;
  targetId?: string;
  createdAt: string;
}

export interface NewsComment {
  id: string;
  newsId: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  content: string;
  createdAt: string;
  status: 'ativo' | 'oculto';
}

export interface PollOption {
  id: string;
  label: string;
  votes: number;
}

export interface PollItem {
  id: string;
  question: string;
  competitionId?: string;
  closesAt: string;
  active: boolean;
  options: PollOption[];
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target?: string;
  createdAt: string;
  severity: 'info' | 'alerta' | 'critico';
}

export interface UserAccount {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: UserRole;
  entityId?: string;
  clubId?: string;
  favoriteClubId?: string;
  favoriteClubIds?: string[];
  favoriteCompetitionIds?: string[];
  savedNewsIds?: string[];
  pollVotes?: Record<string, string>;
  interactionHistory?: UserInteractionItem[];
  country?: string;
  province?: string;
  district?: string;
  schoolId?: string;
  allowedLeagues?: LeagueLevel[];
  emailVerified?: boolean;
  termsAcceptedAt?: string;
  passwordHash?: string;
  passwordSalt?: string;
  activationToken?: string;
  activationStatus?: 'pendente' | 'ativa';
  notificationPrefs?: PublicNotificationPrefs;
  status: 'ativo' | 'inativo';
  lastLogin: string;
  createdBy?: string;
  customPermissions?: AdminModuleId[];
}

export interface StandingRow {
  position: number;
  clubId: string;
  clubName: string;
  shortName: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDiff: number;
  points: number;
  form: ('V' | 'E' | 'D')[];
  groupId?: string;
  groupName?: string;
  zoneStatus?: 'campeao' | 'qualificado' | 'manutencao' | 'despromocao';
  adminLosses?: number;
}

export interface PlayerSeasonArchiveEntry {
  playerId: string;
  name: string;
  number: number;
  position: PlayerPosition;
  clubId: string;
  goals: number;
  assists: number;
  shots: number;
  passes: number;
  minutes: number;
  saves: number;
  yellowCards: number;
  redCards: number;
}

export interface PlayerSeasonArchive {
  season: string;
  archivedAt: string;
  players: PlayerSeasonArchiveEntry[];
}

export interface MocambolaState {
  entities: OrganizingEntity[];
  competitions: Competition[];
  clubs: Club[];
  schools?: School[];
  teams: Team[];
  players: Player[];
  coaches: Coach[];
  matches: Match[];
  referees: Referee[];
  delegates?: MatchDelegate[];
  discipline: DisciplinaryCase[];
  transfers: Transfer[];
  stadiums: Stadium[];
  news: NewsArticle[];
  newsComments?: NewsComment[];
  polls?: PollItem[];
  auditLogs?: AuditLogEntry[];
  commentsEnabled?: boolean;
  media: MediaItem[];
  users: UserAccount[];
  activeUserId: string;
  publicUserId: string | null;
  notifications: SystemNotification[];
  lastNotificationPurgeDate?: string;
  activeSeasonYear?: number;
  lastRolloverDate?: string;
  archivedSeasons?: string[];
  playerSeasonArchives?: PlayerSeasonArchive[];
  rolePermissions?: Partial<Record<UserRole, AdminModuleId[]>>;
  activeLeagueScope?: LeagueLevel;
  activeLeagueProvince?: string;
  activeLeagueDistrict?: string;
  activeLeagueSchoolId?: string;
  leagueVisibility?: Partial<Record<LeagueLevel | 'africano', LeagueVisibilityStatus>>;
  movementLog?: ClubMovementRecord[];
  clubStaff?: ClubStaffMember[];
  dataSources?: DataSourceConnector[];
  profileAuditHistory?: ProfileAuditRecord[];
  officialClubHistory?: OfficialClubHistoryEntry[];
  officialClubBackups?: OfficialClubBackupSnapshot[];
  competitionDisciplineRules?: CompetitionDisciplineRules[];
  disciplinarySanctions?: DisciplinarySanction[];
  disciplinaryAppeals?: DisciplinaryAppealRecord[];
  cardAuditLog?: CardAuditEntry[];
  mocambolaAccessEditions?: MocambolaAccessEdition[];
  clubEnrollments?: ClubDivisionEnrollment[];
  divisionCorrectionLog?: DivisionCorrectionRecord[];
}

export interface ClubDivisionEnrollment {
  id: string;
  clubId: string;
  competitionId: string;
  divisionId: DivisionTier;
  season: string;
  status: 'ativo' | 'promovido' | 'despromovido' | 'historico';
  groupName?: string;
  previousDivisionId?: DivisionTier;
  previousCompetitionId?: string;
  validatedBy?: string;
  validatedAt?: string;
  note?: string;
}

export interface DivisionCorrectionRecord {
  id: string;
  timestamp: string;
  type:
    | 'club_removed_wrong_division'
    | 'club_overlap_resolved'
    | 'group_overlap_resolved'
    | 'match_removed_cross_division'
    | 'match_flagged_historical_cross_division'
    | 'enrollment_synced';
  description: string;
  clubId?: string;
  matchId?: string;
  competitionId: string;
  fromDivisionId?: DivisionTier;
  toDivisionId?: DivisionTier;
  season: string;
}

export type AccessRegion = 'Norte' | 'Centro' | 'Sul';

export type AccessSeries = 'A' | 'B';

export interface AccessRegionalFinal {
  region: AccessRegion;
  seriesAWinnerClubId?: string;
  seriesAWinnerName?: string;
  seriesBWinnerClubId?: string;
  seriesBWinnerName?: string;
  firstLegHomeScore?: number;
  firstLegAwayScore?: number;
  secondLegHomeScore?: number;
  secondLegAwayScore?: number;
  penaltiesNote?: string;
  winnerClubId?: string;
  winnerName?: string;
  status: 'pendente' | 'agendada' | 'concluida';
}

export interface AccessPouleEntry {
  id: string;
  clubId?: string;
  clubName: string;
  province: string;
  region: AccessRegion;
  series: AccessSeries;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  qualifiedFromPosition?: number;
}

export interface AccessProvincialStandingRow {
  position: number;
  clubName: string;
  clubId?: string;
  played?: number;
  won?: number;
  drawn?: number;
  lost?: number;
  gf?: number;
  ga?: number;
  gd?: number;
  points?: number;
  note?: string;
}

export interface AccessProvincialQualification {
  province: string;
  region: AccessRegion;
  quota: number;
  qualifiedClubNames: string[];
  championName?: string;
  championPoints?: number;
  totalTeams?: number;
  sampleClubs?: string[];
  notes?: string;
  competitionTitle?: string;
  sourceLabel?: string;
  standingsIsPartial?: boolean;
  highlights?: string[];
  standings?: AccessProvincialStandingRow[];
}

export interface AccessPromotedClub {
  region: AccessRegion;
  clubId?: string;
  clubName: string;
  province: string;
}

export interface MocambolaAccessEdition {
  id: string;
  seasonLabel: string;
  targetSeason: string;
  isHistorical: boolean;
  status: 'em_curso' | 'concluida' | 'planeada';
  defaultTeamsPerProvince: number;
  promotionsPerRegion: number;
  totalPromotions: number;
  finalLegs: 1 | 2;
  regulationsNote?: string;
  provincialQuotas: AccessProvincialQualification[];
  pouleEntries: AccessPouleEntry[];
  regionalFinals: Record<AccessRegion, AccessRegionalFinal>;
  promotedClubs: AccessPromotedClub[];
  updatedAt?: string;
}

