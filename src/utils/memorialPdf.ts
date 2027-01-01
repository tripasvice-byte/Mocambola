import type { jsPDF } from 'jspdf';
import { ALL_ADMIN_MODULES, ALL_ROLES, CURRENT_SEASON } from './football';

export interface MemorialMetrics {
  version: string;
  buildDate: string;
  buildId: string;
  competitionsCount: number;
  clubsCount: number;
  playersCount: number;
  matchesCount: number;
}

export interface BudgetRow {
  num: number;
  description: string;
  detail: string;
  quantity: number;
  unitLabel: string;
  unitPriceMt: number;
}

export interface SchedulePhase {
  etapa: string;
  actividades: string;
  periodo: string;
  weeks: boolean[];
}

export interface MemorialPageMeta {
  pageNumber: number;
  shortTitle: string;
  chapterTitle: string;
}

export const TOTAL_MEMORIAL_PAGES = 12;

export const MEMORIAL_PAGES: MemorialPageMeta[] = [
  { pageNumber: 1, shortTitle: 'Capa e Folha de Rosto', chapterTitle: '1. Elementos Pré-Textuais (1.1 – 1.2)' },
  { pageNumber: 2, shortTitle: 'Índice e Siglas', chapterTitle: '1. Elementos Pré-Textuais (1.3 – 1.4)' },
  { pageNumber: 3, shortTitle: 'Introdução (Parte I)', chapterTitle: '2. Introdução (2.1 – 2.4)' },
  { pageNumber: 4, shortTitle: 'Objectivos e Hipóteses', chapterTitle: '2. Introdução (2.5 – 2.8)' },
  { pageNumber: 5, shortTitle: 'Fund. Teórica', chapterTitle: '3. Fundamentação Teórica' },
  { pageNumber: 6, shortTitle: 'Metodologia', chapterTitle: '4. Metodologia da Pesquisa' },
  { pageNumber: 7, shortTitle: 'Resolução', chapterTitle: '5. Método de Resolução do Problema' },
  { pageNumber: 8, shortTitle: 'Descrição e Arq.', chapterTitle: '6. Descrição do Projecto' },
  { pageNumber: 9, shortTitle: 'Cronograma', chapterTitle: '7. Planificação e Cronograma' },
  { pageNumber: 10, shortTitle: 'Orçamento (MT)', chapterTitle: '8. Orçamentação do Projecto' },
  { pageNumber: 11, shortTitle: 'Viabilidade e Finais', chapterTitle: '9. Viabilidade e 10. Considerações Finais' },
  { pageNumber: 12, shortTitle: 'Ref. e Apêndices', chapterTitle: '11. Referências e 12. Apêndices' },
];

export const BUDGET_ROWS: BudgetRow[] = [
  {
    num: 1,
    description: 'Equipamentos',
    detail: 'Computadores portáteis de desenvolvimento, smartphone de teste PWA e periféricos',
    quantity: 2,
    unitLabel: 'unid.',
    unitPriceMt: 55000,
  },
  {
    num: 2,
    description: 'Software',
    detail: 'Serviços Cloud Firebase/Firestore, domínio .co.mz, SSL e ferramentas de engenharia',
    quantity: 1,
    unitLabel: 'pacote anual',
    unitPriceMt: 18500,
  },
  {
    num: 3,
    description: 'Internet',
    detail: 'Ligação de banda larga fibra e dados móveis 4G para testes e sincronização (6 meses)',
    quantity: 6,
    unitLabel: 'meses',
    unitPriceMt: 3500,
  },
  {
    num: 4,
    description: 'Transporte',
    detail: 'Deslocações para recolha de dados em associações provinciais, clubes e estádios',
    quantity: 12,
    unitLabel: 'viagens',
    unitPriceMt: 2000,
  },
  {
    num: 5,
    description: 'Material de escritório',
    detail: 'Resmas A4, impressões de manuais, encadernação da memória descritiva e consumíveis',
    quantity: 1,
    unitLabel: 'lote',
    unitPriceMt: 7500,
  },
  {
    num: 6,
    description: 'Recursos humanos',
    detail: 'Engenharia de software full-stack, análise de domínio desportivo, UI/UX e QA (6 meses)',
    quantity: 6,
    unitLabel: 'meses/equipa',
    unitPriceMt: 45000,
  },
  {
    num: 7,
    description: 'Despesas imprevistas',
    detail: 'Reserva técnica de contingência (~10% sobre custos operacionais e de execução)',
    quantity: 1,
    unitLabel: 'reserva',
    unitPriceMt: 45000,
  },
];

export const SCHEDULE_PHASES: SchedulePhase[] = [
  {
    etapa: 'Etapa 1 · Levantamento e Diagnóstico',
    actividades: 'Revisão regulamentar (FMF/LMF/CAF), entrevistas a delegados e definição da problemática',
    periodo: 'Mês 1 (Sem. 1–4)',
    weeks: [true, false, false, false, false, false],
  },
  {
    etapa: 'Etapa 2 · Modelagem e Arquitectura',
    actividades: 'Desenho da base de dados territorial (província/distrito), modelo RBAC e protótipo UI/UX',
    periodo: 'Mês 2 (Sem. 5–8)',
    weeks: [false, true, false, false, false, false],
  },
  {
    etapa: 'Etapa 3 · Núcleo do Sistema e Base Territorial',
    actividades: 'Implementação React/TypeScript, contexto global, ligas Nacional/Provincial/Distrital/Escolar',
    periodo: 'Mês 3 (Sem. 9–12)',
    weeks: [false, false, true, false, false, false],
  },
  {
    etapa: 'Etapa 4 · Módulos Tácticos, Disciplina e Cloud',
    actividades: 'Plantel 2D/3D, motor disciplinar automático, filtros reactivos e integração Firebase Firestore',
    periodo: 'Mês 4 (Sem. 13–16)',
    weeks: [false, false, false, true, false, false],
  },
  {
    etapa: 'Etapa 5 · Testes, Segurança e PWA Offline',
    actividades: 'Validação TypeScript/ESLint, regras Firestore, testes em mobile/desktop e cache offline',
    periodo: 'Mês 5 (Sem. 17–20)',
    weeks: [false, false, false, false, true, false],
  },
  {
    etapa: 'Etapa 6 · Documentação e Implantação Piloto',
    actividades: 'Redacção da Memória Descritiva, formação de utilizadores e entrega final',
    periodo: 'Mês 6 (Sem. 21–24)',
    weeks: [false, false, false, false, false, true],
  },
];

export const formatMt = (value: number): string =>
  value.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const getMemorialBudgetTotal = (): number =>
  BUDGET_ROWS.reduce((acc, row) => acc + row.quantity * row.unitPriceMt, 0);

const MARGIN_X = 18;
const PAGE_W = 210;
const PAGE_H = 297;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const NAVY: [number, number, number] = [4, 28, 72];
const GREEN: [number, number, number] = [11, 102, 51];
const GOLD: [number, number, number] = [245, 197, 24];
const SLATE_900: [number, number, number] = [15, 23, 42];
const SLATE_600: [number, number, number] = [71, 85, 105];
const BORDER_COLOR: [number, number, number] = [203, 213, 225];
const BG_LIGHT: [number, number, number] = [248, 250, 252];

function drawPageChrome(
  doc: jsPDF,
  pageNum: number,
  headerLabel: string,
  version: string,
  skipTopHeader = false
): number {
  if (!skipTopHeader) {
    doc.setFillColor(...NAVY);
    doc.rect(MARGIN_X, 12, CONTENT_W, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text('MOÇAMBOLA · MEMÓRIA DESCRITIVA DO PROJECTO DE PESQUISA', MARGIN_X + 3, 17.2);

    doc.setTextColor(...GOLD);
    doc.setFontSize(8);
    doc.text(headerLabel, PAGE_W - MARGIN_X - 3, 17.2, { align: 'right' });

    doc.setDrawColor(...GREEN);
    doc.setLineWidth(0.5);
    doc.line(MARGIN_X, 21, PAGE_W - MARGIN_X, 21);
  }

  // Footer on every page
  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, PAGE_H - 16, PAGE_W - MARGIN_X, PAGE_H - 16);

  doc.setTextColor(...SLATE_600);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `República de Moçambique · Época ${CURRENT_SEASON} · Sistema MOÇAMBOLA v${version}`,
    MARGIN_X,
    PAGE_H - 11
  );
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  doc.text(`Página ${pageNum} de ${TOTAL_MEMORIAL_PAGES}`, PAGE_W - MARGIN_X, PAGE_H - 11, {
    align: 'right',
  });

  return skipTopHeader ? 20 : 28;
}

function drawChapterBanner(doc: jsPDF, y: number, title: string): number {
  doc.setFillColor(...BG_LIGHT);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.35);
  doc.rect(MARGIN_X, y, CONTENT_W, 9, 'FD');
  doc.setFillColor(...GREEN);
  doc.rect(MARGIN_X, y, 2.5, 9, 'F');

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(title.toUpperCase(), MARGIN_X + 6, y + 6);
  return y + 14;
}

function drawParagraphSection(
  doc: jsPDF,
  y: number,
  heading: string,
  body: string,
  gapAfter = 4.5
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text(heading, MARGIN_X, y);
  const nextY = y + 4.8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...SLATE_900);
  const lines = doc.splitTextToSize(body, CONTENT_W) as string[];
  doc.text(lines, MARGIN_X, nextY);
  return nextY + lines.length * 4.5 + gapAfter;
}

function drawBullets(doc: jsPDF, y: number, items: string[], indent = 4): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...SLATE_900);
  let curY = y;
  for (const item of items) {
    const lines = doc.splitTextToSize(`• ${item}`, CONTENT_W - indent) as string[];
    doc.text(lines, MARGIN_X + indent, curY);
    curY += lines.length * 4.4 + 1.8;
  }
  return curY;
}

export async function buildMemorialPdfDoc(metrics: MemorialMetrics): Promise<jsPDF> {
  const { jsPDF: JsPDFCtor } = await import('jspdf');
  const doc = new JsPDFCtor({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const budgetTotal = getMemorialBudgetTotal();

  // ===========================================================================
  // PÁGINA 1 — 1.1. CAPA & 1.2. FOLHA DE ROSTO
  // ===========================================================================
  let y = drawPageChrome(doc, 1, '1. Elementos Pré-Textuais', metrics.version, true);

  // 1.1 Capa card
  doc.setFillColor(...NAVY);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 132, 3, 3, 'F');
  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.7);
  doc.roundedRect(MARGIN_X + 3, y + 3, CONTENT_W - 6, 126, 2, 2, 'S');

  doc.setTextColor(...GOLD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('1.1. CAPA · REPÚBLICA DE MOÇAMBIQUE', PAGE_W / 2, y + 18, { align: 'center' });

  doc.setTextColor(226, 232, 240);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    'Federação Moçambicana de Futebol · Engenharia de Sistemas Desportivos',
    PAGE_W / 2,
    y + 26,
    { align: 'center' }
  );

  doc.setDrawColor(...GOLD);
  doc.setLineWidth(0.4);
  doc.line(MARGIN_X + 20, y + 36, PAGE_W - MARGIN_X - 20, y + 36);

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(
    'MOÇAMBOLA: Sistema Integrado de Gestão, Estatística em Tempo Real e Governação do Futebol Moçambicano',
    CONTENT_W - 26
  ) as string[];
  doc.text(titleLines, PAGE_W / 2, y + 52, { align: 'center' });

  doc.setTextColor(...GOLD);
  doc.setFontSize(10.5);
  doc.text(
    `Época Desportiva ${CURRENT_SEASON} · Plataforma Web & PWA`,
    PAGE_W / 2,
    y + 84,
    { align: 'center' }
  );

  doc.line(MARGIN_X + 20, y + 92, PAGE_W - MARGIN_X - 20, y + 92);

  doc.setTextColor(241, 245, 249);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Autor / Proponente: Franzíssi Tripalonga', PAGE_W / 2, y + 106, { align: 'center' });
  doc.text(
    `Maputo, Moçambique · Compilação ${metrics.buildDate || CURRENT_SEASON}`,
    PAGE_W / 2,
    y + 115,
    { align: 'center' }
  );

  y += 144;

  // 1.2 Folha de Rosto card
  doc.setFillColor(...BG_LIGHT);
  doc.setDrawColor(...BORDER_COLOR);
  doc.setLineWidth(0.4);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 100, 2.5, 2.5, 'FD');

  doc.setTextColor(...NAVY);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.text('1.2. FOLHA DE ROSTO', MARGIN_X + 7, y + 12);

  doc.setTextColor(...SLATE_900);
  doc.setFontSize(11);
  doc.text(
    'Memória Descritiva de Projecto de Pesquisa Científica e Desenvolvimento Tecnológico',
    MARGIN_X + 7,
    y + 22
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...SLATE_600);
  const folhaDesc = doc.splitTextToSize(
    'Documento técnico-académico apresentado para fundamentação teórica, formulação da problemática, especificação arquitectural, planificação temporal em cronograma e orçamentação detalhada da plataforma digital integrada do futebol nacional moçambicano (Nacional, Provincial, Distrital e Jogos Escolares).',
    CONTENT_W - 14
  ) as string[];
  doc.text(folhaDesc, MARGIN_X + 7, y + 32);

  doc.setDrawColor(...BORDER_COLOR);
  doc.line(MARGIN_X + 7, y + 60, PAGE_W - MARGIN_X - 7, y + 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...SLATE_600);
  doc.text('Versão do Sistema', MARGIN_X + 7, y + 70);
  doc.text('Contacto Técnico Oficial', MARGIN_X + CONTENT_W / 2, y + 70);
  doc.text('Propriedade e Desenvolvimento', MARGIN_X + 7, y + 86);
  doc.text('Entidade de Âmbito', MARGIN_X + CONTENT_W / 2, y + 86);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...NAVY);
  doc.text(`v${metrics.version} (#${metrics.buildId})`, MARGIN_X + 7, y + 76);
  doc.text('fttripas@gmail.com · +258849547771', MARGIN_X + CONTENT_W / 2, y + 76);
  doc.text('Franzíssi Tripalonga', MARGIN_X + 7, y + 92);
  doc.text('FMF · LMF · APF · ADF · CAF', MARGIN_X + CONTENT_W / 2, y + 92);

  // ===========================================================================
  // PÁGINA 2 — 1.3. ÍNDICE & 1.4. LISTA DE ABREVIATURAS E SIGLAS
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 2, '1. Elementos Pré-Textuais (Cont.)', metrics.version);
  y = drawChapterBanner(doc, y, '1.3. Índice Geral');

  const indexEntries = [
    ['1. Elementos Pré-Textuais (Capa, Folha de Rosto, Índice e Siglas)', 'Pág. 1–2'],
    ['2. Introdução (Contextualização, Problemática, Objectivos e Hipóteses)', 'Pág. 3–4'],
    ['3. Fundamentação Teórica (Literatura, Conceitos, Teorias e Estudos)', 'Pág. 5'],
    ['4. Metodologia da Pesquisa (Tipo, Abordagem, Amostra e Análise)', 'Pág. 6'],
    ['5. Método de Resolução do Problema (Diagnóstico, Solução e Validação)', 'Pág. 7'],
    ['6. Descrição do Projecto (RF, RNF, Arquitectura e Resultados)', 'Pág. 8'],
    ['7. Planificação e Cronograma (Etapas, Actividades e Recursos)', 'Pág. 9'],
    ['8. Orçamentação do Projecto (Estrutura de Custos e Tabela em MT)', 'Pág. 10'],
    ['9. Análise de Viabilidade & 10. Considerações Finais', 'Pág. 11'],
    ['11. Referências Bibliográficas & 12. Apêndices e Anexos', 'Pág. 12'],
  ];

  doc.setFontSize(9.2);
  for (let i = 0; i < indexEntries.length; i += 1) {
    const [label, pg] = indexEntries[i];
    if (i % 2 === 0) {
      doc.setFillColor(...BG_LIGHT);
      doc.rect(MARGIN_X, y - 4, CONTENT_W, 7.5, 'F');
    }
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(label, MARGIN_X + 3, y + 1);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...NAVY);
    doc.text(pg, PAGE_W - MARGIN_X - 3, y + 1, { align: 'right' });
    y += 8;
  }

  y += 10;
  y = drawChapterBanner(doc, y, '1.4. Lista de Abreviaturas e Siglas');

  const siglas: Array<[string, string]> = [
    ['FMF', 'Federação Moçambicana de Futebol'],
    ['LMF', 'Liga Moçambicana de Futebol'],
    ['APF', 'Associação Provincial de Futebol'],
    ['ADF', 'Associação Distrital de Futebol'],
    ['CAF', 'Confederação Africana de Futebol'],
    ['FIFA', 'Fédération Internationale de Football Association'],
    ['RBAC', 'Role-Based Access Control (Controlo de Acesso Baseado em Papéis)'],
    ['PWA', 'Progressive Web Application (Aplicação Web Progressiva Offline)'],
    ['SPA', 'Single Page Application'],
    ['MT', 'Metical Moçambicano (Moeda Oficial)'],
  ];

  for (let i = 0; i < siglas.length; i += 1) {
    const [code, meaning] = siglas[i];
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.2);
    doc.rect(MARGIN_X, y - 4, 28, 8, 'S');
    doc.rect(MARGIN_X + 28, y - 4, CONTENT_W - 28, 8, 'S');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(...NAVY);
    doc.text(code, MARGIN_X + 3, y + 1.2);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_900);
    doc.text(meaning, MARGIN_X + 31, y + 1.2);
    y += 8;
  }

  // ===========================================================================
  // PÁGINA 3 — 2. INTRODUÇÃO (2.1 – 2.4)
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 3, '2. Introdução (Parte I)', metrics.version);
  y = drawChapterBanner(doc, y, '2. Introdução');

  y = drawParagraphSection(
    doc,
    y,
    '2.1. Contextualização do tema',
    'O futebol constitui a principal modalidade desportiva em Moçambique, mobilizando clubes, associações provinciais, ligas distritais, jogos escolares e milhões de adeptos do Rovuma ao Maputo. Com o crescimento competitivo do Moçambola, da Taça de Moçambique, da Liga Feminina e da representação nacional nas competições da CAF, torna-se indispensável modernizar os processos de gestão federativa através de sistemas informáticos integrados.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '2.2. Problemática',
    'Historicamente, a gestão de competições desportivas em diferentes escalões apresenta fragmentação informacional: registos manuais ou em folhas de cálculo isoladas, atrasos na actualização de classificações e actas, dificuldade de controlo automático de suspensões por acumulação de cartões, ausência de rastreabilidade territorial por distrito nas fases de qualificação e falta de um portal público unificado que garanta consulta fiável em computadores e telemóveis.'
  );

  // 2.3 Highlighted Box
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.4);
  const probText =
    '«Como conceber e implementar uma plataforma digital integrada, segura e escalável que centralize em tempo real os dados competitivos, territoriais (nacional, provincial, distrital e escolar), disciplinares e multimédia do futebol moçambicano, garantindo transparência pública e autonomia operacional às entidades organizadoras?»';
  const probLines = doc.splitTextToSize(probText, CONTENT_W - 10) as string[];
  const boxH = 12 + probLines.length * 4.7;
  doc.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...GREEN);
  doc.text('2.3. Formulação do problema', MARGIN_X + 5, y + 6.5);
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9.2);
  doc.setTextColor(20, 83, 45);
  doc.text(probLines, MARGIN_X + 5, y + 12.5);
  y += boxH + 7;

  drawParagraphSection(
    doc,
    y,
    '2.4. Justificativa do projecto',
    'A solução justifica-se pela necessidade urgente de eliminar duplicação de dados, acelerar a homologação de resultados pelos delegados de jogo, dar visibilidade igualitária às ligas provinciais, distritais, escolares e femininas, e fornecer aos clubes ferramentas avançadas de gestão de plantéis (perspectivas tácticas 2D e 3D) alinhadas aos padrões internacionais FIFA Connect.'
  );

  // ===========================================================================
  // PÁGINA 4 — 2. INTRODUÇÃO (2.5 – 2.8)
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 4, '2. Introdução (Parte II)', metrics.version);
  y = drawChapterBanner(doc, y, '2. Introdução · Objectivos, Hipóteses e Delimitação');

  y = drawParagraphSection(
    doc,
    y,
    '2.5. Objectivo geral',
    'Desenvolver e validar o sistema integrado MOÇAMBOLA para gestão unificada, acompanhamento em directo, governação disciplinar e difusão estatística oficial do futebol moçambicano em todos os escalões territoriais.'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('2.6. Objectivos específicos', MARGIN_X, y);
  y += 5.5;
  y = drawBullets(doc, y, [
    'Estruturar uma base de dados hierárquica por liga, província e distrito;',
    'Implementar filtros dinâmicos reactivos combinados (competição, época, casa/fora);',
    'Automatizar o motor disciplinar (cartões, acumulação e cumprimento de sanções);',
    'Disponibilizar visualização táctica de plantéis em 2D e 3D (Three.js);',
    'Assegurar persistência Cloud Firestore, controlo RBAC e funcionamento PWA offline.',
  ]);

  y += 4;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('2.7. Questões de pesquisa / Hipóteses', MARGIN_X, y);
  y += 5.5;
  y = drawBullets(doc, y, [
    'H1: A centralização reactiva reduz o tempo de publicação oficial de resultados e tabelas classificativas para menos de 1 minuto após o apito final.',
    'H2: Um motor disciplinar automático reduz erros de utilização irregular de atletas suspensos entre jornadas e competições.',
    'H3: A separação territorial por província e distrito preserva a integridade histórica das equipas promovidas e despromovidas.',
  ]);

  y += 4;
  drawParagraphSection(
    doc,
    y,
    '2.8. Delimitação do estudo',
    `O estudo delimita-se ao ecossistema do futebol federado e escolar de Moçambique (11 províncias e respectivos distritos), cobrindo provas nacionais, provinciais, distritais, escolares, femininas e a participação de clubes nacionais na Liga dos Campeões da CAF, para a época desportiva ${CURRENT_SEASON}.`
  );

  // ===========================================================================
  // PÁGINA 5 — 3. FUNDAMENTAÇÃO TEÓRICA
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 5, '3. Fundamentação Teórica', metrics.version);
  y = drawChapterBanner(doc, y, '3. Fundamentação Teórica');

  y = drawParagraphSection(
    doc,
    y,
    '3.1. Revisão da literatura',
    'A literatura em Sistemas de Informação Desportiva (SID) demonstra que plataformas centralizadas em nuvem aumentam a fiabilidade das estatísticas oficiais, reduzem a latência informacional entre órgãos federativos e democratizam o acesso público em países com ampla penetração de dispositivos móveis.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '3.2. Definição dos conceitos fundamentais',
    'Compreende os conceitos de Governação Desportiva Multi-Entidade (coordenação entre federação, ligas e associações territoriais), Homologação de Actas Digitais, Controlo de Acesso Baseado em Papéis (RBAC), Progressive Web App (PWA) e Persistência Reactiva em Tempo Real.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '3.3. Teorias relacionadas com o tema',
    'O projecto fundamenta-se na Teoria Geral dos Sistemas (Bertalanffy) pela interdependência entre federação, associações provinciais/distritais, clubes, árbitros e adeptos; no Domain-Driven Design (DDD, Evans) para isolamento dos motores de competição e disciplina; e no Modelo de Aceitação Tecnológica (TAM) focado em usabilidade multilingue.'
  );

  drawParagraphSection(
    doc,
    y,
    '3.4. Estudos e trabalhos relacionados',
    'Referenciam-se ecossistemas como o FIFA Connect (identificação única de jogadores e clubes via FIFA ID) e plataformas internacionais de gestão de ligas (COMET / Genius Sports), adaptando tais padrões à realidade territorial moçambicana (distritos, províncias, ligas femininas e desporto escolar).'
  );

  // ===========================================================================
  // PÁGINA 6 — 4. METODOLOGIA DA PESQUISA
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 6, '4. Metodologia da Pesquisa', metrics.version);
  y = drawChapterBanner(doc, y, '4. Metodologia da Pesquisa');

  y = drawParagraphSection(
    doc,
    y,
    '4.1. Tipo de pesquisa',
    'Pesquisa aplicada e tecnológica orientada pela metodologia Design Science Research (DSR), visando conceber, construir e avaliar um artefacto informático funcional de elevado impacto institucional.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '4.2. Abordagem metodológica',
    'Abordagem mista: qualitativa na interpretação de regulamentos da FMF, LMF e CAF e levantamento dos fluxos de arbitragem; quantitativa na agregação estatística de jornadas, classificações, golos e sanções disciplinares.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '4.3. Métodos de investigação',
    'Análise documental de regulamentos de provas, modelagem iterativa incremental (Agile/Scrum) e prototipagem rápida validada em ambiente web interactivo.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '4.4. Técnicas e instrumentos de recolha de dados',
    'Levantamento de fichas técnicas oficiais de jogo, formulários digitais estruturados por distrito/província e observação dos fluxos operacionais de delegados, árbitros e secretariados de clubes.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '4.5. População e amostra operacional',
    `Base activa configurada no sistema MOÇAMBOLA composta por ${metrics.competitionsCount} competições oficiais, ${metrics.clubsCount} clubes, ${metrics.playersCount} atletas registados, ${metrics.matchesCount} jogos calendarizados e ${ALL_ROLES.length} perfis distintos de utilizador.`
  );

  drawParagraphSection(
    doc,
    y,
    '4.6. Procedimentos de análise de dados',
    'Validação cruzada automática das tabelas classificativas (pontos, confronto directo, diferença de golos e golos marcados) e auditoria contínua de consistência disciplinar.'
  );

  // ===========================================================================
  // PÁGINA 7 — 5. MÉTODO DE RESOLUÇÃO DO PROBLEMA
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 7, '5. Método de Resolução', metrics.version);
  y = drawChapterBanner(doc, y, '5. Método de Resolução do Problema');

  y = drawParagraphSection(
    doc,
    y,
    '5.1. Diagnóstico da situação actual',
    'Identificou-se comunicação descentralizada entre associações provinciais/distritais e a sede central, inexistência de histórico consolidado por época desportiva e ausência de portais dedicados por escalão competitivo.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '5.2. Identificação das causas do problema',
    'Ausência de uma base de dados única estruturada por entidade organizadora, dependência de ferramentas offline não sincronizadas e falta de automatização das regras disciplinares e classificativas.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '5.3. Identificação das possíveis soluções',
    'Foram avaliadas três alternativas: (a) folhas de cálculo partilhadas; (b) CMS genérico com plugins desportivos limitados; (c) aplicação web SPA/PWA desenhada à medida com motor de domínio próprio e base NoSQL Cloud Firestore.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '5.4. Apresentação da solução proposta',
    'Adoptou-se a alternativa (c), implementando o portal integrado MOÇAMBOLA com contexto centralizado de estado, filtros combinados sem recarregamento, motor disciplinar automático e gestão territorial por província e distrito.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '5.5. Estratégia de implementação',
    'Desenvolvimento modular em fases: núcleo de dados -> portal público interactivo -> painéis administrativos RBAC -> motores disciplinar, FIFA Connect e visualização táctica 2D/3D -> sincronização Firestore e PWA.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '5.6. Tecnologias, ferramentas e recursos necessários',
    'React 19, TypeScript, Vite 8, Tailwind CSS, Lucide Icons, Three.js (campo táctico 3D), Firebase Cloud Firestore & Authentication, Node.js/Express e Service Worker PWA.'
  );

  drawParagraphSection(
    doc,
    y,
    '5.7. Procedimentos de teste e validação da solução',
    'Verificação estática rigorosa via compilador TypeScript (tsc --noEmit), compilação de produção Vite (npm run build), verificação de latência Firestore, testes de filtragem combinada e auditoria de regras de acesso.'
  );

  // ===========================================================================
  // PÁGINA 8 — 6. DESCRIÇÃO DO PROJECTO
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 8, '6. Descrição do Projecto', metrics.version);
  y = drawChapterBanner(doc, y, '6. Descrição do Projecto');

  y = drawParagraphSection(
    doc,
    y,
    '6.1. Apresentação geral & 6.2. Caracterização da solução proposta',
    `O sistema MOÇAMBOLA integra um portal público de acesso livre (notícias, classificações, jogos em directo, clubes, atletas, multimédia e páginas independentes por liga) e uma área institucional protegida composta por ${ALL_ADMIN_MODULES.length} módulos administrativos especializados.`
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('6.3. Requisitos Funcionais (RF)', MARGIN_X, y);
  y += 5;
  y = drawBullets(doc, y, [
    'RF01: Filtragem dinâmica combinada (Todas/Nacionais/CAF e Todos/Casa/Fora) com contadores reais;',
    'RF02: Gestão territorial completa (Nacional, Provincial, Distrital e Jogos Escolares) com registo por distrito;',
    'RF03: Portal exclusivo de clubes com plantel em perspectivas 2D e 3D e detalhe posicional;',
    'RF04: Motor disciplinar automático com registo de actas, cartões, sanções e recursos;',
    'RF05: Publicação editorial segmentada (notícias e multimédia masculina e feminina) com aprovação.',
  ]);

  y += 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('6.4. Requisitos Não Funcionais (RNF)', MARGIN_X, y);
  y += 5;
  y = drawBullets(doc, y, [
    'RNF01 (Desempenho): Actualização reactiva instantânea sem recarregamento da página;',
    'RNF02 (Segurança): Controlo RBAC granular por entidade/clube e regras Cloud Firestore;',
    'RNF03 (Disponibilidade): Modo offline via cache local e Service Worker PWA;',
    'RNF04 (Internacionalização): Suporte a 5 idiomas oficiais (PT, EN, FR, AR com RTL, SW);',
    'RNF05 (Usabilidade): Interface responsiva adaptada a computadores, tablets e telemóveis.',
  ]);

  y += 3;
  y = drawParagraphSection(
    doc,
    y,
    '6.5. Arquitectura e componentes do projecto',
    'Arquitectura em 3 camadas: (1) Camada de Apresentação (Portal Público, Painel Institucional e Visualização Táctica 2D/3D); (2) Camada Lógica e Estado (MocambolaContext, competitionEngine, disciplineEngine, i18n); (3) Camada de Dados (Firebase Cloud Firestore, LocalStorage resiliente e Cache PWA).'
  );

  drawParagraphSection(
    doc,
    y,
    '6.6. Resultados esperados',
    'Unificação da informação futebolística nacional em tempo real, redução drástica de falhas administrativas e maior visibilidade pública para competições seniores, femininas, distritais e escolares.'
  );

  // ===========================================================================
  // PÁGINA 9 — 7. PLANIFICAÇÃO E CRONOGRAMA
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 9, '7. Planificação e Cronograma', metrics.version);
  y = drawChapterBanner(doc, y, '7. Planificação e Cronograma');

  y = drawParagraphSection(
    doc,
    y,
    '7.1. Identificação das actividades & 7.2. Etapas de execução do projecto',
    'O plano de execução organiza-se em 6 etapas sequenciais e incrementais ao longo de 24 semanas (6 meses), garantindo entregas funcionais validadas em cada marco do projecto.'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('7.3. Cronograma de Actividades (6 Meses / 24 Semanas)', MARGIN_X, y);
  y += 4;

  // Table header
  const colEtapaW = 88;
  const colPeriodoW = 38;
  const colMonthW = (CONTENT_W - colEtapaW - colPeriodoW) / 6;

  doc.setFillColor(...NAVY);
  doc.rect(MARGIN_X, y, CONTENT_W, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('Etapa / Actividades', MARGIN_X + 2.5, y + 5.3);
  doc.text('Período', MARGIN_X + colEtapaW + 2, y + 5.3);
  for (let m = 0; m < 6; m += 1) {
    doc.text(`M${m + 1}`, MARGIN_X + colEtapaW + colPeriodoW + m * colMonthW + colMonthW / 2, y + 5.3, {
      align: 'center',
    });
  }
  y += 8;

  for (let idx = 0; idx < SCHEDULE_PHASES.length; idx += 1) {
    const ph = SCHEDULE_PHASES[idx];
    const actLines = doc.splitTextToSize(ph.actividades, colEtapaW - 5) as string[];
    const rowH = Math.max(15, 7 + actLines.length * 3.8);

    if (idx % 2 === 1) {
      doc.setFillColor(...BG_LIGHT);
      doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
    }
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.25);
    doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...SLATE_900);
    doc.text(ph.etapa, MARGIN_X + 2.5, y + 5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(...SLATE_600);
    doc.text(actLines, MARGIN_X + 2.5, y + 9.3);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...SLATE_900);
    doc.text(ph.periodo, MARGIN_X + colEtapaW + 2, y + rowH / 2 + 1);

    for (let m = 0; m < 6; m += 1) {
      const cellX = MARGIN_X + colEtapaW + colPeriodoW + m * colMonthW;
      doc.line(cellX, y, cellX, y + rowH);
      if (ph.weeks[m]) {
        doc.setFillColor(...GREEN);
        doc.roundedRect(cellX + 1.5, y + rowH / 2 - 2.2, colMonthW - 3, 4.4, 0.8, 0.8, 'F');
      }
    }
    y += rowH;
  }

  y += 8;
  drawParagraphSection(
    doc,
    y,
    '7.4. Recursos necessários',
    'Equipa técnica de engenharia de software, infraestrutura cloud Firebase/Firestore, conectividade de internet estável, dispositivos móveis e computadores para validação multi-ecrã e apoio documental das associações provinciais e distritais.'
  );

  // ===========================================================================
  // PÁGINA 10 — 8. ORÇAMENTAÇÃO DO PROJECTO
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 10, '8. Orçamentação do Projecto', metrics.version);
  y = drawChapterBanner(doc, y, '8. Orçamentação do Projecto');

  y = drawParagraphSection(
    doc,
    y,
    '8.1. – 8.7. Estrutura Geral de Custos',
    'O orçamento do projecto abrange a introdução orçamental (8.1), identificação dos recursos materiais (8.2), custos dos equipamentos informáticos (8.3), custos de software e tecnologias cloud (8.4), custos dos recursos humanos técnicos (8.5), custos operacionais de internet, transporte e escritório (8.6) e reserva para despesas imprevistas (8.7).'
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...NAVY);
  doc.text('8.8. Orçamento Geral do Projecto (Valores Estimados em Meticais — MT)', MARGIN_X, y);
  y += 4.5;

  const cNum = 10;
  const cDesc = 76;
  const cQty = 26;
  const cUnit = 31;

  doc.setFillColor(...NAVY);
  doc.rect(MARGIN_X, y, CONTENT_W, 8.5, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.text('N.º', MARGIN_X + cNum / 2, y + 5.5, { align: 'center' });
  doc.text('Descrição', MARGIN_X + cNum + 2.5, y + 5.5);
  doc.text('Quantidade', MARGIN_X + cNum + cDesc + cQty / 2, y + 5.5, { align: 'center' });
  doc.text('Preço unit. (MT)', MARGIN_X + cNum + cDesc + cQty + cUnit - 2, y + 5.5, { align: 'right' });
  doc.text('Total (MT)', PAGE_W - MARGIN_X - 2, y + 5.5, { align: 'right' });
  y += 8.5;

  for (let i = 0; i < BUDGET_ROWS.length; i += 1) {
    const row = BUDGET_ROWS[i];
    const rowTotal = row.quantity * row.unitPriceMt;
    const detailLines = doc.splitTextToSize(row.detail, cDesc - 5) as string[];
    const rowH = Math.max(14, 7 + detailLines.length * 3.7);

    if (i % 2 === 1) {
      doc.setFillColor(...BG_LIGHT);
      doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
    }
    doc.setDrawColor(...BORDER_COLOR);
    doc.setLineWidth(0.25);
    doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'S');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...SLATE_900);
    doc.text(String(row.num), MARGIN_X + cNum / 2, y + 6, { align: 'center' });

    doc.text(row.description, MARGIN_X + cNum + 2.5, y + 5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    doc.setTextColor(...SLATE_600);
    doc.text(detailLines, MARGIN_X + cNum + 2.5, y + 9.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...SLATE_900);
    doc.text(`${row.quantity} ${row.unitLabel}`, MARGIN_X + cNum + cDesc + cQty / 2, y + 6, {
      align: 'center',
    });
    doc.text(formatMt(row.unitPriceMt), MARGIN_X + cNum + cDesc + cQty + cUnit - 2, y + 6, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(formatMt(rowTotal), PAGE_W - MARGIN_X - 2, y + 6, { align: 'right' });

    y += rowH;
  }

  // TOTAL GERAL row
  doc.setFillColor(240, 253, 244);
  doc.setDrawColor(...GREEN);
  doc.setLineWidth(0.5);
  doc.rect(MARGIN_X, y, CONTENT_W, 10, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(5, 56, 28);
  doc.text('TOTAL GERAL', MARGIN_X + cNum + cDesc + cQty + cUnit - 2, y + 6.5, {
    align: 'right',
  });
  doc.setTextColor(...GREEN);
  doc.setFontSize(10.5);
  doc.text(`${formatMt(budgetTotal)} MT`, PAGE_W - MARGIN_X - 2, y + 6.5, {
    align: 'right',
  });
  y += 15;

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.2);
  doc.setTextColor(...SLATE_600);
  const noteLines = doc.splitTextToSize(
    'Nota: Os valores apresentados correspondem a estimativas de referência em Meticais (MT) para um ciclo completo de 6 meses de desenvolvimento, implantação e validação piloto, podendo ser ajustados mediante cotações reais de aquisição.',
    CONTENT_W
  ) as string[];
  doc.text(noteLines, MARGIN_X, y);

  // ===========================================================================
  // PÁGINA 11 — 9. ANÁLISE DE VIABILIDADE & 10. CONSIDERAÇÕES FINAIS
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 11, '9. Viabilidade e 10. Finais', metrics.version);
  y = drawChapterBanner(doc, y, '9. Análise de Viabilidade');

  y = drawParagraphSection(
    doc,
    y,
    '9.1. Viabilidade técnica',
    'Plenamente viável com recurso a tecnologias web abertas e consolidadas (React, TypeScript, Firebase), dispensando servidores físicos on-premise e garantindo compatibilidade fluida em dispositivos móveis e computadores de gama média.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '9.2. Viabilidade económica e financeira',
    `O investimento estimado de ${formatMt(budgetTotal)} MT apresenta elevado retorno institucional através da redução de custos recorrentes com papel, deslocações redundantes e falhas de registo, além de potenciar visibilidade para patrocínios digitais.`
  );

  y = drawParagraphSection(
    doc,
    y,
    '9.3. Viabilidade operacional',
    'A interface orientada por perfis (delegado, árbitro, clube, APF, ADF, jornalista e adepto) alinha-se directamente aos fluxos regulamentares já praticados nas jornadas desportivas em todo o país.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '9.4. Riscos e limitações do projecto',
    'Os riscos de conectividade intermitente em distritos rurais são mitigados mediante cache local persistente e suporte PWA offline, exigindo apenas sessões iniciais de capacitação dos operadores locais.',
    8
  );

  y = drawChapterBanner(doc, y, '10. Considerações Finais');

  y = drawParagraphSection(
    doc,
    y,
    '10.1. Síntese da proposta',
    'A presente Memória Descritiva demonstra a solidez científica, arquitectural e económica do sistema MOÇAMBOLA enquanto plataforma central de governação e acompanhamento do ecossistema futebolístico moçambicano.'
  );

  y = drawParagraphSection(
    doc,
    y,
    '10.2. Contributos esperados',
    'Maior transparência competitiva, valorização equitativa das competições provinciais, distritais, femininas e escolares, rastreabilidade disciplinar e modernização institucional contínua.'
  );

  drawParagraphSection(
    doc,
    y,
    '10.3. Perspectivas de implementação',
    'Expansão progressiva às 11 associações provinciais e associações distritais com integração contínua de acervos históricos e interoperabilidade internacional com os sistemas FIFA Connect e CAF.'
  );

  // ===========================================================================
  // PÁGINA 12 — 11. REFERÊNCIAS BIBLIOGRÁFICAS & 12. APÊNDICES E ANEXOS
  // ===========================================================================
  doc.addPage();
  y = drawPageChrome(doc, 12, '11. Referências e 12. Apêndices', metrics.version);
  y = drawChapterBanner(doc, y, '11. Referências Bibliográficas');

  y = drawBullets(doc, y, [
    'BERTALANFFY, L. v. Teoria Geral dos Sistemas. Petrópolis: Vozes, 2010.',
    `FMF — Federação Moçambicana de Futebol. Regulamento Geral das Competições e Código Disciplinar. Maputo, ${CURRENT_SEASON}.`,
    'FIFA. FIFA Connect Programme — Technical & Data Standards for Member Associations. Zurique, 2024.',
    'HEVNER, A. et al. Design Science in Information Systems Research. MIS Quarterly, v. 28, n. 1, p. 75-105, 2004.',
    'SOMMERVILLE, I. Engenharia de Software. 10. ed. São Paulo: Pearson, 2019.',
    'EVANS, E. Domain-Driven Design: Tackling Complexity in the Heart of Software. Addison-Wesley, 2003.',
  ]);

  y += 10;
  y = drawChapterBanner(doc, y, '12. Apêndices e Anexos');

  y = drawBullets(doc, y, [
    `Apêndice A: Matriz de Permissões RBAC dos ${ALL_ROLES.length} perfis institucionais e públicos configurados na plataforma.`,
    'Apêndice B: Esquema hierárquico territorial (11 Províncias, Distritos e Escolas Secundárias) e formulários de registo.',
    'Apêndice C: Documentação do Motor Disciplinar Automático e visualização táctica de plantéis em 2D e 3D.',
    'Anexo I: Regras de Segurança Cloud Firestore e Manifesto PWA em produção.',
  ]);

  y += 14;
  doc.setFillColor(...BG_LIGHT);
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.35);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, 28, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...NAVY);
  doc.text('TERMO DE AUTORIA E CONTACTO DO PROGRAMADOR', MARGIN_X + 6, y + 8);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_900);
  doc.text('Autor e Proprietário do Sistema: Franzíssi Tripalonga', MARGIN_X + 6, y + 15);
  doc.text(
    'E-mail: fttripas@gmail.com  ·  WhatsApp: +258849547771  ·  Documento gerado oficialmente pela plataforma MOÇAMBOLA',
    MARGIN_X + 6,
    y + 21
  );

  return doc;
}

export async function downloadMemorialPdf(metrics: MemorialMetrics): Promise<void> {
  const doc = await buildMemorialPdfDoc(metrics);
  const safeSeason = CURRENT_SEASON.replace(/[^a-zA-Z0-9_-]/g, '-');
  doc.save(`Memoria_Descritiva_Mocambola_${safeSeason}.pdf`);
}

export async function createMemorialPdfBlobUrl(metrics: MemorialMetrics): Promise<string> {
  const doc = await buildMemorialPdfDoc(metrics);
  const blob = doc.output('blob');
  return URL.createObjectURL(blob);
}
