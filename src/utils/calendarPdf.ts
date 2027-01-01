import { Club, Competition, Gender, Match, SportType, Stadium } from '../types';

export interface CalendarSportMeta {
  id: SportType;
  label: string;
  shortLabel: string;
  description: string;
  order: number;
  accentHex: string;
  badgeClass: string;
}

export const CALENDAR_SPORTS: Record<SportType, CalendarSportMeta> = {
  futebol: {
    id: 'futebol',
    label: 'Futebol',
    shortLabel: 'Futebol',
    description: 'Calendários oficiais de Futebol separados por género, divisão e época.',
    order: 1,
    accentHex: '#0B6633',
    badgeClass: 'bg-[#0B6633] text-white',
  },
  basquetebol: {
    id: 'basquetebol',
    label: 'Basquetebol',
    shortLabel: 'Basquetebol',
    description: 'Calendários oficiais de Basquetebol separados por género, divisão e época.',
    order: 2,
    accentHex: '#C2410C',
    badgeClass: 'bg-[#C2410C] text-white',
  },
  futsal: {
    id: 'futsal',
    label: 'Futsal',
    shortLabel: 'Futsal',
    description: 'Calendários oficiais de Futsal separados por género, divisão e época.',
    order: 3,
    accentHex: '#0B4A9E',
    badgeClass: 'bg-[#0B4A9E] text-white',
  },
};

export const CALENDAR_GENDERS: { id: Exclude<Gender, 'Misto'>; label: string; description: string }[] = [
  {
    id: 'Masculino',
    label: 'Masculino',
    description: 'Competições exclusivamente masculinas.',
  },
  {
    id: 'Feminino',
    label: 'Feminino',
    description: 'Competições exclusivamente femininas.',
  },
];

export interface CalendarDivisionMeta {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  order: number;
  accentHex: string;
  badgeClass: string;
}

export const CALENDAR_DIVISIONS: Record<string, CalendarDivisionMeta> = {
  i_divisao: {
    id: 'i_divisao',
    label: '1.ª Divisão',
    shortLabel: '1.ª Divisão',
    description: 'Calendário exclusivo da principal divisão nacional.',
    order: 1,
    accentHex: '#0B6633',
    badgeClass: 'bg-[#0B6633] text-white',
  },
  ii_divisao: {
    id: 'ii_divisao',
    label: '2.ª Divisão',
    shortLabel: '2.ª Divisão',
    description: 'Calendário exclusivo da segunda divisão nacional.',
    order: 2,
    accentHex: '#0B4A9E',
    badgeClass: 'bg-[#0B4A9E] text-white',
  },
  iii_divisao: {
    id: 'iii_divisao',
    label: '3.ª Divisão',
    shortLabel: '3.ª Divisão',
    description: 'Calendário exclusivo da terceira divisão.',
    order: 3,
    accentHex: '#0F766E',
    badgeClass: 'bg-[#0F766E] text-white',
  },
  regional: {
    id: 'regional',
    label: 'Fase Zonal / Regional',
    shortLabel: 'Regional',
    description: 'Poule de apuramento regional (Norte, Centro e Sul).',
    order: 4,
    accentHex: '#1D4ED8',
    badgeClass: 'bg-[#1D4ED8] text-white',
  },
  provincial: {
    id: 'provincial',
    label: 'Campeonatos Provinciais',
    shortLabel: 'Provincial',
    description: 'Fases provinciais organizadas pelas Associações Provinciais.',
    order: 5,
    accentHex: '#047857',
    badgeClass: 'bg-[#047857] text-white',
  },
  taca: {
    id: 'taca',
    label: 'Taça',
    shortLabel: 'Taça',
    description: 'Competição nacional a eliminar.',
    order: 6,
    accentHex: '#B45309',
    badgeClass: 'bg-[#B45309] text-white',
  },
  formacao: {
    id: 'formacao',
    label: 'Formação',
    shortLabel: 'Formação',
    description: 'Competições de escalões de formação.',
    order: 7,
    accentHex: '#4338CA',
    badgeClass: 'bg-[#4338CA] text-white',
  },
  distrital: {
    id: 'distrital',
    label: 'Jogos Distritais',
    shortLabel: 'Distrital',
    description: 'Campeonatos distritais de base.',
    order: 8,
    accentHex: '#64748B',
    badgeClass: 'bg-[#475569] text-white',
  },
  escolar: {
    id: 'escolar',
    label: 'Jogos Escolares',
    shortLabel: 'Escolar',
    description: 'Torneios e festivais inter-escolares.',
    order: 9,
    accentHex: '#475569',
    badgeClass: 'bg-[#475569] text-white',
  },
  particular: {
    id: 'particular',
    label: 'Torneios & Particulares',
    shortLabel: 'Particulares',
    description: 'Jogos amigáveis e torneios especiais internos.',
    order: 10,
    accentHex: '#334155',
    badgeClass: 'bg-[#334155] text-white',
  },
};

export function resolveCalendarSport(comp?: Competition): SportType {
  if (!comp) return 'futebol';
  if (comp.sport === 'basquetebol' || comp.sport === 'futsal' || comp.sport === 'futebol') {
    return comp.sport;
  }
  const hay = `${comp.id} ${comp.name} ${comp.shortName}`.toLowerCase();
  if (hay.includes('basket') || hay.includes('basquet') || hay.includes('lnb')) {
    return 'basquetebol';
  }
  if (hay.includes('futsal')) {
    return 'futsal';
  }
  return 'futebol';
}

export function resolveCalendarGender(comp?: Competition): Exclude<Gender, 'Misto'> {
  if (!comp) return 'Masculino';
  if (comp.gender === 'Feminino' || comp.category === 'feminino') return 'Feminino';
  const hay = `${comp.id} ${comp.name}`.toLowerCase();
  if (hay.includes('-fem-') || hay.includes('feminino') || hay.includes('feminina')) {
    return 'Feminino';
  }
  return 'Masculino';
}

export function resolveCalendarDivision(comp?: Competition): string {
  if (!comp) return 'i_divisao';
  if (comp.divisionTier === 'i_divisao') return 'i_divisao';
  if (comp.divisionTier === 'ii_divisao') return 'ii_divisao';
  if (comp.divisionTier === 'iii_divisao') return 'iii_divisao';
  if (comp.divisionTier === 'regional') return 'regional';
  if (comp.divisionTier === 'provincial') return 'provincial';
  if (comp.divisionTier === 'distrital') return 'distrital';
  if (comp.divisionTier === 'taca') return 'taca';
  if (comp.divisionTier === 'especial') return 'particular';

  if (comp.category === 'taca') return 'taca';
  if (comp.category === 'formacao') return 'formacao';
  if (comp.category === 'escolar') return 'escolar';
  if (comp.category === 'distrital') return 'distrital';
  if (comp.category === 'provincial') return 'provincial';
  if (comp.category === 'regional') return 'regional';
  if (comp.category === 'particular') return 'particular';
  if (comp.category === 'ii_divisao') return 'ii_divisao';
  return 'i_divisao';
}

export function getCalendarSportMeta(sport: SportType): CalendarSportMeta {
  return CALENDAR_SPORTS[sport] || CALENDAR_SPORTS.futebol;
}

export function getCalendarDivisionMeta(divisionId: string): CalendarDivisionMeta {
  return (
    CALENDAR_DIVISIONS[divisionId] || {
      id: divisionId,
      label: divisionId.replace(/_/g, ' ').toUpperCase(),
      shortLabel: divisionId.replace(/_/g, ' ').toUpperCase(),
      description: 'Competição oficial do calendário interno.',
      order: 99,
      accentHex: '#111318',
      badgeClass: 'bg-[#111318] text-white',
    }
  );
}

function formatIsoPt(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso || '—';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

function slugifyFilePart(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

async function loadLogoDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: 'force-cache' });
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        resolve(typeof reader.result === 'string' ? reader.result : null);
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function truncateText(text: string, maxLen: number): string {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(0, maxLen - 1))}…`;
}

function statusLabelPt(status: Match['status']): string {
  switch (status) {
    case 'terminado':
      return 'Terminado';
    case 'em_direto':
      return 'Em Direto';
    case 'adiado':
      return 'Adiado';
    case 'cancelado':
      return 'Cancelado';
    default:
      return 'Agendado';
  }
}

export interface ExportCalendarPdfOptions {
  sportLabel?: string;
  genderLabel?: string;
  divisionId: string;
  divisionLabel: string;
  competitionName?: string;
  seasonLabel?: string;
  filterSummary?: string;
  matches: Match[];
  clubs: Club[];
  competitions: Competition[];
  stadiums: Stadium[];
}

/**
 * Generates and downloads an official A4 portrait PDF of the selected exclusive calendar
 * (Modalidade -> Género -> Divisão -> Época).
 */
export async function downloadCalendarA4Pdf(opts: ExportCalendarPdfOptions): Promise<string> {
  const { jsPDF } = await import('jspdf');

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageW = 210;
  const pageH = 297;
  const marginX = 12;
  const contentW = pageW - marginX * 2;
  const bottomLimit = pageH - 16;

  const clubMap = new Map(opts.clubs.map((c) => [c.id, c]));
  const compMap = new Map(opts.competitions.map((c) => [c.id, c]));
  const stadiumMap = new Map(opts.stadiums.map((s) => [s.id, s]));

  const logoDataUrl = await loadLogoDataUrl('/pwa-192x192.png');

  const generatedAt = new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());

  const hierarchyTitle = [
    opts.sportLabel,
    opts.genderLabel,
    opts.divisionLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const drawMainHeader = (): number => {
    doc.setFillColor(11, 102, 51);
    doc.rect(0, 0, pageW, 30, 'F');
    doc.setFillColor(245, 197, 24);
    doc.rect(0, 30, pageW, 2, 'F');

    if (logoDataUrl) {
      // Transparent logo directly on dark header — zero white box border
      doc.addImage(logoDataUrl, 'PNG', marginX, 4.5, 20, 20);
    }

    const textX = logoDataUrl ? marginX + 24 : marginX;
    doc.setTextColor(245, 197, 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.text('MOÇAMBOLA · CALENDÁRIO OFICIAL INDEPENDENTE', textX, 9.5);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14.5);
    doc.text(truncateText(hierarchyTitle || opts.divisionLabel, 48), textX, 16.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    const subParts: string[] = [];
    if (opts.competitionName) subParts.push(opts.competitionName);
    if (opts.seasonLabel) subParts.push(`Época ${opts.seasonLabel}`);
    subParts.push(`${opts.matches.length} ${opts.matches.length === 1 ? 'jogo' : 'jogos'}`);
    doc.text(truncateText(subParts.join('  ·  '), 85), textX, 22.8);

    // Sub-meta bar
    const y = 37;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, 34.5, contentW, 8.5, 1.5, 1.5, 'FD');

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.text(
      truncateText(
        `Papel A4 · ${opts.filterSummary || 'Calendário exclusivo da competição selecionada'}`,
        76
      ),
      marginX + 3,
      y + 2.6
    );

    doc.setFont('helvetica', 'normal');
    doc.text(`Emitido em: ${generatedAt}`, pageW - marginX - 3, y + 2.6, { align: 'right' });

    return 48;
  };

  const drawCompactHeader = (): number => {
    doc.setFillColor(11, 102, 51);
    doc.rect(0, 0, pageW, 13, 'F');
    doc.setFillColor(245, 197, 24);
    doc.rect(0, 13, pageW, 1.2, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.text(
      truncateText(`MOÇAMBOLA · ${hierarchyTitle || opts.divisionLabel}`, 72),
      marginX,
      8.2
    );

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      opts.seasonLabel ? `Época ${opts.seasonLabel}` : 'Calendário Oficial (A4)',
      pageW - marginX,
      8.2,
      { align: 'right' }
    );
    return 20;
  };

  const colDefs = {
    idx: marginX + 2,
    date: marginX + 10,
    home: marginX + 36,
    away: marginX + 107,
    venue: marginX + 148,
  };

  const drawTableColumnsHeader = (y: number): number => {
    doc.setFillColor(241, 245, 249);
    doc.setDrawColor(203, 213, 225);
    doc.rect(marginX, y, contentW, 6.2, 'FD');

    doc.setTextColor(51, 65, 85);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.text('#', colDefs.idx, y + 4.1);
    doc.text('DATA / HORA', colDefs.date, y + 4.1);
    doc.text('EQUIPA DA CASA', colDefs.home, y + 4.1);
    doc.text('RES / VS', marginX + 95, y + 4.1, { align: 'center' });
    doc.text('VISITANTE', colDefs.away, y + 4.1);
    doc.text('CAMPO / PROVÍNCIA', colDefs.venue, y + 4.1);
    return y + 6.2;
  };

  const sorted = [...opts.matches].sort((a, b) => {
    if (a.round !== b.round) return a.round - b.round;
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    return a.time.localeCompare(b.time);
  });

  const groups = new Map<string, { title: string; roundNum: number; matches: Match[] }>();
  for (const m of sorted) {
    const comp = compMap.get(m.competitionId);
    const roundTitle = m.roundLabel ? m.roundLabel : `Jornada ${m.round}`;
    const showCompPrefix = !opts.competitionName && comp;
    const key = showCompPrefix
      ? `${m.competitionId}|${m.round}|${m.roundLabel || ''}`
      : `${m.round}|${m.roundLabel || ''}`;
    if (!groups.has(key)) {
      groups.set(key, {
        title: showCompPrefix ? `${roundTitle} — ${comp.name}` : roundTitle,
        roundNum: m.round,
        matches: [],
      });
    }
    groups.get(key)!.matches.push(m);
  }

  const orderedGroups = Array.from(groups.values()).sort((a, b) => a.roundNum - b.roundNum);

  let y = drawMainHeader();

  if (orderedGroups.length === 0) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(marginX, y, contentW, 24, 2, 2, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.text(
      'Ainda não existem jogos agendados neste calendário exclusivo.',
      pageW / 2,
      y + 13,
      { align: 'center' }
    );
  } else {
    for (const grp of orderedGroups) {
      const dates = grp.matches.map((m) => m.date).sort();
      const dateRange =
        dates.length === 0
          ? ''
          : dates[0] === dates[dates.length - 1]
          ? formatIsoPt(dates[0])
          : `${formatIsoPt(dates[0])} – ${formatIsoPt(dates[dates.length - 1])}`;

      if (y + 24 > bottomLimit) {
        doc.addPage();
        y = drawCompactHeader();
      }

      doc.setFillColor(17, 19, 24);
      doc.rect(marginX, y, contentW, 7.2, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.text(truncateText(grp.title, 62), marginX + 3, y + 4.9);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(226, 232, 240);
      const countText = `${grp.matches.length} ${grp.matches.length === 1 ? 'jogo' : 'jogos'}`;
      doc.text(dateRange ? `${dateRange}  ·  ${countText}` : countText, pageW - marginX - 3, y + 4.9, {
        align: 'right',
      });
      y += 7.2;

      y = drawTableColumnsHeader(y);

      grp.matches.forEach((m, idx) => {
        const rowH = 9.2;
        if (y + rowH > bottomLimit) {
          doc.addPage();
          y = drawCompactHeader();
          doc.setFillColor(30, 41, 59);
          doc.rect(marginX, y, contentW, 6.2, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.8);
          doc.text(truncateText(`${grp.title} (continuação)`, 70), marginX + 3, y + 4.2);
          y += 6.2;
          y = drawTableColumnsHeader(y);
        }

        if (idx % 2 === 1) {
          doc.setFillColor(248, 250, 252);
          doc.rect(marginX, y, contentW, rowH, 'F');
        }
        doc.setDrawColor(226, 232, 240);
        doc.line(marginX, y + rowH, pageW - marginX, y + rowH);

        const home = clubMap.get(m.homeClubId);
        const away = clubMap.get(m.awayClubId);
        const stadium = stadiumMap.get(m.stadiumId);

        const homeLabel = home ? home.name : m.homeClubId;
        const awayLabel = away ? away.name : m.awayClubId;
        const stadiumLabel = stadium?.name || 'Por divulgar';
        const provinceLabel = stadium?.province || home?.province || stadium?.city || 'Moçambique';

        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7);
        doc.text(String(idx + 1), colDefs.idx, y + 5.3);

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.text(formatIsoPt(m.date), colDefs.date, y + 4);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.6);
        doc.text(m.time || '—', colDefs.date, y + 7.2);

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(truncateText(homeLabel, 28), colDefs.home, y + 5.3);

        const scoreStr =
          m.status === 'agendado'
            ? 'vs'
            : m.status === 'adiado'
            ? 'ADIADO'
            : m.status === 'cancelado'
            ? 'CANC.'
            : `${m.homeScore} - ${m.awayScore}`;

        if (m.status === 'terminado') {
          doc.setFillColor(17, 19, 24);
          doc.setTextColor(255, 255, 255);
        } else if (m.status === 'em_direto') {
          doc.setFillColor(227, 36, 91);
          doc.setTextColor(255, 255, 255);
        } else if (m.status === 'adiado') {
          doc.setFillColor(254, 243, 199);
          doc.setTextColor(146, 64, 14);
        } else {
          doc.setFillColor(236, 253, 245);
          doc.setTextColor(11, 102, 51);
        }
        doc.roundedRect(marginX + 86.5, y + 1.9, 17, 4.4, 0.8, 0.8, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.1);
        doc.text(scoreStr, marginX + 95, y + 5, { align: 'center' });

        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.7);
        doc.text(statusLabelPt(m.status), marginX + 95, y + 8.2, { align: 'center' });

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.5);
        doc.text(truncateText(awayLabel, 24), colDefs.away, y + 5.3);

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.text(truncateText(stadiumLabel, 27), colDefs.venue, y + 4);
        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.2);
        doc.text(truncateText(provinceLabel, 27), colDefs.venue, y + 7.2);

        y += rowH;
      });

      y += 4.5;
    }
  }

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.line(marginX, pageH - 11, pageW - marginX, pageH - 11);
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.text(
      `MOÇAMBOLA · ${truncateText(hierarchyTitle || opts.divisionLabel, 48)} · Papel A4`,
      marginX,
      pageH - 6.5
    );
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${p} de ${totalPages}`, pageW - marginX, pageH - 6.5, { align: 'right' });
  }

  const parts = [
    'calendario',
    opts.sportLabel ? slugifyFilePart(opts.sportLabel) : '',
    opts.genderLabel ? slugifyFilePart(opts.genderLabel) : '',
    slugifyFilePart(opts.divisionId || opts.divisionLabel),
    opts.seasonLabel ? slugifyFilePart(opts.seasonLabel) : '',
  ].filter(Boolean);
  const filename = `${parts.join('-')}.pdf`;
  doc.save(filename);
  return filename;
}
