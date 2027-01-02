import { useEffect, useState } from 'react';
import { AdminShell } from './components/admin/AdminShell';
import { AdminNavigationTarget } from './components/admin/adminMenuConfig';
import { AfricanLeaguePage } from './components/portal/AfricanLeaguePage';
import { ClubTabId } from './components/portal/ClubExclusivePortal';
import { ClubsPage, PlayersPage } from './components/portal/ClubsPlayersPages';
import {
  CompetitionsPage,
  MediaPage,
  NewsPage,
  TransfersPage,
} from './components/portal/ContentPages';
import {
  MatchesPage,
  StandingsPage,
  StatsPage,
} from './components/portal/MatchesStandingsPages';
import { PortalFooter, PortalHeader } from './components/portal/PortalChrome';
import { PortalHome } from './components/portal/PortalHome';
import { LeagueDedicatedPage } from './components/portal/LeagueDedicatedPage';
import {
  ChangeFavoriteTeamModal,
  PublicAuthModal,
} from './components/portal/PublicAuthModal';
import {
  LiveNotificationToasts,
  RealTimeNotificationsDrawer,
} from './components/portal/RealTimeNotifications';
import {
  MatchDetailModal,
  MediaDetailModal,
  NewsDetailModal,
  PlayerDetailModal,
} from './components/shared/DetailModals';
import { AppSettingsModal, AppUpdateToast, SettingsTabId } from './components/shared/AppSettingsModal';
import { MocambolaProvider, useMocambola } from './store/MocambolaContext';
import { OfflineIndicator, PWAInstallGate } from './components/shared/PWAInstall';
import { useAppUpdates } from './hooks/useAppUpdates';
import { LeagueLevel, Match, MediaItem, NewsArticle, Player, PortalPageId, SystemNotification } from './types';
import { PostLoginLeagueModal } from './components/admin/LeagueSelectorBar';
import { isInstitutionalRole } from './utils/auth';
import { UnderDevelopmentGuard } from './components/shared/UnderDevelopmentGuard';
import {
  isCompetitionBlockedForPublic,
  isLeagueLevelBlockedForPublic,
} from './utils/competitionEngine';
import { ClubCrest, OFFICIAL_CLUB_LOGOS, resolveEmblemKey } from './components/shared/ClubCrest';
import { MocambolaAccessBoard } from './components/shared/MocambolaAccessBoard';

const CLUB_SCOPED_ROLES = new Set([
  'Administrador do Clube',
  'Editor do Clube',
  'Treinador',
  'TI do Clube',
]);

const VALID_PAGES: PortalPageId[] = [
  'home',
  'league',
  'matches',
  'standings',
  'stats',
  'clubs',
  'players',
  'competitions',
  'access_pathway',
  'african_league',
  'transfers',
  'news',
  'media',
];

const VALID_CLUB_TABS: ClubTabId[] = [
  'visao',
  'calendario',
  'resultados',
  'plantel',
  'estatisticas',
  'noticias',
  'historia',
];

const VALID_LEAGUES: LeagueLevel[] = ['nacional', 'provincial', 'distrital', 'escolar'];

interface PersistedNav {
  page: PortalPageId;
  leagueLevel: LeagueLevel;
  clubId: string | null;
  clubTab: ClubTabId;
  competitionId?: string;
  matchesTab: 'hoje' | 'direto' | 'resultados' | 'calendario';
}

function readInitialNav(): PersistedNav {
  const fallback: PersistedNav = {
    page: 'home',
    leagueLevel: 'nacional',
    clubId: null,
    clubTab: 'visao',
    competitionId: undefined,
    matchesTab: 'calendario',
  };

  try {
    const hash = window.location.hash.replace(/^#/, '');
    if (hash) {
      const params = new URLSearchParams(hash);
      const p = params.get('page') as PortalPageId | null;
      const lv = params.get('league') as LeagueLevel | null;
      const c = params.get('club');
      const t = params.get('tab') as ClubTabId | null;
      const comp = params.get('comp') || undefined;
      const mtab = params.get('mtab') as PersistedNav['matchesTab'] | null;
      if (p && VALID_PAGES.includes(p)) {
        return {
          page: p,
          leagueLevel: lv && VALID_LEAGUES.includes(lv) ? lv : 'nacional',
          clubId: c || null,
          clubTab: t && VALID_CLUB_TABS.includes(t) ? t : 'visao',
          competitionId: comp,
          matchesTab: mtab && ['hoje', 'direto', 'resultados', 'calendario'].includes(mtab) ? mtab : 'calendario',
        };
      }
    }
  } catch {
    // ignore hash errors
  }
  return fallback;
}

function MocambolaApp() {
  const { state, language, t, setActiveLeagueScope, activeUser, isStaffSession } = useMocambola();
  const [initial] = useState<PersistedNav>(() => readInitialNav());
  const [mode, setMode] = useState<'portal' | 'admin'>('portal');
  const [page, setPage] = useState<PortalPageId>(initial.page);
  const [selectedLeagueLevel, setSelectedLeagueLevel] = useState<LeagueLevel>(initial.leagueLevel);
  const [matchesTab, setMatchesTab] = useState<'hoje' | 'direto' | 'resultados' | 'calendario'>(initial.matchesTab);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(initial.clubId);
  const [clubTab, setClubTab] = useState<ClubTabId>(initial.clubTab);
  const [selectedCompetitionId, setSelectedCompetitionId] = useState<string | undefined>(initial.competitionId);

  // Shared modals
  const [activeMatch, setActiveMatch] = useState<Match | null>(null);
  const [activeNews, setActiveNews] = useState<NewsArticle | null>(null);
  const [activeMedia, setActiveMedia] = useState<MediaItem | null>(null);
  const [activePlayer, setActivePlayer] = useState<Player | null>(null);

  // Public account, favorite team & real-time notifications UI
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'register' | 'login'>('register');
  const [authModalReason, setAuthModalReason] = useState<string | undefined>(undefined);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [changeTeamOpen, setChangeTeamOpen] = useState(false);
  const [leagueChooserOpen, setLeagueChooserOpen] = useState(false);
  const [adminTarget, setAdminTarget] = useState<(AdminNavigationTarget & { nonce: number }) | null>(null);

  const openAdminWorkspace = (target?: AdminNavigationTarget) => {
    if (target) {
      setAdminTarget({ ...target, nonce: Date.now() });
    }
    setMode('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Settings & PWA update notifications
  const appUpdates = useAppUpdates();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<SettingsTabId>('updates');

  const openSettings = (tab: SettingsTabId = 'updates') => {
    setSettingsTab(tab);
    setSettingsOpen(true);
  };

  const openAuth = (nextMode: 'register' | 'login' = 'register', reason?: string) => {
    setAuthModalMode(nextMode);
    setAuthModalReason(reason);
    setAuthModalOpen(true);
  };

  // Sync navigation state to URL hash so links and back/forward work cleanly
  useEffect(() => {
    try {
      const params = new URLSearchParams();
      params.set('page', page);
      if (page === 'league') {
        params.set('league', selectedLeagueLevel);
      }
      if (page === 'clubs' && selectedClubId) {
        params.set('club', selectedClubId);
        params.set('tab', clubTab);
      }
      if (selectedCompetitionId) {
        params.set('comp', selectedCompetitionId);
      }
      if (page === 'matches') {
        params.set('mtab', matchesTab);
      }
      const nextHash = `#${params.toString()}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
    } catch {
      // ignore
    }
  }, [page, selectedLeagueLevel, selectedClubId, clubTab, selectedCompetitionId, matchesTab]);

  // Listen for browser back/forward hash changes
  useEffect(() => {
    const onHashChange = () => {
      const next = readInitialNav();
      setPage(next.page);
      setSelectedLeagueLevel(next.leagueLevel);
      setSelectedClubId(next.clubId);
      setClubTab(next.clubTab);
      setSelectedCompetitionId(next.competitionId);
      setMatchesTab(next.matchesTab);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = (
    nextPage: PortalPageId,
    opts?: {
      matchesTab?: 'hoje' | 'direto' | 'resultados' | 'calendario';
      clubId?: string | null;
      clubTab?: ClubTabId;
      competitionId?: string;
      leagueLevel?: LeagueLevel;
    }
  ) => {
    setMode('portal');
    setPage(nextPage);
    if (opts?.leagueLevel) {
      setSelectedLeagueLevel(opts.leagueLevel);
    }
    if (opts?.matchesTab) setMatchesTab(opts.matchesTab);
    else if (nextPage === 'matches') setMatchesTab('calendario');
    if (opts && 'clubId' in opts) {
      setSelectedClubId(opts.clubId ?? null);
    } else if (nextPage !== 'clubs') {
      setSelectedClubId(null);
    }
    if (opts?.clubTab) {
      setClubTab(opts.clubTab);
    } else if (opts?.clubId && opts.clubId !== selectedClubId) {
      setClubTab('visao');
    }
    setSelectedCompetitionId(opts?.competitionId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openClubPortal = (clubId: string | null, tab: ClubTabId = 'visao') => {
    if (!clubId) {
      navigate('clubs', { clubId: null });
      return;
    }
    navigate('clubs', { clubId, clubTab: tab });
  };

  const handleNavigateNotification = (n: SystemNotification) => {
    if (n.matchId) {
      const m = state.matches.find((item) => item.id === n.matchId);
      if (m) {
        setActiveMatch(m);
        return;
      }
      navigate('matches', { matchesTab: 'direto' });
      return;
    }
    if (n.newsId) {
      const article = state.news.find((item) => item.id === n.newsId);
      if (article) {
        setActiveNews(article);
        return;
      }
      navigate('news');
      return;
    }
    if (n.mediaId) {
      const med = state.media.find((item) => item.id === n.mediaId);
      if (med) {
        setActiveMedia(med);
        return;
      }
      navigate('media');
      return;
    }
    if (n.type === 'transferencia') {
      navigate('transfers');
      return;
    }
    if (n.clubIds && n.clubIds[0]) {
      openClubPortal(n.clubIds[0]);
      return;
    }
    navigate('home');
  };


  const [watermarkImgFailed, setWatermarkImgFailed] = useState(false);

  // Use the club's own logo as background watermark inside a club page or for club-scoped staff;
  // visitors on general pages and the federation/global admin keep the Moçambola logo.
  const watermarkClub =
    mode === 'portal' && page === 'clubs' && selectedClubId
      ? state.clubs.find((c) => c.id === selectedClubId) || null
      : mode === 'admin' &&
          isStaffSession &&
          activeUser &&
          CLUB_SCOPED_ROLES.has(activeUser.role) &&
          activeUser.clubId
        ? state.clubs.find((c) => c.id === activeUser.clubId) || null
        : null;

  const watermarkKey = watermarkClub
    ? resolveEmblemKey(watermarkClub.id, watermarkClub.shortName)
    : null;
  const watermarkClubLogoUrl = watermarkClub
    ? watermarkClub.logoUrl || (watermarkKey ? OFFICIAL_CLUB_LOGOS[watermarkKey] : undefined) || null
    : null;

  useEffect(() => {
    setWatermarkImgFailed(false);
  }, [watermarkClubLogoUrl]);

  return (
    <div
      className="relative min-h-screen flex flex-col bg-[#FAFAFA] text-[#111318] overflow-x-clip"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Background: selected club logo when inside a club, full-area Estádio Nacional do Zimpeto for visitors & federation */}
      <div
        className="pointer-events-none fixed inset-0 flex items-center justify-center z-0 overflow-hidden"
        aria-hidden="true"
      >
        {watermarkClub ? (
          watermarkClubLogoUrl && !watermarkImgFailed ? (
            <img
              key={watermarkClub.id}
              src={watermarkClubLogoUrl}
              alt=""
              onError={() => setWatermarkImgFailed(true)}
              className="w-[620px] max-w-[80vw] max-h-[80vh] object-contain select-none transition-opacity duration-300"
              style={{ opacity: 0.14 }}
            />
          ) : (
            <div
              className="flex items-center justify-center select-none transition-opacity duration-300"
              style={{ opacity: 0.14 }}
            >
              <ClubCrest
                clubId={watermarkClub.id}
                logoUrl={watermarkClub.logoUrl}
                shortName={watermarkClub.shortName}
                primaryColor={watermarkClub.primaryColor}
                secondaryColor={watermarkClub.secondaryColor}
                shieldStyle={watermarkClub.shieldStyle}
                size={460}
                className="max-w-[76vw] max-h-[76vh]"
              />
            </div>
          )
        ) : (
          <div className="relative w-full h-full">
            <img
              src="/assets/aistudio/Est_dio_de_zimpeto_1_f6d62f8b.png"
              alt=""
              decoding="async"
              className="absolute inset-0 w-full h-full object-cover object-[50%_42%] scale-105 blur-md opacity-45 select-none"
            />
            <img
              src="/assets/aistudio/Est_dio_de_zimpeto_1_f6d62f8b.png"
              alt=""
              decoding="async"
              className="relative z-[1] w-full h-full zimpeto-bg-fit opacity-55 select-none"
            />
            <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-white/35 via-white/30 to-white/45" />
          </div>
        )}
      </div>

      <div className="relative z-10 flex flex-col min-h-screen">
        <PortalHeader
          activePage={page}
          activeLeaguePage={page === 'league' ? selectedLeagueLevel : undefined}
          activeMatchesTab={matchesTab}
          isAdminMode={mode === 'admin'}
          updateAvailable={appUpdates.updateAvailable}
          onNavigate={navigate}
          onOpenAdmin={openAdminWorkspace}
          onOpenSettings={() => openSettings('updates')}
          onOpenAuth={openAuth}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenChangeTeam={() => setChangeTeamOpen(true)}
        />

        {mode === 'admin' ? (
          <AdminShell
            requestedTarget={adminTarget}
            onOpenPublicClub={(clubId) => {
              setMode('portal');
              openClubPortal(clubId, 'visao');
            }}
            onExitAdmin={() => {
              setMode('portal');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        ) : (
        <main className="flex-1">
          {(() => {
            const activeComp = selectedCompetitionId
              ? state.competitions.find((c) => c.id === selectedCompetitionId)
              : undefined;
            const leagueLabels: Record<LeagueLevel, string> = {
              nacional: 'Moçambola / Nacional',
              provincial: 'Campeonatos Provinciais',
              distrital: 'Campeonatos Distritais',
              escolar: 'Jogos Escolares',
            };

            if (page === 'league' && isLeagueLevelBlockedForPublic(selectedLeagueLevel, state)) {
              return (
                <UnderDevelopmentGuard
                  competitionName={leagueLabels[selectedLeagueLevel]}
                  onGoHome={() => navigate('home')}
                />
              );
            }
            if (page === 'african_league' && isLeagueLevelBlockedForPublic('africano', state)) {
              return (
                <UnderDevelopmentGuard
                  competitionName="Competições Internas FMF"
                  onGoHome={() => navigate('home')}
                />
              );
            }
            if (
              (page === 'standings' || page === 'matches' || page === 'stats') &&
              activeComp &&
              isCompetitionBlockedForPublic(activeComp, state)
            ) {
              return (
                <UnderDevelopmentGuard
                  competitionName={activeComp.name}
                  onGoHome={() => navigate('home')}
                />
              );
            }

            return (
              <>
                {page === 'home' && (
                  <PortalHome
                    onNavigate={navigate}
                    onOpenAdmin={() => setMode('admin')}
                    onSelectMatch={setActiveMatch}
                    onSelectNews={setActiveNews}
                    onSelectMedia={setActiveMedia}
                    onSelectPlayer={setActivePlayer}
                    onOpenAuth={openAuth}
                    onOpenNotifications={() => setNotificationsOpen(true)}
                    onOpenChangeTeam={() => setChangeTeamOpen(true)}
                  />
                )}
                {page === 'league' && (
                  <LeagueDedicatedPage
                    league={selectedLeagueLevel}
                    onSwitchLeague={(lv) => navigate('league', { leagueLevel: lv })}
                    onBackHome={() => navigate('home')}
                    onSelectClub={(id) => openClubPortal(id)}
                    onSelectPlayer={setActivePlayer}
                    onSelectMatch={setActiveMatch}
                    onSelectNews={setActiveNews}
                    onSelectMedia={setActiveMedia}
                    onOpenAdmin={(lv) => {
                      setActiveLeagueScope(lv);
                      setMode('admin');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}
                {page === 'matches' && (
                  <MatchesPage
                    initialTab={matchesTab}
                    initialCompetitionId={selectedCompetitionId}
                    onSelectMatch={setActiveMatch}
                    onSelectClub={(id) => openClubPortal(id)}
                    onRequireAuth={(reason) => openAuth('register', reason)}
                  />
                )}
                {page === 'news' && <NewsPage onSelectNews={setActiveNews} />}
                {page === 'standings' && (
                  <StandingsPage
                    initialCompetitionId={selectedCompetitionId}
                    onSelectClub={(id) => openClubPortal(id)}
                    onSelectMatch={setActiveMatch}
                  />
                )}
                {page === 'stats' && (
                  <StatsPage
                    initialCompetitionId={selectedCompetitionId}
                    onSelectPlayer={setActivePlayer}
                    onSelectClub={(id) => openClubPortal(id)}
                  />
                )}
                {page === 'clubs' && (
                  <ClubsPage
                    selectedClubId={selectedClubId}
                    activeTab={clubTab}
                    onChangeTab={setClubTab}
                    onSelectClub={(id) => openClubPortal(id, 'visao')}
                    onSelectPlayer={setActivePlayer}
                    onSelectMatch={setActiveMatch}
                    onOpenStandings={(compId) => navigate('standings', { competitionId: compId })}
                    onSelectNews={setActiveNews}
                    onSelectMedia={setActiveMedia}
                  />
                )}
                {page === 'players' && (
                  <PlayersPage
                    onSelectPlayer={setActivePlayer}
                    onSelectClub={(id) => openClubPortal(id)}
                  />
                )}
                {page === 'competitions' && (
                  <CompetitionsPage
                    initialCategory="all"
                    onOpenStandings={(id) => navigate('standings', { competitionId: id })}
                    onOpenMatches={(id) => navigate('matches', { competitionId: id })}
                    onOpenAccessPathway={() => navigate('access_pathway')}
                    onOpenAdmin={() => setMode('admin')}
                  />
                )}
                {page === 'access_pathway' && (
                  <MocambolaAccessBoard
                    mode="public"
                    onSelectClub={(id) => openClubPortal(id)}
                    onOpenStandings={(id) => navigate('standings', { competitionId: id })}
                  />
                )}
                {page === 'african_league' && (
                  <CompetitionsPage
                    initialCategory="all"
                    onOpenStandings={(id) => navigate('standings', { competitionId: id })}
                    onOpenMatches={(id) => navigate('matches', { competitionId: id })}
                    onOpenAccessPathway={() => navigate('access_pathway')}
                    onOpenAdmin={() => setMode('admin')}
                  />
                )}
                {page === 'transfers' && (
                  <TransfersPage onSelectClub={(id) => openClubPortal(id)} />
                )}
                {page === 'media' && <MediaPage onSelectMedia={setActiveMedia} />}
              </>
            );
          })()}
        </main>
        )}

        <PortalFooter
          onNavigate={(p) => navigate(p)}
          onOpenAdmin={() => setMode('admin')}
          onOpenSettings={() => openSettings('about')}
          onOpenAuth={openAuth}
        />
      </div>

      <AppUpdateToast
        visible={appUpdates.updateAvailable && !appUpdates.bannerDismissed && !settingsOpen}
        applying={appUpdates.applying}
        onApply={() => {
          void appUpdates.applyUpdate();
        }}
        onOpenSettings={() => openSettings('updates')}
        onDismiss={appUpdates.dismissBanner}
      />

      <AppSettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        updateAvailable={appUpdates.updateAvailable}
        offlineReady={appUpdates.offlineReady}
        checking={appUpdates.checking}
        applying={appUpdates.applying}
        lastCheckedAt={appUpdates.lastCheckedAt}
        checkStatus={appUpdates.checkStatus}
        version={appUpdates.version}
        buildDate={appUpdates.buildDate}
        buildId={appUpdates.buildId}
        onCheckUpdates={appUpdates.checkForUpdates}
        onApplyUpdate={appUpdates.applyUpdate}
      />

      {activeMatch && (
        <MatchDetailModal
          match={activeMatch}
          onClose={() => setActiveMatch(null)}
          onSelectClub={(id) => openClubPortal(id)}
          onRequireAuth={() => openAuth('register', t('modal.matchStats'))}
        />
      )}
      {activeNews && (
        <NewsDetailModal article={activeNews} onClose={() => setActiveNews(null)} />
      )}
      {activeMedia && (
        <MediaDetailModal item={activeMedia} onClose={() => setActiveMedia(null)} />
      )}
      {activePlayer && (
        <PlayerDetailModal
          player={activePlayer}
          onClose={() => setActivePlayer(null)}
          onSelectClub={(id) => openClubPortal(id)}
        />
      )}

      <PublicAuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        reasonTitle={authModalReason}
        onClose={() => setAuthModalOpen(false)}
        onAuthSuccess={(user) => {
          if (isInstitutionalRole(user.role)) {
            setLeagueChooserOpen(true);
          }
        }}
        onContinueBasic={(target) =>
          target === 'news'
            ? navigate('news')
            : navigate('matches', { matchesTab: 'resultados' })
        }
      />

      <PostLoginLeagueModal
        open={leagueChooserOpen}
        onClose={() => setLeagueChooserOpen(false)}
        onSelectLeague={(league, territory, targetModule) => {
          setActiveLeagueScope(league, territory);
          if (targetModule) {
            setAdminTarget({ moduleId: targetModule, nonce: Date.now() });
          }
          setLeagueChooserOpen(false);
          setMode('admin');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <ChangeFavoriteTeamModal
        open={changeTeamOpen}
        onClose={() => setChangeTeamOpen(false)}
      />

      <RealTimeNotificationsDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        onNavigateNotification={handleNavigateNotification}
      />

      <LiveNotificationToasts onNavigateNotification={handleNavigateNotification} />
    </div>
  );
}

export default function App() {
  return (
    <MocambolaProvider>
      <PWAInstallGate>
        <MocambolaApp />
      </PWAInstallGate>
      <OfflineIndicator />
    </MocambolaProvider>
  );
}
