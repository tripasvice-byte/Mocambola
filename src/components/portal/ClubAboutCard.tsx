import React, { useMemo, useState } from 'react';
import {
  Award,
  Bell,
  BellRing,
  Building2,
  Calendar,
  Check,
  Copy,
  Globe,
  History,
  Mail,
  MapPin,
  Palette,
  Shield,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import {
  AfricanLanguage,
  Club,
  ClubStaffMember,
  Coach,
  Competition,
  Player,
  PlayerPosition,
  Stadium,
} from '../../types';
import { buildClubTheme, parseHexRgb } from '../../utils/clubTheme';
import { getRealPositionBadge } from '../shared/FieldPitchLineup';
import { ClubCrest } from '../shared/ClubCrest';
import { ProfilePersonPayload } from '../shared/PersonProfileModal';

interface ClubAboutCardProps {
  club: Club;
  flag: string;
  stadium?: Stadium;
  coach?: Coach;
  clubStaff: ClubStaffMember[];
  squad: Player[];
  clubCompetitions: Competition[];
  entityName?: string;
  pastCafWins: { season: string; championId: string; runnerUpId: string; score: string }[];
  isFollowed: boolean;
  onToggleFollow: () => void;
  onOpenTab: (tab: 'historia' | 'plantel') => void;
  onSelectPerson: (person: ProfilePersonPayload) => void;
  onSelectPlayer: (player: Player) => void;
}

function describeHexColor(hex: string, lang: AfricanLanguage): string {
  const { r, g, b } = parseHexRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  const l = (max + min) / 510;

  let key:
    | 'white'
    | 'black'
    | 'gray'
    | 'navy'
    | 'sky'
    | 'blue'
    | 'emerald'
    | 'green'
    | 'gold'
    | 'yellow'
    | 'orange'
    | 'red'
    | 'purple' = 'blue';

  if (l > 0.90 && delta < 35) key = 'white';
  else if (l < 0.14 && delta < 35) key = 'black';
  else if (delta < 25) key = 'gray';
  else {
    let hue = 0;
    if (delta !== 0) {
      if (max === r) hue = ((g - b) / delta) % 6;
      else if (max === g) hue = (b - r) / delta + 2;
      else hue = (r - g) / delta + 4;
      hue *= 60;
      if (hue < 0) hue += 360;
    }

    if (hue >= 340 || hue < 15) key = 'red';
    else if (hue >= 15 && hue < 38) key = 'orange';
    else if (hue >= 38 && hue < 66) key = l < 0.45 ? 'gold' : 'yellow';
    else if (hue >= 66 && hue < 165) key = l < 0.28 ? 'emerald' : 'green';
    else if (hue >= 165 && hue < 208) key = l > 0.48 ? 'sky' : 'navy';
    else if (hue >= 208 && hue < 258) key = l < 0.28 ? 'navy' : 'blue';
    else key = 'purple';
  }

  const dict: Record<AfricanLanguage, Record<typeof key, string>> = {
    pt: {
      white: 'Branco',
      black: 'Preto',
      gray: 'Cinzento',
      navy: 'Azul Marinho',
      sky: 'Azul Claro',
      blue: 'Azul',
      emerald: 'Verde Escuro',
      green: 'Verde',
      gold: 'Dourado',
      yellow: 'Amarelo',
      orange: 'Laranja',
      red: 'Vermelho',
      purple: 'Roxo',
    },
    en: {
      white: 'White',
      black: 'Black',
      gray: 'Gray',
      navy: 'Navy Blue',
      sky: 'Light Blue',
      blue: 'Blue',
      emerald: 'Dark Green',
      green: 'Green',
      gold: 'Gold',
      yellow: 'Yellow',
      orange: 'Orange',
      red: 'Red',
      purple: 'Purple',
    },
    fr: {
      white: 'Blanc',
      black: 'Noir',
      gray: 'Gris',
      navy: 'Bleu Marine',
      sky: 'Bleu Clair',
      blue: 'Bleu',
      emerald: 'Vert Foncé',
      green: 'Vert',
      gold: 'Or',
      yellow: 'Jaune',
      orange: 'Orange',
      red: 'Rouge',
      purple: 'Violet',
    },
    ar: {
      white: 'أبيض',
      black: 'أسود',
      gray: 'رمادي',
      navy: 'أزرق داكن',
      sky: 'أزرق فاتح',
      blue: 'أزرق',
      emerald: 'أخضر داكن',
      green: 'أخضر',
      gold: 'ذهبي',
      yellow: 'أصفر',
      orange: 'برتقالي',
      red: 'أحمر',
      purple: 'أرجواني',
    },
    sw: {
      white: 'Nyeupe',
      black: 'Nyeusi',
      gray: 'Kijivu',
      navy: 'Bluu ya Bahari',
      sky: 'Bluu Nyepesi',
      blue: 'Bluu',
      emerald: 'Kijani Kikali',
      green: 'Kijani',
      gold: 'Dhahabu',
      yellow: 'Njano',
      orange: 'Chungwa',
      red: 'Nyekundu',
      purple: 'Zambarau',
    },
  };

  return (dict[lang] || dict.pt)[key];
}

const POSITION_ORDER: Record<PlayerPosition, number> = {
  GR: 0,
  DEF: 1,
  MED: 2,
  AVA: 3,
};

export const ClubAboutCard: React.FC<ClubAboutCardProps> = ({
  club,
  flag,
  stadium,
  coach,
  clubStaff,
  squad,
  clubCompetitions,
  entityName,
  pastCafWins,
  isFollowed,
  onToggleFollow,
  onOpenTab,
  onSelectPerson,
  onSelectPlayer,
}) => {
  const { t, language, tCat, tPos } = useMocambola();
  const [activeSocialNotice, setActiveSocialNotice] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const theme = useMemo(
    () => buildClubTheme(club.primaryColor, club.secondaryColor),
    [club.primaryColor, club.secondaryColor]
  );

  const primaryColorName = useMemo(
    () => describeHexColor(club.primaryColor, language),
    [club.primaryColor, language]
  );
  const secondaryColorName = useMemo(
    () => describeHexColor(club.secondaryColor, language),
    [club.secondaryColor, language]
  );

  const domainFromEmail = useMemo(() => {
    const parts = (club.email || '').split('@');
    return parts.length === 2 && parts[1] ? `www.${parts[1].trim()}` : '';
  }, [club.email]);

  const rawWebsite = club.website?.trim();
  const websiteHref = rawWebsite
    ? rawWebsite.startsWith('http://') || rawWebsite.startsWith('https://')
      ? rawWebsite
      : `https://${rawWebsite}`
    : '';
  const displayWebsite = rawWebsite
    ? rawWebsite.replace(/^https?:\/\//i, '')
    : domainFromEmail || t('clubPortal.notDisclosed');

  const activePlayers = useMemo(
    () =>
      squad
        .filter((p) => (p.registrationStatus || 'plantel_atual') === 'plantel_atual')
        .sort(
          (a, b) =>
            (POSITION_ORDER[a.position] ?? 9) - (POSITION_ORDER[b.position] ?? 9) ||
            a.number - b.number
        ),
    [squad]
  );

  const technicalStaff = useMemo(
    () => clubStaff.filter((s) => s.category === 'equipa_tecnica' || s.category === 'equipa_medica'),
    [clubStaff]
  );

  const recentHistoryEntries = useMemo(
    () => [...(club.seasonHistory || [])].reverse().slice(0, 3),
    [club.seasonHistory]
  );

  const championSeasons = useMemo(
    () => (club.seasonHistory || []).filter((e) => e.outcome === 'campeao'),
    [club.seasonHistory]
  );

  const infoRows: {
    id: string;
    label: string;
    value: string;
    icon: React.ReactNode;
    onClick?: () => void;
    tabular?: boolean;
  }[] = [
    {
      id: 'city',
      label: t('common.city'),
      value: `${flag} ${club.city}${
        club.province && club.province !== club.city ? `, ${club.province}` : ''
      }, ${club.country || 'Moçambique'}`,
      icon: <MapPin className="w-4 h-4" />,
    },
    {
      id: 'founded',
      label: t('clubs.founded'),
      value: String(club.founded),
      icon: <Calendar className="w-4 h-4" />,
      tabular: true,
    },
    {
      id: 'stadium',
      label: t('clubPortal.stadium'),
      value: stadium?.name || t('clubs.officialStadium'),
      icon: <Building2 className="w-4 h-4" />,
    },
    {
      id: 'capacity',
      label: t('clubPortal.capacity'),
      value: stadium
        ? `${stadium.capacity.toLocaleString('pt-PT')} ${t('common.seats')}`
        : '—',
      icon: <Users className="w-4 h-4" />,
      tabular: true,
    },
    {
      id: 'coach',
      label: t('clubs.coach'),
      value: coach ? coach.name : t('clubPortal.toBeDefined'),
      icon: <User className="w-4 h-4" />,
      onClick: coach ? () => onSelectPerson({ kind: 'coach', data: coach }) : undefined,
    },
    {
      id: 'president',
      label: t('clubs.president'),
      value: club.president,
      icon: <Shield className="w-4 h-4" />,
    },
  ];

  const socialButtons: {
    key: 'facebook' | 'youtube' | 'instagram' | 'x';
    label: string;
    url?: string;
    bgClass: string;
    icon: React.ReactNode;
  }[] = [
    {
      key: 'facebook',
      label: 'Facebook',
      url: club.socialLinks?.facebook,
      bgClass: 'bg-[#1877F2] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 4v2.2H8v3h2.5V21h3z" />
        </svg>
      ),
    },
    {
      key: 'youtube',
      label: 'YouTube',
      url: club.socialLinks?.youtube,
      bgClass: 'bg-[#FF0000] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M21.6 7.2a2.7 2.7 0 0 0-1.9-1.9C18 4.8 12 4.8 12 4.8s-6 0-7.7.5A2.7 2.7 0 0 0 2.4 7.2 28.4 28.4 0 0 0 2 12a28.4 28.4 0 0 0 .4 4.8 2.7 2.7 0 0 0 1.9 1.9c1.7.5 7.7.5 7.7.5s6 0 7.7-.5a2.7 2.7 0 0 0 1.9-1.9c.3-1.6.4-3.2.4-4.8s-.1-3.2-.4-4.8zM10 15.1V8.9l5.2 3.1-5.2 3.1z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      label: 'Instagram',
      url: club.socialLinks?.instagram,
      bgClass: 'bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
          <path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2zm0 2A3.8 3.8 0 0 0 4 7.8v8.4A3.8 3.8 0 0 0 7.8 20h8.4a3.8 3.8 0 0 0 3.8-3.8V7.8A3.8 3.8 0 0 0 16.2 4H7.8zm9.65 1.5a1.25 1.25 0 1 1 0 2.5 1.25 1.25 0 0 1 0-2.5zM12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" />
        </svg>
      ),
    },
    {
      key: 'x',
      label: 'X',
      url: club.socialLinks?.x,
      bgClass: 'bg-[#111318] text-white',
      icon: (
        <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
  ];

  const handleCopyEmail = () => {
    if (navigator.clipboard && club.email) {
      navigator.clipboard.writeText(club.email).catch(() => undefined);
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 1800);
    }
  };

  const sectionBannerStyle: React.CSSProperties = {
    background: `linear-gradient(115deg, ${theme.headerStart} 0%, ${theme.headerEnd} 100%)`,
    color: theme.headerText,
  };

  const historyNarrative =
    club.historySummary?.trim() ||
    t('clubPortal.historySummaryTemplate')
      .replace('{year}', String(club.founded))
      .replace('{city}', club.city)
      .replace('{province}', club.province)
      .replace('{entity}', entityName || 'LMF / FMF')
      .replace('{stadium}', stadium?.name || t('clubs.officialStadium'));

  return (
    <section
      aria-label={t('clubPortal.aboutClub')}
      className="bg-white rounded-2xl border shadow-sm overflow-hidden"
      style={{ borderColor: theme.cardBorder }}
    >
      {/* 1. PERSONALIZED HEADER BANNER */}
      <div
        className="relative px-5 py-3.5 flex items-center justify-between gap-3 overflow-hidden"
        style={sectionBannerStyle}
      >
        {/* Subtle geometric rays matching reference banner */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 inset-y-0 w-44 opacity-20"
          style={{
            background:
              'repeating-linear-gradient(-35deg, rgba(255,255,255,0.28) 0px, rgba(255,255,255,0.28) 12px, transparent 12px, transparent 26px)',
          }}
        />
        <div className="relative z-10 flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-full border-2 flex items-center justify-center shrink-0"
            style={{ borderColor: theme.headerText }}
          >
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true">
              <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              <polygon points="12,7 15.5,9.8 14.2,14 9.8,14 8.5,9.8" />
            </svg>
          </div>
          <span
            aria-hidden="true"
            className="w-[1.5px] h-5 opacity-45 shrink-0"
            style={{ backgroundColor: theme.headerText }}
          />
          <h2 className="font-display font-extrabold text-xl sm:text-2xl tracking-tight truncate">
            {t('clubPortal.aboutClub')}
          </h2>
        </div>

        <span
          className="relative z-10 px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide border shrink-0"
          style={{
            borderColor: theme.headerText === '#FFFFFF' ? 'rgba(255,255,255,0.35)' : 'rgba(17,19,24,0.25)',
            backgroundColor: theme.headerText === '#FFFFFF' ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.45)',
          }}
        >
          {club.shortName} · {t('clubPortal.digitalDossier')}
        </span>
      </div>

      {/* CARD INTERIOR */}
      <div className="p-4 sm:p-5 space-y-5">
        {/* 2. EMBLEM & MOTTO + 6 DETAILS ROWS */}
        <div className="grid grid-cols-1 md:grid-cols-[235px_1fr] gap-5 items-center">
          {/* Left: Official Emblem, Club Name & Nickname/Motto */}
          <div className="flex flex-col items-center text-center px-2 py-2">
            <div className="p-2 rounded-2xl bg-white border border-[#E5E7EB] shadow-xs">
              <ClubCrest
                clubId={club.id}
                logoUrl={club.logoUrl}
                shortName={club.shortName}
                primaryColor={club.primaryColor}
                secondaryColor={club.secondaryColor}
                shieldStyle={club.shieldStyle}
                size={132}
              />
            </div>

            <h3
              className="font-display font-extrabold text-xl sm:text-[22px] leading-tight uppercase tracking-tight mt-3"
              style={{ color: theme.labelAccent }}
            >
              {club.name}
            </h3>

            {(club.motto || club.nickname) && (
              <div className="mt-1 flex flex-col items-center">
                <p
                  className="text-xs font-bold italic"
                  style={{ color: theme.labelAccent }}
                >
                  {club.motto || club.nickname}
                </p>
                <span
                  aria-hidden="true"
                  className="mt-1.5 h-1 w-28 rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${theme.headerStart}, ${theme.headerEnd})`,
                  }}
                />
              </div>
            )}
          </div>

          {/* Right: 6 Structured Attribute Rows */}
          <dl className="space-y-2">
            {infoRows.map((row) => (
              <div
                key={row.id}
                className="flex items-center gap-3 px-3 py-2 rounded-xl border"
                style={{
                  backgroundColor: theme.rowBg,
                  borderColor: theme.rowBorder,
                }}
              >
                <div
                  className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-2xs"
                  style={{
                    backgroundColor: theme.iconBg,
                    color: theme.iconText,
                  }}
                >
                  {row.icon}
                </div>
                <dt
                  className="w-24 sm:w-28 shrink-0 text-xs font-bold"
                  style={{ color: theme.labelAccent }}
                >
                  {row.label}
                </dt>
                <dd
                  className={`flex-1 min-w-0 text-xs sm:text-sm font-bold text-[#111318] truncate ${
                    row.tabular ? 'tabular-nums' : ''
                  }`}
                >
                  {row.onClick ? (
                    <button
                      type="button"
                      onClick={row.onClick}
                      className="text-left hover:underline cursor-pointer truncate max-w-full"
                      style={{ color: '#111318' }}
                    >
                      {row.value}
                    </button>
                  ) : (
                    row.value
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </div>

        {/* 3. OFFICIAL COLORS SECTION */}
        <div className="space-y-2">
          <div
            className="px-4 py-2 rounded-xl flex items-center gap-2.5"
            style={sectionBannerStyle}
          >
            <Palette className="w-4 h-4 shrink-0" />
            <h3 className="font-display font-bold text-base sm:text-lg leading-none">
              {t('clubPortal.officialColors')}
            </h3>
          </div>

          <div
            className="rounded-xl border bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-4"
            style={{ borderColor: theme.cardBorder }}
          >
            <div className="flex flex-wrap items-center gap-5">
              {/* Primary swatch */}
              <div className="flex items-center gap-3">
                <span
                  className="w-16 sm:w-20 h-9 rounded-lg border border-[#CBD5E1] shadow-2xs shrink-0"
                  style={{ backgroundColor: club.primaryColor }}
                  title={club.primaryColor}
                />
                <div className="leading-tight">
                  <p className="text-sm font-bold text-[#111318]">{primaryColorName}</p>
                  <p className="text-[11px] italic text-[#5A6270]">
                    ({t('clubPortal.primaryColorLabel')})
                  </p>
                </div>
              </div>

              {/* Secondary swatch */}
              <div className="flex items-center gap-3">
                <span
                  className="w-16 sm:w-20 h-9 rounded-lg border border-[#CBD5E1] shadow-2xs shrink-0"
                  style={{ backgroundColor: club.secondaryColor }}
                  title={club.secondaryColor}
                />
                <div className="leading-tight">
                  <p className="text-sm font-bold text-[#111318]">{secondaryColorName}</p>
                  <p className="text-[11px] italic text-[#5A6270]">
                    ({t('clubPortal.secondaryColorLabel')})
                  </p>
                </div>
              </div>
            </div>

            <div
              className="sm:border-l sm:pl-4 leading-tight"
              style={{ borderColor: theme.cardBorder }}
            >
              <p
                className="text-xs font-bold"
                style={{ color: theme.labelAccent }}
              >
                {t('clubPortal.hexCodesLabel')}
              </p>
              <p className="font-mono text-xs sm:text-sm font-bold text-[#111318] tabular-nums mt-0.5">
                {club.primaryColor.toUpperCase()} <span className="text-[#94A3B8]">|</span>{' '}
                {club.secondaryColor.toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {/* 4. CONTACT & PORTAL SECTION */}
        <div className="space-y-2">
          <div
            className="px-4 py-2 rounded-xl flex items-center gap-2.5"
            style={sectionBannerStyle}
          >
            <Mail className="w-4 h-4 shrink-0" />
            <h3 className="font-display font-bold text-base sm:text-lg leading-none">
              {t('clubPortal.officialChannels')}
            </h3>
          </div>

          <div
            className="rounded-xl border bg-white px-4 py-3 grid grid-cols-1 md:grid-cols-[1fr_1fr_auto] items-center gap-4"
            style={{ borderColor: theme.cardBorder }}
          >
            {/* Institutional Email */}
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: theme.rowBg, color: theme.labelAccent }}
              >
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="text-[11px] font-bold leading-none mb-1"
                  style={{ color: theme.labelAccent }}
                >
                  {t('clubPortal.emailLabel')}
                </p>
                <div className="flex items-center gap-1.5 min-w-0">
                  <a
                    href={`mailto:${club.email}`}
                    className="text-xs sm:text-sm font-bold text-[#111318] hover:underline truncate"
                  >
                    {club.email}
                  </a>
                  <button
                    type="button"
                    onClick={handleCopyEmail}
                    title={club.email}
                    aria-label={`Copiar ${club.email}`}
                    className="p-1 rounded hover:bg-[#F1F5F9] text-[#64748B] shrink-0 cursor-pointer"
                  >
                    {copiedEmail ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Official Website */}
            <div
              className="flex items-center gap-3 min-w-0 md:border-l md:pl-4"
              style={{ borderColor: theme.cardBorder }}
            >
              <div
                className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
                style={{ backgroundColor: theme.rowBg, color: theme.labelAccent }}
              >
                <Globe className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className="text-[11px] font-bold leading-none mb-1"
                  style={{ color: theme.labelAccent }}
                >
                  {t('clubPortal.websiteLabel')}
                </p>
                {websiteHref ? (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs sm:text-sm font-bold text-[#111318] hover:underline truncate block"
                  >
                    {displayWebsite}
                  </a>
                ) : (
                  <span className="text-xs sm:text-sm font-bold text-[#111318] truncate block">
                    {displayWebsite}
                  </span>
                )}
              </div>
            </div>

            {/* Social Media Buttons */}
            <div
              className="flex items-center gap-2 md:border-l md:pl-4 justify-start md:justify-end"
              style={{ borderColor: theme.cardBorder }}
              aria-label={t('clubPortal.socialChannelsLabel')}
            >
              {socialButtons.map((sb) =>
                sb.url ? (
                  <a
                    key={sb.key}
                    href={sb.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${club.name} · ${sb.label}`}
                    title={sb.label}
                    className={`w-9 h-9 rounded-full inline-flex items-center justify-center shadow-xs hover:scale-105 transition-transform ${sb.bgClass}`}
                  >
                    {sb.icon}
                  </a>
                ) : (
                  <button
                    key={sb.key}
                    type="button"
                    onClick={() =>
                      setActiveSocialNotice((prev) => (prev === sb.label ? null : sb.label))
                    }
                    aria-label={`${club.name} · ${sb.label}`}
                    title={sb.label}
                    className={`w-9 h-9 rounded-full inline-flex items-center justify-center shadow-xs hover:scale-105 transition-transform cursor-pointer ${sb.bgClass}`}
                  >
                    {sb.icon}
                  </button>
                )
              )}
            </div>
          </div>

          {activeSocialNotice && (
            <div
              className="px-3.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2"
              style={{
                backgroundColor: theme.rowBg,
                borderColor: theme.rowBorder,
                color: '#111318',
              }}
            >
              <span>
                {t('clubPortal.socialPendingInfo')
                  .replace('{platform}', activeSocialNotice)
                  .replace('{club}', club.shortName)}
              </span>
              <button
                type="button"
                onClick={() => setActiveSocialNotice(null)}
                className="font-bold underline shrink-0 cursor-pointer"
                style={{ color: theme.labelAccent }}
              >
                OK
              </button>
            </div>
          )}
        </div>

        {/* 5. FULL-WIDTH FOLLOW CLUB BUTTON */}
        <button
          type="button"
          onClick={onToggleFollow}
          className="w-full py-3 px-5 rounded-xl font-display font-bold text-base inline-flex items-center justify-center gap-2.5 shadow-sm transition-all hover:brightness-105 cursor-pointer"
          style={
            isFollowed
              ? {
                  backgroundColor: '#FFFFFF',
                  color: theme.labelAccent,
                  border: `2px solid ${theme.labelAccent}`,
                }
              : {
                  background: `linear-gradient(115deg, ${theme.headerStart} 0%, ${theme.headerEnd} 100%)`,
                  color: theme.headerText,
                }
          }
        >
          {isFollowed ? (
            <>
              <BellRing className="w-4 h-4" />
              <span>{t('clubPortal.followingClub')}</span>
            </>
          ) : (
            <>
              <Bell className="w-4 h-4" />
              <span>{t('clubPortal.followClub')}</span>
            </>
          )}
        </button>

        {/* 6. THREE INTEGRATED DIGITAL DOSSIER AREAS (HISTÓRICO, TÍTULOS E CONQUISTAS, PLANTEL ACTUAL) */}
        <div
          className="pt-4 border-t space-y-4"
          style={{ borderColor: theme.cardBorder }}
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* AREA A: HISTÓRICO DO CLUBE */}
            <div
              className="rounded-xl border p-4 flex flex-col justify-between gap-3"
              style={{
                backgroundColor: theme.rowBg,
                borderColor: theme.rowBorder,
              }}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className="font-display font-extrabold text-base flex items-center gap-2"
                    style={{ color: theme.labelAccent }}
                  >
                    <History className="w-4 h-4 shrink-0" />
                    <span>{t('clubPortal.historyAreaTitle')}</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#111318] tabular-nums">
                    {t('clubs.founded')} {club.founded}
                  </span>
                </div>

                <p className="text-xs text-[#334155] leading-relaxed">{historyNarrative}</p>

                {recentHistoryEntries.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    {recentHistoryEntries.map((entry, idx) => (
                      <div
                        key={`${entry.season}-${entry.competitionId}-${idx}`}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px]"
                      >
                        <span className="font-bold text-[#111318] truncate">
                          {entry.season} · {entry.competitionName}
                        </span>
                        <span className="text-[#475569] font-semibold tabular-nums shrink-0">
                          {entry.finalPosition ? `${entry.finalPosition}${t('clubPortal.placeSuffix')}` : ''}
                          {typeof entry.points === 'number' ? ` · ${entry.points} pts` : ''}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenTab('historia')}
                className="self-start text-xs font-bold hover:underline cursor-pointer"
                style={{ color: theme.labelAccent }}
              >
                {t('clubPortal.viewFullHistoryBtn')}
              </button>
            </div>

            {/* AREA B: TÍTULOS E CONQUISTAS */}
            <div
              className="rounded-xl border p-4 flex flex-col justify-between gap-3"
              style={{
                backgroundColor: theme.rowBg,
                borderColor: theme.rowBorder,
              }}
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <h4
                    className="font-display font-extrabold text-base flex items-center gap-2"
                    style={{ color: theme.labelAccent }}
                  >
                    <Award className="w-4 h-4 shrink-0" />
                    <span>{t('clubPortal.titlesAreaTitle')}</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#111318] tabular-nums">
                    {club.titles + (club.africanTitles || 0)} {t('clubPortal.titlesWon')}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5 tabular-nums">
                  <div className="bg-white border border-[#E2E8F0] rounded-lg p-3 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
                      <Trophy className="w-4 h-4 text-amber-600" />
                    </div>
                    <div>
                      <p className="font-display font-extrabold text-xl text-[#111318] leading-none">
                        {club.titles}
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#5A6270] mt-0.5">
                        {t('clubs.nationalTitles')}
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E2E8F0] rounded-lg p-3 flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4 text-emerald-700" />
                    </div>
                    <div>
                      <p className="font-display font-extrabold text-xl text-[#111318] leading-none">
                        {club.africanTitles || 0}
                      </p>
                      <p className="text-[10.5px] font-semibold text-[#5A6270] mt-0.5">
                        {t('clubs.cafTitles')}
                      </p>
                    </div>
                  </div>
                </div>

                {(pastCafWins.length > 0 || championSeasons.length > 0 || clubCompetitions.length > 0) && (
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {championSeasons.map((cs, i) => (
                      <span
                        key={`${cs.season}-${i}`}
                        className="px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold"
                      >
                        🏆 {cs.competitionName} ({cs.season})
                      </span>
                    ))}
                    {pastCafWins.map((caf) => (
                      <span
                        key={caf.season}
                        className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-emerald-900 text-[10px] font-bold"
                      >
                        🌍 CAF {caf.season}
                      </span>
                    ))}
                    {clubCompetitions.slice(0, 3).map((comp) => (
                      <span
                        key={comp.id}
                        className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#334155] text-[10px] font-semibold"
                      >
                        {comp.shortName} · {tCat(comp.category)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => onOpenTab('historia')}
                className="self-start text-xs font-bold hover:underline cursor-pointer"
                style={{ color: theme.labelAccent }}
              >
                {t('clubPortal.viewHonorsBtn')}
              </button>
            </div>
          </div>

          {/* AREA C: PLANTEL ACTUAL (JOGADORES E EQUIPA TÉCNICA) */}
          <div
            className="rounded-xl border p-4 space-y-3.5"
            style={{
              backgroundColor: theme.rowBg,
              borderColor: theme.rowBorder,
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4
                  className="font-display font-extrabold text-base flex items-center gap-2"
                  style={{ color: theme.labelAccent }}
                >
                  <Users className="w-4 h-4 shrink-0" />
                  <span>
                    {t('clubPortal.currentSquadAreaTitle')} — {t('clubPortal.playersAndStaffSub')}
                  </span>
                </h4>
                <p className="text-[11px] text-[#5A6270]">
                  {t('clubPortal.clickPersonHint')}
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-white border border-[#E2E8F0] text-[11px] font-bold text-[#111318] tabular-nums">
                  {activePlayers.length} {t('clubPortal.athletesWord')}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenTab('plantel')}
                  className="px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                  style={{
                    backgroundColor: theme.iconBg,
                    color: theme.iconText,
                  }}
                >
                  {t('clubPortal.viewFullSquadBtn')}
                </button>
              </div>
            </div>

            {/* Coaching & Technical Staff Row */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2">
                {t('clubPortal.coachAndStaffHeading')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {coach ? (
                  <button
                    type="button"
                    onClick={() => onSelectPerson({ kind: 'coach', data: coach })}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0F172A] text-left transition-colors cursor-pointer"
                  >
                    {coach.photoUrl ? (
                      <img
                        src={coach.photoUrl}
                        alt={coach.name}
                        className="w-10 h-10 rounded-lg object-cover border border-[#CBD5E1] shrink-0"
                      />
                    ) : (
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center shrink-0"
                        style={{ backgroundColor: theme.iconBg, color: theme.iconText }}
                      >
                        <User className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-[#111318] truncate">{coach.name}</p>
                      <p className="text-[10.5px] font-semibold truncate" style={{ color: theme.labelAccent }}>
                        {coach.roleTitle || t('clubPortal.headCoachRole')} · {coach.license}
                      </p>
                    </div>
                  </button>
                ) : (
                  <div className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs text-[#64748B]">
                    <User className="w-4 h-4 shrink-0" />
                    <span>{t('clubPortal.headCoachUnavailable')}</span>
                  </div>
                )}

                {technicalStaff.slice(0, 5).map((member) => (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => onSelectPerson({ kind: 'staff', data: member })}
                    className="flex items-center gap-2.5 p-2.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0F172A] text-left transition-colors cursor-pointer"
                  >
                    {member.photoUrl ? (
                      <img
                        src={member.photoUrl}
                        alt={member.fullName}
                        className="w-10 h-10 rounded-lg object-cover border border-[#CBD5E1] shrink-0"
                      />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-slate-100 border border-[#E2E8F0] flex items-center justify-center text-[#475569] shrink-0">
                        <User className="w-4 h-4" />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-xs text-[#111318] truncate">{member.fullName}</p>
                      <p className="text-[10.5px] text-[#5A6270] truncate">{member.roleTitle}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Players Grid */}
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#475569] mb-2">
                {t('clubPortal.activePlayersHeading')} ({activePlayers.length})
              </p>
              {activePlayers.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2 max-h-[268px] overflow-y-auto pr-1">
                  {activePlayers.map((player) => {
                    const posBadge = getRealPositionBadge(player);
                    return (
                      <button
                        key={player.id}
                        type="button"
                        onClick={() => onSelectPlayer(player)}
                        className="flex items-center gap-2.5 p-2 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#0F172A] text-left transition-colors cursor-pointer"
                      >
                        {player.photoUrl ? (
                          <img
                            src={player.photoUrl}
                            alt={player.name}
                            className="w-9 h-9 rounded-full object-cover border border-[#CBD5E1] shrink-0"
                          />
                        ) : (
                          <div
                            className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0"
                            style={{ backgroundColor: theme.iconBg, color: theme.iconText }}
                          >
                            {player.number}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1">
                            <span
                              className="text-[10.5px] font-extrabold tabular-nums shrink-0"
                              style={{ color: theme.labelAccent }}
                            >
                              #{player.number}
                            </span>
                            <p className="font-bold text-xs text-[#111318] truncate">{player.name}</p>
                          </div>
                          <span className="inline-block mt-0.5 px-1.5 py-0 rounded bg-[#F1F5F9] border border-[#E2E8F0] text-[9.5px] font-bold text-[#334155]">
                            {posBadge} · {tPos(player.position)}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="text-xs text-[#64748B] italic">{t('clubPortal.infoUnavailable')}</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
