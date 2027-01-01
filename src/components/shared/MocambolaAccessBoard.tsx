import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  GitBranch,
  History,
  Info,
  MapPin,
  Plus,
  RefreshCw,
  Settings2,
  Shield,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import {
  AccessPouleEntry,
  AccessProvincialQualification,
  AccessRegion,
  AccessRegionalFinal,
  AccessSeries,
  MocambolaAccessEdition,
} from '../../types';
import {
  ACCESS_REGIONS,
  computeTwoLegSummary,
  createSeedAccessEditions,
  REGION_PROVINCES,
  sortPouleStandings,
} from '../../utils/accessPathway';
import { canEditCompetition, uid } from '../../utils/football';
import { ClubCrest } from './ClubCrest';

type PathwayStageId =
  | 'all'
  | 'provincial'
  | 'qualification'
  | 'poule'
  | 'final'
  | 'promotion'
  | 'mocambola';

const STAGES: { id: PathwayStageId; step: number; label: string; shortDesc: string }[] = [
  { id: 'provincial', step: 1, label: 'Campeonato Provincial', shortDesc: 'Equipas, resultados e classificação' },
  { id: 'qualification', step: 2, label: 'Qualificação Provincial', shortDesc: 'Clubes apurados (quota configurável)' },
  { id: 'poule', step: 3, label: 'Poule Regional', shortDesc: 'Norte, Centro e Sul (Séries A e B)' },
  { id: 'final', step: 4, label: 'Final Regional', shortDesc: '1.º A vs 1.º B (1 ou 2 mãos)' },
  { id: 'promotion', step: 5, label: 'Promoção', shortDesc: 'Equipas promovidas ao Moçambola' },
  { id: 'mocambola', step: 6, label: 'Moçambola', shortDesc: 'Participantes da 1.ª Divisão' },
];

const REGION_STYLE: Record<AccessRegion, { accent: string; badge: string; border: string; bg: string }> = {
  Norte: {
    accent: 'text-[#0B6633]',
    badge: 'bg-[#0B6633] text-white',
    border: 'border-emerald-200',
    bg: 'bg-emerald-50/50',
  },
  Centro: {
    accent: 'text-[#B45309]',
    badge: 'bg-[#B45309] text-white',
    border: 'border-amber-200',
    bg: 'bg-amber-50/50',
  },
  Sul: {
    accent: 'text-[#1D4ED8]',
    badge: 'bg-[#1D4ED8] text-white',
    border: 'border-blue-200',
    bg: 'bg-blue-50/50',
  },
};

export const MocambolaAccessBoard: React.FC<{
  mode: 'public' | 'admin';
  onSelectClub?: (clubId: string) => void;
  onOpenStandings?: (competitionId: string) => void;
}> = ({ mode, onSelectClub, onOpenStandings }) => {
  const {
    state,
    activeUser,
    saveAccessEdition,
    createAccessEdition,
    autoPullAccessQualifiers,
    generateAccessRegionalFinals,
    applyAccessPromotions,
    getClub,
  } = useMocambola();

  const editions = useMemo(() => {
    const list = state.mocambolaAccessEditions;
    return Array.isArray(list) && list.length > 0 ? list : createSeedAccessEditions();
  }, [state.mocambolaAccessEditions]);

  const [selectedEditionId, setSelectedEditionId] = useState<string>(
    () => editions.find((e) => !e.isHistorical)?.id || editions[0]?.id || 'acc-2027-2028'
  );
  const [activeStage, setActiveStage] = useState<PathwayStageId>('all');
  const [activeRegionTab, setActiveRegionTab] = useState<AccessRegion>('Centro');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showNewEditionForm, setShowNewEditionForm] = useState(false);
  const [newSeasonLabel, setNewSeasonLabel] = useState('');
  const [newTargetSeason, setNewTargetSeason] = useState('2029');
  const [newClubForm, setNewClubForm] = useState<{
    region: AccessRegion;
    series: AccessSeries;
    clubName: string;
    province: string;
  }>({
    region: 'Centro',
    series: 'A',
    clubName: '',
    province: 'Tete',
  });
  const [editingProvince, setEditingProvince] = useState<string | null>(null);
  const [provinceDraftClubs, setProvinceDraftClubs] = useState('');
  const [selectedStandingsProvince, setSelectedStandingsProvince] = useState<string>('Tete');

  const edition = useMemo(
    () => editions.find((e) => e.id === selectedEditionId) || editions[0],
    [editions, selectedEditionId]
  );

  const canEdit = mode === 'admin' && canEditCompetition(activeUser.role);

  const mocambolaComp = useMemo(
    () => state.competitions.find((c) => c.id === 'comp-mocambola-2026'),
    [state.competitions]
  );

  const mocambolaClubs = useMemo(() => {
    if (!mocambolaComp) return [];
    return mocambolaComp.clubIds
      .map((id) => state.clubs.find((c) => c.id === id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [mocambolaComp, state.clubs]);

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 5500);
  };

  if (!edition) return null;

  const updateEdition = (updater: (curr: MocambolaAccessEdition) => MocambolaAccessEdition) => {
    if (!canEdit) return;
    saveAccessEdition(updater(edition));
  };

  const handleCreateEdition = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit) return;
    const label = newSeasonLabel.trim() || `Apuramento → Moçambola ${newTargetSeason.trim()}`;
    const id = createAccessEdition(label, newTargetSeason.trim());
    setSelectedEditionId(id);
    setNewSeasonLabel('');
    setShowNewEditionForm(false);
    flash(`Nova edição "${label}" criada com parâmetros configuráveis.`);
  };

  const handleUpdateProvinceQuota = (
    province: string,
    patch: Partial<AccessProvincialQualification>
  ) => {
    updateEdition((curr) => ({
      ...curr,
      provincialQuotas: curr.provincialQuotas.map((pq) =>
        pq.province === province ? { ...pq, ...patch } : pq
      ),
    }));
  };

  const handleAddPouleClub = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEdit || !newClubForm.clubName.trim()) return;
    const name = newClubForm.clubName.trim();
    const matchedClub = state.clubs.find(
      (c) =>
        c.name.toLowerCase() === name.toLowerCase() ||
        c.shortName.toLowerCase() === name.toLowerCase()
    );
    const entry: AccessPouleEntry = {
      id: uid('poule'),
      clubId: matchedClub?.id,
      clubName: name,
      province: newClubForm.province,
      region: newClubForm.region,
      series: newClubForm.series,
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      gf: 0,
      ga: 0,
      points: 0,
    };
    updateEdition((curr) => ({
      ...curr,
      pouleEntries: [...curr.pouleEntries, entry],
    }));
    setNewClubForm((prev) => ({ ...prev, clubName: '' }));
    flash(`${name} adicionado à Região ${newClubForm.region} — Série ${newClubForm.series}.`);
  };

  const handleUpdatePouleEntry = (id: string, patch: Partial<AccessPouleEntry>) => {
    updateEdition((curr) => ({
      ...curr,
      pouleEntries: curr.pouleEntries.map((item) => {
        if (item.id !== id) return item;
        const merged = { ...item, ...patch };
        if (
          patch.won !== undefined ||
          patch.drawn !== undefined ||
          patch.lost !== undefined
        ) {
          merged.played = merged.won + merged.drawn + merged.lost;
          if (patch.points === undefined) {
            merged.points = merged.won * 3 + merged.drawn;
          }
        }
        return merged;
      }),
    }));
  };

  const handleRemovePouleEntry = (id: string) => {
    updateEdition((curr) => ({
      ...curr,
      pouleEntries: curr.pouleEntries.filter((item) => item.id !== id),
    }));
  };

  const handleUpdateRegionalFinal = (
    region: AccessRegion,
    patch: Partial<AccessRegionalFinal>
  ) => {
    updateEdition((curr) => {
      const prev = curr.regionalFinals[region] || { region, status: 'pendente' };
      const next: AccessRegionalFinal = { ...prev, ...patch, region };
      return {
        ...curr,
        regionalFinals: {
          ...curr.regionalFinals,
          [region]: next,
        },
      };
    });
  };

  const applyDefaultQuotaToAll = (quotaVal: number) => {
    const safe = Math.max(0, Math.min(8, quotaVal));
    updateEdition((curr) => ({
      ...curr,
      defaultTeamsPerProvince: safe,
      provincialQuotas: curr.provincialQuotas.map((pq) => ({ ...pq, quota: safe })),
    }));
    flash(`Vaga padrão aplicada a todas as províncias: ${safe} equipa(s) por província.`);
  };

  const showSection = (id: PathwayStageId) => activeStage === 'all' || activeStage === id;

  const findClubByNameOrId = (clubId?: string, clubName?: string) => {
    if (clubId) {
      const found = getClub(clubId);
      if (found) return found;
    }
    if (!clubName) return undefined;
    const norm = clubName.toLowerCase().trim();
    return state.clubs.find(
      (c) =>
        c.name.toLowerCase() === norm ||
        c.shortName.toLowerCase() === norm ||
        c.name.toLowerCase().includes(norm)
    );
  };

  const totalConfiguredSpots = edition.provincialQuotas.reduce((acc, q) => acc + Math.max(0, q.quota), 0);
  const totalQualifiedClubs = edition.provincialQuotas.reduce(
    (acc, q) => acc + q.qualifiedClubNames.filter((n) => n.trim()).length,
    0
  );

  return (
    <div className={mode === 'public' ? 'w-full px-4 sm:px-5 lg:px-6 py-7 space-y-6' : 'space-y-5'}>
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-lg bg-gradient-to-br from-[#012814] via-[#064E27] to-[#0B6633] text-white p-5 sm:p-6 shadow-sm border border-[#0B6633]/30">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#F5C518]">
              <GitBranch className="w-3.5 h-3.5" />
              Percurso Oficial Interno · Moçambique
            </div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
              Acesso ao Moçambola
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100 leading-relaxed">
              Acompanhe o percurso completo dos clubes nacionais desde os{' '}
              <strong>Campeonatos Provinciais</strong> até à <strong>Poule de Apuramento Regional</strong>{' '}
              (Norte, Centro e Sul), <strong>Final Regional</strong> e promoção à{' '}
              <strong>1.ª Divisão (Moçambola)</strong>. As regras de qualificação e promoção são
              configuráveis por época.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <select
              aria-label="Selecionar edição de apuramento"
              value={edition.id}
              onChange={(e) => setSelectedEditionId(e.target.value)}
              className="px-3 py-2 rounded-md bg-white text-[#111318] text-xs font-bold border border-white/40 cursor-pointer shadow-xs"
            >
              {editions.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.isHistorical ? 'Histórico · ' : 'Activa · '}
                  {ed.seasonLabel}
                </option>
              ))}
            </select>

            {canEdit && (
              <button
                type="button"
                onClick={() => setShowNewEditionForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md bg-[#F5C518] hover:bg-[#e5b612] text-[#111318] text-xs font-extrabold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" /> Nova Época
              </button>
            )}
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-4 border-t border-white/15">
          <div>
            <p className="text-[11px] text-emerald-200 uppercase font-semibold tracking-wide">Estado</p>
            <p className="font-display font-bold text-base sm:text-lg flex items-center gap-1.5 mt-0.5">
              {edition.isHistorical ? (
                <>
                  <History className="w-4 h-4 text-[#F5C518]" /> Histórico
                </>
              ) : edition.status === 'concluida' ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-[#F5C518]" /> Concluída
                </>
              ) : edition.status === 'planeada' ? (
                'Planeada'
              ) : (
                'Em curso (0 pts)'
              )}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-200 uppercase font-semibold tracking-wide">Vagas Provinciais</p>
            <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-0.5">
              {totalQualifiedClubs} / {totalConfiguredSpots} apurados
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-200 uppercase font-semibold tracking-wide">Formato da Final</p>
            <p className="font-display font-bold text-base sm:text-lg mt-0.5">
              {edition.finalLegs === 2 ? 'A duas mãos' : 'Mão única'}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-emerald-200 uppercase font-semibold tracking-wide">Promoções Previstas</p>
            <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-0.5">
              {edition.promotedClubs.length} / {edition.totalPromotions} equipas
            </p>
          </div>
        </div>
      </section>

      {feedback && (
        <div className="px-4 py-3 rounded-md bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* New Edition Form (Admin only) */}
      {canEdit && showNewEditionForm && (
        <form
          onSubmit={handleCreateEdition}
          className="bg-white border border-[#E4E6EB] rounded-md p-4 flex flex-col sm:flex-row sm:items-end gap-3 shadow-xs"
        >
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[11px] font-bold text-[#374151] mb-1">
              Nome da Edição
            </label>
            <input
              type="text"
              value={newSeasonLabel}
              onChange={(e) => setNewSeasonLabel(e.target.value)}
              placeholder="Ex.: Apuramento 2028/29 → Moçambola 2029"
              className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded bg-white"
            />
          </div>
          <div className="w-36">
            <label className="block text-[11px] font-bold text-[#374151] mb-1">
              Moçambola Alvo
            </label>
            <input
              type="text"
              value={newTargetSeason}
              onChange={(e) => setNewTargetSeason(e.target.value)}
              placeholder="2029"
              className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded bg-white"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded bg-[#0B6633] hover:bg-[#095329] text-white text-xs font-bold cursor-pointer"
            >
              Criar Edição
            </button>
            <button
              type="button"
              onClick={() => setShowNewEditionForm(false)}
              className="px-3 py-2 rounded border border-[#CBD5E1] text-xs font-semibold text-[#374151] cursor-pointer"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* 6-Step Pathway Navigation */}
      <section className="bg-white border border-[#E4E6EB] rounded-md p-3 sm:p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <p className="text-xs font-extrabold uppercase tracking-wide text-[#111318]">
            Etapas do Percurso para o Moçambola
          </p>
          {activeStage !== 'all' && (
            <button
              type="button"
              onClick={() => setActiveStage('all')}
              className="text-[11px] font-bold text-[#0B6633] hover:underline cursor-pointer"
            >
              Ver todas as etapas
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-2">
          {STAGES.map((st) => {
            const isSelected = activeStage === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => setActiveStage((prev) => (prev === st.id ? 'all' : st.id))}
                className={`text-start p-2.5 rounded-md border transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[#0B6633] border-[#0B6633] text-white shadow-xs'
                    : 'bg-[#FAFAFA] border-[#E4E6EB] hover:border-[#0B6633]/50 text-[#111318]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      isSelected ? 'text-[#F5C518]' : 'text-[#0B6633]'
                    }`}
                  >
                    Etapa {st.step}
                  </span>
                  <ArrowRight className={`w-3 h-3 ${isSelected ? 'text-white' : 'text-[#9CA3AF]'}`} />
                </div>
                <p className="font-display font-bold text-xs leading-snug">{st.label}</p>
                <p className={`text-[10px] mt-0.5 leading-snug ${isSelected ? 'text-emerald-100' : 'text-[#5A6270]'}`}>
                  {st.shortDesc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Regulamento Configurável da Época */}
      <section className="bg-white border border-[#E4E6EB] rounded-md p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E4E6EB]">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-[#0B6633]" />
            <h2 className="font-display font-bold text-base text-[#111318]">
              Regulamento da Época (Configurável)
            </h2>
          </div>
          <span className="text-[11px] font-semibold text-[#5A6270]">
            Sem regras fixas permanentes — ajustável a cada edição pela FMF
          </span>
        </div>

        {canEdit ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-[#374151] mb-1">
                  Vagas padrão por província
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    max={8}
                    value={edition.defaultTeamsPerProvince}
                    onChange={(e) =>
                      updateEdition((curr) => ({
                        ...curr,
                        defaultTeamsPerProvince: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-20 px-2.5 py-1.5 text-xs font-bold border border-[#CBD5E1] rounded tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={() => applyDefaultQuotaToAll(edition.defaultTeamsPerProvince)}
                    className="px-2.5 py-1.5 rounded bg-[#F1F5F9] hover:bg-[#E2E8F0] text-[11px] font-bold text-[#111318] cursor-pointer"
                  >
                    Aplicar a todas
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#374151] mb-1">
                  Promoções por região
                </label>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={edition.promotionsPerRegion}
                  onChange={(e) => {
                    const val = Math.max(0, Number(e.target.value) || 0);
                    updateEdition((curr) => ({
                      ...curr,
                      promotionsPerRegion: val,
                      totalPromotions: val * 3,
                    }));
                  }}
                  className="w-full px-2.5 py-1.5 text-xs font-bold border border-[#CBD5E1] rounded tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#374151] mb-1">
                  Total de promoções na época
                </label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={edition.totalPromotions}
                  onChange={(e) =>
                    updateEdition((curr) => ({
                      ...curr,
                      totalPromotions: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-bold border border-[#CBD5E1] rounded tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-[#374151] mb-1">
                  Formato da Final Regional
                </label>
                <select
                  value={edition.finalLegs}
                  onChange={(e) =>
                    updateEdition((curr) => ({
                      ...curr,
                      finalLegs: Number(e.target.value) === 1 ? 1 : 2,
                    }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs font-bold border border-[#CBD5E1] rounded bg-white cursor-pointer"
                >
                  <option value={2}>A duas mãos (Ida e Volta)</option>
                  <option value={1}>Mão única (Campo neutro / Sorteio)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-[#374151] mb-1">
                Nota regulamentar da edição
              </label>
              <textarea
                rows={2}
                value={edition.regulationsNote || ''}
                onChange={(e) =>
                  updateEdition((curr) => ({ ...curr, regulationsNote: e.target.value }))
                }
                className="w-full px-3 py-2 text-xs border border-[#CBD5E1] rounded bg-white"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  const res = autoPullAccessQualifiers(edition.id);
                  flash(res.message);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0B6633] hover:bg-[#095329] text-white text-xs font-bold cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" /> Identificar Apurados Automaticamente
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = generateAccessRegionalFinals(edition.id);
                  flash(res.message);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-bold cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Gerar Finais Regionais
              </button>
              <button
                type="button"
                onClick={() => {
                  const res = applyAccessPromotions(edition.id);
                  flash(res.message);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#B45309] hover:bg-[#92400E] text-white text-xs font-bold cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" /> Registar Equipas Promovidas
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <p className="text-xs text-[#374151] leading-relaxed">
              {edition.regulationsNote}
            </p>
            <div className="flex items-center gap-4 text-xs font-bold text-[#111318] shrink-0">
              <span className="tabular-nums">Padrão: {edition.defaultTeamsPerProvince} / província</span>
              <span className="tabular-nums">Promoções: {edition.totalPromotions} ({edition.promotionsPerRegion}/região)</span>
              <span>Final: {edition.finalLegs === 2 ? '2 mãos' : '1 mão'}</span>
            </div>
          </div>
        )}
      </section>

      {/* Etapas 1 & 2 — Campeonatos Provinciais e Qualificação */}
      {(showSection('provincial') || showSection('qualification')) && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display font-extrabold text-xl text-[#111318]">
                Etapas 1 e 2 · Campeonatos Provinciais e Qualificação
              </h2>
              <p className="text-xs text-[#5A6270]">
                Distribuição das 11 províncias pelas 3 regiões nacionais. O número de equipas qualificadas
                por província é definido individualmente para cada edição.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {ACCESS_REGIONS.map((region) => {
              const style = REGION_STYLE[region];
              const quotas = edition.provincialQuotas.filter((pq) => pq.region === region);
              return (
                <div
                  key={region}
                  className="bg-white border border-[#E4E6EB] rounded-md overflow-hidden shadow-xs flex flex-col"
                >
                  <div className={`px-4 py-3 border-b border-[#E4E6EB] flex items-center justify-between ${style.bg}`}>
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${style.badge}`}>
                        Região {region}
                      </span>
                      <span className="text-[11px] font-semibold text-[#5A6270]">
                        {REGION_PROVINCES[region].length} províncias
                      </span>
                    </div>
                  </div>

                  <div className="divide-y divide-[#E4E6EB] flex-1">
                    {quotas.map((pq) => {
                      const isEditing = editingProvince === pq.province;
                      const isTeteExample = pq.province === 'Tete' && Boolean(pq.sampleClubs?.length);
                      return (
                        <div key={pq.province} className={`p-3.5 space-y-2 ${isTeteExample ? 'bg-amber-50/40' : ''}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <MapPin className={`w-3.5 h-3.5 shrink-0 ${style.accent}`} />
                                <h3 className="font-display font-bold text-sm text-[#111318] truncate">
                                  {pq.province}
                                </h3>
                              </div>
                              {pq.championName && (
                                <p className="text-[11px] text-[#374151] mt-0.5">
                                  Campeão: <strong>{pq.championName}</strong>
                                  {typeof pq.championPoints === 'number' && (
                                    <span className="tabular-nums font-bold text-[#0B6633]">
                                      {' '}({pq.championPoints} pts)
                                    </span>
                                  )}
                                  {pq.totalTeams ? ` · ${pq.totalTeams} equipas` : ''}
                                </p>
                              )}
                            </div>

                            {canEdit ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <span className="text-[10px] font-semibold text-[#5A6270]">Vagas:</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={8}
                                  aria-label={`Vagas para ${pq.province}`}
                                  value={pq.quota}
                                  onChange={(e) =>
                                    handleUpdateProvinceQuota(pq.province, {
                                      quota: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-12 px-1.5 py-1 text-xs font-bold border border-[#CBD5E1] rounded text-center tabular-nums"
                                />
                              </div>
                            ) : (
                              <span className="text-[11px] font-bold text-[#374151] tabular-nums shrink-0">
                                {pq.quota} vaga{pq.quota === 1 ? '' : 's'}
                              </span>
                            )}
                          </div>

                          {/* Qualified Clubs */}
                          {pq.qualifiedClubNames.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {pq.qualifiedClubNames.map((name, idx) => {
                                const club = findClubByNameOrId(undefined, name);
                                return (
                                  <button
                                    key={`${pq.province}-${name}-${idx}`}
                                    type="button"
                                    onClick={() => club && onSelectClub?.(club.id)}
                                    className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border border-[#E4E6EB] bg-white text-[11px] font-bold text-[#111318] ${
                                      club && onSelectClub ? 'hover:border-[#0B6633] cursor-pointer' : 'cursor-default'
                                    }`}
                                  >
                                    {club ? (
                                      <ClubCrest
                                        clubId={club.id}
                                        shortName={club.shortName}
                                        primaryColor={club.primaryColor}
                                        secondaryColor={club.secondaryColor}
                                        shieldStyle={club.shieldStyle}
                                        logoUrl={club.logoUrl}
                                        size={18}
                                      />
                                    ) : (
                                      <Shield className="w-3.5 h-3.5 text-[#5A6270]" />
                                    )}
                                    <span>{name}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ) : (
                            <p className="text-[11px] text-[#6B7280] italic">
                              Sem equipas apuradas registadas até ao momento.
                            </p>
                          )}

                          {pq.standings && pq.standings.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStandingsProvince(pq.province);
                                const el = document.getElementById('provincial-standings-panel');
                                el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#1D4ED8] hover:underline cursor-pointer"
                            >
                              <Trophy className="w-3 h-3" /> Ver classificação ({pq.standings.length})
                            </button>
                          )}

                          {!pq.standings?.length && isTeteExample && pq.sampleClubs && (
                            <div className="rounded bg-white border border-amber-200 p-2 text-[11px] text-[#374151]">
                              <p className="font-bold text-amber-900 mb-1">
                                Equipas participantes em destaque (Tete 2026):
                              </p>
                              <p className="leading-relaxed">
                                {pq.sampleClubs.join(' · ')}
                              </p>
                            </div>
                          )}

                          {pq.notes && (
                            <p className="text-[10.5px] text-[#5A6270] leading-snug">{pq.notes}</p>
                          )}

                          {canEdit && (
                            <div className="pt-1">
                              {isEditing ? (
                                <div className="space-y-1.5 bg-[#F8FAFC] p-2 rounded border border-[#E2E8F0]">
                                  <label className="block text-[10px] font-bold text-[#374151]">
                                    Equipas apuradas (separadas por vírgula)
                                  </label>
                                  <input
                                    type="text"
                                    value={provinceDraftClubs}
                                    onChange={(e) => setProvinceDraftClubs(e.target.value)}
                                    placeholder="Ex.: Planície de Mpáduè, AD Chingale"
                                    className="w-full px-2 py-1 text-xs border border-[#CBD5E1] rounded bg-white"
                                  />
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const names = provinceDraftClubs
                                          .split(',')
                                          .map((s) => s.trim())
                                          .filter(Boolean);
                                        handleUpdateProvinceQuota(pq.province, {
                                          qualifiedClubNames: names,
                                        });
                                        setEditingProvince(null);
                                        flash(`Apurados de ${pq.province} atualizados.`);
                                      }}
                                      className="px-2.5 py-1 rounded bg-[#0B6633] text-white text-[10.5px] font-bold cursor-pointer"
                                    >
                                      Guardar
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingProvince(null)}
                                      className="px-2.5 py-1 rounded border border-[#CBD5E1] text-[10.5px] font-semibold cursor-pointer"
                                    >
                                      Cancelar
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingProvince(pq.province);
                                    setProvinceDraftClubs(pq.qualifiedClubNames.join(', '));
                                  }}
                                  className="text-[11px] font-bold text-[#0B6633] hover:underline cursor-pointer"
                                >
                                  Editar equipas apuradas
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Classificações Provinciais Detalhadas */}
          {(() => {
            const provincesWithStandings = edition.provincialQuotas.filter(
              (pq) => pq.standings && pq.standings.length > 0
            );
            if (provincesWithStandings.length === 0) return null;
            const currentPQ =
              provincesWithStandings.find((pq) => pq.province === selectedStandingsProvince) ||
              provincesWithStandings[0];
            const rows = currentPQ.standings || [];
            const hasFullWDL = rows.some(
              (r) => typeof r.won === 'number' || typeof r.drawn === 'number' || typeof r.lost === 'number'
            );
            const hasGoals = rows.some(
              (r) => typeof r.gf === 'number' || typeof r.ga === 'number'
            );
            const regStyle = REGION_STYLE[currentPQ.region];

            return (
              <div
                id="provincial-standings-panel"
                className="bg-white border border-[#E4E6EB] rounded-md overflow-hidden shadow-xs"
              >
                <div className="px-4 py-3 border-b border-[#E4E6EB] bg-[#FAFAFA] flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${regStyle.badge}`}>
                          Região {currentPQ.region}
                        </span>
                        <h3 className="font-display font-extrabold text-base text-[#111318]">
                          {currentPQ.competitionTitle || `Classificação Provincial · ${currentPQ.province}`}
                        </h3>
                      </div>
                      {(currentPQ.sourceLabel || currentPQ.standingsIsPartial) && (
                        <p className="text-[11px] text-[#5A6270] mt-1">
                          {currentPQ.sourceLabel ? `Fonte: ${currentPQ.sourceLabel}` : ''}
                          {currentPQ.sourceLabel && currentPQ.standingsIsPartial ? ' · ' : ''}
                          {currentPQ.standingsIsPartial
                            ? 'Dados parciais conforme publicação oficial consultada.'
                            : ''}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Province tabs */}
                  <div className="flex flex-wrap gap-1.5">
                    {provincesWithStandings.map((pq) => {
                      const active = pq.province === currentPQ.province;
                      return (
                        <button
                          key={pq.province}
                          type="button"
                          onClick={() => setSelectedStandingsProvince(pq.province)}
                          className={`px-3 py-1.5 rounded text-xs font-bold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#0B6633] text-white'
                              : 'bg-white border border-[#CBD5E1] text-[#374151] hover:bg-[#F3F4F6]'
                          }`}
                        >
                          {pq.province}
                          <span className={`ms-1.5 text-[10px] tabular-nums ${active ? 'text-emerald-100' : 'text-[#6B7280]'}`}>
                            ({pq.standings?.length || 0})
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Highlights strip */}
                {currentPQ.highlights && currentPQ.highlights.length > 0 && (
                  <div className="px-4 py-2.5 bg-emerald-50/50 border-b border-[#E4E6EB] flex flex-wrap gap-x-5 gap-y-1 text-[11px] font-semibold text-[#064E27]">
                    {currentPQ.highlights.map((h, idx) => (
                      <span key={idx} className="inline-flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                        {h}
                      </span>
                    ))}
                  </div>
                )}

                {/* Standings Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[10.5px] uppercase tracking-wider text-[#5A6270] bg-[#F8FAFC] border-b border-[#E4E6EB]">
                        <th className="py-2.5 px-3 text-start w-12">Pos.</th>
                        <th className="py-2.5 px-3 text-start">Equipa</th>
                        <th className="py-2.5 px-2 text-center">J</th>
                        {hasFullWDL && (
                          <>
                            <th className="py-2.5 px-2 text-center">V</th>
                            <th className="py-2.5 px-2 text-center">E</th>
                            <th className="py-2.5 px-2 text-center">D</th>
                          </>
                        )}
                        {hasGoals && (
                          <>
                            <th className="py-2.5 px-2 text-center">GM</th>
                            <th className="py-2.5 px-2 text-center">GS</th>
                            <th className="py-2.5 px-2 text-center">DG</th>
                          </>
                        )}
                        <th className="py-2.5 px-3 text-center font-extrabold text-[#111318]">Pts</th>
                        <th className="py-2.5 px-3 text-start hidden sm:table-cell">Estado / Nota</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E6EB]">
                      {rows.map((row) => {
                        const club = findClubByNameOrId(row.clubId, row.clubName);
                        const isChampion = row.position === 1;
                        const isQualified = currentPQ.qualifiedClubNames.some(
                          (q) => q.toLowerCase().trim() === row.clubName.toLowerCase().trim()
                        );
                        const gdValue =
                          typeof row.gd === 'number'
                            ? row.gd
                            : typeof row.gf === 'number' && typeof row.ga === 'number'
                            ? row.gf - row.ga
                            : undefined;

                        return (
                          <tr
                            key={`${currentPQ.province}-${row.position}-${row.clubName}`}
                            className={
                              isChampion
                                ? 'bg-amber-50/60'
                                : isQualified
                                ? 'bg-emerald-50/40'
                                : 'bg-white hover:bg-[#FAFAFA]'
                            }
                          >
                            <td className="py-2 px-3 font-bold tabular-nums">
                              <span
                                className={`inline-flex items-center justify-center w-6 h-6 rounded text-[11px] font-extrabold ${
                                  isChampion
                                    ? 'bg-[#D97706] text-white'
                                    : isQualified
                                    ? 'bg-[#0B6633] text-white'
                                    : 'text-[#5A6270]'
                                }`}
                              >
                                {row.position}.º
                              </span>
                            </td>
                            <td className="py-2 px-3">
                              <button
                                type="button"
                                onClick={() => club && onSelectClub?.(club.id)}
                                className={`flex items-center gap-2 text-start min-w-[170px] ${
                                  club && onSelectClub ? 'hover:text-[#0B6633] cursor-pointer' : 'cursor-default'
                                }`}
                              >
                                {club ? (
                                  <ClubCrest
                                    clubId={club.id}
                                    shortName={club.shortName}
                                    primaryColor={club.primaryColor}
                                    secondaryColor={club.secondaryColor}
                                    shieldStyle={club.shieldStyle}
                                    logoUrl={club.logoUrl}
                                    size={22}
                                  />
                                ) : (
                                  <Shield className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                                )}
                                <span className={`font-bold ${isChampion ? 'text-[#111318]' : 'text-[#1F2937]'}`}>
                                  {row.clubName}
                                </span>
                              </button>
                            </td>
                            <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                              {typeof row.played === 'number' ? row.played : '—'}
                            </td>
                            {hasFullWDL && (
                              <>
                                <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                                  {typeof row.won === 'number' ? row.won : '—'}
                                </td>
                                <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                                  {typeof row.drawn === 'number' ? row.drawn : '—'}
                                </td>
                                <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                                  {typeof row.lost === 'number' ? row.lost : '—'}
                                </td>
                              </>
                            )}
                            {hasGoals && (
                              <>
                                <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                                  {typeof row.gf === 'number' ? row.gf : '—'}
                                </td>
                                <td className="py-2 px-2 text-center tabular-nums text-[#374151]">
                                  {typeof row.ga === 'number' ? row.ga : '—'}
                                </td>
                                <td className="py-2 px-2 text-center tabular-nums font-semibold text-[#374151]">
                                  {typeof gdValue === 'number'
                                    ? gdValue > 0
                                      ? `+${gdValue}`
                                      : gdValue
                                    : '—'}
                                </td>
                              </>
                            )}
                            <td className="py-2 px-3 text-center tabular-nums font-extrabold text-[#0B6633] text-[13px]">
                              {typeof row.points === 'number' ? row.points : '—'}
                            </td>
                            <td className="py-2 px-3 text-[11px] text-[#5A6270] hidden sm:table-cell">
                              {row.note ? (
                                <span
                                  className={
                                    isChampion
                                      ? 'font-bold text-[#92400E]'
                                      : isQualified
                                      ? 'font-bold text-[#0B6633]'
                                      : ''
                                  }
                                >
                                  {row.note}
                                </span>
                              ) : isQualified ? (
                                <span className="font-bold text-[#0B6633]">Apurado</span>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {currentPQ.notes && (
                  <div className="px-4 py-2.5 bg-[#FAFAFA] border-t border-[#E4E6EB] text-[11px] text-[#5A6270]">
                    {currentPQ.notes}
                  </div>
                )}
              </div>
            );
          })()}
        </section>
      )}

      {/* Etapa 3 — Poule de Apuramento Regional (Séries A e B) */}
      {showSection('poule') && (
        <section className="bg-white border border-[#E4E6EB] rounded-md p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-[#E4E6EB] pb-3">
            <div>
              <h2 className="font-display font-extrabold text-xl text-[#111318]">
                Etapa 3 · Poule de Apuramento Regional (Séries A e B)
              </h2>
              <p className="text-xs text-[#5A6270]">
                O 1.º classificado da Série A e o 1.º classificado da Série B de cada região avançam para a Final Regional.
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {ACCESS_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  onClick={() => {
                    setActiveRegionTab(region);
                    setNewClubForm((prev) => ({
                      ...prev,
                      region,
                      province: REGION_PROVINCES[region][0],
                    }));
                  }}
                  className={`px-3.5 py-1.5 rounded text-xs font-extrabold cursor-pointer transition-colors ${
                    activeRegionTab === region
                      ? REGION_STYLE[region].badge
                      : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>
          </div>

          {canEdit && (
            <form
              onSubmit={handleAddPouleClub}
              className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-md p-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end"
            >
              <div className="lg:col-span-2">
                <label className="block text-[10.5px] font-bold text-[#374151] mb-1">
                  Adicionar clube à Região {activeRegionTab}
                </label>
                <input
                  type="text"
                  value={newClubForm.clubName}
                  onChange={(e) => setNewClubForm((p) => ({ ...p, clubName: e.target.value }))}
                  placeholder="Nome do clube"
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                />
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-[#374151] mb-1">Província</label>
                <select
                  value={newClubForm.province}
                  onChange={(e) => setNewClubForm((p) => ({ ...p, province: e.target.value }))}
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                >
                  {REGION_PROVINCES[activeRegionTab].map((prov) => (
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[10.5px] font-bold text-[#374151] mb-1">Série</label>
                <select
                  value={newClubForm.series}
                  onChange={(e) =>
                    setNewClubForm((p) => ({ ...p, series: e.target.value as AccessSeries }))
                  }
                  className="w-full px-2.5 py-1.5 text-xs border border-[#CBD5E1] rounded bg-white"
                >
                  <option value="A">Série A</option>
                  <option value="B">Série B</option>
                </select>
              </div>
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-[#0B6633] hover:bg-[#095329] text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Adicionar
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            {(['A', 'B'] as AccessSeries[]).map((series) => {
              const rows = sortPouleStandings(
                edition.pouleEntries.filter(
                  (e) => e.region === activeRegionTab && e.series === series
                )
              );
              return (
                <div
                  key={series}
                  className="border border-[#E4E6EB] rounded-md overflow-hidden"
                >
                  <div className="px-3.5 py-2.5 bg-[#FAFAFA] border-b border-[#E4E6EB] flex items-center justify-between">
                    <h3 className="font-display font-bold text-sm text-[#111318]">
                      Região {activeRegionTab} — Série {series}
                    </h3>
                    <span className="text-[11px] font-semibold text-[#5A6270] tabular-nums">
                      {rows.length} equipa{rows.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  {rows.length === 0 ? (
                    <div className="p-6 text-center text-xs text-[#6B7280]">
                      Nenhuma equipa atribuída à Série {series} da Região {activeRegionTab}.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="text-[10.5px] uppercase tracking-wider text-[#5A6270] bg-[#F8FAFC] border-b border-[#E4E6EB]">
                            <th className="py-2 px-2.5 text-start">#</th>
                            <th className="py-2 px-2.5 text-start">Clube</th>
                            <th className="py-2 px-1.5 text-center">J</th>
                            <th className="py-2 px-1.5 text-center">V</th>
                            <th className="py-2 px-1.5 text-center">E</th>
                            <th className="py-2 px-1.5 text-center">D</th>
                            <th className="py-2 px-1.5 text-center">GM</th>
                            <th className="py-2 px-1.5 text-center">GS</th>
                            <th className="py-2 px-1.5 text-center">DG</th>
                            <th className="py-2 px-2 text-center font-extrabold text-[#111318]">Pts</th>
                            {canEdit && <th className="py-2 px-1.5 text-center">Ação</th>}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E4E6EB]">
                          {rows.map((row, idx) => {
                            const club = findClubByNameOrId(row.clubId, row.clubName);
                            const isLeader = idx === 0;
                            const gd = row.gf - row.ga;
                            return (
                              <tr
                                key={row.id}
                                className={isLeader ? 'bg-emerald-50/50' : 'bg-white'}
                              >
                                <td className="py-2 px-2.5 font-bold tabular-nums">
                                  <span
                                    className={`inline-flex items-center justify-center w-5 h-5 rounded text-[10.5px] ${
                                      isLeader
                                        ? 'bg-[#0B6633] text-white'
                                        : 'text-[#5A6270]'
                                    }`}
                                  >
                                    {idx + 1}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5">
                                  <div className="flex items-center gap-2 min-w-[140px]">
                                    {club ? (
                                      <ClubCrest
                                        clubId={club.id}
                                        shortName={club.shortName}
                                        primaryColor={club.primaryColor}
                                        secondaryColor={club.secondaryColor}
                                        shieldStyle={club.shieldStyle}
                                        logoUrl={club.logoUrl}
                                        size={22}
                                      />
                                    ) : (
                                      <Shield className="w-4 h-4 text-[#9CA3AF] shrink-0" />
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-bold text-[#111318] truncate">{row.clubName}</p>
                                      <p className="text-[10px] text-[#5A6270]">{row.province}</p>
                                    </div>
                                  </div>
                                </td>
                                <td className="py-2 px-1.5 text-center tabular-nums">{row.played}</td>
                                {(['won', 'drawn', 'lost', 'gf', 'ga'] as const).map((field) => (
                                  <td key={field} className="py-2 px-1 text-center tabular-nums">
                                    {canEdit ? (
                                      <input
                                        type="number"
                                        min={0}
                                        value={row[field]}
                                        onChange={(e) =>
                                          handleUpdatePouleEntry(row.id, {
                                            [field]: Math.max(0, Number(e.target.value) || 0),
                                          })
                                        }
                                        className="w-10 px-1 py-0.5 text-center border border-[#CBD5E1] rounded bg-white text-[11px] tabular-nums"
                                      />
                                    ) : (
                                      row[field]
                                    )}
                                  </td>
                                ))}
                                <td className="py-2 px-1.5 text-center tabular-nums font-semibold">
                                  {gd > 0 ? `+${gd}` : gd}
                                </td>
                                <td className="py-2 px-2 text-center tabular-nums font-extrabold text-[#0B6633]">
                                  {canEdit ? (
                                    <input
                                      type="number"
                                      min={0}
                                      value={row.points}
                                      onChange={(e) =>
                                        handleUpdatePouleEntry(row.id, {
                                          points: Math.max(0, Number(e.target.value) || 0),
                                        })
                                      }
                                      className="w-11 px-1 py-0.5 text-center border border-[#0B6633]/40 rounded bg-white text-[11px] font-extrabold tabular-nums"
                                    />
                                  ) : (
                                    row.points
                                  )}
                                </td>
                                {canEdit && (
                                  <td className="py-2 px-1.5 text-center">
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePouleEntry(row.id)}
                                      title="Remover equipa"
                                      className="p-1 text-[#DC2626] hover:bg-red-50 rounded cursor-pointer"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Etapa 4 — Finais Regionais */}
      {showSection('final') && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="font-display font-extrabold text-xl text-[#111318]">
                Etapa 4 · Finais Regionais ({edition.finalLegs === 2 ? 'Duas Mãos' : 'Mão Única'})
              </h2>
              <p className="text-xs text-[#5A6270]">
                O vencedor da Série A enfrenta o vencedor da Série B em cada região. O vencedor garante o acesso ao Moçambola.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {ACCESS_REGIONS.map((region) => {
              const fin = edition.regionalFinals[region] || { region, status: 'pendente' };
              const style = REGION_STYLE[region];
              const summary = computeTwoLegSummary(fin, edition.finalLegs);
              const clubA = findClubByNameOrId(fin.seriesAWinnerClubId, fin.seriesAWinnerName);
              const clubB = findClubByNameOrId(fin.seriesBWinnerClubId, fin.seriesBWinnerName);

              return (
                <div
                  key={region}
                  className="bg-white border border-[#E4E6EB] rounded-md overflow-hidden shadow-xs flex flex-col"
                >
                  <div className={`px-4 py-2.5 border-b border-[#E4E6EB] flex items-center justify-between ${style.bg}`}>
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${style.badge}`}>
                      Final {region}
                    </span>
                    <span className="text-[11px] font-bold text-[#374151] capitalize">
                      {fin.status === 'concluida'
                        ? 'Concluída'
                        : fin.status === 'agendada'
                        ? 'Agendada'
                        : 'Pendente'}
                    </span>
                  </div>

                  <div className="p-4 space-y-3 flex-1">
                    {/* Teams matchup */}
                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
                      <div className="flex flex-col items-center gap-1 min-w-0">
                        {clubA ? (
                          <ClubCrest
                            clubId={clubA.id}
                            shortName={clubA.shortName}
                            primaryColor={clubA.primaryColor}
                            secondaryColor={clubA.secondaryColor}
                            shieldStyle={clubA.shieldStyle}
                            logoUrl={clubA.logoUrl}
                            size={34}
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center">
                            <Shield className="w-4 h-4 text-[#9CA3AF]" />
                          </div>
                        )}
                        <p className="text-[11px] font-bold text-[#111318] leading-tight">
                          {fin.seriesAWinnerName || '1.º Série A'}
                        </p>
                      </div>

                      <div className="text-xs font-extrabold text-[#5A6270]">
                        {summary.totalA !== null && summary.totalB !== null ? (
                          <div className="px-2 py-1 rounded bg-[#F3F4F6] text-[#111318] tabular-nums">
                            {summary.totalA} – {summary.totalB}
                          </div>
                        ) : (
                          'VS'
                        )}
                      </div>

                      <div className="flex flex-col items-center gap-1 min-w-0">
                        {clubB ? (
                          <ClubCrest
                            clubId={clubB.id}
                            shortName={clubB.shortName}
                            primaryColor={clubB.primaryColor}
                            secondaryColor={clubB.secondaryColor}
                            shieldStyle={clubB.shieldStyle}
                            logoUrl={clubB.logoUrl}
                            size={34}
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#F3F4F6] flex items-center justify-center">
                            <Shield className="w-4 h-4 text-[#9CA3AF]" />
                          </div>
                        )}
                        <p className="text-[11px] font-bold text-[#111318] leading-tight">
                          {fin.seriesBWinnerName || '1.º Série B'}
                        </p>
                      </div>
                    </div>

                    {/* Editable leg scores in admin mode */}
                    {canEdit && (
                      <div className="space-y-2 pt-2 border-t border-[#E4E6EB] text-[11px]">
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            placeholder="Vencedor Série A"
                            value={fin.seriesAWinnerName || ''}
                            onChange={(e) =>
                              handleUpdateRegionalFinal(region, {
                                seriesAWinnerName: e.target.value,
                              })
                            }
                            className="px-2 py-1 border border-[#CBD5E1] rounded bg-white"
                          />
                          <input
                            type="text"
                            placeholder="Vencedor Série B"
                            value={fin.seriesBWinnerName || ''}
                            onChange={(e) =>
                              handleUpdateRegionalFinal(region, {
                                seriesBWinnerName: e.target.value,
                              })
                            }
                            className="px-2 py-1 border border-[#CBD5E1] rounded bg-white"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[#5A6270]">1.ª mão (A vs B):</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              value={fin.firstLegHomeScore ?? ''}
                              onChange={(e) =>
                                handleUpdateRegionalFinal(region, {
                                  firstLegHomeScore: e.target.value === '' ? undefined : Number(e.target.value),
                                })
                              }
                              className="w-11 px-1 py-0.5 text-center border border-[#CBD5E1] rounded tabular-nums"
                            />
                            <span>–</span>
                            <input
                              type="number"
                              min={0}
                              value={fin.firstLegAwayScore ?? ''}
                              onChange={(e) =>
                                handleUpdateRegionalFinal(region, {
                                  firstLegAwayScore: e.target.value === '' ? undefined : Number(e.target.value),
                                })
                              }
                              className="w-11 px-1 py-0.5 text-center border border-[#CBD5E1] rounded tabular-nums"
                            />
                          </div>
                        </div>

                        {edition.finalLegs === 2 && (
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-[#5A6270]">2.ª mão (B vs A):</span>
                            <div className="flex items-center gap-1">
                              <input
                                type="number"
                                min={0}
                                value={fin.secondLegHomeScore ?? ''}
                                onChange={(e) =>
                                  handleUpdateRegionalFinal(region, {
                                    secondLegHomeScore: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                                className="w-11 px-1 py-0.5 text-center border border-[#CBD5E1] rounded tabular-nums"
                              />
                              <span>–</span>
                              <input
                                type="number"
                                min={0}
                                value={fin.secondLegAwayScore ?? ''}
                                onChange={(e) =>
                                  handleUpdateRegionalFinal(region, {
                                    secondLegAwayScore: e.target.value === '' ? undefined : Number(e.target.value),
                                  })
                                }
                                className="w-11 px-1 py-0.5 text-center border border-[#CBD5E1] rounded tabular-nums"
                              />
                            </div>
                          </div>
                        )}

                        <input
                          type="text"
                          placeholder="Desempate / grandes penalidades (opcional)"
                          value={fin.penaltiesNote || ''}
                          onChange={(e) =>
                            handleUpdateRegionalFinal(region, { penaltiesNote: e.target.value })
                          }
                          className="w-full px-2 py-1 border border-[#CBD5E1] rounded bg-white"
                        />

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111318]">Vencedor:</span>
                          <input
                            type="text"
                            placeholder="Clube promovido"
                            value={fin.winnerName || ''}
                            onChange={(e) =>
                              handleUpdateRegionalFinal(region, {
                                winnerName: e.target.value,
                                status: e.target.value.trim() ? 'concluida' : fin.status,
                              })
                            }
                            className="flex-1 px-2 py-1 border border-[#0B6633]/40 rounded font-bold bg-white"
                          />
                        </div>
                      </div>
                    )}

                    {/* Public Winner Highlight */}
                    {fin.winnerName ? (
                      <div className="rounded-md bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center gap-2 text-xs font-extrabold text-[#0B6633]">
                        <Trophy className="w-4 h-4 text-[#D97706] shrink-0" />
                        <span className="truncate">Promovido: {fin.winnerName}</span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#6B7280] text-center">
                        Aguardando definição dos finalistas regionais.
                      </p>
                    )}

                    {fin.penaltiesNote && (
                      <p className="text-[10.5px] text-[#5A6270] text-center">{fin.penaltiesNote}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Etapa 5 & 6 — Promoção e Moçambola (1.ª Divisão) */}
      {(showSection('promotion') || showSection('mocambola')) && (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Promoção */}
          <div className="xl:col-span-5 bg-white border border-[#E4E6EB] rounded-md p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E4E6EB]">
              <h2 className="font-display font-extrabold text-lg text-[#111318] flex items-center gap-2">
                <Award className="w-5 h-5 text-[#D97706]" />
                Etapa 5 · Equipas Promovidas
              </h2>
              <span className="text-[11px] font-bold text-[#5A6270] tabular-nums">
                Moçambola {edition.targetSeason}
              </span>
            </div>

            {edition.promotedClubs.length === 0 ? (
              <p className="text-xs text-[#6B7280] py-4">
                Ainda não existem equipas promovidas homologadas para o Moçambola {edition.targetSeason}.
              </p>
            ) : (
              <div className="space-y-2.5">
                {edition.promotedClubs.map((pc) => {
                  const club = findClubByNameOrId(pc.clubId, pc.clubName);
                  const style = REGION_STYLE[pc.region];
                  return (
                    <button
                      key={`${pc.region}-${pc.clubName}`}
                      type="button"
                      onClick={() => club && onSelectClub?.(club.id)}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-md border ${style.border} ${style.bg} text-start ${
                        club && onSelectClub ? 'hover:brightness-95 cursor-pointer' : 'cursor-default'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {club ? (
                          <ClubCrest
                            clubId={club.id}
                            shortName={club.shortName}
                            primaryColor={club.primaryColor}
                            secondaryColor={club.secondaryColor}
                            shieldStyle={club.shieldStyle}
                            logoUrl={club.logoUrl}
                            size={36}
                          />
                        ) : (
                          <Trophy className="w-6 h-6 text-[#D97706]" />
                        )}
                        <div className="min-w-0">
                          <p className="font-display font-bold text-sm text-[#111318] truncate">
                            {pc.clubName}
                          </p>
                          <p className="text-[11px] text-[#5A6270]">{pc.province}</p>
                        </div>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase shrink-0 ${style.badge}`}>
                        {pc.region}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="rounded-md bg-[#F8FAFC] border border-[#E2E8F0] p-3 text-[11px] text-[#374151] flex items-start gap-2 mt-2">
              <Info className="w-4 h-4 text-[#0B6633] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>E as equipas que não sobem?</strong> Permanecem fora da 1.ª Divisão. A competição
                em que disputarão a época seguinte depende da sua situação desportiva e do regulamento
                aplicável pela FMF e pela respectiva Associação Provincial.
              </p>
            </div>
          </div>

          {/* Moçambola 1.ª Divisão */}
          <div className="xl:col-span-7 bg-white border border-[#E4E6EB] rounded-md p-4 sm:p-5 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#E4E6EB]">
              <h2 className="font-display font-extrabold text-lg text-[#111318] flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#0B6633]" />
                Etapa 6 · Moçambola (1.ª Divisão Nacional)
              </h2>
              {mocambolaComp && onOpenStandings && (
                <button
                  type="button"
                  onClick={() => onOpenStandings(mocambolaComp.id)}
                  className="text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
                >
                  Ver classificação oficial →
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {mocambolaClubs.map((club) => {
                const isPromoted2027 = ['ldm', 'txp', 'ael'].includes(club.id);
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => onSelectClub?.(club.id)}
                    className={`flex items-center justify-between gap-2.5 p-2.5 rounded-md border text-start transition-colors ${
                      isPromoted2027
                        ? 'border-emerald-300 bg-emerald-50/40'
                        : 'border-[#E4E6EB] bg-white hover:bg-[#FAFAFA]'
                    } ${onSelectClub ? 'cursor-pointer' : 'cursor-default'}`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ClubCrest
                        clubId={club.id}
                        shortName={club.shortName}
                        primaryColor={club.primaryColor}
                        secondaryColor={club.secondaryColor}
                        shieldStyle={club.shieldStyle}
                        logoUrl={club.logoUrl}
                        size={28}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-xs text-[#111318] truncate">{club.name}</p>
                        <p className="text-[10px] text-[#5A6270]">{club.province}</p>
                      </div>
                    </div>
                    {isPromoted2027 && (
                      <span className="text-[10px] font-extrabold text-[#0B6633] uppercase shrink-0">
                        Promovida
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
