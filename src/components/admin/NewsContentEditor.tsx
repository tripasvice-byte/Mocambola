import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bold,
  Calendar,
  CheckCircle2,
  CloudUpload,
  Edit3,
  Eye,
  FileCheck2,
  Italic,
  Link2,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Paperclip,
  Play,
  Plus,
  Quote,
  Save,
  Send,
  SquarePen,
  Strikethrough,
  Trash2,
  Underline,
  User,
  X,
  XCircle,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useScopedLeagueData } from '../../hooks/useScopedLeagueData';
import { useMocambola } from '../../store/MocambolaContext';
import {
  EditorialStatus,
  NewsArticle,
  NewsCategory,
  NewsMediaAttachment,
  VisualTheme,
} from '../../types';
import {
  canApproveEditorial,
  canDirectPublishNews,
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
  'emerald',
  'coral',
  'navy',
  'gold',
  'crimson',
  'pitch',
  'floodlight',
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

function stripFormatting(input: string): string {
  return input
    .replace(/^#{1,3}\s+/gm, '')
    .replace(/^>\s+/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_~`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function countWords(text: string): number {
  const cleaned = stripFormatting(text);
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function formatSeconds(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const rem = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const NewsContentEditor: React.FC = () => {
  const { state, activeUser, saveNews, deleteNews, getClub, t, tDate, tShortDate, tNewsCat } =
    useMocambola();
  const scoped = useScopedLeagueData();
  const leagueMeta = getLeagueMeta(scoped.scope);
  const canApprove = canApproveEditorial(activeUser.role);
  const canDirectPub = canDirectPublishNews(activeUser.role);
  const isClubScoped =
    (activeUser.role === 'Administrador do Clube' || activeUser.role === 'Editor do Clube') &&
    Boolean(activeUser.clubId);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const listSectionRef = useRef<HTMLDivElement | null>(null);

  const [statusFilter, setStatusFilter] = useState<'all' | EditorialStatus>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [reviewNote, setReviewNote] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkUrl, setLinkUrl] = useState('https://');
  const [blockType, setBlockType] = useState<'p' | 'h1' | 'h2'>('p');

  const [form, setForm] = useState<{
    title: string;
    summary: string;
    content: string;
    category: NewsCategory;
    visualTheme: VisualTheme;
    visibility: 'publica' | 'destaque' | 'clube';
    clubId: string;
    coverAttachmentId: string | null;
    attachments: NewsMediaAttachment[];
  }>({
    title: '',
    summary: '',
    content: '',
    category: 'Moçambola',
    visualTheme: 'emerald',
    visibility: 'destaque',
    clubId: isClubScoped ? activeUser.clubId || '' : '',
    coverAttachmentId: null,
    attachments: [],
  });

  const resetForm = () => {
    setEditingId(null);
    setUploadWarning(null);
    setLinkOpen(false);
    setLinkUrl('https://');
    setBlockType('p');
    setIsExpanded(false);
    setForm({
      title: '',
      summary: '',
      content: '',
      category: 'Moçambola',
      visualTheme: 'emerald',
      visibility: 'destaque',
      clubId: isClubScoped ? activeUser.clubId || '' : '',
      coverAttachmentId: null,
      attachments: [],
    });
  };

  const statusLabel = (st?: EditorialStatus) => {
    if (st === 'pendente') return t('editorial.pending');
    if (st === 'rascunho') return t('editorial.draft');
    if (st === 'rejeitado') return t('editorial.rejected');
    return t('editorial.published');
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadWarning(null);
    Array.from(files).forEach((file) => {
      const isVideo = file.type.startsWith('video/');
      const isImage = file.type.startsWith('image/');
      if (!isImage && !isVideo) return;

      if (isImage && file.size > MAX_IMAGE_BYTES) {
        setUploadWarning(t('editor.sizeWarning'));
        return;
      }

      const newId = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const pushAttachment = (url: string, duration?: string) => {
        const attachment: NewsMediaAttachment = {
          id: newId,
          type: isVideo ? 'video' : 'image',
          url,
          name: file.name,
          duration,
        };
        setForm((prev) => {
          const next = [...prev.attachments, attachment];
          const nextCover =
            prev.coverAttachmentId || (attachment.type === 'image' ? attachment.id : null);
          return { ...prev, attachments: next, coverAttachmentId: nextCover };
        });
      };

      if (isVideo) {
        const previewUrl = URL.createObjectURL(file);
        const probe = document.createElement('video');
        probe.preload = 'metadata';
        probe.onloadedmetadata = () => {
          const dur = formatSeconds(probe.duration);
          if (file.size <= MAX_INLINE_VIDEO_BYTES) {
            const reader = new FileReader();
            reader.onload = () => {
              if (typeof reader.result === 'string') {
                pushAttachment(reader.result, dur);
              } else {
                pushAttachment(previewUrl, dur);
              }
            };
            reader.readAsDataURL(file);
          } else {
            pushAttachment(previewUrl, dur);
          }
        };
        probe.onerror = () => {
          pushAttachment(previewUrl);
        };
        probe.src = previewUrl;
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          pushAttachment(reader.result);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeAttachment = (id: string) => {
    setForm((prev) => {
      const next = prev.attachments.filter((a) => a.id !== id);
      let nextCover = prev.coverAttachmentId;
      if (nextCover === id) {
        const firstImg = next.find((a) => a.type === 'image');
        nextCover = firstImg ? firstImg.id : null;
      }
      return { ...prev, attachments: next, coverAttachmentId: nextCover };
    });
  };

  const applyWrap = (prefix: string, suffix: string, fallbackText = '') => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const selected = form.content.slice(start, end) || fallbackText;
    const before = form.content.slice(0, start);
    const after = form.content.slice(end);
    const next = `${before}${prefix}${selected}${suffix}${after}`;
    setForm((f) => ({ ...f, content: next }));
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + prefix.length + selected.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const applyLinePrefix = (prefix: string) => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? form.content.length;
    const end = el.selectionEnd ?? form.content.length;
    const before = form.content.slice(0, start);
    const selected = form.content.slice(start, end) || '';
    const after = form.content.slice(end);
    const needsNewline = before.length > 0 && !before.endsWith('\n');
    const insertion = `${needsNewline ? '\n' : ''}${prefix}${selected}`;
    setForm((f) => ({ ...f, content: `${before}${insertion}${after}` }));
    requestAnimationFrame(() => {
      el.focus();
      const cursor = start + insertion.length;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const insertLink = () => {
    const clean = linkUrl.trim();
    if (!clean || clean === 'https://') {
      setLinkOpen(false);
      return;
    }
    const safeUrl = /^https?:\/\//i.test(clean) ? clean : `https://${clean}`;
    applyWrap('[', `](${safeUrl})`, 'link');
    setLinkOpen(false);
    setLinkUrl('https://');
  };

  const handleBlockChange = (next: 'p' | 'h1' | 'h2') => {
    setBlockType(next);
    if (next === 'h1') applyLinePrefix('# ');
    if (next === 'h2') applyLinePrefix('## ');
  };

  const coverImage = useMemo(() => {
    const chosen = form.attachments.find((a) => a.id === form.coverAttachmentId && a.type === 'image');
    if (chosen) return chosen;
    return form.attachments.find((a) => a.type === 'image');
  }, [form.attachments, form.coverAttachmentId]);

  const firstVideo = useMemo(
    () => form.attachments.find((a) => a.type === 'video'),
    [form.attachments]
  );

  const wordTotal = useMemo(() => countWords(form.content), [form.content]);

  const saveArticle = (targetStatus: EditorialStatus) => {
    if (!form.title.trim()) return;
    const bodyText = form.content.trim() || form.summary.trim();
    if (!bodyText) return;

    const derivedSummary =
      form.summary.trim() ||
      stripFormatting(bodyText).slice(0, 165) +
        (stripFormatting(bodyText).length > 165 ? '…' : '');

    const existing = editingId ? state.news.find((n) => n.id === editingId) : undefined;
    const featuredFlag = canDirectPub && form.visibility !== 'clube';
    const linkedClubId = isClubScoped
      ? activeUser.clubId
      : form.clubId || undefined;
    const linkedClub = linkedClubId ? getClub(linkedClubId) : undefined;
    const defaultComp = scoped.competitions[0];

    saveNews({
      ...(existing ? { id: existing.id } : {}),
      title: form.title.trim(),
      summary: derivedSummary,
      content: bodyText,
      category: form.category,
      visualTheme: form.visualTheme,
      featured: featuredFlag,
      clubId: linkedClubId,
      competitionId: existing?.competitionId || defaultComp?.id,
      leagueScope: existing?.leagueScope || scoped.scope,
      province: existing?.province || linkedClub?.province || scoped.province,
      district: existing?.district || linkedClub?.district || scoped.district,
      schoolId: existing?.schoolId || linkedClub?.schoolId || scoped.schoolId,
      imageUrl: coverImage?.url,
      attachments: form.attachments.length ? form.attachments : undefined,
      author: existing?.author || activeUser.name,
      date: existing?.date || TODAY_ISO,
      status: targetStatus,
      submittedBy: existing?.submittedBy || activeUser.id,
      reviewNote: targetStatus === 'publicado' ? undefined : existing?.reviewNote,
    });

    if (targetStatus === 'pendente') {
      setFeedback(t('editorial.submittedMsg'));
    } else if (targetStatus === 'rascunho') {
      setFeedback(`${t('editorial.saveDraft')}: OK`);
    } else {
      setFeedback(
        featuredFlag
          ? t('editor.publishedToSlider')
          : editingId
          ? t('editorial.updateItem')
          : t('admin.publishNews')
      );
    }
    setTimeout(() => setFeedback(null), 4000);
    resetForm();
  };

  const startEdit = (n: NewsArticle) => {
    setEditingId(n.id);
    const hydratedAttachments: NewsMediaAttachment[] =
      n.attachments && n.attachments.length > 0
        ? n.attachments
        : n.imageUrl
        ? [{ id: `cover-${n.id}`, type: 'image', url: n.imageUrl, name: 'capa' }]
        : [];
    const coverMatch =
      hydratedAttachments.find((a) => a.url === n.imageUrl && a.type === 'image') ||
      hydratedAttachments.find((a) => a.type === 'image');

    setForm({
      title: n.title,
      summary: n.summary,
      content: n.content,
      category: n.category,
      visualTheme: n.visualTheme,
      visibility: n.featured ? 'destaque' : n.clubId && isClubScoped ? 'clube' : 'publica',
      clubId: n.clubId || '',
      coverAttachmentId: coverMatch ? coverMatch.id : null,
      attachments: hydratedAttachments,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scopedNews = useMemo(() => {
    return scoped.news.filter((n) => {
      if (isClubScoped && activeUser.clubId) {
        const myClub = getClub(activeUser.clubId);
        const matchesClub =
          n.clubId === activeUser.clubId ||
          n.submittedBy === activeUser.id ||
          (myClub ? n.title.toLowerCase().includes(myClub.shortName.toLowerCase()) : false);
        if (!matchesClub) return false;
      }
      return true;
    });
  }, [scoped.news, isClubScoped, activeUser.id, activeUser.clubId, getClub]);

  const visibleNews = useMemo(() => {
    return scopedNews.filter((n) => {
      const effStatus: EditorialStatus = n.status || 'publicado';
      if (statusFilter !== 'all' && effStatus !== statusFilter) return false;
      return true;
    });
  }, [scopedNews, statusFilter]);

  const recentNews = useMemo(() => scopedNews.slice(0, 4), [scopedNews]);

  const pendingCount = useMemo(
    () =>
      scoped.news.filter((n) => {
        if (n.status !== 'pendente') return false;
        if (isClubScoped && activeUser.clubId) return n.clubId === activeUser.clubId;
        return true;
      }).length,
    [scoped.news, isClubScoped, activeUser.clubId]
  );

  const previewExcerpt =
    form.summary.trim() ||
    stripFormatting(form.content).slice(0, 170) ||
    t('editor.previewPlaceholderBody');

  return (
    <div className="space-y-6">
      {/* Page Title Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#ECFDF5] border border-[#0B6633]/20 text-[#0B6633] flex items-center justify-center shrink-0">
            <SquarePen className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-extrabold text-2xl sm:text-[28px] text-[#0B1220] leading-tight">
                {editingId ? t('editorial.editingMode') : t('editor.newPost')}
              </h1>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${leagueMeta.badgeClass}`}>
                {leagueMeta.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#5A6270] mt-0.5">
              {t('editor.newPostDesc')}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pendingCount > 0 && canApprove && (
            <button
              type="button"
              onClick={() => {
                setStatusFilter('pendente');
                listSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="px-3.5 py-2 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-xs font-bold tabular-nums cursor-pointer hover:bg-amber-100 transition-colors"
            >
              {t('editorial.pendingQueue')}: {pendingCount}
            </button>
          )}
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

      {/* MAIN 2-COLUMN EDITOR + LIVE PREVIEW */}
      <div className="grid grid-cols-1 xl:grid-cols-[1.55fr_1fr] gap-5 items-start">
        {/* LEFT COLUMN: RICH CONTENT EDITOR */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveArticle(canDirectPub ? 'publicado' : 'pendente');
          }}
          className="bg-white border border-[#E5E7EB] rounded-2xl shadow-sm p-5 sm:p-6 space-y-5"
        >
          {/* Title Field */}
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {t('editor.titleLabel')} <span className="text-[#DC2626]">*</span>
            </label>
            <input
              required
              maxLength={TITLE_MAX}
              placeholder={t('editor.titlePlaceholder')}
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

          {/* Rich Content Editor */}
          <div>
            <label className="block text-xs font-bold text-[#111827] mb-1.5">
              {t('editor.bodyLabel')} <span className="text-[#DC2626]">*</span>
            </label>

            <div className="border border-[#D1D5DB] focus-within:border-[#0B6633] focus-within:ring-2 focus-within:ring-[#0B6633]/15 rounded-xl overflow-hidden transition-all bg-white">
              {/* Formatting Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-2 bg-[#F8FAFC] border-b border-[#E5E7EB]">
                <div className="flex flex-wrap items-center gap-1">
                  <select
                    aria-label={t('editor.paragraph')}
                    value={blockType}
                    onChange={(e) => handleBlockChange(e.target.value as 'p' | 'h1' | 'h2')}
                    className="text-xs font-semibold text-[#111827] bg-white border border-[#D1D5DB] rounded-lg px-2 py-1 me-1 cursor-pointer"
                  >
                    <option value="p">{t('editor.paragraph')}</option>
                    <option value="h1">{t('editor.heading1')}</option>
                    <option value="h2">{t('editor.heading2')}</option>
                  </select>

                  <span className="h-5 w-px bg-[#E5E7EB] mx-1 hidden sm:block" />

                  <button
                    type="button"
                    onClick={() => applyWrap('**', '**', t('editor.sampleText'))}
                    title={t('editor.bold')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <Bold className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyWrap('*', '*', t('editor.sampleText'))}
                    title={t('editor.italic')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <Italic className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyWrap('__', '__', t('editor.sampleText'))}
                    title={t('editor.underline')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <Underline className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyWrap('~~', '~~', t('editor.sampleText'))}
                    title={t('editor.strikethrough')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <Strikethrough className="w-4 h-4" />
                  </button>

                  <span className="h-5 w-px bg-[#E5E7EB] mx-1 hidden sm:block" />

                  <button
                    type="button"
                    onClick={() => applyLinePrefix('- ')}
                    title={t('editor.list')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <List className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('1. ')}
                    title={t('editor.orderedList')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <ListOrdered className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => applyLinePrefix('> ')}
                    title={t('editor.quote')}
                    className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                  >
                    <Quote className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkOpen((v) => !v)}
                    title={t('editor.insertLink')}
                    className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                      linkOpen
                        ? 'bg-[#0B6633] text-white'
                        : 'text-[#374151] hover:bg-white hover:text-[#0B6633]'
                    }`}
                  >
                    <Link2 className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setIsExpanded((v) => !v)}
                  title={isExpanded ? 'Reduzir' : 'Expandir'}
                  className="p-1.5 rounded-lg text-[#374151] hover:bg-white hover:text-[#0B6633] transition-colors cursor-pointer"
                >
                  {isExpanded ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>

              {linkOpen && (
                <div className="flex items-center gap-2 px-3 py-2 bg-[#ECFDF5] border-b border-[#0B6633]/15">
                  <span className="text-[11px] font-semibold text-[#0B6633] shrink-0">
                    {t('editor.linkPrompt')}
                  </span>
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="flex-1 text-xs border border-[#0B6633]/30 rounded-lg px-2.5 py-1 bg-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={insertLink}
                    className="px-2.5 py-1 rounded-lg bg-[#0B6633] text-white text-[11px] font-bold cursor-pointer"
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => setLinkOpen(false)}
                    className="p-1 text-[#4B5563] hover:text-[#111827] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <textarea
                ref={textareaRef}
                required
                rows={isExpanded ? 12 : 6}
                placeholder={t('editor.bodyPlaceholder')}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                className="w-full text-sm px-4 py-3 outline-none resize-y text-[#111827] leading-relaxed"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
              <input
                type="text"
                value={form.summary}
                onChange={(e) => setForm({ ...form, summary: e.target.value })}
                placeholder={t('editor.summaryOptional')}
                className="flex-1 min-w-[200px] text-xs border border-[#E5E7EB] focus:border-[#0B6633] rounded-lg px-3 py-1.5 outline-none text-[#374151]"
              />
              <span className="text-[11px] font-medium text-[#6B7280] tabular-nums shrink-0">
                {wordTotal} {t('editor.words')}
              </span>
            </div>
          </div>

          {/* Multimedia Dropzone & Thumbnails */}
          <div className="space-y-3 pt-1">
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
              multiple
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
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
                handleFiles(e.dataTransfer.files);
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

            {/* Attached thumbnails grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {form.attachments.map((att) => {
                const isCover = coverImage?.id === att.id;
                return (
                  <div
                    key={att.id}
                    className={`relative group rounded-xl overflow-hidden aspect-[16/10] bg-[#0B1220] border-2 transition-all ${
                      isCover ? 'border-[#0B6633] ring-2 ring-[#0B6633]/20' : 'border-[#E5E7EB]'
                    }`}
                  >
                    {att.type === 'video' ? (
                      <>
                        <video
                          src={att.url}
                          className="w-full h-full object-cover opacity-85"
                          muted
                          playsInline
                        />
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                          <span className="w-8 h-8 rounded-full bg-black/65 text-white flex items-center justify-center">
                            <Play className="w-4 h-4 fill-current ms-0.5" />
                          </span>
                        </div>
                        {att.duration && (
                          <span className="absolute bottom-1.5 start-1.5 px-1.5 py-0.5 rounded bg-black/75 text-white text-[10px] font-bold tabular-nums">
                            {att.duration}
                          </span>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setForm((f) => ({ ...f, coverAttachmentId: att.id }))}
                        title={t('editor.setCover')}
                        className="w-full h-full block cursor-pointer"
                      >
                        <img
                          src={att.url}
                          alt={att.name || ''}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}

                    {isCover && (
                      <span className="absolute bottom-1.5 start-1.5 px-1.5 py-0.5 rounded bg-[#0B6633] text-white text-[10px] font-bold shadow">
                        {t('editor.coverBadge')}
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => removeAttachment(att.id)}
                      aria-label={t('common.delete')}
                      className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-black/75 hover:bg-red-600 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] hover:border-[#0B6633] hover:bg-[#ECFDF5]/40 aspect-[16/10] flex flex-col items-center justify-center gap-1 text-[#374151] hover:text-[#0B6633] transition-colors cursor-pointer"
              >
                <Plus className="w-5 h-5" />
                <span className="text-[11px] font-semibold">{t('editor.addMore')}</span>
              </button>
            </div>
          </div>

          {/* Metadata Selectors: Category + Visibility + Club / Theme */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <label className="block">
              <span className="text-xs font-bold text-[#111827] block mb-1.5">
                {t('editor.categoryLabel')} <span className="text-[#DC2626]">*</span>
              </span>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as NewsCategory })}
                className="w-full text-xs sm:text-sm font-medium border border-[#D1D5DB] focus:border-[#0B6633] rounded-xl px-3 py-2.5 bg-white outline-none cursor-pointer"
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
                {t('editor.visibilityLabel')}
              </span>
              <select
                value={form.visibility}
                onChange={(e) =>
                  setForm({
                    ...form,
                    visibility: e.target.value as 'publica' | 'destaque' | 'clube',
                  })
                }
                className="w-full text-xs sm:text-sm font-medium border border-[#D1D5DB] focus:border-[#0B6633] rounded-xl px-3 py-2.5 bg-white outline-none cursor-pointer"
              >
                <option value="destaque">{t('editor.visFeatured')}</option>
                <option value="publica">{t('editor.visPublic')}</option>
                <option value="clube">{t('editor.visClub')}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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

          {/* Action Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB]">
            <span className="text-[11px] text-[#6B7280] font-medium">
              {activeUser.name}
            </span>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => saveArticle('rascunho')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[#D1D5DB] bg-white hover:bg-[#F8FAFC] text-[#111827] text-xs font-bold transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#4B5563]" />
                {t('editorial.saveDraft')}
              </button>

              {canDirectPub ? (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0B6633] hover:bg-[#085229] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {editingId ? t('editorial.updateItem') : t('admin.publishNews')}
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {t('editorial.submitApproval')}
                </button>
              )}
            </div>
          </div>
        </form>

        {/* RIGHT COLUMN: LIVE PREVIEW + RECENT PUBLICATIONS */}
        <div className="space-y-5">
          {/* Live Preview Card */}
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
                {coverImage ? (
                  <img
                    src={coverImage.url}
                    alt={form.title || ''}
                    className="w-full h-full object-cover"
                  />
                ) : firstVideo ? (
                  <>
                    <video
                      src={firstVideo.url}
                      className="w-full h-full object-cover"
                      controls
                    />
                  </>
                ) : (
                  <EditorialVisual
                    theme={form.visualTheme}
                    label={tNewsCat(form.category)}
                    compact
                    className="w-full h-full"
                  />
                )}
                <span className="absolute top-3 start-3 px-2.5 py-1 rounded-md bg-[#0B6633] text-white text-[11px] font-bold shadow">
                  {tNewsCat(form.category)}
                </span>
                {canDirectPub && form.visibility !== 'clube' && (
                  <span className="absolute top-3 end-3 px-2 py-0.5 rounded-md bg-[#F5C518] text-[#111827] text-[10px] font-extrabold shadow">
                    {t('admin.featuredTag')}
                  </span>
                )}
              </div>

              <div className="p-4 space-y-2.5">
                <h3 className="font-display font-extrabold text-xl text-[#0B1220] leading-snug line-clamp-2">
                  {form.title.trim() || t('editor.previewPlaceholderTitle')}
                </h3>
                <p className="text-xs text-[#4B5563] leading-relaxed line-clamp-3">
                  {previewExcerpt}
                </p>

                <div className="pt-3 border-t border-[#E5E7EB] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B7280]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {tShortDate(TODAY_ISO)}
                  </span>
                  <span className="inline-flex items-center gap-1 truncate max-w-[140px]">
                    <User className="w-3.5 h-3.5 shrink-0" />
                    {activeUser.name}
                  </span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Paperclip className="w-3.5 h-3.5" />
                    {form.attachments.length} {t('editor.attachmentsCount')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Recent Publications Card */}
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
              {recentNews.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#6B7280]">
                  {t('editorial.noItems')}
                </p>
              ) : (
                recentNews.map((n) => {
                  const effStatus: EditorialStatus = n.status || 'publicado';
                  return (
                    <div
                      key={n.id}
                      className="py-3 flex items-center justify-between gap-3 group"
                    >
                      <button
                        type="button"
                        onClick={() => startEdit(n)}
                        className="flex items-center gap-3 min-w-0 text-start cursor-pointer"
                      >
                        <div className="w-16 h-11 rounded-lg overflow-hidden bg-[#0B1220] shrink-0 border border-[#E5E7EB]">
                          {n.imageUrl ? (
                            <img
                              src={n.imageUrl}
                              alt=""
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <EditorialVisual
                              theme={n.visualTheme}
                              compact
                              className="w-full h-full"
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#111827] truncate group-hover:text-[#0B6633] transition-colors">
                            {n.title}
                          </p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5 truncate">
                            {tShortDate(n.date)} · {tNewsCat(n.category)}
                          </p>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${getStatusBadgeClass(
                            effStatus
                          )}`}
                        >
                          {statusLabel(effStatus)}
                        </span>
                        <button
                          type="button"
                          onClick={() => startEdit(n)}
                          aria-label={t('common.edit')}
                          className="p-1.5 rounded-lg text-[#6B7280] hover:text-[#0B6633] hover:bg-[#ECFDF5] transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </section>
        </div>
      </div>

      {/* FULL EDITORIAL QUEUE & MANAGEMENT LIST (PRESERVED WORKFLOW) */}
      <div ref={listSectionRef} className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', t('editorial.allStatuses')],
                ['pendente', t('editorial.pending')],
                ['publicado', t('editorial.published')],
                ['rascunho', t('editorial.draft')],
                ['rejeitado', t('editorial.rejected')],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                  statusFilter === id
                    ? 'bg-[#0B6633] border-[#0B6633] text-white'
                    : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#0B6633]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs font-semibold text-[#5A6270] tabular-nums">
            {visibleNews.length}
          </span>
        </div>

        {canApprove && statusFilter === 'pendente' && (
          <input
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            placeholder={t('editorial.reviewNotePlaceholder')}
            className="w-full text-xs border border-[#D1D5DB] rounded-xl px-3.5 py-2.5 bg-white"
          />
        )}

        <div className="border border-[#E5E7EB] rounded-2xl bg-white shadow-sm divide-y divide-[#F1F5F9] overflow-hidden text-xs">
          {visibleNews.length === 0 ? (
            <p className="p-8 text-center text-[#5A6270]">{t('editorial.noItems')}</p>
          ) : (
            visibleNews.map((n) => {
              const effStatus: EditorialStatus = n.status || 'publicado';
              const linkedClub = n.clubId ? getClub(n.clubId) : undefined;
              const origin = resolveOriginInfo({
                competitionId: n.competitionId,
                clubId: n.clubId,
                leagueScope: n.leagueScope,
                province: n.province,
                district: n.district,
                schoolId: n.schoolId,
                competitions: state.competitions,
                clubs: state.clubs,
                schools: state.schools,
              });
              return (
                <div
                  key={n.id}
                  className="px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC] transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-14 h-11 rounded-lg overflow-hidden border border-[#E5E7EB] shrink-0 bg-[#0B1220]">
                      {n.imageUrl ? (
                        <img src={n.imageUrl} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <EditorialVisual theme={n.visualTheme} compact className="w-full h-full" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[#5A6270]">
                        <span className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold ${origin.badgeClass}`}>
                          {origin.originText}
                        </span>
                        <strong className="text-[#0B6633]">{tNewsCat(n.category)}</strong>
                        <span>
                          · {tDate(n.date)} · {n.author}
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
                        {n.featured && (
                          <span className="text-amber-700 font-semibold">
                            · {t('admin.featuredTag')}
                          </span>
                        )}
                        {n.attachments && n.attachments.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[#6B7280]">
                            · <Paperclip className="w-3 h-3" /> {n.attachments.length}
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-[#111318] mt-0.5">{n.title}</p>
                      {n.reviewNote && (
                        <p className="text-[11px] text-red-600 mt-0.5">{n.reviewNote}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {canApprove && effStatus === 'pendente' && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            saveNews({ ...n, status: 'publicado', reviewNote: undefined });
                            setReviewNote('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" /> {t('editorial.approvePublish')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            saveNews({
                              ...n,
                              status: 'rejeitado',
                              reviewNote: reviewNote.trim() || undefined,
                            });
                            setReviewNote('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> {t('editorial.reject')}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => startEdit(n)}
                      className="p-2 rounded-lg text-[#374151] hover:text-[#0B6633] hover:bg-[#ECFDF5] cursor-pointer"
                      aria-label={t('common.edit')}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    {(canApprove || n.submittedBy === activeUser.id) && (
                      <button
                        type="button"
                        onClick={() => deleteNews(n.id)}
                        className="text-red-600 hover:bg-red-50 p-2 rounded-lg cursor-pointer"
                        aria-label={t('common.delete')}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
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
