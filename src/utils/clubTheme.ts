export interface ClubLogoTheme {
  primary: string;
  secondary: string;
  headerStart: string;
  headerEnd: string;
  headerText: string;
  labelAccent: string;
  iconBg: string;
  iconText: string;
  rowBg: string;
  rowBorder: string;
  cardBorder: string;
  softSurface: string;
}

export function parseHexRgb(hex: string): { r: number; g: number; b: number } {
  const clean = (hex || '#0B6633').replace('#', '').trim();
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16) || 0,
      g: parseInt(clean[1] + clean[1], 16) || 0,
      b: parseInt(clean[2] + clean[2], 16) || 0,
    };
  }
  if (clean.length === 6) {
    return {
      r: parseInt(clean.slice(0, 2), 16) || 0,
      g: parseInt(clean.slice(2, 4), 16) || 0,
      b: parseInt(clean.slice(4, 6), 16) || 0,
    };
  }
  return { r: 11, g: 102, b: 51 };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixHex(hexA: string, hexB: string, weightB: number): string {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(
    a.r + (b.r - a.r) * w,
    a.g + (b.g - a.g) * w,
    a.b + (b.b - a.b) * w
  );
}

export function hexLuminance(hex: string): number {
  const { r, g, b } = parseHexRgb(hex);
  const [rr, gg, bb] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rr + 0.7152 * gg + 0.0722 * bb;
}

export function buildClubTheme(primaryRaw: string, secondaryRaw: string): ClubLogoTheme {
  const primary = primaryRaw || '#0B6633';
  const secondary = secondaryRaw || '#FFFFFF';
  const pLum = hexLuminance(primary);
  const sLum = hexLuminance(secondary);

  let headerStart = primary;
  if (pLum > 0.78) {
    headerStart = sLum < 0.55 ? secondary : mixHex(primary, '#111318', 0.45);
  }
  const startLum = hexLuminance(headerStart);

  let headerEnd = secondary;
  if (sLum > 0.72 || Math.abs(sLum - startLum) < 0.08) {
    headerEnd =
      startLum > 0.35
        ? mixHex(headerStart, '#0F172A', 0.28)
        : mixHex(headerStart, '#FFFFFF', 0.22);
  }
  const avgLum = (hexLuminance(headerStart) + hexLuminance(headerEnd)) / 2;
  const headerText = avgLum > 0.44 ? '#111318' : '#FFFFFF';

  const labelAccent =
    pLum > 0.42
      ? sLum < 0.38
        ? secondary
        : mixHex(primary, '#111318', 0.48)
      : primary;
  const iconBg = pLum > 0.75 ? labelAccent : primary;
  const iconText = hexLuminance(iconBg) > 0.46 ? '#111318' : '#FFFFFF';

  const rowBg = mixHex('#FFFFFF', labelAccent, 0.08);
  const rowBorder = mixHex('#FFFFFF', labelAccent, 0.22);
  const cardBorder = mixHex('#FFFFFF', labelAccent, 0.30);
  const softSurface = mixHex('#FFFFFF', labelAccent, 0.045);

  return {
    primary,
    secondary,
    headerStart,
    headerEnd,
    headerText,
    labelAccent,
    iconBg,
    iconText,
    rowBg,
    rowBorder,
    cardBorder,
    softSurface,
  };
}
