import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  Club,
  OfficialClubBackupSnapshot,
  OfficialClubHistoryEntry,
  ShieldStyle,
} from '../types';

const OFFICIAL_CLUBS_COL = 'official_clubs';
const OFFICIAL_HISTORY_COL = 'official_club_history';
const OFFICIAL_BACKUPS_COL = 'official_club_backups';

const MAX_LOGO_CHARS = 380_000;
const MAX_TEAM_PHOTO_CHARS = 420_000;

export function sanitizeClubDocId(raw: string): string {
  const clean = (raw || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return clean || `club_${Date.now()}`;
}

export function isSafeMediaUrl(url?: string): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    /^\/[a-zA-Z0-9_\-./%]+$/.test(trimmed) ||
    /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  );
}

export function summarizeLogoRef(url?: string): string {
  if (!url) return '(emblema integrado / vazio)';
  if (url.startsWith('data:image/')) {
    const mime = url.slice(5, url.indexOf(';'));
    const approxKb = Math.round((url.length * 0.75) / 1024);
    return `Imagem carregada (${mime}, ~${approxKb} KB)`;
  }
  return url.slice(0, 480);
}

export async function processImageFileForPersistence(
  file: File,
  kind: 'logo' | 'teamPhoto' = 'logo'
): Promise<{ dataUrl: string; error?: string }> {
  if (!file.type.startsWith('image/')) {
    return { dataUrl: '', error: 'Selecione um ficheiro de imagem válido (PNG, WebP, JPG ou SVG).' };
  }

  const maxChars = kind === 'logo' ? MAX_LOGO_CHARS : MAX_TEAM_PHOTO_CHARS;

  const readAsDataUrl = () =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') resolve(reader.result);
        else reject(new Error('Falha ao ler imagem.'));
      };
      reader.onerror = () => reject(new Error('Erro ao ler ficheiro.'));
      reader.readAsDataURL(file);
    });

  const rawDataUrl = await readAsDataUrl();
  if (rawDataUrl.length <= maxChars && (file.type === 'image/svg+xml' || file.type === 'image/png')) {
    return { dataUrl: rawDataUrl };
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Não foi possível processar a imagem.'));
    el.src = rawDataUrl;
  });

  const maxDim = kind === 'logo' ? 512 : 1280;
  let w = img.naturalWidth || img.width;
  let h = img.naturalHeight || img.height;
  if (w > maxDim || h > maxDim) {
    const scale = maxDim / Math.max(w, h);
    w = Math.max(1, Math.round(w * scale));
    h = Math.max(1, Math.round(h * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: rawDataUrl.slice(0, maxChars) };
  }
  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  if (kind === 'logo') {
    const webp = canvas.toDataURL('image/webp', 0.9);
    if (webp.length <= maxChars && webp.startsWith('data:image/webp')) return { dataUrl: webp };
    const png = canvas.toDataURL('image/png');
    if (png.length <= maxChars) return { dataUrl: png };
    return { dataUrl: '', error: 'Imagem demasiado grande. Utilize um logótipo mais leve (até 300 KB).' };
  }

  const jpg = canvas.toDataURL('image/jpeg', 0.82);
  if (jpg.length <= maxChars) return { dataUrl: jpg };
  return { dataUrl: '', error: 'Fotografia demasiado grande.' };
}

function buildOfficialClubPayload(
  club: Club,
  nextVersion: number,
  actorName: string,
  actorRole: string
) {
  const docId = sanitizeClubDocId(club.id);
  const internalId = sanitizeClubDocId(club.internalId || `MOC_CLB_${docId.toUpperCase()}`).slice(0, 64);

  const payload: Record<string, unknown> = {
    id: docId,
    internalId,
    name: (club.name || '').trim().slice(0, 140),
    shortName: (club.shortName || club.name.slice(0, 3) || 'CLB').trim().slice(0, 20),
    province: (club.province || 'Maputo Cidade').trim().slice(0, 80),
    officialLocked: true,
    version: nextVersion,
    updatedByName: (actorName || 'Administrador Autorizado').trim().slice(0, 140),
    updatedByRole: (actorRole || 'Administrador').trim().slice(0, 80),
  };

  if (club.city) payload.city = club.city.trim().slice(0, 100);
  if (club.district) payload.district = club.district.trim().slice(0, 80);
  if (club.stadiumId) payload.stadiumId = club.stadiumId.trim().slice(0, 128);
  if (typeof club.founded === 'number' && club.founded >= 1850 && club.founded <= 2100) {
    payload.founded = Math.round(club.founded);
  }
  if (club.president) payload.president = club.president.trim().slice(0, 140);
  if (club.logoUrl && isSafeMediaUrl(club.logoUrl) && club.logoUrl.length <= MAX_LOGO_CHARS) {
    payload.logoUrl = club.logoUrl;
  } else {
    payload.logoUrl = '';
  }
  if (club.teamPhotoUrl && isSafeMediaUrl(club.teamPhotoUrl) && club.teamPhotoUrl.length <= MAX_TEAM_PHOTO_CHARS) {
    payload.teamPhotoUrl = club.teamPhotoUrl;
  }
  if (club.teamPhotoCaption) payload.teamPhotoCaption = club.teamPhotoCaption.trim().slice(0, 240);
  if (club.primaryColor) payload.primaryColor = club.primaryColor.trim().slice(0, 24);
  if (club.secondaryColor) payload.secondaryColor = club.secondaryColor.trim().slice(0, 24);
  const validStyles: ShieldStyle[] = ['classic', 'stripes', 'sash', 'halves', 'circle', 'chevron'];
  if (club.shieldStyle && validStyles.includes(club.shieldStyle)) {
    payload.shieldStyle = club.shieldStyle;
  }
  if (club.nickname) payload.nickname = club.nickname.trim().slice(0, 120);
  if (club.motto) payload.motto = club.motto.trim().slice(0, 200);
  if (club.website) payload.website = club.website.trim().slice(0, 240);
  if (club.historySummary) payload.historySummary = club.historySummary.trim().slice(0, 2000);

  return payload;
}

export interface PersistedOfficialClubRecord extends Partial<Club> {
  id: string;
  version: number;
  officialLocked: boolean;
  updatedByName: string;
  updatedByRole: string;
  updatedAtIso?: string;
}

export async function fetchAllOfficialClubsFromFirestore(): Promise<PersistedOfficialClubRecord[]> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return [];
  }
  try {
    const q = query(collection(db, OFFICIAL_CLUBS_COL), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedAtRaw = data.updatedAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        internalId: typeof data.internalId === 'string' ? data.internalId : undefined,
        name: typeof data.name === 'string' ? data.name : undefined,
        shortName: typeof data.shortName === 'string' ? data.shortName : undefined,
        city: typeof data.city === 'string' ? data.city : undefined,
        province: typeof data.province === 'string' ? data.province : undefined,
        district: typeof data.district === 'string' ? data.district : undefined,
        stadiumId: typeof data.stadiumId === 'string' ? data.stadiumId : undefined,
        founded: typeof data.founded === 'number' ? data.founded : undefined,
        president: typeof data.president === 'string' ? data.president : undefined,
        logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl || undefined : undefined,
        teamPhotoUrl: typeof data.teamPhotoUrl === 'string' ? data.teamPhotoUrl || undefined : undefined,
        teamPhotoCaption: typeof data.teamPhotoCaption === 'string' ? data.teamPhotoCaption : undefined,
        primaryColor: typeof data.primaryColor === 'string' ? data.primaryColor : undefined,
        secondaryColor: typeof data.secondaryColor === 'string' ? data.secondaryColor : undefined,
        shieldStyle: data.shieldStyle as ShieldStyle | undefined,
        nickname: typeof data.nickname === 'string' ? data.nickname : undefined,
        motto: typeof data.motto === 'string' ? data.motto : undefined,
        website: typeof data.website === 'string' ? data.website : undefined,
        historySummary: typeof data.historySummary === 'string' ? data.historySummary : undefined,
        officialLocked: Boolean(data.officialLocked),
        officialProtected: Boolean(data.officialLocked),
        version: typeof data.version === 'number' ? data.version : 1,
        officialVersion: typeof data.version === 'number' ? data.version : 1,
        updatedByName: typeof data.updatedByName === 'string' ? data.updatedByName : '',
        updatedByRole: typeof data.updatedByRole === 'string' ? data.updatedByRole : '',
        officialUpdatedBy: typeof data.updatedByName === 'string' ? data.updatedByName : undefined,
        officialUpdatedByRole: typeof data.updatedByRole === 'string' ? data.updatedByRole : undefined,
        updatedAtIso: updatedAtRaw?.toDate ? updatedAtRaw.toDate().toISOString() : undefined,
        officialUpdatedAt: updatedAtRaw?.toDate ? updatedAtRaw.toDate().toISOString() : undefined,
        officialSyncedToCloud: true,
      };
    });
  } catch (error) {
    console.warn('Official clubs read skipped:', error instanceof Error ? error.message : String(error));
    return [];
  }
}

export async function fetchOfficialHistoryAndBackups(clubId?: string): Promise<{
  history: OfficialClubHistoryEntry[];
  backups: OfficialClubBackupSnapshot[];
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { history: [], backups: [] };
  }

  let history: OfficialClubHistoryEntry[] = [];
  let backups: OfficialClubBackupSnapshot[] = [];

  try {
    const hq = clubId
      ? query(
          collection(db, OFFICIAL_HISTORY_COL),
          where('clubId', '==', sanitizeClubDocId(clubId)),
          orderBy('createdAt', 'desc'),
          limit(60)
        )
      : query(collection(db, OFFICIAL_HISTORY_COL), orderBy('createdAt', 'desc'), limit(80));
    const hSnap = await getDocs(hq);
    history = hSnap.docs.map((d) => {
      const data = d.data();
      const created = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        clubId: String(data.clubId || ''),
        clubName: String(data.clubName || ''),
        version: typeof data.version === 'number' ? data.version : 1,
        operationType: data.operationType as OfficialClubHistoryEntry['operationType'],
        changedFields: Array.isArray(data.changedFields) ? (data.changedFields as string[]) : [],
        summary: String(data.summary || ''),
        reason: typeof data.reason === 'string' ? data.reason : undefined,
        previousLogoRef: typeof data.previousLogoRef === 'string' ? data.previousLogoRef : undefined,
        newLogoRef: typeof data.newLogoRef === 'string' ? data.newLogoRef : undefined,
        actorName: String(data.actorName || ''),
        actorRole: String(data.actorRole || ''),
        actorEmail: typeof data.actorEmail === 'string' ? data.actorEmail : undefined,
        at: created?.toDate ? created.toDate().toISOString() : new Date().toISOString(),
        syncedToCloud: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, OFFICIAL_HISTORY_COL);
  }

  try {
    const bq = clubId
      ? query(
          collection(db, OFFICIAL_BACKUPS_COL),
          where('clubId', '==', sanitizeClubDocId(clubId)),
          orderBy('createdAt', 'desc'),
          limit(40)
        )
      : query(collection(db, OFFICIAL_BACKUPS_COL), orderBy('createdAt', 'desc'), limit(60));
    const bSnap = await getDocs(bq);
    backups = bSnap.docs.map((d) => {
      const data = d.data();
      const created = data.createdAt as { toDate?: () => Date } | undefined;
      return {
        id: String(data.id || d.id),
        clubId: String(data.clubId || ''),
        clubName: String(data.clubName || ''),
        version: typeof data.version === 'number' ? data.version : 0,
        backupReason: String(data.backupReason || ''),
        snapshot: {
          id: String(data.clubId || ''),
          name: typeof data.name === 'string' ? data.name : undefined,
          shortName: typeof data.shortName === 'string' ? data.shortName : undefined,
          city: typeof data.city === 'string' ? data.city : undefined,
          province: typeof data.province === 'string' ? data.province : undefined,
          district: typeof data.district === 'string' ? data.district : undefined,
          stadiumId: typeof data.stadiumId === 'string' ? data.stadiumId : undefined,
          founded: typeof data.founded === 'number' ? data.founded : undefined,
          president: typeof data.president === 'string' ? data.president : undefined,
          logoUrl: typeof data.logoUrl === 'string' ? data.logoUrl || undefined : undefined,
          primaryColor: typeof data.primaryColor === 'string' ? data.primaryColor : undefined,
          secondaryColor: typeof data.secondaryColor === 'string' ? data.secondaryColor : undefined,
          shieldStyle: data.shieldStyle as ShieldStyle | undefined,
          nickname: typeof data.nickname === 'string' ? data.nickname : undefined,
          motto: typeof data.motto === 'string' ? data.motto : undefined,
          website: typeof data.website === 'string' ? data.website : undefined,
          historySummary: typeof data.historySummary === 'string' ? data.historySummary : undefined,
        },
        createdByName: String(data.createdByName || ''),
        createdByRole: String(data.createdByRole || ''),
        createdByEmail: typeof data.createdByEmail === 'string' ? data.createdByEmail : undefined,
        at: created?.toDate ? created.toDate().toISOString() : new Date().toISOString(),
        syncedToCloud: true,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, OFFICIAL_BACKUPS_COL);
  }

  return { history, backups };
}

export async function persistOfficialClubToFirestore(params: {
  club: Club;
  previousClub?: Club;
  operationType: Exclude<OfficialClubHistoryEntry['operationType'], 'bloqueio_sobrescrita'>;
  changedFields: string[];
  summary: string;
  reason?: string;
  actorName: string;
  actorRole: string;
}): Promise<{ synced: boolean; version?: number; error?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    return { synced: false, error: 'Sessão Google / Firebase verificada necessária.' };
  }

  const docId = sanitizeClubDocId(params.club.id);
  const clubRef = doc(db, OFFICIAL_CLUBS_COL, docId);

  try {
    const existingSnap = await getDoc(clubRef);
    const prevCloudVersion = existingSnap.exists()
      ? typeof existingSnap.data().version === 'number'
        ? (existingSnap.data().version as number)
        : 1
      : 0;
    const nextVersion = prevCloudVersion + 1;

    if (params.previousClub) {
      const backupId = sanitizeClubDocId(`bkp_${docId}_v${prevCloudVersion}_${Date.now()}`);
      const backupPayload: Record<string, unknown> = {
        id: backupId,
        clubId: docId,
        clubName: (params.previousClub.name || params.club.name).trim().slice(0, 140),
        version: prevCloudVersion,
        backupReason: (params.reason || `Cópia automática antes da atualização v${nextVersion}`).slice(0, 300),
        createdByUid: user.uid,
        createdByEmail: user.email.slice(0, 160),
        createdByName: (params.actorName || user.displayName || user.email).slice(0, 140),
        createdByRole: (params.actorRole || 'Administrador').slice(0, 80),
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      };
      if (params.previousClub.name) backupPayload.name = params.previousClub.name.slice(0, 140);
      if (params.previousClub.shortName) backupPayload.shortName = params.previousClub.shortName.slice(0, 20);
      if (params.previousClub.city) backupPayload.city = params.previousClub.city.slice(0, 100);
      if (params.previousClub.province) backupPayload.province = params.previousClub.province.slice(0, 80);
      if (params.previousClub.district) backupPayload.district = params.previousClub.district.slice(0, 80);
      if (params.previousClub.stadiumId) backupPayload.stadiumId = params.previousClub.stadiumId.slice(0, 128);
      if (typeof params.previousClub.founded === 'number' && params.previousClub.founded >= 1850 && params.previousClub.founded <= 2100) {
        backupPayload.founded = Math.round(params.previousClub.founded);
      }
      if (params.previousClub.president) backupPayload.president = params.previousClub.president.slice(0, 140);
      if (params.previousClub.logoUrl && isSafeMediaUrl(params.previousClub.logoUrl) && params.previousClub.logoUrl.length <= MAX_LOGO_CHARS) {
        backupPayload.logoUrl = params.previousClub.logoUrl;
      }
      if (params.previousClub.primaryColor) backupPayload.primaryColor = params.previousClub.primaryColor.slice(0, 24);
      if (params.previousClub.secondaryColor) backupPayload.secondaryColor = params.previousClub.secondaryColor.slice(0, 24);
      if (params.previousClub.shieldStyle) backupPayload.shieldStyle = params.previousClub.shieldStyle;
      if (params.previousClub.nickname) backupPayload.nickname = params.previousClub.nickname.slice(0, 120);
      if (params.previousClub.motto) backupPayload.motto = params.previousClub.motto.slice(0, 200);
      if (params.previousClub.website) backupPayload.website = params.previousClub.website.slice(0, 240);
      if (params.previousClub.historySummary) backupPayload.historySummary = params.previousClub.historySummary.slice(0, 2000);

      await setDoc(doc(db, OFFICIAL_BACKUPS_COL, backupId), backupPayload);
    }

    const basePayload = buildOfficialClubPayload(
      params.club,
      nextVersion,
      params.actorName || user.displayName || user.email,
      params.actorRole || 'Administrador'
    );

    if (existingSnap.exists()) {
      const updatePayload: Record<string, unknown> = {
        ...basePayload,
        updatedAt: serverTimestamp(),
      };
      delete updatePayload.id;
      delete updatePayload.internalId;
      delete updatePayload.ownerUid;
      delete updatePayload.createdAt;
      await updateDoc(clubRef, updatePayload);
    } else {
      await setDoc(clubRef, {
        ...basePayload,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const historyId = sanitizeClubDocId(`hist_${docId}_v${nextVersion}_${Date.now()}`);
    const historyPayload: Record<string, unknown> = {
      id: historyId,
      clubId: docId,
      clubName: (params.club.name || docId).trim().slice(0, 140),
      version: nextVersion,
      operationType: params.operationType,
      changedFields: params.changedFields.slice(0, 30).map((f) => String(f).slice(0, 80)),
      summary: (params.summary || 'Atualização oficial').slice(0, 600),
      previousLogoRef: summarizeLogoRef(params.previousClub?.logoUrl),
      newLogoRef: summarizeLogoRef(params.club.logoUrl),
      actorUid: user.uid,
      actorEmail: user.email.slice(0, 160),
      actorName: (params.actorName || user.displayName || user.email).slice(0, 140),
      actorRole: (params.actorRole || 'Administrador').slice(0, 80),
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    };
    if (params.reason) {
      historyPayload.reason = params.reason.trim().slice(0, 400);
    }
    await setDoc(doc(db, OFFICIAL_HISTORY_COL, historyId), historyPayload);

    return { synced: true, version: nextVersion };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${OFFICIAL_CLUBS_COL}/${docId}`);
  }
}

export async function createManualClubBackupInFirestore(
  club: Club,
  reason: string,
  actorName: string,
  actorRole: string
): Promise<{ synced: boolean; error?: string }> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    return { synced: false, error: 'Sessão Google / Firebase verificada necessária.' };
  }
  const docId = sanitizeClubDocId(club.id);
  const backupId = sanitizeClubDocId(`bkp_${docId}_manual_${Date.now()}`);
  try {
    const payload: Record<string, unknown> = {
      id: backupId,
      clubId: docId,
      clubName: (club.name || docId).trim().slice(0, 140),
      version: club.officialVersion || 1,
      backupReason: (reason || 'Cópia de segurança manual').slice(0, 300),
      name: (club.name || '').slice(0, 140),
      shortName: (club.shortName || '').slice(0, 20),
      province: (club.province || '').slice(0, 80),
      createdByUid: user.uid,
      createdByEmail: user.email.slice(0, 160),
      createdByName: (actorName || user.displayName || user.email).slice(0, 140),
      createdByRole: (actorRole || 'Administrador').slice(0, 80),
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
    };
    if (club.city) payload.city = club.city.slice(0, 100);
    if (club.district) payload.district = club.district.slice(0, 80);
    if (club.stadiumId) payload.stadiumId = club.stadiumId.slice(0, 128);
    if (typeof club.founded === 'number' && club.founded >= 1850 && club.founded <= 2100) {
      payload.founded = Math.round(club.founded);
    }
    if (club.president) payload.president = club.president.slice(0, 140);
    if (club.logoUrl && isSafeMediaUrl(club.logoUrl) && club.logoUrl.length <= MAX_LOGO_CHARS) {
      payload.logoUrl = club.logoUrl;
    }
    if (club.primaryColor) payload.primaryColor = club.primaryColor.slice(0, 24);
    if (club.secondaryColor) payload.secondaryColor = club.secondaryColor.slice(0, 24);
    if (club.shieldStyle) payload.shieldStyle = club.shieldStyle;
    if (club.nickname) payload.nickname = club.nickname.slice(0, 120);
    if (club.motto) payload.motto = club.motto.slice(0, 200);
    if (club.website) payload.website = club.website.slice(0, 240);
    if (club.historySummary) payload.historySummary = club.historySummary.slice(0, 2000);

    await setDoc(doc(db, OFFICIAL_BACKUPS_COL, backupId), payload);
    return { synced: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${OFFICIAL_BACKUPS_COL}/${backupId}`);
  }
}
