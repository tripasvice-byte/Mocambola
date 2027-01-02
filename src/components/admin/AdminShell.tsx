import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronRight,
  Home,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  RotateCcw,
  Search,
  UserCheck,
  UserCircle2,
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
  usePlatformSettings,
} from './PlatformOwnerModules';
import { FederationSettingsModule } from './FederationInstitutionalModules';
import { LeagueSelectorDropdownBar } from './LeagueSelectorBar';
import { SchoolsAdminModule } from './SchoolsAdminModule';
import { FifaConnectModule } from './FifaConnectModule';
import { DelegatePortalShell } from './DelegatePortalShell';
import { ClubAdminPortalShell } from './ClubAdminPortalShell';
import { ClubMediaHubModule } from './ClubMediaHubModule';
import { ErrorBoundary } from '../shared/ErrorBoundary';

export const AdminShell: React.FC<{
  onExitAdmin: () => void;
  onOpenPublicClub?: (clubId: string) => void;
  requestedTarget?: (AdminNavigationTarget & { nonce?: number }) | null;
}> = ({ onExitAdmin, onOpenPublicClub, requestedTarget }) => {
  const { state, activeUser, authenticatedUser, setActiveUserId, resetDemoData, language, getClub, t, tModule, tRole } = useMocambola();
  const isOwner = isSystemOwnerRole(activeUser.role);
  const canSwitchProfile = !authenticatedUser || authenticatedUser.role === 'Administrador Global';

  const [activeModule, setActiveModule] = useState<AdminModuleId>(() =>
    requestedTarget?.moduleId || getDefaultAdminModuleForRole(activeUser.role)
  );
  const [activeItemKey, setActiveItemKey] = useState<string>(requestedTarget?.itemKey || '');
  const [activeSubTab, setActiveSubTab] = useState<string | undefined>(requestedTarget?.subTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [platformSettings] = usePlatformSettings();
  const topBarRef = useRef<HTMLDivElement | null>(null);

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

  const [openGroupId, setOpenGroupId] = useState<string | null>(() => {
    const initialMod = requestedTarget?.moduleId || getDefaultAdminModuleForRole(activeUser.role);
    if (isOwner && initialMod === 'dashboard') {
      return 'instituicoes';
    }
    return findGroupForModule(
      getVisibleAdminGroups(
        activeUser.role,
        undefined,
        activeUser.customPermissions,
        state.rolePermissions
      ),
      initialMod
    );
  });

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (topBarRef.current && !topBarRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
        setNotifOpen(false);
        setAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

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
    setOpenGroupId(isSystemOwnerRole(activeUser.role) && nextMod === 'dashboard' ? 'instituicoes' : findGroupForModule(groups, nextMod));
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
  const environmentMatch = isOwner ? true : !isOwnerModule;
  const allowed =
    canAccessModule(
      activeUser.role,
      activeModule,
      activeUser.customPermissions,
      state.rolePermissions
    ) && environmentMatch;

  const isDelegate = activeUser.role === 'Delegado de Jogo';
  const isClubAdmin = activeUser.role === 'Administrador do Clube';
  const isClubMediaRole =
    activeUser.role === 'Administrador do Clube' ||
    activeUser.role === 'Editor do Clube' ||
    activeUser.role === 'TI do Clube' ||
    activeUser.role === 'Gestor de Multimédia';
  const activeClub = activeUser.clubId ? getClub(activeUser.clubId) : undefined;

  // Real notification & message counts for owner top bar
  const openTicketsCount = useMemo(
    () => platformSettings.tickets.filter((tk) => tk.status !== 'Resolvido').length,
    [platformSettings.tickets]
  );

  const ownerAlerts = useMemo(() => {
    const items: { id: string; text: string; mod: AdminModuleId; subTab?: string }[] = [];
    const nowMs = Date.now();
    const expiring = platformSettings.licenses.filter((l) => {
      if (l.status === 'A Renovar') return true;
      const ms = new Date(l.validUntil).getTime();
      return !Number.isNaN(ms) && ms - nowMs <= 30 * 24 * 60 * 60 * 1000;
    }).length;
    if (expiring > 0) {
      items.push({
        id: 'lic',
        text: `${expiring} subscrição(ões) a expirar nos próximos 30 dias`,
        mod: 'platform_subscriptions',
        subTab: 'licenses',
      });
    }
    if (openTicketsCount > 0) {
      items.push({
        id: 'tkt',
        text: `${openTicketsCount} pedido(s) de suporte em aberto`,
        mod: 'platform_support',
      });
    }
    const missingLogo = state.clubs.filter((c) => !c.logoUrl).length;
    if (missingLogo > 0) {
      items.push({
        id: 'logo',
        text: `${missingLogo} clube(s) sem logótipo carregado`,
        mod: 'clubs',
      });
    }
    return items;
  }, [platformSettings.licenses, openTicketsCount, state.clubs]);

  const searchResults = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    if (!q || !isOwner) return [];
    const out: { key: string; label: string; category: string; mod: AdminModuleId; subTab?: string }[] = [];

    for (const c of state.clubs) {
      if (c.name.toLowerCase().includes(q) || c.shortName.toLowerCase().includes(q)) {
        out.push({ key: `club-${c.id}`, label: c.name, category: 'Clube', mod: 'clubs' });
      }
      if (out.length >= 4) break;
    }
    for (const comp of state.competitions) {
      if (comp.category === 'escolar' || comp.category === 'distrital') continue;
      if (comp.name.toLowerCase().includes(q) || comp.shortName.toLowerCase().includes(q)) {
        out.push({ key: `comp-${comp.id}`, label: comp.name, category: 'Competição', mod: 'competitions' });
      }
      if (out.length >= 7) break;
    }
    for (const u of state.users) {
      if (u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)) {
        out.push({ key: `usr-${u.id}`, label: `${u.name} (${u.email})`, category: 'Utilizador', mod: 'platform_security', subTab: 'users' });
      }
      if (out.length >= 10) break;
    }
    for (const grp of visibleGroups) {
      for (const item of grp.items) {
        if (item.action === 'exit') continue;
        if (item.label.toLowerCase().includes(q)) {
          out.push({
            key: `nav-${item.key}`,
            label: item.label,
            category: grp.label,
            mod: item.moduleId,
            subTab: item.subTab,
          });
        }
        if (out.length >= 12) break;
      }
    }
    return out;
  }, [globalQuery, isOwner, state.clubs, state.competitions, state.users, visibleGroups]);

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
        return isClubMediaRole ? (
          <ClubMediaHubModule initialTab="news" onOpenPublicClub={onOpenPublicClub} />
        ) : (
          <NewsAdminModule />
        );
      case 'media':
        return isClubMediaRole ? (
          <ClubMediaHubModule initialTab="images" onOpenPublicClub={onOpenPublicClub} />
        ) : (
          <MediaAdminModule />
        );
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

  if (isDelegate) {
    return <DelegatePortalShell onExitAdmin={onExitAdmin} />;
  }

  if (isClubAdmin) {
    return (
      <ClubAdminPortalShell
        onExitAdmin={onExitAdmin}
        onOpenPublicClub={onOpenPublicClub}
      />
    );
  }

  // Theme tokens cleanly separated between Navy Owner (wireframe) vs Green Federation
  const sidebarTheme = isOwner
    ? 'bg-gradient-to-b from-[#071A36] via-[#092145] to-[#041024] border-e border-[#1E3A8A]/40'
    : 'bg-gradient-to-b from-[#012814] via-[#043F20] to-[#01180B] border-e border-emerald-800/60';

  const groupCardTheme = isOwner
    ? 'border-transparent bg-transparent'
    : 'border-emerald-500/30 bg-[#03361B]/75';

  const groupHeaderActiveTheme = isOwner
    ? 'text-white font-semibold'
    : 'text-emerald-200 border-b border-emerald-500/25';

  const itemActiveTheme = isOwner
    ? 'bg-[#1D6FEB] text-white font-semibold'
    : 'bg-[#0D7A3E] text-white font-semibold shadow-xs';

  const topBarAccent = isOwner
    ? 'border-b border-[#E2E8F0]'
    : 'border-b-2 border-[#0B6633]';

  return (
    <div
      className={`relative flex-1 min-h-0 ${isOwner ? 'bg-[#F4F7FB]' : 'bg-[#F3F5F8]'} text-[#111318] flex`}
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
        {/* Brand Header */}
        <div className={`px-4 py-3.5 ${isOwner ? 'border-b border-white/10' : 'border-b border-white/15'} shrink-0 flex items-center justify-between gap-2`}>
          <button
            type="button"
            onClick={() => navigateTo('dashboard')}
            className={`flex items-center gap-2.5 text-start min-w-0 cursor-pointer ${isOwner ? 'flex-col items-start w-full' : ''}`}
          >
            {isOwner ? (
              <div className="flex items-center gap-2.5 w-full">
                <BrandMark size={38} />
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-base tracking-tight leading-none text-white">
                    MOÇAMBOLA
                  </p>
                  <p className="text-[10px] font-medium text-sky-200/80 mt-1 truncate">
                    Plataforma Oficial do Futebol Moçambicano
                  </p>
                </div>
              </div>
            ) : (
              <>
                <BrandMark size={32} />
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-[13px] leading-tight truncate text-white">
                    {t('fed.panelTitle')}
                  </p>
                  <p className="text-[10px] font-medium truncate text-emerald-300">
                    {tRole(activeUser.role)}
                  </p>
                </div>
              </>
            )}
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

        {/* Active Profile Card (Federation) + Main Dashboard CTA */}
        <div className="p-3 space-y-2.5 shrink-0">
          {!isOwner && (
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
                <p className="text-[10px] truncate text-emerald-200">
                  {tRole(activeUser.role)}
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigateTo('dashboard', undefined, 'main-dashboard')}
            className={`w-full px-3.5 py-2.5 rounded-lg text-[13px] font-bold flex items-center gap-2.5 transition-colors cursor-pointer ${
              isOwner
                ? activeModule === 'dashboard'
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-[#1D4ED8]/80 hover:bg-[#2563EB] text-white'
                : activeModule === 'dashboard'
                ? 'bg-[#DC2626] text-white ring-1 ring-white/30'
                : 'bg-[#C81E1E] hover:bg-[#DC2626] text-white'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" />
            <span>{t('admin.mainDashboard')}</span>
          </button>
        </div>

        {/* Expandable Accordion Groups */}
        <nav className={`flex-1 overflow-y-auto px-2.5 pb-3 ${isOwner ? 'space-y-0.5' : 'py-2 space-y-2'}`}>
          {visibleGroups.map((grp) => {
            const GroupIcon = grp.icon;
            const isExpanded = openGroupId === grp.id;
            const isOwnerAccountGrp = isOwner && grp.id === 'conta_proprietario';
            return (
              <React.Fragment key={grp.id}>
                <div
                  className={`${
                    isOwner
                      ? isOwnerAccountGrp
                        ? 'mt-3 pt-2 border-t border-white/10 rounded-lg bg-[#0B2447]/60'
                        : 'rounded-lg'
                      : `rounded-md border overflow-hidden transition-colors ${groupCardTheme}`
                  }`}
                >
                <button
                  type="button"
                  onClick={() => setOpenGroupId((prev) => (prev === grp.id ? null : grp.id))}
                  aria-expanded={isExpanded}
                  className={`w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start transition-colors cursor-pointer ${
                    isOwner
                      ? `rounded-lg hover:bg-white/8 ${isExpanded ? 'bg-white/8 text-white' : 'text-slate-200'}`
                      : `hover:bg-white/5 ${isExpanded ? groupHeaderActiveTheme : 'text-white/90'}`
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <GroupIcon
                      className={`w-4 h-4 shrink-0 ${
                        isOwnerAccountGrp
                          ? 'text-[#FACC15]'
                          : isOwner
                          ? 'text-sky-300/90'
                          : 'text-emerald-300'
                      }`}
                    />
                    <span
                      className={`truncate ${
                        isOwner
                          ? 'text-[12.5px] font-semibold'
                          : 'text-[11px] font-extrabold uppercase tracking-wide'
                      }`}
                    >
                      {grp.label}
                    </span>
                  </span>
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-75" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-55" />
                  )}
                </button>

                {isExpanded && (
                  <ul className={`py-1 space-y-0.5 ${isOwner ? 'ps-5 pe-1.5' : 'px-1.5'}`}>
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
                            className={`w-full px-2.5 py-2 rounded-md text-[12px] flex items-center justify-between gap-2 transition-colors cursor-pointer text-start ${
                              item.action === 'exit'
                                ? 'text-red-300 hover:bg-red-500/15 hover:text-red-200 font-semibold'
                                : isActive
                                ? itemActiveTheme
                                : 'text-slate-300 hover:bg-white/8 hover:text-white font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              {item.action === 'exit' ? (
                                <LogOut className="w-3.5 h-3.5 shrink-0" />
                              ) : isOwner ? (
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    isActive ? 'bg-white' : 'bg-slate-400'
                                  }`}
                                />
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
          ref={topBarRef}
          className={`min-h-[60px] py-2.5 bg-white ${topBarAccent} px-4 lg:px-6 flex items-center justify-between gap-4 sticky top-[50px] md:top-[94px] z-20`}
        >
          {isOwner ? (
            <>
              {/* Left: Menu trigger + Title */}
              <div className="flex items-center gap-3 min-w-0 shrink-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-1.5 -ms-1.5 rounded hover:bg-[#F1F5F9] cursor-pointer"
                  aria-label={t('admin.menuAria')}
                >
                  <Menu className="w-5 h-5 text-[#0F172A]" />
                </button>
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-[17px] text-[#0F172A] leading-tight truncate">
                    Painel do Administrador
                  </p>
                  {activeModule !== 'dashboard' && (
                    <p className="text-[11px] text-[#64748B] truncate leading-none mt-0.5">
                      {currentMeta ? tModule(currentMeta.id) : activeModule}
                    </p>
                  )}
                </div>
              </div>

              {/* Center: Global Search Input */}
              <div className="relative flex-1 max-w-md hidden sm:block">
                <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={globalQuery}
                  onFocus={() => setSearchFocused(true)}
                  onChange={(e) => {
                    setGlobalQuery(e.target.value);
                    setSearchFocused(true);
                  }}
                  placeholder="Pesquisar na plataforma..."
                  aria-label="Pesquisar na plataforma"
                  className="w-full h-9 ps-9 pe-3 rounded-lg bg-[#F1F5F9] border border-[#CBD5E1] focus:border-[#2563EB] focus:bg-white focus:outline-none text-xs text-[#0F172A] placeholder:text-[#64748B]"
                />
                {searchFocused && globalQuery.trim().length > 0 && (
                  <div className="absolute top-full mt-1.5 inset-x-0 bg-white border border-[#CBD5E1] rounded-lg shadow-lg overflow-hidden z-40 max-h-80 overflow-y-auto">
                    {searchResults.length === 0 ? (
                      <div className="px-4 py-3 text-xs text-[#64748B]">
                        Sem resultados para &ldquo;{globalQuery}&rdquo;.
                      </div>
                    ) : (
                      searchResults.map((res) => (
                        <button
                          key={res.key}
                          type="button"
                          onClick={() => {
                            navigateTo(res.mod, res.subTab);
                            setGlobalQuery('');
                            setSearchFocused(false);
                          }}
                          className="w-full px-3.5 py-2.5 text-start flex items-center justify-between gap-2 hover:bg-[#EFF6FF] border-b border-[#F1F5F9] last:border-b-0 cursor-pointer"
                        >
                          <span className="text-xs font-semibold text-[#0F172A] truncate">
                            {res.label}
                          </span>
                          <span className="text-[10px] font-medium text-[#64748B] shrink-0">
                            {res.category}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Right: Notifications, Messages, Owner Account */}
              <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                {/* Notifications Bell */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifOpen((prev) => !prev);
                      setAccountOpen(false);
                    }}
                    aria-label="Notificações e alertas"
                    className="relative w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
                  >
                    <Bell className="w-5 h-5" />
                    {ownerAlerts.length > 0 && (
                      <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                        {ownerAlerts.length}
                      </span>
                    )}
                  </button>
                  {notifOpen && (
                    <div className="absolute end-0 top-full mt-2 w-72 bg-white border border-[#CBD5E1] rounded-lg shadow-lg z-40 overflow-hidden">
                      <div className="px-3.5 py-2.5 border-b border-[#F1F5F9] flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F172A]">
                          Alertas da Plataforma
                        </span>
                        <span className="text-[11px] font-semibold text-[#64748B] tabular-nums">
                          {ownerAlerts.length}
                        </span>
                      </div>
                      {ownerAlerts.length === 0 ? (
                        <div className="px-3.5 py-4 text-xs text-[#64748B] text-center">
                          Sem alertas pendentes.
                        </div>
                      ) : (
                        <div className="divide-y divide-[#F1F5F9]">
                          {ownerAlerts.map((a) => (
                            <button
                              key={a.id}
                              type="button"
                              onClick={() => {
                                navigateTo(a.mod, a.subTab);
                                setNotifOpen(false);
                              }}
                              className="w-full px-3.5 py-2.5 text-start text-xs text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              {a.text}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Support Messages */}
                <button
                  type="button"
                  onClick={() => navigateTo('platform_support')}
                  aria-label="Pedidos de suporte"
                  className="relative w-9 h-9 rounded-lg hover:bg-[#F1F5F9] flex items-center justify-center text-[#334155] cursor-pointer"
                >
                  <Mail className="w-5 h-5" />
                  {openTicketsCount > 0 && (
                    <span className="absolute -top-0.5 -end-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#DC2626] text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {openTicketsCount}
                    </span>
                  )}
                </button>

                {/* Owner Account Menu */}
                <div className="relative border-s border-[#E2E8F0] ps-2 sm:ps-3">
                  <button
                    type="button"
                    onClick={() => {
                      setAccountOpen((prev) => !prev);
                      setNotifOpen(false);
                    }}
                    className="flex items-center gap-2 hover:bg-[#F8FAFC] rounded-lg px-2 py-1 cursor-pointer"
                  >
                    <UserCircle2 className="w-8 h-8 text-[#64748B] shrink-0" />
                    <div className="text-start hidden md:block min-w-0">
                      <p className="text-xs font-bold text-[#0F172A] leading-tight truncate max-w-[130px]">
                        Proprietário
                      </p>
                      <p className="text-[11px] text-[#64748B] leading-tight truncate max-w-[130px]">
                        {tRole(activeUser.role)}
                      </p>
                    </div>
                    <ChevronDown className="w-4 h-4 text-[#64748B] hidden md:block shrink-0" />
                  </button>

                  {accountOpen && (
                    <div className="absolute end-0 top-full mt-2 w-64 bg-white border border-[#CBD5E1] rounded-lg shadow-lg z-40 overflow-hidden text-xs">
                      <div className="px-3.5 py-2.5 border-b border-[#F1F5F9]">
                        <p className="font-bold text-[#0F172A] truncate">{activeUser.name}</p>
                        <p className="text-[11px] text-[#64748B] truncate">{activeUser.email}</p>
                      </div>

                      {canSwitchProfile && (
                        <div className="px-3.5 py-2.5 border-b border-[#F1F5F9] space-y-1">
                          <span className="text-[10px] font-semibold text-[#64748B] block">
                            {t('admin.simulateRole')}
                          </span>
                          <select
                            aria-label={t('admin.simulateRole')}
                            value={activeUser.id}
                            onChange={(e) => {
                              setActiveUserId(e.target.value);
                              setAccountOpen(false);
                            }}
                            className="w-full text-[11px] border border-[#CBD5E1] rounded px-2 py-1.5 bg-[#F8FAFC] font-medium"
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
                            navigateTo('owner_account');
                            setAccountOpen(false);
                          }}
                          className="w-full px-3.5 py-2 text-start text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          Meu Perfil & Segurança
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onExitAdmin();
                            setAccountOpen(false);
                          }}
                          className="w-full px-3.5 py-2 text-start text-[#1E293B] hover:bg-[#F8FAFC] cursor-pointer"
                        >
                          {t('admin.viewPublicPortal')}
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
            </>
          ) : (
            <>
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
                  <span className="hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-extrabold uppercase tracking-wider text-white shrink-0 bg-[#0B6633]">
                    {t('fed.panelTitle')}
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
            </>
          )}
        </div>

        {!isOwner && (
          <LeagueSelectorDropdownBar onNavigateModule={(m) => navigateTo(m)} />
        )}

        <main className="flex-1 p-4 lg:p-6 w-full">{renderModule()}</main>
      </div>
    </div>
  );
};
