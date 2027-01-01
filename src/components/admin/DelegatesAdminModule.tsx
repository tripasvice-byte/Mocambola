import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Edit3,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import { DelegateCategory, MatchDelegate } from '../../types';
import { canEditCompetition, getLeagueMeta, isInternationalMatch, PROVINCES } from '../../utils/football';

const CATEGORIES: DelegateCategory[] = [
  'FMF Nacional',
  'FMF Provincial',
  'FMF Distrital',
  'Comissário CAF/FIFA',
];

const STATUS_META: Record<
  MatchDelegate['status'],
  { label: string; badgeClass: string }
> = {
  ativo: { label: 'Ativo', badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  em_servico: { label: 'Em Serviço', badgeClass: 'bg-blue-100 text-blue-800 border-blue-200' },
  indisponivel: { label: 'Indisponível', badgeClass: 'bg-amber-100 text-amber-800 border-amber-200' },
};

const EMPTY_FORM: Omit<MatchDelegate, 'id'> = {
  name: '',
  category: 'FMF Nacional',
  province: 'Maputo Cidade',
  city: '',
  stadiumIds: [],
  phone: '+258 84 ',
  email: '',
  licenseNumber: '',
  experienceYears: 1,
  matchesAssigned: 0,
  status: 'ativo',
  appointedBy: 'FMF - Conselho de Delegados',
  notes: '',
};

export const DelegatesAdminModule: React.FC = () => {
  const {
    state,
    activeUser,
    saveDelegate,
    deleteDelegate,
    pullOfficialFmfDelegates,
    saveMatch,
    getClub,
    getCompetition,
    getStadium,
    tDate,
  } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const canManage = canEditCompetition(activeUser.role);

  const delegates = useMemo(() => state.delegates || [], [state.delegates]);
  const domesticStadiums = useMemo(
    () =>
      state.stadiums.filter((s) =>
        PROVINCES.filter((p) => p !== 'Nacional').includes(s.province)
      ),
    [state.stadiums]
  );

  const [search, setSearch] = useState('');
  const [provinceFilter, setProvinceFilter] = useState<string>('all');
  const [stadiumFilter, setStadiumFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'table' | 'province'>('province');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<Omit<MatchDelegate, 'id'>>(EMPTY_FORM);

  const stadiumOptionsForFilter = useMemo(() => {
    if (provinceFilter === 'all') return domesticStadiums;
    return domesticStadiums.filter((s) => s.province === provinceFilter);
  }, [domesticStadiums, provinceFilter]);

  const filteredDelegates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return delegates.filter((d) => {
      if (provinceFilter !== 'all' && d.province !== provinceFilter) return false;
      if (stadiumFilter !== 'all' && !d.stadiumIds.includes(stadiumFilter)) return false;
      if (categoryFilter !== 'all' && d.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q) {
        const stadiumNames = d.stadiumIds
          .map((sid) => getStadium(sid)?.name || '')
          .join(' ')
          .toLowerCase();
        const hay = `${d.name} ${d.province} ${d.city || ''} ${d.licenseNumber} ${d.email} ${stadiumNames}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [delegates, provinceFilter, stadiumFilter, categoryFilter, statusFilter, search, getStadium]);

  const groupedByProvince = useMemo(() => {
    const map = new Map<string, MatchDelegate[]>();
    for (const d of filteredDelegates) {
      const list = map.get(d.province) || [];
      list.push(d);
      map.set(d.province, list);
    }
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [filteredDelegates]);

  const provincesCovered = useMemo(
    () => new Set(delegates.map((d) => d.province)).size,
    [delegates]
  );
  const stadiumsCovered = useMemo(() => {
    const s = new Set<string>();
    for (const d of delegates) {
      for (const sid of d.stadiumIds) s.add(sid);
    }
    return s.size;
  }, [delegates]);

  const matchCountByDelegate = useMemo(() => {
    const map = new Map<string, number>();
    for (const m of state.matches) {
      if (m.delegateId) {
        map.set(m.delegateId, (map.get(m.delegateId) || 0) + 1);
      }
    }
    return map;
  }, [state.matches]);

  const upcomingMatches = useMemo(
    () =>
      scoped.matches
        .filter((m) => m.status === 'agendado' && !isInternationalMatch(m, getCompetition, getClub))
        .slice(0, 10),
    [scoped.matches, getCompetition, getClub]
  );

  const handleSyncOfficial = () => {
    const res = pullOfficialFmfDelegates();
    setSyncNotice(res.message);
    window.setTimeout(() => setSyncNotice(null), 6000);
  };

  const openNewForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      province: provinceFilter !== 'all' ? provinceFilter : 'Maputo Cidade',
      stadiumIds: stadiumFilter !== 'all' ? [stadiumFilter] : [],
    });
    setShowForm(true);
  };

  const openEditForm = (del: MatchDelegate) => {
    setEditingId(del.id);
    setForm({
      name: del.name,
      category: del.category,
      province: del.province,
      city: del.city || '',
      stadiumIds: [...(del.stadiumIds || [])],
      phone: del.phone,
      email: del.email,
      licenseNumber: del.licenseNumber,
      experienceYears: del.experienceYears,
      matchesAssigned: del.matchesAssigned,
      status: del.status,
      appointedBy: del.appointedBy,
      notes: del.notes || '',
    });
    setShowForm(true);
  };

  const toggleStadiumSelection = (sid: string) => {
    setForm((prev) => {
      const exists = prev.stadiumIds.includes(sid);
      return {
        ...prev,
        stadiumIds: exists
          ? prev.stadiumIds.filter((id) => id !== sid)
          : [...prev.stadiumIds, sid],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManage || !form.name.trim()) return;
    saveDelegate({
      ...(editingId ? { id: editingId } : {}),
      ...form,
      name: form.name.trim(),
      updatedAt: new Date().toISOString(),
      updatedBy: activeUser.name,
    });
    setSyncNotice(
      editingId
        ? `Dados do delegado "${form.name.trim()}" atualizados com sucesso.`
        : `Novo delegado "${form.name.trim()}" registado no quadro oficial da FMF.`
    );
    setShowForm(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
    window.setTimeout(() => setSyncNotice(null), 5000);
  };

  const stadiumsGroupedForForm = useMemo(() => {
    const provFirst = domesticStadiums.filter((s) => s.province === form.province);
    const others = domesticStadiums.filter((s) => s.province !== form.province);
    return { provFirst, others };
  }, [domesticStadiums, form.province]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl text-[#111318]">
              Delegados de Jogo por Província e Campo
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270] mt-1 max-w-2xl">
            Lista oficial de delegados credenciados pela FMF por província e campo/estádio. Na época 2027/28, apenas o Delegado de Jogo presente no campo pode dar início a cada partida.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canManage && (
            <>
              <button
                type="button"
                onClick={handleSyncOfficial}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#0B6633] hover:bg-[#09542A] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Puxar Lista Oficial FMF
              </button>
              <button
                type="button"
                onClick={openNewForm}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-[#FF4B44] hover:bg-[#E03D37] text-white text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Novo Delegado
              </button>
            </>
          )}
        </div>
      </div>

      {/* Sync / Action Notice */}
      {syncNotice && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-900 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span className="flex-1">{syncNotice}</span>
          <button
            type="button"
            onClick={() => setSyncNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {!canManage && (
        <div className="flex items-center gap-2 px-4 py-2.5 rounded border border-amber-200 bg-amber-50 text-amber-900 text-xs font-medium">
          <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
          <span>
            Modo de consulta. Apenas administradores da FMF (Administrador da Entidade Organizadora ou Gestor de Competição) podem sincronizar, registar ou atualizar delegados.
          </span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6270]">
            Delegados Oficiais
          </p>
          <p className="font-display font-extrabold text-2xl text-[#111318] mt-1 tabular-nums">
            {delegates.length}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6270]">
            Províncias Cobertas
          </p>
          <p className="font-display font-extrabold text-2xl text-[#0B6633] mt-1 tabular-nums">
            {provincesCovered}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6270]">
            Campos / Estádios
          </p>
          <p className="font-display font-extrabold text-2xl text-[#111318] mt-1 tabular-nums">
            {stadiumsCovered}
          </p>
        </div>
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3.5">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6270]">
            Delegados Ativos
          </p>
          <p className="font-display font-extrabold text-2xl text-emerald-700 mt-1 tabular-nums">
            {delegates.filter((d) => d.status === 'ativo' || d.status === 'em_servico').length}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs items-end">
        <label className="lg:col-span-2 block">
          <span className="font-semibold text-[#334155] block mb-1">Pesquisar</span>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Nome, licença, província ou campo..."
              className="w-full border border-[#D1D5DB] rounded pl-8 pr-2.5 py-2"
            />
          </div>
        </label>
        <label className="block">
          <span className="font-semibold text-[#334155] block mb-1">Província</span>
          <select
            value={provinceFilter}
            onChange={(e) => {
              setProvinceFilter(e.target.value);
              setStadiumFilter('all');
            }}
            className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
          >
            <option value="all">Todas as províncias</option>
            {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold text-[#334155] block mb-1">Campo / Estádio</span>
          <select
            value={stadiumFilter}
            onChange={(e) => setStadiumFilter(e.target.value)}
            className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
          >
            <option value="all">Todos os campos</option>
            {stadiumOptionsForFilter.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.province})
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold text-[#334155] block mb-1">Categoria</span>
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
          >
            <option value="all">Todas</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-1.5">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="flex-1 border border-[#D1D5DB] rounded px-2 py-2 bg-white"
          >
            <option value="all">Todos estados</option>
            <option value="ativo">Ativo</option>
            <option value="em_servico">Em Serviço</option>
            <option value="indisponivel">Indisponível</option>
          </select>
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'province' ? 'table' : 'province')}
            className="px-2.5 py-2 border border-[#D1D5DB] rounded bg-[#F8F9FA] hover:bg-[#ECEFF3] font-semibold text-[#111318] whitespace-nowrap cursor-pointer"
            title="Alternar vista"
          >
            {viewMode === 'province' ? 'Tabela' : 'Por Província'}
          </button>
        </div>
      </div>

      {/* Add / Edit Delegate Modal */}
      {showForm && canManage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSubmit}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E4E6EB] rounded-lg shadow-2xl w-full max-w-2xl p-5 space-y-4 my-auto text-xs"
          >
            <div className="flex items-center justify-between border-b border-[#E4E6EB] pb-3">
              <h2 className="font-display font-extrabold text-base text-[#111318]">
                {editingId ? 'Atualizar Delegado Oficial FMF' : 'Registar Novo Delegado Oficial FMF'}
              </h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-[#64748B] hover:text-[#111318] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block sm:col-span-2">
                <span className="font-semibold block mb-1">Nome Completo *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Categoria</span>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value as DelegateCategory })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Estado</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as MatchDelegate['status'] })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  <option value="ativo">Ativo</option>
                  <option value="em_servico">Em Serviço</option>
                  <option value="indisponivel">Indisponível</option>
                </select>
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Província *</span>
                <select
                  value={form.province}
                  onChange={(e) => setForm({ ...form, province: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white"
                >
                  {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Cidade / Distrito</span>
                <input
                  value={form.city || ''}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Ex.: Maputo, Beira, Lichinga"
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Nº de Licença FMF</span>
                <input
                  value={form.licenseNumber}
                  onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                  placeholder="Ex.: FMF-DEL-070/27"
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Anos de Experiência</span>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={form.experienceYears}
                  onChange={(e) => setForm({ ...form, experienceYears: Number(e.target.value) || 0 })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Telefone</span>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block">
                <span className="font-semibold block mb-1">Email Institucional</span>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="font-semibold block mb-1">Entidade de Nomeação</span>
                <input
                  value={form.appointedBy}
                  onChange={(e) => setForm({ ...form, appointedBy: e.target.value })}
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                />
              </label>
            </div>

            <div>
              <span className="font-semibold block mb-1.5">
                Campos / Estádios Afetos ({form.stadiumIds.length} selecionados)
              </span>
              <div className="max-h-40 overflow-y-auto border border-[#D1D5DB] rounded p-2.5 space-y-2 bg-[#F8F9FA]">
                {stadiumsGroupedForForm.provFirst.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase text-[#0B6633] mb-1">
                      Campos em {form.province}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {stadiumsGroupedForForm.provFirst.map((s) => (
                        <label
                          key={s.id}
                          className="flex items-center gap-2 bg-white border border-[#E4E6EB] rounded px-2 py-1.5 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={form.stadiumIds.includes(s.id)}
                            onChange={() => toggleStadiumSelection(s.id)}
                          />
                          <span className="truncate font-medium">{s.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
                <div>
                  <p className="text-[10px] font-bold uppercase text-[#64748B] mb-1">
                    Outros Campos Nacionais
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {stadiumsGroupedForForm.others.map((s) => (
                      <label
                        key={s.id}
                        className="flex items-center gap-2 bg-white border border-[#E4E6EB] rounded px-2 py-1.5 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={form.stadiumIds.includes(s.id)}
                          onChange={() => toggleStadiumSelection(s.id)}
                        />
                        <span className="truncate">
                          {s.name} <span className="text-[#64748B]">({s.province})</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <label className="block">
              <span className="font-semibold block mb-1">Notas / Credenciação</span>
              <textarea
                rows={2}
                value={form.notes || ''}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E4E6EB]">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-3.5 py-2 rounded border border-[#D1D5DB] font-semibold text-[#334155] cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-[#0B6633] hover:bg-[#09542A] text-white font-bold cursor-pointer"
              >
                {editingId ? 'Guardar Alterações' : 'Registar Delegado'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main List */}
      {filteredDelegates.length === 0 ? (
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] p-8 text-center text-xs text-[#64748B]">
          Nenhum delegado encontrado com os filtros aplicados.
        </div>
      ) : viewMode === 'province' ? (
        <div className="space-y-4">
          {groupedByProvince.map(([province, list]) => (
            <div key={province} className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#111318] text-white flex items-center justify-between">
                <span className="font-display font-bold text-sm flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#F5C518]" />
                  {province}
                </span>
                <span className="text-[11px] font-semibold text-white/80">
                  {list.length} {list.length === 1 ? 'delegado' : 'delegados'}
                </span>
              </div>
              <div className="divide-y divide-[#F1F3F5]">
                {list.map((d) => {
                  const st = STATUS_META[d.status];
                  const assignedCount = matchCountByDelegate.get(d.id) || 0;
                  return (
                    <div
                      key={d.id}
                      className="p-3.5 flex flex-wrap items-start justify-between gap-3 hover:bg-[#F8FAFC] text-xs"
                    >
                      <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-[#111318]">{d.name}</span>
                          <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#334155] border border-[#E2E8F0]">
                            {d.category}
                          </span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${st.badgeClass}`}>
                            {st.label}
                          </span>
                          <span className="text-[11px] text-[#64748B] font-mono">
                            {d.licenseNumber}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-[#475569]">
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="w-3 h-3 text-[#0B6633]" />
                            {d.stadiumIds.length > 0
                              ? d.stadiumIds
                                  .map((sid) => getStadium(sid)?.name || sid)
                                  .join(' · ')
                              : 'Sem campo afeto'}
                          </span>
                          {d.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3" /> {d.phone}
                            </span>
                          )}
                          {d.email && (
                            <span className="inline-flex items-center gap-1">
                              <Mail className="w-3 h-3" /> {d.email}
                            </span>
                          )}
                        </div>
                        {d.notes && (
                          <p className="text-[11px] text-[#64748B]">{d.notes}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-semibold text-[#334155] bg-[#F1F5F9] px-2 py-1 rounded tabular-nums">
                          {assignedCount} jogos (27/28)
                        </span>
                        {canManage && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditForm(d)}
                              className="p-1.5 rounded border border-[#D1D5DB] hover:bg-[#F1F5F9] text-[#111318] cursor-pointer"
                              title="Editar delegado"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteDelegate(d.id)}
                              className="p-1.5 rounded border border-red-200 hover:bg-red-50 text-red-600 cursor-pointer"
                              title="Remover delegado"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F8F9FA] text-[#475569] uppercase text-[10px] tracking-wide border-b border-[#E4E6EB]">
              <tr>
                <th className="py-2.5 px-3 text-left">Delegado</th>
                <th className="py-2.5 px-2 text-left">Categoria</th>
                <th className="py-2.5 px-2 text-left">Província</th>
                <th className="py-2.5 px-2 text-left">Campos / Estádios</th>
                <th className="py-2.5 px-2 text-left">Licença</th>
                <th className="py-2.5 px-2 text-left">Estado</th>
                <th className="py-2.5 px-2 text-right">Jogos</th>
                {canManage && <th className="py-2.5 px-3 text-right">Ações</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F5]">
              {filteredDelegates.map((d) => {
                const st = STATUS_META[d.status];
                return (
                  <tr key={d.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-[#111318]">{d.name}</p>
                      <p className="text-[11px] text-[#64748B]">{d.phone}</p>
                    </td>
                    <td className="py-2.5 px-2 font-semibold text-[#0B6633]">{d.category}</td>
                    <td className="py-2.5 px-2 text-[#334155]">{d.province}</td>
                    <td className="py-2.5 px-2 text-[#475569] max-w-[240px]">
                      {d.stadiumIds.map((sid) => getStadium(sid)?.name || sid).join(', ') || '—'}
                    </td>
                    <td className="py-2.5 px-2 font-mono text-[11px] text-[#64748B]">
                      {d.licenseNumber}
                    </td>
                    <td className="py-2.5 px-2">
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${st.badgeClass}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                      {matchCountByDelegate.get(d.id) || 0}
                    </td>
                    {canManage && (
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditForm(d)}
                          className="text-[#111318] hover:text-[#0B6633] mr-2 cursor-pointer"
                          title="Editar"
                        >
                          <Edit3 className="w-3.5 h-3.5 inline" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteDelegate(d.id)}
                          className="text-red-600 hover:text-red-800 cursor-pointer"
                          title="Remover"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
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

      {/* Quick Assignment to Upcoming Matches */}
      <div className="border border-[#E4E6EB] bg-white rounded-[3px] overflow-hidden">
        <div className="px-4 py-2.5 border-b border-[#E4E6EB] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#0B6633]" />
            <span className="font-display font-bold text-sm text-[#111318]">
              Nomeação Rápida para Próximos Jogos
            </span>
          </div>
          <span className="text-[11px] text-[#64748B]">
            Prioriza delegados afetos ao campo e província do jogo
          </span>
        </div>
        <div className="divide-y divide-[#F1F3F5]">
          {upcomingMatches.length === 0 ? (
            <div className="p-4 text-xs text-[#64748B]">
              Sem jogos agendados disponíveis no âmbito atual.
            </div>
          ) : (
            upcomingMatches.map((m) => {
              const home = getClub(m.homeClubId);
              const away = getClub(m.awayClubId);
              const std = getStadium(m.stadiumId);
              const localDels = delegates.filter(
                (d) =>
                  d.stadiumIds.includes(m.stadiumId) ||
                  (std?.province && d.province === std.province)
              );
              const otherDels = delegates.filter(
                (d) => !localDels.some((ld) => ld.id === d.id)
              );
              return (
                <div
                  key={m.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#111318]">
                      {home?.shortName || m.homeClubId} vs {away?.shortName || m.awayClubId}
                      <span className="ml-2 text-[11px] font-medium text-[#64748B]">
                        J{m.round} · {tDate(m.date)} {m.time}
                      </span>
                    </p>
                    <p className="text-[11px] text-[#5A6270]">
                      {std?.name || m.stadiumId} · {std?.province || '—'}
                    </p>
                  </div>
                  <select
                    disabled={!canManage}
                    value={m.delegateId || ''}
                    onChange={(e) => {
                      const picked = delegates.find((d) => d.id === e.target.value);
                      saveMatch({
                        ...m,
                        delegateId: picked?.id,
                        delegateName: picked?.name,
                      });
                    }}
                    className="border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white text-xs min-w-[240px] disabled:opacity-60"
                  >
                    <option value="">Sem delegado nomeado</option>
                    {localDels.length > 0 && (
                      <optgroup label={`Afetos a ${std?.province || 'este campo'}`}>
                        {localDels.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.category})
                          </option>
                        ))}
                      </optgroup>
                    )}
                    {otherDels.length > 0 && (
                      <optgroup label="Outros Delegados FMF">
                        {otherDels.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} — {d.province}
                          </option>
                        ))}
                      </optgroup>
                    )}
                  </select>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
