import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock,
  Database,
  FileText,
  Globe2,
  History,
  KeyRound,
  Link2,
  Lock,
  LogIn,
  LogOut,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  User,
  UserCheck,
  X,
} from 'lucide-react';
import { auth } from '../../firebase';
import {
  appendFifaConnectSyncLogToFirestore,
  fetchServerFifaStatus,
  loadFifaConnectFirestoreState,
  runServerFifaSync,
  saveFifaConnectClubToFirestore,
  saveFifaConnectConfigToFirestore,
  saveFifaConnectPlayerToFirestore,
  signInFirebaseForFifa,
  signOutFirebaseForFifa,
  testServerFifaConnection,
  type ServerFifaStatus,
} from '../../services/fifaConnectFirestore';
import { useMocambola } from '../../store/MocambolaContext';
import {
  Club,
  FifaConnectClubRecord,
  FifaConnectConfigRecord,
  FifaConnectPlayerRecord,
  FifaConnectSyncLogRecord,
  Player,
  PlayerPosition,
  PlayerRegistrationSource,
} from '../../types';
import {
  findDuplicateClubCandidate,
  findDuplicatePlayerCandidate,
  getRegistrationSourceBadgeClass,
  getRegistrationSourceLabel,
  inferPlayerRegistrationSource,
  normalizeEntityName,
  resolveClubInternalId,
  resolvePlayerInternalId,
} from '../../utils/fifaConnectDedupe';
import { ClubCrest } from '../shared/ClubCrest';

type ActiveTab = 'jogadores' | 'clubes' | 'registos' | 'arquitectura';

interface UnifiedPlayerView {
  key: string;
  internalId: string;
  fifaId: string;
  fullName: string;
  nationality: string;
  birthDate: string;
  position: PlayerPosition;
  photoUrl: string;
  clubId: string;
  clubName: string;
  fifaClubId: string;
  registrationSource: PlayerRegistrationSource;
  syncStatus: 'aguardar_configuracao' | 'sincronizado' | 'associado' | 'pendente';
  sportsHistory: string[];
  internalPlayer?: Player;
  firestoreDoc?: FifaConnectPlayerRecord;
}

function isSafeImageSrc(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-zA-Z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:') return u.toString();
  } catch {
    // ignore invalid URL
  }
  return '';
}

function formatTs(val: unknown): string {
  if (!val) return '—';
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleString('pt-PT');
  }
  if (typeof val === 'object' && val !== null && 'toDate' in val) {
    const fn = (val as { toDate?: () => Date }).toDate;
    if (typeof fn === 'function') {
      return fn().toLocaleString('pt-PT');
    }
  }
  return '—';
}

export const FifaConnectModule: React.FC = () => {
  const { state, activeUser, getClub, savePlayer, saveClub } = useMocambola();

  const [fbUser, setFbUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  const [serverStatus, setServerStatus] = useState<ServerFifaStatus | null>(null);
  const [fifaPlayers, setFifaPlayers] = useState<FifaConnectPlayerRecord[]>([]);
  const [fifaClubs, setFifaClubs] = useState<FifaConnectClubRecord[]>([]);
  const [syncLogs, setSyncLogs] = useState<FifaConnectSyncLogRecord[]>([]);
  const [configDoc, setConfigDoc] = useState<FifaConnectConfigRecord | null>(null);

  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const [activeTab, setActiveTab] = useState<ActiveTab>('jogadores');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | PlayerRegistrationSource>('all');
  const [onlyWithFifaId, setOnlyWithFifaId] = useState(false);

  // Modals
  const [selectedProfile, setSelectedProfile] = useState<UnifiedPlayerView | null>(null);
  const [linkingTarget, setLinkingTarget] = useState<UnifiedPlayerView | null>(null);
  const [linkingClub, setLinkingClub] = useState<{ club: Club; fifaClubId: string } | null>(null);
  const [linkForm, setLinkForm] = useState<{
    fifaId: string;
    fullName: string;
    nationality: string;
    birthDate: string;
    position: PlayerPosition;
    clubId: string;
    photoUrl: string;
    registrationSource: PlayerRegistrationSource;
    sportsHistoryText: string;
  }>({
    fifaId: '',
    fullName: '',
    nationality: 'Moçambique',
    birthDate: '',
    position: 'MED',
    clubId: '',
    photoUrl: '',
    registrationSource: 'fmf',
    sportsHistoryText: '',
  });

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFbUser(user);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load Firestore workspace + Backend status once authenticated
  const refreshWorkspace = async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified) return;
    setLoadingWorkspace(true);
    try {
      const [statusRes, fsState] = await Promise.all([
        fetchServerFifaStatus().catch((err) => ({
          ok: false,
          configured: false,
          connectionStatus: 'aguardar_configuracao' as const,
          missingEnvKeys: ['Verificação de servidor indisponível'],
          invalidEnvKeys: [],
          maCode: 'Não definido',
          autoSyncSupported: false,
          officialContactEmail: 'connect@fifa.org',
          credentialsProtectedOnServer: true,
          error: err instanceof Error ? err.message : String(err),
        })),
        loadFifaConnectFirestoreState(),
      ]);
      setServerStatus(statusRes);
      setFifaPlayers(fsState.players);
      setFifaClubs(fsState.clubs);
      setSyncLogs(fsState.logs);
      setConfigDoc(fsState.config);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao carregar dados do FIFA Connect.',
      });
    } finally {
      setLoadingWorkspace(false);
    }
  };

  useEffect(() => {
    if (authReady && fbUser && fbUser.emailVerified) {
      void refreshWorkspace();
    } else {
      setServerStatus(null);
      setFifaPlayers([]);
      setFifaClubs([]);
      setSyncLogs([]);
      setConfigDoc(null);
    }
  }, [authReady, fbUser?.uid]);

  // Automatic sync timer ONLY when explicitly enabled AND official server credentials are configured
  useEffect(() => {
    if (
      !fbUser?.emailVerified ||
      !configDoc?.autoSyncEnabled ||
      !serverStatus?.configured
    ) {
      return;
    }
    const mins = Math.min(1440, Math.max(5, configDoc.syncIntervalMinutes || 60));
    const timer = window.setInterval(() => {
      void handleRunSync('automatico');
    }, mins * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [
    fbUser?.uid,
    configDoc?.autoSyncEnabled,
    configDoc?.syncIntervalMinutes,
    serverStatus?.configured,
  ]);

  // Unified Player Registry combining Firestore FIFA Connect records and internal MOÇAMBOLA players without duplicates
  const unifiedPlayers = useMemo<UnifiedPlayerView[]>(() => {
    const byKey = new Map<string, UnifiedPlayerView>();

    // First register all internal MOÇAMBOLA players (FMF, Clubes, Provinciais/Distritais, Formação)
    for (const pl of state.players) {
      const club = getClub(pl.clubId);
      const internalId = resolvePlayerInternalId(pl);
      const source = inferPlayerRegistrationSource(pl, club);
      byKey.set(internalId, {
        key: internalId,
        internalId,
        fifaId: pl.fifaId || '',
        fullName: pl.name,
        nationality: pl.nationality,
        birthDate: pl.birthDate || '',
        position: pl.position,
        photoUrl: pl.photoUrl || '',
        clubId: pl.clubId,
        clubName: club?.name || 'Clube não associado',
        fifaClubId: club?.fifaClubId || '',
        registrationSource: source,
        syncStatus: pl.fifaId
          ? pl.fifaSyncStatus || 'associado'
          : serverStatus?.configured
          ? 'pendente'
          : 'aguardar_configuracao',
        sportsHistory: pl.history || [],
        internalPlayer: pl,
      });
    }

    // Merge authorized Firestore records onto matching internal players or append standalone synced records
    for (const fp of fifaPlayers) {
      const existingByInternal = byKey.get(fp.internalId);
      if (existingByInternal) {
        byKey.set(fp.internalId, {
          ...existingByInternal,
          fifaId: fp.fifaId || existingByInternal.fifaId,
          fullName: fp.fullName || existingByInternal.fullName,
          nationality: fp.nationality || existingByInternal.nationality,
          birthDate: fp.birthDate || existingByInternal.birthDate,
          position: fp.position || existingByInternal.position,
          photoUrl: fp.photoUrl || existingByInternal.photoUrl,
          clubId: fp.clubInternalId || existingByInternal.clubId,
          clubName: fp.clubName || existingByInternal.clubName,
          fifaClubId: fp.fifaClubId || existingByInternal.fifaClubId,
          registrationSource: fp.registrationSource || existingByInternal.registrationSource,
          syncStatus: fp.syncStatus,
          sportsHistory:
            fp.sportsHistory && fp.sportsHistory.length > 0
              ? fp.sportsHistory
              : existingByInternal.sportsHistory,
          firestoreDoc: fp,
        });
      } else {
        byKey.set(fp.internalId, {
          key: fp.internalId,
          internalId: fp.internalId,
          fifaId: fp.fifaId || '',
          fullName: fp.fullName,
          nationality: fp.nationality,
          birthDate: fp.birthDate || '',
          position: fp.position,
          photoUrl: fp.photoUrl || '',
          clubId: fp.clubInternalId || '',
          clubName: fp.clubName || 'Sem clube associado',
          fifaClubId: fp.fifaClubId || '',
          registrationSource: fp.registrationSource,
          syncStatus: fp.syncStatus,
          sportsHistory: fp.sportsHistory || [],
          firestoreDoc: fp,
        });
      }
    }

    return Array.from(byKey.values());
  }, [state.players, fifaPlayers, serverStatus?.configured]);

  const filteredPlayers = useMemo(() => {
    const q = normalizeEntityName(searchQuery);
    return unifiedPlayers.filter((p) => {
      if (sourceFilter !== 'all' && p.registrationSource !== sourceFilter) return false;
      if (onlyWithFifaId && !p.fifaId) return false;
      if (q) {
        const hay = normalizeEntityName(
          `${p.fullName} ${p.internalId} ${p.fifaId} ${p.clubName} ${p.nationality}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [unifiedPlayers, sourceFilter, onlyWithFifaId, searchQuery]);

  // Unified Club List
  const unifiedClubs = useMemo(() => {
    const q = normalizeEntityName(searchQuery);
    return state.clubs
      .map((c) => {
        const internalId = resolveClubInternalId(c);
        const fsClub = fifaClubs.find(
          (fc) => fc.internalId === internalId || (c.fifaClubId && fc.fifaClubId === c.fifaClubId)
        );
        return {
          club: c,
          internalId,
          fifaClubId: fsClub?.fifaClubId || c.fifaClubId || '',
          syncStatus:
            fsClub?.syncStatus ||
            (c.fifaClubId ? 'associado' : serverStatus?.configured ? 'pendente' : 'aguardar_configuracao'),
          playersCount: unifiedPlayers.filter((p) => p.clubId === c.id).length,
        };
      })
      .filter((row) => {
        if (!q) return true;
        return normalizeEntityName(
          `${row.club.name} ${row.club.shortName} ${row.internalId} ${row.fifaClubId} ${row.club.province}`
        ).includes(q);
      });
  }, [state.clubs, fifaClubs, unifiedPlayers, searchQuery, serverStatus?.configured]);

  // KPI Metrics
  const kpis = useMemo(() => {
    const latestLog = syncLogs[0];
    const importedPlayers = fifaPlayers.filter((p) => p.registrationSource === 'fifa_connect').length;
    const linkedPlayers = unifiedPlayers.filter((p) => Boolean(p.fifaId)).length;
    const importedClubs = fifaClubs.length;
    const recordsUpdated = syncLogs.reduce((sum, l) => sum + (l.recordsUpdated || 0), 0);
    const errorCount = syncLogs.reduce((sum, l) => sum + (l.errorCount || 0), 0);

    return {
      connectionStatus: serverStatus?.connectionStatus || 'aguardar_configuracao',
      lastSync: latestLog ? formatTs(latestLog.createdAt) : 'A aguardar primeira sincronização',
      importedPlayers,
      linkedPlayers,
      importedClubs,
      recordsUpdated,
      errorCount,
    };
  }, [syncLogs, fifaPlayers, unifiedPlayers, fifaClubs, serverStatus]);

  const handleGoogleLogin = async () => {
    setAuthBusy(true);
    setFeedback(null);
    try {
      await signInFirebaseForFifa();
      setFeedback({
        type: 'ok',
        text: 'Sessão Google / Firebase autenticada. A carregar módulo FIFA Connect Moçambique.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Falha na autenticação Google.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleTestConnection = async () => {
    if (!fbUser?.emailVerified) {
      setFeedback({ type: 'warn', text: 'Inicie sessão Firebase primeiro para testar a ligação.' });
      return;
    }
    setBusyAction('test');
    setFeedback(null);
    try {
      const result = await testServerFifaConnection();
      await appendFifaConnectSyncLogToFirestore({
        mode: 'teste_ligacao',
        status: result.status,
        message: result.message,
        playersImported: 0,
        clubsImported: 0,
        recordsUpdated: 0,
        duplicatesPrevented: 0,
        errorCount: result.ok ? 0 : 1,
        errorDetails: result.ok ? [] : [result.message],
      });
      await saveFifaConnectConfigToFirestore({
        autoSyncEnabled: configDoc?.autoSyncEnabled ?? false,
        syncIntervalMinutes: configDoc?.syncIntervalMinutes ?? 60,
        incrementalCursor: configDoc?.incrementalCursor,
        connectionStatus:
          result.connectionStatus === 'ligado'
            ? 'ligado'
            : result.connectionStatus === 'erro_configuracao'
            ? 'erro'
            : 'aguardar_configuracao',
        lastSyncStatus: result.status,
      });
      setFeedback({
        type: result.ok ? 'ok' : 'warn',
        text: result.message,
      });
      await refreshWorkspace();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao testar ligação.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunSync = async (mode: 'manual' | 'automatico' | 'incremental') => {
    if (!fbUser?.emailVerified) {
      setFeedback({
        type: 'warn',
        text: 'Autentique-se com Google / Firebase para executar e registar a sincronização no Firestore.',
      });
      return;
    }
    setBusyAction(`sync_${mode}`);
    setFeedback(null);

    try {
      const resp = await runServerFifaSync(mode, configDoc?.incrementalCursor);

      let playersImported = 0;
      let clubsImported = 0;
      let recordsUpdated = 0;
      let duplicatesPrevented = 0;
      const runtimeErrors = [...(resp.errors || [])];

      // Process clubs with deduplication
      for (const sc of resp.clubs) {
        const clubDup = findDuplicateClubCandidate(
          { fifaClubId: sc.fifaClubId, name: sc.name },
          state.clubs,
          fifaClubs
        );
        const internalClubId = clubDup.matchedInternalClub
          ? resolveClubInternalId(clubDup.matchedInternalClub)
          : `MOC-CLB-${sc.fifaClubId.toUpperCase()}`;

        if (clubDup.matchedInternalClub) {
          saveClub(
            {
              ...clubDup.matchedInternalClub,
              internalId: internalClubId,
              fifaClubId: sc.fifaClubId,
            },
            {
              source: 'sync_automatic',
              reason: 'Sincronização FIFA Connect (sem sobrescrever dados oficiais)',
            }
          );
          recordsUpdated++;
          duplicatesPrevented++;
        } else {
          clubsImported++;
        }

        await saveFifaConnectClubToFirestore({
          id: clubDup.matchedFifaClub?.id || `club_${internalClubId}`,
          internalId: internalClubId,
          fifaClubId: sc.fifaClubId,
          name: sc.name,
          shortName: sc.shortName,
          province: sc.province,
          country: sc.country || 'Moçambique',
          syncStatus: 'sincronizado',
        });
      }

      // Process players with strict anti-duplication
      for (const sp of resp.players) {
        try {
          const dup = findDuplicatePlayerCandidate(
            {
              fifaId: sp.fifaId,
              fullName: sp.fullName,
              birthDate: sp.birthDate,
            },
            state.players,
            fifaPlayers
          );

          const matchedClub = findDuplicateClubCandidate(
            { fifaClubId: sp.fifaClubId, name: sp.clubName },
            state.clubs,
            fifaClubs
          ).matchedInternalClub;

          if (dup.matchedInternalPlayer || dup.matchedFifaDoc) {
            duplicatesPrevented++;
            recordsUpdated++;
          } else {
            playersImported++;
          }

          const resolvedInternalId = dup.matchedInternalPlayer
            ? resolvePlayerInternalId(dup.matchedInternalPlayer)
            : dup.matchedFifaDoc?.internalId || `MOC-FIFA-${sp.fifaId}`;

          if (dup.matchedInternalPlayer) {
            savePlayer({
              ...dup.matchedInternalPlayer,
              internalId: resolvedInternalId,
              fifaId: sp.fifaId,
              birthDate: sp.birthDate || dup.matchedInternalPlayer.birthDate,
              photoUrl: sp.photoUrl || dup.matchedInternalPlayer.photoUrl,
              nationality: sp.nationality || dup.matchedInternalPlayer.nationality,
              position: sp.position || dup.matchedInternalPlayer.position,
              registrationSource:
                dup.matchedInternalPlayer.registrationSource || 'fifa_connect',
              fifaSyncStatus: 'sincronizado',
              fifaSyncedAt: resp.syncedAt,
              history:
                sp.sportsHistory.length > 0
                  ? Array.from(new Set([...sp.sportsHistory, ...dup.matchedInternalPlayer.history]))
                  : dup.matchedInternalPlayer.history,
            });
          } else if (matchedClub) {
            savePlayer({
              name: sp.fullName,
              number: 0,
              position: sp.position,
              nationality: sp.nationality,
              age: sp.birthDate
                ? Math.max(15, new Date().getFullYear() - new Date(sp.birthDate).getFullYear())
                : 22,
              heightCm: 176,
              preferredFoot: 'Direito',
              clubId: matchedClub.id,
              status: 'ativo',
              photoUrl: sp.photoUrl || undefined,
              goals: 0,
              assists: 0,
              shots: 0,
              passes: 0,
              minutes: 0,
              saves: 0,
              yellowCards: 0,
              redCards: 0,
              history: sp.sportsHistory.length > 0 ? sp.sportsHistory : [matchedClub.name],
              internalId: resolvedInternalId,
              fifaId: sp.fifaId,
              birthDate: sp.birthDate || undefined,
              registrationSource: 'fifa_connect',
              fifaSyncStatus: 'sincronizado',
              fifaSyncedAt: resp.syncedAt,
            });
          }

          await saveFifaConnectPlayerToFirestore({
            id: dup.matchedFifaDoc?.id || `pl_${resolvedInternalId}`,
            internalId: resolvedInternalId,
            fifaId: sp.fifaId,
            fullName: sp.fullName,
            nationality: sp.nationality,
            birthDate: sp.birthDate || undefined,
            position: sp.position,
            photoUrl: sp.photoUrl || undefined,
            clubInternalId: matchedClub?.id || dup.matchedFifaDoc?.clubInternalId,
            fifaClubId: sp.fifaClubId || undefined,
            clubName: matchedClub?.name || sp.clubName || undefined,
            registrationSource: 'fifa_connect',
            syncStatus: 'sincronizado',
            sportsHistory: sp.sportsHistory,
          });
        } catch (itemErr) {
          runtimeErrors.push(
            `Erro ao processar jogador ${sp.fullName}: ${
              itemErr instanceof Error ? itemErr.message : 'erro desconhecido'
            }`
          );
        }
      }

      await appendFifaConnectSyncLogToFirestore({
        mode,
        status: resp.status,
        message: resp.message,
        playersImported,
        clubsImported,
        recordsUpdated,
        duplicatesPrevented,
        errorCount: runtimeErrors.length,
        errorDetails: runtimeErrors,
      });

      await saveFifaConnectConfigToFirestore({
        autoSyncEnabled: configDoc?.autoSyncEnabled ?? false,
        syncIntervalMinutes: configDoc?.syncIntervalMinutes ?? 60,
        incrementalCursor: resp.incrementalCursor || configDoc?.incrementalCursor,
        connectionStatus:
          resp.connectionStatus === 'ligado'
            ? 'ligado'
            : resp.connectionStatus === 'erro_configuracao'
            ? 'erro'
            : 'aguardar_configuracao',
        lastSyncStatus: resp.status,
      });

      setFeedback({
        type: resp.status === 'sucesso' ? 'ok' : resp.status === 'aguardar_configuracao' ? 'warn' : 'err',
        text: resp.message,
      });

      await refreshWorkspace();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro durante a sincronização.';
      setFeedback({ type: 'err', text: msg });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleAutoSync = async (enabled: boolean, intervalMinutes?: number) => {
    if (!fbUser?.emailVerified) {
      setFeedback({
        type: 'warn',
        text: 'Autentique-se com Google / Firebase para guardar a configuração de sincronização automática.',
      });
      return;
    }
    try {
      await saveFifaConnectConfigToFirestore({
        autoSyncEnabled: enabled,
        syncIntervalMinutes: intervalMinutes ?? configDoc?.syncIntervalMinutes ?? 60,
        incrementalCursor: configDoc?.incrementalCursor,
        connectionStatus:
          serverStatus?.connectionStatus === 'ligado'
            ? 'ligado'
            : serverStatus?.connectionStatus === 'erro_configuracao'
            ? 'erro'
            : 'aguardar_configuracao',
        lastSyncStatus: configDoc?.lastSyncStatus,
      });
      await refreshWorkspace();
      setFeedback({
        type: 'info',
        text: enabled
          ? 'Sincronização automática ativada (será executada automaticamente assim que as credenciais oficiais FIFA Connect estiverem ativas).'
          : 'Sincronização automática desativada.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao atualizar configuração.',
      });
    }
  };

  const openLinkModal = (row: UnifiedPlayerView) => {
    setLinkingTarget(row);
    setLinkForm({
      fifaId: row.fifaId,
      fullName: row.fullName,
      nationality: row.nationality || 'Moçambique',
      birthDate: row.birthDate || '',
      position: row.position,
      clubId: row.clubId || state.clubs[0]?.id || '',
      photoUrl: row.photoUrl || '',
      registrationSource: row.registrationSource,
      sportsHistoryText: row.sportsHistory.join('\n'),
    });
  };

  const handleSaveLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingTarget) return;
    if (!fbUser?.emailVerified) {
      setFeedback({
        type: 'warn',
        text: 'Inicie sessão com a sua conta Google verificada para persistir alterações no Firestore.',
      });
      return;
    }

    // Strict Anti-Duplication Check before linking FIFA ID
    const dup = findDuplicatePlayerCandidate(
      {
        fifaId: linkForm.fifaId,
        fullName: linkForm.fullName,
        birthDate: linkForm.birthDate,
        clubInternalId: linkForm.clubId,
        excludePlayerId: linkingTarget.internalPlayer?.id || linkingTarget.firestoreDoc?.id,
      },
      state.players,
      fifaPlayers
    );

    if (linkForm.fifaId.trim() && dup.reason === 'fifa_id_exact') {
      const conflictName =
        dup.matchedInternalPlayer?.name || dup.matchedFifaDoc?.fullName || 'outro registo';
      setFeedback({
        type: 'err',
        text: `Prevenção de duplicação: O FIFA ID "${linkForm.fifaId.trim()}" já está associado a ${conflictName}.`,
      });
      return;
    }

    setBusyAction('save_link');
    try {
      const club = getClub(linkForm.clubId);
      const historyArr = linkForm.sportsHistoryText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean)
        .slice(0, 30);

      const safePhoto = linkForm.photoUrl.trim() ? isSafeImageSrc(linkForm.photoUrl) : '';
      if (linkForm.photoUrl.trim() && !safePhoto) {
        setFeedback({
          type: 'err',
          text: 'O URL da fotografia deve usar o protocolo seguro HTTPS.',
        });
        setBusyAction(null);
        return;
      }

      if (linkingTarget.internalPlayer) {
        savePlayer({
          ...linkingTarget.internalPlayer,
          name: linkForm.fullName.trim(),
          nationality: linkForm.nationality.trim(),
          birthDate: linkForm.birthDate.trim() || undefined,
          position: linkForm.position,
          clubId: linkForm.clubId || linkingTarget.internalPlayer.clubId,
          photoUrl: safePhoto || linkingTarget.internalPlayer.photoUrl,
          internalId: linkingTarget.internalId,
          fifaId: linkForm.fifaId.trim() || undefined,
          registrationSource: linkForm.registrationSource,
          fifaSyncStatus: linkForm.fifaId.trim() ? 'associado' : 'pendente',
          history: historyArr.length > 0 ? historyArr : linkingTarget.internalPlayer.history,
        });
      }

      await saveFifaConnectPlayerToFirestore({
        id: linkingTarget.firestoreDoc?.id || `pl_${linkingTarget.internalId}`,
        internalId: linkingTarget.internalId,
        fifaId: linkForm.fifaId.trim() || undefined,
        fullName: linkForm.fullName.trim(),
        nationality: linkForm.nationality.trim() || 'Moçambique',
        birthDate: linkForm.birthDate.trim() || undefined,
        position: linkForm.position,
        photoUrl: safePhoto && safePhoto.startsWith('https://') ? safePhoto : undefined,
        clubInternalId: club?.id || undefined,
        fifaClubId: club?.fifaClubId || undefined,
        clubName: club?.name || undefined,
        registrationSource: linkForm.registrationSource,
        syncStatus: linkForm.fifaId.trim() ? 'associado' : 'pendente',
        sportsHistory: historyArr,
      });

      await appendFifaConnectSyncLogToFirestore({
        mode: 'associacao_interna',
        status: 'sucesso',
        message: `Perfil unificado guardado no Firestore (${linkingTarget.internalId}${
          linkForm.fifaId.trim() ? ` ↔ FIFA ID ${linkForm.fifaId.trim()}` : ''
        }).`,
        playersImported: 0,
        clubsImported: 0,
        recordsUpdated: 1,
        duplicatesPrevented: dup.matchedInternalPlayer || dup.matchedFifaDoc ? 1 : 0,
        errorCount: 0,
        errorDetails: [],
      });

      setLinkingTarget(null);
      setFeedback({
        type: 'ok',
        text: `Ficha unificada de ${linkForm.fullName.trim()} guardada com sucesso no Firestore.`,
      });
      await refreshWorkspace();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao associar FIFA ID.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const openClubFifaModal = (club: Club, currentFifaClubId: string) => {
    if (!fbUser?.emailVerified) {
      setFeedback({ type: 'warn', text: 'Inicie sessão Google / Firebase para associar clubes.' });
      return;
    }
    setLinkingClub({ club, fifaClubId: currentFifaClubId });
  };

  const handleSaveClubLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkingClub) return;
    const { club, fifaClubId } = linkingClub;
    const cleanId = fifaClubId.trim();
    const internalId = resolveClubInternalId(club);

    setBusyAction('save_club_link');
    try {
      saveClub(
        {
          ...club,
          internalId,
          fifaClubId: cleanId || undefined,
        },
        {
          source: 'manual_authorized',
          reason: 'Associação manual FIFA Club ID',
        }
      );
      await saveFifaConnectClubToFirestore({
        id: `club_${internalId}`,
        internalId,
        fifaClubId: cleanId || undefined,
        name: club.name,
        shortName: club.shortName,
        province: club.province,
        country: club.country || 'Moçambique',
        syncStatus: cleanId ? 'associado' : 'pendente',
      });
      setLinkingClub(null);
      setFeedback({
        type: 'ok',
        text: `Associação de clube ${club.name} atualizada no Firestore.`,
      });
      await refreshWorkspace();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao guardar clube no Firestore.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const connStatusBadge =
    kpis.connectionStatus === 'ligado'
      ? { label: 'Ligado (Credenciais Oficiais)', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
      : kpis.connectionStatus === 'erro_configuracao'
      ? { label: 'Erro de Ligação / Configuração', cls: 'bg-red-100 text-red-800 border-red-300' }
      : { label: 'A aguardar configuração', cls: 'bg-amber-100 text-amber-900 border-amber-300' };

  return (
    <div className="space-y-6">
      {/* Module Header */}
      <div className="bg-white border border-[#E4E6EB] rounded-xl p-5 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#0A2558] text-white text-[10px] font-extrabold uppercase tracking-wider">
                <Globe2 className="w-3.5 h-3.5" />
                INTEGRAÇÃO FIFA CONNECT MOÇAMBIQUE
              </span>
              <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded border text-[11px] font-bold ${connStatusBadge.cls}`}>
                <Activity className="w-3.5 h-3.5" />
                {connStatusBadge.label}
              </span>
            </div>
            <h1 className="font-display font-extrabold text-2xl text-[#111318]">
              Integração Oficial FIFA Connect & Identidade Unificada
            </h1>
            <p className="text-xs text-[#5A6270] max-w-3xl leading-relaxed">
              Infraestrutura segura preparada para sincronização oficial com o FIFA Connect ID (FMF / FIFA), com
              armazenamento protegido no Firebase Firestore, prevenção de duplicações e preservação total dos jogadores
              nacionais, provinciais, distritais, de clubes e de formação.
            </p>
          </div>

          {/* Firebase Auth Control */}
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 min-w-[270px] space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#475569] flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-[#0B6633]" />
                Sessão Segura Firestore / API
              </span>
              {fbUser?.emailVerified ? (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                  Verificado
                </span>
              ) : (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                  Desligado
                </span>
              )}
            </div>

            {fbUser ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#111318] truncate">{fbUser.email}</p>
                  <p className="text-[10px] text-[#64748B]">
                    Perfil ativo: {activeUser.name}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signOutFirebaseForFifa()}
                  className="px-2.5 py-1.5 rounded border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sair
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={authBusy}
                onClick={() => void handleGoogleLogin()}
                className="w-full px-3 py-2 rounded-lg bg-[#0A2558] hover:bg-[#10347A] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {authBusy ? 'A autenticar...' : 'Autenticar com Google (Firestore)'}
              </button>
            )}
          </div>
        </div>

        {/* Status / Honest Waiting Banner (Requirements 11, 12, 13) */}
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 text-xs text-amber-950 max-w-4xl">
            <Lock className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">
                Estado da Integração Oficial: {connStatusBadge.label}
              </p>
              <p className="leading-relaxed">
                {serverStatus?.configured
                  ? 'As credenciais oficiais estão configuradas e protegidas no servidor. Pode executar sincronizações manuais, incrementais ou automáticas.'
                  : 'Enquanto não existirem credenciais oficiais e endpoints autorizados configurados no servidor (variáveis seguras FIFA_CONNECT_*), o módulo permanece em estado "A aguardar configuração" e não gera dados fictícios como provenientes da FIFA.'}
              </p>
              <p className="text-[11px] text-amber-800">
                Obtenção de acesso oficial: Portal de suporte FIFA Connect ID (<span className="font-semibold">connect@fifa.org</span>) em coordenação com a <span className="font-semibold">Federação Moçambicana de Futebol (FMF)</span>.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!fbUser?.emailVerified || busyAction !== null}
              onClick={() => void handleTestConnection()}
              className="px-3 py-1.5 rounded-lg border border-amber-400 bg-white hover:bg-amber-100 text-amber-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <KeyRound className="w-3.5 h-3.5" />
              {busyAction === 'test' ? 'A verificar...' : 'Testar Ligação'}
            </button>
            <button
              type="button"
              disabled={!fbUser?.emailVerified || loadingWorkspace}
              onClick={() => void refreshWorkspace()}
              className="px-3 py-1.5 rounded-lg bg-[#111318] hover:bg-[#272D38] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`} />
              Atualizar Painel
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`mt-3 px-4 py-2.5 rounded-lg border text-xs font-medium flex items-center justify-between gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : feedback.type === 'warn'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : feedback.type === 'err'
                ? 'bg-red-50 border-red-200 text-red-900'
                : 'bg-sky-50 border-sky-200 text-sky-900'
            }`}
          >
            <span>{feedback.text}</span>
            <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Requirement 9: Administrative KPI Dashboard */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Estado da Ligação</p>
          <p className="text-sm font-extrabold text-[#111318] mt-1.5 leading-tight">
            {kpis.connectionStatus === 'ligado'
              ? 'Ligado'
              : kpis.connectionStatus === 'erro_configuracao'
              ? 'Erro Config.'
              : 'A aguardar configuração'}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Última Sincronização</p>
          <p className="text-xs font-bold text-[#111318] mt-1.5 leading-snug">{kpis.lastSync}</p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Jogadores Importados</p>
          <p className="text-2xl font-extrabold text-[#0A2558] mt-1 tabular-nums">
            {kpis.importedPlayers}
          </p>
          <p className="text-[10px] text-[#64748B] mt-0.5">
            {kpis.linkedPlayers} com FIFA ID associado
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Clubes Importados</p>
          <p className="text-2xl font-extrabold text-[#0B6633] mt-1 tabular-nums">
            {kpis.importedClubs}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Registos Actualizados</p>
          <p className="text-2xl font-extrabold text-[#111318] mt-1 tabular-nums">
            {kpis.recordsUpdated}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-xl p-4">
          <p className="text-[10px] font-bold uppercase text-[#64748B]">Erros de Sincronização</p>
          <p
            className={`text-2xl font-extrabold mt-1 tabular-nums ${
              kpis.errorCount > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {kpis.errorCount}
          </p>
        </div>
      </div>

      {/* Requirement 6: Sync Mechanism Controls */}
      <div className="bg-white border border-[#E4E6EB] rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display font-bold text-base text-[#111318]">
            Mecanismo de Sincronização FIFA Connect
          </h2>
          <p className="text-xs text-[#5A6270]">
            Suporta execução manual, incremental (cursor temporal) e automática agendada quando autorizada.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={!fbUser?.emailVerified || busyAction !== null}
            onClick={() => void handleRunSync('manual')}
            className="px-3.5 py-2 rounded-lg bg-[#0B6633] hover:bg-[#095329] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${busyAction === 'sync_manual' ? 'animate-spin' : ''}`} />
            Sincronização Manual
          </button>

          <button
            type="button"
            disabled={!fbUser?.emailVerified || busyAction !== null}
            onClick={() => void handleRunSync('incremental')}
            className="px-3.5 py-2 rounded-lg bg-[#0A2558] hover:bg-[#11357A] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Clock className="w-3.5 h-3.5" />
            Sincronização Incremental
          </button>

          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[#D1D5DB] bg-[#F8FAFC] text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              disabled={!fbUser?.emailVerified}
              checked={configDoc?.autoSyncEnabled ?? false}
              onChange={(e) => void handleToggleAutoSync(e.target.checked)}
            />
            <span>Automática</span>
            <select
              disabled={!fbUser?.emailVerified}
              value={configDoc?.syncIntervalMinutes ?? 60}
              onChange={(e) =>
                void handleToggleAutoSync(
                  configDoc?.autoSyncEnabled ?? false,
                  Number(e.target.value)
                )
              }
              className="border border-[#CBD5E1] rounded px-1.5 py-0.5 bg-white text-[11px]"
            >
              <option value={15}>15 min</option>
              <option value={60}>1 hora</option>
              <option value={360}>6 horas</option>
              <option value={1440}>24 horas</option>
            </select>
          </label>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="bg-white border border-[#E4E6EB] rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'jogadores', label: `Jogadores Unificados (${unifiedPlayers.length})`, icon: UserCheck },
              { id: 'clubes', label: `Clubes & Associações (${unifiedClubs.length})`, icon: Building2 },
              { id: 'registos', label: `Registo de Sincronizações & Erros (${syncLogs.length})`, icon: History },
              { id: 'arquitectura', label: 'Arquitectura, Segurança & Acesso Oficial', icon: ShieldCheck },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#111318] text-white'
                    : 'bg-[#F3F4F6] text-[#374151] hover:bg-[#E5E7EB]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {(activeTab === 'jogadores' || activeTab === 'clubes') && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#9CA3AF] absolute start-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar nome, ID interno, FIFA ID..."
                className="ps-8 pe-3 py-1.5 border border-[#D1D5DB] rounded-lg text-xs bg-[#F8FAFC] w-60"
              />
            </div>
            {activeTab === 'jogadores' && (
              <>
                <select
                  value={sourceFilter}
                  onChange={(e) =>
                    setSourceFilter(e.target.value as 'all' | PlayerRegistrationSource)
                  }
                  className="border border-[#D1D5DB] rounded-lg px-2.5 py-1.5 text-xs bg-white font-semibold"
                >
                  <option value="all">Todas as origens</option>
                  <option value="fifa_connect">FIFA Connect</option>
                  <option value="fmf">Federação (FMF)</option>
                  <option value="clube">Administradores de Clubes</option>
                  <option value="provincial_distrital">Ligas Provinciais e Distritais</option>
                  <option value="formacao">Formação e Escolares</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#374151] px-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyWithFifaId}
                    onChange={(e) => setOnlyWithFifaId(e.target.checked)}
                  />
                  <span>Só com FIFA ID</span>
                </label>
              </>
            )}
          </div>
        )}
      </div>

      {/* TAB 1: Unified Players */}
      {activeTab === 'jogadores' && (
        <div className="bg-white border border-[#E4E6EB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E4E6EB] text-[#4B5563] text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-4 text-start">Jogador</th>
                  <th className="py-3 px-3 text-start">ID Interno MOÇAMBOLA</th>
                  <th className="py-3 px-3 text-start">FIFA ID</th>
                  <th className="py-3 px-3 text-start">Clube</th>
                  <th className="py-3 px-3 text-center">Posição</th>
                  <th className="py-3 px-3 text-start">Origem do Registo</th>
                  <th className="py-3 px-3 text-center">Estado Sync</th>
                  <th className="py-3 px-4 text-end">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredPlayers.slice(0, 80).map((p) => (
                  <tr key={p.key} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        {isSafeImageSrc(p.photoUrl) ? (
                          <img
                            src={isSafeImageSrc(p.photoUrl)}
                            alt={p.fullName}
                            className="w-8 h-8 rounded-full object-cover border border-[#E2E8F0] shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#F1F5F9] flex items-center justify-center text-[#64748B] shrink-0">
                            <User className="w-4 h-4" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-bold text-[#111318] truncate">{p.fullName}</p>
                          <p className="text-[10px] text-[#64748B]">
                            {p.nationality}
                            {p.birthDate ? ` · ${p.birthDate}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold text-[#111318]">
                      {p.internalId}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {p.fifaId ? (
                        <span className="px-2 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 font-bold">
                          {p.fifaId}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">Não associado</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[#374151] font-medium">{p.clubName}</td>
                    <td className="py-2.5 px-3 text-center font-bold">{p.position}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getRegistrationSourceBadgeClass(
                          p.registrationSource
                        )}`}
                      >
                        {getRegistrationSourceLabel(p.registrationSource)}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold capitalize">
                        {p.syncStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-end whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProfile(p)}
                        className="px-2.5 py-1 rounded border border-[#D1D5DB] hover:bg-[#111318] hover:text-white text-[11px] font-bold cursor-pointer"
                      >
                        Ficha Individual
                      </button>
                      <button
                        type="button"
                        onClick={() => openLinkModal(p)}
                        className="px-2.5 py-1 rounded bg-[#0A2558] hover:bg-[#123985] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" />
                        {p.fifaId ? 'Atualizar FIFA ID' : 'Associar FIFA ID'}
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredPlayers.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 text-center text-xs text-[#64748B]">
                      Nenhum jogador encontrado para os filtros aplicados.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Clubs & Associations */}
      {activeTab === 'clubes' && (
        <div className="bg-white border border-[#E4E6EB] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#F8FAFC] border-b border-[#E4E6EB] text-[#4B5563] text-[11px] uppercase">
                <tr>
                  <th className="py-3 px-4 text-start">Clube MOÇAMBOLA</th>
                  <th className="py-3 px-3 text-start">ID Interno</th>
                  <th className="py-3 px-3 text-start">FIFA Club ID</th>
                  <th className="py-3 px-3 text-start">Província</th>
                  <th className="py-3 px-3 text-center">Jogadores</th>
                  <th className="py-3 px-3 text-center">Estado</th>
                  <th className="py-3 px-4 text-end">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {unifiedClubs.map((row) => (
                  <tr key={row.club.id} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest
                          clubId={row.club.id}
                          logoUrl={row.club.logoUrl}
                          shortName={row.club.shortName}
                          primaryColor={row.club.primaryColor}
                          secondaryColor={row.club.secondaryColor}
                          shieldStyle={row.club.shieldStyle}
                          size={38}
                        />
                        <div>
                          <p className="font-bold text-[#111318]">{row.club.name}</p>
                          <p className="text-[10px] text-[#64748B]">{row.club.shortName}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] font-semibold">
                      {row.internalId}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      {row.fifaClubId ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                          {row.fifaClubId}
                        </span>
                      ) : (
                        <span className="text-[#94A3B8]">Não associado</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3">{row.club.province}</td>
                    <td className="py-2.5 px-3 text-center font-bold tabular-nums">
                      {row.playersCount}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-semibold capitalize">
                        {row.syncStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-end">
                      <button
                        type="button"
                        onClick={() => openClubFifaModal(row.club, row.fifaClubId)}
                        className="px-2.5 py-1 rounded bg-[#0A2558] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Associar FIFA Club ID
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Sync Logs & Error Tracking */}
      {activeTab === 'registos' && (
        <div className="bg-white border border-[#E4E6EB] rounded-xl overflow-hidden">
          {!fbUser?.emailVerified ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Inicie sessão com a sua conta Google verificada para consultar o histórico de sincronizações e erros no Firestore.
            </div>
          ) : syncLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#64748B]">
              Sem registos de sincronização gravados ainda no Firestore. Execute “Testar Ligação” ou “Sincronização Manual”.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] border-b border-[#E4E6EB] text-[#4B5563] text-[11px] uppercase">
                  <tr>
                    <th className="py-3 px-4 text-start">Data / Hora</th>
                    <th className="py-3 px-3 text-start">Modo</th>
                    <th className="py-3 px-3 text-start">Estado</th>
                    <th className="py-3 px-3 text-center">Importados / Atualiz.</th>
                    <th className="py-3 px-3 text-center">Duplicados Evitados</th>
                    <th className="py-3 px-3 text-start">Responsável</th>
                    <th className="py-3 px-4 text-start">Detalhes & Erros</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {syncLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-2.5 px-4 whitespace-nowrap text-[11px] text-[#475569]">
                        {formatTs(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-3 font-semibold uppercase text-[10px]">
                        {log.mode.replace(/_/g, ' ')}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                            log.status === 'sucesso'
                              ? 'bg-emerald-100 text-emerald-800'
                              : log.status === 'aguardar_configuracao'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-red-100 text-red-800'
                          }`}
                        >
                          {log.status === 'sucesso' ? (
                            <CheckCircle2 className="w-3 h-3" />
                          ) : (
                            <AlertCircle className="w-3 h-3" />
                          )}
                          {log.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center tabular-nums">
                        +{log.playersImported}J / +{log.clubsImported}C / {log.recordsUpdated} upd
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold tabular-nums text-[#0B6633]">
                        {log.duplicatesPrevented}
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-[#475569]">
                        {log.triggeredByEmail}
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-[#374151] max-w-md">
                        <p className="font-medium">{log.message}</p>
                        {log.errorDetails && log.errorDetails.length > 0 && (
                          <ul className="mt-1 list-disc ps-4 text-red-700 text-[10px]">
                            {log.errorDetails.map((ed, idx) => (
                              <li key={idx}>{ed}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: Architecture, Security & Official Access Guide */}
      {activeTab === 'arquitectura' && (
        <div className="grid md:grid-cols-2 gap-4">
          <div className="bg-white border border-[#E4E6EB] rounded-xl p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-[#111318] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#0A2558]" />
              Arquitectura Segura de Integração
            </h3>
            <p className="text-xs text-[#374151] leading-relaxed">
              Fluxo implementado: <span className="font-bold">MOÇAMBOLA Admin → Backend Seguro (/api/fifa-connect/*) → FIFA Connect (quando autorizado) → Firebase Firestore</span>.
            </p>
            <ul className="space-y-1.5 text-xs text-[#4B5563] list-disc ps-4">
              <li>Credenciais OAuth2 e chaves de subscrição mantidas exclusivamente no servidor (`process.env`).</li>
              <li>Regras Firestore isolam dados pessoais (datas de nascimento, FIFA ID) apenas a administradores verificados.</li>
              <li>Prevenção automática de duplicação por `FIFA ID`, `(Nome Normalizado + Data de Nascimento)` e `(Nome Normalizado + Clube)`.</li>
              <li>Suporte completo para jogadores sem FIFA ID (FMF, clubes, ligas provinciais/distritais e formação) com ID interno `MOC-PL-*`.</li>
            </ul>
          </div>

          <div className="bg-white border border-[#E4E6EB] rounded-xl p-5 space-y-3">
            <h3 className="font-display font-bold text-base text-[#111318] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#0B6633]" />
              Como Obter Acesso Oficial FIFA Connect
            </h3>
            <p className="text-xs text-[#374151] leading-relaxed">
              A activação real da importação depende da autorização oficial da FIFA e da Federação Moçambicana de Futebol (FMF):
            </p>
            <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-3 text-xs space-y-1.5">
              <p><span className="font-bold">Portal de suporte:</span> FIFA Connect ID</p>
              <p><span className="font-bold">Contacto oficial FIFA:</span> connect@fifa.org</p>
              <p><span className="font-bold">Parceiro nacional:</span> Federação Moçambicana de Futebol (FMF)</p>
              <p><span className="font-bold">Variáveis de servidor requeridas:</span></p>
              <p className="font-mono text-[10px] text-[#475569] break-all">
                FIFA_CONNECT_CLIENT_ID, FIFA_CONNECT_CLIENT_SECRET, FIFA_CONNECT_TOKEN_URL, FIFA_CONNECT_BASE_URL
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Individual Player Profile Modal (Requirement 5) */}
      {selectedProfile && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-xl border border-[#E4E6EB] w-full max-w-xl overflow-hidden shadow-xl my-auto">
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between bg-[#0A2558] text-white">
              <h3 className="font-display font-bold text-base">
                Ficha Individual do Jogador · MOÇAMBOLA / FIFA Connect
              </h3>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="cursor-pointer hover:opacity-80"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex items-center gap-4 bg-[#F8FAFC] p-4 rounded-lg border border-[#E2E8F0]">
                {isSafeImageSrc(selectedProfile.photoUrl) ? (
                  <img
                    src={isSafeImageSrc(selectedProfile.photoUrl)}
                    alt={selectedProfile.fullName}
                    className="w-20 h-20 rounded-xl object-cover border-2 border-[#0A2558] shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-xl bg-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                    <User className="w-9 h-9" />
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${getRegistrationSourceBadgeClass(
                      selectedProfile.registrationSource
                    )}`}
                  >
                    {getRegistrationSourceLabel(selectedProfile.registrationSource)}
                  </span>
                  <h4 className="font-display font-extrabold text-xl text-[#111318]">
                    {selectedProfile.fullName}
                  </h4>
                  <p className="text-[11px] text-[#475569] font-mono">
                    ID Interno: <span className="font-bold">{selectedProfile.internalId}</span> ·{' '}
                    FIFA ID:{' '}
                    <span className="font-bold text-[#0A2558]">
                      {selectedProfile.fifaId || 'Não associado'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="border border-[#E4E6EB] rounded-lg p-2.5">
                  <p className="text-[10px] text-[#64748B] font-bold uppercase">Nacionalidade</p>
                  <p className="font-bold text-[#111318] mt-0.5">{selectedProfile.nationality}</p>
                </div>
                <div className="border border-[#E4E6EB] rounded-lg p-2.5">
                  <p className="text-[10px] text-[#64748B] font-bold uppercase">Data de Nascimento</p>
                  <p className="font-bold text-[#111318] mt-0.5">
                    {selectedProfile.birthDate || 'Não disponibilizada'}
                  </p>
                </div>
                <div className="border border-[#E4E6EB] rounded-lg p-2.5">
                  <p className="text-[10px] text-[#64748B] font-bold uppercase">Posição</p>
                  <p className="font-bold text-[#111318] mt-0.5">{selectedProfile.position}</p>
                </div>
                <div className="col-span-2 sm:col-span-3 border border-[#E4E6EB] rounded-lg p-2.5">
                  <p className="text-[10px] text-[#64748B] font-bold uppercase">Clube Associado</p>
                  <p className="font-bold text-[#111318] mt-0.5">
                    {selectedProfile.clubName}
                    {selectedProfile.fifaClubId ? ` (FIFA Club ID: ${selectedProfile.fifaClubId})` : ''}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-[11px] font-bold text-[#111318] uppercase mb-1.5">
                  Histórico Desportivo Disponível
                </p>
                {selectedProfile.sportsHistory.length > 0 ? (
                  <ul className="border border-[#E4E6EB] rounded-lg divide-y divide-[#F1F5F9]">
                    {selectedProfile.sportsHistory.map((h, idx) => (
                      <li key={idx} className="px-3 py-2 text-[#374151]">
                        {h}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[#64748B] border border-[#E4E6EB] rounded-lg p-3">
                    Sem histórico adicional registado.
                  </p>
                )}
              </div>
            </div>

            <div className="px-5 py-3 border-t border-[#E4E6EB] bg-[#F8FAFC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const prof = selectedProfile;
                  setSelectedProfile(null);
                  openLinkModal(prof);
                }}
                className="px-3.5 py-2 rounded-lg bg-[#0A2558] text-white text-xs font-bold cursor-pointer"
              >
                Editar / Associar FIFA ID
              </button>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="px-3.5 py-2 rounded-lg border border-[#D1D5DB] bg-white text-xs font-bold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Link / Associate FIFA ID Modal */}
      {linkingTarget && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveLink}
            className="bg-white rounded-xl border border-[#E4E6EB] w-full max-w-lg overflow-hidden shadow-xl my-auto text-xs"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between bg-[#111318] text-white">
              <h3 className="font-display font-bold text-base">
                Associar FIFA ID · {linkingTarget.internalId}
              </h3>
              <button type="button" onClick={() => setLinkingTarget(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">FIFA ID Oficial (opcional)</span>
                  <input
                    value={linkForm.fifaId}
                    onChange={(e) => setLinkForm((f) => ({ ...f, fifaId: e.target.value }))}
                    placeholder="Ex.: MOZ-FIFA-12345"
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2 font-mono"
                  />
                </label>
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">Data de Nascimento</span>
                  <input
                    type="date"
                    value={linkForm.birthDate}
                    onChange={(e) => setLinkForm((f) => ({ ...f, birthDate: e.target.value }))}
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-bold text-[#374151] block mb-1">Nome Completo *</span>
                <input
                  required
                  value={linkForm.fullName}
                  onChange={(e) => setLinkForm((f) => ({ ...f, fullName: e.target.value }))}
                  className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">Nacionalidade *</span>
                  <input
                    required
                    value={linkForm.nationality}
                    onChange={(e) => setLinkForm((f) => ({ ...f, nationality: e.target.value }))}
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2"
                  />
                </label>
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">Posição *</span>
                  <select
                    value={linkForm.position}
                    onChange={(e) =>
                      setLinkForm((f) => ({ ...f, position: e.target.value as PlayerPosition }))
                    }
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="GR">Guarda-Redes (GR)</option>
                    <option value="DEF">Defesa (DEF)</option>
                    <option value="MED">Médio (MED)</option>
                    <option value="AVA">Avançado (AVA)</option>
                  </select>
                </label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">Clube Associado</span>
                  <select
                    value={linkForm.clubId}
                    onChange={(e) => setLinkForm((f) => ({ ...f, clubId: e.target.value }))}
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="">Sem clube</option>
                    {state.clubs.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="font-bold text-[#374151] block mb-1">Origem do Registo</span>
                  <select
                    value={linkForm.registrationSource}
                    onChange={(e) =>
                      setLinkForm((f) => ({
                        ...f,
                        registrationSource: e.target.value as PlayerRegistrationSource,
                      }))
                    }
                    className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2 bg-white"
                  >
                    <option value="fifa_connect">FIFA Connect</option>
                    <option value="fmf">Federação Moçambicana (FMF)</option>
                    <option value="clube">Administrador do Clube</option>
                    <option value="provincial_distrital">Ligas Provinciais / Distritais</option>
                    <option value="formacao">Formação / Escolares</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-bold text-[#374151] block mb-1">
                  URL da Fotografia Autorizada (HTTPS, opcional)
                </span>
                <input
                  type="url"
                  value={linkForm.photoUrl}
                  onChange={(e) => setLinkForm((f) => ({ ...f, photoUrl: e.target.value }))}
                  placeholder="https://..."
                  className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2"
                />
              </label>

              <label className="block">
                <span className="font-bold text-[#374151] block mb-1">
                  Histórico Desportivo (um registo por linha)
                </span>
                <textarea
                  rows={3}
                  value={linkForm.sportsHistoryText}
                  onChange={(e) =>
                    setLinkForm((f) => ({ ...f, sportsHistoryText: e.target.value }))
                  }
                  className="w-full border border-[#D1D5DB] rounded-lg px-2.5 py-2"
                />
              </label>
            </div>

            <div className="px-5 py-3 border-t border-[#E4E6EB] bg-[#F8FAFC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkingTarget(null)}
                className="px-3.5 py-2 border border-[#D1D5DB] rounded-lg bg-white font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyAction === 'save_link'}
                className="px-4 py-2 bg-[#0B6633] text-white rounded-lg font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'save_link' ? 'A guardar...' : 'Guardar no Firestore'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Link Club FIFA ID Modal */}
      {linkingClub && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveClubLink}
            className="bg-white rounded-xl border border-[#E4E6EB] w-full max-w-md overflow-hidden shadow-xl text-xs"
          >
            <div className="px-5 py-3.5 border-b border-[#E4E6EB] flex items-center justify-between bg-[#0A2558] text-white">
              <h3 className="font-display font-bold text-base">
                Associar FIFA Club ID · {linkingClub.club.shortName}
              </h3>
              <button type="button" onClick={() => setLinkingClub(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <p className="text-[#4B5563]">
                Clube MOÇAMBOLA: <span className="font-bold text-[#111318]">{linkingClub.club.name}</span>
              </p>
              <label className="block">
                <span className="font-bold text-[#374151] block mb-1">
                  FIFA Club ID Oficial (ou deixe em branco para estado pendente)
                </span>
                <input
                  value={linkingClub.fifaClubId}
                  onChange={(e) =>
                    setLinkingClub((prev) => (prev ? { ...prev, fifaClubId: e.target.value } : null))
                  }
                  placeholder="Ex.: MOZ-CLB-001"
                  className="w-full border border-[#D1D5DB] rounded-lg px-3 py-2 font-mono"
                />
              </label>
            </div>
            <div className="px-5 py-3 border-t border-[#E4E6EB] bg-[#F8FAFC] flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLinkingClub(null)}
                className="px-3.5 py-2 border border-[#D1D5DB] rounded-lg bg-white font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={busyAction === 'save_club_link'}
                className="px-4 py-2 bg-[#0B6633] text-white rounded-lg font-bold cursor-pointer disabled:opacity-50"
              >
                {busyAction === 'save_club_link' ? 'A guardar...' : 'Guardar Associação'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
