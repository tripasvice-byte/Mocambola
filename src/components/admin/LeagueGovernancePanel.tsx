import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Construction,
  Eye,
  EyeOff,
  History,
  ShieldCheck,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { LeagueLevel, LeagueVisibilityStatus } from '../../types';
import {
  computeSeasonMovementProposals,
  getLeagueVisibilityStatus,
} from '../../utils/competitionEngine';
import { CURRENT_SEASON, CURRENT_SEASON_START_YEAR, getCurrentSeason } from '../../utils/football';

const LEAGUE_CONTROL_ITEMS: {
  id: LeagueLevel | 'africano';
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'nacional',
    title: 'Moçambola / Nacional',
    subtitle: 'Campeonato Nacional principal e competições regionais de apuramento.',
  },
  {
    id: 'provincial',
    title: 'Campeonatos Provinciais',
    subtitle: 'Competições organizadas por cada província de Moçambique.',
  },
  {
    id: 'distrital',
    title: 'Campeonatos Distritais',
    subtitle: 'Competições de base organizadas ao nível de cada distrito.',
  },
  {
    id: 'escolar',
    title: 'Jogos Escolares',
    subtitle: 'Competições independentes exclusivas para equipas escolares.',
  },
  {
    id: 'africano',
    title: 'Competições Africanas (CAF)',
    subtitle: 'Competições internacionais de clubes independentes do quadro interno.',
  },
];

const VISIBILITY_OPTIONS: {
  value: LeagueVisibilityStatus;
  label: string;
  activeClass: string;
  icon: React.ReactNode;
}[] = [
  {
    value: 'ativa',
    label: 'Activar',
    activeClass: 'bg-[#0B6633] text-white border-[#0B6633]',
    icon: <Eye className="w-3.5 h-3.5" />,
  },
  {
    value: 'desativada',
    label: 'Desactivar',
    activeClass: 'bg-red-700 text-white border-red-700',
    icon: <EyeOff className="w-3.5 h-3.5" />,
  },
  {
    value: 'em_desenvolvimento',
    label: 'Em desenvolvimento',
    activeClass: 'bg-amber-600 text-white border-amber-600',
    icon: <Construction className="w-3.5 h-3.5" />,
  },
  {
    value: 'arquivada',
    label: 'Arquivar',
    activeClass: 'bg-slate-700 text-white border-slate-700',
    icon: <Archive className="w-3.5 h-3.5" />,
  },
];

function statusBadge(status: LeagueVisibilityStatus) {
  switch (status) {
    case 'ativa':
      return { label: 'Activa', cls: 'bg-emerald-50 text-emerald-800 border-emerald-200' };
    case 'desativada':
      return { label: 'Desactivada', cls: 'bg-red-50 text-red-800 border-red-200' };
    case 'em_desenvolvimento':
      return { label: 'Em desenvolvimento', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
    case 'arquivada':
      return { label: 'Arquivada', cls: 'bg-slate-100 text-slate-700 border-slate-300' };
  }
}

export const LeagueGovernancePanel: React.FC<{
  mode: 'visibility' | 'movements';
}> = ({ mode }) => {
  const { state, setLeagueLevelVisibility, executeValidatedMovements, homologateCompetition } =
    useMocambola();

  const availableSeasons = useMemo(() => {
    const s = new Set<string>(state.competitions.map((c) => c.season).filter(Boolean));
    if (s.size === 0) s.add(String(state.activeSeasonYear ?? new Date().getFullYear()));
    return Array.from(s).sort();
  }, [state.competitions, state.activeSeasonYear]);

  const [closingSeason, setClosingSeason] = useState<string>(
    availableSeasons[availableSeasons.length - 1] || CURRENT_SEASON
  );
  const [nextSeason, setNextSeason] = useState<string>(() => {
    const latest = availableSeasons[availableSeasons.length - 1] || CURRENT_SEASON;
    const slashMatch = latest.match(/^(\d{2})\/(\d{2})$/);
    if (slashMatch) {
      const startYr = 2000 + parseInt(slashMatch[1], 10);
      return getCurrentSeason(startYr + 1);
    }
    const yr = parseInt(latest.slice(0, 4), 10);
    return Number.isFinite(yr) ? getCurrentSeason(yr + 1) : getCurrentSeason(CURRENT_SEASON_START_YEAR + 1);
  });

  const mocambolaClosing = useMemo(
    () =>
      state.competitions.find(
        (c) => c.category === 'nacional' && c.season === closingSeason && !c.archived
      ) || state.competitions.find((c) => c.category === 'nacional' && !c.archived),
    [state.competitions, closingSeason]
  );

  const [relegationSlots, setRelegationSlots] = useState<number>(
    mocambolaClosing?.relegationSlots ?? 3
  );
  const [promotionSlots, setPromotionSlots] = useState<number>(
    mocambolaClosing?.relegationSlots ?? 3
  );
  const [rejectedIds, setRejectedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const summary = useMemo(
    () =>
      computeSeasonMovementProposals(
        state,
        closingSeason,
        nextSeason,
        promotionSlots,
        relegationSlots
      ),
    [state, closingSeason, nextSeason, promotionSlots, relegationSlots]
  );

  const selectedApproved = useMemo(
    () =>
      summary.proposals.filter(
        (p) => p.status !== 'bloqueada' && !rejectedIds[p.id]
      ),
    [summary.proposals, rejectedIds]
  );

  const handleToggleProposal = (id: string) => {
    setRejectedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleExecute = () => {
    setFeedback(null);
    if (selectedApproved.length === 0) {
      setFeedback({
        type: 'err',
        text: 'Nenhuma proposta desbloqueada está seleccionada para execução.',
      });
      return;
    }
    const res = executeValidatedMovements(selectedApproved, nextSeason);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `${res.executedCount} movimentação(ões) executada(s) para a época ${nextSeason} com preservação integral dos dados e histórico dos clubes.`,
      });
      setRejectedIds({});
    } else {
      setFeedback({
        type: 'err',
        text: res.errors.join(' · ') || 'Não foi possível executar as movimentações seleccionadas.',
      });
    }
  };

  if (mode === 'visibility') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-[#CBD5E1] rounded-md p-4 text-xs space-y-1">
          <h2 className="font-display font-extrabold text-base text-[#0F172A]">
            Gestão de Ligas e Competições — Controlo de Estado e Visibilidade Pública
          </h2>
          <p className="text-[#475569] leading-relaxed">
            Quando uma liga é marcada como <strong>Desactivada</strong> ou{' '}
            <strong>Em desenvolvimento</strong>, continua visível no menu principal mas o acesso
            público (incluindo endereços directos) é bloqueado pelo ecrã oficial de manutenção.
            Quando é <strong>Arquivada</strong>, deixa de aceitar novas inscrições mantendo o
            histórico disponível.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {LEAGUE_CONTROL_ITEMS.map((item) => {
            const current = getLeagueVisibilityStatus(item.id, state);
            const badge = statusBadge(current);
            const count = state.competitions.filter((c) => {
              if (item.id === 'africano') return c.category === 'africano';
              if (item.id === 'nacional')
                return (
                  c.leagueScope === 'nacional' ||
                  c.category === 'nacional' ||
                  c.category === 'regional' ||
                  c.category === 'ii_divisao'
                );
              return c.leagueScope === item.id || c.category === item.id;
            }).length;

            return (
              <div
                key={item.id}
                className="bg-white border border-[#CBD5E1] rounded-md p-4 flex flex-col justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display font-bold text-sm text-[#0F172A]">
                        {item.title}
                      </h3>
                      <p className="text-[11px] text-[#64748B]">{item.subtitle}</p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#475569] pt-1">
                    Competições associadas: <strong className="tabular-nums">{count}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 pt-2 border-t border-[#F1F5F9]">
                  {VISIBILITY_OPTIONS.map((opt) => {
                    const isActive = current === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setLeagueLevelVisibility(item.id, opt.value)}
                        className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded border text-[11px] font-semibold transition-colors cursor-pointer ${
                          isActive
                            ? opt.activeClass
                            : 'bg-white border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        {opt.icon}
                        <span className="truncate">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h2 className="font-display font-extrabold text-base text-[#0F172A]">
              Promoções, Despromoções e Progressão por Época
            </h2>
            <p className="text-[#475569] mt-0.5">
              As propostas respeitam a província/distrito de origem de cada clube, preservam todos
              os dados históricos e nunca eliminam equipas do sistema.
            </p>
          </div>
          {mocambolaClosing && !mocambolaClosing.homologated && (
            <button
              type="button"
              onClick={() => homologateCompetition(mocambolaClosing.id, true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#022C16] hover:bg-[#0B6633] text-white font-semibold cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-[#F5C518]" />
              Homologar {mocambolaClosing.shortName} ({mocambolaClosing.season})
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 pt-2 border-t border-[#E2E8F0]">
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">Época a encerrar</span>
            <select
              value={closingSeason}
              onChange={(e) => {
                const val = e.target.value;
                setClosingSeason(val);
                const yr = parseInt(val.slice(0, 4), 10);
                if (Number.isFinite(yr)) setNextSeason(String(yr + 1));
              }}
              className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
            >
              {availableSeasons.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">Nova época de destino</span>
            <input
              value={nextSeason}
              onChange={(e) => setNextSeason(e.target.value)}
              className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white tabular-nums"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">
              Vagas de despromoção (Moçambola)
            </span>
            <input
              type="number"
              min={0}
              max={8}
              value={relegationSlots}
              onChange={(e) => setRelegationSlots(Math.max(0, Number(e.target.value) || 0))}
              className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white tabular-nums"
            />
          </label>
          <label className="block">
            <span className="font-semibold text-[#334155] block mb-1">
              Vagas de promoção (Regionais)
            </span>
            <input
              type="number"
              min={0}
              max={8}
              value={promotionSlots}
              onChange={(e) => setPromotionSlots(Math.max(0, Number(e.target.value) || 0))}
              className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white tabular-nums"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8FAFC]">
            <p className="text-[11px] text-[#64748B]">Despromoções Moçambola</p>
            <p className="font-display font-extrabold text-xl text-red-700 tabular-nums">
              {summary.relegatedFromMocambolaCount}
            </p>
          </div>
          <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8FAFC]">
            <p className="text-[11px] text-[#64748B]">Promoções Regionais → Moçambola</p>
            <p className="font-display font-extrabold text-xl text-[#0B6633] tabular-nums">
              {summary.promotedToMocambolaCount}
            </p>
          </div>
          <div className="p-3 rounded border border-[#E2E8F0] bg-[#F8FAFC]">
            <p className="text-[11px] text-[#64748B]">Total de Propostas</p>
            <p className="font-display font-extrabold text-xl text-[#0F172A] tabular-nums">
              {summary.proposals.length}
            </p>
          </div>
          <div
            className={`p-3 rounded border ${
              summary.consistent
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-300 bg-amber-50 text-amber-950'
            }`}
          >
            <p className="text-[11px] opacity-80">Equilíbrio de Vagas</p>
            <p className="font-display font-extrabold text-sm mt-1">
              {summary.consistent ? 'Consistente ✓' : 'Atenção: Desequilíbrio'}
            </p>
          </div>
        </div>

        {summary.warnings.length > 0 && (
          <div className="space-y-1.5">
            {summary.warnings.map((w, i) => (
              <div
                key={i}
                className="flex items-start gap-2 p-2.5 rounded bg-amber-50 border border-amber-300 text-amber-950 font-medium"
              >
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>{w}</span>
              </div>
            ))}
          </div>
        )}

        {feedback && (
          <div
            className={`flex items-start gap-2 p-3 rounded border font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </div>

      {/* Proposals table */}
      <div className="bg-white border border-[#CBD5E1] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC]">
          <span className="font-display font-bold text-sm text-[#0F172A]">
            Propostas Automáticas para Validação Administrativa ({summary.proposals.length})
          </span>
          <button
            type="button"
            onClick={handleExecute}
            disabled={selectedApproved.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#0B6633] hover:bg-[#085228] disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Validar e Executar Movimentações Aprovadas ({selectedApproved.length})
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F1F5F9] text-[#475569] border-b border-[#E2E8F0]">
                <th className="py-2.5 px-3 text-center w-10">Aprov.</th>
                <th className="py-2.5 px-3 text-left">Tipo</th>
                <th className="py-2.5 px-3 text-left">Clube / Província</th>
                <th className="py-2.5 px-2 text-center">Class.</th>
                <th className="py-2.5 px-3 text-left">Origem → Destino ({nextSeason})</th>
                <th className="py-2.5 px-3 text-left">Validação / Avisos</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {summary.proposals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#64748B]">
                    Nenhuma proposta de promoção ou despromoção encontrada para a época{' '}
                    {closingSeason}.
                  </td>
                </tr>
              ) : (
                summary.proposals.map((p) => {
                  const blocked = p.status === 'bloqueada';
                  const checked = !blocked && !rejectedIds[p.id];
                  return (
                    <tr
                      key={p.id}
                      className={blocked ? 'bg-red-50/40' : 'hover:bg-[#F8FAFC]'}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          disabled={blocked}
                          checked={checked}
                          onChange={() => handleToggleProposal(p.id)}
                          className="accent-[#0B6633]"
                        />
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {p.type === 'promocao' ? (
                          <span className="inline-flex items-center gap-1 font-bold text-[#0B6633]">
                            <ArrowUpRight className="w-3.5 h-3.5" /> Promoção
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <ArrowDownRight className="w-3.5 h-3.5" /> Despromoção
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <p className="font-bold text-[#0F172A]">{p.clubName}</p>
                        <p className="text-[11px] text-[#64748B]">
                          {p.province}
                          {p.district ? ` · ${p.district}` : ''}
                        </p>
                      </td>
                      <td className="py-2.5 px-2 text-center tabular-nums">
                        <strong>{p.position ? `${p.position}.º` : '—'}</strong>
                        {typeof p.points === 'number' && (
                          <span className="block text-[10px] text-[#64748B]">
                            {p.points} pts
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-[#475569]">{p.fromCompetitionName}</span>
                          <ArrowRight className="w-3 h-3 text-[#64748B] shrink-0" />
                          <span className="font-bold text-[#0F172A]">{p.toCompetitionName}</span>
                        </div>
                        {p.toCompetitionWillBeCreated && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[10px] font-semibold">
                            Será criada automaticamente
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        {blocked ? (
                          <ul className="space-y-0.5 text-[11px] text-red-800 font-medium">
                            {p.blockingReasons.map((r, idx) => (
                              <li key={idx}>• {r}</li>
                            ))}
                          </ul>
                        ) : p.warnings && p.warnings.length > 0 ? (
                          <span className="text-[11px] text-amber-800 font-medium">
                            {p.warnings.join(' · ')}
                          </span>
                        ) : (
                          <span className="text-[11px] text-emerald-700 font-semibold">
                            Pronta para validação
                          </span>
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

      {/* Executed movement log */}
      {(state.movementLog || []).length > 0 && (
        <div className="bg-white border border-[#CBD5E1] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2">
            <History className="w-4 h-4 text-[#0B6633]" />
            <h3 className="font-display font-bold text-sm text-[#0F172A]">
              Histórico de Movimentações Executadas ({state.movementLog?.length || 0})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#475569] border-b border-[#E2E8F0]">
                  <th className="py-2 px-3 text-left">Data</th>
                  <th className="py-2 px-3 text-left">Época</th>
                  <th className="py-2 px-3 text-left">Clube</th>
                  <th className="py-2 px-3 text-left">Tipo</th>
                  <th className="py-2 px-3 text-left">Origem → Destino</th>
                  <th className="py-2 px-3 text-left">Validado por</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {[...(state.movementLog || [])].reverse().map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2 px-3 tabular-nums text-[#64748B]">
                      {rec.decidedAt.slice(0, 10)}
                    </td>
                    <td className="py-2 px-3 tabular-nums font-semibold">
                      {rec.season} → {rec.nextSeason}
                    </td>
                    <td className="py-2 px-3 font-bold text-[#0F172A]">{rec.clubName || rec.clubId || '—'}</td>
                    <td className="py-2 px-3 font-semibold">
                      {rec.type === 'promocao' ? (
                        <span className="text-[#0B6633]">Promoção</span>
                      ) : (
                        <span className="text-red-700">Despromoção</span>
                      )}
                    </td>
                    <td className="py-2 px-3">
                      {rec.fromCompetitionName} → <strong>{rec.toCompetitionName}</strong>
                    </td>
                    <td className="py-2 px-3 text-[#475569]">{rec.decidedBy}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
