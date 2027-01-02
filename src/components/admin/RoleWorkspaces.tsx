import React from 'react';
import {
  Building2,
  Clock,
  Edit3,
  Eye,
  Film,
  Flag,
  Gavel,
  Globe,
  ListOrdered,
  Newspaper,
  Send,
  Shield,
  ShieldCheck,
  Trophy,
  UserCog,
  UserPlus,
  Users,
} from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId, UserRole } from '../../types';
import { ALL_ROLES, CORE_WORKSPACE_ROLES, getLeagueMeta, isInternationalMatch } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';

const ROLE_DESC_KEY: Partial<Record<UserRole, string>> = {
  'Administrador Global': 'workspace.roleAdminGlobalDesc',
  'Administrador do Clube': 'workspace.roleClubAdminDesc',
  'Editor do Clube': 'workspace.roleClubEditorDesc',
  Jornalista: 'workspace.roleJournalistDesc',
  'Gestor de Multimédia': 'workspace.roleMediaManagerDesc',
  'Delegado de Jogo': 'workspace.roleDelegateDesc',
  Visitante: 'workspace.roleVisitorDesc',
  'Administrador da Entidade Organizadora': 'workspace.roleEntityAdminDesc',
  'Gestor de Competição': 'workspace.roleCompManagerDesc',
  Treinador: 'workspace.roleCoachDesc',
  Árbitro: 'workspace.roleRefereeDesc',
  'Jornalista ou Editor': 'workspace.roleJournoEditorDesc',
  Adepto: 'workspace.roleFanDesc',
};

const ROLE_ACCENT: Partial<Record<UserRole, { bg: string; border: string; iconBg: string; icon: React.ComponentType<{ className?: string }> }>> = {
  'Administrador Global': { bg: 'bg-[#0B0E14] text-white', border: 'border-[#0B0E14]', iconBg: 'bg-[#FF4B44]', icon: ShieldCheck },
  'Administrador do Clube': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-emerald-700 text-white', icon: Building2 },
  'Editor do Clube': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-sky-700 text-white', icon: Edit3 },
  Jornalista: { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-amber-600 text-white', icon: Send },
  'Gestor de Multimédia': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-indigo-700 text-white', icon: Film },
  'Delegado de Jogo': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-[#FF4B44] text-white', icon: Shield },
  Visitante: { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-slate-600 text-white', icon: Eye },
  'Administrador da Entidade Organizadora': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-emerald-800 text-white', icon: Trophy },
  'Gestor de Competição': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-teal-700 text-white', icon: ListOrdered },
  Treinador: { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-cyan-700 text-white', icon: UserCog },
  Árbitro: { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-yellow-600 text-white', icon: Flag },
  'Jornalista ou Editor': { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-orange-600 text-white', icon: Newspaper },
  Adepto: { bg: 'bg-white text-[#111318]', border: 'border-[#E4E6EB]', iconBg: 'bg-slate-700 text-white', icon: Gavel },
};

export const RoleWorkspaceBanner: React.FC<{ onGo: (m: AdminModuleId) => void; onExitAdmin?: () => void }> = ({ onGo, onExitAdmin }) => {
  const { state, activeUser, getClub, getCompetition, t, tRole } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const role = activeUser.role;
  const userClub = activeUser.clubId ? getClub(activeUser.clubId) : undefined;
  const style = ROLE_ACCENT[role] || {
    bg: 'bg-white text-[#111318]',
    border: 'border-[#E4E6EB]',
    iconBg: 'bg-[#111318] text-white',
    icon: Shield,
  };
  const Icon = style.icon;
  const descKey = ROLE_DESC_KEY[role];
  const isDark = role === 'Administrador Global';

  const pendingNewsCount = scoped.news.filter((n) => n.status === 'pendente').length;
  const pendingMediaCount = scoped.media.filter((m) => m.status === 'pendente').length;
  const myClubNewsCount = userClub
    ? state.news.filter((n) => n.clubId === userClub.id || n.title.toLowerCase().includes(userClub.shortName.toLowerCase())).length
    : 0;
  const myClubMediaCount = userClub
    ? state.media.filter((m) => m.clubId === userClub.id).length
    : 0;
  const myClubUsersCount = userClub
    ? state.users.filter((u) => u.clubId === userClub.id).length
    : 0;
  const myNewsDrafts = scoped.news.filter(
    (n) => n.submittedBy === activeUser.id && n.status === 'rascunho'
  ).length;
  const myNewsPending = scoped.news.filter(
    (n) => n.submittedBy === activeUser.id && n.status === 'pendente'
  ).length;
  const myNewsPublished = scoped.news.filter(
    (n) => n.submittedBy === activeUser.id && (!n.status || n.status === 'publicado')
  ).length;
  const photoCount = scoped.media.filter((m) => m.type === 'foto').length;
  const videoCount = scoped.media.filter((m) => m.type === 'video').length;
  const highlightCount = scoped.media.filter((m) => m.type === 'destaque').length;
  const delegateAssignedCount = scoped.matches.filter(
    (m) =>
      !isInternationalMatch(m, getCompetition, getClub) &&
      (m.delegateId === activeUser.id ||
        m.delegateName?.toLowerCase().trim() === activeUser.name.toLowerCase().trim())
  ).length;

  const actions: { label: string; module: AdminModuleId; icon: React.ComponentType<{ className?: string }>; primary?: boolean; badge?: number }[] = (() => {
    switch (role) {
      case 'Administrador Global':
        return [
          { label: t('workspace.openUsers'), module: 'platform_security', icon: UserPlus, primary: true },
          { label: t('menu.grp.instituicoes'), module: 'platform_institutions', icon: Building2 },
          { label: t('menu.grp.admin_plataforma'), module: 'platform_config', icon: Shield },
          { label: t('menu.grp.infraestrutura'), module: 'platform_infra', icon: ShieldCheck },
        ];
      case 'Administrador do Clube':
        return [
          { label: t('workspace.openClub'), module: 'clubs', icon: Building2, primary: true },
          { label: t('workspace.openUsers'), module: 'users', icon: Users, badge: myClubUsersCount },
          { label: t('workspace.openNews'), module: 'news', icon: Newspaper, badge: pendingNewsCount > 0 ? pendingNewsCount : undefined },
          { label: t('workspace.openMedia'), module: 'media', icon: Film },
        ];
      case 'Editor do Clube':
        return [
          { label: t('workspace.openNews'), module: 'news', icon: Newspaper, primary: true },
          { label: t('workspace.openMedia'), module: 'media', icon: Film },
        ];
      case 'Jornalista':
        return [
          { label: t('editorial.submitApproval'), module: 'news', icon: Send, primary: true },
          { label: t('workspace.openMedia'), module: 'media', icon: Film },
        ];
      case 'Gestor de Multimédia':
        return [
          { label: t('workspace.openMedia'), module: 'media', icon: Film, primary: true },
        ];
      case 'Delegado de Jogo':
        return [
          { label: t('workspace.openMyMatches'), module: 'matches', icon: Shield, primary: true, badge: delegateAssignedCount },
          { label: 'Delegados por Província', module: 'delegates', icon: ShieldCheck },
          { label: t('admin.stadiumsTitle'), module: 'stadiums', icon: Globe },
          { label: t('admin.disciplineTitle'), module: 'discipline', icon: Gavel },
        ];
      case 'Visitante':
      case 'Adepto':
        return [];
      case 'Administrador da Entidade Organizadora':
        return [
          { label: t('nav.competitions'), module: 'competitions', icon: Trophy, primary: true },
          { label: 'Delegados FMF', module: 'delegates', icon: ShieldCheck },
          { label: t('workspace.openNews'), module: 'news', icon: Newspaper, badge: pendingNewsCount },
          { label: t('admin.manageMatches'), module: 'matches', icon: Shield },
        ];
      case 'Gestor de Competição':
        return [
          { label: t('nav.calendar'), module: 'calendar', icon: Clock, primary: true },
          { label: t('admin.manageMatches'), module: 'matches', icon: Shield },
          { label: 'Delegados FMF', module: 'delegates', icon: ShieldCheck },
          { label: t('nav.standings'), module: 'standings', icon: ListOrdered },
        ];
      case 'Treinador':
        return [
          { label: t('nav.players'), module: 'players', icon: Users, primary: true },
          { label: t('nav.calendar'), module: 'calendar', icon: Clock },
        ];
      case 'Árbitro':
        return [
          { label: t('admin.refereesTitle'), module: 'referees', icon: Flag, primary: true },
          { label: t('admin.manageMatches'), module: 'matches', icon: Shield },
          { label: t('nav.calendar'), module: 'calendar', icon: Clock },
        ];
      case 'Jornalista ou Editor':
        return [
          { label: t('workspace.openNews'), module: 'news', icon: Newspaper, primary: true },
          { label: t('workspace.openMedia'), module: 'media', icon: Film },
        ];
      default:
        return [];
    }
  })();

  const stats: { label: string; value: number | string }[] = (() => {
    switch (role) {
      case 'Administrador Global':
        return [
          { label: t('admin.usersTab'), value: state.users.length },
          { label: t('admin.entitiesTab'), value: state.entities.length },
          { label: t('about.statUsers'), value: state.users.filter((u) => u.status === 'ativo').length },
          { label: t('plat.sec.tabAudit'), value: state.auditLogs?.length || 0 },
        ];
      case 'Administrador do Clube':
        return [
          { label: t('users.clubUsersTitle'), value: myClubUsersCount },
          { label: t('nav.news'), value: myClubNewsCount },
          { label: t('nav.media'), value: myClubMediaCount },
          { label: t('editorial.pending'), value: pendingNewsCount + pendingMediaCount },
        ];
      case 'Editor do Clube':
        return [
          { label: t('nav.news'), value: myClubNewsCount },
          { label: t('nav.media'), value: myClubMediaCount },
          { label: t('editorial.pending'), value: state.news.filter((n) => n.status === 'pendente' && (!userClub || n.clubId === userClub.id)).length },
        ];
      case 'Jornalista':
        return [
          { label: t('editorial.draft'), value: myNewsDrafts },
          { label: t('editorial.pending'), value: myNewsPending },
          { label: t('editorial.published'), value: myNewsPublished },
        ];
      case 'Gestor de Multimédia':
        return [
          { label: t('editorial.galleries'), value: photoCount },
          { label: t('editorial.videos'), value: videoCount },
          { label: t('editorial.highlights'), value: highlightCount },
          { label: t('editorial.pending'), value: pendingMediaCount },
        ];
      case 'Delegado de Jogo':
        return [
          { label: t('workspace.openMyMatches'), value: delegateAssignedCount },
        ];
      case 'Visitante':
      case 'Adepto':
        return [
          { label: t('nav.competitions'), value: state.competitions.filter((c) => c.status === 'ativa').length },
          { label: t('nav.clubs'), value: state.clubs.length },
          { label: t('nav.news'), value: state.news.filter((n) => !n.status || n.status === 'publicado').length },
        ];
      case 'Administrador da Entidade Organizadora':
      case 'Gestor de Competição':
        return [
          { label: t('nav.competitions'), value: scoped.competitions.length },
          { label: t('nav.clubs'), value: scoped.clubs.length },
          { label: scoped.scope === 'escolar' ? 'Escolas' : t('admin.entitiesTab'), value: scoped.scope === 'escolar' ? scoped.schools.length : state.entities.length },
        ];
      case 'Treinador':
        return [
          { label: t('nav.players'), value: userClub ? state.players.filter((p) => p.clubId === userClub.id).length : scoped.players.length },
          { label: t('admin.manageMatches'), value: scoped.matches.length },
        ];
      case 'Árbitro':
        return [
          { label: t('admin.manageMatches'), value: scoped.matches.length },
          { label: t('nav.calendar'), value: scoped.competitions.length },
        ];
      case 'Jornalista ou Editor':
        return [
          { label: t('editorial.published'), value: scoped.news.filter((n) => !n.status || n.status === 'publicado').length },
          { label: t('editorial.pending'), value: pendingNewsCount },
        ];
      default:
        return [];
    }
  })();

  if (!descKey) return null;

  return (
    <section className={`border rounded-[3px] p-5 ${style.bg} ${style.border}`}>
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {userClub && (role === 'Administrador do Clube' || role === 'Editor do Clube') ? (
            <ClubCrest
              clubId={userClub.id}
              logoUrl={userClub.logoUrl}
              shortName={userClub.shortName}
              primaryColor={userClub.primaryColor}
              secondaryColor={userClub.secondaryColor}
              shieldStyle={userClub.shieldStyle}
              size={68}
              className="shrink-0"
            />
          ) : (
            <div className={`w-11 h-11 rounded-[3px] flex items-center justify-center shrink-0 ${style.iconBg}`}>
              <Icon className="w-5 h-5" />
            </div>
          )}
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-[2px] ${isDark ? 'bg-white/10 text-white/90' : 'bg-[#F5F6F8] text-[#5A6270]'}`}>
                {t('workspace.title')}
              </span>
              {!isDark && (
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-[2px] ${leagueMeta.badgeClass}`}>
                  {leagueMeta.label}
                  {scoped.province ? ` · ${scoped.province}` : ''}
                  {scoped.district ? ` · ${scoped.district}` : ''}
                </span>
              )}
              {userClub && (
                <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-[2px] ${isDark ? 'bg-white/10 text-white' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}`}>
                  {t('workspace.myClubLabel')}: {userClub.name}
                </span>
              )}
            </div>
            <h2 className="font-display font-extrabold text-xl mt-1 leading-tight">
              {tRole(role)}
            </h2>
            <p className={`text-xs mt-1 max-w-2xl ${isDark ? 'text-white/75' : 'text-[#5A6270]'}`}>
              {t(descKey)}
            </p>
          </div>
        </div>

        {stats.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 tabular-nums shrink-0">
            {stats.map((st) => (
              <div
                key={st.label}
                className={`px-3.5 py-2 rounded-[3px] border text-center min-w-[82px] ${
                  isDark ? 'bg-white/5 border-white/10' : 'bg-[#F8F9FA] border-[#E4E6EB]'
                }`}
              >
                <p className={`font-display font-extrabold text-xl leading-none ${isDark ? 'text-white' : 'text-[#111318]'}`}>
                  {st.value}
                </p>
                <p className={`text-[10px] mt-1 ${isDark ? 'text-white/70' : 'text-[#5A6270]'}`}>
                  {st.label}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {actions.length > 0 && (
        <div className={`mt-4 pt-3.5 border-t flex flex-wrap items-center gap-2 ${isDark ? 'border-white/10' : 'border-[#E4E6EB]'}`}>
          <span className={`text-[11px] font-semibold mr-1 ${isDark ? 'text-white/60' : 'text-[#5A6270]'}`}>
            {t('workspace.quickActions')}:
          </span>
          {actions.map((act) => {
            const ActIcon = act.icon;
            return (
              <button
                key={`${act.module}-${act.label}`}
                type="button"
                onClick={() => onGo(act.module)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer ${
                  act.primary
                    ? 'bg-[#FF4B44] hover:bg-[#E0352E] text-white'
                    : isDark
                    ? 'bg-white/10 hover:bg-white/20 text-white'
                    : 'bg-[#F5F6F8] hover:bg-[#E4E6EB] text-[#111318]'
                }`}
              >
                <ActIcon className="w-3.5 h-3.5" />
                <span>{act.label}</span>
                {typeof act.badge === 'number' && act.badge > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#111318] text-white tabular-nums">
                    {act.badge}
                  </span>
                )}
              </button>
            );
          })}
          {(role === 'Visitante' || role === 'Adepto') && onExitAdmin && (
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-[#111318] hover:bg-[#1F2430] text-white transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t('workspace.openPublicPortal')}</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export const CoreRolesResponsibilitiesTable: React.FC<{
  selectedRole?: UserRole;
  userCounts?: Record<string, number>;
  canRegisterAnyRole?: boolean;
  onSelectRoleForRegistration?: (role: UserRole) => void;
}> = ({
  selectedRole,
  userCounts,
  canRegisterAnyRole = false,
  onSelectRoleForRegistration,
}) => {
  const { t, tRole } = useMocambola();
  return (
    <div className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E4E6EB] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display font-bold text-base text-[#111318]">
            {t('workspace.rolesTableTitle')}
          </h2>
          <span className="px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#111318] text-[11px] font-bold tabular-nums">
            {ALL_ROLES.length}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-[#5A6270]">
          {t('workspace.registeredByAdmin')}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#111318] text-white">
              <th className="py-2.5 px-4 text-left w-[250px]">{t('workspace.profileCol')}</th>
              <th className="py-2.5 px-4 text-left">{t('workspace.responsibilitiesCol')}</th>
              {userCounts && (
                <th className="py-2.5 px-3 text-center w-[90px]">{t('admin.usersTab')}</th>
              )}
              {canRegisterAnyRole && onSelectRoleForRegistration && (
                <th className="py-2.5 px-4 text-right w-[120px]">{t('common.actions')}</th>
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {ALL_ROLES.map((role) => {
              const descKey = ROLE_DESC_KEY[role] || '';
              const isCore = CORE_WORKSPACE_ROLES.includes(role);
              const isSelected = selectedRole === role;
              const count = userCounts ? userCounts[role] || 0 : undefined;
              return (
                <tr
                  key={role}
                  className={isSelected ? 'bg-emerald-50/70' : 'hover:bg-[#F8F9FA]'}
                >
                  <td className="py-2.5 px-4 font-bold text-[#111318]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span>{tRole(role)}</span>
                      {!isCore && (
                        <span className="px-1.5 py-0.2 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                          +
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-2.5 px-4 text-[#374151]">{descKey ? t(descKey) : '—'}</td>
                  {userCounts && (
                    <td className="py-2.5 px-3 text-center font-bold tabular-nums text-[#111318]">
                      {count}
                    </td>
                  )}
                  {canRegisterAnyRole && onSelectRoleForRegistration && (
                    <td className="py-2.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onSelectRoleForRegistration(role)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#0B6633] text-white'
                            : 'bg-[#F1F5F9] hover:bg-[#0B6633] text-[#111318] hover:text-white'
                        }`}
                      >
                        <UserPlus className="w-3 h-3" />
                        <span>{t('users.registerThisProfile')}</span>
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
