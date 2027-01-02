import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  CheckCircle2,
  CreditCard,
  Database,
  Download,
  FileBarChart2,
  Globe,
  HardDrive,
  Headphones,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  RotateCcw,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Trash2,
  Upload,
  UserCheck,
  UserCog,
  Wrench,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId, AfricanLanguage, OrganizingEntity } from '../../types';
import { AFRICAN_LANGUAGES } from '../../utils/i18n';
import { CURRENT_SEASON, downloadCsv, PROVINCES, uid } from '../../utils/football';
import { UsersAdminModule } from './AdminSystemModules';
import { PlatformOwnerDashboardView } from './PlatformOwnerDashboardView';
import { ClubCrest } from '../shared/ClubCrest';

const PLATFORM_SETTINGS_KEY = 'mocambola_platform_owner_settings_v1';

interface PlatformSettingsState {
  platformName: string;
  primaryDomain: string;
  supportEmail: string;
  timezone: string;
  accentColor: string;
  maintenanceMode: boolean;
  maintenanceWindow: string;
  mfaRequiredOwner: boolean;
  maxLoginAttempts: number;
  sessionTimeoutHours: number;
  enabledModules: Record<string, boolean>;
  licenses: {
    id: string;
    entityId: string;
    plan: 'Enterprise Nacional' | 'Liga Profissional' | 'Associação Provincial';
    status: 'Ativa' | 'Suspensa' | 'A Renovar';
    validUntil: string;
    annualFeeMzn: number;
    paid: boolean;
  }[];
  tickets: {
    id: string;
    institution: string;
    subject: string;
    priority: 'Alta' | 'Média' | 'Normal';
    status: 'Aberto' | 'Em Análise' | 'Resolvido';
    createdAt: string;
  }[];
}

function loadPlatformSettings(entities: OrganizingEntity[]): PlatformSettingsState {
  const defaultLicenses = entities.slice(0, 6).map((ent, idx) => ({
    id: `lic-${ent.id}`,
    entityId: ent.id,
    plan:
      ent.level === 'global'
        ? ('Enterprise Nacional' as const)
        : ent.level === 'nacional' || ent.level === 'especial'
        ? ('Liga Profissional' as const)
        : ('Associação Provincial' as const),
    status: 'Ativa' as const,
    validUntil: idx === 0 ? '2028-12-31' : '2027-12-31',
    annualFeeMzn: ent.level === 'global' ? 450000 : ent.level === 'nacional' ? 220000 : 85000,
    paid: true,
  }));

  const fallback: PlatformSettingsState = {
    platformName: 'MOÇAMBOLA — Plataforma Oficial de Gestão Desportiva',
    primaryDomain: 'mocambola.co.mz',
    supportEmail: 'suporte@mocambola.co.mz',
    timezone: 'Africa/Maputo (UTC+2)',
    accentColor: '#0A3D91',
    maintenanceMode: false,
    maintenanceWindow: 'Domingo · 02:00 – 03:30 CAT',
    mfaRequiredOwner: true,
    maxLoginAttempts: 5,
    sessionTimeoutHours: 12,
    enabledModules: {
      competicoes: true,
      tempoRealDelegado: true,
      ligaAfricana: true,
      notificacoesPush: true,
      portalClubes: true,
      multimedia: true,
    },
    licenses: defaultLicenses,
    tickets: [
      {
        id: 'tkt-101',
        institution: 'Federação Moçambicana de Futebol (FMF)',
        subject: 'Sincronização de escalas de delegados para a Jornada 8',
        priority: 'Normal',
        status: 'Resolvido',
        createdAt: TODAY_ISO,
      },
      {
        id: 'tkt-102',
        institution: 'Associação Provincial de Futebol de Sofala',
        subject: 'Ativação de nova conta de Gestor de Competição provincial',
        priority: 'Alta',
        status: 'Em Análise',
        createdAt: TODAY_ISO,
      },
    ],
  };

  try {
    const raw = localStorage.getItem(PLATFORM_SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlatformSettingsState>;
      return {
        ...fallback,
        ...parsed,
        enabledModules: { ...fallback.enabledModules, ...(parsed.enabledModules || {}) },
        licenses: parsed.licenses && parsed.licenses.length > 0 ? parsed.licenses : fallback.licenses,
        tickets: parsed.tickets && parsed.tickets.length > 0 ? parsed.tickets : fallback.tickets,
      };
    }
  } catch {
    // ignore storage errors
  }
  return fallback;
}

export function usePlatformSettings() {
  const { state } = useMocambola();
  const [settings, setSettings] = useState<PlatformSettingsState>(() =>
    loadPlatformSettings(state.entities)
  );

  useEffect(() => {
    try {
      localStorage.setItem(PLATFORM_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings]);

  return [settings, setSettings] as const;
}

function SubTabBar({
  tabs,
  active,
  onSelect,
}: {
  tabs: { id: string; label: string }[];
  active: string;
  onSelect: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5 pb-1">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          onClick={() => onSelect(tab.id)}
          className={`px-3 py-1.5 rounded text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            active === tab.id
              ? 'bg-[#0A2558] border-[#0A2558] text-white shadow-xs'
              : 'bg-white border-[#CBD5E1] text-[#1E293B] hover:border-[#0A2558]/50 hover:bg-[#EFF6FF]'
          }`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/* =====================================================================
   0. PAINEL PRINCIPAL DO PROPRIETÁRIO DO SISTEMA
===================================================================== */
export const PlatformOwnerDashboard: React.FC<{
  onNavigateModule: (mod: AdminModuleId, subTab?: string) => void;
}> = ({ onNavigateModule }) => {
  const [settings] = usePlatformSettings();
  return (
    <PlatformOwnerDashboardView
      licenses={settings.licenses}
      tickets={settings.tickets}
      onNavigateModule={onNavigateModule}
    />
  );
};

/* =====================================================================
   1. ADMINISTRAÇÃO DA PLATAFORMA
===================================================================== */
export const PlatformConfigModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const { language, setLanguage, t } = useMocambola();
  const [settings, setSettings] = usePlatformSettings();
  const [subTab, setSubTab] = useState(initialSubTab || 'general');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const notifySaved = (msg: string) => {
    setSavedMsg(msg);
    window.setTimeout(() => setSavedMsg(null), 3000);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('plat.cfg.title')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.cfg.sub')}</p>
      </div>

      <SubTabBar
        active={subTab}
        onSelect={setSubTab}
        tabs={[
          { id: 'general', label: t('menu.item.plat-general') },
          { id: 'visual', label: t('menu.item.plat-visual') },
          { id: 'modules', label: t('menu.item.plat-modules') },
          { id: 'params', label: t('menu.item.plat-params') },
          { id: 'langs', label: t('menu.item.plat-langs') },
          { id: 'apis', label: t('menu.item.plat-apis') },
        ]}
      />

      {savedMsg && (
        <div className="bg-sky-50 border border-sky-300 text-sky-900 rounded px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0A2558]" />
          <span>{savedMsg}</span>
        </div>
      )}

      {subTab === 'general' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-3 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.cfg.nameLabel')}</span>
              <input
                value={settings.platformName}
                onChange={(e) => setSettings({ ...settings, platformName: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.cfg.domainLabel')}</span>
              <input
                value={settings.primaryDomain}
                onChange={(e) => setSettings({ ...settings, primaryDomain: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.cfg.emailLabel')}</span>
              <input
                value={settings.supportEmail}
                onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.cfg.tzLabel')}</span>
              <input
                value={settings.timezone}
                onChange={(e) => setSettings({ ...settings, timezone: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2"
              />
            </label>
          </div>
          <button
            type="button"
            onClick={() => notifySaved(t('plat.cfg.saved'))}
            className="px-4 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
          >
            {t('plat.cfg.saveBtn')}
          </button>
        </div>
      )}

      {subTab === 'visual' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-4 text-xs">
          <p className="font-semibold text-[#0F172A]">{t('plat.cfg.visualTitle')}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded border border-[#1E3A8A] bg-[#061530] text-white space-y-1">
              <p className="text-[11px] font-bold uppercase text-sky-300">{t('plat.cfg.env1')}</p>
              <p className="font-display font-bold text-base">{t('plat.cfg.env1Name')}</p>
              <p className="text-sky-100/80">{t('plat.cfg.env1Desc')}</p>
            </div>
            <div className="p-4 rounded border border-emerald-700 bg-[#022C16] text-white space-y-1">
              <p className="text-[11px] font-bold uppercase text-emerald-300">{t('plat.cfg.env2')}</p>
              <p className="font-display font-bold text-base">{t('plat.cfg.env2Name')}</p>
              <p className="text-emerald-100/80">{t('plat.cfg.env2Desc')}</p>
            </div>
          </div>
        </div>
      )}

      {subTab === 'modules' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-3 text-xs">
          <p className="font-semibold text-[#0F172A]">{t('plat.cfg.modulesTitle')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {[
              ['competicoes', t('plat.cfg.mod.competicoes')],
              ['tempoRealDelegado', t('plat.cfg.mod.tempoRealDelegado')],
              ['ligaAfricana', t('plat.cfg.mod.ligaAfricana')],
              ['notificacoesPush', t('plat.cfg.mod.notificacoesPush')],
              ['portalClubes', t('plat.cfg.mod.portalClubes')],
              ['multimedia', t('plat.cfg.mod.multimedia')],
            ].map(([key, label]) => {
              const checked = settings.enabledModules[key] !== false;
              return (
                <label
                  key={key}
                  className="flex items-center justify-between gap-3 p-3 rounded border border-[#E2E8F0] hover:bg-[#F8FAFC] cursor-pointer"
                >
                  <span className="font-semibold text-[#1E293B]">{label}</span>
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      setSettings({
                        ...settings,
                        enabledModules: { ...settings.enabledModules, [key]: e.target.checked },
                      });
                      notifySaved(t('plat.cfg.modUpdated'));
                    }}
                    className="w-4 h-4 accent-[#0A2558]"
                  />
                </label>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'params' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-[#64748B]">{t('plat.cfg.paramSeason')}</p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] mt-1 tabular-nums">{CURRENT_SEASON}</p>
          </div>
          <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-[#64748B]">{t('plat.cfg.paramPoints')}</p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] mt-1 tabular-nums">3 / 1 / 0</p>
          </div>
          <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]">
            <p className="text-[#64748B]">{t('plat.cfg.paramClock')}</p>
            <p className="font-display font-extrabold text-xl text-[#0A2558] mt-1 tabular-nums">{t('plat.cfg.paramClockVal')}</p>
          </div>
        </div>
      )}

      {subTab === 'langs' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-3 text-xs">
          <p className="font-semibold text-[#0F172A]">{t('plat.cfg.langsTitle')}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {AFRICAN_LANGUAGES.map((lang) => {
              const isCurrent = language === lang.code;
              return (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => {
                    setLanguage(lang.code as AfricanLanguage);
                    notifySaved(`${t('plat.cfg.langChanged')} ${lang.name}.`);
                  }}
                  className={`p-3 rounded border text-start transition-colors cursor-pointer flex items-center justify-between ${
                    isCurrent
                      ? 'bg-[#0A2558] border-[#0A2558] text-white'
                      : 'bg-white border-[#CBD5E1] hover:border-[#0A2558]'
                  }`}
                >
                  <span>
                    <strong className="block text-sm">{lang.flag} {lang.name}</strong>
                    <span className={`text-[11px] ${isCurrent ? 'text-sky-200' : 'text-[#64748B]'}`}>
                      {lang.countries}
                    </span>
                  </span>
                  {isCurrent && <CheckCircle2 className="w-4 h-4 text-sky-300 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {subTab === 'apis' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-3 text-xs">
          <div className="divide-y divide-[#E2E8F0]">
            {[
              ['BroadcastChannel Live Sync API', t('plat.cfg.apiSync')],
              ['Service Worker & Offline PWA Cache', typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? t('plat.cfg.apiSwOk') : t('plat.cfg.apiSwNo')],
              ['Storage Persistence Layer', t('plat.cfg.apiStore')],
            ].map(([name, status]) => (
              <div key={name} className="py-3 flex items-center justify-between gap-2">
                <span className="font-semibold text-[#0F172A]">{name}</span>
                <span className="text-[11px] font-bold text-[#0A2558]">{status}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   2. GESTÃO DE INSTITUIÇÕES
===================================================================== */
export const PlatformInstitutionsModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const { state, saveEntity, deleteEntity, getClub, t } = useMocambola();
  const [subTab, setSubTab] = useState(initialSubTab || 'all');
  const [suspendedIds, setSuspendedIds] = useState<string[]>([]);
  const [enrollmentDivisionFilter, setEnrollmentDivisionFilter] = useState<'all' | 'i_divisao' | 'ii_divisao'>('all');
  const [enrollmentSearch, setEnrollmentSearch] = useState('');
  const [form, setForm] = useState<Omit<OrganizingEntity, 'id'>>({
    name: '',
    shortName: '',
    level: 'provincial',
    province: 'Maputo Cidade',
    president: '',
    email: '',
  });
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const filteredEntities = useMemo(() => {
    if (subTab === 'national') {
      return state.entities.filter((e) => e.level === 'global' || e.level === 'nacional' || e.level === 'especial');
    }
    if (subTab === 'provincial') {
      return state.entities.filter((e) => e.level === 'provincial' || e.level === 'distrital');
    }
    return state.entities;
  }, [state.entities, subTab]);

  const filteredEnrollments = useMemo(() => {
    const q = enrollmentSearch.trim().toLowerCase();
    return (state.clubEnrollments || [])
      .filter((enr) => {
        if (enrollmentDivisionFilter !== 'all' && enr.divisionId !== enrollmentDivisionFilter) return false;
        if (!q) return true;
        const c = getClub(enr.clubId);
        return (
          (c?.name || enr.clubId).toLowerCase().includes(q) ||
          enr.season.toLowerCase().includes(q) ||
          enr.divisionId.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.season.localeCompare(a.season) || a.divisionId.localeCompare(b.divisionId));
  }, [state.clubEnrollments, enrollmentDivisionFilter, enrollmentSearch, getClub]);

  const clubHistoryEntries = useMemo(
    () => state.officialClubHistory || [],
    [state.officialClubHistory]
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.instituicoes')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.inst.sub')}</p>
      </div>

      <SubTabBar
        active={subTab}
        onSelect={setSubTab}
        tabs={[
          { id: 'all', label: `${t('menu.item.inst-all')} (${state.entities.length})` },
          { id: 'provincial', label: 'Associações de Futebol' },
          { id: 'national', label: 'Federações e Entidades' },
          { id: 'enrollments', label: `Inscrições nas Competições (${(state.clubEnrollments || []).length})` },
          { id: 'history', label: `Histórico dos Clubes (${clubHistoryEntries.length})` },
          { id: 'create', label: t('menu.item.inst-create') },
          { id: 'access', label: t('menu.item.inst-access') },
        ]}
      />

      {feedback && (
        <div className="bg-sky-50 border border-sky-300 text-sky-900 rounded px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0A2558]" />
          <span>{feedback}</span>
        </div>
      )}

      {subTab === 'enrollments' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all' as const, label: 'Todas as Divisões' },
                { id: 'i_divisao' as const, label: '1.ª Divisão (Moçambola)' },
                { id: 'ii_divisao' as const, label: '2.ª Divisão' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEnrollmentDivisionFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-md font-semibold cursor-pointer transition-colors ${
                    enrollmentDivisionFilter === opt.id
                      ? 'bg-[#1D4ED8] text-white'
                      : 'bg-[#F1F5F9] text-[#334155] hover:bg-[#E2E8F0]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <input
              type="search"
              value={enrollmentSearch}
              onChange={(e) => setEnrollmentSearch(e.target.value)}
              placeholder="Pesquisar clube ou época..."
              className="border border-[#CBD5E1] rounded-md px-3 py-1.5 text-xs min-w-[210px]"
            />
          </div>

          <div className="bg-white border border-[#CBD5E1] rounded-lg overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569] text-[11px]">
                  <tr>
                    <th className="py-2.5 px-4 text-start font-semibold">Clube</th>
                    <th className="py-2.5 px-3 text-start font-semibold">Divisão</th>
                    <th className="py-2.5 px-3 text-start font-semibold">Época</th>
                    <th className="py-2.5 px-3 text-start font-semibold">Estado</th>
                    <th className="py-2.5 px-4 text-start font-semibold">Nota / Validação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredEnrollments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 text-center text-[#64748B]">
                        Sem inscrições encontradas para os filtros seleccionados.
                      </td>
                    </tr>
                  ) : (
                    filteredEnrollments.map((enr) => {
                      const club = getClub(enr.clubId);
                      const isDiv1 = enr.divisionId === 'i_divisao';
                      return (
                        <tr key={enr.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-2.5 px-4">
                            <div className="flex items-center gap-2.5">
                              {club && (
                                <ClubCrest
                                  clubId={club.id}
                                  logoUrl={club.logoUrl}
                                  shortName={club.shortName}
                                  primaryColor={club.primaryColor}
                                  secondaryColor={club.secondaryColor}
                                  shieldStyle={club.shieldStyle}
                                  size={24}
                                />
                              )}
                              <span className="font-semibold text-[#0F172A]">
                                {club?.name || enr.clubId}
                              </span>
                            </div>
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap font-semibold text-[#334155]">
                            {isDiv1
                              ? '1.ª Divisão'
                              : enr.divisionId === 'ii_divisao'
                              ? '2.ª Divisão'
                              : enr.divisionId}
                          </td>
                          <td className="py-2.5 px-3 tabular-nums text-[#475569] whitespace-nowrap">
                            {enr.season}
                          </td>
                          <td className="py-2.5 px-3 whitespace-nowrap">
                            <span
                              className={`text-[11px] font-semibold ${
                                enr.status === 'ativo'
                                  ? 'text-emerald-700'
                                  : enr.status === 'despromovido'
                                  ? 'text-red-700'
                                  : enr.status === 'promovido'
                                  ? 'text-blue-700'
                                  : 'text-slate-600'
                              }`}
                            >
                              {enr.status === 'ativo'
                                ? 'Activa'
                                : enr.status === 'despromovido'
                                ? 'Despromovido'
                                : enr.status === 'promovido'
                                ? 'Promovido'
                                : 'Histórico'}
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-[#64748B]">
                            {enr.note || enr.validatedBy || 'Validação administrativa'}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {(state.divisionCorrectionLog || []).length > 0 && (
            <div className="bg-white border border-[#CBD5E1] rounded-lg p-4 space-y-2 text-xs">
              <h2 className="font-display font-bold text-sm text-[#0F172A]">
                Registo de Correcções de Separação de Divisões
              </h2>
              <div className="divide-y divide-[#F1F5F9]">
                {(state.divisionCorrectionLog || []).slice(0, 10).map((rec) => (
                  <div key={rec.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[#1E293B]">{rec.description}</span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">
                      {rec.season} · {rec.timestamp.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'history' && (
        <div className="space-y-4">
          <div className="bg-white border border-[#CBD5E1] rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div>
              <h2 className="font-display font-bold text-sm text-[#0F172A]">
                Histórico de Alterações e Protecção dos Clubes
              </h2>
              <p className="text-[#64748B]">
                Versões protegidas, alterações autorizadas e cópias de segurança guardadas na plataforma.
              </p>
            </div>
            <span className="text-xs font-semibold text-[#0F172A] tabular-nums">
              {(state.officialClubBackups || []).length} cópia(s) de segurança
            </span>
          </div>

          <div className="bg-white border border-[#CBD5E1] rounded-lg divide-y divide-[#E2E8F0] text-xs">
            {clubHistoryEntries.length === 0 ? (
              <div className="py-10 text-center text-[#64748B]">
                Ainda não existem alterações registadas no histórico oficial dos clubes.
              </div>
            ) : (
              clubHistoryEntries.slice(0, 40).map((entry) => {
                const club = getClub(entry.clubId);
                return (
                  <div key={entry.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {club && (
                        <ClubCrest
                          clubId={club.id}
                          logoUrl={club.logoUrl}
                          shortName={club.shortName}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          shieldStyle={club.shieldStyle}
                          size={26}
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-[#0F172A] truncate">
                          {entry.clubName} <span className="text-[#64748B] font-normal">· v{entry.version}</span>
                        </p>
                        <p className="text-[11px] text-[#475569] truncate">
                          {entry.summary}
                        </p>
                        <p className="text-[10px] text-[#64748B]">
                          {entry.actorName} ({entry.actorRole})
                        </p>
                      </div>
                    </div>
                    <div className="text-end shrink-0 tabular-nums">
                      <p className="text-[11px] text-[#475569]">{entry.at.slice(0, 10)}</p>
                      <p className={`text-[10px] font-semibold ${entry.syncedToCloud ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {entry.syncedToCloud ? 'Sincronizado' : 'Guardado localmente'}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {(subTab === 'create' || subTab === 'all') && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) return;
            saveEntity({
              ...form,
              name: form.name.trim(),
              shortName: (form.shortName || form.name.slice(0, 8)).trim().toUpperCase(),
            });
            setFeedback(t('plat.inst.registered'));
            setTimeout(() => setFeedback(null), 3500);
            setForm({ ...form, name: '', shortName: '', president: '', email: '' });
          }}
          className="bg-white border border-[#CBD5E1] rounded-md p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
        >
          <input
            required
            placeholder={t('plat.inst.namePh')}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="sm:col-span-2 border border-[#CBD5E1] rounded px-2.5 py-2"
          />
          <input
            placeholder={t('plat.inst.shortPh')}
            value={form.shortName}
            onChange={(e) => setForm({ ...form, shortName: e.target.value })}
            className="border border-[#CBD5E1] rounded px-2.5 py-2"
          />
          <select
            value={form.level}
            onChange={(e) => setForm({ ...form, level: e.target.value as OrganizingEntity['level'] })}
            className="border border-[#CBD5E1] rounded px-2 py-2 bg-white"
          >
            <option value="nacional">{t('plat.inst.lvNacional')}</option>
            <option value="provincial">{t('plat.inst.lvProvincial')}</option>
            <option value="distrital">{t('plat.inst.lvDistrital')}</option>
            <option value="especial">{t('plat.inst.lvEspecial')}</option>
            <option value="global">{t('plat.inst.lvGlobal')}</option>
          </select>
          <select
            value={form.province}
            onChange={(e) => setForm({ ...form, province: e.target.value })}
            className="border border-[#CBD5E1] rounded px-2 py-2 bg-white"
          >
            {PROVINCES.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
          <button
            type="submit"
            className="px-4 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
          >
            {t('common.register')}
          </button>
        </form>
      )}

      {subTab !== 'enrollments' && subTab !== 'history' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md divide-y divide-[#E2E8F0] text-xs">
          {filteredEntities.map((ent) => {
            const isSuspended = suspendedIds.includes(ent.id);
            return (
              <div key={ent.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#0F172A]">
                    {ent.name} <span className="text-[#475569]">({ent.shortName})</span>
                  </p>
                  <p className="text-[11px] text-[#64748B]">
                    {t('common.level')}: {ent.level} · {ent.province} · {t('common.president')}: {ent.president || '—'} · {ent.email || '—'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setSuspendedIds((prev) =>
                        prev.includes(ent.id) ? prev.filter((id) => id !== ent.id) : [...prev, ent.id]
                      )
                    }
                    className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                      isSuspended
                        ? 'bg-red-50 text-red-700 border border-red-200'
                        : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    }`}
                  >
                    {isSuspended ? t('plat.inst.suspended') : t('plat.inst.active')}
                  </button>
                  {ent.id !== 'ent-fmf' && (
                    <button
                      type="button"
                      onClick={() => deleteEntity(ent.id)}
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                      aria-label={t('plat.inst.deleteAria')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   3. UTILIZADORES E SEGURANÇA
===================================================================== */
export const PlatformSecurityModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const { state, t, tRole, tNotif } = useMocambola();
  const [settings, setSettings] = usePlatformSettings();
  const [subTab, setSubTab] = useState(initialSubTab || 'users');

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.utilizadores_seguranca')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.sec.sub')}</p>
      </div>

      <SubTabBar
        active={subTab}
        onSelect={setSubTab}
        tabs={[
          { id: 'users', label: t('plat.sec.tabUsers') },
          { id: 'policies', label: t('menu.item.sec-policies') },
          { id: 'sessions', label: t('menu.item.sec-sessions') },
          { id: 'audit', label: t('plat.sec.tabAudit') },
        ]}
      />

      {subTab === 'users' && <UsersAdminModule />}

      {subTab === 'policies' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-3 text-xs">
          <label className="flex items-center justify-between p-3 rounded border border-[#E2E8F0] cursor-pointer">
            <span>
              <strong className="block text-[#0F172A]">{t('plat.sec.mfaTitle')}</strong>
              <span className="text-[#64748B]">{t('plat.sec.mfaDesc')}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.mfaRequiredOwner}
              onChange={(e) => setSettings({ ...settings, mfaRequiredOwner: e.target.checked })}
              className="w-4 h-4 accent-[#0A2558]"
            />
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.sec.maxAttempts')}</span>
              <input
                type="number"
                min={3}
                max={10}
                value={settings.maxLoginAttempts}
                onChange={(e) => setSettings({ ...settings, maxLoginAttempts: Number(e.target.value) || 5 })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2 tabular-nums"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-[#334155] block mb-1">{t('plat.sec.sessionHours')}</span>
              <input
                type="number"
                min={1}
                max={72}
                value={settings.sessionTimeoutHours}
                onChange={(e) => setSettings({ ...settings, sessionTimeoutHours: Number(e.target.value) || 12 })}
                className="w-full border border-[#CBD5E1] rounded px-3 py-2 tabular-nums"
              />
            </label>
          </div>
        </div>
      )}

      {subTab === 'sessions' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md divide-y divide-[#E2E8F0] text-xs">
          {state.users
            .filter((u) => u.status === 'ativo')
            .slice(0, 8)
            .map((u) => (
              <div key={u.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#0F172A]">{u.name} · <span className="text-[#0A2558]">{tRole(u.role)}</span></p>
                  <p className="text-[11px] text-[#64748B]">{u.email} · {t('common.lastAccess')}: {u.lastLogin}</p>
                </div>
                <span className="text-[11px] font-bold text-emerald-700">{t('plat.sec.sessionVerified')}</span>
              </div>
            ))}
        </div>
      )}

      {subTab === 'audit' && (
        <div className="bg-white border border-[#CBD5E1] rounded-md divide-y divide-[#E2E8F0] text-xs">
          {state.notifications.slice(0, 12).map((rawN) => {
            const n = tNotif(rawN);
            return (
              <div key={n.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#0F172A]">{n.title}</p>
                  <p className="text-[11px] text-[#64748B]">{n.message}</p>
                </div>
                <span className="text-[11px] text-[#64748B] tabular-nums whitespace-nowrap">
                  {n.createdAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   4. SUBSCRIÇÕES E LICENCIAMENTO
===================================================================== */
export const PlatformSubscriptionsModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const { state, getEntity, t } = useMocambola();
  const [settings, setSettings] = usePlatformSettings();
  const [subTab, setSubTab] = useState(initialSubTab || 'licenses');

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const totalRevenue = settings.licenses.reduce((sum, l) => sum + (l.paid ? l.annualFeeMzn : 0), 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.subscricoes')}</h1>
          <p className="text-xs text-[#475569]">{t('plat.sub.sub')}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              'mocambola-licencas-faturacao.csv',
              ['Instituicao', 'Plano', 'Estado', 'Validade', 'Valor_MZN', 'Pago'],
              settings.licenses.map((l) => [
                getEntity(l.entityId)?.name || l.entityId,
                l.plan,
                l.status,
                l.validUntil,
                l.annualFeeMzn,
                l.paid ? t('common.yes') : t('common.pending'),
              ])
            )
          }
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0A2558] text-white text-xs font-semibold cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" /> {t('plat.sub.exportCsv')}
        </button>
      </div>

      <SubTabBar
        active={subTab}
        onSelect={setSubTab}
        tabs={[
          { id: 'plans', label: t('menu.item.sub-plans') },
          { id: 'licenses', label: t('plat.sub.tabValid') },
          { id: 'billing', label: t('menu.item.sub-billing') },
        ]}
      />

      {subTab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          {[
            { name: t('plat.sub.planNat'), price: t('plat.sub.planNatPrice'), scope: t('plat.sub.planNatDesc') },
            { name: t('plat.sub.planPro'), price: t('plat.sub.planProPrice'), scope: t('plat.sub.planProDesc') },
            { name: t('plat.sub.planProv'), price: t('plat.sub.planProvPrice'), scope: t('plat.sub.planProvDesc') },
          ].map((pl) => (
            <div key={pl.name} className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-2">
              <p className="font-display font-bold text-base text-[#0F172A]">{pl.name}</p>
              <p className="font-display font-extrabold text-xl text-[#0A2558] tabular-nums">{pl.price}</p>
              <p className="text-[#475569] leading-relaxed">{pl.scope}</p>
            </div>
          ))}
        </div>
      )}

      {(subTab === 'licenses' || subTab === 'billing') && (
        <div className="space-y-3">
          <div className="bg-white border border-[#CBD5E1] rounded-md p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>{t('plat.sub.revenue')}</span>
            <strong className="font-display font-extrabold text-xl text-[#0A2558] tabular-nums">
              {totalRevenue.toLocaleString('pt-PT')} MZN
            </strong>
          </div>

          <div className="overflow-x-auto bg-white border border-[#CBD5E1] rounded-md">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-[#0A2558] text-white">
                  <th className="py-2.5 px-3 text-start">{t('plat.sub.thInst')}</th>
                  <th className="py-2.5 px-2 text-start">{t('plat.sub.thPlan')}</th>
                  <th className="py-2.5 px-2 text-center">{t('plat.sub.thValid')}</th>
                  <th className="py-2.5 px-2 text-end">{t('plat.sub.thValue')}</th>
                  <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
                  <th className="py-2.5 px-3 text-end">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {settings.licenses.map((lic) => {
                  const ent = state.entities.find((e) => e.id === lic.entityId);
                  const planLabel =
                    lic.plan === 'Enterprise Nacional'
                      ? t('plat.sub.planNat')
                      : lic.plan === 'Liga Profissional'
                      ? t('plat.sub.planPro')
                      : t('plat.sub.planProv');
                  return (
                    <tr key={lic.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-3 font-bold text-[#0F172A]">{ent?.name || lic.entityId}</td>
                      <td className="py-2.5 px-2">{planLabel}</td>
                      <td className="py-2.5 px-2 text-center">{lic.validUntil}</td>
                      <td className="py-2.5 px-2 text-end font-semibold">{lic.annualFeeMzn.toLocaleString('pt-PT')}</td>
                      <td className={`py-2.5 px-2 text-center font-bold ${lic.status === 'Ativa' ? 'text-emerald-700' : 'text-red-700'}`}>
                        {lic.status === 'Ativa' ? t('plat.sub.stActive') : t('plat.sub.stSuspended')}
                      </td>
                      <td className="py-2.5 px-3 text-end">
                        <button
                          type="button"
                          onClick={() =>
                            setSettings({
                              ...settings,
                              licenses: settings.licenses.map((item) =>
                                item.id === lic.id
                                  ? {
                                      ...item,
                                      status: item.status === 'Ativa' ? 'Suspensa' : 'Ativa',
                                      validUntil: '2028-12-31',
                                    }
                                  : item
                              ),
                            })
                          }
                          className="px-2.5 py-1 rounded bg-[#EFF6FF] hover:bg-[#0A2558] text-[#0A2558] hover:text-white font-semibold cursor-pointer transition-colors"
                        >
                          {lic.status === 'Ativa' ? t('plat.sub.renew') : t('plat.sub.reactivate')}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   5. INFRA-ESTRUTURA E DADOS
===================================================================== */
export const PlatformInfraModule: React.FC<{ initialSubTab?: string }> = ({ initialSubTab }) => {
  const { state, resetDemoData, t } = useMocambola();
  const [subTab, setSubTab] = useState(initialSubTab || 'monitor');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (initialSubTab) setSubTab(initialSubTab);
  }, [initialSubTab]);

  const jsonSizeKb = useMemo(() => {
    try {
      return (new Blob([JSON.stringify(state)]).size / 1024).toFixed(1);
    } catch {
      return '0.0';
    }
  }, [state]);

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mocambola-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setMsg(t('plat.inf.exported'));
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.infraestrutura')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.inf.sub')}</p>
      </div>

      <SubTabBar
        active={subTab}
        onSelect={setSubTab}
        tabs={[
          { id: 'monitor', label: t('menu.item.inf-monitor') },
          { id: 'backup', label: t('menu.item.inf-backup') },
        ]}
      />

      {msg && (
        <div className="bg-sky-50 border border-sky-300 text-sky-900 rounded px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#0A2558]" />
          <span>{msg}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 text-xs">
        {[
          [t('plat.inf.kpiStorage'), `${jsonSizeKb} KB`],
          [t('plat.inf.kpiMatches'), state.matches.length],
          [t('plat.inf.kpiPlayersClubs'), state.players.length + state.clubs.length],
          [t('plat.inf.kpiNewsMedia'), state.news.length + state.media.length],
        ].map(([label, val]) => (
          <div key={String(label)} className="bg-white border border-[#CBD5E1] rounded-md p-4">
            <p className="text-[#64748B]">{label}</p>
            <p className="font-display font-extrabold text-2xl text-[#0F172A] mt-1 tabular-nums">{val}</p>
          </div>
        ))}
      </div>

      <div className="bg-white border border-[#CBD5E1] rounded-md p-5 flex flex-wrap items-center gap-3 text-xs">
        <button
          type="button"
          onClick={handleExportBackup}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
        >
          <Download className="w-4 h-4" /> {t('plat.inf.exportBtn')}
        </button>

        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded border border-[#0A2558] text-[#0A2558] hover:bg-[#EFF6FF] font-semibold cursor-pointer">
          <Upload className="w-4 h-4" /> {t('plat.inf.importBtn')}
          <input
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                try {
                  const parsed = JSON.parse(String(reader.result));
                  if (parsed && Array.isArray(parsed.clubs) && Array.isArray(parsed.matches)) {
                    localStorage.setItem('mocambola_platform_state_v1', JSON.stringify(parsed));
                    window.location.reload();
                  } else {
                    setMsg(t('plat.inf.invalidJson'));
                  }
                } catch {
                  setMsg(t('plat.inf.readErr'));
                }
              };
              reader.readAsText(file);
            }}
          />
        </label>

        <button
          type="button"
          onClick={() => {
            resetDemoData();
            setMsg(t('plat.inf.resetDone'));
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" /> {t('plat.inf.resetBtn')}
        </button>
      </div>
    </div>
  );
};

/* =====================================================================
   6. MANUTENÇÃO E ACTUALIZAÇÕES
===================================================================== */
export const PlatformMaintenanceModule: React.FC = () => {
  const { state, t } = useMocambola();
  const [settings, setSettings] = usePlatformSettings();
  const [diagnosticResult, setDiagnosticResult] = useState<string | null>(null);

  const runDiagnostics = () => {
    const clubIds = new Set(state.clubs.map((c) => c.id));
    const orphanPlayers = state.players.filter((p) => !clubIds.has(p.clubId)).length;
    const orphanMatches = state.matches.filter(
      (m) => !clubIds.has(m.homeClubId) || !clubIds.has(m.awayClubId)
    ).length;
    setDiagnosticResult(
      `${t('plat.mnt.diagDone')}: ${state.clubs.length} ${t('plat.mnt.diagClubs')}, ${orphanPlayers} ${t('plat.mnt.diagOrphanPlayers')}, ${orphanMatches} ${t('plat.mnt.diagOrphanMatches')}.`
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.manutencao')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.mnt.sub')}</p>
      </div>

      <div className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E8F0]">
          <div>
            <p className="font-bold text-sm text-[#0F172A]">{t('plat.mnt.version')}</p>
            <p className="text-[#64748B]">{t('plat.mnt.window')}: {settings.maintenanceWindow}</p>
          </div>
          <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={settings.maintenanceMode}
              onChange={(e) => setSettings({ ...settings, maintenanceMode: e.target.checked })}
              className="w-4 h-4 accent-[#0A2558]"
            />
            <span>{t('plat.mnt.mode')}</span>
          </label>
        </div>

        <button
          type="button"
          onClick={runDiagnostics}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
        >
          <Activity className="w-4 h-4" /> {t('plat.mnt.runBtn')}
        </button>

        {diagnosticResult && (
          <div className="p-3 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold">
            {diagnosticResult}
          </div>
        )}
      </div>
    </div>
  );
};

/* =====================================================================
   7. RELATÓRIOS DA PLATAFORMA
===================================================================== */
export const PlatformReportsModule: React.FC = () => {
  const { state, getEntity, t } = useMocambola();
  const [settings] = usePlatformSettings();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.relatorios_plataforma')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.rep.sub')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
        {[
          {
            title: t('plat.rep.usage'),
            count: `${state.users.length} ${t('plat.rep.accounts')}`,
            onDownload: () =>
              downloadCsv(
                'plataforma-utilizadores.csv',
                ['Nome', 'Email', 'Perfil', 'Estado', 'UltimoAcesso'],
                state.users.map((u) => [u.name, u.email, u.role, u.status, u.lastLogin])
              ),
          },
          {
            title: t('plat.rep.inst'),
            count: `${state.entities.length} ${t('plat.rep.institutions')}`,
            onDownload: () =>
              downloadCsv(
                'plataforma-instituicoes.csv',
                ['Nome', 'Sigla', 'Nivel', 'Provincia', 'Presidente', 'Email'],
                state.entities.map((e) => [e.name, e.shortName, e.level, e.province, e.president, e.email])
              ),
          },
          {
            title: t('plat.rep.subs'),
            count: `${settings.licenses.length} ${t('plat.rep.licenses')}`,
            onDownload: () =>
              downloadCsv(
                'plataforma-subscricoes.csv',
                ['Instituicao', 'Plano', 'Estado', 'Validade', 'Valor_MZN'],
                settings.licenses.map((l) => [getEntity(l.entityId)?.name || l.entityId, l.plan, l.status, l.validUntil, l.annualFeeMzn])
              ),
          },
        ].map((rep) => (
          <div key={rep.title} className="bg-white border border-[#CBD5E1] rounded-md p-4 flex flex-col justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-sm text-[#0F172A]">{rep.title}</h2>
              <p className="text-[#64748B] mt-1 tabular-nums">{rep.count}</p>
            </div>
            <button
              type="button"
              onClick={rep.onDownload}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> {t('plat.rep.downloadCsv')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =====================================================================
   8. SUPORTE TÉCNICO
===================================================================== */
export const PlatformSupportModule: React.FC = () => {
  const { t } = useMocambola();
  const [settings, setSettings] = usePlatformSettings();
  const [subject, setSubject] = useState('');
  const [institution, setInstitution] = useState('Federação Moçambicana de Futebol (FMF)');

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">{t('menu.grp.suporte')}</h1>
        <p className="text-xs text-[#475569]">{t('plat.sup.sub')}</p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!subject.trim()) return;
          setSettings({
            ...settings,
            tickets: [
              {
                id: uid('tkt'),
                institution,
                subject: subject.trim(),
                priority: 'Alta',
                status: 'Aberto',
                createdAt: new Date().toISOString().slice(0, 10),
              },
              ...settings.tickets,
            ],
          });
          setSubject('');
        }}
        className="bg-white border border-[#CBD5E1] rounded-md p-4 flex flex-wrap gap-2.5 text-xs"
      >
        <input
          value={institution}
          onChange={(e) => setInstitution(e.target.value)}
          className="border border-[#CBD5E1] rounded px-3 py-2 min-w-[220px]"
          placeholder={t('plat.sup.instPh')}
        />
        <input
          required
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="flex-1 min-w-[220px] border border-[#CBD5E1] rounded px-3 py-2"
          placeholder={t('plat.sup.subjPh')}
        />
        <button
          type="submit"
          className="px-4 py-2 rounded bg-[#0A2558] hover:bg-[#0D337A] text-white font-semibold cursor-pointer"
        >
          {t('plat.sup.submitBtn')}
        </button>
      </form>

      <div className="bg-white border border-[#CBD5E1] rounded-md divide-y divide-[#E2E8F0] text-xs">
        {settings.tickets.map((tkt) => (
          <div key={tkt.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-bold text-[#0F172A]">{tkt.subject}</p>
              <p className="text-[11px] text-[#64748B]">{tkt.institution} · {tkt.createdAt}</p>
            </div>
            <button
              type="button"
              onClick={() =>
                setSettings({
                  ...settings,
                  tickets: settings.tickets.map((item) =>
                    item.id === tkt.id
                      ? { ...item, status: item.status === 'Resolvido' ? 'Em Análise' : 'Resolvido' }
                      : item
                  ),
                })
              }
              className={`px-2.5 py-1 rounded font-bold text-[11px] cursor-pointer ${
                tkt.status === 'Resolvido'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-amber-50 text-amber-800'
              }`}
            >
              {tkt.status === 'Resolvido'
                ? t('plat.sup.stResolved')
                : tkt.status === 'Em Análise'
                ? t('plat.sup.stReview')
                : t('plat.sup.stOpen')}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

/* =====================================================================
   9. CONTA DO PROPRIETÁRIO / CONTA DO ADMINISTRADOR (PARTILHADO)
===================================================================== */
export const AccountSecurityModule: React.FC<{
  variant: 'owner' | 'federation';
  onExitAdmin: () => void;
}> = ({ variant, onExitAdmin }) => {
  const { activeUser, saveUser, t, tRole } = useMocambola();
  const [name, setName] = useState(activeUser.name);
  const [email, setEmail] = useState(activeUser.email);
  const [newPassword, setNewPassword] = useState('');
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    setName(activeUser.name);
    setEmail(activeUser.email);
  }, [activeUser.id, activeUser.name, activeUser.email]);

  const accentBtn =
    variant === 'owner'
      ? 'bg-[#0A2558] hover:bg-[#0D337A] text-white'
      : 'bg-[#0B6633] hover:bg-[#085229] text-white';

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-[#0F172A]">
          {variant === 'owner' ? t('menu.grp.conta_proprietario') : t('menu.grp.conta_admin')}
        </h1>
        <p className="text-xs text-[#475569]">
          {tRole(activeUser.role)} · {t('plat.acc.sub')}
        </p>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded px-4 py-2 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>{msg}</span>
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim() || !email.trim()) return;
          saveUser({
            ...activeUser,
            name: name.trim(),
            email: email.trim(),
            ...(newPassword.trim().length >= 4 ? { password: newPassword.trim() } : {}),
          });
          setNewPassword('');
          setMsg(t('plat.acc.saved'));
        }}
        className="bg-white border border-[#CBD5E1] rounded-md p-5 space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">{t('plat.acc.fullName')}</span>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded px-3 py-2"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">{t('plat.acc.email')}</span>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded px-3 py-2"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">{t('plat.acc.newPass')}</span>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t('plat.acc.newPassPh')}
              className="w-full border border-[#CBD5E1] rounded px-3 py-2"
            />
          </label>
          <label className="flex items-center justify-between p-3 rounded border border-[#E2E8F0] cursor-pointer self-end">
            <span className="inline-flex items-center gap-2 font-semibold text-[#0F172A]">
              <KeyRound className="w-4 h-4" />
              <span>{t('plat.acc.mfa')}</span>
            </span>
            <input
              type="checkbox"
              checked={mfaEnabled}
              onChange={(e) => setMfaEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0B6633]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
          <button
            type="submit"
            className={`px-4 py-2 rounded font-semibold cursor-pointer ${accentBtn}`}
          >
            {t('plat.acc.saveBtn')}
          </button>
          <button
            type="button"
            onClick={onExitAdmin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-red-600 hover:bg-red-700 text-white font-semibold cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> {t('plat.acc.logoutBtn')}
          </button>
        </div>
      </form>
    </div>
  );
};

// Re-export unused icons map guard not needed since imports are explicit
export const PLATFORM_ICONS_EXPORT = {
  Server,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Sliders,
  Globe,
  Lock,
  UserCheck,
  UserCog,
  FileBarChart2,
  Headphones,
  AlertTriangle,
};
