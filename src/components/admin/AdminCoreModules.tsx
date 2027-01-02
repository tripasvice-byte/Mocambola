import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDown,
  ArrowUp,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Gavel,
  Lock,
  MapPin,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Shield,
  Sparkles,
  Square,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { AFRICAN_COUNTRIES, generateAfricanLeagueSchedule } from '../../data/africanClubsData';
import { useLiveNow } from '../../hooks/useLiveNow';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import { MatchCalendarBoard } from '../shared/MatchCalendarBoard';
import {
  AdminModuleId,
  AgeGroup,
  Competition,
  CompetitionCategory,
  CompetitionFormat,
  CompetitionGroup,
  CompetitionStatus,
  DivisionTier,
  Gender,
  LeagueLevel,
  Match,
  MatchEvent,
  MatchEventType,
  MatchStatus,
  Player,
  SportType,
} from '../../types';
import {
  canAccessModule,
  canControlLiveMatch,
  canEditCompetition,
  canStartMatch,
  canValidateMatch,
  CATEGORY_LABELS,
  CURRENT_SEASON,
  CURRENT_SEASON_START_YEAR,
  DEFAULT_TIEBREAKERS,
  FORMAT_LABELS,
  generateRoundRobinSchedule,
  getCurrentSeason,
  getLeagueMeta,
  getLiveMatchClock,
  isInternationalCompetition,
  isInternationalMatch,
  MOZAMBIQUE_DISTRICTS,
  PROVINCES,
  TIEBREAKER_LABELS,
} from '../../utils/football';
import {
  computePlayerDisciplineSummary,
  isPlayerExpelledInMatch,
} from '../../utils/disciplineEngine';
import { ClubCrest } from '../shared/ClubCrest';
import { RoleWorkspaceBanner } from './RoleWorkspaces';
import { LeagueGovernancePanel } from './LeagueGovernancePanel';
import {
  checkTeamExclusivity,
  DIVISION_MISMATCH_ERROR,
  getCompetitionStatusLabel,
} from '../../utils/competitionEngine';

/* =====================================================================
   1. PAINEL PRINCIPAL (DASHBOARD)
===================================================================== */
export const DashboardModule: React.FC<{ onGo: (m: AdminModuleId) => void; onExitAdmin?: () => void }> = ({ onGo, onExitAdmin }) => {
  const { state, activeUser, getClub, getCompetition, toggleValidateMatch, t, tRole, tDate } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const isDelegate = activeUser.role === 'Delegado de Jogo';

  const visibleMatches = useMemo(() => {
    const domesticMatches = scoped.matches.filter(
      (m) => !isInternationalMatch(m, getCompetition, getClub)
    );
    if (!isDelegate) return domesticMatches;
    return domesticMatches.filter(
      (m) =>
        m.delegateId === activeUser.id ||
        m.delegateName?.toLowerCase().trim() === activeUser.name.toLowerCase().trim()
    );
  }, [scoped.matches, isDelegate, activeUser.id, activeUser.name, getCompetition, getClub]);

  const liveCount = visibleMatches.filter((m) => m.status === 'em_direto').length;
  const doneCount = visibleMatches.filter((m) => m.status === 'terminado').length;
  const pendingValidation = visibleMatches.filter(
    (m) => m.status === 'terminado' && !m.validated
  );
  const pendingTransfers = scoped.transfers.filter((tr) => tr.status === 'pendente').length;

  const kpis = [
    { label: t('admin.activeComps'), value: scoped.competitions.filter((c) => c.status === 'ativa').length, sub: `${scoped.competitions.length}`, go: 'competitions' as const },
    { label: t('admin.regClubs'), value: scoped.clubs.length, sub: scoped.scope === 'escolar' ? `${scoped.schools.length} escolas` : `${scoped.entities.length}`, go: 'clubs' as const },
    { label: t('admin.regPlayers'), value: scoped.players.length, sub: `${scoped.coaches.length}`, go: 'players' as const },
    {
      label: isDelegate ? t('admin.myMatchesPlayed') : t('admin.matchesPlayed'),
      value: doneCount,
      sub: `${liveCount} ${t('matches.liveMin')} · ${pendingValidation.length}`,
      go: 'matches' as const,
    },
    { label: t('admin.pendingTransfers'), value: pendingTransfers, sub: `${scoped.transfers.length}`, go: 'transfers' as const },
    { label: t('admin.discCases'), value: scoped.discipline.filter((d) => d.status !== 'concluido').length, sub: `${scoped.discipline.length}`, go: 'discipline' as const },
  ].filter((k) =>
    canAccessModule(activeUser.role, k.go, activeUser.customPermissions, state.rolePermissions)
  );

  const scopeClubIds = new Set(scoped.clubs.map((c) => c.id));
  const scopedTeamsCount = state.teams.filter((tm) => scopeClubIds.has(tm.clubId)).length;
  const schoolName = scoped.schoolId ? scoped.allSchoolsMap.get(scoped.schoolId)?.name : undefined;
  const scopeDesc = [leagueMeta.label, scoped.province, scoped.district, schoolName].filter(Boolean).join(' · ');

  const hierarchy = [
    { level: tRole('Administrador Global'), count: 1, detail: 'FMF' },
    { level: t('admin.entitiesTab'), count: scoped.entities.length, detail: leagueMeta.shortLabel },
    { level: t('nav.competitions'), count: scoped.competitions.length, detail: leagueMeta.label },
    { level: t('nav.clubs'), count: scoped.clubs.length, detail: scoped.scope === 'escolar' ? `${scoped.schools.length} escolas` : (scoped.province || 'Nacional') },
    { level: t('common.tier'), count: scopedTeamsCount, detail: 'Sénior · Sub-20 · Sub-17 · Escolar' },
    { level: t('nav.players'), count: scoped.players.length, detail: `${scoped.players.length}` },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl text-[#111318]">
              {t('admin.dashboardTitle')}
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {scopeDesc}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">
            {t('admin.activeSession')}: <span className="font-semibold text-[#111318]">{activeUser.name}</span> · {tRole(activeUser.role)}
          </p>
        </div>
        {canEditCompetition(activeUser.role) && (
          <button
            onClick={() => onGo('competitions')}
            className="inline-flex items-center gap-1.5 bg-[#FF4B44] hover:bg-[#E0352E] text-white text-xs font-semibold px-3.5 py-2 rounded transition-colors self-start cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> {t('admin.newCompetition')}
          </button>
        )}
      </div>

      {/* Dedicated Role Workspace */}
      <RoleWorkspaceBanner onGo={onGo} onExitAdmin={onExitAdmin} />

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {kpis.map((k) => (
          <button
            key={k.label}
            onClick={() => onGo(k.go)}
            className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 text-left hover:border-[#111318] transition-colors cursor-pointer"
          >
            <p className="text-xs text-[#5A6270]">{k.label}</p>
            <p className="font-display font-extrabold text-4xl text-[#111318] tabular-nums leading-none mt-1.5">
              {k.value}
            </p>
            <p className="text-[11px] text-[#5A6270] mt-2">{k.sub}</p>
          </button>
        ))}
      </div>

      <div className={`grid grid-cols-1 ${canValidateMatch(activeUser.role) ? 'lg:grid-cols-2' : ''} gap-6`}>
        {/* Pending validation queue */}
        {canValidateMatch(activeUser.role) && (
        <section className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E6EB] flex items-center justify-between">
            <h2 className="font-display font-bold text-base">
              {isDelegate
                ? `${t('admin.myPendingValTitle')} (${pendingValidation.length})`
                : `${t('admin.pendingValTitle')} (${pendingValidation.length})`}
            </h2>
            <button onClick={() => onGo('matches')} className="text-xs font-semibold text-[#FF4B44] hover:underline cursor-pointer">
              {t('admin.manageMatches')}
            </button>
          </div>
          {pendingValidation.length === 0 ? (
            <p className="p-5 text-xs text-[#5A6270]">
              {isDelegate ? t('delegate.noMatches') : t('delegate.validated')}
            </p>
          ) : (
            <ul className="divide-y divide-[#F1F3F5]">
              {pendingValidation.map((m) => {
                const h = getClub(m.homeClubId);
                const a = getClub(m.awayClubId);
                const c = getCompetition(m.competitionId);
                return (
                  <li key={m.id} className="px-4 py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-[11px] text-[#5A6270] truncate">
                        {c?.shortName} · J{m.round} · {tDate(m.date)}
                      </p>
                      <p className="font-semibold text-[#111318] mt-0.5 tabular-nums">
                        {h?.shortName} {m.homeScore} – {m.awayScore} {a?.shortName}
                      </p>
                    </div>
                    {canValidateMatch(activeUser.role) && (
                      <button
                        onClick={() => toggleValidateMatch(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold rounded shrink-0 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('admin.validateMatch')}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
        )}

        {/* Organizational hierarchy */}
        <section className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E4E6EB]">
            <h2 className="font-display font-bold text-base">{t('admin.hierarchyTitle')}</h2>
          </div>
          <ol className="divide-y divide-[#F1F3F5]">
            {hierarchy.map((h, i) => (
              <li key={h.level} className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-[#111318] text-white inline-flex items-center justify-center text-[10px] font-bold shrink-0">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-[#111318]">{h.level}</p>
                    <p className="text-[11px] text-[#5A6270]">{h.detail}</p>
                  </div>
                </div>
                <span className="font-display font-bold text-lg text-[#111318] tabular-nums">
                  {h.count}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
};

/* =====================================================================
   2. GESTÃO DE LIGAS E COMPETIÇÕES (DINÂMICA)
===================================================================== */
const emptyComp = (entityId: string): Omit<Competition, 'id'> & { id?: string } => ({
  name: '',
  shortName: '',
  category: 'nacional',
  ageGroup: 'Sénior',
  gender: 'Masculino',
  season: CURRENT_SEASON,
  format: 'liga_duas_voltas',
  entityId,
  province: 'Nacional',
  status: 'ativa',
  pointsWin: 3,
  pointsDraw: 1,
  pointsLoss: 0,
  cafChampionsSlots: 0,
  cafConfedSlots: 0,
  relegationSlots: 2,
  regulations: '',
  clubIds: [],
  currentRound: 1,
  totalRounds: 10,
});

export const CompetitionsModule: React.FC = () => {
  const {
    state,
    activeUser,
    saveCompetition,
    deleteCompetition,
    setCompetitionLifecycleStatus,
    saveClub,
    confirmSeasonTeams,
    triggerJanFirstRollover,
    getClub,
    getEntity,
    t,
    tCat,
    tFmt,
    tStatus,
    tGender,
    tModule,
  } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [adminView, setAdminView] = useState<'list' | 'visibility' | 'movements'>('list');
  const [editing, setEditing] = useState<(Omit<Competition, 'id'> & { id?: string }) | null>(null);
  const [editingError, setEditingError] = useState<string | null>(null);
  const [editingWarning, setEditingWarning] = useState<string | null>(null);
  const [filterCat, setFilterCat] = useState<'all' | CompetitionCategory>('all');
  const [seasonScope, setSeasonScope] = useState<'all' | 'current' | 'standby' | 'archived'>('all');
  const [teamUpdateComp, setTeamUpdateComp] = useState<Competition | null>(null);
  const [teamUpdateError, setTeamUpdateError] = useState<string | null>(null);
  const [teamUpdateWarning, setTeamUpdateWarning] = useState<string | null>(null);
  const [draftClubIds, setDraftClubIds] = useState<string[]>([]);
  const [newClubName, setNewClubName] = useState('');
  const [newClubShort, setNewClubShort] = useState('');
  const [newClubCity, setNewClubCity] = useState('Maputo');
  const [newClubProvince, setNewClubProvince] = useState(scoped.province || 'Maputo Cidade');
  const [rolloverBannerMsg, setRolloverBannerMsg] = useState<string | null>(null);
  const allowEdit = canEditCompetition(activeUser.role);

  useEffect(() => {
    setFilterCat('all');
    if (scoped.province) {
      setNewClubProvince(scoped.province);
      setNewClubCity(scoped.district || scoped.province);
    }
  }, [scoped.scope, scoped.province, scoped.district]);

  const openNewComp = () => {
    const base = emptyComp(
      scoped.scope === 'escolar'
        ? 'ent-escolar'
        : scoped.scope === 'distrital'
        ? state.entities.find((e) => e.level === 'distrital')?.id || activeUser.entityId || 'ent-fmf'
        : scoped.scope === 'provincial'
        ? state.entities.find((e) => e.level === 'provincial')?.id || activeUser.entityId || 'ent-fmf'
        : activeUser.entityId || state.entities[0]?.id || 'ent-fmf'
    );
    const prov = scoped.province || (scoped.scope === 'nacional' ? 'Nacional' : 'Maputo Cidade');
    const defaultCat: CompetitionCategory =
      scoped.scope === 'escolar'
        ? 'escolar'
        : scoped.scope === 'distrital'
        ? 'distrital'
        : scoped.scope === 'provincial'
        ? 'provincial'
        : 'nacional';
    setEditing({
      ...base,
      category: defaultCat,
      province: prov,
      district:
        scoped.scope === 'distrital' || scoped.scope === 'escolar'
          ? scoped.district || MOZAMBIQUE_DISTRICTS[prov]?.[0]
          : undefined,
      schoolId: scoped.scope === 'escolar' ? scoped.schoolId : undefined,
      leagueScope: scoped.scope,
      ageGroup: scoped.scope === 'escolar' ? 'Sub-15' : 'Sénior',
      relegationSlots: scoped.scope === 'nacional' ? 2 : 0,
    });
  };

  const activeSeasonYear = state.activeSeasonYear ?? new Date().getFullYear();
  const activeSeasonStr = getCurrentSeason(activeSeasonYear);
  const standbyCompetitions = useMemo(
    () => scoped.competitions.filter((c) => !c.archived && c.awaitingTeamsUpdate),
    [scoped.competitions]
  );
  const archivedCount = useMemo(
    () => scoped.competitions.filter((c) => c.archived).length,
    [scoped.competitions]
  );

  const visible = useMemo(() => {
    let list = scoped.competitions;
    if (
      activeUser.role === 'Administrador da Entidade Organizadora' &&
      activeUser.entityId &&
      activeUser.entityId !== 'ent-fmf' &&
      scoped.scope !== 'escolar'
    ) {
      list = list.filter((c) => c.entityId === activeUser.entityId);
    }
    if (filterCat !== 'all') list = list.filter((c) => c.category === filterCat);
    if (seasonScope === 'current') list = list.filter((c) => !c.archived);
    if (seasonScope === 'standby') list = list.filter((c) => !c.archived && c.awaitingTeamsUpdate);
    if (seasonScope === 'archived') list = list.filter((c) => Boolean(c.archived));
    return list;
  }, [scoped.competitions, scoped.scope, activeUser, filterCat, seasonScope]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setEditingError(null);
    setEditingWarning(null);
    const derivedScope: LeagueLevel =
      editing.leagueScope ||
      (editing.category === 'escolar'
        ? 'escolar'
        : editing.category === 'distrital'
        ? 'distrital'
        : editing.category === 'provincial'
        ? 'provincial'
        : scoped.scope);
    const res = saveCompetition({
      ...editing,
      leagueScope: derivedScope,
      shortName: editing.shortName.trim() || editing.name.slice(0, 18),
      totalRounds: Math.max(1, Number(editing.totalRounds) || 1),
    });
    if (!res.ok) {
      setEditingError(res.error || 'Inscrição incompatível detectada.');
      return;
    }
    if (res.warnings && res.warnings.length > 0) {
      setRolloverBannerMsg(res.warnings.join(' · '));
    }
    setEditing(null);
  };

  const toggleClub = (cid: string) => {
    if (!editing) return;
    setEditingError(null);
    setEditingWarning(null);
    const exists = editing.clubIds.includes(cid);
    if (!exists) {
      const check = checkTeamExclusivity({
        club: getClub(cid),
        clubId: cid,
        targetComp: {
          id: editing.id || '__draft__',
          name: editing.name || 'Nova Competição',
          category: editing.category,
          divisionTier: editing.divisionTier,
          sport: editing.sport,
          gender: editing.gender,
          season: editing.season,
          province: editing.province,
          district: editing.district,
          archived: editing.archived,
          status: editing.status,
        },
        allCompetitions: state.competitions,
      });
      if (!check.allowed) {
        setEditingError(check.reason || 'Inscrição incompatível.');
        return;
      }
      if (check.warning) {
        setEditingWarning(check.warning);
      }
    }
    setEditing({
      ...editing,
      clubIds: exists ? editing.clubIds.filter((x) => x !== cid) : [...editing.clubIds, cid],
    });
  };

  const openTeamsUpdater = (comp: Competition) => {
    setTeamUpdateError(null);
    setTeamUpdateWarning(null);
    setTeamUpdateComp(comp);
    setDraftClubIds([...comp.clubIds]);
  };

  const handleQuickAddPromotedClub = () => {
    const trimmed = newClubName.trim();
    if (!trimmed) return;
    const shortName = (newClubShort.trim() || trimmed.slice(0, 3)).toUpperCase();
    saveClub({
      name: trimmed,
      shortName,
      city: newClubCity.trim() || newClubProvince,
      province: newClubProvince,
      district: scoped.district,
      schoolId: scoped.schoolId,
      isSchoolTeam: scoped.scope === 'escolar',
      leagueScope: scoped.scope,
      founded: activeSeasonYear,
      primaryColor: '#0B6633',
      secondaryColor: '#F5C518',
      shieldStyle: 'classic',
      stadiumId: scoped.stadiums[0]?.id || state.stadiums[0]?.id || 'std-zimpeto',
      president: 'Direção do Clube',
      email: `geral@${shortName.toLowerCase()}.co.mz`,
      entityId: scoped.scope === 'escolar' ? 'ent-escolar' : 'ent-lmf',
      titles: 0,
    });
    setNewClubName('');
    setNewClubShort('');
    window.setTimeout(() => {
      setRolloverBannerMsg(`Clube promovido "${trimmed}" (${shortName}) registado! Selecione-o na lista para incluir na competição.`);
    }, 50);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">{tModule('competitions')}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('comp.desc')}</p>
        </div>
        {allowEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                triggerJanFirstRollover();
                const nextYr = activeSeasonYear + 1;
                setSeasonScope('standby');
                setAdminView('list');
                setRolloverBannerMsg(
                  `${t('rollover.transitionDone')} (${activeSeasonStr} → ${getCurrentSeason(nextYr)})`
                );
              }}
              className="inline-flex items-center gap-1.5 bg-[#022C16] hover:bg-[#0B6633] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#F5C518]" /> {t('rollover.simulateBtn')}
            </button>
            <button
              onClick={() => {
                setEditingError(null);
                setEditingWarning(null);
                openNewComp();
              }}
              className="inline-flex items-center gap-1.5 bg-[#FF4B44] hover:bg-[#E0352E] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t('comp.createComp')}
            </button>
          </div>
        )}
      </div>

      {/* Gestão de Ligas e Competições Sub-navigation */}
      {allowEdit && (
        <div className="flex flex-wrap items-center gap-2 border-b border-[#CBD5E1] pb-2">
          {(
            [
              ['list', `Competições (${scoped.competitions.length})`],
              ['visibility', 'Controlo de Ligas (Estados)'],
              ['movements', 'Promoções & Despromoções'],
            ] as const
          ).map(([tabId, label]) => (
            <button
              key={tabId}
              type="button"
              onClick={() => setAdminView(tabId)}
              className={`px-3.5 py-2 rounded text-xs font-bold transition-colors cursor-pointer ${
                adminView === tabId
                  ? 'bg-[#022C16] text-white'
                  : 'bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {allowEdit && adminView === 'visibility' && <LeagueGovernancePanel mode="visibility" />}
      {allowEdit && adminView === 'movements' && <LeagueGovernancePanel mode="movements" />}

      {(!allowEdit || adminView === 'list') && (
      <>
      {/* Annual Jan 1 Season Lifecycle Card */}
      <div className="border border-[#CBD5E1] bg-white rounded-md p-4 space-y-3 text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display font-extrabold text-sm text-[#0F172A]">
                {t('rollover.title')}
              </span>
              <span className="text-[11px] font-bold text-[#0B6633]">
                {t('rollover.currentSeason')}: {activeSeasonStr} ({activeSeasonYear})
              </span>
              {archivedCount > 0 && (
                <span className="text-[11px] font-semibold text-[#475569]">
                  · {archivedCount} {t('rollover.archivedSuffix')}
                </span>
              )}
            </div>
            <p className="text-[#475569] leading-relaxed">
              {t('rollover.desc')}
            </p>
          </div>
          {state.lastRolloverDate && (
            <div className="text-end shrink-0">
              <span className="text-[11px] text-[#64748B] block">{t('rollover.lastTransition')}</span>
              <strong className="text-xs text-[#0F172A] tabular-nums">{state.lastRolloverDate}</strong>
            </div>
          )}
        </div>

        {rolloverBannerMsg && (
          <div className="p-2.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0" />
              {rolloverBannerMsg}
            </span>
            <button type="button" onClick={() => setRolloverBannerMsg(null)} className="p-0.5 cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {standbyCompetitions.length > 0 && (
          <div className="rounded bg-amber-50 border border-amber-300 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-amber-950 font-bold">
                <Clock className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  {t('rollover.standbyBanner')} ({standbyCompetitions.length} {t('rollover.standbyAwaiting')})
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {standbyCompetitions.map((sc) => (
                <div
                  key={sc.id}
                  className="bg-white border border-amber-200 rounded p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <p className="font-bold text-[#0F172A]">
                      {sc.name} <span className="text-amber-700">({sc.season})</span>
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {sc.clubIds.length} {t('rollover.provisionalTeams')}
                    </p>
                  </div>
                  {allowEdit && (
                    <button
                      type="button"
                      onClick={() => openTeamsUpdater(sc)}
                      className="px-3 py-1.5 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold text-[11px] cursor-pointer"
                    >
                      {t('rollover.updateTeams')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Scope & Category Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              ['all', `${t('common.all')} (${scoped.competitions.length})`],
              ['current', `${t('rollover.tabCurrent')} (${scoped.competitions.filter((c) => !c.archived).length})`],
              ['standby', `${t('rollover.tabStandby')} (${standbyCompetitions.length})`],
              ['archived', `${t('comp.archivedConsulta')} (${archivedCount})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSeasonScope(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded border whitespace-nowrap cursor-pointer ${
                seasonScope === id
                  ? 'bg-[#0B6633] border-[#0B6633] text-white'
                  : 'bg-white border-[#D1D5DB] text-[#374151]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <button
            onClick={() => setFilterCat('all')}
            className={`px-3 py-1 text-xs font-semibold rounded-full border whitespace-nowrap cursor-pointer ${
              filterCat === 'all' ? 'bg-[#111318] border-[#111318] text-white' : 'bg-white border-[#D1D5DB]'
            }`}
          >
            {t('comp.all')}
          </button>
          {(Object.keys(CATEGORY_LABELS) as CompetitionCategory[]).map((k) => (
            <button
              key={k}
              onClick={() => setFilterCat(k)}
              className={`px-3 py-1 text-xs font-semibold rounded-full border whitespace-nowrap cursor-pointer ${
                filterCat === k ? 'bg-[#111318] border-[#111318] text-white' : 'bg-white border-[#D1D5DB]'
              }`}
            >
              {tCat(k)}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">{t('nav.competitions')}</th>
              <th className="py-2.5 px-2 text-left">{t('common.category')}</th>
              <th className="py-2.5 px-2 text-left">{t('comp.organizingEntity')}</th>
              <th className="py-2.5 px-2 text-left">{t('common.format')}</th>
              <th className="py-2.5 px-2 text-center">{t('comp.tierCol')}</th>
              <th className="py-2.5 px-2 text-center">{t('comp.teamsCountCol')}</th>
              <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
              {allowEdit && <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {visible.map((c) => (
              <tr key={c.id} className={c.archived ? 'bg-slate-50/75' : 'hover:bg-[#F8F9FA]'}>
                <td className="py-2.5 px-3">
                  <p className="font-semibold text-[#111318] flex items-center gap-1.5">
                    {c.archived && <Archive className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    <span>{c.name}</span>
                  </p>
                  <p className="text-[11px] text-[#5A6270]">
                    {c.season} · {c.province}
                    {c.archived ? ` · ${t('rollover.archivedRef')} (${c.archivedAt || '01 Jan'})` : ''}
                  </p>
                </td>
                <td className="py-2.5 px-2">{tCat(c.category)}</td>
                <td className="py-2.5 px-2 text-[#5A6270]">{getEntity(c.entityId)?.shortName || 'FMF'}</td>
                <td className="py-2.5 px-2">{tFmt(c.format)}</td>
                <td className="py-2.5 px-2 text-center">{c.ageGroup} · {tGender(c.gender)}</td>
                <td className="py-2.5 px-2 text-center font-bold tabular-nums">{c.clubIds.length}</td>
                <td className="py-2.5 px-2 text-center font-semibold">
                  {c.archived || c.status === 'arquivada' ? (
                    <span className="inline-flex items-center gap-1 text-slate-600">
                      <Lock className="w-3 h-3" /> {getCompetitionStatusLabel(c.status, c.archived)}
                    </span>
                  ) : c.status === 'em_desenvolvimento' || c.status === 'desativada' ? (
                    <span className={c.status === 'desativada' ? 'text-red-700 font-bold' : 'text-amber-700 font-bold'}>
                      {getCompetitionStatusLabel(c.status, c.archived)}
                    </span>
                  ) : c.awaitingTeamsUpdate ? (
                    <span className="text-amber-700 font-bold">{t('rollover.standbyBadge')}</span>
                  ) : (
                    <span className={c.status === 'ativa' ? 'text-emerald-700' : 'text-[#5A6270]'}>
                      {tStatus(c.status)}
                    </span>
                  )}
                </td>
                {allowEdit && (
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {c.archived || c.status === 'arquivada' ? (
                        <button
                          type="button"
                          onClick={() => setCompetitionLifecycleStatus(c.id, 'ativa')}
                          className="px-2 py-1 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[10px] font-bold cursor-pointer"
                          title="Reactivar competição"
                        >
                          Activar
                        </button>
                      ) : (
                        <>
                          {c.awaitingTeamsUpdate && (
                            <button
                              type="button"
                              onClick={() => openTeamsUpdater(c)}
                              className="px-2 py-1 rounded bg-[#0B6633] text-white text-[10px] font-bold cursor-pointer"
                            >
                              {t('rollover.updateTeams')}
                            </button>
                          )}
                          <select
                            aria-label={`Estado de ${c.name}`}
                            value={c.status}
                            onChange={(e) =>
                              setCompetitionLifecycleStatus(c.id, e.target.value as CompetitionStatus)
                            }
                            className="border border-[#CBD5E1] rounded px-1.5 py-1 text-[10px] font-semibold bg-white cursor-pointer"
                          >
                            <option value="ativa">Activar</option>
                            <option value="desativada">Desactivar</option>
                            <option value="em_desenvolvimento">Em desenv.</option>
                            <option value="arquivada">Arquivar</option>
                          </select>
                          <button
                            onClick={() => {
                              setEditingError(null);
                              setEditingWarning(null);
                              setEditing({ ...c });
                            }}
                            className="p-1.5 text-[#374151] hover:text-[#111318] cursor-pointer"
                            title={t('common.edit')}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => deleteCompetition(c.id)}
                            className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer"
                            title={t('common.delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      </>
      )}

      {/* Modal: Atualizar Entrada de Novas Equipas (Modo Padrão -> Época Ativa) */}
      {teamUpdateComp && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-3.5 border-b border-[#E2E8F0] flex items-center justify-between bg-[#022C16] text-white">
              <div>
                <h2 className="font-display font-bold text-base">
                  {t('rollover.updateTeams')} — {teamUpdateComp.name}
                </h2>
                <p className="text-[11px] text-emerald-200">
                  {teamUpdateComp.season} {t('rollover.modalSubtitle')}
                </p>
              </div>
              <button type="button" onClick={() => setTeamUpdateComp(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {teamUpdateComp.relegatedClubIds && teamUpdateComp.relegatedClubIds.length > 0 && (
                <div className="p-3 rounded bg-red-50 border border-red-200 text-red-900">
                  <strong className="block mb-0.5">{t('rollover.relegatedLabel')}</strong>
                  <span>
                    {teamUpdateComp.relegatedClubIds
                      .map((id) => getClub(id)?.name || id)
                      .join(', ')}
                  </span>
                </div>
              )}

              {/* Quick inline registration of newly promoted club */}
              <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                <p className="font-bold text-[#0F172A]">{t('rollover.registerPromoted')}</p>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    placeholder={t('rollover.clubNamePlaceholder')}
                    value={newClubName}
                    onChange={(e) => setNewClubName(e.target.value)}
                    className="sm:col-span-2 border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                  />
                  <input
                    placeholder={t('rollover.clubShortPlaceholder')}
                    value={newClubShort}
                    onChange={(e) => setNewClubShort(e.target.value)}
                    className="border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                  />
                  <select
                    value={newClubProvince}
                    onChange={(e) => {
                      setNewClubProvince(e.target.value);
                      setNewClubCity(e.target.value);
                    }}
                    className="border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                  >
                    {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleQuickAddPromotedClub}
                    className="px-3 py-1.5 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-semibold cursor-pointer"
                  >
                    {t('rollover.addClubBtn')}
                  </button>
                </div>
              </div>

              <div>
                <p className="font-bold text-[#0F172A] mb-2">
                  {t('rollover.selectedTeams')} ({draftClubIds.length})
                </p>
                {teamUpdateError && (
                  <div className="mb-2 p-2.5 rounded bg-red-50 border border-red-200 text-red-900 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{teamUpdateError}</span>
                  </div>
                )}
                {teamUpdateWarning && (
                  <div className="mb-2 p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                    {teamUpdateWarning}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-1.5 max-h-60 overflow-y-auto border border-[#E2E8F0] rounded p-2.5">
                  {scoped.clubs
                    .filter((cl) => !cl.country || cl.country === 'Moçambique')
                    .map((cl) => {
                      const checked = draftClubIds.includes(cl.id);
                      const check = !checked
                        ? checkTeamExclusivity({
                            club: cl,
                            clubId: cl.id,
                            targetComp: teamUpdateComp,
                            allCompetitions: state.competitions,
                          })
                        : { allowed: true };
                      return (
                        <label
                          key={cl.id}
                          title={!check.allowed ? check.reason : check.warning || undefined}
                          className={`flex flex-col gap-0.5 px-2.5 py-1.5 rounded border ${
                            checked
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold cursor-pointer'
                              : !check.allowed
                              ? 'bg-red-50/50 border-red-200 text-red-800/80 cursor-not-allowed'
                              : 'bg-white border-transparent hover:bg-slate-50 cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                setTeamUpdateError(null);
                                setTeamUpdateWarning(null);
                                if (!checked && !check.allowed) {
                                  setTeamUpdateError(check.reason || 'Inscrição incompatível.');
                                  return;
                                }
                                if (!checked && check.warning) {
                                  setTeamUpdateWarning(check.warning);
                                }
                                setDraftClubIds((prev) =>
                                  prev.includes(cl.id) ? prev.filter((x) => x !== cl.id) : [...prev, cl.id]
                                );
                              }}
                              className="accent-[#0B6633]"
                            />
                            <span className="truncate">{cl.shortName} · {cl.name}</span>
                          </div>
                          {!checked && !check.allowed && check.conflictingCompetition && (
                            <span className="text-[9px] text-red-700 truncate pl-5">
                              Já em: {check.conflictingCompetition.shortName}
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setTeamUpdateComp(null)}
                className="px-3.5 py-2 rounded border border-[#CBD5E1] bg-white font-semibold cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = confirmSeasonTeams(teamUpdateComp.id, draftClubIds, false);
                  if (!res.ok) {
                    setTeamUpdateError(res.error || 'Inscrição incompatível.');
                    return;
                  }
                  setRolloverBannerMsg(`${t('rollover.provisionalSaved')} (${draftClubIds.length})`);
                  setTeamUpdateComp(null);
                }}
                className="px-3.5 py-2 rounded border border-[#0B6633] text-[#0B6633] bg-white hover:bg-emerald-50 font-semibold cursor-pointer"
              >
                {t('rollover.saveStandby')}
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = confirmSeasonTeams(teamUpdateComp.id, draftClubIds, true);
                  if (!res.ok) {
                    setTeamUpdateError(res.error || 'Inscrição incompatível.');
                    return;
                  }
                  setRolloverBannerMsg(`${teamUpdateComp.name} (${draftClubIds.length}) — ${t('rollover.activatedMsg')}`);
                  setTeamUpdateComp(null);
                }}
                className="px-4 py-2 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold cursor-pointer"
              >
                {t('rollover.confirmActivate')}
              </button>
            </div>
          </div>
        </div>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-md border border-[#E4E6EB] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">
                {editing.id ? t('comp.editComp') : t('admin.newCompetition')}
              </h2>
              <button type="button" onClick={() => setEditing(null)} className="p-1 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold block mb-1">{t('comp.fullName')}</span>
                  <input
                    required
                    value={editing.name}
                    onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('comp.shortName')}</span>
                  <input
                    value={editing.shortName}
                    onChange={(e) => setEditing({ ...editing, shortName: e.target.value })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.category')}</span>
                  <select
                    value={editing.category}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value as CompetitionCategory })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {(Object.keys(CATEGORY_LABELS) as CompetitionCategory[]).map((k) => (
                      <option key={k} value={k}>{tCat(k)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.format')}</span>
                  <select
                    value={editing.format}
                    onChange={(e) => setEditing({ ...editing, format: e.target.value as CompetitionFormat })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {(Object.keys(FORMAT_LABELS) as CompetitionFormat[]).map((k) => (
                      <option key={k} value={k}>{tFmt(k)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('comp.organizingEntity')}</span>
                  <select
                    value={editing.entityId}
                    onChange={(e) => setEditing({ ...editing, entityId: e.target.value })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {state.entities.map((en) => (
                      <option key={en.id} value={en.id}>{en.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.provinceScope')}</span>
                  <select
                    value={editing.province}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      setEditing({
                        ...editing,
                        province: nextProv,
                        district:
                          editing.district && (MOZAMBIQUE_DISTRICTS[nextProv] || []).includes(editing.district)
                            ? editing.district
                            : MOZAMBIQUE_DISTRICTS[nextProv]?.[0],
                      });
                    }}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {PROVINCES.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </label>
                {(editing.category === 'distrital' ||
                  editing.category === 'escolar' ||
                  scoped.scope === 'distrital' ||
                  scoped.scope === 'escolar') && (
                  <label className="block">
                    <span className="font-semibold block mb-1">Distrito</span>
                    <select
                      value={editing.district || ''}
                      onChange={(e) =>
                        setEditing({ ...editing, district: e.target.value || undefined })
                      }
                      className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                    >
                      <option value="">Todos os Distritos</option>
                      {(MOZAMBIQUE_DISTRICTS[editing.province] ||
                        Object.values(MOZAMBIQUE_DISTRICTS).flat()
                      ).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.tier')}</span>
                  <select
                    value={editing.ageGroup}
                    onChange={(e) => setEditing({ ...editing, ageGroup: e.target.value as AgeGroup })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {(['Sénior', 'Sub-20', 'Sub-17', 'Sub-15', 'Sub-13', 'Veteranos'] as AgeGroup[]).map((ag) => (
                      <option key={ag} value={ag}>{ag}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.gender')}</span>
                  <select
                    value={editing.gender}
                    onChange={(e) => setEditing({ ...editing, gender: e.target.value as Gender })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    <option value="Masculino">{tGender('Masculino')}</option>
                    <option value="Feminino">{tGender('Feminino')}</option>
                    <option value="Misto">{tGender('Misto')}</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.season')}</span>
                  <input
                    value={editing.season}
                    placeholder={CURRENT_SEASON}
                    onChange={(e) => setEditing({ ...editing, season: e.target.value })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.status')}</span>
                  <select
                    value={editing.status}
                    onChange={(e) => setEditing({ ...editing, status: e.target.value as CompetitionStatus })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    <option value="ativa">{tStatus('ativa')}</option>
                    <option value="planeada">{tStatus('planeada')}</option>
                    <option value="concluida">{tStatus('concluida')}</option>
                    <option value="em_desenvolvimento">Em desenvolvimento</option>
                    <option value="desativada">Desactivada</option>
                    <option value="arquivada">Arquivada</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2">
                {[
                  [t('comp.ptsWin'), 'pointsWin'],
                  [t('comp.ptsDraw'), 'pointsDraw'],
                  [t('comp.ptsLoss'), 'pointsLoss'],
                  ['Subida (Vagas)', 'promotionSlots'],
                  ['CAF Champ', 'cafChampionsSlots'],
                  ['CAF Conf', 'cafConfedSlots'],
                  [t('comp.relegationSlots'), 'relegationSlots'],
                ].map(([lbl, key]) => (
                  <label key={key} className="block">
                    <span className="text-[11px] font-semibold block mb-1">{lbl}</span>
                    <input
                      type="number"
                      min={0}
                      value={(editing[key as keyof typeof editing] as number) ?? 0}
                      onChange={(e) =>
                        setEditing({ ...editing, [key]: Number(e.target.value) || 0 })
                      }
                      className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 tabular-nums"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <label className="block">
                  <span className="font-semibold block mb-1">Modalidade</span>
                  <select
                    value={editing.sport || 'futebol'}
                    onChange={(e) => setEditing({ ...editing, sport: e.target.value as SportType })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    <option value="futebol">Futebol</option>
                    <option value="basquetebol">Basquetebol</option>
                    <option value="futsal">Futsal</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Nível / Divisão</span>
                  <select
                    value={editing.divisionTier || (editing.category === 'ii_divisao' ? 'ii_divisao' : editing.category === 'provincial' ? 'provincial' : editing.category === 'distrital' ? 'distrital' : 'i_divisao')}
                    onChange={(e) => setEditing({ ...editing, divisionTier: e.target.value as DivisionTier })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    <option value="i_divisao">1.ª Divisão Nacional</option>
                    <option value="ii_divisao">2.ª Divisão Nacional</option>
                    <option value="iii_divisao">3.ª Divisão</option>
                    <option value="provincial">Campeonato Provincial</option>
                    <option value="distrital">Campeonato Distrital</option>
                    <option value="taca">Taça / Eliminatória</option>
                    <option value="especial">Escolar / Especial</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Destino de Subida</span>
                  <input
                    value={editing.promotionTarget || ''}
                    placeholder="Ex: II Divisão Nacional"
                    onChange={(e) => setEditing({ ...editing, promotionTarget: e.target.value || undefined })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Destino de Despromoção</span>
                  <input
                    value={editing.relegationTarget || ''}
                    placeholder="Ex: Campeonato Provincial"
                    onChange={(e) => setEditing({ ...editing, relegationTarget: e.target.value || undefined })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
              </div>

              {/* Configurable ordered tiebreaker criteria */}
              <div className="border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#111318]">
                    Critérios de Desempate Configuráveis (por ordem de prioridade)
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, tiebreakers: [...DEFAULT_TIEBREAKERS] })}
                    className="text-[11px] font-semibold text-[#0B6633] hover:underline cursor-pointer"
                  >
                    Repor padrão
                  </button>
                </div>
                <div className="space-y-1">
                  {(editing.tiebreakers && editing.tiebreakers.length > 0 ? editing.tiebreakers : DEFAULT_TIEBREAKERS).map((crit, idx, arr) => (
                    <div
                      key={crit}
                      className="flex items-center justify-between gap-2 bg-white border border-[#E2E8F0] rounded px-2.5 py-1.5"
                    >
                      <span className="flex items-center gap-2 text-[11px] font-semibold text-[#1E293B]">
                        <span className="w-5 h-5 rounded bg-[#111318] text-white inline-flex items-center justify-center text-[10px] font-bold">
                          {idx + 1}.º
                        </span>
                        {TIEBREAKER_LABELS[crit]}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...arr];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setEditing({ ...editing, tiebreakers: next });
                          }}
                          className="p-1 rounded border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                          title="Subir prioridade"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === arr.length - 1}
                          onClick={() => {
                            const next = [...arr];
                            [next[idx], next[idx + 1]] = [next[idx + 1], next[idx]];
                            setEditing({ ...editing, tiebreakers: next });
                          }}
                          className="p-1 rounded border border-[#CBD5E1] disabled:opacity-30 cursor-pointer"
                          title="Descer prioridade"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Regional groups/series configuration for Zona Norte / Centro / Sul or group stages */}
              {editing.format === 'grupos_eliminatoria' && (
                <div className="border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#111318]">
                      Grupos / Séries Regionais ({(editing.groups || []).length})
                    </span>
                    <div className="flex items-center gap-1.5">
                      {(['Zona Norte', 'Zona Centro', 'Zona Sul'] as const).map((zName) => (
                        <button
                          key={zName}
                          type="button"
                          onClick={() => {
                            const existing = editing.groups || [];
                            if (existing.some((g) => g.name === zName)) return;
                            const nextGrp: CompetitionGroup = {
                              id: `grp-${Date.now()}-${existing.length}`,
                              name: zName,
                              zone: zName,
                              clubIds: [],
                            };
                            setEditing({ ...editing, groups: [...existing, nextGrp] });
                          }}
                          className="px-2 py-1 rounded border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[10px] font-semibold cursor-pointer"
                        >
                          + {zName}
                        </button>
                      ))}
                    </div>
                  </div>
                  {(editing.groups || []).map((grp) => (
                    <div key={grp.id} className="bg-white border border-[#E2E8F0] rounded p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <input
                          value={grp.name}
                          onChange={(e) => {
                            setEditing({
                              ...editing,
                              groups: (editing.groups || []).map((g) =>
                                g.id === grp.id ? { ...g, name: e.target.value } : g
                              ),
                            });
                          }}
                          className="border border-[#D1D5DB] rounded px-2 py-1 text-xs font-bold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              groups: (editing.groups || []).filter((g) => g.id !== grp.id),
                            })
                          }
                          className="text-red-600 text-[11px] font-semibold hover:underline cursor-pointer"
                        >
                          Remover grupo
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {editing.clubIds.map((cid) => {
                          const cl = scoped.clubs.find((c) => c.id === cid) || state.clubs.find((c) => c.id === cid);
                          const inGroup = grp.clubIds.includes(cid);
                          return (
                            <button
                              key={cid}
                              type="button"
                              onClick={() => {
                                const nextClubIds = inGroup
                                  ? grp.clubIds.filter((id) => id !== cid)
                                  : [...grp.clubIds, cid];
                                setEditing({
                                  ...editing,
                                  groups: (editing.groups || []).map((g) =>
                                    g.id === grp.id ? { ...g, clubIds: nextClubIds } : g
                                  ),
                                });
                              }}
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                                inGroup
                                  ? 'bg-[#0B6633] text-white border-[#0B6633]'
                                  : 'bg-white text-[#475569] border-[#CBD5E1]'
                              }`}
                            >
                              {cl?.shortName || cid}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <label className="block">
                <span className="font-semibold block mb-1">{t('comp.rulesLabel')}</span>
                <textarea
                  rows={2}
                  value={editing.regulations}
                  onChange={(e) => setEditing({ ...editing, regulations: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>

              <div>
                <span className="font-semibold block mb-1.5">
                  {t('comp.teamsSelected')} ({editing.clubIds.length})
                </span>
                {editingError && (
                  <div className="mb-2 p-2.5 rounded bg-red-50 border border-red-200 text-red-900 font-semibold flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                    <span>{editingError}</span>
                  </div>
                )}
                {editingWarning && (
                  <div className="mb-2 p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900 font-medium">
                    {editingWarning}
                  </div>
                )}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-40 overflow-y-auto border border-[#E4E6EB] rounded p-2">
                  {scoped.clubs.map((cl) => {
                    const checked = editing.clubIds.includes(cl.id);
                    const check = !checked
                      ? checkTeamExclusivity({
                          club: cl,
                          clubId: cl.id,
                          targetComp: {
                            id: editing.id || '__draft__',
                            name: editing.name || 'Nova Competição',
                            category: editing.category,
                            divisionTier: editing.divisionTier,
                            sport: editing.sport,
                            gender: editing.gender,
                            season: editing.season,
                            province: editing.province,
                            district: editing.district,
                            archived: editing.archived,
                            status: editing.status,
                          },
                          allCompetitions: state.competitions,
                        })
                      : { allowed: true };
                    return (
                      <label
                        key={cl.id}
                        title={!check.allowed ? check.reason : check.warning || undefined}
                        className={`flex flex-col gap-0.5 px-2 py-1 rounded ${
                          checked
                            ? 'bg-emerald-50 font-semibold cursor-pointer'
                            : !check.allowed
                            ? 'bg-red-50/50 text-red-800/80 cursor-not-allowed'
                            : 'hover:bg-[#F5F6F8] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleClub(cl.id)}
                          />
                          <span className="truncate">{cl.shortName} · {cl.name}</span>
                        </div>
                        {!checked && !check.allowed && check.conflictingCompetition && (
                          <span className="text-[9px] text-red-700 truncate pl-5">
                            Já em: {check.conflictingCompetition.shortName}
                          </span>
                        )}
                      </label>
                    );
                  })}
                  {scoped.clubs.length === 0 && (
                    <p className="col-span-full text-center text-[#5A6270] py-3">
                      Sem equipas registadas nesta liga.
                    </p>
                  )}
                </div>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E4E6EB] flex justify-end gap-2 bg-[#F8F9FA]">
              <button type="button" onClick={() => setEditing(null)} className="px-3.5 py-2 text-xs font-semibold border border-[#D1D5DB] rounded bg-white cursor-pointer">
                {t('common.cancel')}
              </button>
              <button type="submit" className="px-4 py-2 text-xs font-semibold bg-[#FF4B44] hover:bg-[#E0352E] text-white rounded cursor-pointer">
                {t('comp.saveComp')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   3. CALENDÁRIO (PROGRAMAÇÃO AUTOMÁTICA DA 1.ª À ÚLTIMA JORNADA)
===================================================================== */
export const CalendarModule: React.FC = () => {
  const { state, activeUser, saveMatch, saveCompetition, addMatchesBatch, deleteMatch, t } = useMocambola();
  const scoped = useScopedLeagueData();
  const canEditCal = canEditCompetition(activeUser.role);
  const [compId, setCompId] = useState(scoped.competitions[0]?.id || '');
  const [startDate, setStartDate] = useState(`${CURRENT_SEASON_START_YEAR}-01-09`);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [showManual, setShowManual] = useState(false);
  const [showGenerator, setShowGenerator] = useState(false);
  const [africanCountryFilter, setAfricanCountryFilter] = useState('ALL');

  useEffect(() => {
    setCompId(scoped.competitions[0]?.id || '');
    setNotice(null);
    setShowManual(false);
    setShowGenerator(false);
  }, [scoped.scope, scoped.province, scoped.district, scoped.schoolId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (compId !== 'all' && !scoped.competitions.some((c) => c.id === compId)) {
      setCompId(scoped.competitions[0]?.id || '');
    }
  }, [scoped.competitions, compId]);

  const comp = scoped.competitions.find((c) => c.id === compId);
  const isAfrican = comp?.category === 'africano' || comp?.id === 'comp-caf-2026';

  const [selectedAfricanChampions, setSelectedAfricanChampions] = useState<string[]>(() => {
    if (comp && comp.clubIds.length > 0) return comp.clubIds;
    const defaults: string[] = [];
    AFRICAN_COUNTRIES.forEach((c) => defaults.push(...c.defaultChampions));
    return Array.from(new Set(defaults));
  });

  useEffect(() => {
    if (comp && comp.clubIds.length > 0) {
      setSelectedAfricanChampions(comp.clubIds);
    }
  }, [compId]); // eslint-disable-line react-hooks/exhaustive-deps

  const compClubs = scoped.clubs.filter((c) => comp?.clubIds.includes(c.id));

  const [manual, setManual] = useState({
    round: 1,
    date: TODAY_ISO,
    time: '15:00',
    homeClubId: compClubs[0]?.id || '',
    awayClubId: compClubs[1]?.id || '',
    stadiumId: scoped.stadiums[0]?.id || state.stadiums[0]?.id || '',
    broadcast: 'TVM',
  });

  const handleAutoGenerate = () => {
    if (!comp) return;

    if (isAfrican) {
      const delegateUsers = state.users
        .filter((u) => u.role === 'Delegado de Jogo')
        .map((u) => ({ id: u.id, name: u.name }));

      const generated = generateAfricanLeagueSchedule(
        comp.id,
        selectedAfricanChampions,
        state.clubs,
        state.stadiums,
        startDate,
        delegateUsers
      );

      if (generated.length === 0) {
        setNotice(`${t('african.selectChampions')} (>= 2)`);
        return;
      }

      saveCompetition({ ...comp, clubIds: selectedAfricanChampions });
      addMatchesBatch(generated, comp.id);
      setNotice(`${t('african.generateCalendar')} · ${generated.length} ${t('matches.gamePlural')}`);
      setShowGenerator(false);
      return;
    }

    const generated = generateRoundRobinSchedule(
      comp,
      scoped.clubs,
      startDate,
      state.referees.filter((r) => r.status === 'ativo').map((r) => r.id)
    );
    if (generated.length === 0) {
      setErrorNotice(`${t('comp.teamsSelected')} >= 2`);
      return;
    }
    const batchRes = addMatchesBatch(generated, comp.id);
    if (!batchRes.ok) {
      setErrorNotice(batchRes.error || DIVISION_MISMATCH_ERROR);
      setNotice(null);
      return;
    }
    setErrorNotice(null);
    setNotice(`${comp.name}: ${generated.length} ${t('matches.gamePlural')} (${comp.totalRounds} ${t('calendar.plannedRounds')})`);
    setShowGenerator(false);
  };

  const handleSelectAllDefaultChampions = () => {
    const allDefaults: string[] = [];
    AFRICAN_COUNTRIES.forEach((c) => allDefaults.push(...c.defaultChampions));
    const unique = Array.from(new Set(allDefaults));
    setSelectedAfricanChampions(unique);
    if (comp) saveCompetition({ ...comp, clubIds: unique });
    setNotice(`${unique.length} ${t('african.qualified')}`);
  };

  const toggleAfricanClub = (clubId: string) => {
    setSelectedAfricanChampions((prev) => {
      const next = prev.includes(clubId) ? prev.filter((id) => id !== clubId) : [...prev, clubId];
      if (comp) saveCompetition({ ...comp, clubIds: next });
      return next;
    });
  };

  const handleAddManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!comp || !manual.homeClubId || !manual.awayClubId || manual.homeClubId === manual.awayClubId) {
      setErrorNotice(DIVISION_MISMATCH_ERROR);
      return;
    }
    const res = saveMatch({
      competitionId: comp.id,
      round: Number(manual.round) || 1,
      date: manual.date,
      time: manual.time,
      homeClubId: manual.homeClubId,
      awayClubId: manual.awayClubId,
      stadiumId: manual.stadiumId || state.stadiums[0]?.id || 'std-zimpeto',
      homeScore: 0,
      awayScore: 0,
      status: 'agendado',
      validated: false,
      broadcast: manual.broadcast || undefined,
      events: [],
    });
    if (!res.ok) {
      setErrorNotice(res.error || DIVISION_MISMATCH_ERROR);
      return;
    }
    setErrorNotice(null);
    setShowManual(false);
    setNotice(t('calendar.addManualBtn'));
  };

  return (
    <div className="space-y-4">
      <MatchCalendarBoard
        mode="admin"
        selectedCompId={compId}
        onChangeCompId={(id) => {
          setCompId(id);
          setNotice(null);
        }}
        competitionsOverride={scoped.competitions}
        matchesOverride={scoped.matches}
        allowAllComps={true}
        canEdit={canEditCal}
        onAddManual={() => {
          const target = comp && !comp.archived ? comp : scoped.competitions.find((c) => !c.archived);
          if (target && target.id !== compId) setCompId(target.id);
          const clubsForTarget = scoped.clubs.filter((c) => target?.clubIds.includes(c.id));
          setManual({
            ...manual,
            homeClubId: clubsForTarget[0]?.id || '',
            awayClubId: clubsForTarget[1]?.id || '',
          });
          setErrorNotice(null);
          setShowGenerator(false);
          setShowManual((v) => !v);
        }}
        onToggleGenerator={() => {
          const target = comp && !comp.archived ? comp : scoped.competitions.find((c) => !c.archived);
          if (target && target.id !== compId) setCompId(target.id);
          setErrorNotice(null);
          setShowManual(false);
          setShowGenerator((v) => !v);
        }}
        onSaveMatch={(m) => {
          const res = saveMatch(m);
          if (!res.ok) {
            setErrorNotice(res.error || DIVISION_MISMATCH_ERROR);
            setNotice(null);
            return res;
          }
          setErrorNotice(null);
          setNotice(`${t('calBoard.editMatch')}`);
          return res;
        }}
        onDeleteMatch={(id) => deleteMatch(id)}
      />

      {comp?.archived && (
        <div className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-slate-100 text-slate-700 text-xs font-semibold border border-slate-300">
          <Lock className="w-3.5 h-3.5" /> {t('rollover.archivedLock')}
        </div>
      )}

      {errorNotice && (
        <div className="px-4 py-3 bg-red-50 border border-red-300 text-red-900 text-xs font-semibold rounded flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>{errorNotice}</span>
          </span>
          <button type="button" onClick={() => setErrorNotice(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {notice && (
        <div className="px-4 py-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold rounded flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Collapsible Auto-Generator & African League Organizer */}
      {showGenerator && canEditCal && comp && !comp.archived && (
        <div className="border border-[#CBD5E1] bg-white rounded-md p-4 space-y-4 text-xs shadow-sm">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <label className="block">
                <span className="font-semibold block mb-1">{t('calendar.startDate')}</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <button
                type="button"
                onClick={handleAutoGenerate}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#111318] hover:bg-[#272D38] text-white font-semibold rounded cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-[#FF4B44]" />
                {isAfrican ? t('african.generateCalendar') : t('calendar.autoGenBtn')}
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowGenerator(false)}
              className="px-3 py-1.5 border border-[#CBD5E1] rounded font-semibold cursor-pointer"
            >
              {t('common.close')}
            </button>
          </div>

          {isAfrican && (
            <section className="border-t border-[#E4E6EB] pt-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[#FF4B44] text-white text-[10px] font-extrabold uppercase rounded">
                      CAF
                    </span>
                    <h2 className="font-display font-extrabold text-sm text-[#111318]">
                      {t('african.organizerTitle')}
                    </h2>
                  </div>
                  <p className="text-xs text-[#5A6270] mt-0.5">{t('african.desc')}</p>
                </div>
                <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                  <button
                    type="button"
                    onClick={handleSelectAllDefaultChampions}
                    className="px-3 py-1.5 bg-[#111318] hover:bg-[#272D38] text-white font-semibold rounded text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    {t('calendar.selectChampionsBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAfricanChampions([]);
                      saveCompetition({ ...comp, clubIds: [] });
                    }}
                    className="px-3 py-1.5 border border-[#D1D5DB] hover:bg-[#F8FAFC] text-xs font-semibold rounded cursor-pointer"
                  >
                    {t('common.clear')}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 text-xs bg-[#F8F9FA] border border-[#E4E6EB] p-2.5 rounded">
                <span className="text-[#5A6270]">
                  {t('calendar.selectedClubsLabel')}{' '}
                  <strong className="text-[#111318] font-bold">{selectedAfricanChampions.length}</strong> /{' '}
                  <strong className="text-[#111318]">{AFRICAN_COUNTRIES.length}</strong>
                </span>
                <select
                  value={africanCountryFilter}
                  onChange={(e) => setAfricanCountryFilter(e.target.value)}
                  className="border border-[#D1D5DB] rounded px-2 py-1 text-xs bg-white"
                >
                  <option value="ALL">{t('clubs.allCountries')}</option>
                  {AFRICAN_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.name}>
                      {c.flag} {c.name} ({c.officialLanguage})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-[340px] overflow-y-auto pr-1">
                {AFRICAN_COUNTRIES.filter(
                  (cntry) => africanCountryFilter === 'ALL' || cntry.name === africanCountryFilter
                ).map((cntry) => {
                  const countryClubs = state.clubs.filter(
                    (c) =>
                      c.country === cntry.name ||
                      (cntry.code === 'MZ' && (!c.country || c.country === 'Moçambique') && !c.isWomen)
                  );
                  return (
                    <div key={cntry.code} className="bg-white border border-[#E4E6EB] rounded p-2.5 space-y-1.5">
                      <div className="flex items-center justify-between pb-1 border-b border-[#F1F3F5]">
                        <span className="font-bold text-xs text-[#111318]">
                          {cntry.flag} {cntry.name}
                        </span>
                        <span className="text-[10px] text-[#5A6270] bg-[#F1F3F5] px-1.5 py-0.5 rounded">
                          {cntry.officialLanguage}
                        </span>
                      </div>
                      {countryClubs.map((club) => {
                        const isSelected = selectedAfricanChampions.includes(club.id);
                        return (
                          <button
                            key={club.id}
                            type="button"
                            onClick={() => toggleAfricanClub(club.id)}
                            className={`w-full p-1.5 rounded text-left text-xs flex items-center justify-between transition-colors border cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold'
                                : 'bg-white border-[#E4E6EB] hover:border-[#111318] text-[#111318]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <ClubCrest
                                clubId={club.id}
                                logoUrl={club.logoUrl}
                                shortName={club.shortName}
                                primaryColor={club.primaryColor}
                                secondaryColor={club.secondaryColor}
                                shieldStyle={club.shieldStyle}
                                size={20}
                              />
                              <span className="truncate">{club.name}</span>
                            </div>
                            <span
                              className={`shrink-0 w-4 h-4 rounded-full flex items-center justify-center text-[10px] ml-2 ${
                                isSelected ? 'bg-emerald-600 text-white font-bold' : 'border border-[#D1D5DB] text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Collapsible Manual Match Form Modal */}
      {showManual && canEditCal && comp && !comp.archived && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setShowManual(false)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleAddManual}
            className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-lg overflow-hidden text-xs shadow-xl"
          >
            <div className="bg-[#363A38] text-white px-4 py-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="font-display font-bold text-sm">{t('calendar.addManualBtn')}</h3>
                <p className="text-[11px] text-white/75 truncate">
                  {comp.name} · Época {comp.season}
                </p>
              </div>
              <button type="button" onClick={() => setShowManual(false)} className="cursor-pointer shrink-0">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="font-semibold block mb-1">{t('matches.round')}</span>
                <input
                  type="number"
                  min={1}
                  value={manual.round}
                  onChange={(e) => setManual({ ...manual, round: Number(e.target.value) })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">{t('common.date')}</span>
                <input
                  type="date"
                  value={manual.date}
                  onChange={(e) => setManual({ ...manual, date: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1.5"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">{t('common.time')}</span>
                <input
                  type="time"
                  value={manual.time}
                  onChange={(e) => setManual({ ...manual, time: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1.5"
                />
              </label>
              {errorNotice && (
                <div className="col-span-2 sm:col-span-3 px-3 py-2 rounded bg-red-50 border border-red-300 text-red-900 font-semibold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{errorNotice}</span>
                </div>
              )}
              {compClubs.length < 2 && (
                <div className="col-span-2 sm:col-span-3 px-3 py-2 rounded bg-amber-50 border border-amber-300 text-amber-900 font-semibold">
                  Esta divisão/competição precisa de pelo menos 2 equipas inscritas na época {comp.season} para agendar jogos.
                </div>
              )}
              <label className="block col-span-2 sm:col-span-3">
                <span className="font-semibold block mb-1">{t('common.homeTeam')}</span>
                <select
                  value={manual.homeClubId}
                  onChange={(e) => setManual({ ...manual, homeClubId: e.target.value })}
                  disabled={compClubs.length === 0}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white disabled:bg-slate-100"
                >
                  {compClubs.length === 0 && (
                    <option value="">Sem equipas inscritas nesta divisão</option>
                  )}
                  {compClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName} - {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block col-span-2 sm:col-span-3">
                <span className="font-semibold block mb-1">{t('common.awayTeam')}</span>
                <select
                  value={manual.awayClubId}
                  onChange={(e) => setManual({ ...manual, awayClubId: e.target.value })}
                  disabled={compClubs.length === 0}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white disabled:bg-slate-100"
                >
                  {compClubs.length === 0 && (
                    <option value="">Sem equipas inscritas nesta divisão</option>
                  )}
                  {compClubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName} - {c.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowManual(false)}
                className="px-3.5 py-1.5 border border-[#CBD5E1] bg-white rounded font-semibold cursor-pointer"
              >
                {t('common.close')}
              </button>
              <button
                type="submit"
                disabled={compClubs.length < 2}
                className="px-4 py-1.5 bg-[#1CA64C] hover:bg-[#158A3E] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded cursor-pointer"
              >
                {t('common.save')}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* =====================================================================
   4. GESTÃO DE JOGOS, DELEGADO E TEMPO REAL
===================================================================== */
export const MatchesAdminModule: React.FC = () => {
  const {
    state,
    activeUser,
    getClub,
    getCompetition,
    getStadium,
    saveMatch,
    addMatchEvent,
    updateMatchEvent,
    removeMatchEvent,
    toggleValidateMatch,
    applyAdministrativeMatchResult,
    t,
    tEvent,
    tStatus,
    tDate,
  } = useMocambola();

  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const isDelegate = activeUser.role === 'Delegado de Jogo';
  const [compFilter, setCompFilter] = useState('all');
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    setCompFilter('all');
    setSelectedId('');
  }, [scoped.scope, scoped.province, scoped.district, scoped.schoolId]);

  const [evForm, setEvForm] = useState<{
    minute: number;
    type: MatchEventType;
    clubId: string;
    playerId: string;
    playerName: string;
    useCustomName: boolean;
    detail: string;
  }>({ minute: 45, type: 'golo', clubId: '', playerId: '', playerName: '', useCustomName: false, detail: '' });
  const [quickEvDraft, setQuickEvDraft] = useState<{
    type: MatchEventType;
    clubId: string;
    minute: number;
    playerId: string;
    playerName: string;
    useCustomName: boolean;
    detail: string;
  } | null>(null);
  const [eventBlockWarning, setEventBlockWarning] = useState<string | null>(null);
  const [editingEvent, setEditingEvent] = useState<(MatchEvent & { useCustomName?: boolean }) | null>(null);
  const [evMinuteManual, setEvMinuteManual] = useState(false);
  const [showCallUpsModal, setShowCallUpsModal] = useState(false);
  const [draftHomeCallUps, setDraftHomeCallUps] = useState<string[]>([]);
  const [draftAwayCallUps, setDraftAwayCallUps] = useState<string[]>([]);
  const [showAdminLossModal, setShowAdminLossModal] = useState(false);
  const [adminLossDraft, setAdminLossDraft] = useState<{
    penalizedClubId: string;
    reason: string;
    responsibleEntity: string;
  }>({
    penalizedClubId: '',
    reason: 'Falta de comparência injustificada / infração regulamentar',
    responsibleEntity: 'Conselho de Disciplina (FMF)',
  });

  const domesticCompetitions = useMemo(
    () => scoped.competitions.filter((c) => !isInternationalCompetition(c)),
    [scoped.competitions]
  );

  const list = useMemo(() => {
    let matches = scoped.matches.filter(
      (m) =>
        !isInternationalMatch(m, getCompetition, getClub) &&
        (compFilter === 'all' || m.competitionId === compFilter)
    );
    if (isDelegate) {
      matches = matches.filter(
        (m) =>
          m.delegateId === activeUser.id ||
          (m.delegateName && m.delegateName.toLowerCase().trim() === activeUser.name.toLowerCase().trim())
      );
    }
    return matches.sort((a, b) => b.round - a.round || a.date.localeCompare(b.date));
  }, [scoped.matches, compFilter, isDelegate, activeUser, getCompetition, getClub]);

  const selected: Match | undefined = list.find((m) => m.id === selectedId) || list[0];
  const home = selected ? getClub(selected.homeClubId) : undefined;
  const away = selected ? getClub(selected.awayClubId) : undefined;
  const stadium = selected ? getStadium(selected.stadiumId) : undefined;

  const hasAnyLiveMatch = useMemo(
    () => list.some((m) => m.status === 'em_direto' && !m.livePausedAt),
    [list]
  );
  const nowMs = useLiveNow(hasAnyLiveMatch);
  const liveClock = selected ? getLiveMatchClock(selected, nowMs) : null;
  const canOperate = Boolean(
    selected && canControlLiveMatch(activeUser.role, selected, activeUser.id, activeUser.name)
  );
  const canStart = Boolean(
    selected && canStartMatch(activeUser.role, selected, activeUser.id, activeUser.name)
  );
  const isLive = selected?.status === 'em_direto';
  const canLogLiveEvents = canOperate && isLive;

  // Reset manual minute override and stale drafts when switching matches
  useEffect(() => {
    setEvMinuteManual(false);
    setQuickEvDraft(null);
    setEventBlockWarning(null);
    setEditingEvent(null);
    setShowCallUpsModal(false);
    setEvForm((prev) => ({
      ...prev,
      clubId: selected?.homeClubId || '',
      playerId: '',
      playerName: '',
      useCustomName: false,
      detail: '',
    }));
  }, [selected?.id, selected?.homeClubId]);

  // Keep event minute synced with the live running clock during an active match
  useEffect(() => {
    if (selected?.status === 'em_direto' && liveClock && !evMinuteManual) {
      setEvForm((prev) =>
        prev.minute === liveClock.minute ? prev : { ...prev, minute: liveClock.minute }
      );
    }
  }, [selected?.status, liveClock?.minute, evMinuteManual]);

  const handleStartMatch = () => {
    if (!selected || !canStart) return;
    setEvMinuteManual(false);
    setEvForm((prev) => ({ ...prev, minute: 1 }));
    saveMatch({
      ...selected,
      status: 'em_direto',
      minute: 1,
      liveStartedAt: Date.now(),
      livePausedAt: undefined,
    });
  };

  const handleTogglePause = () => {
    if (!selected || !canOperate || selected.status !== 'em_direto') return;
    const now = Date.now();
    if (selected.livePausedAt) {
      const pausedDuration = Math.max(0, now - selected.livePausedAt);
      const baseStarted =
        typeof selected.liveStartedAt === 'number'
          ? selected.liveStartedAt
          : now - Math.max(0, (selected.minute || 1) - 1) * 60000;
      saveMatch({
        ...selected,
        liveStartedAt: baseStarted + pausedDuration,
        livePausedAt: undefined,
      });
    } else {
      saveMatch({
        ...selected,
        livePausedAt: now,
      });
    }
  };

  const handleAdjustMinute = (delta: number) => {
    if (!selected || !canOperate) return;
    const maxMin = 90 + Math.max(0, selected.extraTimeMinutes ?? 0);
    const currentMin = liveClock?.minute ?? (selected.minute || 1);
    const nextMin = Math.min(maxMin, Math.max(1, currentMin + delta));
    const now = Date.now();
    saveMatch({
      ...selected,
      minute: nextMin,
      liveStartedAt: now - (nextMin - 1) * 60000,
      livePausedAt: selected.livePausedAt ? now : undefined,
    });
  };

  const handleSetExtraTime = (mins: number) => {
    if (!selected || !canOperate) return;
    const clamped = Math.max(0, Math.min(45, Math.round(mins) || 0));
    saveMatch({
      ...selected,
      extraTimeMinutes: clamped,
    });
  };

  const handleFinishMatch = () => {
    if (!selected || !canOperate) return;
    const finalMin = Math.max(
      90 + Math.max(0, selected.extraTimeMinutes ?? 0),
      liveClock?.minute ?? (selected.minute || 90)
    );
    saveMatch({
      ...selected,
      status: 'terminado',
      minute: finalMin,
      livePausedAt: undefined,
      validated: true,
    });
  };

  const POSITION_ORDER: Record<string, number> = { GR: 0, DEF: 1, MED: 2, AVA: 3 };

  const selectedComp = selected ? getCompetition(selected.competitionId) : undefined;

  const getPlayerMatchDiscipline = (p: Player) =>
    computePlayerDisciplineSummary(state, p, {
      competitionId: selected?.competitionId,
      season: selectedComp?.season,
      asOfMatch: selected,
    });

  const getTeamPlayersForMatch = (clubId: string): { players: Player[]; hasExplicitCallUp: boolean; allClubPlayers: Player[] } => {
    const allClubPlayers = state.players
      .filter((p) => p.clubId === clubId)
      .sort((a, b) => {
        const statusRank = (st: Player['status']) => (st === 'ativo' ? 0 : st === 'lesionado' ? 1 : 2);
        return (
          statusRank(a.status) - statusRank(b.status) ||
          (POSITION_ORDER[a.position] ?? 9) - (POSITION_ORDER[b.position] ?? 9) ||
          a.name.localeCompare(b.name)
        );
      });

    if (!selected) return { players: allClubPlayers, hasExplicitCallUp: false, allClubPlayers };

    const callUpIds =
      clubId === selected.homeClubId
        ? selected.homeCalledUpIds
        : clubId === selected.awayClubId
        ? selected.awayCalledUpIds
        : undefined;

    if (callUpIds && callUpIds.length > 0) {
      const idSet = new Set(callUpIds);
      const called = allClubPlayers.filter((p) => idSet.has(p.id) && !getPlayerMatchDiscipline(p).isSuspended);
      if (called.length > 0) {
        return { players: called, hasExplicitCallUp: true, allClubPlayers };
      }
    }

    const available = allClubPlayers.filter(
      (p) => p.status !== 'suspenso' && !getPlayerMatchDiscipline(p).isSuspended
    );
    return {
      players: available.length > 0 ? available : allClubPlayers,
      hasExplicitCallUp: false,
      allClubPlayers,
    };
  };

  const openCallUpsModal = () => {
    if (!selected || !canOperate) return;
    const isEligible = (p: Player) => p.status !== 'suspenso' && !getPlayerMatchDiscipline(p).isSuspended;
    const hAll = state.players
      .filter((p) => p.clubId === selected.homeClubId && isEligible(p) && p.status === 'ativo')
      .map((p) => p.id);
    const aAll = state.players
      .filter((p) => p.clubId === selected.awayClubId && isEligible(p) && p.status === 'ativo')
      .map((p) => p.id);
    const savedHome = (selected.homeCalledUpIds || []).filter((id) => {
      const p = state.players.find((pl) => pl.id === id);
      return p ? isEligible(p) : true;
    });
    const savedAway = (selected.awayCalledUpIds || []).filter((id) => {
      const p = state.players.find((pl) => pl.id === id);
      return p ? isEligible(p) : true;
    });
    setDraftHomeCallUps(savedHome.length > 0 ? savedHome : hAll);
    setDraftAwayCallUps(savedAway.length > 0 ? savedAway : aAll);
    setShowCallUpsModal(true);
  };

  const handleSaveCallUps = () => {
    if (!selected || !canOperate) return;
    const filterEligible = (ids: string[]) =>
      ids.filter((id) => {
        const p = state.players.find((pl) => pl.id === id);
        return p ? !getPlayerMatchDiscipline(p).isSuspended : true;
      });
    saveMatch({
      ...selected,
      homeCalledUpIds: filterEligible(draftHomeCallUps),
      awayCalledUpIds: filterEligible(draftAwayCallUps),
    });
    setShowCallUpsModal(false);
  };

  const checkInMatchEligibility = (clubId: string, playerId: string, playerName: string): string | null => {
    if (!selected) return null;
    const targetPlayer =
      state.players.find((p) => p.id === playerId) ||
      state.players.find(
        (p) => p.clubId === clubId && p.name.toLowerCase().trim() === playerName.toLowerCase().trim()
      );
    if (!targetPlayer) return null;
    const exp = isPlayerExpelledInMatch(selected, targetPlayer, state.players);
    if (exp.expelled) {
      return `${targetPlayer.name} foi expulso ao minuto ${exp.minute}' (${exp.reason === 'vermelho' ? 'Vermelho directo' : '2.º Amarelo'}) e está impedido de continuar nesta partida.`;
    }
    const disc = getPlayerMatchDiscipline(targetPlayer);
    if (disc.isSuspended) {
      return `${targetPlayer.name} está SUSPENSO (${disc.pendingGamesCount} jogo(s) por cumprir) e não pode participar neste jogo.`;
    }
    return null;
  };

  const handleQuickEvent = (type: MatchEventType, clubId: string) => {
    if (!selected || !canLogLiveEvents) return;
    setEventBlockWarning(null);
    const currentMin = liveClock?.minute ?? (selected.minute || 1);
    const { players } = getTeamPlayersForMatch(clubId);
    setQuickEvDraft({
      type,
      clubId,
      minute: currentMin,
      playerId: '',
      playerName: '',
      useCustomName: players.length === 0,
      detail: '',
    });
  };

  const handleConfirmQuickEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !quickEvDraft || !canLogLiveEvents) return;
    const { type, clubId, playerId, playerName, minute, detail } = quickEvDraft;
    const finalName = playerName.trim() || t('common.player');
    const errMsg = checkInMatchEligibility(clubId, playerId, finalName);
    if (errMsg) {
      setEventBlockWarning(errMsg);
      return;
    }
    setEventBlockWarning(null);
    addMatchEvent(selected.id, {
      minute: Math.max(1, Math.min(135, Number(minute) || 1)),
      type,
      clubId,
      playerId: playerId || undefined,
      playerName: finalName,
      detail: detail.trim() || undefined,
      reason: detail.trim() || undefined,
      competitionId: selected.competitionId,
      season: selectedComp?.season,
      validated: true,
      recordedAt: new Date().toISOString(),
      recordedBy: activeUser.name,
    });
    setQuickEvDraft(null);
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !canLogLiveEvents || !evForm.playerName.trim()) return;
    const clubId = evForm.clubId || selected.homeClubId;
    const errMsg = checkInMatchEligibility(clubId, evForm.playerId, evForm.playerName.trim());
    if (errMsg) {
      setEventBlockWarning(errMsg);
      return;
    }
    setEventBlockWarning(null);
    const liveMin = liveClock?.minute ?? (selected.minute || 1);
    addMatchEvent(selected.id, {
      minute: Math.max(1, Math.min(135, Number(evMinuteManual ? evForm.minute : liveMin) || 1)),
      type: evForm.type,
      clubId,
      playerId: evForm.playerId || undefined,
      playerName: evForm.playerName.trim(),
      detail: evForm.detail.trim() || undefined,
      reason: evForm.detail.trim() || undefined,
      competitionId: selected.competitionId,
      season: selectedComp?.season,
      validated: true,
      recordedAt: new Date().toISOString(),
      recordedBy: activeUser.name,
    });

    setEvMinuteManual(false);
    setEvForm({ ...evForm, minute: liveMin, playerId: '', playerName: '', useCustomName: false, detail: '' });
  };

  const handleOpenEditEvent = (ev: MatchEvent) => {
    if (!canOperate) return;
    const { players } = getTeamPlayersForMatch(ev.clubId);
    const matched = players.find((p) => (ev.playerId && p.id === ev.playerId) || p.name === ev.playerName);
    setEditingEvent({
      ...ev,
      playerId: matched?.id || ev.playerId,
      useCustomName: players.length === 0 || !matched,
    });
  };

  const handleSaveEditedEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !canOperate || !editingEvent || !editingEvent.playerName.trim()) return;
    updateMatchEvent(selected.id, {
      id: editingEvent.id,
      minute: Math.max(1, Math.min(135, Number(editingEvent.minute) || 1)),
      type: editingEvent.type,
      clubId: editingEvent.clubId,
      playerId: editingEvent.playerId || undefined,
      playerName: editingEvent.playerName.trim(),
      detail: editingEvent.detail?.trim() || undefined,
      validated: true,
      recordedAt: editingEvent.recordedAt || new Date().toISOString(),
      recordedBy: editingEvent.recordedBy || activeUser.name,
    });
    setEditingEvent(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl flex items-center gap-2">
              <Shield className="w-6 h-6 text-[#FF4B44]" />
              {t('matchesAdmin.title')}
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">
            {isDelegate ? t('matchesAdmin.descDelegate') : t('matchesAdmin.descAdmin')}
          </p>
        </div>
        <select
          value={compFilter}
          onChange={(e) => setCompFilter(e.target.value)}
          className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white font-medium"
        >
          <option value="all">{t('matches.allCompetitions')}</option>
          {domesticCompetitions.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* RESTRICTED ACCESS BANNER FOR DELEGATE */}
      {isDelegate && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded p-3.5 text-xs text-amber-900 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2.5">
            <UserCheck className="w-5 h-5 text-amber-700 shrink-0" />
            <div>
              <p className="font-bold text-amber-950 text-sm">
                {t('matchesAdmin.delegateSession')}: {activeUser.name}
              </p>
              <p className="text-amber-800 text-[11px]">
                {t('matchesAdmin.securityRule')}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 bg-amber-200 text-amber-900 rounded font-bold text-xs shrink-0 self-start sm:self-auto">
            {list.length} {t('matchesAdmin.matchesInRoster')}
          </span>
        </div>
      )}

      {list.length === 0 ? (
        <div className="border border-dashed border-[#D1D5DB] bg-white rounded p-12 text-center space-y-3">
          <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
          <h2 className="font-bold text-base text-[#111318]">
            {isDelegate ? t('delegate.noMatches') : t('matchesAdmin.noMatchesFilter')}
          </h2>
          <p className="text-xs text-[#5A6270] max-w-md mx-auto leading-relaxed">
            {isDelegate ? t('delegate.myMatchesOnly') : t('calendar.emptyMatches')}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-[330px_1fr] gap-5 items-start">
          {/* Match selector */}
          <div className="border border-[#E4E6EB] bg-white rounded-[3px] max-h-[640px] overflow-y-auto divide-y divide-[#F1F3F5]">
            <div className="p-2.5 bg-[#F8F9FA] border-b border-[#E4E6EB] text-[11px] font-bold text-[#5A6270] uppercase">
              {t('matchesAdmin.managedMatches')} ({list.length})
            </div>
            {list.map((m) => (
              <button
                key={m.id}
                onClick={() => setSelectedId(m.id)}
                className={`w-full px-3.5 py-3 text-left text-xs transition-colors cursor-pointer ${
                  selected?.id === m.id ? 'bg-[#FFF1F0] border-l-4 border-l-[#FF4B44]' : 'hover:bg-[#F8F9FA]'
                }`}
              >
                <div className="flex justify-between text-[11px] text-[#5A6270]">
                  <span>{getCompetition(m.competitionId)?.shortName} · {m.roundLabel || `J${m.round}`}</span>
                  <span className={`font-semibold ${
                    m.status === 'em_direto' ? 'text-[#FF4B44] animate-pulse' : m.validated ? 'text-emerald-700' : ''
                  }`}>
                    {m.status === 'em_direto'
                      ? (() => {
                          const mc = getLiveMatchClock(m, nowMs);
                          return `🔴 ${mc.mmss} (${mc.badgeText}) ${t('matches.live')}`;
                        })()
                      : m.validated
                      ? t('delegate.validated')
                      : tStatus(m.status)}
                  </span>
                </div>
                <p className="font-semibold text-[#111318] mt-1 tabular-nums text-sm">
                  {getClub(m.homeClubId)?.shortName} {m.status === 'agendado' ? 'vs' : `${m.homeScore} – ${m.awayScore}`} {getClub(m.awayClubId)?.shortName}
                </p>
                <div className="mt-1 flex items-center justify-between text-[10px] text-[#5A6270]">
                  <span>{tDate(m.date)} · {m.time}</span>
                  <span className="font-medium text-emerald-800 bg-emerald-50 px-1 rounded">
                    {m.delegateName || t('matchesAdmin.unassigned')}
                  </span>
                </div>
              </button>
            ))}
          </div>

          {selected && (
            <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-5 space-y-5 text-xs">
              {/* Match Header */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E4E6EB]">
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    {home && <ClubCrest clubId={home.id} logoUrl={home.logoUrl} shortName={home.shortName} primaryColor={home.primaryColor} secondaryColor={home.secondaryColor} shieldStyle={home.shieldStyle} size={30} />}
                    <span className="font-display font-extrabold text-2xl">{home?.name}</span>
                    <span className="text-xl font-display font-bold text-[#FF4B44] px-2 tabular-nums">
                      {selected.status === 'agendado' ? 'VS' : `${selected.homeScore} – ${selected.awayScore}`}
                    </span>
                    <span className="font-display font-extrabold text-2xl">{away?.name}</span>
                    {away && <ClubCrest clubId={away.id} logoUrl={away.logoUrl} shortName={away.shortName} primaryColor={away.primaryColor} secondaryColor={away.secondaryColor} shieldStyle={away.shieldStyle} size={30} />}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[11px] text-[#5A6270]">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{stadium?.name || t('matches.stadium')} ({stadium?.country ? `${stadium.country} · ${stadium.city}` : stadium?.province || home?.province || 'Moçambique'})</span>
                    <span>·</span>
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{tDate(selected.date)} · {selected.time}</span>
                    <span>·</span>
                    <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="font-medium text-emerald-900">
                      {t('matches.delegate')}: <strong>{selected.delegateName || t('matchesAdmin.noDelegate')}</strong>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {canOperate && (
                    <button
                      type="button"
                      onClick={() => {
                        setAdminLossDraft({
                          penalizedClubId: selected.awayClubId,
                          reason: 'Falta de comparência injustificada / infração regulamentar',
                          responsibleEntity: getCompetition(selected.competitionId)?.entityId === 'ent-lmf'
                            ? 'Conselho de Disciplina (FMF / LMF)'
                            : 'Conselho de Disciplina',
                        });
                        setShowAdminLossModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-red-300 bg-red-50 hover:bg-red-100 text-red-900 font-semibold cursor-pointer"
                    >
                      <Gavel className="w-3.5 h-3.5 text-red-700" />
                      Derrota Administrativa (3–0)
                    </button>
                  )}
                  {canOperate && (
                    <button
                      type="button"
                      onClick={openCallUpsModal}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#111318] font-semibold cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-[#0B6633]" />
                      {t('goalReg.manageCalledUp')}
                    </button>
                  )}
                  {canOperate && canValidateMatch(activeUser.role) && (
                    <button
                      onClick={() => toggleValidateMatch(selected.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded font-semibold text-white cursor-pointer ${
                        selected.validated ? 'bg-[#5A6270]' : 'bg-emerald-600 hover:bg-emerald-700'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {selected.validated ? t('delegate.validated') : t('delegate.validate')}
                    </button>
                  )}
                </div>
              </div>

              {selected.administrativeResult?.applied && (
                <div className="bg-red-50 border border-red-300 rounded p-3 text-xs text-red-950 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold flex items-center gap-1.5">
                      <Gavel className="w-4 h-4 text-red-700" />
                      Resultado por Decisão Administrativa (3–0)
                    </span>
                    <span className="text-[11px] font-semibold text-red-800">
                      {selected.administrativeResult.responsibleEntity} · {new Date(selected.administrativeResult.decidedAt).toLocaleDateString('pt-MZ')}
                    </span>
                  </div>
                  <p>
                    Clube penalizado:{' '}
                    <strong>{getClub(selected.administrativeResult.penalizedClubId)?.name}</strong> · Placar original preservado:{' '}
                    <strong>
                      {selected.administrativeResult.originalHomeScore}–{selected.administrativeResult.originalAwayScore}
                    </strong>
                  </p>
                  <p className="text-[11px] text-red-900">
                    Fundamentação: {selected.administrativeResult.reason} (registado por {selected.administrativeResult.decidedBy})
                  </p>
                </div>
              )}

              {selected.status === 'cancelado' && (
                <div className="bg-slate-100 border border-slate-300 rounded p-3 text-xs text-slate-800">
                  <strong>Jogo Cancelado:</strong> {selected.cancelReason || 'Partida anulada oficialmente — não contabiliza pontos ou golos na classificação.'}
                </div>
              )}

              {/* Read-only role lock notice for non-authorized profiles */}
              {!canOperate && (
                <div className="bg-amber-50 border border-amber-300 rounded p-3 text-xs text-amber-950 flex items-start gap-2.5">
                  <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">{t('liveCtrl.lockedTitle')}</p>
                    <p className="text-[11px] text-amber-900 mt-0.5">{t('liveCtrl.lockedDesc')}</p>
                  </div>
                </div>
              )}

              {/* PAINEL DO DELEGADO DE JOGO (TEMPO REAL) */}
              <div className="bg-[#111318] text-white p-4 rounded-[3px] space-y-3.5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="bg-[#FF4B44] text-white px-2.5 py-1 rounded text-[11px] font-extrabold uppercase tracking-wide">
                      {t('delegate.panel')}
                    </span>
                    <span className="text-xs text-gray-300 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-400" />
                      {t('common.status')}: <strong className="text-white">{tStatus(selected.status)}</strong>
                    </span>
                    {isLive && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        {t('liveCtrl.broadcasting')}
                      </span>
                    )}
                  </div>

                  {(canOperate || canStart) && (
                  <div className="flex items-center gap-2 flex-wrap">
                    {selected.status !== 'em_direto' && selected.status !== 'terminado' && (
                      canStart ? (
                        <button
                          type="button"
                          onClick={handleStartMatch}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer text-xs shadow-sm ring-2 ring-emerald-400/40"
                        >
                          <Play className="w-3.5 h-3.5" /> {t('delegate.startMatch')}
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/40 text-amber-200 text-[11px] font-semibold">
                          <Shield className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          Início exclusivo do Delegado de Jogo (presente no campo)
                        </span>
                      )
                    )}
                    {selected.status === 'em_direto' && canOperate && (
                      <>
                        <button
                          type="button"
                          onClick={handleTogglePause}
                          className={`px-3 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer text-xs ${
                            selected.livePausedAt
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-amber-600 hover:bg-amber-700 text-white'
                          }`}
                        >
                          {selected.livePausedAt ? (
                            <>
                              <Play className="w-3.5 h-3.5" /> {t('delegate.resumeClock')}
                            </>
                          ) : (
                            <>
                              <Pause className="w-3.5 h-3.5" /> {t('delegate.pauseClock')}
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustMinute(1)}
                          className="bg-gray-700 hover:bg-gray-600 text-white px-2.5 py-1.5 rounded font-semibold cursor-pointer text-xs"
                        >
                          +1 {t('common.min')}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleAdjustMinute(5)}
                          className="bg-gray-700 hover:bg-gray-600 text-white px-2.5 py-1.5 rounded font-semibold cursor-pointer text-xs"
                        >
                          +5 {t('common.min')}
                        </button>
                        <button
                          type="button"
                          onClick={handleFinishMatch}
                          className="bg-red-600 hover:bg-red-700 text-white px-3.5 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer text-xs"
                        >
                          <Square className="w-3.5 h-3.5" /> {t('delegate.finishMatch')}
                        </button>
                      </>
                    )}
                    {selected.status === 'terminado' && canStart && (
                      <button
                        type="button"
                        onClick={() => {
                          const resumeMin = selected.minute || 1;
                          saveMatch({
                            ...selected,
                            status: 'em_direto',
                            minute: resumeMin,
                            liveStartedAt: Date.now() - Math.max(0, resumeMin - 1) * 60000,
                            livePausedAt: undefined,
                          });
                        }}
                        className="bg-amber-600 hover:bg-amber-700 text-white px-3 py-1.5 rounded font-semibold flex items-center gap-1.5 cursor-pointer text-xs"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> {t('matchesAdmin.reopenMatch')}
                      </button>
                    )}
                  </div>
                  )}
                </div>

                {/* Live Real-Time Match Clock & Extra Time Control Bar */}
                <div className="bg-black/45 border border-gray-800 rounded p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          selected.status === 'em_direto' && !selected.livePausedAt
                            ? 'bg-[#FF4B44] animate-pulse'
                            : selected.livePausedAt
                            ? 'bg-amber-400'
                            : 'bg-gray-500'
                        }`}
                      />
                      <span className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                        {t('delegate.realTimeClock')}
                      </span>
                    </div>

                    <div className="inline-flex items-baseline gap-2 px-3 py-1 rounded bg-[#0A0D12] border border-gray-700">
                      <span className="font-display font-extrabold text-2xl tracking-wider text-emerald-400 tabular-nums">
                        {liveClock ? liveClock.mmss : '00:00'}
                      </span>
                      <span className="text-xs font-bold text-amber-400 tabular-nums">
                        ({liveClock ? liveClock.badgeText : "0'"})
                      </span>
                    </div>

                    {selected.status === 'em_direto' && selected.livePausedAt && (
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold">
                        {t('delegate.pausedTag')}
                      </span>
                    )}

                    {(selected.extraTimeMinutes ?? 0) > 0 && (
                      <span className="px-2.5 py-1 rounded bg-amber-500/20 text-amber-300 border border-amber-400/40 text-[11px] font-bold tabular-nums">
                        +{selected.extraTimeMinutes}&apos; {t('delegate.extraTimeShort')} (90+{selected.extraTimeMinutes}&apos;)
                      </span>
                    )}
                  </div>

                  {/* Field to Define Extra / Added Time Minutes (Prolongamento) */}
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex items-center gap-2">
                      <span className="text-[11px] font-bold text-gray-200 whitespace-nowrap">
                        {t('delegate.extraTimeLabel')}:
                      </span>
                      <input
                        type="number"
                        min={0}
                        max={45}
                        disabled={!canOperate}
                        value={selected.extraTimeMinutes ?? 0}
                        onChange={(e) => handleSetExtraTime(Number(e.target.value))}
                        className="w-16 bg-gray-900 border border-gray-600 focus:border-amber-400 focus:outline-none text-white rounded px-2 py-1 text-center font-bold tabular-nums text-xs disabled:opacity-50"
                      />
                    </label>
                    <div className="flex items-center gap-1">
                      {[0, 1, 2, 3, 5, 15, 30].map((mins) => {
                        const isActive = (selected.extraTimeMinutes ?? 0) === mins;
                        return (
                          <button
                            key={mins}
                            type="button"
                            disabled={!canOperate}
                            onClick={() => handleSetExtraTime(mins)}
                            className={`px-2 py-1 rounded text-[11px] font-bold tabular-nums transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer ${
                              isActive
                                ? 'bg-amber-500 text-[#111318]'
                                : 'bg-gray-800 hover:bg-gray-700 text-gray-200 border border-gray-700'
                            }`}
                          >
                            {mins === 0 ? '0' : `+${mins}'`}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Instant Event Action Buttons — Active in Real Time after Start Match */}
                {!canLogLiveEvents && canOperate && (
                  <div className="px-3 py-2 rounded bg-white/5 border border-gray-700 text-[11px] text-amber-200 flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>
                      {selected.status === 'terminado' ? t('liveCtrl.postMatchMode') : t('liveCtrl.startFirst')}
                    </span>
                  </div>
                )}
                <div className={`pt-2.5 border-t border-gray-800 flex flex-wrap items-center gap-2 text-xs ${!canLogLiveEvents ? 'opacity-50' : ''}`}>
                  <span className="text-gray-400 font-semibold mr-1">{t('matchesAdmin.quickReg')}</span>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('golo', selected.homeClubId)}
                    className="bg-emerald-700 hover:bg-emerald-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    ⚽ {t('delegate.goal')} {home?.shortName}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('golo', selected.awayClubId)}
                    className="bg-emerald-700 hover:bg-emerald-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    ⚽ {t('delegate.goal')} {away?.shortName}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('penalti', selected.homeClubId)}
                    className="bg-purple-700 hover:bg-purple-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🎯 {t('liveCtrl.penaltyHome')} {home?.shortName}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('penalti', selected.awayClubId)}
                    className="bg-purple-700 hover:bg-purple-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🎯 {t('liveCtrl.penaltyAway')} {away?.shortName}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('autogolo', selected.homeClubId)}
                    className="bg-rose-700 hover:bg-rose-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    ↩️ {t('liveCtrl.ownGoal')}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('falta', selected.homeClubId)}
                    className="bg-orange-700 hover:bg-orange-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    ⚠️ {t('delegate.foul')}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('amarelo', selected.homeClubId)}
                    className="bg-amber-500 hover:bg-amber-600 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🟨 {t('delegate.yellowCard')}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('segundo_amarelo', selected.homeClubId)}
                    className="bg-gradient-to-r from-amber-500 to-red-700 hover:opacity-90 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🟨🟥 2.º Amarelo
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('vermelho', selected.homeClubId)}
                    className="bg-red-700 hover:bg-red-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🟥 {t('delegate.redCard')}
                  </button>
                  <button
                    type="button"
                    disabled={!canLogLiveEvents}
                    onClick={() => handleQuickEvent('substituicao', selected.homeClubId)}
                    className="bg-blue-700 hover:bg-blue-800 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded font-semibold cursor-pointer flex items-center gap-1"
                  >
                    🔄 {t('delegate.sub')}
                  </button>
                </div>

                {eventBlockWarning && (
                  <div className="mt-2 px-3 py-2 rounded bg-red-950/80 border border-red-500 text-red-200 text-xs font-semibold flex items-center justify-between gap-2">
                    <span>⚠️ {eventBlockWarning}</span>
                    <button
                      type="button"
                      onClick={() => setEventBlockWarning(null)}
                      className="text-red-300 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {quickEvDraft && canLogLiveEvents && (() => {
                  const { players: qPlayers, hasExplicitCallUp: qHasCallUp } = getTeamPlayersForMatch(quickEvDraft.clubId);
                  return (
                    <form
                      onSubmit={handleConfirmQuickEvent}
                      className="mt-2 pt-3 border-t border-gray-800 space-y-2 text-xs"
                    >
                      <div className="flex flex-wrap items-end gap-2">
                        <span className="font-bold text-amber-300 pb-1.5 me-1">
                          {tEvent(quickEvDraft.type)}
                        </span>

                        {/* Scoring Team Selector */}
                        <label className="block">
                          <span className="text-[10px] text-gray-400 font-semibold block mb-0.5">
                            {t('goalReg.scoringTeam')}
                          </span>
                          <select
                            value={quickEvDraft.clubId}
                            onChange={(e) => {
                              const nextClub = e.target.value;
                              const nextList = getTeamPlayersForMatch(nextClub).players;
                              setQuickEvDraft({
                                ...quickEvDraft,
                                clubId: nextClub,
                                playerId: '',
                                playerName: '',
                                useCustomName: nextList.length === 0,
                              });
                            }}
                            className="bg-gray-900 border border-gray-700 text-white rounded px-2 py-1.5 text-xs font-semibold"
                          >
                            <option value={selected.homeClubId}>{home?.name || selected.homeClubId}</option>
                            <option value={selected.awayClubId}>{away?.name || selected.awayClubId}</option>
                          </select>
                        </label>

                        {/* Minute Field */}
                        <label className="block w-20">
                          <span className="text-[10px] text-gray-400 font-semibold block mb-0.5">
                            {t('goalReg.goalMinute')}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={135}
                            required
                            value={quickEvDraft.minute}
                            onChange={(e) =>
                              setQuickEvDraft({ ...quickEvDraft, minute: Number(e.target.value) || 1 })
                            }
                            className="w-full bg-gray-900 border border-gray-700 text-amber-300 rounded px-2 py-1.5 text-xs font-bold text-center tabular-nums"
                          />
                        </label>

                        {/* Called-up Players Selector */}
                        <label className="block flex-1 min-w-[200px]">
                          <span className="text-[10px] text-gray-400 font-semibold block mb-0.5">
                            {qHasCallUp ? t('goalReg.calledUpPlayers') : t('goalReg.availableSquad')} ({qPlayers.length})
                          </span>
                          {qPlayers.length > 0 && !quickEvDraft.useCustomName ? (
                            <select
                              required
                              value={quickEvDraft.playerId}
                              onChange={(e) => {
                                if (e.target.value === '__other__') {
                                  setQuickEvDraft({
                                    ...quickEvDraft,
                                    playerId: '',
                                    playerName: '',
                                    useCustomName: true,
                                  });
                                } else {
                                  const found = qPlayers.find((p) => p.id === e.target.value);
                                  setQuickEvDraft({
                                    ...quickEvDraft,
                                    playerId: found?.id || '',
                                    playerName: found?.name || '',
                                  });
                                }
                              }}
                              className="w-full bg-gray-900 border border-gray-700 text-white rounded px-2 py-1.5 text-xs"
                            >
                              <option value="">{t('goalReg.selectPlayer')}</option>
                              {qPlayers.map((p) => {
                                const exp = isPlayerExpelledInMatch(selected, p, state.players);
                                return (
                                  <option key={p.id} value={p.id} disabled={exp.expelled}>
                                    [{p.position}] {p.name}
                                    {exp.expelled ? ` (Expulso ${exp.minute}')` : p.status !== 'ativo' ? ` (${p.status})` : ''}
                                  </option>
                                );
                              })}
                              <option value="__other__">{t('goalReg.otherPlayer')}</option>
                            </select>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <input
                                autoFocus
                                required
                                type="text"
                                value={quickEvDraft.playerName}
                                onChange={(e) =>
                                  setQuickEvDraft({ ...quickEvDraft, playerName: e.target.value, playerId: '' })
                                }
                                placeholder={
                                  qPlayers.length === 0
                                    ? t('goalReg.noPlayersClub')
                                    : t('goalReg.playerNamePlaceholder')
                                }
                                className="flex-1 bg-gray-900 border border-gray-700 text-white placeholder-gray-400 rounded px-2.5 py-1.5 text-xs"
                              />
                              {qPlayers.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setQuickEvDraft({ ...quickEvDraft, useCustomName: false, playerName: '' })
                                  }
                                  className="px-2 py-1.5 rounded bg-gray-800 hover:bg-gray-700 text-gray-200 text-[10px] cursor-pointer whitespace-nowrap"
                                >
                                  {t('goalReg.calledUpPlayers')}
                                </button>
                              )}
                            </div>
                          )}
                        </label>

                        {/* Motivo / Detalhe */}
                        <label className="block min-w-[160px] flex-1">
                          <span className="text-[10px] text-gray-400 font-semibold block mb-0.5">
                            Motivo / Detalhe (opcional)
                          </span>
                          <input
                            type="text"
                            value={quickEvDraft.detail}
                            onChange={(e) =>
                              setQuickEvDraft({ ...quickEvDraft, detail: e.target.value })
                            }
                            placeholder="Ex.: Falta táctica, protestos..."
                            className="w-full bg-gray-900 border border-gray-700 text-white placeholder-gray-400 rounded px-2.5 py-1.5 text-xs"
                          />
                        </label>

                        <button
                          type="submit"
                          className="bg-[#FF4B44] hover:bg-[#E0352E] text-white px-3.5 py-1.5 rounded font-semibold cursor-pointer inline-flex items-center gap-1"
                        >
                          <Check className="w-3.5 h-3.5" /> {t('common.save')}
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuickEvDraft(null)}
                          className="bg-gray-800 hover:bg-gray-700 text-gray-200 px-2 py-1.5 rounded cursor-pointer"
                          aria-label={t('common.cancel')}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </form>
                  );
                })()}
              </div>

              {/* Score & General Status Editor */}
              <fieldset disabled={!canOperate} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 disabled:opacity-70">
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matchesAdmin.homeGoals')} ({home?.shortName})</span>
                  <input
                    type="number"
                    min={0}
                    value={selected.homeScore}
                    onChange={(e) => saveMatch({ ...selected, homeScore: Number(e.target.value) || 0 })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 font-bold text-center tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matchesAdmin.awayGoals')} ({away?.shortName})</span>
                  <input
                    type="number"
                    min={0}
                    value={selected.awayScore}
                    onChange={(e) => saveMatch({ ...selected, awayScore: Number(e.target.value) || 0 })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 font-bold text-center tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matchesAdmin.matchStatus')}</span>
                  <select
                    value={selected.status}
                    onChange={(e) => {
                      const nextStatus = e.target.value as MatchStatus;
                      if (nextStatus === 'em_direto' && selected.status !== 'em_direto' && !canStart) {
                        return;
                      }
                      saveMatch({ ...selected, status: nextStatus });
                    }}
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="agendado">{tStatus('agendado')}</option>
                    <option value="em_direto" disabled={!canStart && selected.status !== 'em_direto'}>
                      {tStatus('em_direto')} {!canStart && selected.status !== 'em_direto' ? '(Delegado de Jogo)' : ''}
                    </option>
                    <option value="terminado">{tStatus('terminado')}</option>
                    <option value="adiado">{tStatus('adiado')}</option>
                    <option value="cancelado">{tStatus('cancelado')}</option>
                  </select>
                  {!canStart && selected.status !== 'em_direto' && (
                    <span className="text-[10px] text-amber-700 font-medium block mt-1">
                      Apenas o Delegado de Jogo presente no campo pode dar início ao jogo.
                    </span>
                  )}
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matches.minute')}</span>
                  <input
                    type="number"
                    min={0}
                    max={135}
                    value={liveClock && selected.status === 'em_direto' ? liveClock.minute : (selected.minute ?? 0)}
                    onChange={(e) => saveMatch({ ...selected, minute: Number(e.target.value) || 0 })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 tabular-nums font-bold"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('delegate.extraTimeShort')} (min)</span>
                  <input
                    type="number"
                    min={0}
                    max={45}
                    value={selected.extraTimeMinutes ?? 0}
                    onChange={(e) => handleSetExtraTime(Number(e.target.value))}
                    className="w-full border border-amber-300 bg-amber-50/40 rounded px-2.5 py-2 tabular-nums font-bold text-amber-900"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('matchesAdmin.assignedReferee')}</span>
                  <select
                    value={selected.refereeId || ''}
                    onChange={(e) => saveMatch({ ...selected, refereeId: e.target.value || undefined })}
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="">{t('matchesAdmin.noReferee')}</option>
                    {state.referees.map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold block mb-1">{t('delegate.assignedTo')}</span>
                  {isDelegate ? (
                    <div className="w-full border border-emerald-300 bg-emerald-50 rounded px-2.5 py-2 text-xs font-semibold text-emerald-900 truncate">
                      {selected.delegateName || activeUser.name}
                    </div>
                  ) : (() => {
                    const officialList = state.delegates || [];
                    const matchProv = stadium?.province;
                    const recommended = officialList.filter(
                      (d) =>
                        d.stadiumIds.includes(selected.stadiumId) ||
                        (matchProv && d.province === matchProv)
                    );
                    const otherOfficials = officialList.filter(
                      (d) => !recommended.some((r) => r.id === d.id)
                    );
                    const extraUsers = state.users.filter(
                      (u) =>
                        u.role === 'Delegado de Jogo' &&
                        !officialList.some(
                          (d) => d.id === u.id || d.name.toLowerCase() === u.name.toLowerCase()
                        )
                    );
                    return (
                      <select
                        value={selected.delegateId || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          const delOfficial = officialList.find((d) => d.id === val);
                          const delUser = state.users.find((u) => u.id === val);
                          saveMatch({
                            ...selected,
                            delegateId: delOfficial?.id || delUser?.id,
                            delegateName: delOfficial?.name || delUser?.name,
                          });
                        }}
                        className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white font-medium"
                      >
                        <option value="">{t('matchesAdmin.noDelegate')}</option>
                        {recommended.length > 0 && (
                          <optgroup label={`Afetos a ${matchProv || 'este campo'}`}>
                            {recommended.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} ({d.category})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {otherOfficials.length > 0 && (
                          <optgroup label="Outros Delegados Oficiais FMF">
                            {otherOfficials.map((d) => (
                              <option key={d.id} value={d.id}>
                                {d.name} — {d.province}
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {extraUsers.length > 0 && (
                          <optgroup label="Contas de Delegado de Jogo">
                            {extraUsers.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.name}
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    );
                  })()}
                </label>
              </fieldset>

              {/* Custom Event Detailed Registration — Real-Time Active after Match Start */}
              {canLogLiveEvents && (() => {
                const targetClubId = evForm.clubId || selected.homeClubId;
                const { players: evPlayers, hasExplicitCallUp: evHasCallUp } = getTeamPlayersForMatch(targetClubId);
                return (
                  <form
                    onSubmit={handleAddEvent}
                    className="bg-[#F8F9FA] p-3.5 rounded border border-[#E4E6EB] space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#475569]">
                      <span className="inline-flex items-center gap-1.5 font-bold text-[#0B6633]">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        {t('liveCtrl.authorizedBadge')}
                      </span>
                      {!evMinuteManual && (
                        <span className="text-[#64748B]">{t('liveCtrl.autoSyncedMin')}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[120px_130px_130px_1fr_140px_auto] gap-2 items-end">
                    <label className="block">
                      <span className="font-semibold block mb-1">{t('matchesAdmin.eventType')}</span>
                      <select
                        value={evForm.type}
                        onChange={(e) => setEvForm({ ...evForm, type: e.target.value as MatchEventType })}
                        className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white"
                      >
                        <option value="golo">{tEvent('golo')}</option>
                        <option value="penalti">{tEvent('penalti')}</option>
                        <option value="autogolo">{tEvent('autogolo')}</option>
                        <option value="falta">{tEvent('falta')}</option>
                        <option value="amarelo">{tEvent('amarelo')}</option>
                        <option value="segundo_amarelo">{tEvent('segundo_amarelo')}</option>
                        <option value="vermelho">{tEvent('vermelho')}</option>
                        <option value="substituicao">{tEvent('substituicao')}</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="font-semibold block mb-1">{t('goalReg.scoringTeam')}</span>
                      <select
                        value={targetClubId}
                        onChange={(e) => {
                          const nextClub = e.target.value;
                          const nextList = getTeamPlayersForMatch(nextClub).players;
                          setEvForm({
                            ...evForm,
                            clubId: nextClub,
                            playerId: '',
                            playerName: '',
                            useCustomName: nextList.length === 0,
                          });
                        }}
                        className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white font-semibold"
                      >
                        <option value={selected.homeClubId}>{home?.name || selected.homeClubId}</option>
                        <option value={selected.awayClubId}>{away?.name || selected.awayClubId}</option>
                      </select>
                    </label>

                    <label className="block">
                      <span className="font-semibold block mb-1">{t('goalReg.goalMinute')}</span>
                      <input
                        type="number"
                        min={1}
                        max={135}
                        required
                        value={evForm.minute}
                        onChange={(e) => {
                          setEvMinuteManual(true);
                          setEvForm({ ...evForm, minute: Number(e.target.value) || 1 });
                        }}
                        className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white font-bold tabular-nums text-center"
                      />
                    </label>

                    <label className="block">
                      <span className="font-semibold block mb-1">
                        {evHasCallUp ? t('goalReg.calledUpPlayers') : t('goalReg.availableSquad')} ({evPlayers.length})
                      </span>
                      {evPlayers.length > 0 && !evForm.useCustomName ? (
                        <select
                          required
                          value={evForm.playerId}
                          onChange={(e) => {
                            if (e.target.value === '__other__') {
                              setEvForm({ ...evForm, playerId: '', playerName: '', useCustomName: true });
                            } else {
                              const found = evPlayers.find((p) => p.id === e.target.value);
                              setEvForm({
                                ...evForm,
                                playerId: found?.id || '',
                                playerName: found?.name || '',
                              });
                            }
                          }}
                          className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white"
                        >
                          <option value="">{t('goalReg.selectPlayer')}</option>
                          {evPlayers.map((p) => (
                            <option key={p.id} value={p.id}>
                              [{p.position}] {p.name}
                              {p.status !== 'ativo' ? ` (${p.status})` : ''}
                            </option>
                          ))}
                          <option value="__other__">{t('goalReg.otherPlayer')}</option>
                        </select>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <input
                            required
                            value={evForm.playerName}
                            onChange={(e) => setEvForm({ ...evForm, playerName: e.target.value, playerId: '' })}
                            placeholder={
                              evPlayers.length === 0 ? t('goalReg.noPlayersClub') : t('goalReg.playerNamePlaceholder')
                            }
                            className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white"
                          />
                          {evPlayers.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setEvForm({ ...evForm, useCustomName: false, playerName: '' })}
                              className="px-2 py-1.5 rounded border border-[#CBD5E1] bg-white text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {t('goalReg.calledUpPlayers')}
                            </button>
                          )}
                        </div>
                      )}
                    </label>

                    <label className="block">
                      <span className="font-semibold block mb-1">{t('goalReg.detailOptional')}</span>
                      <input
                        value={evForm.detail}
                        onChange={(e) => setEvForm({ ...evForm, detail: e.target.value })}
                        placeholder="..."
                        className="w-full border border-[#D1D5DB] rounded px-2 py-1.5 bg-white"
                      />
                    </label>

                    <button
                      type="submit"
                      className="px-3.5 py-1.5 bg-[#FF4B44] hover:bg-[#E0352E] text-white font-semibold rounded cursor-pointer whitespace-nowrap"
                    >
                      {t('matchesAdmin.registerEvent')}
                    </button>
                    </div>
                  </form>
                );
              })()}

              {/* Acontecimentos / Linha do Tempo em Tempo Real */}
              <div>
                <h3 className="font-display font-bold text-sm mb-2 flex items-center justify-between">
                  <span>{t('matchesAdmin.liveEventsTitle')} ({selected.events.length})</span>
                  <span className="text-xs font-normal text-[#5A6270]">{t('matchesAdmin.instantUpdate')}</span>
                </h3>
                <ul className="divide-y divide-[#F1F3F5] border border-[#E4E6EB] rounded max-h-60 overflow-y-auto bg-white">
                  {selected.events.map((ev) => (
                    <li key={ev.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex flex-wrap items-center gap-2">
                        <strong className="text-[#FF4B44] tabular-nums">{ev.minute}'</strong>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          ev.annulled
                            ? 'bg-gray-200 text-gray-600 line-through'
                            : ev.type === 'golo' || ev.type === 'penalti'
                            ? 'bg-emerald-100 text-emerald-800'
                            : ev.type === 'autogolo'
                            ? 'bg-rose-100 text-rose-800'
                            : ev.type === 'amarelo'
                            ? 'bg-amber-100 text-amber-800'
                            : ev.type === 'segundo_amarelo'
                            ? 'bg-amber-100 border border-red-400 text-red-900'
                            : ev.type === 'vermelho'
                            ? 'bg-red-100 text-red-800'
                            : ev.type === 'falta'
                            ? 'bg-orange-100 text-orange-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}>
                          {tEvent(ev.type)}
                        </span>
                        <span className={`font-medium ${ev.annulled ? 'line-through text-gray-400' : ''}`}>
                          {ev.playerName}
                        </span>
                        <span className="text-[#5A6270]">({getClub(ev.clubId)?.shortName})</span>
                        {ev.annulled && (
                          <span className="px-1.5 py-0.5 rounded bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold">
                            ANULADO{ev.annulledReason ? ` · ${ev.annulledReason}` : ''}
                          </span>
                        )}
                        {(ev.reason || ev.detail) && <span className="text-[11px] text-[#5A6270]">· {ev.reason || ev.detail}</span>}
                        {ev.validated && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                            <CheckCircle2 className="w-3 h-3" /> {t('goalReg.validatedBadge')}
                          </span>
                        )}
                        {ev.recordedBy && (
                          <span className="text-[10px] text-[#94A3B8]">
                            · {t('liveCtrl.registeredBy')} {ev.recordedBy}
                            {ev.recordedAt
                              ? ` (${new Date(ev.recordedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })})`
                              : ''}
                          </span>
                        )}
                      </span>
                      {canOperate && (
                        <span className="flex items-center gap-3 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenEditEvent(ev)}
                            className="text-[#0B6633] text-[11px] font-semibold hover:underline cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" /> {t('goalReg.validateGoal')}
                          </button>
                          <button
                            type="button"
                            onClick={() => removeMatchEvent(selected.id, ev.id)}
                            className="text-red-600 text-[11px] hover:underline cursor-pointer"
                          >
                            {t('common.delete')}
                          </button>
                        </span>
                      )}
                    </li>
                  ))}
                  {selected.events.length === 0 && (
                    <li className="px-3 py-3 text-[#5A6270]">{t('matchesAdmin.noEventsYet')}</li>
                  )}
                </ul>
              </div>

              {/* Relatório Oficial */}
              <label className="block">
                <span className="font-semibold block mb-1">{t('matchesAdmin.officialReportLabel')}</span>
                <textarea
                  rows={3}
                  disabled={!canOperate}
                  value={selected.report || ''}
                  onChange={(e) => saveMatch({ ...selected, report: e.target.value })}
                  placeholder={t('matchesAdmin.reportPlaceholder')}
                  className="w-full border border-[#D1D5DB] rounded px-3 py-2 disabled:bg-[#F8FAFC] disabled:text-[#64748B]"
                />
              </label>

              {/* Modal: Validar / Editar Golo ou Evento */}
              {canOperate && editingEvent && (() => {
                const { players: editPlayers, hasExplicitCallUp: editHasCallUp } = getTeamPlayersForMatch(editingEvent.clubId);
                return (
                  <div
                    className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
                    onClick={() => setEditingEvent(null)}
                  >
                    <form
                      onClick={(e) => e.stopPropagation()}
                      onSubmit={handleSaveEditedEvent}
                      className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-md overflow-hidden text-xs shadow-xl"
                    >
                      <div className="bg-[#022C16] text-white px-4 py-3 flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm">{t('goalReg.editGoalTitle')}</h3>
                        <button type="button" onClick={() => setEditingEvent(null)} className="cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="p-4 space-y-3">
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="block">
                            <span className="font-semibold block mb-1">{t('matchesAdmin.eventType')}</span>
                            <select
                              value={editingEvent.type}
                              onChange={(e) =>
                                setEditingEvent({ ...editingEvent, type: e.target.value as MatchEventType })
                              }
                              className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                            >
                              <option value="golo">{tEvent('golo')}</option>
                              <option value="penalti">{tEvent('penalti')}</option>
                              <option value="autogolo">{tEvent('autogolo')}</option>
                              <option value="falta">{tEvent('falta')}</option>
                              <option value="amarelo">{tEvent('amarelo')}</option>
                              <option value="segundo_amarelo">{tEvent('segundo_amarelo')}</option>
                              <option value="vermelho">{tEvent('vermelho')}</option>
                              <option value="substituicao">{tEvent('substituicao')}</option>
                            </select>
                          </label>
                          <label className="block">
                            <span className="font-semibold block mb-1">{t('goalReg.goalMinute')}</span>
                            <input
                              type="number"
                              min={1}
                              max={135}
                              required
                              value={editingEvent.minute}
                              onChange={(e) =>
                                setEditingEvent({ ...editingEvent, minute: Number(e.target.value) || 1 })
                              }
                              className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 font-bold tabular-nums text-center"
                            />
                          </label>
                        </div>

                        <label className="block">
                          <span className="font-semibold block mb-1">{t('goalReg.scoringTeam')}</span>
                          <select
                            value={editingEvent.clubId}
                            onChange={(e) => {
                              const nextClub = e.target.value;
                              const nextList = getTeamPlayersForMatch(nextClub).players;
                              setEditingEvent({
                                ...editingEvent,
                                clubId: nextClub,
                                playerId: '',
                                playerName: '',
                                useCustomName: nextList.length === 0,
                              });
                            }}
                            className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white font-semibold"
                          >
                            <option value={selected.homeClubId}>{home?.name || selected.homeClubId}</option>
                            <option value={selected.awayClubId}>{away?.name || selected.awayClubId}</option>
                          </select>
                        </label>

                        <label className="block">
                          <span className="font-semibold block mb-1">
                            {editHasCallUp ? t('goalReg.calledUpPlayers') : t('goalReg.availableSquad')} ({editPlayers.length})
                          </span>
                          {editPlayers.length > 0 && !editingEvent.useCustomName ? (
                            <select
                              required
                              value={editingEvent.playerId || ''}
                              onChange={(e) => {
                                if (e.target.value === '__other__') {
                                  setEditingEvent({
                                    ...editingEvent,
                                    playerId: '',
                                    playerName: '',
                                    useCustomName: true,
                                  });
                                } else {
                                  const found = editPlayers.find((p) => p.id === e.target.value);
                                  setEditingEvent({
                                    ...editingEvent,
                                    playerId: found?.id || '',
                                    playerName: found?.name || '',
                                  });
                                }
                              }}
                              className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                            >
                              <option value="">{t('goalReg.selectPlayer')}</option>
                              {editPlayers.map((p) => (
                                <option key={p.id} value={p.id}>
                                  [{p.position}] {p.name}
                                  {p.status !== 'ativo' ? ` (${p.status})` : ''}
                                </option>
                              ))}
                              <option value="__other__">{t('goalReg.otherPlayer')}</option>
                            </select>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <input
                                required
                                value={editingEvent.playerName}
                                onChange={(e) =>
                                  setEditingEvent({ ...editingEvent, playerName: e.target.value, playerId: '' })
                                }
                                placeholder={t('goalReg.playerNamePlaceholder')}
                                className="flex-1 border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                              />
                              {editPlayers.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingEvent({ ...editingEvent, useCustomName: false, playerName: '' })
                                  }
                                  className="px-2 py-1.5 rounded border border-[#CBD5E1] bg-[#F8FAFC] text-[10px] font-semibold cursor-pointer whitespace-nowrap"
                                >
                                  {t('goalReg.calledUpPlayers')}
                                </button>
                              )}
                            </div>
                          )}
                        </label>

                        <label className="block">
                          <span className="font-semibold block mb-1">{t('goalReg.detailOptional')}</span>
                          <input
                            value={editingEvent.detail || ''}
                            onChange={(e) => setEditingEvent({ ...editingEvent, detail: e.target.value })}
                            className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                          />
                        </label>
                      </div>
                      <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingEvent(null)}
                          className="px-3.5 py-1.5 border border-[#CBD5E1] bg-white rounded font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="submit"
                          className="px-4 py-1.5 bg-[#0B6633] hover:bg-[#085228] text-white rounded font-bold cursor-pointer inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {t('goalReg.saveValidate')}
                        </button>
                      </div>
                    </form>
                  </div>
                );
              })()}

              {/* Modal: Convocados do Jogo */}
              {showCallUpsModal && (() => {
                const homeSquad = getTeamPlayersForMatch(selected.homeClubId).allClubPlayers;
                const awaySquad = getTeamPlayersForMatch(selected.awayClubId).allClubPlayers;
                const toggleId = (
                  id: string,
                  setter: React.Dispatch<React.SetStateAction<string[]>>
                ) => {
                  setter((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
                };

                return (
                  <div
                    className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
                    onClick={() => setShowCallUpsModal(false)}
                  >
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="bg-white rounded-md border border-[#CBD5E1] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden text-xs shadow-xl"
                    >
                      <div className="bg-[#022C16] text-white px-5 py-3 flex items-center justify-between">
                        <h3 className="font-display font-bold text-sm">
                          {t('goalReg.manageCalledUp')} — {home?.shortName} vs {away?.shortName}
                        </h3>
                        <button type="button" onClick={() => setShowCallUpsModal(false)} className="cursor-pointer">
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="p-5 overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-4">
                        {[
                          { label: `${t('goalReg.homeCalledUp')} · ${home?.name || ''}`, list: homeSquad, draft: draftHomeCallUps, setter: setDraftHomeCallUps },
                          { label: `${t('goalReg.awayCalledUp')} · ${away?.name || ''}`, list: awaySquad, draft: draftAwayCallUps, setter: setDraftAwayCallUps },
                        ].map((side) => (
                          <div key={side.label} className="border border-[#E2E8F0] rounded p-3 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
                              <span className="font-bold text-[#111318]">
                                {side.label} ({side.draft.length})
                              </span>
                              <div className="flex items-center gap-2 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    side.setter(
                                      side.list
                                        .filter((p) => p.status !== 'suspenso' && !getPlayerMatchDiscipline(p).isSuspended)
                                        .map((p) => p.id)
                                    )
                                  }
                                  className="text-[#0B6633] font-bold hover:underline cursor-pointer"
                                >
                                  {t('goalReg.selectAll')}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => side.setter([])}
                                  className="text-[#64748B] font-semibold hover:underline cursor-pointer"
                                >
                                  {t('goalReg.clearAll')}
                                </button>
                              </div>
                            </div>
                            {side.list.length === 0 ? (
                              <p className="text-[11px] text-[#64748B] py-4 text-center">
                                {t('goalReg.noPlayersClub')}
                              </p>
                            ) : (
                              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                                {side.list.map((p) => {
                                  const disc = getPlayerMatchDiscipline(p);
                                  const blocked = disc.isSuspended;
                                  const checked = !blocked && side.draft.includes(p.id);
                                  return (
                                    <label
                                      key={p.id}
                                      title={blocked ? `SUSPENSO: ${disc.suspensionReason || ''} (${disc.pendingGamesCount} jogo(s) por cumprir)` : undefined}
                                      className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded border ${
                                        blocked
                                          ? 'bg-red-50 border-red-200 text-red-900 opacity-85 cursor-not-allowed'
                                          : checked
                                          ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-semibold cursor-pointer'
                                          : 'bg-white border-transparent hover:bg-[#F8FAFC] cursor-pointer'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <input
                                          type="checkbox"
                                          disabled={blocked}
                                          checked={checked}
                                          onChange={() => {
                                            if (!blocked) toggleId(p.id, side.setter);
                                          }}
                                          className="accent-[#0B6633] disabled:cursor-not-allowed"
                                        />
                                        <span className="text-[10px] font-bold text-[#64748B] w-8 shrink-0">
                                          {p.position}
                                        </span>
                                        <span className="truncate">{p.name}</span>
                                      </span>
                                      {blocked ? (
                                        <span className="text-[10px] font-extrabold text-red-700 shrink-0 text-right">
                                          SUSPENSO · {disc.pendingGamesCount}J
                                        </span>
                                      ) : disc.disciplineStatus === 'em_risco' ? (
                                        <span className="text-[10px] text-orange-700 font-bold shrink-0">
                                          🟠 Em risco ({disc.activeCycleYellows}/{disc.yellowLimit})
                                        </span>
                                      ) : disc.disciplineStatus === 'advertido' ? (
                                        <span className="text-[10px] text-amber-700 font-semibold shrink-0">
                                          🟨 {disc.activeCycleYellows}/{disc.yellowLimit}
                                        </span>
                                      ) : p.status !== 'ativo' ? (
                                        <span className="text-[10px] text-amber-700 font-semibold shrink-0">
                                          {p.status}
                                        </span>
                                      ) : null}
                                    </label>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>

                      <div className="px-5 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setShowCallUpsModal(false)}
                          className="px-3.5 py-1.5 border border-[#CBD5E1] bg-white rounded font-semibold cursor-pointer"
                        >
                          {t('common.cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveCallUps}
                          className="px-4 py-1.5 bg-[#0B6633] hover:bg-[#085228] text-white rounded font-bold cursor-pointer"
                        >
                          {t('common.save')}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {showAdminLossModal && selected && (
                <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!adminLossDraft.penalizedClubId || !adminLossDraft.reason.trim()) return;
                      applyAdministrativeMatchResult(selected.id, adminLossDraft);
                      setShowAdminLossModal(false);
                    }}
                    className="bg-white rounded-md border border-[#E4E6EB] w-full max-w-lg overflow-hidden shadow-xl"
                  >
                    <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between bg-red-50">
                      <h3 className="font-display font-bold text-base text-red-950 flex items-center gap-2">
                        <Gavel className="w-4 h-4 text-red-700" />
                        Aplicar Derrota Administrativa (3–0)
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowAdminLossModal(false)}
                        className="p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="p-5 space-y-3 text-xs">
                      <p className="text-[#475569] leading-relaxed">
                        Esta decisão atribui vitória administrativa por <strong>3–0</strong> ao adversário, preserva o resultado original (<strong>{selected.homeScore}–{selected.awayScore}</strong>) no histórico e recalcula automaticamente a classificação oficial.
                      </p>
                      <label className="block">
                        <span className="font-semibold block mb-1">Clube Penalizado (Derrota Administrativa)</span>
                        <select
                          required
                          value={adminLossDraft.penalizedClubId}
                          onChange={(e) =>
                            setAdminLossDraft({ ...adminLossDraft, penalizedClubId: e.target.value })
                          }
                          className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white font-semibold"
                        >
                          <option value={selected.homeClubId}>{home?.name || selected.homeClubId} (Casa)</option>
                          <option value={selected.awayClubId}>{away?.name || selected.awayClubId} (Fora)</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="font-semibold block mb-1">Entidade / Órgão Responsável pela Decisão</span>
                        <input
                          required
                          value={adminLossDraft.responsibleEntity}
                          onChange={(e) =>
                            setAdminLossDraft({ ...adminLossDraft, responsibleEntity: e.target.value })
                          }
                          className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                        />
                      </label>
                      <label className="block">
                        <span className="font-semibold block mb-1">Fundamentação / Decisão Disciplinar</span>
                        <textarea
                          rows={3}
                          required
                          value={adminLossDraft.reason}
                          onChange={(e) =>
                            setAdminLossDraft({ ...adminLossDraft, reason: e.target.value })
                          }
                          className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                        />
                      </label>
                    </div>
                    <div className="px-5 py-3 border-t border-[#E4E6EB] bg-[#F8FAFC] flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowAdminLossModal(false)}
                        className="px-3.5 py-1.5 border border-[#D1D5DB] bg-white rounded text-xs font-semibold cursor-pointer"
                      >
                        {t('common.cancel')}
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-1.5 bg-red-700 hover:bg-red-800 text-white rounded text-xs font-bold cursor-pointer"
                      >
                        Confirmar Derrota Administrativa (3–0)
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};