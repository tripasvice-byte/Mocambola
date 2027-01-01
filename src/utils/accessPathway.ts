import {
  AccessPouleEntry,
  AccessProvincialQualification,
  AccessRegion,
  AccessRegionalFinal,
  MocambolaAccessEdition,
} from '../types';

export const ACCESS_REGIONS: AccessRegion[] = ['Norte', 'Centro', 'Sul'];

export const REGION_PROVINCES: Record<AccessRegion, string[]> = {
  Norte: ['Niassa', 'Cabo Delgado', 'Nampula'],
  Centro: ['Zambézia', 'Tete', 'Manica', 'Sofala'],
  Sul: ['Inhambane', 'Gaza', 'Maputo Província', 'Maputo Cidade'],
};

export const ALL_ACCESS_PROVINCES: string[] = [
  ...REGION_PROVINCES.Norte,
  ...REGION_PROVINCES.Centro,
  ...REGION_PROVINCES.Sul,
];

export function getAccessRegionForProvince(province: string): AccessRegion {
  const norm = province.toLowerCase().trim();
  if (norm.includes('niassa') || norm.includes('cabo delgado') || norm.includes('nampula')) {
    return 'Norte';
  }
  if (
    norm.includes('zambézia') ||
    norm.includes('zambezia') ||
    norm.includes('tete') ||
    norm.includes('manica') ||
    norm.includes('sofala')
  ) {
    return 'Centro';
  }
  return 'Sul';
}

export function sortPouleStandings(entries: AccessPouleEntry[]): AccessPouleEntry[] {
  return [...entries].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.clubName.localeCompare(b.clubName, 'pt');
  });
}

export function computeTwoLegSummary(
  final: AccessRegionalFinal,
  finalLegs: 1 | 2
): {
  hasLeg1: boolean;
  hasLeg2: boolean;
  totalA: number | null;
  totalB: number | null;
  suggestedWinner: 'A' | 'B' | 'tie' | null;
} {
  const hasLeg1 =
    typeof final.firstLegHomeScore === 'number' &&
    typeof final.firstLegAwayScore === 'number';
  const hasLeg2 =
    finalLegs === 2 &&
    typeof final.secondLegHomeScore === 'number' &&
    typeof final.secondLegAwayScore === 'number';

  if (!hasLeg1) {
    return { hasLeg1: false, hasLeg2: false, totalA: null, totalB: null, suggestedWinner: null };
  }

  // 1.ª mão: Série A em casa (firstLegHomeScore vs firstLegAwayScore)
  // 2.ª mão: Série B em casa (secondLegHomeScore = B, secondLegAwayScore = A)
  const leg1A = final.firstLegHomeScore ?? 0;
  const leg1B = final.firstLegAwayScore ?? 0;
  const totalA = hasLeg2 ? leg1A + (final.secondLegAwayScore ?? 0) : leg1A;
  const totalB = hasLeg2 ? leg1B + (final.secondLegHomeScore ?? 0) : leg1B;

  if (finalLegs === 2 && !hasLeg2) {
    return { hasLeg1, hasLeg2, totalA, totalB, suggestedWinner: null };
  }

  if (totalA > totalB) return { hasLeg1, hasLeg2, totalA, totalB, suggestedWinner: 'A' };
  if (totalB > totalA) return { hasLeg1, hasLeg2, totalA, totalB, suggestedWinner: 'B' };
  return { hasLeg1, hasLeg2, totalA, totalB, suggestedWinner: 'tie' };
}

export function createEmptyRegionalFinals(): Record<AccessRegion, AccessRegionalFinal> {
  return {
    Norte: { region: 'Norte', status: 'pendente' },
    Centro: { region: 'Centro', status: 'pendente' },
    Sul: { region: 'Sul', status: 'pendente' },
  };
}

export function createBlankProvincialQuotas(
  defaultTeamsPerProvince = 2
): AccessProvincialQualification[] {
  return ALL_ACCESS_PROVINCES.map((province) => ({
    province,
    region: getAccessRegionForProvince(province),
    quota: defaultTeamsPerProvince,
    qualifiedClubNames: [],
  }));
}

export function createSeedAccessEditions(): MocambolaAccessEdition[] {
  const historical2026: MocambolaAccessEdition = {
    id: 'acc-2026-2027',
    seasonLabel: 'Apuramento 2026 → Moçambola 2027',
    targetSeason: '2027',
    isHistorical: true,
    status: 'concluida',
    defaultTeamsPerProvince: 2,
    promotionsPerRegion: 1,
    totalPromotions: 3,
    finalLegs: 2,
    regulationsNote:
      'Registo histórico da edição de 2026 (acesso ao Moçambola 2027): cada região (Norte, Centro e Sul) foi dividida em duas séries (A e B), com final regional a duas mãos entre os vencedores de cada série. Valores mantidos como histórico editável — não representam regra permanente para futuras épocas.',
    provincialQuotas: [
      {
        province: 'Niassa',
        region: 'Norte',
        quota: 2,
        qualifiedClubNames: ['Águias Especiais de Lichinga'],
        championName: 'Águias Especiais de Lichinga',
        notes: 'Representante promovido ao Moçambola 2027 pela Região Norte.',
      },
      {
        province: 'Cabo Delgado',
        region: 'Norte',
        quota: 2,
        qualifiedClubNames: [],
        notes: 'Vagas configuráveis segundo o regulamento da APF Cabo Delgado.',
      },
      {
        province: 'Nampula',
        region: 'Norte',
        quota: 2,
        qualifiedClubNames: ['Desportivo de Nacala', 'Sporting de Nampula'],
        championName: 'Desportivo de Nacala',
        championPoints: 18,
        totalTeams: 5,
        competitionTitle: 'Campeonato Provincial de Nampula 2026 · Fase Final',
        highlights: [
          'Campeão (invicto): Desportivo de Nacala (18 pts)',
          'Vice-campeão: Sporting de Nampula (12 pts)',
          'Melhor ataque e defesa: Desportivo de Nacala (21 GM / 7 GS)',
        ],
        standings: [
          { position: 1, clubName: 'Desportivo de Nacala', played: 8, won: 5, drawn: 3, lost: 0, gf: 21, ga: 7, gd: 14, points: 18 },
          { position: 2, clubName: 'Sporting de Nampula', played: 8, won: 3, drawn: 3, lost: 2, gf: 15, ga: 12, gd: 3, points: 12 },
          { position: 3, clubName: 'Sporting de Monapo', played: 8, won: 3, drawn: 1, lost: 4, gf: 7, ga: 12, gd: -5, points: 10 },
          { position: 4, clubName: 'Academia Militar FC', played: 8, won: 2, drawn: 3, lost: 3, gf: 11, ga: 13, gd: -2, points: 9 },
          { position: 5, clubName: 'AD Angoche', played: 8, won: 0, drawn: 4, lost: 4, gf: 5, ga: 15, gd: -10, points: 4 },
        ],
        notes: 'Classificação da fase final provincial de Nampula (5 equipas, 8 jornadas).',
      },
      {
        province: 'Zambézia',
        region: 'Centro',
        quota: 2,
        qualifiedClubNames: [],
        notes: 'Vagas configuráveis segundo o regulamento da APF Zambézia.',
      },
      {
        province: 'Tete',
        region: 'Centro',
        quota: 2,
        championName: 'Planície de Mpáduè',
        championPoints: 51,
        totalTeams: 12,
        qualifiedClubNames: ['Planície de Mpáduè', 'AD Chingale'],
        competitionTitle: 'Campeonato Provincial de Tete 2026 (Qualificação para a 2.ª Divisão)',
        highlights: [
          'Campeão: Planície de Mpáduè (51 pts em 22 jogos)',
          '2.º lugar: UD Jindal (50 pts)',
          'Apurados para a fase zonal Centro: Planície de Mpáduè (Série A) e AD Chingale (Série B)',
        ],
        sampleClubs: [
          'Planície de Mpáduè',
          'UD Jindal',
          'AD Chingale',
          'Desportivo de Tete',
          'FC Chitima',
          'FC Angónia',
          'Manje FC',
          'Ferroviário de Moatize',
          'FC Mulambe',
          'Chingale de Tete B',
          'Zamaleck FC',
          'UD Songo B',
        ],
        standings: [
          { position: 1, clubName: 'Planície de Mpáduè', played: 22, points: 51, note: 'Campeão · Série A' },
          { position: 2, clubName: 'UD Jindal', played: 22, points: 50 },
          { position: 3, clubName: 'AD Chingale', clubId: 'chi', played: 22, points: 45, note: 'Série B' },
          { position: 4, clubName: 'Desportivo de Tete', played: 22, points: 44 },
          { position: 5, clubName: 'FC Chitima', played: 22, points: 37 },
          { position: 6, clubName: 'FC Angónia', played: 22, points: 28 },
          { position: 7, clubName: 'Manje FC', played: 22, points: 27 },
          { position: 8, clubName: 'Ferroviário de Moatize', played: 22, points: 25 },
          { position: 9, clubName: 'FC Mulambe', played: 22, points: 19 },
          { position: 10, clubName: 'Chingale de Tete B', played: 22, points: 17 },
          { position: 11, clubName: 'Zamaleck FC', played: 22, points: 16 },
          { position: 12, clubName: 'UD Songo B', played: 22, points: 15 },
        ],
        notes:
          'Classificação final de Tete 2026 com 12 equipas (22 jornadas). Planície de Mpáduè (Série A) e AD Chingale (Série B) representaram Tete na fase zonal Centro.',
      },
      {
        province: 'Manica',
        region: 'Centro',
        quota: 2,
        championName: 'GD Trans SK',
        championPoints: 9,
        totalTeams: 10,
        qualifiedClubNames: ['GD Trans SK', 'Textáfrica'],
        competitionTitle: 'Campeonato de Qualificação para a 2.ª Divisão · Manica 2026',
        standingsIsPartial: true,
        highlights: [
          'Líder após 3 jogos: GD Trans SK (9 pts)',
          '2.º / 3.º: Textáfrica e Academia de Chimoio (7 pts)',
        ],
        standings: [
          { position: 1, clubName: 'GD Trans SK', played: 3, points: 9 },
          { position: 2, clubName: 'Textáfrica', played: 3, points: 7 },
          { position: 3, clubName: 'Academia de Chimoio', played: 3, points: 7 },
          { position: 4, clubName: 'Matchedje de Chimoio', played: 3, points: 6 },
          { position: 5, clubName: 'FC Pensão Delgado', played: 3, points: 5 },
          { position: 6, clubName: 'Nova Jerusalém', played: 3, points: 4 },
          { position: 7, clubName: 'FC 3 de Março', played: 3, points: 3 },
          { position: 8, clubName: 'FC INSS', played: 3, points: 1 },
          { position: 9, clubName: 'UD Vanduzi', played: 3, points: 0 },
          { position: 10, clubName: 'Tsene FC', played: 3, note: 'Pontuação não publicada' },
        ],
        notes: 'Tabela consultada após 3 jornadas (10 equipas identificadas).',
      },
      {
        province: 'Sofala',
        region: 'Centro',
        quota: 2,
        qualifiedClubNames: ['Têxtil do Púnguè', 'Estrela Vermelha da Beira'],
        championName: 'Têxtil do Púnguè',
        championPoints: 47,
        totalTeams: 10,
        competitionTitle: 'Campeonato Provincial de Sofala 2026 (após 17.ª jornada)',
        highlights: [
          '1.º (invicto): Têxtil do Púnguè (47 pts · +32 DG)',
          'Melhor ataque: Têxtil do Púnguè (35 GM)',
          'Melhor defesa: Têxtil do Púnguè (3 GS)',
          'Promovido ao Moçambola 2027 pela Região Centro',
        ],
        standings: [
          { position: 1, clubName: 'Têxtil do Púnguè', clubId: 'txp', played: 17, won: 15, drawn: 2, lost: 0, gf: 35, ga: 3, gd: 32, points: 47, note: 'Promovido' },
          { position: 2, clubName: 'Estrela Vermelha da Beira', played: 17, won: 10, drawn: 3, lost: 4, gf: 24, ga: 12, gd: 12, points: 33 },
          { position: 3, clubName: 'Sena FC', played: 17, won: 9, drawn: 4, lost: 4, gf: 25, ga: 15, gd: 10, points: 31 },
          { position: 4, clubName: 'Águias Especiais de Sofala', played: 17, won: 8, drawn: 4, lost: 5, gf: 32, ga: 19, gd: 13, points: 28 },
          { position: 5, clubName: 'Ferroviário da Beira B', played: 17, won: 7, drawn: 2, lost: 8, gf: 20, ga: 23, gd: -3, points: 23 },
          { position: 6, clubName: 'FC Beira', played: 17, won: 7, drawn: 1, lost: 9, gf: 28, ga: 26, gd: 2, points: 22 },
          { position: 7, clubName: 'ESAPOL Nhamatanda', played: 17, won: 6, drawn: 3, lost: 8, gf: 28, ga: 37, gd: -9, points: 21 },
          { position: 8, clubName: 'Liga Desportiva de Sofala B', played: 17, won: 5, drawn: 3, lost: 9, gf: 28, ga: 27, gd: 1, points: 18 },
          { position: 9, clubName: 'Matchedje da Beira', played: 17, won: 3, drawn: 3, lost: 11, gf: 16, ga: 29, gd: -13, points: 12 },
          { position: 10, clubName: 'Leões da Manga', played: 17, won: 2, drawn: 1, lost: 14, gf: 15, points: 7 },
        ],
        notes: 'Classificação após a 17.ª jornada. Têxtil do Púnguè seguiu para a fase zonal e conquistou a promoção ao Moçambola 2027.',
      },
      {
        province: 'Inhambane',
        region: 'Sul',
        quota: 2,
        qualifiedClubNames: ['Barões FC de Massinga'],
        championName: 'Barões FC de Massinga',
        championPoints: 25,
        totalTeams: 7,
        competitionTitle: 'Campeonato Provincial de Inhambane 2025/26',
        sourceLabel: 'PlaymakerStats (edição 2025/26)',
        standingsIsPartial: true,
        highlights: [
          '1.º confirmado: Barões FC de Massinga (12J, 7V, 4E, 1D, 22-10, 25 pts)',
        ],
        sampleClubs: [
          'Barões FC de Massinga',
          'Temusa de Massinga',
          'Ferroviário de Inhambane',
          'Académica de Inhassoro',
          'Nova Aliança de Maxixe',
          'União Desportiva de Cumbana',
          'Associação Desportiva de Vilankulo',
        ],
        standings: [
          { position: 1, clubName: 'Barões FC de Massinga', played: 12, won: 7, drawn: 4, lost: 1, gf: 22, ga: 10, gd: 12, points: 25, note: 'Confirmado' },
          { position: 2, clubName: 'Temusa de Massinga', note: 'Equipa identificada (sem tabela completa)' },
          { position: 3, clubName: 'Ferroviário de Inhambane', note: 'Equipa identificada (sem tabela completa)' },
          { position: 4, clubName: 'Académica de Inhassoro', note: 'Equipa identificada (sem tabela completa)' },
          { position: 5, clubName: 'Nova Aliança de Maxixe', note: 'Equipa identificada (sem tabela completa)' },
          { position: 6, clubName: 'União Desportiva de Cumbana', note: 'Equipa identificada (sem tabela completa)' },
          { position: 7, clubName: 'Associação Desportiva de Vilankulo', clubId: 'adv', note: 'Equipa identificada (sem tabela completa)' },
        ],
        notes: 'Classificação completa não disponível nas fontes consultadas; confirmados os dados do 1.º classificado e as restantes equipas participantes.',
      },
      {
        province: 'Gaza',
        region: 'Sul',
        quota: 2,
        qualifiedClubNames: ['Ferroviário de Gaza', 'Clube de Gaza'],
        championName: 'Ferroviário de Gaza',
        championPoints: 15,
        totalTeams: 5,
        competitionTitle: 'Campeonato Provincial de Gaza 2025/2026',
        sourceLabel: 'zerozero (Campeonato Provincial de Gaza 2025/26)',
        highlights: [
          'Campeão: Ferroviário de Gaza (15 pts)',
          'Vice-campeão: Clube de Gaza (11 pts)',
          'Melhor ataque: Ferroviário de Gaza (12 GM)',
          'Melhor defesa: CD Chidenguele (3 GS)',
        ],
        standings: [
          { position: 1, clubName: 'Ferroviário de Gaza', played: 8, won: 4, drawn: 3, lost: 1, gf: 12, ga: 6, gd: 6, points: 15, note: 'Campeão' },
          { position: 2, clubName: 'Clube de Gaza', played: 8, won: 2, drawn: 5, lost: 1, gf: 7, ga: 6, gd: 1, points: 11, note: 'Vice-campeão' },
          { position: 3, clubName: 'CD Chidenguele', played: 8, won: 2, drawn: 4, lost: 2, gf: 5, ga: 3, gd: 2, points: 10 },
          { position: 4, clubName: 'Clube do Bilene', played: 8, won: 3, drawn: 1, lost: 4, gf: 9, ga: 11, gd: -2, points: 10 },
          { position: 5, clubName: 'Clube do Chibuto', played: 8, won: 2, drawn: 1, lost: 5, gf: 6, ga: 13, gd: -7, points: 7 },
        ],
        notes: 'Classificação final com 5 equipas participantes e 8 jogos por equipa.',
      },
      {
        province: 'Maputo Província',
        region: 'Sul',
        quota: 2,
        qualifiedClubNames: ['Incomáti de Xinavane', 'ESFA FC de Boane'],
        championName: 'Incomáti de Xinavane',
        championPoints: 35,
        totalTeams: 8,
        competitionTitle: 'Campeonato Provincial de Maputo 2025/2026 (2.ª Divisão Provincial)',
        highlights: [
          'Campeão (invicto): Incomáti de Xinavane (35 pts · +30 DG)',
          'Vice-campeão: ESFA FC de Boane (33 pts)',
          'Melhor ataque e defesa: Incomáti de Xinavane (35 GM / 5 GS)',
        ],
        standings: [
          { position: 1, clubName: 'Incomáti de Xinavane', clubId: 'inc', played: 13, won: 11, drawn: 2, lost: 0, gf: 35, ga: 5, gd: 30, points: 35, note: 'Campeão invicto' },
          { position: 2, clubName: 'ESFA FC de Boane', played: 14, won: 10, drawn: 3, lost: 1, gf: 30, ga: 10, gd: 20, points: 33 },
          { position: 3, clubName: 'Clube da Manhiça', played: 13, won: 7, drawn: 3, lost: 3, gf: 21, ga: 18, gd: 3, points: 24 },
          { position: 4, clubName: 'Desportivo da Matola', played: 13, won: 6, drawn: 3, lost: 4, gf: 13, ga: 11, gd: 2, points: 21 },
          { position: 5, clubName: 'Clube Marracuene', played: 13, won: 4, drawn: 2, lost: 7, gf: 12, ga: 17, gd: -5, points: 14 },
          { position: 6, clubName: '17 de Maio FC', played: 13, won: 2, drawn: 2, lost: 9, gf: 19, ga: 27, gd: -8, points: 8 },
          { position: 7, clubName: 'Lingamo FC', played: 13, won: 2, drawn: 2, lost: 9, gf: 13, ga: 40, gd: -27, points: 8 },
          { position: 8, clubName: 'Umbeluzi FC', played: 14, won: 2, drawn: 1, lost: 11, gf: 12, points: 7 },
        ],
        notes: 'Província de Maputo (distinta da Cidade de Maputo). Incomáti de Xinavane sagrou-se campeão provincial invicto.',
      },
      {
        province: 'Maputo Cidade',
        region: 'Sul',
        quota: 2,
        qualifiedClubNames: ['Liga Desportiva de Maputo'],
        championName: 'Liga Desportiva de Maputo',
        notes: 'Representante promovido ao Moçambola 2027 pela Região Sul.',
      },
    ],
    pouleEntries: [
      {
        id: 'p26-n-a-1',
        clubId: 'ael',
        clubName: 'Águias Especiais de Lichinga',
        province: 'Niassa',
        region: 'Norte',
        series: 'A',
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        qualifiedFromPosition: 1,
      },
      {
        id: 'p26-c-a-1',
        clubName: 'Planície de Mpáduè',
        province: 'Tete',
        region: 'Centro',
        series: 'A',
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        qualifiedFromPosition: 1,
      },
      {
        id: 'p26-c-a-2',
        clubId: 'txp',
        clubName: 'Têxtil do Púnguè',
        province: 'Sofala',
        region: 'Centro',
        series: 'A',
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        qualifiedFromPosition: 1,
      },
      {
        id: 'p26-c-b-1',
        clubId: 'chi',
        clubName: 'AD Chingale',
        province: 'Tete',
        region: 'Centro',
        series: 'B',
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        qualifiedFromPosition: 2,
      },
      {
        id: 'p26-s-a-1',
        clubId: 'ldm',
        clubName: 'Liga Desportiva de Maputo',
        province: 'Maputo Cidade',
        region: 'Sul',
        series: 'A',
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
        qualifiedFromPosition: 1,
      },
    ],
    regionalFinals: {
      Norte: {
        region: 'Norte',
        seriesAWinnerClubId: 'ael',
        seriesAWinnerName: 'Águias Especiais de Lichinga',
        winnerClubId: 'ael',
        winnerName: 'Águias Especiais de Lichinga',
        status: 'concluida',
      },
      Centro: {
        region: 'Centro',
        seriesAWinnerClubId: 'txp',
        seriesAWinnerName: 'Têxtil do Púnguè',
        winnerClubId: 'txp',
        winnerName: 'Têxtil do Púnguè',
        status: 'concluida',
      },
      Sul: {
        region: 'Sul',
        seriesAWinnerClubId: 'ldm',
        seriesAWinnerName: 'Liga Desportiva de Maputo',
        winnerClubId: 'ldm',
        winnerName: 'Liga Desportiva de Maputo',
        status: 'concluida',
      },
    },
    promotedClubs: [
      {
        region: 'Norte',
        clubId: 'ael',
        clubName: 'Águias Especiais de Lichinga',
        province: 'Niassa',
      },
      {
        region: 'Centro',
        clubId: 'txp',
        clubName: 'Têxtil do Púnguè',
        province: 'Sofala',
      },
      {
        region: 'Sul',
        clubId: 'ldm',
        clubName: 'Liga Desportiva de Maputo',
        province: 'Maputo Cidade',
      },
    ],
    updatedAt: '2026-12-31T00:00:00.000Z',
  };

  const active2027_28: MocambolaAccessEdition = {
    id: 'acc-2027-2028',
    seasonLabel: 'Apuramento 2027/28 → Moçambola 2028',
    targetSeason: '2028',
    isHistorical: false,
    status: 'em_curso',
    defaultTeamsPerProvince: 2,
    promotionsPerRegion: 1,
    totalPromotions: 3,
    finalLegs: 2,
    regulationsNote:
      'Época 2027/28 iniciada com 0 pontos. O número de apurados por província, o total de promoções e o formato da final regional (1 ou 2 mãos) são configuráveis pelos administradores da FMF antes da homologação da fase zonal.',
    provincialQuotas: createBlankProvincialQuotas(2),
    pouleEntries: [],
    regionalFinals: createEmptyRegionalFinals(),
    promotedClubs: [],
    updatedAt: '2027-01-01T00:00:00.000Z',
  };

  return [active2027_28, historical2026];
}
