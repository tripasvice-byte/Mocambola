import {
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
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
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  FifaConnectClubRecord,
  FifaConnectConfigRecord,
  FifaConnectPlayerRecord,
  FifaConnectSyncLogRecord,
} from '../types';
import { normalizeEntityName } from '../utils/fifaConnectDedupe';

const PLAYERS_COL = 'fifa_connect_players';
const CLUBS_COL = 'fifa_connect_clubs';
const LOGS_COL = 'fifa_connect_sync_logs';
const CONFIG_COL = 'fifa_connect_config';
const DEFAULT_CONFIG_ID = 'default_mozambique_config';

export interface ServerFifaStatus {
  ok: boolean;
  configured: boolean;
  connectionStatus: 'aguardar_configuracao' | 'ligado' | 'erro_configuracao';
  missingEnvKeys: string[];
  invalidEnvKeys: string[];
  maCode: string;
  autoSyncSupported: boolean;
  officialContactEmail: string;
  credentialsProtectedOnServer: boolean;
  serverTime?: string;
  error?: string;
}

export interface ServerSyncClubItem {
  fifaClubId: string;
  name: string;
  shortName: string;
  province: string;
  country: string;
}

export interface ServerSyncPlayerItem {
  fifaId: string;
  fullName: string;
  nationality: string;
  birthDate: string;
  position: 'GR' | 'DEF' | 'MED' | 'AVA';
  photoUrl: string;
  fifaClubId: string;
  clubName: string;
  sportsHistory: string[];
}

export interface ServerSyncResponse {
  ok: boolean;
  connectionStatus: 'aguardar_configuracao' | 'ligado' | 'erro_configuracao';
  status: 'aguardar_configuracao' | 'sucesso' | 'parcial' | 'erro';
  mode: 'manual' | 'automatico' | 'incremental';
  message: string;
  players: ServerSyncPlayerItem[];
  clubs: ServerSyncClubItem[];
  errors: string[];
  incrementalCursor: string | null;
  syncedAt: string;
}

function sanitizeDocId(raw: string): string {
  const clean = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return clean || `doc_${Date.now()}`;
}

export async function signInFirebaseForFifa(): Promise<FirebaseUser> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutFirebaseForFifa(): Promise<void> {
  await signOut(auth);
}

async function getVerifiedBearerHeader(): Promise<Record<string, string>> {
  const current = auth.currentUser;
  if (!current) {
    throw new Error('Autenticação Firebase obrigatória.');
  }
  const token = await current.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function fetchServerFifaStatus(): Promise<ServerFifaStatus> {
  const headers = await getVerifiedBearerHeader();
  const res = await fetch('/api/fifa-connect/status', {
    method: 'GET',
    headers,
  });
  const json = (await res.json()) as ServerFifaStatus;
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json;
}

export async function testServerFifaConnection(): Promise<{
  ok: boolean;
  connectionStatus: 'aguardar_configuracao' | 'ligado' | 'erro_configuracao';
  status: 'aguardar_configuracao' | 'sucesso' | 'erro';
  message: string;
  testedAt: string;
}> {
  const headers = await getVerifiedBearerHeader();
  const res = await fetch('/api/fifa-connect/test-connection', {
    method: 'POST',
    headers,
    body: JSON.stringify({}),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json;
}

export async function runServerFifaSync(
  mode: 'manual' | 'automatico' | 'incremental',
  incrementalCursor?: string
): Promise<ServerSyncResponse> {
  const headers = await getVerifiedBearerHeader();
  const res = await fetch('/api/fifa-connect/sync', {
    method: 'POST',
    headers,
    body: JSON.stringify({ mode, incrementalCursor }),
  });
  const json = await res.json();
  if (!res.ok) {
    throw new Error(json.error || `HTTP ${res.status}`);
  }
  return json as ServerSyncResponse;
}

export async function loadFifaConnectFirestoreState(): Promise<{
  players: FifaConnectPlayerRecord[];
  clubs: FifaConnectClubRecord[];
  logs: FifaConnectSyncLogRecord[];
  config: FifaConnectConfigRecord | null;
}> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    return { players: [], clubs: [], logs: [], config: null };
  }

  let players: FifaConnectPlayerRecord[] = [];
  let clubs: FifaConnectClubRecord[] = [];
  let logs: FifaConnectSyncLogRecord[] = [];
  let config: FifaConnectConfigRecord | null = null;

  try {
    const qPlayers = query(
      collection(db, PLAYERS_COL),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(qPlayers);
    players = snap.docs.map((d) => d.data() as FifaConnectPlayerRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PLAYERS_COL);
  }

  try {
    const qClubs = query(
      collection(db, CLUBS_COL),
      orderBy('updatedAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(qClubs);
    clubs = snap.docs.map((d) => d.data() as FifaConnectClubRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, CLUBS_COL);
  }

  try {
    const qLogs = query(
      collection(db, LOGS_COL),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(qLogs);
    logs = snap.docs.map((d) => d.data() as FifaConnectSyncLogRecord);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, LOGS_COL);
  }

  try {
    const cfgRef = doc(db, CONFIG_COL, DEFAULT_CONFIG_ID);
    const snap = await getDoc(cfgRef);
    if (snap.exists()) {
      config = snap.data() as FifaConnectConfigRecord;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${CONFIG_COL}/${DEFAULT_CONFIG_ID}`);
  }

  return { players, clubs, logs, config };
}

export async function saveFifaConnectPlayerToFirestore(
  input: Omit<FifaConnectPlayerRecord, 'id' | 'normalizedName' | 'ownerUid' | 'updatedByEmail' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<FifaConnectPlayerRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Autenticação Google verificada obrigatória para gravar no Firestore.');
  }

  const docId = sanitizeDocId(input.id || input.internalId);
  const ref = doc(db, PLAYERS_COL, docId);
  const fullName = input.fullName.trim().slice(0, 140);
  const normalizedName = normalizeEntityName(fullName).slice(0, 140) || 'jogador';
  const cleanHistory = (input.sportsHistory || [])
    .map((h) => String(h).trim().slice(0, 180))
    .filter(Boolean)
    .slice(0, 30);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, `${PLAYERS_COL}/${docId}`);
  }

  const updateFields = {
    ...(input.fifaId ? { fifaId: input.fifaId.trim().slice(0, 64) } : {}),
    fullName,
    normalizedName,
    nationality: (input.nationality || 'Moçambique').trim().slice(0, 80),
    ...(input.birthDate ? { birthDate: input.birthDate.trim().slice(0, 20) } : {}),
    position: input.position,
    ...(input.photoUrl ? { photoUrl: input.photoUrl.trim().slice(0, 600) } : {}),
    ...(input.clubInternalId ? { clubInternalId: input.clubInternalId.trim().slice(0, 128) } : {}),
    ...(input.fifaClubId ? { fifaClubId: input.fifaClubId.trim().slice(0, 64) } : {}),
    ...(input.clubName ? { clubName: input.clubName.trim().slice(0, 140) } : {}),
    registrationSource: input.registrationSource,
    syncStatus: input.syncStatus,
    sportsHistory: cleanHistory,
    updatedByEmail: user.email.slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        id: docId,
        internalId: sanitizeDocId(input.internalId).slice(0, 64),
        ...updateFields,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(ref);
    return fresh.data() as FifaConnectPlayerRecord;
  } catch (err) {
    return handleFirestoreError(
      err,
      existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE,
      `${PLAYERS_COL}/${docId}`
    );
  }
}

export async function saveFifaConnectClubToFirestore(
  input: Omit<FifaConnectClubRecord, 'id' | 'ownerUid' | 'updatedByEmail' | 'createdAt' | 'updatedAt'> & {
    id?: string;
  }
): Promise<FifaConnectClubRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Autenticação Google verificada obrigatória.');
  }

  const docId = sanitizeDocId(input.id || input.internalId);
  const ref = doc(db, CLUBS_COL, docId);
  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    return handleFirestoreError(err, OperationType.GET, `${CLUBS_COL}/${docId}`);
  }

  const updateFields = {
    ...(input.fifaClubId ? { fifaClubId: input.fifaClubId.trim().slice(0, 64) } : {}),
    name: input.name.trim().slice(0, 140),
    ...(input.shortName ? { shortName: input.shortName.trim().slice(0, 20) } : {}),
    ...(input.province ? { province: input.province.trim().slice(0, 80) } : {}),
    country: (input.country || 'Moçambique').trim().slice(0, 80),
    syncStatus: input.syncStatus,
    updatedByEmail: user.email.slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        id: docId,
        internalId: sanitizeDocId(input.internalId).slice(0, 64),
        ...updateFields,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    const fresh = await getDoc(ref);
    return fresh.data() as FifaConnectClubRecord;
  } catch (err) {
    return handleFirestoreError(
      err,
      existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE,
      `${CLUBS_COL}/${docId}`
    );
  }
}

export async function appendFifaConnectSyncLogToFirestore(
  input: Omit<FifaConnectSyncLogRecord, 'id' | 'ownerUid' | 'triggeredByEmail' | 'createdAt' | 'updatedAt'>
): Promise<FifaConnectSyncLogRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Autenticação Google verificada obrigatória.');
  }

  const docId = sanitizeDocId(`sync_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
  const ref = doc(db, LOGS_COL, docId);
  const payload = {
    id: docId,
    mode: input.mode,
    status: input.status,
    message: String(input.message || '').slice(0, 500),
    playersImported: Math.max(0, Number(input.playersImported) || 0),
    clubsImported: Math.max(0, Number(input.clubsImported) || 0),
    recordsUpdated: Math.max(0, Number(input.recordsUpdated) || 0),
    duplicatesPrevented: Math.max(0, Number(input.duplicatesPrevented) || 0),
    errorCount: Math.max(0, Number(input.errorCount) || 0),
    errorDetails: (input.errorDetails || [])
      .map((e) => String(e).slice(0, 240))
      .slice(0, 50),
    ownerUid: user.uid,
    triggeredByEmail: user.email.slice(0, 160),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, payload);
    const snap = await getDoc(ref);
    return snap.data() as FifaConnectSyncLogRecord;
  } catch (err) {
    return handleFirestoreError(err, OperationType.CREATE, `${LOGS_COL}/${docId}`);
  }
}

export async function saveFifaConnectConfigToFirestore(
  input: Omit<FifaConnectConfigRecord, 'id' | 'ownerUid' | 'updatedByEmail' | 'createdAt' | 'updatedAt'>
): Promise<FifaConnectConfigRecord> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !user.email) {
    throw new Error('Autenticação Google verificada obrigatória.');
  }

  const ref = doc(db, CONFIG_COL, DEFAULT_CONFIG_ID);
  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (err) {
    return handleFirestoreError(
      err,
      OperationType.GET,
      `${CONFIG_COL}/${DEFAULT_CONFIG_ID}`
    );
  }

  const updateFields = {
    autoSyncEnabled: Boolean(input.autoSyncEnabled),
    syncIntervalMinutes: Math.min(1440, Math.max(5, Number(input.syncIntervalMinutes) || 60)),
    ...(input.incrementalCursor
      ? { incrementalCursor: input.incrementalCursor.trim().slice(0, 64) }
      : {}),
    connectionStatus: input.connectionStatus,
    ...(input.lastSyncStatus ? { lastSyncStatus: input.lastSyncStatus.trim().slice(0, 64) } : {}),
    updatedByEmail: user.email.slice(0, 160),
    updatedAt: serverTimestamp(),
  };

  try {
    if (existingSnap.exists()) {
      await updateDoc(ref, updateFields);
    } else {
      await setDoc(ref, {
        id: DEFAULT_CONFIG_ID,
        ...updateFields,
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
      });
    }
    const snap = await getDoc(ref);
    return snap.data() as FifaConnectConfigRecord;
  } catch (err) {
    return handleFirestoreError(
      err,
      existingSnap.exists() ? OperationType.UPDATE : OperationType.CREATE,
      `${CONFIG_COL}/${DEFAULT_CONFIG_ID}`
    );
  }
}
