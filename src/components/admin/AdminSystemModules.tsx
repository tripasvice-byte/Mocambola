import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Download,
  Edit3,
  KeyRound,
  Lock,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId, LeagueLevel, OrganizingEntity, UserAccount, UserRole } from '../../types';
import {
  ALL_ADMIN_MODULES,
  ALL_ROLES,
  canAccessModule,
  computeGroupedStandings,
  CORE_WORKSPACE_ROLES,
  DEFAULT_TIEBREAKERS,
  downloadCsv,
  evaluatePromotionCandidates,
  getEffectivePermissions,
  getLeagueMeta,
  getRoleDefaultPermissions,
  getUserAllowedLeagues,
  LEAGUE_LEVELS,
  MOZAMBIQUE_DISTRICTS,
  PLATFORM_OWNER_MODULES,
  PROVINCES,
  TIEBREAKER_LABELS,
} from '../../utils/football';
import { CoreRolesResponsibilitiesTable } from './RoleWorkspaces';

/* 14. CLASSIFICAÇÕES (ADMIN) */
export const StandingsAdminModule: React.FC = () => {
  const {
    state,
    activeUser,
    getClub,
    homologateCompetition,
    recordPromotionDecision,
    t,
  } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [compId, setCompId] = useState(scoped.competitions[0]?.id || '');
  const [integratedMsg, setIntegratedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!scoped.competitions.some((c) => c.id === compId)) {
      setCompId(scoped.competitions[0]?.id || '');
      setIntegratedMsg(null);
    }
  }, [scoped.scope, scoped.competitions, compId]);

  const comp = scoped.competitions.find((c) => c.id === compId);
  const groupedTables = useMemo(
    () => (comp ? computeGroupedStandings(comp, scoped.matches, scoped.clubs) : []),
    [comp, scoped.matches, scoped.clubs]
  );
  const allRows = useMemo(
    () => groupedTables.flatMap((g) => g.rows),
    [groupedTables]
  );
  const promotionCandidates = useMemo(
    () =>
      comp
        ? evaluatePromotionCandidates({
            competition: comp,
            matches: scoped.matches,
            clubs: state.clubs,
            discipline: state.discipline,
            allCompetitions: state.competitions,
          })
        : [],
    [comp, scoped.matches, state.clubs, state.discipline, state.competitions]
  );

  const canHomologate =
    activeUser.role === 'Administrador Global' ||
    activeUser.role === 'Administrador da Entidade Organizadora' ||
    activeUser.role === 'Gestor de Competição';

  const exportTable = () => {
    if (!comp) return;
    downloadCsv(
      `classificacao-${comp.shortName.toLowerCase().replace(/\s+/g, '-')}.csv`,
      ['Grupo', t('standings.pos'), t('standings.club'), t('standings.played'), t('standings.won'), t('standings.drawn'), t('standings.lost'), t('standings.gf'), t('standings.ga'), t('standings.gd'), t('standings.pts')],
      allRows.map((r) => [r.groupName || 'Geral', r.position, r.clubName, r.played, r.won, r.drawn, r.lost, r.goalsFor, r.goalsAgainst, r.goalDiff, r.points])
    );
  };

  const handleProcessRelegation = () => {
    if (!comp || comp.relegationSlots <= 0) return;
    const relegatedRows = allRows.slice(-comp.relegationSlots);
    const names = relegatedRows.map((r) => {
      const c = getClub(r.clubId);
      return `${r.clubName} (${c?.province || t('common.province')})`;
    }).join(', ');
    setIntegratedMsg(`${t('admin.relegationBadge')} (${comp.relegationTarget || 'Escalão inferior'}): ${names}`);
  };

  const activeCriteria =
    comp?.tiebreakers && comp.tiebreakers.length > 0 ? comp.tiebreakers : DEFAULT_TIEBREAKERS;

  const zonePill = (z?: 'campeao' | 'qualificado' | 'manutencao' | 'despromocao') => {
    if (z === 'campeao') return 'bg-emerald-100 text-emerald-800 border-emerald-300';
    if (z === 'qualificado') return 'bg-sky-100 text-sky-800 border-sky-300';
    if (z === 'despromocao') return 'bg-red-100 text-red-800 border-red-300';
    return 'bg-amber-50 text-amber-800 border-amber-200';
  };
  const zoneText = (z?: 'campeao' | 'qualificado' | 'manutencao' | 'despromocao') => {
    if (z === 'campeao') return '🟢 Campeão';
    if (z === 'qualificado') return '🔵 Qualificado';
    if (z === 'despromocao') return '🔴 Despromoção';
    return '🟡 Manutenção';
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">{t('admin.standingsTitle')}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('admin.standingsDesc')}</p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={compId} onChange={(e) => { setCompId(e.target.value); setIntegratedMsg(null); }} className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white">
            {scoped.competitions.length === 0 && <option value="">Sem competições nesta liga</option>}
            {scoped.competitions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.season}){c.archived ? ' — Arquivo · Consulta' : ''}
              </option>
            ))}
          </select>
          <button onClick={exportTable} className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#111318] text-white text-xs font-semibold rounded cursor-pointer">
            <Download className="w-3.5 h-3.5" /> {t('admin.exportCsv')}
          </button>
        </div>
      </div>

      {comp && (
        <div className={`border rounded p-3.5 text-xs flex flex-wrap items-center justify-between gap-3 ${comp.homologated ? 'bg-emerald-50 border-emerald-300 text-emerald-950' : 'bg-amber-50 border-amber-300 text-amber-950'}`}>
          <div className="space-y-0.5">
            <p className="font-bold flex items-center gap-1.5">
              <ShieldCheck className={`w-4 h-4 ${comp.homologated ? 'text-emerald-700' : 'text-amber-700'}`} />
              {comp.homologated
                ? `Classificação Oficial Homologada (${comp.homologatedBy || 'Organização'} · ${comp.homologatedAt ? new Date(comp.homologatedAt).toLocaleDateString('pt-MZ') : ''})`
                : 'Classificação Desportiva Provisória (aguarda homologação oficial final)'}
            </p>
            <p className="text-[11px] opacity-90">
              Desempate ativo: {activeCriteria.map((c, i) => `${i + 1}.º ${TIEBREAKER_LABELS[c]}`).join(' → ')}
            </p>
          </div>
          {canHomologate && (
            <button
              type="button"
              onClick={() => homologateCompetition(comp.id, !comp.homologated)}
              className={`px-3.5 py-1.5 rounded font-bold text-white cursor-pointer text-[11px] ${
                comp.homologated ? 'bg-slate-700 hover:bg-slate-800' : 'bg-emerald-700 hover:bg-emerald-800'
              }`}
            >
              {comp.homologated ? 'Reverter para Provisória' : 'Homologar Classificação Oficial'}
            </button>
          )}
        </div>
      )}

      {comp?.archived && (
        <div className="bg-slate-50 border border-slate-300 rounded p-3 text-xs text-slate-700 font-semibold">
          {t('archive.label')} ({comp.season}) — {t('archive.readonly')}
        </div>
      )}

      {/* Regional / Single Group Tables */}
      {groupedTables.map((grpBlock) => (
        <div key={grpBlock.group.id} className="space-y-2">
          {groupedTables.length > 1 && (
            <div className="flex items-center justify-between px-1">
              <h2 className="font-display font-bold text-base text-[#111318]">{grpBlock.group.name}</h2>
              <span className="text-[11px] text-[#5A6270] font-semibold">
                {grpBlock.rows.length} equipas
              </span>
            </div>
          )}
          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-xs tabular-nums">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-2.5 px-3 text-left">#</th>
                  <th className="py-2.5 px-2 text-left">{t('standings.club')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.played')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.won')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.drawn')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.lost')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.gf')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.ga')}</th>
                  <th className="py-2.5 px-2 text-center">{t('standings.gd')}</th>
                  <th className="py-2.5 px-3 text-right">{t('standings.pts')}</th>
                  <th className="py-2.5 px-3 text-right">Situação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {grpBlock.rows.map((r) => {
                  const isRel = r.zoneStatus === 'despromocao';
                  const club = getClub(r.clubId);
                  return (
                    <tr key={r.clubId} className={isRel ? 'bg-red-50/50' : ''}>
                      <td className="py-2 px-3 font-bold">
                        <span className={isRel ? 'text-red-600' : 'text-[#111318]'}>{r.position}</span>
                      </td>
                      <td className="py-2 px-2 font-semibold">
                        <span>{r.clubName}</span>
                        {club?.province && (
                          <span className="ml-1.5 text-[10px] text-[#5A6270] font-normal">
                            ({club.district ? `${club.district}, ` : ''}{club.province})
                          </span>
                        )}
                        {(r.adminLosses ?? 0) > 0 && (
                          <span className="ml-2 text-[10px] bg-red-100 text-red-800 px-1.5 py-0.5 rounded font-bold">
                            {r.adminLosses}× Derrota Adm.
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-2 text-center">{r.played}</td>
                      <td className="py-2 px-2 text-center">{r.won}</td>
                      <td className="py-2 px-2 text-center">{r.drawn}</td>
                      <td className="py-2 px-2 text-center">{r.lost}</td>
                      <td className="py-2 px-2 text-center">{r.goalsFor}</td>
                      <td className="py-2 px-2 text-center">{r.goalsAgainst}</td>
                      <td className="py-2 px-2 text-center">{r.goalDiff > 0 ? `+${r.goalDiff}` : r.goalDiff}</td>
                      <td className="py-2 px-3 text-right font-extrabold">{r.points}</td>
                      <td className="py-2 px-3 text-right">
                        <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold ${zonePill(r.zoneStatus)}`}>
                          {zoneText(r.zoneStatus)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}

      {/* Non-automatic Promotion & Eligibility Verification */}
      {comp && promotionCandidates.length > 0 && (
        <div className="bg-white border border-[#E4E6EB] rounded p-4 text-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-sm text-[#111318]">
                Verificação Regulamentar de Promoções / Qualificações (Não Automática)
              </h2>
              <p className="text-[11px] text-[#5A6270]">
                Subida ao destino ({promotionCandidates[0]?.targetTierLabel}) exige homologação oficial, licenciamento, elegibilidade e situação disciplinar regularizada.
              </p>
            </div>
          </div>
          <div className="divide-y divide-[#F1F3F5] border border-[#E4E6EB] rounded">
            {promotionCandidates.map((cand) => (
              <div key={`${cand.groupName || 'g'}-${cand.clubId}`} className="p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="font-bold text-[#111318]">
                    {cand.position}.º {cand.clubName} {cand.groupName ? `(${cand.groupName})` : ''} · {cand.points} pts
                  </p>
                  <div className="flex flex-wrap gap-1.5 text-[10px] font-semibold">
                    <span className={`px-1.5 py-0.5 rounded ${cand.homologated ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                      {cand.homologated ? '✓ Homologada' : '✗ Sem homologação'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded ${cand.licensingApproved ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      {cand.licensingApproved ? '✓ Licenciamento OK' : '✗ Licenciamento pendente'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded ${cand.clubEligible ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      {cand.clubEligible ? '✓ Clube elegível' : '✗ Não elegível'}
                    </span>
                    <span className={`px-1.5 py-0.5 rounded ${cand.disciplinaryClear ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'}`}>
                      {cand.disciplinaryClear ? '✓ Disciplinar limpo' : '✗ Sanção pendente'}
                    </span>
                    {cand.alreadyPromoted && (
                      <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                        ✓ Vaga já registada
                      </span>
                    )}
                  </div>
                </div>
                {canHomologate && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!cand.eligible}
                      onClick={() =>
                        recordPromotionDecision(comp.id, {
                          clubId: cand.clubId,
                          position: cand.position,
                          points: cand.points,
                          groupName: cand.groupName,
                          targetTierLabel: cand.targetTierLabel,
                          licensingApproved: cand.licensingApproved,
                          clubEligible: cand.clubEligible,
                          disciplinaryClear: cand.disciplinaryClear,
                          homologated: cand.homologated,
                          eligible: cand.eligible,
                          approved: true,
                          decisionNote: 'Todos os requisitos regulamentares verificados',
                        })
                      }
                      className="px-3 py-1.5 rounded bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold cursor-pointer text-[11px]"
                    >
                      Confirmar Subida
                    </button>
                    {cand.existingDecision?.approved && (
                      <button
                        type="button"
                        onClick={() =>
                          recordPromotionDecision(comp.id, {
                            clubId: cand.clubId,
                            position: cand.position,
                            points: cand.points,
                            groupName: cand.groupName,
                            targetTierLabel: cand.targetTierLabel,
                            licensingApproved: cand.licensingApproved,
                            clubEligible: cand.clubEligible,
                            disciplinaryClear: cand.disciplinaryClear,
                            homologated: cand.homologated,
                            eligible: cand.eligible,
                            approved: false,
                            decisionNote: 'Decisão administrativa de retenção/revisão',
                          })
                        }
                        className="px-2.5 py-1.5 rounded border border-red-300 text-red-700 font-semibold text-[11px] cursor-pointer"
                      >
                        Anular Registo
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {comp && comp.relegationSlots > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded p-4 text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-amber-900">{t('admin.relegationRuleTitle')}</span>
            <button
              onClick={handleProcessRelegation}
              className="bg-amber-700 hover:bg-amber-800 text-white px-3 py-1.5 rounded font-semibold text-[11px] cursor-pointer"
            >
              {t('admin.relegationActionBtn')}
            </button>
          </div>
          <p className="text-amber-800">
            {comp.relegationSlots} vaga(s) de despromoção · {comp.name} → {comp.relegationTarget || 'Escalão imediatamente inferior'} (sujeito a homologação oficial)
          </p>
          {integratedMsg && (
            <div className="p-2 bg-emerald-100 text-emerald-900 rounded font-semibold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-700" /> {integratedMsg}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

/* 15. ESTATÍSTICAS (ADMIN) */
export const StatsAdminModule: React.FC = () => {
  const { state, getClub, t } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [selectedSeason, setSelectedSeason] = useState<'current' | string>('current');
  const archives = state.playerSeasonArchives || [];

  const activeArchive = useMemo(
    () => (selectedSeason === 'current' ? undefined : archives.find((a) => a.season === selectedSeason)),
    [archives, selectedSeason]
  );

  const playerSource = useMemo(() => {
    if (activeArchive) {
      const scopedIds = new Set(scoped.clubs.map((c) => c.id));
      return activeArchive.players.filter((p) => scopedIds.has(p.clubId));
    }
    return scoped.players;
  }, [activeArchive, scoped.players, scoped.clubs]);

  const topScorers = useMemo(() => [...playerSource].sort((a, b) => b.goals - a.goals).slice(0, 10), [playerSource]);
  const topAssists = useMemo(() => [...playerSource].sort((a, b) => b.assists - a.assists).slice(0, 10), [playerSource]);
  const seasonCompIds = useMemo(() => {
    if (!activeArchive) {
      return new Set(scoped.competitions.filter((c) => !c.archived).map((c) => c.id));
    }
    return new Set(scoped.competitions.filter((c) => c.season === activeArchive.season).map((c) => c.id));
  }, [scoped.competitions, activeArchive]);

  const seasonMatches = useMemo(
    () => scoped.matches.filter((m) => seasonCompIds.has(m.competitionId)),
    [scoped.matches, seasonCompIds]
  );
  const totalGoals = seasonMatches.filter((m) => m.status !== 'agendado').reduce((s, m) => s + m.homeScore + m.awayScore, 0);
  const played = seasonMatches.filter((m) => m.status === 'terminado').length || 1;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">{t('admin.statsTitle')}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('admin.statsDesc')}</p>
        </div>
        {archives.length > 0 && (
          <select
            aria-label={t('archive.selectAria')}
            value={selectedSeason}
            onChange={(e) => setSelectedSeason(e.target.value)}
            className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white font-semibold"
          >
            <option value="current">{t('archive.currentOpt')}</option>
            {archives.map((a) => (
              <option key={a.season} value={a.season}>
                {t('archive.label')} {a.season}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {[
          [t('admin.totalGoals'), totalGoals],
          [t('admin.avgGoals'), (totalGoals / played).toFixed(2)],
          [t('stats.yellowCards'), playerSource.reduce((s, p) => s + p.yellowCards, 0)],
          [t('stats.redCards'), playerSource.reduce((s, p) => s + p.redCards, 0)],
        ].map(([label, val]) => (
          <div key={String(label)} className="border border-[#E4E6EB] bg-white rounded-[3px] p-4">
            <p className="text-xs text-[#5A6270]">{label}</p>
            <p className="font-display font-extrabold text-3xl mt-1 tabular-nums">{val}</p>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 text-xs">
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E4E6EB] font-display font-bold text-sm">{t('admin.top10Scorers')}</div>
          <ul className="divide-y divide-[#F1F3F5]">
            {topScorers.map((p, i) => (
              <li key={p.name + i} className="px-4 py-2 flex justify-between">
                <span><strong className="mr-2 text-[#5A6270]">{i + 1}.</strong>{p.name} ({getClub(p.clubId)?.shortName})</span>
                <strong className="tabular-nums">{p.goals}</strong>
              </li>
            ))}
          </ul>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
          <div className="px-4 py-2.5 border-b border-[#E4E6EB] font-display font-bold text-sm">{t('admin.top10Assists')}</div>
          <ul className="divide-y divide-[#F1F3F5]">
            {topAssists.map((p, i) => (
              <li key={p.name + i} className="px-4 py-2 flex justify-between">
                <span><strong className="mr-2 text-[#5A6270]">{i + 1}.</strong>{p.name} ({getClub(p.clubId)?.shortName})</span>
                <strong className="tabular-nums">{p.assists}</strong>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};

/* 16. RELATÓRIOS */
export const ReportsModule: React.FC = () => {
  const { getClub, getCompetition, t, tCat } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of scoped.competitions) {
      map.set(c.category, (map.get(c.category) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [scoped.competitions]);

  return (
    <div className="space-y-6">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display font-extrabold text-2xl">{t('admin.reportsTitle')}</h1>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
            {leagueMeta.label}
          </span>
        </div>
        <p className="text-xs text-[#5A6270]">{t('admin.reportsDesc')}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3.5 text-xs">
        {[
          {
            title: t('nav.competitions'),
            desc: `${scoped.competitions.length}`,
            onClick: () =>
              downloadCsv(
                `mocambola-${scoped.scope}-competicoes.csv`,
                ['Nome', 'Categoria', 'Escalao', 'Genero', 'Epoca', 'Formato', 'Equipas', 'Estado'],
                scoped.competitions.map((c) => [c.name, tCat(c.category), c.ageGroup, c.gender, c.season, c.format, c.clubIds.length, c.status])
              ),
          },
          {
            title: t('nav.clubs'),
            desc: `${scoped.clubs.length}`,
            onClick: () =>
              downloadCsv(
                `mocambola-${scoped.scope}-clubes.csv`,
                ['Nome', 'Sigla', 'Cidade', 'Provincia', 'Distrito', 'Fundacao', 'Presidente', 'Titulos'],
                scoped.clubs.map((c) => [c.name, c.shortName, c.city, c.province, c.district || '', c.founded, c.president, c.titles])
              ),
          },
          {
            title: t('nav.players'),
            desc: `${scoped.players.length}`,
            onClick: () =>
              downloadCsv(
                `mocambola-${scoped.scope}-jogadores.csv`,
                ['Nome', 'Clube', 'Pos', 'Numero', 'Golos', 'Assistencias', 'Minutos', 'Amarelos', 'Vermelhos'],
                scoped.players.map((p) => [p.name, getClub(p.clubId)?.name || '', p.position, p.number, p.goals, p.assists, p.minutes, p.yellowCards, p.redCards])
              ),
          },
          {
            title: t('nav.matches'),
            desc: `${scoped.matches.length}`,
            onClick: () =>
              downloadCsv(
                `mocambola-${scoped.scope}-jogos.csv`,
                ['Competicao', 'Jornada', 'Data', 'Casa', 'Golos Casa', 'Golos Fora', 'Fora', 'Estado', 'Validado'],
                scoped.matches.map((m) => [getCompetition(m.competitionId)?.shortName || '', m.round, m.date, getClub(m.homeClubId)?.shortName || '', m.homeScore, m.awayScore, getClub(m.awayClubId)?.shortName || '', m.status, m.validated ? t('common.yes') : t('common.no')])
              ),
          },
        ].map((rep) => (
          <div key={rep.title} className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 flex flex-col justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-base">{rep.title}</h2>
              <p className="text-[#5A6270] mt-0.5 tabular-nums font-semibold">{rep.desc}</p>
            </div>
            <button onClick={rep.onClick} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#FF4B44] hover:bg-[#E0352E] text-white font-semibold rounded">
              <Download className="w-3.5 h-3.5" /> {t('admin.downloadCsv')}
            </button>
          </div>
        ))}
      </div>

      <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-5 text-xs">
        <h2 className="font-display font-bold text-base mb-3">{t('admin.compByCat')}</h2>
        <div className="space-y-2.5">
          {categoryCounts.map(([cat, count]) => {
            const pct = Math.round((count / Math.max(1, scoped.competitions.length)) * 100);
            return (
              <div key={cat}>
                <div className="flex justify-between mb-1">
                  <span className="font-semibold">{tCat(cat as keyof typeof import('../../utils/football').CATEGORY_LABELS) || cat}</span>
                  <span className="tabular-nums text-[#5A6270]">{count} ({pct}%)</span>
                </div>
                <div className="h-2 rounded-full bg-[#F1F3F5] overflow-hidden">
                  <div className="h-full bg-[#FF4B44]" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* Helper: selectable grouped permission checklist */
const PermissionsSelectorGrid: React.FC<{
  selected: AdminModuleId[];
  availableModules: { id: AdminModuleId; label: string; group: string }[];
  defaultForRole: AdminModuleId[];
  isCustom: boolean;
  lockedModuleIds?: Set<AdminModuleId>;
  onChange: (next: AdminModuleId[]) => void;
  onResetDefault: () => void;
  t: (k: string) => string;
  tModule: (id: AdminModuleId) => string;
}> = ({
  selected,
  availableModules,
  defaultForRole,
  isCustom,
  lockedModuleIds,
  onChange,
  onResetDefault,
  t,
  tModule,
}) => {
  const selectedSet = useMemo(() => new Set<AdminModuleId>(selected), [selected]);
  const grouped = useMemo(() => {
    const map = new Map<string, { id: AdminModuleId; label: string; group: string }[]>();
    for (const mod of availableModules) {
      const list = map.get(mod.group) || [];
      list.push(mod);
      map.set(mod.group, list);
    }
    return Array.from(map.entries());
  }, [availableModules]);

  const toggle = (id: AdminModuleId) => {
    if (lockedModuleIds?.has(id)) return;
    const next = new Set(selectedSet);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    onChange(Array.from(next));
  };

  const selectAll = () => {
    const next = new Set<AdminModuleId>(availableModules.map((m) => m.id));
    if (lockedModuleIds) lockedModuleIds.forEach((id) => next.add(id));
    onChange(Array.from(next));
  };

  const clearAll = () => {
    const next = new Set<AdminModuleId>();
    if (lockedModuleIds) lockedModuleIds.forEach((id) => next.add(id));
    onChange(Array.from(next));
  };

  const activeCount = availableModules.filter((m) => selectedSet.has(m.id)).length;

  return (
    <div className="rounded-md border border-[#E4E6EB] bg-[#F8FAFC] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E4E6EB]">
        <div className="flex items-center gap-2 flex-wrap">
          <KeyRound className="w-4 h-4 text-[#0B6633]" />
          <span className="font-display font-bold text-xs text-[#111318]">
            {t('perm.listTitle')}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-white border border-[#D1D5DB] text-[10px] font-extrabold text-[#111318] tabular-nums">
            {activeCount} / {availableModules.length} {t('perm.activeCount')}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              isCustom
                ? 'bg-amber-100 text-amber-900 border border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
            }`}
          >
            {isCustom ? t('perm.customBadge') : t('perm.defaultBadge')}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={selectAll}
            className="px-2 py-1 rounded bg-white hover:bg-[#111318] hover:text-white border border-[#D1D5DB] text-[10px] font-bold text-[#111318] cursor-pointer transition-colors"
          >
            {t('perm.selectAll')}
          </button>
          <button
            type="button"
            onClick={clearAll}
            className="px-2 py-1 rounded bg-white hover:bg-red-600 hover:text-white border border-[#D1D5DB] text-[10px] font-bold text-[#374151] cursor-pointer transition-colors"
          >
            {t('perm.clearAll')}
          </button>
          <button
            type="button"
            onClick={onResetDefault}
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white hover:bg-emerald-50 border border-emerald-300 text-[10px] font-bold text-[#0B6633] cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3 h-3" />
            <span>
              {t('perm.restoreDefault')} ({defaultForRole.length})
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {grouped.map(([groupName, mods]) => (
          <div key={groupName} className="bg-white border border-[#E4E6EB] rounded p-2.5 space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5A6270] pb-1 border-b border-[#F1F5F9]">
              {groupName}
            </p>
            <div className="space-y-1">
              {mods.map((mod) => {
                const checked = selectedSet.has(mod.id);
                const locked = Boolean(lockedModuleIds?.has(mod.id));
                return (
                  <label
                    key={mod.id}
                    className={`flex items-center gap-2 px-2 py-1.5 rounded border text-[11px] transition-colors select-none ${
                      locked
                        ? 'bg-slate-50 border-slate-200 text-slate-500 cursor-not-allowed'
                        : checked
                        ? 'bg-emerald-50/80 border-emerald-300 text-[#05381C] font-semibold cursor-pointer'
                        : 'bg-white border-transparent hover:bg-[#F8FAFC] text-[#374151] cursor-pointer'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      disabled={locked}
                      onChange={() => toggle(mod.id)}
                      className="w-3.5 h-3.5 rounded accent-[#0B6633] shrink-0"
                    />
                    <span className="truncate flex-1">{tModule(mod.id)}</span>
                    {locked && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
                  </label>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

/* 17. UTILIZADORES, ENTIDADES E MATRIZ DE PERMISSÕES */
export const UsersAdminModule: React.FC = () => {
  const {
    state,
    activeUser,
    setActiveUserId,
    saveUser,
    deleteUser,
    updateUserPermissions,
    setRolePermissions,
    resetRolePermissions,
    saveEntity,
    deleteEntity,
    getClub,
    getEntity,
    t,
    tRole,
    tModule,
    tStatus,
  } = useMocambola();
  const isGlobal = activeUser.role === 'Administrador Global';
  const isClubAdmin = activeUser.role === 'Administrador do Clube' && Boolean(activeUser.clubId);

  const formRef = useRef<HTMLFormElement | null>(null);
  const nameInputRef = useRef<HTMLInputElement | null>(null);

  const [subTab, setSubTab] = useState<'users' | 'entities' | 'matrix'>('users');
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [permModalUserId, setPermModalUserId] = useState<string | null>(null);
  const [permModalDraft, setPermModalDraft] = useState<AdminModuleId[]>([]);
  const [permModalIsCustom, setPermModalIsCustom] = useState(false);
  const [showFormPerms, setShowFormPerms] = useState(true);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const initialRole: UserRole = isClubAdmin
    ? 'Editor do Clube'
    : 'Administrador da Entidade Organizadora';

  const [userForm, setUserForm] = useState<Omit<UserAccount, 'id'>>({
    name: '',
    email: '',
    role: initialRole,
    entityId: state.entities[0]?.id || 'ent-fmf',
    clubId: isClubAdmin ? activeUser.clubId : undefined,
    allowedLeagues: ['nacional'],
    province: undefined,
    district: undefined,
    schoolId: undefined,
    status: 'ativo',
    lastLogin: 'Agora',
  });
  const [formPermissions, setFormPermissions] = useState<AdminModuleId[]>(() =>
    getRoleDefaultPermissions(initialRole, state.rolePermissions)
  );
  const [formPermissionsCustom, setFormPermissionsCustom] = useState(false);

  const [entForm, setEntForm] = useState<Omit<OrganizingEntity, 'id'>>({
    name: '',
    shortName: '',
    level: 'provincial',
    province: 'Gaza',
    president: '',
    email: '',
  });

  const allowedRoleOptions: UserRole[] = isClubAdmin
    ? ['Editor do Clube', 'Treinador']
    : isGlobal
    ? ALL_ROLES
    : ALL_ROLES.filter((r) => r !== 'Administrador Global');

  const assignableModules = useMemo(() => {
    if (isGlobal) return ALL_ADMIN_MODULES;
    const creatorAllowed = new Set<AdminModuleId>(
      getEffectivePermissions(
        activeUser.role,
        activeUser.customPermissions,
        state.rolePermissions
      )
    );
    return ALL_ADMIN_MODULES.filter(
      (m) => !m.id.startsWith('platform_') && m.id !== 'owner_account' && creatorAllowed.has(m.id)
    );
  }, [isGlobal, activeUser.role, activeUser.customPermissions, state.rolePermissions]);

  const permModalUser = useMemo(
    () => (permModalUserId ? state.users.find((u) => u.id === permModalUserId) : undefined),
    [permModalUserId, state.users]
  );

  useEffect(() => {
    if (!permModalUserId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPermModalUserId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [permModalUserId]);

  const openUserPermModal = (u: UserAccount) => {
    const effective = getEffectivePermissions(
      u.role,
      u.customPermissions,
      state.rolePermissions
    );
    setPermModalUserId(u.id);
    setPermModalDraft(effective);
    setPermModalIsCustom(Array.isArray(u.customPermissions));
  };

  const userCountsByRole = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const r of ALL_ROLES) counts[r] = 0;
    for (const u of state.users) {
      counts[u.role] = (counts[u.role] || 0) + 1;
    }
    return counts;
  }, [state.users]);

  const visibleUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.users.filter((u) => {
      if (!isGlobal && u.role === 'Administrador Global') {
        return false;
      }
      if (isClubAdmin && activeUser.clubId && u.clubId !== activeUser.clubId) {
        return false;
      }
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.role.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.users, isGlobal, isClubAdmin, activeUser.clubId, roleFilter, searchQuery]);

  const resetUserForm = (keepRole?: UserRole) => {
    const nextRole =
      keepRole ||
      (isClubAdmin ? 'Editor do Clube' : 'Administrador da Entidade Organizadora');
    setEditingUserId(null);
    setUserForm({
      name: '',
      email: '',
      role: nextRole,
      entityId: state.entities[0]?.id || 'ent-fmf',
      clubId: isClubAdmin ? activeUser.clubId : undefined,
      allowedLeagues: ['nacional'],
      province: undefined,
      district: undefined,
      schoolId: undefined,
      status: 'ativo',
      lastLogin: 'Agora',
    });
    setFormPermissions(getRoleDefaultPermissions(nextRole, state.rolePermissions));
    setFormPermissionsCustom(false);
  };

  const handleSelectRoleForRegistration = (role: UserRole) => {
    setEditingUserId(null);
    setUserForm((prev) => ({
      ...prev,
      role,
      clubId: isClubAdmin
        ? activeUser.clubId
        : role === 'Administrador do Clube' || role === 'Editor do Clube' || role === 'Treinador'
        ? prev.clubId || state.clubs[0]?.id
        : undefined,
      entityId:
        role === 'Adepto' || role === 'Visitante'
          ? undefined
          : prev.entityId || state.entities[0]?.id || 'ent-fmf',
    }));
    setFormPermissions(getRoleDefaultPermissions(role, state.rolePermissions));
    setFormPermissionsCustom(false);
    setShowFormPerms(true);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => nameInputRef.current?.focus(), 250);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-extrabold text-2xl">
          {isClubAdmin ? t('users.clubUsersTitle') : t('admin.usersTitle')}
        </h1>
        <p className="text-xs text-[#5A6270]">
          {isClubAdmin ? t('users.clubAdminNotice') : t('workspace.registeredByAdmin')}
        </p>
      </div>

      <div className="flex items-center gap-1.5 flex-wrap">
        {(
          [
            ['users', `${t('admin.usersTab')} (${state.users.length})`],
            ...(isGlobal ? ([['entities', `${t('admin.entitiesTab')} (${state.entities.length})`]] as const) : []),
            ['matrix', `${t('workspace.rolesTableTitle')} (${ALL_ROLES.length})`],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSubTab(id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-full border cursor-pointer ${
              subTab === id ? 'bg-[#111318] border-[#111318] text-white' : 'bg-white border-[#D1D5DB]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {subTab === 'users' && (
        <div className="space-y-5">
          {feedback && (
            <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0" />
              <span>{feedback}</span>
            </div>
          )}

          <form
            ref={formRef}
            onSubmit={(e) => {
              e.preventDefault();
              if (!userForm.name.trim() || !userForm.email.trim()) return;
              const existing = editingUserId ? state.users.find((u) => u.id === editingUserId) : undefined;
              saveUser({
                ...(existing ? { id: existing.id } : {}),
                name: userForm.name.trim(),
                email: userForm.email.trim(),
                role: userForm.role,
                entityId: isClubAdmin ? activeUser.entityId : userForm.entityId || undefined,
                clubId: isClubAdmin ? activeUser.clubId : userForm.clubId || undefined,
                allowedLeagues: isClubAdmin
                  ? activeUser.allowedLeagues
                  : userForm.allowedLeagues && userForm.allowedLeagues.length > 0
                  ? userForm.allowedLeagues
                  : ['nacional'],
                province: isClubAdmin ? activeUser.province : userForm.province || undefined,
                district: isClubAdmin ? activeUser.district : userForm.district || undefined,
                schoolId: isClubAdmin ? activeUser.schoolId : userForm.schoolId || undefined,
                status: userForm.status,
                lastLogin: existing?.lastLogin || new Date().toISOString().slice(0, 10),
                createdBy: existing?.createdBy || activeUser.id,
                ...(formPermissionsCustom ? { customPermissions: formPermissions } : {}),
              });
              if (existing && !formPermissionsCustom && Array.isArray(existing.customPermissions)) {
                updateUserPermissions(existing.id, undefined);
              }
              setFeedback(
                `${t('users.accountSaved')} (${tRole(userForm.role)} · ${formPermissions.length} ${t('perm.modulesUnit')})`
              );
              setTimeout(() => setFeedback(null), 4000);
              resetUserForm(userForm.role);
            }}
            className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 space-y-3 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#F1F5F9]">
              <div className="flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-[#0B6633]" />
                <span className="font-display font-bold text-sm text-[#111318]">
                  {editingUserId ? t('users.editUser') : t('users.registerProfileTitle')}
                </span>
              </div>
              {editingUserId && (
                <button
                  type="button"
                  onClick={() => resetUserForm()}
                  className="inline-flex items-center gap-1 text-[#5A6270] hover:text-[#111318] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{t('common.cancel')}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <label className="block">
                <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                  {t('common.name')} *
                </span>
                <input
                  ref={nameInputRef}
                  required
                  placeholder={t('common.name')}
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                  Email *
                </span>
                <input
                  required
                  type="email"
                  placeholder="email@mocambola.co.mz"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>

              <label className="block">
                <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                  {t('admin.roleCol')} *
                </span>
                <select
                  value={userForm.role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setUserForm({ ...userForm, role: nextRole });
                    if (!editingUserId || !formPermissionsCustom) {
                      setFormPermissions(
                        getRoleDefaultPermissions(nextRole, state.rolePermissions)
                      );
                      setFormPermissionsCustom(false);
                    }
                  }}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white font-semibold"
                >
                  {isGlobal ? (
                    <>
                      <optgroup label={t('workspace.title')}>
                        {CORE_WORKSPACE_ROLES.map((r) => (
                          <option key={r} value={r}>{tRole(r)}</option>
                        ))}
                      </optgroup>
                      <optgroup label={t('admin.roleCol')}>
                        {ALL_ROLES.filter((r) => !CORE_WORKSPACE_ROLES.includes(r)).map((r) => (
                          <option key={r} value={r}>{tRole(r)}</option>
                        ))}
                      </optgroup>
                    </>
                  ) : (
                    allowedRoleOptions.map((r) => (
                      <option key={r} value={r}>{tRole(r)}</option>
                    ))
                  )}
                </select>
              </label>

              {!isClubAdmin && (
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                    {t('users.entityLabel')}
                  </span>
                  <select
                    value={userForm.entityId || ''}
                    onChange={(e) =>
                      setUserForm({ ...userForm, entityId: e.target.value || undefined })
                    }
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="">{t('users.noEntityLink')}</option>
                    {state.entities.map((en) => (
                      <option key={en.id} value={en.id}>
                        {en.name} ({en.shortName})
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {!isClubAdmin && (
                <label className="block">
                  <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                    {t('users.clubLinkLabel')}
                  </span>
                  <select
                    value={userForm.clubId || ''}
                    onChange={(e) =>
                      setUserForm({ ...userForm, clubId: e.target.value || undefined })
                    }
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="">{t('users.noClubLink')}</option>
                    {state.clubs.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </label>
              )}

              <div className="flex items-end gap-2">
                <label className="block flex-1">
                  <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                    {t('common.status')}
                  </span>
                  <select
                    value={userForm.status}
                    onChange={(e) =>
                      setUserForm({ ...userForm, status: e.target.value as UserAccount['status'] })
                    }
                    className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                  >
                    <option value="ativo">{tStatus('ativo')}</option>
                    <option value="inativo">{tStatus('inativo')}</option>
                  </select>
                </label>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#0B6633] hover:bg-[#085229] text-white font-semibold rounded cursor-pointer whitespace-nowrap"
                >
                  {editingUserId ? t('editorial.updateItem') : t('admin.createAccount')}
                </button>
              </div>
            </div>

            {!isClubAdmin && userForm.role !== 'Adepto' && userForm.role !== 'Visitante' && (
              <div className="pt-2 border-t border-[#F1F5F9] space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold text-[#111318]">
                    Ligas Autorizadas e Área Territorial / Escolar
                  </span>
                  <span className="text-[10.5px] text-[#5A6270]">
                    Define quais competições o administrador pode gerir após o login
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {LEAGUE_LEVELS.map((lv) => {
                    const selected = (userForm.allowedLeagues || ['nacional']).includes(lv.id);
                    return (
                      <label
                        key={lv.id}
                        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-emerald-50 border-emerald-300 text-[#05381C]'
                            : 'bg-white border-[#D1D5DB] text-[#374151] hover:bg-[#F8FAFC]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => {
                            const cur = new Set<LeagueLevel>(userForm.allowedLeagues || ['nacional']);
                            if (cur.has(lv.id)) {
                              if (cur.size > 1) cur.delete(lv.id);
                            } else {
                              cur.add(lv.id);
                            }
                            setUserForm({ ...userForm, allowedLeagues: Array.from(cur) });
                          }}
                          className="accent-[#0B6633]"
                        />
                        <span>{lv.label}</span>
                      </label>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                      Província Autorizada (opcional)
                    </span>
                    <select
                      value={userForm.province || ''}
                      onChange={(e) => {
                        const prov = e.target.value || undefined;
                        setUserForm({
                          ...userForm,
                          province: prov,
                          district: undefined,
                          schoolId: undefined,
                        });
                      }}
                      className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                    >
                      <option value="">Todas as Províncias</option>
                      {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                      Distrito Autorizado (opcional)
                    </span>
                    <select
                      value={userForm.district || ''}
                      onChange={(e) =>
                        setUserForm({ ...userForm, district: e.target.value || undefined })
                      }
                      className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                    >
                      <option value="">Todos os Distritos</option>
                      {(userForm.province && MOZAMBIQUE_DISTRICTS[userForm.province]
                        ? MOZAMBIQUE_DISTRICTS[userForm.province]
                        : Object.values(MOZAMBIQUE_DISTRICTS).flat()
                      ).map((d) => (
                        <option key={d} value={d}>{d}</option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                      Escola (Jogos Escolares)
                    </span>
                    <select
                      value={userForm.schoolId || ''}
                      onChange={(e) =>
                        setUserForm({ ...userForm, schoolId: e.target.value || undefined })
                      }
                      className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                    >
                      <option value="">Todas as Escolas</option>
                      {(state.schools || [])
                        .filter((sc) => !userForm.province || sc.province === userForm.province)
                        .map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name} ({sc.district})
                          </option>
                        ))}
                    </select>
                  </label>
                </div>
              </div>
            )}

            <div className="pt-2 border-t border-[#F1F5F9] space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormPerms((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B6633] hover:text-[#085229] cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {showFormPerms ? t('perm.hideList') : t('perm.configureList')} (
                    {formPermissions.length}/{assignableModules.length})
                  </span>
                </button>
                <span className="text-[10.5px] text-[#5A6270]">{t('perm.formHint')}</span>
              </div>

              {showFormPerms &&
                (userForm.role === 'Administrador Global' ? (
                  <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-3.5 text-xs text-[#0A2558] flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#0A3D91]" />
                    <div className="space-y-1">
                      <p className="font-bold">{t('perm.ownerFixedNote')}</p>
                      <p className="text-[11px] text-[#334155]">
                        {PLATFORM_OWNER_MODULES.map((id) => tModule(id)).join(' · ')}
                      </p>
                    </div>
                  </div>
                ) : (
                  <PermissionsSelectorGrid
                    selected={formPermissions}
                    availableModules={assignableModules}
                    defaultForRole={getRoleDefaultPermissions(
                      userForm.role,
                      state.rolePermissions
                    )}
                    isCustom={formPermissionsCustom}
                    onChange={(next) => {
                      setFormPermissions(next);
                      setFormPermissionsCustom(true);
                    }}
                    onResetDefault={() => {
                      setFormPermissions(
                        getRoleDefaultPermissions(userForm.role, state.rolePermissions)
                      );
                      setFormPermissionsCustom(false);
                    }}
                    t={t}
                    tModule={tModule}
                  />
                ))}
            </div>
          </form>

          <CoreRolesResponsibilitiesTable
            selectedRole={userForm.role}
            userCounts={userCountsByRole}
            canRegisterAnyRole={!isClubAdmin}
            onSelectRoleForRegistration={handleSelectRoleForRegistration}
          />

          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="w-3.5 h-3.5 text-[#5A6270] absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('common.search')}
                className="w-full text-xs border border-[#D1D5DB] rounded ps-8 pe-3 py-2 bg-white"
              />
            </div>

            {!isClubAdmin && (
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white font-medium"
                aria-label={t('admin.roleCol')}
              >
                <option value="all">{t('users.filterByProfile')} ({state.users.length})</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {tRole(r)} ({userCountsByRole[r] || 0})
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                  <th className="py-2.5 px-3 text-left">{t('admin.userCol')}</th>
                  <th className="py-2.5 px-2 text-left">{t('admin.roleCol')}</th>
                  <th className="py-2.5 px-2 text-left">{t('users.entityLabel')}</th>
                  <th className="py-2.5 px-2 text-left">{t('users.clubLinkLabel')}</th>
                  <th className="py-2.5 px-2 text-center">{t('perm.colLabel')}</th>
                  <th className="py-2.5 px-2 text-left">{t('admin.lastAccessCol')}</th>
                  <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
                  <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {visibleUsers.map((u) => {
                  const club = u.clubId ? getClub(u.clubId) : undefined;
                  const entity = u.entityId ? getEntity(u.entityId) : undefined;
                  const isCurrent = u.id === activeUser.id;
                  const effectiveCount = getEffectivePermissions(
                    u.role,
                    u.customPermissions,
                    state.rolePermissions
                  ).length;
                  const isCustomPerms = Array.isArray(u.customPermissions);
                  return (
                    <tr key={u.id} className={isCurrent ? 'bg-emerald-50/40' : undefined}>
                      <td className="py-2.5 px-3">
                        <p className="font-semibold">{u.name}</p>
                        <p className="text-[11px] text-[#5A6270]">{u.email}</p>
                        <div className="flex flex-wrap gap-1 mt-1">
                          {getUserAllowedLeagues(u).map((lv) => {
                            const lm = getLeagueMeta(lv);
                            return (
                              <span key={lv} className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${lm.badgeClass}`}>
                                {lm.shortLabel}
                              </span>
                            );
                          })}
                          {(u.province || u.district) && (
                            <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[9px] font-semibold">
                              {[u.province, u.district].filter(Boolean).join(' · ')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2 font-medium">{tRole(u.role)}</td>
                      <td className="py-2.5 px-2 text-[#5A6270]">{entity ? entity.shortName : '—'}</td>
                      <td className="py-2.5 px-2 text-[#5A6270]">{club ? club.shortName : '—'}</td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => openUserPermModal(u)}
                          title={t('perm.manageBtn')}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-bold border transition-colors cursor-pointer tabular-nums ${
                            isCustomPerms
                              ? 'bg-amber-50 border-amber-300 text-amber-900 hover:bg-amber-100'
                              : 'bg-emerald-50 border-emerald-200 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>
                            {isCustomPerms ? `${t('perm.customShort')} · ` : ''}
                            {effectiveCount}
                          </span>
                        </button>
                      </td>
                      <td className="py-2.5 px-2 text-[#5A6270] tabular-nums">{u.lastLogin}</td>
                      <td className="py-2.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => {
                            if (u.id === 'usr-1') return;
                            saveUser({
                              ...u,
                              status: u.status === 'ativo' ? 'inativo' : 'ativo',
                            });
                          }}
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                            u.status === 'ativo'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {tStatus(u.status)}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {isGlobal && !isCurrent && u.status === 'ativo' && (
                          <button
                            type="button"
                            onClick={() => setActiveUserId(u.id)}
                            title={t('users.switchProfile')}
                            className="inline-flex items-center gap-1 px-2 py-1 me-1 rounded bg-[#F1F5F9] hover:bg-[#111318] text-[#111318] hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
                          >
                            <UserCheck className="w-3 h-3" />
                            <span>{t('users.switchProfile')}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setEditingUserId(u.id);
                            setUserForm({
                              name: u.name,
                              email: u.email,
                              role: u.role,
                              entityId: u.entityId,
                              clubId: u.clubId,
                              allowedLeagues: getUserAllowedLeagues(u),
                              province: u.province,
                              district: u.district,
                              schoolId: u.schoolId,
                              status: u.status,
                              lastLogin: u.lastLogin,
                            });
                            setFormPermissions(
                              getEffectivePermissions(
                                u.role,
                                u.customPermissions,
                                state.rolePermissions
                              )
                            );
                            setFormPermissionsCustom(Array.isArray(u.customPermissions));
                            setShowFormPerms(true);
                            formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          }}
                          className="p-1 text-[#374151] hover:text-[#FF4B44] cursor-pointer"
                          aria-label={t('common.edit')}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        {u.id !== 'usr-1' && !isCurrent && (
                          <button
                            type="button"
                            onClick={() => deleteUser(u.id)}
                            className="text-red-600 p-1 ml-1 cursor-pointer"
                            aria-label={t('common.delete')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'entities' && (
        <div className="space-y-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!entForm.name.trim()) return;
              saveEntity({ ...entForm, shortName: entForm.shortName || entForm.name.slice(0, 10) });
              setEntForm({ ...entForm, name: '', shortName: '', president: '', email: '' });
            }}
            className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 grid grid-cols-1 sm:grid-cols-6 gap-2.5 text-xs"
          >
            <input required placeholder={t('admin.entityNamePlaceholder')} value={entForm.name} onChange={(e) => setEntForm({ ...entForm, name: e.target.value })} className="sm:col-span-2 border border-[#D1D5DB] rounded px-2.5 py-2" />
            <input placeholder={t('comp.shortName')} value={entForm.shortName} onChange={(e) => setEntForm({ ...entForm, shortName: e.target.value })} className="border border-[#D1D5DB] rounded px-2.5 py-2" />
            <select value={entForm.level} onChange={(e) => setEntForm({ ...entForm, level: e.target.value as OrganizingEntity['level'] })} className="border border-[#D1D5DB] rounded px-2 py-2 bg-white">
              <option value="nacional">Nacional</option>
              <option value="provincial">Provincial</option>
              <option value="distrital">Distrital</option>
              <option value="especial">CAF / Especial</option>
            </select>
            <select value={entForm.province} onChange={(e) => setEntForm({ ...entForm, province: e.target.value })} className="border border-[#D1D5DB] rounded px-2 py-2 bg-white">
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <button type="submit" className="px-3.5 py-2 bg-[#FF4B44] text-white font-semibold rounded">{t('common.add')}</button>
          </form>

          <div className="border border-[#E4E6EB] rounded-[3px] bg-white divide-y divide-[#F1F3F5] text-xs">
            {state.entities.map((en) => (
              <div key={en.id} className="px-4 py-3 flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{en.name} ({en.shortName})</p>
                  <p className="text-[11px] text-[#5A6270] capitalize">{en.level} · {en.province} · {en.email || '—'}</p>
                </div>
                {en.id !== 'ent-fmf' && (
                  <button onClick={() => deleteEntity(en.id)} className="text-red-600"><Trash2 className="w-3.5 h-3.5" /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {subTab === 'matrix' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#E4E6EB] rounded-[3px] px-4 py-3 text-xs">
            <div className="flex items-center gap-2 text-[#374151]">
              <ShieldCheck className="w-4 h-4 text-[#0B6633] shrink-0" />
              <span>
                {isGlobal ? t('perm.matrixEditableHint') : t('perm.matrixReadonlyHint')}
              </span>
            </div>
            {isGlobal && Object.keys(state.rolePermissions || {}).length > 0 && (
              <button
                type="button"
                onClick={() => {
                  resetRolePermissions();
                  setFeedback(t('perm.matrixResetDone'));
                  setTimeout(() => setFeedback(null), 3500);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-[#0B6633] font-bold text-[11px] cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t('perm.restoreAllMatrix')}</span>
              </button>
            )}
          </div>

          <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
            <table className="w-full text-[11px]">
              <thead>
                <tr className="bg-[#111318] text-white">
                  <th className="py-2.5 px-3 text-left sticky left-0 bg-[#111318] min-w-[175px]">
                    {t('admin.moduleCol')}
                  </th>
                  {ALL_ROLES.map((r) => {
                    const isOverridden = Boolean(
                      r !== 'Administrador Global' &&
                        state.rolePermissions &&
                        Array.isArray(state.rolePermissions[r])
                    );
                    return (
                      <th key={r} className="py-2 px-2 text-center font-medium min-w-[96px]">
                        <div className="flex flex-col items-center gap-1">
                          <span className="leading-tight">{tRole(r)}</span>
                          {isGlobal && isOverridden && (
                            <button
                              type="button"
                              onClick={() => resetRolePermissions(r)}
                              title={t('perm.restoreDefault')}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-200 hover:bg-amber-400/35 cursor-pointer"
                            >
                              {t('perm.resetShort')}
                            </button>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F3F5]">
                {ALL_ADMIN_MODULES.map((mod) => (
                  <tr key={mod.id} className="hover:bg-[#F8F9FA]">
                    <td className="py-2 px-3 font-semibold sticky left-0 bg-white border-r border-[#F1F3F5]">
                      {tModule(mod.id)}
                    </td>
                    {ALL_ROLES.map((r) => {
                      const hasPerm = canAccessModule(r, mod.id, undefined, state.rolePermissions);
                      const isLockedRole = !isGlobal || r === 'Administrador Global';
                      return (
                        <td key={r} className="py-1.5 px-2 text-center">
                          {isLockedRole ? (
                            hasPerm ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 mx-auto" />
                            ) : (
                              <span className="text-[#D1D5DB]">—</span>
                            )
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                const current = new Set<AdminModuleId>(
                                  getRoleDefaultPermissions(r, state.rolePermissions)
                                );
                                if (current.has(mod.id)) {
                                  current.delete(mod.id);
                                } else {
                                  current.add(mod.id);
                                }
                                setRolePermissions(r, Array.from(current));
                              }}
                              title={`${tRole(r)} · ${tModule(mod.id)}`}
                              className={`w-7 h-7 rounded-md inline-flex items-center justify-center border transition-colors cursor-pointer ${
                                hasPerm
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                  : 'bg-white border-[#E5E7EB] text-[#9CA3AF] hover:border-[#0B6633] hover:text-[#0B6633]'
                              }`}
                            >
                              {hasPerm ? (
                                <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              ) : (
                                <span className="text-[11px] leading-none">—</span>
                              )}
                            </button>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Per-user Permissions Modal */}
      {permModalUser && (
        <div
          className="fixed inset-0 z-[95] bg-black/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4"
          onClick={() => setPermModalUserId(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[88vh] bg-white rounded-xl shadow-2xl border border-[#E4E6EB] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
              style={{
                background: 'linear-gradient(90deg, #04183D 0%, #062C72 60%, #04183D 100%)',
              }}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
                  <KeyRound className="w-5 h-5 text-[#F5C518]" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display font-bold text-base sm:text-lg leading-tight truncate">
                    {t('perm.modalTitle')} — {permModalUser.name}
                  </h2>
                  <p className="text-[11px] text-white/80 truncate">
                    {tRole(permModalUser.role)} · {permModalUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPermModalUserId(null)}
                aria-label={t('common.close')}
                className="p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/15 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {permModalUser.role === 'Administrador Global' ? (
                <div className="rounded-md border border-[#BFDBFE] bg-[#EFF6FF] p-4 text-xs text-[#0A2558] space-y-2">
                  <div className="flex items-center gap-2 font-bold">
                    <Lock className="w-4 h-4 text-[#0A3D91]" />
                    <span>{t('perm.ownerFixedNote')}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {PLATFORM_OWNER_MODULES.map((id) => (
                      <span
                        key={id}
                        className="px-2 py-1 rounded bg-white border border-[#BFDBFE] text-[11px] font-semibold text-[#0A2558]"
                      >
                        {tModule(id)}
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <PermissionsSelectorGrid
                  selected={permModalDraft}
                  availableModules={assignableModules}
                  defaultForRole={getRoleDefaultPermissions(
                    permModalUser.role,
                    state.rolePermissions
                  )}
                  isCustom={permModalIsCustom}
                  lockedModuleIds={undefined}
                  onChange={(next) => {
                    setPermModalDraft(next);
                    setPermModalIsCustom(true);
                  }}
                  onResetDefault={() => {
                    setPermModalDraft(
                      getRoleDefaultPermissions(permModalUser.role, state.rolePermissions)
                    );
                    setPermModalIsCustom(false);
                  }}
                  t={t}
                  tModule={tModule}
                />
              )}
            </div>

            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E4E6EB] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <span className="text-[11px] text-[#5A6270]">{t('perm.modalFooterNote')}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPermModalUserId(null)}
                  className="px-3.5 py-1.5 rounded-md border border-[#D1D5DB] bg-white hover:bg-[#F3F4F6] text-xs font-bold text-[#374151] cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateUserPermissions(
                      permModalUser.id,
                      permModalIsCustom ? permModalDraft : undefined
                    );
                    setFeedback(
                      `${t('perm.savedMsg')} (${permModalUser.name} · ${permModalDraft.length} ${t('perm.modulesUnit')})`
                    );
                    setTimeout(() => setFeedback(null), 4000);
                    setPermModalUserId(null);
                  }}
                  className="px-4 py-1.5 rounded-md bg-[#0B6633] hover:bg-[#085229] text-white text-xs font-bold cursor-pointer"
                >
                  {t('perm.saveBtn')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
