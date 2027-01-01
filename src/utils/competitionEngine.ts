import {
  Club,
  Competition,
  CompetitionCategory,
  CompetitionStatus,
  LeagueLevel,
  LeagueMovementProposal,
  LeagueVisibilityStatus,
  MocambolaState,
  Player,
} from '../types';
import { computeGroupedStandings, computeStandings } from './football';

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
  targetComp: Pick<Competition, 'id' | 'name' | 'category' | 'season' | 'province' | 'district' | 'archived' | 'status'>;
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

  // 4. Find all OTHER active/planned main internal competitions in the SAME season where clubId is already enrolled
  const conflicts = allCompetitions.filter(
    (c) =>
      c.id !== targetComp.id &&
      !c.archived &&
      c.status !== 'arquivada' &&
      c.status !== 'concluida' &&
      sameSeason(c.season, targetComp.season) &&
      isMainInternalLeague(c.category) &&
      c.clubIds.includes(clubId)
  );

  for (const conflict of conflicts) {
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
  targetComp: Pick<Competition, 'id' | 'name' | 'category' | 'season' | 'province' | 'district' | 'archived' | 'status'>;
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
