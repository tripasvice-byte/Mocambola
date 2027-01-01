import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Database,
  History,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import {
  ClubStaffCategory,
  ClubStaffMember,
  DataSourceConnector,
  DataVerificationStatus,
} from '../../types';
import { CURRENT_SEASON } from '../../utils/football';
import {
  DEFAULT_DATA_SOURCES,
  detectDuplicateProfiles,
  getClubVerification,
  getCoachVerification,
  getPlayerVerification,
  getVerificationStatus,
  STAFF_CATEGORY_LABELS,
  VERIFICATION_META,
} from '../../utils/dataVerification';

function readImageFile(file: File | undefined, cb: (dataUrl: string) => void) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') cb(reader.result);
  };
  reader.readAsDataURL(file);
}

export const ClubDataGovernancePanel: React.FC<{
  mode: 'photos' | 'staff' | 'verify' | 'sources';
}> = ({ mode }) => {
  const {
    state,
    activeUser,
    updateClubTeamPhoto,
    saveClubStaff,
    deleteClubStaff,
    validateProfileRecord,
    updateDataSourceStatus,
    importVerifiedRecords,
    getClub,
  } = useMocambola();

  const isClubAdmin = activeUser.role === 'Administrador do Clube' && Boolean(activeUser.clubId);
  const allowedClubs = useMemo(
    () => (isClubAdmin ? state.clubs.filter((c) => c.id === activeUser.clubId) : state.clubs),
    [state.clubs, isClubAdmin, activeUser.clubId]
  );

  const [selectedClubId, setSelectedClubId] = useState<string>(allowedClubs[0]?.id || '');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Team photo state
  const [photoUrlDraft, setPhotoUrlDraft] = useState('');
  const [photoCaptionDraft, setPhotoCaptionDraft] = useState('');

  // Staff form state
  const [staffForm, setStaffForm] = useState<{
    clubId: string;
    fullName: string;
    roleTitle: string;
    category: ClubStaffCategory;
    nationality: string;
    photoUrl: string;
    season: string;
    sourceName: string;
  }>({
    clubId: allowedClubs[0]?.id || '',
    fullName: '',
    roleTitle: '',
    category: 'direcao',
    nationality: '',
    photoUrl: '',
    season: CURRENT_SEASON,
    sourceName: '',
  });

  // Verification filter state
  const [verType, setVerType] = useState<'clube' | 'jogador' | 'treinador' | 'dirigente'>('clube');
  const [verSourceInput, setVerSourceInput] = useState('Registo oficial do clube');

  // Import JSON state
  const [importSource, setImportSource] = useState('Base oficial do clube');
  const [importJson, setImportJson] = useState('');

  const duplicates = useMemo(() => detectDuplicateProfiles(state), [state]);
  const dataSources = state.dataSources && state.dataSources.length > 0 ? state.dataSources : DEFAULT_DATA_SOURCES;

  if (mode === 'photos') {
    const activeClub = allowedClubs.find((c) => c.id === selectedClubId) || allowedClubs[0];
    return (
      <div className="space-y-4 text-xs">
        <div className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-1">
          <h2 className="font-display font-extrabold text-base text-[#0F172A] flex items-center gap-2">
            <Camera className="w-4 h-4 text-[#0B6633]" />
            Fotos de Família e 11 Inicial por Clube
          </h2>
          <p className="text-[#475569]">
            A fotografia oficial seleccionada é aplicada directamente no banner superior da página de
            cada clube (onde aparece o nome e o emblema). Nunca utilize fotografias fictícias ou de
            outros clubes.
          </p>
        </div>

        {feedback && (
          <div
            className={`p-3 rounded border font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-4">
          <div className="bg-white border border-[#CBD5E1] rounded-md p-3 max-h-[420px] overflow-y-auto space-y-1">
            {allowedClubs.map((c) => {
              const selected = c.id === activeClub?.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setSelectedClubId(c.id);
                    setPhotoUrlDraft(c.teamPhotoUrl || '');
                    setPhotoCaptionDraft(c.teamPhotoCaption || '');
                    setFeedback(null);
                  }}
                  className={`w-full text-left px-3 py-2 rounded border flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-[#022C16] border-[#022C16] text-white font-bold'
                      : 'bg-white border-transparent hover:bg-[#F8FAFC] text-[#111318]'
                  }`}
                >
                  <span className="truncate">{c.name}</span>
                  <span
                    className={`text-[9px] px-1.5 py-0.5 rounded font-bold ${
                      c.teamPhotoUrl
                        ? selected
                          ? 'bg-emerald-400 text-[#022C16]'
                          : 'bg-emerald-50 text-emerald-800'
                        : selected
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.teamPhotoUrl ? 'Foto ✓' : 'Sem foto'}
                  </span>
                </button>
              );
            })}
          </div>

          {activeClub && (
            <div className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-4">
              <div className="relative h-48 rounded overflow-hidden border border-[#CBD5E1] bg-[#0F172A] flex items-end">
                {(photoUrlDraft || activeClub.teamPhotoUrl) && (
                  <img
                    src={photoUrlDraft || activeClub.teamPhotoUrl}
                    alt={activeClub.name}
                    className="absolute inset-0 w-full h-full object-cover object-center"
                  />
                )}
                <div
                  className="relative z-10 w-full p-4 text-white"
                  style={{
                    background:
                      'linear-gradient(95deg, rgba(9,12,17,0.92) 0%, rgba(9,12,17,0.55) 60%, rgba(9,12,17,0.2) 100%)',
                  }}
                >
                  <p className="font-display font-extrabold text-2xl">{activeClub.name}</p>
                  <p className="text-[11px] text-white/80">
                    {photoCaptionDraft ||
                      activeClub.teamPhotoCaption ||
                      (activeClub.teamPhotoUrl
                        ? `Foto oficial / 11 inicial · ${activeClub.shortName}`
                        : 'Foto de família / 11 inicial ainda não disponível')}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold block mb-1">Carregar fotografia oficial (PNG/JPG)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => readImageFile(e.target.files?.[0], (url) => setPhotoUrlDraft(url))}
                    className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold block mb-1">Ou URL autorizado da imagem</span>
                  <input
                    value={photoUrlDraft.startsWith('data:') ? '' : photoUrlDraft}
                    onChange={(e) => setPhotoUrlDraft(e.target.value)}
                    placeholder="https://..."
                    className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
                  />
                </label>
              </div>
              <label className="block">
                <span className="font-semibold block mb-1">Legenda oficial da fotografia</span>
                <input
                  value={photoCaptionDraft}
                  onChange={(e) => setPhotoCaptionDraft(e.target.value)}
                  placeholder={`11 inicial / Foto de família · ${activeClub.name} (${CURRENT_SEASON})`}
                  className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={() => {
                    const res = updateClubTeamPhoto(activeClub.id, '', '');
                    if (!res.ok) setFeedback({ type: 'err', text: res.error || 'Erro ao remover.' });
                    else {
                      setPhotoUrlDraft('');
                      setPhotoCaptionDraft('');
                      setFeedback({ type: 'ok', text: `Fotografia removida de ${activeClub.name}.` });
                    }
                  }}
                  className="px-3 py-1.5 rounded border border-red-200 text-red-700 font-semibold cursor-pointer"
                >
                  Remover foto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const urlToSave = photoUrlDraft || activeClub.teamPhotoUrl || '';
                    const res = updateClubTeamPhoto(activeClub.id, urlToSave, photoCaptionDraft);
                    if (!res.ok) setFeedback({ type: 'err', text: res.error || 'Erro ao guardar.' });
                    else
                      setFeedback({
                        type: 'ok',
                        text: `Foto oficial aplicada no banner de ${activeClub.name}.`,
                      });
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> Guardar foto no banner do clube
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (mode === 'staff') {
    const clubStaff = (state.clubStaff || []).filter((st) =>
      isClubAdmin ? st.clubId === activeUser.clubId : true
    );
    const handleAddStaff = (e: React.FormEvent) => {
      e.preventDefault();
      setFeedback(null);
      if (!staffForm.fullName.trim() || !staffForm.roleTitle.trim() || !staffForm.clubId) {
        setFeedback({ type: 'err', text: 'Preencha o clube, o nome completo e a função.' });
        return;
      }
      const res = saveClubStaff({
        clubId: staffForm.clubId,
        fullName: staffForm.fullName.trim(),
        roleTitle: staffForm.roleTitle.trim(),
        category: staffForm.category,
        nationality: staffForm.nationality.trim() || undefined,
        photoUrl: staffForm.photoUrl.trim() || undefined,
        season: staffForm.season.trim() || CURRENT_SEASON,
        status: 'ativo',
        dataMeta: {
          sourceName: staffForm.sourceName.trim() || undefined,
          verificationStatus: 'pendente_verificacao',
        },
      });
      if (!res.ok) {
        setFeedback({ type: 'err', text: res.error || 'Sem permissão.' });
        return;
      }
      setFeedback({
        type: 'ok',
        text: `Perfil "${staffForm.fullName}" registado como pendente de verificação.`,
      });
      setStaffForm({
        ...staffForm,
        fullName: '',
        roleTitle: '',
        nationality: '',
        photoUrl: '',
        sourceName: '',
      });
    };

    return (
      <div className="space-y-4 text-xs">
        <form
          onSubmit={handleAddStaff}
          className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-3"
        >
          <h2 className="font-display font-extrabold text-base text-[#0F172A] flex items-center gap-2">
            <UserPlus className="w-4 h-4 text-[#0B6633]" />
            Registar Dirigente, Equipa Técnica ou Equipa Médica
          </h2>
          <p className="text-[#475569]">
            Não registe dados pessoais privados (contactos particulares, documentos ou moradas). Os
            perfis novos ficam marcados como <strong>Pendente de verificação</strong> até validação.
          </p>

          {feedback && (
            <div
              className={`p-2.5 rounded border font-semibold ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <label className="block">
              <span className="font-semibold block mb-1">Clube</span>
              <select
                value={staffForm.clubId}
                onChange={(e) => setStaffForm({ ...staffForm, clubId: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
              >
                {allowedClubs.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Categoria</span>
              <select
                value={staffForm.category}
                onChange={(e) =>
                  setStaffForm({ ...staffForm, category: e.target.value as ClubStaffCategory })
                }
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
              >
                <option value="direcao">Direcção (Presidente, Vice, Director)</option>
                <option value="equipa_tecnica">Equipa Técnica (Adjunto, GR, Prep. Físico, Analista)</option>
                <option value="equipa_medica">Equipa Médica (Médico, Fisioterapeuta)</option>
              </select>
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Nome completo (real)</span>
              <input
                value={staffForm.fullName}
                onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2"
                required
              />
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Função / Cargo</span>
              <input
                value={staffForm.roleTitle}
                onChange={(e) => setStaffForm({ ...staffForm, roleTitle: e.target.value })}
                placeholder="Ex: Treinador-adjunto, Director Desportivo, Fisioterapeuta"
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2"
                required
              />
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Nacionalidade (opcional)</span>
              <input
                value={staffForm.nationality}
                onChange={(e) => setStaffForm({ ...staffForm, nationality: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Fonte de origem (ex: comunicado oficial)</span>
              <input
                value={staffForm.sourceName}
                onChange={(e) => setStaffForm({ ...staffForm, sourceName: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2"
              />
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Fotografia oficial (opcional)</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  readImageFile(e.target.files?.[0], (url) => setStaffForm({ ...staffForm, photoUrl: url }))
                }
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
              />
            </label>
            <label className="block">
              <span className="font-semibold block mb-1">Época</span>
              <input
                value={staffForm.season}
                onChange={(e) => setStaffForm({ ...staffForm, season: e.target.value })}
                className="w-full border border-[#CBD5E1] rounded px-2.5 py-2"
              />
            </label>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B6633] hover:bg-[#085228] text-white font-bold cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Registar perfil
            </button>
          </div>
        </form>

        <div className="bg-white border border-[#CBD5E1] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2">
            <Users className="w-4 h-4 text-[#0B6633]" />
            <h3 className="font-display font-bold text-sm text-[#0F172A]">
              Perfis de Direcção, Equipa Técnica e Médica ({clubStaff.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#475569] border-b border-[#E2E8F0]">
                  <th className="py-2 px-3 text-left">Nome</th>
                  <th className="py-2 px-3 text-left">Clube</th>
                  <th className="py-2 px-3 text-left">Categoria / Função</th>
                  <th className="py-2 px-3 text-center">Estado</th>
                  <th className="py-2 px-3 text-right">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {clubStaff.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#64748B]">
                      Nenhum perfil adicional registado ainda. Utilize o formulário acima para adicionar dados reais confirmados.
                    </td>
                  </tr>
                ) : (
                  clubStaff.map((st: ClubStaffMember) => {
                    const vm = VERIFICATION_META[getVerificationStatus(st.dataMeta)];
                    return (
                      <tr key={st.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-2 px-3 font-bold text-[#0F172A]">{st.fullName}</td>
                        <td className="py-2 px-3">{getClub(st.clubId)?.shortName || st.clubId}</td>
                        <td className="py-2 px-3">
                          <span className="font-semibold">{STAFF_CATEGORY_LABELS[st.category]}</span> · {st.roleTitle}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${vm.badgeClass}`}>
                            {vm.short}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => deleteClubStaff(st.id)}
                            className="p-1.5 text-red-600 hover:text-red-800 cursor-pointer"
                            title="Remover"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'verify') {
    const rows =
      verType === 'clube'
        ? allowedClubs.map((c) => ({
            id: c.id,
            name: c.name,
            club: c.shortName,
            status: getClubVerification(c),
            source: c.dataMeta?.sourceName,
          }))
        : verType === 'treinador'
        ? state.coaches
            .filter((co) => !isClubAdmin || co.clubId === activeUser.clubId)
            .map((co) => ({
              id: co.id,
              name: co.name,
              club: getClub(co.clubId)?.shortName || co.clubId,
              status: getCoachVerification(co),
              source: co.dataMeta?.sourceName,
            }))
        : verType === 'dirigente'
        ? (state.clubStaff || [])
            .filter((st) => !isClubAdmin || st.clubId === activeUser.clubId)
            .map((st) => ({
              id: st.id,
              name: st.fullName,
              club: getClub(st.clubId)?.shortName || st.clubId,
              status: getVerificationStatus(st.dataMeta),
              source: st.dataMeta?.sourceName,
            }))
        : state.players
            .filter((p) => !isClubAdmin || p.clubId === activeUser.clubId)
            .slice(0, 80)
            .map((p) => ({
              id: p.id,
              name: p.fullName || p.name,
              club: getClub(p.clubId)?.shortName || p.clubId,
              status: getPlayerVerification(p),
              source: p.dataMeta?.sourceName,
            }));

    return (
      <div className="space-y-4 text-xs">
        {duplicates.length > 0 && (
          <div className="p-4 rounded-md bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Possíveis perfis duplicados detectados ({duplicates.length})</span>
            </div>
            <ul className="space-y-1 text-[11px]">
              {duplicates.slice(0, 10).map((g) => (
                <li key={g.key}>
                  • <strong className="capitalize">{g.entityType}</strong>:{' '}
                  {g.items.map((it) => `${it.name} (${getClub(it.clubId)?.shortName || it.clubId})`).join(' · ')}
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="bg-white border border-[#CBD5E1] rounded-md overflow-hidden">
          <div className="px-4 py-3 border-b border-[#E2E8F0] bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['clube', 'jogador', 'treinador', 'dirigente'] as const).map((tp) => (
                <button
                  key={tp}
                  type="button"
                  onClick={() => setVerType(tp)}
                  className={`px-3 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                    verType === tp
                      ? 'bg-[#022C16] text-white'
                      : 'bg-white border border-[#CBD5E1] text-[#334155]'
                  }`}
                >
                  {tp === 'dirigente' ? 'Dirigentes / Staff' : `${tp}s`}
                </button>
              ))}
            </div>
            <input
              value={verSourceInput}
              onChange={(e) => setVerSourceInput(e.target.value)}
              placeholder="Fonte de validação..."
              className="border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white w-56"
            />
          </div>

          <div className="overflow-x-auto max-h-[380px]">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-[#F1F5F9] text-[#475569] border-b border-[#E2E8F0]">
                  <th className="py-2 px-3 text-left">Nome</th>
                  <th className="py-2 px-3 text-left">Clube</th>
                  <th className="py-2 px-3 text-left">Fonte actual</th>
                  <th className="py-2 px-3 text-center">Estado</th>
                  <th className="py-2 px-3 text-right">Validar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {rows.map((r) => {
                  const vm = VERIFICATION_META[r.status];
                  return (
                    <tr key={r.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2 px-3 font-bold text-[#0F172A]">{r.name}</td>
                      <td className="py-2 px-3">{r.club}</td>
                      <td className="py-2 px-3 text-[#64748B]">{r.source || '—'}</td>
                      <td className="py-2 px-3 text-center">
                        <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${vm.badgeClass}`}>
                          {vm.short}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right whitespace-nowrap">
                        <select
                          value={r.status}
                          onChange={(e) => {
                            const res = validateProfileRecord(
                              verType,
                              r.id,
                              e.target.value as DataVerificationStatus,
                              verSourceInput
                            );
                            if (!res.ok) setFeedback({ type: 'err', text: res.error || 'Sem permissão.' });
                          }}
                          className="border border-[#CBD5E1] rounded px-1.5 py-1 text-[10px] font-semibold bg-white cursor-pointer"
                        >
                          <option value="verificado">Verificado</option>
                          <option value="pendente_verificacao">Pendente</option>
                          <option value="desactualizado">Desactualizado</option>
                          <option value="nao_disponivel">Não disponível</option>
                        </select>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {(state.profileAuditHistory || []).length > 0 && (
          <div className="bg-white border border-[#CBD5E1] rounded-md overflow-hidden">
            <div className="px-4 py-2.5 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center gap-2">
              <History className="w-4 h-4 text-[#0B6633]" />
              <h3 className="font-display font-bold text-sm">Histórico de Alterações e Validações</h3>
            </div>
            <div className="max-h-56 overflow-y-auto divide-y divide-[#F1F5F9]">
              {(state.profileAuditHistory || []).slice(0, 30).map((a) => (
                <div key={a.id} className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span>
                    <strong>{a.entityName}</strong> · {a.field} →{' '}
                    <span className="text-[#0B6633] font-semibold">{a.action}</span>
                  </span>
                  <span className="text-[#64748B] tabular-nums">
                    {a.actorName} ({a.at.slice(0, 10)})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  // mode === 'sources'
  const handleRunImport = () => {
    setFeedback(null);
    try {
      const parsed = JSON.parse(importJson);
      const res = importVerifiedRecords({
        sourceName: importSource.trim() || 'Importação verificada',
        players: Array.isArray(parsed.players) ? parsed.players : undefined,
        coaches: Array.isArray(parsed.coaches) ? parsed.coaches : undefined,
        staff: Array.isArray(parsed.staff) ? parsed.staff : undefined,
      });
      setFeedback({
        type: 'ok',
        text: `Importação concluída: ${res.added} adicionado(s), ${res.updated} actualizado(s) sem duplicar perfis, ${res.skipped} ignorado(s). Todos os registos ficaram pendentes de validação.`,
      });
      setImportJson('');
    } catch {
      setFeedback({
        type: 'err',
        text: 'Formato JSON inválido. Utilize objecto com arrays opcionais: { "players": [...], "coaches": [...], "staff": [...] }.',
      });
    }
  };

  return (
    <div className="space-y-4 text-xs">
      <div className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-2">
        <h2 className="font-display font-extrabold text-base text-[#0F172A] flex items-center gap-2">
          <Database className="w-4 h-4 text-[#0B6633]" />
          Fontes Autorizadas de Dados Reais
        </h2>
        <p className="text-[#475569]">
          O MOÇAMBOLA não assume a existência de APIs públicas abertas sem autorização. Abaixo
          consta o estado real de cada fonte e as condições de integração.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
          {dataSources.map((src: DataSourceConnector) => (
            <div key={src.id} className="p-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <strong className="text-[#0F172A]">{src.name}</strong>
                <select
                  aria-label={`Estado de ${src.name}`}
                  value={src.accessStatus}
                  disabled={isClubAdmin}
                  onChange={(e) =>
                    updateDataSourceStatus(src.id, e.target.value as DataSourceConnector['accessStatus'])
                  }
                  className="border border-[#CBD5E1] rounded px-1.5 py-0.5 text-[10px] font-bold bg-white"
                >
                  <option value="requer_autorizacao">Requer autorização</option>
                  <option value="disponivel_manual">Disponível (manual)</option>
                  <option value="ligada">Ligada</option>
                  <option value="indisponivel">Indisponível</option>
                </select>
              </div>
              <p className="text-[11px] text-[#475569]">{src.termsNote}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white border border-[#CBD5E1] rounded-md p-4 space-y-3">
        <h3 className="font-display font-bold text-sm text-[#0F172A] flex items-center gap-2">
          <Upload className="w-4 h-4 text-[#0B6633]" />
          Importação de Lote Verificado (JSON com deduplicação automática)
        </h3>
        {feedback && (
          <div
            className={`p-2.5 rounded border font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-900'
            }`}
          >
            {feedback.text}
          </div>
        )}
        <label className="block">
          <span className="font-semibold block mb-1">Nome da fonte autorizada</span>
          <input
            value={importSource}
            onChange={(e) => setImportSource(e.target.value)}
            className="w-full max-w-md border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
          />
        </label>
        <label className="block">
          <span className="font-semibold block mb-1">
            Conteúdo JSON (players, coaches, staff)
          </span>
          <textarea
            rows={5}
            value={importJson}
            onChange={(e) => setImportJson(e.target.value)}
            placeholder={'{\n  "players": [{ "name": "Nome Real", "clubId": "cfb", "position": "MED", "number": 8 }],\n  "staff": [{ "fullName": "Nome Real", "clubId": "cfb", "roleTitle": "Director Desportivo", "category": "direcao" }]\n}'}
            className="w-full font-mono text-[11px] border border-[#CBD5E1] rounded px-2.5 py-2 bg-white"
          />
        </label>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={handleRunImport}
            disabled={!importJson.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-[#0B6633] hover:bg-[#085228] disabled:opacity-40 text-white font-bold cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" /> Importar como pendente de verificação
          </button>
        </div>
      </div>
    </div>
  );
};
