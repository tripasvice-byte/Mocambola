import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Camera,
  CheckCircle2,
  CloudUpload,
  Edit3,
  Eye,
  FileCheck2,
  Film,
  Play,
  Send,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import { EditorialStatus, MediaItem, NewsCategory, VisualTheme } from '../../types';
import {
  canApproveEditorial,
  canDirectPublishMedia,
  getLeagueMeta,
  resolveOriginInfo,
} from '../../utils/football';
import { EditorialVisual } from '../shared/EditorialVisual';

const NEWS_CATEGORIES: NewsCategory[] = [
  'Moçambola',
  'Taça',
  'Feminino',
  'Formação',
  'Transferências',
  'Comunicado',
];

const VISUAL_THEMES: VisualTheme[] = [
  'floodlight',
  'emerald',
  'coral',
  'navy',
  'gold',
  'crimson',
  'pitch',
];

const TITLE_MAX = 150;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_INLINE_VIDEO_BYTES = 4 * 1024 * 1024;

function getStatusBadgeClass(status?: EditorialStatus): string {
  switch (status) {
    case 'pendente':
      return 'bg-amber-50 text-amber-800 border border-amber-200';
    case 'rascunho':
      return 'bg-[#F1F3F5] text-[#4B5563] border border-[#D1D5DB]';
    case 'rejeitado':
      return 'bg-red-50 text-red-700 border border-red-200';
    default:
      return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '03:00';
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('data:video') || /\.(mp4|webm|ogg)(\?|$)/i.test(url) || url.startsWith('blob:');
}

export const MediaContentEditor: React.FC = () => {
  const { state, activeUser, saveMedia, deleteMedia, getClub, t, tDate, tShortDate, tMediaType, tNewsCat } =
    useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const canApprove =
    canApproveEditorial(activeUser.role) || activeUser.role === 'Gestor de Multimédia';
  const canDirectPub = canDirectPublishMedia(activeUser.role);
  const isClubScoped =
    (activeUser.role === 'Administrador do Clube' || activeUser.role === 'Editor do Clube') &&
    Boolean(activeUser.clubId);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const listSectionRef = useRef<HTMLDivElement | null>(null);

  const [typeFilter, setTypeFilter] = useState<'all' | MediaItem['type']>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [form, setForm] = useState<{
    title: string;
    type: MediaItem['type'];
    category: NewsCategory;
    duration: string;
    description: string;
    visualTheme: VisualTheme;
    clubId: string;
    mediaUrl?: string;
    mediaKind?: 'image' | 'video';
    featured: boolean;
  }>({
    title: '',
    type: 'video',
    category: 'Moçambola',
    duration: '03:00',
    description: '',
    visualTheme: 'floodlight',
    clubId: isClubScoped ? activeUser.clubId || '' : '',
    mediaUrl: undefined,
    mediaKind: undefined,
    featured: false,
  });

  const resetForm = () => {
    setEditingId(null);
    setUploadWarning(null);
    setForm({
      title: '',
      type: 'video',
      category: 'Moçambola',
      duration: '03:00',
      description: '',
      visualTheme: 'floodlight',
      clubId: isClubScoped ? activeUser.clubId || '' : '',
      mediaUrl: undefined,
      mediaKind: undefined,
      featured: false,
    });
  };

  const statusLabel = (st?: EditorialStatus) => {
    if (st === 'pendente') return t('editorial.pending');
    if (st === 'rascunho') return t('editorial.draft');
    if (st === 'rejeitado') return t('editorial.rejected');
    return t('editorial.published');
  };

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    setUploadWarning(null);
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isImage && !isVideo) return;

    if (isImage && file.size > MAX_IMAGE_BYTES) {
      setUploadWarning(t('editor.sizeWarning'));
      return;
    }

    if (isVideo) {
      const previewUrl = URL.createObjectURL(file);
      const probe = document.createElement('video');
      probe.preload = 'metadata';
      probe.onloadedmetadata = () => {
        const dur = formatSeconds(probe.duration);
        if (file.size <= MAX_INLINE_VIDEO_BYTES) {
          const reader = new FileReader();
          reader.onload = () => {
            setForm((f) => ({
              ...f,
              type: f.type === 'foto' ? 'video' : f.type,
              duration: dur,
              mediaUrl: typeof reader.result === 'string' ? reader.result : previewUrl,
              mediaKind: 'video',
            }));
          };
          reader.readAsDataURL(file);
        } else {
          setForm((f) => ({
            ...f,
            type: f.type === 'foto' ? 'video' : f.type,
            duration: dur,
            mediaUrl: previewUrl,
            mediaKind: 'video',
          }));
        }
      };
      probe.onerror = () => {
        setForm((f) => ({
          ...f,
          type: f.type === 'foto' ? 'video' : f.type,
          mediaUrl: previewUrl,
          mediaKind: 'video',
        }));
      };
      probe.src = previewUrl;
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((f) => ({
          ...f,
          mediaUrl: reader.result as string,
          mediaKind: 'image',
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const scopedMedia = useMemo(() => {
    return scoped.media.filter((m) => {
      if (isClubScoped && activeUser.clubId && m.clubId && m.clubId !== activeUser.clubId) {
        return false;
      }
      return true;
    });
  }, [scoped.media, isClubScoped, activeUser.clubId]);

  const visibleMedia = useMemo(() => {
    return scopedMedia.filter((m) => typeFilter === 'all' || m.type === typeFilter);
  }, [scopedMedia, typeFilter]);

  const recentMedia = useMemo(() => scopedMedia.slice(0, 4), [scopedMedia]);

  const startEdit = (m: MediaItem) => {
    setEditingId(m.id);
    setForm({
      title: m.title,
      type: m.type,
      category: m.category,
      duration: m.duration,
      description: m.description,
      visualTheme: m.visualTheme,
      clubId: m.clubId || '',
      mediaUrl: m.mediaUrl,
      mediaKind: m.mediaUrl ? (isVideoUrl(m.mediaUrl) ? 'video' : 'image') : undefined,
      featured: Boolean(m.featured),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const previewIsVideo = form.mediaKind === 'video' || isVideoUrl(form.mediaUrl);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#0B6633]/20 text-[#0B6633] flex items-center justify-center shrink-0">
            <Film className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-2xl sm:text-[28px] text-[#0B1220] leading-tight">
                {editingId ? t('editorial.editingMode') : t('admin.mediaAdminTitle')}
              </h1>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
                {leagueMeta.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#5A6270] mt-0.5">
              {t('admin.mediaAdminDesc')}
            </p>
          </div>
        </div>

        {editingId && (
          <button
            type="button"
            onClick={resetForm}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D1D5DB] bg-white text-xs font-semibold text-[#374151] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            {t('common.cancel')}
          </button>
        )}
      </div>

      {isClubScoped && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-medium">
          {t('workspace.clubScopeNotice')}
        </div>
      )}

      {feedback && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl px-4 py-2.5 text-xs font-semibold flex items-center gap-2 shadow-xs">
          <CheckCircle2 className="w-4 h-4 text-[#0B6633]" /> {feedback}
        </div>
      )}

      {/* 2-COLUMN EDITOR + LIVE PREVIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-5 items-start">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.title.trim()) return;
            const existing = editingId ? state.media.find((x) => x.id === editingId) : undefined;
            const linkedClubId = isClubScoped ? activeUser.clubId : form.clubId || undefined;
            const linkedClub = linkedClubId ? getClub(linkedClubId) : undefined;
            saveMedia({
              ...(existing ? { id: existing.id } : {}),
              title: form.title.trim(),
              type: form.type,
              category: form.category,
              duration: form.duration.trim() || (form.type === 'foto' ? '12 fotos' : '03:00'),
              description: form.description.trim(),
              visualTheme: form.visualTheme,
              clubId: linkedClubId,
              competitionId: existing?.competitionId || scoped.competitions[0]?.id,
              leagueScope: existing?.leagueScope || scoped.scope,
              province: existing?.province || linkedClub?.province || scoped.province,
              district: existing?.district || linkedClub?.district || scoped.district,
              schoolId: existing?.schoolId || linkedClub?.schoolId || scoped.schoolId,
              mediaUrl: form.mediaUrl,
              featured: canDirectPub ? form.featured : false,
              author: existing?.author || activeUser.name,
              date: existing?.date || TODAY_ISO,
              views: existing?.views ?? 0,
              status: canDirectPub ? 'publicado' : 'pendente',
            });
            setFeedback(
              canDirectPub ? t('admin.publish') : t('editorial.submittedMsg')
            );
            setTimeout(() => setFeedback(null), 3500);
            resetForm();
          }}
          className="bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-5 sm:p-6 space-y-5"
        >
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {t('editor.titleLabel')} <span className="text-[#DC2626]">*</span>
            </label>
            <input
              required
              maxLength={TITLE_MAX}
              placeholder={t('admin.mediaTitlePlaceholder')}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full text-sm border border-[#D1D5DB] focus:border-[#0B6633] focus:ring-2 focus:ring-[#0B6633]/15 rounded-xl px-3.5 py-2.5 outline-none transition-all text-[#111827]"
            />
            <div className="flex justify-end mt-1">
              <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                {form.title.length} / {TITLE_MAX}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {t('admin.descPlaceholder')}
            </label>
            <textarea
              rows={4}
              placeholder={t('admin.descPlaceholder')}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full text-sm border border-[#D1D5DB] focus:border-[#0B6633] focus:ring-2 focus:ring-[#0B6633]/15 rounded-xl px-3.5 py-2.5 outline-none resize-y text-[#111827]"
            />
          </div>

          {/* Drag-and-drop Media Zone */}
          <div className="space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#0B6633] flex items-center justify-center shrink-0 mt-0.5">
                <CloudUpload className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-bold text-base text-[#0B1220] leading-tight">
                  {t('editor.multimediaTitle')}
                </h2>
                <p className="text-xs text-[#6B7280]">{t('editor.multimediaDesc')}</p>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={(e) => {
                handleFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />

            <div
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-xl px-4 py-7 text-center cursor-pointer transition-all ${
                isDragging
                  ? 'border-[#0B6633] bg-[#ECFDF5]'
                  : 'border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0B6633]/60 hover:bg-[#ECFDF5]/40'
              }`}
            >
              <CloudUpload
                className={`w-8 h-8 mx-auto mb-2 ${
                  isDragging ? 'text-[#0B6633]' : 'text-[#1E293B]'
                }`}
              />
              <p className="text-xs sm:text-sm font-bold text-[#0B1220]">
                {t('editor.dropzoneTitle')}
              </p>
              <p className="text-[11px] text-[#6B7280] mt-1">
                {t('editor.dropzoneHint')}
              </p>
            </div>

            {uploadWarning && (
              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5">
                {uploadWarning}
              </p>
            )}

            {form.mediaUrl && (
              <div className="relative w-44 aspect-[16/10] rounded-xl overflow-hidden bg-[#0B1220] border-2 border-[#0B6633]">
                {previewIsVideo ? (
                  <video src={form.mediaUrl} className="w-full h-full object-cover" muted />
                ) : (
                  <img src={form.mediaUrl} alt="" className="w-full h-full object-cover" />
                )}
                <button
                  type="button"
                  onClick={() =>
                    setForm((f) => ({ ...f, mediaUrl: undefined, mediaKind: undefined }))
                  }
                  aria-label={t('common.delete')}
                  className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-black/75 hover:bg-red-600 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <label className="block">
              <span className="text-xs font-bold text-[#111827] block mb-1.5">Tipo</span>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as MediaItem['type'] })}
                className="w-full text-xs sm:text-sm font-medium border border-[#D1D5DB] rounded-xl px-3 py-2.5 bg-white cursor-pointer"
              >
                <option value="video">{tMediaType('video')}</option>
                <option value="destaque">{tMediaType('destaque')}</option>
                <option value="foto">{tMediaType('foto')}</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold text-[#111827] block mb-1.5">
                {t('editor.categoryLabel')}
              </span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as NewsCategory })}
                className="w-full text-xs sm:text-sm font-medium border border-[#D1D5DB] rounded-xl px-3 py-2.5 bg-white cursor-pointer"
              >
                {NEWS_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {tNewsCat(c)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block">
              <span className="text-xs font-bold text-[#111827] block mb-1.5">
                {t('editorial.galleryCount')}
              </span>
              <input
                placeholder="03:00 / 12 fotos"
                value={form.duration}
                onChange={(e) => setForm({ ...form, duration: e.target.value })}
                className="w-full text-xs sm:text-sm border border-[#D1D5DB] rounded-xl px-3 py-2.5 bg-white"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {!isClubScoped && (
              <label className="block">
                <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                  {t('editorial.associatedClub')}
                </span>
                <select
                  value={form.clubId}
                  onChange={(e) => setForm({ ...form, clubId: e.target.value })}
                  className="w-full text-xs border border-[#D1D5DB] rounded-xl px-3 py-2 bg-white"
                >
                  <option value="">{t('editorial.platformGeneral')}</option>
                  {scoped.clubs.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block">
              <span className="text-[11px] font-semibold text-[#5A6270] block mb-1">
                {t('editor.visualThemeLabel')}
              </span>
              <select
                value={form.visualTheme}
                onChange={(e) =>
                  setForm({ ...form, visualTheme: e.target.value as VisualTheme })
                }
                className="w-full text-xs border border-[#D1D5DB] rounded-xl px-3 py-2 bg-white capitalize"
              >
                {VISUAL_THEMES.map((v) => (
                  <option key={v} value={v}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB]">
            {canDirectPub ? (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#374151] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                />
                <span>{t('editorial.featuredHighlight')}</span>
              </label>
            ) : (
              <span className="text-[11px] text-[#6B7280]">{activeUser.name}</span>
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B6633] hover:bg-[#085229] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {editingId
                ? t('editorial.updateItem')
                : canDirectPub
                ? t('admin.publish')
                : t('editorial.submitApproval')}
            </button>
          </div>
        </form>

        {/* RIGHT COLUMN: LIVE PREVIEW + RECENT MEDIA */}
        <div className="space-y-5">
          <section className="bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-5 space-y-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#ECFDF5] text-[#0B6633] flex items-center justify-center shrink-0 mt-0.5">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-[#0B1220] leading-tight">
                  {t('editor.previewTitle')}
                </h2>
                <p className="text-xs text-[#6B7280]">{t('editor.previewDesc')}</p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-[#E5E7EB] bg-[#FAFBFD]">
              <div className="relative aspect-[16/9] bg-[#0B1220] overflow-hidden">
                {form.mediaUrl ? (
                  previewIsVideo ? (
                    <video src={form.mediaUrl} className="w-full h-full object-cover" controls />
                  ) : (
                    <img src={form.mediaUrl} alt="" className="w-full h-full object-cover" />
                  )
                ) : (
                  <EditorialVisual
                    theme={form.visualTheme}
                    label={tMediaType(form.type)}
                    compact
                    className="w-full h-full"
                  />
                )}
                <span className="absolute top-3 start-3 px-2.5 py-1 rounded-md bg-[#0B6633] text-white text-[11px] font-bold shadow">
                  {tNewsCat(form.category)}
                </span>
                {form.type !== 'foto' && !previewIsVideo && (
                  <span className="absolute bottom-3 end-3 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1 tabular-nums">
                    <Play className="w-3 h-3 fill-current" />
                    {form.duration}
                  </span>
                )}
                {form.type === 'foto' && (
                  <span className="absolute bottom-3 end-3 px-2 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold inline-flex items-center gap-1">
                    <Camera className="w-3 h-3" />
                    {form.duration}
                  </span>
                )}
              </div>

              <div className="p-4 space-y-2">
                <h3 className="font-display font-extrabold text-xl text-[#0B1220] leading-snug line-clamp-2">
                  {form.title.trim() || t('editor.previewPlaceholderTitle')}
                </h3>
                <p className="text-xs text-[#4B5563] line-clamp-3">
                  {form.description.trim() || t('editor.previewPlaceholderBody')}
                </p>
                <div className="pt-3 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#6B7280]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {tShortDate(TODAY_ISO)}
                  </span>
                  <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    {activeUser.name}
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section className="bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-4 h-4 text-[#0B6633]" />
                <h2 className="font-display font-bold text-lg text-[#0B1220] leading-none">
                  {t('editor.recentTitle')}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => listSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0B6633] hover:underline cursor-pointer"
              >
                <span>{t('editor.viewAll')}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="divide-y divide-[#F1F5F9]">
              {recentMedia.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B7280]">
                  {t('editorial.noItems')}
                </p>
              ) : (
                recentMedia.map((m) => {
                  const effStatus: EditorialStatus = m.status || 'publicado';
                  return (
                    <div key={m.id} className="py-3 flex items-center justify-between gap-3 group">
                      <button
                        type="button"
                        onClick={() => startEdit(m)}
                        className="flex items-center gap-3 min-w-0 text-start cursor-pointer"
                      >
                        <div className="w-16 h-11 rounded-lg overflow-hidden bg-[#0B1220] shrink-0 border border-[#E5E7EB]">
                          {m.mediaUrl && !isVideoUrl(m.mediaUrl) ? (
                            <img src={m.mediaUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <EditorialVisual
                              theme={m.visualTheme}
                              compact
                              className="w-full h-full"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111827] truncate group-hover:text-[#0B6633]">
                            {m.title}
                          </p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                            {tShortDate(m.date)} · {m.duration}
                          </p>
                        </div>
                      </button>

                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${getStatusBadgeClass(
                          effStatus
                        )}`}
                      >
                        {statusLabel(effStatus)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* FULL MULTIMEDIA MANAGEMENT LIST */}
      <div ref={listSectionRef} className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', t('media.all')],
              ['foto', t('media.photos')],
              ['video', t('media.videos')],
              ['destaque', t('media.highlights')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTypeFilter(id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                typeFilter === id
                  ? 'bg-[#0B6633] border-[#0B6633] text-white'
                  : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#0B6633]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="border border-[#E5E7EB] rounded-2xl bg-white shadow-sm divide-y divide-[#F1F5F9] overflow-hidden text-xs">
          {visibleMedia.length === 0 ? (
            <p className="p-8 text-center text-[#5A6270]">{t('editorial.noItems')}</p>
          ) : (
            visibleMedia.map((m) => {
              const effStatus: EditorialStatus = m.status || 'publicado';
              const linkedClub = m.clubId ? getClub(m.clubId) : undefined;
              const origin = resolveOriginInfo({
                competitionId: m.competitionId,
                clubId: m.clubId,
                leagueScope: m.leagueScope,
                province: m.province,
                district: m.district,
                schoolId: m.schoolId,
                competitions: state.competitions,
                clubs: state.clubs,
                schools: state.schools,
              });
              return (
                <div
                  key={m.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-14 h-11 rounded-lg overflow-hidden border border-[#E5E7EB] shrink-0 bg-[#0B1220]">
                      {m.mediaUrl && !isVideoUrl(m.mediaUrl) ? (
                        <img src={m.mediaUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <EditorialVisual theme={m.visualTheme} compact className="w-full h-full" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-[#111318] truncate">{m.title}</p>
                      <p className="text-[11px] text-[#5A6270] flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${origin.badgeClass}`}>
                          {origin.originText}
                        </span>
                        <span>
                          {tMediaType(m.type)} · {m.duration} · {tNewsCat(m.category)} ·{' '}
                          {tDate(m.date)}
                        </span>
                        {linkedClub && (
                          <span className="font-semibold text-[#111318]">
                            · {linkedClub.shortName}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(
                            effStatus
                          )}`}
                        >
                          {statusLabel(effStatus)}
                        </span>
                        {m.featured && (
                          <span className="text-amber-700 font-semibold">
                            · {t('editorial.featuredHighlight')}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {canApprove && effStatus === 'pendente' && (
                      <button
                        type="button"
                        onClick={() => saveMedia({ ...m, status: 'publicado' })}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('editorial.approvePublish')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(m)}
                      className="p-2 rounded-lg text-[#374151] hover:text-[#0B6633] hover:bg-[#ECFDF5] cursor-pointer"
                      aria-label={t('common.edit')}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteMedia(m.id)}
                      className="text-red-600 hover:bg-red-50 p-2 rounded-lg cursor-pointer"
                      aria-label={t('common.delete')}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
