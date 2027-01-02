import React, { useMemo } from 'react';
import {
  ArrowRight,
  BellRing,
  Calendar,
  Newspaper,
  Radio,
  RefreshCw,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { useLiveNow } from '../../hooks/useLiveNow';
import { useMocambola } from '../../store/MocambolaContext';
import { Match, NewsArticle } from '../../types';
import { computeStandings, getLiveMatchClock } from '../../utils/football';
import { ClubCrest } from '../shared/ClubCrest';

export const GuestBasicBanner: React.FC<{
  onOpenRegister: () => void;
  onOpenLogin: () => void;
}> = ({ onOpenRegister, onOpenLogin }) => {
  const { t } = useMocambola();

  return (
    <section
      className="rounded-2xl overflow-hidden border border-[#0B6633]/25 shadow-sm text-white"
      style={{
        background: 'linear-gradient(115deg, #002912 0%, #065B2B 52%, #0B1220 100%)',
      }}
    >
      <div className="px-5 sm:px-6 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <div className="inline-flex items-center gap-2 text-[11px] font-bold text-[#F5C518]">
            <Trophy className="w-3.5 h-3.5" />
            <span>{t('auth.basicBadge')}</span>
            <span aria-hidden="true">·</span>
            <span>{t('notif.recordSpeed')}</span>
          </div>
          <h2 className="font-display font-extrabold text-lg sm:text-xl leading-snug">
            {t('auth.joinTitle')}
          </h2>
          <p className="text-xs text-white/85 leading-relaxed">
            {t('auth.basicNotice')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenRegister}
            className="px-4 py-2.5 rounded-lg bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-xs font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t('auth.unlockBtn')}</span>
          </button>
          <button
            type="button"
            onClick={onOpenLogin}
            className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/25 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            {t('auth.signIn')}
          </button>
        </div>
      </div>
    </section>
  );
};

const FavoriteLiveClock: React.FC<{ match: Match; label: string }> = ({ match, label }) => {
  const nowMs = useLiveNow(match.status === 'em_direto' && !match.livePausedAt);
  const lc = getLiveMatchClock(match, nowMs);
  return (
    <span className="text-[#FF8A84] tabular-nums">
      {label} · {lc.mmss} ({lc.badgeText})
    </span>
  );
};

export const FavoriteTeamHub: React.FC<{
  onOpenClubPortal: (clubId: string) => void;
  onChangeTeam: () => void;
  onOpenNotifications: () => void;
  onSelectMatch: (m: Match) => void;
  onSelectNews: (n: NewsArticle) => void;
}> = ({
  onOpenClubPortal,
  onChangeTeam,
  onOpenNotifications,
  onSelectMatch,
  onSelectNews,
}) => {
  const {
    state,
    publicUser,
    favoriteClub,
    publicNotifications,
    getClub,
    t,
    tShortDate,
    tNews,
    tComp,
  } = useMocambola();

  const teamStats = useMemo(() => {
    if (!favoriteClub) return null;
    const rawComp =
      state.competitions.find((c) => c.clubIds.includes(favoriteClub.id) && c.status === 'ativa') ||
      state.competitions.find((c) => c.clubIds.includes(favoriteClub.id));
    const comp = rawComp ? tComp(rawComp) : undefined;
    const standings = comp ? computeStandings(comp, state.matches, state.clubs) : [];
    const standing = standings.find((r) => r.clubId === favoriteClub.id);

    const clubMatches = state.matches.filter(
      (m) => m.homeClubId === favoriteClub.id || m.awayClubId === favoriteClub.id
    );
    const liveMatch = clubMatches.find((m) => m.status === 'em_direto');
    const nextMatch = clubMatches
      .filter((m) => m.status === 'agendado')
      .sort((a, b) => a.date.localeCompare(b.date))[0];
    const lastMatch = clubMatches
      .filter((m) => m.status === 'terminado')
      .sort((a, b) => b.date.localeCompare(a.date))[0];

    const topScorer = [...state.players]
      .filter((p) => p.clubId === favoriteClub.id)
      .sort((a, b) => b.goals - a.goals)[0];

    const rawClubNews = state.news.find(
      (n) =>
        (!n.status || n.status === 'publicado') &&
        (n.clubId === favoriteClub.id ||
          n.title.toLowerCase().includes(favoriteClub.shortName.toLowerCase()) ||
          n.title.toLowerCase().includes(favoriteClub.name.toLowerCase()))
    );
    const clubNews = rawClubNews ? tNews(rawClubNews) : undefined;

    const clubUnreadCount = publicUser
      ? publicNotifications.filter(
          (n) =>
            n.clubIds?.includes(favoriteClub.id) && !n.readByUserIds.includes(publicUser.id)
        ).length
      : 0;

    return { comp, standing, liveMatch, nextMatch, lastMatch, topScorer, clubNews, clubUnreadCount };
  }, [favoriteClub, state, publicNotifications, publicUser, tComp, tNews]);

  if (!publicUser || !favoriteClub || !teamStats) return null;

  const focusMatch = teamStats.liveMatch || teamStats.nextMatch;
  const focusHome = focusMatch ? getClub(focusMatch.homeClubId) : undefined;
  const focusAway = focusMatch ? getClub(focusMatch.awayClubId) : undefined;

  const lastHome = teamStats.lastMatch ? getClub(teamStats.lastMatch.homeClubId) : undefined;
  const lastAway = teamStats.lastMatch ? getClub(teamStats.lastMatch.awayClubId) : undefined;

  return (
    <section
      className="rounded-2xl overflow-hidden border border-[#0B6633]/30 shadow-md text-white"
      style={{
        background: 'linear-gradient(120deg, #022612 0%, #074C24 45%, #0B1220 100%)',
      }}
    >
      <div className="px-5 sm:px-6 py-4 space-y-4">
        {/* Top Row: Club Identity + Actions */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-3 border-b border-white/15">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/10 border border-white/15 shrink-0">
              <ClubCrest
                clubId={favoriteClub.id}
                logoUrl={favoriteClub.logoUrl}
                shortName={favoriteClub.shortName}
                primaryColor={favoriteClub.primaryColor}
                secondaryColor={favoriteClub.secondaryColor}
                shieldStyle={favoriteClub.shieldStyle}
                size={68}
              />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#F5C518] flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 shrink-0" />
                <span>{t('fav.hubTitle')}</span>
                <span aria-hidden="true">·</span>
                <span className="truncate">{publicUser.name}</span>
              </p>
              <h2 className="font-display font-extrabold text-xl sm:text-2xl truncate leading-tight">
                {favoriteClub.name}
              </h2>
              <p className="text-xs text-white/75 truncate">
                {favoriteClub.city} · {favoriteClub.country && favoriteClub.country !== 'Moçambique' ? favoriteClub.country : favoriteClub.province}
                {teamStats.comp ? ` · ${teamStats.comp.shortName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenNotifications}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5 text-[#F5C518]" />
              <span>{t('fav.alertsCount')}</span>
              {teamStats.clubUnreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-[#FF4B44] text-white text-[10px] font-extrabold tabular-nums">
                  {teamStats.clubUnreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={onChangeTeam}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t('auth.changeClub')}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenClubPortal(favoriteClub.id)}
              className="px-4 py-2 rounded-lg bg-[#F5C518] hover:bg-[#eab90e] text-[#0B1220] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
            >
              <span>{t('fav.openPortal')}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Bottom Grid: Standing + Live/Next Match + Last Result + Top Scorer/News */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Standing Summary */}
          <div className="rounded-xl bg-white/10 border border-white/15 p-3 flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] text-white/70 font-medium">{t('fav.position')}</p>
              <p className="font-display font-extrabold text-2xl text-[#F5C518] tabular-nums leading-none mt-1">
                {teamStats.standing ? `${teamStats.standing.position}º` : '—'}
              </p>
              <p className="text-[11px] text-white/80 mt-1 tabular-nums">
                {teamStats.standing
                  ? `${teamStats.standing.points} ${t('fav.points')} · ${teamStats.standing.played}J`
                  : teamStats.comp?.shortName || 'MOÇAMBOLA'}
              </p>
            </div>
            {teamStats.standing && teamStats.standing.form.length > 0 && (
              <div className="flex items-center gap-1">
                {teamStats.standing.form.map((f, idx) => (
                  <span
                    key={idx}
                    className={`w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center ${
                      f === 'V'
                        ? 'bg-emerald-500 text-white'
                        : f === 'E'
                        ? 'bg-amber-400 text-[#0B1220]'
                        : 'bg-red-500 text-white'
                    }`}
                  >
                    {f}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Live or Next Match */}
          <button
            type="button"
            onClick={() => focusMatch && onSelectMatch(focusMatch)}
            className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-start transition-colors cursor-pointer"
          >
            <p className="text-[11px] font-bold flex items-center gap-1.5 text-white/80">
              {teamStats.liveMatch ? (
                <>
                  <Radio className="w-3.5 h-3.5 text-[#FF4B44] animate-pulse" />
                  <FavoriteLiveClock match={teamStats.liveMatch} label={t('fav.liveNow')} />
                </>
              ) : (
                <>
                  <Calendar className="w-3.5 h-3.5 text-[#F5C518]" />
                  <span>{t('fav.nextMatch')}</span>
                </>
              )}
            </p>
            {focusMatch ? (
              <div className="mt-1.5">
                <p className="text-xs font-extrabold text-white truncate">
                  {focusHome?.shortName || focusMatch.homeClubId}{' '}
                  <span className="text-[#F5C518] tabular-nums mx-1">
                    {focusMatch.status === 'em_direto'
                      ? `${focusMatch.homeScore}–${focusMatch.awayScore}`
                      : 'vs'}
                  </span>{' '}
                  {focusAway?.shortName || focusMatch.awayClubId}
                </p>
                <p className="text-[11px] text-white/70 mt-0.5 tabular-nums">
                  {tShortDate(focusMatch.date)} · {focusMatch.time}
                </p>
              </div>
            ) : (
              <p className="text-xs text-white/65 mt-2">{t('home.noScheduled')}</p>
            )}
          </button>

          {/* Last Result */}
          <button
            type="button"
            onClick={() => teamStats.lastMatch && onSelectMatch(teamStats.lastMatch)}
            className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-start transition-colors cursor-pointer"
          >
            <p className="text-[11px] font-bold text-white/80">{t('fav.lastResult')}</p>
            {teamStats.lastMatch ? (
              <div className="mt-1.5">
                <p className="text-xs font-extrabold text-white truncate tabular-nums">
                  {lastHome?.shortName} {teamStats.lastMatch.homeScore}–{teamStats.lastMatch.awayScore}{' '}
                  {lastAway?.shortName}
                </p>
                <p className="text-[11px] text-white/70 mt-0.5">
                  {tShortDate(teamStats.lastMatch.date)} · {t('matches.round')} {teamStats.lastMatch.round}
                </p>
              </div>
            ) : (
              <p className="text-xs text-white/65 mt-2">{t('home.noData')}</p>
            )}
          </button>

          {/* Latest Club News / Top Scorer */}
          <button
            type="button"
            onClick={() =>
              teamStats.clubNews
                ? onSelectNews(teamStats.clubNews)
                : onOpenClubPortal(favoriteClub.id)
            }
            className="rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 p-3 text-start transition-colors cursor-pointer"
          >
            <p className="text-[11px] font-bold text-white/80 flex items-center gap-1.5">
              <Newspaper className="w-3.5 h-3.5 text-[#F5C518]" />
              <span>{t('fav.teamNews')}</span>
            </p>
            {teamStats.clubNews ? (
              <p className="text-xs font-bold text-white line-clamp-2 mt-1 leading-snug">
                {teamStats.clubNews.title}
              </p>
            ) : teamStats.topScorer ? (
              <p className="text-xs font-bold text-white mt-1.5">
                {teamStats.topScorer.name} · {teamStats.topScorer.goals} {t('home.goalsSuffix')}
              </p>
            ) : (
              <p className="text-xs text-white/75 mt-1.5">{t('fav.openPortal')} →</p>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
