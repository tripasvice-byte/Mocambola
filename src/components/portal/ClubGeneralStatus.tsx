import React, { useMemo } from 'react';
import { CheckCircle2, ShieldAlert, Sparkles, TrendingUp } from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { Club, Player } from '../../types';
import { buildClubTheme } from '../../utils/clubTheme';

interface ClubGeneralStatusProps {
  club: Club;
  squad: Player[];
  suspendedCount?: number;
}

export const ClubGeneralStatus: React.FC<ClubGeneralStatusProps> = ({
  club,
  squad,
  suspendedCount: externalSuspendedCount,
}) => {
  const { t } = useMocambola();
  const theme = useMemo(
    () => buildClubTheme(club.primaryColor, club.secondaryColor),
    [club.primaryColor, club.secondaryColor]
  );

  const injuredCount = squad.filter((p) => p.status === 'lesionado').length;
  const suspendedCount =
    typeof externalSuspendedCount === 'number'
      ? externalSuspendedCount
      : squad.filter((p) => p.status === 'suspenso').length;
  const activeCount = Math.max(0, squad.length - injuredCount - suspendedCount);
  const avgAge = squad.length > 0 ? Math.round(squad.reduce((sum, p) => sum + p.age, 0) / squad.length) : 26;

  const hash = Array.from(club.id).reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const challenges = [
    t('clubStatus.challenge1'),
    t('clubStatus.challenge2'),
    t('clubStatus.challenge3'),
    t('clubStatus.challenge4'),
  ];
  const challenge = challenges[hash % challenges.length];

  const difficulties = [
    t('clubStatus.diff1'),
    t('clubStatus.diff2'),
    t('clubStatus.diff3'),
  ];
  const difficulty = difficulties[hash % difficulties.length];

  const contractNotes = [
    t('clubStatus.contract1'),
    t('clubStatus.contract2'),
    t('clubStatus.contract3'),
  ];
  const contractNote = contractNotes[hash % contractNotes.length];

  return (
    <div className="space-y-4">
      {/* Top Banner: General Situation Overview personalized with club logo colors */}
      <div
        className="rounded-xl border bg-white p-5 shadow-sm space-y-3.5"
        style={{
          borderColor: theme.cardBorder,
          background: `linear-gradient(125deg, ${theme.rowBg} 0%, #FFFFFF 55%, #FFFFFF 100%)`,
        }}
      >
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 shadow-sm"
            style={{ backgroundColor: theme.iconBg, color: theme.iconText }}
          >
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2
              className="font-display font-extrabold text-lg leading-tight"
              style={{ color: theme.labelAccent }}
            >
              {t('clubStatus.title')} — {club.name}
            </h2>
            <p className="text-xs text-[#475569] mt-0.5">
              {t('clubStatus.subtitle')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-1 text-xs">
          <div
            className="bg-white rounded-lg p-3 border"
            style={{ borderColor: theme.rowBorder }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              {t('clubStatus.activePlayers')}
            </p>
            <p className="font-display font-extrabold text-xl text-[#111318] mt-1 tabular-nums">
              {activeCount} / {squad.length}
            </p>
            <p
              className="text-[10.5px] font-semibold mt-0.5 tabular-nums"
              style={{ color: theme.labelAccent }}
            >
              {Math.round((activeCount / Math.max(1, squad.length)) * 100)}% {t('clubStatus.availableRatio')}
            </p>
          </div>

          <div
            className="bg-white rounded-lg p-3 border"
            style={{ borderColor: theme.rowBorder }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              {t('clubStatus.medicalStatus')}
            </p>
            <p className="font-display font-extrabold text-xl text-[#111318] mt-1 tabular-nums">
              {injuredCount} {t('clubStatus.injuredWord')}
            </p>
            <p
              className={`text-[10.5px] font-semibold mt-0.5 tabular-nums ${
                suspendedCount > 0 ? 'text-red-700' : 'text-amber-700'
              }`}
            >
              {suspendedCount} {t('clubStatus.suspendedWord')}
            </p>
          </div>

          <div
            className="bg-white rounded-lg p-3 border"
            style={{ borderColor: theme.rowBorder }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              {t('clubStatus.avgAgeLabel')}
            </p>
            <p className="font-display font-extrabold text-xl text-[#111318] mt-1 tabular-nums">
              {avgAge} {t('clubStatus.yearsOld')}
            </p>
            <p className="text-[10.5px] text-[#5A6270] mt-0.5">
              {t('clubStatus.balancedSquad')}
            </p>
          </div>

          <div
            className="bg-white rounded-lg p-3 border"
            style={{ borderColor: theme.rowBorder }}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
              {t('clubStatus.institutionalStatus')}
            </p>
            <p
              className="font-display font-extrabold text-xl mt-1"
              style={{ color: theme.labelAccent }}
            >
              {t('common.active')}
            </p>
            <p className="text-[10.5px] text-[#5A6270] mt-0.5">
              {t('clubStatus.licensed')}
            </p>
          </div>
        </div>
      </div>

      {/* Three Detail Cards: Challenges, Difficulties & Contracts harmonized with Club Logo Palette */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-2.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-amber-900 font-display font-bold text-sm mb-1">
              <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
              <span>{t('clubStatus.difficultiesTitle')}</span>
            </div>
            <p className="text-amber-950 leading-relaxed">{difficulty}</p>
          </div>
          <div className="pt-2 border-t border-amber-200/60 text-[11px] text-amber-800 font-semibold">
            {t('clubStatus.diffFooter')}
          </div>
        </div>

        <div
          className="rounded-xl border p-4 space-y-2.5 flex flex-col justify-between"
          style={{
            borderColor: theme.cardBorder,
            backgroundColor: theme.softSurface,
          }}
        >
          <div>
            <div
              className="flex items-center gap-2 font-display font-bold text-sm mb-1"
              style={{ color: theme.labelAccent }}
            >
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: theme.labelAccent }} />
              <span>{t('clubStatus.challengesTitle')}</span>
            </div>
            <p className="text-[#1E293B] leading-relaxed">{challenge}</p>
          </div>
          <div
            className="pt-2 border-t text-[11px] font-semibold"
            style={{ borderColor: theme.rowBorder, color: theme.labelAccent }}
          >
            {t('clubStatus.chalFooter')}
          </div>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-emerald-900 font-display font-bold text-sm mb-1">
              <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0" />
              <span>{t('clubStatus.contractsTitle')}</span>
            </div>
            <p className="text-emerald-950 leading-relaxed">{contractNote}</p>
          </div>
          <div className="pt-2 border-t border-emerald-200/60 text-[11px] text-emerald-800 font-semibold">
            {t('clubStatus.contFooter')}
          </div>
        </div>
      </div>
    </div>
  );
};
