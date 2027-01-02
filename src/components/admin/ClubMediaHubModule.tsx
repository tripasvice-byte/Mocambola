import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Edit3,
  ExternalLink,
  Eye,
  Film,
  FolderPlus,
  History,
  Image as ImageIcon,
  Layers,
  Lock,
  Newspaper,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  Video,
  X,
  Zap,
} from 'lucide-react';
import { TODAY_ISO } from '../../data/seedData';
import { useMocambola } from '../../store/MocambolaContext';
import {
  EditorialStatus,
  MediaItem,
  NewsArticle,
  NewsCategory,
  NewsMediaAttachment,
  VisualTheme,
} from '../../types';
import { canDirectPublishNews, uid } from '../../utils/football';
import { isSafeMediaUrl, processImageFileForPersistence } from '../../services/officialClubsFirestore';
import { ClubCrest } from '../shared/ClubCrest';

export type ClubMediaTab = 'news' | 'images' | 'videos' | 'albums' | 'banners';

interface ClubAlbum {
  id: string;
  clubId: string;
  title: string;
  category: 'Jogo' | 'Treino' | 'Evento' | 'Adeptos' | 'Institucional';
  date: string;
  description: string;
  coverUrl?: string;
  photoIds: string[];
  createdBy: string;
  createdAt: string;
}

interface ClubBanner {
  id: string;
  clubId: string;
  title: string;
  subtitle: string;
  imageUrl?: string;
  ctaLabel: string;
  active: boolean;
  newsId?: string;
  createdAt: string;
}

interface ClubContentHistoryEntry {
  id: string;
  clubId: string;
  action: string;
  target: string;
  actorName: string;
  actorRole: string;
  at: string;
}

interface ClubMediaHubStore {
  albums: ClubAlbum[];
  banners: ClubBanner[];
  highlightRequests: Record<string, boolean>;
  history: ClubContentHistoryEntry[];
}

const HUB_STORAGE_KEY = 'mocambola_club_media_hub_v1';
const STORAGE_BUDGET_BYTES = 5 * 1024 * 1024; // 5 MB browser local storage budget
const NEWS_CATEGORIES: NewsCategory[] = [
  'Moçambola',
  'Taça',
  'Feminino',
  'Formação',
  'Transferências',
  'Comunicado',
];

function loadHubStore(): ClubMediaHubStore {
  try {
    const raw = localStorage.getItem(HUB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ClubMediaHubStore>;
      return {
        albums: Array.isArray(parsed.albums) ? parsed.albums : [],
        banners: Array.isArray(parsed.banners) ? parsed.banners : [],
        highlightRequests: parsed.highlightRequests || {},
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    }
  } catch {
    // ignore storage errors
  }
  return { albums: [], banners: [], highlightRequests: {}, history: [] };
}

function formatDateTimePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  const months = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
}

function statusBadgeMeta(status?: EditorialStatus): { label: string; className: string } {
  switch (status) {
    case 'rascunho':
      return { label: 'Rascunho', className: 'bg-slate-100 text-slate-700 border-slate-200' };
    case 'pendente':
      return { label: 'Pendente', className: 'bg-amber-100 text-amber-800 border-amber-200' };
    case 'rejeitado':
      return { label: 'Rejeitado', className: 'bg-red-100 text-red-700 border-red-200' };
    default:
      return { label: 'Publicada', className: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
  }
}

export const ClubMediaHubModule: React.FC<{
  initialTab?: ClubMediaTab;
  onOpenPublicClub?: (clubId: string) => void;
}> = ({ initialTab = 'news', onOpenPublicClub }) => {
  const {
    state,
    activeUser,
    getClub,
    saveNews,
    deleteNews,
    saveMedia,
    deleteMedia,
  } = useMocambola();

  const isClubLockedRole =
    Boolean(activeUser.clubId) &&
    (activeUser.role === 'Administrador do Clube' ||
      activeUser.role === 'Editor do Clube' ||
      activeUser.role === 'TI do Clube');

  const canDirectPublish =
    canDirectPublishNews(activeUser.role) ||
    activeUser.role === 'Administrador do Clube' ||
    activeUser.role === 'Editor do Clube';

  const canEditOrDelete =
    activeUser.role === 'Administrador Global' ||
    activeUser.role === 'Administrador da Entidade Organizadora' ||
    activeUser.role === 'Administrador do Clube' ||
    activeUser.role === 'Editor do Clube' ||
    activeUser.role === 'Gestor de Multimédia' ||
    activeUser.role === 'Jornalista' ||
    activeUser.role === 'Jornalista ou Editor';

  const [selectedClubId, setSelectedClubId] = useState<string>(
    () => activeUser.clubId || state.clubs[0]?.id || ''
  );

  useEffect(() => {
    if (isClubLockedRole && activeUser.clubId) {
      setSelectedClubId(activeUser.clubId);
    } else if (!selectedClubId && state.clubs[0]?.id) {
      setSelectedClubId(state.clubs[0].id);
    }
  }, [isClubLockedRole, activeUser.clubId, selectedClubId, state.clubs]);

  const activeClub = getClub(selectedClubId);

  const [hubStore, setHubStore] = useState<ClubMediaHubStore>(() => loadHubStore());
  const [activeTab, setActiveTab] = useState<ClubMediaTab>(initialTab);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // News list filters & pagination
  const [newsSearch, setNewsSearch] = useState('');
  const [newsFilter, setNewsFilter] = useState<'all' | 'publicado' | 'pendente' | 'rascunho' | 'featured'>('all');
  const [newsPage, setNewsPage] = useState(1);
  const pageSize = 6;

  // News modal state (10 required fields)
  const [showNewsModal, setShowNewsModal] = useState(false);
  const [editingNewsId, setEditingNewsId] = useState<string | null>(null);
  const [previewNews, setPreviewNews] = useState<NewsArticle | null>(null);
  const [newsForm, setNewsForm] = useState<{
    title: string;
    category: NewsCategory;
    content: string;
    coverUrl: string;
    gallery: NewsMediaAttachment[];
    videoUrl: string;
    videoDuration: string;
    author: string;
    date: string;
    status: EditorialStatus;
    requestHighlight: boolean;
  }>({
    title: '',
    category: 'Moçambola',
    content: '',
    coverUrl: '',
    gallery: [],
    videoUrl: '',
    videoDuration: '',
    author: activeUser.name,
    date: TODAY_ISO,
    status: 'rascunho',
    requestHighlight: false,
  });

  // Image gallery upload state
  const imageUploadRef = useRef<HTMLInputElement | null>(null);
  const [newImageTitle, setNewImageTitle] = useState('');
  const [newImageAlbumId, setNewImageAlbumId] = useState('');

  // Video modal state
  const [showVideoModal, setShowVideoModal] = useState(false);
  const [videoForm, setVideoForm] = useState({
    title: '',
    mediaUrl: '',
    duration: '03:00',
    description: '',
    category: 'Moçambola' as NewsCategory,
    date: TODAY_ISO,
  });

  // Album modal state
  const [showAlbumModal, setShowAlbumModal] = useState(false);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [albumForm, setAlbumForm] = useState<{
    title: string;
    category: ClubAlbum['category'];
    date: string;
    description: string;
    coverUrl: string;
  }>({
    title: '',
    category: 'Jogo',
    date: TODAY_ISO,
    description: '',
    coverUrl: '',
  });

  // Banner modal state
  const [showBannerModal, setShowBannerModal] = useState(false);
  const [bannerForm, setBannerForm] = useState({
    title: '',
    subtitle: '',
    ctaLabel: 'Saber mais',
    imageUrl: '',
    active: true,
  });

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    try {
      localStorage.setItem(HUB_STORAGE_KEY, JSON.stringify(hubStore));
    } catch {
      // ignore quota error
    }
  }, [hubStore]);

  const notify = (msg: string) => {
    setToast(msg);
    setErrorMsg(null);
    window.setTimeout(() => setToast(null), 3500);
  };

  const logHistory = (action: string, target: string) => {
    if (!selectedClubId) return;
    const entry: ClubContentHistoryEntry = {
      id: uid('hist'),
      clubId: selectedClubId,
      action,
      target,
      actorName: activeUser.name,
      actorRole: activeUser.role,
      at: new Date().toISOString(),
    };
    setHubStore((prev) => ({
      ...prev,
      history: [entry, ...prev.history].slice(0, 120),
    }));
  };

  // Club-scoped data (strict isolation!)
  const clubNews = useMemo(
    () =>
      state.news
        .filter((n) => n.clubId === selectedClubId)
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.news, selectedClubId]
  );

  const clubImages = useMemo(
    () =>
      state.media
        .filter((m) => m.clubId === selectedClubId && m.type === 'foto')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.media, selectedClubId]
  );

  const clubVideos = useMemo(
    () =>
      state.media
        .filter((m) => m.clubId === selectedClubId && m.type === 'video')
        .sort((a, b) => b.date.localeCompare(a.date)),
    [state.media, selectedClubId]
  );

  const clubAlbums = useMemo(
    () => hubStore.albums.filter((a) => a.clubId === selectedClubId),
    [hubStore.albums, selectedClubId]
  );

  const clubBanners = useMemo(
    () => hubStore.banners.filter((b) => b.clubId === selectedClubId),
    [hubStore.banners, selectedClubId]
  );

  const clubHistory = useMemo(
    () => hubStore.history.filter((h) => h.clubId === selectedClubId),
    [hubStore.history, selectedClubId]
  );

  const publishedNewsCount = clubNews.filter((n) => !n.status || n.status === 'publicado').length;

  // Filtered & paginated news
  const filteredNews = useMemo(() => {
    const q = newsSearch.trim().toLowerCase();
    return clubNews.filter((n) => {
      if (newsFilter === 'featured' && !n.featured && !hubStore.highlightRequests[n.id]) return false;
      if (
        newsFilter !== 'all' &&
        newsFilter !== 'featured' &&
        (n.status || 'publicado') !== newsFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${n.title} ${n.category} ${n.author} ${n.summary}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [clubNews, newsSearch, newsFilter, hubStore.highlightRequests]);

  const totalPages = Math.max(1, Math.ceil(filteredNews.length / pageSize));
  const safePage = Math.min(newsPage, totalPages);
  const paginatedNews = useMemo(
    () => filteredNews.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredNews, safePage]
  );

  // Real storage calculation for this club's media footprint
  const storageStats = useMemo(() => {
    try {
      const payload = JSON.stringify({
        news: clubNews,
        images: clubImages,
        videos: clubVideos,
        albums: clubAlbums,
        banners: clubBanners,
      });
      const bytes = new Blob([payload]).size;
      const pct = Math.min(100, Math.round((bytes / STORAGE_BUDGET_BYTES) * 100));
      const label =
        bytes >= 1024 * 1024
          ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
          : `${Math.max(1, Math.round(bytes / 1024))} KB`;
      return { bytes, pct, label };
    } catch {
      return { bytes: 0, pct: 0, label: '0 KB' };
    }
  }, [clubNews, clubImages, clubVideos, clubAlbums, clubBanners]);

  // Open new/edit news modal
  const openCreateNewsModal = () => {
    setEditingNewsId(null);
    setNewsForm({
      title: '',
      category: 'Moçambola',
      content: '',
      coverUrl: '',
      gallery: [],
      videoUrl: '',
      videoDuration: '',
      author: activeUser.name,
      date: TODAY_ISO,
      status: 'rascunho',
      requestHighlight: false,
    });
    setShowNewsModal(true);
  };

  const openEditNewsModal = (article: NewsArticle) => {
    setEditingNewsId(article.id);
    const gallery = (article.attachments || []).filter((a) => a.type === 'image');
    const vid = (article.attachments || []).find((a) => a.type === 'video');
    setNewsForm({
      title: article.title,
      category: article.category,
      content: article.content || article.summary,
      coverUrl: article.imageUrl || '',
      gallery,
      videoUrl: vid?.url || '',
      videoDuration: vid?.duration || '',
      author: article.author || activeUser.name,
      date: article.date || TODAY_ISO,
      status: article.status || 'publicado',
      requestHighlight: Boolean(article.featured || hubStore.highlightRequests[article.id]),
    });
    setShowNewsModal(true);
  };

  const handleSaveNewsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClubId || !newsForm.title.trim() || !newsForm.content.trim()) {
      setErrorMsg('Preencha o título e o texto completo da notícia.');
      return;
    }

    const attachments: NewsMediaAttachment[] = [...newsForm.gallery];
    if (newsForm.videoUrl.trim() && isSafeMediaUrl(newsForm.videoUrl.trim())) {
      attachments.push({
        id: uid('att-vid'),
        type: 'video',
        url: newsForm.videoUrl.trim(),
        duration: newsForm.videoDuration.trim() || undefined,
      });
    }

    const finalStatus: EditorialStatus =
      newsForm.status === 'publicado' && !canDirectPublish ? 'pendente' : newsForm.status;

    const cleanSummary = newsForm.content.trim().slice(0, 160);
    const targetId = editingNewsId || uid('news');

    saveNews({
      id: targetId,
      title: newsForm.title.trim(),
      summary: cleanSummary,
      content: newsForm.content.trim(),
      category: newsForm.category,
      author: newsForm.author.trim() || activeUser.name,
      date: newsForm.date || TODAY_ISO,
      featured: newsForm.requestHighlight && finalStatus === 'publicado' && canDirectPublish,
      clubId: selectedClubId,
      status: finalStatus,
      submittedBy: activeUser.name,
      imageUrl: newsForm.coverUrl.trim() || undefined,
      attachments: attachments.length > 0 ? attachments : undefined,
      visualTheme: 'navy' as VisualTheme,
      tagLine: activeClub?.shortName || 'Clube',
    });

    if (newsForm.requestHighlight) {
      setHubStore((prev) => ({
        ...prev,
        highlightRequests: { ...prev.highlightRequests, [targetId]: true },
      }));
    }

    logHistory(
      editingNewsId ? 'Notícia editada' : 'Notícia criada',
      `${newsForm.title.trim()} (${statusBadgeMeta(finalStatus).label})`
    );

    setShowNewsModal(false);
    notify(
      editingNewsId
        ? 'Notícia actualizada com sucesso.'
        : finalStatus === 'publicado'
        ? 'Notícia publicada na página oficial do clube.'
        : 'Notícia guardada com sucesso.'
    );
  };

  const handleToggleFeatured = (article: NewsArticle) => {
    if (!canEditOrDelete) return;
    const nextVal = !article.featured;
    saveNews({ ...article, featured: nextVal });
    setHubStore((prev) => ({
      ...prev,
      highlightRequests: { ...prev.highlightRequests, [article.id]: nextVal },
    }));
    logHistory(nextVal ? 'Notícia destacada' : 'Destaque removido', article.title);
    notify(nextVal ? 'Notícia marcada como destaque.' : 'Destaque removido.');
  };

  const handleDeleteNews = (article: NewsArticle) => {
    if (!canEditOrDelete) return;
    deleteNews(article.id);
    logHistory('Notícia eliminada', article.title);
    notify('Notícia eliminada.');
  };

  const handleGalleryImageUpload = async (files: FileList | null) => {
    if (!files || !selectedClubId) return;
    let addedCount = 0;
    for (const file of Array.from(files)) {
      try {
        const res = await processImageFileForPersistence(file, 'teamPhoto');
        if (res.error || !res.dataUrl) {
          setErrorMsg(res.error || 'Erro ao processar imagem.');
          continue;
        }
        const mediaId = uid('med');
        saveMedia({
          id: mediaId,
          title: newImageTitle.trim() || file.name.replace(/\.[^/.]+$/, ''),
          type: 'foto',
          category: 'Moçambola',
          duration: 'Foto',
          date: TODAY_ISO,
          views: 0,
          description: `Fotografia oficial de ${activeClub?.name || 'Clube'}`,
          visualTheme: 'navy',
          clubId: selectedClubId,
          status: 'publicado',
          mediaUrl: res.dataUrl,
          author: activeUser.name,
        });
        if (newImageAlbumId) {
          setHubStore((prev) => ({
            ...prev,
            albums: prev.albums.map((alb) =>
              alb.id === newImageAlbumId
                ? { ...alb, photoIds: [mediaId, ...alb.photoIds], coverUrl: alb.coverUrl || res.dataUrl }
                : alb
            ),
          }));
        }
        addedCount += 1;
      } catch {
        setErrorMsg('Não foi possível carregar uma das imagens seleccionadas.');
      }
    }
    if (addedCount > 0) {
      setNewImageTitle('');
      logHistory('Imagens carregadas', `${addedCount} fotografia(s) na galeria`);
      notify(`${addedCount} imagem(ns) guardada(s) na galeria do clube.`);
    }
  };

  const handleAddVideo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClubId || !videoForm.title.trim()) return;
    if (videoForm.mediaUrl.trim() && !isSafeMediaUrl(videoForm.mediaUrl.trim())) {
      setErrorMsg('Introduza um URL de vídeo válido (https://).');
      return;
    }
    saveMedia({
      title: videoForm.title.trim(),
      type: 'video',
      category: videoForm.category,
      duration: videoForm.duration.trim() || '03:00',
      date: videoForm.date || TODAY_ISO,
      views: 0,
      description: videoForm.description.trim() || `Vídeo oficial de ${activeClub?.name || 'Clube'}`,
      visualTheme: 'floodlight',
      clubId: selectedClubId,
      status: 'publicado',
      mediaUrl: videoForm.mediaUrl.trim() || undefined,
      author: activeUser.name,
    });
    logHistory('Vídeo adicionado', videoForm.title.trim());
    setVideoForm({ title: '', mediaUrl: '', duration: '03:00', description: '', category: 'Moçambola', date: TODAY_ISO });
    setShowVideoModal(false);
    notify('Vídeo adicionado à galeria.');
  };

  const handleCreateAlbum = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClubId || !albumForm.title.trim()) return;
    const entry: ClubAlbum = {
      id: uid('alb'),
      clubId: selectedClubId,
      title: albumForm.title.trim(),
      category: albumForm.category,
      date: albumForm.date || TODAY_ISO,
      description: albumForm.description.trim(),
      coverUrl: albumForm.coverUrl || undefined,
      photoIds: [],
      createdBy: activeUser.name,
      createdAt: new Date().toISOString(),
    };
    setHubStore((prev) => ({ ...prev, albums: [entry, ...prev.albums] }));
    logHistory('Álbum criado', entry.title);
    setAlbumForm({ title: '', category: 'Jogo', date: TODAY_ISO, description: '', coverUrl: '' });
    setShowAlbumModal(false);
    notify('Álbum criado com sucesso.');
  };

  const handleCreateBanner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClubId || !bannerForm.title.trim()) return;
    const entry: ClubBanner = {
      id: uid('bnr'),
      clubId: selectedClubId,
      title: bannerForm.title.trim(),
      subtitle: bannerForm.subtitle.trim(),
      ctaLabel: bannerForm.ctaLabel.trim() || 'Saber mais',
      imageUrl: bannerForm.imageUrl || undefined,
      active: bannerForm.active,
      createdAt: new Date().toISOString(),
    };
    setHubStore((prev) => ({ ...prev, banners: [entry, ...prev.banners] }));
    logHistory('Banner criado', entry.title);
    setBannerForm({ title: '', subtitle: '', ctaLabel: 'Saber mais', imageUrl: '', active: true });
    setShowBannerModal(false);
    notify('Banner de destaque adicionado.');
  };

  const tabs: { id: ClubMediaTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'news', label: 'Notícias', icon: Newspaper },
    { id: 'images', label: 'Imagens', icon: ImageIcon },
    { id: 'videos', label: 'Vídeos', icon: Video },
    { id: 'albums', label: 'Álbuns', icon: Layers },
    { id: 'banners', label: 'Banners/Destaques', icon: Star },
  ];

  const selectedAlbum = clubAlbums.find((a) => a.id === selectedAlbumId);

  return (
    <div className="space-y-5 max-w-[1440px] mx-auto">
      {/* Header Row */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-[#EAF2FF] text-[#1D6FEB] border border-[#BFDBFE] flex items-center justify-center shrink-0">
            <ImageIcon className="w-6 h-6" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display font-extrabold text-2xl sm:text-[26px] text-[#0F172A] leading-tight">
                Gestão de Imagem e Notícias do Clube
              </h1>
            </div>
            <p className="text-sm text-[#475569]">
              Publica notícias, gere imagens, vídeos e destaques do teu clube.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {!isClubLockedRole && state.clubs.length > 0 && (
            <select
              aria-label="Seleccionar clube"
              value={selectedClubId}
              onChange={(e) => {
                setSelectedClubId(e.target.value);
                setNewsPage(1);
                setSelectedAlbumId(null);
              }}
              className="h-9 border border-[#CBD5E1] rounded-lg px-3 bg-white text-xs font-semibold text-[#0F172A]"
            >
              {state.clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {onOpenPublicClub && selectedClubId && (
            <button
              type="button"
              onClick={() => onOpenPublicClub(selectedClubId)}
              className="h-9 px-3.5 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-4 h-4 text-[#475569]" />
              Ver Página Pública do Clube
              <ExternalLink className="w-3.5 h-3.5 text-[#64748B]" />
            </button>
          )}
          {canEditOrDelete && (
            <button
              type="button"
              onClick={openCreateNewsModal}
              className="h-9 px-4 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" /> Nova Notícia
            </button>
          )}
        </div>
      </section>

      {/* Active Club Identity Guard Strip */}
      {activeClub && (
        <div className="bg-white border border-[#E2E8F0] rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2.5">
            <ClubCrest
              clubId={activeClub.id}
              logoUrl={activeClub.logoUrl}
              shortName={activeClub.shortName}
              primaryColor={activeClub.primaryColor}
              secondaryColor={activeClub.secondaryColor}
              shieldStyle={activeClub.shieldStyle}
              size={28}
            />
            <span className="font-bold text-[#0F172A]">{activeClub.name}</span>
            <span className="text-[#64748B]">· Área exclusiva de comunicação</span>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700">
            <Lock className="w-3.5 h-3.5" /> Logótipo oficial protegido contra substituição por notícias
          </span>
        </div>
      )}

      {/* Feedback Messages */}
      {toast && (
        <div className="bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      {errorMsg && (
        <div className="bg-red-50 border border-red-300 text-red-900 rounded-lg px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Row 1: 4 Real KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: 'Notícias Publicadas',
            value: publishedNewsCount,
            icon: Newspaper,
            iconWrap: 'bg-[#EAF2FF] text-[#2563EB]',
            tab: 'news' as ClubMediaTab,
          },
          {
            label: 'Imagens na Galeria',
            value: clubImages.length,
            icon: ImageIcon,
            iconWrap: 'bg-[#E9F9EE] text-[#16A34A]',
            tab: 'images' as ClubMediaTab,
          },
          {
            label: 'Vídeos',
            value: clubVideos.length,
            icon: Video,
            iconWrap: 'bg-[#F3E8FF] text-[#9333EA]',
            tab: 'videos' as ClubMediaTab,
          },
          {
            label: 'Álbuns',
            value: clubAlbums.length,
            icon: Layers,
            iconWrap: 'bg-[#FFF8E6] text-[#D97706]',
            tab: 'albums' as ClubMediaTab,
          },
        ].map((kpi) => {
          const Icon = kpi.icon;
          return (
            <button
              key={kpi.label}
              type="button"
              onClick={() => setActiveTab(kpi.tab)}
              className="text-start bg-white border border-[#E2E8F0] hover:border-[#2563EB] rounded-xl p-4 flex items-center gap-4 transition-colors cursor-pointer"
            >
              <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${kpi.iconWrap}`}>
                <Icon className="w-6 h-6" />
              </div>
              <div>
                <p className="text-xs font-semibold text-[#475569]">{kpi.label}</p>
                <p className="font-display font-extrabold text-3xl text-[#0F172A] tabular-nums leading-tight mt-0.5">
                  {kpi.value}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* 5-Module Tabs Bar */}
      <div className="bg-white border border-[#E2E8F0] rounded-xl p-1.5 flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setSelectedAlbumId(null);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#1D6FEB] text-white'
                  : 'text-[#334155] hover:bg-[#F1F5F9] hover:text-[#0F172A]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content + Right Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Main Area */}
        <div className="lg:col-span-9 min-w-0">
          {/* 1. NOTÍCIAS */}
          {activeTab === 'news' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#F1F5F9] flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-display font-bold text-lg text-[#0F172A]">
                  Notícias do Clube
                </h2>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-[#64748B] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="search"
                      value={newsSearch}
                      onChange={(e) => {
                        setNewsSearch(e.target.value);
                        setNewsPage(1);
                      }}
                      placeholder="Pesquisar notícias..."
                      className="h-9 ps-8 pe-3 rounded-lg border border-[#CBD5E1] text-xs min-w-[190px]"
                    />
                  </div>
                  <select
                    aria-label="Filtrar estado das notícias"
                    value={newsFilter}
                    onChange={(e) => {
                      setNewsFilter(e.target.value as typeof newsFilter);
                      setNewsPage(1);
                    }}
                    className="h-9 rounded-lg border border-[#CBD5E1] px-3 text-xs font-semibold bg-white"
                  >
                    <option value="all">Todas as notícias</option>
                    <option value="publicado">Publicadas</option>
                    <option value="pendente">Pendentes</option>
                    <option value="rascunho">Rascunhos</option>
                    <option value="featured">Destaques</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8FAFC] border-b border-[#E2E8F0] text-[#475569]">
                    <tr>
                      <th className="py-2.5 px-4 text-start font-semibold">Título</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Data</th>
                      <th className="py-2.5 px-3 text-start font-semibold">Estado</th>
                      <th className="py-2.5 px-3 text-center font-semibold">Destaque</th>
                      <th className="py-2.5 px-4 text-end font-semibold">Acções</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {paginatedNews.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-10 text-center text-[#64748B]">
                          Nenhuma notícia encontrada para este clube. Clique em{' '}
                          <strong>+ Nova Notícia</strong> para publicar.
                        </td>
                      </tr>
                    ) : (
                      paginatedNews.map((article) => {
                        const badge = statusBadgeMeta(article.status);
                        const isStar = article.featured || hubStore.highlightRequests[article.id];
                        return (
                          <tr key={article.id} className="hover:bg-[#F8FAFC]">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3 min-w-[220px]">
                                <div className="w-20 h-12 rounded-md bg-[#E2E8F0] overflow-hidden shrink-0 flex items-center justify-center">
                                  {article.imageUrl ? (
                                    <img
                                      src={article.imageUrl}
                                      alt={article.title}
                                      referrerPolicy="no-referrer"
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <Newspaper className="w-5 h-5 text-[#64748B]" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-bold text-[#0F172A] leading-snug line-clamp-2">
                                    {article.title}
                                  </p>
                                  <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8] text-[10px] font-semibold">
                                    {article.category}
                                  </span>
                                </div>
                              </div>
                            </td>
                            <td className="py-3 px-3 text-[#475569] tabular-nums whitespace-nowrap">
                              {formatDateTimePt(article.date)}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <span
                                className={`inline-block px-2.5 py-0.5 rounded-md border text-[11px] font-semibold ${badge.className}`}
                              >
                                {badge.label}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleFeatured(article)}
                                title={isStar ? 'Remover destaque' : 'Destacar notícia'}
                                aria-label={isStar ? 'Remover destaque' : 'Destacar notícia'}
                                className="p-1 rounded hover:bg-[#F1F5F9] cursor-pointer"
                              >
                                <Star
                                  className={`w-4 h-4 ${
                                    isStar
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-[#94A3B8]'
                                  }`}
                                />
                              </button>
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditNewsModal(article)}
                                  title="Editar notícia"
                                  aria-label="Editar notícia"
                                  className="w-7 h-7 rounded-md bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setPreviewNews(article)}
                                  title="Pré-visualizar notícia"
                                  aria-label="Pré-visualizar notícia"
                                  className="w-7 h-7 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] text-[#334155] inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteNews(article)}
                                  title="Eliminar notícia"
                                  aria-label="Eliminar notícia"
                                  className="w-7 h-7 rounded-md bg-[#DC2626] hover:bg-[#B91C1C] text-white inline-flex items-center justify-center cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {filteredNews.length > 0 && (
                <div className="px-4 py-3 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                  <span className="tabular-nums">
                    A mostrar {(safePage - 1) * pageSize + 1}–
                    {Math.min(safePage * pageSize, filteredNews.length)} de {filteredNews.length}{' '}
                    notícias
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => setNewsPage((p) => Math.max(1, p - 1))}
                      className="px-2.5 py-1 rounded border border-[#CBD5E1] disabled:opacity-40 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Anterior
                    </button>
                    <span className="px-2.5 py-1 rounded bg-[#1D6FEB] text-white font-bold tabular-nums">
                      {safePage}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => setNewsPage((p) => Math.min(totalPages, p + 1))}
                      className="px-2.5 py-1 rounded border border-[#CBD5E1] disabled:opacity-40 hover:bg-[#F8FAFC] cursor-pointer"
                    >
                      Seguinte
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. IMAGENS */}
          {activeTab === 'images' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                <div>
                  <h2 className="font-display font-bold text-lg text-[#0F172A]">
                    Galeria de Imagens
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    As imagens carregadas permanecem guardadas e nunca substituem o logótipo oficial do clube.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3.5 text-xs">
                <input
                  value={newImageTitle}
                  onChange={(e) => setNewImageTitle(e.target.value)}
                  placeholder="Legenda / título (opcional)"
                  className="border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                />
                <select
                  aria-label="Associar a álbum"
                  value={newImageAlbumId}
                  onChange={(e) => setNewImageAlbumId(e.target.value)}
                  className="border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Sem álbum específico</option>
                  {clubAlbums.map((a) => (
                    <option key={a.id} value={a.id}>
                      Álbum: {a.title}
                    </option>
                  ))}
                </select>
                <label className="px-4 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" /> Carregar Imagens
                  <input
                    ref={imageUploadRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      void handleGalleryImageUpload(e.target.files);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              {clubImages.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  Ainda não existem fotografias na galeria deste clube.
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
                  {clubImages.map((img) => (
                    <div
                      key={img.id}
                      className="border border-[#E2E8F0] rounded-lg overflow-hidden bg-white flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-[#F1F5F9] overflow-hidden flex items-center justify-center">
                        {img.mediaUrl ? (
                          <img
                            src={img.mediaUrl}
                            alt={img.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <ImageIcon className="w-6 h-6 text-[#94A3B8]" />
                        )}
                      </div>
                      <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#0F172A] truncate">{img.title}</p>
                          <p className="text-[10px] text-[#64748B] tabular-nums">
                            {formatDateTimePt(img.date)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            deleteMedia(img.id);
                            logHistory('Imagem eliminada', img.title);
                            notify('Imagem removida da galeria.');
                          }}
                          className="p-1 text-red-600 hover:bg-red-50 rounded cursor-pointer shrink-0"
                          aria-label="Eliminar imagem"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 3. VÍDEOS */}
          {activeTab === 'videos' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                <h2 className="font-display font-bold text-lg text-[#0F172A]">
                  Galeria de Vídeos
                </h2>
                <button
                  type="button"
                  onClick={() => setShowVideoModal(true)}
                  className="px-3.5 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Carregar Vídeo
                </button>
              </div>

              {clubVideos.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  Nenhum vídeo registado para este clube.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {clubVideos.map((vid) => (
                    <div
                      key={vid.id}
                      className="border border-[#E2E8F0] rounded-lg p-4 flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="w-12 h-12 rounded-lg bg-[#F3E8FF] text-[#9333EA] flex items-center justify-center shrink-0">
                          <Film className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0F172A] truncate">{vid.title}</p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {vid.category} · {vid.duration} · {formatDateTimePt(vid.date)}
                          </p>
                          {vid.description && (
                            <p className="text-xs text-[#475569] mt-1 line-clamp-2">
                              {vid.description}
                            </p>
                          )}
                          {vid.mediaUrl && (
                            <a
                              href={vid.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] hover:underline mt-1.5"
                            >
                              Abrir vídeo <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          deleteMedia(vid.id);
                          logHistory('Vídeo eliminado', vid.title);
                          notify('Vídeo removido.');
                        }}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer shrink-0"
                        aria-label="Eliminar vídeo"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 4. ÁLBUNS */}
          {activeTab === 'albums' && (
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                <h2 className="font-display font-bold text-lg text-[#0F172A]">
                  {selectedAlbum ? `Álbum: ${selectedAlbum.title}` : 'Álbuns do Clube'}
                </h2>
                <div className="flex items-center gap-2">
                  {selectedAlbum && (
                    <button
                      type="button"
                      onClick={() => setSelectedAlbumId(null)}
                      className="px-3 py-1.5 rounded-lg border border-[#CBD5E1] text-xs font-semibold cursor-pointer"
                    >
                      ← Todos os álbuns
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowAlbumModal(true)}
                    className="px-3.5 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4" /> Criar Álbum
                  </button>
                </div>
              </div>

              {selectedAlbum ? (
                <div className="space-y-3">
                  <p className="text-xs text-[#475569]">{selectedAlbum.description || 'Sem descrição.'}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {clubImages
                      .filter((img) => selectedAlbum.photoIds.includes(img.id))
                      .map((img) => (
                        <div key={img.id} className="border border-[#E2E8F0] rounded-lg overflow-hidden">
                          {img.mediaUrl && (
                            <img
                              src={img.mediaUrl}
                              alt={img.title}
                              referrerPolicy="no-referrer"
                              className="w-full aspect-[4/3] object-cover"
                            />
                          )}
                          <p className="p-2 text-[11px] font-semibold truncate">{img.title}</p>
                        </div>
                      ))}
                  </div>
                </div>
              ) : clubAlbums.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  Ainda não criou álbuns para jogos, treinos ou eventos.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {clubAlbums.map((alb) => (
                    <div
                      key={alb.id}
                      className="border border-[#E2E8F0] hover:border-[#2563EB] rounded-lg overflow-hidden flex flex-col"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedAlbumId(alb.id)}
                        className="text-start cursor-pointer flex-1"
                      >
                        <div className="aspect-[16/9] bg-[#FFF8E6] flex items-center justify-center overflow-hidden">
                          {alb.coverUrl ? (
                            <img
                              src={alb.coverUrl}
                              alt={alb.title}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Layers className="w-8 h-8 text-[#D97706]" />
                          )}
                        </div>
                        <div className="p-3">
                          <p className="font-bold text-sm text-[#0F172A] truncate">{alb.title}</p>
                          <p className="text-[11px] text-[#64748B] tabular-nums">
                            {alb.category} · {formatDateTimePt(alb.date)} · {alb.photoIds.length} foto(s)
                          </p>
                        </div>
                      </button>
                      <div className="px-3 pb-2.5 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setHubStore((prev) => ({
                              ...prev,
                              albums: prev.albums.filter((a) => a.id !== alb.id),
                            }));
                            logHistory('Álbum eliminado', alb.title);
                            notify('Álbum eliminado.');
                          }}
                          className="text-[11px] text-red-600 hover:underline font-semibold cursor-pointer"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. BANNERS / DESTAQUES */}
          {activeTab === 'banners' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#F1F5F9]">
                  <div>
                    <h2 className="font-display font-bold text-lg text-[#0F172A]">
                      Banners e Destaques do Clube
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Controle os conteúdos em destaque exibidos na página pública do clube.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBannerModal(true)}
                    className="px-3.5 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" /> Novo Banner
                  </button>
                </div>

                {clubBanners.length === 0 ? (
                  <div className="py-8 text-center text-xs text-[#64748B]">
                    Ainda não existem banners personalizados para a página do clube.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {clubBanners.map((b) => (
                      <div
                        key={b.id}
                        className="border border-[#E2E8F0] rounded-lg p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-24 h-14 rounded-md bg-[#F1F5F9] overflow-hidden shrink-0 flex items-center justify-center">
                            {b.imageUrl ? (
                              <img
                                src={b.imageUrl}
                                alt={b.title}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Star className="w-5 h-5 text-amber-500" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-[#0F172A] truncate">{b.title}</p>
                            <p className="text-[#64748B] truncate">{b.subtitle}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setHubStore((prev) => ({
                                ...prev,
                                banners: prev.banners.map((item) =>
                                  item.id === b.id ? { ...item, active: !item.active } : item
                                ),
                              }));
                              logHistory(b.active ? 'Banner desactivado' : 'Banner activado', b.title);
                            }}
                            className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                              b.active
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {b.active ? 'Activo' : 'Inactivo'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setHubStore((prev) => ({
                                ...prev,
                                banners: prev.banners.filter((item) => item.id !== b.id),
                              }));
                              logHistory('Banner eliminado', b.title);
                            }}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            aria-label="Eliminar banner"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E2E8F0] rounded-xl p-5 space-y-3 text-xs">
                <h3 className="font-display font-bold text-sm text-[#0F172A]">
                  Notícias Destacadas na Plataforma
                </h3>
                <div className="divide-y divide-[#F1F5F9]">
                  {clubNews.length === 0 ? (
                    <p className="py-4 text-[#64748B]">Sem notícias publicadas.</p>
                  ) : (
                    clubNews.slice(0, 6).map((art) => (
                      <div key={art.id} className="py-2.5 flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#0F172A] truncate">{art.title}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleFeatured(art)}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold shrink-0 cursor-pointer ${
                            art.featured
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {art.featured ? '★ Em destaque' : '☆ Destacar'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Quick Actions + Media Storage */}
        <aside className="lg:col-span-3 space-y-4">
          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-2.5">
            <div className="flex items-center gap-2 pb-1">
              <Zap className="w-4 h-4 text-[#1D4ED8]" />
              <h2 className="font-display font-bold text-sm text-[#0F172A]">Ações Rápidas</h2>
            </div>

            <button
              type="button"
              onClick={openCreateNewsModal}
              className="w-full py-2.5 px-3 rounded-lg bg-[#EAF2FF] hover:bg-[#DBEAFE] text-[#1E3A8A] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" /> Nova Notícia
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('images')}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <ImageIcon className="w-4 h-4 text-[#1E3A8A]" /> Carregar Imagens
            </button>
            <button
              type="button"
              onClick={() => setShowVideoModal(true)}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Video className="w-4 h-4 text-[#1E3A8A]" /> Carregar Vídeo
            </button>
            <button
              type="button"
              onClick={() => setShowAlbumModal(true)}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <FolderPlus className="w-4 h-4 text-[#1E3A8A]" /> Criar Álbum
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('banners')}
              className="w-full py-2.5 px-3 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#0F172A] text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Star className="w-4 h-4 text-[#1E3A8A]" /> Gerir Destaques
            </button>
          </div>

          <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 space-y-3 text-xs">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0F172A]" />
              <h2 className="font-display font-bold text-sm text-[#0F172A]">
                Armazenamento de Media
              </h2>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2.5 rounded-full bg-[#E2E8F0] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0EA5E9] transition-all"
                  style={{ width: `${Math.max(storageStats.pct, storageStats.bytes > 0 ? 4 : 0)}%` }}
                />
              </div>
              <p className="text-[11px] font-semibold text-[#475569] tabular-nums">
                {storageStats.label} de 5,0 MB ({storageStats.pct}%)
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowHistoryModal(true)}
              className="w-full py-2 px-3 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <History className="w-3.5 h-3.5" /> Histórico de Alterações ({clubHistory.length})
            </button>
          </div>
        </aside>
      </div>

      {/* =============== MODAL: + NOVA NOTÍCIA (10 CAMPOS COMPLETOS) =============== */}
      {showNewsModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveNewsSubmit}
            className="bg-white border border-[#CBD5E1] rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl"
          >
            <div className="bg-[#0B2244] text-white px-5 py-3.5 flex items-center justify-between shrink-0">
              <h3 className="font-display font-bold text-base">
                {editingNewsId ? 'Editar Notícia do Clube' : 'Nova Notícia do Clube'}
              </h3>
              <button
                type="button"
                onClick={() => setShowNewsModal(false)}
                className="p-1 hover:bg-white/10 rounded cursor-pointer"
                aria-label="Fechar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="font-semibold text-[#334155] block mb-1">
                    Título da notícia *
                  </span>
                  <input
                    required
                    value={newsForm.title}
                    onChange={(e) => setNewsForm({ ...newsForm, title: e.target.value })}
                    placeholder="Ex.: Equipa regressa aos treinos com foco na próxima jornada"
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Categoria *</span>
                  <select
                    value={newsForm.category}
                    onChange={(e) =>
                      setNewsForm({ ...newsForm, category: e.target.value as NewsCategory })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                  >
                    {NEWS_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#334155] block mb-1">Texto completo *</span>
                <textarea
                  required
                  rows={5}
                  value={newsForm.content}
                  onChange={(e) => setNewsForm({ ...newsForm, content: e.target.value })}
                  placeholder="Escreva o artigo completo do clube..."
                  className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                />
              </label>

              {/* Imagem de capa */}
              <div className="border border-[#E2E8F0] rounded-lg p-3.5 space-y-2.5 bg-[#F8FAFC]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A]">Imagem de capa</span>
                  <label className="px-3 py-1.5 rounded-md bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> Carregar capa
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const res = await processImageFileForPersistence(file, 'teamPhoto');
                        if (res.dataUrl) {
                          setNewsForm((prev) => ({ ...prev, coverUrl: res.dataUrl }));
                        } else if (res.error) {
                          setErrorMsg(res.error);
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {newsForm.coverUrl && (
                  <div className="relative rounded-md overflow-hidden border border-[#CBD5E1] max-h-40">
                    <img
                      src={newsForm.coverUrl}
                      alt="Pré-visualização da capa"
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setNewsForm({ ...newsForm, coverUrl: '' })}
                      className="absolute top-2 end-2 px-2 py-1 rounded bg-black/70 text-white text-[10px] font-bold cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>

              {/* Galeria de fotografias */}
              <div className="border border-[#E2E8F0] rounded-lg p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#0F172A]">
                    Galeria de fotografias ({newsForm.gallery.length})
                  </span>
                  <label className="px-3 py-1.5 rounded-md border border-[#CBD5E1] bg-white hover:bg-[#F1F5F9] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" /> Adicionar fotos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files || []);
                        const added: NewsMediaAttachment[] = [];
                        for (const f of files) {
                          const res = await processImageFileForPersistence(f, 'teamPhoto');
                          if (res.dataUrl) {
                            added.push({ id: uid('att'), type: 'image', url: res.dataUrl, name: f.name });
                          }
                        }
                        if (added.length > 0) {
                          setNewsForm((prev) => ({ ...prev, gallery: [...prev.gallery, ...added] }));
                        }
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {newsForm.gallery.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {newsForm.gallery.map((g) => (
                      <div key={g.id} className="relative w-20 h-14 rounded overflow-hidden border border-[#CBD5E1]">
                        <img src={g.url} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() =>
                            setNewsForm((prev) => ({
                              ...prev,
                              gallery: prev.gallery.filter((x) => x.id !== g.id),
                            }))
                          }
                          className="absolute top-0.5 end-0.5 bg-black/70 text-white rounded-full p-0.5 cursor-pointer"
                          aria-label="Remover foto"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Vídeo opcional */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="font-semibold text-[#334155] block mb-1">
                    Vídeo (URL opcional)
                  </span>
                  <input
                    value={newsForm.videoUrl}
                    onChange={(e) => setNewsForm({ ...newsForm, videoUrl: e.target.value })}
                    placeholder="https://..."
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Duração</span>
                  <input
                    value={newsForm.videoDuration}
                    onChange={(e) => setNewsForm({ ...newsForm, videoDuration: e.target.value })}
                    placeholder="02:30"
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums"
                  />
                </label>
              </div>

              {/* Autor, Data, Estado */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Autor *</span>
                  <input
                    required
                    value={newsForm.author}
                    onChange={(e) => setNewsForm({ ...newsForm, author: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">
                    Data de publicação *
                  </span>
                  <input
                    required
                    type="date"
                    value={newsForm.date}
                    onChange={(e) => setNewsForm({ ...newsForm, date: e.target.value })}
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#334155] block mb-1">Estado</span>
                  <select
                    value={newsForm.status}
                    onChange={(e) =>
                      setNewsForm({ ...newsForm, status: e.target.value as EditorialStatus })
                    }
                    className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="rascunho">Rascunho</option>
                    <option value="pendente">Pendente</option>
                    <option value="publicado">Publicada</option>
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newsForm.requestHighlight}
                  onChange={(e) =>
                    setNewsForm({ ...newsForm, requestHighlight: e.target.checked })
                  }
                  className="w-4 h-4 accent-[#D97706]"
                />
                <span className="font-semibold text-[#92400E]">
                  Solicitar destaque na página principal da MOÇAMBOLA
                </span>
              </label>
            </div>

            <div className="px-5 py-3.5 border-t border-[#E2E8F0] bg-[#F8FAFC] flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowNewsModal(false)}
                className="px-4 py-2 rounded-lg border border-[#CBD5E1] bg-white text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#1D6FEB] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
              >
                Guardar Notícia
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Preview News Modal */}
      {previewNews && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto shadow-xl">
            {previewNews.imageUrl && (
              <img
                src={previewNews.imageUrl}
                alt={previewNews.title}
                referrerPolicy="no-referrer"
                className="w-full h-52 object-cover"
              />
            )}
            <div className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-[#EAF2FF] text-[#1D4ED8] font-bold">
                  {previewNews.category}
                </span>
                <span className="text-[#64748B] tabular-nums">{formatDateTimePt(previewNews.date)}</span>
              </div>
              <h3 className="font-display font-extrabold text-xl text-[#0F172A]">
                {previewNews.title}
              </h3>
              <p className="text-[#64748B]">Por {previewNews.author}</p>
              <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-line">
                {previewNews.content}
              </p>
              <div className="pt-3 flex justify-end">
                <button
                  type="button"
                  onClick={() => setPreviewNews(null)}
                  className="px-4 py-2 rounded-lg bg-[#0F172A] text-white font-semibold cursor-pointer"
                >
                  Fechar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Video Modal */}
      {showVideoModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onSubmit={handleAddVideo} className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="bg-[#0B2244] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Carregar Vídeo</h3>
              <button type="button" onClick={() => setShowVideoModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <input required placeholder="Título do vídeo" value={videoForm.title} onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <input placeholder="URL do vídeo (https://...)" value={videoForm.mediaUrl} onChange={(e) => setVideoForm({ ...videoForm, mediaUrl: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <div className="grid grid-cols-2 gap-2.5">
                <input placeholder="Duração (03:15)" value={videoForm.duration} onChange={(e) => setVideoForm({ ...videoForm, duration: e.target.value })} className="border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums" />
                <input type="date" value={videoForm.date} onChange={(e) => setVideoForm({ ...videoForm, date: e.target.value })} className="border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums" />
              </div>
              <textarea rows={2} placeholder="Descrição" value={videoForm.description} onChange={(e) => setVideoForm({ ...videoForm, description: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
            </div>
            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setShowVideoModal(false)} className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#1D6FEB] text-white font-bold cursor-pointer">Guardar</button>
            </div>
          </form>
        </div>
      )}

      {/* Create Album Modal */}
      {showAlbumModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onSubmit={handleCreateAlbum} className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="bg-[#0B2244] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Criar Álbum</h3>
              <button type="button" onClick={() => setShowAlbumModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <input required placeholder="Nome do álbum" value={albumForm.title} onChange={(e) => setAlbumForm({ ...albumForm, title: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <div className="grid grid-cols-2 gap-2.5">
                <select value={albumForm.category} onChange={(e) => setAlbumForm({ ...albumForm, category: e.target.value as ClubAlbum['category'] })} className="border border-[#CBD5E1] rounded-lg px-3 py-2 bg-white">
                  {(['Jogo', 'Treino', 'Evento', 'Adeptos', 'Institucional'] as const).map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
                <input type="date" value={albumForm.date} onChange={(e) => setAlbumForm({ ...albumForm, date: e.target.value })} className="border border-[#CBD5E1] rounded-lg px-3 py-2 tabular-nums" />
              </div>
              <textarea rows={2} placeholder="Descrição do álbum" value={albumForm.description} onChange={(e) => setAlbumForm({ ...albumForm, description: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
            </div>
            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setShowAlbumModal(false)} className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#1D6FEB] text-white font-bold cursor-pointer">Criar Álbum</button>
            </div>
          </form>
        </div>
      )}

      {/* Create Banner Modal */}
      {showBannerModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <form onSubmit={handleCreateBanner} className="bg-white rounded-xl max-w-md w-full overflow-hidden shadow-xl">
            <div className="bg-[#0B2244] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Novo Banner de Destaque</h3>
              <button type="button" onClick={() => setShowBannerModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <input required placeholder="Título do banner" value={bannerForm.title} onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <input placeholder="Subtítulo" value={bannerForm.subtitle} onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <input placeholder="Texto do botão (ex.: Saber mais)" value={bannerForm.ctaLabel} onChange={(e) => setBannerForm({ ...bannerForm, ctaLabel: e.target.value })} className="w-full border border-[#CBD5E1] rounded-lg px-3 py-2" />
              <label className="px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#EFF6FF] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" /> Carregar imagem do banner
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const res = await processImageFileForPersistence(f, 'teamPhoto');
                    if (res.dataUrl) setBannerForm((prev) => ({ ...prev, imageUrl: res.dataUrl }));
                    e.target.value = '';
                  }}
                />
              </label>
              {bannerForm.imageUrl && (
                <img src={bannerForm.imageUrl} alt="Banner" referrerPolicy="no-referrer" className="w-full h-28 object-cover rounded-lg border border-[#CBD5E1]" />
              )}
            </div>
            <div className="px-5 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex justify-end gap-2 text-xs">
              <button type="button" onClick={() => setShowBannerModal(false)} className="px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white cursor-pointer">Cancelar</button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-[#1D6FEB] text-white font-bold cursor-pointer">Guardar Banner</button>
            </div>
          </form>
        </div>
      )}

      {/* History Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-black/55 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full max-h-[80vh] flex flex-col overflow-hidden shadow-xl">
            <div className="bg-[#0B2244] text-white px-5 py-3 flex items-center justify-between">
              <h3 className="font-display font-bold text-base">Histórico de Alterações</h3>
              <button type="button" onClick={() => setShowHistoryModal(false)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto divide-y divide-[#F1F5F9] text-xs flex-1">
              {clubHistory.length === 0 ? (
                <p className="py-8 text-center text-[#64748B]">Sem alterações registadas ainda.</p>
              ) : (
                clubHistory.map((h) => (
                  <div key={h.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F172A]">{h.action}</p>
                      <p className="text-[#475569] truncate">{h.target}</p>
                      <p className="text-[10px] text-[#64748B]">{h.actorName} ({h.actorRole})</p>
                    </div>
                    <span className="text-[10px] text-[#64748B] tabular-nums shrink-0">
                      {formatDateTimePt(h.at)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
