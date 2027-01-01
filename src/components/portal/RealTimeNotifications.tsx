import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bell,
  BellRing,
  CheckCheck,
  Film,
  Newspaper,
  Radio,
  Trophy,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { DEFAULT_NOTIFICATION_PREFS, useMocambola } from '../../store/MocambolaContext';
import { SystemNotification, SystemNotificationType } from '../../types';

function playNotificationTone(priority: SystemNotification['priority']) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const now = ctx.currentTime;
    if (priority === 'urgente') {
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.setValueAtTime(880, now + 0.09);
    } else {
      osc.frequency.setValueAtTime(520, now);
    }
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  } catch {
    // ignore audio restriction errors
  }
}

function NotificationTypeIcon({ type }: { type: SystemNotificationType }) {
  switch (type) {
    case 'golo':
      return <Zap className="w-4 h-4 text-[#FF4B44]" />;
    case 'jogo':
      return <Radio className="w-4 h-4 text-[#0B6633]" />;
    case 'cartao':
    case 'disciplina':
      return <AlertTriangle className="w-4 h-4 text-amber-600" />;
    case 'transferencia':
      return <ArrowLeftRight className="w-4 h-4 text-indigo-600" />;
    case 'multimedia':
      return <Film className="w-4 h-4 text-purple-600" />;
    case 'competicao':
      return <Trophy className="w-4 h-4 text-[#0B6633]" />;
    default:
      return <Newspaper className="w-4 h-4 text-[#0B4A9E]" />;
  }
}

function formatRelativeTime(iso: string, justNowLabel: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return justNowLabel;
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h`;
  return `${Math.floor(diffSec / 86400)}d`;
}

export const RealTimeNotificationsDrawer: React.FC<{
  open: boolean;
  onClose: () => void;
  onNavigateNotification: (n: SystemNotification) => void;
}> = ({ open, onClose, onNavigateNotification }) => {
  const {
    publicUser,
    favoriteClub,
    publicNotifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
    updatePublicNotificationPrefs,
    t,
  } = useMocambola();

  const [filter, setFilter] = useState<'all' | 'fav' | 'matches' | 'news'>('all');
  const [visitorPrefs, setVisitorPrefs] = useState(() => ({ ...DEFAULT_NOTIFICATION_PREFS }));

  const prefs = publicUser
    ? { ...DEFAULT_NOTIFICATION_PREFS, ...(publicUser.notificationPrefs || {}) }
    : visitorPrefs;

  const visibleList = useMemo(() => {
    return publicNotifications.filter((n) => {
      if (filter === 'fav') {
        return favoriteClub ? Boolean(n.clubIds?.includes(favoriteClub.id)) : true;
      }
      if (filter === 'matches') {
        return n.type === 'golo' || n.type === 'jogo' || n.type === 'cartao' || n.type === 'disciplina';
      }
      if (filter === 'news') {
        return n.type === 'noticia' || n.type === 'transferencia' || n.type === 'multimedia' || n.type === 'competicao';
      }
      return true;
    });
  }, [publicNotifications, filter, favoriteClub]);

  const handleToggleSound = () => {
    if (publicUser) {
      updatePublicNotificationPrefs({ soundEnabled: !prefs.soundEnabled });
    } else {
      setVisitorPrefs((p) => ({ ...p, soundEnabled: !p.soundEnabled }));
    }
  };

  const handleToggleBrowserPush = async () => {
    if (!prefs.browserPush && typeof Notification !== 'undefined') {
      try {
        const perm = await Notification.requestPermission();
        if (perm === 'granted') {
          if (publicUser) updatePublicNotificationPrefs({ browserPush: true });
          else setVisitorPrefs((p) => ({ ...p, browserPush: true }));
        }
      } catch {
        // ignore
      }
    } else {
      if (publicUser) updatePublicNotificationPrefs({ browserPush: !prefs.browserPush });
      else setVisitorPrefs((p) => ({ ...p, browserPush: !p.browserPush }));
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex justify-end"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t('notif.title')}
    >
      <div
        className="w-full max-w-md bg-white text-[#111318] h-full shadow-2xl border-s border-[#E2E8F0] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#0B1220] text-white flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <BellRing className="w-4 h-4 text-[#F5C518]" />
              <h2 className="font-display font-bold text-base">{t('notif.title')}</h2>
              {unreadNotificationsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#FF4B44] text-white text-[10px] font-extrabold tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </div>
            <p className="text-[11px] text-emerald-300 font-semibold mt-0.5 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
              <span>{t('notif.liveActive')} · {t('notif.recordSpeed')}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Live Prefs Bar */}
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {publicUser && (
              <label className="inline-flex items-center gap-1.5 font-semibold text-[#334155] cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.onlyFavoriteTeam}
                  onChange={(e) => updatePublicNotificationPrefs({ onlyFavoriteTeam: e.target.checked })}
                  className="accent-[#0B6633]"
                />
                <span>{t('notif.prefOnlyFav')}</span>
              </label>
            )}
            <button
              type="button"
              onClick={handleToggleSound}
              className={`px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                prefs.soundEnabled
                  ? 'bg-[#ECFDF5] border-[#0B6633]/40 text-[#0B6633]'
                  : 'bg-white border-[#CBD5E1] text-[#64748B]'
              }`}
            >
              {prefs.soundEnabled ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
              <span>{t('notif.prefSound')}</span>
            </button>
            {typeof Notification !== 'undefined' && (
              <button
                type="button"
                onClick={handleToggleBrowserPush}
                className={`px-2 py-1 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  prefs.browserPush
                    ? 'bg-[#ECFDF5] border-[#0B6633]/40 text-[#0B6633]'
                    : 'bg-white border-[#CBD5E1] text-[#64748B]'
                }`}
              >
                <Bell className="w-3 h-3" />
                <span>{t('notif.prefPush')}</span>
              </button>
            )}
          </div>

          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={markAllNotificationsRead}
              className="text-[#0B6633] font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>{t('notif.markAllRead')}</span>
            </button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="px-4 py-2 border-b border-[#E2E8F0] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
          {(
            [
              ['all', t('notif.filterAll')],
              ...(publicUser && favoriteClub ? [['fav', t('notif.filterFav')] as const] : []),
              ['matches', t('notif.filterMatches')],
              ['news', t('notif.filterNews')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setFilter(id)}
              className={`px-3 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                filter === id
                  ? 'bg-[#0B6633] text-white'
                  : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Feed */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#EEF2F6]">
          {visibleList.length === 0 ? (
            <div className="p-10 text-center text-xs text-[#64748B]">{t('notif.empty')}</div>
          ) : (
            visibleList.map((n) => {
              const viewerId = publicUser?.id || 'visitor';
              const isRead = n.readByUserIds.includes(viewerId);
              const isFav = favoriteClub ? Boolean(n.clubIds?.includes(favoriteClub.id)) : false;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markNotificationRead(n.id);
                    onNavigateNotification(n);
                    onClose();
                  }}
                  className={`w-full p-4 text-start flex items-start gap-3 transition-colors cursor-pointer ${
                    isRead ? 'bg-white hover:bg-[#F8FAFC]' : 'bg-[#ECFDF5]/60 hover:bg-[#ECFDF5]'
                  }`}
                >
                  <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-center shrink-0 mt-0.5">
                    <NotificationTypeIcon type={n.type} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <div className="flex items-center gap-1.5 min-w-0">
                        {isFav && (
                          <span className="font-extrabold text-[#0B6633]">
                            {favoriteClub?.shortName}
                          </span>
                        )}
                        {isFav && <span className="text-[#94A3B8]">·</span>}
                        <span className="text-[#64748B] tabular-nums">
                          {formatRelativeTime(n.createdAt, t('notif.justNow'))}
                        </span>
                      </div>
                      {!isRead && (
                        <span className="w-2 h-2 rounded-full bg-[#FF4B44] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs font-extrabold text-[#0F172A] mt-0.5 leading-snug">
                      {n.title}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 leading-relaxed line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Daily Auto-Cleanup Footer */}
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-[#E2E8F0] text-[11px] text-[#64748B] text-center shrink-0">
          {t('notif.dailyAutoClear')}
        </div>
      </div>
    </div>
  );
};

export const LiveNotificationToasts: React.FC<{
  onNavigateNotification: (n: SystemNotification) => void;
}> = ({ onNavigateNotification }) => {
  const { publicUser, favoriteClub, publicNotifications, markNotificationRead, t } = useMocambola();
  const [toasts, setToasts] = useState<SystemNotification[]>([]);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const activeUserRef = useRef<string | null>(null);

  useEffect(() => {
    const viewerId = publicUser?.id || 'visitor';

    // On login or initial mount, seed known IDs so old history doesn't burst, except any created in the last 4 seconds (e.g. welcome)
    if (activeUserRef.current !== viewerId) {
      activeUserRef.current = viewerId;
      const now = Date.now();
      const fresh = new Set<string>();
      const immediateToasts: SystemNotification[] = [];
      for (const n of publicNotifications) {
        fresh.add(n.id);
        if (now - new Date(n.createdAt).getTime() < 4000 && !n.readByUserIds.includes(viewerId)) {
          immediateToasts.push(n);
        }
      }
      seenIdsRef.current = fresh;
      if (immediateToasts.length > 0) {
        setToasts(immediateToasts.slice(0, 2));
      }
      return;
    }

    if (publicNotifications.length === 0) {
      seenIdsRef.current.clear();
      setToasts((prev) => (prev.length === 0 ? prev : []));
      return;
    }

    const newlyArrived = publicNotifications.filter((n) => !seenIdsRef.current.has(n.id));
    if (newlyArrived.length === 0) return;

    newlyArrived.forEach((n) => seenIdsRef.current.add(n.id));

    const prefs = { ...DEFAULT_NOTIFICATION_PREFS, ...(publicUser?.notificationPrefs || {}) };
    if (prefs.soundEnabled) {
      playNotificationTone(newlyArrived[0].priority);
    }
    if (prefs.browserPush && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(newlyArrived[0].title, { body: newlyArrived[0].message });
      } catch {
        // ignore
      }
    }

    setToasts((prev) => [...newlyArrived, ...prev].slice(0, 3));
  }, [publicUser, publicNotifications]);

  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.slice(0, -1));
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [toasts]);

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 end-4 z-50 flex flex-col gap-2.5 w-[min(370px,calc(100vw-2rem))] pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((n) => {
        const isFav = favoriteClub ? Boolean(n.clubIds?.includes(favoriteClub.id)) : false;
        return (
          <div
            key={n.id}
            className="pointer-events-auto rounded-xl bg-[#0B1220] text-white border border-white/15 shadow-2xl p-3.5 flex items-start gap-3 animate-in fade-in slide-in-from-bottom-2"
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                n.priority === 'urgente' ? 'bg-[#FF4B44] text-white' : 'bg-white/10 text-[#F5C518]'
              }`}
            >
              <NotificationTypeIcon type={n.type} />
            </div>
            <button
              type="button"
              onClick={() => {
                markNotificationRead(n.id);
                setToasts((prev) => prev.filter((x) => x.id !== n.id));
                onNavigateNotification(n);
              }}
              className="min-w-0 flex-1 text-start cursor-pointer"
            >
              <p className="text-[10px] font-bold text-[#F5C518] flex items-center gap-1.5">
                <span>{t('notif.liveActive')}</span>
                {isFav && favoriteClub && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{favoriteClub.shortName}</span>
                  </>
                )}
              </p>
              <p className="text-xs font-extrabold text-white leading-snug mt-0.5 line-clamp-2">
                {n.title}
              </p>
              <p className="text-[11px] text-white/75 mt-0.5 line-clamp-2">{n.message}</p>
            </button>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== n.id))}
              aria-label={t('common.close')}
              className="p-1 rounded text-white/60 hover:text-white cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
