import { useCallback, useEffect, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

export type UpdateCheckStatus = 'idle' | 'up_to_date' | 'update_found' | 'offline' | 'error';

interface RemoteVersionManifest {
  version?: string;
  buildId?: string;
  buildDate?: string;
  commitSha?: string | null;
}

interface AppUpdateState {
  updateAvailable: boolean;
  offlineReady: boolean;
  checking: boolean;
  applying: boolean;
  lastCheckedAt: string | null;
  checkStatus: UpdateCheckStatus;
  bannerDismissed: boolean;
  remoteVersion: string | null;
  remoteBuildId: string | null;
}

const LOCAL_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
const LOCAL_BUILD_DATE = typeof __BUILD_DATE__ !== 'undefined' ? __BUILD_DATE__ : '';
const LOCAL_BUILD_ID = typeof __BUILD_ID__ !== 'undefined' ? __BUILD_ID__ : 'dev';

const CHECK_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes for fast GitHub -> Vercel -> App sync

const listeners = new Set<(state: AppUpdateState) => void>();

let initialized = false;
let swRegistration: ServiceWorkerRegistration | null = null;
let updateSWFn: ((reloadPage?: boolean) => Promise<void>) | null = null;
let periodicInterval: number | null = null;

let currentState: AppUpdateState = {
  updateAvailable: false,
  offlineReady: false,
  checking: false,
  applying: false,
  lastCheckedAt: null,
  checkStatus: 'idle',
  bannerDismissed: false,
  remoteVersion: null,
  remoteBuildId: null,
};

function emit(patch: Partial<AppUpdateState>) {
  currentState = { ...currentState, ...patch };
  listeners.forEach((fn) => fn(currentState));
}

function nowFormatted(): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toLocaleString();
  }
}

async function fetchRemoteVersion(): Promise<RemoteVersionManifest | null> {
  try {
    const res = await fetch(`/version.json?t=${Date.now()}`, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        Pragma: 'no-cache',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as RemoteVersionManifest;
    return data && typeof data === 'object' ? data : null;
  } catch {
    return null;
  }
}

async function checkRemoteManifestMismatch(): Promise<boolean> {
  const remote = await fetchRemoteVersion();
  if (!remote?.buildId) return false;

  const isNewer = remote.buildId !== LOCAL_BUILD_ID;
  emit({
    remoteVersion: remote.version || null,
    remoteBuildId: remote.buildId,
  });

  if (isNewer) {
    emit({
      updateAvailable: true,
      checkStatus: 'update_found',
      bannerDismissed: false,
    });
  }
  return isNewer;
}

function attachRegistrationListeners(reg: ServiceWorkerRegistration) {
  swRegistration = reg;

  if (reg.waiting) {
    emit({ updateAvailable: true, checkStatus: 'update_found', bannerDismissed: false });
  }

  reg.addEventListener('updatefound', () => {
    const installing = reg.installing;
    if (!installing) return;
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker?.controller) {
        emit({ updateAvailable: true, checkStatus: 'update_found', bannerDismissed: false });
      }
    });
  });
}

async function runSilentSyncCheck() {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;
  try {
    await checkRemoteManifestMismatch();
    if (swRegistration) {
      await swRegistration.update();
    }
  } catch {
    // Silent background check should never interrupt the user
  }
}

function ensureRegistered() {
  if (initialized || typeof window === 'undefined') {
    return;
  }
  initialized = true;

  try {
    const cleanUrl = new URL(window.location.href);
    if (cleanUrl.searchParams.has('_upd')) {
      cleanUrl.searchParams.delete('_upd');
      window.history.replaceState(null, '', cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }
  } catch {
    // ignore URL cleanup errors
  }

  if ('serviceWorker' in navigator) {
    try {
      updateSWFn = registerSW({
        immediate: true,
        onNeedRefresh() {
          emit({ updateAvailable: true, checkStatus: 'update_found', bannerDismissed: false });
        },
        onOfflineReady() {
          emit({ offlineReady: true });
        },
        onRegisteredSW(_swUrl, reg) {
          if (reg) {
            attachRegistrationListeners(reg);
          }
        },
        onRegisterError() {
          // Keep app usable even if SW registration fails in restricted environments
        },
      });
    } catch {
      // ignore registration errors in unsupported contexts
    }
  }

  // Initial check shortly after boot so GitHub -> Vercel deploys notify immediately
  window.setTimeout(() => {
    void runSilentSyncCheck();
  }, 1500);

  if (periodicInterval === null) {
    periodicInterval = window.setInterval(() => {
      void runSilentSyncCheck();
    }, CHECK_INTERVAL_MS);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      void runSilentSyncCheck();
    }
  });

  window.addEventListener('online', () => {
    void runSilentSyncCheck();
  });
}

async function waitForInstallingWorker(reg: ServiceWorkerRegistration): Promise<boolean> {
  const installing = reg.installing;
  if (!installing) return Boolean(reg.waiting);

  return new Promise<boolean>((resolve) => {
    const timeout = window.setTimeout(() => resolve(Boolean(reg.waiting)), 6000);
    installing.addEventListener('statechange', () => {
      if (installing.state === 'installed') {
        window.clearTimeout(timeout);
        resolve(Boolean(navigator.serviceWorker?.controller));
      } else if (installing.state === 'redundant') {
        window.clearTimeout(timeout);
        resolve(false);
      }
    });
  });
}

async function executeApplyUpdate() {
  emit({ applying: true, checkStatus: 'update_found' });

  try {
    // 1. Activate waiting Service Worker if present
    if (updateSWFn && swRegistration?.waiting) {
      await updateSWFn(true);
      return;
    }

    if (swRegistration?.waiting) {
      swRegistration.waiting.postMessage({ type: 'SKIP_WAITING' });
    }

    // 2. Clear outdated Workbox/app caches so the next load fetches the newest Vercel build
    if (typeof window !== 'undefined' && 'caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(
        keys
          .filter((k) => !k.includes('google-fonts') && !k.includes('gstatic-fonts'))
          .map((k) => window.caches.delete(k))
      );
    }

    // 3. Reload fresh from server (preserving hash/state)
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('_upd', Date.now().toString(36));
      window.location.replace(url.toString());
    }
  } catch {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }
}

export function useAppUpdates() {
  const [state, setState] = useState<AppUpdateState>(currentState);

  useEffect(() => {
    ensureRegistered();
    listeners.add(setState);
    setState(currentState);
    return () => {
      listeners.delete(setState);
    };
  }, []);

  // When the user explicitly clicks "Procurar Atualizações", locate AND automatically apply if found
  const checkForUpdates = useCallback(async (autoApply = true) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      emit({ checking: false, checkStatus: 'offline', lastCheckedAt: nowFormatted() });
      return false;
    }

    emit({ checking: true, checkStatus: 'idle' });

    try {
      const reg =
        swRegistration ||
        (typeof navigator !== 'undefined' && 'serviceWorker' in navigator
          ? (await navigator.serviceWorker.getRegistration()) || null
          : null);

      if (reg) {
        swRegistration = reg;
      }

      const [remoteNewer, swNewer] = await Promise.all([
        checkRemoteManifestMismatch(),
        (async () => {
          if (!reg) return false;
          try {
            await reg.update();
            return Boolean(reg.waiting) || (await waitForInstallingWorker(reg));
          } catch {
            return Boolean(reg.waiting);
          }
        })(),
      ]);

      const found = Boolean(remoteNewer || swNewer || currentState.updateAvailable);

      if (found) {
        emit({
          checking: false,
          updateAvailable: true,
          checkStatus: 'update_found',
          bannerDismissed: false,
          lastCheckedAt: nowFormatted(),
        });

        if (autoApply) {
          // Give the user brief visual confirmation that an update was located before applying
          window.setTimeout(() => {
            void executeApplyUpdate();
          }, 700);
        }
        return true;
      }

      emit({
        checking: false,
        checkStatus: 'up_to_date',
        lastCheckedAt: nowFormatted(),
      });
      return false;
    } catch {
      emit({ checking: false, checkStatus: 'error', lastCheckedAt: nowFormatted() });
      return false;
    }
  }, []);

  const applyUpdate = useCallback(async () => {
    await executeApplyUpdate();
  }, []);

  const dismissBanner = useCallback(() => {
    emit({ bannerDismissed: true });
  }, []);

  return {
    ...state,
    version: LOCAL_VERSION,
    buildDate: LOCAL_BUILD_DATE,
    buildId: LOCAL_BUILD_ID,
    checkForUpdates,
    applyUpdate,
    dismissBanner,
  };
}
