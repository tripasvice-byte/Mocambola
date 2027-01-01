import React from 'react';
import { Award, Trophy } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { Player } from '../../types';
import { ClubCrest, OFFICIAL_CLUB_LOGOS, resolveEmblemKey } from '../shared/ClubCrest';

interface TopScorersShowcaseProps {
  players: Player[];
  title?: string;
  subtitle?: string;
  onSelectPlayer: (player: Player) => void;
  action?: React.ReactNode;
}

const RANK_STYLES = [
  {
    badge: 'bg-gradient-to-br from-[#FCD34D] to-[#D97706] text-[#111318] border-[#B45309]/40',
    ring: 'border-[#F59E0B]/70 shadow-md shadow-amber-500/10',
    goalPill: 'bg-[#0B6633] text-white',
    label: '1º',
    isFirst: true,
  },
  {
    badge: 'bg-gradient-to-br from-[#F1F5F9] to-[#94A3B8] text-[#111318] border-[#64748B]/40',
    ring: 'border-[#CBD5E1]',
    goalPill: 'bg-[#0B1220] text-white',
    label: '2º',
    isFirst: false,
  },
  {
    badge: 'bg-gradient-to-br from-[#FED7AA] to-[#C2410C] text-white border-[#9A3412]/40',
    ring: 'border-[#FDBA74]/80',
    goalPill: 'bg-[#0B1220] text-white',
    label: '3º',
    isFirst: false,
  },
  {
    badge: 'bg-gradient-to-br from-[#A7F3D0] to-[#059669] text-white border-[#047857]/40',
    ring: 'border-[#6EE7B7]/80',
    goalPill: 'bg-[#0B1220] text-white',
    label: '4º',
    isFirst: false,
  },
];

export const TopScorersShowcase: React.FC<TopScorersShowcaseProps> = ({
  players,
  title,
  subtitle,
  onSelectPlayer,
  action,
}) => {
  const { getClub, t, tPos } = useMocambola();
  const topFour = players.slice(0, 4);

  if (topFour.length === 0) return null;

  return (
    <section className="rounded-2xl bg-white border border-[#E5E7EB] shadow-sm p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-[#0B1220] leading-none">
              {title || t('home.topScorers')}
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
              <Award className="w-3.5 h-3.5" />
              {t('home.topFourAwardBadge')}
            </span>
          </div>
          {subtitle && (
            <p className="text-xs text-[#6B7280] font-medium mt-1.5">{subtitle}</p>
          )}
        </div>
        {action}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {topFour.map((player, idx) => {
          const club = getClub(player.clubId);
          const style = RANK_STYLES[idx] || RANK_STYLES[3];
          const primary = club?.primaryColor || '#0B6633';
          const secondary = club?.secondaryColor || '#F5C518';

          return (
            <button
              key={player.id}
              type="button"
              onClick={() => onSelectPlayer(player)}
              className={`group flex flex-col items-center text-center rounded-xl border ${style.ring} bg-[#FAFBFD] hover:bg-white overflow-hidden transition-all hover:-translate-y-0.5 hover:shadow-lg cursor-pointer`}
            >
              {/* Photo Frame */}
              <div
                className="relative w-full aspect-[4/4.6] overflow-hidden flex items-end justify-center"
                style={
                  player.photoUrl
                    ? { backgroundColor: '#0B1220' }
                    : {
                        background: `linear-gradient(155deg, ${primary} 0%, #0B1220 100%)`,
                      }
                }
              >
                {/* Rank Badge */}
                <span
                  className={`absolute top-2.5 start-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-xs font-extrabold shadow-sm tabular-nums ${style.badge}`}
                >
                  {style.isFirst && <Trophy className="w-3 h-3" />}
                  {style.label}
                </span>

                {/* Club logo covering entire rectangle background 100% visible and adjusted */}
                {club && (
                  <div className="absolute inset-0 z-0 overflow-hidden flex items-center justify-center p-3 opacity-100 pointer-events-none">
                    <img
                      src={club.logoUrl || OFFICIAL_CLUB_LOGOS[resolveEmblemKey(club.id, club.shortName) || ''] || ''}
                      alt=""
                      className="w-full h-full object-contain object-center opacity-90 drop-shadow-md scale-100"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220]/85 via-[#0B1220]/40 to-transparent" />
                  </div>
                )}

                {/* Club Crest Top Right */}
                {club && (
                  <div className="absolute top-2.5 end-2.5 z-20">
                    <ClubCrest
                      clubId={club.id}
                      logoUrl={club.logoUrl}
                      shortName={club.shortName}
                      primaryColor={club.primaryColor}
                      secondaryColor={club.secondaryColor}
                      shieldStyle={club.shieldStyle}
                      size={36}
                    />
                  </div>
                )}

                {player.photoUrl ? (
                  <img
                    src={player.photoUrl}
                    alt={player.name}
                    className="relative z-10 w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <svg
                    viewBox="0 0 120 135"
                    className="relative z-10 w-[82%] h-[86%] select-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.35)] group-hover:scale-105 transition-transform duration-300"
                    aria-hidden="true"
                  >
                    <defs>
                      <linearGradient id={`scorer-bg-${player.id}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#000000" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <circle cx="60" cy="40" r="21" fill="#E5E7EB" fillOpacity="0.95" />
                    <path
                      d="M18 135 C18 92 34 72 60 72 C86 72 102 92 102 135 Z"
                      fill={primary}
                      stroke="#FFFFFF"
                      strokeOpacity="0.25"
                      strokeWidth="2"
                    />
                    <path
                      d="M46 73 L60 92 L74 73"
                      fill="none"
                      stroke={secondary}
                      strokeWidth="5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M18 135 C18 92 34 72 60 72 C86 72 102 92 102 135 Z"
                      fill={`url(#scorer-bg-${player.id})`}
                    />
                    <text
                      x="60"
                      y="119"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="26"
                      fontWeight="800"
                      fontFamily="Barlow Condensed, sans-serif"
                    >
                      {player.number}
                    </text>
                  </svg>
                )}
              </div>

              {/* Below Photo: Name, Age, Club Name, Position, and Goals */}
              <div className="w-full px-3.5 py-3.5 sm:px-4 sm:py-4 flex flex-col items-stretch text-start gap-2 flex-1 justify-between bg-white border-t border-[#E5E7EB]">
                <h3 className="font-display font-extrabold text-base sm:text-lg text-[#0B1220] leading-tight line-clamp-2 group-hover:text-[#0B6633] transition-colors">
                  {player.name}
                </h3>

                <dl className="space-y-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6B7280] font-medium shrink-0">{t('players.age')}:</dt>
                    <dd className="font-semibold text-[#111827] tabular-nums">
                      {player.age} {t('common.years')}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6B7280] font-medium shrink-0">{t('standings.club')}:</dt>
                    <dd
                      className="font-semibold text-[#111827] truncate text-end"
                      title={club?.name || player.clubId}
                    >
                      {club?.name || player.clubId}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-[#6B7280] font-medium shrink-0">{t('common.position')}:</dt>
                    <dd className="font-semibold text-[#111827] truncate text-end">
                      {tPos(player.position)}
                    </dd>
                  </div>
                </dl>

                <div className="pt-2 mt-0.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#374151]">{t('stats.goals')}:</span>
                  <span
                    className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-extrabold tabular-nums shadow-xs ${style.goalPill}`}
                  >
                    {player.goals} {t('home.goalsSuffix')}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
