import React from 'react';
import { VisualTheme } from '../../types';
import { BrandMark } from './BrandMark';

interface EditorialVisualProps {
  theme: VisualTheme;
  label?: string;
  compact?: boolean;
  className?: string;
  showPlayIcon?: boolean;
}

const THEME_STYLES: Record<VisualTheme, { bg: string; accent: string; line: string; text: string }> = {
  coral: { bg: '#FF4B44', accent: '#C8231C', line: 'rgba(255,255,255,0.22)', text: '#FFFFFF' },
  pitch: { bg: '#064E3B', accent: '#10B981', line: 'rgba(255,255,255,0.18)', text: '#FFFFFF' },
  floodlight: { bg: '#0F172A', accent: '#FF4B44', line: 'rgba(255,255,255,0.16)', text: '#FFFFFF' },
  gold: { bg: '#18181B', accent: '#F59E0B', line: 'rgba(245,158,11,0.28)', text: '#FFFFFF' },
  navy: { bg: '#0B2545', accent: '#38BDF8', line: 'rgba(255,255,255,0.18)', text: '#FFFFFF' },
  crimson: { bg: '#111318', accent: '#FF4B44', line: 'rgba(255,75,68,0.32)', text: '#FFFFFF' },
  emerald: { bg: '#065F46', accent: '#FACC15', line: 'rgba(255,255,255,0.2)', text: '#FFFFFF' },
};

export const EditorialVisual: React.FC<EditorialVisualProps> = ({
  theme,
  label,
  compact = false,
  className = '',
  showPlayIcon = false,
}) => {
  const t = THEME_STYLES[theme] || THEME_STYLES.coral;

  return (
    <div
      className={`relative overflow-hidden select-none flex items-center justify-center ${className}`}
      style={{ backgroundColor: t.bg }}
      aria-hidden="true"
    >
      <svg
        className="absolute inset-0 w-full h-full"
        viewBox="0 0 400 260"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        {/* Diagonal broadcast geometric sweep */}
        <polygon points="240,0 400,0 400,260 150,260" fill={t.accent} opacity="0.28" />
        <polygon points="310,0 400,0 400,260 250,260" fill={t.accent} opacity="0.38" />

        {/* Subtle football pitch geometry */}
        <circle cx="200" cy="130" r="58" stroke={t.line} strokeWidth="2" />
        <circle cx="200" cy="130" r="4" fill={t.line} />
        <line x1="200" y1="0" x2="200" y2="260" stroke={t.line} strokeWidth="1.5" />
        <rect x="16" y="16" width="368" height="228" stroke={t.line} strokeWidth="1.5" />
        <rect x="16" y="70" width="54" height="120" stroke={t.line} strokeWidth="1.5" />
        <rect x="330" y="70" width="54" height="120" stroke={t.line} strokeWidth="1.5" />

        {/* Dynamic speed bars */}
        <line x1="-10" y1="240" x2="110" y2="100" stroke={t.line} strokeWidth="1" />
        <line x1="20" y1="260" x2="140" y2="120" stroke={t.line} strokeWidth="1" />
      </svg>

      {showPlayIcon ? (
        <div className="relative z-10 w-12 h-12 rounded-full bg-white/95 text-[#111318] flex items-center justify-center shadow-md">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
            <polygon points="7,4 20,12 7,20" />
          </svg>
        </div>
      ) : (
        <div className="relative z-10 flex flex-col items-center justify-center text-center px-3">
          {!compact && theme === 'coral' ? (
            <div className="flex flex-col items-center gap-2">
              <BrandMark size={52} />
              <span className="font-display font-extrabold text-white text-4xl tracking-tight leading-none drop-shadow-md">
                {label || 'MOÇAMBOLA'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <BrandMark size={compact ? 18 : 26} color={theme === 'coral' ? '#FFFFFF' : '#FF4B44'} />
              <span
                className={`font-display font-extrabold tracking-tight leading-none ${
                  compact ? 'text-sm' : 'text-2xl'
                }`}
                style={{ color: t.text }}
              >
                {label || 'MOÇAMBOLA'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
