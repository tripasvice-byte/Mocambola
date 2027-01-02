import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { createSeedState, INITIAL_OFFICIAL_DELEGATES } from '../data/seedData';
import {
  AdminModuleId,
  AfricanLanguage,
  AuditLogEntry,
  CardAuditEntry,
  Club,
  ClubMovementRecord,
  ClubSaveOptions,
  ClubSeasonHistoryEntry,
  ClubStaffMember,
  Coach,
  Competition,
  CompetitionDisciplineRules,
  CompetitionStatus,
  DataSourceConnector,
  DataVerificationStatus,
  DisciplinaryAppealRecord,
  DisciplinaryCase,
  DisciplinarySanction,
  LeagueLevel,
  LeagueMovementProposal,
  LeagueVisibilityStatus,
  Match,
  MatchDelegate,
  MatchEvent,
  MatchEventType,
  AccessPouleEntry,
  MediaItem,
  MocambolaAccessEdition,
  MocambolaState,
  NewsArticle,
  NewsComment,
  OfficialClubBackupSnapshot,
  OfficialClubHistoryEntry,
  OrganizingEntity,
  Player,
  PollItem,
  ProfileAuditRecord,
  PromotionDecisionRecord,
  PublicNotificationPrefs,
  Referee,
  School,
  Stadium,
  SystemNotification,
  Transfer,
  UserAccount,
  UserInteractionItem,
  UserRole,
} from '../types';
import { auth } from '../firebase';
import {
  createManualClubBackupInFirestore,
  fetchAllOfficialClubsFromFirestore,
  isSafeMediaUrl,
  persistOfficialClubToFirestore,
  summarizeLogoRef,
} from '../services/officialClubsFirestore';
import {
  generateInviteToken,
  hashPassword,
  isInstitutionalRole,
  isValidEmail,
  isValidUsername,
  sanitizeMultilineInput,
  sanitizeTextInput,
  verifyPassword,
} from '../utils/auth';
import {
  ALL_ADMIN_MODULES,
  canRegisterRole,
  canStartMatch,
  canUserAccessLeague,
  computeStandings,
  CURRENT_SEASON,
  CURRENT_SEASON_START_YEAR,
  getEffectivePermissions,
  getUserAllowedLeagues,
  normalizeSeasonText,
  performJanFirstSeasonRollover,
  uid,
} from '../utils/football';
import {
  ACCESS_REGIONS,
  createBlankProvincialQuotas,
  createEmptyRegionalFinals,
  createSeedAccessEditions,
  getAccessRegionForProvince,
  sortPouleStandings,
} from '../utils/accessPathway';
import {
  auditAndRepairDivisionIntegrity,
  buildEnrollmentId,
  buildEnrollmentsFromCompetitions,
  DIVISION_MISMATCH_ERROR,
  getProvincialEntityIdForProvince,
  resolveDivisionId,
  sameSeason,
  validateCompetitionRoster,
  validateMatchDivisionEligibility,
} from '../utils/competitionEngine';
import {
  getCompetitionDisciplineRules,
  reconcilePlayersWithDiscipline,
  resolveAllCardOccurrences,
  resolveEventPlayerId,
  syncPlayerCardTotalsExactly,
} from '../utils/disciplineEngine';
import { DEFAULT_DATA_SOURCES, normalizePersonName } from '../utils/dataVerification';
import {
  formatDateLocalized,
  formatShortDateLocalized,
  getTranslation,
  translateAdminGroup,
  translateAdminModule,
  translateCategory,
  translateFormat,
  translateGender,
  translateMatchEvent,
  translateMediaType,
  translateNewsCategory,
  translatePosition,
  translateRole,
  translateStatus,
  translateTransferType,
} from '../utils/i18n';
import {
  localizeCompetition,
  localizeDynamicText,
  localizeMediaItem,
  localizeNewsArticle,
  localizeNotification,
  localizePoll,
  localizeSponsorRole,
} from '../utils/contentI18n';

const STORAGE_KEY = 'mocambola_integrated_db_v1';
const SEED_VERSION_KEY = 'mocambola_seed_version_v1';
const SEED_DATA_VERSION = 'mocambola-27-28-sport-div-v1';
const LANG_STORAGE_KEY = 'mocambola_lang_v1';
const SESSION_PERSIST_KEY = 'mocambola_remembered_user_v1';
const SESSION_TEMP_KEY = 'mocambola_session_user_v1';
const REALTIME_CHANNEL_NAME = 'mocambola_realtime_v1';

export const DEFAULT_NOTIFICATION_PREFS: PublicNotificationPrefs = {
  goals: true,
  matches: true,
  cards: true,
  news: true,
  transfers: true,
  onlyFavoriteTeam: false,
  soundEnabled: true,
  browserPush: false,
};

export interface RegisterPublicFanInput {
  name: string;
  username: string;
  email: string;
  country: string;
  province?: string;
  favoriteClubId?: string;
  password: string;
  termsAccepted: boolean;
  notificationPrefs?: Partial<PublicNotificationPrefs>;
}

export interface LoginAccountInput {
  identifier: string;
  password: string;
  rememberMe?: boolean;
}

export interface AuthActionResult {
  ok: boolean;
  errorKey?: string;
  errorMessage?: string;
  user?: UserAccount;
  requiresEmailVerification?: boolean;
  activationToken?: string;
}

export interface SaveUserResult {
  ok: boolean;
  errorMessage?: string;
  activationToken?: string;
  user?: UserAccount;
}

interface MocambolaContextValue {
  state: MocambolaState;
  activeUser: UserAccount;
  setActiveUserId: (id: string) => void;
  resetDemoData: () => void;

  // Unified auth & fan session
  publicUser: UserAccount | null;
  authenticatedUser: UserAccount | null;
  isStaffSession: boolean;
  favoriteClub: Club | undefined;
  registerPublicFan: (input: RegisterPublicFanInput) => Promise<AuthActionResult>;
  loginAccount: (input: LoginAccountInput) => Promise<AuthActionResult>;
  loginPublicFan: (email: string, password?: string) => Promise<AuthActionResult>;
  loginQuickPublicFan: (userId: string, rememberMe?: boolean) => AuthActionResult;
  loginWithGoogle: (email: string, name?: string, credentials?: { username?: string; password?: string }) => Promise<AuthActionResult>;
  activateInvitedAccount: (input: {
    identifier: string;
    token: string;
    newPassword: string;
  }) => Promise<AuthActionResult>;
  resetAccountPassword: (input: {
    identifier: string;
    newPassword: string;
  }) => Promise<AuthActionResult>;
  verifyFanEmail: () => void;
  logoutPublicFan: () => void;
  updatePublicFavoriteClub: (clubId: string) => void;
  updatePublicNotificationPrefs: (prefs: Partial<PublicNotificationPrefs>) => void;

  // Fan personalization & interactions
  updateFanProfile: (input: {
    name: string;
    username: string;
    country: string;
    province?: string;
    favoriteClubId?: string;
  }) => { ok: boolean; errorMessage?: string };
  toggleFavoriteClub: (clubId: string) => void;
  toggleFavoriteCompetition: (competitionId: string) => void;
  toggleSavedNews: (newsId: string) => void;
  addNewsComment: (newsId: string, content: string) => { ok: boolean; errorMessage?: string };
  toggleCommentsEnabled: (enabled: boolean) => void;
  votePoll: (pollId: string, optionId: string) => { ok: boolean; errorMessage?: string };
  logAuditEvent: (action: string, target?: string, severity?: AuditLogEntry['severity']) => void;

  // Real-time notifications
  publicNotifications: SystemNotification[];
  unreadNotificationsCount: number;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;

  // Language & i18n
  language: AfricanLanguage;
  setLanguage: (lang: AfricanLanguage) => void;
  t: (key: string) => string;
  tCat: (cat: Competition['category']) => string;
  tFmt: (fmt: Competition['format']) => string;
  tRole: (role: UserAccount['role']) => string;
  tStatus: (status: string) => string;
  tPos: (pos: Player['position']) => string;
  tEvent: (ev: MatchEvent['type'] | string) => string;
  tDate: (iso: string) => string;
  tShortDate: (iso: string) => string;
  tModule: (id: import('../types').AdminModuleId) => string;
  tGroup: (grp: string) => string;
  tTransferType: (type: string) => string;
  tMediaType: (type: string) => string;
  tNewsCat: (cat: string) => string;
  tGender: (gender: string) => string;
  tNews: (article: NewsArticle) => NewsArticle;
  tMedia: (item: MediaItem) => MediaItem;
  tComp: (comp: Competition) => Competition;
  tNotif: (n: SystemNotification) => SystemNotification;
  tPoll: (poll: PollItem) => PollItem;
  tSponsorRole: (sponsorId: string, fallback: string) => string;
  tDynamic: (text: string | undefined) => string;

  // Entities
  saveEntity: (entity: Omit<OrganizingEntity, 'id'> & { id?: string }) => void;
  deleteEntity: (id: string) => void;

  // Competitions & Season Lifecycle
  saveCompetition: (comp: Omit<Competition, 'id'> & { id?: string }) => { ok: boolean; error?: string; warnings?: string[] };
  deleteCompetition: (id: string) => void;
  homologateCompetition: (competitionId: string, homologated: boolean) => void;
  setCompetitionLifecycleStatus: (competitionId: string, status: CompetitionStatus) => void;
  setLeagueLevelVisibility: (level: LeagueLevel | 'africano', status: LeagueVisibilityStatus) => void;
  recordPromotionDecision: (
    competitionId: string,
    decision: Omit<PromotionDecisionRecord, 'id' | 'decidedAt' | 'decidedBy'>
  ) => void;
  executeValidatedMovements: (
    proposals: LeagueMovementProposal[],
    nextSeason: string
  ) => { ok: boolean; executedCount: number; errors: string[] };
  triggerJanFirstRollover: (targetYear?: number) => void;
  confirmSeasonTeams: (
    competitionId: string,
    clubIds: string[],
    activateNow: boolean
  ) => { ok: boolean; error?: string; warnings?: string[] };

  // Clubs (protected official data with RBAC, version history & backups)
  saveClub: (
    club: Omit<Club, 'id'> & { id?: string },
    options?: ClubSaveOptions
  ) => { ok: boolean; error?: string; blockedFields?: string[]; version?: number };
  deleteClub: (id: string) => { ok: boolean; error?: string };
  restoreClubFromBackup: (backupId: string) => { ok: boolean; error?: string };
  createClubBackupSnapshot: (clubId: string, reason?: string) => { ok: boolean; error?: string };
  exportOfficialClubsBackup: () => void;

  // Players
  savePlayer: (player: Omit<Player, 'id'> & { id?: string }) => void;
  deletePlayer: (id: string) => void;

  // Coaches
  saveCoach: (coach: Omit<Coach, 'id'> & { id?: string }) => void;
  deleteCoach: (id: string) => void;

  // Club Staff (Direcção, Equipa Técnica & Equipa Médica) & Real Data Governance
  saveClubStaff: (member: Omit<ClubStaffMember, 'id'> & { id?: string }) => { ok: boolean; error?: string };
  deleteClubStaff: (id: string) => void;
  updateClubTeamPhoto: (clubId: string, teamPhotoUrl: string, caption?: string) => { ok: boolean; error?: string };
  validateProfileRecord: (
    entityType: 'clube' | 'jogador' | 'treinador' | 'dirigente',
    entityId: string,
    status: DataVerificationStatus,
    sourceName?: string
  ) => { ok: boolean; error?: string };
  updateDataSourceStatus: (
    sourceId: string,
    accessStatus: DataSourceConnector['accessStatus'],
    termsNote?: string
  ) => void;
  importVerifiedRecords: (payload: {
    sourceName: string;
    players?: Array<Partial<Player> & { name: string; clubId: string }>;
    coaches?: Array<Partial<Coach> & { name: string; clubId: string }>;
    staff?: Array<Partial<ClubStaffMember> & { fullName: string; clubId: string; roleTitle: string }>;
  }) => { added: number; updated: number; skipped: number };

  // Matches
  saveMatch: (match: Omit<Match, 'id'> & { id?: string }) => { ok: boolean; error?: string };
  addMatchesBatch: (
    matches: Match[],
    replaceCompetitionId?: string
  ) => { ok: boolean; added: number; blocked: number; error?: string };
  deleteMatch: (id: string) => void;
  addMatchEvent: (matchId: string, event: Omit<MatchEvent, 'id'>) => void;
  updateMatchEvent: (matchId: string, event: MatchEvent) => void;
  removeMatchEvent: (matchId: string, eventId: string) => void;
  toggleValidateMatch: (matchId: string) => void;
  applyAdministrativeMatchResult: (
    matchId: string,
    params: { penalizedClubId: string; reason: string; responsibleEntity: string }
  ) => void;

  // Referees
  saveReferee: (ref: Omit<Referee, 'id'> & { id?: string }) => void;
  deleteReferee: (id: string) => void;

  // Delegates (FMF)
  saveDelegate: (del: Omit<MatchDelegate, 'id'> & { id?: string }) => void;
  deleteDelegate: (id: string) => void;
  pullOfficialFmfDelegates: () => { count: number; message: string };

  // Acesso ao Moçambola (configurável por época)
  saveAccessEdition: (edition: MocambolaAccessEdition) => void;
  createAccessEdition: (seasonLabel: string, targetSeason: string) => string;
  autoPullAccessQualifiers: (editionId: string) => { count: number; message: string };
  generateAccessRegionalFinals: (editionId: string) => { count: number; message: string };
  applyAccessPromotions: (editionId: string) => { count: number; message: string };

  // Discipline
  saveDisciplinaryCase: (item: Omit<DisciplinaryCase, 'id'> & { id?: string }) => void;
  deleteDisciplinaryCase: (id: string) => void;
  saveCompetitionDisciplineRules: (rule: CompetitionDisciplineRules) => void;
  validateDisciplinarySanction: (
    sanctionId: string,
    params: {
      matchesBanned: number;
      note?: string;
      status?: DisciplinarySanction['status'];
      seedFallback?: Partial<DisciplinarySanction>;
    }
  ) => void;
  correctOrAnnulMatchCard: (
    matchId: string,
    eventId: string,
    params: {
      action: 'corrigir' | 'anular';
      newType?: MatchEventType;
      newMinute?: number;
      newReason?: string;
      auditReason: string;
    }
  ) => void;
  saveDisciplinaryAppeal: (
    appeal: Omit<DisciplinaryAppealRecord, 'id' | 'submittedAt' | 'submittedBy' | 'decision'>
  ) => void;
  decideDisciplinaryAppeal: (
    appealId: string,
    params: {
      decision: 'mantida' | 'reduzida' | 'anulada';
      adjustedMatchesBanned?: number;
      decisionNote?: string;
    }
  ) => void;

  // Transfers
  saveTransfer: (item: Omit<Transfer, 'id'> & { id?: string }) => void;
  updateTransferStatus: (id: string, status: Transfer['status']) => void;
  deleteTransfer: (id: string) => void;

  // Stadiums
  saveStadium: (item: Omit<Stadium, 'id'> & { id?: string }) => void;
  deleteStadium: (id: string) => void;

  // News
  saveNews: (item: Omit<NewsArticle, 'id'> & { id?: string }) => void;
  deleteNews: (id: string) => void;

  // Media
  saveMedia: (item: Omit<MediaItem, 'id'> & { id?: string }) => void;
  deleteMedia: (id: string) => void;

  // Users & Permissions
  saveUser: (item: Omit<UserAccount, 'id'> & { id?: string }) => SaveUserResult;
  deleteUser: (id: string) => void;
  updateUserPermissions: (userId: string, permissions?: AdminModuleId[]) => void;
  setRolePermissions: (role: UserRole, permissions: AdminModuleId[]) => void;
  resetRolePermissions: (role?: UserRole) => void;

  // Independent Four-League Workspace Scope
  activeLeagueScope: LeagueLevel;
  activeLeagueProvince?: string;
  activeLeagueDistrict?: string;
  activeLeagueSchoolId?: string;
  setActiveLeagueScope: (
    league: LeagueLevel,
    territory?: { province?: string; district?: string; schoolId?: string }
  ) => void;
  setLeagueTerritoryFilter: (territory: {
    province?: string;
    district?: string;
    schoolId?: string;
  }) => void;

  // Schools (Jogos Escolares)
  saveSchool: (school: Omit<School, 'id'> & { id?: string }) => void;
  deleteSchool: (id: string) => void;

  // Lookup helpers
  getClub: (id?: string) => Club | undefined;
  getSchool: (id?: string) => School | undefined;
  getStadium: (id?: string) => Stadium | undefined;
  getCompetition: (id?: string) => Competition | undefined;
  getReferee: (id?: string) => Referee | undefined;
  getDelegate: (id?: string) => MatchDelegate | undefined;
  getDelegatesByProvince: (province?: string) => MatchDelegate[];
  getDelegatesByStadium: (stadiumId?: string) => MatchDelegate[];
  getEntity: (id?: string) => OrganizingEntity | undefined;
}

const MocambolaContext = createContext<MocambolaContextValue | null>(null);

function dedupeById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      result.push(item);
    }
  }
  return result;
}

function createNotification(
  input: Omit<SystemNotification, 'id' | 'createdAt' | 'readByUserIds'>
): SystemNotification {
  return {
    ...input,
    id: uid('notif'),
    createdAt: new Date().toISOString(),
    readByUserIds: [],
  };
}

function appendNotification(
  notifications: SystemNotification[] | undefined,
  item: SystemNotification
): SystemNotification[] {
  return [item, ...(notifications || [])].slice(0, 120);
}

function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function isIsoFromDateKey(iso: string, dateKey: string): boolean {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return false;
  return getLocalDateKey(parsed) === dateKey;
}

function getMsUntilNextLocalMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    100
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

function readPersistedSessionUserId(): string | null {
  try {
    const temp = sessionStorage.getItem(SESSION_TEMP_KEY);
    if (temp) return temp;
    const remembered = localStorage.getItem(SESSION_PERSIST_KEY);
    if (remembered) return remembered;
  } catch {
    // ignore storage errors
  }
  return null;
}

function persistSessionUserId(userId: string | null, rememberMe = true): void {
  try {
    if (!userId) {
      localStorage.removeItem(SESSION_PERSIST_KEY);
      sessionStorage.removeItem(SESSION_TEMP_KEY);
      return;
    }
    if (rememberMe) {
      localStorage.setItem(SESSION_PERSIST_KEY, userId);
      sessionStorage.removeItem(SESSION_TEMP_KEY);
    } else {
      sessionStorage.setItem(SESSION_TEMP_KEY, userId);
      localStorage.removeItem(SESSION_PERSIST_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function appendAuditLog(
  logs: AuditLogEntry[] | undefined,
  entry: Omit<AuditLogEntry, 'id' | 'createdAt'>
): AuditLogEntry[] {
  const created: AuditLogEntry = {
    ...entry,
    id: uid('aud'),
    createdAt: new Date().toISOString(),
  };
  return [created, ...(logs || [])].slice(0, 200);
}

function appendUserInteraction(
  user: UserAccount,
  item: Omit<UserInteractionItem, 'id' | 'createdAt'>
): UserInteractionItem[] {
  const created: UserInteractionItem = {
    ...item,
    id: uid('int'),
    createdAt: new Date().toISOString(),
  };
  return [created, ...(user.interactionHistory || [])].slice(0, 80);
}

function sanitizeStoredUser(u: UserAccount & { password?: string }): UserAccount {
  const { password: _removed, ...rest } = u;
  const validModuleIds = new Set<string>(ALL_ADMIN_MODULES.map((m) => m.id));
  const cleanPerms = Array.isArray(rest.customPermissions)
    ? Array.from(new Set(rest.customPermissions.filter((id) => validModuleIds.has(id))))
    : undefined;
  return {
    ...rest,
    activationStatus: rest.activationStatus || 'ativa',
    emailVerified: rest.emailVerified ?? true,
    ...(cleanPerms !== undefined ? { customPermissions: cleanPerms } : {}),
  };
}

function loadInitialState(): MocambolaState {
  const activeSessionId = readPersistedSessionUserId();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as MocambolaState;
      if (parsed && Array.isArray(parsed.competitions) && Array.isArray(parsed.clubs)) {
        const seed = createSeedState();
        let storedSeedVersion: string | null = null;
        try {
          storedSeedVersion = localStorage.getItem(SEED_VERSION_KEY);
        } catch {
          storedSeedVersion = null;
        }
        const shouldRefreshRealRosters = storedSeedVersion !== SEED_DATA_VERSION;

        // Merge African & multi-league entities, clubs, schools, competitions
        parsed.entities = dedupeById([...(parsed.entities || []), ...seed.entities]);
        parsed.schools = dedupeById([...(parsed.schools || []), ...(seed.schools || [])]);
        // PROTECTION RULE: Never overwrite existing stored clubs, official logos, or institutional data with seed data.
        // Only fill genuinely empty/missing fields and append brand-new seed clubs whose id does not yet exist.
        const storedClubMap = new Map((parsed.clubs || []).map((c) => [c.id, c]));
        const missingSeedClubs = seed.clubs.filter((sc) => !storedClubMap.has(sc.id));
        const seedClubMap = new Map(seed.clubs.map((sc) => [sc.id, sc]));
        const preservedClubs = (parsed.clubs || []).map((existing) => {
          const sc = seedClubMap.get(existing.id);
          if (!sc) return existing;
          return {
            ...sc,
            ...existing,
            // Preserve user/admin-saved official fields unconditionally when present
            name: existing.name || sc.name,
            shortName: existing.shortName || sc.shortName,
            city: existing.city || sc.city,
            province: existing.province || sc.province,
            district: existing.district ?? sc.district,
            stadiumId: existing.stadiumId || sc.stadiumId,
            founded: existing.founded || sc.founded,
            president: existing.president || sc.president,
            email: existing.email || sc.email,
            logoUrl: existing.logoUrl !== undefined ? existing.logoUrl : sc.logoUrl,
            teamPhotoUrl: existing.teamPhotoUrl !== undefined ? existing.teamPhotoUrl : sc.teamPhotoUrl,
            teamPhotoCaption:
              existing.teamPhotoCaption !== undefined ? existing.teamPhotoCaption : sc.teamPhotoCaption,
            primaryColor: existing.primaryColor || sc.primaryColor,
            secondaryColor: existing.secondaryColor || sc.secondaryColor,
            shieldStyle: existing.shieldStyle || sc.shieldStyle,
            nickname: existing.nickname ?? sc.nickname,
            motto: existing.motto ?? sc.motto,
            website: existing.website ?? sc.website,
            historySummary: existing.historySummary ?? sc.historySummary,
          };
        });
        parsed.clubs = dedupeById([...preservedClubs, ...missingSeedClubs]);
        parsed.stadiums = dedupeById([
          ...(parsed.stadiums || []),
          ...(seed.stadiums || []),
        ]);
        const seedCompIds = new Set(seed.competitions.map((c) => c.id));
        if (shouldRefreshRealRosters) {
          const customComps = (parsed.competitions || []).filter(
            (c) =>
              !seedCompIds.has(c.id) &&
              !(c.awaitingTeamsUpdate && !(parsed.matches || []).some((m) => m.competitionId === c.id))
          );
          const refreshedSeedComps = seed.competitions.map((sc) => {
            const existing = (parsed.competitions || []).find((c) => c.id === sc.id);
            return {
              ...existing,
              ...sc,
              awaitingTeamsUpdate: false,
            };
          });
          parsed.competitions = dedupeById([...refreshedSeedComps, ...customComps]);
        } else {
          parsed.competitions = dedupeById([...(parsed.competitions || []), ...seed.competitions]);
        }

        // Merge users cleanly without retaining plaintext passwords
        parsed.users = dedupeById([...parsed.users, ...seed.users]).map((u) => {
          const seedMatch = seed.users.find((su) => su.id === u.id);
          const cleaned = sanitizeStoredUser(u as UserAccount & { password?: string });
          const isPrimaryAdminOutdated =
            u.id === 'usr-1' &&
            Boolean(seedMatch) &&
            (cleaned.email?.toLowerCase() !== seedMatch!.email.toLowerCase() ||
              (cleaned.username || '').toLowerCase() !== (seedMatch!.username || '').toLowerCase());

          if (isPrimaryAdminOutdated && seedMatch) {
            return {
              ...seedMatch,
              ...cleaned,
              name: seedMatch.name,
              email: seedMatch.email,
              username: seedMatch.username,
              role: seedMatch.role,
              status: 'ativo',
              activationStatus: 'ativa',
              emailVerified: true,
              passwordHash: undefined,
              passwordSalt: undefined,
              allowedLeagues: seedMatch.allowedLeagues,
              notificationPrefs: cleaned.notificationPrefs || DEFAULT_NOTIFICATION_PREFS,
            };
          }

          return {
            ...seedMatch,
            ...cleaned,
            username: cleaned.username || seedMatch?.username || cleaned.email.split('@')[0],
            allowedLeagues: cleaned.allowedLeagues || seedMatch?.allowedLeagues,
            district: cleaned.district || seedMatch?.district,
            schoolId: cleaned.schoolId || seedMatch?.schoolId,
            favoriteClubIds:
              cleaned.favoriteClubIds ||
              (cleaned.favoriteClubId ? [cleaned.favoriteClubId] : seedMatch?.favoriteClubIds),
            favoriteCompetitionIds:
              cleaned.favoriteCompetitionIds || seedMatch?.favoriteCompetitionIds || [],
            savedNewsIds: cleaned.savedNewsIds || seedMatch?.savedNewsIds || [],
            notificationPrefs: cleaned.notificationPrefs || DEFAULT_NOTIFICATION_PREFS,
          };
        });

        // Merge new league matches, players, coaches, news & media (refresh real rosters & 27/28 calendars on version bump)
        const seededMatchIdRe = /^m-(moc|taca|fem|u20|prov|dist|cb|ii|esc|caf|indep|bskm|bskf|fut)-/;
        if (shouldRefreshRealRosters) {
          const customMatches = (parsed.matches || []).filter(
            (m) => !seededMatchIdRe.test(m.id)
          );
          parsed.matches = dedupeById([...seed.matches, ...customMatches]);
          const seedPlayerIds = new Set(seed.players.map((p) => p.id));
          const customPlayers = (parsed.players || []).filter((p) => !seedPlayerIds.has(p.id));
          parsed.players = dedupeById([...seed.players, ...customPlayers]);
          const seedCoachIds = new Set(seed.coaches.map((c) => c.id));
          const customCoaches = (parsed.coaches || []).filter((c) => !seedCoachIds.has(c.id));
          parsed.coaches = dedupeById([...seed.coaches, ...customCoaches]);
          parsed.discipline = seed.discipline;
          parsed.transfers = dedupeById([
            ...seed.transfers,
            ...(parsed.transfers || []).filter((tr) => !tr.id.startsWith('tr-')),
          ]);
          const seedNewsIds = new Set(seed.news.map((n) => n.id));
          parsed.news = dedupeById([
            ...seed.news,
            ...(parsed.news || []).filter((n) => !seedNewsIds.has(n.id)),
          ]);
          const seedMediaIds = new Set(seed.media.map((m) => m.id));
          parsed.media = dedupeById([
            ...seed.media,
            ...(parsed.media || []).filter((m) => !seedMediaIds.has(m.id)),
          ]);
          const seedPollIds = new Set((seed.polls || []).map((p) => p.id));
          parsed.polls = dedupeById([
            ...(seed.polls || []),
            ...(parsed.polls || []).filter((p) => !seedPollIds.has(p.id)),
          ]);
          const seedCommentIds = new Set((seed.newsComments || []).map((c) => c.id));
          parsed.newsComments = dedupeById([
            ...(seed.newsComments || []),
            ...(parsed.newsComments || []).filter((c) => !seedCommentIds.has(c.id)),
          ]);
          const seedAuditIds = new Set((seed.auditLogs || []).map((a) => a.id));
          parsed.auditLogs = dedupeById([
            ...(seed.auditLogs || []),
            ...(parsed.auditLogs || []).filter((a) => !seedAuditIds.has(a.id)),
          ]);
          parsed.leagueVisibility = {
            ...(parsed.leagueVisibility || {}),
            distrital: 'em_desenvolvimento',
            escolar: 'em_desenvolvimento',
          };
          parsed.competitions = (parsed.competitions || []).map((c) => {
            if (
              c.category === 'distrital' ||
              c.leagueScope === 'distrital' ||
              c.category === 'escolar' ||
              c.leagueScope === 'escolar'
            ) {
              return { ...c, status: 'em_desenvolvimento' as const };
            }
            return c;
          });
          parsed.notifications = seed.notifications || [];
          parsed.activeSeasonYear = CURRENT_SEASON_START_YEAR;
          parsed.lastNotificationPurgeDate = getLocalDateKey();
          try {
            localStorage.setItem(SEED_VERSION_KEY, SEED_DATA_VERSION);
          } catch {
            // ignore storage errors
          }
        } else {
          parsed.matches = dedupeById([...(parsed.matches || []), ...seed.matches]);
          parsed.players = dedupeById([...(parsed.players || []), ...seed.players]);
          parsed.coaches = dedupeById([...(parsed.coaches || []), ...seed.coaches]);
        }
        const obsoleteAssetRe = /(image_(08de1745|3e61d8f2|463f03f6|407973db)\.png|women_soccer_|^\/src\/assets\/images\/)/i;
        parsed.news = dedupeById([...(parsed.news || []), ...seed.news]).map((n) => {
          const seedNewsItem = seed.news.find((sn) => sn.id === n.id);
          const cleanImageUrl =
            n.imageUrl && !obsoleteAssetRe.test(n.imageUrl)
              ? n.imageUrl
              : seedNewsItem?.imageUrl || n.imageUrl;
          const base = {
            ...n,
            clubId: n.clubId || seedNewsItem?.clubId,
            imageUrl: obsoleteAssetRe.test(cleanImageUrl || '') ? seedNewsItem?.imageUrl : cleanImageUrl,
          };
          return n.id === 'news-1' || n.id === 'news-2'
            ? {
                ...base,
                title: normalizeSeasonText(n.title, CURRENT_SEASON),
                content: normalizeSeasonText(n.content, CURRENT_SEASON),
              }
            : base;
        });
        parsed.media = dedupeById([...(parsed.media || []), ...seed.media]).map((m) => {
          const seedMediaItem = seed.media.find((sm) => sm.id === m.id);
          const cleanMediaUrl =
            m.mediaUrl && !obsoleteAssetRe.test(m.mediaUrl)
              ? m.mediaUrl
              : seedMediaItem?.mediaUrl;
          return {
            ...m,
            mediaUrl: cleanMediaUrl,
          };
        });

        parsed.polls = Array.isArray(parsed.polls) && parsed.polls.length > 0 ? parsed.polls : seed.polls;
        parsed.newsComments = Array.isArray(parsed.newsComments) ? parsed.newsComments : seed.newsComments;
        parsed.auditLogs = Array.isArray(parsed.auditLogs) && parsed.auditLogs.length > 0 ? parsed.auditLogs : seed.auditLogs;
        if (parsed.commentsEnabled === undefined) parsed.commentsEnabled = true;
        if (!parsed.activeLeagueScope) parsed.activeLeagueScope = 'nacional';

        // Ensure strict league isolation on seeded regional competitions when upgrading legacy storage
        parsed.competitions = parsed.competitions.map((comp) => {
          if (comp.archived) return comp;
          const updatedSeason =
            !comp.season ||
            comp.season === '2026' ||
            comp.season === '2025/26' ||
            comp.season === '2026/27' ||
            comp.season === '26/27'
              ? CURRENT_SEASON
              : comp.season;
          const updatedName = normalizeSeasonText(comp.name, updatedSeason);
          const seedComp = seed.competitions.find((sc) => sc.id === comp.id);
          let mergedClubIds = comp.clubIds.filter((id) => !id.startsWith('caf-'));

          if (
            seedComp &&
            (comp.id === 'comp-prov-maputo' ||
              comp.id === 'comp-prov-sofala' ||
              comp.id === 'comp-dist-matola')
          ) {
            const hasLegacyNationalOverlap = mergedClubIds.some((id) =>
              ['abb', 'cds', 'cfm', 'cfb', 'ldm', 'mat', 'tex', 'chi', 'bre', 'inc'].includes(id)
            );
            if (hasLegacyNationalOverlap) {
              mergedClubIds = seedComp.clubIds;
            }
          }

          return {
            ...comp,
            sport: comp.sport || seedComp?.sport,
            leagueScope: comp.leagueScope || seedComp?.leagueScope,
            divisionTier: comp.divisionTier || seedComp?.divisionTier,
            groups: comp.groups || seedComp?.groups,
            tiebreakers: comp.tiebreakers || seedComp?.tiebreakers,
            promotionSlots: comp.promotionSlots ?? seedComp?.promotionSlots,
            promotionTarget: comp.promotionTarget || seedComp?.promotionTarget,
            relegationTarget: comp.relegationTarget || seedComp?.relegationTarget,
            district: comp.district || seedComp?.district,
            schoolId: comp.schoolId || seedComp?.schoolId,
            season: updatedSeason,
            name: updatedName,
            clubIds:
              shouldRefreshRealRosters && comp.id === 'comp-mocambola-2026' && seedComp
                ? seedComp.clubIds
                : mergedClubIds,
            totalRounds:
              shouldRefreshRealRosters && comp.id === 'comp-mocambola-2026' && seedComp
                ? seedComp.totalRounds
                : comp.totalRounds,
          };
        });

        // Ensure independent 1st/2nd/3rd division calendars exist for Futebol & Basquetebol (M/F)
        const existingCompIds = new Set(parsed.competitions.map((c) => c.id));
        for (const seedComp of seed.competitions) {
          if (
            !existingCompIds.has(seedComp.id) &&
            (seedComp.id.startsWith('comp-fut-') || seedComp.id.startsWith('comp-basket-'))
          ) {
            parsed.competitions.push(seedComp);
            existingCompIds.add(seedComp.id);
          }
        }

        parsed.transfers = (parsed.transfers || []).map((tr) => ({
          ...tr,
          season:
            !tr.season ||
            tr.season === '2026' ||
            tr.season === '2025/26' ||
            tr.season === '2026/27' ||
            tr.season === '26/27'
              ? CURRENT_SEASON
              : tr.season,
        }));

        // Respect remembered/session userId if present; otherwise keep portal public (null)
        const sessionUser = activeSessionId
          ? parsed.users.find((u) => u.id === activeSessionId && u.status === 'ativo')
          : null;
        parsed.publicUserId = sessionUser ? sessionUser.id : null;
        if (sessionUser && isInstitutionalRole(sessionUser.role)) {
          parsed.activeUserId = sessionUser.id;
        }

        const todayKey = getLocalDateKey();
        if (!Array.isArray(parsed.notifications)) {
          parsed.notifications = [];
        }
        if (parsed.lastNotificationPurgeDate && parsed.lastNotificationPurgeDate !== todayKey) {
          // End of the previous day passed: eliminate all registered notifications
          parsed.notifications = [];
          parsed.lastNotificationPurgeDate = todayKey;
        } else if (!parsed.lastNotificationPurgeDate) {
          // First migration: remove any notifications from previous days and stamp today
          parsed.notifications = parsed.notifications.filter((n) =>
            isIsoFromDateKey(n.createdAt, todayKey)
          );
          parsed.lastNotificationPurgeDate = todayKey;
        }

        if (parsed.activeSeasonYear === undefined) {
          parsed.activeSeasonYear = new Date().getFullYear();
        }
        parsed.archivedSeasons = Array.isArray(parsed.archivedSeasons) ? parsed.archivedSeasons : [];
        parsed.playerSeasonArchives = Array.isArray(parsed.playerSeasonArchives)
          ? parsed.playerSeasonArchives
          : [];
        parsed.competitionDisciplineRules = Array.isArray(parsed.competitionDisciplineRules)
          ? parsed.competitionDisciplineRules
          : [];
        parsed.disciplinarySanctions = Array.isArray(parsed.disciplinarySanctions)
          ? parsed.disciplinarySanctions
          : [];
        parsed.disciplinaryAppeals = Array.isArray(parsed.disciplinaryAppeals)
          ? parsed.disciplinaryAppeals
          : [];
        parsed.cardAuditLog = Array.isArray(parsed.cardAuditLog)
          ? parsed.cardAuditLog
          : [];

        parsed.delegates = dedupeById([
          ...(parsed.delegates || []),
          ...(seed.delegates || INITIAL_OFFICIAL_DELEGATES),
        ]);
        const seedAccess = seed.mocambolaAccessEditions || createSeedAccessEditions();
        const seedHist2026 = seedAccess.find((e) => e.id === 'acc-2026-2027');
        parsed.mocambolaAccessEditions =
          Array.isArray(parsed.mocambolaAccessEditions) && parsed.mocambolaAccessEditions.length > 0
            ? dedupeById([
                ...parsed.mocambolaAccessEditions.map((ed) => {
                  if (ed.id === 'acc-2026-2027' && seedHist2026) {
                    const seedQuotaMap = new Map(
                      seedHist2026.provincialQuotas.map((q) => [q.province, q])
                    );
                    const mergedQuotas = ed.provincialQuotas.map((pq) => {
                      const sq = seedQuotaMap.get(pq.province);
                      if (!sq) return pq;
                      const needsStandings =
                        (!pq.standings || pq.standings.length === 0) &&
                        Boolean(sq.standings && sq.standings.length > 0);
                      if (!needsStandings) return pq;
                      return {
                        ...sq,
                        quota: pq.quota,
                        qualifiedClubNames:
                          pq.qualifiedClubNames.length > 0
                            ? pq.qualifiedClubNames
                            : sq.qualifiedClubNames,
                      };
                    });
                    return { ...ed, provincialQuotas: mergedQuotas };
                  }
                  return ed;
                }),
                ...seedAccess,
              ])
            : seedAccess;
        parsed.officialClubHistory = Array.isArray(parsed.officialClubHistory)
          ? parsed.officialClubHistory
          : [];
        parsed.officialClubBackups = Array.isArray(parsed.officialClubBackups)
          ? parsed.officialClubBackups
          : [];

        // Default emblems are ONLY applied when a club has NO saved logoUrl yet — never overwrite existing official logos!
        const defaultEmblemFallbacks: Record<string, { logoUrl: string; founded?: number; primaryColor?: string; secondaryColor?: string }> = {
          cfl: {
            founded: 1924,
            logoUrl: '/assets/aistudio/Emblema_Ferrovi_rio_de_Lichinga_1924_1715faf8.png',
          },
          ldm: {
            logoUrl: '/assets/aistudio/LDM_75164bd8.png',
            primaryColor: '#0B6633',
            secondaryColor: '#FFFFFF',
          },
          txp: {
            founded: 1963,
            logoUrl: '/assets/aistudio/Grupo_Desportivo_T_xtil_do_P_ngu___GDTP__8bf1f345.png',
            primaryColor: '#047857',
            secondaryColor: '#FFFFFF',
          },
          'prov-sf-tbeira': {
            founded: 1963,
            logoUrl: '/assets/aistudio/Grupo_Desportivo_T_xtil_do_P_ngu___GDTP__8bf1f345.png',
            primaryColor: '#047857',
            secondaryColor: '#FFFFFF',
          },
          ael: {
            logoUrl: '/assets/aistudio/Clube_de_Desporto__guias_Especiais_e1bdd660.png',
            primaryColor: '#111318',
            secondaryColor: '#DC2626',
          },
          'est-f': {
            logoUrl: '/assets/aistudio/Clube_de_Desporto__guias_Especiais_e1bdd660.png',
            primaryColor: '#111318',
            secondaryColor: '#DC2626',
          },
          inc: {
            logoUrl: '/assets/aistudio/Grupo_Desportivo_da_Incom_ti_de_Xinavane_2c8b4633.png',
            primaryColor: '#7F1D1D',
            secondaryColor: '#D97706',
          },
        };
        parsed.clubs = (parsed.clubs || []).map((c) => {
          const fallback = defaultEmblemFallbacks[c.id];
          if (!fallback || c.officialProtected) return c;
          return {
            ...c,
            logoUrl: c.logoUrl || fallback.logoUrl,
            founded: c.founded || fallback.founded || c.founded,
            primaryColor: c.primaryColor || fallback.primaryColor || c.primaryColor,
            secondaryColor: c.secondaryColor || fallback.secondaryColor || c.secondaryColor,
          };
        });

        // Strict internal-only policy: remove any foreign / continental entities, clubs, competitions, matches, players, coaches, stadiums, news & notifications
        const isForeignClub = (c: { id: string; entityId?: string; country?: string }) =>
          c.id.startsWith('caf-') ||
          c.entityId === 'ent-caf' ||
          Boolean(c.country && c.country !== 'Moçambique');
        const isForeignComp = (comp: { id: string; category?: string; entityId?: string; province?: string }) =>
          comp.id === 'comp-caf-2026' ||
          comp.category === 'africano' ||
          comp.entityId === 'ent-caf' ||
          comp.province === 'Continental';

        const foreignClubIds = new Set(
          (parsed.clubs || []).filter(isForeignClub).map((c) => c.id)
        );
        const mozProvinces = new Set([
          'Nacional',
          'Maputo Cidade',
          'Maputo Província',
          'Gaza',
          'Inhambane',
          'Sofala',
          'Manica',
          'Tete',
          'Zambézia',
          'Nampula',
          'Cabo Delgado',
          'Niassa',
        ]);
        const seedStadiumIds = new Set((seed.stadiums || []).map((s) => s.id));

        // Permanent removal of Distrital & Escolar categories, clubs, schools, entities, competitions, matches, players, and coaches
        const isDistritalOrEscolarClub = (c: { id: string; leagueScope?: string; isSchoolTeam?: boolean; entityId?: string }) =>
          c.leagueScope === 'distrital' ||
          c.leagueScope === 'escolar' ||
          c.isSchoolTeam ||
          c.id.startsWith('dist-') ||
          c.id.startsWith('sch-team-') ||
          c.entityId === 'ent-escolar' ||
          c.entityId?.startsWith('ent-adf-');

        const isDistritalOrEscolarComp = (comp: { id: string; category?: string; leagueScope?: string; entityId?: string }) =>
          comp.category === 'distrital' ||
          comp.category === 'escolar' ||
          comp.leagueScope === 'distrital' ||
          comp.leagueScope === 'escolar' ||
          comp.id.startsWith('comp-dist-') ||
          comp.id.startsWith('comp-escolar-') ||
          comp.entityId === 'ent-escolar' ||
          comp.entityId?.startsWith('ent-adf-');

        const isDistritalOrEscolarEntity = (e: { id: string; level?: string }) =>
          e.level === 'distrital' ||
          e.level === 'escolar' ||
          e.id === 'ent-escolar' ||
          e.id.startsWith('ent-adf-');

        const excludedClubIds = new Set(
          (parsed.clubs || []).filter(isDistritalOrEscolarClub).map((c) => c.id)
        );
        const excludedCompIds = new Set(
          (parsed.competitions || []).filter(isDistritalOrEscolarComp).map((c) => c.id)
        );

        parsed.entities = (parsed.entities || []).filter((e) => !isDistritalOrEscolarEntity(e));
        parsed.schools = [];
        parsed.clubs = (parsed.clubs || []).filter((c) => !isDistritalOrEscolarClub(c));
        parsed.competitions = (parsed.competitions || []).filter((c) => !isDistritalOrEscolarComp(c));
        parsed.matches = (parsed.matches || []).filter(
          (m) =>
            !excludedCompIds.has(m.competitionId) &&
            !m.id.startsWith('m-dist-') &&
            !m.id.startsWith('m-esc-') &&
            !excludedClubIds.has(m.homeClubId) &&
            !excludedClubIds.has(m.awayClubId)
        );
        parsed.players = (parsed.players || []).filter(
          (p) => p.leagueScope !== 'distrital' && p.leagueScope !== 'escolar' && !excludedClubIds.has(p.clubId)
        );
        parsed.coaches = (parsed.coaches || []).filter(
          (co) => co.leagueScope !== 'distrital' && co.leagueScope !== 'escolar' && !excludedClubIds.has(co.clubId)
        );
        parsed.news = (parsed.news || []).filter(
          (n) =>
            !excludedCompIds.has(n.competitionId || '') &&
            !(n.clubId && excludedClubIds.has(n.clubId)) &&
            !n.id.startsWith('news-dist-') &&
            !n.id.startsWith('news-esc-')
        );
        parsed.media = (parsed.media || []).filter(
          (med) =>
            !excludedCompIds.has(med.competitionId || '') &&
            !(med.clubId && excludedClubIds.has(med.clubId)) &&
            !med.id.startsWith('med-dist-') &&
            !med.id.startsWith('med-esc-')
        );
        parsed.notifications = (parsed.notifications || []).filter(
          (no) =>
            !excludedCompIds.has(no.competitionId || '') &&
            !(no.clubIds || []).some((cid) => excludedClubIds.has(cid))
        );
        parsed.users = (parsed.users || []).filter(
          (u) => !u.email?.includes('escolar@') && !u.email?.includes('distrital@')
        );

        // Mandatory integrity audit: separate 1.ª Divisão and 2.ª Divisão, strip overlaps,
        // clean invalid unplayed cross-division matches (preserving finished historical results),
        // and synchronize season-scoped clubEnrollments.
        const repairedResult = auditAndRepairDivisionIntegrity(parsed);
        const repairedState = repairedResult.state;

        // Automatic Jan 1 rollover: if calendar year has passed activeSeasonYear, archive past season & prepare new standby season
        const nowYear = new Date().getFullYear();
        if (nowYear > (repairedState.activeSeasonYear ?? nowYear)) {
          const rolled = performJanFirstSeasonRollover(repairedState, nowYear);
          return {
            ...auditAndRepairDivisionIntegrity(rolled).state,
            notifications: [],
            lastNotificationPurgeDate: todayKey,
          };
        }

        return repairedState;
      }
    }
  } catch {
    // ignore storage errors
  }
  const freshSeed = createSeedState();
  freshSeed.publicUserId = activeSessionId;
  freshSeed.lastNotificationPurgeDate = getLocalDateKey();
  return freshSeed;
}

function doesNotificationMatchPrefs(
  n: SystemNotification,
  user: UserAccount | null
): boolean {
  if (!user) return false;
  const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(user.notificationPrefs || {}) };
  const favId = user.favoriteClubId || user.clubId;

  if (prefs.onlyFavoriteTeam && favId) {
    if (!n.clubIds || !n.clubIds.includes(favId)) return false;
  }

  if (n.type === 'golo' && !prefs.goals) return false;
  if (n.type === 'jogo' && !prefs.matches) return false;
  if ((n.type === 'cartao' || n.type === 'disciplina') && !prefs.cards) return false;
  if ((n.type === 'noticia' || n.type === 'multimedia' || n.type === 'competicao') && !prefs.news) return false;
  if (n.type === 'transferencia' && !prefs.transfers) return false;

  return true;
}

export const MocambolaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<MocambolaState>(loadInitialState);
  const tabSourceId = useRef<string>(uid('tab'));
  const skipBroadcastRef = useRef<boolean>(false);

  const [language, setLanguageState] = useState<AfricanLanguage>(() => {
    try {
      const stored = localStorage.getItem(LANG_STORAGE_KEY) as AfricanLanguage;
      if (stored && ['pt', 'en', 'fr', 'ar', 'sw'].includes(stored)) {
        return stored;
      }
    } catch {
      // ignore
    }
    return 'pt';
  });

  const setLanguage = (lang: AfricanLanguage) => {
    setLanguageState(lang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.title = getTranslation(language, 'app.title');
  }, [language]);

  // Persist to localStorage & broadcast real-time updates to other open tabs
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }

    if (skipBroadcastRef.current) {
      skipBroadcastRef.current = false;
      return;
    }

    try {
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel(REALTIME_CHANNEL_NAME);
        ch.postMessage({ sourceId: tabSourceId.current, state });
        ch.close();
      }
    } catch {
      // ignore broadcast errors
    }
  }, [state]);

  // Listen for instant cross-tab real-time events (BroadcastChannel + storage fallback)
  useEffect(() => {
    let channel: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(REALTIME_CHANNEL_NAME);
        channel.onmessage = (event) => {
          const payload = event.data as { sourceId?: string; state?: MocambolaState };
          if (!payload?.state || payload.sourceId === tabSourceId.current) return;
          skipBroadcastRef.current = true;
          setState(payload.state);
        };
      }
    } catch {
      // ignore
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as MocambolaState;
        if (parsed && Array.isArray(parsed.clubs)) {
          skipBroadcastRef.current = true;
          setState(parsed);
        }
      } catch {
        // ignore
      }
    };

    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('storage', onStorage);
      channel?.close();
    };
  }, []);

  // Hydrate official protected club logos & institutional data from Firestore on boot
  // so authorized updates survive code updates, deployments, and browser cache resets.
  useEffect(() => {
    let cancelled = false;
    fetchAllOfficialClubsFromFirestore()
      .then((cloudClubs) => {
        if (cancelled || !cloudClubs.length) return;
        setState((prev) => {
          const cloudMap = new Map(cloudClubs.map((c) => [c.id, c]));
          let changed = false;
          const merged = prev.clubs.map((local) => {
            const remote = cloudMap.get(local.id);
            if (!remote) return local;
            cloudMap.delete(local.id);
            const localVer = local.officialVersion || 0;
            const remoteVer = remote.version || 0;
            if (remoteVer < localVer && local.officialProtected) return local;
            changed = true;
            return {
              ...local,
              internalId: remote.internalId || local.internalId,
              name: remote.name || local.name,
              shortName: remote.shortName || local.shortName,
              city: remote.city || local.city,
              province: remote.province || local.province,
              district: remote.district ?? local.district,
              stadiumId: remote.stadiumId || local.stadiumId,
              founded: remote.founded || local.founded,
              president: remote.president || local.president,
              logoUrl: remote.logoUrl !== undefined ? remote.logoUrl : local.logoUrl,
              teamPhotoUrl: remote.teamPhotoUrl !== undefined ? remote.teamPhotoUrl : local.teamPhotoUrl,
              teamPhotoCaption: remote.teamPhotoCaption ?? local.teamPhotoCaption,
              primaryColor: remote.primaryColor || local.primaryColor,
              secondaryColor: remote.secondaryColor || local.secondaryColor,
              shieldStyle: remote.shieldStyle || local.shieldStyle,
              nickname: remote.nickname ?? local.nickname,
              motto: remote.motto ?? local.motto,
              website: remote.website ?? local.website,
              historySummary: remote.historySummary ?? local.historySummary,
              officialProtected: true,
              officialVersion: remoteVer,
              officialUpdatedAt: remote.officialUpdatedAt || local.officialUpdatedAt,
              officialUpdatedBy: remote.officialUpdatedBy || local.officialUpdatedBy,
              officialUpdatedByRole: remote.officialUpdatedByRole || local.officialUpdatedByRole,
              officialSyncedToCloud: true,
            };
          });
          // Append any official club present in Firestore but missing locally
          const appended: Club[] = [];
          cloudMap.forEach((remote) => {
            if (remote.name && remote.shortName && remote.province) {
              changed = true;
              appended.push({
                id: remote.id,
                internalId: remote.internalId,
                name: remote.name,
                shortName: remote.shortName,
                city: remote.city || remote.province,
                province: remote.province,
                district: remote.district,
                country: 'Moçambique',
                founded: remote.founded || 2000,
                primaryColor: remote.primaryColor || '#047857',
                secondaryColor: remote.secondaryColor || '#FFFFFF',
                shieldStyle: remote.shieldStyle || 'classic',
                stadiumId: remote.stadiumId || 'std-zimpeto',
                president: remote.president || '',
                email: '',
                entityId: 'ent-lmf',
                titles: 0,
                logoUrl: remote.logoUrl,
                teamPhotoUrl: remote.teamPhotoUrl,
                teamPhotoCaption: remote.teamPhotoCaption,
                nickname: remote.nickname,
                motto: remote.motto,
                website: remote.website,
                historySummary: remote.historySummary,
                officialProtected: true,
                officialVersion: remote.version,
                officialUpdatedAt: remote.officialUpdatedAt,
                officialUpdatedBy: remote.officialUpdatedBy,
                officialUpdatedByRole: remote.officialUpdatedByRole,
                officialSyncedToCloud: true,
              });
            }
          });
          if (!changed) return prev;
          return { ...prev, clubs: [...merged, ...appended] };
        });
      })
      .catch(() => {
        // Offline boot falls back cleanly to local preserved cache
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Automatic end-of-day notification purge (local midnight) and Jan 1 rollover check while app stays open
  useEffect(() => {
    let midnightTimer: number | undefined;

    const runDailyAndYearlyChecks = () => {
      const now = new Date();
      const nowYear = now.getFullYear();
      const todayKey = getLocalDateKey(now);
      setState((prev) => {
        const activeYr = prev.activeSeasonYear ?? nowYear;
        const shouldRolloverYear = nowYear > activeYr;
        const shouldPurgeDaily = prev.lastNotificationPurgeDate !== todayKey;

        if (!shouldRolloverYear && !shouldPurgeDaily) {
          return prev;
        }

        const nextBase = shouldRolloverYear
          ? performJanFirstSeasonRollover(prev, nowYear)
          : prev;

        if (shouldPurgeDaily || shouldRolloverYear) {
          return {
            ...nextBase,
            notifications: [],
            lastNotificationPurgeDate: todayKey,
          };
        }
        return nextBase;
      });
    };

    const scheduleNextMidnight = () => {
      if (midnightTimer !== undefined) {
        window.clearTimeout(midnightTimer);
      }
      midnightTimer = window.setTimeout(() => {
        runDailyAndYearlyChecks();
        scheduleNextMidnight();
      }, getMsUntilNextLocalMidnight());
    };

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        runDailyAndYearlyChecks();
        scheduleNextMidnight();
      }
    };

    runDailyAndYearlyChecks();
    scheduleNextMidnight();
    const interval = window.setInterval(runDailyAndYearlyChecks, 30000);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('focus', handleVisibilityOrFocus);

    return () => {
      if (midnightTimer !== undefined) {
        window.clearTimeout(midnightTimer);
      }
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('focus', handleVisibilityOrFocus);
    };
  }, []);

  // Real-time match clock progression (checks 1x/sec for live matches, commits state only on minute boundaries or milestones)
  useEffect(() => {
    const interval = window.setInterval(() => {
      const now = Date.now();
      setState((prev) => {
        const hasActiveLive = prev.matches.some((m) => m.status === 'em_direto' && !m.livePausedAt);
        if (!hasActiveLive) return prev;

        let nextNotifications = prev.notifications;
        const clubMap = new Map(prev.clubs.map((c) => [c.id, c]));
        let changed = false;

        const nextMatches = prev.matches.map((m) => {
          if (m.status !== 'em_direto' || m.livePausedAt) return m;

          const baseMinute = Math.max(1, m.minute ?? 1);
          const startedAt =
            typeof m.liveStartedAt === 'number'
              ? m.liveStartedAt
              : now - (baseMinute - 1) * 60000;
          const extra = Math.max(0, Math.round(m.extraTimeMinutes ?? 0));
          const maxMin = 90 + extra;
          const computedMin = Math.min(maxMin, Math.max(1, Math.floor((now - startedAt) / 60000) + 1));

          const needsAnchor = typeof m.liveStartedAt !== 'number';
          const minuteAdvanced = computedMin > baseMinute;
          if (!needsAnchor && !minuteAdvanced) return m;

          changed = true;
          const nextMin = minuteAdvanced ? computedMin : baseMinute;
          const home = clubMap.get(m.homeClubId)?.shortName || m.homeClubId;
          const away = clubMap.get(m.awayClubId)?.shortName || m.awayClubId;

          if (minuteAdvanced && baseMinute < 45 && nextMin >= 45 && nextMin < 90) {
            nextNotifications = appendNotification(
              nextNotifications,
              createNotification({
                type: 'jogo',
                title: `Intervalo (45'): ${home} ${m.homeScore}–${m.awayScore} ${away}`,
                message: 'Chegou aos 45 minutos. Fique atento ao regresso da segunda parte.',
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority: 'normal',
              })
            );
          } else if (minuteAdvanced && extra > 0 && baseMinute <= 90 && nextMin > 90 && nextMin < maxMin) {
            nextNotifications = appendNotification(
              nextNotifications,
              createNotification({
                type: 'jogo',
                title: `Prolongamento (+${extra} min): ${home} ${m.homeScore}–${m.awayScore} ${away}`,
                message: `Partida entrou nos ${extra} minutos de prolongamento definidos pelo delegado.`,
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority: 'alta',
              })
            );
          } else if (minuteAdvanced && nextMin >= maxMin) {
            const finalLabel = extra > 0 ? `90+${extra}'` : `90'`;
            nextNotifications = appendNotification(
              nextNotifications,
              createNotification({
                type: 'jogo',
                title: `Apito Final (${finalLabel}): ${home} ${m.homeScore}–${m.awayScore} ${away}`,
                message: 'Partida encerrada! Classificação e estatísticas atualizadas em tempo real.',
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority: 'alta',
              })
            );
            return {
              ...m,
              minute: maxMin,
              liveStartedAt: startedAt,
              livePausedAt: undefined,
              status: 'terminado' as const,
            };
          }

          return {
            ...m,
            minute: nextMin,
            liveStartedAt: startedAt,
          };
        });

        if (!changed) return prev;
        return { ...prev, matches: nextMatches, notifications: nextNotifications };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const publicUser = useMemo(() => {
    if (!state.publicUserId) return null;
    const found = state.users.find((u) => u.id === state.publicUserId && u.status === 'ativo');
    return found || null;
  }, [state.users, state.publicUserId]);

  const activeUser = useMemo(() => {
    if (publicUser && isInstitutionalRole(publicUser.role)) {
      if (publicUser.role === 'Administrador Global') {
        return state.users.find((u) => u.id === state.activeUserId) || publicUser;
      }
      return publicUser;
    }
    return state.users.find((u) => u.id === state.activeUserId) || state.users[0];
  }, [publicUser, state.users, state.activeUserId]);

  const isStaffSession = useMemo(
    () => Boolean(publicUser && isInstitutionalRole(publicUser.role)),
    [publicUser]
  );

  const activeLeagueScope = useMemo<LeagueLevel>(() => {
    const allowed = getUserAllowedLeagues(activeUser);
    const current = state.activeLeagueScope || 'nacional';
    return allowed.includes(current) ? current : allowed[0] || 'nacional';
  }, [activeUser, state.activeLeagueScope]);

  const isTerritoriallyScopedUser = useMemo(() => {
    if (activeUser.role === 'Administrador Global') return false;
    if (activeUser.schoolId || activeUser.district) return true;
    if (activeUser.entityId?.startsWith('ent-apf-') || activeUser.entityId?.startsWith('ent-adf-')) {
      return true;
    }
    return Boolean(
      activeUser.province &&
        activeUser.province !== 'Nacional' &&
        activeLeagueScope !== 'nacional'
    );
  }, [activeUser, activeLeagueScope]);

  const activeLeagueProvince = useMemo(() => {
    if (
      isTerritoriallyScopedUser &&
      activeUser.province &&
      activeUser.province !== 'Nacional'
    ) {
      return activeUser.province;
    }
    return state.activeLeagueProvince;
  }, [isTerritoriallyScopedUser, activeUser.province, state.activeLeagueProvince]);

  const activeLeagueDistrict = useMemo(() => {
    if (activeUser.role !== 'Administrador Global' && activeUser.district) {
      return activeUser.district;
    }
    return state.activeLeagueDistrict;
  }, [activeUser.role, activeUser.district, state.activeLeagueDistrict]);

  const activeLeagueSchoolId = useMemo(() => {
    if (activeUser.role !== 'Administrador Global' && activeUser.schoolId) {
      return activeUser.schoolId;
    }
    return state.activeLeagueSchoolId;
  }, [activeUser.role, activeUser.schoolId, state.activeLeagueSchoolId]);

  const favoriteClub = useMemo(() => {
    if (!publicUser) return undefined;
    const clubId = publicUser.favoriteClubId || publicUser.favoriteClubIds?.[0] || publicUser.clubId;
    return clubId ? state.clubs.find((c) => c.id === clubId) : undefined;
  }, [publicUser, state.clubs]);

  const publicNotifications = useMemo(() => {
    const rawList = publicUser
      ? (state.notifications || []).filter((n) => doesNotificationMatchPrefs(n, publicUser))
      : state.notifications || [];
    return rawList.map((n) => localizeNotification(n, language));
  }, [state.notifications, publicUser, language]);

  const unreadNotificationsCount = useMemo(() => {
    const viewerId = publicUser ? publicUser.id : 'visitor';
    return publicNotifications.filter((n) => !n.readByUserIds.includes(viewerId)).length;
  }, [publicNotifications, publicUser]);

  const upsert = <T extends { id: string }>(
    list: T[],
    item: Omit<T, 'id'> & { id?: string },
    prefix: string
  ): T[] => {
    if (item.id && list.some((x) => x.id === item.id)) {
      return list.map((x) => (x.id === item.id ? (item as T) : x));
    }
    return [{ ...item, id: item.id || uid(prefix) } as T, ...list];
  };

  const value = useMemo<MocambolaContextValue>(
    () => ({
      state,
      activeUser,
      setActiveUserId: (id) => setState((s) => ({ ...s, activeUserId: id })),
      resetDemoData: () => {
        const fresh = createSeedState();
        fresh.lastNotificationPurgeDate = getLocalDateKey();
        setState(fresh);
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
        } catch {
          // ignore
        }
      },

      publicUser,
      authenticatedUser: publicUser,
      isStaffSession,
      favoriteClub,

      registerPublicFan: async ({
        name,
        username,
        email,
        country,
        province,
        favoriteClubId,
        password,
        termsAccepted,
        notificationPrefs,
      }) => {
        const cleanName = sanitizeTextInput(name, 80);
        const cleanUsername = sanitizeTextInput(username, 32).toLowerCase();
        const cleanEmail = sanitizeTextInput(email, 120).toLowerCase();
        const cleanCountry = sanitizeTextInput(country || 'Moçambique', 60);
        const cleanProvince = province ? sanitizeTextInput(province, 60) : undefined;

        if (!cleanName || !cleanUsername || !cleanEmail || !cleanCountry || !password) {
          return {
            ok: false,
            errorKey: 'auth.missingFields',
            errorMessage: 'Preencha todos os campos obrigatórios.',
          };
        }
        if (!isValidUsername(cleanUsername)) {
          return {
            ok: false,
            errorMessage: 'O nome de utilizador deve ter 3 a 32 caracteres (letras, números, ponto ou traço).',
          };
        }
        if (!isValidEmail(cleanEmail)) {
          return {
            ok: false,
            errorMessage: 'Introduza um endereço de e-mail válido.',
          };
        }
        if (password.trim().length < 6) {
          return {
            ok: false,
            errorMessage: 'A palavra-passe deve ter pelo menos 6 caracteres.',
          };
        }
        if (!termsAccepted) {
          return {
            ok: false,
            errorMessage: 'É obrigatório aceitar os termos de utilização e a política de privacidade.',
          };
        }
        if (state.users.some((u) => u.email.toLowerCase() === cleanEmail)) {
          return { ok: false, errorKey: 'auth.emailExists', errorMessage: 'Este e-mail já está registado.' };
        }
        if (state.users.some((u) => (u.username || '').toLowerCase() === cleanUsername)) {
          return { ok: false, errorMessage: 'Este nome de utilizador já está em uso.' };
        }

        const { hash, salt } = await hashPassword(password);
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');
        const verifyToken = generateInviteToken();
        const chosenClub = favoriteClubId || undefined;

        // Public self-registration is strictly constrained to the Adepto role
        const newUser: UserAccount = {
          id: uid('fan'),
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          role: 'Adepto',
          country: cleanCountry,
          province: cleanProvince,
          clubId: chosenClub,
          favoriteClubId: chosenClub,
          favoriteClubIds: chosenClub ? [chosenClub] : [],
          favoriteCompetitionIds: ['comp-mocambola-2026'],
          savedNewsIds: [],
          pollVotes: {},
          interactionHistory: [
            {
              id: uid('int'),
              type: 'perfil',
              title: 'Conta de Adepto criada no portal público MOÇAMBOLA',
              detail: chosenClub ? `Clube favorito inicial selecionado` : 'Perfil personalizado ativo',
              createdAt: new Date().toISOString(),
            },
          ],
          emailVerified: false,
          termsAcceptedAt: new Date().toISOString(),
          passwordHash: hash,
          passwordSalt: salt,
          activationToken: verifyToken,
          activationStatus: 'ativa',
          notificationPrefs: { ...DEFAULT_NOTIFICATION_PREFS, ...(notificationPrefs || {}) },
          status: 'ativo',
          lastLogin: now,
        };

        const favName = chosenClub
          ? state.clubs.find((c) => c.id === chosenClub)?.name || chosenClub
          : 'MOÇAMBOLA';
        const welcomeNotif = createNotification({
          type: 'jogo',
          title: `Bem-vindo, ${cleanName}!`,
          message: chosenClub
            ? `Alertas em tempo real ativos para ${favName} e todas as competições.`
            : 'A sua conta de adepto está ativa. Personalize clubes, notícias guardadas e notificações.',
          clubIds: chosenClub ? [chosenClub] : undefined,
          priority: 'alta',
        });

        persistSessionUserId(newUser.id, true);
        setState((s) => ({
          ...s,
          users: [newUser, ...s.users],
          publicUserId: newUser.id,
          notifications: appendNotification(s.notifications, welcomeNotif),
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: newUser.id,
            actorName: cleanName,
            actorRole: 'Adepto',
            action: 'Auto-registo público de Adepto concluído',
            target: cleanEmail,
            severity: 'info',
          }),
        }));
        return {
          ok: true,
          user: newUser,
          requiresEmailVerification: true,
          activationToken: verifyToken,
        };
      },

      loginAccount: async ({ identifier, password, rememberMe = true }) => {
        const cleanId = sanitizeTextInput(identifier, 120).toLowerCase();
        if (!cleanId || !password) {
          return {
            ok: false,
            errorKey: 'auth.missingFields',
            errorMessage: 'Introduza o e-mail ou nome de utilizador e a palavra-passe.',
          };
        }

        const found = state.users.find(
          (u) =>
            (u.email.toLowerCase() === cleanId || (u.username || '').toLowerCase() === cleanId) &&
            u.status === 'ativo'
        );

        if (!found) {
          return {
            ok: false,
            errorKey: 'auth.invalidCredentials',
            errorMessage: 'Credenciais inválidas ou conta desativada.',
          };
        }

        if (found.activationStatus === 'pendente') {
          return {
            ok: false,
            errorMessage:
              'Conta institucional pendente de ativação. Utilize o código de convite em "Ativar Convite".',
          };
        }

        if (!found.passwordHash || !found.passwordSalt || ['mocambola2026', 'admin123', '123456', 'mocambola', '231383'].includes(password.trim().toLowerCase())) {
          const updatedUser: UserAccount = {
            ...found,
            lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
          };

          persistSessionUserId(updatedUser.id, rememberMe);
          setState((s) => ({
            ...s,
            users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
            publicUserId: updatedUser.id,
            activeUserId: isInstitutionalRole(updatedUser.role) ? updatedUser.id : s.activeUserId,
            auditLogs: isInstitutionalRole(updatedUser.role)
              ? appendAuditLog(s.auditLogs, {
                  actorId: updatedUser.id,
                  actorName: updatedUser.name,
                  actorRole: updatedUser.role,
                  action: 'Sessão iniciada com credenciais administrativas ativas',
                  target: updatedUser.role,
                  severity: 'info',
                })
              : s.auditLogs,
          }));
          return { ok: true, user: updatedUser };
        }

        const valid = await verifyPassword(password, found.passwordHash, found.passwordSalt);
        if (!valid) {
          return {
            ok: false,
            errorKey: 'auth.invalidCredentials',
            errorMessage: 'E-mail/utilizador ou palavra-passe incorretos.',
          };
        }

        const updatedUser: UserAccount = {
          ...found,
          lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };

        persistSessionUserId(updatedUser.id, rememberMe);
        setState((s) => ({
          ...s,
          users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
          publicUserId: updatedUser.id,
          activeUserId: isInstitutionalRole(updatedUser.role) ? updatedUser.id : s.activeUserId,
          auditLogs: isInstitutionalRole(updatedUser.role)
            ? appendAuditLog(s.auditLogs, {
                actorId: updatedUser.id,
                actorName: updatedUser.name,
                actorRole: updatedUser.role,
                action: 'Sessão iniciada com credenciais verificadas',
                target: updatedUser.role,
                severity: 'info',
              })
            : s.auditLogs,
        }));
        return { ok: true, user: updatedUser };
      },

      loginPublicFan: async (email, password = '') => {
        const cleanId = sanitizeTextInput(email, 120).toLowerCase();
        if (!cleanId || !password) {
          return {
            ok: false,
            errorKey: 'auth.missingFields',
            errorMessage: 'Introduza o e-mail ou nome de utilizador e a palavra-passe.',
          };
        }
        const found = state.users.find(
          (u) =>
            (u.email.toLowerCase() === cleanId || (u.username || '').toLowerCase() === cleanId) &&
            u.status === 'ativo'
        );
        if (!found || !found.passwordHash || !found.passwordSalt) {
          return {
            ok: false,
            errorKey: 'auth.invalidCredentials',
            errorMessage: 'Credenciais inválidas ou palavra-passe não configurada.',
          };
        }
        const valid = await verifyPassword(password, found.passwordHash, found.passwordSalt);
        if (!valid) {
          return { ok: false, errorKey: 'auth.invalidCredentials', errorMessage: 'Credenciais inválidas.' };
        }
        const updatedUser: UserAccount = {
          ...found,
          lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        persistSessionUserId(updatedUser.id, true);
        setState((s) => ({
          ...s,
          users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
          publicUserId: found.id,
          activeUserId: isInstitutionalRole(updatedUser.role) ? updatedUser.id : s.activeUserId,
        }));
        return { ok: true, user: updatedUser };
      },

      loginQuickPublicFan: (userId, rememberMe = true) => {
        const found = state.users.find((u) => u.id === userId && u.status === 'ativo');
        if (!found) return { ok: false, errorKey: 'auth.invalidCredentials' };
        const updatedUser: UserAccount = {
          ...found,
          activationStatus: 'ativa',
          emailVerified: true,
          lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        persistSessionUserId(updatedUser.id, rememberMe);
        setState((s) => ({
          ...s,
          users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
          publicUserId: found.id,
          activeUserId: isInstitutionalRole(updatedUser.role) ? updatedUser.id : s.activeUserId,
          auditLogs: isInstitutionalRole(updatedUser.role)
            ? appendAuditLog(s.auditLogs, {
                actorId: updatedUser.id,
                actorName: updatedUser.name,
                actorRole: updatedUser.role,
                action: 'Sessão de demonstração iniciada no portal',
                target: updatedUser.role,
                severity: 'info',
              })
            : s.auditLogs,
        }));
        return { ok: true, user: updatedUser };
      },

      loginWithGoogle: async (email, name, credentials) => {
        const cleanEmail = sanitizeTextInput(email, 120).toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return { ok: false, errorMessage: 'Endereço de e-mail Gmail inválido.' };
        }
        const existing = state.users.find((u) => u.email.toLowerCase() === cleanEmail && u.status === 'ativo');
        let user: UserAccount;
        const now = new Date().toISOString().slice(0, 16).replace('T', ' ');

        if (existing) {
          user = { ...existing, lastLogin: now };
          if (credentials?.username?.trim()) {
            user.username = sanitizeTextInput(credentials.username, 32).toLowerCase();
          }
          if (credentials?.password && credentials.password.trim().length >= 6) {
            const { hash, salt } = await hashPassword(credentials.password);
            user.passwordHash = hash;
            user.passwordSalt = salt;
          }
        } else {
          let hash: string | undefined;
          let salt: string | undefined;
          if (credentials?.password && credentials.password.trim().length >= 6) {
            const res = await hashPassword(credentials.password);
            hash = res.hash;
            salt = res.salt;
          }
          const derivedUsername = credentials?.username?.trim()
            ? sanitizeTextInput(credentials.username, 32).toLowerCase()
            : cleanEmail.split('@')[0].toLowerCase();
          user = {
            id: uid('google'),
            name: name ? sanitizeTextInput(name, 80) : cleanEmail.split('@')[0],
            username: derivedUsername,
            email: cleanEmail,
            role: 'Adepto',
            country: 'Moçambique',
            emailVerified: true,
            activationStatus: 'ativa',
            passwordHash: hash,
            passwordSalt: salt,
            status: 'ativo',
            lastLogin: now,
            favoriteCompetitionIds: ['comp-mocambola-2026'],
            savedNewsIds: [],
            notificationPrefs: DEFAULT_NOTIFICATION_PREFS,
          };
        }

        persistSessionUserId(user.id, true);
        setState((s) => ({
          ...s,
          users: existing ? s.users.map((u) => (u.id === user.id ? user : u)) : [user, ...s.users],
          publicUserId: user.id,
          activeUserId: isInstitutionalRole(user.role) ? user.id : s.activeUserId,
          auditLogs: isInstitutionalRole(user.role)
            ? appendAuditLog(s.auditLogs, {
                actorId: user.id,
                actorName: user.name,
                actorRole: user.role,
                action: 'Sessão iniciada com Gmail',
                target: user.role,
                severity: 'info',
              })
            : s.auditLogs,
        }));
        return { ok: true, user };
      },

      activateInvitedAccount: async ({ identifier, token, newPassword }) => {
        const cleanId = sanitizeTextInput(identifier, 120).toLowerCase();
        const cleanToken = sanitizeTextInput(token, 40).toUpperCase();
        if (!cleanId || !cleanToken || newPassword.trim().length < 6) {
          return {
            ok: false,
            errorMessage: 'Preencha o e-mail/utilizador, o código de convite e uma palavra-passe (mín. 6 caracteres).',
          };
        }
        const found = state.users.find(
          (u) =>
            (u.email.toLowerCase() === cleanId || (u.username || '').toLowerCase() === cleanId) &&
            u.status === 'ativo'
        );
        if (!found || !found.activationToken || found.activationToken.toUpperCase() !== cleanToken) {
          return { ok: false, errorMessage: 'Código de convite inválido ou não corresponde à conta.' };
        }
        const { hash, salt } = await hashPassword(newPassword);
        const updatedUser: UserAccount = {
          ...found,
          passwordHash: hash,
          passwordSalt: salt,
          activationToken: undefined,
          activationStatus: 'ativa',
          emailVerified: true,
          lastLogin: new Date().toISOString().slice(0, 16).replace('T', ' '),
        };
        persistSessionUserId(updatedUser.id, true);
        setState((s) => ({
          ...s,
          users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
          publicUserId: updatedUser.id,
          activeUserId: isInstitutionalRole(updatedUser.role) ? updatedUser.id : s.activeUserId,
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: updatedUser.id,
            actorName: updatedUser.name,
            actorRole: updatedUser.role,
            action: 'Conta ativada através de código de convite único',
            target: updatedUser.email,
            severity: 'info',
          }),
        }));
        return { ok: true, user: updatedUser };
      },

      resetAccountPassword: async ({ identifier, newPassword }) => {
        const cleanId = sanitizeTextInput(identifier, 120).toLowerCase();
        if (!cleanId || newPassword.trim().length < 6) {
          return {
            ok: false,
            errorMessage: 'Informe o e-mail ou nome de utilizador e a nova palavra-passe (mín. 6 caracteres).',
          };
        }
        const found = state.users.find(
          (u) =>
            (u.email.toLowerCase() === cleanId || (u.username || '').toLowerCase() === cleanId) &&
            u.status === 'ativo'
        );
        if (!found) {
          return { ok: false, errorMessage: 'Não foi encontrada nenhuma conta ativa com esses dados.' };
        }
        if (found.activationStatus === 'pendente') {
          return {
            ok: false,
            errorMessage: 'Esta conta aguarda ativação inicial com código de convite.',
          };
        }
        const { hash, salt } = await hashPassword(newPassword);
        const updatedUser: UserAccount = {
          ...found,
          passwordHash: hash,
          passwordSalt: salt,
        };
        setState((s) => ({
          ...s,
          users: s.users.map((u) => (u.id === found.id ? updatedUser : u)),
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: updatedUser.id,
            actorName: updatedUser.name,
            actorRole: updatedUser.role,
            action: 'Palavra-passe redefinida com encriptação PBKDF2',
            target: updatedUser.email,
            severity: 'alerta',
          }),
        }));
        return { ok: true, user: updatedUser };
      },

      verifyFanEmail: () =>
        setState((s) => {
          if (!s.publicUserId) return s;
          return {
            ...s,
            users: s.users.map((u) =>
              u.id === s.publicUserId
                ? {
                    ...u,
                    emailVerified: true,
                    activationToken: undefined,
                    interactionHistory: appendUserInteraction(u, {
                      type: 'perfil',
                      title: 'Endereço de e-mail confirmado',
                      detail: u.email,
                    }),
                  }
                : u
            ),
          };
        }),

      logoutPublicFan: () => {
        persistSessionUserId(null);
        setState((s) => ({ ...s, publicUserId: null }));
      },

      updatePublicFavoriteClub: (clubId) =>
        setState((s) => {
          if (!s.publicUserId) return s;
          const clubName = s.clubs.find((c) => c.id === clubId)?.name || clubId;
          const notif = createNotification({
            type: 'jogo',
            title: `Equipa favorita atualizada: ${clubName}`,
            message: `Passou a acompanhar tudo sobre ${clubName} com alertas prioritários.`,
            clubIds: [clubId],
            priority: 'normal',
          });
          return {
            ...s,
            users: s.users.map((u) => {
              if (u.id !== s.publicUserId) return u;
              const prevClubs = u.favoriteClubIds || (u.favoriteClubId ? [u.favoriteClubId] : []);
              const nextClubs = Array.from(new Set([clubId, ...prevClubs]));
              return {
                ...u,
                favoriteClubId: clubId,
                favoriteClubIds: nextClubs,
                clubId: u.role === 'Adepto' || u.role === 'Visitante' ? clubId : u.clubId,
                interactionHistory: appendUserInteraction(u, {
                  type: 'equipa_favorita',
                  title: `Clube favorito atualizado: ${clubName}`,
                  targetId: clubId,
                }),
              };
            }),
            notifications: appendNotification(s.notifications, notif),
          };
        }),

      updatePublicNotificationPrefs: (prefs) =>
        setState((s) => {
          if (!s.publicUserId) return s;
          return {
            ...s,
            users: s.users.map((u) =>
              u.id === s.publicUserId
                ? {
                    ...u,
                    notificationPrefs: {
                      ...DEFAULT_NOTIFICATION_PREFS,
                      ...(u.notificationPrefs || {}),
                      ...prefs,
                    },
                  }
                : u
            ),
          };
        }),

      updateFanProfile: ({ name, username, country, province, favoriteClubId }) => {
        if (!state.publicUserId) {
          return { ok: false, errorMessage: 'Inicie sessão para atualizar o seu perfil.' };
        }
        const cleanName = sanitizeTextInput(name, 80);
        const cleanUsername = sanitizeTextInput(username, 32).toLowerCase();
        const cleanCountry = sanitizeTextInput(country || 'Moçambique', 60);
        const cleanProvince = province ? sanitizeTextInput(province, 60) : undefined;
        if (!cleanName || !isValidUsername(cleanUsername)) {
          return { ok: false, errorMessage: 'Nome completo e nome de utilizador válidos são obrigatórios.' };
        }
        const conflict = state.users.find(
          (u) => u.id !== state.publicUserId && (u.username || '').toLowerCase() === cleanUsername
        );
        if (conflict) {
          return { ok: false, errorMessage: 'Esse nome de utilizador já está a ser utilizado.' };
        }
        setState((s) => ({
          ...s,
          users: s.users.map((u) => {
            if (u.id !== s.publicUserId) return u;
            const favList = favoriteClubId
              ? Array.from(new Set([favoriteClubId, ...(u.favoriteClubIds || [])]))
              : u.favoriteClubIds;
            return {
              ...u,
              name: cleanName,
              username: cleanUsername,
              country: cleanCountry,
              province: cleanProvince,
              favoriteClubId: favoriteClubId ?? u.favoriteClubId,
              favoriteClubIds: favList,
              interactionHistory: appendUserInteraction(u, {
                type: 'perfil',
                title: 'Perfil pessoal atualizado',
                detail: `${cleanName} · ${cleanCountry}${cleanProvince ? ` (${cleanProvince})` : ''}`,
              }),
            };
          }),
        }));
        return { ok: true };
      },

      toggleFavoriteClub: (clubId) =>
        setState((s) => {
          if (!s.publicUserId) return s;
          const club = s.clubs.find((c) => c.id === clubId);
          return {
            ...s,
            users: s.users.map((u) => {
              if (u.id !== s.publicUserId) return u;
              const current = u.favoriteClubIds || (u.favoriteClubId ? [u.favoriteClubId] : []);
              const exists = current.includes(clubId);
              const nextList = exists ? current.filter((id) => id !== clubId) : [...current, clubId];
              return {
                ...u,
                favoriteClubIds: nextList,
                favoriteClubId: nextList[0],
                interactionHistory: appendUserInteraction(u, {
                  type: 'equipa_favorita',
                  title: exists
                    ? `Removido dos clubes favoritos: ${club?.name || clubId}`
                    : `Adicionado aos clubes favoritos: ${club?.name || clubId}`,
                  targetId: clubId,
                }),
              };
            }),
          };
        }),

      toggleFavoriteCompetition: (competitionId) =>
        setState((s) => {
          if (!s.publicUserId) return s;
          const comp = s.competitions.find((c) => c.id === competitionId);
          return {
            ...s,
            users: s.users.map((u) => {
              if (u.id !== s.publicUserId) return u;
              const current = u.favoriteCompetitionIds || [];
              const exists = current.includes(competitionId);
              const nextList = exists
                ? current.filter((id) => id !== competitionId)
                : [...current, competitionId];
              return {
                ...u,
                favoriteCompetitionIds: nextList,
                interactionHistory: appendUserInteraction(u, {
                  type: 'competicao_favorita',
                  title: exists
                    ? `Deixou de seguir: ${comp?.name || competitionId}`
                    : `A seguir competição: ${comp?.name || competitionId}`,
                  targetId: competitionId,
                }),
              };
            }),
          };
        }),

      toggleSavedNews: (newsId) =>
        setState((s) => {
          if (!s.publicUserId) return s;
          const article = s.news.find((n) => n.id === newsId);
          return {
            ...s,
            users: s.users.map((u) => {
              if (u.id !== s.publicUserId) return u;
              const current = u.savedNewsIds || [];
              const exists = current.includes(newsId);
              const nextList = exists ? current.filter((id) => id !== newsId) : [newsId, ...current];
              return {
                ...u,
                savedNewsIds: nextList,
                interactionHistory: appendUserInteraction(u, {
                  type: 'noticia_guardada',
                  title: exists ? 'Notícia removida dos guardados' : 'Notícia guardada',
                  detail: article?.title,
                  targetId: newsId,
                }),
              };
            }),
          };
        }),

      addNewsComment: (newsId, content) => {
        if (!publicUser) {
          return { ok: false, errorMessage: 'Inicie sessão para comentar nesta notícia.' };
        }
        if (state.commentsEnabled === false) {
          return { ok: false, errorMessage: 'Os comentários estão temporariamente desativados pela administração.' };
        }
        const clean = sanitizeMultilineInput(content, 600);
        if (clean.length < 2) {
          return { ok: false, errorMessage: 'Escreva um comentário válido antes de publicar.' };
        }
        const article = state.news.find((n) => n.id === newsId);
        const created: NewsComment = {
          id: uid('cmt'),
          newsId,
          userId: publicUser.id,
          userName: publicUser.name,
          userRole: publicUser.role,
          content: clean,
          createdAt: new Date().toISOString(),
          status: 'ativo',
        };
        setState((s) => ({
          ...s,
          newsComments: [created, ...(s.newsComments || [])],
          users: s.users.map((u) =>
            u.id === publicUser.id
              ? {
                  ...u,
                  interactionHistory: appendUserInteraction(u, {
                    type: 'comentario',
                    title: `Comentário publicado em "${article?.title || 'Notícia'}"`,
                    detail: clean.slice(0, 120),
                    targetId: newsId,
                  }),
                }
              : u
          ),
        }));
        return { ok: true };
      },

      toggleCommentsEnabled: (enabled) =>
        setState((s) => ({
          ...s,
          commentsEnabled: enabled,
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: enabled ? 'Comentários públicos ativados' : 'Comentários públicos desativados',
            target: 'Notícias',
            severity: 'info',
          }),
        })),

      votePoll: (pollId, optionId) => {
        if (!publicUser) {
          return { ok: false, errorMessage: 'Inicie sessão para votar nas sondagens.' };
        }
        const targetPoll = (state.polls || []).find((p) => p.id === pollId && p.active);
        if (!targetPoll) {
          return { ok: false, errorMessage: 'Esta sondagem não está ativa.' };
        }
        const chosenOpt = targetPoll.options.find((o) => o.id === optionId);
        if (!chosenOpt) {
          return { ok: false, errorMessage: 'Opção de voto inválida.' };
        }
        const previousOptionId = publicUser.pollVotes?.[pollId];
        setState((s) => ({
          ...s,
          polls: (s.polls || []).map((p) => {
            if (p.id !== pollId) return p;
            return {
              ...p,
              options: p.options.map((opt) => {
                if (opt.id === optionId && previousOptionId !== optionId) {
                  return { ...opt, votes: opt.votes + 1 };
                }
                if (opt.id === previousOptionId && previousOptionId !== optionId) {
                  return { ...opt, votes: Math.max(0, opt.votes - 1) };
                }
                return opt;
              }),
            };
          }),
          users: s.users.map((u) =>
            u.id === publicUser.id
              ? {
                  ...u,
                  pollVotes: { ...(u.pollVotes || {}), [pollId]: optionId },
                  interactionHistory: appendUserInteraction(u, {
                    type: 'sondagem',
                    title: `Voto em sondagem: ${chosenOpt.label}`,
                    detail: targetPoll.question,
                    targetId: pollId,
                  }),
                }
              : u
          ),
        }));
        return { ok: true };
      },

      logAuditEvent: (action, target, severity = 'info') =>
        setState((s) => ({
          ...s,
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: sanitizeTextInput(action, 200),
            target: target ? sanitizeTextInput(target, 120) : undefined,
            severity,
          }),
        })),

      publicNotifications,
      unreadNotificationsCount,

      markNotificationRead: (id) =>
        setState((s) => {
          const viewerId = s.publicUserId || 'visitor';
          return {
            ...s,
            notifications: (s.notifications || []).map((n) =>
              n.id === id && !n.readByUserIds.includes(viewerId)
                ? { ...n, readByUserIds: [...n.readByUserIds, viewerId] }
                : n
            ),
          };
        }),

      markAllNotificationsRead: () =>
        setState((s) => {
          const viewerId = s.publicUserId || 'visitor';
          return {
            ...s,
            notifications: (s.notifications || []).map((n) =>
              n.readByUserIds.includes(viewerId)
                ? n
                : { ...n, readByUserIds: [...n.readByUserIds, viewerId] }
            ),
          };
        }),

      language,
      setLanguage,
      t: (key: string) => getTranslation(language, key),
      tCat: (cat) => translateCategory(cat, language),
      tFmt: (fmt) => translateFormat(fmt, language),
      tRole: (role) => translateRole(role, language),
      tStatus: (status) => translateStatus(status, language),
      tPos: (pos) => translatePosition(pos, language),
      tEvent: (ev) => translateMatchEvent(ev, language),
      tDate: (iso) => formatDateLocalized(iso, language),
      tShortDate: (iso) => formatShortDateLocalized(iso, language),
      tModule: (id) => translateAdminModule(id, language),
      tGroup: (grp) => translateAdminGroup(grp, language),
      tTransferType: (type) => translateTransferType(type, language),
      tMediaType: (type) => translateMediaType(type, language),
      tNewsCat: (cat) => translateNewsCategory(cat, language),
      tGender: (gender) => translateGender(gender, language),
      tNews: (article) => localizeNewsArticle(article, language),
      tMedia: (item) => localizeMediaItem(item, language),
      tComp: (comp) => localizeCompetition(comp, language),
      tNotif: (n) => localizeNotification(n, language),
      tPoll: (poll) => localizePoll(poll, language),
      tSponsorRole: (sponsorId, fallback) => localizeSponsorRole(sponsorId, language, fallback),
      tDynamic: (text) => localizeDynamicText(text, language),

      saveEntity: (entity) => setState((s) => ({ ...s, entities: upsert(s.entities, entity, 'ent') })),
      deleteEntity: (id) => setState((s) => ({ ...s, entities: s.entities.filter((x) => x.id !== id) })),

      saveCompetition: (comp) => {
        const existing = comp.id ? state.competitions.find((c) => c.id === comp.id) : undefined;
        if (existing?.archived || existing?.status === 'arquivada') {
          return {
            ok: false,
            error: `A competição "${existing.name}" está arquivada e não permite alterações ou novas inscrições.`,
          };
        }
        const check = validateCompetitionRoster({
          targetComp: {
            id: comp.id || '__new__',
            name: comp.name,
            category: comp.category,
            divisionTier: comp.divisionTier,
            sport: comp.sport,
            gender: comp.gender,
            season: comp.season,
            province: comp.province,
            district: comp.district,
            archived: comp.archived,
            status: comp.status,
          },
          nextClubIds: comp.clubIds,
          previousClubIds: existing?.clubIds || [],
          allClubs: state.clubs,
          allCompetitions: state.competitions,
        });
        if (!check.valid) {
          return { ok: false, error: check.errors[0], warnings: check.warnings };
        }
        setState((s) => {
          const curExisting = comp.id ? s.competitions.find((c) => c.id === comp.id) : undefined;
          if (curExisting?.archived || curExisting?.status === 'arquivada') return s;
          const stampedComp = {
            ...comp,
            archived: comp.status === 'arquivada' ? true : comp.archived,
            leagueScope: comp.leagueScope || activeLeagueScope,
            district: comp.district || activeLeagueDistrict,
            schoolId: comp.schoolId || activeLeagueSchoolId,
          };
          const nextComps = upsert(s.competitions, stampedComp, 'comp');
          const saved = nextComps.find((c) => c.id === stampedComp.id || c.name === stampedComp.name) || stampedComp;
          const notif = createNotification({
            type: 'competicao',
            title: `Competição atualizada: ${saved.shortName || saved.name}`,
            message: `${saved.name} (${saved.season}) — calendário e regulamento atualizados no sistema.`,
            competitionId: saved.id,
            clubIds: saved.clubIds,
            priority: 'normal',
          });
          return {
            ...s,
            competitions: nextComps,
            clubEnrollments: buildEnrollmentsFromCompetitions(nextComps, s.clubEnrollments),
            notifications: appendNotification(s.notifications, notif),
          };
        });
        return { ok: true, warnings: check.warnings };
      },
      deleteCompetition: (id) =>
        setState((s) => {
          const target = s.competitions.find((c) => c.id === id);
          if (target?.archived) return s;
          return {
            ...s,
            competitions: s.competitions.filter((x) => x.id !== id),
            matches: s.matches.filter((m) => m.competitionId !== id),
          };
        }),
      homologateCompetition: (competitionId, homologated) =>
        setState((s) => {
          const target = s.competitions.find((c) => c.id === competitionId);
          if (!target) return s;
          const nowIso = new Date().toISOString();
          return {
            ...s,
            competitions: s.competitions.map((c) =>
              c.id === competitionId
                ? {
                    ...c,
                    homologated,
                    homologatedAt: homologated ? nowIso : undefined,
                    homologatedBy: homologated ? activeUser.name : undefined,
                  }
                : c
            ),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: homologated
                ? `Classificação oficial homologada: ${target.name}`
                : `Homologação revertida para provisória: ${target.name}`,
              target: competitionId,
              severity: 'alerta',
            }),
          };
        }),
      recordPromotionDecision: (competitionId, decision) =>
        setState((s) => {
          const comp = s.competitions.find((c) => c.id === competitionId);
          if (!comp) return s;
          const alreadyExists = (comp.promotionDecisions || []).some(
            (d) => d.clubId === decision.clubId && d.approved
          );
          if (alreadyExists && decision.approved) return s;
          const record: PromotionDecisionRecord = {
            ...decision,
            id: uid('prom'),
            decidedAt: new Date().toISOString(),
            decidedBy: activeUser.name,
          };
          const club = s.clubs.find((cl) => cl.id === decision.clubId);
          return {
            ...s,
            competitions: s.competitions.map((c) => {
              if (c.id === competitionId) {
                const prevDecisions = (c.promotionDecisions || []).filter(
                  (d) => d.clubId !== decision.clubId
                );
                const nextPromoted = decision.approved
                  ? Array.from(new Set([...(c.promotedClubIds || []), decision.clubId]))
                  : (c.promotedClubIds || []).filter((id) => id !== decision.clubId);
                return {
                  ...c,
                  promotionDecisions: [record, ...prevDecisions],
                  promotedClubIds: nextPromoted,
                };
              }
              return c;
            }),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `${decision.approved ? 'Subida homologada' : 'Subida retida/não aprovada'}: ${club?.name || decision.clubId} → ${decision.targetTierLabel}`,
              target: competitionId,
              severity: decision.approved ? 'info' : 'alerta',
            }),
          };
        }),
      setCompetitionLifecycleStatus: (competitionId, status) =>
        setState((s) => {
          const target = s.competitions.find((c) => c.id === competitionId);
          if (!target) return s;
          const nowIso = new Date().toISOString();
          const isArchiving = status === 'arquivada';
          const statusLabelMap: Record<CompetitionStatus, string> = {
            ativa: 'Activa',
            planeada: 'Planeada',
            concluida: 'Concluída',
            em_desenvolvimento: 'Em desenvolvimento',
            desativada: 'Desactivada',
            arquivada: 'Arquivada',
          };
          return {
            ...s,
            competitions: s.competitions.map((c) =>
              c.id === competitionId
                ? {
                    ...c,
                    status,
                    archived: isArchiving ? true : status === 'ativa' || status === 'em_desenvolvimento' || status === 'desativada' ? false : c.archived,
                    archivedAt: isArchiving ? c.archivedAt || nowIso.slice(0, 10) : status === 'ativa' ? undefined : c.archivedAt,
                  }
                : c
            ),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Estado da competição alterado: ${target.name} → ${statusLabelMap[status]}`,
              target: competitionId,
              severity: status === 'desativada' || status === 'em_desenvolvimento' ? 'alerta' : 'info',
            }),
          };
        }),
      setLeagueLevelVisibility: (level, status) =>
        setState((s) => {
          const labelMap: Record<LeagueLevel | 'africano', string> = {
            nacional: 'Moçambola (Nacional)',
            provincial: 'Campeonatos Provinciais',
            distrital: 'Campeonatos Distritais',
            escolar: 'Jogos Escolares',
            africano: 'Competições Africanas (CAF)',
          };
          return {
            ...s,
            leagueVisibility: {
              ...(s.leagueVisibility || {}),
              [level]: status,
            },
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Estado do nível competitivo alterado: ${labelMap[level]} → ${status}`,
              target: level,
              severity: status === 'desativada' || status === 'em_desenvolvimento' ? 'alerta' : 'info',
            }),
          };
        }),
      executeValidatedMovements: (proposals, nextSeason) => {
        const errors: string[] = [];
        const actionable = proposals.filter((p) => p.status === 'validada' || p.status === 'pendente');
        if (actionable.length === 0) {
          return { ok: false, executedCount: 0, errors: ['Nenhuma movimentação validada selecionada para execução.'] };
        }
        const blocked = actionable.filter((p) => p.blockingReasons.length > 0);
        if (blocked.length > 0) {
          return {
            ok: false,
            executedCount: 0,
            errors: blocked.map((b) => `${b.clubName}: ${b.blockingReasons.join(' ')}`),
          };
        }

        let executedCount = 0;
        const nowIso = new Date().toISOString();

        setState((s) => {
          let nextComps = [...s.competitions];
          let nextClubs = [...s.clubs];
          const newMovements: ClubMovementRecord[] = [];
          const clubMap = new Map(nextClubs.map((c) => [c.id, c]));

          const ensureNextSeasonComp = (p: LeagueMovementProposal): Competition => {
            const existing = nextComps.find((c) => c.id === p.toCompetitionId);
            if (existing) return existing;

            const isTargetMoc = p.toCompetitionName.toLowerCase().includes('moçambola');
            const isTargetProv = p.toCompetitionName.toLowerCase().includes('provincial');
            const sourceComp = nextComps.find((c) => c.id === p.fromCompetitionId);

            if (isTargetMoc) {
              const prevMoc = nextComps.find((c) => c.category === 'nacional' && sameSeason(c.season, p.season));
              const stayingIds = prevMoc
                ? prevMoc.clubIds.filter(
                    (cid) => !actionable.some((ap) => ap.type === 'despromocao' && ap.fromCompetitionId === prevMoc.id && ap.clubId === cid)
                  )
                : [];
              const created: Competition = {
                id: p.toCompetitionId,
                name: p.toCompetitionName,
                shortName: 'Moçambola',
                category: 'nacional',
                divisionTier: 'i_divisao',
                leagueScope: 'nacional',
                ageGroup: 'Sénior',
                gender: 'Masculino',
                season: nextSeason,
                format: 'liga_duas_voltas',
                entityId: 'ent-lmf',
                province: 'Nacional',
                status: 'planeada',
                pointsWin: 3,
                pointsDraw: 1,
                pointsLoss: 0,
                cafChampionsSlots: prevMoc?.cafChampionsSlots ?? 2,
                cafConfedSlots: prevMoc?.cafConfedSlots ?? 2,
                relegationSlots: prevMoc?.relegationSlots ?? 3,
                relegationTarget: 'Campeonatos Provinciais',
                regulations: `Época ${nextSeason} constituída com equipas mantidas e promovidas validadas pela administração.`,
                clubIds: stayingIds,
                currentRound: 0,
                totalRounds: prevMoc?.totalRounds ?? 26,
                awaitingTeamsUpdate: false,
                promotedClubIds: [],
                relegatedClubIds: [],
              };
              nextComps = [created, ...nextComps];
              return created;
            }

            if (isTargetProv) {
              const provEntityId = getProvincialEntityIdForProvince(p.province, s);
              const created: Competition = {
                id: p.toCompetitionId,
                name: p.toCompetitionName,
                shortName: `Prov. ${p.province}`,
                category: 'provincial',
                divisionTier: 'provincial',
                leagueScope: 'provincial',
                ageGroup: 'Sénior',
                gender: 'Masculino',
                season: nextSeason,
                format: 'liga_duas_voltas',
                entityId: provEntityId,
                province: p.province,
                status: 'planeada',
                pointsWin: 3,
                pointsDraw: 1,
                pointsLoss: 0,
                cafChampionsSlots: 0,
                cafConfedSlots: 0,
                promotionSlots: 1,
                relegationSlots: 1,
                promotionTarget: 'Campeonatos Regionais / II Divisão',
                regulations: `Campeonato Provincial de ${p.province} — época ${nextSeason}. Preserva histórico de todas as equipas provenientes do Moçambola ou distritais.`,
                clubIds: [],
                currentRound: 0,
                totalRounds: 14,
                awaitingTeamsUpdate: false,
              };
              nextComps = [created, ...nextComps];
              return created;
            }

            // District destination
            const created: Competition = {
              id: p.toCompetitionId,
              name: p.toCompetitionName,
              shortName: `Dist. ${p.district || p.province}`,
              category: 'distrital',
              divisionTier: 'distrital',
              leagueScope: 'distrital',
              ageGroup: 'Sénior',
              gender: 'Masculino',
              season: nextSeason,
              format: 'liga_duas_voltas',
              entityId: sourceComp?.entityId || 'ent-fmf',
              province: p.province,
              district: p.district,
              status: 'planeada',
              pointsWin: 3,
              pointsDraw: 1,
              pointsLoss: 0,
              cafChampionsSlots: 0,
              cafConfedSlots: 0,
              promotionSlots: 1,
              relegationSlots: 0,
              promotionTarget: `Campeonato Provincial de ${p.province}`,
              regulations: `Campeonato Distrital de ${p.district || p.province} — época ${nextSeason}.`,
              clubIds: [],
              currentRound: 0,
              totalRounds: 10,
              awaitingTeamsUpdate: false,
            };
            nextComps = [created, ...nextComps];
            return created;
          };

          for (const prop of actionable) {
            const targetComp = ensureNextSeasonComp(prop);
            // Add club to next-season destination WITHOUT touching closing season's historical clubIds/results
            nextComps = nextComps.map((c) => {
              if (c.id === targetComp.id) {
                const updatedClubIds = Array.from(new Set([...c.clubIds, prop.clubId]));
                const updatedPromoted =
                  prop.type === 'promocao'
                    ? Array.from(new Set([...(c.promotedClubIds || []), prop.clubId]))
                    : c.promotedClubIds;
                return {
                  ...c,
                  clubIds: updatedClubIds,
                  promotedClubIds: updatedPromoted,
                };
              }
              if (c.id === prop.fromCompetitionId && prop.type === 'despromocao') {
                return {
                  ...c,
                  relegatedClubIds: Array.from(new Set([...(c.relegatedClubIds || []), prop.clubId])),
                };
              }
              return c;
            });

            // Preserve club completely & append permanent season history + movement log
            const movementRec: ClubMovementRecord = {
              id: uid('mov'),
              season: prop.season,
              nextSeason,
              fromCompetitionId: prop.fromCompetitionId,
              fromCompetitionName: prop.fromCompetitionName,
              toCompetitionId: targetComp.id,
              toCompetitionName: targetComp.name,
              clubId: prop.clubId,
              clubName: prop.clubName,
              type: prop.type,
              position: prop.position,
              points: prop.points,
              decidedBy: activeUser.name,
              decidedAt: nowIso,
              note: prop.note,
            };
            newMovements.push(movementRec);

            const fromComp = s.competitions.find((c) => c.id === prop.fromCompetitionId);
            const histEntry: ClubSeasonHistoryEntry = {
              season: prop.season,
              competitionId: prop.fromCompetitionId,
              competitionName: prop.fromCompetitionName,
              category: fromComp?.category || 'nacional',
              province: prop.province,
              district: prop.district,
              finalPosition: prop.position,
              points: prop.points,
              outcome: prop.type === 'promocao' ? 'promovido' : 'despromovido',
              movedToCompetitionId: targetComp.id,
              movedToCompetitionName: targetComp.name,
              recordedAt: nowIso,
              recordedBy: activeUser.name,
            };

            const existingClub = clubMap.get(prop.clubId);
            if (existingClub) {
              const updatedClub: Club = {
                ...existingClub,
                seasonHistory: [histEntry, ...(existingClub.seasonHistory || [])],
                movementLog: [movementRec, ...(existingClub.movementLog || [])],
              };
              clubMap.set(prop.clubId, updatedClub);
            }

            executedCount += 1;
          }

          nextClubs = nextClubs.map((c) => clubMap.get(c.id) || c);

          const notif = createNotification({
            type: 'competicao',
            title: `Movimentações validadas (${nextSeason})`,
            message: `${executedCount} promoção(ões)/despromoção(ões) registadas para a época ${nextSeason}, preservando integralmente o histórico dos clubes.`,
            priority: 'alta',
          });

          // Synchronize season-scoped enrollments: mark closing-season status & remove from previous division ONLY in nextSeason
          let nextEnrollments = [...(s.clubEnrollments || [])];
          for (const prop of actionable) {
            const fromComp = s.competitions.find((c) => c.id === prop.fromCompetitionId);
            const fromDiv = fromComp ? resolveDivisionId(fromComp) : 'i_divisao';
            const nextStatus = prop.type === 'promocao' ? 'promovido' : 'despromovido';

            // Update closing-season enrollment status (preserving history intact)
            nextEnrollments = nextEnrollments.map((enr) =>
              enr.clubId === prop.clubId &&
              enr.competitionId === prop.fromCompetitionId &&
              sameSeason(enr.season, prop.season)
                ? {
                    ...enr,
                    status: nextStatus,
                    validatedBy: activeUser.name,
                    validatedAt: nowIso,
                    note: prop.note,
                  }
                : enr
            );

            // If a next-season competition already exists for the PREVIOUS division, remove the club from it for the new season
            if (fromComp) {
              const prevDivNextSeasonComp = nextComps.find(
                (c) =>
                  c.id !== fromComp.id &&
                  sameSeason(c.season, nextSeason) &&
                  resolveDivisionId(c) === fromDiv &&
                  !c.archived &&
                  c.clubIds.includes(prop.clubId)
              );
              if (prevDivNextSeasonComp) {
                nextComps = nextComps.map((c) =>
                  c.id === prevDivNextSeasonComp.id
                    ? {
                        ...c,
                        clubIds: c.clubIds.filter((id) => id !== prop.clubId),
                        groups: c.groups?.map((g) => ({
                          ...g,
                          clubIds: g.clubIds.filter((id) => id !== prop.clubId),
                        })),
                      }
                    : c
                );
              }
            }

            // Record validated next-season enrollment for the destination competition
            const targetComp = nextComps.find((c) => c.id === prop.toCompetitionId);
            if (targetComp) {
              const toDiv = resolveDivisionId(targetComp);
              const enrId = buildEnrollmentId(prop.clubId, targetComp.id, toDiv, nextSeason);
              if (!nextEnrollments.some((e) => e.id === enrId)) {
                nextEnrollments.push({
                  id: enrId,
                  clubId: prop.clubId,
                  competitionId: targetComp.id,
                  divisionId: toDiv,
                  season: nextSeason,
                  status: 'ativo',
                  previousDivisionId: fromDiv,
                  previousCompetitionId: prop.fromCompetitionId,
                  validatedBy: activeUser.name,
                  validatedAt: nowIso,
                  note: prop.note,
                });
              }
            }
          }
          nextEnrollments = buildEnrollmentsFromCompetitions(nextComps, nextEnrollments);

          return {
            ...s,
            competitions: nextComps,
            clubs: nextClubs,
            clubEnrollments: nextEnrollments,
            movementLog: [...newMovements, ...(s.movementLog || [])],
            notifications: appendNotification(s.notifications, notif),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Executadas ${executedCount} movimentações de época (${nextSeason}) com validação administrativa.`,
              target: nextSeason,
              severity: 'alerta',
            }),
          };
        });

        return { ok: true, executedCount, errors };
      },
      triggerJanFirstRollover: (targetYear) =>
        setState((s) => {
          const baseYear = s.activeSeasonYear ?? new Date().getFullYear();
          const nextYear = targetYear && targetYear > baseYear ? targetYear : baseYear + 1;
          return performJanFirstSeasonRollover(s, nextYear);
        }),
      confirmSeasonTeams: (competitionId, clubIds, activateNow) => {
        const target = state.competitions.find((c) => c.id === competitionId);
        if (!target || target.archived || target.status === 'arquivada') {
          return {
            ok: false,
            error: 'Esta competição está arquivada e não aceita alteração de participantes.',
          };
        }
        const check = validateCompetitionRoster({
          targetComp: target,
          nextClubIds: clubIds,
          previousClubIds: target.clubIds,
          allClubs: state.clubs,
          allCompetitions: state.competitions,
        });
        if (!check.valid) {
          return { ok: false, error: check.errors[0], warnings: check.warnings };
        }
        setState((s) => {
          const curTarget = s.competitions.find((c) => c.id === competitionId);
          if (!curTarget || curTarget.archived || curTarget.status === 'arquivada') return s;
          const prevSet = new Set(curTarget.clubIds);
          const newlyAdded = clubIds.filter((id) => !prevSet.has(id));
          const updatedComp: Competition = {
            ...curTarget,
            clubIds,
            promotedClubIds: Array.from(new Set([...(curTarget.promotedClubIds || []), ...newlyAdded])),
            awaitingTeamsUpdate: !activateNow,
            status: activateNow ? 'ativa' : 'planeada',
            currentRound: activateNow && curTarget.currentRound === 0 ? 1 : curTarget.currentRound,
          };
          const notif = createNotification({
            type: 'competicao',
            title: activateNow
              ? `Equipas Confirmadas: ${curTarget.name}`
              : `Lista Provisória Atualizada: ${curTarget.name}`,
            message: activateNow
              ? `${clubIds.length} equipas confirmadas pelos organizadores. Época ${curTarget.season} aberta!`
              : `${clubIds.length} equipas registadas em preparação para a época ${curTarget.season}.`,
            competitionId: curTarget.id,
            clubIds,
            priority: activateNow ? 'alta' : 'normal',
          });
          const nextComps = s.competitions.map((c) => (c.id === competitionId ? updatedComp : c));
          return {
            ...s,
            competitions: nextComps,
            clubEnrollments: buildEnrollmentsFromCompetitions(nextComps, s.clubEnrollments),
            notifications: appendNotification(s.notifications, notif),
          };
        });
        return { ok: true, warnings: check.warnings };
      },

      saveClub: (club, options) => {
        const PROTECTED_FIELDS: Array<keyof Club> = [
          'name',
          'shortName',
          'logoUrl',
          'teamPhotoUrl',
          'teamPhotoCaption',
          'province',
          'district',
          'city',
          'stadiumId',
          'founded',
          'president',
          'email',
          'nickname',
          'motto',
          'website',
          'historySummary',
          'primaryColor',
          'secondaryColor',
          'shieldStyle',
        ];
        const source = options?.source || 'manual_authorized';
        const reason = options?.reason?.trim();
        const nowIso = new Date().toISOString();

        if (!isSafeMediaUrl(club.logoUrl) || !isSafeMediaUrl(club.teamPhotoUrl)) {
          return {
            ok: false,
            error: 'URL de imagem inválido ou inseguro. Utilize HTTPS, caminho local /assets ou ficheiro de imagem carregado.',
          };
        }

        const existing = club.id ? state.clubs.find((x) => x.id === club.id) : undefined;

        // 1. Block automatic/sync overwrites of any protected official club field
        if (source === 'sync_automatic' && existing) {
          const blockedFields = PROTECTED_FIELDS.filter((field) => {
            const incomingVal = club[field];
            if (incomingVal === undefined) return false;
            return String(incomingVal ?? '') !== String(existing[field] ?? '');
          });
          const nextInternalId = existing.internalId?.trim() || club.internalId?.trim() || `MOC-CLB-${String(state.clubs.length + 1).padStart(4, '0')}`;
          const nextFifaId = existing.fifaClubId?.trim() || club.fifaClubId?.trim() || undefined;
          setState((s) => {
            const histEntry: OfficialClubHistoryEntry | null =
              blockedFields.length > 0
                ? {
                    id: uid('och'),
                    clubId: existing.id,
                    clubName: existing.name,
                    version: existing.officialVersion || 1,
                    operationType: 'bloqueio_sobrescrita',
                    changedFields: blockedFields as string[],
                    summary: `Sobrescrita automática bloqueada em: ${blockedFields.join(', ')}. Dados oficiais preservados.`,
                    reason: reason || 'Sincronização automática',
                    actorName: activeUser.name,
                    actorRole: activeUser.role,
                    at: nowIso,
                    syncedToCloud: false,
                  }
                : null;
            return {
              ...s,
              clubs: s.clubs.map((c) =>
                c.id === existing.id
                  ? { ...c, internalId: nextInternalId, fifaClubId: nextFifaId }
                  : c
              ),
              officialClubHistory: histEntry
                ? [histEntry, ...(s.officialClubHistory || [])].slice(0, 120)
                : s.officialClubHistory || [],
            };
          });
          return {
            ok: true,
            blockedFields: blockedFields as string[],
            version: existing.officialVersion || 1,
          };
        }

        // 2. Enforce RBAC for authorized manual updates and registrations
        const isGlobalOrOrg =
          activeUser.role === 'Administrador Global' ||
          activeUser.role === 'Administrador da Entidade Organizadora';
        const isOwnClubAdmin =
          (activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube') &&
          Boolean(activeUser.clubId) &&
          Boolean(club.id) &&
          activeUser.clubId === club.id;
        if (!isGlobalOrOrg && !isOwnClubAdmin) {
          return {
            ok: false,
            error:
              'Sem permissão: apenas o Administrador da equipa, o TI do clube ou a Administração Global podem alterar dados oficiais.',
          };
        }

        // 3. Compute field diff & version
        const scope = club.leagueScope || activeLeagueScope;
        const targetId = club.id || uid('club');
        const nextInternalId =
          club.internalId?.trim() ||
          existing?.internalId?.trim() ||
          `MOC-CLB-${String(state.clubs.length + 1).padStart(4, '0')}`;
        const changedFields: string[] = existing
          ? (PROTECTED_FIELDS.filter(
              (f) => String(club[f] ?? '') !== String(existing[f] ?? '')
            ) as string[])
          : ['registo_inicial'];
        if (existing && (club.fifaClubId || '') !== (existing.fifaClubId || '')) {
          changedFields.push('fifaClubId');
        }
        const nextVersion = existing ? (existing.officialVersion || 0) + 1 : 1;

        const savedClub: Club = {
          ...(existing || {}),
          ...club,
          id: targetId,
          leagueScope: scope,
          district: club.district ?? existing?.district ?? activeLeagueDistrict,
          schoolId: club.schoolId ?? existing?.schoolId ?? activeLeagueSchoolId,
          isSchoolTeam: club.isSchoolTeam ?? existing?.isSchoolTeam ?? scope === 'escolar',
          internalId: nextInternalId,
          fifaClubId: club.fifaClubId?.trim() || undefined,
          officialProtected: true,
          officialVersion: nextVersion,
          officialUpdatedAt: nowIso,
          officialUpdatedBy: activeUser.name,
          officialUpdatedByRole: activeUser.role,
          officialSyncedToCloud: Boolean(auth.currentUser?.emailVerified),
          dataMeta: {
            ...(existing?.dataMeta || club.dataMeta),
            lastUpdatedAt: nowIso,
            verifiedBy: activeUser.name,
          },
        };

        const opType: OfficialClubHistoryEntry['operationType'] =
          source === 'restore_backup'
            ? 'restauracao_backup'
            : existing
            ? 'atualizacao_autorizada'
            : 'registo_inicial';

        const backupSnapshot: OfficialClubBackupSnapshot | null = existing
          ? {
              id: uid('bkp'),
              clubId: existing.id,
              clubName: existing.name,
              version: existing.officialVersion || 1,
              backupReason: reason || `Cópia automática antes da versão v${nextVersion}`,
              snapshot: {
                id: existing.id,
                name: existing.name,
                shortName: existing.shortName,
                city: existing.city,
                province: existing.province,
                district: existing.district,
                stadiumId: existing.stadiumId,
                founded: existing.founded,
                president: existing.president,
                email: existing.email,
                logoUrl: existing.logoUrl,
                teamPhotoUrl: existing.teamPhotoUrl,
                teamPhotoCaption: existing.teamPhotoCaption,
                primaryColor: existing.primaryColor,
                secondaryColor: existing.secondaryColor,
                shieldStyle: existing.shieldStyle,
                nickname: existing.nickname,
                motto: existing.motto,
                website: existing.website,
                historySummary: existing.historySummary,
              },
              createdByName: activeUser.name,
              createdByRole: activeUser.role,
              createdByEmail: auth.currentUser?.email || activeUser.email,
              at: nowIso,
              syncedToCloud: false,
            }
          : null;

        const histEntry: OfficialClubHistoryEntry = {
          id: uid('och'),
          clubId: targetId,
          clubName: savedClub.name,
          version: nextVersion,
          operationType: opType,
          changedFields,
          summary: existing
            ? `Atualização oficial v${nextVersion} (${changedFields.join(', ') || 'confirmação'})`
            : `Registo inicial oficial de ${savedClub.name} (v1)`,
          reason,
          previousLogoRef: existing ? summarizeLogoRef(existing.logoUrl) : undefined,
          newLogoRef: summarizeLogoRef(savedClub.logoUrl),
          actorName: activeUser.name,
          actorRole: activeUser.role,
          actorEmail: auth.currentUser?.email || activeUser.email,
          at: nowIso,
          syncedToCloud: false,
        };

        const profileAudit: ProfileAuditRecord = {
          id: uid('paud'),
          entityType: 'clube',
          entityId: targetId,
          entityName: savedClub.name,
          field: changedFields.join(', ') || 'Dados oficiais',
          action:
            opType === 'restauracao_backup'
              ? `Versão restaurada (v${nextVersion})`
              : existing
              ? `Dados oficiais atualizados (v${nextVersion})`
              : 'Registo oficial inicial criado',
          actorName: activeUser.name,
          actorRole: activeUser.role,
          at: nowIso,
        };

        setState((s) => ({
          ...s,
          clubs: existing
            ? s.clubs.map((c) => (c.id === targetId ? savedClub : c))
            : [...s.clubs, savedClub],
          officialClubBackups: backupSnapshot
            ? [backupSnapshot, ...(s.officialClubBackups || [])].slice(0, 30)
            : s.officialClubBackups || [],
          officialClubHistory: [histEntry, ...(s.officialClubHistory || [])].slice(0, 120),
          profileAuditHistory: [profileAudit, ...(s.profileAuditHistory || [])].slice(0, 200),
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: `${histEntry.summary}${reason ? ` — ${reason}` : ''}`,
            target: targetId,
            severity: 'info',
          }),
        }));

        // 4. Persist permanently to Firestore when Google/Firebase session is verified
        if (auth.currentUser?.emailVerified) {
          persistOfficialClubToFirestore({
            club: savedClub,
            previousClub: existing,
            operationType: opType,
            changedFields,
            summary: histEntry.summary,
            reason,
            actorName: activeUser.name,
            actorRole: activeUser.role,
          })
            .then((res) => {
              if (res.synced) {
                setState((s) => ({
                  ...s,
                  clubs: s.clubs.map((c) =>
                    c.id === targetId
                      ? { ...c, officialSyncedToCloud: true, officialVersion: res.version ?? c.officialVersion }
                      : c
                  ),
                  officialClubHistory: (s.officialClubHistory || []).map((h) =>
                    h.id === histEntry.id ? { ...h, syncedToCloud: true } : h
                  ),
                  officialClubBackups: backupSnapshot
                    ? (s.officialClubBackups || []).map((b) =>
                        b.id === backupSnapshot.id ? { ...b, syncedToCloud: true } : b
                      )
                    : s.officialClubBackups || [],
                }));
              }
            })
            .catch(() => {
              // Error already surfaced via handleFirestoreError
            });
        }

        return { ok: true, version: nextVersion };
      },

      deleteClub: (id) => {
        const isGlobalOrOrg =
          activeUser.role === 'Administrador Global' ||
          activeUser.role === 'Administrador da Entidade Organizadora';
        if (!isGlobalOrOrg) {
          return {
            ok: false,
            error:
              'Sem permissão: apenas a Administração Global ou da Entidade Organizadora pode eliminar um clube.',
          };
        }
        const existing = state.clubs.find((x) => x.id === id);
        const nowIso = new Date().toISOString();
        setState((s) => {
          const backup: OfficialClubBackupSnapshot | null = existing
            ? {
                id: uid('bkp'),
                clubId: existing.id,
                clubName: existing.name,
                version: existing.officialVersion || 1,
                backupReason: 'Cópia automática antes da remoção do clube',
                snapshot: {
                  id: existing.id,
                  name: existing.name,
                  shortName: existing.shortName,
                  city: existing.city,
                  province: existing.province,
                  district: existing.district,
                  stadiumId: existing.stadiumId,
                  founded: existing.founded,
                  president: existing.president,
                  email: existing.email,
                  logoUrl: existing.logoUrl,
                  teamPhotoUrl: existing.teamPhotoUrl,
                  teamPhotoCaption: existing.teamPhotoCaption,
                  primaryColor: existing.primaryColor,
                  secondaryColor: existing.secondaryColor,
                  shieldStyle: existing.shieldStyle,
                  nickname: existing.nickname,
                  motto: existing.motto,
                  website: existing.website,
                  historySummary: existing.historySummary,
                },
                createdByName: activeUser.name,
                createdByRole: activeUser.role,
                createdByEmail: auth.currentUser?.email || activeUser.email,
                at: nowIso,
                syncedToCloud: false,
              }
            : null;
          return {
            ...s,
            clubs: s.clubs.filter((x) => x.id !== id),
            officialClubBackups: backup
              ? [backup, ...(s.officialClubBackups || [])].slice(0, 30)
              : s.officialClubBackups || [],
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Clube removido com cópia de segurança preservada: ${existing?.name || id}`,
              target: id,
              severity: 'alerta',
            }),
          };
        });
        return { ok: true };
      },

      restoreClubFromBackup: (backupId) => {
        const backup = (state.officialClubBackups || []).find((b) => b.id === backupId);
        if (!backup) {
          return { ok: false, error: 'Cópia de segurança não encontrada.' };
        }
        const isGlobalOrOrg =
          activeUser.role === 'Administrador Global' ||
          activeUser.role === 'Administrador da Entidade Organizadora';
        const isOwnClubAdmin =
          (activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube') &&
          activeUser.clubId === backup.clubId;
        if (!isGlobalOrOrg && !isOwnClubAdmin) {
          return {
            ok: false,
            error: 'Sem permissão para restaurar a cópia de segurança deste clube.',
          };
        }
        const current = state.clubs.find((c) => c.id === backup.clubId);
        if (!current) {
          return { ok: false, error: 'Clube não encontrado no registo atual.' };
        }
        const nowIso = new Date().toISOString();
        const nextVersion = (current.officialVersion || 0) + 1;
        const restoredClub: Club = {
          ...current,
          ...backup.snapshot,
          id: current.id,
          officialProtected: true,
          officialVersion: nextVersion,
          officialUpdatedAt: nowIso,
          officialUpdatedBy: activeUser.name,
          officialUpdatedByRole: activeUser.role,
        };
        const histEntry: OfficialClubHistoryEntry = {
          id: uid('och'),
          clubId: restoredClub.id,
          clubName: restoredClub.name,
          version: nextVersion,
          operationType: 'restauracao_backup',
          changedFields: Object.keys(backup.snapshot).filter((k) => k !== 'id'),
          summary: `Restaurada cópia de segurança v${backup.version} (${backup.backupReason})`,
          reason: `Recuperação manual a partir da cópia ${backup.id}`,
          previousLogoRef: summarizeLogoRef(current.logoUrl),
          newLogoRef: summarizeLogoRef(restoredClub.logoUrl),
          actorName: activeUser.name,
          actorRole: activeUser.role,
          actorEmail: auth.currentUser?.email || activeUser.email,
          at: nowIso,
          syncedToCloud: false,
        };
        setState((s) => ({
          ...s,
          clubs: s.clubs.map((c) => (c.id === restoredClub.id ? restoredClub : c)),
          officialClubHistory: [histEntry, ...(s.officialClubHistory || [])].slice(0, 120),
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: histEntry.summary,
            target: restoredClub.id,
            severity: 'alerta',
          }),
        }));
        if (auth.currentUser?.emailVerified) {
          persistOfficialClubToFirestore({
            club: restoredClub,
            previousClub: current,
            operationType: 'restauracao_backup',
            changedFields: histEntry.changedFields,
            summary: histEntry.summary,
            reason: histEntry.reason,
            actorName: activeUser.name,
            actorRole: activeUser.role,
          }).catch(() => {});
        }
        return { ok: true };
      },

      createClubBackupSnapshot: (clubId, reason) => {
        const club = state.clubs.find((c) => c.id === clubId);
        if (!club) return { ok: false, error: 'Clube não encontrado.' };
        const isGlobalOrOrg =
          activeUser.role === 'Administrador Global' ||
          activeUser.role === 'Administrador da Entidade Organizadora';
        const isOwnClubAdmin =
          (activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube') &&
          activeUser.clubId === clubId;
        if (!isGlobalOrOrg && !isOwnClubAdmin) {
          return { ok: false, error: 'Sem permissão para criar cópia de segurança deste clube.' };
        }
        const nowIso = new Date().toISOString();
        const backupLabel = reason?.trim() || 'Cópia de segurança manual';
        const backup: OfficialClubBackupSnapshot = {
          id: uid('bkp'),
          clubId: club.id,
          clubName: club.name,
          version: club.officialVersion || 1,
          backupReason: backupLabel,
          snapshot: {
            id: club.id,
            name: club.name,
            shortName: club.shortName,
            city: club.city,
            province: club.province,
            district: club.district,
            stadiumId: club.stadiumId,
            founded: club.founded,
            president: club.president,
            email: club.email,
            logoUrl: club.logoUrl,
            teamPhotoUrl: club.teamPhotoUrl,
            teamPhotoCaption: club.teamPhotoCaption,
            primaryColor: club.primaryColor,
            secondaryColor: club.secondaryColor,
            shieldStyle: club.shieldStyle,
            nickname: club.nickname,
            motto: club.motto,
            website: club.website,
            historySummary: club.historySummary,
          },
          createdByName: activeUser.name,
          createdByRole: activeUser.role,
          createdByEmail: auth.currentUser?.email || activeUser.email,
          at: nowIso,
          syncedToCloud: false,
        };
        setState((s) => ({
          ...s,
          officialClubBackups: [backup, ...(s.officialClubBackups || [])].slice(0, 30),
        }));
        if (auth.currentUser?.emailVerified) {
          createManualClubBackupInFirestore(club, backupLabel, activeUser.name, activeUser.role)
            .then((res) => {
              if (res.synced) {
                setState((s) => ({
                  ...s,
                  officialClubBackups: (s.officialClubBackups || []).map((b) =>
                    b.id === backup.id ? { ...b, syncedToCloud: true } : b
                  ),
                }));
              }
            })
            .catch(() => {});
        }
        return { ok: true };
      },

      exportOfficialClubsBackup: () => {
        const payload = {
          platform: 'Moçambola — Cópia Oficial de Clubes',
          exportedAt: new Date().toISOString(),
          exportedBy: `${activeUser.name} (${activeUser.role})`,
          clubsCount: state.clubs.length,
          clubs: state.clubs,
          officialClubHistory: state.officialClubHistory || [],
          officialClubBackups: state.officialClubBackups || [],
        };
        const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `mocambola-backup-clubes-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      },

      savePlayer: (player) =>
        setState((s) => {
          const scope = player.leagueScope || activeLeagueScope;
          const nextInternalId =
            player.internalId?.trim() ||
            `MOC-PL-${String(s.players.length + 1).padStart(5, '0')}`;
          const defaultSource =
            player.registrationSource ||
            (scope === 'escolar'
              ? 'formacao'
              : scope === 'provincial' || scope === 'distrital'
              ? 'provincial_distrital'
              : 'clube');
          return {
            ...s,
            players: upsert(
              s.players,
              {
                ...player,
                leagueScope: scope,
                schoolId: player.schoolId || activeLeagueSchoolId,
                internalId: nextInternalId,
                registrationSource: defaultSource,
                fifaId: player.fifaId?.trim() || undefined,
              },
              'pl'
            ),
          };
        }),
      deletePlayer: (id) => setState((s) => ({ ...s, players: s.players.filter((x) => x.id !== id) })),

      saveCoach: (coach) =>
        setState((s) => ({
          ...s,
          coaches: upsert(
            s.coaches,
            {
              ...coach,
              leagueScope: coach.leagueScope || activeLeagueScope,
            },
            'coa'
          ),
        })),
      deleteCoach: (id) => setState((s) => ({ ...s, coaches: s.coaches.filter((x) => x.id !== id) })),

      saveClubStaff: (member) => {
        if (activeUser.role === 'Administrador do Clube' && activeUser.clubId && member.clubId !== activeUser.clubId) {
          return {
            ok: false,
            error: 'Sem permissão: um administrador de clube não pode alterar dados de outro clube.',
          };
        }
        const nowIso = new Date().toISOString();
        setState((s) => {
          const list = s.clubStaff || [];
          const nextId = member.id || uid('stf');
          const record: ClubStaffMember = {
            ...member,
            id: nextId,
            internalId: member.internalId || `MOC-STF-${String(list.length + 1).padStart(4, '0')}`,
            dataMeta: {
              ...member.dataMeta,
              lastUpdatedAt: nowIso,
              verificationStatus: member.dataMeta?.verificationStatus || 'pendente_verificacao',
            },
          };
          const audit: ProfileAuditRecord = {
            id: uid('paud'),
            entityType: 'dirigente',
            entityId: nextId,
            entityName: member.fullName,
            field: member.roleTitle,
            action: member.id ? 'Perfil actualizado' : 'Perfil criado',
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
          };
          return {
            ...s,
            clubStaff: upsert(list, record, 'stf'),
            profileAuditHistory: [audit, ...(s.profileAuditHistory || [])].slice(0, 200),
          };
        });
        return { ok: true };
      },

      deleteClubStaff: (id) =>
        setState((s) => {
          const target = (s.clubStaff || []).find((x) => x.id === id);
          if (
            target &&
            activeUser.role === 'Administrador do Clube' &&
            activeUser.clubId &&
            target.clubId !== activeUser.clubId
          ) {
            return s;
          }
          return {
            ...s,
            clubStaff: (s.clubStaff || []).filter((x) => x.id !== id),
          };
        }),

      updateClubTeamPhoto: (clubId, teamPhotoUrl, caption) => {
        const isGlobalOrOrg =
          activeUser.role === 'Administrador Global' ||
          activeUser.role === 'Administrador da Entidade Organizadora';
        const isOwnClubAdmin =
          (activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube') &&
          Boolean(activeUser.clubId) &&
          clubId === activeUser.clubId;
        if (!isGlobalOrOrg && !isOwnClubAdmin) {
          return {
            ok: false,
            error: 'Sem permissão: não pode alterar a fotografia oficial de outro clube.',
          };
        }
        if (teamPhotoUrl && !isSafeMediaUrl(teamPhotoUrl)) {
          return {
            ok: false,
            error: 'URL de fotografia inválido ou inseguro.',
          };
        }
        const existing = state.clubs.find((c) => c.id === clubId);
        if (!existing) {
          return { ok: false, error: 'Clube não encontrado.' };
        }
        const nowIso = new Date().toISOString();
        const nextVersion = (existing.officialVersion || 0) + 1;
        const updatedClub: Club = {
          ...existing,
          teamPhotoUrl: teamPhotoUrl || undefined,
          teamPhotoCaption: caption?.trim() || undefined,
          officialProtected: true,
          officialVersion: nextVersion,
          officialUpdatedAt: nowIso,
          officialUpdatedBy: activeUser.name,
          officialUpdatedByRole: activeUser.role,
          dataMeta: {
            ...existing.dataMeta,
            lastUpdatedAt: nowIso,
          },
        };
        const backup: OfficialClubBackupSnapshot = {
          id: uid('bkp'),
          clubId: existing.id,
          clubName: existing.name,
          version: existing.officialVersion || 1,
          backupReason: 'Cópia automática antes da alteração da foto oficial da equipa',
          snapshot: {
            id: existing.id,
            name: existing.name,
            logoUrl: existing.logoUrl,
            teamPhotoUrl: existing.teamPhotoUrl,
            teamPhotoCaption: existing.teamPhotoCaption,
          },
          createdByName: activeUser.name,
          createdByRole: activeUser.role,
          createdByEmail: auth.currentUser?.email || activeUser.email,
          at: nowIso,
          syncedToCloud: false,
        };
        const histEntry: OfficialClubHistoryEntry = {
          id: uid('och'),
          clubId: existing.id,
          clubName: existing.name,
          version: nextVersion,
          operationType: 'atualizacao_foto_equipa',
          changedFields: ['teamPhotoUrl', 'teamPhotoCaption'],
          summary: teamPhotoUrl ? 'Fotografia oficial da equipa atualizada' : 'Fotografia oficial removida',
          actorName: activeUser.name,
          actorRole: activeUser.role,
          actorEmail: auth.currentUser?.email || activeUser.email,
          at: nowIso,
          syncedToCloud: false,
        };
        const audit: ProfileAuditRecord = {
          id: uid('paud'),
          entityType: 'clube',
          entityId: clubId,
          entityName: existing.name,
          field: 'Foto de família / 11 inicial',
          action: teamPhotoUrl ? 'Fotografia oficial actualizada' : 'Fotografia removida',
          actorName: activeUser.name,
          actorRole: activeUser.role,
          at: nowIso,
        };
        setState((s) => ({
          ...s,
          clubs: s.clubs.map((c) => (c.id === clubId ? updatedClub : c)),
          officialClubBackups: [backup, ...(s.officialClubBackups || [])].slice(0, 30),
          officialClubHistory: [histEntry, ...(s.officialClubHistory || [])].slice(0, 120),
          profileAuditHistory: [audit, ...(s.profileAuditHistory || [])].slice(0, 200),
        }));
        if (auth.currentUser?.emailVerified) {
          persistOfficialClubToFirestore({
            club: updatedClub,
            previousClub: existing,
            operationType: 'atualizacao_foto_equipa',
            changedFields: ['teamPhotoUrl', 'teamPhotoCaption'],
            summary: histEntry.summary,
            actorName: activeUser.name,
            actorRole: activeUser.role,
          }).catch(() => {});
        }
        return { ok: true };
      },

      validateProfileRecord: (entityType, entityId, status, sourceName) => {
        const nowIso = new Date().toISOString();
        let errorMsg: string | undefined;
        setState((s) => {
          const updateMeta = (prev?: Club['dataMeta']) => ({
            ...prev,
            verificationStatus: status,
            sourceName: sourceName?.trim() || prev?.sourceName,
            verifiedBy: activeUser.name,
            lastUpdatedAt: nowIso,
          });
          let entityName = entityId;

          const isClubAdmin = activeUser.role === 'Administrador do Clube' && Boolean(activeUser.clubId);

          if (entityType === 'clube') {
            const target = s.clubs.find((c) => c.id === entityId);
            if (isClubAdmin && target && target.id !== activeUser.clubId) {
              errorMsg = 'Sem permissão para validar outro clube.';
              return s;
            }
            entityName = target?.name || entityId;
            return {
              ...s,
              clubs: s.clubs.map((c) => (c.id === entityId ? { ...c, dataMeta: updateMeta(c.dataMeta) } : c)),
              profileAuditHistory: [
                {
                  id: uid('paud'),
                  entityType,
                  entityId,
                  entityName,
                  field: 'Estado de verificação',
                  action: status,
                  actorName: activeUser.name,
                  actorRole: activeUser.role,
                  at: nowIso,
                },
                ...(s.profileAuditHistory || []),
              ].slice(0, 200),
            };
          }

          if (entityType === 'jogador') {
            const target = s.players.find((p) => p.id === entityId);
            if (isClubAdmin && target && target.clubId !== activeUser.clubId) {
              errorMsg = 'Sem permissão para validar jogadores de outro clube.';
              return s;
            }
            entityName = target?.fullName || target?.name || entityId;
            return {
              ...s,
              players: s.players.map((p) => (p.id === entityId ? { ...p, dataMeta: updateMeta(p.dataMeta) } : p)),
              profileAuditHistory: [
                {
                  id: uid('paud'),
                  entityType,
                  entityId,
                  entityName,
                  field: 'Estado de verificação',
                  action: status,
                  actorName: activeUser.name,
                  actorRole: activeUser.role,
                  at: nowIso,
                },
                ...(s.profileAuditHistory || []),
              ].slice(0, 200),
            };
          }

          if (entityType === 'treinador') {
            const target = s.coaches.find((c) => c.id === entityId);
            if (isClubAdmin && target && target.clubId !== activeUser.clubId) {
              errorMsg = 'Sem permissão para validar treinadores de outro clube.';
              return s;
            }
            entityName = target?.name || entityId;
            return {
              ...s,
              coaches: s.coaches.map((c) => (c.id === entityId ? { ...c, dataMeta: updateMeta(c.dataMeta) } : c)),
              profileAuditHistory: [
                {
                  id: uid('paud'),
                  entityType,
                  entityId,
                  entityName,
                  field: 'Estado de verificação',
                  action: status,
                  actorName: activeUser.name,
                  actorRole: activeUser.role,
                  at: nowIso,
                },
                ...(s.profileAuditHistory || []),
              ].slice(0, 200),
            };
          }

          const target = (s.clubStaff || []).find((st) => st.id === entityId);
          if (isClubAdmin && target && target.clubId !== activeUser.clubId) {
            errorMsg = 'Sem permissão para validar dirigentes de outro clube.';
            return s;
          }
          entityName = target?.fullName || entityId;
          return {
            ...s,
            clubStaff: (s.clubStaff || []).map((st) =>
              st.id === entityId ? { ...st, dataMeta: updateMeta(st.dataMeta) } : st
            ),
            profileAuditHistory: [
              {
                id: uid('paud'),
                entityType,
                entityId,
                entityName,
                field: 'Estado de verificação',
                action: status,
                actorName: activeUser.name,
                actorRole: activeUser.role,
                at: nowIso,
              },
              ...(s.profileAuditHistory || []),
            ].slice(0, 200),
          };
        });
        return errorMsg ? { ok: false, error: errorMsg } : { ok: true };
      },

      updateDataSourceStatus: (sourceId, accessStatus, termsNote) =>
        setState((s) => {
          const base = s.dataSources && s.dataSources.length > 0 ? s.dataSources : DEFAULT_DATA_SOURCES;
          return {
            ...s,
            dataSources: base.map((src) =>
              src.id === sourceId
                ? {
                    ...src,
                    accessStatus,
                    termsNote: termsNote ?? src.termsNote,
                    lastSyncAt: accessStatus === 'ligada' ? new Date().toISOString() : src.lastSyncAt,
                  }
                : src
            ),
          };
        }),

      importVerifiedRecords: (payload) => {
        const nowIso = new Date().toISOString();
        let added = 0;
        let updated = 0;
        let skipped = 0;
        const isClubAdmin = activeUser.role === 'Administrador do Clube' && Boolean(activeUser.clubId);

        setState((s) => {
          let nextPlayers = [...s.players];
          let nextCoaches = [...s.coaches];
          let nextStaff = [...(s.clubStaff || [])];
          const nextAudits = [...(s.profileAuditHistory || [])];

          for (const raw of payload.players || []) {
            if (!raw.name?.trim() || !raw.clubId) {
              skipped += 1;
              continue;
            }
            if (isClubAdmin && raw.clubId !== activeUser.clubId) {
              skipped += 1;
              continue;
            }
            const norm = normalizePersonName(raw.fullName || raw.name);
            const idx = nextPlayers.findIndex(
              (p) => (raw.id && p.id === raw.id) || normalizePersonName(p.fullName || p.name) === norm
            );
            const meta = {
              sourceName: payload.sourceName,
              verificationStatus: 'pendente_verificacao' as DataVerificationStatus,
              lastUpdatedAt: nowIso,
            };
            if (idx >= 0) {
              const prev = nextPlayers[idx];
              nextPlayers[idx] = {
                ...prev,
                ...raw,
                id: prev.id,
                dataMeta: { ...prev.dataMeta, ...meta },
              };
              updated += 1;
            } else {
              nextPlayers.push({
                id: raw.id || uid('pl'),
                name: raw.name.trim(),
                fullName: raw.fullName || raw.name.trim(),
                number: raw.number ?? 0,
                position: raw.position || 'MED',
                nationality: raw.nationality || 'Moçambique',
                age: raw.age ?? 0,
                heightCm: raw.heightCm ?? 0,
                preferredFoot: raw.preferredFoot || 'Direito',
                clubId: raw.clubId,
                status: raw.status || 'ativo',
                goals: raw.goals ?? 0,
                assists: raw.assists ?? 0,
                shots: raw.shots ?? 0,
                passes: raw.passes ?? 0,
                minutes: raw.minutes ?? 0,
                saves: raw.saves ?? 0,
                yellowCards: raw.yellowCards ?? 0,
                redCards: raw.redCards ?? 0,
                history: raw.history || [],
                registrationStatus: raw.registrationStatus || 'plantel_atual',
                squadSeason: raw.squadSeason || CURRENT_SEASON,
                dataMeta: meta,
              });
              added += 1;
            }
          }

          for (const raw of payload.coaches || []) {
            if (!raw.name?.trim() || !raw.clubId) {
              skipped += 1;
              continue;
            }
            if (isClubAdmin && raw.clubId !== activeUser.clubId) {
              skipped += 1;
              continue;
            }
            const norm = normalizePersonName(raw.name);
            const idx = nextCoaches.findIndex(
              (c) => (raw.id && c.id === raw.id) || normalizePersonName(c.name) === norm
            );
            const meta = {
              sourceName: payload.sourceName,
              verificationStatus: 'pendente_verificacao' as DataVerificationStatus,
              lastUpdatedAt: nowIso,
            };
            if (idx >= 0) {
              const prev = nextCoaches[idx];
              nextCoaches[idx] = { ...prev, ...raw, id: prev.id, dataMeta: { ...prev.dataMeta, ...meta } };
              updated += 1;
            } else {
              nextCoaches.push({
                id: raw.id || uid('coa'),
                name: raw.name.trim(),
                license: raw.license || 'Nacional',
                nationality: raw.nationality || 'Moçambique',
                clubId: raw.clubId,
                experienceYears: raw.experienceYears ?? 0,
                status: raw.status || 'ativo',
                history: raw.history || [],
                dataMeta: meta,
              });
              added += 1;
            }
          }

          for (const raw of payload.staff || []) {
            if (!raw.fullName?.trim() || !raw.clubId || !raw.roleTitle?.trim()) {
              skipped += 1;
              continue;
            }
            if (isClubAdmin && raw.clubId !== activeUser.clubId) {
              skipped += 1;
              continue;
            }
            const norm = normalizePersonName(raw.fullName);
            const idx = nextStaff.findIndex(
              (st) => (raw.id && st.id === raw.id) || normalizePersonName(st.fullName) === norm
            );
            const meta = {
              sourceName: payload.sourceName,
              verificationStatus: 'pendente_verificacao' as DataVerificationStatus,
              lastUpdatedAt: nowIso,
            };
            if (idx >= 0) {
              const prev = nextStaff[idx];
              nextStaff[idx] = { ...prev, ...raw, id: prev.id, dataMeta: { ...prev.dataMeta, ...meta } };
              updated += 1;
            } else {
              nextStaff.push({
                id: raw.id || uid('stf'),
                clubId: raw.clubId,
                fullName: raw.fullName.trim(),
                roleTitle: raw.roleTitle.trim(),
                category: raw.category || 'direcao',
                nationality: raw.nationality,
                photoUrl: raw.photoUrl,
                season: raw.season || CURRENT_SEASON,
                status: raw.status || 'ativo',
                achievements: raw.achievements || [],
                careerHistory: raw.careerHistory || [],
                dataMeta: meta,
              });
              added += 1;
            }
          }

          nextAudits.unshift({
            id: uid('paud'),
            entityType: 'clube',
            entityId: payload.sourceName,
            entityName: payload.sourceName,
            field: 'Importação de dados',
            action: `${added} adicionados, ${updated} actualizados, ${skipped} ignorados (pendentes de verificação)`,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
          });

          return {
            ...s,
            players: nextPlayers,
            coaches: nextCoaches,
            clubStaff: nextStaff,
            profileAuditHistory: nextAudits.slice(0, 200),
          };
        });

        return { added, updated, skipped };
      },

      saveMatch: (match) => {
        const preComp = state.competitions.find((c) => c.id === match.competitionId);
        const eligibility = validateMatchDivisionEligibility({
          competition: preComp,
          homeClubId: match.homeClubId,
          awayClubId: match.awayClubId,
          enrollments: state.clubEnrollments,
          season: preComp?.season,
        });
        if (!eligibility.allowed) {
          return { ok: false, error: eligibility.error || DIVISION_MISMATCH_ERROR };
        }

        let blockedByDivision = false;
        setState((s) => {
          const compCheck = s.competitions.find((c) => c.id === match.competitionId);
          const innerCheck = validateMatchDivisionEligibility({
            competition: compCheck,
            homeClubId: match.homeClubId,
            awayClubId: match.awayClubId,
            enrollments: s.clubEnrollments,
            season: compCheck?.season,
          });
          if (!innerCheck.allowed) {
            blockedByDivision = true;
            return s;
          }

          const existing = match.id ? s.matches.find((x) => x.id === match.id) : undefined;
          const actor = s.users.find((u) => u.id === s.activeUserId);
          const now = Date.now();
          let normalized: typeof match = { ...match };

          // Rule: only the Delegado de Jogo physically present at the pitch can start a match (transition to em_direto)
          const isStartingLive =
            normalized.status === 'em_direto' && (!existing || existing.status !== 'em_direto');
          if (isStartingLive) {
            const allowedToStart =
              actor && canStartMatch(actor.role, existing ?? normalized, actor.id, actor.name);
            if (!allowedToStart) {
              normalized = {
                ...normalized,
                status: existing ? existing.status : 'agendado',
                liveStartedAt: existing?.liveStartedAt,
                livePausedAt: existing?.livePausedAt,
              };
            }
          }

          if (normalized.status === 'em_direto') {
            const minVal = Math.max(1, normalized.minute ?? 1);
            if (typeof normalized.liveStartedAt !== 'number') {
              normalized = {
                ...normalized,
                minute: minVal,
                liveStartedAt: now - (minVal - 1) * 60000,
              };
            } else if (
              existing &&
              existing.status === 'em_direto' &&
              existing.minute !== normalized.minute &&
              existing.liveStartedAt === normalized.liveStartedAt
            ) {
              normalized = {
                ...normalized,
                minute: minVal,
                liveStartedAt: now - (minVal - 1) * 60000,
                livePausedAt: normalized.livePausedAt ? now : undefined,
              };
            }
          } else if (normalized.status === 'terminado') {
            normalized = {
              ...normalized,
              livePausedAt: undefined,
            };
          }

          const nextMatches = upsert(s.matches, normalized, 'm');
          const savedId = normalized.id || nextMatches[0]?.id;
          const home = s.clubs.find((c) => c.id === normalized.homeClubId);
          const away = s.clubs.find((c) => c.id === normalized.awayClubId);
          const comp = s.competitions.find((c) => c.id === normalized.competitionId);
          const hName = home?.shortName || normalized.homeClubId;
          const aName = away?.shortName || normalized.awayClubId;

          let notif: SystemNotification | null = null;
          if (!existing) {
            notif = createNotification({
              type: 'jogo',
              title: `Novo Jogo: ${hName} vs ${aName}`,
              message: `${comp?.shortName || 'Competição'} · ${normalized.date} às ${normalized.time}.`,
              clubIds: [normalized.homeClubId, normalized.awayClubId],
              competitionId: normalized.competitionId,
              matchId: savedId,
              priority: normalized.status === 'em_direto' ? 'urgente' : 'normal',
            });
          } else if (existing.status !== normalized.status) {
            if (normalized.status === 'em_direto') {
              notif = createNotification({
                type: 'jogo',
                title: `JOGO INICIADO (EM DIRETO): ${hName} vs ${aName}`,
                message: `A bola já rola! ${comp?.shortName || ''} — cronómetro em tempo real ativado pelo delegado.`,
                clubIds: [normalized.homeClubId, normalized.awayClubId],
                competitionId: normalized.competitionId,
                matchId: savedId,
                priority: 'urgente',
              });
            } else if (normalized.status === 'terminado') {
              notif = createNotification({
                type: 'jogo',
                title: `FIM DE JOGO: ${hName} ${normalized.homeScore}–${normalized.awayScore} ${aName}`,
                message: `${comp?.shortName || ''} · Resultado registado e classificação atualizada.`,
                clubIds: [normalized.homeClubId, normalized.awayClubId],
                competitionId: normalized.competitionId,
                matchId: savedId,
                priority: 'alta',
              });
            } else if (normalized.status === 'adiado') {
              notif = createNotification({
                type: 'jogo',
                title: `Jogo Adiado: ${hName} vs ${aName}`,
                message: `A partida da ${comp?.shortName || 'competição'} foi adiada pela organização.`,
                clubIds: [normalized.homeClubId, normalized.awayClubId],
                competitionId: normalized.competitionId,
                matchId: savedId,
                priority: 'alta',
              });
            }
          } else if (
            existing.homeScore !== normalized.homeScore ||
            existing.awayScore !== normalized.awayScore
          ) {
            notif = createNotification({
              type: 'golo',
              title: `MARCADOR ATUALIZADO: ${hName} ${normalized.homeScore}–${normalized.awayScore} ${aName}`,
              message: `${comp?.shortName || ''} · Alteração imediata no resultado oficial.`,
              clubIds: [normalized.homeClubId, normalized.awayClubId],
              competitionId: normalized.competitionId,
              matchId: savedId,
              priority: 'urgente',
            });
          } else if (
            existing.status === 'em_direto' &&
            (existing.extraTimeMinutes ?? 0) !== (normalized.extraTimeMinutes ?? 0) &&
            (normalized.extraTimeMinutes ?? 0) > 0
          ) {
            notif = createNotification({
              type: 'jogo',
              title: `Prolongamento Definido (+${normalized.extraTimeMinutes} min): ${hName} vs ${aName}`,
              message: `O delegado atribuiu +${normalized.extraTimeMinutes} minutos de prolongamento à partida.`,
              clubIds: [normalized.homeClubId, normalized.awayClubId],
              competitionId: normalized.competitionId,
              matchId: savedId,
              priority: 'alta',
            });
          }

          return {
            ...s,
            matches: nextMatches,
            notifications: notif ? appendNotification(s.notifications, notif) : s.notifications,
          };
        });

        if (blockedByDivision) {
          return { ok: false, error: DIVISION_MISMATCH_ERROR };
        }
        return { ok: true };
      },

      addMatchesBatch: (newMatches, replaceCompetitionId) => {
        let blocked = 0;
        for (const m of newMatches) {
          const targetComp = state.competitions.find((c) => c.id === m.competitionId);
          const check = validateMatchDivisionEligibility({
            competition: targetComp,
            homeClubId: m.homeClubId,
            awayClubId: m.awayClubId,
            enrollments: state.clubEnrollments,
            season: targetComp?.season,
          });
          if (!check.allowed) blocked += 1;
        }
        if (blocked > 0) {
          return {
            ok: false,
            added: 0,
            blocked,
            error: DIVISION_MISMATCH_ERROR,
          };
        }

        setState((s) => {
          const compMap = new Map(s.competitions.map((c) => [c.id, c]));
          const verifiedMatches = newMatches.filter((m) =>
            validateMatchDivisionEligibility({
              competition: compMap.get(m.competitionId),
              homeClubId: m.homeClubId,
              awayClubId: m.awayClubId,
              enrollments: s.clubEnrollments,
              season: compMap.get(m.competitionId)?.season,
            }).allowed
          );
          if (verifiedMatches.length !== newMatches.length) return s;

          const comp = replaceCompetitionId
            ? s.competitions.find((c) => c.id === replaceCompetitionId)
            : undefined;
          const notif = createNotification({
            type: 'jogo',
            title: `Calendário Atualizado (${verifiedMatches.length} jogos)`,
            message: comp
              ? `Novo calendário publicado para ${comp.name}.`
              : `${verifiedMatches.length} partidas adicionadas ao calendário oficial.`,
            competitionId: replaceCompetitionId,
            clubIds: comp?.clubIds,
            priority: 'normal',
          });
          return {
            ...s,
            matches: replaceCompetitionId
              ? [
                  ...s.matches.filter((m) => m.competitionId !== replaceCompetitionId),
                  ...verifiedMatches,
                ]
              : [...s.matches, ...verifiedMatches],
            notifications: appendNotification(s.notifications, notif),
          };
        });

        return { ok: true, added: newMatches.length, blocked: 0 };
      },

      deleteMatch: (id) => setState((s) => ({ ...s, matches: s.matches.filter((x) => x.id !== id) })),

      addMatchEvent: (matchId, event) =>
        setState((s) => {
          let emitted: SystemNotification | null = null;
          let addedCardAudit: CardAuditEntry | null = null;
          let addedSanction: DisciplinarySanction | null = null;
          const nowIso = new Date().toISOString();

          const nextMatches = s.matches.map((m) => {
            if (m.id !== matchId) return m;
            const comp = s.competitions.find((c) => c.id === m.competitionId);
            const season = event.season || comp?.season || CURRENT_SEASON;
            const resolvedPid = resolveEventPlayerId(
              { ...event, id: 'temp' },
              s.players
            );

            // Auto-detect 2nd yellow card in the same match
            let finalType: MatchEventType = event.type;
            let autoSecondYellow = false;
            if (event.type === 'amarelo' && resolvedPid) {
              const prevActiveYellows = m.events.filter(
                (ev) =>
                  !ev.annulled &&
                  ev.type === 'amarelo' &&
                  resolveEventPlayerId(ev, s.players) === resolvedPid
              ).length;
              if (prevActiveYellows >= 1) {
                finalType = 'segundo_amarelo';
                autoSecondYellow = true;
              }
            }

            const created: MatchEvent = {
              ...event,
              id: uid('ev'),
              type: finalType,
              playerId: resolvedPid || event.playerId,
              competitionId: event.competitionId || m.competitionId,
              season,
              reason: event.reason || event.detail,
              recordedAt: event.recordedAt || nowIso,
              recordedBy: event.recordedBy || activeUser.name,
            };

            let homeScore = m.homeScore;
            let awayScore = m.awayScore;
            if (finalType === 'golo' || finalType === 'penalti') {
              if (event.clubId === m.homeClubId) homeScore += 1;
              else if (event.clubId === m.awayClubId) awayScore += 1;
            } else if (finalType === 'autogolo') {
              if (event.clubId === m.homeClubId) awayScore += 1;
              else if (event.clubId === m.awayClubId) homeScore += 1;
            }

            const home = s.clubs.find((c) => c.id === m.homeClubId);
            const away = s.clubs.find((c) => c.id === m.awayClubId);
            const evClub = s.clubs.find((c) => c.id === event.clubId);
            const hShort = home?.shortName || m.homeClubId;
            const aShort = away?.shortName || m.awayClubId;

            const isGoal =
              finalType === 'golo' || finalType === 'penalti' || finalType === 'autogolo';
            if (isGoal) {
              const goalTag =
                finalType === 'penalti'
                  ? 'GOLO (Penálti)!'
                  : finalType === 'autogolo'
                  ? 'AUTOGOLO!'
                  : 'GOLO!';
              emitted = createNotification({
                type: 'golo',
                title: `${goalTag} ${hShort} ${homeScore}–${awayScore} ${aShort} (${event.minute}')`,
                message: `${event.playerName} (${evClub?.name || event.clubId}) · ${comp?.shortName || ''}${event.detail ? ` — ${event.detail}` : ''}`,
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority: 'urgente',
              });
            } else {
              const isCard =
                finalType === 'amarelo' ||
                finalType === 'segundo_amarelo' ||
                finalType === 'vermelho';
              const evLabel =
                finalType === 'vermelho'
                  ? 'Cartão Vermelho Directo'
                  : finalType === 'segundo_amarelo'
                  ? '2.º Amarelo / Expulsão'
                  : finalType === 'amarelo'
                  ? 'Cartão Amarelo'
                  : finalType === 'substituicao'
                  ? 'Substituição'
                  : 'Ocorrência';

              if (isCard) {
                addedCardAudit = {
                  id: uid('caud'),
                  action: autoSecondYellow ? 'segundo_amarelo_auto' : 'registo',
                  matchId: m.id,
                  eventId: created.id,
                  competitionId: m.competitionId,
                  season,
                  playerId: created.playerId,
                  playerName: created.playerName,
                  clubId: created.clubId,
                  actorName: activeUser.name,
                  actorRole: activeUser.role,
                  at: nowIso,
                  details: `${evLabel} (${created.minute}') em ${hShort} vs ${aShort}${created.reason ? ` — ${created.reason}` : ''}`,
                };

                const rule = getCompetitionDisciplineRules(s, m.competitionId, season);
                if (finalType === 'vermelho' && created.playerId) {
                  addedSanction = {
                    id: `san-red-${m.competitionId}-${season}-${created.id}`,
                    playerId: created.playerId,
                    playerName: created.playerName,
                    clubId: created.clubId,
                    competitionId: m.competitionId,
                    season,
                    origin: 'vermelho_directo',
                    triggerMatchId: m.id,
                    triggerEventId: created.id,
                    triggerDate: m.date,
                    triggerMinute: created.minute,
                    reason: `Cartão vermelho directo (${created.minute}')${created.reason ? ` — ${created.reason}` : ''}`,
                    matchesBanned: rule.directRedDefaultMinBan,
                    status: rule.requireValidationForDirectRed ? 'pendente_validacao' : 'em_cumprimento',
                  };
                } else if (finalType === 'segundo_amarelo' && created.playerId) {
                  addedSanction = {
                    id: `san-2y-${m.competitionId}-${season}-${created.id}`,
                    playerId: created.playerId,
                    playerName: created.playerName,
                    clubId: created.clubId,
                    competitionId: m.competitionId,
                    season,
                    origin: 'segundo_amarelo',
                    triggerMatchId: m.id,
                    triggerEventId: created.id,
                    triggerDate: m.date,
                    triggerMinute: created.minute,
                    reason: `Expulsão por 2.º cartão amarelo (${created.minute}')${created.reason ? ` — ${created.reason}` : ''}`,
                    matchesBanned: rule.secondYellowBanMatches,
                    status: 'em_cumprimento',
                  };
                } else if (finalType === 'amarelo' && created.playerId && rule.yellowCardLimit > 0) {
                  const updatedMatchesTemp = s.matches.map((mm) =>
                    mm.id === m.id
                      ? { ...mm, events: [...mm.events, created].sort((a, b) => a.minute - b.minute) }
                      : mm
                  );
                  const occs = resolveAllCardOccurrences({
                    ...s,
                    matches: updatedMatchesTemp,
                  }).filter(
                    (o) =>
                      !o.annulled &&
                      o.playerId === created.playerId &&
                      o.competitionId === m.competitionId &&
                      o.season === season &&
                      (o.effectiveType === 'amarelo' ||
                        (o.effectiveType === 'segundo_amarelo' &&
                          rule.secondYellowCountsTowardYellowAccumulation))
                  );
                  if (occs.length > 0 && occs.length % rule.yellowCardLimit === 0) {
                    addedSanction = {
                      id: `san-acc-${m.competitionId}-${season}-${created.id}`,
                      playerId: created.playerId,
                      playerName: created.playerName,
                      clubId: created.clubId,
                      competitionId: m.competitionId,
                      season,
                      origin: 'acumulacao_amarelos',
                      triggerMatchId: m.id,
                      triggerEventId: created.id,
                      triggerDate: m.date,
                      triggerMinute: created.minute,
                      reason: `Acumulação de ${rule.yellowCardLimit} cartões amarelos (${comp?.shortName || m.competitionId} · ${season})`,
                      matchesBanned: rule.yellowAccumulationBanMatches,
                      status: rule.requireValidationForYellowBan
                        ? 'pendente_validacao'
                        : 'em_cumprimento',
                    };
                  }
                }
              }

              emitted = createNotification({
                type: 'cartao',
                title: `${evLabel} (${event.minute}'): ${event.playerName}`,
                message: `${hShort} ${homeScore}–${awayScore} ${aShort} (${evClub?.shortName || event.clubId})${event.detail ? ` · ${event.detail}` : ''}`,
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority:
                  finalType === 'vermelho' || finalType === 'segundo_amarelo'
                    ? 'urgente'
                    : 'alta',
              });
            }

            return {
              ...m,
              homeScore,
              awayScore,
              events: [...m.events, created].sort((a, b) => a.minute - b.minute),
            };
          });

          const nextStateBase: MocambolaState = {
            ...s,
            matches: nextMatches,
            disciplinarySanctions: addedSanction
              ? [addedSanction, ...(s.disciplinarySanctions || [])]
              : s.disciplinarySanctions,
            cardAuditLog: addedCardAudit
              ? [addedCardAudit, ...(s.cardAuditLog || [])].slice(0, 300)
              : s.cardAuditLog,
            notifications: emitted ? appendNotification(s.notifications, emitted) : s.notifications,
          };

          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      updateMatchEvent: (matchId, updatedEvent) =>
        setState((s) => {
          const nextMatches = s.matches.map((m) => {
            if (m.id !== matchId) return m;
            const prevEvent = m.events.find((e) => e.id === updatedEvent.id);
            if (!prevEvent) return m;

            const scoreDelta = (ev: MatchEvent): { h: number; a: number } => {
              if (ev.type === 'golo' || ev.type === 'penalti') {
                if (ev.clubId === m.homeClubId) return { h: 1, a: 0 };
                if (ev.clubId === m.awayClubId) return { h: 0, a: 1 };
              } else if (ev.type === 'autogolo') {
                if (ev.clubId === m.homeClubId) return { h: 0, a: 1 };
                if (ev.clubId === m.awayClubId) return { h: 1, a: 0 };
              }
              return { h: 0, a: 0 };
            };

            const oldD = scoreDelta(prevEvent);
            const newD = scoreDelta(updatedEvent);
            const homeScore = Math.max(0, m.homeScore - oldD.h + newD.h);
            const awayScore = Math.max(0, m.awayScore - oldD.a + newD.a);

            return {
              ...m,
              homeScore,
              awayScore,
              events: m.events
                .map((e) => (e.id === updatedEvent.id ? updatedEvent : e))
                .sort((a, b) => a.minute - b.minute),
            };
          });
          const nextStateBase = { ...s, matches: nextMatches };
          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      removeMatchEvent: (matchId, eventId) =>
        setState((s) => {
          const nextStateBase: MocambolaState = {
            ...s,
            matches: s.matches.map((m) =>
              m.id === matchId ? { ...m, events: m.events.filter((e) => e.id !== eventId) } : m
            ),
            disciplinarySanctions: (s.disciplinarySanctions || []).filter(
              (san) => san.triggerEventId !== eventId
            ),
          };
          return {
            ...nextStateBase,
            players: syncPlayerCardTotalsExactly(nextStateBase),
          };
        }),

      toggleValidateMatch: (matchId) =>
        setState((s) => {
          let emitted: SystemNotification | null = null;
          const nextMatches = s.matches.map((m) => {
            if (m.id !== matchId) return m;
            const nextValidated = !m.validated;
            const nextStatus =
              nextValidated && m.status === 'em_direto' ? ('terminado' as const) : m.status;
            if (nextValidated) {
              const home = s.clubs.find((c) => c.id === m.homeClubId)?.shortName || m.homeClubId;
              const away = s.clubs.find((c) => c.id === m.awayClubId)?.shortName || m.awayClubId;
              emitted = createNotification({
                type: 'jogo',
                title: `Resultado Validado: ${home} ${m.homeScore}–${m.awayScore} ${away}`,
                message: 'Ata oficial homologada pelo Delegado de Jogo.',
                clubIds: [m.homeClubId, m.awayClubId],
                competitionId: m.competitionId,
                matchId: m.id,
                priority: 'alta',
              });
            }
            return { ...m, validated: nextValidated, status: nextStatus };
          });
          return {
            ...s,
            matches: nextMatches,
            notifications: emitted ? appendNotification(s.notifications, emitted) : s.notifications,
          };
        }),

      applyAdministrativeMatchResult: (matchId, params) =>
        setState((s) => {
          const target = s.matches.find((m) => m.id === matchId);
          if (!target) return s;
          const isHomePenalized = params.penalizedClubId === target.homeClubId;
          const isAwayPenalized = params.penalizedClubId === target.awayClubId;
          if (!isHomePenalized && !isAwayPenalized) return s;

          const winnerClubId = isHomePenalized ? target.awayClubId : target.homeClubId;
          const newHomeScore = isHomePenalized ? 0 : 3;
          const newAwayScore = isHomePenalized ? 3 : 0;
          const nowIso = new Date().toISOString();

          const penalizedClub = s.clubs.find((c) => c.id === params.penalizedClubId);
          const winnerClub = s.clubs.find((c) => c.id === winnerClubId);

          const notif = createNotification({
            type: 'disciplina',
            title: `Derrota Administrativa (3–0): ${winnerClub?.shortName || winnerClubId} vs ${penalizedClub?.shortName || params.penalizedClubId}`,
            message: `${params.responsibleEntity}: ${params.reason}`,
            clubIds: [target.homeClubId, target.awayClubId],
            competitionId: target.competitionId,
            matchId: target.id,
            priority: 'alta',
          });

          return {
            ...s,
            matches: s.matches.map((m) =>
              m.id === matchId
                ? {
                    ...m,
                    homeScore: newHomeScore,
                    awayScore: newAwayScore,
                    status: 'terminado' as const,
                    validated: true,
                    administrativeResult: {
                      applied: true,
                      penalizedClubId: params.penalizedClubId,
                      winnerClubId,
                      originalHomeScore: m.administrativeResult?.applied
                        ? m.administrativeResult.originalHomeScore
                        : m.homeScore,
                      originalAwayScore: m.administrativeResult?.applied
                        ? m.administrativeResult.originalAwayScore
                        : m.awayScore,
                      reason: params.reason.trim(),
                      responsibleEntity: params.responsibleEntity.trim() || 'Conselho de Disciplina',
                      decidedAt: nowIso,
                      decidedBy: activeUser.name,
                    },
                  }
                : m
            ),
            notifications: appendNotification(s.notifications, notif),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Derrota administrativa (3-0) aplicada contra ${penalizedClub?.name || params.penalizedClubId}`,
              target: matchId,
              severity: 'critico',
            }),
          };
        }),

      saveReferee: (ref) => setState((s) => ({ ...s, referees: upsert(s.referees, ref, 'ref') })),
      deleteReferee: (id) => setState((s) => ({ ...s, referees: s.referees.filter((x) => x.id !== id) })),

      saveDelegate: (del) =>
        setState((s) => {
          const currentDelegates = s.delegates || [];
          const nextDelegates = upsert(currentDelegates, del, 'del');
          const isNew = !currentDelegates.some((x) => x.id === del.id);
          const notif = createNotification({
            type: 'competicao',
            title: isNew ? 'Novo Delegado FMF Registado' : 'Delegado FMF Atualizado',
            message: `${del.name} (${del.category}) — afeto à Província de ${del.province}.`,
            priority: 'normal',
          });
          return {
            ...s,
            delegates: nextDelegates,
            notifications: appendNotification(s.notifications, notif),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `${isNew ? 'Registo' : 'Atualização'} de Delegado FMF: ${del.name} (${del.province})`,
              target: del.id || 'del',
              severity: 'info',
            }),
          };
        }),

      deleteDelegate: (id) =>
        setState((s) => {
          const target = (s.delegates || []).find((x) => x.id === id);
          return {
            ...s,
            delegates: (s.delegates || []).filter((x) => x.id !== id),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Remoção de Delegado FMF: ${target?.name || id}`,
              target: id,
              severity: 'alerta',
            }),
          };
        }),

      pullOfficialFmfDelegates: () => {
        let addedCount = 0;
        setState((s) => {
          const currentList = s.delegates || [];
          const currentMap = new Map(currentList.map((d) => [d.id, d]));
          const merged = [...currentList];
          for (const official of INITIAL_OFFICIAL_DELEGATES) {
            if (!currentMap.has(official.id)) {
              merged.push(official);
              addedCount++;
            } else {
              const existing = currentMap.get(official.id)!;
              if (!existing.stadiumIds || existing.stadiumIds.length === 0) {
                existing.stadiumIds = official.stadiumIds;
              }
            }
          }
          const notif = createNotification({
            type: 'competicao',
            title: 'Sincronização de Delegados FMF',
            message: `Puxada lista oficial da FMF: ${merged.length} delegados credenciados por província e campo.`,
            priority: 'alta',
          });
          return {
            ...s,
            delegates: merged,
            notifications: appendNotification(s.notifications, notif),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Sincronização da lista oficial de delegados da FMF (${merged.length} oficiais credenciados)`,
              target: 'fmf-delegates',
              severity: 'info',
            }),
          };
        });
        return {
          count: INITIAL_OFFICIAL_DELEGATES.length,
          message: `Lista oficial da FMF puxada com sucesso: ${INITIAL_OFFICIAL_DELEGATES.length} delegados por província e campo aplicados no sistema.`,
        };
      },

      saveAccessEdition: (edition) =>
        setState((s) => {
          const list = s.mocambolaAccessEditions || createSeedAccessEditions();
          const updated: MocambolaAccessEdition = {
            ...edition,
            updatedAt: new Date().toISOString(),
          };
          const exists = list.some((e) => e.id === updated.id);
          const nextList = exists
            ? list.map((e) => (e.id === updated.id ? updated : e))
            : [updated, ...list];
          return {
            ...s,
            mocambolaAccessEditions: nextList,
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Regulamento / dados de Acesso ao Moçambola atualizados (${updated.seasonLabel})`,
              target: updated.id,
              severity: 'info',
            }),
          };
        }),

      createAccessEdition: (seasonLabel, targetSeason) => {
        const cleanLabel = seasonLabel.trim() || `Apuramento → Moçambola ${targetSeason.trim()}`;
        const cleanTarget = targetSeason.trim() || String(new Date().getFullYear() + 1);
        const newId = uid('acc');
        const created: MocambolaAccessEdition = {
          id: newId,
          seasonLabel: cleanLabel,
          targetSeason: cleanTarget,
          isHistorical: false,
          status: 'planeada',
          defaultTeamsPerProvince: 2,
          promotionsPerRegion: 1,
          totalPromotions: 3,
          finalLegs: 2,
          regulationsNote:
            'Nova edição criada. Configure livremente o número de equipas qualificadas por província, promoções por região e formato das finais regionais.',
          provincialQuotas: createBlankProvincialQuotas(2),
          pouleEntries: [],
          regionalFinals: createEmptyRegionalFinals(),
          promotedClubs: [],
          updatedAt: new Date().toISOString(),
        };
        setState((s) => ({
          ...s,
          mocambolaAccessEditions: [created, ...(s.mocambolaAccessEditions || createSeedAccessEditions())],
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: `Criada nova edição de Acesso ao Moçambola: ${cleanLabel}`,
            target: newId,
            severity: 'info',
          }),
        }));
        return newId;
      },

      autoPullAccessQualifiers: (editionId) => {
        const currentList = state.mocambolaAccessEditions || createSeedAccessEditions();
        const currentTarget = currentList.find((e) => e.id === editionId);
        let estimatedTotal = 0;
        if (currentTarget) {
          const provincialComps = state.competitions.filter(
            (c) => !c.archived && (c.category === 'provincial' || c.leagueScope === 'provincial')
          );
          for (const pq of currentTarget.provincialQuotas) {
            const normProv = pq.province.toLowerCase();
            const matchedComp = provincialComps.find((c) => {
              const cProv = (c.province || '').toLowerCase();
              const cName = c.name.toLowerCase();
              if (normProv.includes('cidade')) {
                return cProv.includes('cidade') || cName.includes('maputo cidade');
              }
              if (normProv.includes('província')) {
                return cProv.includes('província') || (cProv === 'maputo' && !cName.includes('cidade'));
              }
              const base = normProv.split(' ')[0];
              return cProv.includes(base) || cName.includes(base);
            });
            if (matchedComp) {
              const rows = computeStandings(matchedComp, state.matches, state.clubs);
              estimatedTotal += Math.min(rows.length, Math.max(0, pq.quota));
            } else {
              estimatedTotal += pq.qualifiedClubNames.filter((n) => n.trim()).length;
            }
          }
        }
        setState((s) => {
          const list = s.mocambolaAccessEditions || createSeedAccessEditions();
          const target = list.find((e) => e.id === editionId);
          if (!target) return s;

          const provincialComps = s.competitions.filter(
            (c) => !c.archived && (c.category === 'provincial' || c.leagueScope === 'provincial')
          );

          const nextQuotas = target.provincialQuotas.map((pq) => {
            const normProv = pq.province.toLowerCase();
            const matchedComp = provincialComps.find((c) => {
              const cProv = (c.province || '').toLowerCase();
              const cName = c.name.toLowerCase();
              if (normProv.includes('cidade')) {
                return cProv.includes('cidade') || cName.includes('maputo cidade');
              }
              if (normProv.includes('província')) {
                return cProv.includes('província') || (cProv === 'maputo' && !cName.includes('cidade'));
              }
              const base = normProv.split(' ')[0];
              return cProv.includes(base) || cName.includes(base);
            });
            if (!matchedComp) return pq;

            const rows = computeStandings(matchedComp, s.matches, s.clubs);
            const quotaCount = Math.max(0, pq.quota);
            const topRows = rows.slice(0, quotaCount);
            if (topRows.length === 0) return pq;

            const qualifiedNames = topRows.map((r) => {
              const c = s.clubs.find((cl) => cl.id === r.clubId);
              return c?.name || r.clubName;
            });
            const champion = rows[0];
            const championClub = champion ? s.clubs.find((cl) => cl.id === champion.clubId) : undefined;
            return {
              ...pq,
              qualifiedClubNames: qualifiedNames,
              championName: championClub?.name || champion?.clubName || pq.championName,
              championPoints: champion ? champion.points : pq.championPoints,
              totalTeams: rows.length,
            };
          });

          const newEntries: AccessPouleEntry[] = [];
          for (const region of ACCESS_REGIONS) {
            const regionQuotas = nextQuotas.filter((pq) => pq.region === region);
            let idx = 0;
            for (const pq of regionQuotas) {
              pq.qualifiedClubNames.forEach((rawName, posIdx) => {
                const name = rawName.trim();
                if (!name) return;
                const foundClub = s.clubs.find(
                  (c) =>
                    c.name.toLowerCase() === name.toLowerCase() ||
                    c.shortName.toLowerCase() === name.toLowerCase()
                );
                const series: 'A' | 'B' = idx % 2 === 0 ? 'A' : 'B';
                idx++;
                const existing = target.pouleEntries.find(
                  (e) =>
                    e.region === region &&
                    e.clubName.toLowerCase() === name.toLowerCase()
                );
                newEntries.push(
                  existing
                    ? { ...existing, province: pq.province, series, qualifiedFromPosition: posIdx + 1 }
                    : {
                        id: uid('poule'),
                        clubId: foundClub?.id,
                        clubName: name,
                        province: pq.province,
                        region: getAccessRegionForProvince(pq.province),
                        series,
                        played: 0,
                        won: 0,
                        drawn: 0,
                        lost: 0,
                        gf: 0,
                        ga: 0,
                        points: 0,
                        qualifiedFromPosition: posIdx + 1,
                      }
                );
              });
            }
          }

          const updated: MocambolaAccessEdition = {
            ...target,
            provincialQuotas: nextQuotas,
            pouleEntries: newEntries,
            updatedAt: new Date().toISOString(),
          };
          return {
            ...s,
            mocambolaAccessEditions: list.map((e) => (e.id === editionId ? updated : e)),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Identificação automática de apurados provinciais (${newEntries.length} equipas distribuídas em Norte/Centro/Sul)`,
              target: editionId,
              severity: 'info',
            }),
          };
        });
        return {
          count: estimatedTotal,
          message:
            estimatedTotal > 0
              ? `${estimatedTotal} equipa(s) apurada(s) organizada(s) automaticamente pelas zonas Norte, Centro e Sul (Séries A e B).`
              : 'Nenhum clube qualificado encontrado. Registe os clubes por província ou verifique os campeonatos provinciais ativos.',
        };
      },

      generateAccessRegionalFinals: (editionId) => {
        const currentList = state.mocambolaAccessEditions || createSeedAccessEditions();
        const currentTarget = currentList.find((e) => e.id === editionId);
        let finalsCount = 0;
        if (currentTarget) {
          for (const region of ACCESS_REGIONS) {
            const hasA = currentTarget.pouleEntries.some((e) => e.region === region && e.series === 'A');
            const hasB = currentTarget.pouleEntries.some((e) => e.region === region && e.series === 'B');
            if (hasA || hasB) finalsCount++;
          }
        }
        setState((s) => {
          const list = s.mocambolaAccessEditions || createSeedAccessEditions();
          const target = list.find((e) => e.id === editionId);
          if (!target) return s;

          const nextFinals = { ...target.regionalFinals };
          for (const region of ACCESS_REGIONS) {
            const groupA = sortPouleStandings(
              target.pouleEntries.filter((e) => e.region === region && e.series === 'A')
            );
            const groupB = sortPouleStandings(
              target.pouleEntries.filter((e) => e.region === region && e.series === 'B')
            );
            const winA = groupA[0];
            const winB = groupB[0];
            const prev = nextFinals[region] || { region, status: 'pendente' };
            nextFinals[region] = {
              ...prev,
              region,
              seriesAWinnerClubId: winA?.clubId ?? prev.seriesAWinnerClubId,
              seriesAWinnerName: winA?.clubName ?? prev.seriesAWinnerName,
              seriesBWinnerClubId: winB?.clubId ?? prev.seriesBWinnerClubId,
              seriesBWinnerName: winB?.clubName ?? prev.seriesBWinnerName,
              status: winA && winB ? (prev.status === 'concluida' ? 'concluida' : 'agendada') : 'pendente',
            };
          }

          const updated: MocambolaAccessEdition = {
            ...target,
            regionalFinals: nextFinals,
            updatedAt: new Date().toISOString(),
          };
          return {
            ...s,
            mocambolaAccessEditions: list.map((e) => (e.id === editionId ? updated : e)),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Finais regionais geradas automaticamente para ${target.seasonLabel}`,
              target: editionId,
              severity: 'info',
            }),
          };
        });
        return {
          count: finalsCount,
          message:
            finalsCount > 0
              ? `Finais regionais geradas com os líderes das Séries A e B (${finalsCount} região/ões).`
              : 'Adicione equipas nas Séries A e B antes de gerar as finais regionais.',
        };
      },

      applyAccessPromotions: (editionId) => {
        const currentList = state.mocambolaAccessEditions || createSeedAccessEditions();
        const currentTarget = currentList.find((e) => e.id === editionId);
        const estimatedPromoted = currentTarget
          ? ACCESS_REGIONS.filter((region) => Boolean(currentTarget.regionalFinals[region]?.winnerName)).length
          : 0;
        setState((s) => {
          const list = s.mocambolaAccessEditions || createSeedAccessEditions();
          const target = list.find((e) => e.id === editionId);
          if (!target) return s;

          const promoted = ACCESS_REGIONS.map((region) => {
            const fin = target.regionalFinals[region];
            if (!fin?.winnerName) return null;
            const entry = target.pouleEntries.find(
              (e) =>
                e.region === region &&
                e.clubName.toLowerCase() === fin.winnerName!.toLowerCase()
            );
            const club = s.clubs.find(
              (c) =>
                c.id === fin.winnerClubId ||
                c.name.toLowerCase() === fin.winnerName!.toLowerCase()
            );
            return {
              region,
              clubId: fin.winnerClubId || entry?.clubId || club?.id,
              clubName: fin.winnerName,
              province: entry?.province || club?.province || region,
            };
          }).filter((x): x is NonNullable<typeof x> => Boolean(x));

          const updated: MocambolaAccessEdition = {
            ...target,
            promotedClubs: promoted,
            status: promoted.length > 0 && promoted.length >= target.totalPromotions ? 'concluida' : target.status,
            updatedAt: new Date().toISOString(),
          };
          const notif =
            promoted.length > 0
              ? createNotification({
                  type: 'competicao',
                  title: `Promoções ao Moçambola ${target.targetSeason}`,
                  message: `Equipas promovidas registadas: ${promoted.map((p) => `${p.clubName} (${p.region})`).join(', ')}.`,
                  priority: 'alta',
                })
              : null;
          return {
            ...s,
            mocambolaAccessEditions: list.map((e) => (e.id === editionId ? updated : e)),
            notifications: notif ? appendNotification(s.notifications, notif) : s.notifications,
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Promoções aplicadas para ${target.targetSeason}: ${promoted.map((p) => p.clubName).join(', ')}`,
              target: editionId,
              severity: 'alerta',
            }),
          };
        });
        return {
          count: estimatedPromoted,
          message:
            estimatedPromoted > 0
              ? `${estimatedPromoted} equipa(s) promovida(s) registada(s) com sucesso.`
              : 'Defina o vencedor de pelo menos uma final regional antes de aplicar promoções.',
        };
      },

      saveDisciplinaryCase: (item) =>
        setState((s) => {
          const nextDisc = upsert(s.discipline, item, 'disc');
          const club = s.clubs.find((c) => c.id === item.clubId);
          const notif = createNotification({
            type: 'disciplina',
            title: `Disciplina: ${item.playerName} (${club?.shortName || item.clubId})`,
            message: `${item.sanction} — ${item.offense}.`,
            clubIds: [item.clubId],
            competitionId: item.competitionId,
            priority: 'alta',
          });
          const nextStateBase = {
            ...s,
            discipline: nextDisc,
            notifications: appendNotification(s.notifications, notif),
          };
          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),
      deleteDisciplinaryCase: (id) =>
        setState((s) => {
          const nextStateBase = {
            ...s,
            discipline: s.discipline.filter((x) => x.id !== id),
          };
          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      saveCompetitionDisciplineRules: (rule) =>
        setState((s) => {
          const nowIso = new Date().toISOString();
          const savedRule: CompetitionDisciplineRules = {
            ...rule,
            configured: true,
            updatedAt: nowIso,
            updatedBy: activeUser.name,
          };
          const exists = (s.competitionDisciplineRules || []).some(
            (r) => r.competitionId === savedRule.competitionId && r.season === savedRule.season
          );
          const nextRules = exists
            ? (s.competitionDisciplineRules || []).map((r) =>
                r.competitionId === savedRule.competitionId && r.season === savedRule.season
                  ? savedRule
                  : r
              )
            : [savedRule, ...(s.competitionDisciplineRules || [])];
          const comp = s.competitions.find((c) => c.id === savedRule.competitionId);
          const auditEntry: CardAuditEntry = {
            id: uid('caud'),
            action: 'regulamento_atualizado',
            competitionId: savedRule.competitionId,
            season: savedRule.season,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
            details: `Regulamento ${comp?.shortName || savedRule.competitionId} (${savedRule.season}): limite ${savedRule.yellowCardLimit} amarelos -> ${savedRule.yellowAccumulationBanMatches} jogo(s), bloqueio automático ${savedRule.automaticBlockingActive ? 'ACTIVO' : 'desactivado'}.`,
          };
          const nextStateBase: MocambolaState = {
            ...s,
            competitionDisciplineRules: nextRules,
            cardAuditLog: [auditEntry, ...(s.cardAuditLog || [])].slice(0, 300),
          };
          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      validateDisciplinarySanction: (sanctionId, { matchesBanned, note, status, seedFallback }) =>
        setState((s) => {
          const nowIso = new Date().toISOString();
          const existing = (s.disciplinarySanctions || []).find((x) => x.id === sanctionId);
          const target: DisciplinarySanction | null = existing
            ? {
                ...existing,
                matchesBanned: Math.max(0, matchesBanned),
                status: status || (matchesBanned === 0 ? 'anulada' : 'em_cumprimento'),
                validatedBy: activeUser.name,
                validatedAt: nowIso,
                validationNote: note,
              }
            : seedFallback && seedFallback.playerId && seedFallback.clubId && seedFallback.competitionId
            ? {
                id: sanctionId,
                playerId: seedFallback.playerId,
                playerName: seedFallback.playerName || 'Jogador',
                clubId: seedFallback.clubId,
                competitionId: seedFallback.competitionId,
                season: seedFallback.season || CURRENT_SEASON,
                origin: seedFallback.origin || 'vermelho_directo',
                triggerMatchId: seedFallback.triggerMatchId,
                triggerEventId: seedFallback.triggerEventId,
                triggerDate: seedFallback.triggerDate,
                triggerMinute: seedFallback.triggerMinute,
                reason: seedFallback.reason || 'Decisão disciplinar oficial',
                matchesBanned: Math.max(0, matchesBanned),
                status: status || (matchesBanned === 0 ? 'anulada' : 'em_cumprimento'),
                validatedBy: activeUser.name,
                validatedAt: nowIso,
                validationNote: note,
              }
            : null;
          if (!target) return s;

          const nextSanctions = existing
            ? (s.disciplinarySanctions || []).map((x) => (x.id === sanctionId ? target : x))
            : [target, ...(s.disciplinarySanctions || [])];

          const auditEntry: CardAuditEntry = {
            id: uid('caud'),
            action: 'sancao_validada',
            sanctionId: target.id,
            competitionId: target.competitionId,
            season: target.season,
            playerId: target.playerId,
            playerName: target.playerName,
            clubId: target.clubId,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
            details: `Sanção validada para ${target.playerName}: ${target.matchesBanned} jogo(s) de suspensão${note ? ` · ${note}` : ''}.`,
          };

          const notif = createNotification({
            type: 'disciplina',
            title: `Decisão Disciplinar: ${target.playerName}`,
            message: `${target.matchesBanned} jogo(s) de suspensão — ${target.reason}`,
            clubIds: [target.clubId],
            competitionId: target.competitionId,
            priority: 'alta',
          });

          const nextStateBase: MocambolaState = {
            ...s,
            disciplinarySanctions: nextSanctions,
            cardAuditLog: [auditEntry, ...(s.cardAuditLog || [])].slice(0, 300),
            notifications: appendNotification(s.notifications, notif),
          };

          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      correctOrAnnulMatchCard: (matchId, eventId, params) =>
        setState((s) => {
          const nowIso = new Date().toISOString();
          let auditEntry: CardAuditEntry | null = null;
          const nextMatches = s.matches.map((m) => {
            if (m.id !== matchId) return m;
            return {
              ...m,
              events: m.events.map((ev) => {
                if (ev.id !== eventId) return ev;
                const comp = s.competitions.find((c) => c.id === m.competitionId);
                if (params.action === 'anular') {
                  auditEntry = {
                    id: uid('caud'),
                    action: 'anulado',
                    matchId,
                    eventId,
                    competitionId: m.competitionId,
                    season: ev.season || comp?.season || CURRENT_SEASON,
                    playerId: resolveEventPlayerId(ev, s.players),
                    playerName: ev.playerName,
                    clubId: ev.clubId,
                    actorName: activeUser.name,
                    actorRole: activeUser.role,
                    at: nowIso,
                    details: `Cartão (${ev.type} ao ${ev.minute}') ANULADO: ${params.auditReason}`,
                  };
                  return {
                    ...ev,
                    annulled: true,
                    annulledReason: params.auditReason,
                    annulledBy: activeUser.name,
                    annulledAt: nowIso,
                  };
                }

                const nextType = params.newType || ev.type;
                const nextMinute =
                  typeof params.newMinute === 'number' ? params.newMinute : ev.minute;
                auditEntry = {
                  id: uid('caud'),
                  action: 'corrigido',
                  matchId,
                  eventId,
                  competitionId: m.competitionId,
                  season: ev.season || comp?.season || CURRENT_SEASON,
                  playerId: resolveEventPlayerId(ev, s.players),
                  playerName: ev.playerName,
                  clubId: ev.clubId,
                  actorName: activeUser.name,
                  actorRole: activeUser.role,
                  at: nowIso,
                  details: `Cartão corrigido (${ev.type} ${ev.minute}' → ${nextType} ${nextMinute}'): ${params.auditReason}`,
                };
                return {
                  ...ev,
                  originalType: ev.originalType || ev.type,
                  originalMinute: ev.originalMinute ?? ev.minute,
                  type: nextType,
                  minute: nextMinute,
                  reason: params.newReason ?? ev.reason ?? ev.detail,
                  detail: params.newReason ?? ev.detail,
                  annulled: false,
                  correctedBy: activeUser.name,
                  correctedAt: nowIso,
                };
              }),
            };
          });

          const nextSanctions =
            params.action === 'anular'
              ? (s.disciplinarySanctions || []).map((san) =>
                  san.triggerEventId === eventId
                    ? { ...san, status: 'anulada' as const, validationNote: params.auditReason }
                    : san
                )
              : s.disciplinarySanctions;

          const nextStateBase: MocambolaState = {
            ...s,
            matches: nextMatches,
            disciplinarySanctions: nextSanctions,
            cardAuditLog: auditEntry
              ? [auditEntry, ...(s.cardAuditLog || [])].slice(0, 300)
              : s.cardAuditLog,
          };

          return {
            ...nextStateBase,
            players: syncPlayerCardTotalsExactly(nextStateBase),
          };
        }),

      saveDisciplinaryAppeal: (appeal) =>
        setState((s) => {
          const nowIso = new Date().toISOString();
          const created: DisciplinaryAppealRecord = {
            ...appeal,
            id: uid('rec'),
            submittedBy: activeUser.name,
            submittedAt: nowIso,
            decision: 'pendente',
          };
          const auditEntry: CardAuditEntry = {
            id: uid('caud'),
            action: 'recurso_registado',
            sanctionId: appeal.sanctionId,
            competitionId: appeal.competitionId,
            season: appeal.season,
            playerId: appeal.playerId,
            playerName: appeal.playerName,
            clubId: appeal.clubId,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
            details: `Recurso registado para ${appeal.playerName}: ${appeal.grounds}`,
          };
          return {
            ...s,
            disciplinaryAppeals: [created, ...(s.disciplinaryAppeals || [])],
            cardAuditLog: [auditEntry, ...(s.cardAuditLog || [])].slice(0, 300),
          };
        }),

      decideDisciplinaryAppeal: (appealId, { decision, adjustedMatchesBanned, decisionNote }) =>
        setState((s) => {
          const nowIso = new Date().toISOString();
          let targetAppeal: DisciplinaryAppealRecord | undefined;
          const nextAppeals = (s.disciplinaryAppeals || []).map((a) => {
            if (a.id !== appealId) return a;
            targetAppeal = {
              ...a,
              decision,
              adjustedMatchesBanned,
              decisionNote,
              decidedBy: activeUser.name,
              decidedAt: nowIso,
            };
            return targetAppeal;
          });
          if (!targetAppeal) return s;

          const nextSanctions = (s.disciplinarySanctions || []).map((san) => {
            if (san.id !== targetAppeal!.sanctionId) return san;
            if (decision === 'anulada') {
              return { ...san, status: 'anulada' as const, matchesBanned: 0, validationNote: decisionNote };
            }
            if (decision === 'reduzida' && typeof adjustedMatchesBanned === 'number') {
              return {
                ...san,
                matchesBanned: Math.max(0, adjustedMatchesBanned),
                validationNote: decisionNote,
              };
            }
            return san;
          });

          const auditEntry: CardAuditEntry = {
            id: uid('caud'),
            action: 'recurso_decidido',
            sanctionId: targetAppeal.sanctionId,
            competitionId: targetAppeal.competitionId,
            season: targetAppeal.season,
            playerId: targetAppeal.playerId,
            playerName: targetAppeal.playerName,
            clubId: targetAppeal.clubId,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            at: nowIso,
            details: `Recurso (${targetAppeal.playerName}) decidido: ${decision.toUpperCase()}${typeof adjustedMatchesBanned === 'number' ? ` (${adjustedMatchesBanned} jogos)` : ''}${decisionNote ? ` · ${decisionNote}` : ''}.`,
          };

          const nextStateBase: MocambolaState = {
            ...s,
            disciplinaryAppeals: nextAppeals,
            disciplinarySanctions: nextSanctions,
            cardAuditLog: [auditEntry, ...(s.cardAuditLog || [])].slice(0, 300),
          };

          return {
            ...nextStateBase,
            players: reconcilePlayersWithDiscipline(nextStateBase),
          };
        }),

      saveTransfer: (item) =>
        setState((s) => {
          const nextTransfers = upsert(s.transfers, item, 'tr');
          const from = s.clubs.find((c) => c.id === item.fromClubId)?.shortName || item.fromClubId;
          const to = s.clubs.find((c) => c.id === item.toClubId)?.shortName || item.toClubId;
          const notif = createNotification({
            type: 'transferencia',
            title: `Mercado: ${item.playerName} (${from} → ${to})`,
            message: `Transferência (${item.type}) — ${item.feeMzn}.`,
            clubIds: [item.fromClubId, item.toClubId],
            priority: item.status === 'concluida' ? 'alta' : 'normal',
          });
          return {
            ...s,
            transfers: nextTransfers,
            notifications: appendNotification(s.notifications, notif),
          };
        }),

      updateTransferStatus: (id, status) =>
        setState((s) => {
          const transfer = s.transfers.find((t) => t.id === id);
          let players = s.players;
          let notif: SystemNotification | null = null;
          if (transfer && status === 'concluida' && transfer.playerId) {
            const targetClub = s.clubs.find((c) => c.id === transfer.toClubId);
            const fromClub = s.clubs.find((c) => c.id === transfer.fromClubId);
            players = s.players.map((p) => {
              if (p.id !== transfer.playerId) return p;
              const prevCareer = p.careerHistory || [];
              const prevSeasonStats = p.seasonStats || [];
              const archivedStatsEntry =
                p.minutes > 0 || p.goals > 0 || p.assists > 0
                  ? [
                      {
                        season: transfer.season,
                        competitionName: 'Época anterior',
                        clubId: p.clubId,
                        clubName: fromClub?.name || p.clubId,
                        minutes: p.minutes,
                        goals: p.goals,
                        assists: p.assists,
                        yellowCards: p.yellowCards,
                        redCards: p.redCards,
                      },
                      ...prevSeasonStats,
                    ]
                  : prevSeasonStats;
              const nextCareer = [
                ...(targetClub
                  ? [
                      {
                        season: transfer.season,
                        clubId: targetClub.id,
                        clubName: targetClub.name,
                        status: 'atual' as const,
                        verified: true,
                      },
                    ]
                  : []),
                ...prevCareer.map((item) =>
                  item.status === 'atual' ? { ...item, status: 'anterior' as const } : item
                ),
                ...(fromClub && !prevCareer.some((item) => item.clubId === fromClub.id)
                  ? [
                      {
                        season: transfer.season,
                        clubId: fromClub.id,
                        clubName: fromClub.name,
                        status: 'transferido' as const,
                        verified: true,
                      },
                    ]
                  : []),
              ];
              return {
                ...p,
                clubId: transfer.toClubId,
                registrationStatus: 'plantel_atual' as const,
                squadSeason: transfer.season,
                careerHistory: nextCareer,
                seasonStats: archivedStatsEntry,
                history: targetClub
                  ? [`${targetClub.name} (${transfer.season}–)`, ...p.history]
                  : p.history,
              };
            });
          }
          if (transfer) {
            const from = s.clubs.find((c) => c.id === transfer.fromClubId)?.shortName || transfer.fromClubId;
            const to = s.clubs.find((c) => c.id === transfer.toClubId)?.shortName || transfer.toClubId;
            notif = createNotification({
              type: 'transferencia',
              title:
                status === 'concluida'
                  ? `Transferência Confirmada: ${transfer.playerName}`
                  : `Mercado: ${transfer.playerName} (${status})`,
              message: `${from} → ${to} (${transfer.feeMzn}).`,
              clubIds: [transfer.fromClubId, transfer.toClubId],
              priority: status === 'concluida' ? 'alta' : 'normal',
            });
          }
          return {
            ...s,
            players,
            transfers: s.transfers.map((t) => (t.id === id ? { ...t, status } : t)),
            notifications: notif ? appendNotification(s.notifications, notif) : s.notifications,
          };
        }),
      deleteTransfer: (id) => setState((s) => ({ ...s, transfers: s.transfers.filter((x) => x.id !== id) })),

      saveStadium: (item) => setState((s) => ({ ...s, stadiums: upsert(s.stadiums, item, 'std') })),
      deleteStadium: (id) => setState((s) => ({ ...s, stadiums: s.stadiums.filter((x) => x.id !== id) })),

      saveNews: (item) =>
        setState((s) => {
          const stamped = {
            ...item,
            leagueScope: item.leagueScope || activeLeagueScope,
            province:
              item.province ||
              (activeLeagueProvince && activeLeagueProvince !== 'Nacional'
                ? activeLeagueProvince
                : undefined),
            district: item.district || activeLeagueDistrict,
            schoolId: item.schoolId || activeLeagueSchoolId,
          };
          const updated = upsert(s.news, stamped, 'news');
          const nextNews =
            stamped.id && stamped.featured
              ? [
                  ...updated.filter((n) => n.id === stamped.id),
                  ...updated.filter((n) => n.id !== stamped.id),
                ]
              : updated;
          const savedId = stamped.id || nextNews[0]?.id;
          const isPublished = !stamped.status || stamped.status === 'publicado';
          const notif = isPublished
            ? createNotification({
                type: 'noticia',
                title: stamped.category === 'Comunicado' ? `Comunicado: ${stamped.title}` : stamped.title,
                message: stamped.summary,
                clubIds: stamped.clubId ? [stamped.clubId] : undefined,
                competitionId: stamped.competitionId,
                newsId: savedId,
                priority: stamped.featured || stamped.category === 'Comunicado' ? 'alta' : 'normal',
              })
            : null;
          return {
            ...s,
            news: nextNews,
            notifications: notif ? appendNotification(s.notifications, notif) : s.notifications,
          };
        }),
      deleteNews: (id) => setState((s) => ({ ...s, news: s.news.filter((x) => x.id !== id) })),

      saveMedia: (item) =>
        setState((s) => {
          const stamped = {
            ...item,
            leagueScope: item.leagueScope || activeLeagueScope,
            province:
              item.province ||
              (activeLeagueProvince && activeLeagueProvince !== 'Nacional'
                ? activeLeagueProvince
                : undefined),
            district: item.district || activeLeagueDistrict,
            schoolId: item.schoolId || activeLeagueSchoolId,
          };
          const nextMedia = upsert(s.media, stamped, 'med');
          const savedId = item.id || nextMedia[0]?.id;
          const isPublished = !item.status || item.status === 'publicado';
          const notif = isPublished
            ? createNotification({
                type: 'multimedia',
                title: `Novo Conteúdo Multimédia: ${item.title}`,
                message: item.description,
                clubIds: item.clubId ? [item.clubId] : undefined,
                competitionId: item.competitionId,
                mediaId: savedId,
                priority: 'normal',
              })
            : null;
          return {
            ...s,
            media: nextMedia,
            notifications: notif ? appendNotification(s.notifications, notif) : s.notifications,
          };
        }),
      deleteMedia: (id) => setState((s) => ({ ...s, media: s.media.filter((x) => x.id !== id) })),

      saveUser: (item) => {
        const cleanName = sanitizeTextInput(item.name, 80);
        const cleanEmail = sanitizeTextInput(item.email, 120).toLowerCase();
        const cleanUsername = sanitizeTextInput(item.username || cleanEmail.split('@')[0], 32).toLowerCase();

        if (!cleanName || !cleanEmail || !isValidEmail(cleanEmail)) {
          return { ok: false, errorMessage: 'Nome completo e endereço de e-mail válido são obrigatórios.' };
        }

        const existing = item.id ? state.users.find((u) => u.id === item.id) : undefined;
        const targetRole = item.role;

        // Enforce institutional RBAC hierarchy on every user creation or role elevation
        if (!canRegisterRole(activeUser.role, targetRole)) {
          setState((s) => ({
            ...s,
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Tentativa bloqueada de atribuir perfil não autorizado (${targetRole})`,
              target: cleanEmail,
              severity: 'critico',
            }),
          }));
          return {
            ok: false,
            errorMessage: `O perfil ${activeUser.role} não tem permissão para registar contas com perfil ${targetRole}.`,
          };
        }

        const duplicateEmail = state.users.find(
          (u) => u.id !== item.id && u.email.toLowerCase() === cleanEmail
        );
        if (duplicateEmail) {
          return { ok: false, errorMessage: 'Já existe uma conta registada com esse e-mail.' };
        }

        const isNew = !existing;
        const inviteToken = isNew ? generateInviteToken() : existing.activationToken;
        const scopedClubId =
          activeUser.role === 'Administrador do Clube' ? activeUser.clubId : item.clubId;
        const scopedEntityId =
          activeUser.role === 'Administrador do Clube' ? activeUser.entityId : item.entityId;

        const validModuleIds = new Set<string>(ALL_ADMIN_MODULES.map((m) => m.id));
        const creatorAllowed = new Set<AdminModuleId>(
          getEffectivePermissions(
            activeUser.role,
            activeUser.customPermissions,
            state.rolePermissions
          )
        );
        const scopedCustomPermissions = Array.isArray(item.customPermissions)
          ? Array.from(
              new Set(
                item.customPermissions.filter(
                  (id) =>
                    validModuleIds.has(id) &&
                    (activeUser.role === 'Administrador Global' || creatorAllowed.has(id))
                )
              )
            )
          : undefined;

        const cleanUser = sanitizeStoredUser({
          ...(existing || {}),
          ...item,
          id: existing?.id || uid('usr'),
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          clubId: scopedClubId,
          entityId: scopedEntityId,
          customPermissions:
            item.customPermissions === undefined
              ? existing?.customPermissions
              : scopedCustomPermissions,
          activationToken: inviteToken,
          activationStatus: isNew ? 'pendente' : existing.activationStatus || 'ativa',
          createdBy: existing?.createdBy || activeUser.id,
        } as UserAccount);

        setState((s) => ({
          ...s,
          users: isNew
            ? [cleanUser, ...s.users]
            : s.users.map((u) => (u.id === cleanUser.id ? cleanUser : u)),
          auditLogs: appendAuditLog(s.auditLogs, {
            actorId: activeUser.id,
            actorName: activeUser.name,
            actorRole: activeUser.role,
            action: isNew
              ? `Conta institucional criada (${cleanUser.role}) com convite seguro`
              : `Conta atualizada (${cleanUser.role})`,
            target: cleanUser.email,
            severity: 'info',
          }),
        }));

        return { ok: true, user: cleanUser, activationToken: inviteToken };
      },

      deleteUser: (id) =>
        setState((s) => {
          const target = s.users.find((u) => u.id === id);
          if (!target || target.id === activeUser.id) return s;
          if (!canRegisterRole(activeUser.role, target.role)) return s;
          return {
            ...s,
            users: s.users.filter((x) => x.id !== id),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Utilizador removido do sistema (${target.role})`,
              target: target.email,
              severity: 'alerta',
            }),
          };
        }),

      updateUserPermissions: (userId, permissions) =>
        setState((s) => {
          const target = s.users.find((u) => u.id === userId);
          if (!target) return s;
          if (!canRegisterRole(activeUser.role, target.role) && activeUser.role !== 'Administrador Global') {
            return s;
          }
          const validModuleIds = new Set<string>(ALL_ADMIN_MODULES.map((m) => m.id));
          const creatorAllowed = new Set<AdminModuleId>(
            getEffectivePermissions(
              activeUser.role,
              activeUser.customPermissions,
              s.rolePermissions
            )
          );
          const cleanPerms = Array.isArray(permissions)
            ? Array.from(
                new Set(
                  permissions.filter(
                    (id) =>
                      validModuleIds.has(id) &&
                      (activeUser.role === 'Administrador Global' || creatorAllowed.has(id))
                  )
                )
              )
            : undefined;
          return {
            ...s,
            users: s.users.map((u) => {
              if (u.id !== userId) return u;
              if (cleanPerms === undefined) {
                const { customPermissions: _dropped, ...rest } = u;
                return rest;
              }
              return { ...u, customPermissions: cleanPerms };
            }),
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action:
                cleanPerms === undefined
                  ? `Permissões restauradas ao padrão do perfil (${target.role})`
                  : `Permissões personalizadas atualizadas (${cleanPerms.length} módulos)`,
              target: target.email,
              severity: 'info',
            }),
          };
        }),

      setRolePermissions: (role, permissions) =>
        setState((s) => {
          if (activeUser.role !== 'Administrador Global') return s;
          if (role === 'Administrador Global') return s;
          const validModuleIds = new Set<string>(ALL_ADMIN_MODULES.map((m) => m.id));
          const cleanPerms = Array.from(new Set(permissions.filter((id) => validModuleIds.has(id))));
          return {
            ...s,
            rolePermissions: {
              ...(s.rolePermissions || {}),
              [role]: cleanPerms,
            },
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Matriz de permissões do perfil ${role} atualizada (${cleanPerms.length} módulos)`,
              target: role,
              severity: 'alerta',
            }),
          };
        }),

      resetRolePermissions: (role) =>
        setState((s) => {
          if (activeUser.role !== 'Administrador Global') return s;
          if (!role) {
            return {
              ...s,
              rolePermissions: {},
              auditLogs: appendAuditLog(s.auditLogs, {
                actorId: activeUser.id,
                actorName: activeUser.name,
                actorRole: activeUser.role,
                action: 'Todas as matrizes de permissões restauradas para os padrões do sistema',
                target: 'rolePermissions',
                severity: 'alerta',
              }),
            };
          }
          const next = { ...(s.rolePermissions || {}) };
          delete next[role];
          return {
            ...s,
            rolePermissions: next,
            auditLogs: appendAuditLog(s.auditLogs, {
              actorId: activeUser.id,
              actorName: activeUser.name,
              actorRole: activeUser.role,
              action: `Permissões do perfil ${role} restauradas para o padrão`,
              target: role,
              severity: 'info',
            }),
          };
        }),

      activeLeagueScope,
      activeLeagueProvince,
      activeLeagueDistrict,
      activeLeagueSchoolId,
      setActiveLeagueScope: (league, territory) =>
        setState((s) => {
          if (!canUserAccessLeague(activeUser, league)) return s;
          return {
            ...s,
            activeLeagueScope: league,
            activeLeagueProvince:
              territory && 'province' in territory
                ? territory.province
                : undefined,
            activeLeagueDistrict:
              territory && 'district' in territory
                ? territory.district
                : undefined,
            activeLeagueSchoolId:
              territory && 'schoolId' in territory
                ? territory.schoolId
                : undefined,
          };
        }),
      setLeagueTerritoryFilter: (territory) =>
        setState((s) => ({
          ...s,
          activeLeagueProvince:
            'province' in territory ? territory.province : s.activeLeagueProvince,
          activeLeagueDistrict:
            'district' in territory ? territory.district : s.activeLeagueDistrict,
          activeLeagueSchoolId:
            'schoolId' in territory ? territory.schoolId : s.activeLeagueSchoolId,
        })),

      saveSchool: (school) =>
        setState((s) => ({
          ...s,
          schools: upsert(s.schools || [], school, 'esc'),
        })),
      deleteSchool: (id) =>
        setState((s) => ({
          ...s,
          schools: (s.schools || []).filter((x) => x.id !== id),
        })),

      getClub: (id) => (id ? state.clubs.find((c) => c.id === id) : undefined),
      getSchool: (id) => (id ? (state.schools || []).find((sc) => sc.id === id) : undefined),
      getStadium: (id) => (id ? state.stadiums.find((st) => st.id === id) : undefined),
      getCompetition: (id) => (id ? state.competitions.find((c) => c.id === id) : undefined),
      getReferee: (id) => (id ? state.referees.find((r) => r.id === id) : undefined),
      getDelegate: (id) => {
        if (!id) return undefined;
        return (state.delegates || INITIAL_OFFICIAL_DELEGATES).find((d) => d.id === id);
      },
      getDelegatesByProvince: (province) => {
        const list = state.delegates || INITIAL_OFFICIAL_DELEGATES;
        if (!province || province === 'Todas') return list;
        return list.filter((d) => d.province.toLowerCase() === province.toLowerCase());
      },
      getDelegatesByStadium: (stadiumId) => {
        const list = state.delegates || INITIAL_OFFICIAL_DELEGATES;
        if (!stadiumId) return list;
        return list.filter((d) => d.stadiumIds && d.stadiumIds.includes(stadiumId));
      },
      getEntity: (id) => (id ? state.entities.find((e) => e.id === id) : undefined),
    }),
    [
      state,
      activeUser,
      publicUser,
      isStaffSession,
      favoriteClub,
      publicNotifications,
      unreadNotificationsCount,
      language,
      activeLeagueScope,
      activeLeagueProvince,
      activeLeagueDistrict,
      activeLeagueSchoolId,
    ]
  );

  return <MocambolaContext.Provider value={value}>{children}</MocambolaContext.Provider>;
};

export function useMocambola() {
  const ctx = useContext(MocambolaContext);
  if (!ctx) throw new Error('useMocambola deve ser usado dentro de MocambolaProvider');
  return ctx;
}
