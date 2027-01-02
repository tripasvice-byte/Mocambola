import React, { useEffect, useState } from 'react';
import { AlertTriangle, Camera, Check, CheckCircle2, Edit3, Lock, Plus, ShieldCheck, Trash2, Upload, User, X } from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { isSafeMediaUrl, processImageFileForPersistence } from '../../services/officialClubsFirestore';
import { useMocambola } from '../../store/MocambolaContext';
import { Club, Coach, Player, PlayerPosition, PlayerRegistrationSource, PlayerStatus, ShieldStyle, Transfer } from '../../types';
import { CURRENT_SEASON, getLeagueMeta, MOZAMBIQUE_DISTRICTS, PROVINCES } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';
import { ClubDataGovernancePanel } from './ClubDataGovernancePanel';
import { ClubProtectionPanel } from './ClubProtectionPanel';

function handleImageUpload(file: File | undefined, onLoaded: (dataUrl: string) => void) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      onLoaded(reader.result);
    }
  };
  reader.readAsDataURL(file);
}

/* 5. GESTÃO DE CLUBES */
export const ClubsAdminModule: React.FC = () => {
  const { state, activeUser, t, saveClub, deleteClub, getStadium } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [clubView, setClubView] = useState<'clubs' | 'photos' | 'staff' | 'verify' | 'sources' | 'protection'>('clubs');
  const [editing, setEditing] = useState<(Omit<Club, 'id'> & { id?: string }) | null>(null);
  const [updateReason, setUpdateReason] = useState('');
  const [confirmClearLogo, setConfirmClearLogo] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [teamPhotoBusy, setTeamPhotoBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const isClubAdmin =
    activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube';
  const visibleClubs = isClubAdmin && activeUser.clubId
    ? scoped.clubs.filter((c) => c.id === activeUser.clubId)
    : scoped.clubs;

  const openEditClub = (c: Club) => {
    setUpdateReason('');
    setConfirmClearLogo(false);
    setModalError(null);
    setFeedback(null);
    setEditing({ ...c });
  };

  const openNew = () => {
    const prov = scoped.province || 'Maputo Cidade';
    const dists = MOZAMBIQUE_DISTRICTS[prov] || [];
    const defaultEntity =
      scoped.scope === 'escolar'
        ? 'ent-escolar'
        : scoped.scope === 'distrital'
        ? state.entities.find((e) => e.level === 'distrital')?.id || 'ent-fmf'
        : scoped.scope === 'provincial'
        ? state.entities.find((e) => e.level === 'provincial')?.id || 'ent-fmf'
        : state.entities[1]?.id || 'ent-lmf';

    setUpdateReason('');
    setConfirmClearLogo(false);
    setModalError(null);
    setFeedback(null);
    setEditing({
      name: '',
      shortName: '',
      city: scoped.district || prov,
      province: prov,
      district: scoped.scope === 'distrital' || scoped.scope === 'escolar' ? scoped.district || dists[0] : undefined,
      schoolId: scoped.scope === 'escolar' ? scoped.schoolId || scoped.schools[0]?.id : undefined,
      isSchoolTeam: scoped.scope === 'escolar',
      leagueScope: scoped.scope,
      founded: 2020,
      primaryColor: '#047857',
      secondaryColor: '#FFFFFF',
      shieldStyle: 'classic',
      stadiumId: scoped.stadiums[0]?.id || state.stadiums[0]?.id || 'std-zimpeto',
      president: '',
      email: '',
      entityId: defaultEntity,
      titles: 0,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.name.trim()) return;
    setModalError(null);
    if (editing.logoUrl && !isSafeMediaUrl(editing.logoUrl)) {
      setModalError('O URL do logótipo é inválido ou inseguro. Use HTTPS ou carregue uma imagem.');
      return;
    }
    if (editing.teamPhotoUrl && !isSafeMediaUrl(editing.teamPhotoUrl)) {
      setModalError('O URL da foto da equipa é inválido ou inseguro. Use HTTPS ou carregue uma imagem.');
      return;
    }
    const res = saveClub(
      {
        ...editing,
        founded: Number(editing.founded) || 2000,
        leagueScope: editing.leagueScope || scoped.scope,
        shortName: (editing.shortName || editing.name.slice(0, 3)).toUpperCase(),
      },
      {
        source: editing.id ? 'manual_authorized' : 'initial_registration',
        reason: updateReason.trim() || undefined,
      }
    );
    if (!res.ok) {
      setModalError(res.error || 'Não foi possível guardar os dados do clube.');
      return;
    }
    setFeedback({
      type: 'ok',
      text: `Todos os dados e logótipo de ${editing.name} foram aplicados no portal público (v${res.version || 1}).`,
    });
    setEditing(null);
    setUpdateReason('');
    setConfirmClearLogo(false);
    setModalError(null);
  };

  const handleDeleteClub = (id: string, name: string) => {
    const res = deleteClub(id);
    if (!res.ok) {
      setFeedback({ type: 'err', text: res.error || 'Sem permissão para remover este clube.' });
    } else {
      setFeedback({
        type: 'ok',
        text: `Clube ${name} removido com cópia de segurança preservada.`,
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">
              Gestão de Clubes, Plantéis e Perfis
            </h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('admin.clubsDesc')}</p>
        </div>
        {!isClubAdmin && clubView === 'clubs' && (
          <button onClick={openNew} className="inline-flex items-center gap-1.5 bg-[#FF4B44] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> {t('admin.newClub')}
          </button>
        )}
      </div>

      {/* Sub-navigation for Real Data Governance */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-[#CBD5E1] pb-2">
        {(
          [
            ['clubs', `Clubes (${visibleClubs.length})`],
            ['photos', 'Fotos / 11 Inicial'],
            ['staff', 'Direcção & Staff'],
            ['verify', 'Verificação & Duplicados'],
            ['sources', 'Fontes & Importação'],
            ['protection', 'Proteção & Backups'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setClubView(id)}
            className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
              clubView === id
                ? 'bg-[#022C16] text-white'
                : 'bg-white border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-[3px] border text-xs font-medium ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] font-bold opacity-70 hover:opacity-100 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      )}

      {isClubAdmin && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-[3px] px-4 py-2.5 text-xs font-medium">
          {t('workspace.clubScopeNotice')}
        </div>
      )}

      {clubView === 'protection' && <ClubProtectionPanel />}
      {clubView !== 'clubs' && clubView !== 'protection' && <ClubDataGovernancePanel mode={clubView} />}

      {clubView === 'clubs' && (

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">{t('common.club')}</th>
              <th className="py-2.5 px-2 text-left">
                {t('common.province')}
                {(scoped.scope === 'distrital' || scoped.scope === 'escolar') && ' / Distrito'}
              </th>
              <th className="py-2.5 px-2 text-left">{t('matches.stadium')}</th>
              <th className="py-2.5 px-2 text-left">{t('clubs.president')}</th>
              <th className="py-2.5 px-2 text-center">{t('clubs.founded')}</th>
              <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {visibleClubs.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5A6270]">
                  Nenhum clube ou equipa registada nesta liga / seleção territorial.
                </td>
              </tr>
            ) : (
              visibleClubs.map((c) => {
                const sch = c.schoolId ? scoped.allSchoolsMap.get(c.schoolId) : undefined;
                return (
                  <tr
                    key={c.id}
                    onClick={() => openEditClub(c)}
                    title={`Clique para editar ${c.name} e carregar logótipo`}
                    className="hover:bg-emerald-50/60 transition-colors cursor-pointer group"
                  >
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest
                          clubId={c.id}
                          logoUrl={c.logoUrl}
                          shortName={c.shortName}
                          primaryColor={c.primaryColor}
                          secondaryColor={c.secondaryColor}
                          shieldStyle={c.shieldStyle}
                          size={40}
                        />
                        <div>
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <p className="font-semibold text-[#111318] group-hover:text-[#047857] transition-colors">{c.name}</p>
                            <span
                              title="Logótipo e dados oficiais protegidos contra sobrescrita automática"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-800 text-[9px] font-bold"
                            >
                              <Lock className="w-2.5 h-2.5" />
                              v{c.officialVersion || 1}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5A6270]">
                            {c.shortName}
                            {sch ? ` · ${sch.name}` : ''}
                            {c.internalId ? ` · ${c.internalId}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      {c.country && c.country !== 'Moçambique'
                        ? c.country
                        : `${c.province}${c.district ? ` · ${c.district}` : ''}`}
                    </td>
                    <td className="py-2.5 px-2 text-[#5A6270]">{getStadium(c.stadiumId)?.name || '—'}</td>
                    <td className="py-2.5 px-2">{c.president}</td>
                    <td className="py-2.5 px-2 text-center tabular-nums">{c.founded}</td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditClub(c);
                        }}
                        title="Editar clube e carregar logótipo"
                        className="inline-flex items-center gap-1 px-2 py-1 rounded border border-[#CBD5E1] bg-white hover:border-[#FF4B44] hover:text-[#FF4B44] text-[11px] font-semibold cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" /> Editar
                      </button>
                      {!isClubAdmin && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteClub(c.id, c.name);
                          }}
                          title="Eliminar clube"
                          className="p-1.5 text-red-600 ml-1 hover:bg-red-50 rounded cursor-pointer align-middle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setEditing(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSubmit}
            className="bg-white rounded-md border border-[#E4E6EB] w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden text-xs shadow-xl"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between shrink-0 bg-white">
              <h2 className="font-display font-bold text-lg">{editing.id ? t('admin.editClub') : t('admin.registerClub')}</h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-3 overflow-y-auto flex-1">
              <div className="flex items-start gap-2 bg-emerald-50 border border-emerald-200 rounded px-3 py-2 text-[11px] text-emerald-900">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                <span>
                  Ao salvar, o logótipo e todos os dados oficiais são aplicados imediatamente em todo o portal público (clube, jogos, classificações e cabeçalhos) com cópia de segurança da versão anterior.
                </span>
              </div>
              {modalError && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-300 rounded px-3 py-2 text-[11px] text-red-900 font-semibold">
                  <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
              <div className="flex flex-wrap items-center gap-4 bg-[#F8F9FA] p-3 rounded border border-[#E4E6EB]">
                <label className="relative group cursor-pointer shrink-0" title="Clique para carregar logótipo oficial">
                  <ClubCrest
                    clubId={editing.id}
                    logoUrl={editing.logoUrl}
                    shortName={editing.shortName || 'CLB'}
                    primaryColor={editing.primaryColor}
                    secondaryColor={editing.secondaryColor}
                    shieldStyle={editing.shieldStyle}
                    size={84}
                  />
                  <span className="absolute inset-0 rounded bg-black/45 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                    <Camera className="w-5 h-5" />
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setModalError(null);
                      setUploadBusy(true);
                      try {
                        const res = await processImageFileForPersistence(file, 'logo');
                        if (res.error) {
                          setModalError(res.error);
                        } else if (res.dataUrl) {
                          setEditing({ ...editing, logoUrl: res.dataUrl });
                          setConfirmClearLogo(false);
                        }
                      } catch {
                        setModalError('Erro ao processar o ficheiro de logótipo.');
                      } finally {
                        setUploadBusy(false);
                      }
                    }}
                  />
                </label>
                <div className="flex-1 min-w-[200px] space-y-1.5">
                  <p className="font-semibold">{t('admin.crestPreview')}</p>
                  <p className="text-[11px] text-[#5A6270]">{t('admin.crestHint')}</p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#FF4B44] hover:bg-[#E03A34] text-white rounded cursor-pointer font-semibold text-[11px]">
                      <Upload className="w-3.5 h-3.5" />
                      {uploadBusy ? 'A otimizar imagem...' : 'Carregar logótipo'}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setModalError(null);
                          setUploadBusy(true);
                          try {
                            const res = await processImageFileForPersistence(file, 'logo');
                            if (res.error) {
                              setModalError(res.error);
                            } else if (res.dataUrl) {
                              setEditing({ ...editing, logoUrl: res.dataUrl });
                              setConfirmClearLogo(false);
                            }
                          } catch {
                            setModalError('Erro ao processar o ficheiro de logótipo.');
                          } finally {
                            setUploadBusy(false);
                          }
                        }}
                      />
                    </label>
                    {editing.logoUrl && !confirmClearLogo && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearLogo(true)}
                        className="px-2 py-1 text-[11px] text-red-600 hover:underline cursor-pointer"
                      >
                        Remover logótipo personalizado
                      </button>
                    )}
                    {editing.logoUrl && confirmClearLogo && (
                      <span className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded px-2 py-1 text-[10px]">
                        <span className="font-semibold text-red-800">Substituir?</span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing({ ...editing, logoUrl: undefined });
                            setConfirmClearLogo(false);
                          }}
                          className="font-bold text-red-700 hover:underline cursor-pointer"
                        >
                          Sim
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearLogo(false)}
                          className="text-[#475569] hover:underline cursor-pointer"
                        >
                          Não
                        </button>
                      </span>
                    )}
                  </div>
                </div>
              </div>
              <label className="block">
                <span className="font-semibold block mb-1">URL do Logótipo Oficial (Opcional)</span>
                <input
                  value={editing.logoUrl?.startsWith('data:') ? '' : editing.logoUrl || ''}
                  onChange={(e) => setEditing({ ...editing, logoUrl: e.target.value.trim() || undefined })}
                  placeholder="https://exemplo.co.mz/emblema.png (deixe vazio para emblema oficial integrado)"
                  className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 text-[11px]"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="col-span-2 block">
                  <span className="font-semibold block mb-1">{t('admin.clubNameLabel')}</span>
                  <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.shortCodeLabel')}</span>
                  <input required maxLength={4} value={editing.shortName} onChange={(e) => setEditing({ ...editing, shortName: e.target.value.toUpperCase() })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.shieldStyleLabel')}</span>
                  <select value={editing.shieldStyle} onChange={(e) => setEditing({ ...editing, shieldStyle: e.target.value as ShieldStyle })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white">
                    {(['classic', 'stripes', 'halves', 'sash', 'chevron', 'circle'] as ShieldStyle[]).map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.primaryColor')}</span>
                  <input type="color" value={editing.primaryColor} onChange={(e) => setEditing({ ...editing, primaryColor: e.target.value })} className="w-full h-9 border border-[#D1D5DB] rounded p-1" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.secondaryColor')}</span>
                  <input type="color" value={editing.secondaryColor} onChange={(e) => setEditing({ ...editing, secondaryColor: e.target.value })} className="w-full h-9 border border-[#D1D5DB] rounded p-1" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.city')}</span>
                  <input value={editing.city} onChange={(e) => setEditing({ ...editing, city: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.province')}</span>
                  <select
                    value={editing.province}
                    onChange={(e) => {
                      const nextProv = e.target.value;
                      const nextDists = MOZAMBIQUE_DISTRICTS[nextProv] || [];
                      setEditing({
                        ...editing,
                        province: nextProv,
                        district:
                          scoped.scope === 'distrital' || scoped.scope === 'escolar'
                            ? nextDists[0] || editing.district
                            : editing.district,
                      });
                    }}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    {PROVINCES.filter((p) => p !== 'Nacional').map((p) => <option key={p} value={p}>{p}</option>)}
                  </select>
                </label>
                {(scoped.scope === 'distrital' || scoped.scope === 'escolar') && (
                  <label className="block">
                    <span className="font-semibold block mb-1">Distrito</span>
                    {(MOZAMBIQUE_DISTRICTS[editing.province] || []).length > 0 ? (
                      <select
                        value={editing.district || ''}
                        onChange={(e) => setEditing({ ...editing, district: e.target.value })}
                        className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                      >
                        <option value="">Selecionar distrito</option>
                        {(MOZAMBIQUE_DISTRICTS[editing.province] || []).map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    ) : (
                      <input
                        value={editing.district || ''}
                        onChange={(e) => setEditing({ ...editing, district: e.target.value })}
                        placeholder="Distrito"
                        className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                      />
                    )}
                  </label>
                )}
                {scoped.scope === 'escolar' && (
                  <label className="block">
                    <span className="font-semibold block mb-1">Escola</span>
                    <select
                      value={editing.schoolId || ''}
                      onChange={(e) => setEditing({ ...editing, schoolId: e.target.value || undefined, isSchoolTeam: true })}
                      className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                    >
                      <option value="">Selecionar escola</option>
                      {(state.schools || []).map((sc) => (
                        <option key={sc.id} value={sc.id}>{sc.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                <label className="block">
                  <span className="font-semibold block mb-1">{t('clubs.president')}</span>
                  <input value={editing.president} onChange={(e) => setEditing({ ...editing, president: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.homeStadium')}</span>
                  <select value={editing.stadiumId} onChange={(e) => setEditing({ ...editing, stadiumId: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white">
                    {state.stadiums.map((st) => <option key={st.id} value={st.id}>{st.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Alcunha</span>
                  <input
                    value={editing.nickname || ''}
                    onChange={(e) => setEditing({ ...editing, nickname: e.target.value })}
                    placeholder="Ex: Touros, Canarinhos, Locomotivas"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Lema do Clube</span>
                  <input
                    value={editing.motto || ''}
                    onChange={(e) => setEditing({ ...editing, motto: e.target.value })}
                    placeholder="Ex: Juntos Somos Mais Fortes"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('clubs.founded')}</span>
                  <input
                    type="number"
                    min={1850}
                    max={2100}
                    value={editing.founded || ''}
                    onChange={(e) => setEditing({ ...editing, founded: Number(e.target.value) || 2000 })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">E-mail Institucional</span>
                  <input
                    type="email"
                    value={editing.email}
                    onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Website Oficial</span>
                  <input
                    value={editing.website || ''}
                    onChange={(e) => setEditing({ ...editing, website: e.target.value })}
                    placeholder="www.clube.co.mz"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">ID Interno MOÇAMBOLA</span>
                  <input
                    readOnly
                    value={editing.internalId || 'Gerado automaticamente ao guardar'}
                    className="w-full border border-[#E4E6EB] bg-[#F8FAFC] text-[#5A6270] rounded px-2.5 py-2 font-mono text-[11px]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">FIFA Club ID (Opcional)</span>
                  <input
                    value={editing.fifaClubId || ''}
                    onChange={(e) => setEditing({ ...editing, fifaClubId: e.target.value })}
                    placeholder="Associar futuramente com FIFA Connect"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 font-mono text-[11px]"
                  />
                </label>
                <label className="col-span-2 block">
                  <span className="font-semibold block mb-1">Resumo Histórico / Sobre o Clube</span>
                  <textarea
                    rows={3}
                    value={editing.historySummary || ''}
                    onChange={(e) => setEditing({ ...editing, historySummary: e.target.value })}
                    placeholder="Descrição oficial apresentada no portal público do clube..."
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 text-[11px]"
                  />
                </label>
                <div className="col-span-2 bg-[#F8F9FA] border border-[#E4E6EB] rounded p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-semibold">Foto Oficial da Equipa / 11 Inicial (Opcional)</span>
                    <div className="flex items-center gap-2">
                      <label className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#D1D5DB] rounded cursor-pointer hover:border-[#FF4B44] font-semibold text-[11px]">
                        <Upload className="w-3.5 h-3.5 text-[#FF4B44]" />
                        {teamPhotoBusy ? 'A carregar...' : 'Carregar foto'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            setModalError(null);
                            setTeamPhotoBusy(true);
                            try {
                              const res = await processImageFileForPersistence(file, 'teamPhoto');
                              if (res.error) setModalError(res.error);
                              else if (res.dataUrl) setEditing({ ...editing, teamPhotoUrl: res.dataUrl });
                            } catch {
                              setModalError('Erro ao processar a fotografia da equipa.');
                            } finally {
                              setTeamPhotoBusy(false);
                            }
                          }}
                        />
                      </label>
                      {editing.teamPhotoUrl && (
                        <button
                          type="button"
                          onClick={() => setEditing({ ...editing, teamPhotoUrl: undefined })}
                          className="text-[11px] text-red-600 hover:underline cursor-pointer"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </div>
                  {editing.teamPhotoUrl && (
                    <img
                      src={editing.teamPhotoUrl}
                      alt="Foto da equipa"
                      className="w-full h-32 object-cover rounded border border-[#E4E6EB]"
                    />
                  )}
                  <input
                    value={editing.teamPhotoCaption || ''}
                    onChange={(e) => setEditing({ ...editing, teamPhotoCaption: e.target.value })}
                    placeholder="Legenda da foto (ex: Plantel principal 2027)"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white text-[11px]"
                  />
                </div>
                <label className="col-span-2 block">
                  <span className="font-semibold block mb-1">Motivo da atualização oficial (opcional, registado no histórico)</span>
                  <input
                    value={updateReason}
                    onChange={(e) => setUpdateReason(e.target.value)}
                    placeholder="Ex: Novo emblema oficial aprovado em Assembleia Geral"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 text-[11px]"
                  />
                </label>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E4E6EB] flex justify-end gap-2 bg-[#F8F9FA] shrink-0">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-[#D1D5DB] rounded bg-white cursor-pointer">{t('common.cancel')}</button>
              <button type="submit" disabled={uploadBusy || teamPhotoBusy} className="px-4 py-1.5 bg-[#FF4B44] hover:bg-[#E03A34] text-white font-semibold rounded cursor-pointer disabled:opacity-60">{t('common.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* 6. GESTÃO DE JOGADORES (COM UPLOAD DE FOTO) */
export const PlayersAdminModule: React.FC = () => {
  const { activeUser, t, tStatus, tPos, savePlayer, deletePlayer, getClub } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<(Omit<Player, 'id'> & { id?: string }) | null>(null);

  const list = scoped.players.filter((p) => {
    const scope =
      (activeUser.role === 'Administrador do Clube' || activeUser.role === 'Treinador') && activeUser.clubId
        ? p.clubId === activeUser.clubId
        : true;
    const mq = !query || p.name.toLowerCase().includes(query.toLowerCase());
    return scope && mq;
  });

  const openNew = () =>
    setEditing({
      name: '',
      number: 19,
      position: 'MED',
      nationality: 'Moçambique',
      age: scoped.scope === 'escolar' ? 16 : 22,
      heightCm: 178,
      preferredFoot: 'Direito',
      clubId: activeUser.clubId || scoped.clubs[0]?.id || '',
      leagueScope: scoped.scope,
      schoolId: scoped.scope === 'escolar' ? scoped.schoolId : undefined,
      status: 'ativo',
      goals: 0,
      assists: 0,
      shots: 0,
      passes: 0,
      minutes: 0,
      saves: 0,
      yellowCards: 0,
      redCards: 0,
      history: [CURRENT_SEASON],
      photoUrl: '',
      birthDate: '',
      fifaId: '',
      registrationSource:
        scoped.scope === 'escolar'
          ? 'formacao'
          : scoped.scope === 'provincial' || scoped.scope === 'distrital'
          ? 'provincial_distrital'
          : 'clube',
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">{t('admin.playersTitle')}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('admin.playersDesc')}</p>
        </div>
        <div className="flex items-center gap-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('players.searchPlaceholder')} className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white" />
          <button onClick={openNew} className="inline-flex items-center gap-1.5 bg-[#FF4B44] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer">
            <Plus className="w-3.5 h-3.5" /> {t('admin.registerPlayer')}
          </button>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">#</th>
              <th className="py-2.5 px-2 text-left">{t('common.player')}</th>
              <th className="py-2.5 px-2 text-left">{t('common.club')}</th>
              <th className="py-2.5 px-2 text-center">{t('common.position')}</th>
              <th className="py-2.5 px-2 text-center">{t('stats.goals')} / {t('stats.assists')}</th>
              <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
              <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {list.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-8 text-center text-[#5A6270]">
                  Nenhum jogador registado nesta liga / seleção territorial.
                </td>
              </tr>
            ) : (
              list.map((p) => (
                <tr key={p.id} className="hover:bg-[#F8F9FA]">
                  <td className="py-2 px-3 font-bold text-[#5A6270]">{p.number}</td>
                  <td className="py-2 px-2">
                    <div className="flex items-center gap-2.5">
                      {p.photoUrl ? (
                        <img src={p.photoUrl} alt={p.name} className="w-7 h-7 rounded-full object-cover border border-[#E4E6EB] shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#F1F3F5] border border-[#E4E6EB] flex items-center justify-center text-[#5A6270] shrink-0">
                          <User className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <span className="font-semibold text-[#111318] block">{p.name}</span>
                        {(p.internalId || p.fifaId) && (
                          <span className="text-[10px] font-mono text-[#64748B] block">
                            {p.internalId || 'Sem ID'}
                            {p.fifaId ? ` · FIFA: ${p.fifaId}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="py-2 px-2">{getClub(p.clubId)?.shortName || p.clubId}</td>
                  <td className="py-2 px-2 text-center">{p.position}</td>
                  <td className="py-2 px-2 text-center">{p.goals} / {p.assists}</td>
                  <td className="py-2 px-2 text-center">{tStatus(p.status)}</td>
                  <td className="py-2 px-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing({ ...p })} className="p-1.5 hover:text-[#FF4B44] cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deletePlayer(p.id)} className="p-1.5 text-red-600 ml-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editing.name.trim()) return;
              savePlayer({ ...editing, leagueScope: editing.leagueScope || scoped.scope });
              setEditing(null);
            }}
            className="bg-white rounded-md border border-[#E4E6EB] w-full max-w-lg overflow-hidden text-xs my-auto"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">{editing.id ? t('admin.editPlayer') : t('admin.registerPlayer')}</h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Photo Upload Area */}
              <div className="flex items-center gap-4 bg-[#F8F9FA] p-3.5 rounded border border-[#E4E6EB]">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#FF4B44] bg-white flex items-center justify-center shrink-0 shadow-sm">
                  {editing.photoUrl ? (
                    <img src={editing.photoUrl} alt={editing.name || 'Preview'} className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-[#9CA3AF]" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="font-semibold text-[#111318]">{t('admin.uploadPhoto')}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111318] hover:bg-[#272D38] text-white rounded font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t('admin.choosePhoto')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handleImageUpload(e.target.files?.[0], (url) => setEditing({ ...editing, photoUrl: url }))}
                      />
                      </label>
                    {editing.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, photoUrl: '' })}
                        className="px-2.5 py-1.5 border border-[#D1D5DB] rounded bg-white text-red-600 font-semibold cursor-pointer"
                      >
                        {t('admin.removePhoto')}
                      </button>
                    )}
                  </div>
                  <input
                    type="url"
                    value={editing.photoUrl?.startsWith('data:') ? '' : editing.photoUrl || ''}
                    onChange={(e) => setEditing({ ...editing, photoUrl: e.target.value })}
                    placeholder="Ou cole o URL HTTPS da fotografia do jogador"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-1.5 bg-white text-[11px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <label className="col-span-2 block">
                  <span className="font-semibold block mb-1">{t('comp.fullName')}</span>
                  <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('players.jersey')}</span>
                  <input type="number" min={1} max={99} value={editing.number} onChange={(e) => setEditing({ ...editing, number: Number(e.target.value) })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="col-span-2 block">
                  <span className="font-semibold block mb-1">{t('common.club')}</span>
                  <select value={editing.clubId} onChange={(e) => setEditing({ ...editing, clubId: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white">
                    {scoped.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.position')}</span>
                  <select value={editing.position} onChange={(e) => setEditing({ ...editing, position: e.target.value as PlayerPosition })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white">
                    <option value="GR">{tPos('GR')}</option>
                    <option value="DEF">{tPos('DEF')}</option>
                    <option value="MED">{tPos('MED')}</option>
                    <option value="AVA">{tPos('AVA')}</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Nacionalidade</span>
                  <input value={editing.nationality} onChange={(e) => setEditing({ ...editing, nationality: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Data de Nascimento</span>
                  <input type="date" value={editing.birthDate || ''} onChange={(e) => setEditing({ ...editing, birthDate: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.status')}</span>
                  <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PlayerStatus })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white">
                    <option value="ativo">{tStatus('ativo')}</option>
                    <option value="lesionado">{tStatus('lesionado')}</option>
                    <option value="suspenso">{tStatus('suspenso')}</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Origem do Registo</span>
                  <select
                    value={editing.registrationSource || 'clube'}
                    onChange={(e) => setEditing({ ...editing, registrationSource: e.target.value as PlayerRegistrationSource })}
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
                  >
                    <option value="clube">Clube / Equipa</option>
                    <option value="fmf">Federação (FMF)</option>
                    <option value="provincial_distrital">Liga Provincial / Distrital</option>
                    <option value="formacao">Formação / Escolar</option>
                    <option value="fifa_connect">FIFA Connect</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">FIFA ID (Opcional)</span>
                  <input
                    value={editing.fifaId || ''}
                    onChange={(e) => setEditing({ ...editing, fifaId: e.target.value })}
                    placeholder="Associar quando autorizado"
                    className="w-full border border-[#D1D5DB] rounded px-2.5 py-2 font-mono text-[11px]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">ID Interno MOÇAMBOLA</span>
                  <input
                    readOnly
                    value={editing.internalId || 'Gerado automaticamente'}
                    className="w-full border border-[#E4E6EB] bg-[#F8FAFC] text-[#5A6270] rounded px-2.5 py-2 font-mono text-[11px]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('stats.goals')}</span>
                  <input type="number" min={0} value={editing.goals} onChange={(e) => setEditing({ ...editing, goals: Number(e.target.value) })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('stats.assists')}</span>
                  <input type="number" min={0} value={editing.assists} onChange={(e) => setEditing({ ...editing, assists: Number(e.target.value) })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E4E6EB] flex justify-end gap-2 bg-[#F8F9FA]">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-[#D1D5DB] rounded bg-white cursor-pointer">{t('common.cancel')}</button>
              <button type="submit" className="px-4 py-1.5 bg-[#FF4B44] text-white font-semibold rounded cursor-pointer">{t('common.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* 7. GESTÃO DE TREINADORES (COM UPLOAD DE FOTO E EDIÇÃO) */
export const CoachesAdminModule: React.FC = () => {
  const { t, saveCoach, deleteCoach, getClub } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [editing, setEditing] = useState<(Omit<Coach, 'id'> & { id?: string }) | null>(null);

  const openNew = () =>
    setEditing({
      name: '',
      license: 'CAF A',
      nationality: 'Moçambique',
      clubId: scoped.clubs[0]?.id || '',
      leagueScope: scoped.scope,
      experienceYears: 5,
      status: 'ativo',
      history: [CURRENT_SEASON],
      photoUrl: '',
    });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="font-display font-extrabold text-2xl">{t('admin.coachesTitle')}</h1>
            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
              {leagueMeta.label}
            </span>
          </div>
          <p className="text-xs text-[#5A6270]">{t('admin.coachesDesc')}</p>
        </div>
        <button onClick={openNew} className="inline-flex items-center gap-1.5 bg-[#FF4B44] text-white text-xs font-semibold px-3.5 py-2 rounded cursor-pointer">
          <Plus className="w-3.5 h-3.5" /> {t('admin.newCoach')}
        </button>
      </div>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">{t('clubs.coach')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.license')}</th>
              <th className="py-2.5 px-2 text-left">{t('common.club')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.nationality')}</th>
              <th className="py-2.5 px-2 text-center">{t('admin.experience')}</th>
              <th className="py-2.5 px-3 text-right">{t('common.actions')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {scoped.coaches.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5A6270]">
                  Nenhum treinador registado nesta liga.
                </td>
              </tr>
            ) : (
              scoped.coaches.map((co) => (
                <tr key={co.id} className="hover:bg-[#F8F9FA]">
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-2.5">
                      {co.photoUrl ? (
                        <img src={co.photoUrl} alt={co.name} className="w-7 h-7 rounded-full object-cover border border-[#E4E6EB] shrink-0" />
                      ) : (
                        <div className="w-7 h-7 rounded-full bg-[#F1F3F5] border border-[#E4E6EB] flex items-center justify-center text-[#5A6270] shrink-0">
                          <User className="w-3.5 h-3.5" />
                        </div>
                      )}
                      <span className="font-semibold">{co.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2 font-semibold text-[#FF4B44]">{co.license}</td>
                  <td className="py-2.5 px-2">{getClub(co.clubId)?.name || '—'}</td>
                  <td className="py-2.5 px-2 text-[#5A6270]">{co.nationality}</td>
                  <td className="py-2.5 px-2 text-center tabular-nums">{co.experienceYears} {t('common.years')}</td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    <button onClick={() => setEditing({ ...co })} className="p-1.5 hover:text-[#FF4B44] cursor-pointer"><Edit3 className="w-3.5 h-3.5" /></button>
                    <button onClick={() => deleteCoach(co.id)} className="text-red-600 p-1.5 ml-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!editing.name.trim()) return;
              saveCoach({ ...editing, leagueScope: editing.leagueScope || scoped.scope });
              setEditing(null);
            }}
            className="bg-white rounded-md border border-[#E4E6EB] w-full max-w-lg overflow-hidden text-xs my-auto"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between">
              <h2 className="font-display font-bold text-lg">{editing.id ? t('admin.editCoach') : t('admin.newCoach')}</h2>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-5 space-y-4">
              {/* Photo Upload Area for Coach */}
              <div className="flex items-center gap-4 bg-[#F8F9FA] p-3.5 rounded border border-[#E4E6EB]">
                <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#FF4B44] bg-white flex items-center justify-center shrink-0 shadow-sm">
                  {editing.photoUrl ? (
                    <img src={editing.photoUrl} alt={editing.name || 'Preview'} className="w-full h-full object-cover" />
                  ) : (
                    <Camera className="w-6 h-6 text-[#9CA3AF]" />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1.5">
                  <p className="font-semibold text-[#111318]">{t('admin.uploadPhoto')}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#111318] hover:bg-[#272D38] text-white rounded font-semibold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{t('admin.choosePhoto')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => handleImageUpload(e.target.files?.[0], (url) => setEditing({ ...editing, photoUrl: url }))}
                      />
                    </label>
                    {editing.photoUrl && (
                      <button
                        type="button"
                        onClick={() => setEditing({ ...editing, photoUrl: '' })}
                        className="px-2.5 py-1.5 border border-[#D1D5DB] rounded bg-white text-red-600 font-semibold cursor-pointer"
                      >
                        {t('admin.removePhoto')}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="font-semibold block mb-1">{t('admin.coachName')} *</span>
                  <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.license')}</span>
                  <select value={editing.license} onChange={(e) => setEditing({ ...editing, license: e.target.value as Coach['license'] })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
                    <option value="CAF Pro">CAF Pro</option>
                    <option value="CAF A">CAF A</option>
                    <option value="CAF B">CAF B</option>
                    <option value="CAF C">CAF C</option>
                    <option value="Nacional">Nacional</option>
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('common.club')}</span>
                  <select value={editing.clubId} onChange={(e) => setEditing({ ...editing, clubId: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
                    {scoped.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.nationality')}</span>
                  <input value={editing.nationality} onChange={(e) => setEditing({ ...editing, nationality: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">{t('admin.experience')} ({t('common.years')})</span>
                  <input type="number" min={0} value={editing.experienceYears} onChange={(e) => setEditing({ ...editing, experienceYears: Number(e.target.value) })} className="w-full border border-[#D1D5DB] rounded px-2.5 py-2" />
                </label>
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#E4E6EB] flex justify-end gap-2 bg-[#F8F9FA]">
              <button type="button" onClick={() => setEditing(null)} className="px-3 py-1.5 border border-[#D1D5DB] rounded bg-white cursor-pointer">{t('common.cancel')}</button>
              <button type="submit" className="px-4 py-1.5 bg-[#FF4B44] text-white font-semibold rounded cursor-pointer">{t('common.save')}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* 8. TRANSFERÊNCIAS */
export const TransfersAdminModule: React.FC = () => {
  const { t, tStatus, tDate, tTransferType, saveTransfer, updateTransferStatus, getClub } = useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const [form, setForm] = useState({
    playerId: scoped.players[0]?.id || '',
    toClubId: scoped.clubs[1]?.id || scoped.clubs[0]?.id || '',
    type: 'definitiva' as Transfer['type'],
    feeMzn: '500 000 MZN',
  });

  useEffect(() => {
    setForm((prev) => ({
      ...prev,
      playerId: scoped.players.some((p) => p.id === prev.playerId)
        ? prev.playerId
        : scoped.players[0]?.id || '',
      toClubId: scoped.clubs.some((c) => c.id === prev.toClubId)
        ? prev.toClubId
        : scoped.clubs[1]?.id || scoped.clubs[0]?.id || '',
    }));
  }, [scoped.scope, scoped.players, scoped.clubs]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const player = scoped.players.find((p) => p.id === form.playerId);
    if (!player || player.clubId === form.toClubId) return;
    saveTransfer({
      playerId: player.id,
      playerName: player.name,
      position: player.position,
      fromClubId: player.clubId,
      toClubId: form.toClubId,
      type: form.type,
      feeMzn: form.type === 'livre' ? '0 MZN' : form.feeMzn,
      date: TODAY_ISO,
      season: CURRENT_SEASON,
      status: 'pendente',
    });
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="flex items-center gap-2 flex-wrap">
          <h1 className="font-display font-extrabold text-2xl">{t('admin.transfersTitle')}</h1>
          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
            {leagueMeta.label}
          </span>
        </div>
        <p className="text-xs text-[#5A6270]">{t('admin.transfersDesc')}</p>
      </div>

      <form onSubmit={handleSubmit} className="border border-[#E4E6EB] bg-white rounded-[3px] p-4 grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs items-end">
        <label className="sm:col-span-2 block">
          <span className="font-semibold block mb-1">{t('common.player')}</span>
          <select value={form.playerId} onChange={(e) => setForm({ ...form, playerId: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
            {scoped.players.map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({getClub(p.clubId)?.shortName})</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold block mb-1">{t('admin.destClub')}</span>
          <select value={form.toClubId} onChange={(e) => setForm({ ...form, toClubId: e.target.value })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
            {scoped.clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="font-semibold block mb-1">{t('admin.transferType')}</span>
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as Transfer['type'] })} className="w-full border border-[#D1D5DB] rounded px-2 py-2 bg-white">
            <option value="definitiva">{tTransferType('definitiva')}</option>
            <option value="emprestimo">{tTransferType('emprestimo')}</option>
            <option value="livre">{tTransferType('livre')}</option>
          </select>
        </label>
        <button type="submit" className="px-3.5 py-2 bg-[#FF4B44] text-white font-semibold rounded cursor-pointer">{t('admin.submitRequest')}</button>
      </form>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
              <th className="py-2.5 px-3 text-left">{t('common.player')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.routeCol')}</th>
              <th className="py-2.5 px-2 text-left">{t('admin.typeFeeCol')}</th>
              <th className="py-2.5 px-2 text-left">{t('common.date')}</th>
              <th className="py-2.5 px-2 text-center">{t('common.status')}</th>
              <th className="py-2.5 px-3 text-right">{t('admin.decisionCol')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F3F5]">
            {scoped.transfers.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-[#5A6270]">
                  Nenhuma transferência registada nesta liga.
                </td>
              </tr>
            ) : (
              scoped.transfers.map((tr) => (
                <tr key={tr.id} className="hover:bg-[#F8F9FA]">
                  <td className="py-2.5 px-3 font-semibold">{tr.playerName}</td>
                  <td className="py-2.5 px-2">
                    {getClub(tr.fromClubId)?.shortName} → <strong>{getClub(tr.toClubId)?.shortName}</strong>
                  </td>
                  <td className="py-2.5 px-2 text-[#5A6270]">{tTransferType(tr.type)} · {tr.feeMzn}</td>
                  <td className="py-2.5 px-2 text-[#5A6270]">{tDate(tr.date)}</td>
                  <td className="py-2.5 px-2 text-center font-semibold">{tStatus(tr.status)}</td>
                  <td className="py-2.5 px-3 text-right whitespace-nowrap">
                    {tr.status === 'pendente' ? (
                      <div className="inline-flex gap-1.5">
                        <button onClick={() => updateTransferStatus(tr.id, 'concluida')} className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-600 text-white rounded text-[11px] font-semibold cursor-pointer">
                          <Check className="w-3 h-3" /> {t('admin.approve')}
                        </button>
                        <button onClick={() => updateTransferStatus(tr.id, 'rejeitada')} className="px-2 py-1 bg-red-600 text-white rounded text-[11px] font-semibold cursor-pointer">
                          {t('admin.reject')}
                        </button>
                      </div>
                    ) : (
                      <span className="text-[#5A6270]">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
