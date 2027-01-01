import {
  Competition,
  CompetitionDisciplineRules,
  DisciplinaryAppealRecord,
  DisciplinarySanctionOrigin,
  DisciplinarySanctionStatus,
  Match,
  MatchEvent,
  MatchEventType,
  MocambolaState,
  Player,
} from '../types';
import { CURRENT_SEASON } from './football';

export type PitchDisciplineIndicator = 'disponivel' | 'advertido' | 'em_risco' | 'suspenso';

export interface ResolvedCardOccurrence {
  eventId: string;
  matchId: string;
  competitionId: string;
  competitionName: string;
  season: string;
  date: string;
  round: number;
  roundLabel?: string;
  minute: number;
  clubId: string;
  opponentClubId: string;
  playerId: string;
  playerName: string;
  rawType: MatchEventType;
  effectiveType: 'amarelo' | 'segundo_amarelo' | 'vermelho';
  reason?: string;
  recordedBy?: string;
  recordedAt?: string;
  annulled: boolean;
  annulledReason?: string;
}

export interface ComputedSanctionSummary {
  id: string;
  playerId: string;
  playerName: string;
  clubId: string;
  competitionId: string;
  competitionName: string;
  season: string;
  origin: DisciplinarySanctionOrigin;
  triggerMatchId?: string;
  triggerEventId?: string;
  triggerDate?: string;
  triggerRound?: number;
  triggerMinute?: number;
  reason: string;
  matchesBanned: number;
  matchesServed: number;
  matchesRemaining: number;
  status: DisciplinarySanctionStatus;
  blockingActive: boolean;
  requiresAdminValidation: boolean;
  validatedBy?: string;
  validatedAt?: string;
  validationNote?: string;
  appeal?: DisciplinaryAppealRecord;
  servedMatchIds: string[];
  isPersisted: boolean;
}

export interface CompetitionDisciplineBreakdown {
  competitionId: string;
  competitionName: string;
  season: string;
  yellowCards: number;
  secondYellowExpulsions: number;
  directRedCards: number;
  activeCycleYellows: number;
  yellowLimit: number;
}

export interface PlayerDisciplineSummary {
  playerId: string;
  playerName: string;
  clubId: string;
  competitionId: string;
  season: string;
  yellowCards: number;
  secondYellowExpulsions: number;
  directRedCards: number;
  totalYellowCardsAllComps: number;
  totalSecondYellowAllComps: number;
  totalDirectRedAllComps: number;
  activeCycleYellows: number;
  yellowLimit: number;
  disciplineStatus: PitchDisciplineIndicator;
  isSuspended: boolean;
  suspensionReason?: string;
  pendingGamesCount: number;
  blockingRuleActive: boolean;
  requiresValidationCount: number;
  suspensionsServed: ComputedSanctionSummary[];
  suspensionsPending: ComputedSanctionSummary[];
  allSanctions: ComputedSanctionSummary[];
  matchOccurrences: ResolvedCardOccurrence[];
  byCompetitionAndSeason: CompetitionDisciplineBreakdown[];
}

function normText(v?: string): string {
  return (v || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

export function getDefaultCompetitionDisciplineRules(
  comp?: Partial<Competition> | null
): CompetitionDisciplineRules {
  const competitionId = comp?.id || 'comp-default';
  const season = comp?.season || CURRENT_SEASON;
  return {
    id: `disc-rule-${competitionId}-${season}`,
    competitionId,
    season,
    yellowCardLimit: 3,
    yellowAccumulationBanMatches: 1,
    requireValidationForYellowBan: false,
    secondYellowBanMatches: 1,
    secondYellowCountsTowardYellowAccumulation: false,
    directRedDefaultMinBan: 1,
    requireValidationForDirectRed: true,
    carryoverBetweenCompetitions: false,
    carryoverBetweenSeasons: false,
    configured: false,
    automaticBlockingActive: false,
  };
}

export function getCompetitionDisciplineRules(
  state: Pick<MocambolaState, 'competitions' | 'competitionDisciplineRules'>,
  competitionId: string,
  season?: string
): CompetitionDisciplineRules {
  const comp = state.competitions.find((c) => c.id === competitionId);
  const resolvedSeason = season || comp?.season || CURRENT_SEASON;
  const saved = (state.competitionDisciplineRules || []).find(
    (r) => r.competitionId === competitionId && (!season || r.season === resolvedSeason)
  );
  if (saved) return saved;
  return getDefaultCompetitionDisciplineRules({
    id: competitionId,
    season: resolvedSeason,
  });
}

export function getClubPrimaryCompetition(
  state: Pick<MocambolaState, 'competitions'>,
  clubId: string
): Competition | undefined {
  const clubComps = state.competitions.filter((c) => c.clubIds.includes(clubId));
  return (
    clubComps.find((c) => c.category === 'nacional' && !c.archived) ||
    clubComps.find((c) => c.category === 'feminino' && !c.archived) ||
    clubComps.find((c) => c.category === 'provincial' && !c.archived) ||
    clubComps.find((c) => c.category === 'regional' && !c.archived) ||
    clubComps.find((c) => !c.archived) ||
    clubComps[0]
  );
}

export function resolveEventPlayerId(
  ev: MatchEvent,
  players: Player[]
): string | undefined {
  if (ev.playerId) return ev.playerId;
  const targetName = normText(ev.playerName);
  if (!targetName) return undefined;
  const sameClub = players.filter((p) => p.clubId === ev.clubId);
  const exact = sameClub.find(
    (p) => normText(p.name) === targetName || normText(p.sportingName) === targetName || normText(p.fullName) === targetName
  );
  if (exact) return exact.id;
  const partial = sameClub.find(
    (p) => normText(p.name).includes(targetName) || targetName.includes(normText(p.name))
  );
  return partial?.id;
}

function sortMatchesChronologically(matches: Match[]): Match[] {
  return [...matches].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.time.localeCompare(b.time) ||
      a.round - b.round ||
      a.id.localeCompare(b.id)
  );
}

/**
 * Resolves all card occurrences across all non-cancelled matches chronologically,
 * automatically identifying a 2nd yellow card in the same match without double-counting it as a direct red.
 */
export function resolveAllCardOccurrences(
  state: Pick<MocambolaState, 'matches' | 'competitions' | 'players'>
): ResolvedCardOccurrence[] {
  const compMap = new Map(state.competitions.map((c) => [c.id, c]));
  const sortedMatches = sortMatchesChronologically(
    state.matches.filter((m) => m.status !== 'cancelado')
  );

  const occurrences: ResolvedCardOccurrence[] = [];

  for (const m of sortedMatches) {
    const comp = compMap.get(m.competitionId);
    const orderedEvents = [...m.events].sort((a, b) => a.minute - b.minute);
    const yellowInMatchByPlayer = new Map<string, number>();

    for (const ev of orderedEvents) {
      if (ev.type !== 'amarelo' && ev.type !== 'segundo_amarelo' && ev.type !== 'vermelho') {
        continue;
      }
      const resolvedPlayerId = resolveEventPlayerId(ev, state.players);
      if (!resolvedPlayerId) continue;

      const opponentClubId = ev.clubId === m.homeClubId ? m.awayClubId : m.homeClubId;
      let effectiveType: 'amarelo' | 'segundo_amarelo' | 'vermelho' =
        ev.type === 'vermelho'
          ? 'vermelho'
          : ev.type === 'segundo_amarelo'
          ? 'segundo_amarelo'
          : 'amarelo';

      if (!ev.annulled) {
        if (effectiveType === 'amarelo') {
          const prevYellows = yellowInMatchByPlayer.get(resolvedPlayerId) || 0;
          if (prevYellows >= 1) {
            effectiveType = 'segundo_amarelo';
          }
          yellowInMatchByPlayer.set(resolvedPlayerId, prevYellows + 1);
        } else if (effectiveType === 'segundo_amarelo') {
          const prevYellows = yellowInMatchByPlayer.get(resolvedPlayerId) || 0;
          yellowInMatchByPlayer.set(resolvedPlayerId, Math.max(2, prevYellows + 1));
        }
      }

      occurrences.push({
        eventId: ev.id,
        matchId: m.id,
        competitionId: ev.competitionId || m.competitionId,
        competitionName: comp?.name || m.competitionId,
        season: ev.season || comp?.season || CURRENT_SEASON,
        date: m.date,
        round: m.round,
        roundLabel: m.roundLabel,
        minute: ev.minute,
        clubId: ev.clubId,
        opponentClubId,
        playerId: resolvedPlayerId,
        playerName: ev.playerName,
        rawType: ev.type,
        effectiveType,
        reason: ev.reason || ev.detail,
        recordedBy: ev.recordedBy,
        recordedAt: ev.recordedAt,
        annulled: Boolean(ev.annulled),
        annulledReason: ev.annulledReason,
      });
    }
  }

  return occurrences;
}

export function isPlayerExpelledInMatch(
  match: Match,
  player: Pick<Player, 'id' | 'name' | 'clubId' | 'sportingName' | 'fullName'>,
  allPlayers: Player[]
): { expelled: boolean; reason?: 'vermelho' | 'segundo_amarelo'; minute?: number } {
  const ordered = [...match.events].sort((a, b) => a.minute - b.minute);
  let yellows = 0;
  for (const ev of ordered) {
    if (ev.annulled) continue;
    const pid = resolveEventPlayerId(ev, allPlayers);
    const samePlayer =
      pid === player.id ||
      (!pid &&
        ev.clubId === player.clubId &&
        normText(ev.playerName) === normText(player.name));
    if (!samePlayer) continue;

    if (ev.type === 'vermelho') {
      return { expelled: true, reason: 'vermelho', minute: ev.minute };
    }
    if (ev.type === 'segundo_amarelo') {
      return { expelled: true, reason: 'segundo_amarelo', minute: ev.minute };
    }
    if (ev.type === 'amarelo') {
      yellows += 1;
      if (yellows >= 2) {
        return { expelled: true, reason: 'segundo_amarelo', minute: ev.minute };
      }
    }
  }
  return { expelled: false };
}

function getEligibleClubFinishedMatchesAfter(
  state: Pick<MocambolaState, 'matches' | 'competitions'>,
  clubId: string,
  triggerMatch: Match | undefined,
  triggerDate: string | undefined,
  sanctionCompetitionId: string,
  sanctionSeason: string,
  rule: CompetitionDisciplineRules,
  asOfMatch?: Match
): Match[] {
  const compMap = new Map(state.competitions.map((c) => [c.id, c]));
  return sortMatchesChronologically(state.matches).filter((m) => {
    if (m.status !== 'terminado') return false;
    if (m.homeClubId !== clubId && m.awayClubId !== clubId) return false;

    const comp = compMap.get(m.competitionId);
    const mSeason = comp?.season || sanctionSeason;

    if (!rule.carryoverBetweenSeasons && mSeason !== sanctionSeason) return false;
    if (!rule.carryoverBetweenCompetitions && m.competitionId !== sanctionCompetitionId) {
      return false;
    }

    if (triggerMatch) {
      if (m.id === triggerMatch.id) return false;
      const afterTrigger =
        m.date > triggerMatch.date ||
        (m.date === triggerMatch.date &&
          (m.time > triggerMatch.time || (m.time === triggerMatch.time && m.round > triggerMatch.round)));
      if (!afterTrigger) return false;
    } else if (triggerDate) {
      if (m.date <= triggerDate) return false;
    }

    if (asOfMatch) {
      const beforeAsOf =
        m.date < asOfMatch.date ||
        (m.date === asOfMatch.date &&
          (m.time < asOfMatch.time || (m.time === asOfMatch.time && m.round < asOfMatch.round)));
      if (!beforeAsOf) return false;
    }

    return true;
  });
}

function applyAppealToSanction(
  sanctionId: string,
  baseMatchesBanned: number,
  baseStatus: DisciplinarySanctionStatus,
  appeals: DisciplinaryAppealRecord[]
): { matchesBanned: number; status: DisciplinarySanctionStatus; appeal?: DisciplinaryAppealRecord } {
  const matching = appeals
    .filter((a) => a.sanctionId === sanctionId)
    .sort((a, b) => (b.decidedAt || b.submittedAt).localeCompare(a.decidedAt || a.submittedAt));
  const latest = matching[0];
  if (!latest) return { matchesBanned: baseMatchesBanned, status: baseStatus };
  if (latest.decision === 'anulada') {
    return { matchesBanned: 0, status: 'anulada', appeal: latest };
  }
  if (latest.decision === 'reduzida' && typeof latest.adjustedMatchesBanned === 'number') {
    return {
      matchesBanned: Math.max(0, latest.adjustedMatchesBanned),
      status: latest.adjustedMatchesBanned === 0 ? 'anulada' : baseStatus,
      appeal: latest,
    };
  }
  return { matchesBanned: baseMatchesBanned, status: baseStatus, appeal: latest };
}

export function computePlayerDisciplineSummary(
  state: MocambolaState,
  player: Player,
  options?: {
    competitionId?: string;
    season?: string;
    asOfMatch?: Match;
    allOccurrencesCache?: ResolvedCardOccurrence[];
  }
): PlayerDisciplineSummary {
  const primaryComp = getClubPrimaryCompetition(state, player.clubId);
  const targetCompId = options?.competitionId || primaryComp?.id || '';
  const targetComp = state.competitions.find((c) => c.id === targetCompId);
  const targetSeason = options?.season || targetComp?.season || primaryComp?.season || CURRENT_SEASON;
  const targetRule = getCompetitionDisciplineRules(state, targetCompId, targetSeason);

  const allOccurrences =
    options?.allOccurrencesCache || resolveAllCardOccurrences(state);
  const playerOccurrences = allOccurrences.filter((occ) => occ.playerId === player.id);

  // Filter occurrences strictly before asOfMatch if checking historical/matchday eligibility
  const effectiveOccurrences = options?.asOfMatch
    ? playerOccurrences.filter((occ) => {
        const am = options.asOfMatch!;
        if (occ.matchId === am.id) return false;
        return occ.date < am.date || (occ.date === am.date && occ.round < am.round);
      })
    : playerOccurrences;

  const activeOccs = effectiveOccurrences.filter((o) => !o.annulled);

  // Group stats separately by (competitionId, season)
  const breakdownMap = new Map<string, CompetitionDisciplineBreakdown>();
  for (const occ of activeOccs) {
    const key = `${occ.competitionId}::${occ.season}`;
    const compRule = getCompetitionDisciplineRules(state, occ.competitionId, occ.season);
    const entry = breakdownMap.get(key) || {
      competitionId: occ.competitionId,
      competitionName: occ.competitionName,
      season: occ.season,
      yellowCards: 0,
      secondYellowExpulsions: 0,
      directRedCards: 0,
      activeCycleYellows: 0,
      yellowLimit: compRule.yellowCardLimit,
    };

    if (occ.effectiveType === 'amarelo') {
      entry.yellowCards += 1;
    } else if (occ.effectiveType === 'segundo_amarelo') {
      entry.secondYellowExpulsions += 1;
      if (compRule.secondYellowCountsTowardYellowAccumulation) {
        entry.yellowCards += 1;
      }
    } else if (occ.effectiveType === 'vermelho') {
      entry.directRedCards += 1;
    }
    entry.activeCycleYellows =
      compRule.yellowCardLimit > 0 ? entry.yellowCards % compRule.yellowCardLimit : 0;
    breakdownMap.set(key, entry);
  }

  const byCompetitionAndSeason = Array.from(breakdownMap.values());
  const matchMap = new Map(state.matches.map((m) => [m.id, m]));
  const compMap = new Map(state.competitions.map((c) => [c.id, c]));
  const persistedSanctions = state.disciplinarySanctions || [];
  const appeals = state.disciplinaryAppeals || [];

  const computedSanctions: ComputedSanctionSummary[] = [];
  const consumedPersistedIds = new Set<string>();

  // 1) Derive sanctions from real match card occurrences grouped per (competitionId, season)
  // Respecting carryover rules only when configured
  const ruleGroups = new Map<string, ResolvedCardOccurrence[]>();
  for (const occ of activeOccs) {
    const key = `${occ.competitionId}::${occ.season}`;
    const list = ruleGroups.get(key) || [];
    list.push(occ);
    ruleGroups.set(key, list);
  }

  for (const [key, occs] of ruleGroups.entries()) {
    const [compId, season] = key.split('::');
    const rule = getCompetitionDisciplineRules(state, compId, season);
    const compName = compMap.get(compId)?.name || compId;
    let yellowCycleCounter = 0;

    for (const occ of occs) {
      const triggerMatch = matchMap.get(occ.matchId);
      const countsYellow =
        occ.effectiveType === 'amarelo' ||
        (occ.effectiveType === 'segundo_amarelo' &&
          rule.secondYellowCountsTowardYellowAccumulation);

      if (countsYellow) {
        yellowCycleCounter += 1;
        if (rule.yellowCardLimit > 0 && yellowCycleCounter >= rule.yellowCardLimit) {
          yellowCycleCounter = 0;
          const persisted = persistedSanctions.find(
            (s) =>
              s.origin === 'acumulacao_amarelos' &&
              s.playerId === player.id &&
              s.competitionId === compId &&
              s.season === season &&
              s.triggerEventId === occ.eventId
          );
          if (persisted) consumedPersistedIds.add(persisted.id);

          const sanctionId = persisted?.id || `san-acc-${compId}-${season}-${occ.eventId}`;
          const baseStatus: DisciplinarySanctionStatus = persisted
            ? persisted.status
            : rule.requireValidationForYellowBan
            ? 'pendente_validacao'
            : 'em_cumprimento';
          const baseBanned = persisted?.matchesBanned ?? rule.yellowAccumulationBanMatches;

          const appealed = applyAppealToSanction(sanctionId, baseBanned, baseStatus, appeals);
          const eligibleMatches = getEligibleClubFinishedMatchesAfter(
            state,
            player.clubId,
            triggerMatch,
            occ.date,
            compId,
            season,
            rule,
            options?.asOfMatch
          );

          const requiresValidation =
            appealed.status === 'pendente_validacao' && rule.requireValidationForYellowBan;
          const blockingActive =
            appealed.status !== 'anulada' &&
            (Boolean(persisted?.validatedAt) ||
              (rule.automaticBlockingActive && !requiresValidation));

          const servedCount =
            appealed.status === 'anulada'
              ? 0
              : Math.min(appealed.matchesBanned, eligibleMatches.length);
          const remainingCount =
            appealed.status === 'anulada'
              ? 0
              : Math.max(0, appealed.matchesBanned - servedCount);

          const resolvedStatus: DisciplinarySanctionStatus =
            appealed.status === 'anulada'
              ? 'anulada'
              : remainingCount === 0 && appealed.matchesBanned > 0
              ? 'cumprida'
              : requiresValidation
              ? 'pendente_validacao'
              : 'em_cumprimento';

          computedSanctions.push({
            id: sanctionId,
            playerId: player.id,
            playerName: player.name,
            clubId: player.clubId,
            competitionId: compId,
            competitionName: compName,
            season,
            origin: 'acumulacao_amarelos',
            triggerMatchId: occ.matchId,
            triggerEventId: occ.eventId,
            triggerDate: occ.date,
            triggerRound: occ.round,
            triggerMinute: occ.minute,
            reason:
              persisted?.reason ||
              `Acumulação de ${rule.yellowCardLimit} cartões amarelos (${compName} · ${season})`,
            matchesBanned: appealed.matchesBanned,
            matchesServed: servedCount,
            matchesRemaining: remainingCount,
            status: resolvedStatus,
            blockingActive: blockingActive && remainingCount > 0,
            requiresAdminValidation: requiresValidation,
            validatedBy: persisted?.validatedBy,
            validatedAt: persisted?.validatedAt,
            validationNote: persisted?.validationNote,
            appeal: appealed.appeal,
            servedMatchIds: eligibleMatches.slice(0, servedCount).map((m) => m.id),
            isPersisted: Boolean(persisted),
          });
        }
      }

      if (occ.effectiveType === 'segundo_amarelo') {
        const persisted = persistedSanctions.find(
          (s) =>
            s.origin === 'segundo_amarelo' &&
            s.playerId === player.id &&
            s.triggerEventId === occ.eventId
        );
        if (persisted) consumedPersistedIds.add(persisted.id);

        const sanctionId = persisted?.id || `san-2y-${compId}-${season}-${occ.eventId}`;
        const baseStatus: DisciplinarySanctionStatus = persisted?.status || 'em_cumprimento';
        const baseBanned = persisted?.matchesBanned ?? rule.secondYellowBanMatches;
        const appealed = applyAppealToSanction(sanctionId, baseBanned, baseStatus, appeals);
        const eligibleMatches = getEligibleClubFinishedMatchesAfter(
          state,
          player.clubId,
          triggerMatch,
          occ.date,
          compId,
          season,
          rule,
          options?.asOfMatch
        );

        const blockingActive =
          appealed.status !== 'anulada' &&
          (Boolean(persisted?.validatedAt) || rule.automaticBlockingActive);
        const servedCount =
          appealed.status === 'anulada'
            ? 0
            : Math.min(appealed.matchesBanned, eligibleMatches.length);
        const remainingCount =
          appealed.status === 'anulada'
            ? 0
            : Math.max(0, appealed.matchesBanned - servedCount);

        computedSanctions.push({
          id: sanctionId,
          playerId: player.id,
          playerName: player.name,
          clubId: player.clubId,
          competitionId: compId,
          competitionName: compName,
          season,
          origin: 'segundo_amarelo',
          triggerMatchId: occ.matchId,
          triggerEventId: occ.eventId,
          triggerDate: occ.date,
          triggerRound: occ.round,
          triggerMinute: occ.minute,
          reason:
            persisted?.reason ||
            `Expulsão por 2.º cartão amarelo (${occ.minute}')${occ.reason ? ` — ${occ.reason}` : ''}`,
          matchesBanned: appealed.matchesBanned,
          matchesServed: servedCount,
          matchesRemaining: remainingCount,
          status:
            appealed.status === 'anulada'
              ? 'anulada'
              : remainingCount === 0 && appealed.matchesBanned > 0
              ? 'cumprida'
              : 'em_cumprimento',
          blockingActive: blockingActive && remainingCount > 0,
          requiresAdminValidation: false,
          validatedBy: persisted?.validatedBy,
          validatedAt: persisted?.validatedAt,
          validationNote: persisted?.validationNote,
          appeal: appealed.appeal,
          servedMatchIds: eligibleMatches.slice(0, servedCount).map((m) => m.id),
          isPersisted: Boolean(persisted),
        });
      }

      if (occ.effectiveType === 'vermelho') {
        const persisted = persistedSanctions.find(
          (s) =>
            s.origin === 'vermelho_directo' &&
            s.playerId === player.id &&
            s.triggerEventId === occ.eventId
        );
        if (persisted) consumedPersistedIds.add(persisted.id);

        const sanctionId = persisted?.id || `san-red-${compId}-${season}-${occ.eventId}`;
        const baseStatus: DisciplinarySanctionStatus =
          persisted?.status ||
          (rule.requireValidationForDirectRed ? 'pendente_validacao' : 'em_cumprimento');
        const baseBanned = persisted?.matchesBanned ?? rule.directRedDefaultMinBan;
        const appealed = applyAppealToSanction(sanctionId, baseBanned, baseStatus, appeals);
        const eligibleMatches = getEligibleClubFinishedMatchesAfter(
          state,
          player.clubId,
          triggerMatch,
          occ.date,
          compId,
          season,
          rule,
          options?.asOfMatch
        );

        const requiresValidation =
          appealed.status === 'pendente_validacao' && !persisted?.validatedAt;
        // Direct red blocks immediately when automaticBlockingActive OR validated by admin
        const blockingActive =
          appealed.status !== 'anulada' &&
          (Boolean(persisted?.validatedAt) || rule.automaticBlockingActive);
        const servedCount =
          appealed.status === 'anulada'
            ? 0
            : Math.min(appealed.matchesBanned, eligibleMatches.length);
        const remainingCount =
          appealed.status === 'anulada'
            ? 0
            : Math.max(0, appealed.matchesBanned - servedCount);

        const resolvedStatus: DisciplinarySanctionStatus =
          appealed.status === 'anulada'
            ? 'anulada'
            : remainingCount === 0 && appealed.matchesBanned > 0
            ? 'cumprida'
            : requiresValidation
            ? 'pendente_validacao'
            : 'em_cumprimento';

        computedSanctions.push({
          id: sanctionId,
          playerId: player.id,
          playerName: player.name,
          clubId: player.clubId,
          competitionId: compId,
          competitionName: compName,
          season,
          origin: 'vermelho_directo',
          triggerMatchId: occ.matchId,
          triggerEventId: occ.eventId,
          triggerDate: occ.date,
          triggerRound: occ.round,
          triggerMinute: occ.minute,
          reason:
            persisted?.reason ||
            `Cartão vermelho directo (${occ.minute}')${occ.reason ? ` — ${occ.reason}` : ''}`,
          matchesBanned: appealed.matchesBanned,
          matchesServed: servedCount,
          matchesRemaining: remainingCount,
          status: resolvedStatus,
          blockingActive: blockingActive && remainingCount > 0,
          requiresAdminValidation: requiresValidation,
          validatedBy: persisted?.validatedBy,
          validatedAt: persisted?.validatedAt,
          validationNote: persisted?.validationNote,
          appeal: appealed.appeal,
          servedMatchIds: eligibleMatches.slice(0, servedCount).map((m) => m.id),
          isPersisted: Boolean(persisted),
        });
      }
    }
  }

  // 2) Include persisted manual/process sanctions not linked to a card occurrence above
  for (const ps of persistedSanctions) {
    if (ps.playerId !== player.id || consumedPersistedIds.has(ps.id)) continue;
    const rule = getCompetitionDisciplineRules(state, ps.competitionId, ps.season);
    const triggerMatch = ps.triggerMatchId ? matchMap.get(ps.triggerMatchId) : undefined;
    const appealed = applyAppealToSanction(ps.id, ps.matchesBanned, ps.status, appeals);
    const eligibleMatches = getEligibleClubFinishedMatchesAfter(
      state,
      player.clubId,
      triggerMatch,
      ps.triggerDate,
      ps.competitionId,
      ps.season,
      rule,
      options?.asOfMatch
    );
    const servedCount =
      appealed.status === 'anulada'
        ? 0
        : Math.min(appealed.matchesBanned, eligibleMatches.length);
    const remainingCount =
      appealed.status === 'anulada'
        ? 0
        : Math.max(0, appealed.matchesBanned - servedCount);

    computedSanctions.push({
      id: ps.id,
      playerId: player.id,
      playerName: player.name,
      clubId: player.clubId,
      competitionId: ps.competitionId,
      competitionName: compMap.get(ps.competitionId)?.name || ps.competitionId,
      season: ps.season,
      origin: ps.origin,
      triggerMatchId: ps.triggerMatchId,
      triggerEventId: ps.triggerEventId,
      triggerDate: ps.triggerDate,
      triggerMinute: ps.triggerMinute,
      reason: ps.reason,
      matchesBanned: appealed.matchesBanned,
      matchesServed: servedCount,
      matchesRemaining: remainingCount,
      status:
        appealed.status === 'anulada'
          ? 'anulada'
          : remainingCount === 0 && appealed.matchesBanned > 0
          ? 'cumprida'
          : appealed.status,
      blockingActive:
        appealed.status !== 'anulada' &&
        remainingCount > 0 &&
        (Boolean(ps.validatedAt) || ps.status === 'em_cumprimento' || rule.automaticBlockingActive),
      requiresAdminValidation: appealed.status === 'pendente_validacao',
      validatedBy: ps.validatedBy,
      validatedAt: ps.validatedAt,
      validationNote: ps.validationNote,
      appeal: appealed.appeal,
      servedMatchIds: eligibleMatches.slice(0, servedCount).map((m) => m.id),
      isPersisted: true,
    });
  }

  // 3) Integrate legacy existing DisciplinaryCase records from state.discipline (no fake records!)
  for (const dc of state.discipline) {
    const matchesPlayer =
      normText(dc.playerName) === normText(player.name) && dc.clubId === player.clubId;
    if (!matchesPlayer) continue;
    const alreadyCovered = computedSanctions.some((s) => s.id === dc.id);
    if (alreadyCovered) continue;

    const comp = compMap.get(dc.competitionId);
    const season = comp?.season || targetSeason;
    const rule = getCompetitionDisciplineRules(state, dc.competitionId, season);
    const appealed = applyAppealToSanction(
      dc.id,
      dc.matchesBanned,
      dc.status === 'concluido' ? 'cumprida' : 'em_cumprimento',
      appeals
    );
    const eligibleMatches = getEligibleClubFinishedMatchesAfter(
      state,
      player.clubId,
      undefined,
      dc.date,
      dc.competitionId,
      season,
      rule,
      options?.asOfMatch
    );
    const isAlreadyDone = dc.status === 'concluido';
    const servedCount =
      appealed.status === 'anulada'
        ? 0
        : isAlreadyDone
        ? appealed.matchesBanned
        : Math.min(appealed.matchesBanned, eligibleMatches.length);
    const remainingCount =
      appealed.status === 'anulada' || isAlreadyDone
        ? 0
        : Math.max(0, appealed.matchesBanned - servedCount);

    computedSanctions.push({
      id: dc.id,
      playerId: player.id,
      playerName: player.name,
      clubId: player.clubId,
      competitionId: dc.competitionId,
      competitionName: comp?.name || dc.competitionId,
      season,
      origin: 'processo_disciplinar',
      triggerDate: dc.date,
      reason: `${dc.offense} (${dc.sanction})`,
      matchesBanned: appealed.matchesBanned,
      matchesServed: servedCount,
      matchesRemaining: remainingCount,
      status:
        appealed.status === 'anulada'
          ? 'anulada'
          : remainingCount === 0
          ? 'cumprida'
          : 'em_cumprimento',
      blockingActive:
        appealed.status !== 'anulada' &&
        remainingCount > 0 &&
        (dc.status === 'em_cumprimento' || dc.status === 'aberto'),
      requiresAdminValidation: false,
      appeal: appealed.appeal,
      servedMatchIds: eligibleMatches.slice(0, servedCount).map((m) => m.id),
      isPersisted: true,
    });
  }

  // Filter relevant sanctions for the target competition (respecting carryover flag)
  const relevantSanctions = computedSanctions.filter((s) => {
    if (s.competitionId === targetCompId && (targetRule.carryoverBetweenSeasons || s.season === targetSeason)) {
      return true;
    }
    if (targetRule.carryoverBetweenCompetitions) return true;
    if (!targetCompId) return true;
    return false;
  });

  const suspensionsPending = relevantSanctions.filter(
    (s) => s.status !== 'anulada' && s.matchesRemaining > 0
  );
  const suspensionsServed = computedSanctions.filter(
    (s) => s.status === 'cumprida' || s.matchesServed > 0
  );

  const blockingSanctions = suspensionsPending.filter((s) => s.blockingActive);
  const isSuspended = blockingSanctions.length > 0;
  const pendingGamesCount = blockingSanctions.reduce((sum, s) => sum + s.matchesRemaining, 0);
  const suspensionReason = blockingSanctions.map((s) => s.reason).join(' · ') || undefined;

  const targetBreakdown = byCompetitionAndSeason.find(
    (b) => b.competitionId === targetCompId && b.season === targetSeason
  );
  const yellowCards = targetBreakdown?.yellowCards ?? 0;
  const secondYellowExpulsions = targetBreakdown?.secondYellowExpulsions ?? 0;
  const directRedCards = targetBreakdown?.directRedCards ?? 0;
  const activeCycleYellows = targetBreakdown?.activeCycleYellows ?? 0;

  const totalYellowCardsAllComps = byCompetitionAndSeason.reduce((a, b) => a + b.yellowCards, 0);
  const totalSecondYellowAllComps = byCompetitionAndSeason.reduce(
    (a, b) => a + b.secondYellowExpulsions,
    0
  );
  const totalDirectRedAllComps = byCompetitionAndSeason.reduce(
    (a, b) => a + b.directRedCards,
    0
  );

  const requiresValidationCount = relevantSanctions.filter(
    (s) => s.requiresAdminValidation
  ).length;

  let disciplineStatus: PitchDisciplineIndicator = 'disponivel';
  if (isSuspended) {
    disciplineStatus = 'suspenso';
  } else if (
    requiresValidationCount > 0 ||
    (targetRule.yellowCardLimit > 1 && activeCycleYellows >= targetRule.yellowCardLimit - 1)
  ) {
    disciplineStatus = 'em_risco';
  } else if (activeCycleYellows > 0 || yellowCards > 0) {
    disciplineStatus = 'advertido';
  }

  return {
    playerId: player.id,
    playerName: player.name,
    clubId: player.clubId,
    competitionId: targetCompId,
    season: targetSeason,
    yellowCards,
    secondYellowExpulsions,
    directRedCards,
    totalYellowCardsAllComps,
    totalSecondYellowAllComps,
    totalDirectRedAllComps,
    activeCycleYellows,
    yellowLimit: targetRule.yellowCardLimit,
    disciplineStatus,
    isSuspended,
    suspensionReason,
    pendingGamesCount,
    blockingRuleActive: targetRule.automaticBlockingActive,
    requiresValidationCount,
    suspensionsServed,
    suspensionsPending,
    allSanctions: computedSanctions,
    matchOccurrences: playerOccurrences,
    byCompetitionAndSeason,
  };
}

export function reconcilePlayersWithDiscipline(state: MocambolaState): Player[] {
  const occurrences = resolveAllCardOccurrences(state);
  return state.players.map((p) => {
    const summary = computePlayerDisciplineSummary(state, p, {
      allOccurrencesCache: occurrences,
    });
    const nextStatus =
      summary.isSuspended
        ? ('suspenso' as const)
        : p.status === 'lesionado'
        ? ('lesionado' as const)
        : ('ativo' as const);

    const nextYellows = Math.max(p.yellowCards, summary.totalYellowCardsAllComps);
    const nextReds = Math.max(
      p.redCards,
      summary.totalDirectRedAllComps + summary.totalSecondYellowAllComps
    );

    if (
      p.status === nextStatus &&
      p.yellowCards === nextYellows &&
      p.redCards === nextReds
    ) {
      return p;
    }
    return {
      ...p,
      status: nextStatus,
      yellowCards: nextYellows,
      redCards: nextReds,
    };
  });
}

export function syncPlayerCardTotalsExactly(state: MocambolaState): Player[] {
  const occurrences = resolveAllCardOccurrences(state);
  return state.players.map((p) => {
    const summary = computePlayerDisciplineSummary(state, p, {
      allOccurrencesCache: occurrences,
    });
    const nextStatus =
      summary.isSuspended
        ? ('suspenso' as const)
        : p.status === 'lesionado'
        ? ('lesionado' as const)
        : ('ativo' as const);
    return {
      ...p,
      status: nextStatus,
      yellowCards: summary.totalYellowCardsAllComps,
      redCards: summary.totalDirectRedAllComps + summary.totalSecondYellowAllComps,
    };
  });
}
