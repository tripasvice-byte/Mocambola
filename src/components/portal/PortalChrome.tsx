import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  BarChart2,
  BarChart3,
  Bell,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GitBranch,
  Globe,
  Home,
  Lock,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  PlaySquare,
  Radio,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Shirt,
  Star,
  Trophy,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import {
  AfricanLanguage,
  Club,
  Competition,
  LeagueLevel,
  Match,
  NewsArticle,
  Player,
  PortalPageId,
} from '../../types';
import { AFRICAN_LANGUAGES } from '../../utils/i18n';
import { isSystemOwnerRole, LEAGUE_LEVELS } from '../../utils/football';
import {
  isClubBlockedForPublic,
  isCompetitionBlockedForPublic,
  isLeagueLevelBlockedForPublic,
  isPlayerBlockedForPublic,
} from '../../utils/competitionEngine';
import {
  AdminNavigationTarget,
  getVisibleAdminGroups,
  MODULE_ICON_SMALL,
} from '../admin/adminMenuConfig';
import { BrandMark, MocambolaWordmark } from '../shared/BrandMark';
import { ClubCrest } from '../shared/ClubCrest';
import { MocambolaHeroBanner } from '../shared/MocambolaHeroBanner';
import { PWAInstallButton } from '../shared/PWAInstall';

interface PortalHeaderProps {
  activePage: PortalPageId;
  activeLeaguePage?: LeagueLevel;
  activeMatchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
  isAdminMode?: boolean;
  updateAvailable?: boolean;
  onNavigate: (
    page: PortalPageId,
    opts?: {
      matchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
      clubId?: string;
      competitionId?: string;
      leagueLevel?: LeagueLevel;
    }
  ) => void;
  onOpenAdmin: (target?: AdminNavigationTarget) => void;
  onOpenSettings: () => void;
  onOpenAuth: (mode?: 'register' | 'login', reason?: string) => void;
  onOpenNotifications: () => void;
  onOpenChangeTeam: () => void;
  onOpenFanArea?: () => void;
  onSelectNews?: (article: NewsArticle) => void;
  onSelectPlayer?: (player: Player) => void;
  onSelectMatch?: (match: Match) => void;
}

const PitchMiniIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <line x1="12" y1="5" x2="12" y2="19" />
    <circle cx="12" cy="12" r="2.6" />
    <path d="M2.5 9h2.5v6H2.5" />
    <path d="M21.5 9H19v6h2.5" />
  </svg>
);

interface HeaderNavItem {
  label: string;
  page: PortalPageId;
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
  matchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
  competitionId?: string;
  clubId?: string;
}

export const PortalHeader: React.FC<PortalHeaderProps> = ({
  activePage,
  activeLeaguePage,
  activeMatchesTab,
  isAdminMode = false,
  updateAvailable = false,
  onNavigate,
  onOpenAdmin,
  onOpenSettings,
  onOpenAuth,
  onOpenNotifications,
  onOpenChangeTeam,
  onOpenFanArea,
  onSelectNews,
  onSelectPlayer,
  onSelectMatch,
}) => {
  const {
    state,
    activeUser,
    publicUser,
    isStaffSession,
    favoriteClub,
    unreadNotificationsCount,
    logoutPublicFan,
    language,
    setLanguage,
    t,
    tRole,
    tPos,
    tShortDate,
    tNews,
    tComp,
    getClub,
  } = useMocambola();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [adminDrawerOpen, setAdminDrawerOpen] = useState(false);
  const [adminSearch, setAdminSearch] = useState('');
  const [openAdminGroupId, setOpenAdminGroupId] = useState<string | null>(null);

  const drawerUser = useMemo(() => {
    if (!publicUser || !isStaffSession) return null;
    if (publicUser.role === 'Administrador Global') return activeUser;
    return publicUser;
  }, [publicUser, isStaffSession, activeUser]);

  const adminGroups = useMemo(() => {
    if (!drawerUser) return [];
    return getVisibleAdminGroups(drawerUser.role, t);
  }, [drawerUser, language]);

  const filteredAdminGroups = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    if (!q) return adminGroups;
    return adminGroups
      .map((grp) => {
        const groupMatch = grp.label.toLowerCase().includes(q);
        const matchedItems = groupMatch
          ? grp.items
          : grp.items.filter((item) => item.label.toLowerCase().includes(q));
        return { ...grp, items: matchedItems };
      })
      .filter((grp) => grp.items.length > 0);
  }, [adminGroups, adminSearch]);

  useEffect(() => {
    if (adminGroups.length === 0) {
      setOpenAdminGroupId(null);
      return;
    }
    if (!openAdminGroupId || !adminGroups.some((g) => g.id === openAdminGroupId)) {
      setOpenAdminGroupId(adminGroups[0].id);
    }
  }, [adminGroups, openAdminGroupId]);

  const handleAdminMenuClick = () => {
    if (isStaffSession && publicUser) {
      setAdminDrawerOpen((v) => !v);
    } else {
      onOpenAuth('login', t('chrome.openInstPanel'));
    }
  };

  const mocambolaComp = state.competitions.find((c) => c.id === 'comp-mocambola-2026' || c.category === 'nacional');
  const mocambolaClubIds = new Set(mocambolaComp ? mocambolaComp.clubIds : state.clubs.filter((c) => !c.isWomen).slice(0, 14).map((c) => c.id));
  const mocambolaClubs = state.clubs.filter((c) => mocambolaClubIds.has(c.id));

  const ZONE_NORTE_PROVS = ['Nampula', 'Cabo Delgado', 'Niassa'];
  const ZONE_CENTRO_PROVS = ['Sofala', 'Tete', 'Manica', 'Zambézia'];

  const getClubZone = (prov: string) => {
    if (ZONE_NORTE_PROVS.includes(prov)) return 'Norte';
    if (ZONE_CENTRO_PROVS.includes(prov)) return 'Centro';
    return 'Sul';
  };

  const mainClubStrip = React.useMemo(() => {
    const norte = mocambolaClubs.filter((c) => getClubZone(c.province) === 'Norte');
    const centro = mocambolaClubs.filter((c) => getClubZone(c.province) === 'Centro');
    const sul = mocambolaClubs.filter((c) => getClubZone(c.province) === 'Sul');
    return [...norte, ...centro, ...sul];
  }, [mocambolaClubs]);

  // Primary Header Center Navigation: all public sections including Calendário
  const primaryNav: HeaderNavItem[] = [
    { label: t('nav.home'), page: 'home', icon: Home },
    { label: t('nav.competitions'), page: 'competitions', icon: Trophy },
    { label: t('nav.matches'), page: 'matches', icon: PitchMiniIcon },
    { label: t('nav.calendar'), page: 'matches', icon: Calendar, matchesTab: 'calendario' },
    { label: t('nav.standings'), page: 'standings', icon: BarChart2 },
    { label: t('nav.clubs'), page: 'clubs', icon: Shirt },
    { label: t('nav.players'), page: 'players', icon: User },
    { label: t('nav.stats'), page: 'stats', icon: BarChart3 },
    { label: t('nav.news'), page: 'news', icon: Newspaper },
    { label: t('nav.media'), page: 'media', icon: PlaySquare },
  ];

  // Secondary Quick Links Bar
  const subNav: HeaderNavItem[] = [
    ...(publicUser && favoriteClub
      ? [
          {
            label: `${t('auth.myTeam')} (${favoriteClub.shortName})`,
            page: 'clubs' as PortalPageId,
            icon: Trophy,
            iconClass: 'text-[#0B6633]',
            clubId: favoriteClub.id,
          },
        ]
      : []),
    { label: t('matches.live'), page: 'matches', icon: Radio, iconClass: 'text-[#E03131]', matchesTab: 'direto' },
    { label: t('matches.results'), page: 'matches', icon: BarChart2, matchesTab: 'resultados' },
    { label: t('matches.calendar'), page: 'matches', icon: Calendar, matchesTab: 'calendario' },
    { label: 'Acesso ao Moçambola', page: 'access_pathway', icon: GitBranch, iconClass: 'text-[#0B6633]' },
    { label: t('nav.scorers'), page: 'stats', icon: Star },
    { label: t('nav.transfers'), page: 'transfers', icon: ArrowLeftRight },
  ];

  const handleNav = (
    page: PortalPageId,
    opts?: {
      matchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
      clubId?: string;
      competitionId?: string;
      leagueLevel?: LeagueLevel;
    }
  ) => {
    setMobileOpen(false);
    setSearchOpen(false);
    onNavigate(page, opts);
  };

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        clubs: [] as Club[],
        players: [] as Player[],
        news: [] as NewsArticle[],
        competitions: [] as Competition[],
        matches: [] as Match[],
      };
    }
    return {
      clubs: state.clubs
        .filter(
          (c) =>
            !isClubBlockedForPublic(c, state) &&
            (c.name.toLowerCase().includes(q) ||
              c.shortName.toLowerCase().includes(q) ||
              c.city.toLowerCase().includes(q))
        )
        .slice(0, 4),
      players: state.players
        .filter(
          (p) =>
            !isPlayerBlockedForPublic(p, state.clubs, state) &&
            p.name.toLowerCase().includes(q)
        )
        .slice(0, 4),
      news: state.news
        .filter((n) => !n.status || n.status === 'publicado')
        .map((n) => tNews(n))
        .filter((n) => n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q))
        .slice(0, 4),
      competitions: state.competitions
        .filter((c) => !c.archived && !isCompetitionBlockedForPublic(c, state))
        .map((c) => tComp(c))
        .filter((c) => c.name.toLowerCase().includes(q))
        .slice(0, 3),
      matches: state.matches
        .filter((m) => {
          const comp = state.competitions.find((c) => c.id === m.competitionId);
          if (isCompetitionBlockedForPublic(comp, state)) return false;
          const home = getClub(m.homeClubId);
          const away = getClub(m.awayClubId);
          return (
            home?.name.toLowerCase().includes(q) ||
            away?.name.toLowerCase().includes(q) ||
            home?.shortName.toLowerCase().includes(q) ||
            away?.shortName.toLowerCase().includes(q)
          );
        })
        .slice(0, 3),
    };
  }, [searchQuery, state.clubs, state.players, state.news, state.competitions, state.matches, state.leagueVisibility, getClub, tNews, tComp]);

  const totalSearchHits =
    searchResults.clubs.length +
    searchResults.players.length +
    searchResults.news.length +
    searchResults.competitions.length +
    searchResults.matches.length;

  const renderLanguagePill = () => (
    <div className="relative inline-flex items-center gap-1.5 bg-white text-[#111318] rounded-full ps-2.5 pe-2 py-1 shadow-sm border border-white/80 hover:bg-[#F8F9FA] transition-colors shrink-0">
      <Globe className="w-3.5 h-3.5 text-[#111318] shrink-0" />
      <select
        aria-label={t('common.language')}
        value={language}
        onChange={(e) => setLanguage(e.target.value as AfricanLanguage)}
        className="appearance-none text-[12.5px] font-bold bg-transparent pe-4 border-0 cursor-pointer focus:outline-none text-[#111318] tracking-wide"
      >
        {AFRICAN_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.flag} {l.name}
          </option>
        ))}
      </select>
      <ChevronDown className="w-3 h-3 text-[#5A6270] pointer-events-none absolute end-2" />
    </div>
  );

  const renderSettingsBtn = () => (
    <button
      type="button"
      onClick={onOpenSettings}
      aria-label={t('settings.btnLabel')}
      title={t('settings.btnLabel')}
      className="relative inline-flex items-center justify-center w-8 h-8 rounded-md border border-white/30 bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
    >
      <Settings className="w-4 h-4 shrink-0" />
      {updateAvailable && (
        <span
          className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full bg-[#FF4B44] ring-2 ring-[#003919] animate-pulse"
          aria-hidden="true"
        />
      )}
    </button>
  );

  return (
    <>
      {/* Top Club Crests Bar & Hero Banner */}
      <div className="w-full overflow-hidden select-none">
        <div
          className="hidden md:block border-b border-white/10 w-full"
          style={{
            background: 'linear-gradient(90deg, #00200E 0%, #003919 50%, #00200E 100%)',
          }}
        >
          <div className="w-full px-4 sm:px-5 lg:px-6 h-[64px] flex items-center justify-between gap-4">
            <div className="hidden xl:block w-[120px] shrink-0" aria-hidden="true" />
            <div className="flex items-center justify-center gap-2.5 lg:gap-3.5 overflow-x-auto no-scrollbar py-2 min-w-0 flex-1">
              {mainClubStrip.map((club) => (
                <button
                  key={club.id}
                  type="button"
                  onClick={() => handleNav('clubs', { clubId: club.id })}
                  title={club.name}
                  className="p-1 focus-visible:outline-2 focus-visible:outline-[#F5C518] cursor-pointer shrink-0 hover:z-20 relative"
                >
                  <ClubCrest
                    clubId={club.id}
                    logoUrl={club.logoUrl}
                    shortName={club.shortName}
                    primaryColor={club.primaryColor}
                    secondaryColor={club.secondaryColor}
                    shieldStyle={club.shieldStyle}
                    size={36}
                  />
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {renderSettingsBtn()}
              <PWAInstallButton variant="dark" />
            </div>
          </div>
        </div>

        <MocambolaHeroBanner onClick={() => handleNav('home')} />
      </div>

      {/* Main Sticky Header: Left Brand + Center 10-Section Nav + Right Search, Language, Auth */}
      <header className="sticky top-0 z-40 w-full shadow-md">
        <div
          className="w-full border-t border-white/15 font-nav-condensed"
          style={{
            background:
              'linear-gradient(90deg, #003518 0%, #06612E 30%, #0A7036 50%, #06612E 72%, #003518 100%)',
          }}
        >
          <div className="w-full px-3 sm:px-4 lg:px-5 h-[54px] flex items-center justify-between gap-2">
            {/* LEFT: Mobile Hamburger + Brand + Search, Language, Notifications */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileOpen((v) => !v)}
                className="p-1.5 text-white hover:bg-white/10 rounded-md lg:hidden cursor-pointer"
                aria-label={mobileOpen ? t('common.close') : t('admin.menuAria')}
              >
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
              <button
                type="button"
                onClick={() => handleNav('home')}
                className="flex items-center gap-2 cursor-pointer shrink-0"
              >
                <BrandMark size={32} />
                <div className="text-start leading-none">
                  <MocambolaWordmark className="text-base sm:text-lg text-white leading-none" />
                  <span className="hidden xl:block text-[10.5px] text-white/80 font-medium tracking-wide mt-0.5">
                    {t('chrome.subtitle')}
                  </span>
                </div>
              </button>

              {/* Moved to top left side */}
              <div className="hidden sm:flex items-center gap-1.5 ms-1.5 ps-2 border-s border-white/20">
                <button
                  type="button"
                  onClick={() => setSearchOpen((v) => !v)}
                  aria-label={t('chrome.searchGlobal')}
                  title={t('chrome.searchGlobal')}
                  className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 text-white text-[13px] font-semibold tracking-wide transition-colors shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden xl:inline">{t('chrome.searchBtn')}</span>
                </button>

                {renderLanguagePill()}

                <button
                  type="button"
                  onClick={onOpenNotifications}
                  aria-label={t('notif.title')}
                  title={t('notif.title')}
                  className="relative inline-flex items-center justify-center w-8 h-8 rounded-md border border-white/25 bg-white/10 hover:bg-white/20 text-white transition-colors shrink-0 cursor-pointer"
                >
                  <Bell className="w-4 h-4 shrink-0" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1.5 -end-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FF4B44] text-white text-[10px] font-extrabold flex items-center justify-center ring-2 ring-[#06612E] tabular-nums">
                      {unreadNotificationsCount > 99 ? '99+' : unreadNotificationsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* CENTER: 10 Public Navigation Sections */}
            <nav
              aria-label={t('footer.navigation')}
              className="hidden lg:flex items-center justify-center gap-0.5 xl:gap-1 flex-1 min-w-0 overflow-x-auto no-scrollbar"
            >
              {primaryNav.map((item) => {
                const Icon = item.icon;
                const isActive =
                  !isAdminMode &&
                  activePage === item.page &&
                  (item.matchesTab
                    ? item.matchesTab === activeMatchesTab
                    : item.page === 'matches'
                    ? activeMatchesTab !== 'calendario'
                    : true);
                return (
                  <button
                    key={`${item.page}-${item.matchesTab || 'default'}`}
                    type="button"
                    onClick={() =>
                      handleNav(item.page, {
                        matchesTab: item.matchesTab,
                        competitionId: item.competitionId,
                      })
                    }
                    className={`relative h-[36px] px-1.5 xl:px-2 rounded-md inline-flex items-center gap-1 text-[13px] xl:text-[14px] font-bold tracking-wide whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#044722] text-white shadow-inner'
                        : 'text-white/95 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-white/85'}`} />
                    <span>{item.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-1.5 right-1.5 h-[3px] rounded-full bg-[#F5C518]" />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* RIGHT: User Profile / Auth / Panel buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">

              {publicUser ? (
                <div className="flex items-center gap-1.5">
                  {isStaffSession && (
                    <button
                      type="button"
                      onClick={() => onOpenAdmin()}
                      className={`inline-flex items-center gap-1.5 bg-gradient-to-b from-[#F44336] to-[#D92626] hover:from-[#FF5548] hover:to-[#C62020] text-white text-[13px] font-bold tracking-wide px-2.5 py-1.5 rounded-md border transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        isAdminMode
                          ? 'border-[#F5C518] ring-2 ring-[#F5C518]/60'
                          : 'border-red-400/40'
                      }`}
                    >
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                      <span className="hidden sm:inline">{t('chrome.myPanel')}</span>
                    </button>
                  )}

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setAccountMenuOpen((v) => !v)}
                      className="inline-flex items-center gap-1.5 bg-white/12 hover:bg-white/20 border border-white/25 text-white text-[13px] font-bold tracking-wide px-2.5 py-1.5 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {favoriteClub ? (
                        <ClubCrest
                          clubId={favoriteClub.id}
                          logoUrl={favoriteClub.logoUrl}
                          shortName={favoriteClub.shortName}
                          primaryColor={favoriteClub.primaryColor}
                          secondaryColor={favoriteClub.secondaryColor}
                          shieldStyle={favoriteClub.shieldStyle}
                          size={24}
                        />
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                      <span className="hidden sm:inline max-w-[100px] truncate">
                        {publicUser.name.split(' ')[0]}
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-white/75" />
                    </button>

                    {accountMenuOpen && (
                      <div
                        className="absolute end-0 mt-2 w-64 rounded-xl bg-white text-[#111318] border border-[#E2E8F0] shadow-xl py-1.5 z-50"
                        onMouseLeave={() => setAccountMenuOpen(false)}
                      >
                        <div className="px-3.5 py-2 border-b border-[#EEF2F6]">
                          <p className="text-xs font-extrabold truncate">{publicUser.name}</p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {tRole(publicUser.role)} · {publicUser.email}
                          </p>
                          {favoriteClub && (
                            <p className="text-[11px] font-bold text-[#0B6633] mt-0.5 truncate">
                              {t('auth.myTeam')}: {favoriteClub.name}
                            </p>
                          )}
                        </div>

                        {isStaffSession && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onOpenAdmin();
                            }}
                            className="w-full px-3.5 py-2 text-xs font-bold text-start text-[#0B6633] hover:bg-[#ECFDF5] flex items-center gap-2 cursor-pointer"
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>{t('chrome.openMyPanel')}</span>
                          </button>
                        )}

                        {onOpenFanArea && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              onOpenFanArea();
                            }}
                            className="w-full px-3.5 py-2 text-xs font-semibold text-start hover:bg-[#F8FAFC] flex items-center gap-2 cursor-pointer"
                          >
                            <User className="w-3.5 h-3.5 text-[#0B6633]" />
                            <span>{t('chrome.customArea')}</span>
                          </button>
                        )}

                        {favoriteClub && (
                          <button
                            type="button"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              handleNav('clubs', { clubId: favoriteClub.id });
                            }}
                            className="w-full px-3.5 py-2 text-xs font-semibold text-start hover:bg-[#ECFDF5] hover:text-[#0B6633] flex items-center gap-2 cursor-pointer"
                          >
                            <Trophy className="w-3.5 h-3.5 text-[#0B6633]" />
                            <span>{t('fav.openPortal')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onOpenChangeTeam();
                          }}
                          className="w-full px-3.5 py-2 text-xs font-semibold text-start hover:bg-[#F8FAFC] flex items-center gap-2 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5 text-[#475569]" />
                          <span>{t('auth.changeClub')}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onOpenNotifications();
                          }}
                          className="w-full px-3.5 py-2 text-xs font-semibold text-start hover:bg-[#F8FAFC] flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <span className="inline-flex items-center gap-2">
                            <Bell className="w-3.5 h-3.5 text-[#FF4B44]" />
                            <span>{t('notif.title')}</span>
                          </span>
                          {unreadNotificationsCount > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FF4B44] text-white text-[10px] font-bold tabular-nums">
                              {unreadNotificationsCount}
                            </span>
                          )}
                        </button>

                        <div className="my-1 border-t border-[#EEF2F6]" />
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            logoutPublicFan();
                            onNavigate('home');
                          }}
                          className="w-full px-3.5 py-2 text-xs font-semibold text-start text-red-600 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{t('auth.signOut')}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-white/30 bg-white/10 hover:bg-white/20 text-white text-[13px] font-bold tracking-wide transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>{t('auth.signIn')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register')}
                    className="inline-flex items-center gap-1.5 bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-[13px] font-extrabold tracking-wide px-2.5 sm:px-3 py-1.5 rounded-md shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline">{t('auth.createAccount')}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Global Search Bar Dropdown */}
        {searchOpen && (
          <div className="w-full bg-white border-b border-[#E2E8F0] shadow-lg px-4 sm:px-6 py-3">
            <div className="max-w-4xl mx-auto space-y-3">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t('chrome.searchPlaceholder')}
                    className="w-full text-sm border border-[#CBD5E1] rounded-lg ps-9 pe-3 py-2 bg-[#F8FAFC] focus:outline-none focus:border-[#0B6633]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="px-3 py-2 text-xs font-semibold text-[#475569] hover:text-[#0F172A] cursor-pointer"
                >
                  {t('common.close')}
                </button>
              </div>

              {searchQuery.trim().length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[320px] overflow-y-auto pt-1">
                  {totalSearchHits === 0 ? (
                    <p className="text-xs text-[#64748B] col-span-full py-2">
                      {t('chrome.noSearchResults')} &ldquo;{searchQuery}&rdquo;.
                    </p>
                  ) : (
                    <>
                      {searchResults.news.map((art) => (
                        <button
                          key={art.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectNews ? onSelectNews(art) : handleNav('news');
                          }}
                          className="p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B6633] bg-white text-start cursor-pointer"
                        >
                          <p className="text-[10px] font-bold text-[#0B6633] uppercase">{t('chrome.typeNews')}</p>
                          <p className="text-xs font-bold text-[#0F172A] line-clamp-1">{art.title}</p>
                        </button>
                      ))}
                      {searchResults.clubs.map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => handleNav('clubs', { clubId: c.id })}
                          className="p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B6633] bg-white text-start flex items-center gap-2 cursor-pointer"
                        >
                          <ClubCrest
                            clubId={c.id}
                            logoUrl={c.logoUrl}
                            shortName={c.shortName}
                            primaryColor={c.primaryColor}
                            secondaryColor={c.secondaryColor}
                            shieldStyle={c.shieldStyle}
                            size={34}
                          />
                          <div className="min-w-0">
                            <p className="text-[10px] font-bold text-[#0B6633] uppercase">{t('chrome.typeClub')}</p>
                            <p className="text-xs font-bold text-[#0F172A] truncate">{c.name}</p>
                          </div>
                        </button>
                      ))}
                      {searchResults.players.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setSearchOpen(false);
                            onSelectPlayer ? onSelectPlayer(p) : handleNav('players');
                          }}
                          className="p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B6633] bg-white text-start cursor-pointer"
                        >
                          <p className="text-[10px] font-bold text-[#0B6633] uppercase">{t('chrome.typePlayer')}</p>
                          <p className="text-xs font-bold text-[#0F172A] truncate">
                            {p.name} ({tPos(p.position)})
                          </p>
                        </button>
                      ))}
                      {searchResults.competitions.map((comp) => (
                        <button
                          key={comp.id}
                          type="button"
                          onClick={() => handleNav('standings', { competitionId: comp.id })}
                          className="p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B6633] bg-white text-start cursor-pointer"
                        >
                          <p className="text-[10px] font-bold text-[#0B6633] uppercase">{t('chrome.typeComp')}</p>
                          <p className="text-xs font-bold text-[#0F172A] truncate">{comp.name}</p>
                        </button>
                      ))}
                      {searchResults.matches.map((m) => {
                        const home = getClub(m.homeClubId);
                        const away = getClub(m.awayClubId);
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => {
                              setSearchOpen(false);
                              onSelectMatch ? onSelectMatch(m) : handleNav('matches');
                            }}
                            className="p-2.5 rounded-lg border border-[#E2E8F0] hover:border-[#0B6633] bg-white text-start cursor-pointer"
                          >
                            <p className="text-[10px] font-bold text-[#0B6633] uppercase">{t('chrome.typeMatch')}</p>
                            <p className="text-xs font-bold text-[#0F172A] truncate">
                              {home?.shortName} vs {away?.shortName} · {tShortDate(m.date)}
                            </p>
                          </button>
                        );
                      })}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Secondary Sub-Nav Strip with Left 3-Bars Admin Functionalities Trigger */}
        <div className="hidden md:block w-full bg-white border-b-2 border-[#0B6633]">
          <div className="w-full px-3 sm:px-5 lg:px-6 h-[40px] flex items-center gap-2">
            <button
              type="button"
              onClick={handleAdminMenuClick}
              aria-label={t('drawer.title')}
              aria-expanded={adminDrawerOpen}
              title={
                isStaffSession
                  ? t('drawer.openTooltip')
                  : t('drawer.loginTooltip')
              }
              className={`w-9 h-8 rounded-md flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                adminDrawerOpen
                  ? 'bg-[#0B6633] text-white shadow-xs'
                  : 'text-[#111318] hover:bg-[#ECFDF5] hover:text-[#0B6633]'
              }`}
            >
              <Menu className="w-5 h-5 stroke-[2.4]" />
            </button>

            <nav className="flex-1 min-w-0 flex items-center justify-center gap-1 xl:gap-2 overflow-x-auto no-scrollbar">
              {subNav.map((item) => {
                const Icon = item.icon;
                const isActive =
                  !isAdminMode &&
                  item.page === activePage &&
                  (!item.matchesTab || item.matchesTab === activeMatchesTab) &&
                  (!item.clubId || item.label.startsWith(t('auth.myTeam')));
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() =>
                      handleNav(item.page, {
                        matchesTab: item.matchesTab,
                        competitionId: item.competitionId,
                        clubId: item.clubId,
                      })
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11.5px] xl:text-[12px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#0B6633] text-white shadow-sm'
                        : 'text-[#1F2937] hover:bg-[#ECFDF5] hover:text-[#0B6633]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-white' : item.iconClass || 'text-[#374151]'
                      }`}
                    />
                    <span>{item.label}</span>
                    {item.page === 'african_league' &&
                      isLeagueLevelBlockedForPublic('africano', state) && (
                        <Lock
                          className="w-3 h-3 text-amber-600 shrink-0"
                          aria-label={t('nav.underDev')}
                        />
                      )}
                  </button>
                );
              })}
            </nav>

            {/* Right-side Dedicated Independent League Pages Pills */}
            <div className="hidden xl:flex items-center gap-1 border-s border-[#E5E7EB] ps-2.5 shrink-0">
              {LEAGUE_LEVELS.map((lv) => {
                const isSelected = !isAdminMode && activePage === 'league' && activeLeaguePage === lv.id;
                const blocked = isLeagueLevelBlockedForPublic(lv.id, state);
                return (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => handleNav('league', { leagueLevel: lv.id })}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-bold transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? `${lv.badgeClass} shadow-xs`
                        : blocked
                        ? 'text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200'
                        : 'text-[#374151] hover:bg-[#F3F4F6]'
                    }`}
                    title={
                      blocked
                        ? `${t(`leagueLevel.${lv.id}`)} — ${t('nav.underDev')}`
                        : `${t('nav.openLeaguePage')}: ${t(`leagueLevel.${lv.id}`)}`
                    }
                  >
                    {blocked && <Lock className="w-3 h-3 shrink-0" />}
                    <span>{t(`leagueShort.${lv.id}`)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden bg-white border-b-2 border-[#0B6633] px-4 py-3 shadow-xl space-y-3">
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                handleAdminMenuClick();
              }}
              className="w-full py-2 px-3 rounded-lg bg-[#0A2558] hover:bg-[#081d45] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Menu className="w-4 h-4" />
              <span>{t('drawer.title')}</span>
            </button>
            {!publicUser && (
              <div className="flex items-center gap-2 pb-2.5 border-b border-[#E5E7EB]">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('login');
                  }}
                  className="py-2 px-3 rounded-lg border border-[#CBD5E1] text-[#0F172A] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t('auth.signIn')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenAuth('register');
                  }}
                  className="flex-1 py-2 px-3 rounded-lg bg-[#0B6633] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{t('auth.createAccount')}</span>
                </button>
              </div>
            )}
            <div className="grid grid-cols-2 gap-1.5">
              {[...primaryNav, ...subNav.filter((s) => s.matchesTab !== 'calendario')].map((item) => {
                const Icon = item.icon;
                const isActive =
                  !isAdminMode &&
                  item.page === activePage &&
                  (item.matchesTab
                    ? item.matchesTab === activeMatchesTab
                    : item.page === 'matches'
                    ? activeMatchesTab !== 'calendario'
                    : true);
                return (
                  <button
                    key={`${item.page}-${item.matchesTab || item.label}`}
                    type="button"
                    onClick={() =>
                      handleNav(item.page, {
                        matchesTab: item.matchesTab,
                        competitionId: item.competitionId,
                        clubId: item.clubId,
                      })
                    }
                    className={`text-start px-3 py-2 text-xs font-semibold rounded-md flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#0B6633] text-white'
                        : 'text-[#111318] hover:bg-[#ECFDF5] hover:text-[#0B6633]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isActive ? 'text-white' : item.iconClass || 'text-[#0B6633]'
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="pt-2 border-t border-[#E5E7EB]">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#64748B] mb-1.5">
                {t('nav.independentLeagues')}
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {LEAGUE_LEVELS.map((lv) => {
                  const isSelected = !isAdminMode && activePage === 'league' && activeLeaguePage === lv.id;
                  const blocked = isLeagueLevelBlockedForPublic(lv.id, state);
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      onClick={() => handleNav('league', { leagueLevel: lv.id })}
                      className={`px-3 py-2 text-xs font-bold rounded-md text-start inline-flex items-center justify-between gap-1 cursor-pointer ${
                        isSelected
                          ? `${lv.badgeClass}`
                          : blocked
                          ? 'bg-amber-50 text-amber-900 border border-amber-200'
                          : 'bg-[#F8FAFC] text-[#111318] border border-[#E5E7EB]'
                      }`}
                    >
                      <span>{t(`leagueLevel.${lv.id}`)}</span>
                      {blocked && <Lock className="w-3 h-3 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Left Slide-Over Drawer for Administrator Functionalities (from 3-bars icon) */}
      {adminDrawerOpen && isStaffSession && drawerUser && (
        <div
          className="fixed inset-0 z-50 flex"
          role="dialog"
          aria-modal="true"
          aria-label={t('drawer.title')}
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-[1px]"
            onClick={() => setAdminDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside
            className={`relative z-10 w-[300px] sm:w-[320px] max-w-[88vw] h-full text-white flex flex-col shadow-2xl border-e ${
              isSystemOwnerRole(drawerUser.role)
                ? 'bg-gradient-to-b from-[#041024] via-[#071B3B] to-[#020917] border-[#1E3A8A]/70'
                : 'bg-gradient-to-b from-[#012814] via-[#043F20] to-[#01180B] border-emerald-800/70'
            }`}
          >
            <div className="px-4 py-3.5 border-b border-white/15 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandMark size={30} />
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-sm text-white truncate">
                    {isSystemOwnerRole(drawerUser.role)
                      ? t('owner.panelTitle')
                      : t('fed.panelTitle')}
                  </p>
                  <p className="text-[11px] text-white/75 truncate">
                    {drawerUser.name} · {tRole(drawerUser.role)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAdminDrawerOpen(false)}
                aria-label={t('common.close')}
                className="p-1.5 rounded-md text-white/75 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-white/10 space-y-2.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAdminDrawerOpen(false);
                  onOpenAdmin({ moduleId: 'dashboard', itemKey: 'main-dashboard' });
                }}
                className="w-full px-3 py-2.5 rounded-md text-xs font-extrabold flex items-center gap-2 bg-[#DC2626] hover:bg-[#B91C1C] text-white shadow-sm transition-colors cursor-pointer"
              >
                <Home className="w-4 h-4 shrink-0" />
                <span>{t('admin.mainDashboardFull')}</span>
              </button>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-white/55 absolute start-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                  placeholder={t('drawer.searchPlaceholder')}
                  className="w-full text-xs bg-white/10 border border-white/15 rounded-md ps-8 pe-3 py-1.5 text-white placeholder:text-white/50 focus:outline-none focus:border-[#F5C518]"
                />
              </div>
            </div>

            <nav className="flex-1 overflow-y-auto p-2.5 space-y-2">
              {filteredAdminGroups.map((grp) => {
                const GroupIcon = grp.icon;
                const isOwner = isSystemOwnerRole(drawerUser.role);
                const isExpanded = Boolean(adminSearch.trim()) || openAdminGroupId === grp.id;
                const showSportDivider =
                  isOwner && !adminSearch.trim() && grp.id === 'competicoes';

                return (
                  <React.Fragment key={grp.id}>
                    {showSportDivider && (
                      <div className="pt-2 pb-1 px-1.5 flex items-center gap-2">
                        <span className="h-px flex-1 bg-white/15" />
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-300/85">
                          {t('admin.sportsSection')}
                        </span>
                        <span className="h-px flex-1 bg-white/15" />
                      </div>
                    )}
                    <div
                      className={`rounded-md border overflow-hidden ${
                        isOwner
                          ? 'border-[#1D4ED8]/40 bg-[#071D44]/75'
                          : 'border-emerald-500/30 bg-[#03361B]/75'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenAdminGroupId((prev) => (prev === grp.id ? null : grp.id))
                        }
                        aria-expanded={isExpanded}
                        className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-start text-white/95 hover:bg-white/5 transition-colors cursor-pointer"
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
                        <ul className="py-1.5 px-1.5 space-y-0.5 border-t border-white/10">
                          {grp.items.map((item) => {
                            const ItemIcon = MODULE_ICON_SMALL[item.moduleId] || ShieldCheck;
                            return (
                              <li key={item.key}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setAdminDrawerOpen(false);
                                    if (item.action === 'exit') {
                                      logoutPublicFan();
                                      onNavigate('home');
                                      return;
                                    }
                                    onOpenAdmin({
                                      moduleId: item.moduleId,
                                      subTab: item.subTab,
                                      itemKey: item.key,
                                    });
                                  }}
                                  className={`w-full px-2.5 py-2 rounded text-[11.5px] flex items-center gap-2 transition-colors cursor-pointer text-start ${
                                    item.action === 'exit'
                                      ? 'text-red-300 hover:bg-red-500/15 font-semibold'
                                      : 'text-white/85 hover:bg-white/12 hover:text-white font-medium'
                                  }`}
                                >
                                  {item.action === 'exit' ? (
                                    <LogOut className="w-3.5 h-3.5 shrink-0" />
                                  ) : (
                                    <ItemIcon className="w-3.5 h-3.5 shrink-0 opacity-85" />
                                  )}
                                  <span className="truncate">{item.label}</span>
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

            <div className="p-3 border-t border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setAdminDrawerOpen(false);
                  onOpenAdmin();
                }}
                className="w-full py-2 px-3 rounded-md bg-white text-[#111318] hover:bg-white/90 text-xs font-extrabold cursor-pointer"
              >
                {t('drawer.openFullArea')}
              </button>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};

interface SponsorItem {
  id: string;
  name: string;
  short: string;
  role: string;
  accent: string;
  logoBgClass: string;
  competitions: string[];
}

const OFFICIAL_SPONSORS: SponsorItem[] = [
  {
    id: 'sp-vodacom',
    name: 'VODACOM',
    short: 'VODACOM',
    role: 'Patrocinador Principal',
    accent: '#E60000',
    logoBgClass: 'bg-[#E60000]',
    competitions: ['Moçambola', 'Taça de Moçambique', 'Nacional Sub-20'],
  },
  {
    id: 'sp-tmcel',
    name: 'TMCEL',
    short: 'TMCEL',
    role: 'Moçambique Telecom',
    accent: '#008A5B',
    logoBgClass: 'bg-[#FFDF00]',
    competitions: ['Moçambola', 'Fases Provinciais'],
  },
  {
    id: 'sp-movitel',
    name: 'MOVITEL',
    short: 'MOVITEL',
    role: 'Telecomunicações Oficiais',
    accent: '#F97316',
    logoBgClass: 'bg-[#F96302]',
    competitions: ['Moçambola', 'Liga Feminina'],
  },
  {
    id: 'sp-lam',
    name: 'Linhas Aéreas de Moçambique (LAM)',
    short: 'LAM',
    role: 'Transportadora Oficial',
    accent: '#E02424',
    logoBgClass: 'bg-[#EC0000]',
    competitions: ['Moçambola', 'Taça de Moçambique'],
  },
  {
    id: 'sp-edm',
    name: 'Electricidade de Moçambique (EDM)',
    short: 'EDM',
    role: 'Energia & Iluminação Oficial',
    accent: '#F97316',
    logoBgClass: 'bg-white',
    competitions: ['Moçambola', 'Taça de Moçambique', 'Fases Provinciais'],
  },
  {
    id: 'sp-hcb',
    name: 'Hidroeléctrica de Cahora Bassa',
    short: 'HCB',
    role: 'Energia & Orgulho Nacional',
    accent: '#0284C7',
    logoBgClass: 'bg-white',
    competitions: ['Moçambola', 'Fases Provinciais'],
  },
  {
    id: 'sp-cfm',
    name: 'CFM',
    short: 'CFM',
    role: 'Portos e Caminhos de Ferro',
    accent: '#0B6633',
    logoBgClass: 'bg-[#005B2E]',
    competitions: ['Moçambola', 'Taça de Moçambique', 'Fases Provinciais'],
  },
  {
    id: 'sp-enh',
    name: 'ENH',
    short: 'ENH',
    role: 'Energia & Infra-estrutura',
    accent: '#0284C7',
    logoBgClass: 'bg-white',
    competitions: ['Moçambola', 'Nacional Sub-20', 'Liga Feminina'],
  },
];

const SPONSOR_IMAGE_MAP: Record<string, { src: string; alt: string }> = {
  'sp-edm': {
    src: '/assets/sponsors/edm.webp',
    alt: 'Electricidade de Moçambique, E.P. (EDM)',
  },
  'sp-tmcel': {
    src: '/assets/sponsors/tmcel.webp',
    alt: 'tmcel — Estamos Juntos',
  },
  'sp-cfm': {
    src: '/assets/sponsors/cfm.webp',
    alt: 'CFM — Ampliando Horizontes',
  },
  'sp-enh': {
    src: '/assets/sponsors/enh.webp',
    alt: 'ENH — Empresa Nacional de Hidrocarbonetos',
  },
  'sp-lam': {
    src: '/assets/sponsors/lam.webp',
    alt: 'LAM — Linhas Aéreas de Moçambique',
  },
  'sp-movitel': {
    src: '/assets/sponsors/movitel.webp',
    alt: 'Movitel',
  },
  'sp-vodacom': {
    src: '/assets/sponsors/vodacom.webp',
    alt: 'Vodacom',
  },
  'sp-hcb': {
    src: '/assets/sponsors/hcb.webp',
    alt: 'Hidroeléctrica de Cahora Bassa — O Orgulho de Moçambique',
  },
};

const SponsorLogoArtwork: React.FC<{ id: string }> = ({ id }) => {
  const asset = SPONSOR_IMAGE_MAP[id] || SPONSOR_IMAGE_MAP['sp-enh'];
  return (
    <img
      src={asset.src}
      alt={asset.alt}
      loading="eager"
      decoding="sync"
      fetchPriority="high"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain select-none p-1"
    />
  );
};

const FooterSponsorsSlider: React.FC<{ onNavigate?: (page: PortalPageId) => void }> = ({
  onNavigate,
}) => {
  const { t, tSponsorRole } = useMocambola();
  const [selectedSponsor, setSelectedSponsor] = useState<SponsorItem | null>(null);

  useEffect(() => {
    if (!selectedSponsor) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedSponsor(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedSponsor]);

  return (
    <div className="border-b border-white/10 bg-[#09111E] py-6">
      <div className="w-full px-4 sm:px-5 lg:px-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display font-extrabold text-sm text-white tracking-tight">
              {t('footer.sponsorsTitle')}
            </p>
            <p className="text-[11px] text-white/60">{t('footer.sponsorsSubtitle')}</p>
          </div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#F5C518]">
            {OFFICIAL_SPONSORS.length} Parceiros Oficiais
          </span>
        </div>

        <div className="max-w-7xl mx-auto grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          {OFFICIAL_SPONSORS.map((sp) => (
            <button
              key={sp.id}
              type="button"
              onClick={() => setSelectedSponsor(sp)}
              title={t('sponsorModal.clickHint')}
              className="group flex flex-col items-center text-center gap-2 min-w-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5C518] rounded-xl"
            >
              <div
                className={`w-full aspect-square ${sp.logoBgClass} rounded-xl border-2 border-white/25 group-hover:border-[#F5C518] overflow-hidden shadow-lg flex items-center justify-center transition-transform duration-150 group-hover:scale-[1.03]`}
              >
                <SponsorLogoArtwork id={sp.id} />
              </div>
              <div className="min-w-0 w-full px-0.5">
                <p className="font-display font-extrabold text-[11px] text-white group-hover:text-[#F5C518] group-hover:underline transition-colors truncate">
                  {sp.short}
                </p>
                <p className="text-[9px] font-bold uppercase tracking-wide text-[#F5C518]/90 truncate mt-0.5">
                  {tSponsorRole(sp.id, sp.role)}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Sponsor Moçambola Support Detail Modal */}
      {selectedSponsor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
          onClick={() => setSelectedSponsor(null)}
          role="dialog"
          aria-modal="true"
          aria-label={selectedSponsor.name}
        >
          <div
            className="relative w-full max-w-lg rounded-2xl bg-[#0B1220] text-white border border-white/15 shadow-2xl overflow-hidden my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Accent Top Stripe */}
            <div className="h-1.5 w-full" style={{ backgroundColor: selectedSponsor.accent }} />

            <div className="p-5 sm:p-6 space-y-5">
              {/* Header */}
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-4 min-w-0">
                  <div
                    className={`w-20 h-20 sm:w-24 sm:h-24 shrink-0 rounded-xl overflow-hidden border border-white/15 shadow-md flex items-center justify-center ${selectedSponsor.logoBgClass}`}
                  >
                    <SponsorLogoArtwork id={selectedSponsor.id} />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold uppercase tracking-wider text-[#F5C518]">
                      <Trophy className="w-3 h-3" />
                      <span>{t('sponsorModal.partnerBadge')}</span>
                    </span>
                    <h3 className="font-display font-extrabold text-xl text-white leading-tight mt-0.5">
                      {selectedSponsor.name}
                    </h3>
                    <p className="text-xs font-semibold text-emerald-300 mt-0.5">
                      {tSponsorRole(selectedSponsor.id, selectedSponsor.role)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSponsor(null)}
                  aria-label={t('common.close')}
                  className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Description */}
              <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                {t(`sponsorModal.${selectedSponsor.id}.desc`)}
              </p>

              {/* What they sponsor in Moçambola */}
              <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-2.5">
                <h4 className="font-display font-bold text-sm text-[#F5C518] uppercase tracking-wide">
                  {t('sponsorModal.supportsHeading')}
                </h4>
                <ul className="space-y-2 text-xs text-white/90">
                  {[1, 2, 3].map((n) => (
                    <li key={n} className="flex items-start gap-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 shrink-0" />
                      <span>{t(`sponsorModal.${selectedSponsor.id}.i${n}`)}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Supported Competitions */}
              <div className="space-y-2">
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/60">
                  {t('sponsorModal.compsHeading')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {selectedSponsor.competitions.map((compName) => (
                    <button
                      key={compName}
                      type="button"
                      onClick={() => {
                        setSelectedSponsor(null);
                        onNavigate?.('competitions');
                      }}
                      className="px-3 py-1 rounded-md bg-[#0B6633]/30 hover:bg-[#0B6633]/55 border border-emerald-400/35 text-emerald-200 text-xs font-bold transition-colors cursor-pointer"
                    >
                      {compName}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-2 flex justify-end border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setSelectedSponsor(null)}
                  className="px-4 py-1.5 rounded-lg bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-xs font-extrabold cursor-pointer transition-colors"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export const PortalFooter: React.FC<{
  onNavigate: (page: PortalPageId) => void;
  onOpenAdmin: () => void;
  onOpenSettings: () => void;
  onOpenAuth?: (mode?: 'register' | 'login', reason?: string) => void;
}> = ({ onNavigate, onOpenAdmin, onOpenSettings, onOpenAuth }) => {
  const { isStaffSession, language, setLanguage, t } = useMocambola();

  return (
    <footer className="bg-[#0B1220] text-white/75 border-t border-white/10">
      <div className="border-b border-white/10 bg-[#070C17] py-2.5">
        <div className="w-full px-4 sm:px-5 lg:px-6 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-white/75">
            <Globe className="w-4 h-4 text-[#F5C518]" />
            <span className="font-semibold text-white">{t('chrome.officialLanguages')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {AFRICAN_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setLanguage(lang.code)}
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer ${
                  language === lang.code
                    ? 'bg-[#0B6633] text-white font-bold ring-1 ring-[#F5C518]/60'
                    : 'text-white/70 hover:text-white hover:bg-white/10'
                }`}
                title={lang.countries}
              >
                {lang.flag} {lang.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <FooterSponsorsSlider onNavigate={onNavigate} />

      <div className="w-full px-4 sm:px-5 lg:px-6 py-10">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] gap-8 pb-8 border-b border-white/10 items-start">
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <BrandMark size={38} />
              <div>
                <MocambolaWordmark className="text-xl text-white leading-none" />
                <span className="text-[11px] text-white/60 block mt-0.5">{t('footer.tagline')}</span>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-white/60 max-w-sm mt-3">{t('chrome.footerDesc')}</p>
          </div>

          <div>
            <h4 className="font-display font-bold text-sm text-white mb-3">{t('footer.navigation')}</h4>
            <ul className="space-y-2 text-xs">
              {(
                [
                  [t('nav.home'), 'home'],
                  [t('nav.news'), 'news'],
                  [t('nav.clubs'), 'clubs'],
                  [t('nav.competitions'), 'competitions'],
                  [t('nav.calendar'), 'matches'],
                ] as [string, PortalPageId][]
              ).map(([label, page]) => (
                <li key={page}>
                  <button
                    type="button"
                    onClick={() => onNavigate(page)}
                    className="hover:text-[#F5C518] transition-colors cursor-pointer"
                  >
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-display font-bold text-sm text-white mb-3">{t('footer.info')}</h4>
            <ul className="space-y-2 text-xs">
              <li>
                <button type="button" onClick={onOpenSettings} className="hover:text-[#F5C518] transition-colors cursor-pointer">
                  {t('settings.footerLink')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('matches')} className="hover:text-[#F5C518] transition-colors cursor-pointer">
                  {t('home.upcomingMatches')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('transfers')} className="hover:text-[#F5C518] transition-colors cursor-pointer">
                  {t('chrome.transferMarket')}
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onNavigate('media')} className="hover:text-[#F5C518] transition-colors cursor-pointer">
                  {t('chrome.mediaHighlights')}
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() =>
                    isStaffSession
                      ? onOpenAdmin()
                      : onOpenAuth
                      ? onOpenAuth('login', t('chrome.openInstPanel'))
                      : onNavigate('home')
                  }
                  className="hover:text-[#F5C518] transition-colors cursor-pointer"
                >
                  {isStaffSession ? t('chrome.openInstPanel') : t('chrome.instAccess')}
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="font-display font-bold text-sm text-white mb-3">{t('footer.followUs')}</h4>
            <div className="flex items-center gap-2">
              {[
                { label: 'Facebook', bg: 'bg-[#1877F2]', glyph: 'f' },
                { label: 'Instagram', bg: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF]', glyph: '◎' },
                { label: 'YouTube', bg: 'bg-[#FF0000]', glyph: '▶' },
                { label: 'X', bg: 'bg-[#1F2937]', glyph: '𝕏' },
              ].map((soc) => (
                <button
                  key={soc.label}
                  type="button"
                  onClick={() => onNavigate('media')}
                  title={soc.label}
                  aria-label={soc.label}
                  className={`w-8 h-8 rounded-full ${soc.bg} text-white text-xs font-bold flex items-center justify-center hover:scale-110 transition-transform cursor-pointer`}
                >
                  {soc.glyph}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-3.5">
            <div className="flex items-center gap-3">
              <div className="w-14 h-14 rounded-full bg-[#F7F7F7] border-2 border-[#F5C518]/75 p-1 flex items-center justify-center shrink-0 overflow-hidden shadow-md">
                <img
                  src="/assets/aistudio/image_61384d49.png"
                  alt="Federação Moçambicana de Futebol (FMF)"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain select-none"
                />
              </div>
              <div>
                <p className="font-display font-extrabold text-base text-white leading-none">FMF</p>
                <p className="text-[10px] text-white/65 leading-tight mt-0.5 max-w-[140px]">
                  {t('chrome.fmfFull')}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-white border-2 border-[#F5C518]/65 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-md">
                <img
                  src="/assets/aistudio/Emblema_FIFA_FC_Mundo_do_Futebol_e4ac025f.png"
                  alt="FIFA — World of Football"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain select-none"
                />
              </div>
              <div>
                <p className="font-display font-extrabold text-sm text-white leading-none">FIFA</p>
                <p className="text-[10px] text-white/65 leading-tight mt-0.5 max-w-[140px]">
                  World of Football
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-start">
              <div className="w-12 h-12 rounded-full bg-white border-2 border-emerald-400/70 p-0.5 flex items-center justify-center shrink-0 overflow-hidden shadow-md">
                <img
                  src="/assets/aistudio/Emblema_CAF_Champions_League_em_3D_8bdecfc2.png"
                  alt="CAF"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-contain select-none"
                />
              </div>
              <div>
                <p className="font-display font-extrabold text-sm text-white leading-none">
                  CAF
                </p>
                <p className="text-[10px] text-white/65 leading-tight mt-0.5 max-w-[140px]">
                  Afiliação Continental
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <p>{t('chrome.copyright')}</p>
          <p>{t('settings.rightsOwner')}</p>
        </div>
      </div>
    </footer>
  );
};
