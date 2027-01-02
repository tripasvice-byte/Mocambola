import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  History,
  Lock,
  MapPin,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  Trophy,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import {
  Club,
  Coach,
  Competition,
  Match,
  Player,
  PlayerPosition,
  PlayerStatus,
  ShieldStyle,
  Stadium,
  UserAccount,
  UserRole,
} from '../../types';
import { downloadCsv, getAllowedRolesToRegister, uid } from '../../utils/football';
import { processImageFileForPersistence } from '../../services/officialClubsFirestore';
import { ClubCrest } from '../shared/ClubCrest';
import {
  ClubAdminLocalStore,
  ClubAdminPreferences,
  ClubAuditEntry,
  ClubDocumentItem,
  ClubEnrollmentRequest,
  ClubInfrastructureItem,
  ClubMatchPrepRecord,
  formatDatePt,
  formatRelativeTimePt,
  formatShortDatePt,
  getDivisionLabel,
} from './clubAdminStorage';

interface BaseClubViewProps {
  club: Club;
  selectedSeason: string;
  clubPlayers: Player[];
  clubCoaches: Coach[];
  clubMatches: Match[];
  clubCompetitions: Competition[];
  clubUsers: UserAccount[];
  store: ClubAdminLocalStore;
  updateStore: (updater: (prev: ClubAdminLocalStore) => ClubAdminLocalStore) => void;
  logAudit: (kind: ClubAuditEntry['kind'], action: string, target: string) => void;
  notify: (msg: string, tone?: 'ok' | 'err') => void;
}

const INPUT_CLS =
  'w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1D6FEB]/30 focus:border-[#1D6FEB]';

/* -------------------------------------------------------------------------- */
/* 1. Registo e Dados do Clube                                                */
/* -------------------------------------------------------------------------- */
export const ClubProfileView: React.FC<
  BaseClubViewProps & { onOpenPublicClub?: (clubId: string) => void }
> = ({ club, logAudit, notify, onOpenPublicClub }) => {
  const { state, saveClub } = useMocambola();
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const teamPhotoRef = useRef<HTMLInputElement | null>(null);

  const [form, setForm] = useState({
    name: club.name,
    shortName: club.shortName,
    nickname: club.nickname || '',
    motto: club.motto || '',
    founded: String(club.founded || ''),
    president: club.president || '',
    email: club.email || '',
    city: club.city || '',
    province: club.province || '',
    district: club.district || '',
    stadiumId: club.stadiumId || '',
    website: club.website || '',
    historySummary: club.historySummary || '',
    primaryColor: club.primaryColor || '#0D47A1',
    secondaryColor: club.secondaryColor || '#FFFFFF',
    shieldStyle: (club.shieldStyle || 'classic') as ShieldStyle,
    logoUrl: club.logoUrl || '',
    teamPhotoUrl: club.teamPhotoUrl || '',
    teamPhotoCaption: club.teamPhotoCaption || '',
    facebook: club.socialLinks?.facebook || '',
    instagram: club.socialLinks?.instagram || '',
    youtube: club.socialLinks?.youtube || '',
    x: club.socialLinks?.x || '',
    reason: 'Actualização institucional pelo Administrador do Clube',
  });
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingLogo(true);
    const res = await processImageFileForPersistence(file, 'logo');
    setUploadingLogo(false);
    if (res.error) {
      notify(res.error, 'err');
      return;
    }
    setForm((f) => ({ ...f, logoUrl: res.dataUrl }));
    notify('Logótipo carregado. Clique em "Guardar Alterações Oficiais" para aplicar no sistema.');
  };

  const handleTeamPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await processImageFileForPersistence(file, 'teamPhoto');
    if (res.error) {
      notify(res.error, 'err');
      return;
    }
    setForm((f) => ({ ...f, teamPhotoUrl: res.dataUrl }));
    notify('Fotografia do plantel pronta a guardar.');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.shortName.trim()) {
      notify('Nome oficial e sigla do clube são obrigatórios.', 'err');
      return;
    }
    const logoChanged = (form.logoUrl || '') !== (club.logoUrl || '');
    const res = saveClub(
      {
        ...club,
        name: form.name.trim(),
        shortName: form.shortName.trim().toUpperCase(),
        nickname: form.nickname.trim() || undefined,
        motto: form.motto.trim() || undefined,
        founded: Number(form.founded) || club.founded,
        president: form.president.trim(),
        email: form.email.trim(),
        city: form.city.trim(),
        province: form.province.trim(),
        district: form.district.trim() || undefined,
        stadiumId: form.stadiumId,
        website: form.website.trim() || undefined,
        historySummary: form.historySummary.trim() || undefined,
        primaryColor: form.primaryColor,
        secondaryColor: form.secondaryColor,
        shieldStyle: form.shieldStyle,
        logoUrl: form.logoUrl || undefined,
        teamPhotoUrl: form.teamPhotoUrl || undefined,
        teamPhotoCaption: form.teamPhotoCaption.trim() || undefined,
        socialLinks: {
          facebook: form.facebook.trim() || undefined,
          instagram: form.instagram.trim() || undefined,
          youtube: form.youtube.trim() || undefined,
          x: form.x.trim() || undefined,
        },
      },
      {
        source: 'manual_authorized',
        reason: form.reason.trim() || 'Actualização manual pelo Administrador do Clube',
      }
    );
    if (!res.ok) {
      notify(res.error || 'Não foi possível guardar os dados do clube.', 'err');
      return;
    }
    logAudit(
      'clube',
      logoChanged ? 'Dados e logótipo oficial actualizados' : 'Dados oficiais do clube actualizados',
      form.name.trim()
    );
    notify('Dados oficiais e identidade visual guardados com protecção contra substituições automáticas.');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Registo e Dados do Clube</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Identificação oficial, contactos, logótipo protegido e presença pública de {club.name}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onOpenPublicClub && (
            <button
              type="button"
              onClick={() => onOpenPublicClub(club.id)}
              className="px-3.5 py-2 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 rounded-lg flex items-center gap-1.5 text-slate-700 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Ver Página Pública
            </button>
          )}
          <button
            type="submit"
            className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer"
          >
            Guardar Alterações Oficiais
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
        <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
        <span>
          Os dados e o logótipo oficial ficam guardados com protecção contra substituições automáticas (versão{' '}
          <strong>v{club.officialVersion || 1}</strong>). Imagens de notícias não substituem o emblema do clube.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Identity & Logo */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Emblema e Identidade Visual</h3>
          <div className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-dashed border-slate-200 bg-slate-50">
            <ClubCrest
              clubId={club.id}
              logoUrl={form.logoUrl || undefined}
              shortName={form.shortName}
              primaryColor={form.primaryColor}
              secondaryColor={form.secondaryColor}
              shieldStyle={form.shieldStyle}
              size={92}
            />
            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="hidden"
              onChange={handleLogoUpload}
            />
            <button
              type="button"
              onClick={() => logoInputRef.current?.click()}
              disabled={uploadingLogo}
              className="mt-4 px-3.5 py-2 text-xs font-semibold bg-[#0B2347] hover:bg-[#103063] text-white rounded-lg flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {uploadingLogo ? 'A processar...' : 'Carregar Logótipo Oficial'}
            </button>
            <p className="text-[11px] text-slate-500 mt-2 text-center">
              PNG, JPG, WEBP ou SVG. Aplicado em todo o sistema após guardar.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Cor Principal</span>
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm((f) => ({ ...f, primaryColor: e.target.value }))}
                className="w-full h-9 rounded-lg border border-slate-300 p-0.5 bg-white cursor-pointer"
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Cor Secundária</span>
              <input
                type="color"
                value={form.secondaryColor}
                onChange={(e) => setForm((f) => ({ ...f, secondaryColor: e.target.value }))}
                className="w-full h-9 rounded-lg border border-slate-300 p-0.5 bg-white cursor-pointer"
              />
            </label>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Foto Oficial do Plantel</span>
              <button
                type="button"
                onClick={() => teamPhotoRef.current?.click()}
                className="text-xs font-semibold text-[#1D6FEB] hover:underline cursor-pointer"
              >
                Carregar foto
              </button>
            </div>
            <input
              ref={teamPhotoRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={handleTeamPhotoUpload}
            />
            {form.teamPhotoUrl ? (
              <img
                src={form.teamPhotoUrl}
                alt="Plantel"
                className="w-full h-28 object-cover rounded-lg border border-slate-200"
              />
            ) : (
              <p className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-3 text-center">
                Nenhuma fotografia oficial do plantel carregada.
              </p>
            )}
          </div>
        </div>

        {/* Institutional Fields */}
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Dados Oficiais e Contactos</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Nome Oficial</span>
              <input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLS}
                required
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Sigla</span>
              <input
                value={form.shortName}
                onChange={(e) => setForm((f) => ({ ...f, shortName: e.target.value.toUpperCase() }))}
                className={INPUT_CLS}
                maxLength={10}
                required
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Alcunha</span>
              <input
                value={form.nickname}
                onChange={(e) => setForm((f) => ({ ...f, nickname: e.target.value }))}
                className={INPUT_CLS}
                placeholder="Ex.: Os Touros"
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Ano de Fundação</span>
              <input
                type="number"
                min={1900}
                max={2030}
                value={form.founded}
                onChange={(e) => setForm((f) => ({ ...f, founded: e.target.value }))}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Presidente / Responsável</span>
              <input
                value={form.president}
                onChange={(e) => setForm((f) => ({ ...f, president: e.target.value }))}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">E-mail Institucional</span>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Província</span>
              <input
                value={form.province}
                onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Cidade / Distrito</span>
              <input
                value={form.city}
                onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
                className={INPUT_CLS}
              />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Estádio Principal (Casa)</span>
              <select
                value={form.stadiumId}
                onChange={(e) => setForm((f) => ({ ...f, stadiumId: e.target.value }))}
                className={INPUT_CLS}
              >
                <option value="">— Seleccionar estádio —</option>
                {state.stadiums.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name} ({st.city})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Website Oficial</span>
              <input
                value={form.website}
                onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                className={INPUT_CLS}
                placeholder="https://..."
              />
            </label>
          </div>

          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Lema / Slogan</span>
            <input
              value={form.motto}
              onChange={(e) => setForm((f) => ({ ...f, motto: e.target.value }))}
              className={INPUT_CLS}
            />
          </label>

          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Resumo Histórico e Institucional</span>
            <textarea
              rows={3}
              value={form.historySummary}
              onChange={(e) => setForm((f) => ({ ...f, historySummary: e.target.value }))}
              className={INPUT_CLS}
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Facebook</span>
              <input value={form.facebook} onChange={(e) => setForm((f) => ({ ...f, facebook: e.target.value }))} className={INPUT_CLS} placeholder="https://facebook.com/..." />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Instagram</span>
              <input value={form.instagram} onChange={(e) => setForm((f) => ({ ...f, instagram: e.target.value }))} className={INPUT_CLS} placeholder="https://instagram.com/..." />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">YouTube</span>
              <input value={form.youtube} onChange={(e) => setForm((f) => ({ ...f, youtube: e.target.value }))} className={INPUT_CLS} placeholder="https://youtube.com/..." />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Motivo da Alteração (Histórico)</span>
              <input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} className={INPUT_CLS} />
            </label>
          </div>
        </div>
      </div>
    </form>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Equipas e Plantéis (Atletas + Equipa Técnica)                           */
/* -------------------------------------------------------------------------- */
export const ClubSquadView: React.FC<
  BaseClubViewProps & { initialSection?: 'players' | 'coaches'; autoOpenNew?: boolean; onConsumedAutoOpen?: () => void }
> = ({ club, clubPlayers, clubCoaches, logAudit, notify, initialSection = 'players', autoOpenNew, onConsumedAutoOpen }) => {
  const { savePlayer, deletePlayer, saveCoach, deleteCoach } = useMocambola();
  const [section, setSection] = useState<'players' | 'coaches'>(initialSection);
  const [query, setQuery] = useState('');
  const [posFilter, setPosFilter] = useState<string>('ALL');

  const [playerModal, setPlayerModal] = useState<Partial<Player> | null>(null);
  const [coachModal, setCoachModal] = useState<Partial<Coach> | null>(null);

  React.useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  React.useEffect(() => {
    if (autoOpenNew) {
      if (initialSection === 'coaches') {
        setCoachModal({ name: '', license: 'CAF A', nationality: 'Moçambique', experienceYears: 5, status: 'ativo', roleTitle: 'Treinador Adjunto' });
      } else {
        setPlayerModal({ name: '', number: 1, position: 'MED', nationality: 'Moçambique', age: 22, heightCm: 178, preferredFoot: 'Direito', status: 'ativo' });
      }
      onConsumedAutoOpen?.();
    }
  }, [autoOpenNew, initialSection, onConsumedAutoOpen]);

  const filteredPlayers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubPlayers
      .filter((p) => (posFilter === 'ALL' ? true : p.position === posFilter))
      .filter((p) => !q || p.name.toLowerCase().includes(q) || String(p.number).includes(q))
      .sort((a, b) => a.number - b.number);
  }, [clubPlayers, query, posFilter]);

  const filteredCoaches = useMemo(() => {
    const q = query.trim().toLowerCase();
    return clubCoaches.filter((c) => !q || c.name.toLowerCase().includes(q) || (c.roleTitle || '').toLowerCase().includes(q));
  }, [clubCoaches, query]);

  const handleSavePlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!playerModal?.name?.trim()) {
      notify('O nome do atleta é obrigatório.', 'err');
      return;
    }
    const existing = playerModal.id ? clubPlayers.find((p) => p.id === playerModal.id) : undefined;
    savePlayer({
      ...(existing || {}),
      id: playerModal.id,
      name: playerModal.name.trim(),
      number: Number(playerModal.number) || 1,
      position: (playerModal.position || 'MED') as PlayerPosition,
      nationality: playerModal.nationality?.trim() || 'Moçambique',
      age: Number(playerModal.age) || 21,
      heightCm: Number(playerModal.heightCm) || 176,
      preferredFoot: playerModal.preferredFoot || 'Direito',
      clubId: club.id,
      status: (playerModal.status || 'ativo') as PlayerStatus,
      goals: existing?.goals ?? 0,
      assists: existing?.assists ?? 0,
      shots: existing?.shots ?? 0,
      passes: existing?.passes ?? 0,
      minutes: existing?.minutes ?? 0,
      saves: existing?.saves ?? 0,
      yellowCards: existing?.yellowCards ?? 0,
      redCards: existing?.redCards ?? 0,
      history: existing?.history ?? [club.name],
    });
    logAudit('atleta', existing ? 'Atleta actualizado' : 'Atleta registado', `${playerModal.name.trim()} (#${playerModal.number || 1})`);
    notify(existing ? 'Ficha do atleta actualizada.' : 'Novo atleta registado no plantel do clube.');
    setPlayerModal(null);
  };

  const handleSaveCoach = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachModal?.name?.trim()) {
      notify('O nome do técnico é obrigatório.', 'err');
      return;
    }
    const existing = coachModal.id ? clubCoaches.find((c) => c.id === coachModal.id) : undefined;
    saveCoach({
      ...(existing || {}),
      id: coachModal.id,
      name: coachModal.name.trim(),
      license: coachModal.license || 'CAF A',
      nationality: coachModal.nationality?.trim() || 'Moçambique',
      clubId: club.id,
      experienceYears: Number(coachModal.experienceYears) || 1,
      status: coachModal.status || 'ativo',
      roleTitle: coachModal.roleTitle?.trim() || 'Treinador',
      roleCategory: 'equipa_tecnica',
      history: existing?.history ?? [club.name],
    });
    logAudit('tecnico', existing ? 'Membro da equipa técnica actualizado' : 'Técnico registado', coachModal.name.trim());
    notify(existing ? 'Equipa técnica actualizada.' : 'Novo membro registado na equipa técnica.');
    setCoachModal(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Equipas e Plantéis</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Gestão exclusiva dos atletas e da equipa técnica de {club.name}.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              section === 'players'
                ? setPlayerModal({ name: '', number: clubPlayers.length + 1, position: 'MED', nationality: 'Moçambique', age: 22, heightCm: 178, preferredFoot: 'Direito', status: 'ativo' })
                : setCoachModal({ name: '', license: 'CAF A', nationality: 'Moçambique', experienceYears: 4, status: 'ativo', roleTitle: 'Treinador Adjunto' })
            }
            className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            {section === 'players' ? 'Registar Atleta' : 'Registar Técnico'}
          </button>
        </div>
      </div>

      {/* Tabs & Search */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg">
          <button
            type="button"
            onClick={() => setSection('players')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${section === 'players' ? 'bg-[#1D6FEB] text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Atletas ({clubPlayers.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('coaches')}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${section === 'coaches' ? 'bg-[#1D6FEB] text-white' : 'text-slate-600 hover:text-slate-900'}`}
          >
            Equipa Técnica ({clubCoaches.length})
          </button>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={section === 'players' ? 'Pesquisar atleta ou camisola...' : 'Pesquisar técnico ou cargo...'}
              className="ps-8 pe-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1D6FEB]/25 w-56"
            />
          </div>
          {section === 'players' && (
            <select
              value={posFilter}
              onChange={(e) => setPosFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg text-slate-700"
            >
              <option value="ALL">Todas posições</option>
              <option value="GR">Guarda-Redes (GR)</option>
              <option value="DEF">Defesas (DEF)</option>
              <option value="MED">Médios (MED)</option>
              <option value="AVA">Avançados (AVA)</option>
            </select>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {section === 'players' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 text-start">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">#</th>
                  <th className="px-4 py-3 text-start font-semibold">Atleta</th>
                  <th className="px-4 py-3 text-start font-semibold">Posição</th>
                  <th className="px-4 py-3 text-start font-semibold">Idade</th>
                  <th className="px-4 py-3 text-start font-semibold">Nacionalidade</th>
                  <th className="px-4 py-3 text-start font-semibold">Estado</th>
                  <th className="px-4 py-3 text-end font-semibold">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPlayers.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                      Nenhum atleta encontrado para este clube.
                    </td>
                  </tr>
                ) : (
                  filteredPlayers.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-bold text-[#0B1F3A] tabular-nums">{p.number}</td>
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{p.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{p.position}</td>
                      <td className="px-4 py-2.5 text-slate-600 tabular-nums">{p.age}</td>
                      <td className="px-4 py-2.5 text-slate-600">{p.nationality}</td>
                      <td className="px-4 py-2.5 text-slate-700 capitalize">{p.status}</td>
                      <td className="px-4 py-2.5 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPlayerModal(p)}
                            className="p-1.5 rounded-md bg-blue-50 text-[#1D6FEB] hover:bg-blue-100 cursor-pointer"
                            title="Editar"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deletePlayer(p.id);
                              logAudit('atleta', 'Atleta removido do plantel', p.name);
                              notify('Atleta removido do plantel.');
                            }}
                            className="p-1.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-3 text-start font-semibold">Nome</th>
                  <th className="px-4 py-3 text-start font-semibold">Função</th>
                  <th className="px-4 py-3 text-start font-semibold">Licença</th>
                  <th className="px-4 py-3 text-start font-semibold">Experiência</th>
                  <th className="px-4 py-3 text-start font-semibold">Estado</th>
                  <th className="px-4 py-3 text-end font-semibold">Acções</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCoaches.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                      Nenhum membro registado na equipa técnica deste clube.
                    </td>
                  </tr>
                ) : (
                  filteredCoaches.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-2.5 font-semibold text-slate-900">{c.name}</td>
                      <td className="px-4 py-2.5 text-slate-600">{c.roleTitle || 'Treinador Principal'}</td>
                      <td className="px-4 py-2.5 text-slate-700">{c.license}</td>
                      <td className="px-4 py-2.5 text-slate-600 tabular-nums">{c.experienceYears} anos</td>
                      <td className="px-4 py-2.5 text-slate-700 capitalize">{c.status}</td>
                      <td className="px-4 py-2.5 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setCoachModal(c)}
                            className="p-1.5 rounded-md bg-blue-50 text-[#1D6FEB] hover:bg-blue-100 cursor-pointer"
                            title="Editar"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              deleteCoach(c.id);
                              logAudit('tecnico', 'Membro técnico removido', c.name);
                              notify('Membro técnico removido.');
                            }}
                            className="p-1.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Player Modal */}
      {playerModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSavePlayer} className="bg-white rounded-xl w-full max-w-lg border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{playerModal.id ? 'Editar Atleta' : 'Registar Novo Atleta'}</h3>
              <button type="button" onClick={() => setPlayerModal(null)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 grid grid-cols-2 gap-3.5">
              <label className="col-span-2 text-xs space-y-1">
                <span className="font-semibold text-slate-700">Nome Completo</span>
                <input value={playerModal.name || ''} onChange={(e) => setPlayerModal((p) => ({ ...p!, name: e.target.value }))} className={INPUT_CLS} required />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Número da Camisola</span>
                <input type="number" min={1} max={99} value={playerModal.number ?? 1} onChange={(e) => setPlayerModal((p) => ({ ...p!, number: Number(e.target.value) }))} className={INPUT_CLS} />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Posição</span>
                <select value={playerModal.position || 'MED'} onChange={(e) => setPlayerModal((p) => ({ ...p!, position: e.target.value as PlayerPosition }))} className={INPUT_CLS}>
                  <option value="GR">GR – Guarda-Redes</option>
                  <option value="DEF">DEF – Defesa</option>
                  <option value="MED">MED – Médio</option>
                  <option value="AVA">AVA – Avançado</option>
                </select>
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Idade</span>
                <input type="number" min={14} max={50} value={playerModal.age ?? 22} onChange={(e) => setPlayerModal((p) => ({ ...p!, age: Number(e.target.value) }))} className={INPUT_CLS} />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Altura (cm)</span>
                <input type="number" min={140} max={220} value={playerModal.heightCm ?? 178} onChange={(e) => setPlayerModal((p) => ({ ...p!, heightCm: Number(e.target.value) }))} className={INPUT_CLS} />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Nacionalidade</span>
                <input value={playerModal.nationality || 'Moçambique'} onChange={(e) => setPlayerModal((p) => ({ ...p!, nationality: e.target.value }))} className={INPUT_CLS} />
              </label>
              <label className="text-xs space-y-1">
                <span className="font-semibold text-slate-700">Pé Preferencial</span>
                <select value={playerModal.preferredFoot || 'Direito'} onChange={(e) => setPlayerModal((p) => ({ ...p!, preferredFoot: e.target.value as Player['preferredFoot'] }))} className={INPUT_CLS}>
                  <option value="Direito">Direito</option>
                  <option value="Esquerdo">Esquerdo</option>
                  <option value="Ambos">Ambos</option>
                </select>
              </label>
              <label className="col-span-2 text-xs space-y-1">
                <span className="font-semibold text-slate-700">Estado Clínico / Desportivo</span>
                <select value={playerModal.status || 'ativo'} onChange={(e) => setPlayerModal((p) => ({ ...p!, status: e.target.value as PlayerStatus }))} className={INPUT_CLS}>
                  <option value="ativo">Activo</option>
                  <option value="lesionado">Lesionado</option>
                  <option value="suspenso">Suspenso</option>
                </select>
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setPlayerModal(null)} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
                Guardar Atleta
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Coach Modal */}
      {coachModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveCoach} className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">{coachModal.id ? 'Editar Membro Técnico' : 'Registar Técnico'}</h3>
              <button type="button" onClick={() => setCoachModal(null)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Nome Completo</span>
                <input value={coachModal.name || ''} onChange={(e) => setCoachModal((c) => ({ ...c!, name: e.target.value }))} className={INPUT_CLS} required />
              </label>
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Cargo / Função</span>
                <input value={coachModal.roleTitle || ''} onChange={(e) => setCoachModal((c) => ({ ...c!, roleTitle: e.target.value }))} className={INPUT_CLS} placeholder="Ex.: Treinador Principal, Adjunto, Preparador Físico" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Licença</span>
                  <select value={coachModal.license || 'CAF A'} onChange={(e) => setCoachModal((c) => ({ ...c!, license: e.target.value as Coach['license'] }))} className={INPUT_CLS}>
                    <option value="CAF Pro">CAF Pro</option>
                    <option value="CAF A">CAF A</option>
                    <option value="CAF B">CAF B</option>
                    <option value="CAF C">CAF C</option>
                    <option value="Nacional">Nacional</option>
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Anos de Experiência</span>
                  <input type="number" min={0} max={50} value={coachModal.experienceYears ?? 3} onChange={(e) => setCoachModal((c) => ({ ...c!, experienceYears: Number(e.target.value) }))} className={INPUT_CLS} />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Nacionalidade</span>
                  <input value={coachModal.nationality || 'Moçambique'} onChange={(e) => setCoachModal((c) => ({ ...c!, nationality: e.target.value }))} className={INPUT_CLS} />
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Estado</span>
                  <select value={coachModal.status || 'ativo'} onChange={(e) => setCoachModal((c) => ({ ...c!, status: e.target.value as Coach['status'] }))} className={INPUT_CLS}>
                    <option value="ativo">Activo</option>
                    <option value="disponivel">Disponível</option>
                    <option value="suspenso">Suspenso</option>
                  </select>
                </label>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setCoachModal(null)} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200 rounded-lg cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
                Guardar Técnico
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Competições e Inscrições (Requer validação da Entidade Organizadora)    */
/* -------------------------------------------------------------------------- */
export const ClubCompetitionsView: React.FC<BaseClubViewProps> = ({
  club,
  selectedSeason,
  clubCompetitions,
  store,
  updateStore,
  logAudit,
  notify,
}) => {
  const { state, activeUser } = useMocambola();
  const [reqOpen, setReqOpen] = useState(false);
  const [reqCompId, setReqCompId] = useState('');
  const [reqNotes, setReqNotes] = useState('');

  const availableComps = useMemo(
    () =>
      state.competitions.filter(
        (c) => c.season === selectedSeason && !clubCompetitions.some((ec) => ec.id === c.id)
      ),
    [state.competitions, selectedSeason, clubCompetitions]
  );

  const clubRequests = useMemo(
    () => store.enrollmentRequests.filter((r) => r.clubId === club.id),
    [store.enrollmentRequests, club.id]
  );

  const submitRequest = (e: React.FormEvent) => {
    e.preventDefault();
    const comp = availableComps.find((c) => c.id === reqCompId);
    if (!comp) {
      notify('Seleccione uma competição válida.', 'err');
      return;
    }
    const newReq: ClubEnrollmentRequest = {
      id: uid('enr'),
      clubId: club.id,
      competitionId: comp.id,
      competitionName: comp.name,
      divisionLabel: getDivisionLabel(comp.divisionTier, comp.category),
      season: comp.season,
      notes: reqNotes.trim(),
      status: 'Pendente de Validação',
      requestedBy: activeUser.name,
      requestedAt: new Date().toISOString(),
    };
    updateStore((prev) => ({ ...prev, enrollmentRequests: [newReq, ...prev.enrollmentRequests] }));
    logAudit('inscricao', 'Pedido de inscrição submetido', `${comp.name} (${comp.season})`);
    notify('Pedido enviado. A inscrição depende de validação da Entidade Organizadora.');
    setReqCompId('');
    setReqNotes('');
    setReqOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Competições e Inscrições</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Inscrições oficiais de {club.name} na época {selectedSeason}, respeitando a separação entre divisões.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setReqOpen(true)}
          className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" />
          Solicitar Inscrição
        </button>
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
        <Lock className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          As inscrições oficiais em competições e divisões dependem sempre de validação da Entidade Organizadora (FMF).
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {clubCompetitions.length === 0 ? (
          <div className="md:col-span-2 bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
            Nenhuma competição confirmada para {club.name} na época {selectedSeason}.
          </div>
        ) : (
          clubCompetitions.map((c) => (
            <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-4 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-50 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0B1F3A]">{c.name}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {getDivisionLabel(c.divisionTier, c.category)} · Época {c.season}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Inscrito
              </span>
            </div>
          ))
        )}
      </div>

      {clubRequests.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
            <h3 className="text-xs font-bold text-[#0B1F3A]">Pedidos de Inscrição Submetidos</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {clubRequests.map((r) => (
              <div key={r.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-semibold text-slate-900">{r.competitionName}</p>
                  <p className="text-slate-500 mt-0.5">
                    {r.divisionLabel} · Época {r.season} · {formatRelativeTimePt(r.requestedAt)}
                  </p>
                </div>
                <span className="font-semibold text-amber-700">{r.status}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {reqOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={submitRequest} className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Solicitar Inscrição em Competição</h3>
              <button type="button" onClick={() => setReqOpen(false)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Competição (Época {selectedSeason})</span>
                <select value={reqCompId} onChange={(e) => setReqCompId(e.target.value)} className={INPUT_CLS} required>
                  <option value="">— Seleccionar competição —</option>
                  {availableComps.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({getDivisionLabel(c.divisionTier, c.category)})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Observações / Documentação Anexa</span>
                <textarea
                  rows={3}
                  value={reqNotes}
                  onChange={(e) => setReqNotes(e.target.value)}
                  className={INPUT_CLS}
                  placeholder="Indique referências de licenças ou documentação submetida..."
                />
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setReqOpen(false)} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
                Enviar Pedido
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Jogos e Resultados (Leitura oficial + Preparação de Jogo)               */
/* -------------------------------------------------------------------------- */
export const ClubMatchesView: React.FC<
  BaseClubViewProps & { onOpenPrepMatch?: (match: Match) => void; onOpenDetailsMatch?: (match: Match) => void }
> = ({ club, clubMatches, store, onOpenPrepMatch, onOpenDetailsMatch }) => {
  const { state, getClub } = useMocambola();
  const [filter, setFilter] = useState<'upcoming' | 'finished' | 'all'>('upcoming');

  const filtered = useMemo(() => {
    const list = clubMatches.filter((m) => {
      if (filter === 'upcoming') return m.status !== 'terminado';
      if (filter === 'finished') return m.status === 'terminado';
      return true;
    });
    return [...list].sort((a, b) =>
      filter === 'finished' ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date)
    );
  }, [clubMatches, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Jogos e Resultados</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Calendário homologado e consulta de resultados oficiais de {club.name}.
          </p>
        </div>
        <div className="flex items-center gap-1 bg-white border border-slate-200 p-1 rounded-lg">
          {([
            ['upcoming', 'Próximos'],
            ['finished', 'Realizados'],
            ['all', 'Todos'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                filter === key ? 'bg-[#1D6FEB] text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-slate-100 border border-slate-200 text-xs text-slate-700">
        <Lock className="w-4 h-4 text-slate-500 shrink-0" />
        <span>
          O Administrador do Clube não pode alterar resultados oficiais nem calendários homologados. Utilize &ldquo;Preparar Jogo&rdquo; para convocatória e notas internas.
        </span>
      </div>

      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
            Sem jogos neste filtro para a época seleccionada.
          </div>
        ) : (
          filtered.map((m) => {
            const home = getClub(m.homeClubId);
            const away = getClub(m.awayClubId);
            const comp = state.competitions.find((c) => c.id === m.competitionId);
            const stadium = state.stadiums.find((s) => s.id === (m.stadiumId || home?.stadiumId));
            const prep = store.matchPreps[m.id];

            return (
              <div key={m.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#0B2347]">{comp?.name || 'Competição'}</span>
                    <span>·</span>
                    <span>{m.roundLabel || `Jornada ${m.round}`}</span>
                    <span>·</span>
                    <span>{formatDatePt(m.date)} · {m.time}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubCrest clubId={home?.id} logoUrl={home?.logoUrl} shortName={home?.shortName || 'CLB'} primaryColor={home?.primaryColor || '#0D47A1'} secondaryColor={home?.secondaryColor || '#fff'} shieldStyle={home?.shieldStyle || 'classic'} size={28} />
                      <span className="text-sm font-bold text-slate-900 truncate">{home?.name || m.homeClubId}</span>
                    </div>
                    <span className="text-sm font-extrabold text-[#0B1F3A] tabular-nums px-2 py-0.5 bg-slate-100 rounded-md shrink-0">
                      {m.status === 'terminado' ? `${m.homeScore} – ${m.awayScore}` : 'VS'}
                    </span>
                    <div className="flex items-center gap-2 min-w-0">
                      <ClubCrest clubId={away?.id} logoUrl={away?.logoUrl} shortName={away?.shortName || 'CLB'} primaryColor={away?.primaryColor || '#0D47A1'} secondaryColor={away?.secondaryColor || '#fff'} shieldStyle={away?.shieldStyle || 'classic'} size={28} />
                      <span className="text-sm font-bold text-slate-900 truncate">{away?.name || m.awayClubId}</span>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 flex items-center gap-1">
                    <MapPin className="w-3 h-3" />
                    {stadium ? `${stadium.name} – ${stadium.city}` : 'Estádio por confirmar'}
                    {prep?.ready && (
                      <>
                        <span>·</span>
                        <span className="text-emerald-700 font-semibold">Preparação concluída ({prep.convokedPlayerIds.length} convocados)</span>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDetailsMatch?.(m)}
                    className="px-3 py-1.5 text-xs font-semibold border border-slate-300 bg-white hover:bg-slate-50 rounded-lg text-slate-700 cursor-pointer"
                  >
                    Ver Detalhes
                  </button>
                  {m.status !== 'terminado' && (
                    <button
                      type="button"
                      onClick={() => onOpenPrepMatch?.(m)}
                      className="px-3 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer"
                    >
                      Preparar Jogo
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Documentos e Licenças                                                   */
/* -------------------------------------------------------------------------- */
export const ClubDocumentsView: React.FC<BaseClubViewProps> = ({
  club,
  store,
  updateStore,
  logAudit,
  notify,
}) => {
  const { activeUser } = useMocambola();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ClubDocumentItem['category']>('Licença Desportiva');
  const [validUntil, setValidUntil] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [pendingFile, setPendingFile] = useState<{ name: string; sizeKb: number; dataUrl: string } | null>(null);

  const docs = useMemo(
    () => store.documents.filter((d) => d.clubId === club.id),
    [store.documents, club.id]
  );

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      notify('O ficheiro não deve ultrapassar 1,5 MB no armazenamento local.', 'err');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPendingFile({
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        dataUrl: typeof reader.result === 'string' ? reader.result : '',
      });
      if (!title) setTitle(file.name.replace(/\.[^.]+$/, ''));
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      notify('Indique o título do documento.', 'err');
      return;
    }
    const item: ClubDocumentItem = {
      id: uid('doc'),
      clubId: club.id,
      title: title.trim(),
      category,
      fileName: pendingFile?.name || `${title.trim().replace(/\s+/g, '_')}.pdf`,
      fileSizeKb: pendingFile?.sizeKb || 0,
      validUntil: validUntil || undefined,
      status: 'Válido',
      dataUrl: pendingFile?.dataUrl,
      uploadedBy: activeUser.name,
      uploadedAt: new Date().toISOString(),
    };
    updateStore((prev) => ({ ...prev, documents: [item, ...prev.documents] }));
    logAudit('documento', 'Documento oficial carregado', item.title);
    notify('Documento guardado no arquivo do clube.');
    setTitle('');
    setValidUntil('');
    setPendingFile(null);
    setShowAdd(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Documentos e Licenças</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Arquivo documental, licenças desportivas, seguros e certidões de {club.name}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          Carregar Documento
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {docs.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Nenhum documento carregado ainda. Clique em &ldquo;Carregar Documento&rdquo; para adicionar licenças, declarações ou contratos.
          </div>
        ) : (
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 text-start font-semibold">Documento</th>
                <th className="px-4 py-3 text-start font-semibold">Categoria</th>
                <th className="px-4 py-3 text-start font-semibold">Validade</th>
                <th className="px-4 py-3 text-start font-semibold">Tamanho</th>
                <th className="px-4 py-3 text-end font-semibold">Acções</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {docs.map((d) => (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-slate-900">{d.title}</p>
                    <p className="text-[11px] text-slate-500">{d.fileName}</p>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{d.category}</td>
                  <td className="px-4 py-3 text-slate-600">{d.validUntil ? formatShortDatePt(d.validUntil) : '—'}</td>
                  <td className="px-4 py-3 text-slate-600 tabular-nums">{d.fileSizeKb ? `${d.fileSizeKb} KB` : '—'}</td>
                  <td className="px-4 py-3 text-end">
                    <div className="inline-flex items-center gap-1.5">
                      {d.dataUrl && (
                        <a
                          href={d.dataUrl}
                          download={d.fileName}
                          className="p-1.5 rounded-md bg-blue-50 text-[#1D6FEB] hover:bg-blue-100"
                          title="Descarregar"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          updateStore((prev) => ({ ...prev, documents: prev.documents.filter((x) => x.id !== d.id) }));
                          logAudit('documento', 'Documento removido', d.title);
                          notify('Documento removido do arquivo.');
                        }}
                        className="p-1.5 rounded-md bg-red-50 text-red-600 hover:bg-red-100 cursor-pointer"
                        title="Eliminar"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showAdd && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleSaveDoc} className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Carregar Documento / Licença</h3>
              <button type="button" onClick={() => setShowAdd(false)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Título do Documento</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} className={INPUT_CLS} required placeholder="Ex.: Licença FMF Época 2027" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Categoria</span>
                  <select value={category} onChange={(e) => setCategory(e.target.value as ClubDocumentItem['category'])} className={INPUT_CLS}>
                    <option value="Licença Desportiva">Licença Desportiva</option>
                    <option value="Seguro">Seguro</option>
                    <option value="Certidão">Certidão</option>
                    <option value="Acta">Acta</option>
                    <option value="Contrato">Contrato</option>
                    <option value="Outro">Outro</option>
                  </select>
                </label>
                <label className="text-xs space-y-1">
                  <span className="font-semibold text-slate-700">Válido até</span>
                  <input type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)} className={INPUT_CLS} />
                </label>
              </div>
              <div>
                <input ref={fileRef} type="file" className="hidden" onChange={handleFilePick} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="w-full py-4 border-2 border-dashed border-slate-300 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  {pendingFile ? `${pendingFile.name} (${pendingFile.sizeKb} KB)` : 'Clique para seleccionar ficheiro (máx. 1,5 MB)'}
                </button>
              </div>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
                Guardar Documento
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Estádio e Infra-estruturas                                              */
/* -------------------------------------------------------------------------- */
export const ClubStadiumView: React.FC<BaseClubViewProps> = ({ club, store, updateStore, logAudit, notify }) => {
  const { state, saveStadium } = useMocambola();
  const stadium = state.stadiums.find((s) => s.id === club.stadiumId);

  const [form, setForm] = useState<Partial<Stadium>>(
    stadium || { name: '', city: club.city, province: club.province, capacity: 10000, surface: 'Relva Natural', lighting: true, status: 'operacional' }
  );
  const [infraName, setInfraName] = useState('');

  const infraList = useMemo(
    () => store.infrastructure.filter((i) => i.clubId === club.id),
    [store.infrastructure, club.id]
  );

  const handleSaveStadium = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name?.trim()) {
      notify('Nome do estádio é obrigatório.', 'err');
      return;
    }
    saveStadium({
      id: stadium?.id,
      name: form.name.trim(),
      city: form.city?.trim() || club.city,
      province: form.province?.trim() || club.province,
      capacity: Number(form.capacity) || 0,
      surface: form.surface || 'Relva Natural',
      lighting: Boolean(form.lighting),
      status: form.status || 'operacional',
    });
    logAudit('clube', 'Dados do estádio actualizados', form.name.trim());
    notify('Informações do estádio guardadas.');
  };

  const addInfra = (e: React.FormEvent) => {
    e.preventDefault();
    if (!infraName.trim()) return;
    const item: ClubInfrastructureItem = {
      id: uid('inf'),
      clubId: club.id,
      name: infraName.trim(),
      condition: 'Operacional',
      notes: '',
    };
    updateStore((prev) => ({ ...prev, infrastructure: [...prev.infrastructure, item] }));
    logAudit('clube', 'Infra-estrutura registada', item.name);
    setInfraName('');
    notify('Infra-estrutura adicionada.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Estádio e Infra-estruturas</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Gestão das instalações desportivas associadas a {club.name}.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSaveStadium} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <h3 className="text-sm font-bold text-[#0B1F3A] flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#1D6FEB]" />
            Estádio Oficial (Casa)
          </h3>
          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Nome do Estádio</span>
            <input value={form.name || ''} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} className={INPUT_CLS} required />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Cidade</span>
              <input value={form.city || ''} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} className={INPUT_CLS} />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Província</span>
              <input value={form.province || ''} onChange={(e) => setForm((f) => ({ ...f, province: e.target.value }))} className={INPUT_CLS} />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Capacidade</span>
              <input type="number" min={0} value={form.capacity ?? 0} onChange={(e) => setForm((f) => ({ ...f, capacity: Number(e.target.value) }))} className={INPUT_CLS} />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Piso</span>
              <select value={form.surface || 'Relva Natural'} onChange={(e) => setForm((f) => ({ ...f, surface: e.target.value as Stadium['surface'] }))} className={INPUT_CLS}>
                <option value="Relva Natural">Relva Natural</option>
                <option value="Relva Sintética">Relva Sintética</option>
                <option value="Híbrida">Híbrida</option>
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Estado</span>
              <select value={form.status || 'operacional'} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as Stadium['status'] }))} className={INPUT_CLS}>
                <option value="operacional">Operacional</option>
                <option value="manutencao">Manutenção</option>
                <option value="interdito">Interdito</option>
              </select>
            </label>
            <label className="text-xs flex items-center gap-2 pt-5">
              <input type="checkbox" checked={Boolean(form.lighting)} onChange={(e) => setForm((f) => ({ ...f, lighting: e.target.checked }))} />
              <span className="font-semibold text-slate-700">Iluminação Artificial</span>
            </label>
          </div>
          <div className="pt-2">
            <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
              Guardar Dados do Estádio
            </button>
          </div>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3.5">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Outras Instalações do Clube</h3>
          <form onSubmit={addInfra} className="flex gap-2">
            <input value={infraName} onChange={(e) => setInfraName(e.target.value)} placeholder="Ex.: Campo de Treino 1, Balneário A, Ginásio..." className={INPUT_CLS} />
            <button type="submit" className="px-3.5 py-2 text-xs font-bold bg-[#0B2347] text-white rounded-lg shrink-0 cursor-pointer">
              Adicionar
            </button>
          </form>
          <div className="space-y-2">
            {infraList.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-lg border border-slate-200">
                Sem instalações adicionais registadas.
              </p>
            ) : (
              infraList.map((inf) => (
                <div key={inf.id} className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{inf.name}</p>
                    <p className="text-[11px] text-emerald-700">{inf.condition}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateStore((prev) => ({ ...prev, infrastructure: prev.infrastructure.filter((x) => x.id !== inf.id) }))}
                    className="p-1.5 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 7. Gestão de Utilizadores (Respeita permissões da plataforma)              */
/* -------------------------------------------------------------------------- */
export const ClubUsersView: React.FC<BaseClubViewProps> = ({ club, clubUsers, logAudit, notify }) => {
  const { activeUser, saveUser } = useMocambola();
  const allowedRoles = useMemo(() => getAllowedRolesToRegister(activeUser.role), [activeUser.role]);
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>(allowedRoles[0] || 'Editor do Clube');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveUser({
      name: name.trim(),
      email: email.trim(),
      role,
      clubId: club.id,
      entityId: club.entityId,
      status: 'ativo',
      lastLogin: 'Nunca',
    });
    if (!res.ok) {
      notify(res.errorMessage || 'Não foi possível criar o utilizador.', 'err');
      return;
    }
    logAudit('utilizador', 'Conta de colaborador criada', `${name.trim()} (${role})`);
    notify('Utilizador criado com permissões exclusivas deste clube.');
    setName('');
    setEmail('');
    setModalOpen(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Gestão de Utilizadores</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Contas e permissões dos colaboradores associados a {club.name}.
          </p>
        </div>
        {allowedRoles.length > 0 && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Adicionar Utilizador
          </button>
        )}
      </div>

      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-blue-50 border border-blue-200 text-xs text-blue-900">
        <Shield className="w-4 h-4 text-[#1D6FEB] shrink-0" />
        <span>
          Os perfis disponíveis respeitam rigorosamente as permissões atribuídas pela administração da plataforma:{' '}
          <strong>{allowedRoles.length > 0 ? allowedRoles.join(', ') : 'Apenas leitura'}</strong>.
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 text-start font-semibold">Nome</th>
              <th className="px-4 py-3 text-start font-semibold">E-mail</th>
              <th className="px-4 py-3 text-start font-semibold">Perfil</th>
              <th className="px-4 py-3 text-start font-semibold">Estado</th>
              <th className="px-4 py-3 text-start font-semibold">Último acesso</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clubUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Nenhum utilizador associado a este clube.
                </td>
              </tr>
            ) : (
              clubUsers.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{u.name}</td>
                  <td className="px-4 py-3 text-slate-600">{u.email}</td>
                  <td className="px-4 py-3 text-slate-700">{u.role}</td>
                  <td className="px-4 py-3">
                    <span className={u.status === 'ativo' ? 'text-emerald-700 font-semibold' : 'text-slate-500'}>
                      {u.status === 'ativo' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{u.lastLogin}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreate} className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden">
            <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
              <h3 className="font-bold text-sm">Novo Utilizador do Clube</h3>
              <button type="button" onClick={() => setModalOpen(false)} className="text-white/75 hover:text-white cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5">
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Nome Completo</span>
                <input value={name} onChange={(e) => setName(e.target.value)} className={INPUT_CLS} required />
              </label>
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">E-mail</span>
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLS} required />
              </label>
              <label className="block text-xs space-y-1">
                <span className="font-semibold text-slate-700">Perfil / Permissões</span>
                <select value={role} onChange={(e) => setRole(e.target.value as UserRole)} className={INPUT_CLS}>
                  {allowedRoles.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                Cancelar
              </button>
              <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
                Criar Conta
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 8. Relatórios do Clube                                                     */
/* -------------------------------------------------------------------------- */
export const ClubReportsView: React.FC<BaseClubViewProps> = ({
  club,
  selectedSeason,
  clubPlayers,
  clubCoaches,
  clubMatches,
  store,
}) => {
  const { getClub } = useMocambola();
  const finished = clubMatches.filter((m) => m.status === 'terminado');
  const wins = finished.filter((m) => (m.homeClubId === club.id ? m.homeScore > m.awayScore : m.awayScore > m.homeScore)).length;
  const draws = finished.filter((m) => m.homeScore === m.awayScore).length;
  const losses = finished.length - wins - draws;
  const goalsFor = finished.reduce((acc, m) => acc + (m.homeClubId === club.id ? m.homeScore : m.awayScore), 0);
  const goalsAgainst = finished.reduce((acc, m) => acc + (m.homeClubId === club.id ? m.awayScore : m.homeScore), 0);
  const clubAudit = store.audit.filter((a) => a.clubId === club.id);

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Relatórios do Clube</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Indicadores desportivos e exportações administrativas de {club.name} · Época {selectedSeason}.
        </p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {[
          { label: 'Jogos Realizados', value: finished.length, color: 'text-[#0B1F3A]' },
          { label: 'Vitórias / Empates / Derrotas', value: `${wins} / ${draws} / ${losses}`, color: 'text-emerald-700' },
          { label: 'Golos Marcados / Sofridos', value: `${goalsFor} / ${goalsAgainst}`, color: 'text-[#1D6FEB]' },
          { label: 'Atletas Activos', value: clubPlayers.filter((p) => p.status === 'ativo').length, color: 'text-purple-700' },
        ].map((kpi) => (
          <div key={kpi.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">{kpi.label}</p>
            <p className={`text-2xl font-display font-extrabold mt-1 tabular-nums ${kpi.color}`}>{kpi.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `plantel-${club.shortName}-${selectedSeason}.csv`,
              ['Numero', 'Nome', 'Posicao', 'Idade', 'Nacionalidade', 'Estado', 'Golos', 'Assistencias'],
              clubPlayers.map((p) => [p.number, p.name, p.position, p.age, p.nationality, p.status, p.goals, p.assists])
            )
          }
          className="bg-white border border-slate-200 hover:border-[#1D6FEB] rounded-xl p-4 text-start flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#0B1F3A]">Exportar Plantel (CSV)</p>
            <p className="text-xs text-slate-500 mt-0.5">{clubPlayers.length} atletas registados</p>
          </div>
          <Download className="w-5 h-5 text-[#1D6FEB]" />
        </button>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `equipa-tecnica-${club.shortName}.csv`,
              ['Nome', 'Funcao', 'Licenca', 'Experiencia', 'Estado'],
              clubCoaches.map((c) => [c.name, c.roleTitle || 'Treinador', c.license, c.experienceYears, c.status])
            )
          }
          className="bg-white border border-slate-200 hover:border-[#1D6FEB] rounded-xl p-4 text-start flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#0B1F3A]">Exportar Equipa Técnica (CSV)</p>
            <p className="text-xs text-slate-500 mt-0.5">{clubCoaches.length} técnicos registados</p>
          </div>
          <Download className="w-5 h-5 text-[#1D6FEB]" />
        </button>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `jogos-${club.shortName}-${selectedSeason}.csv`,
              ['Data', 'Hora', 'Jornada', 'Casa', 'Visitante', 'Resultado', 'Estado'],
              clubMatches.map((m) => [
                m.date,
                m.time,
                m.roundLabel || `J${m.round}`,
                getClub(m.homeClubId)?.name || m.homeClubId,
                getClub(m.awayClubId)?.name || m.awayClubId,
                m.status === 'terminado' ? `${m.homeScore}-${m.awayScore}` : '-',
                m.status,
              ])
            )
          }
          className="bg-white border border-slate-200 hover:border-[#1D6FEB] rounded-xl p-4 text-start flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#0B1F3A]">Exportar Calendário e Resultados (CSV)</p>
            <p className="text-xs text-slate-500 mt-0.5">{clubMatches.length} jogos na época</p>
          </div>
          <Download className="w-5 h-5 text-[#1D6FEB]" />
        </button>
        <button
          type="button"
          onClick={() =>
            downloadCsv(
              `historico-admin-${club.shortName}.csv`,
              ['Data', 'Tipo', 'Accao', 'Alvo', 'Responsavel', 'Perfil'],
              clubAudit.map((a) => [a.at, a.kind, a.action, a.target, a.actorName, a.actorRole])
            )
          }
          className="bg-white border border-slate-200 hover:border-[#1D6FEB] rounded-xl p-4 text-start flex items-center justify-between gap-3 cursor-pointer"
        >
          <div>
            <p className="text-sm font-bold text-[#0B1F3A]">Exportar Histórico Administrativo (CSV)</p>
            <p className="text-xs text-slate-500 mt-0.5">{clubAudit.length} registos de auditoria</p>
          </div>
          <Download className="w-5 h-5 text-[#1D6FEB]" />
        </button>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 9. Configurações e Histórico Completo do Clube                             */
/* -------------------------------------------------------------------------- */
export const ClubSettingsView: React.FC<BaseClubViewProps> = ({
  club,
  store,
  updateStore,
  logAudit,
  notify,
}) => {
  const existingPrefs: ClubAdminPreferences = store.preferences[club.id] || {
    clubId: club.id,
    publicEmailVisible: true,
    publicPhone: '',
    autoMatchPrepReminderDays: 2,
    defaultKitHome: 'Principal',
    defaultKitAway: 'Alternativo',
  };
  const [prefs, setPrefs] = useState<ClubAdminPreferences>(existingPrefs);
  const clubAudit = useMemo(
    () => store.audit.filter((a) => a.clubId === club.id),
    [store.audit, club.id]
  );

  const handleSavePrefs = (e: React.FormEvent) => {
    e.preventDefault();
    updateStore((prev) => ({ ...prev, preferences: { ...prev.preferences, [club.id]: prefs } }));
    logAudit('config', 'Preferências do clube actualizadas', club.name);
    notify('Configurações guardadas.');
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display font-extrabold text-xl text-[#0B1F3A]">Configurações do Clube</h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Preferências institucionais e registo completo de alterações administrativas.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSavePrefs} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#0B1F3A]">Preferências Institucionais</h3>
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={prefs.publicEmailVisible}
              onChange={(e) => setPrefs((p) => ({ ...p, publicEmailVisible: e.target.checked }))}
            />
            <span className="font-medium text-slate-700">Mostrar e-mail institucional na página pública do clube</span>
          </label>
          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Telefone de Secretaria</span>
            <input value={prefs.publicPhone} onChange={(e) => setPrefs((p) => ({ ...p, publicPhone: e.target.value }))} className={INPUT_CLS} placeholder="+258 84 000 0000" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Equipamento Casa</span>
              <input value={prefs.defaultKitHome} onChange={(e) => setPrefs((p) => ({ ...p, defaultKitHome: e.target.value }))} className={INPUT_CLS} />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Equipamento Alternativo</span>
              <input value={prefs.defaultKitAway} onChange={(e) => setPrefs((p) => ({ ...p, defaultKitAway: e.target.value }))} className={INPUT_CLS} />
            </label>
          </div>
          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Lembrete de preparação de jogo (dias antes)</span>
            <input
              type="number"
              min={1}
              max={14}
              value={prefs.autoMatchPrepReminderDays}
              onChange={(e) => setPrefs((p) => ({ ...p, autoMatchPrepReminderDays: Number(e.target.value) }))}
              className={INPUT_CLS}
            />
          </label>
          <button type="submit" className="px-4 py-2 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
            Guardar Preferências
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col max-h-[420px]">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
            <History className="w-4 h-4 text-[#1D6FEB]" />
            <h3 className="text-sm font-bold text-[#0B1F3A]">Histórico Administrativo ({clubAudit.length})</h3>
          </div>
          <div className="overflow-y-auto divide-y divide-slate-100 flex-1">
            {clubAudit.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">Nenhuma alteração registada nesta sessão.</p>
            ) : (
              clubAudit.map((entry) => (
                <div key={entry.id} className="px-4 py-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{entry.action}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">{formatRelativeTimePt(entry.at)}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {entry.target} · {entry.actorName} ({entry.actorRole})
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal: Preparar Jogo (Convocados & Notas internas)                         */
/* -------------------------------------------------------------------------- */
export const MatchPrepModal: React.FC<{
  match: Match;
  club: Club;
  clubPlayers: Player[];
  existing?: ClubMatchPrepRecord;
  actorName: string;
  onSave: (record: ClubMatchPrepRecord) => void;
  onClose: () => void;
}> = ({ match, club, clubPlayers, existing, actorName, onSave, onClose }) => {
  const { getClub, state } = useMocambola();
  const home = getClub(match.homeClubId);
  const away = getClub(match.awayClubId);
  const stadium = state.stadiums.find((s) => s.id === (match.stadiumId || home?.stadiumId));
  const [selectedIds, setSelectedIds] = useState<string[]>(
    existing?.convokedPlayerIds || clubPlayers.filter((p) => p.status === 'ativo').slice(0, 18).map((p) => p.id)
  );
  const [kitColor, setKitColor] = useState<ClubMatchPrepRecord['kitColor']>(existing?.kitColor || 'Principal');
  const [arrivalTime, setArrivalTime] = useState(existing?.arrivalTime || '13:30');
  const [captainName, setCaptainName] = useState(existing?.captainName || '');
  const [notes, setNotes] = useState(existing?.notes || '');
  const [ready, setReady] = useState(existing?.ready ?? false);

  const togglePlayer = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      matchId: match.id,
      clubId: club.id,
      convokedPlayerIds: selectedIds,
      kitColor,
      arrivalTime,
      captainName: captainName.trim(),
      notes: notes.trim(),
      ready,
      updatedAt: new Date().toISOString(),
      updatedBy: actorName,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="bg-white rounded-xl w-full max-w-2xl max-h-[90vh] flex flex-col border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-sm">Preparação do Jogo</h3>
            <p className="text-[11px] text-sky-200 mt-0.5">
              {home?.shortName || match.homeClubId} vs {away?.shortName || match.awayClubId} · {formatDatePt(match.date)} · {stadium?.name || 'Estádio por confirmar'}
            </p>
          </div>
          <button type="button" onClick={onClose} className="text-white/75 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Equipamento</span>
              <select value={kitColor} onChange={(e) => setKitColor(e.target.value as ClubMatchPrepRecord['kitColor'])} className={INPUT_CLS}>
                <option value="Principal">Principal</option>
                <option value="Alternativo">Alternativo</option>
                <option value="Terceiro">Terceiro</option>
              </select>
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Hora de Chegada</span>
              <input type="time" value={arrivalTime} onChange={(e) => setArrivalTime(e.target.value)} className={INPUT_CLS} />
            </label>
            <label className="text-xs space-y-1">
              <span className="font-semibold text-slate-700">Capitão</span>
              <input value={captainName} onChange={(e) => setCaptainName(e.target.value)} className={INPUT_CLS} placeholder="Nome do capitão" />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0B1F3A]">Lista de Convocados ({selectedIds.length} seleccionados)</span>
              <span className="text-[11px] text-slate-500">Não altera fichas oficiais homologadas</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-52 overflow-y-auto p-2 rounded-lg border border-slate-200 bg-slate-50">
              {clubPlayers.map((p) => {
                const checked = selectedIds.includes(p.id);
                return (
                  <label key={p.id} className={`flex items-center gap-2 px-2.5 py-1.5 rounded-md text-xs cursor-pointer ${checked ? 'bg-blue-50 text-[#0B2347] font-semibold' : 'bg-white text-slate-700'}`}>
                    <input type="checkbox" checked={checked} onChange={() => togglePlayer(p.id)} />
                    <span className="tabular-nums font-bold w-5">{p.number}</span>
                    <span className="truncate flex-1">{p.name}</span>
                    <span className="text-[10px] text-slate-400">{p.position}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <label className="block text-xs space-y-1">
            <span className="font-semibold text-slate-700">Notas Logísticas e Pré-Jogo</span>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={INPUT_CLS} placeholder="Transporte, credenciais, observações médicas..." />
          </label>

          <label className="flex items-center gap-2 text-xs font-semibold text-emerald-800">
            <input type="checkbox" checked={ready} onChange={(e) => setReady(e.target.checked)} />
            Marcar preparação deste encontro como concluída
          </label>
        </div>

        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button type="button" onClick={onClose} className="px-3.5 py-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
            Cancelar
          </button>
          <button type="submit" className="px-4 py-1.5 text-xs font-bold bg-[#1D6FEB] hover:bg-[#1557C0] text-white rounded-lg cursor-pointer">
            Guardar Preparação
          </button>
        </div>
      </form>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* Modal: Detalhes do Jogo (Leitura Oficial)                                  */
/* -------------------------------------------------------------------------- */
export const MatchDetailsModal: React.FC<{ match: Match; onClose: () => void }> = ({ match, onClose }) => {
  const { getClub, state } = useMocambola();
  const home = getClub(match.homeClubId);
  const away = getClub(match.awayClubId);
  const comp = state.competitions.find((c) => c.id === match.competitionId);
  const stadium = state.stadiums.find((s) => s.id === (match.stadiumId || home?.stadiumId));

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/55 flex items-center justify-center p-4">
      <div className="bg-white rounded-xl w-full max-w-md border border-slate-200 shadow-xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#071A36] text-white flex items-center justify-between">
          <h3 className="font-bold text-sm">Ficha Oficial do Jogo</h3>
          <button type="button" onClick={onClose} className="text-white/75 hover:text-white cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4 text-center">
          <p className="text-xs font-semibold text-[#1D6FEB]">
            {comp?.name || 'Competição'} · {match.roundLabel || `Jornada ${match.round}`}
          </p>
          <div className="flex items-center justify-around gap-3">
            <div className="flex flex-col items-center gap-1.5 flex-1">
              <ClubCrest clubId={home?.id} logoUrl={home?.logoUrl} shortName={home?.shortName || 'CLB'} primaryColor={home?.primaryColor || '#0D47A1'} secondaryColor={home?.secondaryColor || '#fff'} shieldStyle={home?.shieldStyle || 'classic'} size={54} />
              <p className="text-xs font-bold text-slate-900">{home?.name || match.homeClubId}</p>
              <span className="text-[10px] text-slate-500">Casa</span>
            </div>
            <div className="px-3 py-1.5 rounded-lg bg-slate-100 font-display font-extrabold text-lg text-[#0B1F3A] tabular-nums">
              {match.status === 'terminado' ? `${match.homeScore} – ${match.awayScore}` : 'VS'}
            </div>
            <div className="flex flex-col items-center gap-1.5 flex-1">
              <ClubCrest clubId={away?.id} logoUrl={away?.logoUrl} shortName={away?.shortName || 'CLB'} primaryColor={away?.primaryColor || '#0D47A1'} secondaryColor={away?.secondaryColor || '#fff'} shieldStyle={away?.shieldStyle || 'classic'} size={54} />
              <p className="text-xs font-bold text-slate-900">{away?.name || match.awayClubId}</p>
              <span className="text-[10px] text-slate-500">Visitante</span>
            </div>
          </div>
          <div className="text-xs text-slate-600 space-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-3 text-start">
            <p className="flex items-center gap-2"><CalendarDays className="w-3.5 h-3.5 text-[#1D6FEB]" /> {formatDatePt(match.date)}</p>
            <p className="flex items-center gap-2"><Clock className="w-3.5 h-3.5 text-[#1D6FEB]" /> {match.time}</p>
            <p className="flex items-center gap-2"><MapPin className="w-3.5 h-3.5 text-[#1D6FEB]" /> {stadium ? `${stadium.name} – ${stadium.city}` : 'Estádio por confirmar'}</p>
            <p className="flex items-center gap-2"><AlertCircle className="w-3.5 h-3.5 text-slate-500" /> Estado oficial: <strong className="capitalize">{match.status.replace('_', ' ')}</strong></p>
          </div>
        </div>
        <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end">
          <button type="button" onClick={onClose} className="px-4 py-1.5 text-xs font-bold bg-[#0B2347] text-white rounded-lg cursor-pointer">
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

// Re-export subtle icons check helper for dashboard
export const CLUB_AUDIT_ICONS: Record<ClubAuditEntry['kind'], React.FC<{ className?: string }>> = {
  clube: Building2,
  atleta: Users,
  tecnico: UserPlus,
  noticia: FileText,
  imagem: Eye,
  documento: FileText,
  inscricao: Trophy,
  jogo: CalendarDays,
  utilizador: Users,
  config: Shield,
};
