import React, { useState } from 'react';
import { ShieldStyle } from '../../types';

interface ClubCrestProps {
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  shieldStyle?: ShieldStyle;
  size?: number;
  className?: string;
  clubId?: string;
  logoUrl?: string;
}

function getContrastText(hex: string): string {
  const clean = (hex || '').replace('#', '');
  if (clean.length !== 6) return '#FFFFFF';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.62 ? '#111318' : '#FFFFFF';
}

function normalizeKey(clubId?: string, shortName?: string): string {
  if (clubId) return clubId.trim().toLowerCase();
  return (shortName || '').trim().toLowerCase();
}

/** Match canonical emblem key using clubId first, then shortName fallback */
export function resolveEmblemKey(clubId?: string, shortName?: string): string | null {
  const id = normalizeKey(clubId);
  const sn = normalizeKey(undefined, shortName);

  // Mozambican Clubs — exact ID or shortName matches
  if (id === 'abb' || id === 'abb-f' || sn === 'abb' || sn === 'bbf') return 'abb';
  if (id === 'uds' || sn === 'uds') return 'uds';
  if (id === 'cds' || id === 'cds-f' || sn === 'cds' || sn === 'cdf') return 'cds';
  if (id === 'cfm' || id === 'cfm-f' || sn === 'cfm' || sn === 'fmf') return 'cfm';
  if (id === 'cfb' || id === 'cfb-f' || sn === 'cfb' || sn === 'fbf') return 'cfb';
  if (id === 'cfn' || sn === 'cfn') return 'cfn';
  if (id === 'cfl' || sn === 'cfl') return 'cfl';
  if (id === 'cfna' || sn === 'cfna') return 'cfna';
  if (id === 'max' || id === 'prov-mc-max' || sn === 'max') return 'max';
  if (id === 'bdp' || sn === 'bdp') return 'bdp';
  if (id === 'adp' || sn === 'adp') return 'adp';
  if (id === 'adv' || sn === 'adv') return 'adv';
  if (id === 'chi' || sn === 'chi') return 'chi';
  if (id === 'ldm' || sn === 'ldm') return 'ldm';
  if (id === 'lds' || sn === 'lds') return 'lds';
  if (id === 'tex' || sn === 'tex') return 'tex';
  if (id === 'ddn' || sn === 'ddn') return 'ddn';
  if (id === 'bre' || sn === 'bre') return 'bre';
  if (id === 'mat' || id === 'ii-c-quelimane' || sn === 'mat' || sn === 'mdq') return 'mat';
  if (id === 'inc' || sn === 'inc') return 'inc';
  if (id === 'prov-mc-desp' || sn === 'gdm') return 'gdm';
  if (id === 'prov-mc-estrela' || id === 'ii-c-chimoio' || sn === 'evm' || sn === 'evc') return 'estrela';
  if (id === 'prov-sf-tbeira' || sn === 'txp') return 'txp';
  if (id === 'prov-sf-buzi' || sn === 'spb') return 'spb';
  if (id === 'udd-f' || sn === 'ulf') return 'ulf';
  if (id === 'ael' || sn === 'ael') return 'ael';
  if (id === 'est-f' || sn === 'aef') return 'aef';
  if (id.startsWith('sch-team-') || sn.startsWith('es')) return 'school';
  if (id.startsWith('dist-cb-')) return 'cahora';

  // African Champions League Giants
  if (id === 'caf-ahly' || sn === 'al ahly') return 'ahly';
  if (id === 'caf-zamalek' || sn === 'zamalek') return 'zamalek';
  if (id === 'caf-sundowns' || sn === 'sundowns') return 'sundowns';
  if (id === 'caf-pirates' || sn === 'orlando pirates') return 'pirates';
  if (id === 'caf-chiefs' || sn === 'kaizer chiefs') return 'chiefs';
  if (id === 'caf-raja' || sn === 'raja casablanca') return 'raja';
  if (id === 'caf-wydad' || sn === 'wydad ac') return 'wydad';
  if (id === 'caf-mazembe' || sn === 'tp mazembe') return 'mazembe';
  if (id === 'caf-vita' || sn === 'as vita club') return 'vita';
  if (id === 'caf-esperance' || sn === 'espérance tunis') return 'esperance';
  if (id === 'caf-sahel' || sn === 'étoile du sahel') return 'sahel';
  if (id === 'caf-petro' || sn === 'petro de luanda') return 'petro';
  if (id === 'caf-sagrada' || sn === 'sagrada esperança') return 'sagrada';
  if (id === 'caf-yanga' || sn === 'young africans') return 'yanga';
  if (id === 'caf-simba' || sn === 'simba sc') return 'simba';
  if (id === 'caf-rangers-ng' || sn === 'rangers int.') return 'rangers';
  if (id === 'caf-enyimba' || sn === 'enyimba fc') return 'enyimba';
  if (id === 'caf-mcalger' || sn === 'mc alger') return 'mcalger';
  if (id === 'caf-belouizdad' || sn === 'cr belouizdad') return 'belouizdad';
  if (id === 'caf-asec' || sn === 'asec mimosas') return 'asec';
  if (id === 'caf-kotoko' || sn === 'asante kotoko') return 'kotoko';
  if (id === 'caf-horoya' || sn === 'horoya ac') return 'horoya';
  if (id === 'caf-alhilal' || sn === 'al hilal') return 'alhilal';
  if (id === 'caf-almerreikh' || sn === 'al merreikh') return 'almerreikh';
  if (id === 'caf-redarrows' || sn === 'red arrows') return 'redarrows';
  if (id === 'caf-zesco' || sn === 'zesco united') return 'zesco';
  if (id === 'caf-sanpedro' || sn === 'fc san pédro') return 'sanpedro';
  if (id === 'caf-samartex' || sn === 'fc samartex') return 'samartex';
  if (id === 'caf-victoria' || sn === 'victoria united') return 'victoria';
  if (id === 'caf-coton' || sn === 'coton sport') return 'coton';
  if (id === 'caf-teungueth' || sn === 'teungueth fc') return 'teungueth';
  if (id === 'caf-jaraaf' || sn === 'asc jaraaf') return 'jaraaf';
  if (id === 'caf-milo' || sn === 'milo fc') return 'milo';

  return null;
}

const STAR_PATH = 'M0,-4.2 L1.05,-1.35 L4,-1.35 L1.65,0.45 L2.55,3.4 L0,1.65 L-2.55,3.4 L-1.65,0.45 L-4,-1.35 L-1.05,-1.35 Z';
const CLASSIC_SHIELD = 'M20 2 L35 6.5 V19.5 C35 28.8 28.5 34.9 20 38.2 C11.5 34.9 5 28.8 5 19.5 V6.5 L20 2 Z';

/** Shared locomotive winged wheel icon for all Clube Ferroviário emblems */
function renderFerroviario(code: string, green = '#047857', accent = '#D4AF37', clipId: string) {
  return (
    <>
      <defs>
        <clipPath id={clipId}>
          <path d={CLASSIC_SHIELD} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="40" fill={green} />
        <rect x="0" y="0" width="40" height="9.5" fill="#FFFFFF" />
        <rect x="0" y="9.2" width="40" height="1.5" fill={accent} />
        {/* Stylized vertical rails */}
        <rect x="11" y="10.5" width="2.2" height="28" fill="#FFFFFF" fillOpacity="0.16" />
        <rect x="26.8" y="10.5" width="2.2" height="28" fill="#FFFFFF" fillOpacity="0.16" />
        {/* Locomotive winged wheel motif */}
        <path d="M8,16 L15,17.5 L15,20.5 L9.5,19.5 Z" fill={accent} />
        <path d="M32,16 L25,17.5 L25,20.5 L30.5,19.5 Z" fill={accent} />
        <circle cx="20" cy="18.5" r="5.5" fill="#FFFFFF" stroke={accent} strokeWidth="1.2" />
        <circle cx="20" cy="18.5" r="3" fill={green} />
        <line x1="20" y1="13" x2="20" y2="24" stroke={green} strokeWidth="0.9" />
        <line x1="14.5" y1="18.5" x2="25.5" y2="18.5" stroke={green} strokeWidth="0.9" />
        {/* Top label */}
        <text x="20" y="7.5" textAnchor="middle" fill={green} fontSize="5.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
          CFM · MZ
        </text>
        {/* City code ribbon */}
        <rect x="7" y="25.5" width="26" height="8" rx="1.5" fill="#FFFFFF" />
        <text x="20" y="31.5" textAnchor="middle" fill={green} fontSize={code.length > 3 ? '6.6' : '7.4'} fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.4">
          {code}
        </text>
      </g>
      <path d={CLASSIC_SHIELD} stroke={accent} strokeWidth="1.6" />
      <path d={CLASSIC_SHIELD} stroke="rgba(17,19,24,0.28)" strokeWidth="0.6" />
    </>
  );
}

/** Shared star-ring crest for African & Mozambican teams */
function renderGenericThemed(
  code: string,
  primary: string,
  secondary: string,
  accent: string,
  icon: 'star' | 'wave' | 'eagle' | 'crown' | 'sun' | 'book' | 'dam' | 'anchor',
  clipId: string,
  isCircle = false
) {
  const txt = getContrastText(primary);
  return (
    <>
      <defs>
        <clipPath id={clipId}>
          {isCircle ? <circle cx="20" cy="20" r="17.2" /> : <path d={CLASSIC_SHIELD} />}
        </clipPath>
      </defs>
      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="40" fill={primary} />
        <rect x="0" y="0" width="40" height="10" fill={secondary} opacity="0.92" />
        {icon === 'sun' && (
          <g transform="translate(20,16)">
            <circle r="4.8" fill={accent} />
            {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
              <line key={a} x1="0" y1="-6.2" x2="0" y2="-8.5" stroke={accent} strokeWidth="1.3" strokeLinecap="round" transform={`rotate(${a})`} />
            ))}
          </g>
        )}
        {icon === 'star' && (
          <path d={STAR_PATH} fill={accent} transform="translate(20,14) scale(1.35)" />
        )}
        {icon === 'crown' && (
          <path d="M12,18 L13.5,11 L17,15 L20,9.5 L23,15 L26.5,11 L28,18 Z" fill={accent} />
        )}
        {icon === 'wave' && (
          <>
            <path d="M3,26 Q10,22 17,26 T37,26 V40 H3 Z" fill={secondary} opacity="0.35" />
            <path d="M3,30 Q11,26 19,30 T37,30" fill="none" stroke={accent} strokeWidth="1.8" />
          </>
        )}
        {icon === 'eagle' && (
          <path d="M8,13 Q14,11 20,16 Q26,11 32,13 Q27,18 20,19 Q13,18 8,13 Z" fill={accent} />
        )}
        {icon === 'anchor' && (
          <g transform="translate(20,14.5)" stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round">
            <circle cx="0" cy="-4" r="1.6" />
            <line x1="0" y1="-2.4" x2="0" y2="5" />
            <line x1="-3.2" y1="-0.4" x2="3.2" y2="-0.4" />
            <path d="M-4.5,2.5 Q0,6.5 4.5,2.5" />
          </g>
        )}
        {icon === 'dam' && (
          <g>
            <path d="M9,19 Q20,11 31,19 L31,21 L9,21 Z" fill={secondary} opacity="0.85" />
            <path d="M19,8 L16.5,14.5 H20 L18.5,20 L23.5,12.5 H20 Z" fill={accent} />
          </g>
        )}
        {icon === 'book' && (
          <g transform="translate(20,14)" fill={accent}>
            <path d="M-6,-2 L0,0 L0,4.5 L-6,2.5 Z" />
            <path d="M6,-2 L0,0 L0,4.5 L6,2.5 Z" opacity="0.85" />
          </g>
        )}

        <rect x="6" y="21.5" width="28" height="9.2" rx="1.6" fill={primary} fillOpacity="0.9" stroke={accent} strokeWidth="0.6" />
        <text
          x="20"
          y="28.3"
          textAnchor="middle"
          fill={txt}
          fontSize={code.length > 3 ? '6.6' : '7.9'}
          fontWeight="900"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="0.4"
        >
          {code}
        </text>
      </g>
      {isCircle ? (
        <circle cx="20" cy="20" r="17.2" stroke={accent} strokeWidth="1.6" />
      ) : (
        <path d={CLASSIC_SHIELD} stroke={accent} strokeWidth="1.5" />
      )}
    </>
  );
}

export const OFFICIAL_CLUB_LOGOS: Record<string, string> = {
  abb: '/assets/aistudio/Emblema_dos_Touros_black_bulls_Negros_2017_d878363a.png',
  uds: '/assets/aistudio/Emblema_Uni_o_Desportiva_do_Songo_065c1fa1.png',
  cds: '/assets/aistudio/Emblema_Desportivo_Costa_do_Sol_f5995f9a.png',
  cfm: '/assets/aistudio/Emblema_Ferrovi_rio_de_Maputo1924_em_3D_5b155169.png',
  cfb: '/assets/aistudio/Emblema_Ferrovi_rio_Beira_1924_618511a1.png',
  cfn: '/assets/aistudio/Emblema_do_Clube_Ferrovi_rio_de_Nampula_3554aa96.png',
  cfl: '/assets/aistudio/Emblema_Ferrovi_rio_de_Lichinga_1924_1715faf8.png',
  cfna: '/assets/aistudio/Emblema_do_Clube_Ferrovi_rio_de_Nacala_19125522.png',
  max: '/assets/aistudio/Log_tipo_3D_Maxaquene_Maputo_0a7ad259.png',
  bdp: '/assets/aistudio/Emblema_Desportivo_Pemba_Ba_a_FC_425293c4.png',
  adp: '/assets/aistudio/Emblema_Desportivo_Pemba_em_3D_cb19d5b1.png',
  adv: '/assets/aistudio/Emblema_Futebol_stico_ADV_geschniegelt_39fbd731.png',
  chi: '/assets/aistudio/Emblema_do_Clube_dos_Desportos_de_Chingale_631a4372.png',
  lds: '/assets/aistudio/Emblema_3D_da_Liga_Desportiva_de_Sofala_f042d1a6.png',
  ldm: '/assets/aistudio/LDM_75164bd8.png',
  txp: '/assets/aistudio/Grupo_Desportivo_T_xtil_do_P_ngu___GDTP__8bf1f345.png',
  ael: '/assets/aistudio/Clube_de_Desporto__guias_Especiais_e1bdd660.png',
  aef: '/assets/aistudio/Clube_de_Desporto__guias_Especiais_e1bdd660.png',
  inc: '/assets/aistudio/Grupo_Desportivo_da_Incom_ti_de_Xinavane_2c8b4633.png',
};



export const ClubCrest: React.FC<ClubCrestProps> = ({
  shortName,
  primaryColor,
  secondaryColor,
  shieldStyle = 'classic',
  size = 24,
  className = '',
  clubId,
  logoUrl,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const clipId = React.useId().replace(/:/g, '');
  const label = (shortName || 'CLB').slice(0, 4).toUpperCase();
  const key = resolveEmblemKey(clubId, shortName);
  // Prefer official registered 3D emblem map so stale cached URLs never override the official logos
  const officialUrl = key ? OFFICIAL_CLUB_LOGOS[key] : undefined;
  const effectiveLogoUrl = officialUrl || logoUrl;

  React.useEffect(() => {
    setImgFailed(false);
  }, [effectiveLogoUrl]);

  // Official club logo renders eagerly so it appears immediately on page open
  if (effectiveLogoUrl && !imgFailed) {
    return (
      <img
        src={effectiveLogoUrl}
        alt={`Logótipo oficial ${shortName}`}
        width={size}
        height={size}
        loading="eager"
        decoding="sync"
        fetchPriority="high"
        onError={() => setImgFailed(true)}
        className={`relative shrink-0 object-contain rounded-[4px] bg-white drop-shadow-xs transition-transform duration-200 ease-out hover:scale-125 hover:z-20 hover:drop-shadow-md ${className}`}
        style={{ width: size, height: size, padding: size >= 44 ? 2 : 1 }}
      />
    );
  }

  const renderBespoke = (): React.ReactNode | null => {
    switch (key) {
      case 'abb':
        // Associação Black Bulls — iconic black & gold circular crest with stylized gold bull horns
        return (
          <>
            <circle cx="20" cy="20" r="17.5" fill="#0B0D12" stroke="#D4AF37" strokeWidth="2.2" />
            <circle cx="20" cy="20" r="14.2" fill="none" stroke="#D4AF37" strokeWidth="0.7" opacity="0.65" />
            {/* Stylized gold bull horns + head */}
            <path d="M9.5,11.5 Q10,18 15.5,19.5 L16.2,17 Q13,15.8 12.2,11 Z" fill="#D4AF37" />
            <path d="M30.5,11.5 Q30,18 24.5,19.5 L23.8,17 Q27,15.8 27.8,11 Z" fill="#D4AF37" />
            <path d="M15,15 L20,13.5 L25,15 L23.4,23.2 L20,25.2 L16.6,23.2 Z" fill="#D4AF37" />
            <circle cx="18.1" cy="18.3" r="0.9" fill="#0B0D12" />
            <circle cx="21.9" cy="18.3" r="0.9" fill="#0B0D12" />
            <path d="M18.4,22.2 Q20,23.6 21.6,22.2" fill="none" stroke="#0B0D12" strokeWidth="1" strokeLinecap="round" />
            <text x="20" y="32.2" textAnchor="middle" fill="#FDE047" fontSize="6.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.8">
              ABB
            </text>
            <path d={STAR_PATH} fill="#D4AF37" transform="translate(20,7.8) scale(0.55)" />
          </>
        );

      case 'uds':
        // União Desportiva do Songo — amber/black shield with Cahora-Bassa dam & lightning bolt
        return (
          <>
            <defs>
              <clipPath id={clipId}><path d={CLASSIC_SHIELD} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="0" y="0" width="40" height="40" fill="#F59E0B" />
              <rect x="11" y="0" width="5" height="40" fill="#111827" />
              <rect x="24" y="0" width="5" height="40" fill="#111827" />
              <rect x="0" y="0" width="40" height="10" fill="#111827" />
              {/* Dam arch + lightning energy bolt */}
              <path d="M6,24 Q20,17 34,24 V27 H6 Z" fill="#111827" />
              <path d="M21.2,9 L15.5,17.2 H19.6 L18.2,23.2 L24.8,14.8 H20.4 Z" fill="#FEF08A" stroke="#111827" strokeWidth="0.7" />
              <text x="20" y="7.5" textAnchor="middle" fill="#FBBF24" fontSize="5.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.6">
                SONGO
              </text>
              <rect x="8" y="27" width="24" height="7.8" rx="1.2" fill="#111827" />
              <text x="20" y="33.1" textAnchor="middle" fill="#FDE047" fontSize="7.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.6">
                UDS
              </text>
            </g>
            <path d={CLASSIC_SHIELD} stroke="#111827" strokeWidth="1.8" />
          </>
        );

      case 'cds':
        // CD Costa do Sol — iconic blue/yellow crest with radiant sun & Indian Ocean waves
        return (
          <>
            <defs>
              <clipPath id={clipId}><path d={CLASSIC_SHIELD} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="0" y="0" width="40" height="40" fill="#0B3B8C" />
              <rect x="0" y="0" width="40" height="19.5" fill="#FACC15" />
              {/* Radiant golden/amber sun */}
              <g transform="translate(20,19.5)">
                <circle r="7.5" fill="#EA580C" opacity="0.22" />
                <circle r="6" fill="#F59E0B" />
                {[-75, -50, -25, 0, 25, 50, 75].map((a) => (
                  <line key={a} x1="0" y1="-7.2" x2="0" y2="-11" stroke="#B45309" strokeWidth="1.25" strokeLinecap="round" transform={`rotate(${a})`} />
                ))}
              </g>
              {/* Ocean waves */}
              <path d="M0,21 Q7,18 14,21 T28,21 T42,21 V40 H0 Z" fill="#0B3B8C" />
              <path d="M2,24 Q9,21.5 16,24 T30,24 T40,24" fill="none" stroke="#93C5FD" strokeWidth="1.3" />
              <path d="M2,27.5 Q9,25 16,27.5 T30,27.5 T40,27.5" fill="none" stroke="#FACC15" strokeWidth="1.1" />
              <text x="20" y="7.5" textAnchor="middle" fill="#0B3B8C" fontSize="5.2" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
                {clubId === 'cds-f' ? 'FEMININO' : '1955'}
              </text>
              <rect x="8.5" y="29" width="23" height="6.8" rx="1.2" fill="#FACC15" />
              <text x="20" y="34.4" textAnchor="middle" fill="#0B3B8C" fontSize="6.7" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
                {clubId === 'cds-f' ? 'CDF' : 'CDS'}
              </text>
            </g>
            <path d={CLASSIC_SHIELD} stroke="#0B3B8C" strokeWidth="1.6" />
          </>
        );

      case 'cfm':
        return renderFerroviario(clubId === 'cfm-f' ? 'FMF' : 'CFM', '#047857', '#D4AF37', clipId);
      case 'cfb':
        return renderFerroviario(clubId === 'cfb-f' ? 'FBF' : 'CFB', '#065F46', '#FBBF24', clipId);
      case 'cfn':
        return renderFerroviario('CFN', '#15803D', '#E5E7EB', clipId);
      case 'cfl':
        return renderFerroviario('CFL', '#166534', '#FACC15', clipId);
      case 'cfna':
        return renderFerroviario('CFNA', '#047857', '#93C5FD', clipId);

      case 'max':
        // Clube de Desportos Maxaquene — classic tricolor red/white/black sash + star
        return (
          <>
            <defs>
              <clipPath id={clipId}><path d={CLASSIC_SHIELD} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="0" y="0" width="40" height="40" fill="#B91C1C" />
              <polygon points="-4,33 33,-4 44,7 7,44" fill="#FFFFFF" />
              <polygon points="4,37 37,4 40,7 7,40" fill="#111827" opacity="0.88" />
              <path d={STAR_PATH} fill="#FACC15" transform="translate(12,10.5) scale(0.95)" />
              <rect x="7" y="16.5" width="26" height="9" rx="1.5" fill="#7F1D1D" stroke="#FFFFFF" strokeWidth="0.8" />
              <text x="20" y="23.2" textAnchor="middle" fill="#FFFFFF" fontSize="7.6" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
                MAX
              </text>
              <text x="20" y="32.5" textAnchor="middle" fill="#FFFFFF" fontSize="4.8" fontWeight="800" fontFamily="Barlow Condensed, sans-serif">
                1920
              </text>
            </g>
            <path d={CLASSIC_SHIELD} stroke="#111827" strokeWidth="1.5" />
          </>
        );

      case 'bdp':
        return (
          <>
            <circle cx="20" cy="20" r="17.5" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.8" />
            <circle cx="20" cy="20" r="14.2" fill="#FFFFFF" stroke="#0284C7" strokeWidth="1" />
            <path d="M7,21 Q13.5,16 20,21 T33,21 V34 H7 Z" fill="#0284C7" />
            <path d="M9,24.5 Q14.5,21 20,24.5 T31,24.5" fill="none" stroke="#E0F2FE" strokeWidth="1.4" />
            <g transform="translate(20,12.5)" stroke="#0C4A6E" strokeWidth="1.5" fill="none">
              <circle cx="0" cy="-3" r="1.4" />
              <line x1="0" y1="-1.6" x2="0" y2="4.2" />
              <path d="M-4,1.8 Q0,5.2 4,1.8" />
            </g>
            <text x="20" y="31.3" textAnchor="middle" fill="#FFFFFF" fontSize="6.7" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
              BDP
            </text>
          </>
        );

      case 'adp':
        return renderGenericThemed('ADP', '#0369A1', '#FFFFFF', '#FDE047', 'star', clipId, false);

      case 'adv':
        return renderGenericThemed('ADV', '#0C4A6E', '#38BDF8', '#FACC15', 'wave', clipId, false);

      case 'chi':
        // Chingale de Tete — crimson/white shield with Zambezi bridge arch
        return (
          <>
            <defs>
              <clipPath id={clipId}><path d={CLASSIC_SHIELD} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="0" y="0" width="40" height="40" fill="#B91C1C" />
              <rect x="0" y="0" width="40" height="10" fill="#FFFFFF" />
              {/* Zambezi suspension bridge arch */}
              <path d="M6,20 Q20,8 34,20" fill="none" stroke="#FFFFFF" strokeWidth="1.8" />
              <line x1="12" y1="15.2" x2="12" y2="20" stroke="#FFFFFF" strokeWidth="0.9" />
              <line x1="20" y1="11.5" x2="20" y2="20" stroke="#FFFFFF" strokeWidth="0.9" />
              <line x1="28" y1="15.2" x2="28" y2="20" stroke="#FFFFFF" strokeWidth="0.9" />
              <rect x="5" y="19.5" width="30" height="1.8" fill="#FDE047" />
              <text x="20" y="7.4" textAnchor="middle" fill="#B91C1C" fontSize="5.2" fontWeight="900" fontFamily="Barlow Condensed, sans-serif">
                TETE
              </text>
              <rect x="8" y="23.5" width="24" height="8" rx="1.4" fill="#7F1D1D" stroke="#FFFFFF" strokeWidth="0.7" />
              <text x="20" y="29.8" textAnchor="middle" fill="#FFFFFF" fontSize="7.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
                CHI
              </text>
            </g>
            <path d={CLASSIC_SHIELD} stroke="#7F1D1D" strokeWidth="1.6" />
          </>
        );

      case 'lds':
        return renderGenericThemed('LDS', '#047857', '#FFFFFF', '#FBBF24', 'crown', clipId, false);
      case 'ldm':
        return renderGenericThemed('LDM', '#1E3A8A', '#38BDF8', '#FACC15', 'crown', clipId, true);
      case 'tex':
        return renderGenericThemed('TEX', '#DC2626', '#111827', '#FDE047', 'star', clipId, false);
      case 'ddn':
        return renderGenericThemed('DDN', '#1D4ED8', '#FACC15', '#FFFFFF', 'anchor', clipId, false);
      case 'bre':
        return renderGenericThemed('BRE', '#059669', '#09090B', '#D4AF37', 'star', clipId, true);
      case 'mat':
        return renderGenericThemed(label.slice(0, 3), '#991B1B', '#FDE047', '#FDE047', 'star', clipId, false);
      case 'inc':
        return renderGenericThemed('INC', '#2563EB', '#FFFFFF', '#FDE047', 'wave', clipId, false);
      case 'gdm':
        return renderGenericThemed('GDM', '#991B1B', '#111827', '#FDE047', 'eagle', clipId, false);
      case 'estrela':
        return renderGenericThemed(label.slice(0, 3), '#DC2626', '#FFFFFF', '#FDE047', 'star', clipId, false);
      case 'txp':
        return renderGenericThemed('TXP', '#047857', '#FDE047', '#FFFFFF', 'star', clipId, false);
      case 'spb':
        return renderGenericThemed('SPB', '#15803D', '#FFFFFF', '#FDE047', 'crown', clipId, false);
      case 'ulf':
        return renderGenericThemed('ULF', '#BE123C', '#FFFFFF', '#FDE047', 'star', clipId, false);
      case 'aef':
        return renderGenericThemed('AEF', '#6D28D9', '#FFFFFF', '#FDE047', 'eagle', clipId, false);
      case 'school':
        return renderGenericThemed(label.slice(0, 4), primaryColor, secondaryColor, '#FDE047', 'book', clipId, false);
      case 'cahora':
        return renderGenericThemed(label.slice(0, 3), primaryColor, secondaryColor, '#FDE047', 'dam', clipId, false);

      // African Champions League bespoke crests
      case 'ahly':
        return renderGenericThemed('ASC', '#DC2626', '#FFFFFF', '#FACC15', 'eagle', clipId, false);
      case 'zamalek':
        return (
          <>
            <circle cx="20" cy="20" r="17.2" fill="#FFFFFF" stroke="#DC2626" strokeWidth="2" />
            <rect x="3" y="13.5" width="34" height="3.2" fill="#DC2626" />
            <rect x="3" y="23.3" width="34" height="3.2" fill="#DC2626" />
            <path d={STAR_PATH} fill="#DC2626" transform="translate(20,8.5) scale(0.8)" />
            <text x="20" y="22.4" textAnchor="middle" fill="#111827" fontSize="6.6" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
              ZSC
            </text>
          </>
        );
      case 'sundowns':
        return renderGenericThemed('MSFC', '#FBBF24', '#1E3A8A', '#059669', 'sun', clipId, false);
      case 'pirates':
        return renderGenericThemed('OPFC', '#111827', '#FFFFFF', '#DC2626', 'star', clipId, true);
      case 'chiefs':
        return renderGenericThemed('KCFC', '#F59E0B', '#111827', '#FFFFFF', 'eagle', clipId, false);
      case 'raja':
        return renderGenericThemed('RCA', '#047857', '#FFFFFF', '#FACC15', 'eagle', clipId, true);
      case 'wydad':
        return renderGenericThemed('WAC', '#DC2626', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'mazembe':
        return (
          <>
            <defs>
              <clipPath id={clipId}><path d={CLASSIC_SHIELD} /></clipPath>
            </defs>
            <g clipPath={`url(#${clipId})`}>
              <rect x="0" y="0" width="40" height="40" fill="#111827" />
              <rect x="10" y="0" width="4.5" height="40" fill="#FFFFFF" />
              <rect x="18" y="0" width="4.5" height="40" fill="#FFFFFF" />
              <rect x="26" y="0" width="4.5" height="40" fill="#FFFFFF" />
              <path d={STAR_PATH} fill="#FACC15" transform="translate(20,10.5) scale(1)" />
              <rect x="7" y="17.5" width="26" height="9.2" rx="1.6" fill="#111827" stroke="#FACC15" strokeWidth="1" />
              <text x="20" y="24.5" textAnchor="middle" fill="#FFFFFF" fontSize="7.4" fontWeight="900" fontFamily="Barlow Condensed, sans-serif" letterSpacing="0.5">
                TPM
              </text>
            </g>
            <path d={CLASSIC_SHIELD} stroke="#FACC15" strokeWidth="1.6" />
          </>
        );
      case 'vita':
        return renderGenericThemed('ASV', '#059669', '#111827', '#FACC15', 'crown', clipId, true);
      case 'esperance':
        return renderGenericThemed('EST', '#DC2626', '#FACC15', '#111827', 'star', clipId, false);
      case 'sahel':
        return renderGenericThemed('ESS', '#DC2626', '#FFFFFF', '#FACC15', 'star', clipId, true);
      case 'petro':
        return renderGenericThemed('APL', '#FACC15', '#DC2626', '#1E3A8A', 'sun', clipId, false);
      case 'sagrada':
        return renderGenericThemed('SEFC', '#15803D', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'yanga':
        return renderGenericThemed('YANGA', '#15803D', '#FACC15', '#111827', 'star', clipId, true);
      case 'simba':
        return renderGenericThemed('SSC', '#DC2626', '#FFFFFF', '#FACC15', 'crown', clipId, false);
      case 'rangers':
        return renderGenericThemed('RFC', '#DC2626', '#FFFFFF', '#1E3A8A', 'star', clipId, false);
      case 'enyimba':
        return renderGenericThemed('EFC', '#1D4ED8', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'mcalger':
        return renderGenericThemed('MCA', '#059669', '#DC2626', '#FFFFFF', 'star', clipId, true);
      case 'belouizdad':
        return renderGenericThemed('CRB', '#DC2626', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'asec':
        return renderGenericThemed('ASEC', '#FACC15', '#111827', '#FFFFFF', 'star', clipId, false);
      case 'kotoko':
        return renderGenericThemed('AKFC', '#DC2626', '#FFFFFF', '#FACC15', 'eagle', clipId, true);
      case 'horoya':
        return renderGenericThemed('HAC', '#DC2626', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'alhilal':
        return renderGenericThemed('HILAL', '#1D4ED8', '#FFFFFF', '#FACC15', 'star', clipId, true);
      case 'almerreikh':
        return renderGenericThemed('MER', '#B91C1C', '#FACC15', '#FFFFFF', 'star', clipId, false);
      case 'redarrows':
        return renderGenericThemed('RAFC', '#DC2626', '#111827', '#FACC15', 'eagle', clipId, false);
      case 'zesco':
        return renderGenericThemed('ZESCO', '#F59E0B', '#111827', '#FFFFFF', 'dam', clipId, false);
      case 'sanpedro':
        return renderGenericThemed('FCSP', '#EA580C', '#111827', '#FFFFFF', 'anchor', clipId, false);
      case 'samartex':
        return renderGenericThemed('FCSM', '#15803D', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'victoria':
        return renderGenericThemed('VUFC', '#1D4ED8', '#FACC15', '#FFFFFF', 'star', clipId, false);
      case 'coton':
        return renderGenericThemed('CSFC', '#047857', '#FFFFFF', '#FACC15', 'star', clipId, false);
      case 'teungueth':
        return renderGenericThemed('TFC', '#1E3A8A', '#FACC15', '#FFFFFF', 'wave', clipId, false);
      case 'jaraaf':
        return renderGenericThemed('ASCJ', '#047857', '#FFFFFF', '#FACC15', 'star', clipId, true);
      case 'milo':
        return renderGenericThemed('MFC', '#1D4ED8', '#FACC15', '#FFFFFF', 'star', clipId, false);
      default:
        return null;
    }
  };

  const bespoke = renderBespoke();
  if (bespoke) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`relative shrink-0 transition-transform duration-200 ease-out hover:scale-125 hover:z-20 hover:drop-shadow-md ${className}`}
        aria-label={`Emblema ${shortName || label}`}
        role="img"
      >
        {bespoke}
      </svg>
    );
  }

  // Fallback high-craft heraldic emblem for custom/district clubs
  const isCircle = shieldStyle === 'circle';
  const textColor = getContrastText(primaryColor);
  const short3 = label.slice(0, 3);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`relative shrink-0 transition-transform duration-200 ease-out hover:scale-125 hover:z-20 hover:drop-shadow-md ${className}`}
      aria-label={`Emblema ${short3}`}
      role="img"
    >
      <defs>
        <clipPath id={clipId}>
          {isCircle ? <circle cx="20" cy="20" r="17" /> : <path d={CLASSIC_SHIELD} />}
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="40" height="40" fill={primaryColor} />

        {shieldStyle === 'stripes' && (
          <>
            <rect x="11" y="0" width="5" height="40" fill={secondaryColor} opacity="0.9" />
            <rect x="24" y="0" width="5" height="40" fill={secondaryColor} opacity="0.9" />
          </>
        )}

        {shieldStyle === 'halves' && (
          <rect x="20" y="0" width="20" height="40" fill={secondaryColor} opacity="0.92" />
        )}

        {shieldStyle === 'sash' && (
          <polygon points="-4,32 32,-4 44,8 8,44" fill={secondaryColor} opacity="0.92" />
        )}

        {shieldStyle === 'chevron' && (
          <polygon points="0,12 20,24 40,12 40,21 20,33 0,21" fill={secondaryColor} opacity="0.9" />
        )}

        {shieldStyle === 'classic' && (
          <rect x="0" y="0" width="40" height="11" fill={secondaryColor} opacity="0.9" />
        )}

        {isCircle && (
          <circle cx="20" cy="20" r="13" fill="none" stroke={secondaryColor} strokeWidth="2.5" opacity="0.9" />
        )}

        <rect
          x="6"
          y="15"
          width="28"
          height="11"
          rx="2"
          fill={primaryColor}
          fillOpacity="0.94"
          stroke={secondaryColor}
          strokeWidth="0.6"
        />
        <text
          x="20"
          y="23.2"
          textAnchor="middle"
          fill={textColor}
          fontSize="8.5"
          fontWeight="900"
          fontFamily="Barlow Condensed, sans-serif"
          letterSpacing="0.4"
        >
          {short3}
        </text>
      </g>

      {isCircle ? (
        <circle cx="20" cy="20" r="17" stroke="rgba(17,19,24,0.22)" strokeWidth="1.4" />
      ) : (
        <path d={CLASSIC_SHIELD} stroke="rgba(17,19,24,0.22)" strokeWidth="1.4" />
      )}
    </svg>
  );
};
