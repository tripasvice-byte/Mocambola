import React, { useMemo, useState } from 'react';
import { Search, Trophy } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { Match, MediaItem, NewsArticle, Player } from '../../types';
import { PROVINCES } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';
import { ClubExclusivePortal, ClubTabId } from './ClubExclusivePortal';
import { UnderDevelopmentGuard } from '../shared/UnderDevelopmentGuard';
import {
  isClubBlockedForPublic,
  isPlayerBlockedForPublic,
  resolveDivisionId,
} from '../../utils/competitionEngine';

export const ClubsPage: React.FC<{
  selectedClubId?: string | null;
  activeTab?: ClubTabId;
  onChangeTab?: (tab: ClubTabId) => void;
  onSelectClub: (id: string | null) => void;
  onSelectPlayer: (p: Player) => void;
  onSelectMatch: (m: Match) => void;
  onOpenStandings?: (competitionId: string) => void;
  onSelectNews?: (n: NewsArticle) => void;
  onSelectMedia?: (m: MediaItem) => void;
}> = ({
  selectedClubId,
  activeTab = 'visao',
  onChangeTab,
  onSelectClub,
  onSelectPlayer,
  onSelectMatch,
  onOpenStandings,
  onSelectNews,
  onSelectMedia,
}) => {
  const { state, t, getClub, getStadium } = useMocambola();
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('ALL');
  const [divisionFilter, setDivisionFilter] = useState<'ALL' | 'i_divisao' | 'ii_divisao' | 'outras'>('ALL');
  const [localTab, setLocalTab] = useState<ClubTabId>(activeTab);

  const effectiveTab = onChangeTab ? activeTab : localTab;
  const handleTabChange = (nextTab: ClubTabId) => {
    if (onChangeTab) onChangeTab(nextTab);
    else setLocalTab(nextTab);
  };

  const club = selectedClubId ? getClub(selectedClubId) : undefined;
  const internalClubs = useMemo(
    () =>
      state.clubs.filter(
        (c) =>
          !c.id.startsWith('caf-') &&
          c.entityId !== 'ent-caf' &&
          (!c.country || c.country === 'Moçambique') &&
          !isClubBlockedForPublic(c, state)
      ),
    [state.clubs, state.leagueVisibility]
  );

  // Strictly derive each club's active division from active senior men's football competitions/enrollments
  const divisionClubSets = useMemo(() => {
    const firstDiv = new Set<string>();
    const secondDiv = new Set<string>();
    const compMap = new Map(state.competitions.map((c) => [c.id, c]));
    const isSeniorMensFootball = (comp?: { sport?: string; gender?: string; ageGroup?: string; category?: string }) =>
      Boolean(
        comp &&
          (comp.sport || 'futebol') === 'futebol' &&
          (comp.gender || 'Masculino') === 'Masculino' &&
          comp.category !== 'formacao' &&
          comp.category !== 'feminino'
      );

    const activeEnrollments = (state.clubEnrollments || []).filter((e) => {
      if (e.status !== 'ativo') return false;
      const c = compMap.get(e.competitionId);
      return c && !c.archived && c.status !== 'arquivada' && isSeniorMensFootball(c);
    });

    if (activeEnrollments.length > 0) {
      for (const e of activeEnrollments) {
        if (e.divisionId === 'i_divisao') firstDiv.add(e.clubId);
        if (e.divisionId === 'ii_divisao') secondDiv.add(e.clubId);
      }
    } else {
      for (const comp of state.competitions) {
        if (comp.archived || comp.status === 'arquivada' || !isSeniorMensFootball(comp)) continue;
        const divId = resolveDivisionId(comp);
        if (divId === 'i_divisao' && comp.category === 'nacional') {
          comp.clubIds.forEach((id) => firstDiv.add(id));
        } else if (divId === 'ii_divisao') {
          comp.clubIds.forEach((id) => secondDiv.add(id));
        }
      }
    }
    // Guarantee zero overlap visually as well as structurally
    for (const id of firstDiv) {
      secondDiv.delete(id);
    }
    return { firstDiv, secondDiv };
  }, [state.clubEnrollments, state.competitions]);

  const filtered = useMemo(
    () =>
      internalClubs.filter((c) => {
        if (divisionFilter === 'i_divisao' && !divisionClubSets.firstDiv.has(c.id)) return false;
        if (divisionFilter === 'ii_divisao' && !divisionClubSets.secondDiv.has(c.id)) return false;
        if (
          divisionFilter === 'outras' &&
          (divisionClubSets.firstDiv.has(c.id) || divisionClubSets.secondDiv.has(c.id))
        ) {
          return false;
        }

        const q = query.toLowerCase();
        const matchQ =
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q) ||
          (c.province || '').toLowerCase().includes(q);
        if (!matchQ) return false;

        if (regionFilter === 'ALL' || regionFilter === 'MOZ') return true;
        return c.province === regionFilter;
      }),
    [internalClubs, query, regionFilter, divisionFilter, divisionClubSets]
  );

  if (club && isClubBlockedForPublic(club, state)) {
    return (
      <UnderDevelopmentGuard
        competitionName={club.name}
        onGoHome={() => onSelectClub(null)}
      />
    );
  }

  if (club) {
    return (
      <ClubExclusivePortal
        club={club}
        activeTab={effectiveTab}
        onChangeTab={handleTabChange}
        onBack={() => onSelectClub(null)}
        onSelectClub={(id) => onSelectClub(id)}
        onSelectPlayer={onSelectPlayer}
        onSelectMatch={onSelectMatch}
        onOpenStandings={(compId) => onOpenStandings?.(compId)}
        onSelectNews={onSelectNews}
        onSelectMedia={onSelectMedia}
      />
    );
  }

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-4 border-b border-[#E4E6EB]">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-[#111318]">
            {t('clubs.title')}
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            {internalClubs.length} clubes nacionais de Moçambique
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-[#5A6270] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('common.search')}
              className="text-xs border border-[#D1D5DB] rounded pl-8 pr-3 py-2 bg-white w-56"
            />
          </div>
          <select
            aria-label={t('clubs.filterRegionLabel')}
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white"
          >
            <option value="ALL">Todas as províncias ({internalClubs.length})</option>
            <optgroup label={t('clubs.provincesGroup')}>
              {PROVINCES.filter((p) => p !== 'Nacional').map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </optgroup>
          </select>
        </div>
      </div>

      {/* Strict division filter tabs */}
      <div className="flex flex-wrap items-center gap-1.5 mb-6">
        {(
          [
            { id: 'ALL', label: `Todos os Clubes (${internalClubs.length})` },
            {
              id: 'i_divisao',
              label: `1.ª Divisão — Moçambola (${
                internalClubs.filter((c) => divisionClubSets.firstDiv.has(c.id)).length
              })`,
            },
            {
              id: 'ii_divisao',
              label: `2.ª Divisão (${
                internalClubs.filter((c) => divisionClubSets.secondDiv.has(c.id)).length
              })`,
            },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            onClick={() => setDivisionFilter(item.id)}
            className={`px-3.5 py-1.5 text-xs font-semibold rounded border transition-colors cursor-pointer ${
              divisionFilter === item.id
                ? 'bg-[#FF4B44] border-[#FF4B44] text-white'
                : 'bg-white border-[#D1D5DB] text-[#374151] hover:border-[#111318]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5">
        {filtered.map((c) => {
          const stadium = getStadium(c.stadiumId);
          const flag = '🇲🇿';
          return (
            <button
              key={c.id}
              onClick={() => onSelectClub(c.id)}
              className="border border-[#E4E6EB] rounded-[3px] p-4 bg-white hover:border-[#111318] transition-colors flex flex-col items-center text-center cursor-pointer"
            >
              <ClubCrest
                clubId={c.id}
                logoUrl={c.logoUrl}
                shortName={c.shortName}
                primaryColor={c.primaryColor}
                secondaryColor={c.secondaryColor}
                shieldStyle={c.shieldStyle}
                size={88}
                className="mb-3"
              />
              <h3 className="font-bold text-sm text-[#111318] leading-snug">{c.name}</h3>
              <p className="text-[11px] text-[#5A6270] mt-1">
                {flag} {c.city} · {c.country && c.country !== 'Moçambique' ? c.country : c.province}
              </p>
              <p className="text-[11px] text-[#5A6270] mt-0.5 truncate max-w-full">
                {stadium?.name || t('clubs.officialStadium')}
              </p>
              {c.isAfricanChampion && (
                <span className="mt-2 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-bold">
                  <Trophy className="w-2.5 h-2.5" /> {t('african.champion')}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export const PlayersPage: React.FC<{
  onSelectPlayer: (p: Player) => void;
  onSelectClub?: (clubId: string) => void;
}> = ({ onSelectPlayer, onSelectClub }) => {
  const { state, t, tPos, tStatus, getClub } = useMocambola();
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState('ALL');
  const [clubId, setClubId] = useState('ALL');

  const visibleClubs = useMemo(
    () => state.clubs.filter((c) => !isClubBlockedForPublic(c, state)),
    [state.clubs, state.leagueVisibility]
  );

  const visiblePlayers = useMemo(
    () => state.players.filter((p) => !isPlayerBlockedForPublic(p, state.clubs, state)),
    [state.players, state.clubs, state.leagueVisibility]
  );

  const filtered = useMemo(
    () =>
      visiblePlayers.filter((p) => {
        const mq = !query || p.name.toLowerCase().includes(query.toLowerCase());
        const mp = pos === 'ALL' || p.position === pos;
        const mc = clubId === 'ALL' || p.clubId === clubId;
        return mq && mp && mc;
      }),
    [visiblePlayers, query, pos, clubId]
  );

  return (
    <div className="w-full px-4 sm:px-5 lg:px-6 py-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-[#E4E6EB]">
        <div>
          <h1 className="font-display font-extrabold text-3xl text-[#111318]">
            {t('players.title')}
          </h1>
          <p className="text-sm text-[#5A6270] mt-1">
            {t('players.subtitle')} ({visiblePlayers.length})
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('players.searchPlaceholder')}
            className="text-xs border border-[#D1D5DB] rounded px-3 py-2 bg-white w-48"
          />
          <select
            aria-label={t('common.position')}
            value={pos}
            onChange={(e) => setPos(e.target.value)}
            className="text-xs border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
          >
            <option value="ALL">{t('players.allPositions')}</option>
            <option value="GR">{tPos('GR')}</option>
            <option value="DEF">{tPos('DEF')}</option>
            <option value="MED">{tPos('MED')}</option>
            <option value="AVA">{tPos('AVA')}</option>
          </select>
          <select
            aria-label={t('common.club')}
            value={clubId}
            onChange={(e) => setClubId(e.target.value)}
            className="text-xs border border-[#D1D5DB] rounded px-2.5 py-2 bg-white"
          >
            <option value="ALL">{t('players.allClubs')}</option>
            {visibleClubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto border border-[#E4E6EB] rounded-[3px] bg-white">
        <table className="w-full text-xs tabular-nums">
          <thead>
            <tr className="bg-[#111318] text-white">
              <th className="py-3 pl-4 pr-2 text-left w-10">#</th>
              <th className="py-3 px-2 text-left">{t('common.name')}</th>
              <th className="py-3 px-2 text-left">{t('common.club')}</th>
              <th className="py-3 px-2 text-center">{t('common.position')}</th>
              <th className="py-3 px-2 text-center">{t('players.age')}</th>
              <th className="py-3 px-2 text-center">{t('stats.goals')}</th>
              <th className="py-3 px-2 text-center">{t('stats.assists')}</th>
              <th className="py-3 pl-2 pr-4 text-right">{t('common.status')}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E6EB]">
            {filtered.map((p) => {
              const club = getClub(p.clubId);
              return (
                <tr
                  key={p.id}
                  onClick={() => onSelectPlayer(p)}
                  className="hover:bg-[#F8F9FA] cursor-pointer"
                >
                  <td className="py-2.5 pl-4 pr-2 font-bold text-[#5A6270]">{p.number}</td>
                  <td className="py-2.5 px-2 font-semibold text-[#111318]">
                    <div className="flex items-center gap-2">
                      {p.photoUrl ? (
                        <img src={p.photoUrl} alt={p.name} className="w-6 h-6 rounded-full object-cover border border-[#E4E6EB] shrink-0" />
                      ) : (
                        <div
                          className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white shrink-0"
                          style={{ backgroundColor: club?.primaryColor || '#111318' }}
                        >
                          {p.name.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <span>{p.name}</span>
                    </div>
                  </td>
                  <td className="py-2.5 px-2">
                    <button
                      type="button"
                      onClick={(e) => {
                        if (onSelectClub && club) {
                          e.stopPropagation();
                          onSelectClub(club.id);
                        }
                      }}
                      className="flex items-center gap-2 hover:text-[#FF4B44] cursor-pointer"
                    >
                      {club && (
                        <ClubCrest
                          clubId={club.id}
                          logoUrl={club.logoUrl}
                          shortName={club.shortName}
                          primaryColor={club.primaryColor}
                          secondaryColor={club.secondaryColor}
                          shieldStyle={club.shieldStyle}
                          size={28}
                        />
                      )}
                      <span>{club?.shortName || p.clubId}</span>
                    </button>
                  </td>
                  <td className="py-2.5 px-2 text-center">{tPos(p.position)}</td>
                  <td className="py-2.5 px-2 text-center">{p.age}</td>
                  <td className="py-2.5 px-2 text-center font-bold">{p.goals}</td>
                  <td className="py-2.5 px-2 text-center">{p.assists}</td>
                  <td className="py-2.5 pl-2 pr-4 text-right text-[#5A6270]">
                    {tStatus(p.status)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
