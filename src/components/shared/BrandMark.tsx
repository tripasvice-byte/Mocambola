import React, { useEffect, useRef, useState } from 'react';

interface BrandMarkProps {
  size?: number;
  className?: string;
  color?: string;
}

export const BrandMark: React.FC<BrandMarkProps> = ({
  size = 32,
  className = '',
}) => (
  <img
    src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
    alt="Moçambola Logo"
    width={size}
    height={size}
    className={`object-contain shrink-0 rounded-[4px] bg-white/95 p-0.5 shadow-xs ${className}`}
    style={{ width: size, height: size }}
    referrerPolicy="no-referrer"
  />
);

export const MocambolaWordmark: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [isShooting, setIsShooting] = useState<boolean>(false);
  const isShootingRef = useRef(false);

  useEffect(() => {
    isShootingRef.current = isShooting;
  }, [isShooting]);

  const triggerRemate = () => {
    if (isShootingRef.current) return;
    setIsShooting(true);
    isShootingRef.current = true;

    window.setTimeout(() => {
      setIsShooting(false);
      isShootingRef.current = false;
    }, 1450);
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!isShootingRef.current) {
        triggerRemate();
      }
    }, 10000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span
      dir="ltr"
      className={`relative inline-flex items-center font-display font-extrabold italic tracking-tight uppercase leading-none select-none ${className}`}
    >
      {/* Styles for the realistic remate shot trajectory, fast 3D spin, and landing bounce */}
      <style>{`
        @keyframes mocambolaRemate {
          0% {
            transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.55));
          }
          7% {
            /* Impact recoil / kick windup */
            transform: translate3d(-0.14em, 0.08em, 0) rotate(-24deg) scale(0.86, 1.06);
          }
          20% {
            /* Explosive strike launch with forward velocity */
            transform: translate3d(0.9em, -2.1em, 0) rotate(260deg) scale(1.38);
            filter: drop-shadow(0 10px 18px rgba(0,0,0,0.35));
          }
          38% {
            /* High apex of the shot in 3D space */
            transform: translate3d(2.2em, -3.4em, 0) rotate(640deg) scale(1.55);
            filter: drop-shadow(0 16px 26px rgba(0,0,0,0.28));
          }
          54% {
            /* Powerful curving trajectory */
            transform: translate3d(2.6em, -2.1em, 0) rotate(940deg) scale(1.3);
            filter: drop-shadow(0 10px 18px rgba(0,0,0,0.32));
          }
          70% {
            /* Rapid return arc towards slot */
            transform: translate3d(1.1em, -0.6em, 0) rotate(1200deg) scale(1.08);
          }
          84% {
            /* Landing impact between B and L */
            transform: translate3d(0, 0.06em, 0) rotate(1440deg) scale(1.14, 0.86);
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.6));
          }
          92% {
            /* Subtle elastic rebound */
            transform: translate3d(0, -0.08em, 0) rotate(1440deg) scale(0.97, 1.02);
          }
          100% {
            /* Fully returned to home position */
            transform: translate3d(0, 0, 0) rotate(1440deg) scale(1);
            filter: drop-shadow(0 2px 4px rgba(0,0,0,0.55));
          }
        }

        @keyframes mocambolaShadowRemate {
          0% {
            transform: translateX(-50%) scale(1);
            opacity: 0.65;
          }
          7% {
            transform: translateX(-50%) scale(1.15);
            opacity: 0.8;
          }
          20% {
            transform: translateX(-50%) scale(0.48);
            opacity: 0.25;
          }
          38% {
            transform: translateX(-50%) scale(0.28);
            opacity: 0.1;
          }
          54% {
            transform: translateX(-50%) scale(0.42);
            opacity: 0.18;
          }
          70% {
            transform: translateX(-50%) scale(0.65);
            opacity: 0.38;
          }
          84% {
            transform: translateX(-50%) scale(1.2);
            opacity: 0.85;
          }
          92% {
            transform: translateX(-50%) scale(0.92);
            opacity: 0.58;
          }
          100% {
            transform: translateX(-50%) scale(1);
            opacity: 0.65;
          }
        }

        @keyframes kickerKick {
          0%, 100% { transform: translate(0, 0); }
          8% { transform: translate(-0.06em, 0.03em); color: #F5C518; }
          22% { transform: translate(0.04em, -0.02em); color: #F5C518; }
          35% { transform: translate(0, 0); }
        }
      `}</style>

      {/* M O Ç A M */}
      <span className="inline-block">M</span>
      <span className="inline-block">O</span>
      <span className="inline-block">Ç</span>
      <span className="inline-block">A</span>
      <span className="inline-block">M</span>

      {/* B (Kicker letter with kick animation on shot) */}
      <span
        className="inline-block transition-transform duration-200"
        style={
          isShooting
            ? { animation: 'kickerKick 1400ms ease-out' }
            : undefined
        }
      >
        B
      </span>

      {/* Official Moçambola FMF 2027/2028 Ball (-25% reduced size: 0.79em) */}
      <span
        onClick={triggerRemate}
        title="Moçambola · Clique para rematar a bola!"
        role="button"
        tabIndex={0}
        aria-label="Bola Oficial Moçambola FMF 2027/2028 - Clique para rematar"
        className="relative inline-flex items-center justify-center ms-[0.18em] me-[0.06em] cursor-pointer align-middle select-none group"
        style={{
          width: '0.79em',
          height: '0.79em',
        }}
      >
        {/* Dynamic shadow under ball responding to height during remate */}
        <span
          className="absolute -bottom-[0.06em] left-1/2 -translate-x-1/2 rounded-full bg-black/60 blur-[1px] pointer-events-none"
          style={{
            width: '0.64em',
            height: '0.17em',
            animation: isShooting ? 'mocambolaShadowRemate 1400ms cubic-bezier(0.25, 1, 0.5, 1) forwards' : undefined,
          }}
          aria-hidden="true"
        />

        {/* The Official Ball with Remate trajectory & 3D spin */}
        <img
          src="/assets/aistudio/image_1bfd418c.png"
          alt="Bola Moçambola FMF"
          className="w-full h-full object-contain shrink-0 group-hover:scale-110 active:scale-95 transition-transform select-none"
          style={{
            animation: isShooting ? 'mocambolaRemate 1400ms cubic-bezier(0.22, 1, 0.36, 1) forwards' : undefined,
            willChange: 'transform',
          }}
          draggable={false}
        />
      </span>

      {/* L and A */}
      <span
        className="inline-block transition-transform duration-200"
        style={
          isShooting
            ? {
                animation: 'kickerKick 1400ms ease-out 100ms',
              }
            : undefined
        }
      >
        L
      </span>
      <span className="inline-block">A</span>
    </span>
  );
};
