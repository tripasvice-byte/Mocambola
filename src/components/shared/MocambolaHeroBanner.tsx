import React from 'react';
import { useMocambola } from '../../store/MocambolaContext';
import { MocambolaWordmark } from './BrandMark';

export const MocambolaHeroEmblem: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <img
    src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
    alt="Moçambola"
    className={
      compact
        ? 'w-12 h-10 sm:w-16 sm:h-14 shrink-0 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
        : 'w-16 h-14 sm:w-[88px] sm:h-[76px] md:w-[100px] md:h-[84px] shrink-0 object-contain drop-shadow-[0_4px_14px_rgba(0,0,0,0.45)]'
    }
  />
);

interface MocambolaHeroBannerProps {
  onClick?: () => void;
  compact?: boolean;
}

export const MocambolaHeroBanner: React.FC<MocambolaHeroBannerProps> = ({
  onClick,
  compact = false,
}) => {
  const { t } = useMocambola();

  const innerContent = (
    <>
      <MocambolaHeroEmblem compact={compact} />
      <div className="flex flex-col items-center sm:items-start text-center sm:text-start">
        <MocambolaWordmark
          className={
            compact
              ? 'text-3xl sm:text-4xl text-white leading-none drop-shadow-[0_3px_12px_rgba(0,0,0,0.55)]'
              : 'text-4xl sm:text-5xl md:text-[58px] text-white leading-none drop-shadow-[0_3px_12px_rgba(0,0,0,0.55)]'
          }
        />
        <div className="mt-1.5 flex items-center gap-2 w-full justify-center sm:justify-start">
          <span className="h-[1.5px] w-4 sm:w-6 bg-[#F5C518] rounded-full shrink-0" />
          <span className="text-[9px] sm:text-[11px] font-bold tracking-[0.18em] text-white/95 uppercase whitespace-nowrap drop-shadow-[0_1px_4px_rgba(0,0,0,0.6)]">
            {t('chrome.heroSubtitle')}
          </span>
          <span className="h-[1.5px] w-4 sm:w-6 bg-[#F5C518] rounded-full shrink-0" />
        </div>
      </div>
    </>
  );

  return (
    <div
      className={`relative w-full overflow-hidden shrink-0 ${
        compact ? 'h-[92px] sm:h-[108px] border-b-2 border-[#0B6633]' : 'h-[108px] sm:h-[124px] md:h-[138px]'
      }`}
      style={{
        background:
          'linear-gradient(90deg, #002D16 0%, #013E1E 30%, #00371A 52%, #044D28 76%, #002E16 100%)',
      }}
    >
      {/* Left real Mozambique flag, gently waving in a soft breeze and blended into the dark emerald banner */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-[64%] sm:w-[54%] md:w-[48%] overflow-hidden"
        aria-hidden="true"
      >
        {/* Subtle SVG fabric ripple filter (very low amplitude so emblem stays crisp) */}
        <svg className="absolute w-0 h-0 overflow-hidden" aria-hidden="true">
          <defs>
            <filter id="mzGentleBreeze" x="-8%" y="-8%" width="116%" height="116%">
              <feTurbulence
                type="fractalNoise"
                baseFrequency="0.011 0.024"
                numOctaves="2"
                seed="4"
                result="noise"
              >
                <animate
                  attributeName="baseFrequency"
                  values="0.011 0.024;0.015 0.018;0.010 0.026;0.011 0.024"
                  dur="8s"
                  repeatCount="indefinite"
                />
              </feTurbulence>
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="5.5" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>

        <img
          src="/assets/mozambique-flag-header.png"
          alt=""
          className="absolute inset-y-0 left-0 h-full w-full object-cover object-left opacity-40 blur-[3px] moz-flag-wave-bg"
        />
        <img
          src="/assets/mozambique-flag-header.png"
          alt=""
          className="relative z-[1] h-[106%] sm:h-[110%] md:h-[114%] top-1/2 left-0 sm:left-1 w-auto max-w-none object-contain moz-flag-wave"
        />
        {/* Moving soft light & shadow folds simulating gentle wind ripples */}
        <div className="absolute inset-0 z-[2] mix-blend-soft-light moz-flag-sheen" />
        <div className="absolute inset-0 z-[3] bg-gradient-to-r from-transparent via-[#00371A]/20 via-55% to-[#00371A]" />
        <div className="absolute inset-0 z-[3] bg-gradient-to-t from-[#002D16]/35 via-transparent to-[#002D16]/25" />
      </div>

      {/* Right decorative stadium stands & floodlight beams */}
      <svg
        viewBox="0 0 640 180"
        preserveAspectRatio="xMaxYMid slice"
        className="pointer-events-none absolute inset-y-0 right-0 h-full w-[58%] sm:w-[46%] md:w-[42%]"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="mzFloodGlow1" cx="76%" cy="28%" r="48%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="16%" stopColor="#D7FFE8" stopOpacity="0.55" />
            <stop offset="55%" stopColor="#16A34A" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#00371A" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="mzFloodGlow2" cx="46%" cy="32%" r="36%">
            <stop offset="0%" stopColor="#E6FFF1" stopOpacity="0.7" />
            <stop offset="35%" stopColor="#22C55E" stopOpacity="0.15" />
            <stop offset="100%" stopColor="#00371A" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="mzStadiumFadeLeft" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#00371A" stopOpacity="1" />
            <stop offset="35%" stopColor="#00371A" stopOpacity="0.5" />
            <stop offset="100%" stopColor="#00371A" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="mzPitchBottomGlow" x1="0%" y1="100%" x2="0%" y2="0%">
            <stop offset="0%" stopColor="#22C55E" stopOpacity="0.4" />
            <stop offset="100%" stopColor="#00371A" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M40 120 Q340 42 640 18 L640 180 L40 180 Z" fill="#032815" opacity="0.9" />
        <path d="M80 132 Q360 66 640 46 L640 180 L80 180 Z" fill="#084023" opacity="0.72" />
        <path d="M120 144 Q380 96 640 82 L640 180 L120 180 Z" fill="#0C5630" opacity="0.6" />
        <path d="M100 126 Q370 72 640 54" stroke="#7BF1A8" strokeOpacity="0.22" strokeWidth="1.5" fill="none" />
        <path d="M130 140 Q390 98 640 84" stroke="#E2FFE9" strokeOpacity="0.2" strokeWidth="1.2" fill="none" />
        <polygon points="485,46 180,180 410,180" fill="url(#mzFloodGlow1)" opacity="0.45" />
        <polygon points="300,56 120,180 340,180" fill="url(#mzFloodGlow2)" opacity="0.35" />
        <rect x="0" y="0" width="640" height="180" fill="url(#mzFloodGlow1)" />
        <g fill="#FFFFFF" opacity="0.92">
          <circle cx="480" cy="48" r="3" />
          <circle cx="489" cy="45" r="3.2" />
          <circle cx="498" cy="42" r="3" />
          <circle cx="507" cy="40" r="2.8" />
          <circle cx="516" cy="38" r="2.6" />
          <circle cx="290" cy="56" r="2.3" />
          <circle cx="298" cy="54" r="2.4" />
          <circle cx="306" cy="52" r="2.3" />
          <circle cx="314" cy="50" r="2" />
        </g>
        <rect x="0" y="130" width="640" height="50" fill="url(#mzPitchBottomGlow)" />
        <rect x="0" y="0" width="260" height="180" fill="url(#mzStadiumFadeLeft)" />
      </svg>

      {/* Subtle center dark radial backdrop so the wordmark pops effortlessly */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 46% 85% at 50% 50%, rgba(0,28,14,0.68) 0%, rgba(0,28,14,0) 100%)',
        }}
        aria-hidden="true"
      />

      {onClick ? (
        <button
          onClick={onClick}
          className="relative z-10 w-full h-full flex items-center justify-center gap-2.5 sm:gap-4 px-4 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-[#F5C518]"
        >
          {innerContent}
        </button>
      ) : (
        <div className="relative z-10 w-full h-full flex items-center justify-center gap-2.5 sm:gap-4 px-4">
          {innerContent}
        </div>
      )}
    </div>
  );
};
