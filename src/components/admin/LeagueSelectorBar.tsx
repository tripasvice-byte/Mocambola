import React, { useState } from 'react';
import {
  Building2,
  CheckCircle2,
  ChevronDown,
  GraduationCap,
  Lock,
  MapPin,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { AdminModuleId, LeagueLevel } from '../../types';
import {
  canUserAccessLeague,
  getDefaultAdminModuleForRole,
  getLeagueMeta,
  getUserAllowedLeagues,
  isSystemOwnerRole,
  LEAGUE_LEVELS,
  MOZAMBIQUE_DISTRICTS,
  PROVINCES,
} from '../../utils/football';

const TERRITORIAL_PROVINCES = PROVINCES.filter((p) => p !== 'Nacional');

export const LeagueSelectorDropdownBar: React.FC<{
  onNavigateModule?: (mod: AdminModuleId) => void;
}> = ({ onNavigateModule }) => {
  const {
    state,
    activeUser,
    activeLeagueScope,
    activeLeagueProvince,
    activeLeagueDistrict,
    activeLeagueSchoolId,
    setActiveLeagueScope,
    setLeagueTerritoryFilter,
  } = useMocambola();

  const allowedLeagues = getUserAllowedLeagues(activeUser);
  const leagueMeta = getLeagueMeta(activeLeagueScope);
  const isProvinceLocked =
    activeUser.role !== 'Administrador Global' &&
    Boolean(
      activeUser.province &&
        activeUser.province !== 'Nacional' &&
        (activeUser.entityId?.startsWith('ent-apf-') ||
          activeUser.entityId?.startsWith('ent-adf-') ||
          Boolean(activeUser.district) ||
          Boolean(activeUser.schoolId))
    );
  const isDistrictLocked =
    activeUser.role !== 'Administrador Global' && Boolean(activeUser.district);
  const isSchoolLocked =
    activeUser.role !== 'Administrador Global' && Boolean(activeUser.schoolId);

  const selectedProvince = activeLeagueProvince || '';
  const availableDistricts = selectedProvince
    ? MOZAMBIQUE_DISTRICTS[selectedProvince] || []
    : [];
  const availableSchools = (state.schools || []).filter((sc) => {
    if (selectedProvince && sc.province !== selectedProvince) return false;
    if (activeLeagueDistrict && sc.district !== activeLeagueDistrict) return false;
    return true;
  });

  const handleLeagueChange = (nextLeague: LeagueLevel) => {
    if (!canUserAccessLeague(activeUser, nextLeague)) return;
    setActiveLeagueScope(nextLeague, {
      province: undefined,
      district: undefined,
      schoolId: undefined,
    });
    if (nextLeague === 'escolar' && onNavigateModule) {
      // Keep user in current module if supported, otherwise route gracefully
    }
  };

  return (
    <div className="bg-white border-b border-gray-200 px-4 lg:px-8 py-3 space-y-2.5">
      {/* Independent League Pages Switcher Bar */}
      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-gray-100">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Páginas Independentes por Tipo de Liga">
          {LEAGUE_LEVELS.map((lv) => {
            const allowed = allowedLeagues.includes(lv.id);
            const active = activeLeagueScope === lv.id;
            return (
              <button
                key={lv.id}
                type="button"
                role="tab"
                aria-selected={active}
                disabled={!allowed}
                onClick={() => handleLeagueChange(lv.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-extrabold border transition-all ${
                  active
                    ? `${lv.badgeClass} border-transparent shadow-xs`
                    : allowed
                    ? 'bg-[#F8FAFC] border-gray-200 text-gray-700 hover:border-gray-400 cursor-pointer'
                    : 'bg-gray-50 border-gray-100 text-gray-400 opacity-60 cursor-not-allowed'
                }`}
              >
                {lv.id === 'escolar' ? (
                  <GraduationCap className="w-3.5 h-3.5" />
                ) : (
                  <Trophy className="w-3.5 h-3.5" />
                )}
                <span>{lv.label}</span>
                {!allowed && <Lock className="w-3 h-3" />}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] font-semibold text-gray-500">
          Página Independente: <strong className="text-gray-900">{leagueMeta.label}</strong> · Trata apenas dados desta liga
        </p>
      </div>

      <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* ESCOLHA A LIGA Dropdown */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="admin-league-switcher"
              className="text-[11px] font-extrabold uppercase tracking-wider text-[#1A1A1A] flex items-center gap-1.5"
            >
              <Trophy className="w-3.5 h-3.5 text-[#E84D28]" />
              ESCOLHA A LIGA
            </label>
            <div className="relative">
              <select
                id="admin-league-switcher"
                value={activeLeagueScope}
                onChange={(e) => handleLeagueChange(e.target.value as LeagueLevel)}
                className="appearance-none bg-[#111827] text-white font-bold text-xs pl-3 pr-8 py-2 rounded-md border border-gray-800 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#E84D28]"
              >
                {LEAGUE_LEVELS.map((lv) => {
                  const allowed = allowedLeagues.includes(lv.id);
                  return (
                    <option key={lv.id} value={lv.id} disabled={!allowed}>
                      {lv.label}
                      {!allowed ? ' (Sem permissão)' : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-gray-300 pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          {/* Cascading Província selector for Provincial / Distrital / Escolar */}
          {activeLeagueScope !== 'nacional' && (
            <div className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-gray-400" />
              <select
                value={selectedProvince}
                disabled={isProvinceLocked}
                onChange={(e) =>
                  setLeagueTerritoryFilter({
                    province: e.target.value || undefined,
                    district: undefined,
                    schoolId: undefined,
                  })
                }
                className="bg-gray-50 border border-gray-200 rounded-md px-2.5 py-1.5 text-xs font-semibold text-gray-800 disabled:opacity-70"
              >
                <option value="">Todas as Províncias</option>
                {TERRITORIAL_PROVINCES.map((prov) => (
                  <option key={prov} value={prov}>
                    {prov}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Cascading Distrito selector for Distrital / Escolar */}
          {(activeLeagueScope === 'distrital' || activeLeagueScope === 'escolar') && (
            <div className="flex items-center gap-1.5">
              <select
                value={activeLeagueDistrict || ''}
                disabled={isDistrictLocked}
                onChange={(e) =>
                  setLeagueTerritoryFilter({
                    district: e.target.value || undefined,
                    schoolId: undefined,
                  })
                }
                className="bg-gray-50 border border-gray-200 rounded-md px-2.5 py-1.5 text-xs font-semibold text-gray-800 disabled:opacity-70"
              >
                <option value="">Todos os Distritos</option>
                {(availableDistricts.length > 0
                  ? availableDistricts
                  : Object.values(MOZAMBIQUE_DISTRICTS).flat()
                ).map((dist) => (
                  <option key={dist} value={dist}>
                    {dist}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Escola selector for Jogos Escolares */}
          {activeLeagueScope === 'escolar' && (
            <div className="flex items-center gap-1.5">
              <GraduationCap className="w-3.5 h-3.5 text-[#7C3AED]" />
              <select
                value={activeLeagueSchoolId || ''}
                disabled={isSchoolLocked}
                onChange={(e) =>
                  setLeagueTerritoryFilter({
                    schoolId: e.target.value || undefined,
                  })
                }
                className="bg-gray-50 border border-gray-200 rounded-md px-2.5 py-1.5 text-xs font-semibold text-gray-800 disabled:opacity-70 max-w-[210px]"
              >
                <option value="">Todas as Escolas</option>
                {availableSchools.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.shortName || sc.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Strict Isolation Indicator */}
        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider ${leagueMeta.badgeClass}`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            {leagueMeta.label}
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-gray-500">
            <Lock className="w-3 h-3 text-gray-400" />
            Dados isolados nesta liga
          </span>
          {activeLeagueScope === 'escolar' && onNavigateModule && (
            <button
              onClick={() => onNavigateModule('schools')}
              className="px-2.5 py-1 rounded border border-[#7C3AED]/30 bg-[#7C3AED]/10 text-[#7C3AED] text-[11px] font-bold hover:bg-[#7C3AED]/20 transition-colors cursor-pointer"
            >
              Gerir Escolas
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const PostLoginLeagueModal: React.FC<{
  open: boolean;
  onClose: () => void;
  onSelectLeague: (
    league: LeagueLevel,
    territory?: { province?: string; district?: string; schoolId?: string },
    targetModule?: AdminModuleId
  ) => void;
}> = ({ open, onClose, onSelectLeague }) => {
  const { state, activeUser, activeLeagueScope } = useMocambola();
  const allowedLeagues = getUserAllowedLeagues(activeUser);
  const initialLeague: LeagueLevel = allowedLeagues.includes(activeLeagueScope)
    ? activeLeagueScope
    : allowedLeagues[0] || 'nacional';

  const [chosenLeague, setChosenLeague] = useState<LeagueLevel>(initialLeague);
  const [chosenProvince, setChosenProvince] = useState<string>(
    activeUser.province && activeUser.province !== 'Nacional' && activeUser.province !== 'Maputo'
      ? activeUser.province
      : ''
  );
  const [chosenDistrict, setChosenDistrict] = useState<string>(activeUser.district || '');
  const [chosenSchoolId, setChosenSchoolId] = useState<string>(activeUser.schoolId || '');

  if (!open) return null;

  const isOwner = isSystemOwnerRole(activeUser.role);
  const selectedMeta = getLeagueMeta(chosenLeague);
  const districtOptions = chosenProvince
    ? MOZAMBIQUE_DISTRICTS[chosenProvince] || []
    : Object.values(MOZAMBIQUE_DISTRICTS).flat();
  const schoolOptions = (state.schools || []).filter((sc) => {
    if (chosenProvince && sc.province !== chosenProvince) return false;
    if (chosenDistrict && sc.district !== chosenDistrict) return false;
    return true;
  });

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    const territory =
      chosenLeague === 'nacional'
        ? undefined
        : {
            province: chosenProvince || undefined,
            district:
              chosenLeague === 'distrital' || chosenLeague === 'escolar'
                ? chosenDistrict || undefined
                : undefined,
            schoolId: chosenLeague === 'escolar' ? chosenSchoolId || undefined : undefined,
          };

    const destModule: AdminModuleId = isOwner
      ? 'dashboard'
      : chosenLeague === 'escolar' &&
        (activeUser.role === 'Administrador da Entidade Organizadora' ||
          activeUser.role === 'Gestor de Competição')
      ? 'dashboard'
      : getDefaultAdminModuleForRole(activeUser.role);

    onSelectLeague(chosenLeague, territory, destModule);
  };

  return (
    <div className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200">
        <div className="bg-[#0B0F17] text-white px-6 py-5 flex items-start justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#E84D28]">
              PORTAL ADMINISTRATIVO MOÇAMBOLA
            </p>
            <h2 className="text-xl font-extrabold mt-1">ESCOLHA A LIGA</h2>
            <p className="text-xs text-gray-300 mt-1">
              Bem-vindo, <span className="font-bold text-white">{activeUser.name}</span> ({activeUser.role})
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleConfirm} className="p-6 space-y-4">
          <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-xs text-gray-700">
            Cada competição dispõe de um dashboard administrativo totalmente independente, garantindo a separação rigorosa de clubes, equipas, jogos, resultados, notícias e estatísticas.
          </div>

          <div>
            <label
              htmlFor="post-login-league-select"
              className="block text-xs font-extrabold uppercase tracking-wider text-[#1A1A1A] mb-1.5"
            >
              ESCOLHA A LIGA *
            </label>
            <div className="relative">
              <select
                id="post-login-league-select"
                value={chosenLeague}
                onChange={(e) => {
                  const next = e.target.value as LeagueLevel;
                  setChosenLeague(next);
                  if (next === 'nacional') {
                    setChosenProvince('');
                    setChosenDistrict('');
                    setChosenSchoolId('');
                  }
                }}
                className="w-full appearance-none border-2 border-gray-300 focus:border-[#E84D28] rounded-lg px-3.5 py-2.5 text-sm font-bold text-[#1A1A1A] bg-white pr-10 focus:outline-none"
              >
                {LEAGUE_LEVELS.map((lv) => {
                  const allowed = allowedLeagues.includes(lv.id);
                  return (
                    <option key={lv.id} value={lv.id} disabled={!allowed}>
                      {lv.label} {!allowed ? '— (Sem autorização)' : ''}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-gray-500 pointer-events-none absolute right-3 top-1/2 -translate-y-1/2" />
            </div>
            <p className="text-[11px] text-gray-500 mt-1.5">{selectedMeta.description}</p>
          </div>

          {chosenLeague !== 'nacional' && (
            <div className="grid sm:grid-cols-2 gap-3 pt-1">
              <div>
                <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                  Província
                </label>
                <select
                  value={chosenProvince}
                  disabled={
                    !isOwner &&
                    Boolean(
                      activeUser.province &&
                        activeUser.province !== 'Nacional' &&
                        (activeUser.entityId?.startsWith('ent-apf-') ||
                          activeUser.entityId?.startsWith('ent-adf-') ||
                          activeUser.district ||
                          activeUser.schoolId)
                    )
                  }
                  onChange={(e) => {
                    setChosenProvince(e.target.value);
                    setChosenDistrict('');
                    setChosenSchoolId('');
                  }}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white"
                >
                  <option value="">Todas as Províncias</option>
                  {TERRITORIAL_PROVINCES.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              {(chosenLeague === 'distrital' || chosenLeague === 'escolar') && (
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Distrito
                  </label>
                  <select
                    value={chosenDistrict}
                    disabled={!isOwner && Boolean(activeUser.district)}
                    onChange={(e) => {
                      setChosenDistrict(e.target.value);
                      setChosenSchoolId('');
                    }}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white"
                  >
                    <option value="">Todos os Distritos</option>
                    {districtOptions.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {chosenLeague === 'escolar' && (
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Escola (Opcional)
                  </label>
                  <select
                    value={chosenSchoolId}
                    disabled={!isOwner && Boolean(activeUser.schoolId)}
                    onChange={(e) => setChosenSchoolId(e.target.value)}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-xs font-semibold bg-white"
                  >
                    <option value="">Todas as Escolas</option>
                    {schoolOptions.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.name} ({sc.province} · {sc.district})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* Quick Permission Summary */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-gray-500 pt-1">
            <span className="font-semibold text-gray-700">Ligas autorizadas:</span>
            {allowedLeagues.map((lg) => {
              const m = getLeagueMeta(lg);
              return (
                <span
                  key={lg}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 text-gray-800 font-semibold"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                  {m.shortLabel}
                </span>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-gray-100">
            {isOwner && (
              <button
                type="button"
                onClick={() => onSelectLeague(chosenLeague, undefined, 'platform_config')}
                className="px-3.5 py-2 rounded-lg border border-gray-300 text-xs font-bold text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1.5"
              >
                <Building2 className="w-3.5 h-3.5" />
                Administração da Plataforma
              </button>
            )}
            <button
              type="submit"
              className="px-5 py-2.5 rounded-lg bg-[#E84D28] hover:bg-[#d33e1b] text-white text-xs font-extrabold uppercase tracking-wider transition-colors"
            >
              Aceder à Liga Selecionada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
