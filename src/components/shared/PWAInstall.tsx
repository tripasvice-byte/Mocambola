import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Globe,
  Laptop,
  MonitorSmartphone,
  RefreshCw,
  Share2,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { useMocambola } from '../../store/MocambolaContext';
import { AfricanLanguage } from '../../types';
import { AFRICAN_LANGUAGES } from '../../utils/i18n';
import { MocambolaHeroBanner } from './MocambolaHeroBanner';

const OS_LABELS: Record<string, string> = {
  ios: 'iPhone / iPad (iOS)',
  android: 'Android',
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux / ChromeOS',
  other: 'Web / Desktop',
};

export const PWAInstallGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { language, setLanguage, t } = useMocambola();
  const {
    isInstallable,
    isInstalled,
    os,
    browser,
    isEmbeddedIframe,
    installing,
    install,
    recheckInstalled,
  } = usePWAInstall();
  const [previewBypassed, setPreviewBypassed] = useState(false);
  const [checkedMsg, setCheckedMsg] = useState(false);

  // Already running as an installed app (standalone / fullscreen / etc.)
  if (isInstalled || (isEmbeddedIframe && previewBypassed)) {
    return <>{children}</>;
  }

  const getInstructions = (): string[] => {
    if (os === 'ios') {
      return [t('pwa.stepIos1'), t('pwa.stepIos2'), t('pwa.stepIos3')];
    }
    if (os === 'android' && browser === 'firefox') {
      return [t('pwa.stepFirefoxAndroid1'), t('pwa.stepFirefoxAndroid2'), t('pwa.stepOpenApp')];
    }
    if (os === 'android' && browser === 'samsung') {
      return [t('pwa.stepSamsung1'), t('pwa.stepSamsung2'), t('pwa.stepOpenApp')];
    }
    if (os === 'macos' && browser === 'safari') {
      return [t('pwa.stepSafariMac1'), t('pwa.stepSafariMac2'), t('pwa.stepOpenApp')];
    }
    if (os === 'android') {
      return [t('pwa.stepChromeAndroid1'), t('pwa.stepChromeAndroid2'), t('pwa.stepOpenApp')];
    }
    return [t('pwa.stepDesktop1'), t('pwa.stepDesktop2'), t('pwa.stepOpenApp')];
  };

  const steps = getInstructions();
  const DeviceIcon = os === 'ios' || os === 'android' ? Smartphone : Laptop;

  const handleVerify = () => {
    const ok = recheckInstalled();
    if (!ok) {
      setCheckedMsg(true);
      setTimeout(() => setCheckedMsg(false), 3500);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] bg-[#0B0E14] text-white flex flex-col overflow-y-auto"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {/* Unified official MOÇAMBOLA header banner with the real Mozambique flag */}
      <MocambolaHeroBanner compact />

      <div className="relative flex-1 flex items-center justify-center p-4">
        {/* Subtle radial glow */}
        <div
          className="pointer-events-none fixed inset-0 opacity-20"
          style={{
            background:
              'radial-gradient(circle at 50% 25%, #0B6633 0%, rgba(11,14,20,0) 60%)',
          }}
          aria-hidden="true"
        />

        <div className="relative w-full max-w-md bg-[#121620] border border-white/10 rounded-[4px] p-6 sm:p-8 shadow-2xl my-auto">
        {/* Top bar: Language switcher */}
        <div className="flex items-center justify-between gap-2 mb-6">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/70 bg-white/5 border border-white/10 px-2.5 py-1 rounded-[2px]">
            <DeviceIcon className="w-3.5 h-3.5 text-[#FF4B44]" />
            <span>{OS_LABELS[os] || 'Dispositivo'}</span>
          </span>

          <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-[2px] px-2 py-1">
            <Globe className="w-3.5 h-3.5 text-white/60" />
            <select
              aria-label={t('common.language')}
              value={language}
              onChange={(e) => setLanguage(e.target.value as AfricanLanguage)}
              className="text-xs font-semibold bg-transparent text-white border-0 cursor-pointer focus:outline-none"
            >
              {AFRICAN_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code} className="text-[#111318]">
                  {l.flag} {l.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Official App Icon & Title */}
        <div className="flex flex-col items-center text-center mb-6">
          <img
            src="/pwa-192x192.png"
            alt="MOÇAMBOLA"
            className="w-24 h-24 object-contain drop-shadow-2xl mb-3"
          />
          <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#FF4B44] mb-1">
            {t('pwa.requiredBadge')}
          </span>
          <h1 className="font-display font-extrabold text-3xl tracking-tight text-white leading-none">
            {t('pwa.gateTitle')}
          </h1>
          <p className="text-xs text-white/70 mt-2.5 leading-relaxed max-w-sm">
            {t('pwa.gateSubtitle')} Após instalar, o ícone oficial MOÇAMBOLA fica visível na tela principal do telefone.
          </p>
        </div>

        {/* Primary Native Install Button (Android / Windows / macOS / Linux Chromium) */}
        {isInstallable ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={install}
              disabled={installing}
              className="w-full py-3.5 px-4 rounded-[3px] bg-[#FF4B44] hover:bg-[#E0352E] disabled:opacity-70 text-white font-display font-bold text-lg tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Download className="w-5 h-5" />
              <span>{installing ? t('pwa.installing') : t('pwa.installNow')}</span>
            </button>
            <p className="text-[11px] text-white/55 text-center leading-relaxed">
              {t('pwa.autoOpenHint')}
            </p>
          </div>
        ) : (
          /* Guided OS-Specific Mandatory Instructions (iOS, Safari, Firefox, Samsung, Desktop) */
          <div className="bg-white/5 border border-white/10 rounded-[3px] p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              {os === 'ios' ? (
                <Share2 className="w-4 h-4 text-[#FF4B44] shrink-0" />
              ) : (
                <MonitorSmartphone className="w-4 h-4 text-[#FF4B44] shrink-0" />
              )}
              <span>{t('pwa.howToInstall')}</span>
            </div>

            <ol className="space-y-2.5 text-xs text-white/85">
              {steps.map((stepText, idx) => (
                <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                  <span className="w-5 h-5 rounded-full bg-[#FF4B44] text-white font-bold text-[11px] flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{stepText}</span>
                </li>
              ))}
            </ol>

            <button
              type="button"
              onClick={handleVerify}
              className="w-full mt-2 py-2.5 px-3 rounded-[3px] bg-[#FF4B44] hover:bg-[#E0352E] text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('pwa.verifyInstalled')}</span>
            </button>

            {checkedMsg && (
              <p className="text-[11px] text-amber-300 text-center font-medium">
                {t('pwa.notYetInstalled')}
              </p>
            )}
          </div>
        )}

        {/* Benefits row */}
        <div className="mt-5 pt-4 border-t border-white/10 grid grid-cols-3 gap-2 text-center text-[10px] text-white/65 font-medium">
          <div className="flex flex-col items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('pwa.featFast')}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('pwa.featOffline')}</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t('pwa.featAllOs')}</span>
          </div>
        </div>

        {/* Editor iframe preview note ONLY when embedded inside a cross-origin iframe (never on live Vercel URL) */}
        {isEmbeddedIframe && (
          <div className="mt-4 pt-3 border-t border-white/10 text-center">
            <button
              type="button"
              onClick={() => setPreviewBypassed(true)}
              className="text-[11px] text-white/45 hover:text-white/80 underline cursor-pointer"
            >
              {t('pwa.iframePreviewLink')}
            </button>
          </div>
        )}
        </div>
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ variant?: 'light' | 'dark' }> = ({
  variant = 'light',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useMocambola();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const btnClasses =
    variant === 'dark'
      ? 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-white/35 bg-white/10 text-white hover:bg-white/20 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer'
      : 'inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold border border-[#111318] text-[#111318] hover:bg-[#111318] hover:text-white rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer';

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={btnClasses}>
        <Download className="w-3.5 h-3.5" />
        <span className="hidden xl:inline">{t('pwa.installBtn')}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowGuide(true)} className={btnClasses}>
          <Download className="w-3.5 h-3.5" />
          <span className="hidden xl:inline">{t('pwa.installBtn')}</span>
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-[4px] bg-white p-6 shadow-xl text-[#111318]">
              <h3 className="font-display font-bold text-xl">{t('pwa.howToInstall')}</h3>
              <ol className="mt-3 space-y-2 text-xs text-[#374151]">
                <li>1. {t('pwa.stepIos1')}</li>
                <li>2. {t('pwa.stepIos2')}</li>
                <li>3. {t('pwa.stepIos3')}</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="mt-4 w-full rounded bg-[#111318] py-2 text-xs font-semibold text-white cursor-pointer"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { t } = useMocambola();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-4 left-4 z-[90] flex items-center gap-2 rounded-[3px] bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="w-3.5 h-3.5" />
      <span>{t('pwa.offlineNotice')}</span>
    </div>
  );
};
