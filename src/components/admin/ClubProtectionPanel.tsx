import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, User } from 'firebase/auth';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  Cloud,
  CloudOff,
  Download,
  History,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import { fetchOfficialHistoryAndBackups } from '../../services/officialClubsFirestore';
import { useMocambola } from '../../store/MocambolaContext';
import { OfficialClubBackupSnapshot, OfficialClubHistoryEntry } from '../../types';
import { ClubCrest } from '../shared/ClubCrest';

const OP_LABELS: Record<OfficialClubHistoryEntry['operationType'], string> = {
  registo_inicial: 'Registo inicial',
  atualizacao_autorizada: 'Atualização autorizada',
  restauracao_backup: 'Restauro de cópia',
  atualizacao_foto_equipa: 'Foto oficial atualizada',
  protecao_ativada: 'Proteção ativada',
  bloqueio_sobrescrita: 'Sobrescrita bloqueada',
};

const OP_BADGE_CLASSES: Record<OfficialClubHistoryEntry['operationType'], string> = {
  registo_inicial: 'bg-sky-50 text-sky-800 border-sky-200',
  atualizacao_autorizada: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  restauracao_backup: 'bg-amber-50 text-amber-800 border-amber-200',
  atualizacao_foto_equipa: 'bg-teal-50 text-teal-800 border-teal-200',
  protecao_ativada: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  bloqueio_sobrescrita: 'bg-red-50 text-red-800 border-red-200',
};

function formatDateTimePt(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-MZ', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ClubProtectionPanel: React.FC = () => {
  const {
    state,
    activeUser,
    createClubBackupSnapshot,
    restoreClubFromBackup,
    exportOfficialClubsBackup,
  } = useMocambola();

  const [fbUser, setFbUser] = useState<User | null>(auth.currentUser);
  const [cloudHistory, setCloudHistory] = useState<OfficialClubHistoryEntry[]>([]);
  const [cloudBackups, setCloudBackups] = useState<OfficialClubBackupSnapshot[]>([]);
  const [loadingCloud, setLoadingCloud] = useState(false);
  const [selectedClubFilter, setSelectedClubFilter] = useState<string>('all');
  const [subTab, setSubTab] = useState<'overview' | 'history' | 'backups'>('overview');
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const isClubScoped =
    (activeUser.role === 'Administrador do Clube' || activeUser.role === 'TI do Clube') &&
    Boolean(activeUser.clubId);

  const visibleClubs = useMemo(() => {
    const base = isClubScoped
      ? state.clubs.filter((c) => c.id === activeUser.clubId)
      : state.clubs;
    return base;
  }, [state.clubs, isClubScoped, activeUser.clubId]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setFbUser(u);
    });
    return unsub;
  }, []);

  const refreshCloud = useCallback(async () => {
    if (!auth.currentUser?.emailVerified) return;
    setLoadingCloud(true);
    try {
      const clubScopeId = isClubScoped ? activeUser.clubId : undefined;
      const res = await fetchOfficialHistoryAndBackups(clubScopeId);
      setCloudHistory(res.history);
      setCloudBackups(res.backups);
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível carregar o histórico na nuvem.',
      });
    } finally {
      setLoadingCloud(false);
    }
  }, [isClubScoped, activeUser.clubId]);

  useEffect(() => {
    if (fbUser?.emailVerified) {
      refreshCloud();
    }
  }, [fbUser, refreshCloud]);

  const handleGoogleSignIn = async () => {
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
      setFeedback({
        type: 'ok',
        text: 'Sessão segura iniciada. As alterações oficiais serão guardadas permanentemente na nuvem.',
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível iniciar sessão Google.',
      });
    }
  };

  const mergedHistory = useMemo(() => {
    const map = new Map<string, OfficialClubHistoryEntry>();
    for (const h of [...cloudHistory, ...(state.officialClubHistory || [])]) {
      if (isClubScoped && h.clubId !== activeUser.clubId) continue;
      if (selectedClubFilter !== 'all' && h.clubId !== selectedClubFilter) continue;
      const key = `${h.clubId}_v${h.version}_${h.operationType}_${h.at.slice(0, 16)}`;
      if (!map.has(key) || h.syncedToCloud) {
        map.set(key, h);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    );
  }, [cloudHistory, state.officialClubHistory, isClubScoped, activeUser.clubId, selectedClubFilter]);

  const mergedBackups = useMemo(() => {
    const map = new Map<string, OfficialClubBackupSnapshot>();
    for (const b of [...cloudBackups, ...(state.officialClubBackups || [])]) {
      if (isClubScoped && b.clubId !== activeUser.clubId) continue;
      if (selectedClubFilter !== 'all' && b.clubId !== selectedClubFilter) continue;
      if (!map.has(b.id)) {
        map.set(b.id, b);
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()
    );
  }, [cloudBackups, state.officialClubBackups, isClubScoped, activeUser.clubId, selectedClubFilter]);

  const handleManualBackup = (clubId: string, clubName: string) => {
    const res = createClubBackupSnapshot(clubId, `Cópia de segurança manual — ${clubName}`);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: `Cópia de segurança criada para ${clubName}.`,
      });
      if (fbUser?.emailVerified) {
        setTimeout(() => {
          refreshCloud();
        }, 600);
      }
    } else {
      setFeedback({ type: 'err', text: res.error || 'Erro ao criar cópia.' });
    }
  };

  const handleRestore = (backupId: string) => {
    const res = restoreClubFromBackup(backupId);
    setConfirmRestoreId(null);
    if (res.ok) {
      setFeedback({
        type: 'ok',
        text: 'Versão oficial restaurada com sucesso e registada no histórico.',
      });
      if (fbUser?.emailVerified) {
        setTimeout(() => {
          refreshCloud();
        }, 600);
      }
    } else {
      setFeedback({ type: 'err', text: res.error || 'Falha ao restaurar cópia.' });
    }
  };

  const cloudSyncedCount = visibleClubs.filter((c) => c.officialSyncedToCloud).length;
  const blockedCount = mergedHistory.filter((h) => h.operationType === 'bloqueio_sobrescrita').length;

  return (
    <div className="space-y-4">
      {/* Protection Policy Banner */}
      <div className="bg-[#022C16] text-white rounded-[3px] p-4 flex flex-wrap items-center justify-between gap-4 border border-emerald-900">
        <div className="space-y-1 max-w-2xl">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />
            <h2 className="font-display font-bold text-base">
              Proteção Permanente de Logótipos e Dados Oficiais
            </h2>
          </div>
          <p className="text-xs text-emerald-100/90 leading-relaxed">
            Os logótipos, emblemas, imagens e dados institucionais guardados por utilizadores autorizados
            nunca são substituídos automaticamente por atualizações, importações ou sincronizações.
            Cada alteração cria uma nova versão e uma cópia de segurança recuperável.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {fbUser?.emailVerified ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-emerald-900/80 border border-emerald-600/60 text-xs font-semibold text-emerald-100">
              <Cloud className="w-3.5 h-3.5 text-emerald-300" />
              <span>Nuvem ativa ({fbUser.email})</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-white text-[#022C16] text-xs font-bold hover:bg-emerald-50 cursor-pointer"
            >
              <CloudOff className="w-3.5 h-3.5 text-amber-600" />
              Ativar persistência na nuvem (Google)
            </button>
          )}
          <button
            type="button"
            onClick={exportOfficialClubsBackup}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar Backup JSON
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-2.5 rounded-[3px] border text-xs font-medium ${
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

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-3">
          <p className="text-[11px] text-[#5A6270] font-semibold">Clubes protegidos</p>
          <p className="font-display font-extrabold text-xl text-[#111318] tabular-nums mt-0.5">
            {visibleClubs.length}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-3">
          <p className="text-[11px] text-[#5A6270] font-semibold">Sincronizados na nuvem</p>
          <p className="font-display font-extrabold text-xl text-emerald-700 tabular-nums mt-0.5">
            {cloudSyncedCount}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-3">
          <p className="text-[11px] text-[#5A6270] font-semibold">Cópias de segurança</p>
          <p className="font-display font-extrabold text-xl text-[#111318] tabular-nums mt-0.5">
            {mergedBackups.length}
          </p>
        </div>
        <div className="bg-white border border-[#E4E6EB] rounded-[3px] p-3">
          <p className="text-[11px] text-[#5A6270] font-semibold">Sobrescritas bloqueadas</p>
          <p className="font-display font-extrabold text-xl text-amber-700 tabular-nums mt-0.5">
            {blockedCount}
          </p>
        </div>
      </div>

      {/* Sub-tabs & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['overview', 'Estado por Clube', Lock],
              ['history', `Histórico (${mergedHistory.length})`, History],
              ['backups', `Cópias & Restauro (${mergedBackups.length})`, Archive],
            ] as const
          ).map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-bold cursor-pointer border transition-colors ${
                subTab === id
                  ? 'bg-[#111318] text-white border-[#111318]'
                  : 'bg-white text-[#334155] border-[#CBD5E1] hover:bg-[#F8FAFC]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          {!isClubScoped && (
            <select
              value={selectedClubFilter}
              onChange={(e) => setSelectedClubFilter(e.target.value)}
              className="border border-[#CBD5E1] bg-white rounded px-2.5 py-1.5 text-xs"
            >
              <option value="all">Todos os clubes</option>
              {visibleClubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {fbUser?.emailVerified && (
            <button
              type="button"
              onClick={refreshCloud}
              disabled={loadingCloud}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#CBD5E1] bg-white text-xs font-semibold hover:bg-[#F8FAFC] cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
              Atualizar
            </button>
          )}
        </div>
      </div>

      {/* Overview Table */}
      {subTab === 'overview' && (
        <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#F8F9FA] text-[#5A6270] border-b border-[#E4E6EB]">
                <th className="py-2.5 px-3 text-left">Clube</th>
                <th className="py-2.5 px-2 text-left">Proteção & Versão</th>
                <th className="py-2.5 px-2 text-left">Armazenamento</th>
                <th className="py-2.5 px-2 text-left">Última atualização autorizada</th>
                <th className="py-2.5 px-3 text-right">Cópia manual</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F3F5]">
              {visibleClubs
                .filter((c) => selectedClubFilter === 'all' || c.id === selectedClubFilter)
                .map((c) => (
                  <tr key={c.id} className="hover:bg-[#F8F9FA]">
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2.5">
                        <ClubCrest
                          clubId={c.id}
                          logoUrl={c.logoUrl}
                          shortName={c.shortName}
                          primaryColor={c.primaryColor}
                          secondaryColor={c.secondaryColor}
                          shieldStyle={c.shieldStyle}
                          size={32}
                        />
                        <div>
                          <p className="font-semibold text-[#111318]">{c.name}</p>
                          <p className="text-[11px] text-[#5A6270]">{c.province}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-emerald-50 border-emerald-200 text-emerald-800 text-[11px] font-bold">
                        <Lock className="w-3 h-3" />
                        Protegido · v{c.officialVersion || 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-2">
                      {c.officialSyncedToCloud ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-[11px]">
                          <Cloud className="w-3.5 h-3.5" /> Nuvem permanente
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#5A6270] font-medium text-[11px]">
                          <Archive className="w-3.5 h-3.5" /> Local protegido
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 text-[#475569]">
                      {c.officialUpdatedBy ? (
                        <div>
                          <p className="font-medium text-[#111318]">
                            {c.officialUpdatedBy} ({c.officialUpdatedByRole || 'Admin'})
                          </p>
                          <p className="text-[10px] text-[#64748B]">
                            {formatDateTimePt(c.officialUpdatedAt)}
                          </p>
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#94A3B8]">Registo oficial base preservado</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleManualBackup(c.id, c.name)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[11px] font-semibold cursor-pointer"
                      >
                        <Archive className="w-3 h-3 text-emerald-700" />
                        Criar cópia
                      </button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Immutable History */}
      {subTab === 'history' && (
        <div className="border border-[#E4E6EB] rounded-[3px] bg-white divide-y divide-[#F1F3F5]">
          {mergedHistory.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5A6270]">
              Ainda não existem registos no histórico de alterações oficiais.
            </div>
          ) : (
            mergedHistory.map((h) => (
              <div key={h.id} className="p-3.5 text-xs flex flex-wrap items-start justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${OP_BADGE_CLASSES[h.operationType]}`}>
                      {OP_LABELS[h.operationType]}
                    </span>
                    <span className="font-bold text-[#111318]">{h.clubName}</span>
                    <span className="font-mono text-[10px] text-[#64748B]">v{h.version}</span>
                    {h.syncedToCloud && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 font-semibold">
                        <Cloud className="w-3 h-3" /> Nuvem
                      </span>
                    )}
                  </div>
                  <p className="text-[#334155]">{h.summary}</p>
                  {h.reason && (
                    <p className="text-[11px] text-[#64748B]">Motivo: {h.reason}</p>
                  )}
                  <p className="text-[10px] text-[#64748B]">
                    Por <strong className="text-[#334155]">{h.actorName}</strong> ({h.actorRole}) ·{' '}
                    {formatDateTimePt(h.at)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Immutable Backups & Restore */}
      {subTab === 'backups' && (
        <div className="border border-[#E4E6EB] rounded-[3px] bg-white divide-y divide-[#F1F3F5]">
          {mergedBackups.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#5A6270]">
              Ainda não existem cópias de segurança registadas. Cada atualização oficial ou botão &ldquo;Criar cópia&rdquo; gera uma versão recuperável.
            </div>
          ) : (
            mergedBackups.map((b) => (
              <div key={b.id} className="p-3.5 text-xs flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <ClubCrest
                    clubId={b.clubId}
                    logoUrl={b.snapshot.logoUrl}
                    shortName={b.snapshot.shortName || 'CLB'}
                    primaryColor={b.snapshot.primaryColor || '#047857'}
                    secondaryColor={b.snapshot.secondaryColor || '#FFFFFF'}
                    shieldStyle={b.snapshot.shieldStyle}
                    size={36}
                  />
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-[#111318]">{b.clubName}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#F1F5F9] text-[#334155] font-mono text-[10px] font-bold">
                        v{b.version}
                      </span>
                      {b.syncedToCloud && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-700 font-semibold">
                          <Cloud className="w-3 h-3" /> Nuvem
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-[#475569] truncate">{b.backupReason}</p>
                    <p className="text-[10px] text-[#64748B]">
                      {b.createdByName} ({b.createdByRole}) · {formatDateTimePt(b.at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {confirmRestoreId === b.id ? (
                    <>
                      <span className="text-[11px] font-semibold text-amber-800">Restaurar v{b.version}?</span>
                      <button
                        type="button"
                        onClick={() => handleRestore(b.id)}
                        className="px-2.5 py-1 rounded bg-amber-600 text-white text-[11px] font-bold cursor-pointer hover:bg-amber-700"
                      >
                        Confirmar
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreId(null)}
                        className="px-2 py-1 rounded border border-[#CBD5E1] bg-white text-[11px] cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRestoreId(b.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 text-[11px] font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Restaurar versão
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
