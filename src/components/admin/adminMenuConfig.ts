import React from 'react';
import {
  ArrowLeftRight,
  BarChart3,
  Building2,
  CalendarDays,
  CreditCard,
  Crown,
  Database,
  FileBarChart2,
  Film,
  Flag,
  Gavel,
  GitBranch,
  Globe,
  GraduationCap,
  Headphones,
  Layers,
  LayoutDashboard,
  ListOrdered,
  Newspaper,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  Trophy,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
  Wrench,
} from 'lucide-react';
import { AdminModuleId, UserRole } from '../../types';
import { canAccessModule, isSystemOwnerRole } from '../../utils/football';

export interface AdminNavigationTarget {
  moduleId: AdminModuleId;
  subTab?: string;
  itemKey?: string;
}

export interface MenuSubItem {
  key: string;
  label: string;
  moduleId: AdminModuleId;
  subTab?: string;
  action?: 'exit';
  allowedRoles?: UserRole[];
}

export interface MenuGroupDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  items: MenuSubItem[];
  allowedRoles?: UserRole[];
}

export const OWNER_MENU_GROUPS: MenuGroupDef[] = [
  {
    id: 'admin_plataforma',
    label: 'Administração da Plataforma',
    icon: Settings,
    items: [
      { key: 'plat-general', label: 'Configurações Gerais', moduleId: 'platform_config', subTab: 'general' },
      { key: 'plat-visual', label: 'Identidade Visual', moduleId: 'platform_config', subTab: 'visual' },
      { key: 'plat-modules', label: 'Gestão de Módulos', moduleId: 'platform_config', subTab: 'modules' },
      { key: 'plat-params', label: 'Parâmetros Globais', moduleId: 'platform_config', subTab: 'params' },
      { key: 'plat-langs', label: 'Idiomas e Localização', moduleId: 'platform_config', subTab: 'langs' },
      { key: 'plat-apis', label: 'Integrações e APIs', moduleId: 'platform_config', subTab: 'apis' },
      { key: 'plat-fifa', label: 'Integração FIFA Connect', moduleId: 'fifa_connect' },
    ],
  },
  {
    id: 'instituicoes',
    label: 'Gestão de Instituições',
    icon: Building2,
    items: [
      { key: 'inst-all', label: 'Instituições registadas', moduleId: 'platform_institutions', subTab: 'all' },
      { key: 'inst-prov', label: 'Associações de Futebol', moduleId: 'platform_institutions', subTab: 'provincial' },
      { key: 'inst-nat', label: 'Federações e Entidades', moduleId: 'platform_institutions', subTab: 'national' },
      { key: 'inst-clubs', label: 'Gestão de Clubes e Equipas', moduleId: 'clubs' },
      { key: 'inst-enrollments', label: 'Inscrições nas Competições', moduleId: 'platform_institutions', subTab: 'enrollments' },
      { key: 'inst-history', label: 'Histórico dos Clubes', moduleId: 'platform_institutions', subTab: 'history' },
    ],
  },
  {
    id: 'utilizadores_seguranca',
    label: 'Utilizadores e Segurança',
    icon: ShieldCheck,
    items: [
      { key: 'sec-admins', label: 'Administradores da Plataforma', moduleId: 'platform_security', subTab: 'users' },
      { key: 'sec-inst', label: 'Administradores Institucionais', moduleId: 'platform_security', subTab: 'users' },
      { key: 'sec-accounts', label: 'Contas e Perfis Globais', moduleId: 'platform_security', subTab: 'users' },
      { key: 'sec-policies', label: 'Políticas de Segurança', moduleId: 'platform_security', subTab: 'policies' },
      { key: 'sec-sessions', label: 'Sessões Activas', moduleId: 'platform_security', subTab: 'sessions' },
      { key: 'sec-audit', label: 'Auditoria do Sistema', moduleId: 'platform_security', subTab: 'audit' },
    ],
  },
  {
    id: 'subscricoes',
    label: 'Subscrições e Licenciamento',
    icon: CreditCard,
    items: [
      { key: 'sub-plans', label: 'Planos de Subscrição', moduleId: 'platform_subscriptions', subTab: 'plans' },
      { key: 'sub-licenses', label: 'Licenças Institucionais', moduleId: 'platform_subscriptions', subTab: 'licenses' },
      { key: 'sub-billing', label: 'Facturação e Pagamentos', moduleId: 'platform_subscriptions', subTab: 'billing' },
    ],
  },
  {
    id: 'infraestrutura',
    label: 'Infra-estrutura e Dados',
    icon: Database,
    items: [
      { key: 'inf-monitor', label: 'Monitorização & Base de Dados', moduleId: 'platform_infra', subTab: 'monitor' },
      { key: 'inf-backup', label: 'Cópias de Segurança e Restauro', moduleId: 'platform_infra', subTab: 'backup' },
    ],
  },
  {
    id: 'manutencao',
    label: 'Manutenção e Actualizações',
    icon: Wrench,
    items: [
      { key: 'mnt-updates', label: 'Actualizações & Versões', moduleId: 'platform_maintenance' },
      { key: 'mnt-diag', label: 'Manutenção & Diagnósticos', moduleId: 'platform_maintenance' },
    ],
  },
  {
    id: 'relatorios_plataforma',
    label: 'Relatórios da Plataforma',
    icon: FileBarChart2,
    items: [
      { key: 'rep-usage', label: 'Relatórios de Utilização & Acessos', moduleId: 'platform_reports' },
      { key: 'rep-subs', label: 'Relatórios de Subscrições', moduleId: 'platform_reports' },
    ],
  },
  {
    id: 'suporte',
    label: 'Suporte Técnico',
    icon: Headphones,
    items: [
      { key: 'sup-tickets', label: 'Pedidos de Suporte', moduleId: 'platform_support' },
      { key: 'sup-incidents', label: 'Incidentes Reportados', moduleId: 'platform_support' },
    ],
  },
  {
    id: 'conta_proprietario',
    label: 'Conta do Proprietário',
    icon: Crown,
    items: [
      { key: 'own-profile', label: 'Meu Perfil & Segurança', moduleId: 'owner_account' },
      { key: 'own-exit', label: 'Terminar Sessão', moduleId: 'owner_account', action: 'exit' },
    ],
  },
];

export const FEDERATION_MENU_GROUPS: MenuGroupDef[] = [
  {
    id: 'competicoes',
    label: 'Gestão de Competições',
    icon: Trophy,
    items: [
      { key: 'fed-leagues', label: 'Competições e Ligas', moduleId: 'competitions' },
      { key: 'fed-calendar', label: 'Calendário Desportivo', moduleId: 'calendar' },
      { key: 'fed-matches', label: 'Jogos, Resultados & Homologação', moduleId: 'matches' },
      { key: 'fed-standings', label: 'Classificações', moduleId: 'standings' },
      { key: 'fed-access', label: 'Acesso ao Moçambola', moduleId: 'access_pathway' },
      { key: 'fed-stats', label: 'Estatísticas', moduleId: 'stats' },
    ],
  },
  {
    id: 'clubes',
    label: 'Gestão de Clubes',
    icon: Shield,
    items: [
      { key: 'fed-clubs', label: 'Clubes Registados & Plantéis', moduleId: 'clubs' },
    ],
  },
  {
    id: 'jogos_escolares',
    label: 'Jogos Escolares',
    icon: GraduationCap,
    items: [
      { key: 'fed-schools', label: 'Escolas, Equipas e Atletas', moduleId: 'schools' },
    ],
  },
  {
    id: 'jogadores',
    label: 'Gestão de Jogadores',
    icon: UsersRound,
    items: [
      { key: 'fed-players', label: 'Jogadores Registados & Fichas', moduleId: 'players' },
      { key: 'fed-transfers', label: 'Transferências e Empréstimos', moduleId: 'transfers' },
    ],
  },
  {
    id: 'treinadores',
    label: 'Treinadores e Equipas Técnicas',
    icon: UserCog,
    items: [
      { key: 'fed-coaches', label: 'Treinadores e Equipas Técnicas', moduleId: 'coaches' },
    ],
  },
  {
    id: 'arbitragem',
    label: 'Arbitragem e Delegados',
    icon: Flag,
    items: [
      { key: 'fed-referees', label: 'Árbitros, Nomeações e Escalas', moduleId: 'referees' },
      { key: 'fed-delegates', label: 'Delegados por Província e Campo', moduleId: 'delegates' },
    ],
  },
  {
    id: 'disciplina',
    label: 'Disciplina Desportiva',
    icon: Gavel,
    items: [
      { key: 'fed-discipline', label: 'Processos, Cartões e Sanções', moduleId: 'discipline' },
    ],
  },
  {
    id: 'estadios',
    label: 'Estádios e Infra-estruturas',
    icon: Globe,
    items: [
      { key: 'fed-stadiums', label: 'Estádios e Homologação', moduleId: 'stadiums' },
    ],
  },
  {
    id: 'comunicacao',
    label: 'Comunicação e Multimédia',
    icon: Newspaper,
    items: [
      { key: 'fed-news', label: 'Notícias, Entrevistas e Destaques', moduleId: 'news' },
      { key: 'fed-media', label: 'Fotografias, Vídeos e Galerias', moduleId: 'media' },
    ],
  },
  {
    id: 'internacional',
    label: 'Integração FIFA Connect',
    icon: Globe,
    allowedRoles: ['Administrador da Entidade Organizadora'],
    items: [
      { key: 'fed-fifa-connect', label: 'Integração FIFA Connect', moduleId: 'fifa_connect' },
    ],
  },
  {
    id: 'utilizadores_fed',
    label: 'Utilizadores da Federação',
    icon: Users,
    items: [
      { key: 'fed-users', label: 'Utilizadores & Perfis Autorizados', moduleId: 'users' },
    ],
  },
  {
    id: 'relatorios_fed',
    label: 'Relatórios e Estatísticas',
    icon: FileBarChart2,
    items: [
      { key: 'fed-reports', label: 'Relatórios & Exportação CSV', moduleId: 'reports' },
    ],
  },
  {
    id: 'config_inst',
    label: 'Configurações Institucionais',
    icon: Settings,
    items: [
      { key: 'fed-settings', label: 'Dados da Federação & Parâmetros', moduleId: 'federation_settings' },
    ],
  },
  {
    id: 'conta_admin',
    label: 'Conta do Administrador',
    icon: UserCheck,
    items: [
      { key: 'fed-account', label: 'Meu Perfil & Segurança', moduleId: 'federation_account' },
      { key: 'fed-exit', label: 'Terminar Sessão', moduleId: 'federation_account', action: 'exit' },
    ],
  },
];

export const MODULE_ICON_SMALL: Record<AdminModuleId, React.ComponentType<{ className?: string }>> = {
  dashboard: LayoutDashboard,
  competitions: Trophy,
  calendar: CalendarDays,
  matches: Shield,
  standings: ListOrdered,
  access_pathway: GitBranch,
  stats: BarChart3,
  clubs: Building2,
  players: UsersRound,
  coaches: UserCog,
  transfers: ArrowLeftRight,
  stadiums: Globe,
  referees: Flag,
  delegates: ShieldCheck,
  discipline: Gavel,
  news: Newspaper,
  media: Film,
  schools: GraduationCap,
  school_teams: GraduationCap,
  league_switch: Layers,
  fifa_connect: Globe,
  reports: FileBarChart2,
  users: Users,
  federation_settings: Settings,
  federation_account: UserCheck,
  platform_config: Settings,
  platform_institutions: Building2,
  platform_security: ShieldCheck,
  platform_subscriptions: CreditCard,
  platform_infra: Database,
  platform_maintenance: RefreshCw,
  platform_reports: FileBarChart2,
  platform_support: Headphones,
  owner_account: UserCheck,
};

export function getCombinedOwnerGroups(): MenuGroupDef[] {
  return [...OWNER_MENU_GROUPS];
}

function localizeMenuItem(item: MenuSubItem, t?: (key: string) => string): MenuSubItem {
  if (!t) return item;
  const translated = t(`menu.item.${item.key}`);
  return translated && translated !== `menu.item.${item.key}`
    ? { ...item, label: translated }
    : item;
}

function customizeGroupForRole(
  grp: MenuGroupDef,
  role: UserRole,
  t?: (key: string) => string
): MenuGroupDef {
  const tr = (key: string, fallback: string) => {
    if (!t) return fallback;
    const val = t(key);
    return val && val !== key ? val : fallback;
  };

  const baseGrp: MenuGroupDef = {
    ...grp,
    label: tr(`menu.grp.${grp.id}`, grp.label),
    items: grp.items.map((item) => localizeMenuItem(item, t)),
  };

  if (role === 'Administrador do Clube') {
    if (grp.id === 'clubes') {
      return {
        ...baseGrp,
        label: tr('menu.grp.my_club', 'Meu Clube'),
        items: baseGrp.items.map((i) => ({
          ...i,
          label: tr('menu.item.role.club_data', 'Dados & Identidade do Clube'),
        })),
      };
    }
    if (grp.id === 'jogadores') {
      return {
        ...baseGrp,
        items: baseGrp.items.map((i) =>
          i.moduleId === 'players'
            ? { ...i, label: tr('menu.item.role.club_players', 'Jogadores do Clube') }
            : { ...i, label: tr('menu.item.role.club_transfers', 'Transferências do Clube') }
        ),
      };
    }
    if (grp.id === 'utilizadores_fed') {
      return {
        ...baseGrp,
        label: tr('menu.grp.club_users', 'Utilizadores do Clube'),
        items: baseGrp.items.map((i) => ({
          ...i,
          label: tr('menu.item.role.club_staff', 'Equipa & Perfis do Clube'),
        })),
      };
    }
    if (grp.id === 'comunicacao') {
      return {
        ...baseGrp,
        label: tr('menu.grp.club_comms', 'Comunicação do Clube'),
      };
    }
  }

  if (role === 'Treinador') {
    if (grp.id === 'jogadores') {
      return {
        ...baseGrp,
        label: tr('menu.grp.squad_mgmt', 'Gestão do Plantel'),
        items: baseGrp.items.map((i) => ({
          ...i,
          label: tr('menu.item.role.coach_squad', 'Plantel & Ficha Técnica'),
        })),
      };
    }
    if (grp.id === 'competicoes') {
      return {
        ...baseGrp,
        label: tr('menu.grp.sports_calendar', 'Calendário Desportivo'),
        items: baseGrp.items.map((i) => ({
          ...i,
          label: tr('menu.item.role.coach_cal', 'Calendário dos Jogos'),
        })),
      };
    }
  }

  if (role === 'Árbitro') {
    if (grp.id === 'arbitragem') {
      return {
        ...baseGrp,
        items: baseGrp.items.map((i) => ({
          ...i,
          label: tr('menu.item.role.ref_assignments', 'Minhas Escalas & Nomeações'),
        })),
      };
    }
    if (grp.id === 'competicoes') {
      return {
        ...baseGrp,
        label: tr('menu.grp.calendar_matches', 'Calendário & Jogos'),
        items: baseGrp.items.map((i) =>
          i.moduleId === 'matches'
            ? { ...i, label: tr('menu.item.role.ref_matches', 'Jogos & Fichas Oficiais') }
            : i
        ),
      };
    }
  }

  if (role === 'Delegado de Jogo' && grp.id === 'competicoes') {
    return {
      ...baseGrp,
      label: tr('menu.grp.assigned_matches_grp', 'Jogos Sob Responsabilidade'),
      items: baseGrp.items.map((i) => ({
        ...i,
        label: tr('menu.item.role.del_matches', 'Meus Jogos Designados (Tempo Real)'),
      })),
    };
  }

  if (role === 'Gestor de Multimédia' && grp.id === 'comunicacao') {
    return {
      ...baseGrp,
      label: tr('menu.grp.media_galleries', 'Multimédia e Galerias'),
    };
  }

  if (
    (role === 'Editor do Clube' || role === 'Jornalista' || role === 'Jornalista ou Editor') &&
    grp.id === 'comunicacao'
  ) {
    return {
      ...baseGrp,
      label: tr('menu.grp.comms_editorial', 'Comunicação e Editorial'),
    };
  }

  return baseGrp;
}

export function getVisibleAdminGroups(
  role: UserRole,
  t?: (key: string) => string,
  customPermissions?: AdminModuleId[],
  rolePermissionsOverride?: Partial<Record<UserRole, AdminModuleId[]>>
): MenuGroupDef[] {
  if (isSystemOwnerRole(role)) {
    return getCombinedOwnerGroups()
      .map((grp) => ({
        ...grp,
        label: t ? t(`menu.grp.${grp.id}`) : grp.label,
        items: grp.items
          .filter((item) =>
            canAccessModule(role, item.moduleId, customPermissions, rolePermissionsOverride)
          )
          .map((item) => localizeMenuItem(item, t)),
      }))
      .filter((grp) => grp.items.length > 0);
  }
  const hasCustom = Array.isArray(customPermissions);
  return FEDERATION_MENU_GROUPS.filter((grp) => {
    if (hasCustom) return true;
    return !grp.allowedRoles || grp.allowedRoles.includes(role);
  })
    .map((grp) => {
      const scoped = {
        ...grp,
        items: grp.items.filter(
          (item) =>
            canAccessModule(role, item.moduleId, customPermissions, rolePermissionsOverride) &&
            (hasCustom || !item.allowedRoles || item.allowedRoles.includes(role))
        ),
      };
      return customizeGroupForRole(scoped, role, t);
    })
    .filter((grp) => grp.items.length > 0);
}

export function findGroupForModule(groups: MenuGroupDef[], moduleId: AdminModuleId): string | null {
  for (const grp of groups) {
    if (grp.items.some((item) => item.moduleId === moduleId)) {
      return grp.id;
    }
  }
  return groups[0]?.id ?? null;
}
