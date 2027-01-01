import {
  Club,
  FifaConnectClubRecord,
  FifaConnectPlayerRecord,
  Player,
  PlayerRegistrationSource,
} from '../types';

export function normalizeEntityName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolvePlayerInternalId(player: Pick<Player, 'id' | 'internalId'>): string {
  if (player.internalId && player.internalId.trim()) return player.internalId.trim();
  const clean = player.id.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
  return `MOC-PL-${clean || 'REG'}`;
}

export function resolveClubInternalId(club: Pick<Club, 'id' | 'internalId'>): string {
  if (club.internalId && club.internalId.trim()) return club.internalId.trim();
  const clean = club.id.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase();
  return `MOC-CLB-${clean || 'REG'}`;
}

export function inferPlayerRegistrationSource(
  player: Player,
  club?: Club
): PlayerRegistrationSource {
  if (player.registrationSource) return player.registrationSource;
  if (player.fifaId) return 'fifa_connect';
  if (player.leagueScope === 'escolar' || club?.isSchoolTeam || player.schoolId) {
    return 'formacao';
  }
  if (
    player.leagueScope === 'provincial' ||
    player.leagueScope === 'distrital' ||
    club?.leagueScope === 'provincial' ||
    club?.leagueScope === 'distrital'
  ) {
    return 'provincial_distrital';
  }
  if (club?.entityId === 'ent-fmf') return 'fmf';
  return 'clube';
}

export function getRegistrationSourceLabel(source: PlayerRegistrationSource): string {
  switch (source) {
    case 'fifa_connect':
      return 'FIFA Connect';
    case 'fmf':
      return 'Federação Moçambicana de Futebol (FMF)';
    case 'clube':
      return 'Administrador do Clube';
    case 'provincial_distrital':
      return 'Ligas Provinciais / Distritais';
    case 'formacao':
      return 'Equipas de Formação / Escolas';
    default:
      return 'Registo Interno MOÇAMBOLA';
  }
}

export function getRegistrationSourceBadgeClass(source: PlayerRegistrationSource): string {
  switch (source) {
    case 'fifa_connect':
      return 'bg-sky-700 text-white';
    case 'fmf':
      return 'bg-[#0B6633] text-white';
    case 'clube':
      return 'bg-[#111318] text-white';
    case 'provincial_distrital':
      return 'bg-amber-600 text-white';
    case 'formacao':
      return 'bg-[#7C3AED] text-white';
    default:
      return 'bg-slate-600 text-white';
  }
}

export interface DedupeMatchResult {
  matchedInternalPlayer?: Player;
  matchedFifaDoc?: FifaConnectPlayerRecord;
  reason?: 'fifa_id_exact' | 'name_and_birthdate' | 'name_and_club';
}

export function findDuplicatePlayerCandidate(
  candidate: {
    fifaId?: string;
    fullName: string;
    birthDate?: string;
    clubInternalId?: string;
    excludePlayerId?: string;
  },
  internalPlayers: Player[],
  fifaPlayers: FifaConnectPlayerRecord[]
): DedupeMatchResult {
  const cleanFifaId = (candidate.fifaId || '').trim().toUpperCase();
  const normName = normalizeEntityName(candidate.fullName);
  const cleanDob = (candidate.birthDate || '').trim();

  // 1. Exact FIFA ID match across both Firestore and MOÇAMBOLA internal state
  if (cleanFifaId) {
    const fMatch = fifaPlayers.find(
      (fp) => fp.id !== candidate.excludePlayerId && (fp.fifaId || '').trim().toUpperCase() === cleanFifaId
    );
    const pMatch = internalPlayers.find(
      (ip) => ip.id !== candidate.excludePlayerId && (ip.fifaId || '').trim().toUpperCase() === cleanFifaId
    );
    if (fMatch || pMatch) {
      return {
        matchedFifaDoc: fMatch,
        matchedInternalPlayer: pMatch,
        reason: 'fifa_id_exact',
      };
    }
  }

  // 2. Normalized full name + birth date match
  if (normName && cleanDob) {
    const fMatch = fifaPlayers.find(
      (fp) =>
        fp.id !== candidate.excludePlayerId &&
        fp.normalizedName === normName &&
        (fp.birthDate || '').trim() === cleanDob
    );
    const pMatch = internalPlayers.find(
      (ip) =>
        ip.id !== candidate.excludePlayerId &&
        normalizeEntityName(ip.name) === normName &&
        (ip.birthDate || '').trim() === cleanDob
    );
    if (fMatch || pMatch) {
      return {
        matchedFifaDoc: fMatch,
        matchedInternalPlayer: pMatch,
        reason: 'name_and_birthdate',
      };
    }
  }

  // 3. Normalized full name + club match
  if (normName && candidate.clubInternalId) {
    const fMatch = fifaPlayers.find(
      (fp) =>
        fp.id !== candidate.excludePlayerId &&
        fp.normalizedName === normName &&
        fp.clubInternalId === candidate.clubInternalId
    );
    const pMatch = internalPlayers.find(
      (ip) =>
        ip.id !== candidate.excludePlayerId &&
        normalizeEntityName(ip.name) === normName &&
        ip.clubId === candidate.clubInternalId
    );
    if (fMatch || pMatch) {
      return {
        matchedFifaDoc: fMatch,
        matchedInternalPlayer: pMatch,
        reason: 'name_and_club',
      };
    }
  }

  return {};
}

export function findDuplicateClubCandidate(
  candidate: { fifaClubId?: string; name: string },
  internalClubs: Club[],
  fifaClubs: FifaConnectClubRecord[]
): { matchedInternalClub?: Club; matchedFifaClub?: FifaConnectClubRecord } {
  const cleanFifaClubId = (candidate.fifaClubId || '').trim().toUpperCase();
  const normName = normalizeEntityName(candidate.name);

  if (cleanFifaClubId) {
    const fc = fifaClubs.find(
      (c) => (c.fifaClubId || '').trim().toUpperCase() === cleanFifaClubId
    );
    const ic = internalClubs.find(
      (c) => (c.fifaClubId || '').trim().toUpperCase() === cleanFifaClubId
    );
    if (fc || ic) return { matchedFifaClub: fc, matchedInternalClub: ic };
  }

  if (normName) {
    const fc = fifaClubs.find((c) => normalizeEntityName(c.name) === normName);
    const ic = internalClubs.find((c) => normalizeEntityName(c.name) === normName);
    if (fc || ic) return { matchedFifaClub: fc, matchedInternalClub: ic };
  }

  return {};
}
