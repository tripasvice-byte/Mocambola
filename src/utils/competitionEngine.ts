import {
  Club,
  ClubDivisionEnrollment,
  Competition,
  CompetitionCategory,
  CompetitionStatus,
  DivisionCorrectionRecord,
  DivisionTier,
  LeagueLevel,
  LeagueMovementProposal,
  LeagueVisibilityStatus,
  MocambolaState,
  Player,
} from '../types';
import { computeGroupedStandings, computeStandings } from './football';

export const DIVISION_MISMATCH_ERROR =
  'Erro: As equipas seleccionadas não pertencem à mesma divisão e competição nesta época desportiva.';

export const OFFICIAL_FIRST_DIVISION_CLUB_IDS: readonly string[] = [
  'abb',
  'cds',
  'cfb',
  'uds',
  'cfn',
  'cfl',
  'cfm',
  'cfna',
  'adv',
  'bdp',
  'adp',
  'ldm',
  'txp',
  'ael',
];

export function resolveDivisionId(
  comp: Pick<Competition, 'divisionTier' | 'category'>
): DivisionTier {
  if (comp.divisionTier) return comp.divisionTier;
  switch (comp.category) {
    case 'nacional':
      return 'i_divisao';
    case 'ii_divisao':
    case 'regional':
      return 'ii_divisao';
    case 'provincial':
      return 'provincial';
    case 'distrital':
      return 'distrital';
    case 'taca':
      return 'taca';
    default:
      return 'especial';
  }
}

export function isInterdivisionalCompetition(
  comp: Pick<Competition, 'category' | 'divisionTier'>
): boolean {
  return (
    comp.category === 'taca' ||
    comp.category === 'particular' ||
    comp.category === 'africano' ||
    comp.divisionTier === 'taca' ||
    comp.divisionTier === 'especial'
  );
}

export function buildEnrollmentId(
  clubId: string,
  competitionId: string,
  divisionId: DivisionTier,
  season: string
): string {
  const s = (season || '').replace(/[^a-zA-Z0-9]+/g, '-').toLowerCase();
  return `enr-${competitionId}-${divisionId}-${s}-${clubId}`;
}

export function buildEnrollmentsFromCompetitions(
  competitions: Competition[],
  existingEnrollments: ClubDivisionEnrollment[] = []
): ClubDivisionEnrollment[] {
  const existingMap = new Map<string, ClubDivisionEnrollment>();
  for (const enr of existingEnrollments) {
    const key = `${enr.clubId}|${enr.competitionId}|${enr.divisionId}|${enr.season.trim().toLowerCase()}`;
    existingMap.set(key, enr);
  }

  const nextList: ClubDivisionEnrollment[] = [];
  const emittedKeys = new Set<string>();

  for (const comp of competitions) {
    const divisionId = resolveDivisionId(comp);
    const groupByClub = new Map<string, string>();
    if (comp.groups) {
      for (const grp of comp.groups) {
        for (const cid of grp.clubIds) {
          groupByClub.set(cid, grp.name);
        }
      }
    }
    const uniqueClubIds = Array.from(new Set(comp.clubIds));
    for (const clubId of uniqueClubIds) {
      const key = `${clubId}|${comp.id}|${divisionId}|${comp.season.trim().toLowerCase()}`;
      if (emittedKeys.has(key)) continue;
      emittedKeys.add(key);

      const prev = existingMap.get(key);
      const defaultStatus: ClubDivisionEnrollment['status'] =
        comp.archived || comp.status === 'arquivada' || comp.status === 'concluida'
          ? 'historico'
          : 'ativo';
      nextList.push({
        id: prev?.id || buildEnrollmentId(clubId, comp.id, divisionId, comp.season),
        clubId,
        competitionId: comp.id,
        divisionId,
        season: comp.season,
        status:
          prev?.status === 'promovido' || prev?.status === 'despromovido'
            ? prev.status
            : defaultStatus,
        groupName: groupByClub.get(clubId) || prev?.groupName,
        previousDivisionId: prev?.previousDivisionId,
        previousCompetitionId: prev?.previousCompetitionId,
        validatedBy: prev?.validatedBy,
        validatedAt: prev?.validatedAt,
        note: prev?.note,
      });
    }
  }

  // Preserve historical records from previous seasons/competitions even if competition is no longer active
  for (const prev of existingEnrollments) {
    const key = `${prev.clubId}|${prev.competitionId}|${prev.divisionId}|${prev.season.trim().toLowerCase()}`;
    if (
      !emittedKeys.has(key) &&
      (prev.status === 'historico' || prev.status === 'promovido' || prev.status === 'despromovido')
    ) {
      emittedKeys.add(key);
      nextList.push(prev);
    }
  }

  return nextList;
}

export function validateMatchDivisionEligibility(params: {
  competition?: Pick<
    Competition,
    'id' | 'name' | 'category' | 'divisionTier' | 'season' | 'clubIds' | 'groups' | 'archived' | 'status'
  >;
  homeClubId: string;
  awayClubId: string;
  enrollments?: ClubDivisionEnrollment[];
  season?: string;
}): { allowed: boolean; error?: string } {
  const { competition, homeClubId, awayClubId, enrollments, season } = params;
  if (!competition) {
    return { allowed: false, error: DIVISION_MISMATCH_ERROR };
  }
  if (!homeClubId || !awayClubId || homeClubId === awayClubId) {
    return { allowed: false, error: DIVISION_MISMATCH_ERROR };
  }

  // Interdivisional competitions (cups, friendlies, African interclub) follow their own rules.
  if (isInterdivisionalCompetition(competition)) {
    return { allowed: true };
  }

  const targetDivision = resolveDivisionId(competition);
  const targetSeason = season || competition.season;
  const enrolledClubSet = new Set(competition.clubIds);

  // First check canonical competition roster membership
  if (!enrolledClubSet.has(homeClubId) || !enrolledClubSet.has(awayClubId)) {
    return { allowed: false, error: DIVISION_MISMATCH_ERROR };
  }

  // Also check structured clubEnrollments table when populated for this competition/season
  if (Array.isArray(enrollments) && enrollments.length > 0) {
    const compEnrollments = enrollments.filter(
      (e) =>
        e.competitionId === competition.id &&
        e.divisionId === targetDivision &&
        sameSeason(e.season, targetSeason) &&
        (e.status === 'ativo' || competition.archived || competition.status === 'arquivada' || e.status === 'historico')
    );
    if (compEnrollments.length > 0) {
      const enrSet = new Set(compEnrollments.map((e) => e.clubId));
      if (!enrSet.has(homeClubId) || !enrSet.has(awayClubId)) {
        return { allowed: false, error: DIVISION_MISMATCH_ERROR };
      }
    }
  }

  return { allowed: true };
}

/**
 * Idempotently audits and repairs division separation between 1.ª Divisão (i_divisao)
 * and 2.ª Divisão (ii_divisao) in persisted or seeded state:
 * - Removes non-official/duplicate clubs from 1.ª Divisão
 * - Removes any 1.ª Divisão club overlapping with 2.ª Divisão (both clubIds and groups)
 * - Removes unplayed cross-division championship matches
 * - Preserves legitimate finished historical results while logging them for audit
 * - Rebuilds structured clubEnrollments binding (clubId, competitionId, divisionId, season)
 */
export function auditAndRepairDivisionIntegrity(state: MocambolaState): {
  state: MocambolaState;
  corrections: DivisionCorrectionRecord[];
} {
  const corrections: DivisionCorrectionRecord[] = [];
  const existingLog = state.divisionCorrectionLog || [];
  const alreadyFlaggedMatches = new Set(
    existingLog
      .filter((r) => r.type === 'match_flagged_historical_cross_division' && r.matchId)
      .map((r) => r.matchId as string)
  );
  const nowIso = new Date().toISOString();
  const clubIdsInDb = new Set(state.clubs.map((c) => c.id));
  const officialFirstDivSet = new Set(OFFICIAL_FIRST_DIVISION_CLUB_IDS);

  const nextCompetitions: Competition[] = state.competitions.map((comp) => {
    if (comp.archived || comp.status === 'arquivada') return comp;

    // 1. Canonical 1.ª Divisão (Moçambola): enforce official 14 clubs only, no duplicates
    if (comp.id === 'comp-mocambola-2026') {
      const prevIds = comp.clubIds;
      const cleaned = Array.from(
        new Set(prevIds.filter((id) => clubIdsInDb.has(id) && officialFirstDivSet.has(id)))
      );
      for (const officialId of OFFICIAL_FIRST_DIVISION_CLUB_IDS) {
        if (clubIdsInDb.has(officialId) && !cleaned.includes(officialId)) {
          cleaned.push(officialId);
        }
      }
      const removed = prevIds.filter((id) => !cleaned.includes(id));
      for (const remId of removed) {
        corrections.push({
          id: `divfix-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: nowIso,
          type: 'club_removed_wrong_division',
          description: `Clube "${remId}" removido da 1.ª Divisão (${comp.name}) por não integrar o quadro oficial da época ${comp.season}.`,
          clubId: remId,
          competitionId: comp.id,
          fromDivisionId: 'i_divisao',
          toDivisionId: 'ii_divisao',
          season: comp.season,
        });
      }
      return {
        ...comp,
        divisionTier: 'i_divisao',
        clubIds: cleaned,
      };
    }

    return comp;
  });

  // Map active 1.ª Divisão club IDs per (season + sport + gender)
  const makeScopeKey = (comp: Pick<Competition, 'season' | 'sport' | 'gender'>) =>
    `${comp.season.trim().toLowerCase()}|${comp.sport || 'futebol'}|${comp.gender || 'Masculino'}`;

  const firstDivClubsByScope = new Map<string, Set<string>>();
  for (const comp of nextCompetitions) {
    if (comp.archived || comp.status === 'arquivada') continue;
    const divId = resolveDivisionId(comp);
    if (divId === 'i_divisao' && (comp.category === 'nacional' || comp.category === 'feminino')) {
      const sk = makeScopeKey(comp);
      const set = firstDivClubsByScope.get(sk) || new Set<string>();
      for (const cid of comp.clubIds) set.add(cid);
      firstDivClubsByScope.set(sk, set);
    }
  }

  // 2. Enforce strict separation on 2.ª Divisão (ii_divisao) in the same season, sport, and gender
  const repairedCompetitions: Competition[] = nextCompetitions.map((comp) => {
    if (comp.archived || comp.status === 'arquivada') return comp;
    const divId = resolveDivisionId(comp);
    if (divId !== 'ii_divisao') return comp;

    const sk = makeScopeKey(comp);
    const firstDivSet = firstDivClubsByScope.get(sk) || new Set<string>();
    const prevClubIds = comp.clubIds;
    const cleanedClubIds = Array.from(
      new Set(prevClubIds.filter((cid) => clubIdsInDb.has(cid) && !firstDivSet.has(cid)))
    );
    for (const cid of prevClubIds) {
      if (firstDivSet.has(cid)) {
        corrections.push({
          id: `divfix-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: nowIso,
          type: 'club_overlap_resolved',
          description: `Clube "${cid}" removido da 2.ª Divisão (${comp.name}) porque está inscrito na 1.ª Divisão na época ${comp.season}.`,
          clubId: cid,
          competitionId: comp.id,
          fromDivisionId: 'ii_divisao',
          toDivisionId: 'i_divisao',
          season: comp.season,
        });
      }
    }

    let cleanedGroups = comp.groups;
    if (comp.groups && comp.groups.length > 0) {
      const validSet = new Set(cleanedClubIds);
      const seenInGroups = new Set<string>();
      cleanedGroups = comp.groups.map((grp) => {
        const nextGrpIds = grp.clubIds.filter((cid) => {
          if (firstDivSet.has(cid)) {
            corrections.push({
              id: `divfix-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              timestamp: nowIso,
              type: 'group_overlap_resolved',
              description: `Clube "${cid}" removido do grupo "${grp.name}" (${comp.name}) por sobreposição com a 1.ª Divisão.`,
              clubId: cid,
              competitionId: comp.id,
              fromDivisionId: 'ii_divisao',
              toDivisionId: 'i_divisao',
              season: comp.season,
            });
            return false;
          }
          if (!validSet.has(cid) || seenInGroups.has(cid)) return false;
          seenInGroups.add(cid);
          return true;
        });
        return { ...grp, clubIds: nextGrpIds };
      });
    }

    return {
      ...comp,
      divisionTier: 'ii_divisao',
      clubIds: cleanedClubIds,
      groups: cleanedGroups,
    };
  });

  // 3. Audit championship matches for cross-division matchups
  const compMap = new Map(repairedCompetitions.map((c) => [c.id, c]));
  const nextMatches = state.matches.filter((m) => {
    const comp = compMap.get(m.competitionId);
    if (!comp || comp.archived || comp.status === 'arquivada') return true;
    if (isInterdivisionalCompetition(comp)) return true;

    const enrolledSet = new Set(comp.clubIds);
    const valid = enrolledSet.has(m.homeClubId) && enrolledSet.has(m.awayClubId);
    if (valid) return true;

    if (m.status === 'terminado') {
      // Never delete legitimate historical finished results — log once for administrative review
      if (!alreadyFlaggedMatches.has(m.id)) {
        corrections.push({
          id: `divfix-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: nowIso,
          type: 'match_flagged_historical_cross_division',
          description: `Resultado histórico preservado (${m.homeClubId} ${m.homeScore}-${m.awayScore} ${m.awayClubId}) em "${comp.name}", mas excluído do cálculo da classificação da divisão.`,
          matchId: m.id,
          competitionId: comp.id,
          fromDivisionId: resolveDivisionId(comp),
          season: comp.season,
        });
      }
      return true;
    }

    // Remove invalid unplayed/scheduled cross-division matches
    corrections.push({
      id: `divfix-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      timestamp: nowIso,
      type: 'match_removed_cross_division',
      description: `Jogo não realizado (${m.homeClubId} vs ${m.awayClubId}) removido de "${comp.name}" por envolver equipa fora da divisão/época (${comp.season}).`,
      matchId: m.id,
      competitionId: comp.id,
      fromDivisionId: resolveDivisionId(comp),
      season: comp.season,
    });
    return false;
  });

  // 4. Rebuild synchronized season-scoped clubEnrollments
  const nextEnrollments = buildEnrollmentsFromCompetitions(
    repairedCompetitions,
    state.clubEnrollments
  );

  const nextLog =
    corrections.length > 0
      ? [...corrections, ...existingLog].slice(0, 300)
      : existingLog;

  return {
    state: {
      ...state,
      competitions: repairedCompetitions,
      matches: nextMatches,
      clubEnrollments: nextEnrollments,
      divisionCorrectionLog: nextLog,
    },
    corrections,
  };
}

/**
 * Domestic main leagues where a team may only hold ONE active registration per season.
 * Exception: regional / ii_divisao qualifying competitions may accept clubs coming from provincial leagues.
 * Independent: africano, taca, particular, feminino, formacao, escolar (school teams isolated).
 */
export function isMainInternalLeague(category: CompetitionCategory): boolean {
  return (
    category === 'nacional' ||
    category === 'regional' ||
    category === 'ii_divisao' ||
    category === 'provincial' ||
    category === 'distrital' ||
    category === 'amador'
  );
}

export function isRegionalQualifyingCategory(category: CompetitionCategory): boolean {
  return category === 'regional' || category === 'ii_divisao';
}

export function isSchoolClub(club?: Club): boolean {
  if (!club) return false;
  return Boolean(club.isSchoolTeam || club.schoolId || club.entityId === 'ent-escolar');
}

export function isCompetitionArchivedOrLocked(comp?: Competition): boolean {
  if (!comp) return false;
  return Boolean(comp.archived || comp.status === 'arquivada');
}

export function getCompetitionStatusLabel(status: CompetitionStatus, archived?: boolean): string {
  if (archived || status === 'arquivada') return 'Arquivada';
  switch (status) {
    case 'ativa':
      return 'Activa';
    case 'planeada':
      return 'Planeada';
    case 'concluida':
      return 'Concluída';
    case 'em_desenvolvimento':
      return 'Em desenvolvimento';
    case 'desativada':
      return 'Desactivada';
    default:
      return status;
  }
}

export function getLeagueVisibilityStatus(
  level: LeagueLevel | 'africano',
  state: Pick<MocambolaState, 'leagueVisibility'>
): LeagueVisibilityStatus {
  return state.leagueVisibility?.[level] || 'ativa';
}

export function isLeagueLevelBlockedForPublic(
  level: LeagueLevel | 'africano',
  state: Pick<MocambolaState, 'leagueVisibility'>
): boolean {
  const s = getLeagueVisibilityStatus(level, state);
  return s === 'desativada' || s === 'em_desenvolvimento';
}

export function isCompetitionBlockedForPublic(
  comp: Competition | undefined,
  state?: Pick<MocambolaState, 'leagueVisibility'>
): boolean {
  if (!comp) return false;
  if (comp.status === 'desativada' || comp.status === 'em_desenvolvimento') return true;
  if (state?.leagueVisibility) {
    if (comp.category === 'africano') {
      if (isLeagueLevelBlockedForPublic('africano', state)) return true;
    } else if (comp.leagueScope && isLeagueLevelBlockedForPublic(comp.leagueScope, state)) {
      return true;
    } else if (
      (comp.category === 'nacional' || comp.category === 'ii_divisao' || comp.category === 'regional') &&
      isLeagueLevelBlockedForPublic('nacional', state)
    ) {
      return true;
    } else if (comp.category === 'provincial' && isLeagueLevelBlockedForPublic('provincial', state)) {
      return true;
    } else if (comp.category === 'distrital' && isLeagueLevelBlockedForPublic('distrital', state)) {
      return true;
    } else if (comp.category === 'escolar' && isLeagueLevelBlockedForPublic('escolar', state)) {
      return true;
    }
  }
  return false;
}

export function isClubBlockedForPublic(
  club: Club | undefined,
  state?: Pick<MocambolaState, 'leagueVisibility'>
): boolean {
  if (!club || !state) return false;
  if (isSchoolClub(club) || club.leagueScope === 'escolar') {
    return isLeagueLevelBlockedForPublic('escolar', state);
  }
  if (
    club.leagueScope === 'distrital' ||
    club.entityId?.startsWith('ent-adf-') ||
    club.id.startsWith('dist-')
  ) {
    return isLeagueLevelBlockedForPublic('distrital', state);
  }
  if (club.leagueScope === 'provincial') {
    return isLeagueLevelBlockedForPublic('provincial', state);
  }
  return false;
}

export function isPlayerBlockedForPublic(
  player: Player | undefined,
  clubs: Club[],
  state?: Pick<MocambolaState, 'leagueVisibility'>
): boolean {
  if (!player || !state) return false;
  if (player.leagueScope === 'escolar' || player.schoolId || player.id.startsWith('pl-sch-')) {
    if (isLeagueLevelBlockedForPublic('escolar', state)) return true;
  }
  if (player.leagueScope === 'distrital' || player.id.startsWith('pl-dist-')) {
    if (isLeagueLevelBlockedForPublic('distrital', state)) return true;
  }
  const club = clubs.find((c) => c.id === player.clubId);
  if (club && isClubBlockedForPublic(club, state)) {
    return true;
  }
  return false;
}

export interface TeamExclusivityResult {
  allowed: boolean;
  reason?: string;
  warning?: string;
  conflictingCompetition?: Competition;
}

/**
 * Normalizes season label for comparison (e.g., "2026" and "2026" match strictly).
 */
export function sameSeason(a?: string, b?: string): boolean {
  return (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();
}

/**
 * Checks whether `clubId` can be enrolled in `targetComp` under the MOÇAMBOLA
 * exclusive domestic participation rules for the same season.
 */
export function checkTeamExclusivity(params: {
  club: Club | undefined;
  clubId: string;
  targetComp: Pick<Competition, 'id' | 'name' | 'category' | 'divisionTier' | 'sport' | 'gender' | 'season' | 'province' | 'district' | 'archived' | 'status'>;
  allCompetitions: Competition[];
}): TeamExclusivityResult {
  const { club, clubId, targetComp, allCompetitions } = params;
  const clubLabel = club?.name || clubId;

  // 1. Archived competition rejects new registrations
  if (targetComp.archived || targetComp.status === 'arquivada') {
    return {
      allowed: false,
      reason: `A competição "${targetComp.name}" está arquivada e não aceita novas inscrições.`,
    };
  }

  // 2. Keep Jogos Escolares strictly separate from professional/amateur club competitions
  const schoolTeam = isSchoolClub(club);
  if (targetComp.category === 'escolar' && club && !schoolTeam) {
    return {
      allowed: false,
      reason: `Operação impedida: "${clubLabel}" é um clube federado e não pode ser inscrito nos Jogos Escolares.`,
    };
  }
  if (targetComp.category !== 'escolar' && schoolTeam) {
    return {
      allowed: false,
      reason: `Operação impedida: "${clubLabel}" é uma equipa escolar e apenas pode participar nos Jogos Escolares.`,
    };
  }

  // 3. African, Cup, Friendly, Women, Youth & School competitions are independent
  if (!isMainInternalLeague(targetComp.category)) {
    return { allowed: true };
  }

  const targetSport = targetComp.sport || 'futebol';
  const targetGender = targetComp.gender || 'Masculino';

  // 4. Find all OTHER active/planned main internal competitions in the SAME season, sport & gender where clubId is already enrolled
  const conflicts = allCompetitions.filter(
    (c) =>
      c.id !== targetComp.id &&
      !c.archived &&
      c.status !== 'arquivada' &&
      c.status !== 'concluida' &&
      sameSeason(c.season, targetComp.season) &&
      (c.sport || 'futebol') === targetSport &&
      (c.gender || 'Masculino') === targetGender &&
      isMainInternalLeague(c.category) &&
      c.clubIds.includes(clubId)
  );

  for (const conflict of conflicts) {
    const targetDiv = resolveDivisionId(targetComp);
    const conflictDiv = resolveDivisionId(conflict);

    // Explicit strict block: 1.ª Divisão (i_divisao) ↔ 2.ª Divisão (ii_divisao) never overlap in the same season
    if (
      (targetDiv === 'i_divisao' && conflictDiv === 'ii_divisao') ||
      (targetDiv === 'ii_divisao' && conflictDiv === 'i_divisao')
    ) {
      return {
        allowed: false,
        conflictingCompetition: conflict,
        reason: `Inscrição bloqueada: "${clubLabel}" já pertence a "${conflict.name}" na época ${targetComp.season}. Uma equipa não pode estar inscrita simultaneamente na 1.ª e na 2.ª Divisão.`,
      };
    }

    // Allowed exception: regional/II Divisão qualifying competition may admit teams coming from provincial leagues
    if (isRegionalQualifyingCategory(targetComp.category) && conflict.category === 'provincial') {
      return {
        allowed: true,
        warning: `Excepção regional: "${clubLabel}" compete no ${conflict.name}, mas é elegível para apuramento em "${targetComp.name}".`,
        conflictingCompetition: conflict,
      };
    }
    if (targetComp.category === 'provincial' && isRegionalQualifyingCategory(conflict.category)) {
      return {
        allowed: true,
        warning: `Excepção regional: "${clubLabel}" integra "${conflict.name}" (apuramento regional) e mantém vínculo provincial nesta época.`,
        conflictingCompetition: conflict,
      };
    }

    // Strict block: Moçambola ↔ Provincial ↔ Distrital (or duplicate league in same tier)
    return {
      allowed: false,
      conflictingCompetition: conflict,
      reason: `Inscrição incompatível: "${clubLabel}" já está inscrito em "${conflict.name}" na época ${targetComp.season}. Uma equipa não pode disputar simultaneamente duas competições principais internas na mesma época.`,
    };
  }

  return { allowed: true };
}

/**
 * Validates a whole clubIds draft list against exclusivity rules.
 * Only checks newly added clubs (or all clubs if previousIds is omitted).
 */
export function validateCompetitionRoster(params: {
  targetComp: Pick<Competition, 'id' | 'name' | 'category' | 'divisionTier' | 'sport' | 'gender' | 'season' | 'province' | 'district' | 'archived' | 'status'>;
  nextClubIds: string[];
  previousClubIds?: string[];
  allClubs: Club[];
  allCompetitions: Competition[];
}): { valid: boolean; errors: string[]; warnings: string[] } {
  const { targetComp, nextClubIds, previousClubIds = [], allClubs, allCompetitions } = params;
  const prevSet = new Set(previousClubIds);
  const clubMap = new Map(allClubs.map((c) => [c.id, c]));
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const cid of nextClubIds) {
    if (prevSet.has(cid)) continue;
    const res = checkTeamExclusivity({
      club: clubMap.get(cid),
      clubId: cid,
      targetComp,
      allCompetitions,
    });
    if (!res.allowed && res.reason) errors.push(res.reason);
    if (res.allowed && res.warning) warnings.push(res.warning);
  }

  return { valid: errors.length === 0, errors, warnings };
}

export function slugProvince(province: string): string {
  return province
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getProvincialEntityIdForProvince(
  province: string,
  state: Pick<MocambolaState, 'entities'>
): string {
  const found = state.entities.find(
    (e) =>
      e.level === 'provincial' &&
      e.province.toLowerCase().trim() === province.toLowerCase().trim()
  );
  return found?.id || `ent-apf-${slugProvince(province)}`;
}

export function findTargetProvincialCompetition(
  province: string,
  nextSeason: string,
  competitions: Competition[]
): { existing?: Competition; id: string; name: string; willBeCreated: boolean } {
  // Prefer an exact nextSeason provincial competition
  const exact = competitions.find(
    (c) =>
      c.category === 'provincial' &&
      !c.archived &&
      c.province.toLowerCase().trim() === province.toLowerCase().trim() &&
      sameSeason(c.season, nextSeason)
  );
  if (exact) {
    return { existing: exact, id: exact.id, name: exact.name, willBeCreated: false };
  }

  // Next, look for an existing non-archived provincial competition in that province
  const currentProv = competitions.find(
    (c) =>
      c.category === 'provincial' &&
      !c.archived &&
      c.province.toLowerCase().trim() === province.toLowerCase().trim()
  );
  if (currentProv) {
    return {
      existing: undefined,
      id: `comp-prov-${slugProvince(province)}-${nextSeason.replace(/[^0-9]/g, '') || 'next'}`,
      name: `Campeonato Provincial de ${province} ${nextSeason}`,
      willBeCreated: true,
    };
  }

  return {
    existing: undefined,
    id: `comp-prov-${slugProvince(province)}-${nextSeason.replace(/[^0-9]/g, '') || 'next'}`,
    name: `Campeonato Provincial de ${province} ${nextSeason}`,
    willBeCreated: true,
  };
}

export function findTargetDistrictCompetition(
  province: string,
  district: string | undefined,
  nextSeason: string,
  competitions: Competition[]
): { existing?: Competition; id: string; name: string; willBeCreated: boolean } {
  const distName = district || province;
  const exact = competitions.find(
    (c) =>
      c.category === 'distrital' &&
      !c.archived &&
      c.province.toLowerCase().trim() === province.toLowerCase().trim() &&
      (c.district || '').toLowerCase().trim() === distName.toLowerCase().trim() &&
      sameSeason(c.season, nextSeason)
  );
  if (exact) {
    return { existing: exact, id: exact.id, name: exact.name, willBeCreated: false };
  }
  return {
    existing: undefined,
    id: `comp-dist-${slugProvince(distName)}-${nextSeason.replace(/[^0-9]/g, '') || 'next'}`,
    name: `Campeonato Distrital de ${distName} ${nextSeason}`,
    willBeCreated: true,
  };
}

export interface MovementProposalSummary {
  closingSeason: string;
  nextSeason: string;
  mocambolaVacancies: number;
  regionalPromotionLimit: number;
  relegatedFromMocambolaCount: number;
  promotedToMocambolaCount: number;
  consistent: boolean;
  warnings: string[];
  proposals: LeagueMovementProposal[];
}

/**
 * Automatically analyses final/current standings and produces admin-validatable
 * promotion & relegation proposals for:
 * 1) Moçambola -> Provincial championship of each club's origin province
 * 2) Regional / II Divisão -> Moçambola (respecting configurable vacancies)
 * 3) District -> Provincial championship of the club's province
 * 4) Provincial -> District championship (when relegationSlots > 0)
 */
export function computeSeasonMovementProposals(
  state: MocambolaState,
  closingSeason: string,
  nextSeason: string,
  overridePromotionSlots?: number,
  overrideRelegationSlots?: number
): MovementProposalSummary {
  const clubMap = new Map(state.clubs.map((c) => [c.id, c]));
  const proposals: LeagueMovementProposal[] = [];
  const warnings: string[] = [];

  const seasonComps = state.competitions.filter(
    (c) => sameSeason(c.season, closingSeason) && !c.archived
  );
  const poolComps = seasonComps.length > 0 ? seasonComps : state.competitions.filter((c) => !c.archived);

  // 1) Moçambola relegation -> Provincial championship of club's origin province
  const mocambolaComp = poolComps.find((c) => c.category === 'nacional');
  const mocambolaRelSlots =
    typeof overrideRelegationSlots === 'number'
      ? Math.max(0, overrideRelegationSlots)
      : Math.max(0, mocambolaComp?.relegationSlots ?? 3);

  let relegatedFromMocambolaCount = 0;
  if (mocambolaComp && mocambolaComp.clubIds.length > 0 && mocambolaRelSlots > 0) {
    const standings = computeStandings(mocambolaComp, state.matches, state.clubs);
    const relegatedRows = standings.slice(-mocambolaRelSlots);
    relegatedFromMocambolaCount = relegatedRows.length;

    if (!mocambolaComp.homologated) {
      warnings.push(
        `A classificação de "${mocambolaComp.name}" ainda não está homologada oficialmente — confirme os resultados antes de executar a despromoção.`
      );
    }

    for (const row of relegatedRows) {
      const club = clubMap.get(row.clubId);
      const prov = club?.province && club.province !== 'Nacional' ? club.province : 'Maputo Cidade';
      const targetProv = findTargetProvincialCompetition(prov, nextSeason, state.competitions);
      const blockingReasons: string[] = [];
      if (!club) blockingReasons.push('Clube não encontrado na base de dados.');
      if (!mocambolaComp.homologated) {
        blockingReasons.push('Classificação do Moçambola ainda não homologada.');
      }

      proposals.push({
        id: `prop-rel-${mocambolaComp.id}-${row.clubId}-${nextSeason}`,
        type: 'despromocao',
        clubId: row.clubId,
        clubName: row.clubName,
        province: prov,
        district: club?.district,
        fromCompetitionId: mocambolaComp.id,
        fromCompetitionName: mocambolaComp.name,
        toCompetitionId: targetProv.id,
        toCompetitionName: targetProv.name,
        toCompetitionWillBeCreated: targetProv.willBeCreated,
        season: closingSeason,
        nextSeason,
        position: row.position,
        points: row.points,
        status: blockingReasons.length > 0 ? 'bloqueada' : 'pendente',
        blockingReasons,
        warnings: targetProv.willBeCreated
          ? [`Será criado automaticamente o campeonato "${targetProv.name}" para acolher a equipa.`]
          : undefined,
      });
    }
  }

  // 2) Regional / II Divisão promotion -> Moçambola (respecting vacancies)
  const regionalComps = poolComps.filter((c) => isRegionalQualifyingCategory(c.category));
  const regionalPromotionLimit =
    typeof overridePromotionSlots === 'number'
      ? Math.max(0, overridePromotionSlots)
      : Math.max(mocambolaRelSlots, regionalComps.reduce((sum, c) => sum + (c.promotionSlots || 0), 0));

  let promotedToMocambolaCount = 0;
  if (mocambolaComp && regionalComps.length > 0 && regionalPromotionLimit > 0) {
    const candidates: {
      comp: Competition;
      row: ReturnType<typeof computeStandings>[number];
      groupName?: string;
    }[] = [];

    for (const rc of regionalComps) {
      const grouped = computeGroupedStandings(rc, state.matches, state.clubs, 'geral');
      const perGroup = Math.max(1, rc.promotionSlots || 1);
      for (const g of grouped) {
        for (const r of g.rows.slice(0, perGroup)) {
          candidates.push({
            comp: rc,
            row: r,
            groupName: g.group.id === 'geral' ? undefined : g.group.name,
          });
        }
      }
    }

    candidates.sort((a, b) => b.row.points - a.row.points || b.row.goalDiff - a.row.goalDiff);
    const chosen = candidates.slice(0, regionalPromotionLimit);
    promotedToMocambolaCount = chosen.length;

    const targetMocName = `Moçambola ${nextSeason}`;
    const existingNextMoc = state.competitions.find(
      (c) => c.category === 'nacional' && sameSeason(c.season, nextSeason) && !c.archived
    );
    const targetMocId =
      existingNextMoc?.id || `comp-mocambola-${nextSeason.replace(/[^0-9]/g, '') || 'next'}`;

    for (const item of chosen) {
      const club = clubMap.get(item.row.clubId);
      const blockingReasons: string[] = [];
      if (!item.comp.homologated) {
        blockingReasons.push(`Classificação de "${item.comp.shortName}" ainda não homologada.`);
      }
      if (club?.licensingApproved === false) {
        blockingReasons.push('Licenciamento de clube pendente/não aprovado.');
      }
      if (club?.clubEligible === false) {
        blockingReasons.push('Clube sem elegibilidade regulamentar.');
      }
      const hasSevereSanction = state.discipline.some(
        (d) =>
          d.clubId === item.row.clubId &&
          d.competitionId === item.comp.id &&
          d.status !== 'concluido' &&
          d.matchesBanned >= 3
      );
      if (hasSevereSanction) {
        blockingReasons.push('Sanção disciplinar grave pendente.');
      }

      proposals.push({
        id: `prop-prom-${item.comp.id}-${item.row.clubId}-${nextSeason}`,
        type: 'promocao',
        clubId: item.row.clubId,
        clubName: item.row.clubName,
        province: club?.province || item.comp.province,
        district: club?.district,
        fromCompetitionId: item.comp.id,
        fromCompetitionName: item.groupName
          ? `${item.comp.name} (${item.groupName})`
          : item.comp.name,
        toCompetitionId: targetMocId,
        toCompetitionName: existingNextMoc?.name || targetMocName,
        toCompetitionWillBeCreated: !existingNextMoc,
        season: closingSeason,
        nextSeason,
        position: item.row.position,
        points: item.row.points,
        status: blockingReasons.length > 0 ? 'bloqueada' : 'pendente',
        blockingReasons,
      });
    }
  }

  // 3) District -> Provincial promotion proposals
  const districtComps = poolComps.filter(
    (c) => c.category === 'distrital' && (c.promotionSlots ?? 1) > 0
  );
  for (const dc of districtComps) {
    if (dc.clubIds.length === 0) continue;
    const rows = computeStandings(dc, state.matches, state.clubs).slice(0, dc.promotionSlots || 1);
    for (const row of rows) {
      const club = clubMap.get(row.clubId);
      const prov = club?.province && club.province !== 'Nacional' ? club.province : dc.province;
      const targetProv = findTargetProvincialCompetition(prov, nextSeason, state.competitions);
      const blockingReasons: string[] = [];
      if (!dc.homologated) {
        blockingReasons.push(`Classificação de "${dc.shortName}" ainda não homologada.`);
      }
      proposals.push({
        id: `prop-d2p-${dc.id}-${row.clubId}-${nextSeason}`,
        type: 'promocao',
        clubId: row.clubId,
        clubName: row.clubName,
        province: prov,
        district: club?.district || dc.district,
        fromCompetitionId: dc.id,
        fromCompetitionName: dc.name,
        toCompetitionId: targetProv.id,
        toCompetitionName: targetProv.name,
        toCompetitionWillBeCreated: targetProv.willBeCreated,
        season: closingSeason,
        nextSeason,
        position: row.position,
        points: row.points,
        status: blockingReasons.length > 0 ? 'bloqueada' : 'pendente',
        blockingReasons,
      });
    }
  }

  // 4) Provincial -> District relegation proposals (when regulation defines relegationSlots)
  const provComps = poolComps.filter(
    (c) => c.category === 'provincial' && (c.relegationSlots ?? 0) > 0
  );
  for (const pc of provComps) {
    if (pc.clubIds.length <= (pc.relegationSlots || 0)) continue;
    const rows = computeStandings(pc, state.matches, state.clubs).slice(-(pc.relegationSlots || 0));
    for (const row of rows) {
      const club = clubMap.get(row.clubId);
      const prov = club?.province && club.province !== 'Nacional' ? club.province : pc.province;
      const dist = club?.district || pc.district || prov;
      const targetDist = findTargetDistrictCompetition(prov, dist, nextSeason, state.competitions);
      const blockingReasons: string[] = [];
      if (!pc.homologated) {
        blockingReasons.push(`Classificação de "${pc.shortName}" ainda não homologada.`);
      }
      proposals.push({
        id: `prop-p2d-${pc.id}-${row.clubId}-${nextSeason}`,
        type: 'despromocao',
        clubId: row.clubId,
        clubName: row.clubName,
        province: prov,
        district: dist,
        fromCompetitionId: pc.id,
        fromCompetitionName: pc.name,
        toCompetitionId: targetDist.id,
        toCompetitionName: targetDist.name,
        toCompetitionWillBeCreated: targetDist.willBeCreated,
        season: closingSeason,
        nextSeason,
        position: row.position,
        points: row.points,
        status: blockingReasons.length > 0 ? 'bloqueada' : 'pendente',
        blockingReasons,
      });
    }
  }

  const consistent = relegatedFromMocambolaCount === promotedToMocambolaCount;
  if (!consistent && mocambolaComp) {
    warnings.push(
      `Desequilíbrio de vagas no Moçambola: ${relegatedFromMocambolaCount} equipa(s) proposta(s) para despromoção vs ${promotedToMocambolaCount} equipa(s) proposta(s) para promoção das competições regionais.`
    );
  }

  return {
    closingSeason,
    nextSeason,
    mocambolaVacancies: mocambolaRelSlots,
    regionalPromotionLimit,
    relegatedFromMocambolaCount,
    promotedToMocambolaCount,
    consistent,
    warnings,
    proposals,
  };
}
