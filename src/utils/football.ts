import {
  AdminModuleId,
  Club,
  Competition,
  CompetitionCategory,
  CompetitionFormat,
  CompetitionGroup,
  DisciplinaryCase,
  LeagueLevel,
  Match,
  MocambolaState,
  PlayerSeasonArchive,
  PromotionDecisionRecord,
  School,
  StandingRow,
  TiebreakerCriterion,
  UserAccount,
  UserRole,
} from '../types';

export function getCurrentSeason(baseYear: number = new Date().getFullYear()): string {
  const yy = String(baseYear).slice(-2);
  const nextYy = String(baseYear + 1).slice(-2);
  return `${yy}/${nextYy}`;
}

export const CURRENT_SEASON_START_YEAR = new Date().getFullYear();
export const CURRENT_SEASON = getCurrentSeason(CURRENT_SEASON_START_YEAR);

export function normalizeSeasonText(value: string, season: string = CURRENT_SEASON): string {
  return value.replace(/\b2026\/27\b|\b26\/27\b|\b2025\/26\b|\b2026\b/g, season);
}

export const CATEGORY_LABELS: Record<CompetitionCategory, string> = {
  nacional: 'Nacional (I Divisão)',
  regional: 'Regional (Apuramento)',
  ii_divisao: 'II Divisão Nacional',
  provincial: 'Provincial',
  distrital: 'Distrital',
  escolar: 'Jogos Escolares',
  taca: 'Taça',
  feminino: 'Feminino',
  formacao: 'Formação',
  amador: 'Amador',
  particular: 'Particular',
  africano: 'Liga Africana (CAF)',
};

export const DEFAULT_TIEBREAKERS: TiebreakerCriterion[] = [
  'confronto_direto_pontos',
  'confronto_direto_dg',
  'diferenca_golos',
  'golos_marcados',
  'vitorias',
  'menos_golos_sofridos',
];

export const TIEBREAKER_LABELS: Record<TiebreakerCriterion, string> = {
  confronto_direto_pontos: 'Pontos nos confrontos diretos',
  confronto_direto_dg: 'Diferença de golos nos confrontos diretos',
  diferenca_golos: 'Diferença de golos geral (DG)',
  golos_marcados: 'Maior número de golos marcados (GM)',
  vitorias: 'Maior número de vitórias (V)',
  menos_golos_sofridos: 'Menor número de golos sofridos (GS)',
};

export const LEAGUE_LEVELS: {
  id: LeagueLevel;
  label: string;
  shortLabel: string;
  description: string;
  badgeClass: string;
  accentHex: string;
}[] = [
  {
    id: 'nacional',
    label: 'Liga Nacional',
    shortLabel: 'Nacional',
    description: 'Moçambola, Taça de Moçambique, Liga Feminina e Sub-20 Nacional',
    badgeClass: 'bg-[#0B6633] text-white',
    accentHex: '#0B6633',
  },
  {
    id: 'provincial',
    label: 'Liga Provincial',
    shortLabel: 'Provincial',
    description: 'Campeonatos organizados por cada Província e Associações Provinciais',
    badgeClass: 'bg-[#0B4A9E] text-white',
    accentHex: '#0B4A9E',
  },
  {
    id: 'distrital',
    label: 'Liga Distrital',
    shortLabel: 'Distrital',
    description: 'Competições organizadas por Província e Distrito',
    badgeClass: 'bg-[#B45309] text-white',
    accentHex: '#B45309',
  },
  {
    id: 'escolar',
    label: 'Jogos Escolares',
    shortLabel: 'Escolar',
    description: 'Competições interescolares organizadas por Província, Distrito e Escola',
    badgeClass: 'bg-[#7C3AED] text-white',
    accentHex: '#7C3AED',
  },
];

export const FORMAT_LABELS: Record<CompetitionFormat, string> = {
  liga_duas_voltas: 'Liga (2 voltas)',
  liga_uma_volta: 'Liga (1 volta)',
  eliminatoria: 'Eliminatória direta',
  grupos_eliminatoria: 'Grupos + Eliminatória',
};

export const PROVINCES = [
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
];

export const MOZAMBIQUE_DISTRICTS: Record<string, string[]> = {
  'Maputo Cidade': [
    'KaMpfumo',
    'Nlhamankulu',
    'KaMaxaquene',
    'KaMavota',
    'KaMubukwana',
    'KaTembe',
    'KaNyaka',
  ],
  'Maputo Província': [
    'Matola',
    'Boane',
    'Marracuene',
    'Namaacha',
    'Manhiça',
    'Moamba',
    'Magude',
    'Matutuíne',
  ],
  Gaza: [
    'Xai-Xai',
    'Chókwè',
    'Bilene',
    'Chibuto',
    'Manjacaze',
    'Limpopo',
    'Guijá',
  ],
  Inhambane: [
    'Inhambane',
    'Maxixe',
    'Vilankulo',
    'Massinga',
    'Morrumbene',
    'Inharrime',
    'Zavala',
  ],
  Sofala: [
    'Beira',
    'Dondo',
    'Nhamatanda',
    'Gorongosa',
    'Búzi',
    'Caia',
    'Marromeu',
  ],
  Manica: [
    'Chimoio',
    'Gondola',
    'Manica',
    'Sussundenga',
    'Báruè',
    'Mossurize',
  ],
  Tete: [
    'Moatize',
    'Cahora-Bassa',
    'Angónia',
    'Changara',
    'Mágoè',
    'Marávia',
    'Zumbo',
    'Tete',
  ],
  Zambézia: [
    'Quelimane',
    'Mocuba',
    'Gurúè',
    'Nicoadala',
    'Alto Molócuè',
    'Milange',
  ],
  Nampula: [
    'Nampula',
    'Nacala-Porto',
    'Ilha de Moçambique',
    'Angoche',
    'Monapo',
    'Malema',
  ],
  'Cabo Delgado': [
    'Pemba',
    'Montepuez',
    'Mocímboa da Praia',
    'Chiúre',
    'Macomia',
    'Mueda',
  ],
  Niassa: [
    'Lichinga',
    'Cuamba',
    'Mandimba',
    'Marrupa',
    'Lago',
    'Sanga',
  ],
};

export const CORE_WORKSPACE_ROLES: UserRole[] = [
  'Administrador Global',
  'Administrador da Entidade Organizadora',
  'Editor do Clube',
  'Jornalista',
  'Gestor de Multimédia',
  'Administrador do Clube',
  'Gestor de Competição',
  'Visitante',
];

export const ALL_ROLES: UserRole[] = [
  'Administrador Global',
  'Administrador da Entidade Organizadora',
  'Editor do Clube',
  'Jornalista',
  'Gestor de Multimédia',
  'Administrador do Clube',
  'Gestor de Competição',
  'Visitante',
  'Delegado de Jogo',
  'Treinador',
  'TI do Clube',
  'Árbitro',
  'Jornalista ou Editor',
  'Adepto',
];

export const ALL_ADMIN_MODULES: { id: AdminModuleId; label: string; group: string }[] = [
  { id: 'dashboard', label: 'Painel principal', group: 'Geral' },
  { id: 'competitions', label: 'Gestão de ligas', group: 'Competições' },
  { id: 'calendar', label: 'Calendário', group: 'Competições' },
  { id: 'matches', label: 'Jogos', group: 'Competições' },
  { id: 'standings', label: 'Classificações', group: 'Competições' },
  { id: 'access_pathway', label: 'Acesso ao Moçambola', group: 'Competições' },
  { id: 'stats', label: 'Estatísticas', group: 'Competições' },
  { id: 'clubs', label: 'Gestão de clubes', group: 'Entidades' },
  { id: 'players', label: 'Gestão de jogadores', group: 'Entidades' },
  { id: 'coaches', label: 'Gestão de treinadores', group: 'Entidades' },
  { id: 'transfers', label: 'Transferências', group: 'Entidades' },
  { id: 'stadiums', label: 'Estádios', group: 'Operações' },
  { id: 'referees', label: 'Arbitragem', group: 'Operações' },
  { id: 'delegates', label: 'Delegados de Jogo', group: 'Operações' },
  { id: 'discipline', label: 'Disciplina', group: 'Operações' },
  { id: 'news', label: 'Notícias', group: 'Comunicação' },
  { id: 'media', label: 'Multimédia', group: 'Comunicação' },
  { id: 'schools', label: 'Escolas e Equipas Escolares', group: 'Jogos Escolares' },
  { id: 'school_teams', label: 'Equipas Escolares', group: 'Jogos Escolares' },
  { id: 'league_switch', label: 'Seletor de Liga', group: 'Geral' },
  { id: 'reports', label: 'Relatórios', group: 'Sistema' },
  { id: 'users', label: 'Utilizadores', group: 'Sistema' },
  { id: 'federation_settings', label: 'Configurações Institucionais', group: 'Sistema' },
  { id: 'federation_account', label: 'Conta do Administrador', group: 'Sistema' },
  { id: 'fifa_connect', label: 'Integração FIFA Connect', group: 'Federação & Integrações' },
  { id: 'platform_config', label: 'Administração da Plataforma', group: 'Plataforma' },
  { id: 'platform_institutions', label: 'Gestão de Instituições', group: 'Plataforma' },
  { id: 'platform_security', label: 'Utilizadores e Segurança', group: 'Plataforma' },
  { id: 'platform_subscriptions', label: 'Subscrições e Licenciamento', group: 'Plataforma' },
  { id: 'platform_infra', label: 'Infra-estrutura e Dados', group: 'Plataforma' },
  { id: 'platform_maintenance', label: 'Manutenção e Actualizações', group: 'Plataforma' },
  { id: 'platform_reports', label: 'Relatórios da Plataforma', group: 'Plataforma' },
  { id: 'platform_support', label: 'Suporte Técnico', group: 'Plataforma' },
  { id: 'owner_account', label: 'Conta do Proprietário', group: 'Plataforma' },
];

export const PLATFORM_OWNER_MODULES: AdminModuleId[] = [
  'dashboard',
  'users',
  'clubs',
  'competitions',
  'calendar',
  'matches',
  'standings',
  'reports',
  'fifa_connect',
  'platform_config',
  'platform_institutions',
  'platform_security',
  'platform_subscriptions',
  'platform_infra',
  'platform_maintenance',
  'platform_reports',
  'platform_support',
  'owner_account',
];

export const ROLE_PERMISSIONS: Record<UserRole, AdminModuleId[]> = {
  'Administrador Global': [...PLATFORM_OWNER_MODULES],
  'Administrador da Entidade Organizadora': [
    'dashboard',
    'competitions',
    'clubs',
    'schools',
    'school_teams',
    'players',
    'coaches',
    'calendar',
    'matches',
    'standings',
    'access_pathway',
    'stats',
    'referees',
    'delegates',
    'discipline',
    'transfers',
    'stadiums',
    'news',
    'media',
    'reports',
    'users',
    'federation_settings',
    'federation_account',
    'league_switch',
    'fifa_connect',
  ],
  'Gestor de Competição': [
    'dashboard',
    'competitions',
    'schools',
    'school_teams',
    'calendar',
    'matches',
    'standings',
    'access_pathway',
    'stats',
    'stadiums',
    'delegates',
    'reports',
    'federation_account',
    'league_switch',
  ],
  'Administrador do Clube': [
    'dashboard',
    'clubs',
    'schools',
    'school_teams',
    'players',
    'coaches',
    'transfers',
    'news',
    'media',
    'users',
    'federation_account',
    'league_switch',
  ],
  'Editor do Clube': ['dashboard', 'news', 'media', 'federation_account', 'league_switch'],
  Jornalista: ['dashboard', 'news', 'media', 'federation_account', 'league_switch'],
  'Gestor de Multimédia': ['dashboard', 'media', 'federation_account', 'league_switch'],
  Treinador: ['dashboard', 'players', 'calendar', 'federation_account', 'league_switch'],
  'TI do Clube': ['dashboard', 'players', 'coaches', 'clubs', 'calendar', 'federation_account', 'league_switch'],
  Árbitro: ['dashboard', 'referees', 'delegates', 'calendar', 'matches', 'access_pathway', 'discipline', 'federation_account', 'league_switch'],
  'Delegado de Jogo': ['dashboard', 'matches', 'delegates', 'access_pathway', 'stadiums', 'discipline', 'reports', 'federation_account', 'league_switch'],
  'Jornalista ou Editor': ['dashboard', 'news', 'media', 'federation_account', 'league_switch'],
  Visitante: [],
  Adepto: [],
};

export function isSystemOwnerRole(role: UserRole): boolean {
  return role === 'Administrador Global';
}

export function getRoleDefaultPermissions(
  role: UserRole,
  rolePermissionsOverride?: Partial<Record<UserRole, AdminModuleId[]>>
): AdminModuleId[] {
  if (role === 'Administrador Global') {
    return [...PLATFORM_OWNER_MODULES];
  }
  if (rolePermissionsOverride && Array.isArray(rolePermissionsOverride[role])) {
    return rolePermissionsOverride[role] as AdminModuleId[];
  }
  return ROLE_PERMISSIONS[role] ?? [];
}

export function getEffectivePermissions(
  role: UserRole,
  customPermissions?: AdminModuleId[],
  rolePermissionsOverride?: Partial<Record<UserRole, AdminModuleId[]>>
): AdminModuleId[] {
  if (role === 'Administrador Global') {
    // System Owner exclusively manages platform/system modules, never federation sports events
    return [...PLATFORM_OWNER_MODULES];
  }
  if (Array.isArray(customPermissions)) {
    return customPermissions;
  }
  return getRoleDefaultPermissions(role, rolePermissionsOverride);
}

export function canAccessModule(
  role: UserRole,
  moduleId: AdminModuleId,
  customPermissions?: AdminModuleId[],
  rolePermissionsOverride?: Partial<Record<UserRole, AdminModuleId[]>>
): boolean {
  return getEffectivePermissions(role, customPermissions, rolePermissionsOverride).includes(
    moduleId
  );
}

export function isGlobalAdmin(role: UserRole): boolean {
  return role === 'Administrador Global';
}

export function canManageUsers(role: UserRole): boolean {
  return (
    role === 'Administrador Global' ||
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Administrador do Clube'
  );
}

export function getAllowedRolesToRegister(creatorRole: UserRole): UserRole[] {
  if (creatorRole === 'Administrador Global') {
    return [
      'Administrador Global',
      'Administrador da Entidade Organizadora',
      'Gestor de Competição',
      'Administrador do Clube',
      'Editor do Clube',
      'Jornalista',
      'Gestor de Multimédia',
      'Treinador',
      'TI do Clube',
      'Árbitro',
      'Delegado de Jogo',
      'Jornalista ou Editor',
      'Adepto',
      'Visitante',
    ];
  }
  if (creatorRole === 'Administrador da Entidade Organizadora') {
    return [
      'Gestor de Competição',
      'Administrador do Clube',
      'Editor do Clube',
      'Jornalista',
      'Gestor de Multimédia',
      'Treinador',
      'TI do Clube',
      'Árbitro',
      'Delegado de Jogo',
      'Jornalista ou Editor',
    ];
  }
  if (creatorRole === 'Administrador do Clube') {
    return ['Editor do Clube', 'Treinador', 'TI do Clube', 'Jornalista'];
  }
  return [];
}

export function canEditClubLineup(
  user: { role: UserRole; clubId?: string } | null | undefined,
  clubId: string
): boolean {
  if (!user) return false;
  // Administrators (Global, Entity, or Club) cannot alter the tactical line.
  // Only the club's Coach (Treinador) or Club IT (TI do Clube) may edit it.
  if (user.role === 'Treinador' || user.role === 'TI do Clube') {
    return !user.clubId || user.clubId === clubId;
  }
  return false;
}

export const REAL_POSITION_OPTIONS: { code: string; label: string; base: 'GR' | 'DEF' | 'MED' | 'AVA' }[] = [
  { code: 'GR', label: 'Guarda-Redes (GR)', base: 'GR' },
  { code: 'DD', label: 'Defesa Direito (DD)', base: 'DEF' },
  { code: 'DC', label: 'Defesa Central (DC)', base: 'DEF' },
  { code: 'DE', label: 'Defesa Esquerdo (DE)', base: 'DEF' },
  { code: 'LD', label: 'Lateral Direito (LD)', base: 'DEF' },
  { code: 'LE', label: 'Lateral Esquerdo (LE)', base: 'DEF' },
  { code: 'MD', label: 'Médio Defensivo / Trinco (MD)', base: 'MED' },
  { code: 'MC', label: 'Médio Centro (MC)', base: 'MED' },
  { code: 'MO', label: 'Médio Ofensivo (MO)', base: 'MED' },
  { code: 'MDI', label: 'Médio Direito (MDI)', base: 'MED' },
  { code: 'ME', label: 'Médio Esquerdo (ME)', base: 'MED' },
  { code: 'ED', label: 'Extremo Direito (ED)', base: 'AVA' },
  { code: 'EE', label: 'Extremo Esquerdo (EE)', base: 'AVA' },
  { code: 'SA', label: 'Segundo Avançado (SA)', base: 'AVA' },
  { code: 'PL', label: 'Ponta de Lança (PL)', base: 'AVA' },
];

export function canRegisterRole(creatorRole: UserRole, targetRole: UserRole): boolean {
  return getAllowedRolesToRegister(creatorRole).includes(targetRole);
}

export function canApproveEditorial(role: UserRole): boolean {
  return (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Administrador do Clube'
  );
}

export function canDirectPublishMedia(role: UserRole): boolean {
  return (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Administrador do Clube' ||
    role === 'Editor do Clube' ||
    role === 'Gestor de Multimédia'
  );
}

export function canDirectPublishNews(role: UserRole): boolean {
  return (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Administrador do Clube' ||
    role === 'Editor do Clube' ||
    role === 'Jornalista' ||
    role === 'Jornalista ou Editor'
  );
}

export function getDefaultAdminModuleForRole(role: UserRole): AdminModuleId {
  if (role === 'Administrador Global' || role === 'Administrador da Entidade Organizadora') {
    return 'dashboard';
  }
  if (role === 'Gestor de Competição') {
    return 'competitions';
  }
  if (role === 'Administrador do Clube') {
    return 'clubs';
  }
  if (role === 'Editor do Clube' || role === 'Jornalista' || role === 'Jornalista ou Editor') {
    return 'news';
  }
  if (role === 'Gestor de Multimédia') {
    return 'media';
  }
  if (role === 'Árbitro') {
    return 'referees';
  }
  if (role === 'Treinador') {
    return 'players';
  }
  if (role === 'Delegado de Jogo') {
    return 'matches';
  }
  return 'dashboard';
}

export function getPostLoginDestination(role: UserRole): {
  mode: 'portal' | 'admin';
  moduleId?: AdminModuleId;
} {
  if (role === 'Adepto' || role === 'Visitante') {
    return { mode: 'portal' };
  }
  return { mode: 'admin', moduleId: getDefaultAdminModuleForRole(role) };
}

export function canEditCompetition(role: UserRole): boolean {
  return (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Gestor de Competição'
  );
}

export function canValidateMatch(role: UserRole): boolean {
  return (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Gestor de Competição' ||
    role === 'Delegado de Jogo'
  );
}

export function canControlLiveMatch(
  role: UserRole,
  match?: Match,
  userId?: string,
  userName?: string
): boolean {
  if (
    role === 'Administrador da Entidade Organizadora' ||
    role === 'Gestor de Competição'
  ) {
    return true;
  }
  if (role === 'Delegado de Jogo') {
    if (!match) return true;
    const assignedById = Boolean(match.delegateId && userId && match.delegateId === userId);
    const assignedByName = Boolean(
      match.delegateName &&
        userName &&
        match.delegateName.toLowerCase().trim() === userName.toLowerCase().trim()
    );
    const hasAnyDelegateAssigned = Boolean(match.delegateId || match.delegateName);
    return !hasAnyDelegateAssigned || assignedById || assignedByName;
  }
  return false;
}

/**
 * Only the Delegado de Jogo physically present at the pitch is authorized
 * to start (kick off / transition into `em_direto`) a match in the system.
 */
export function canStartMatch(
  role: UserRole,
  match?: Pick<Match, 'delegateId' | 'delegateName'>,
  userId?: string,
  userName?: string
): boolean {
  if (role !== 'Delegado de Jogo') {
    return false;
  }
  if (!match) return true;
  const assignedById = Boolean(match.delegateId && userId && match.delegateId === userId);
  const assignedByName = Boolean(
    match.delegateName &&
      userName &&
      match.delegateName.toLowerCase().trim() === userName.toLowerCase().trim()
  );
  const hasAnyDelegateAssigned = Boolean(match.delegateId || match.delegateName);
  return !hasAnyDelegateAssigned || assignedById || assignedByName;
}

function getEffectiveMatchScore(m: Match): { homeScore: number; awayScore: number; adminPenalizedClubId?: string } {
  if (m.administrativeResult?.applied) {
    const penalized = m.administrativeResult.penalizedClubId;
    if (penalized === m.homeClubId) {
      return { homeScore: 0, awayScore: 3, adminPenalizedClubId: penalized };
    }
    if (penalized === m.awayClubId) {
      return { homeScore: 3, awayScore: 0, adminPenalizedClubId: penalized };
    }
  }
  return { homeScore: m.homeScore, awayScore: m.awayScore };
}

function getZoneStatusForPosition(
  position: number,
  total: number,
  competition: Competition
): StandingRow['zoneStatus'] {
  if (total === 0) return 'manutencao';
  if (position === 1) return 'campeao';
  const qualSlots =
    (competition.promotionSlots ?? 0) > 0
      ? competition.promotionSlots || 0
      : competition.cafChampionsSlots + competition.cafConfedSlots;
  if (qualSlots > 0 && position <= qualSlots) return 'qualificado';
  if (competition.relegationSlots > 0 && position > Math.max(0, total - competition.relegationSlots)) {
    return 'despromocao';
  }
  return 'manutencao';
}

export function computeStandings(
  competition: Competition,
  matches: Match[],
  clubs: Club[],
  mode: 'geral' | 'casa' | 'fora' = 'geral',
  onlyClubIds?: string[],
  groupMeta?: { id?: string; name?: string }
): StandingRow[] {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const targetClubIds = onlyClubIds && onlyClubIds.length > 0 ? onlyClubIds : competition.clubIds;
  const targetSet = new Set(targetClubIds);

  const map = new Map<
    string,
    {
      clubId: string;
      played: number;
      won: number;
      drawn: number;
      lost: number;
      goalsFor: number;
      goalsAgainst: number;
      points: number;
      adminLosses: number;
      history: { date: string; round: number; res: 'V' | 'E' | 'D' }[];
    }
  >();

  for (const cid of targetClubIds) {
    if (clubMap.has(cid)) {
      map.set(cid, {
        clubId: cid,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goalsFor: 0,
        goalsAgainst: 0,
        points: 0,
        adminLosses: 0,
        history: [],
      });
    }
  }

  // Only completed matches count (terminado, including 3-0 administrative losses).
  // Matches that are 'cancelado', 'adiado', 'agendado', or 'em_direto' do not count.
  // Strictly enforce division/competition membership so stray cross-division matches never affect standings.
  const relevant = matches
    .filter(
      (m) =>
        m.competitionId === competition.id &&
        m.status === 'terminado' &&
        targetSet.has(m.homeClubId) &&
        targetSet.has(m.awayClubId)
    )
    .sort((a, b) => a.round - b.round || a.date.localeCompare(b.date));

  for (const m of relevant) {
    const home = map.get(m.homeClubId);
    const away = map.get(m.awayClubId);
    const eff = getEffectiveMatchScore(m);

    if (home && (mode === 'geral' || mode === 'casa')) {
      home.played += 1;
      home.goalsFor += eff.homeScore;
      home.goalsAgainst += eff.awayScore;
      if (eff.adminPenalizedClubId === m.homeClubId) {
        home.adminLosses += 1;
      }
      if (eff.homeScore > eff.awayScore) {
        home.won += 1;
        home.points += competition.pointsWin;
        home.history.push({ date: m.date, round: m.round, res: 'V' });
      } else if (eff.homeScore === eff.awayScore) {
        home.drawn += 1;
        home.points += competition.pointsDraw;
        home.history.push({ date: m.date, round: m.round, res: 'E' });
      } else {
        home.lost += 1;
        home.points += competition.pointsLoss;
        home.history.push({ date: m.date, round: m.round, res: 'D' });
      }
    }

    if (away && (mode === 'geral' || mode === 'fora')) {
      away.played += 1;
      away.goalsFor += eff.awayScore;
      away.goalsAgainst += eff.homeScore;
      if (eff.adminPenalizedClubId === m.awayClubId) {
        away.adminLosses += 1;
      }
      if (eff.awayScore > eff.homeScore) {
        away.won += 1;
        away.points += competition.pointsWin;
        away.history.push({ date: m.date, round: m.round, res: 'V' });
      } else if (eff.awayScore === eff.homeScore) {
        away.drawn += 1;
        away.points += competition.pointsDraw;
        away.history.push({ date: m.date, round: m.round, res: 'E' });
      } else {
        away.lost += 1;
        away.points += competition.pointsLoss;
        away.history.push({ date: m.date, round: m.round, res: 'D' });
      }
    }
  }

  const criteria: TiebreakerCriterion[] =
    competition.tiebreakers && competition.tiebreakers.length > 0
      ? competition.tiebreakers
      : DEFAULT_TIEBREAKERS;

  const baseRows: StandingRow[] = Array.from(map.values()).map((entry) => {
    const club = clubMap.get(entry.clubId)!;
    return {
      position: 0,
      clubId: entry.clubId,
      clubName: club.name,
      shortName: club.shortName,
      played: entry.played,
      won: entry.won,
      drawn: entry.drawn,
      lost: entry.lost,
      goalsFor: entry.goalsFor,
      goalsAgainst: entry.goalsAgainst,
      goalDiff: entry.goalsFor - entry.goalsAgainst,
      points: entry.points,
      form: entry.history.slice(-5).map((h) => h.res),
      groupId: groupMeta?.id,
      groupName: groupMeta?.name,
      adminLosses: entry.adminLosses,
    };
  });

  // Sort primarily by points descending, then resolve tied buckets using configurable ordered criteria
  const sortedBuckets = new Map<number, StandingRow[]>();
  for (const r of baseRows) {
    const arr = sortedBuckets.get(r.points) || [];
    arr.push(r);
    sortedBuckets.set(r.points, arr);
  }

  const pointsDesc = Array.from(sortedBuckets.keys()).sort((a, b) => b - a);
  const rows: StandingRow[] = [];

  for (const pts of pointsDesc) {
    const bucket = sortedBuckets.get(pts)!;
    if (bucket.length <= 1) {
      rows.push(...bucket);
      continue;
    }

    const bucketIds = new Set(bucket.map((r) => r.clubId));
    const h2hStats = new Map<string, { pts: number; gf: number; ga: number }>();
    bucket.forEach((r) => h2hStats.set(r.clubId, { pts: 0, gf: 0, ga: 0 }));

    for (const m of relevant) {
      if (!bucketIds.has(m.homeClubId) || !bucketIds.has(m.awayClubId)) continue;
      const eff = getEffectiveMatchScore(m);
      const h = h2hStats.get(m.homeClubId)!;
      const a = h2hStats.get(m.awayClubId)!;

      if (mode === 'geral' || mode === 'casa') {
        h.gf += eff.homeScore;
        h.ga += eff.awayScore;
        if (eff.homeScore > eff.awayScore) h.pts += competition.pointsWin;
        else if (eff.homeScore === eff.awayScore) h.pts += competition.pointsDraw;
        else h.pts += competition.pointsLoss;
      }
      if (mode === 'geral' || mode === 'fora') {
        a.gf += eff.awayScore;
        a.ga += eff.homeScore;
        if (eff.awayScore > eff.homeScore) a.pts += competition.pointsWin;
        else if (eff.awayScore === eff.homeScore) a.pts += competition.pointsDraw;
        else a.pts += competition.pointsLoss;
      }
    }

    bucket.sort((a, b) => {
      const ha = h2hStats.get(a.clubId)!;
      const hb = h2hStats.get(b.clubId)!;
      for (const crit of criteria) {
        let diff = 0;
        if (crit === 'confronto_direto_pontos') diff = hb.pts - ha.pts;
        else if (crit === 'confronto_direto_dg') diff = (hb.gf - hb.ga) - (ha.gf - ha.ga);
        else if (crit === 'diferenca_golos') diff = b.goalDiff - a.goalDiff;
        else if (crit === 'golos_marcados') diff = b.goalsFor - a.goalsFor;
        else if (crit === 'vitorias') diff = b.won - a.won;
        else if (crit === 'menos_golos_sofridos') diff = a.goalsAgainst - b.goalsAgainst;
        if (diff !== 0) return diff;
      }
      return a.clubName.localeCompare(b.clubName);
    });

    rows.push(...bucket);
  }

  rows.forEach((r, idx) => {
    r.position = idx + 1;
    r.zoneStatus = getZoneStatusForPosition(r.position, rows.length, competition);
  });

  return rows;
}

export function computeGroupedStandings(
  competition: Competition,
  matches: Match[],
  clubs: Club[],
  mode: 'geral' | 'casa' | 'fora' = 'geral'
): { group: CompetitionGroup; rows: StandingRow[] }[] {
  if (competition.groups && competition.groups.length > 0) {
    return competition.groups.map((grp) => ({
      group: grp,
      rows: computeStandings(competition, matches, clubs, mode, grp.clubIds, {
        id: grp.id,
        name: grp.name,
      }),
    }));
  }
  return [
    {
      group: {
        id: 'geral',
        name: 'Classificação Geral',
        clubIds: competition.clubIds,
      },
      rows: computeStandings(competition, matches, clubs, mode),
    },
  ];
}

export interface PromotionEligibilityCandidate {
  clubId: string;
  clubName: string;
  shortName: string;
  province: string;
  position: number;
  points: number;
  groupName?: string;
  targetTierLabel: string;
  licensingApproved: boolean;
  clubEligible: boolean;
  disciplinaryClear: boolean;
  homologated: boolean;
  alreadyPromoted: boolean;
  eligible: boolean;
  existingDecision?: PromotionDecisionRecord;
  blockingReasons: string[];
}

export function evaluatePromotionCandidates(params: {
  competition: Competition;
  matches: Match[];
  clubs: Club[];
  discipline: DisciplinaryCase[];
  allCompetitions: Competition[];
}): PromotionEligibilityCandidate[] {
  const { competition, matches, clubs, discipline, allCompetitions } = params;
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const grouped = computeGroupedStandings(competition, matches, clubs, 'geral');
  const slotsPerGroup = Math.max(
    1,
    competition.promotionSlots ??
      (competition.category === 'ii_divisao' ||
      competition.category === 'provincial' ||
      competition.category === 'distrital'
        ? 1
        : 0)
  );
  if ((competition.promotionSlots ?? 0) <= 0 && competition.category === 'nacional') {
    return [];
  }

  const targetTierLabel =
    competition.promotionTarget ||
    (competition.category === 'distrital'
      ? `Campeonato Provincial (${competition.province})`
      : competition.category === 'provincial'
      ? 'Campeonato Nacional da II Divisão'
      : competition.category === 'ii_divisao'
      ? 'Campeonato Nacional da I Divisão (Moçambola)'
      : 'Próxima Divisão');

  // Target competition to prevent duplicate slot promotion
  const targetComp =
    competition.category === 'ii_divisao'
      ? allCompetitions.find((c) => c.category === 'nacional' && !c.archived)
      : competition.category === 'provincial'
      ? allCompetitions.find((c) => c.category === 'ii_divisao' && !c.archived)
      : competition.category === 'distrital'
      ? allCompetitions.find(
          (c) => c.category === 'provincial' && c.province === competition.province && !c.archived
        )
      : undefined;

  const alreadyApprovedSet = new Set(
    (competition.promotionDecisions || [])
      .filter((d) => d.approved)
      .map((d) => d.clubId)
  );

  const candidates: PromotionEligibilityCandidate[] = [];
  for (const g of grouped) {
    const topRows = g.rows.slice(0, slotsPerGroup);
    for (const row of topRows) {
      const club = clubMap.get(row.clubId);
      const licensingApproved = club?.licensingApproved !== false;
      const clubEligible = club?.clubEligible !== false;
      const hasSeverePendingSanction = discipline.some(
        (d) =>
          d.clubId === row.clubId &&
          d.competitionId === competition.id &&
          d.status !== 'concluido' &&
          d.matchesBanned >= 3
      );
      const disciplinaryClear = !hasSeverePendingSanction;
      const homologated = Boolean(competition.homologated);
      const inTargetAlready = Boolean(targetComp?.clubIds.includes(row.clubId));
      const alreadyPromoted = alreadyApprovedSet.has(row.clubId) || inTargetAlready;

      const blockingReasons: string[] = [];
      if (!homologated) blockingReasons.push('Classificação ainda não homologada oficialmente');
      if (!licensingApproved) blockingReasons.push('Licenciamento de clube pendente/não aprovado');
      if (!clubEligible) blockingReasons.push('Clube sem elegibilidade regulamentar');
      if (!disciplinaryClear) blockingReasons.push('Sanção disciplinar grave pendente');
      if (alreadyPromoted) blockingReasons.push('Promoção já registada para esta vaga');

      const existingDecision = (competition.promotionDecisions || []).find(
        (d) => d.clubId === row.clubId
      );

      candidates.push({
        clubId: row.clubId,
        clubName: row.clubName,
        shortName: row.shortName,
        province: club?.province || competition.province,
        position: row.position,
        points: row.points,
        groupName: g.group.id === 'geral' ? undefined : g.group.name,
        targetTierLabel,
        licensingApproved,
        clubEligible,
        disciplinaryClear,
        homologated,
        alreadyPromoted,
        eligible:
          homologated &&
          licensingApproved &&
          clubEligible &&
          disciplinaryClear &&
          !alreadyPromoted,
        existingDecision,
        blockingReasons,
      });
    }
  }

  return candidates;
}

/**
 * Generates a balanced round-robin schedule using the circle (Berger) algorithm.
 * Strictly deduplicates club IDs, restricts fixtures to valid enrolled clubs,
 * and generates per-group schedules when groups are configured so divisions/groups never mix.
 */
function buildSingleGroupRoundRobin(
  competition: Competition,
  groupClubIds: string[],
  clubMap: Map<string, Club>,
  startDateStr: string,
  refereeIds: string[],
  groupName?: string
): Match[] {
  const seen = new Set<string>();
  const teams: string[] = [];
  for (const cid of groupClubIds) {
    if (!cid || seen.has(cid) || !clubMap.has(cid)) continue;
    seen.add(cid);
    teams.push(cid);
  }
  if (teams.length < 2) return [];
  if (teams.length % 2 !== 0) teams.push('BYE');

  const n = teams.length;
  const half = n / 2;
  const firstLegRounds: { home: string; away: string }[][] = [];
  const list = [...teams];

  for (let r = 0; r < n - 1; r++) {
    const pairings: { home: string; away: string }[] = [];
    for (let i = 0; i < half; i++) {
      const t1 = list[i];
      const t2 = list[n - 1 - i];
      if (t1 !== 'BYE' && t2 !== 'BYE') {
        if (r % 2 === 0 && i === 0) {
          pairings.push({ home: t2, away: t1 });
        } else {
          pairings.push({ home: t1, away: t2 });
        }
      }
    }
    firstLegRounds.push(pairings);
    const fixed = list[0];
    const rotated = [fixed, list[n - 1], ...list.slice(1, n - 1)];
    for (let k = 0; k < n; k++) list[k] = rotated[k];
  }

  const allRounds =
    competition.format === 'liga_duas_voltas' || competition.format === 'grupos_eliminatoria'
      ? [
          ...firstLegRounds,
          ...firstLegRounds.map((pairs) => pairs.map((p) => ({ home: p.away, away: p.home }))),
        ]
      : firstLegRounds;

  const baseDate = new Date(startDateStr + 'T12:00:00');
  const times = ['14:30', '15:00', '15:30', '16:00', '17:00'];
  const broadcasts = ['TVM', 'STV', 'Miramar', undefined];
  const generated: Match[] = [];
  const stamp = Date.now();
  const grpSlug = groupName
    ? `-${groupName.toLowerCase().replace(/[^a-z0-9]+/g, '')}`
    : '';

  allRounds.forEach((pairs, rIdx) => {
    const roundDate = new Date(baseDate);
    roundDate.setDate(baseDate.getDate() + rIdx * 7);
    pairs.forEach((p, pIdx) => {
      const matchDate = new Date(roundDate);
      if (pIdx % 2 === 1) matchDate.setDate(roundDate.getDate() + 1);
      const iso = matchDate.toISOString().slice(0, 10);
      const homeClub = clubMap.get(p.home);
      generated.push({
        id: `gen-${competition.id}${grpSlug}-r${rIdx + 1}-${pIdx + 1}-${stamp}`,
        competitionId: competition.id,
        round: rIdx + 1,
        roundLabel: groupName ? `${groupName} · Jornada ${rIdx + 1}` : undefined,
        groupName,
        date: iso,
        time: times[pIdx % times.length],
        stadiumId: homeClub?.stadiumId || 'std-zimpeto',
        homeClubId: p.home,
        awayClubId: p.away,
        homeScore: 0,
        awayScore: 0,
        status: 'agendado',
        validated: false,
        refereeId: refereeIds.length ? refereeIds[(rIdx + pIdx) % refereeIds.length] : undefined,
        broadcast: broadcasts[pIdx % broadcasts.length],
        events: [],
      });
    });
  });

  return generated;
}

export function generateRoundRobinSchedule(
  competition: Competition,
  clubs: Club[],
  startDateStr: string,
  refereeIds: string[]
): Match[] {
  const clubMap = new Map(clubs.map((c) => [c.id, c]));
  const enrolledSet = new Set(competition.clubIds);

  if (competition.groups && competition.groups.length > 0) {
    const groupedMatches: Match[] = [];
    const seenAcrossGroups = new Set<string>();
    for (const grp of competition.groups) {
      const validGroupIds = grp.clubIds.filter((cid) => {
        if (!enrolledSet.has(cid) || seenAcrossGroups.has(cid)) return false;
        seenAcrossGroups.add(cid);
        return true;
      });
      groupedMatches.push(
        ...buildSingleGroupRoundRobin(
          competition,
          validGroupIds,
          clubMap,
          startDateStr,
          refereeIds,
          grp.name
        )
      );
    }
    return groupedMatches;
  }

  return buildSingleGroupRoundRobin(
    competition,
    competition.clubIds,
    clubMap,
    startDateStr,
    refereeIds
  );
}

export function formatDatePt(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const d = parseInt(parts[2], 10);
  const m = parseInt(parts[1], 10) - 1;
  return `${d} ${months[m] || parts[1]} ${parts[0]}`;
}

export function formatShortDatePt(isoDate: string): string {
  if (!isoDate) return '';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const months = [
    'Jan',
    'Fev',
    'Mar',
    'Abr',
    'Mai',
    'Jun',
    'Jul',
    'Ago',
    'Set',
    'Out',
    'Nov',
    'Dez',
  ];
  const d = parseInt(parts[2], 10);
  const m = parseInt(parts[1], 10) - 1;
  return `${d} ${months[m] || parts[1]}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val ?? '');
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export interface LiveClockSnapshot {
  elapsedSeconds: number;
  minute: number;
  regulationMinute: number;
  extraActive: number;
  extraMinutesConfigured: number;
  mmss: string;
  badgeText: string;
  isPaused: boolean;
  maxMinute: number;
}

export function getLiveMatchClock(match: Match, nowMs: number = Date.now()): LiveClockSnapshot {
  const extraConfigured = Math.max(0, Math.round(match.extraTimeMinutes ?? 0));
  const maxMinute = 90 + extraConfigured;
  const isPaused = Boolean(match.livePausedAt);

  let elapsedSeconds = 0;
  if (match.status === 'em_direto') {
    if (typeof match.liveStartedAt === 'number') {
      const refNow = match.livePausedAt ?? nowMs;
      elapsedSeconds = Math.max(0, Math.floor((refNow - match.liveStartedAt) / 1000));
    } else {
      elapsedSeconds = Math.max(0, ((match.minute ?? 1) - 1) * 60);
    }
  } else if (match.status === 'terminado') {
    elapsedSeconds = Math.max(0, (match.minute ?? maxMinute) * 60);
  }

  const computedMinute = Math.min(maxMinute, Math.max(1, Math.floor(elapsedSeconds / 60) + 1));
  const minute =
    match.status === 'em_direto' && typeof match.liveStartedAt === 'number'
      ? computedMinute
      : Math.max(1, match.minute ?? computedMinute);

  const displaySeconds =
    match.status === 'em_direto' && typeof match.liveStartedAt === 'number'
      ? Math.min(maxMinute * 60, elapsedSeconds)
      : Math.max(0, (minute - 1) * 60);

  const minsPart = Math.floor(displaySeconds / 60);
  const secsPart = displaySeconds % 60;
  const mmss = `${String(minsPart).padStart(2, '0')}:${String(secsPart).padStart(2, '0')}`;

  const extraActive = minute > 90 ? minute - 90 : 0;
  const regulationMinute = Math.min(90, minute);
  const badgeText =
    minute > 90
      ? `90+${extraActive}'`
      : extraConfigured > 0
      ? `${minute}' (+${extraConfigured}')`
      : `${minute}'`;

  return {
    elapsedSeconds: displaySeconds,
    minute,
    regulationMinute,
    extraActive,
    extraMinutesConfigured: extraConfigured,
    mmss,
    badgeText,
    isPaused,
    maxMinute,
  };
}

export function isCompetitionArchived(comp: Competition | undefined): boolean {
  return Boolean(comp?.archived);
}

export function performJanFirstSeasonRollover(
  state: MocambolaState,
  targetYear: number
): MocambolaState {
  const previousYear = state.activeSeasonYear ?? new Date().getFullYear();
  if (targetYear <= previousYear) return state;

  const rolloverDate = `${targetYear}-01-01`;
  const nextSeason = getCurrentSeason(targetYear);
  const currentNational = state.competitions.find(
    (c) => !c.archived && c.category === 'nacional'
  );
  const closingSeason = currentNational?.season || getCurrentSeason(previousYear);

  // 1. Archive closing season player stats for historical consultation
  const playerSnapshot: PlayerSeasonArchive = {
    season: closingSeason,
    archivedAt: rolloverDate,
    players: state.players.map((p) => ({
      playerId: p.id,
      name: p.name,
      number: p.number,
      position: p.position,
      clubId: p.clubId,
      goals: p.goals,
      assists: p.assists,
      shots: p.shots,
      passes: p.passes,
      minutes: p.minutes,
      saves: p.saves,
      yellowCards: p.yellowCards,
      redCards: p.redCards,
    })),
  };

  // 2. Compute relegated vs staying teams on the closing national league
  let stayingClubIds = currentNational ? [...currentNational.clubIds] : [];
  let relegatedClubIds: string[] = [];
  if (currentNational && currentNational.clubIds.length > 0) {
    const standings = computeStandings(currentNational, state.matches, state.clubs);
    const relCount = Math.max(0, Math.min(currentNational.relegationSlots || 0, standings.length));
    if (relCount > 0 && standings.length > relCount) {
      relegatedClubIds = standings.slice(-relCount).map((r) => r.clubId);
      const relSet = new Set(relegatedClubIds);
      stayingClubIds = currentNational.clubIds.filter((id) => !relSet.has(id));
    }
  }

  // 3. Archive all non-archived competitions from the closing season (read-only consultation)
  const archivedCompetitions: Competition[] = state.competitions.map((c) =>
    c.archived
      ? c
      : {
          ...c,
          archived: true,
          awaitingTeamsUpdate: false,
          status: 'concluida',
          archivedAt: rolloverDate,
        }
  );

  // 4. Prepare new season competitions across all categories
  const preparedCompetitions: Competition[] = [];
  for (const comp of state.competitions) {
    if (comp.archived) continue;
    const isTopNational =
      (!comp.sport || comp.sport === 'futebol') &&
      comp.category === 'nacional' &&
      comp.divisionTier === 'i_divisao';
    const nextCompId = comp.id.includes(`-${previousYear}`)
      ? comp.id.replace(`-${previousYear}`, `-${targetYear}`)
      : `${comp.id}-${targetYear}`;
    const baseName = comp.name.replace(new RegExp(`\\s*\\(?${closingSeason.replace('/', '\\/')}\\)?`, 'g'), '').trim();
    preparedCompetitions.push({
      ...comp,
      id: nextCompId,
      name: `${baseName} ${nextSeason}`,
      season: nextSeason,
      status: 'planeada',
      archived: false,
      awaitingTeamsUpdate: true,
      archivedAt: undefined,
      clubIds: isTopNational ? stayingClubIds : comp.clubIds,
      relegatedClubIds: isTopNational ? relegatedClubIds : [],
      promotedClubIds: [],
      currentRound: 0,
      regulations: isTopNational
        ? `Nova época ${nextSeason} preparada automaticamente no modo padrão a 1 de Janeiro. Todos os dados da época ${closingSeason} permanecem disponíveis para consulta. Aguardando atualização da entrada de novas equipas pelos organizadores.`
        : comp.regulations,
    });
  }

  // Avoid duplicate IDs if rollover runs cleanly
  const preparedIds = new Set(preparedCompetitions.map((c) => c.id));
  const nextCompetitions = [
    ...preparedCompetitions,
    ...archivedCompetitions.filter((c) => !preparedIds.has(c.id)),
  ];

  // 5. Reset live season counters for players while keeping historical archive intact
  const resetPlayers = state.players.map((p) => ({
    ...p,
    goals: 0,
    assists: 0,
    shots: 0,
    passes: 0,
    minutes: 0,
    saves: 0,
    yellowCards: 0,
    redCards: 0,
  }));

  const rolloverNotif = {
    id: uid('notif'),
    type: 'competicao' as const,
    title: `1 de Janeiro · Nova Época ${nextSeason} Preparada`,
    message: `Dados da época ${closingSeason} arquivados para consulta. Sistema em modo padrão aguardando que os organizadores atualizem a entrada de novas equipas no MOÇAMBOLA ${nextSeason}.`,
    createdAt: new Date().toISOString(),
    competitionId: preparedCompetitions[0]?.id,
    priority: 'alta' as const,
    readByUserIds: [],
  };

  const existingArchives = (state.playerSeasonArchives || []).filter(
    (a) => a.season !== closingSeason
  );

  return {
    ...state,
    competitions: nextCompetitions,
    players: resetPlayers,
    activeSeasonYear: targetYear,
    lastRolloverDate: rolloverDate,
    archivedSeasons: Array.from(new Set([closingSeason, ...(state.archivedSeasons || [])])),
    playerSeasonArchives: [playerSnapshot, ...existingArchives],
    notifications: [rolloverNotif, ...(state.notifications || [])].slice(0, 120),
  };
}

export function isInternationalCompetition(
  comp?: Pick<Competition, 'category' | 'entityId' | 'province'> | null
): boolean {
  if (!comp) return false;
  return (
    comp.category === 'africano' ||
    comp.entityId === 'ent-caf' ||
    comp.province === 'Continental'
  );
}

export function isInternationalClub(
  club?: Pick<Club, 'id' | 'entityId' | 'country'> | null
): boolean {
  if (!club) return false;
  return (
    club.id.startsWith('caf-') ||
    club.entityId === 'ent-caf' ||
    Boolean(club.country && club.country !== 'Moçambique')
  );
}

export function isInternationalMatch(
  match: Pick<Match, 'competitionId' | 'homeClubId' | 'awayClubId'>,
  getComp: (id: string) => Competition | undefined,
  getClub: (id: string) => Club | undefined
): boolean {
  if (isInternationalCompetition(getComp(match.competitionId))) return true;
  if (isInternationalClub(getClub(match.homeClubId))) return true;
  if (isInternationalClub(getClub(match.awayClubId))) return true;
  return false;
}

export function getCompetitionLeagueScope(comp: Competition): LeagueLevel {
  if (comp.leagueScope) return comp.leagueScope;
  if (comp.category === 'escolar' || comp.schoolId) return 'escolar';
  if (comp.category === 'distrital' || comp.category === 'amador') return 'distrital';
  if (comp.category === 'provincial' || (comp.category === 'formacao' && comp.province !== 'Nacional')) {
    return 'provincial';
  }
  return 'nacional';
}

export function getClubLeagueScope(club: Club, competitions?: Competition[]): LeagueLevel {
  if (club.leagueScope) return club.leagueScope;
  if (club.isSchoolTeam || club.schoolId) return 'escolar';
  if (club.entityId === 'ent-escolar') return 'escolar';
  if (club.entityId.startsWith('ent-adf-')) return 'distrital';
  if (club.entityId.startsWith('ent-apf-')) return 'provincial';
  if (competitions && competitions.length > 0) {
    const compWithClub = competitions.find((c) => c.clubIds.includes(club.id));
    if (compWithClub) {
      return getCompetitionLeagueScope(compWithClub);
    }
  }
  return 'nacional';
}

export function getLeagueLabel(league: LeagueLevel): string {
  return LEAGUE_LEVELS.find((l) => l.id === league)?.label || 'Liga Nacional';
}

export function getLeagueMeta(league: LeagueLevel) {
  return LEAGUE_LEVELS.find((l) => l.id === league) || LEAGUE_LEVELS[0];
}

export function getUserAllowedLeagues(user: UserAccount): LeagueLevel[] {
  if (user.allowedLeagues && user.allowedLeagues.length > 0) {
    return user.allowedLeagues;
  }
  if (user.role === 'Administrador Global') {
    return ['nacional', 'provincial', 'distrital', 'escolar'];
  }
  if (user.entityId === 'ent-escolar' || user.schoolId) {
    return ['escolar'];
  }
  if (user.entityId?.startsWith('ent-adf-') || user.district) {
    return ['distrital'];
  }
  if (user.entityId?.startsWith('ent-apf-')) {
    return ['provincial'];
  }
  if (user.role === 'Administrador da Entidade Organizadora' || user.role === 'Gestor de Competição') {
    return ['nacional', 'provincial', 'distrital', 'escolar'];
  }
  return ['nacional'];
}

export function canUserAccessLeague(user: UserAccount, league: LeagueLevel): boolean {
  return getUserAllowedLeagues(user).includes(league);
}

export function resolveOriginInfo(params: {
  competitionId?: string;
  clubId?: string;
  leagueScope?: LeagueLevel;
  province?: string;
  district?: string;
  schoolId?: string;
  competitions: Competition[];
  clubs: Club[];
  schools?: School[];
}): {
  league: LeagueLevel;
  leagueLabel: string;
  badgeClass: string;
  province?: string;
  district?: string;
  schoolName?: string;
  originText: string;
} {
  const comp = params.competitionId
    ? params.competitions.find((c) => c.id === params.competitionId)
    : undefined;
  const club = params.clubId
    ? params.clubs.find((c) => c.id === params.clubId)
    : undefined;

  const league: LeagueLevel =
    params.leagueScope ||
    (comp ? getCompetitionLeagueScope(comp) : undefined) ||
    (club ? getClubLeagueScope(club, params.competitions) : undefined) ||
    'nacional';

  const province =
    params.province ||
    (comp?.province && comp.province !== 'Nacional' ? comp.province : undefined) ||
    club?.province;
  const district = params.district || comp?.district || club?.district;
  const schoolId = params.schoolId || comp?.schoolId || club?.schoolId;
  const schoolName =
    schoolId && params.schools
      ? params.schools.find((s) => s.id === schoolId)?.name
      : undefined;

  const meta = getLeagueMeta(league);
  const parts: string[] = [meta.label];
  if (province && province !== 'Nacional') parts.push(province);
  if (district) parts.push(district);
  if (schoolName) parts.push(schoolName);

  return {
    league,
    leagueLabel: meta.label,
    badgeClass: meta.badgeClass,
    province,
    district,
    schoolName,
    originText: parts.join(' · '),
  };
}


