import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Maximize2,
  Minimize2,
  Monitor,
  ShieldAlert,
  Shirt,
  User,
  X,
} from 'lucide-react';
import { useLiveNow } from '../../hooks/useLiveNow';
import { useMocambola } from '../../store/MocambolaContext';
import { Match, MatchEvent, MediaItem, NewsArticle, Player } from '../../types';
import { computePlayerDisciplineSummary, getClubPrimaryCompetition } from '../../utils/disciplineEngine';
import { getLiveMatchClock } from '../../utils/football';
import {
  formatCareerHistoryLine,
  getPlayerRegistrationStatus,
  getPlayerVerification,
  REGISTRATION_STATUS_LABELS,
  VERIFICATION_META,
} from '../../utils/dataVerification';
import { ClubCrest } from './ClubCrest';
import { EditorialVisual } from './EditorialVisual';
import { BrandMark } from './BrandMark';

interface ModalShellProps {
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  maxWidth?: string;
}

const ModalShell: React.FC<ModalShellProps & { fullScreen?: boolean; onToggleFullScreen?: () => void }> = ({
  onClose,
  title,
  children,
  maxWidth = 'max-w-2xl',
  fullScreen = false,
  onToggleFullScreen,
}) => {
  const { t } = useMocambola();
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 overflow-y-auto ${
        fullScreen ? 'p-0 sm:p-0' : ''
      }`}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`relative w-full bg-white text-[#111318] rounded-md border border-[#E4E6EB] shadow-2xl overflow-hidden my-auto flex flex-col transition-all duration-300 ${
          fullScreen
            ? 'max-w-none w-screen h-screen rounded-none max-h-none h-full'
            : 'max-h-[90vh]'
        }`}
        style={{
          maxWidth: fullScreen ? '100vw' : maxWidth === 'max-w-xl' ? '36rem' : '42rem',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E4E6EB] shrink-0 bg-[#F8FAFC]">
          <div className="flex items-center gap-2.5 min-w-0 pr-4">
            <BrandMark size={22} />
            <h2 className="font-display font-bold text-lg tracking-tight truncate">{title}</h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {onToggleFullScreen && (
              <button
                type="button"
                onClick={onToggleFullScreen}
                className="p-1.5 rounded text-[#5A6270] hover:text-[#111318] hover:bg-[#E2E8F0] transition-colors cursor-pointer"
                title={fullScreen ? t('common.exitFullScreen') : t('common.fullScreen')}
                aria-label={fullScreen ? t('common.exitFullScreen') : t('common.fullScreen')}
              >
                {fullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded text-[#5A6270] hover:text-[#111318] hover:bg-[#E2E8F0] transition-colors cursor-pointer"
              aria-label={t('common.close')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
        <div className="overflow-y-auto p-4 sm:p-8 flex-1">{children}</div>
      </div>
    </div>
  );
};

const SoccerBallIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10.2" fill="#FFFFFF" stroke="#0B1220" strokeWidth="1.2" />
    <polygon points="12,7.2 15.6,9.8 14.2,14 9.8,14 8.4,9.8" fill="#0B1220" />
    <path d="M12 1.8v5.4M15.6 9.8l5-1.5M14.2 14l3.5 5M9.8 14l-3.5 5M8.4 9.8l-5-1.5" stroke="#0B1220" strokeWidth="1.1" />
  </svg>
);

const WhistleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M15.5 7.5 18 5" />
    <path d="M11 6.5V4" />
    <path d="M21 10h-2" />
    <path d="M3 13.5a4.5 4.5 0 0 1 4.5-4.5H15a3 3 0 0 1 2.2 5l-5.2 5.2A5.5 5.5 0 0 1 3 13.5Z" />
    <circle cx="8" cy="13.5" r="1.5" fill="currentColor" stroke="none" />
  </svg>
);

const StadiumIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <ellipse cx="12" cy="9" rx="9" ry="3.6" />
    <path d="M3 9v6c0 2 4 3.6 9 3.6s9-1.6 9-3.6V9" />
    <path d="M7.5 12.1v6.1M16.5 12.1v6.1M12 12.6v6" />
  </svg>
);

export const MatchDetailModal: React.FC<{
  match: Match;
  onClose: () => void;
  onSelectClub?: (clubId: string) => void;
  onRequireAuth?: () => void;
}> = ({ match: initialMatch, onClose, onSelectClub }) => {
  const {
    state,
    t,
    tDate,
    tStatus,
    tEvent,
    tComp,
    tDynamic,
    getClub,
    getCompetition,
    getStadium,
    getReferee,
  } = useMocambola();

  // Always read the live match object so real-time delegate updates appear instantly
  const match = state.matches.find((m) => m.id === initialMatch.id) || initialMatch;
  const [activeTab, setActiveTab] = useState<'summary' | 'stats' | 'teams'>('summary');
  const [showAllEvents, setShowAllEvents] = useState(false);

  const home = getClub(match.homeClubId);
  const away = getClub(match.awayClubId);
  const rawComp = getCompetition(match.competitionId);
  const comp = rawComp ? tComp(rawComp) : undefined;
  const stadium = getStadium(match.stadiumId);
  const referee = getReferee(match.refereeId);

  const nowMs = useLiveNow(match.status === 'em_direto' && !match.livePausedAt);
  const liveClock = match.status === 'em_direto' ? getLiveMatchClock(match, nowMs) : null;

  const maxMinutes = 90 + Math.max(0, match.extraTimeMinutes ?? 0);
  const progressPct = useMemo(() => {
    if (match.status === 'terminado') return 100;
    if (match.status === 'agendado') return 0;
    const min = liveClock?.minute ?? (match.minute || 1);
    return Math.max(2, Math.min(100, (min / maxMinutes) * 100));
  }, [match.status, match.minute, liveClock?.minute, maxMinutes]);

  // Compute running score chronologically, then display newest events first
  const timelineRows = useMemo(() => {
    const chrono = [...match.events].sort((a, b) => a.minute - b.minute);
    let h = 0;
    let a = 0;
    const withScore = chrono.map((ev) => {
      if (ev.type === 'golo' || ev.type === 'penalti') {
        if (ev.clubId === match.homeClubId) h += 1;
        else if (ev.clubId === match.awayClubId) a += 1;
      } else if (ev.type === 'autogolo') {
        if (ev.clubId === match.homeClubId) a += 1;
        else if (ev.clubId === match.awayClubId) h += 1;
      }
      return { ev, scoreAfter: `${h} - ${a}` };
    });
    return withScore.reverse();
  }, [match.events, match.homeClubId, match.awayClubId]);

  const visibleRows = showAllEvents ? timelineRows : timelineRows.slice(0, 4);

  // Match event counts for the Statistics tab
  const eventCounts = useMemo(() => {
    const count = (clubId: string, types: MatchEvent['type'][]) =>
      match.events.filter((e) => !e.annulled && e.clubId === clubId && types.includes(e.type)).length;
    return {
      homeGoals: match.homeScore,
      awayGoals: match.awayScore,
      homeYellow: count(match.homeClubId, ['amarelo', 'segundo_amarelo']),
      awayYellow: count(match.awayClubId, ['amarelo', 'segundo_amarelo']),
      homeRed: count(match.homeClubId, ['vermelho', 'segundo_amarelo']),
      awayRed: count(match.awayClubId, ['vermelho', 'segundo_amarelo']),
      homeFouls: count(match.homeClubId, ['falta']),
      awayFouls: count(match.awayClubId, ['falta']),
      homeSubs: count(match.homeClubId, ['substituicao']),
      awaySubs: count(match.awayClubId, ['substituicao']),
    };
  }, [match.events, match.homeClubId, match.awayClubId, match.homeScore, match.awayScore]);

  const statsRows = useMemo(() => {
    const rows: { label: string; h: number; a: number; suffix?: string }[] = [];
    if (match.homePossession !== undefined) {
      rows.push({ label: t('modal.possession'), h: match.homePossession, a: 100 - match.homePossession, suffix: '%' });
    }
    if (match.homeShots !== undefined || match.awayShots !== undefined) {
      rows.push({ label: t('modal.totalShots'), h: match.homeShots ?? 0, a: match.awayShots ?? 0 });
    }
    if (match.homeCorners !== undefined || match.awayCorners !== undefined) {
      rows.push({ label: t('modal.corners'), h: match.homeCorners ?? 0, a: match.awayCorners ?? 0 });
    }
    rows.push(
      { label: t('matchPanel.foulsStat'), h: eventCounts.homeFouls, a: eventCounts.awayFouls },
      { label: t('matchPanel.yellowsStat'), h: eventCounts.homeYellow, a: eventCounts.awayYellow },
      { label: t('matchPanel.redsStat'), h: eventCounts.homeRed, a: eventCounts.awayRed },
      { label: t('matchPanel.subsStat'), h: eventCounts.homeSubs, a: eventCounts.awaySubs }
    );
    return rows;
  }, [match.homePossession, match.homeShots, match.awayShots, match.homeCorners, match.awayCorners, eventCounts, t]);

  const getTeamSquad = (clubId: string, calledUpIds?: string[]) => {
    const posRank: Record<string, number> = { GR: 0, DEF: 1, MED: 2, AVA: 3 };
    const clubPlayers = state.players
      .filter((p) => p.clubId === clubId)
      .sort(
        (a, b) =>
          (posRank[a.position] ?? 9) - (posRank[b.position] ?? 9) ||
          (a.number ?? 99) - (b.number ?? 99) ||
          a.name.localeCompare(b.name)
      );
    if (calledUpIds && calledUpIds.length > 0) {
      const set = new Set(calledUpIds);
      const filtered = clubPlayers.filter((p) => set.has(p.id));
      if (filtered.length > 0) return { players: filtered, isCalledUp: true };
    }
    return { players: clubPlayers.slice(0, 11), isCalledUp: false };
  };

  const homeSquad = useMemo(
    () => getTeamSquad(match.homeClubId, match.homeCalledUpIds),
    [state.players, match.homeClubId, match.homeCalledUpIds]
  );
  const awaySquad = useMemo(
    () => getTeamSquad(match.awayClubId, match.awayCalledUpIds),
    [state.players, match.awayClubId, match.awayCalledUpIds]
  );

  const playerEventBadges = (player: Player) => {
    return match.events.filter(
      (ev) => (ev.playerId && ev.playerId === player.id) || ev.playerName === player.name
    );
  };

  const headerTitle = `${comp?.shortName || t('nav.matches')} • ${
    match.roundLabel ? tDynamic(match.roundLabel) : `${t('matches.round')} ${match.round}`
  }`;

  const renderEventLabel = (ev: MatchEvent) => {
    const clubName = getClub(ev.clubId)?.name || ev.clubId;
    const annulSuffix = ev.annulled ? ' [ANULADO]' : '';
    switch (ev.type) {
      case 'golo':
        return `${t('matchPanel.goalUpper')} – ${clubName}`;
      case 'penalti':
        return `${t('matchPanel.penaltyUpper')} – ${clubName}`;
      case 'autogolo':
        return `${t('matchPanel.ownGoalUpper')} – ${clubName}`;
      case 'amarelo':
        return `${t('matchPanel.yellowCard')} – ${clubName}${annulSuffix}`;
      case 'segundo_amarelo':
        return `2.º Amarelo / Expulsão – ${clubName}${annulSuffix}`;
      case 'vermelho':
        return `${t('matchPanel.redCard')} – ${clubName}${annulSuffix}`;
      case 'substituicao':
        return `${t('matchPanel.substitution')} – ${clubName}`;
      case 'falta':
        return `${t('matchPanel.foul')} – ${clubName}`;
      default:
        return `${tEvent(ev.type)} – ${clubName}`;
    }
  };

  const renderEventIcon = (type: MatchEvent['type']) => {
    switch (type) {
      case 'golo':
      case 'penalti':
      case 'autogolo':
        return <SoccerBallIcon className="w-6 h-6 shrink-0" />;
      case 'amarelo':
        return <span className="w-3.5 h-5 rounded-[2px] bg-[#F5C518] shadow-sm inline-block shrink-0" />;
      case 'segundo_amarelo':
        return (
          <span className="inline-flex items-center gap-0.5 shrink-0">
            <span className="w-2.5 h-5 rounded-[2px] bg-[#F5C518] shadow-sm inline-block" />
            <span className="w-2.5 h-5 rounded-[2px] bg-[#EF4444] shadow-sm inline-block" />
          </span>
        );
      case 'vermelho':
        return <span className="w-3.5 h-5 rounded-[2px] bg-[#EF4444] shadow-sm inline-block shrink-0" />;
      case 'substituicao':
        return <ArrowLeftRight className="w-5 h-5 text-sky-400 shrink-0" />;
      case 'falta':
        return <AlertTriangle className="w-5 h-5 text-orange-400 shrink-0" />;
      default:
        return <WhistleIcon className="w-5 h-5 text-white shrink-0" />;
    }
  };

  const isGoalType = (type: MatchEvent['type']) =>
    type === 'golo' || type === 'penalti' || type === 'autogolo';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 overflow-y-auto"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={headerTitle}
    >
      <div
        className="relative w-full max-w-[860px] rounded-xl border-2 border-white/90 bg-white shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top White Broadcast Header Bar */}
        <div className="bg-white px-4 sm:px-6 py-3 flex items-center justify-between gap-3 border-b border-[#E2E8F0] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark size={30} />
            <h2 className="font-display font-extrabold text-lg sm:text-xl text-[#071B3E] tracking-tight truncate">
              {headerTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg text-[#071B3E] hover:bg-[#F1F5F9] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Main Deep Royal-Navy Stadium Panel */}
        <div
          className="relative overflow-y-auto flex-1 text-white"
          style={{
            background:
              'radial-gradient(ellipse 65% 50% at 88% 12%, rgba(28, 108, 255, 0.36) 0%, rgba(4, 24, 68, 0) 68%), radial-gradient(ellipse 60% 45% at 10% 35%, rgba(16, 86, 214, 0.25) 0%, rgba(4, 24, 68, 0) 70%), linear-gradient(145deg, #020E29 0%, #05225E 48%, #031538 100%)',
          }}
        >
          {/* Subtle sweeping stadium ribbon lines */}
          <svg
            viewBox="0 0 860 320"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 inset-x-0 w-full h-72 opacity-25"
            aria-hidden="true"
          >
            <path d="M-40 240 Q220 90 900 10" stroke="#3B82F6" strokeWidth="18" fill="none" opacity="0.28" />
            <path d="M-40 280 Q280 120 900 55" stroke="#60A5FA" strokeWidth="8" fill="none" opacity="0.2" />
            <path d="M-40 30 Q300 160 900 110" stroke="#2563EB" strokeWidth="14" fill="none" opacity="0.22" />
          </svg>

          <div className="relative z-10 p-4 sm:p-6 space-y-4">
            {/* Centered Date & Kickoff Time */}
            <div className="flex flex-wrap items-center justify-center gap-3 text-xs sm:text-sm text-white/90 font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-[#93C5FD]" />
                <span>{tDate(match.date)}</span>
              </span>
              <span className="text-white/35" aria-hidden="true">|</span>
              <span className="inline-flex items-center gap-1.5 tabular-nums">
                <Clock className="w-4 h-4 text-[#93C5FD]" />
                <span>{match.time}</span>
              </span>
              {match.validated && (
                <>
                  <span className="text-white/35" aria-hidden="true">|</span>
                  <span className="inline-flex items-center gap-1 text-emerald-300 text-xs">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{t('delegate.validated')}</span>
                  </span>
                </>
              )}
            </div>

            {/* 3-Column Scoreboard */}
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6 py-1">
              <button
                type="button"
                onClick={() => {
                  if (home && onSelectClub) {
                    onClose();
                    onSelectClub(home.id);
                  }
                }}
                className="flex flex-col items-center gap-2.5 text-center group cursor-pointer"
              >
                <div className="drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform">
                  {home && (
                    <ClubCrest
                      clubId={home.id}
                      logoUrl={home.logoUrl}
                      shortName={home.shortName}
                      primaryColor={home.primaryColor}
                      secondaryColor={home.secondaryColor}
                      shieldStyle={home.shieldStyle}
                      size={94}
                    />
                  )}
                </div>
                <span className="font-display font-bold text-base sm:text-2xl text-white leading-tight group-hover:text-[#F5C518] transition-colors">
                  {home?.name || match.homeClubId}
                </span>
              </button>

              <div className="flex flex-col items-center justify-center px-2">
                {match.status === 'agendado' ? (
                  <span className="font-display font-extrabold text-4xl sm:text-6xl tracking-tight text-white tabular-nums leading-none">
                    VS
                  </span>
                ) : (
                  <span className="font-display font-extrabold text-5xl sm:text-7xl tracking-tight text-white tabular-nums leading-none drop-shadow-[0_4px_18px_rgba(0,0,0,0.45)]">
                    {match.homeScore} <span className="text-white/80">-</span> {match.awayScore}
                  </span>
                )}

                <span
                  className={`mt-2.5 inline-flex items-center gap-2 px-4 py-1 rounded-full text-xs sm:text-sm font-bold border tabular-nums ${
                    match.status === 'em_direto'
                      ? 'bg-[#083B29]/90 border-[#22C55E] text-white shadow-[0_0_14px_rgba(34,197,94,0.35)]'
                      : match.status === 'terminado'
                      ? 'bg-white/10 border-white/25 text-white/95'
                      : 'bg-[#0B2A63]/80 border-[#60A5FA]/45 text-[#DBEAFE]'
                  }`}
                >
                  {match.status === 'em_direto' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4ADE80] animate-pulse shrink-0" />
                  )}
                  <span>
                    {match.status === 'em_direto' && liveClock
                      ? `${t('matchPanel.inPlay')} • ${liveClock.mmss}`
                      : tStatus(match.status)}
                  </span>
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (away && onSelectClub) {
                    onClose();
                    onSelectClub(away.id);
                  }
                }}
                className="flex flex-col items-center gap-2.5 text-center group cursor-pointer"
              >
                <div className="drop-shadow-[0_6px_20px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform">
                  {away && (
                    <ClubCrest
                      clubId={away.id}
                      logoUrl={away.logoUrl}
                      shortName={away.shortName}
                      primaryColor={away.primaryColor}
                      secondaryColor={away.secondaryColor}
                      shieldStyle={away.shieldStyle}
                      size={94}
                    />
                  )}
                </div>
                <span className="font-display font-bold text-base sm:text-2xl text-white leading-tight group-hover:text-[#F5C518] transition-colors">
                  {away?.name || match.awayClubId}
                </span>
              </button>
            </div>

            {/* Stadium / Referee / Broadcast Strip */}
            <div className="border-t border-white/15 pt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs text-white/90">
              {stadium && (
                <span className="inline-flex items-center gap-1.5">
                  <StadiumIcon className="w-4 h-4 text-white shrink-0" />
                  <span>
                    {stadium.name}, {stadium.city} (
                    {stadium.country ? stadium.country : stadium.province})
                  </span>
                </span>
              )}
              {stadium && (referee || match.delegateName) && (
                <span className="hidden sm:inline text-white/25" aria-hidden="true">|</span>
              )}
              {(referee || match.delegateName) && (
                <span className="inline-flex items-center gap-1.5">
                  <WhistleIcon className="w-4 h-4 text-white shrink-0" />
                  <span>
                    {referee
                      ? `${t('modal.referee')}: ${referee.name}`
                      : `${t('matches.delegate')}: ${match.delegateName}`}
                  </span>
                </span>
              )}
              <span className="hidden sm:inline text-white/25" aria-hidden="true">|</span>
              <span className="inline-flex items-center gap-1.5">
                <Monitor className="w-4 h-4 text-white shrink-0" />
                <span>
                  {t('matchPanel.broadcast')}: {match.broadcast || 'FMF TV'}
                </span>
              </span>
            </div>

            {/* 3-Tab Navigation Bar */}
            <div className="grid grid-cols-3 items-center rounded-xl bg-[#041840]/90 border border-white/12 p-1 text-xs sm:text-sm font-bold">
              <button
                type="button"
                onClick={() => setActiveTab('summary')}
                className={`py-2.5 px-2 rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'summary'
                    ? 'bg-gradient-to-r from-[#0A6EFF] to-[#0088FF] text-white shadow-[0_0_18px_rgba(10,110,255,0.45)]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <SoccerBallIcon className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('matchPanel.tabSummary')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('stats')}
                className={`py-2.5 px-2 rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer border-x border-white/12 ${
                  activeTab === 'stats'
                    ? 'bg-gradient-to-r from-[#0A6EFF] to-[#0088FF] text-white shadow-[0_0_18px_rgba(10,110,255,0.45)] border-transparent'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <BarChart3 className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('matchPanel.tabStats')}</span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('teams')}
                className={`py-2.5 px-2 rounded-lg flex items-center justify-center gap-2 transition-all cursor-pointer ${
                  activeTab === 'teams'
                    ? 'bg-gradient-to-r from-[#0A6EFF] to-[#0088FF] text-white shadow-[0_0_18px_rgba(10,110,255,0.45)]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <Shirt className="w-4 h-4 shrink-0" />
                <span className="truncate">{t('matchPanel.tabTeams')}</span>
              </button>
            </div>

            {/* 0' -> 90' Live Progress Bar with Soccer Ball Marker */}
            <div dir="ltr" className="flex items-center gap-3 px-1 pt-0.5">
              <span className="text-xs font-bold text-white/90 tabular-nums shrink-0">0&apos;</span>
              <div className="relative flex-1 h-1.5 rounded-full bg-[#1C3D7A]">
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-[#16A34A] via-[#22C55E] to-[#4ADE80] transition-all duration-700"
                  style={{ width: `${progressPct}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 transition-all duration-700 drop-shadow-[0_0_8px_rgba(74,222,128,0.6)]"
                  style={{ left: `${progressPct}%` }}
                >
                  <SoccerBallIcon className="w-5 h-5" />
                </div>
              </div>
              <span className="text-xs font-bold text-white/90 tabular-nums shrink-0">
                {(match.extraTimeMinutes ?? 0) > 0 ? `90+${match.extraTimeMinutes}'` : "90'"}
              </span>
            </div>

            {/* TAB CONTENT: RESUMO DO JOGO */}
            {activeTab === 'summary' && (
              <div className="rounded-xl bg-[#031330]/90 border border-white/12 overflow-hidden">
                <div className="px-4 sm:px-5 py-3 border-b border-white/12 flex items-center justify-between gap-2 bg-[#041840]/70">
                  <div className="flex items-center gap-2.5">
                    <span className="w-1 h-5 rounded-full bg-[#F5C518] shrink-0" />
                    <h3 className="font-display font-bold text-base sm:text-lg text-white">
                      {t('matchPanel.eventsTitle')}
                    </h3>
                  </div>
                  {timelineRows.length > 4 && (
                    <button
                      type="button"
                      onClick={() => setShowAllEvents((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-white transition-colors cursor-pointer"
                    >
                      <span>{showAllEvents ? t('matchPanel.showLess') : t('matchPanel.viewAll')}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-white/10">
                  {visibleRows.map(({ ev, scoreAfter }) => (
                    <li
                      key={ev.id}
                      className="px-4 sm:px-5 py-3 flex items-center justify-between gap-3 hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <span className="font-display font-bold text-base sm:text-lg text-white tabular-nums w-9 shrink-0">
                          {ev.minute}&apos;
                        </span>
                        <div className="w-7 flex items-center justify-center shrink-0">
                          {renderEventIcon(ev.type)}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-white truncate">
                            {renderEventLabel(ev)}
                          </p>
                          <p className="text-xs text-[#60A5FA] truncate">
                            {ev.playerName}
                            {ev.detail ? ` · ${ev.detail}` : ''}
                          </p>
                        </div>
                      </div>
                      {isGoalType(ev.type) && (
                        <span className="px-3 py-1 rounded-full bg-[#057A4B] text-white text-xs sm:text-sm font-extrabold tabular-nums shrink-0 shadow-sm">
                          {scoreAfter}
                        </span>
                      )}
                    </li>
                  ))}

                  {/* Kick-off row for live or finished matches */}
                  {match.status !== 'agendado' && (showAllEvents || visibleRows.length < 4 || timelineRows.length <= 4) && (
                    <li className="px-4 sm:px-5 py-3 flex items-center gap-3.5 text-white/90">
                      <span className="font-display font-bold text-base sm:text-lg tabular-nums w-9 shrink-0">
                        1&apos;
                      </span>
                      <div className="w-7 flex items-center justify-center shrink-0">
                        <WhistleIcon className="w-5 h-5 text-white" />
                      </div>
                      <span className="text-xs sm:text-sm font-bold">
                        {t('matchPanel.kickoff')}
                      </span>
                    </li>
                  )}

                  {match.status === 'agendado' && timelineRows.length === 0 && (
                    <li className="px-4 sm:px-5 py-6 text-center text-xs sm:text-sm text-white/65">
                      {t('modal.noEvents')}
                    </li>
                  )}
                </ul>

                {match.report && (
                  <div className="px-4 sm:px-5 py-3 border-t border-white/12 bg-[#041840]/60">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5C518] mb-1">
                      {t('modal.officialReport')}
                    </p>
                    <p className="text-xs text-white/80 leading-relaxed">{match.report}</p>
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: ESTATÍSTICAS */}
            {activeTab === 'stats' && (
              <div className="rounded-xl bg-[#031330]/90 border border-white/12 p-4 sm:p-5 space-y-3.5">
                <div className="flex items-center justify-between text-xs font-bold pb-2 border-b border-white/10">
                  <span className="text-[#4ADE80] truncate">{home?.shortName || match.homeClubId}</span>
                  <span className="text-white/70 uppercase tracking-wider">{t('matchPanel.tabStats')}</span>
                  <span className="text-[#60A5FA] truncate">{away?.shortName || match.awayClubId}</span>
                </div>
                {statsRows.map((stat) => {
                  const total = stat.h + stat.a;
                  const hp = total > 0 ? Math.round((stat.h / total) * 100) : 50;
                  return (
                    <div key={stat.label} className="space-y-1.5 text-xs">
                      <div className="flex items-center justify-between font-bold tabular-nums">
                        <span className="text-white">{stat.h}{stat.suffix || ''}</span>
                        <span className="text-white/75 font-semibold">{stat.label}</span>
                        <span className="text-white">{stat.a}{stat.suffix || ''}</span>
                      </div>
                      <div className="flex h-2 rounded-full overflow-hidden bg-white/10">
                        <div
                          style={{ width: `${hp}%` }}
                          className="bg-gradient-to-r from-[#16A34A] to-[#4ADE80] transition-all duration-500"
                        />
                        <div
                          style={{ width: `${100 - hp}%` }}
                          className="bg-gradient-to-r from-[#2563EB] to-[#60A5FA] transition-all duration-500"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* TAB CONTENT: EQUIPAS */}
            {activeTab === 'teams' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {[
                  { club: home, clubId: match.homeClubId, squad: homeSquad },
                  { club: away, clubId: match.awayClubId, squad: awaySquad },
                ].map(({ club, clubId, squad }) => (
                  <div
                    key={clubId}
                    className="rounded-xl bg-[#031330]/90 border border-white/12 overflow-hidden"
                  >
                    <div className="px-4 py-2.5 border-b border-white/12 bg-[#041840]/80 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        {club && (
                          <ClubCrest
                            clubId={club.id}
                            logoUrl={club.logoUrl}
                            shortName={club.shortName}
                            primaryColor={club.primaryColor}
                            secondaryColor={club.secondaryColor}
                            shieldStyle={club.shieldStyle}
                            size={34}
                          />
                        )}
                        <span className="font-display font-bold text-sm text-white truncate">
                          {club?.name || clubId}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-[#F5C518] shrink-0">
                        {squad.isCalledUp ? t('matchPanel.calledUpBadge') : t('matchPanel.squadBadge')}
                      </span>
                    </div>
                    <ul className="divide-y divide-white/8 max-h-64 overflow-y-auto">
                      {squad.players.map((p) => {
                        const badges = playerEventBadges(p);
                        return (
                          <li
                            key={p.id}
                            className="px-4 py-2 flex items-center justify-between gap-2 text-xs hover:bg-white/5"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-6 text-center font-extrabold text-[#F5C518] tabular-nums shrink-0">
                                {p.number ?? '—'}
                              </span>
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-[#93C5FD] shrink-0">
                                {p.position}
                              </span>
                              <span className="font-semibold text-white truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              {badges.filter((b) => !b.annulled).map((b) =>
                                isGoalType(b.type) ? (
                                  <SoccerBallIcon key={b.id} className="w-3.5 h-3.5" />
                                ) : b.type === 'amarelo' ? (
                                  <span key={b.id} className="w-2.5 h-3.5 rounded-[1px] bg-[#F5C518]" />
                                ) : b.type === 'segundo_amarelo' ? (
                                  <span key={b.id} className="inline-flex items-center gap-0.5">
                                    <span className="w-2 h-3.5 rounded-[1px] bg-[#F5C518]" />
                                    <span className="w-2 h-3.5 rounded-[1px] bg-[#EF4444]" />
                                  </span>
                                ) : b.type === 'vermelho' ? (
                                  <span key={b.id} className="w-2.5 h-3.5 rounded-[1px] bg-[#EF4444]" />
                                ) : null
                              )}
                            </div>
                          </li>
                        );
                      })}
                      {squad.players.length === 0 && (
                        <li className="px-4 py-5 text-center text-xs text-white/60">
                          {t('matchPanel.noSquadPlayers')}
                        </li>
                      )}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export const NewsDetailModal: React.FC<{ article: NewsArticle; onClose: () => void }> = ({
  article,
  onClose,
}) => {
  const { tDate, tNewsCat, tNews } = useMocambola();
  const [fullScreen, setFullScreen] = useState(false);
  const loc = tNews(article);
  return (
    <ModalShell
      onClose={onClose}
      title={tNewsCat(loc.category)}
      maxWidth={fullScreen ? 'max-w-none' : 'max-w-3xl'}
      fullScreen={fullScreen}
      onToggleFullScreen={() => setFullScreen((v) => !v)}
    >
      <div className={fullScreen ? 'max-w-4xl mx-auto space-y-5' : 'space-y-4'}>
        {loc.imageUrl ? (
          <img
            src={loc.imageUrl}
            alt={loc.title}
            className={`w-full object-cover rounded-md mb-5 ${fullScreen ? 'h-96' : 'h-56'}`}
          />
        ) : (
          <EditorialVisual
            theme={loc.visualTheme}
            label={loc.tagLine || tNewsCat(loc.category)}
            className={`w-full rounded-md mb-5 ${fullScreen ? 'h-80' : 'h-52'}`}
          />
        )}
        <div className="flex items-center gap-2 text-xs text-[#5A6270] mb-2">
          <span className="font-semibold text-[#FF4B44]">{tNewsCat(loc.category)}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" /> {tDate(loc.date)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5" /> {loc.author}
          </span>
        </div>
        <h1 className={`font-display font-extrabold leading-tight mb-3 ${fullScreen ? 'text-4xl sm:text-5xl' : 'text-3xl'}`}>
          {loc.title}
        </h1>
        <p className={`font-medium text-[#111318] mb-4 leading-relaxed ${fullScreen ? 'text-lg sm:text-xl' : 'text-base'}`}>
          {loc.summary}
        </p>
        <div className={`space-y-3 text-[#374151] leading-relaxed ${fullScreen ? 'text-base sm:text-lg space-y-4' : 'text-sm'}`}>
          {loc.content.split('\n\n').map((para, i) => (
            <p key={i}>{para}</p>
          ))}
        </div>
        {loc.attachments && loc.attachments.length > 0 && (
          <div className="mt-5 pt-4 border-t border-[#E4E6EB] grid grid-cols-1 sm:grid-cols-2 gap-3">
            {loc.attachments.map((att) =>
              att.type === 'video' ? (
                <div key={att.id} className="rounded-lg overflow-hidden bg-[#0B1220] border border-[#E4E6EB]">
                  <video src={att.url} controls className="w-full h-44 object-cover" />
                </div>
              ) : att.url !== loc.imageUrl ? (
                <div key={att.id} className="rounded-lg overflow-hidden bg-[#0B1220] border border-[#E4E6EB]">
                  <img src={att.url} alt={att.name || loc.title} className="w-full h-44 object-cover" />
                </div>
              ) : null
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};

export const MediaDetailModal: React.FC<{ item: MediaItem; onClose: () => void }> = ({
  item,
  onClose,
}) => {
  const { t, tDate, tMediaType, tNewsCat, tMedia } = useMocambola();
  const loc = tMedia(item);
  return (
    <ModalShell onClose={onClose} title={`${t('nav.media')} · ${tNewsCat(loc.category)}`} maxWidth="max-w-xl">
      {loc.mediaUrl ? (
        <img
          src={loc.mediaUrl}
          alt={loc.title}
          className="w-full h-64 object-cover rounded-md mb-4"
        />
      ) : (
        <EditorialVisual
          theme={loc.visualTheme}
          label={tNewsCat(loc.category)}
          showPlayIcon={loc.type !== 'foto'}
          className="w-full h-64 rounded-md mb-4"
        />
      )}
      <div className="flex items-center gap-2 text-xs text-[#5A6270] mb-2">
        <span className="font-semibold text-[#FF4B44]">{tMediaType(loc.type)}</span>
        <span aria-hidden="true">·</span>
        <span>{loc.duration}</span>
        <span aria-hidden="true">·</span>
        <span>{tDate(loc.date)}</span>
        <span aria-hidden="true">·</span>
        <span className="tabular-nums">{loc.views.toLocaleString('pt-PT')} {t('media.views')}</span>
      </div>
      <h2 className="font-display font-bold text-2xl leading-tight mb-2">{loc.title}</h2>
      <p className="text-sm text-[#374151] leading-relaxed">{loc.description}</p>
    </ModalShell>
  );
};

export const PlayerDetailModal: React.FC<{
  player: Player;
  onClose: () => void;
  onSelectClub?: (clubId: string) => void;
}> = ({ player, onClose, onSelectClub }) => {
  const { state, t, tStatus, tPos, tDynamic, getClub } = useMocambola();
  const club = getClub(player.clubId);
  const primaryComp = useMemo(
    () => getClubPrimaryCompetition(state, player.clubId),
    [state, player.clubId]
  );
  const disciplineSummary = useMemo(
    () =>
      computePlayerDisciplineSummary(state, player, {
        competitionId: primaryComp?.id,
        season: primaryComp?.season,
      }),
    [state, player, primaryComp?.id, primaryComp?.season]
  );
  const verStatus = getPlayerVerification(player);
  const vMeta = VERIFICATION_META[verStatus];
  const regStatus = getPlayerRegistrationStatus(player);
  const fullName = player.fullName || player.name;
  const sportingName = player.sportingName || player.name;
  const hasStats =
    (player.appearances ?? 0) > 0 ||
    player.minutes > 0 ||
    player.goals > 0 ||
    player.assists > 0 ||
    player.yellowCards > 0 ||
    player.redCards > 0 ||
    player.saves > 0;
  const careerRows =
    player.careerHistory && player.careerHistory.length > 0
      ? player.careerHistory.map((c) => ({
          season: c.season,
          clubName: c.clubName,
          competitionName: c.competitionName || 'Informação ainda não disponível',
        }))
      : (player.history || []).map((line) => formatCareerHistoryLine(line));

  return (
    <ModalShell onClose={onClose} title={t('players.cardTitle')} maxWidth="max-w-xl">
      <div className="flex flex-col sm:flex-row sm:items-center gap-5 bg-[#F5F6F8] border border-[#E4E6EB] rounded-md p-5 mb-5">
        {player.photoUrl ? (
          <img
            src={player.photoUrl}
            alt={fullName}
            className="w-28 h-28 rounded-md object-cover border border-[#CBD5E1] bg-white shrink-0"
          />
        ) : (
          <div className="w-28 h-28 rounded-md border border-[#CBD5E1] bg-slate-200 flex flex-col items-center justify-center text-slate-500 text-center p-2 shrink-0">
            <User className="w-10 h-10 mb-1" />
            <span className="text-[10px] font-semibold leading-tight">
              Fotografia não disponível
            </span>
          </div>
        )}
        <div className="min-w-0 space-y-1.5">
          <div className="text-xs text-[#5A6270] flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-[#FF4B44]">{tPos(player.position)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{t('players.jersey')} #{player.number || '—'}</span>
            <span aria-hidden="true">·</span>
            <span>{REGISTRATION_STATUS_LABELS[regStatus]}</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl sm:text-3xl leading-tight text-[#111318]">
            {fullName}
          </h2>
          {sportingName !== fullName && (
            <p className="text-xs text-[#5A6270]">
              Nome desportivo: <strong className="text-[#111318]">{sportingName}</strong>
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-bold ${vMeta.badgeClass}`}
            >
              {verStatus === 'verificado' ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <ShieldAlert className="w-3 h-3" />
              )}
              {vMeta.label}
            </span>
            <span className="text-[11px] font-semibold text-[#475569]">
              {tStatus(player.status)}
            </span>
          </div>
          {club && (
            <button
              onClick={() => {
                if (onSelectClub) {
                  onClose();
                  onSelectClub(club.id);
                }
              }}
              className="inline-flex items-center gap-2 pt-1 text-sm font-semibold text-[#111318] hover:text-[#FF4B44] transition-colors cursor-pointer"
            >
              <ClubCrest
                clubId={club.id}
                logoUrl={club.logoUrl}
                shortName={club.shortName}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                shieldStyle={club.shieldStyle}
                size={26}
              />
              {club.name}
            </button>
          )}
        </div>
      </div>

      {/* Verification metadata */}
      {(player.dataMeta?.sourceName || player.dataMeta?.lastUpdatedAt || player.dataMeta?.verifiedBy) && (
        <div className="mb-5 p-3 rounded bg-slate-50 border border-slate-200 text-[11px] text-[#475569] flex flex-wrap gap-x-4 gap-y-1">
          {player.dataMeta.sourceName && (
            <span>
              <strong>Fonte:</strong> {player.dataMeta.sourceName}
            </span>
          )}
          {player.dataMeta.lastUpdatedAt && (
            <span>
              <strong>Actualizado em:</strong> {player.dataMeta.lastUpdatedAt.slice(0, 10)}
            </span>
          )}
          {player.dataMeta.verifiedBy && (
            <span>
              <strong>Validado por:</strong> {player.dataMeta.verifiedBy}
            </span>
          )}
        </div>
      )}

      {/* Identification */}
      <h3 className="font-display font-bold text-base mb-2.5">Identificação</h3>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center mb-5">
        {[
          {
            label: 'Data de nasc.',
            value: player.birthDate || 'Não disponível',
          },
          {
            label: t('players.age'),
            value: player.age > 0 ? `${player.age} ${t('common.years')}` : 'Não disponível',
          },
          {
            label: t('players.height'),
            value: player.heightCm > 0 ? `${player.heightCm} cm` : 'Não disponível',
          },
          {
            label: t('players.country'),
            value: player.nationality || 'Não disponível',
          },
          {
            label: t('players.foot'),
            value: player.preferredFoot ? tDynamic(player.preferredFoot) : 'Não disponível',
          },
          {
            label: 'Época',
            value: player.squadSeason || 'Não disponível',
          },
          {
            label: 'Inscrição',
            value: REGISTRATION_STATUS_LABELS[regStatus],
          },
          {
            label: 'Titular / Jogos',
            value:
              typeof player.appearances === 'number'
                ? `${player.starts ?? '—'} / ${player.appearances}`
                : 'Não disponível',
          },
        ].map((bio) => (
          <div key={bio.label} className="border border-[#E4E6EB] rounded p-2.5">
            <p className="text-[11px] text-[#5A6270]">{bio.label}</p>
            <p className="text-xs font-semibold mt-0.5 truncate">{bio.value}</p>
          </div>
        ))}
      </div>

      {/* Season Statistics */}
      <h3 className="font-display font-bold text-base mb-2.5">{t('players.seasonStats')}</h3>
      {hasStats ? (
        <div className="grid grid-cols-4 gap-2.5 text-center mb-5">
          {[
            { label: t('stats.goals'), value: player.goals },
            { label: t('stats.assists'), value: player.assists },
            { label: t('stats.shots'), value: player.shots },
            { label: t('stats.passes'), value: player.passes },
            { label: t('stats.minutes'), value: player.minutes },
            { label: t('stats.saves'), value: player.saves },
            { label: t('stats.yellowCards'), value: player.yellowCards },
            { label: t('stats.redCards'), value: player.redCards },
          ].map((st) => (
            <div key={st.label} className="bg-[#F5F6F8] rounded p-2.5">
              <p className="font-display font-extrabold text-2xl tabular-nums leading-none text-[#111318]">
                {st.value}
              </p>
              <p className="text-[11px] text-[#5A6270] mt-1">{st.label}</p>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[#64748B] italic mb-5 p-3 rounded bg-slate-50 border border-slate-200">
          Informação ainda não disponível. Nenhuma estatística simulada é apresentada.
        </p>
      )}

      {/* Historical stats per competition & season */}
      {player.seasonStats && player.seasonStats.length > 0 && (
        <div className="mb-5">
          <h4 className="font-display font-bold text-sm mb-2">
            Estatísticas por Época e Competição
          </h4>
          <div className="overflow-x-auto border border-[#E4E6EB] rounded">
            <table className="w-full text-[11px] tabular-nums">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-1.5 px-2 text-left">Época</th>
                  <th className="py-1.5 px-2 text-left">Clube</th>
                  <th className="py-1.5 px-2 text-left">Competição</th>
                  <th className="py-1.5 px-2 text-center">J</th>
                  <th className="py-1.5 px-2 text-center">Min</th>
                  <th className="py-1.5 px-2 text-center">G</th>
                  <th className="py-1.5 px-2 text-center">A</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {player.seasonStats.map((ss, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-2 font-semibold">{ss.season}</td>
                    <td className="py-1.5 px-2">{ss.clubName || '—'}</td>
                    <td className="py-1.5 px-2">{ss.competitionName}</td>
                    <td className="py-1.5 px-2 text-center">{ss.appearances ?? '—'}</td>
                    <td className="py-1.5 px-2 text-center">{ss.minutes ?? '—'}</td>
                    <td className="py-1.5 px-2 text-center font-bold">{ss.goals ?? '—'}</td>
                    <td className="py-1.5 px-2 text-center">{ss.assists ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dedicated Discipline Section */}
      <div className="mb-5 border border-[#E4E6EB] rounded-md p-4 bg-[#F8FAFC] space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display font-bold text-base text-[#111318]">Disciplina</h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              disciplineSummary.isSuspended
                ? 'bg-red-100 text-red-800 border-red-300'
                : disciplineSummary.disciplineStatus === 'em_risco'
                ? 'bg-orange-100 text-orange-800 border-orange-300'
                : disciplineSummary.disciplineStatus === 'advertido'
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200'
            }`}
          >
            {disciplineSummary.isSuspended
              ? `Suspenso (${disciplineSummary.pendingGamesCount} jogo(s) por cumprir)`
              : disciplineSummary.disciplineStatus === 'em_risco'
              ? 'Em risco de suspensão'
              : disciplineSummary.disciplineStatus === 'advertido'
              ? 'Advertido'
              : 'Disponível'}
          </span>
        </div>

        {disciplineSummary.isSuspended && disciplineSummary.suspensionReason && (
          <div className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
            <strong>Motivo da suspensão:</strong> {disciplineSummary.suspensionReason}
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-center">
          {[
            { label: 'Cartões amarelos', value: disciplineSummary.totalYellowCardsAllComps },
            { label: 'Vermelhos directos', value: disciplineSummary.totalDirectRedAllComps },
            { label: 'Expulsões (2.º amarelo)', value: disciplineSummary.totalSecondYellowAllComps },
            { label: 'Suspensões cumpridas', value: disciplineSummary.suspensionsServed.length },
            { label: 'Suspensões pendentes', value: disciplineSummary.suspensionsPending.length },
            {
              label: 'Estado disciplinar',
              value: disciplineSummary.isSuspended ? 'Suspenso' : 'Disponível',
            },
          ].map((item) => (
            <div key={item.label} className="bg-white border border-[#E4E6EB] rounded p-2">
              <p className="text-[10.5px] text-[#5A6270]">{item.label}</p>
              <p className="text-sm font-extrabold tabular-nums text-[#111318] mt-0.5">
                {item.value}
              </p>
            </div>
          ))}
        </div>

        {disciplineSummary.byCompetitionAndSeason.length > 0 && (
          <div className="overflow-x-auto border border-[#E4E6EB] rounded bg-white">
            <table className="w-full text-[11px] tabular-nums">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#475569] border-b border-[#E4E6EB]">
                  <th className="py-1.5 px-2 text-left">Competição</th>
                  <th className="py-1.5 px-2 text-center">Época</th>
                  <th className="py-1.5 px-2 text-center">Amarelos</th>
                  <th className="py-1.5 px-2 text-center">2.º Am.</th>
                  <th className="py-1.5 px-2 text-center">Verm.</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {disciplineSummary.byCompetitionAndSeason.map((row) => (
                  <tr key={`${row.competitionId}-${row.season}`}>
                    <td className="py-1.5 px-2 font-semibold">{row.competitionName}</td>
                    <td className="py-1.5 px-2 text-center">{row.season}</td>
                    <td className="py-1.5 px-2 text-center font-bold">
                      {row.yellowCards}{' '}
                      <span className="text-[10px] text-[#64748B] font-normal">
                        ({row.activeCycleYellows}/{row.yellowLimit})
                      </span>
                    </td>
                    <td className="py-1.5 px-2 text-center">{row.secondYellowExpulsions}</td>
                    <td className="py-1.5 px-2 text-center font-bold text-red-700">
                      {row.directRedCards}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div>
          <h4 className="font-display font-bold text-xs text-[#334155] mb-1.5">
            Jogos com Cartões Registados ({disciplineSummary.matchOccurrences.length})
          </h4>
          {disciplineSummary.matchOccurrences.length === 0 ? (
            <p className="text-xs text-[#64748B] italic">
              Sem cartões ou ocorrências disciplinares registadas nos jogos oficiais.
            </p>
          ) : (
            <div className="space-y-1.5 max-h-40 overflow-y-auto">
              {disciplineSummary.matchOccurrences.map((occ) => {
                const opp = getClub(occ.opponentClubId);
                return (
                  <div
                    key={occ.eventId}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border text-[11px] bg-white ${
                      occ.annulled ? 'opacity-60 border-slate-200 line-through' : 'border-[#E4E6EB]'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-bold tabular-nums">{occ.date}</span> ·{' '}
                      <span>
                        vs {opp?.shortName || occ.opponentClubId} ({occ.minute}&apos;)
                      </span>
                      {occ.reason && (
                        <span className="text-[#5A6270] ml-1">— {occ.reason}</span>
                      )}
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded font-bold shrink-0 text-[10px] ${
                        occ.effectiveType === 'vermelho'
                          ? 'bg-red-100 text-red-800'
                          : occ.effectiveType === 'segundo_amarelo'
                          ? 'bg-amber-100 text-red-800'
                          : 'bg-yellow-100 text-amber-900'
                      }`}
                    >
                      {occ.effectiveType === 'vermelho'
                        ? 'Vermelho Directo'
                        : occ.effectiveType === 'segundo_amarelo'
                        ? '2.º Amarelo'
                        : 'Amarelo'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Professional Career History Table */}
      <h3 className="font-display font-bold text-base mb-2">{t('players.clubHistory')}</h3>
      {careerRows.length > 0 ? (
        <div className="overflow-x-auto border border-[#E4E6EB] rounded">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                <th className="py-2 px-3 text-left">Época</th>
                <th className="py-2 px-3 text-left">Clube</th>
                <th className="py-2 px-3 text-left">Competição</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F5]">
              {careerRows.map((h, i) => (
                <tr key={i}>
                  <td className="py-2 px-3 tabular-nums font-semibold">{h.season}</td>
                  <td className="py-2 px-3 font-medium text-[#111318]">{h.clubName}</td>
                  <td className="py-2 px-3 text-[#475569]">{h.competitionName}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-[#64748B] italic">Informação ainda não disponível.</p>
      )}
    </ModalShell>
  );
};
