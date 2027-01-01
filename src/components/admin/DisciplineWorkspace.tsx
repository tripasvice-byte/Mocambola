import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  FileText,
  Gavel,
  History,
  Lock,
  Scale,
  Search,
  ShieldAlert,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import {
  CompetitionDisciplineRules,
  DisciplinaryCase,
  MatchEventType,
} from '../../types';
import {
  computePlayerDisciplineSummary,
  ComputedSanctionSummary,
  getCompetitionDisciplineRules,
  resolveAllCardOccurrences,
  ResolvedCardOccurrence,
} from '../../utils/disciplineEngine';
import { CURRENT_SEASON, getLeagueMeta } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';

type SubTab = 'monitor' | 'sancoes' | 'regulamentos' | 'recursos' | 'auditoria';

const ORIGIN_LABELS: Record<ComputedSanctionSummary['origin'], string> = {
  acumulacao_amarelos: 'Acumulação de Amarelos',
  segundo_amarelo: '2.º Cartão Amarelo',
  vermelho_directo: 'Vermelho Directo',
  processo_disciplinar: 'Processo Disciplinar',
};

const CardBadge: React.FC<{
  type: 'amarelo' | 'segundo_amarelo' | 'vermelho';
  annulled?: boolean;
}> = ({ type, annulled }) => {
  if (type === 'segundo_amarelo') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
          annulled
            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
            : 'bg-amber-50 text-red-800 border-amber-300'
        }`}
      >
        <span className="inline-flex items-center gap-0.5">
          <span className="w-2 h-3 rounded-[1px] bg-[#F5C518] inline-block" />
          <span className="w-2 h-3 rounded-[1px] bg-[#DC2626] inline-block" />
        </span>
        2.º Amarelo
      </span>
    );
  }
  if (type === 'vermelho') {
    return (
      <span
        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
          annulled
            ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
            : 'bg-red-50 text-red-800 border-red-200'
        }`}
      >
        <span className="w-2.5 h-3.5 rounded-[1px] bg-[#DC2626] inline-block" />
        Vermelho Directo
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold border ${
        annulled
          ? 'bg-slate-100 text-slate-400 border-slate-200 line-through'
          : 'bg-amber-50 text-amber-900 border-amber-300'
      }`}
    >
      <span className="w-2.5 h-3.5 rounded-[1px] bg-[#F5C518] inline-block" />
      Amarelo
    </span>
  );
};

export const DisciplineWorkspace: React.FC = () => {
  const {
    state,
    activeUser,
    getClub,
    getCompetition,
    saveDisciplinaryCase,
    deleteDisciplinaryCase,
    saveCompetitionDisciplineRules,
    validateDisciplinarySanction,
    correctOrAnnulMatchCard,
    saveDisciplinaryAppeal,
    decideDisciplinaryAppeal,
    t,
    tStatus,
  } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);

  const canManageDisc =
    activeUser.role === 'Administrador da Entidade Organizadora' ||
    activeUser.role === 'Gestor de Competição' ||
    activeUser.role === 'Delegado de Jogo';

  const [subTab, setSubTab] = useState<SubTab>('monitor');
  const [selectedCompId, setSelectedCompId] = useState<string>('ALL');
  const [selectedSeason, setSelectedSeason] = useState<string>('ALL');
  const [selectedClubId, setSelectedClubId] = useState<string>('ALL');
  const [monitorFilter, setMonitorFilter] = useState<
    'todos' | 'suspenso' | 'em_risco' | 'advertido' | 'pendente_validacao'
  >('todos');
  const [sanctionFilter, setSanctionFilter] = useState<
    'pendentes_e_ativas' | 'pendente_validacao' | 'em_cumprimento' | 'cumpridas' | 'todas'
  >('pendentes_e_ativas');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Keep competition selection synced when league scope changes
  useEffect(() => {
    if (
      selectedCompId !== 'ALL' &&
      !scoped.competitions.some((c) => c.id === selectedCompId)
    ) {
      setSelectedCompId('ALL');
    }
    if (
      selectedClubId !== 'ALL' &&
      !scoped.clubs.some((c) => c.id === selectedClubId)
    ) {
      setSelectedClubId('ALL');
    }
  }, [scoped.scope, scoped.competitions, scoped.clubs, selectedCompId, selectedClubId]);

  const availableSeasons = useMemo(() => {
    const set = new Set<string>();
    scoped.competitions.forEach((c) => {
      if (c.season) set.add(c.season);
    });
    if (set.size === 0) set.add(CURRENT_SEASON);
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [scoped.competitions]);

  // Regulations tab local editor state
  const [ruleCompId, setRuleCompId] = useState<string>(
    () => scoped.competitions[0]?.id || ''
  );
  const [ruleSeason, setRuleSeason] = useState<string>(
    () => scoped.competitions[0]?.season || availableSeasons[0] || CURRENT_SEASON
  );
  const [ruleDraft, setRuleDraft] = useState<CompetitionDisciplineRules>(() =>
    getCompetitionDisciplineRules(state, scoped.competitions[0]?.id || '', scoped.competitions[0]?.season)
  );
  const [ruleSavedBanner, setRuleSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    const comp =
      scoped.competitions.find((c) => c.id === ruleCompId) || scoped.competitions[0];
    if (comp && comp.id !== ruleCompId) {
      setRuleCompId(comp.id);
      setRuleSeason(comp.season);
    }
  }, [scoped.competitions, ruleCompId]);

  useEffect(() => {
    if (!ruleCompId) return;
    setRuleDraft(getCompetitionDisciplineRules(state, ruleCompId, ruleSeason));
  }, [ruleCompId, ruleSeason, state.competitionDisciplineRules]);

  // Modals: Validate Sanction, Submit Appeal, Decide Appeal, Correct/Annul Card
  const [validatingSanction, setValidatingSanction] =
    useState<ComputedSanctionSummary | null>(null);
  const [valMatchesBanned, setValMatchesBanned] = useState<number>(1);
  const [valStatus, setValStatus] =
    useState<'em_cumprimento' | 'pendente_validacao' | 'cumprida' | 'anulada'>('em_cumprimento');
  const [valNote, setValNote] = useState<string>('');

  const [appealTargetSanction, setAppealTargetSanction] =
    useState<ComputedSanctionSummary | null>(null);
  const [appealGrounds, setAppealGrounds] = useState<string>('');

  const [decidingAppealId, setDecidingAppealId] = useState<string | null>(null);
  const [appealDecision, setAppealDecision] = useState<'mantida' | 'reduzida' | 'anulada'>('reduzida');
  const [appealAdjustedGames, setAppealAdjustedGames] = useState<number>(1);
  const [appealDecisionNote, setAppealDecisionNote] = useState<string>('');

  const [editingCard, setEditingCard] = useState<{
    occ: ResolvedCardOccurrence;
    mode: 'corrigir' | 'anular';
  } | null>(null);
  const [cardNewType, setCardNewType] = useState<MatchEventType>('amarelo');
  const [cardNewMinute, setCardNewMinute] = useState<number>(1);
  const [cardNewReason, setCardNewReason] = useState<string>('');
  const [cardAuditReason, setCardAuditReason] = useState<string>('');

  // Legacy manual disciplinary case form
  const [legacyForm, setLegacyForm] = useState<Omit<DisciplinaryCase, 'id'>>({
    playerName: '',
    clubId: scoped.clubs[0]?.id || '',
    competitionId: scoped.competitions[0]?.id || '',
    offense: '',
    sanction: '1 jogo',
    matchesBanned: 1,
    fineMzn: 5000,
    date: TODAY_ISO,
    status: 'aberto',
  });

  useEffect(() => {
    setLegacyForm((prev) => ({
      ...prev,
      clubId: scoped.clubs.some((c) => c.id === prev.clubId)
        ? prev.clubId
        : scoped.clubs[0]?.id || '',
      competitionId: scoped.competitions.some((c) => c.id === prev.competitionId)
        ? prev.competitionId
        : scoped.competitions[0]?.id || '',
    }));
  }, [scoped.scope, scoped.clubs, scoped.competitions]);

  const scopedCompIds = useMemo(
    () => new Set(scoped.competitions.map((c) => c.id)),
    [scoped.competitions]
  );

  const allOccurrences = useMemo(() => {
    return resolveAllCardOccurrences(state).filter((occ) => {
      if (!scopedCompIds.has(occ.competitionId)) return false;
      if (selectedCompId !== 'ALL' && occ.competitionId !== selectedCompId) return false;
      if (selectedSeason !== 'ALL' && occ.season !== selectedSeason) return false;
      if (selectedClubId !== 'ALL' && occ.clubId !== selectedClubId) return false;
      return true;
    });
  }, [state, scopedCompIds, selectedCompId, selectedSeason, selectedClubId]);

  const globalOccurrencesCache = useMemo(
    () => resolveAllCardOccurrences(state),
    [state]
  );

  // Compute discipline summaries strictly for real scoped players
  const playerSummaries = useMemo(() => {
    const targetCompOpt = selectedCompId !== 'ALL' ? selectedCompId : undefined;
    const targetSeasonOpt = selectedSeason !== 'ALL' ? selectedSeason : undefined;

    return scoped.players
      .filter((p) => (selectedClubId === 'ALL' ? true : p.clubId === selectedClubId))
      .map((player) => {
        const compOverride =
          targetCompOpt ||
          scoped.competitions.find((c) => c.clubIds.includes(player.clubId))?.id;
        return {
          player,
          summary: computePlayerDisciplineSummary(state, player, {
            competitionId: compOverride,
            season: targetSeasonOpt,
            allOccurrencesCache: globalOccurrencesCache,
          }),
        };
      });
  }, [
    scoped.players,
    scoped.competitions,
    selectedCompId,
    selectedSeason,
    selectedClubId,
    state,
    globalOccurrencesCache,
  ]);

  const activePlayersWithDiscipline = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return playerSummaries
      .filter(({ player, summary }) => {
        const hasActivity =
          summary.yellowCards > 0 ||
          summary.secondYellowExpulsions > 0 ||
          summary.directRedCards > 0 ||
          summary.allSanctions.length > 0 ||
          summary.requiresValidationCount > 0;
        if (!hasActivity) return false;

        if (monitorFilter === 'suspenso' && !summary.isSuspended) return false;
        if (monitorFilter === 'em_risco' && summary.disciplineStatus !== 'em_risco') return false;
        if (monitorFilter === 'advertido' && summary.disciplineStatus !== 'advertido') return false;
        if (monitorFilter === 'pendente_validacao' && summary.requiresValidationCount === 0) {
          return false;
        }
        if (q) {
          const clubName = getClub(player.clubId)?.name?.toLowerCase() || '';
          const clubShort = getClub(player.clubId)?.shortName?.toLowerCase() || '';
          if (
            !player.name.toLowerCase().includes(q) &&
            !clubName.includes(q) &&
            !clubShort.includes(q)
          ) {
            return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        if (a.summary.isSuspended !== b.summary.isSuspended) {
          return a.summary.isSuspended ? -1 : 1;
        }
        if (a.summary.requiresValidationCount !== b.summary.requiresValidationCount) {
          return b.summary.requiresValidationCount - a.summary.requiresValidationCount;
        }
        return (
          b.summary.yellowCards +
          b.summary.directRedCards * 3 +
          b.summary.secondYellowExpulsions * 2 -
          (a.summary.yellowCards +
            a.summary.directRedCards * 3 +
            a.summary.secondYellowExpulsions * 2)
        );
      });
  }, [playerSummaries, monitorFilter, searchQuery, getClub]);

  const allScopedSanctions = useMemo(() => {
    const dedup = new Map<string, ComputedSanctionSummary>();
    for (const { summary } of playerSummaries) {
      for (const s of summary.allSanctions) {
        if (!scopedCompIds.has(s.competitionId)) continue;
        if (selectedCompId !== 'ALL' && s.competitionId !== selectedCompId) continue;
        if (selectedSeason !== 'ALL' && s.season !== selectedSeason) continue;
        if (!dedup.has(s.id)) dedup.set(s.id, s);
      }
    }
    return Array.from(dedup.values()).sort((a, b) =>
      (b.triggerDate || '').localeCompare(a.triggerDate || '')
    );
  }, [playerSummaries, scopedCompIds, selectedCompId, selectedSeason]);

  const filteredSanctions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allScopedSanctions.filter((s) => {
      if (sanctionFilter === 'pendentes_e_ativas') {
        if (s.status !== 'pendente_validacao' && s.status !== 'em_cumprimento') return false;
      } else if (sanctionFilter === 'pendente_validacao') {
        if (s.status !== 'pendente_validacao' && !s.requiresAdminValidation) return false;
      } else if (sanctionFilter === 'em_cumprimento') {
        if (s.status !== 'em_cumprimento') return false;
      } else if (sanctionFilter === 'cumpridas') {
        if (s.status !== 'cumprida') return false;
      }
      if (q) {
        const clubName = getClub(s.clubId)?.shortName?.toLowerCase() || '';
        if (
          !s.playerName.toLowerCase().includes(q) &&
          !s.reason.toLowerCase().includes(q) &&
          !clubName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [allScopedSanctions, sanctionFilter, searchQuery, getClub]);

  const scopedAppeals = useMemo(() => {
    return (state.disciplinaryAppeals || []).filter((a) => {
      if (!scopedCompIds.has(a.competitionId)) return false;
      if (selectedCompId !== 'ALL' && a.competitionId !== selectedCompId) return false;
      if (selectedSeason !== 'ALL' && a.season !== selectedSeason) return false;
      if (selectedClubId !== 'ALL' && a.clubId !== selectedClubId) return false;
      return true;
    });
  }, [state.disciplinaryAppeals, scopedCompIds, selectedCompId, selectedSeason, selectedClubId]);

  const scopedAuditLog = useMemo(() => {
    return (state.cardAuditLog || []).filter((entry) => {
      if (entry.competitionId && !scopedCompIds.has(entry.competitionId)) return false;
      if (selectedCompId !== 'ALL' && entry.competitionId && entry.competitionId !== selectedCompId) {
        return false;
      }
      if (selectedClubId !== 'ALL' && entry.clubId && entry.clubId !== selectedClubId) {
        return false;
      }
      return true;
    });
  }, [state.cardAuditLog, scopedCompIds, selectedCompId, selectedClubId]);

  // Real-time KPI summary computed solely from real records
  const kpis = useMemo(() => {
    const suspendedCount = playerSummaries.filter((x) => x.summary.isSuspended).length;
    const atRiskCount = playerSummaries.filter(
      (x) => x.summary.disciplineStatus === 'em_risco'
    ).length;
    const pendingValidationCount = allScopedSanctions.filter(
      (s) => s.status === 'pendente_validacao' || s.requiresAdminValidation
    ).length;
    const activeOccs = allOccurrences.filter((o) => !o.annulled);
    const yellowsCount = activeOccs.filter((o) => o.effectiveType === 'amarelo').length;
    const redsCount = activeOccs.filter(
      (o) => o.effectiveType === 'vermelho' || o.effectiveType === 'segundo_amarelo'
    ).length;
    const pendingAppealsCount = scopedAppeals.filter((a) => a.decision === 'pendente').length;
    return {
      suspendedCount,
      atRiskCount,
      pendingValidationCount,
      yellowsCount,
      redsCount,
      pendingAppealsCount,
    };
  }, [playerSummaries, allScopedSanctions, allOccurrences, scopedAppeals]);

  // Check whether any scoped competition has not yet activated automatic blocking
  const unactivatedCompetitions = useMemo(() => {
    const targetComps =
      selectedCompId !== 'ALL'
        ? scoped.competitions.filter((c) => c.id === selectedCompId)
        : scoped.competitions;
    return targetComps.filter((c) => {
      const rule = getCompetitionDisciplineRules(state, c.id, c.season);
      return !rule.automaticBlockingActive;
    });
  }, [scoped.competitions, selectedCompId, state]);

  const openValidateModal = (s: ComputedSanctionSummary) => {
    setValidatingSanction(s);
    setValMatchesBanned(s.matchesBanned);
    setValStatus(
      s.status === 'pendente_validacao' ? 'em_cumprimento' : s.status
    );
    setValNote(s.validationNote || '');
  };

  const openAppealModal = (s: ComputedSanctionSummary) => {
    setAppealTargetSanction(s);
    setAppealGrounds('');
  };

  const openCardEditModal = (occ: ResolvedCardOccurrence, mode: 'corrigir' | 'anular') => {
    setEditingCard({ occ, mode });
    setCardNewType(occ.effectiveType);
    setCardNewMinute(occ.minute);
    setCardNewReason(occ.reason || '');
    setCardAuditReason('');
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">
              {t('admin.disciplineTitle')}
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">
            Controlo disciplinar automático por competição e época: cartões, acumulação, validação de sanções, recursos e bloqueio de jogadores suspensos.
          </p>
        </div>

        {/* Global Filters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={selectedCompId}
            onChange={(e) => setSelectedCompId(e.target.value)}
            className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-medium"
            aria-label="Filtrar competição"
          >
            <option value="ALL">Todas as Competições ({scoped.competitions.length})</option>
            {scoped.competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} · {c.season}
              </option>
            ))}
          </select>

          <select
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(e.target.value)}
            className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-medium"
            aria-label="Filtrar época"
          >
            <option value="ALL">Todas as Épocas</option>
            {availableSeasons.map((sz) => (
              <option key={sz} value={sz}>
                Época {sz}
              </option>
            ))}
          </select>

          <select
            value={selectedClubId}
            onChange={(e) => setSelectedClubId(e.target.value)}
            className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-medium"
            aria-label="Filtrar clube"
          >
            <option value="ALL">Todos os Clubes ({scoped.clubs.length})</option>
            {scoped.clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.shortName} — {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Competition activation alert */}
      {unactivatedCompetitions.length > 0 && (
        <div className="rounded border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-950">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Bloqueio automático por activação regulamentar:</strong>{' '}
              {unactivatedCompetitions.length === 1
                ? `O regulamento de ${unactivatedCompetitions[0].shortName} (${unactivatedCompetitions[0].season}) ainda tem o bloqueio automático em modo de observação.`
                : `${unactivatedCompetitions.length} competições deste âmbito ainda aguardam activação do bloqueio automático pelo administrador.`}{' '}
              <span className="text-amber-800">
                Sanções validadas manualmente já bloqueiam de imediato; configure os limites por competição/época para activar o bloqueio automático integral.
              </span>
            </div>
          </div>
          {canManageDisc && (
            <button
              type="button"
              onClick={() => {
                setRuleCompId(unactivatedCompetitions[0].id);
                setRuleSeason(unactivatedCompetitions[0].season);
                setSubTab('regulamentos');
              }}
              className="px-3 py-1.5 rounded bg-amber-600 hover:bg-amber-700 text-white font-bold shrink-0 cursor-pointer"
            >
              Configurar e Activar
            </button>
          )}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="border border-red-200 bg-red-50/70 rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-red-800">Suspensos Activos</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-red-700 mt-0.5">
            {kpis.suspendedCount}
          </p>
        </div>
        <div className="border border-orange-200 bg-orange-50/70 rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-orange-800">Em Risco de Suspensão</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-orange-700 mt-0.5">
            {kpis.atRiskCount}
          </p>
        </div>
        <div className="border border-amber-200 bg-amber-50/70 rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-amber-900">Pendentes Validação</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-amber-800 mt-0.5">
            {kpis.pendingValidationCount}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-[#5A6270]">Amarelos Registados</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-[#111318] mt-0.5">
            {kpis.yellowsCount}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-[#5A6270]">Expulsões (2.º Am. / Verm.)</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-[#111318] mt-0.5">
            {kpis.redsCount}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3">
          <p className="text-[11px] font-semibold text-[#5A6270]">Recursos Pendentes</p>
          <p className="font-display font-extrabold text-2xl tabular-nums text-[#111318] mt-0.5">
            {kpis.pendingAppealsCount}
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#E4E6EB] pb-2">
        {[
          { id: 'monitor' as const, label: 'Advertidos, Em Risco & Suspensos', icon: ShieldAlert },
          { id: 'sancoes' as const, label: `Sanções & Validação (${allScopedSanctions.length})`, icon: Gavel },
          { id: 'regulamentos' as const, label: 'Regulamentos & Limites', icon: BookOpen },
          { id: 'recursos' as const, label: `Recursos & Decisões (${scopedAppeals.length})`, icon: Scale },
          { id: 'auditoria' as const, label: 'Correcções, Auditoria & Processos', icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#111318] text-white'
                  : 'bg-white border border-[#E4E6EB] text-[#374151] hover:bg-[#F8F9FA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MONITOR */}
      {subTab === 'monitor' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  { id: 'todos', label: 'Todos com Registo' },
                  { id: 'suspenso', label: '🟥 Suspensos' },
                  { id: 'em_risco', label: '🟠 Em Risco' },
                  { id: 'advertido', label: '🟨 Advertidos' },
                  { id: 'pendente_validacao', label: '⏳ Pendentes Validação' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMonitorFilter(f.id)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                    monitorFilter === f.id
                      ? 'bg-[#FF4B44] text-white border-[#FF4B44]'
                      : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F8F9FA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar jogador ou clube..."
                className="w-full border border-[#D1D5DB] rounded pl-8 pr-3 py-1.5 text-xs bg-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-2.5 px-3 text-left">Jogador / Clube</th>
                  <th className="py-2.5 px-2 text-left">Competição · Época</th>
                  <th className="py-2.5 px-2 text-center">Amarelos (Ciclo)</th>
                  <th className="py-2.5 px-2 text-center">2.º Am.</th>
                  <th className="py-2.5 px-2 text-center">Verm. Dir.</th>
                  <th className="py-2.5 px-2 text-center">Jogos Susp.</th>
                  <th className="py-2.5 px-2 text-center">Estado Disciplinar</th>
                  <th className="py-2.5 px-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {activePlayersWithDiscipline.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#5A6270]">
                      Nenhum jogador com cartões ou sanções registadas nos jogos actuais para os filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  activePlayersWithDiscipline.map(({ player, summary }) => {
                    const club = getClub(player.clubId);
                    const comp = getCompetition(summary.competitionId);
                    const pendingSan =
                      summary.suspensionsPending[0] || summary.allSanctions[0];
                    return (
                      <tr key={player.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-2">
                            {club && (
                              <ClubCrest
                                clubId={club.id}
                                logoUrl={club.logoUrl}
                                shortName={club.shortName}
                                primaryColor={club.primaryColor}
                                secondaryColor={club.secondaryColor}
                                shieldStyle={club.shieldStyle}
                                size={22}
                              />
                            )}
                            <div>
                              <div className="font-bold text-[#111318]">
                                #{player.number} {player.name}
                              </div>
                              <div className="text-[10.5px] text-[#5A6270]">
                                {club?.name || player.clubId}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[#475569]">
                          {comp?.shortName || summary.competitionId || '—'} ·{' '}
                          <span className="tabular-nums font-semibold">{summary.season}</span>
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums">
                          <span className="font-bold">{summary.yellowCards}</span>
                          <span className="text-[10px] text-[#64748B] ml-1">
                            ({summary.activeCycleYellows}/{summary.yellowLimit})
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums font-semibold text-orange-700">
                          {summary.secondYellowExpulsions}
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums font-bold text-red-700">
                          {summary.directRedCards}
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums font-bold">
                          {summary.pendingGamesCount > 0 ? (
                            <span className="text-red-700">{summary.pendingGamesCount}</span>
                          ) : (
                            <span className="text-[#64748B]">0</span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {summary.isSuspended ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-red-100 text-red-800 border border-red-200 font-bold text-[10.5px]">
                              🟥 Suspenso
                            </span>
                          ) : summary.requiresValidationCount > 0 ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10.5px]">
                              ⏳ Pendente Validação
                            </span>
                          ) : summary.disciplineStatus === 'em_risco' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-orange-100 text-orange-800 border border-orange-200 font-bold text-[10.5px]">
                              🟠 Em risco
                            </span>
                          ) : summary.disciplineStatus === 'advertido' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-yellow-100 text-yellow-900 border border-yellow-300 font-bold text-[10.5px]">
                              🟨 Advertido
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[10.5px]">
                              🟢 Disponível
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canManageDisc && pendingSan && (
                              <button
                                type="button"
                                onClick={() => openValidateModal(pendingSan)}
                                className="px-2 py-1 rounded bg-[#111318] hover:bg-black text-white text-[10.5px] font-semibold cursor-pointer"
                              >
                                Validar
                              </button>
                            )}
                            {pendingSan && pendingSan.status !== 'anulada' && (
                              <button
                                type="button"
                                onClick={() => openAppealModal(pendingSan)}
                                className="px-2 py-1 rounded border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#334155] text-[10.5px] font-semibold cursor-pointer"
                              >
                                Recurso
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: SANÇÕES & VALIDAÇÃO */}
      {subTab === 'sancoes' && (
        <div className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5 text-xs">
              {(
                [
                  { id: 'pendentes_e_ativas', label: 'Pendentes & Activas' },
                  { id: 'pendente_validacao', label: 'Aguardam Validação' },
                  { id: 'em_cumprimento', label: 'Em Cumprimento' },
                  { id: 'cumpridas', label: 'Cumpridas' },
                  { id: 'todas', label: 'Todas' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSanctionFilter(f.id)}
                  className={`px-2.5 py-1 rounded border text-[11px] font-semibold cursor-pointer ${
                    sanctionFilter === f.id
                      ? 'bg-[#FF4B44] text-white border-[#FF4B44]'
                      : 'bg-white text-[#374151] border-[#D1D5DB] hover:bg-[#F8F9FA]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filtrar sanções..."
                className="w-full border border-[#D1D5DB] rounded pl-8 pr-3 py-1.5 text-xs bg-white"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-2.5 px-3 text-left">Jogador / Clube</th>
                  <th className="py-2.5 px-2 text-left">Origem & Motivo</th>
                  <th className="py-2.5 px-2 text-left">Competição</th>
                  <th className="py-2.5 px-2 text-center">Pena (Jogos)</th>
                  <th className="py-2.5 px-2 text-center">Cumpridos / Restam</th>
                  <th className="py-2.5 px-2 text-center">Bloqueio</th>
                  <th className="py-2.5 px-2 text-center">Estado</th>
                  <th className="py-2.5 px-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {filteredSanctions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-[#5A6270]">
                      Nenhuma sanção disciplinar encontrada para os filtros actuais.
                    </td>
                  </tr>
                ) : (
                  filteredSanctions.map((s) => {
                    const club = getClub(s.clubId);
                    const comp = getCompetition(s.competitionId);
                    return (
                      <tr key={s.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#111318]">{s.playerName}</div>
                          <div className="text-[10.5px] text-[#5A6270]">
                            {club?.shortName || s.clubId}
                            {s.triggerDate ? ` · ${s.triggerDate}` : ''}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 max-w-[260px]">
                          <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] mb-0.5">
                            {ORIGIN_LABELS[s.origin]}
                          </span>
                          <div className="text-[#334155] leading-snug">{s.reason}</div>
                          {s.validatedBy && (
                            <div className="text-[10px] text-emerald-700 mt-0.5">
                              Validada por {s.validatedBy}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-[#475569]">
                          {comp?.shortName || s.competitionId} · {s.season}
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums font-extrabold text-sm">
                          {s.matchesBanned}
                        </td>
                        <td className="py-2.5 px-2 text-center tabular-nums">
                          <span className="text-emerald-700 font-bold">{s.matchesServed}</span>
                          <span className="text-[#94A3B8] mx-1">/</span>
                          <span className={s.matchesRemaining > 0 ? 'text-red-700 font-bold' : 'text-[#64748B]'}>
                            {s.matchesRemaining}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {s.blockingActive ? (
                            <span className="px-2 py-0.5 rounded bg-red-600 text-white font-bold text-[10px]">
                              BLOQUEIO ACTIVO
                            </span>
                          ) : s.status === 'cumprida' ? (
                            <span className="text-[10.5px] text-emerald-700 font-semibold">
                              Libertado
                            </span>
                          ) : s.status === 'anulada' ? (
                            <span className="text-[10.5px] text-slate-500">Anulada</span>
                          ) : (
                            <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold">
                              Aguarda Activação
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10.5px] ${
                              s.status === 'pendente_validacao'
                                ? 'bg-amber-100 text-amber-900'
                                : s.status === 'em_cumprimento'
                                ? 'bg-red-100 text-red-800'
                                : s.status === 'cumprida'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {s.status === 'pendente_validacao'
                              ? 'Pendente Validação'
                              : s.status === 'em_cumprimento'
                              ? 'Em Cumprimento'
                              : s.status === 'cumprida'
                              ? 'Cumprida'
                              : 'Anulada'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {canManageDisc && (
                              <button
                                type="button"
                                onClick={() => openValidateModal(s)}
                                className="px-2.5 py-1 rounded bg-[#111318] hover:bg-black text-white text-[10.5px] font-semibold cursor-pointer"
                              >
                                {s.status === 'pendente_validacao' ? 'Confirmar Pena' : 'Ajustar'}
                              </button>
                            )}
                            {s.status !== 'anulada' && (
                              <button
                                type="button"
                                onClick={() => openAppealModal(s)}
                                className="px-2 py-1 rounded border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[10.5px] font-semibold cursor-pointer"
                              >
                                Recurso
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: REGULAMENTOS POR COMPETIÇÃO & ÉPOCA */}
      {subTab === 'regulamentos' && (
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#F1F3F5] pb-3">
            <div>
              <h2 className="font-display font-bold text-lg text-[#111318]">
                Configuração Disciplinar por Competição e Época
              </h2>
              <p className="text-xs text-[#5A6270]">
                Defina os limites oficiais de cartões amarelos, duração das suspensões e active o bloqueio automático nas convocatórias e equipas titulares.
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <select
                value={ruleCompId}
                onChange={(e) => {
                  const id = e.target.value;
                  setRuleCompId(id);
                  const c = scoped.competitions.find((x) => x.id === id);
                  if (c?.season) setRuleSeason(c.season);
                }}
                className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-semibold"
              >
                {scoped.competitions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={ruleSeason}
                onChange={(e) => setRuleSeason(e.target.value)}
                className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-semibold"
              >
                {availableSeasons.map((sz) => (
                  <option key={sz} value={sz}>
                    Época {sz}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {ruleSavedBanner && (
            <div className="rounded bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {ruleSavedBanner}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!canManageDisc) return;
              saveCompetitionDisciplineRules({
                ...ruleDraft,
                competitionId: ruleCompId,
                season: ruleSeason,
                id: `disc-rule-${ruleCompId}-${ruleSeason}`,
              });
              setRuleSavedBanner(
                `Regulamento guardado para ${getCompetition(ruleCompId)?.shortName || ruleCompId} (${ruleSeason}).`
              );
              window.setTimeout(() => setRuleSavedBanner(null), 3500);
            }}
            className="space-y-4 text-xs"
          >
            {/* Prominent Activation Toggle */}
            <div
              className={`rounded-md border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                ruleDraft.automaticBlockingActive
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-amber-50 border-amber-300'
              }`}
            >
              <div>
                <div className="font-bold text-sm text-[#111318] flex items-center gap-2">
                  {ruleDraft.automaticBlockingActive ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Lock className="w-4 h-4 text-amber-600" />
                  )}
                  <span>
                    Bloqueio Automático de Jogadores Suspensos:{' '}
                    {ruleDraft.automaticBlockingActive ? 'ACTIVO' : 'Desactivado (Aguarda Activação)'}
                  </span>
                </div>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  Quando activo, jogadores suspensos por acumulação, 2.º amarelo ou vermelho directo são bloqueados automaticamente na convocatória, onze inicial, suplentes e no painel Onze no Campo.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer shrink-0 bg-white px-3 py-2 rounded border border-[#CBD5E1] font-bold">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.automaticBlockingActive}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      automaticBlockingActive: e.target.checked,
                    })
                  }
                />
                <span>Activar Bloqueio Automático</span>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC]">
                <span className="font-bold text-[#111318] block mb-1">
                  Limite de Cartões Amarelos
                </span>
                <input
                  type="number"
                  min={1}
                  max={20}
                  disabled={!canManageDisc}
                  value={ruleDraft.yellowCardLimit}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      yellowCardLimit: Math.max(1, Number(e.target.value) || 3),
                    })
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-bold tabular-nums"
                />
                <span className="text-[10.5px] text-[#5A6270] block mt-1">
                  Ex.: 3 amarelos acumulados originam suspensão.
                </span>
              </label>

              <label className="block border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC]">
                <span className="font-bold text-[#111318] block mb-1">
                  Jogos de Suspensão (Acumulação)
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  disabled={!canManageDisc}
                  value={ruleDraft.yellowAccumulationBanMatches}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      yellowAccumulationBanMatches: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-bold tabular-nums"
                />
                <span className="text-[10.5px] text-[#5A6270] block mt-1">
                  Duração padrão da suspensão por série de amarelos.
                </span>
              </label>

              <label className="block border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC]">
                <span className="font-bold text-[#111318] block mb-1">
                  Suspensão por 2.º Amarelo (Jogos)
                </span>
                <input
                  type="number"
                  min={1}
                  max={10}
                  disabled={!canManageDisc}
                  value={ruleDraft.secondYellowBanMatches}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      secondYellowBanMatches: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-bold tabular-nums"
                />
                <span className="text-[10.5px] text-[#5A6270] block mt-1">
                  Nunca contabilizado como vermelho directo.
                </span>
              </label>

              <label className="block border border-[#E4E6EB] rounded p-3 bg-[#F8FAFC]">
                <span className="font-bold text-[#111318] block mb-1">
                  Mínimo Vermelho Directo (Jogos)
                </span>
                <input
                  type="number"
                  min={1}
                  max={24}
                  disabled={!canManageDisc}
                  value={ruleDraft.directRedDefaultMinBan}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      directRedDefaultMinBan: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white font-bold tabular-nums"
                />
                <span className="text-[10.5px] text-[#5A6270] block mt-1">
                  Duração final ajustável pelo administrador disciplinar.
                </span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="flex items-start gap-2.5 border border-[#E4E6EB] rounded p-3 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.requireValidationForYellowBan}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      requireValidationForYellowBan: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#111318] block">
                    Exigir validação disciplinar para suspensão por amarelos
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Cria sanção em estado pendente até confirmação oficial.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 border border-[#E4E6EB] rounded p-3 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.requireValidationForDirectRed}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      requireValidationForDirectRed: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#111318] block">
                    Exigir validação da duração em cartão vermelho directo
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Permite ao Conselho Disciplinar fixar 1, 2, 3+ jogos conforme gravidade.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 border border-[#E4E6EB] rounded p-3 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.secondYellowCountsTowardYellowAccumulation}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      secondYellowCountsTowardYellowAccumulation: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#111318] block">
                    2.º Amarelo conta para a acumulação geral de amarelos
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Desactive para evitar contagem dupla caso o regulamento absorva os amarelos na expulsão.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 border border-[#E4E6EB] rounded p-3 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.carryoverBetweenCompetitions}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      carryoverBetweenCompetitions: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#111318] block">
                    Transitar suspensões entre competições diferentes
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Por defeito cada competição mantém contabilidade disciplinar independente.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 border border-[#E4E6EB] rounded p-3 bg-white cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!canManageDisc}
                  checked={ruleDraft.carryoverBetweenSeasons}
                  onChange={(e) =>
                    setRuleDraft({
                      ...ruleDraft,
                      carryoverBetweenSeasons: e.target.checked,
                    })
                  }
                  className="mt-0.5"
                />
                <div>
                  <span className="font-bold text-[#111318] block">
                    Transitar sanções pendentes para a época seguinte
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Aplica cumprimento de penas não terminadas no arranque da nova época.
                  </span>
                </div>
              </label>

              <label className="block border border-[#E4E6EB] rounded p-3 bg-white">
                <span className="font-bold text-[#111318] block mb-1">Notas do Regulamento</span>
                <input
                  disabled={!canManageDisc}
                  value={ruleDraft.notes || ''}
                  onChange={(e) => setRuleDraft({ ...ruleDraft, notes: e.target.value })}
                  placeholder={`Ex.: Regulamento Oficial FMF ${CURRENT_SEASON}, Art.º 42...`}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5"
                />
              </label>
            </div>

            {canManageDisc && (
              <div className="flex justify-end pt-2">
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-[#FF4B44] hover:bg-[#e23d37] text-white font-bold cursor-pointer"
                >
                  Guardar Regulamento da Competição
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 4: RECURSOS & DECISÕES OFICIAIS */}
      {subTab === 'recursos' && (
        <div className="space-y-4">
          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-2.5 px-3 text-left">Jogador / Clube</th>
                  <th className="py-2.5 px-2 text-left">Competição</th>
                  <th className="py-2.5 px-2 text-left">Fundamentação do Recurso</th>
                  <th className="py-2.5 px-2 text-center">Decisão</th>
                  <th className="py-2.5 px-2 text-left">Nota / Autor</th>
                  <th className="py-2.5 px-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {scopedAppeals.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#5A6270]">
                      Nenhum recurso disciplinar submetido. Utilize o botão &ldquo;Recurso&rdquo; em qualquer sanção para registar um pedido de revisão.
                    </td>
                  </tr>
                ) : (
                  scopedAppeals.map((a) => {
                    const club = getClub(a.clubId);
                    const comp = getCompetition(a.competitionId);
                    return (
                      <tr key={a.id}>
                        <td className="py-2.5 px-3">
                          <div className="font-bold">{a.playerName}</div>
                          <div className="text-[10.5px] text-[#5A6270]">
                            {club?.shortName || a.clubId} · {a.submittedAt.slice(0, 10)}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-[#475569]">
                          {comp?.shortName || a.competitionId} · {a.season}
                        </td>
                        <td className="py-2.5 px-2 max-w-[280px] text-[#334155]">
                          {a.grounds}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          <span
                            className={`px-2 py-0.5 rounded font-bold text-[10.5px] uppercase ${
                              a.decision === 'pendente'
                                ? 'bg-amber-100 text-amber-900'
                                : a.decision === 'anulada'
                                ? 'bg-emerald-100 text-emerald-800'
                                : a.decision === 'reduzida'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {a.decision}
                            {a.decision === 'reduzida' &&
                            typeof a.adjustedMatchesBanned === 'number'
                              ? ` (${a.adjustedMatchesBanned}j)`
                              : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-[11px] text-[#475569]">
                          {a.decidedBy ? (
                            <>
                              <div className="font-semibold">{a.decidedBy}</div>
                              <div>{a.decisionNote || '—'}</div>
                            </>
                          ) : (
                            'Aguarda apreciação'
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {canManageDisc && (
                            <button
                              type="button"
                              onClick={() => {
                                setDecidingAppealId(a.id);
                                setAppealDecision(
                                  a.decision === 'pendente' ? 'reduzida' : a.decision
                                );
                                setAppealAdjustedGames(a.adjustedMatchesBanned ?? 1);
                                setAppealDecisionNote(a.decisionNote || '');
                              }}
                              className="px-2.5 py-1 rounded bg-[#111318] text-white text-[10.5px] font-semibold cursor-pointer"
                            >
                              Decidir
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 5: CORRECÇÃO DE CARTÕES, AUDITORIA & PROCESSOS */}
      {subTab === 'auditoria' && (
        <div className="space-y-6">
          {/* A. Card Occurrences with Correct / Annul */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-[#FF4B44]" />
                Cartões Registados nos Jogos ({allOccurrences.length})
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Procurar ocorrência..."
                  className="w-full border border-[#D1D5DB] rounded pl-8 pr-3 py-1.5 text-xs bg-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                    <th className="py-2.5 px-3 text-left">Data / Jogo</th>
                    <th className="py-2.5 px-2 text-center">Min</th>
                    <th className="py-2.5 px-2 text-left">Jogador / Clube</th>
                    <th className="py-2.5 px-2 text-left">Cartão</th>
                    <th className="py-2.5 px-2 text-left">Motivo / Registo</th>
                    <th className="py-2.5 px-3 text-right">Correcção</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {allOccurrences.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[#5A6270]">
                        Nenhum cartão registado nos jogos do âmbito seleccionado.
                      </td>
                    </tr>
                  ) : (
                    allOccurrences
                      .filter((o) => {
                        const q = searchQuery.trim().toLowerCase();
                        if (!q) return true;
                        const cName = getClub(o.clubId)?.shortName?.toLowerCase() || '';
                        return (
                          o.playerName.toLowerCase().includes(q) ||
                          cName.includes(q) ||
                          (o.reason || '').toLowerCase().includes(q)
                        );
                      })
                      .slice()
                      .reverse()
                      .map((occ) => {
                        const club = getClub(occ.clubId);
                        const opp = getClub(occ.opponentClubId);
                        return (
                          <tr
                            key={occ.eventId}
                            className={occ.annulled ? 'bg-slate-50/70 text-slate-400' : ''}
                          >
                            <td className="py-2 px-3">
                              <div className="font-semibold tabular-nums">{occ.date}</div>
                              <div className="text-[10.5px] text-[#5A6270]">
                                {club?.shortName || occ.clubId} vs {opp?.shortName || occ.opponentClubId}
                              </div>
                            </td>
                            <td className="py-2 px-2 text-center tabular-nums font-bold">
                              {occ.minute}&apos;
                            </td>
                            <td className="py-2 px-2 font-semibold">
                              {occ.playerName}{' '}
                              <span className="font-normal text-[#5A6270]">
                                ({club?.shortName || occ.clubId})
                              </span>
                            </td>
                            <td className="py-2 px-2">
                              <CardBadge type={occ.effectiveType} annulled={occ.annulled} />
                              {occ.annulled && (
                                <span className="ml-1.5 text-[10px] font-bold text-slate-500">
                                  ANULADO
                                </span>
                              )}
                            </td>
                            <td className="py-2 px-2 max-w-[240px]">
                              <div>{occ.annulled ? occ.annulledReason : occ.reason || '—'}</div>
                              {occ.recordedBy && (
                                <div className="text-[10px] text-[#64748B]">
                                  Reg.: {occ.recordedBy}
                                </div>
                              )}
                            </td>
                            <td className="py-2 px-3 text-right">
                              {canManageDisc && (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openCardEditModal(occ, 'corrigir')}
                                    className="px-2 py-1 rounded border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[10.5px] font-semibold text-[#111318] cursor-pointer"
                                  >
                                    Corrigir
                                  </button>
                                  {!occ.annulled && (
                                    <button
                                      type="button"
                                      onClick={() => openCardEditModal(occ, 'anular')}
                                      className="px-2 py-1 rounded border border-red-200 hover:bg-red-50 text-[10.5px] font-semibold text-red-700 cursor-pointer"
                                    >
                                      Anular
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* B. Chronological Audit Log */}
          <div className="space-y-2.5">
            <h2 className="font-display font-bold text-base flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0057C2]" />
              Registo de Auditoria Disciplinar ({scopedAuditLog.length})
            </h2>
            <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white max-h-72 overflow-y-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB] sticky top-0">
                    <th className="py-2 px-3 text-left">Data / Hora</th>
                    <th className="py-2 px-2 text-left">Acção</th>
                    <th className="py-2 px-2 text-left">Responsável</th>
                    <th className="py-2 px-3 text-left">Detalhes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {scopedAuditLog.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 text-center text-[#5A6270]">
                        Sem alterações registadas até ao momento.
                      </td>
                    </tr>
                  ) : (
                    scopedAuditLog.map((log) => (
                      <tr key={log.id}>
                        <td className="py-2 px-3 tabular-nums text-[#5A6270] whitespace-nowrap">
                          {log.at.slice(0, 16).replace('T', ' ')}
                        </td>
                        <td className="py-2 px-2">
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-800 font-bold text-[10px] uppercase">
                            {log.action.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span className="font-semibold">{log.actorName}</span>{' '}
                          <span className="text-[10.5px] text-[#5A6270]">({log.actorRole})</span>
                        </td>
                        <td className="py-2 px-3 text-[#334155]">{log.details}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* C. Legacy Manual Disciplinary Cases */}
          <div className="space-y-3 pt-2 border-t border-[#E4E6EB]">
            <div>
              <h2 className="font-display font-bold text-base">
                Processos Disciplinares Adicionais
              </h2>
              <p className="text-xs text-[#5A6270]">
                {t('admin.disciplineDesc')}
              </p>
            </div>

            {canManageDisc && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!legacyForm.playerName.trim() || !legacyForm.offense.trim() || !legacyForm.clubId) {
                    return;
                  }
                  saveDisciplinaryCase(legacyForm);
                  setLegacyForm({ ...legacyForm, playerName: '', offense: '' });
                }}
                className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs items-end"
              >
                <input
                  required
                  placeholder={t('common.player')}
                  value={legacyForm.playerName}
                  onChange={(e) => setLegacyForm({ ...legacyForm, playerName: e.target.value })}
                  className="border border-[#D1D5DB] rounded px-2.5 py-2"
                />
                <select
                  value={legacyForm.clubId}
                  onChange={(e) => setLegacyForm({ ...legacyForm, clubId: e.target.value })}
                  className="border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  {scoped.clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
                <select
                  value={legacyForm.competitionId}
                  onChange={(e) =>
                    setLegacyForm({ ...legacyForm, competitionId: e.target.value })
                  }
                  className="border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  {scoped.competitions.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortName}
                    </option>
                  ))}
                </select>
                <input
                  required
                  placeholder={t('admin.offense')}
                  value={legacyForm.offense}
                  onChange={(e) => setLegacyForm({ ...legacyForm, offense: e.target.value })}
                  className="border border-[#D1D5DB] rounded px-2.5 py-2"
                />
                <input
                  type="number"
                  min={0}
                  placeholder={t('admin.matchesBanned')}
                  value={legacyForm.matchesBanned}
                  onChange={(e) =>
                    setLegacyForm({ ...legacyForm, matchesBanned: Number(e.target.value) })
                  }
                  className="border border-[#D1D5DB] rounded px-2.5 py-2"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-[#FF4B44] text-white font-semibold rounded cursor-pointer"
                >
                  {t('admin.openCase')}
                </button>
              </form>
            )}

            <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                    <th className="py-2.5 px-3 text-left">
                      {t('common.player')} / {t('common.club')}
                    </th>
                    <th className="py-2.5 px-2 text-left">{t('nav.competitions')}</th>
                    <th className="py-2.5 px-2 text-left">{t('admin.offense')}</th>
                    <th className="py-2.5 px-2 text-center">{t('admin.matchesBanned')}</th>
                    <th className="py-2.5 px-2 text-right">{t('admin.fineMzn')}</th>
                    <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
                    <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F3F5]">
                  {scoped.discipline.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-[#5A6270]">
                        Nenhum processo disciplinar adicional registado nesta liga.
                      </td>
                    </tr>
                  ) : (
                    scoped.discipline.map((d) => (
                      <tr key={d.id}>
                        <td className="py-2.5 px-3 font-semibold">
                          {d.playerName}{' '}
                          <span className="text-[#5A6270] font-normal">
                            ({getClub(d.clubId)?.shortName})
                          </span>
                        </td>
                        <td className="py-2.5 px-2 text-[#5A6270]">
                          {getCompetition(d.competitionId)?.shortName}
                        </td>
                        <td className="py-2.5 px-2">{d.offense}</td>
                        <td className="py-2.5 px-2 text-center tabular-nums font-bold">
                          {d.matchesBanned}
                        </td>
                        <td className="py-2.5 px-2 text-right tabular-nums">
                          {d.fineMzn.toLocaleString('pt-PT')}
                        </td>
                        <td className="py-2.5 px-2 text-center">
                          {canManageDisc ? (
                            <select
                              value={d.status}
                              onChange={(e) =>
                                saveDisciplinaryCase({
                                  ...d,
                                  status: e.target.value as DisciplinaryCase['status'],
                                })
                              }
                              className="border border-[#D1D5DB] rounded px-1.5 py-1 bg-white text-[11px]"
                            >
                              <option value="aberto">{tStatus('aberto')}</option>
                              <option value="em_cumprimento">{tStatus('em_cumprimento')}</option>
                              <option value="concluido">{tStatus('concluido')}</option>
                            </select>
                          ) : (
                            <span className="font-semibold">{tStatus(d.status)}</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {canManageDisc && (
                            <button
                              type="button"
                              onClick={() => deleteDisciplinaryCase(d.id)}
                              className="text-red-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: VALIDATE / ADJUST SANCTION */}
      {validatingSanction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setValidatingSanction(null)}
        >
          <div
            className="bg-white rounded-md border border-[#E4E6EB] shadow-xl w-full max-w-md p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E6EB] pb-2">
              <h3 className="font-display font-bold text-base">
                Decisão Disciplinar — {validatingSanction.playerName}
              </h3>
              <button
                type="button"
                onClick={() => setValidatingSanction(null)}
                className="p-1 text-[#64748B] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#475569]">{validatingSanction.reason}</p>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="font-bold block mb-1">Duração (Jogos de Suspensão)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={valMatchesBanned}
                  onChange={(e) => setValMatchesBanned(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 tabular-nums font-bold"
                />
              </label>
              <label className="block">
                <span className="font-bold block mb-1">Estado</span>
                <select
                  value={valStatus}
                  onChange={(e) =>
                    setValStatus(
                      e.target.value as
                        | 'em_cumprimento'
                        | 'pendente_validacao'
                        | 'cumprida'
                        | 'anulada'
                    )
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  <option value="em_cumprimento">Em Cumprimento (Bloqueio Activo)</option>
                  <option value="pendente_validacao">Pendente de Validação</option>
                  <option value="cumprida">Cumprida</option>
                  <option value="anulada">Anulada</option>
                </select>
              </label>
            </div>
            <label className="block">
              <span className="font-bold block mb-1">Fundamentação / Nota Oficial</span>
              <textarea
                rows={2}
                value={valNote}
                onChange={(e) => setValNote(e.target.value)}
                placeholder="Ex.: Deliberação do Conselho de Disciplina..."
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setValidatingSanction(null)}
                className="px-3 py-1.5 rounded border border-[#D1D5DB] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  validateDisciplinarySanction(validatingSanction.id, {
                    matchesBanned: valMatchesBanned,
                    status: valStatus,
                    note: valNote.trim() || undefined,
                    seedFallback: {
                      playerId: validatingSanction.playerId,
                      playerName: validatingSanction.playerName,
                      clubId: validatingSanction.clubId,
                      competitionId: validatingSanction.competitionId,
                      season: validatingSanction.season,
                      origin: validatingSanction.origin,
                      triggerMatchId: validatingSanction.triggerMatchId,
                      triggerEventId: validatingSanction.triggerEventId,
                      triggerDate: validatingSanction.triggerDate,
                      triggerMinute: validatingSanction.triggerMinute,
                      reason: validatingSanction.reason,
                    },
                  });
                  setValidatingSanction(null);
                }}
                className="px-4 py-1.5 rounded bg-[#FF4B44] text-white font-bold cursor-pointer"
              >
                Confirmar Decisão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: SUBMIT APPEAL */}
      {appealTargetSanction && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setAppealTargetSanction(null)}
        >
          <div
            className="bg-white rounded-md border border-[#E4E6EB] shadow-xl w-full max-w-md p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E6EB] pb-2">
              <h3 className="font-display font-bold text-base">
                Registar Recurso — {appealTargetSanction.playerName}
              </h3>
              <button
                type="button"
                onClick={() => setAppealTargetSanction(null)}
                className="p-1 text-[#64748B] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#475569]">
              Sanção objecto de recurso: <strong>{appealTargetSanction.reason}</strong> (
              {appealTargetSanction.matchesBanned} jogo(s)).
            </p>
            <label className="block">
              <span className="font-bold block mb-1">Fundamentos do Recurso</span>
              <textarea
                rows={3}
                required
                value={appealGrounds}
                onChange={(e) => setAppealGrounds(e.target.value)}
                placeholder="Descreva os factos, provas vídeo ou alegação reglamentar..."
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAppealTargetSanction(null)}
                className="px-3 py-1.5 rounded border border-[#D1D5DB] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!appealGrounds.trim()}
                onClick={() => {
                  saveDisciplinaryAppeal({
                    sanctionId: appealTargetSanction.id,
                    playerId: appealTargetSanction.playerId,
                    playerName: appealTargetSanction.playerName,
                    clubId: appealTargetSanction.clubId,
                    competitionId: appealTargetSanction.competitionId,
                    season: appealTargetSanction.season,
                    grounds: appealGrounds.trim(),
                  });
                  setAppealTargetSanction(null);
                  setSubTab('recursos');
                }}
                className="px-4 py-1.5 rounded bg-[#111318] disabled:opacity-50 text-white font-bold cursor-pointer"
              >
                Submeter Recurso
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: DECIDE APPEAL */}
      {decidingAppealId && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setDecidingAppealId(null)}
        >
          <div
            className="bg-white rounded-md border border-[#E4E6EB] shadow-xl w-full max-w-md p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E6EB] pb-2">
              <h3 className="font-display font-bold text-base">Decidir Recurso Disciplinar</h3>
              <button
                type="button"
                onClick={() => setDecidingAppealId(null)}
                className="p-1 text-[#64748B] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block">
              <span className="font-bold block mb-1">Deliberação</span>
              <select
                value={appealDecision}
                onChange={(e) =>
                  setAppealDecision(e.target.value as 'mantida' | 'reduzida' | 'anulada')
                }
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white font-semibold"
              >
                <option value="mantida">Manter Sanção</option>
                <option value="reduzida">Reduzir Duração da Suspensão</option>
                <option value="anulada">Anular Sanção Integralmente</option>
              </select>
            </label>
            {appealDecision === 'reduzida' && (
              <label className="block">
                <span className="font-bold block mb-1">Nova Duração (Jogos)</span>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={appealAdjustedGames}
                  onChange={(e) =>
                    setAppealAdjustedGames(Math.max(0, Number(e.target.value) || 0))
                  }
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 tabular-nums font-bold"
                />
              </label>
            )}
            <label className="block">
              <span className="font-bold block mb-1">Acórdão / Nota</span>
              <textarea
                rows={2}
                value={appealDecisionNote}
                onChange={(e) => setAppealDecisionNote(e.target.value)}
                placeholder="Resumo da decisão oficial..."
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDecidingAppealId(null)}
                className="px-3 py-1.5 rounded border border-[#D1D5DB] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  decideDisciplinaryAppeal(decidingAppealId, {
                    decision: appealDecision,
                    adjustedMatchesBanned:
                      appealDecision === 'reduzida' ? appealAdjustedGames : undefined,
                    decisionNote: appealDecisionNote.trim() || undefined,
                  });
                  setDecidingAppealId(null);
                }}
                className="px-4 py-1.5 rounded bg-[#FF4B44] text-white font-bold cursor-pointer"
              >
                Registar Decisão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CORRECT OR ANNUL CARD */}
      {editingCard && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setEditingCard(null)}
        >
          <div
            className="bg-white rounded-md border border-[#E4E6EB] shadow-xl w-full max-w-md p-5 space-y-3 text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E4E6EB] pb-2">
              <h3 className="font-display font-bold text-base flex items-center gap-2">
                <Undo2 className="w-4 h-4 text-[#FF4B44]" />
                {editingCard.mode === 'anular' ? 'Anular Cartão Registado' : 'Corrigir Cartão Registado'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingCard(null)}
                className="p-1 text-[#64748B] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#475569]">
              Jogador: <strong>{editingCard.occ.playerName}</strong> ({editingCard.occ.date} ·{' '}
              {editingCard.occ.minute}&apos;)
            </p>
            {editingCard.mode === 'corrigir' && (
              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="font-bold block mb-1">Tipo de Cartão</span>
                  <select
                    value={cardNewType}
                    onChange={(e) => setCardNewType(e.target.value as MatchEventType)}
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="amarelo">🟨 Cartão Amarelo</option>
                    <option value="segundo_amarelo">🟨🟥 2.º Amarelo (Expulsão)</option>
                    <option value="vermelho">🟥 Vermelho Directo</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold block mb-1">Minuto</span>
                  <input
                    type="number"
                    min={1}
                    max={130}
                    value={cardNewMinute}
                    onChange={(e) => setCardNewMinute(Math.max(1, Number(e.target.value) || 1))}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 tabular-nums"
                  />
                </label>
                <label className="block col-span-2">
                  <span className="font-bold block mb-1">Motivo da Ocorrência</span>
                  <input
                    value={cardNewReason}
                    onChange={(e) => setCardNewReason(e.target.value)}
                    placeholder="Motivo regulamentar"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
              </div>
            )}
            <label className="block">
              <span className="font-bold block mb-1 text-red-700">
                Justificação Obrigatória de Auditoria
              </span>
              <textarea
                rows={2}
                required
                value={cardAuditReason}
                onChange={(e) => setCardAuditReason(e.target.value)}
                placeholder="Ex.: Erro de identificação na súmula do árbitro..."
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingCard(null)}
                className="px-3 py-1.5 rounded border border-[#D1D5DB] font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!cardAuditReason.trim()}
                onClick={() => {
                  correctOrAnnulMatchCard(
                    editingCard.occ.matchId,
                    editingCard.occ.eventId,
                    editingCard.mode === 'anular'
                      ? {
                          action: 'anular',
                          auditReason: cardAuditReason.trim(),
                        }
                      : {
                          action: 'corrigir',
                          newType: cardNewType,
                          newMinute: cardNewMinute,
                          newReason: cardNewReason.trim() || undefined,
                          auditReason: cardAuditReason.trim(),
                        }
                  );
                  setEditingCard(null);
                }}
                className={`px-4 py-1.5 rounded disabled:opacity-50 text-white font-bold cursor-pointer ${
                  editingCard.mode === 'anular' ? 'bg-red-600' : 'bg-[#111318]'
                }`}
              >
                {editingCard.mode === 'anular' ? 'Confirmar Anulação' : 'Guardar Correcção'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
