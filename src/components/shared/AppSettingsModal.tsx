import React, { useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Bell,
  Box,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  Gavel,
  Globe,
  Info,
  KeyRound,
  Languages,
  Linkedin,
  Mail,
  MessageCircle,
  Newspaper,
  Radio,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Trophy,
  UserCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { UpdateCheckStatus } from '../../hooks/useAppUpdates';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useMocambola } from '../../store/MocambolaContext';
import { ALL_ADMIN_MODULES, ALL_ROLES, CURRENT_SEASON } from '../../utils/football';
import { MocambolaWordmark } from './BrandMark';
import { MemoriaDescritivaView } from './MemoriaDescritivaView';

export type SettingsTabId = 'updates' | 'about' | 'memorial';

interface AppSettingsModalProps {
  open: boolean;
  initialTab?: SettingsTabId;
  onClose: () => void;
  updateAvailable: boolean;
  offlineReady: boolean;
  checking: boolean;
  applying: boolean;
  lastCheckedAt: string | null;
  checkStatus: UpdateCheckStatus;
  version: string;
  buildDate: string;
  buildId: string;
  onCheckUpdates: () => Promise<boolean>;
  onApplyUpdate: () => Promise<void>;
}

const DEVELOPER_INFO = {
  name: 'Franzíssi Tripalonga',
  email: 'fttripas@gmail.com',
  whatsapp: '+258849547771',
  whatsappDigits: '258849547771',
  linkedin: 'fttripas@gmail.com',
};

const SUPPORTED_LANGUAGES = [
  { flag: '🇲🇿', label: 'Português', code: 'PT' },
  { flag: '🇬🇧', label: 'English', code: 'EN' },
  { flag: '🇫🇷', label: 'Français', code: 'FR' },
  { flag: '🇸🇦', label: 'العربية (RTL)', code: 'AR' },
  { flag: '🇹🇿', label: 'Kiswahili', code: 'SW' },
];

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  open,
  initialTab = 'updates',
  onClose,
  updateAvailable,
  offlineReady,
  checking,
  applying,
  lastCheckedAt,
  checkStatus,
  version,
  buildDate,
  buildId,
  onCheckUpdates,
  onApplyUpdate,
}) => {
  const { state, language, t } = useMocambola();
  const { isInstalled } = usePWAInstall();
  const [tab, setTab] = useState<SettingsTabId>(initialTab);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setTab(initialTab);
    }
  }, [open, initialTab]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const copyText = async (field: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
      window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  const renderStatusCard = () => {
    if (updateAvailable || checkStatus === 'update_found') {
      return (
        <div className="rounded-xl border-2 border-[#4ADE80] bg-gradient-to-r from-[#DCFCE7] via-[#E8FDF0] to-[#DCFCE7] px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center gap-3.5 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-[#BBF7D0] flex items-center justify-center shrink-0">
            <div className="w-9 h-9 rounded-full bg-[#16A34A] text-white flex items-center justify-center shadow-sm">
              <Check className="w-5 h-5 stroke-[3]" />
            </div>
          </div>
          <div className="hidden sm:block w-[3px] self-stretch rounded-full bg-[#16A34A]" />
          <div className="flex-1 min-w-0">
            <h4 className="font-display font-extrabold text-base sm:text-lg text-[#05381C] leading-tight">
              {t('settings.updateAvailableTitle')}!
            </h4>
            <p className="text-xs text-[#164E30] mt-0.5 leading-relaxed">
              {t('settings.updateAvailableBody')}
            </p>
          </div>
          <button
            type="button"
            onClick={onApplyUpdate}
            disabled={applying}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-b from-[#0A8A3C] to-[#06632A] hover:from-[#0B9943] hover:to-[#077230] disabled:opacity-70 text-white text-xs sm:text-sm font-extrabold shadow-md shrink-0 cursor-pointer transition-all"
          >
            <Download className="w-4 h-4" />
            <span>{applying ? t('settings.applyingUpdate') : t('settings.applyUpdate')}</span>
          </button>
        </div>
      );
    }

    if (checkStatus === 'offline') {
      return (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <WifiOff className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display font-bold text-base text-amber-900">
              {t('settings.offlineTitle')}
            </h4>
            <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
              {t('settings.offlineBody')}
            </p>
          </div>
        </div>
      );
    }

    if (checkStatus === 'error') {
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-red-100 text-red-600 flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display font-bold text-base text-red-900">
              {t('settings.errorTitle')}
            </h4>
            <p className="text-xs text-red-700 mt-0.5 leading-relaxed">
              {t('settings.errorBody')}
            </p>
          </div>
        </div>
      );
    }

    if (checkStatus === 'up_to_date') {
      return (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50/80 p-4 flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-emerald-100 text-[#0B6633] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h4 className="font-display font-bold text-base text-[#05381C]">
              {t('settings.upToDateTitle')}
            </h4>
            <p className="text-xs text-[#2B4E39] mt-0.5 leading-relaxed">
              {t('settings.upToDateBody')}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-full bg-blue-100 text-[#0A3D91] flex items-center justify-center shrink-0">
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <h4 className="font-display font-bold text-base text-[#0F172A]">
            {t('settings.idleTitle')}
          </h4>
          <p className="text-xs text-[#475569] mt-0.5 leading-relaxed">
            {t('settings.idleBody')}
          </p>
        </div>
      </div>
    );
  };

  const systemModules = [
    {
      icon: Trophy,
      color: 'text-[#0A3D91] bg-blue-50 border-blue-200',
      title: t('about.modCompsTitle'),
      desc: t('about.modCompsDesc'),
    },
    {
      icon: Radio,
      color: 'text-[#0B6633] bg-emerald-50 border-emerald-200',
      title: t('about.modLiveTitle'),
      desc: t('about.modLiveDesc'),
    },
    {
      icon: BarChart3,
      color: 'text-purple-700 bg-purple-50 border-purple-200',
      title: t('about.modStatsTitle'),
      desc: t('about.modStatsDesc'),
    },
    {
      icon: Users,
      color: 'text-amber-700 bg-amber-50 border-amber-200',
      title: t('about.modClubsTitle'),
      desc: t('about.modClubsDesc'),
    },
    {
      icon: Gavel,
      color: 'text-red-700 bg-red-50 border-red-200',
      title: t('about.modOpsTitle'),
      desc: t('about.modOpsDesc'),
    },
    {
      icon: Newspaper,
      color: 'text-sky-700 bg-sky-50 border-sky-200',
      title: t('about.modPortalTitle'),
      desc: t('about.modPortalDesc'),
    },
    {
      icon: KeyRound,
      color: 'text-indigo-700 bg-indigo-50 border-indigo-200',
      title: t('about.modPermsTitle'),
      desc: t('about.modPermsDesc'),
    },
    {
      icon: Bell,
      color: 'text-teal-700 bg-teal-50 border-teal-200',
      title: t('about.modNotifTitle'),
      desc: t('about.modNotifDesc'),
    },
  ];

  const liveStats = [
    { label: t('about.statComps'), value: state.competitions.length, accent: 'border-s-[#2563EB]' },
    { label: t('about.statClubs'), value: `${state.clubs.length} / ${state.entities.length}`, accent: 'border-s-[#059669]' },
    { label: t('about.statPlayers'), value: `${state.players.length} / ${state.coaches.length}`, accent: 'border-s-[#7C3AED]' },
    { label: t('about.statMatches'), value: state.matches.length, accent: 'border-s-[#D97706]' },
    { label: t('about.statVenues'), value: `${state.stadiums.length} / ${state.referees.length}`, accent: 'border-s-[#0284C7]' },
    { label: t('about.statUsers'), value: `${state.users.length} / ${ALL_ROLES.length}`, accent: 'border-s-[#DC2626]' },
  ];

  const entitiesCovered = [
    { code: 'FMF', name: t('about.entFmf') },
    { code: 'LMF', name: t('about.entLmf') },
    { code: 'APF', name: t('about.entApf') },
    { code: 'CAF', name: t('about.entCaf') },
  ];

  const currentYear = new Date().getFullYear();

  return (
    <div
      className="fixed inset-0 z-[95] bg-[#041024]/70 backdrop-blur-[3px] flex items-center justify-center p-3 sm:p-4"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      onClick={onClose}
    >
      <div
        className={`w-full ${
          tab === 'memorial' ? 'max-w-5xl' : 'max-w-3xl'
        } max-h-[92vh] bg-white rounded-2xl shadow-2xl border-2 border-[#0A3D91] flex flex-col overflow-hidden transition-[max-width] duration-200`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Royal-Navy Header */}
        <div
          className="relative px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0 overflow-hidden"
          style={{
            background: 'linear-gradient(120deg, #031538 0%, #072B6E 55%, #0A3E99 100%)',
          }}
        >
          <div
            className="pointer-events-none absolute -right-12 -top-12 w-56 h-40 rounded-full opacity-25"
            style={{
              background: 'radial-gradient(circle, #3B82F6 0%, transparent 70%)',
            }}
            aria-hidden="true"
          />
          <div className="relative flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-white/10 border border-white/25 flex items-center justify-center shrink-0 shadow-inner">
              <Settings className="w-6 h-6 text-[#F5C518]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-extrabold text-lg sm:text-xl leading-tight truncate tracking-tight">
                {t('settings.title')}
              </h2>
              <p className="text-[11.5px] text-white/80 truncate">{t('settings.subtitle')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('common.close')}
            className="relative p-1.5 rounded-lg text-white/85 hover:text-white hover:bg-white/15 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs Bar */}
        <div className="px-5 pt-2.5 bg-white border-b border-[#E2E8F0] flex items-center gap-1 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setTab('updates')}
            className={`relative px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 rounded-t-lg border-b-[3px] whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'updates'
                ? 'border-[#0B6633] text-[#05381C] bg-[#F8FAFC] border-x border-t border-x-[#E2E8F0] border-t-[#E2E8F0] -mb-[1px]'
                : 'border-transparent text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <RefreshCw className={`w-4 h-4 ${tab === 'updates' ? 'text-[#0B6633]' : ''}`} />
            <span>{t('settings.tabUpdates')}</span>
            {updateAvailable && (
              <span className="w-2.5 h-2.5 rounded-full bg-[#E02424] animate-pulse" />
            )}
          </button>

          <span className="w-px h-5 bg-[#E2E8F0] mx-1 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setTab('about')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 rounded-t-lg border-b-[3px] whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'about'
                ? 'border-[#0A3D91] text-[#072B6E] bg-[#F8FAFC] border-x border-t border-x-[#E2E8F0] border-t-[#E2E8F0] -mb-[1px]'
                : 'border-transparent text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <Info className={`w-4 h-4 ${tab === 'about' ? 'text-[#0A3D91]' : ''}`} />
            <span>{t('settings.tabAbout')}</span>
          </button>

          <span className="w-px h-5 bg-[#E2E8F0] mx-1 shrink-0" aria-hidden="true" />

          <button
            type="button"
            onClick={() => setTab('memorial')}
            className={`px-4 py-2.5 text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 rounded-t-lg border-b-[3px] whitespace-nowrap transition-colors cursor-pointer ${
              tab === 'memorial'
                ? 'border-[#041C48] text-[#041C48] bg-[#F8FAFC] border-x border-t border-x-[#E2E8F0] border-t-[#E2E8F0] -mb-[1px]'
                : 'border-transparent text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            <FileText className={`w-4 h-4 ${tab === 'memorial' ? 'text-[#041C48]' : ''}`} />
            <span>{t('settings.tabMemorial')}</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 bg-gradient-to-b from-[#F8FAFC] to-white">
          {tab === 'updates' ? (
            <>
              {renderStatusCard()}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void onCheckUpdates();
                  }}
                  disabled={checking || applying}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#041C48] to-[#0A3480] hover:from-[#06255C] hover:to-[#0C409B] disabled:opacity-65 text-white text-xs sm:text-sm font-extrabold shadow-md transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${checking || applying ? 'animate-spin' : ''}`} />
                  <span>
                    {applying
                      ? t('settings.applyingUpdate')
                      : checking
                      ? t('settings.checkingUpdates')
                      : t('settings.checkUpdates')}
                  </span>
                </button>

                {lastCheckedAt && (
                  <p className="text-[11px] text-[#475569] tabular-nums">
                    {t('settings.lastChecked')}:{' '}
                    <strong className="text-[#0F172A]">{lastCheckedAt}</strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
                {/* Version Card */}
                <div className="rounded-xl border border-[#CBD5E1] border-s-4 border-s-[#2563EB] bg-white p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-blue-100 text-[#2563EB] flex items-center justify-center shrink-0">
                    <Box className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                      {t('settings.versionLabel')}
                    </p>
                    <p className="font-display font-extrabold text-xl text-[#0F172A] tabular-nums leading-tight">
                      v{version}
                    </p>
                    <p className="text-[11px] text-[#64748B] font-mono truncate">#{buildId}</p>
                  </div>
                </div>

                {/* Build Date Card */}
                <div className="rounded-xl border border-[#CBD5E1] border-s-4 border-s-[#7C3AED] bg-white p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-purple-100 text-[#7C3AED] flex items-center justify-center shrink-0">
                    <Calendar className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                      {t('settings.buildDateLabel')}
                    </p>
                    <p className="font-display font-extrabold text-xl text-[#0F172A] tabular-nums leading-tight">
                      {buildDate || '—'}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {t('about.lastBuildSub')}
                    </p>
                  </div>
                </div>

                {/* Execution Mode Card */}
                <div className="rounded-xl border border-[#CBD5E1] border-s-4 border-s-[#059669] bg-white p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#059669] flex items-center justify-center shrink-0">
                    {isInstalled ? (
                      <Smartphone className="w-6 h-6" />
                    ) : (
                      <Globe className="w-6 h-6" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                      {t('settings.modeLabel')}
                    </p>
                    <p className="font-display font-extrabold text-lg text-[#0F172A] leading-tight">
                      {isInstalled ? t('settings.modeInstalled') : t('settings.modeBrowser')}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {isInstalled ? t('about.modeInstalledSub') : t('about.modeBrowserSub')}
                    </p>
                  </div>
                </div>

                {/* Offline Cache Card */}
                <div className="rounded-xl border border-[#CBD5E1] border-s-4 border-s-[#D97706] bg-white p-4 shadow-sm flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-full bg-amber-100 text-[#D97706] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B]">
                      {t('settings.offlineCacheLabel')}
                    </p>
                    <p className="font-display font-extrabold text-lg text-[#0F172A] leading-tight">
                      {offlineReady ? t('settings.cacheReady') : t('settings.cachePending')}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {offlineReady ? t('about.cacheReadySub') : t('about.cachePendingSub')}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : tab === 'memorial' ? (
            <MemoriaDescritivaView version={version} buildDate={buildDate} buildId={buildId} />
          ) : (
            <div className="space-y-4">
              {/* 1. Official Identity Hero */}
              <div
                className="rounded-xl border border-[#1E3A8A]/25 p-4 sm:p-5 text-white flex flex-col sm:flex-row sm:items-center gap-4 shadow-sm"
                style={{
                  background: 'linear-gradient(125deg, #04183D 0%, #07306F 60%, #065F32 100%)',
                }}
              >
                <img
                  src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
                  alt="MOÇAMBOLA"
                  className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl object-contain bg-white border-2 border-[#F5C518]/60 shadow-md shrink-0 p-1"
                />
                <div className="min-w-0 space-y-1.5">
                  <h3 className="text-2xl sm:text-3xl text-white leading-none">
                    <MocambolaWordmark />
                  </h3>
                  <p className="text-xs text-white/90 font-semibold">
                    {t('about.tagline')}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[10.5px] font-extrabold">
                    <span className="px-2 py-0.5 rounded bg-[#F5C518] text-[#04183D] tabular-nums">
                      v{version}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-white/15 border border-white/25 text-white tabular-nums">
                      {t('settings.seasonLabel')}: {CURRENT_SEASON}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-300/40 text-emerald-100">
                      PWA Offline
                    </span>
                    <span className="px-2 py-0.5 rounded bg-sky-500/25 border border-sky-300/40 text-sky-100">
                      5 {t('about.languagesShort')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Description */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-1.5">
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91]">
                  {t('about.overviewHeading')}
                </h4>
                <p className="text-xs text-[#334155] leading-relaxed">
                  {t('settings.aboutDesc')}
                </p>
                <p className="text-xs text-[#475569] leading-relaxed">
                  {t('about.missionText')}
                </p>
              </div>

              {/* 2. Live Platform Metrics */}
              <div>
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91] mb-2">
                  {t('about.statsHeading')}
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {liveStats.map((st) => (
                    <div
                      key={st.label}
                      className={`rounded-lg border border-[#E2E8F0] border-s-4 ${st.accent} bg-white px-3 py-2.5`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wide text-[#64748B] truncate">
                        {st.label}
                      </p>
                      <p className="font-display font-extrabold text-lg text-[#0F172A] tabular-nums leading-tight mt-0.5">
                        {st.value}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3. Complete System Modules */}
              <div>
                <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91] mb-2">
                  {t('about.modulesHeading')} ({ALL_ADMIN_MODULES.length})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {systemModules.map((mod) => {
                    const ModIcon = mod.icon;
                    return (
                      <div
                        key={mod.title}
                        className="rounded-lg border border-[#E2E8F0] bg-white p-3 flex items-start gap-2.5"
                      >
                        <div
                          className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${mod.color}`}
                        >
                          <ModIcon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-display font-bold text-xs text-[#0F172A] leading-tight">
                            {mod.title}
                          </p>
                          <p className="text-[11px] text-[#475569] mt-0.5 leading-snug">
                            {mod.desc}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. Official Languages & Covered Entities */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91]">
                    <Languages className="w-3.5 h-3.5" />
                    <span>{t('about.languagesHeading')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SUPPORTED_LANGUAGES.map((l) => (
                      <span
                        key={l.code}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#1E293B]"
                      >
                        <span>{l.flag}</span>
                        <span>{l.label}</span>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
                  <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91]">
                    <Building2 className="w-3.5 h-3.5" />
                    <span>{t('about.entitiesHeading')}</span>
                  </div>
                  <div className="space-y-1.5">
                    {entitiesCovered.map((ent) => (
                      <div key={ent.code} className="flex items-center gap-2 text-[11px]">
                        <span className="px-1.5 py-0.5 rounded bg-[#072B6E] text-[#F5C518] font-extrabold text-[10px] shrink-0">
                          {ent.code}
                        </span>
                        <span className="text-[#334155] leading-tight">{ent.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* 5. Technical Specifications */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#0A3D91]">
                  <Cpu className="w-3.5 h-3.5" />
                  <span>{t('about.techHeading')}</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('settings.versionLabel')}</span>
                    <strong className="text-[#0F172A] tabular-nums">v{version}</strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('about.buildIdLabel')}</span>
                    <strong className="text-[#0F172A] font-mono text-[11px]">#{buildId}</strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('settings.buildDateLabel')}</span>
                    <strong className="text-[#0F172A] tabular-nums">{buildDate || '—'}</strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('settings.modeLabel')}</span>
                    <strong className="text-[#0F172A]">
                      {isInstalled ? t('settings.modeInstalled') : t('settings.modeBrowser')}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('settings.offlineCacheLabel')}</span>
                    <strong className={offlineReady ? 'text-[#0B6633]' : 'text-amber-700'}>
                      {offlineReady ? t('settings.cacheReady') : t('settings.cachePending')}
                    </strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('about.syncLabel')}</span>
                    <strong className="text-[#0F172A] text-end">{t('about.syncValue')}</strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('about.notifPolicyLabel')}</span>
                    <strong className="text-[#0F172A] text-end">{t('about.notifPolicyValue')}</strong>
                  </div>
                  <div className="flex justify-between gap-2 py-1 border-b border-[#F1F5F9]">
                    <span className="text-[#64748B]">{t('about.securityLabel')}</span>
                    <strong className="text-[#0F172A] text-end">{t('about.securityValue')}</strong>
                  </div>
                </div>
              </div>

              {/* 6. Developer & System Owner */}
              <div className="rounded-xl border-2 border-[#0B6633]/25 bg-gradient-to-br from-[#F0FDF4] to-white p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#0B6633] text-white flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-[#0B6633]">
                      {t('settings.developerTitle')}
                    </p>
                    <h4 className="font-display font-extrabold text-lg text-[#111318] leading-tight">
                      {DEVELOPER_INFO.name}
                    </h4>
                    <p className="text-[11px] font-medium text-[#4B5563]">
                      {t('settings.developerRole')}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  {/* Email */}
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#D1D5DB]/80 rounded-md px-3 py-2">
                    <a
                      href={`mailto:${DEVELOPER_INFO.email}`}
                      className="flex items-center gap-2.5 min-w-0 text-xs font-semibold text-[#111318] hover:text-[#0B6633]"
                    >
                      <Mail className="w-4 h-4 text-[#0B6633] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#6B7280] font-bold uppercase">
                          {t('settings.emailLabel')}
                        </p>
                        <p className="truncate">{DEVELOPER_INFO.email}</p>
                      </div>
                    </a>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`mailto:${DEVELOPER_INFO.email}`}
                        className="p-1.5 rounded hover:bg-[#ECFDF5] text-[#0B6633]"
                        title={t('settings.emailLabel')}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void copyText('email', DEVELOPER_INFO.email)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111318] cursor-pointer"
                      >
                        {copiedField === 'email' ? (
                          <Check className="w-3 h-3 text-[#0B6633]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedField === 'email' ? t('settings.copied') : t('settings.copy')}</span>
                      </button>
                    </div>
                  </div>

                  {/* WhatsApp */}
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#D1D5DB]/80 rounded-md px-3 py-2">
                    <a
                      href={`https://wa.me/${DEVELOPER_INFO.whatsappDigits}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2.5 min-w-0 text-xs font-semibold text-[#111318] hover:text-[#0B6633]"
                    >
                      <MessageCircle className="w-4 h-4 text-[#16A34A] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#6B7280] font-bold uppercase">
                          {t('settings.whatsappLabel')}
                        </p>
                        <p className="truncate tabular-nums">{DEVELOPER_INFO.whatsapp}</p>
                      </div>
                    </a>
                    <div className="flex items-center gap-1 shrink-0">
                      <a
                        href={`https://wa.me/${DEVELOPER_INFO.whatsappDigits}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-1.5 rounded hover:bg-[#ECFDF5] text-[#16A34A]"
                        title={t('settings.whatsappLabel')}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => void copyText('whatsapp', DEVELOPER_INFO.whatsapp)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111318] cursor-pointer"
                      >
                        {copiedField === 'whatsapp' ? (
                          <Check className="w-3 h-3 text-[#0B6633]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiedField === 'whatsapp' ? t('settings.copied') : t('settings.copy')}</span>
                      </button>
                    </div>
                  </div>

                  {/* LinkedIn */}
                  <div className="flex items-center justify-between gap-2 bg-white border border-[#D1D5DB]/80 rounded-md px-3 py-2">
                    <div className="flex items-center gap-2.5 min-w-0 text-xs font-semibold text-[#111318]">
                      <Linkedin className="w-4 h-4 text-[#0A66C2] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[10px] text-[#6B7280] font-bold uppercase">
                          {t('settings.linkedinLabel')}
                        </p>
                        <p className="truncate">{DEVELOPER_INFO.linkedin}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void copyText('linkedin', DEVELOPER_INFO.linkedin)}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#111318] shrink-0 cursor-pointer"
                    >
                      {copiedField === 'linkedin' ? (
                        <Check className="w-3 h-3 text-[#0B6633]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      <span>{copiedField === 'linkedin' ? t('settings.copied') : t('settings.copy')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* 7. Legal / Rights */}
              <div className="text-center space-y-1 pt-1">
                <p className="text-[11px] font-semibold text-[#334155]">
                  © {currentYear} MOÇAMBOLA · {t('settings.rightsOwner')}
                </p>
                <p className="text-[10.5px] text-[#64748B] leading-relaxed max-w-xl mx-auto">
                  {t('about.legalNote')}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer matching screenshot */}
        <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 text-xs font-medium text-[#0A3D91]">
            <Info className="w-4 h-4 shrink-0" />
            <span>{t('about.footerTip')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-gradient-to-r from-[#041C48] to-[#0A3480] hover:from-[#06255C] hover:to-[#0C409B] text-white text-xs font-extrabold shadow-sm cursor-pointer transition-all"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t('common.close')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface AppUpdateToastProps {
  visible: boolean;
  applying: boolean;
  onApply: () => void;
  onOpenSettings: () => void;
  onDismiss: () => void;
}

export const AppUpdateToast: React.FC<AppUpdateToastProps> = ({
  visible,
  applying,
  onApply,
  onOpenSettings,
  onDismiss,
}) => {
  const { language, t } = useMocambola();

  if (!visible) return null;

  return (
    <div
      dir={language === 'ar' ? 'rtl' : 'ltr'}
      className="fixed bottom-4 end-4 z-[88] w-[calc(100vw-2rem)] max-w-sm rounded-xl bg-[#041C48] text-white shadow-2xl border border-[#F5C518]/60 p-4"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-full bg-[#F5C518] text-[#041C48] flex items-center justify-center shrink-0">
          <Bell className="w-4 h-4" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-display font-bold text-sm leading-tight">
            {t('settings.toastTitle')}
          </h4>
          <p className="text-[11px] text-white/80 mt-0.5 leading-relaxed">
            {t('settings.toastBody')}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onApply}
              disabled={applying}
              className="px-3 py-1.5 rounded-md bg-[#F5C518] hover:bg-[#e5b612] text-[#041C48] text-[11px] font-bold cursor-pointer disabled:opacity-70"
            >
              {applying ? t('settings.applyingUpdate') : t('settings.applyUpdate')}
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              className="px-3 py-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold cursor-pointer"
            >
              {t('settings.toastOpen')}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label={t('common.close')}
          className="p-1 text-white/60 hover:text-white cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
