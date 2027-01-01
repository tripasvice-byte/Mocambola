import { useMemo } from 'react';
import { useMocambola } from '../store/MocambolaContext';
import {
  Club,
  Coach,
  Competition,
  DisciplinaryCase,
  LeagueLevel,
  Match,
  MediaItem,
  NewsArticle,
  Player,
  School,
  Transfer,
} from '../types';
import { getClubLeagueScope, getCompetitionLeagueScope } from '../utils/football';

export interface ScopedLeagueOverride {
  league?: LeagueLevel;
  province?: string;
  district?: string;
  schoolId?: string;
}

export function useScopedLeagueData(override?: ScopedLeagueOverride) {
  const {
    state,
    activeLeagueScope,
    activeLeagueProvince,
    activeLeagueDistrict,
    activeLeagueSchoolId,
  } = useMocambola();

  const scope = override?.league || activeLeagueScope || 'nacional';
  const province =
    override && 'province' in override ? override.province : activeLeagueProvince;
  const district =
    override && 'district' in override ? override.district : activeLeagueDistrict;
  const schoolId =
    override && 'schoolId' in override ? override.schoolId : activeLeagueSchoolId;

  return useMemo(() => {
    const cleanProv = province && province !== 'Nacional' ? province : undefined;
    const cleanDist = scope === 'distrital' || scope === 'escolar' ? district : undefined;
    const cleanSchool = scope === 'escolar' ? schoolId : undefined;

    const schools: School[] = (state.schools || []).filter((sc) => {
      if (cleanProv && sc.province !== cleanProv) return false;
      if (cleanDist && sc.district !== cleanDist) return false;
      if (cleanSchool && sc.id !== cleanSchool) return false;
      return true;
    });

    const allSchoolsMap = new Map((state.schools || []).map((s) => [s.id, s]));

    const competitions: Competition[] = state.competitions.filter((c) => {
      if (getCompetitionLeagueScope(c) !== scope) return false;
      if (scope !== 'nacional' && cleanProv && c.province && c.province !== 'Nacional' && c.province !== cleanProv) {
        return false;
      }
      if ((scope === 'distrital' || scope === 'escolar') && cleanDist && c.district && c.district !== cleanDist) {
        return false;
      }
      if (scope === 'escolar' && cleanSchool) {
        if (c.schoolId && c.schoolId !== cleanSchool) return false;
        const hasSchoolClub = c.clubIds.some((cid) => {
          const cl = state.clubs.find((x) => x.id === cid);
          return cl?.schoolId === cleanSchool;
        });
        if (!c.schoolId && c.clubIds.length > 0 && !hasSchoolClub) return false;
      }
      return true;
    });

    const clubs: Club[] = state.clubs.filter((c) => {
      if (getClubLeagueScope(c, state.competitions) !== scope) return false;
      if (scope !== 'nacional' && cleanProv && c.province !== cleanProv) return false;
      if ((scope === 'distrital' || scope === 'escolar') && cleanDist && c.district !== cleanDist) {
        return false;
      }
      if (scope === 'escolar' && cleanSchool && c.schoolId !== cleanSchool) return false;
      return true;
    });

    const clubSet = new Set(clubs.map((c) => c.id));
    const compSet = new Set(competitions.map((c) => c.id));
    const compMap = new Map(state.competitions.map((c) => [c.id, c]));
    const allClubsMap = new Map(state.clubs.map((c) => [c.id, c]));

    const players: Player[] = state.players.filter((p) => {
      const club = allClubsMap.get(p.clubId);
      const itemScope =
        p.leagueScope || (club ? getClubLeagueScope(club, state.competitions) : 'nacional');
      if (itemScope !== scope) return false;
      if (cleanProv || cleanDist || cleanSchool) {
        return clubSet.has(p.clubId) || (cleanSchool ? p.schoolId === cleanSchool : false);
      }
      return true;
    });

    const coaches: Coach[] = state.coaches.filter((coa) => {
      const club = coa.clubId ? allClubsMap.get(coa.clubId) : undefined;
      const itemScope =
        coa.leagueScope || (club ? getClubLeagueScope(club, state.competitions) : 'nacional');
      if (itemScope !== scope) return false;
      if (cleanProv || cleanDist || cleanSchool) {
        return Boolean(coa.clubId && clubSet.has(coa.clubId));
      }
      return true;
    });

    const matches: Match[] = state.matches.filter((m) => {
      if (compSet.has(m.competitionId)) return true;
      if (!cleanProv && !cleanDist && !cleanSchool) {
        const comp = compMap.get(m.competitionId);
        if (comp) return getCompetitionLeagueScope(comp) === scope;
      }
      return clubSet.has(m.homeClubId) && clubSet.has(m.awayClubId);
    });

    const transfers: Transfer[] = state.transfers.filter((tr) => {
      const fromClub = allClubsMap.get(tr.fromClubId);
      const toClub = allClubsMap.get(tr.toClubId);
      const fromScope = fromClub ? getClubLeagueScope(fromClub, state.competitions) : scope;
      const toScope = toClub ? getClubLeagueScope(toClub, state.competitions) : scope;
      if (fromScope !== scope && toScope !== scope) return false;
      if (cleanProv || cleanDist || cleanSchool) {
        return clubSet.has(tr.fromClubId) || clubSet.has(tr.toClubId);
      }
      return true;
    });

    const discipline: DisciplinaryCase[] = state.discipline.filter((d) => {
      if (d.competitionId && compSet.has(d.competitionId)) return true;
      if (clubSet.has(d.clubId)) return true;
      if (!cleanProv && !cleanDist && !cleanSchool) {
        const comp = d.competitionId ? compMap.get(d.competitionId) : undefined;
        if (comp) return getCompetitionLeagueScope(comp) === scope;
        const club = allClubsMap.get(d.clubId);
        if (club) return getClubLeagueScope(club, state.competitions) === scope;
      }
      return false;
    });

    const news: NewsArticle[] = state.news.filter((n) => {
      const comp = n.competitionId ? compMap.get(n.competitionId) : undefined;
      const club = n.clubId ? allClubsMap.get(n.clubId) : undefined;
      const itemScope: LeagueLevel =
        n.leagueScope ||
        (comp ? getCompetitionLeagueScope(comp) : undefined) ||
        (club ? getClubLeagueScope(club, state.competitions) : undefined) ||
        'nacional';
      if (itemScope !== scope) return false;
      const itemProv = n.province || (comp?.province !== 'Nacional' ? comp?.province : undefined) || club?.province;
      const itemDist = n.district || comp?.district || club?.district;
      const itemSchool = n.schoolId || comp?.schoolId || club?.schoolId;
      if (scope !== 'nacional' && cleanProv && itemProv && itemProv !== cleanProv) return false;
      if ((scope === 'distrital' || scope === 'escolar') && cleanDist && itemDist && itemDist !== cleanDist) {
        return false;
      }
      if (scope === 'escolar' && cleanSchool && itemSchool && itemSchool !== cleanSchool) return false;
      return true;
    });

    const media: MediaItem[] = state.media.filter((med) => {
      const comp = med.competitionId ? compMap.get(med.competitionId) : undefined;
      const club = med.clubId ? allClubsMap.get(med.clubId) : undefined;
      const itemScope: LeagueLevel =
        med.leagueScope ||
        (comp ? getCompetitionLeagueScope(comp) : undefined) ||
        (club ? getClubLeagueScope(club, state.competitions) : undefined) ||
        'nacional';
      if (itemScope !== scope) return false;
      const itemProv = med.province || (comp?.province !== 'Nacional' ? comp?.province : undefined) || club?.province;
      const itemDist = med.district || comp?.district || club?.district;
      const itemSchool = med.schoolId || comp?.schoolId || club?.schoolId;
      if (scope !== 'nacional' && cleanProv && itemProv && itemProv !== cleanProv) return false;
      if ((scope === 'distrital' || scope === 'escolar') && cleanDist && itemDist && itemDist !== cleanDist) {
        return false;
      }
      if (scope === 'escolar' && cleanSchool && itemSchool && itemSchool !== cleanSchool) return false;
      return true;
    });

    const stadiums = cleanProv && scope !== 'nacional'
      ? state.stadiums.filter((st) => st.province === cleanProv)
      : state.stadiums;

    return {
      scope,
      province: cleanProv,
      district: cleanDist,
      schoolId: cleanSchool,
      schools,
      allSchoolsMap,
      competitions,
      clubs,
      players,
      coaches,
      matches,
      transfers,
      discipline,
      news,
      media,
      stadiums,
      referees: state.referees,
      entities: state.entities,
    };
  }, [
    state.schools,
    state.competitions,
    state.clubs,
    state.players,
    state.coaches,
    state.matches,
    state.transfers,
    state.discipline,
    state.news,
    state.media,
    state.stadiums,
    state.referees,
    state.entities,
    scope,
    province,
    district,
    schoolId,
  ]);
}
