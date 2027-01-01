import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId } from '../../types';
import {
  ALL_ADMIN_MODULES,
  canAccessModule,
  getDefaultAdminModuleForRole,
  isSystemOwnerRole,
} from '../../utils/football';
import { isInstitutionalRole } from '../../utils/auth';
import { BrandMark } from '../shared/BrandMark';
import {
  AdminNavigationTarget,
  findGroupForModule,
  getVisibleAdminGroups,
  MODULE_ICON_SMALL,
} from './adminMenuConfig';
import {
  CalendarModule,
  CompetitionsModule,
  DashboardModule,
  MatchesAdminModule,
} from './AdminCoreModules';
import {
  ClubsAdminModule,
  CoachesAdminModule,
  PlayersAdminModule,
  TransfersAdminModule,
} from './AdminEntityModules';
import {
  DisciplineAdminModule,
  MediaAdminModule,
  NewsAdminModule,
  RefereesAdminModule,
  StadiumsAdminModule,
} from './AdminOpsModules';
import { DelegatesAdminModule } from './DelegatesAdminModule';
import { MocambolaAccessBoard } from '../shared/MocambolaAccessBoard';
import {
  ReportsModule,
  StandingsAdminModule,
  StatsAdminModule,
  UsersAdminModule,
} from './AdminSystemModules';
import {
  AccountSecurityModule,
  PlatformConfigModule,
  PlatformInfraModule,
  PlatformInstitutionsModule,
  PlatformMaintenanceModule,
  PlatformOwnerDashboard,
  PlatformReportsModule,
  PlatformSecurityModule,
  PlatformSubscriptionsModule,
  PlatformSupportModule,
} from './PlatformOwnerModules';
import { FederationSettingsModule } from './FederationInstitutionalModules';
import { LeagueSelectorDropdownBar } from './LeagueSelectorBar';
import { SchoolsAdminModule } from './SchoolsAdminModule';
import { FifaConnectModule } from './FifaConnectModule';
import { ErrorBoundary } from '../shared/ErrorBoundary';

export const AdminShell: React.FC<{
  onExitAdmin: () => void;
  requestedTarget?: (AdminNavigationTarget & { nonce?: number }) | null;
}> = ({ onExitAdmin, requestedTarget }) => {
  const { state, activeUser, authenticatedUser, setActiveUserId, resetDemoData, language, getClub, t, tModule, tRole } = useMocambola();
  const isOwner = isSystemOwnerRole(activeUser.role);
  const canSwitchProfile = !authenticatedUser || authenticatedUser.role === 'Administrador Global';

  const [activeModule, setActiveModule] = useState<AdminModuleId>(() =>
    requestedTarget?.moduleId || getDefaultAdminModuleForRole(activeUser.role)
  );
  const [activeItemKey, setActiveItemKey] = useState<string>(requestedTarget?.itemKey || '');
  const [activeSubTab, setActiveSubTab] = useState<string | undefined>(requestedTarget?.subTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleGroups = useMemo(
    () =>
      getVisibleAdminGroups(
        activeUser.role,
        t,
        activeUser.customPermissions,
        state.rolePermissions
      ),
    [activeUser.role, activeUser.customPermissions, state.rolePermissions, language]
  );

  const [openGroupId, setOpenGroupId] = useState<string | null>(() =>
    findGroupForModule(
      getVisibleAdminGroups(
        activeUser.role,
        undefined,
        activeUser.customPermissions,
        state.rolePermissions
      ),
      requestedTarget?.moduleId || getDefaultAdminModuleForRole(activeUser.role)
    )
  );

  // Sync module and single open accordion when user switches profile
  useEffect(() => {
    const defMod = getDefaultAdminModuleForRole(activeUser.role);
    const groups = getVisibleAdminGroups(
      activeUser.role,
      undefined,
      activeUser.customPermissions,
      state.rolePermissions
    );
    const isDefAllowed = canAccessModule(
      activeUser.role,
      defMod,
      activeUser.customPermissions,
      state.rolePermissions
    );
    const firstAllowedMod = groups[0]?.items[0]?.moduleId || defMod;
    const nextMod = isDefAllowed ? defMod : firstAllowedMod;
    setActiveModule(nextMod);
    setActiveSubTab(undefined);
    setActiveItemKey('');
    setOpenGroupId(findGroupForModule(groups, nextMod));
  }, [activeUser.id, activeUser.role]);

  // Apply external navigation target from header 3-bars administrator drawer
  useEffect(() => {
    if (!requestedTarget) return;
    setActiveModule(requestedTarget.moduleId);
    setActiveSubTab(requestedTarget.subTab);
    setActiveItemKey(requestedTarget.itemKey || '');
    const matchingGrp = visibleGroups.find((g) =>
      g.items.some((i) => i.moduleId === requestedTarget.moduleId)
    );
    if (matchingGrp && requestedTarget.moduleId !== 'dashboard') {
      setOpenGroupId(matchingGrp.id);
    }
    setSidebarOpen(false);
  }, [requestedTarget, visibleGroups]);

  const currentMeta = ALL_ADMIN_MODULES.find((m) => m.id === activeModule);
  const isOwnerModule = activeModule.startsWith('platform_') || activeModule === 'owner_account';
  const environmentMatch = isOwner
    ? activeModule === 'dashboard' || isOwnerModule || activeModule === 'users' || activeModule === 'fifa_connect'
    : !isOwnerModule;
  const allowed =
    canAccessModule(
      activeUser.role,
      activeModule,
      activeUser.customPermissions,
      state.rolePermissions
    ) && environmentMatch;

  const isDelegate = activeUser.role === 'Delegado de Jogo';
  const activeClub = activeUser.clubId ? getClub(activeUser.clubId) : undefined;

  const navigateTo = (mod: AdminModuleId, subTab?: string, itemKey?: string) => {
    setActiveModule(mod);
    setActiveSubTab(subTab);
    if (itemKey !== undefined) setActiveItemKey(itemKey);
    const matchingGrp = visibleGroups.find((g) => g.items.some((i) => i.moduleId === mod));
    if (matchingGrp && mod !== 'dashboard') {
      setOpenGroupId(matchingGrp.id);
    }
    setSidebarOpen(false);
  };

  const renderModule = () => {
    if (!allowed) {
      return (
        <div className="border border-[#E4E6EB] bg-white rounded-md p-10 text-center max-w-md mx-auto mt-10 shadow-sm">
          <Lock className="w-8 h-8 text-[#DC2626] mx-auto mb-3" />
          <h2 className="font-display font-bold text-xl text-[#111318]">{t('admin.restrictedTitle')}</h2>
          <p className="text-xs text-[#5A6270] mt-1.5 leading-relaxed">
            <strong>{tRole(activeUser.role)}</strong> ·{' '}
            <strong>{currentMeta ? tModule(currentMeta.id) : activeModule}</strong> — {t('admin.restrictedBody')}
          </p>
        </div>
      );
    }

    switch (activeModule) {
      case 'dashboard':
        return isOwner ? (
          <PlatformOwnerDashboard onNavigateModule={(m, st) => navigateTo(m, st)} />
        ) : (
          <DashboardModule onGo={(m) => navigateTo(m)} onExitAdmin={onExitAdmin} />
        );
      case 'platform_config':
        return <PlatformConfigModule initialSubTab={activeSubTab} />;
      case 'platform_institutions':
        return <PlatformInstitutionsModule initialSubTab={activeSubTab} />;
      case 'platform_security':
        return <PlatformSecurityModule initialSubTab={activeSubTab} />;
      case 'platform_subscriptions':
        return <PlatformSubscriptionsModule initialSubTab={activeSubTab} />;
      case 'platform_infra':
        return <PlatformInfraModule initialSubTab={activeSubTab} />;
      case 'platform_maintenance':
        return <PlatformMaintenanceModule />;
      case 'platform_reports':
        return <PlatformReportsModule />;
      case 'platform_support':
        return <PlatformSupportModule />;
      case 'owner_account':
        return <AccountSecurityModule variant="owner" onExitAdmin={onExitAdmin} />;
      case 'competitions':
        return <CompetitionsModule />;
      case 'calendar':
        return <CalendarModule />;
      case 'matches':
        return <MatchesAdminModule />;
      case 'standings':
        return <StandingsAdminModule />;
      case 'access_pathway':
        return <MocambolaAccessBoard mode="admin" />;
      case 'stats':
        return <StatsAdminModule />;
      case 'clubs':
        return <ClubsAdminModule />;
      case 'players':
        return <PlayersAdminModule />;
      case 'coaches':
        return <CoachesAdminModule />;
      case 'transfers':
        return <TransfersAdminModule />;
      case 'stadiums':
        return <StadiumsAdminModule />;
      case 'referees':
        return <RefereesAdminModule />;
      case 'delegates':
        return <DelegatesAdminModule />;
      case 'discipline':
        return <DisciplineAdminModule />;
      case 'news':
        return <NewsAdminModule />;
      case 'media':
        return <MediaAdminModule />;
      case 'schools':
      case 'school_teams':
        return <SchoolsAdminModule />;
      case 'fifa_connect':
        return (
          <ErrorBoundary fallbackTitle="Módulo Integração FIFA Connect">
            <FifaConnectModule />
          </ErrorBoundary>
        );
      case 'reports':
        return <ReportsModule />;
      case 'users':
        return <UsersAdminModule />;
      case 'federation_settings':
        return <FederationSettingsModule />;
      case 'federation_account':
        return <AccountSecurityModule variant="federation" onExitAdmin={onExitAdmin} />;
      default:
        return isOwner ? (
          <PlatformOwnerDashboard onNavigateModule={(m, st) => navigateTo(m, st)} />
        ) : (
          <DashboardModule onGo={(m) => navigateTo(m)} onExitAdmin={onExitAdmin} />
        );
    }
  };

  // Theme tokens cleanly separated between Blue Owner vs Green Federation
  const sidebarTheme = isOwner
    ? 'bg-gradient-to-b from-[#041024] via-[#071B3B] to-[#020917] border-e border-[#1E3A8A]/60'
    : 'bg-gradient-to-b from-[#012814] via-[#043F20] to-[#01180B] border-e border-emerald-800/60';

  const groupCardTheme = isOwner
    ? 'border-[#1D4ED8]/40 bg-[#071D44]/75'
    : 'border-emerald-500/30 bg-[#03361B]/75';

  const groupHeaderActiveTheme = isOwner
    ? 'text-sky-200 border-b border-[#1D4ED8]/35'
    : 'text-emerald-200 border-b border-emerald-500/25';

  const itemActiveTheme = isOwner
    ? 'bg-[#1D4ED8] text-white font-semibold shadow-xs'
    : 'bg-[#0D7A3E] text-white font-semibold shadow-xs';

  const topBarAccent = isOwner
    ? 'border-b-2 border-[#0A2558]'
    : 'border-b-2 border-[#0B6633]';

  return (
    <div
      className="relative flex-1 min-h-0 bg-[#F3F5F8] text-[#111318] flex"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/55 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Environment Sidebar (Blue for Owner · Green for Federation) */}
      <aside
        className={`fixed inset-y-0 start-0 z-50 w-[284px] ${sidebarTheme} text-white flex flex-col transition-transform lg:sticky lg:top-[94px] lg:z-20 lg:self-start lg:h-[calc(100vh-94px)] lg:translate-x-0 lg:rtl:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full'
        }`}
      >
        {/* Environment Header Strip */}
        <div className="px-4 py-3 border-b border-white/15 shrink-0 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className="flex items-center gap-2.5 text-start min-w-0 cursor-pointer"
          >
            <BrandMark size={32} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-[13px] leading-tight truncate text-white">
                {isOwner ? t('owner.panelTitle') : t('fed.panelTitle')}
              </p>
              <p className={`text-[10px] font-medium truncate ${isOwner ? 'text-sky-300' : 'text-emerald-300'}`}>
                {isOwner ? t('owner.panelSubtitle') : tRole(activeUser.role)}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isOwner && (
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-white/10 border border-[#F5C518]/40 text-[10px] font-extrabold text-[#F5C518]">
                <img
                  src="/assets/aistudio/image_61384d49.png"
                  alt="FMF"
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full bg-[#F7F7F7] object-contain"
                />
                FMF
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="lg:hidden p-1 text-white/75 hover:text-white cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Active Profile Card + Red Painel Principal CTA */}
        <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2.5 px-2.5 py-2 rounded-md bg-white/8 border border-white/10">
            <div className="relative w-8 h-8 rounded-full bg-white/15 flex items-center justify-center shrink-0">
              <UserCheck className="w-4 h-4 text-white" />
              <span
                className="absolute -bottom-0.5 -end-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#041024]"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{activeUser.name}</p>
              <p className={`text-[10px] truncate ${isOwner ? 'text-sky-200' : 'text-emerald-200'}`}>
                {isOwner ? t('owner.roleBadge') : tRole(activeUser.role)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigateTo('dashboard', undefined, 'main-dashboard')}
            className={`w-full px-3 py-2.5 rounded-md text-xs font-extrabold flex items-center gap-2 shadow-sm transition-colors cursor-pointer ${
              activeModule === 'dashboard'
                ? 'bg-[#DC2626] text-white ring-1 ring-white/30'
                : 'bg-[#C81E1E] hover:bg-[#DC2626] text-white'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>{t('admin.mainDashboard')}</span>
          </button>
        </div>

        {/* Expandable Accordion Groups (Vertical Scroll, 1 Open Group at a Time) */}
        <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-2">
          {visibleGroups.map((grp) => {
            const GroupIcon = grp.icon;
            const isExpanded = openGroupId === grp.id;
            return (
              <React.Fragment key={grp.id}>
                <div
                  className={`rounded-md border overflow-hidden transition-colors ${groupCardTheme}`}
                >
                <button
                  type="button"
                  onClick={() => setOpenGroupId((prev) => (prev === grp.id ? null : grp.id))}
                  aria-expanded={isExpanded}
                  className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer hover:bg-white/5 ${
                    isExpanded ? groupHeaderActiveTheme : 'text-white/90'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        isOwner ? 'text-sky-300' : 'text-emerald-300'
                      }`}
                    />
                    <span className="text-[11px] font-extrabold uppercase tracking-wide truncate">
                      {grp.label}
                    </span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  )}
                </button>

                {isExpanded && (
                  <ul className="py-1.5 px-1.5 space-y-0.5">
                    {grp.items.map((item) => {
                      const ItemIcon = MODULE_ICON_SMALL[item.moduleId] || LayoutDashboard;
                      const isActive =
                        item.action !== 'exit' &&
                        (activeItemKey
                          ? activeItemKey === item.key
                          : activeModule === item.moduleId &&
                            (!item.subTab || item.subTab === activeSubTab));

                      return (
                        <li key={item.key}>
                          <button
                            type="button"
                            onClick={() => {
                              if (item.action === 'exit') {
                                onExitAdmin();
                                return;
                              }
                              navigateTo(item.moduleId, item.subTab, item.key);
                            }}
                            className={`w-full px-2.5 py-2 rounded text-[11.5px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-start ${
                              item.action === 'exit'
                                ? 'text-red-300 hover:bg-red-500/15 hover:text-red-200 font-semibold'
                                : isActive
                                ? itemActiveTheme
                                : 'text-white/80 hover:bg-white/10 hover:text-white font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              {item.action === 'exit' ? (
                                <LogOut className="w-3.5 h-3.5 shrink-0" />
                              ) : (
                                <ItemIcon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                              )}
                              <span className="truncate">{item.label}</span>
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
                </div>
              </React.Fragment>
            );
          })}
        </nav>

        {/* Bottom Environment Controls */}
        <div className="p-3 border-t border-white/10 space-y-2 shrink-0">
          {isOwner && (
            <button
              type="button"
              onClick={resetDemoData}
              className="w-full px-3 py-1.5 text-[11px] text-white/75 hover:text-white hover:bg-white/10 rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" /> {t('admin.resetDemo')}
            </button>
          )}
          <button
            type="button"
            onClick={onExitAdmin}
            className="w-full px-3 py-2 text-xs font-bold bg-white text-[#111318] hover:bg-white/90 rounded cursor-pointer"
          >
            {t('admin.viewPublicPortal')}
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        <div
          className={`min-h-[52px] py-2 bg-white/95 backdrop-blur-sm ${topBarAccent} px-4 lg:px-6 flex flex-wrap items-center justify-between gap-2.5 sticky top-[50px] md:top-[94px] z-20`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-1.5 -ms-1.5 rounded hover:bg-[#F5F6F8] cursor-pointer"
              aria-label={t('admin.menuAria')}
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <BrandMark size={24} />
              <span
                className={`hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider text-white shrink-0 ${
                  isOwner ? 'bg-[#0A2558]' : 'bg-[#0B6633]'
                }`}
              >
                {isOwner ? t('owner.panelTitle') : t('fed.panelTitle')}
              </span>
              <p className="text-xs text-[#5A6270] truncate">
                <span className="font-semibold text-[#111318]">
                  {currentMeta ? tModule(currentMeta.id) : activeModule}
                </span>
              </p>
            </div>
            {isDelegate && (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold text-amber-900 bg-amber-100 px-2 py-0.5 rounded">
                <UserCheck className="w-3 h-3 text-amber-700" />
                {t('admin.restrictedRoster')}: {activeUser.name}
              </span>
            )}
            {activeClub && (activeUser.role === 'Administrador do Clube' || activeUser.role === 'Editor do Clube') && (
              <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-900 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                {activeClub.shortName} · {tRole(activeUser.role)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canSwitchProfile && (
              <select
                aria-label={t('admin.simulateRole')}
                value={activeUser.id}
                onChange={(e) => {
                  setActiveUserId(e.target.value);
                }}
                className="text-xs border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-[#F8FAFC] font-semibold max-w-[250px]"
              >
                {state.users
                  .filter((u) => isInstitutionalRole(u.role))
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.role === 'Administrador Global'
                        ? '🔵 '
                        : u.role === 'Delegado de Jogo'
                        ? '🛡️ '
                        : '🟢 '}
                      {tRole(u.role)} ({u.name})
                    </option>
                  ))}
              </select>
            )}
            <button
              type="button"
              onClick={onExitAdmin}
              className="hidden sm:inline-flex items-center px-3 py-1.5 text-xs font-semibold border border-[#111318] text-[#111318] hover:bg-[#111318] hover:text-white rounded transition-colors whitespace-nowrap cursor-pointer"
            >
              {t('admin.publicPortalBtn')}
            </button>
          </div>
        </div>

        {!isOwner && (
          <LeagueSelectorDropdownBar onNavigateModule={(m) => navigateTo(m)} />
        )}

        <main className="flex-1 p-4 lg:p-6 w-full">{renderModule()}</main>
      </div>
    </div>
  );
};
