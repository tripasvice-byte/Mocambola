import React, { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import {
  BarChart2,
  Box,
  Check,
  CheckCircle2,
  Edit3,
  GitBranch,
  Home,
  Info,
  Layers,
  Lock,
  LogOut,
  Printer,
  RotateCcw,
  Save,
  Settings,
  Shield,
  Shirt,
  Star,
  User,
  X,
  Zap,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { AfricanLanguage, Club, Player, PlayerPosition } from '../../types';
import {
  computePlayerDisciplineSummary,
  getClubPrimaryCompetition,
  PitchDisciplineIndicator,
  PlayerDisciplineSummary,
  resolveAllCardOccurrences,
} from '../../utils/disciplineEngine';
import { REAL_POSITION_OPTIONS } from '../../utils/football';
import { ClubCrest } from './ClubCrest';

const FieldPitch3DView = lazy(() =>
  import('./FieldPitch3DView').then((mod) => ({ default: mod.FieldPitch3DView }))
);

export interface TacticalBandSpec {
  key: string;
  short: string;
  label: string;
  count: number;
  preferredPositions: PlayerPosition[];
  basePosition: PlayerPosition;
}

export interface TacticalFormation {
  id: string;
  label: string;
  description: string;
  bands: TacticalBandSpec[];
}

export interface SavedClubLineup {
  formationId: string;
  slotPlayerIds?: Record<string, string>; // key: `${bandKey}:${slotIndex}` -> player.id
  coachNote?: string;
  updatedAt?: string;
  updatedByName?: string;
  updatedByRole?: string;
}

export function loadSavedClubLineup(clubId: string): SavedClubLineup | null {
  try {
    const raw = localStorage.getItem(`mocambola_lineup_v1_${clubId}`);
    if (!raw) return null;
    if (raw.trim().startsWith('{')) {
      const parsed = JSON.parse(raw) as SavedClubLineup;
      if (parsed && typeof parsed.formationId === 'string') return parsed;
      return null;
    }
    return { formationId: raw };
  } catch {
    return null;
  }
}

export function saveClubLineupToStorage(clubId: string, data: SavedClubLineup): void {
  try {
    localStorage.setItem(`mocambola_lineup_v1_${clubId}`, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function getRealPositionBadge(p: Player): string {
  const role = p.tacticalRole?.trim();
  if (role) {
    // Extract compact code in parentheses if present, e.g. "Lateral Direito (DD)" -> "DD"
    const parenMatch = role.match(/\(([A-Za-zÀ-ÿ0-9/]{2,6})\)/);
    if (parenMatch) return parenMatch[1].toUpperCase();
    if (role.length <= 14) return role;
    return role.slice(0, 14);
  }
  return p.position === 'AVA' ? 'ATA' : p.position;
}

export const TACTICAL_FORMATIONS: TacticalFormation[] = [
  {
    id: '1:4:3:3',
    label: '1-4-3-3',
    description: 'Clássico ofensivo com 3 avançados abertos',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 3, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 3, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:4:4:2',
    label: '1-4-4-2',
    description: 'Duas linhas de 4 equilibradas com 2 avançados',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 4, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 2, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:4:2:3:1',
    label: '1-4-2-3-1',
    description: 'Duplo pivô defensivo, 3 criativos e 1 ponta',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'md', short: 'MD', label: 'Volantes', count: 2, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'mo', short: 'MO', label: 'Criativos', count: 3, preferredPositions: ['MED', 'AVA'], basePosition: 'MED' },
      { key: 'pl', short: 'ATA', label: 'Ponta', count: 1, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:4:1:4:1',
    label: '1-4-1-4-1',
    description: '1 pivô fixo à frente da defesa e linha de 4 alta',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'md', short: 'MD', label: 'Pivô', count: 1, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'me', short: 'MED', label: 'Linha Alta', count: 4, preferredPositions: ['MED', 'AVA'], basePosition: 'MED' },
      { key: 'pl', short: 'ATA', label: 'Ponta', count: 1, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:5:2:2',
    label: '1-5-2-2',
    description: 'Linha de 5 atrás com 2 médios e dupla na frente',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 5, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 2, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 2, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:5:3:2',
    label: '1-5-3-2',
    description: 'Bloco defensivo reforçado com transições rápidas',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 5, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 3, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 2, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:3:5:2',
    label: '1-3-5-2',
    description: '3 centrais, meio-campo preenchido e 2 avançados',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 3, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 5, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 2, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:4:3:2:1',
    label: '1-4-3-2-1',
    description: 'Árvore de Natal com 3 médios, 2 apoios e 1 ponta',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'mc', short: 'MED', label: 'Centro', count: 3, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'mo', short: 'MO', label: 'Apoio', count: 2, preferredPositions: ['AVA', 'MED'], basePosition: 'AVA' },
      { key: 'pl', short: 'ATA', label: 'Ponta', count: 1, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
  {
    id: '1:4:5:1',
    label: '1-4-5-1',
    description: 'Meio-campo compacto de 5 com referência na frente',
    bands: [
      { key: 'gr', short: 'GR', label: 'Baliza', count: 1, preferredPositions: ['GR'], basePosition: 'GR' },
      { key: 'def', short: 'DEF', label: 'Defesa', count: 4, preferredPositions: ['DEF'], basePosition: 'DEF' },
      { key: 'med', short: 'MED', label: 'Meio-Campo', count: 5, preferredPositions: ['MED'], basePosition: 'MED' },
      { key: 'ava', short: 'ATA', label: 'Ataque', count: 1, preferredPositions: ['AVA'], basePosition: 'AVA' },
    ],
  },
];

const BOARD_COPY: Record<
  AfricanLanguage,
  {
    subtitle: string;
    navHome: string;
    navTeam: string;
    navStats: string;
    navSettings: string;
    navExit: string;
    barTitle: string;
    infoText: string;
    infoEditText: string;
    band1: string;
    band2: string;
    band3: string;
    band4: string;
    tacticalLine: string;
    actions: string;
    editMode: string;
    doneEdit: string;
    save: string;
    saved: string;
    print: string;
    reset: string;
    vacant: string;
    readyMsg: string;
    incompleteMsg: string;
    goTeam: string;
    benchTitle: string;
    benchHint: string;
    readOnlyBadge: string;
    authEditBadge: string;
    coachNoteLabel: string;
    coachNotePlaceholder: string;
    lastUpdate: string;
    modalTitle: string;
    slotPlayerLabel: string;
    realPositionLabel: string;
    customRoleLabel: string;
    baseLineLabel: string;
    playerNameLabel: string;
    jerseyNumberLabel: string;
    photoLabel: string;
    photoUrlPlaceholder: string;
    applyChanges: string;
    cancel: string;
  }
> = {
  pt: {
    subtitle: 'Esquema Tático e Organização da Equipa',
    navHome: 'Início',
    navTeam: 'Equipa',
    navStats: 'Estatísticas',
    navSettings: 'Definições',
    navExit: 'Sair',
    barTitle: 'Onze no Campo (Posição Real, Foto, Nome e Número)',
    infoText:
      'Posicionamento real dos jogadores no relvado com fotografia, nome, número e posição. Clique em qualquer atleta para ver a ficha.',
    infoEditText:
      'Modo de edição ativo: clique em qualquer lugar do campo para alterar o jogador, posição real, nome, número ou fotografia.',
    band1: 'FAIXA 1 - BALIZA',
    band2: 'FAIXA 2 - DEFESA',
    band3: 'FAIXA 3 - MEIO-CAMPO',
    band4: 'FAIXA 4 - ATAQUE',
    tacticalLine: 'Linha Tática',
    actions: 'Ações',
    editMode: 'Editar Jogadores / Posições',
    doneEdit: 'Concluir Edição',
    save: 'Guardar Escalação',
    saved: 'Escalação guardada!',
    print: 'Imprimir Equipa',
    reset: 'Restaurar',
    vacant: 'Vago',
    readyMsg: 'Equipa bem organizada. Pronto para o jogo!',
    incompleteMsg: 'Atletas posicionados: {placed}/{target}. Os espaços vazios aguardam inscrição oficial.',
    goTeam: 'Força',
    benchTitle: 'Banco / Restante Plantel',
    benchHint: 'Clique num jogador para abrir a ficha individual',
    readOnlyBadge: 'Edição reservada ao Treinador ou TI do Clube. Administradores não têm permissão para alterar a linha tática.',
    authEditBadge: 'Edição autorizada',
    coachNoteLabel: 'Base da informação do treinador',
    coachNotePlaceholder: 'Ex: Escalação confirmada pelo treinador principal para a jornada actual...',
    lastUpdate: 'Última atualização',
    modalTitle: 'Editar Jogador e Posição Real',
    slotPlayerLabel: 'Atleta escalado neste lugar',
    realPositionLabel: 'Posição real em campo',
    customRoleLabel: 'Função tática detalhada (opcional)',
    baseLineLabel: 'Linha principal do campo',
    playerNameLabel: 'Nome do jogador',
    jerseyNumberLabel: 'Número da camisola',
    photoLabel: 'Fotografia oficial (PNG/JPG ou URL)',
    photoUrlPlaceholder: 'https://...',
    applyChanges: 'Atualizar Dados e Lugar',
    cancel: 'Cancelar',
  },
  en: {
    subtitle: 'Tactical Formation & Team Organization',
    navHome: 'Home',
    navTeam: 'Squad',
    navStats: 'Stats',
    navSettings: 'Settings',
    navExit: 'Exit',
    barTitle: 'Starting XI (Real Position, Photo, Name & Number)',
    infoText:
      'Real pitch positioning with photo, name, number, and specific position. Click any player to open their profile.',
    infoEditText:
      'Edit mode active: click any slot on the pitch to update the player, real position, name, number, or photo.',
    band1: 'BAND 1 - GOAL',
    band2: 'BAND 2 - DEFENSE',
    band3: 'BAND 3 - MIDFIELD',
    band4: 'BAND 4 - ATTACK',
    tacticalLine: 'Tactical Line',
    actions: 'Actions',
    editMode: 'Edit Players / Positions',
    doneEdit: 'Done Editing',
    save: 'Save Lineup',
    saved: 'Lineup saved!',
    print: 'Print Squad',
    reset: 'Reset',
    vacant: 'Open',
    readyMsg: 'Squad well organized. Ready for matchday!',
    incompleteMsg: 'Placed players: {placed}/{target}. Open slots await official registration.',
    goTeam: 'Go',
    benchTitle: 'Bench / Rest of Squad',
    benchHint: 'Click a player to view their individual profile',
    readOnlyBadge: 'Editing is restricted to the Coach or Club IT. Administrators do not have permission to change the tactical line.',
    authEditBadge: 'Edit authorized',
    coachNoteLabel: 'Coach briefing / source note',
    coachNotePlaceholder: 'e.g. Lineup confirmed by head coach for this matchday...',
    lastUpdate: 'Last updated',
    modalTitle: 'Edit Player & Real Position',
    slotPlayerLabel: 'Assigned player for this slot',
    realPositionLabel: 'Real pitch position',
    customRoleLabel: 'Detailed tactical role (optional)',
    baseLineLabel: 'Primary pitch line',
    playerNameLabel: 'Player name',
    jerseyNumberLabel: 'Jersey number',
    photoLabel: 'Official photo (PNG/JPG or URL)',
    photoUrlPlaceholder: 'https://...',
    applyChanges: 'Update Data & Slot',
    cancel: 'Cancel',
  },
  fr: {
    subtitle: 'Schéma Tactique et Organisation de l’Équipe',
    navHome: 'Accueil',
    navTeam: 'Équipe',
    navStats: 'Statistiques',
    navSettings: 'Réglages',
    navExit: 'Sortir',
    barTitle: 'Onze sur le Terrain (Poste Réel, Photo, Nom et Numéro)',
    infoText:
      'Positionnement réel des joueurs avec photo, nom, numéro et poste exact. Cliquez sur un joueur pour voir sa fiche.',
    infoEditText:
      'Mode édition actif : cliquez sur un poste pour modifier le joueur, son poste réel, nom, numéro ou photo.',
    band1: 'LIGNE 1 - GARDIEN',
    band2: 'LIGNE 2 - DÉFENSE',
    band3: 'LIGNE 3 - MILIEU',
    band4: 'LIGNE 4 - ATTAQUE',
    tacticalLine: 'Ligne Tactique',
    actions: 'Actions',
    editMode: 'Modifier Joueurs / Postes',
    doneEdit: 'Terminer l’Édition',
    save: 'Enregistrer',
    saved: 'Composition enregistrée !',
    print: 'Imprimer l’Équipe',
    reset: 'Réinitialiser',
    vacant: 'Libre',
    readyMsg: 'Équipe bien organisée. Prête pour le match !',
    incompleteMsg: 'Joueurs placés : {placed}/{target}. Les places libres attendent une inscription officielle.',
    goTeam: 'Allez',
    benchTitle: 'Banc / Reste de l’Effectif',
    benchHint: 'Cliquez sur un joueur pour ouvrir sa fiche',
    readOnlyBadge: 'Édition réservée à l’Entraîneur ou à l’IT du Club. Les administrateurs ne peuvent pas modifier la ligne tactique.',
    authEditBadge: 'Édition autorisée',
    coachNoteLabel: 'Note de l’entraîneur',
    coachNotePlaceholder: 'Ex : Composition confirmée par l’entraîneur...',
    lastUpdate: 'Dernière mise à jour',
    modalTitle: 'Modifier Joueur et Poste Réel',
    slotPlayerLabel: 'Joueur placé à ce poste',
    realPositionLabel: 'Poste réel sur le terrain',
    customRoleLabel: 'Rôle tactique détaillé (optionnel)',
    baseLineLabel: 'Ligne principale',
    playerNameLabel: 'Nom du joueur',
    jerseyNumberLabel: 'Numéro de maillot',
    photoLabel: 'Photo officielle (PNG/JPG ou URL)',
    photoUrlPlaceholder: 'https://...',
    applyChanges: 'Mettre à jour',
    cancel: 'Annuler',
  },
  ar: {
    subtitle: 'التشكيل التكتيكي وتنظيم الفريق',
    navHome: 'الرئيسية',
    navTeam: 'الفريق',
    navStats: 'الإحصائيات',
    navSettings: 'الإعدادات',
    navExit: 'خروج',
    barTitle: 'التشكيلة الأساسية (المركز الحقيقي، الصورة، الاسم والرقم)',
    infoText: 'التوزيع الحقيقي للاعبين مع الصورة والاسم والرقم والمركز الفعلي. انقر على أي لاعب لعرض ملفه.',
    infoEditText: 'وضع التعديل نشط: انقر على أي مركز لتغيير اللاعب أو المركز الحقيقي أو الاسم أو الرقم أو الصورة.',
    band1: 'الخط 1 - الحراسة',
    band2: 'الخط 2 - الدفاع',
    band3: 'الخط 3 - الوسط',
    band4: 'الخط 4 - الهجوم',
    tacticalLine: 'الخط التكتيكي',
    actions: 'إجراءات',
    editMode: 'تعديل اللاعبين والمراكز',
    doneEdit: 'إنهاء التعديل',
    save: 'حفظ التشكيلة',
    saved: 'تم حفظ التشكيلة!',
    print: 'طباعة الفريق',
    reset: 'إعادة ضبط',
    vacant: 'شاغر',
    readyMsg: 'الفريق منظم بشكل جيد. جاهز للمباراة!',
    incompleteMsg: 'اللاعبون الموضوعون: {placed}/{target}. المراكز الشاغرة بانتظار التسجيل الرسمي.',
    goTeam: 'هيا',
    benchTitle: 'الدكة / بقية التشكيلة',
    benchHint: 'انقر على لاعب لفتح ملفه الشخصي',
    readOnlyBadge: 'التعديل مقتصر على المدرب أو تقنية معلومات النادي. لا يملك المسؤولون صلاحية تغيير الخط التكتيكي.',
    authEditBadge: 'التعديل مصرح به',
    coachNoteLabel: 'ملاحظات المدرب',
    coachNotePlaceholder: 'مثال: تشكيلة معتمدة من المدرب الرئيسي...',
    lastUpdate: 'آخر تحديث',
    modalTitle: 'تعديل اللاعب والمركز الحقيقي',
    slotPlayerLabel: 'اللاعب المخصص لهذا المركز',
    realPositionLabel: 'المركز الحقيقي في الملعب',
    customRoleLabel: 'الدور التكتيكي (اختياري)',
    baseLineLabel: 'الخط الأساسي',
    playerNameLabel: 'اسم اللاعب',
    jerseyNumberLabel: 'رقم القميص',
    photoLabel: 'الصورة الرسمية (PNG/JPG أو رابط)',
    photoUrlPlaceholder: 'https://...',
    applyChanges: 'تحديث البيانات والمركز',
    cancel: 'إلغاء',
  },
  sw: {
    subtitle: 'Mfumo wa Kimbinu na Mpangilio wa Timu',
    navHome: 'Mwanzo',
    navTeam: 'Timu',
    navStats: 'Takwimu',
    navSettings: 'Mipangilio',
    navExit: 'Toka',
    barTitle: 'Kikosi cha Kwanza (Nafasi Halisi, Picha, Jina na Namba)',
    infoText: 'Mpangilio halisi wa wachezaji na picha, jina, namba na nafasi halisi. Bofya mchezaji kuona wasifu.',
    infoEditText: 'Hali ya kuhariri imewashwa: bofya nafasi yoyote kubadilisha mchezaji, nafasi halisi, jina, namba au picha.',
    band1: 'SAFU 1 - GOLI',
    band2: 'SAFU 2 - ULINZI',
    band3: 'SAFU 3 - KIUNGO',
    band4: 'SAFU 4 - USHAMBULIAJI',
    tacticalLine: 'Mstari wa Kimbinu',
    actions: 'Vitendo',
    editMode: 'Hariri Wachezaji / Nafasi',
    doneEdit: 'Maliza Kuhariri',
    save: 'Hifadhi Kikosi',
    saved: 'Kikosi kimehifadhiwa!',
    print: 'Chapisha Timu',
    reset: 'Rejesha',
    vacant: 'Wazi',
    readyMsg: 'Timu imepangika vizuri. Tayari kwa mechi!',
    incompleteMsg: 'Wachezaji waliopangwa: {placed}/{target}. Nafasi zilizo wazi zinasubiri usajili rasmi.',
    goTeam: 'Mbele',
    benchTitle: 'Benchi / Kikosi Kilichobaki',
    benchHint: 'Bofya mchezaji kuona wasifu wake',
    readOnlyBadge: 'Uhariri ni kwa Kocha au TEHAMA wa Klabu pekee. Wasimamizi hawana ruhusa ya kubadilisha mstari wa kimbinu.',
    authEditBadge: 'Uhariri umeruhusiwa',
    coachNoteLabel: 'Maelezo ya kocha',
    coachNotePlaceholder: 'Mfano: Kikosi kimethibitishwa na kocha mkuu...',
    lastUpdate: 'Ilisasishwa mwisho',
    modalTitle: 'Hariri Mchezaji na Nafasi Halisi',
    slotPlayerLabel: 'Mchezaji katika nafasi hii',
    realPositionLabel: 'Nafasi halisi uwanjani',
    customRoleLabel: 'Jukumu la kimbinu (hiari)',
    baseLineLabel: 'Safu kuu',
    playerNameLabel: 'Jina la mchezaji',
    jerseyNumberLabel: 'Namba ya jezi',
    photoLabel: 'Picha rasmi (PNG/JPG au kiungo)',
    photoUrlPlaceholder: 'https://...',
    applyChanges: 'Sasisha Data na Nafasi',
    cancel: 'Ghairi',
  },
};

const SoccerBallIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" fill="#FFFFFF" stroke="#0F172A" strokeWidth="1.5" />
    <polygon points="12,7.2 15.8,9.9 14.3,14.3 9.7,14.3 8.2,9.9" fill="#0F172A" />
    <path
      d="M12 7.2V2.6M15.8 9.9l4.2-1.4M14.3 14.3l2.7 3.8M9.7 14.3L7 18.1M8.2 9.9L4 8.5"
      stroke="#0F172A"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

export interface AssignedBand extends TacticalBandSpec {
  bandIndex: number;
  players: (Player | undefined)[];
  filledCount: number;
}

export interface PlayerBandAssignment {
  bandIndex: number;
  short: string;
  label: string;
  isStarter: boolean;
}

export const CLUB_DEFAULT_FORMATIONS: Record<string, string> = {
  abb: '1:4:3:3',
  uds: '1:4:3:3',
  cds: '1:4:3:3',
  cfm: '1:4:4:2',
  cfb: '1:4:4:2',
  cfn: '1:5:3:2',
  cfl: '1:5:3:2',
  cfna: '1:4:4:2',
  max: '1:4:3:3',
  bdp: '1:4:4:2',
  adv: '1:4:3:3',
  chi: '1:4:4:2',
};

export function suggestFormationForSquad(squad: Player[]): string {
  const active = squad.filter((p) => p.status === 'ativo');
  const pool = active.length >= 9 ? active : squad;
  const defs = pool.filter((p) => p.position === 'DEF').length;
  const meds = pool.filter((p) => p.position === 'MED').length;
  const avas = pool.filter((p) => p.position === 'AVA').length;

  if (defs >= 5 && meds >= 3 && avas <= 2) return '1:5:3:2';
  if (defs >= 5 && meds === 2 && avas >= 2) return '1:5:3:2';
  if (defs <= 3 && meds >= 5 && avas >= 2) return '1:3:5:2';
  if (meds >= 5 && avas <= 1) return '1:4:5:1';
  if (meds >= 5 && avas <= 2) return '1:4:2:3:1';
  if (meds >= 4 && avas === 2) return '1:4:4:2';
  if (meds >= 3 && avas >= 3) return '1:4:3:3';
  if (defs >= 4 && meds >= 4 && avas === 1) return '1:4:1:4:1';
  return '1:4:3:3';
}

export function getDefaultFormationForClub(clubId: string | undefined, squad: Player[]): string {
  if (clubId && CLUB_DEFAULT_FORMATIONS[clubId]) {
    return CLUB_DEFAULT_FORMATIONS[clubId];
  }
  return suggestFormationForSquad(squad);
}

function sortByStarterPriority(players: Player[]): Player[] {
  return [...players].sort((a, b) => {
    const aActive = a.status === 'ativo' ? 0 : a.status === 'lesionado' ? 1 : 2;
    const bActive = b.status === 'ativo' ? 0 : b.status === 'lesionado' ? 1 : 2;
    if (aActive !== bActive) return aActive - bActive;
    if ((b.minutes || 0) !== (a.minutes || 0)) return (b.minutes || 0) - (a.minutes || 0);
    return a.number - b.number;
  });
}

function defaultBandInfoForPosition(pos: PlayerPosition): { bandIndex: number; short: string; label: string } {
  if (pos === 'GR') return { bandIndex: 1, short: 'GR', label: 'Baliza' };
  if (pos === 'DEF') return { bandIndex: 2, short: 'DEF', label: 'Defesa' };
  if (pos === 'MED') return { bandIndex: 3, short: 'MED', label: 'Meio-Campo' };
  return { bandIndex: 4, short: 'ATA', label: 'Ataque' };
}

export function assignSquadToFormation(
  squad: Player[],
  formationId: string,
  slotOverrides?: Record<string, string>,
  suspendedPlayerIds?: Set<string>
): {
  formation: TacticalFormation;
  bands: AssignedBand[];
  starterIds: Set<string>;
  bench: Player[];
  playerBandMap: Map<string, PlayerBandAssignment>;
} {
  const formation =
    TACTICAL_FORMATIONS.find((f) => f.id === formationId) ||
    TACTICAL_FORMATIONS.find((f) => f.id === suggestFormationForSquad(squad)) ||
    TACTICAL_FORMATIONS[0];

  const sortedPool = sortByStarterPriority(squad);
  const eligiblePool =
    suspendedPlayerIds && suspendedPlayerIds.size > 0
      ? sortedPool.filter((p) => !suspendedPlayerIds.has(p.id))
      : sortedPool;
  const byId = new Map(squad.map((p) => [p.id, p]));
  const usedIds = new Set<string>();
  const bandSlots: (Player | undefined)[][] = formation.bands.map((b) =>
    Array.from({ length: b.count }, () => undefined)
  );

  // Pass 0: Apply explicit coach / club IT slot overrides first (never place suspended players)
  if (slotOverrides) {
    formation.bands.forEach((band, bIdx) => {
      for (let sIdx = 0; sIdx < band.count; sIdx += 1) {
        const pid = slotOverrides[`${band.key}:${sIdx}`];
        if (!pid) continue;
        const player = byId.get(pid);
        if (
          player &&
          !usedIds.has(player.id) &&
          !(suspendedPlayerIds && suspendedPlayerIds.has(player.id))
        ) {
          bandSlots[bIdx][sIdx] = player;
          usedIds.add(player.id);
        }
      }
    });
  }

  // Pass 1: Strict primary position match
  formation.bands.forEach((band, idx) => {
    const primaryPos = band.preferredPositions[0];
    for (let sIdx = 0; sIdx < band.count; sIdx += 1) {
      if (bandSlots[idx][sIdx]) continue;
      const match = eligiblePool.find((p) => !usedIds.has(p.id) && p.position === primaryPos);
      if (!match) break;
      usedIds.add(match.id);
      bandSlots[idx][sIdx] = match;
    }
  });

  // Pass 2: Secondary preferred positions
  formation.bands.forEach((band, idx) => {
    for (const pos of band.preferredPositions.slice(1)) {
      for (let sIdx = 0; sIdx < band.count; sIdx += 1) {
        if (bandSlots[idx][sIdx]) continue;
        const match = eligiblePool.find((p) => !usedIds.has(p.id) && p.position === pos);
        if (!match) break;
        usedIds.add(match.id);
        bandSlots[idx][sIdx] = match;
      }
    }
  });

  // Pass 3: Fallback outfield players
  formation.bands.forEach((band, idx) => {
    if (band.basePosition === 'GR') return;
    for (let sIdx = 0; sIdx < band.count; sIdx += 1) {
      if (bandSlots[idx][sIdx]) continue;
      const fallback = eligiblePool.find((p) => !usedIds.has(p.id) && p.position !== 'GR');
      if (!fallback) break;
      usedIds.add(fallback.id);
      bandSlots[idx][sIdx] = fallback;
    }
  });

  const bands: AssignedBand[] = formation.bands.map((spec, idx) => {
    const slots = bandSlots[idx];
    return {
      ...spec,
      bandIndex: idx + 1,
      players: slots,
      filledCount: slots.filter(Boolean).length,
    };
  });

  const playerBandMap = new Map<string, PlayerBandAssignment>();
  bands.forEach((b) => {
    b.players.forEach((p) => {
      if (p) {
        playerBandMap.set(p.id, {
          bandIndex: b.bandIndex,
          short: b.short,
          label: b.label,
          isStarter: true,
        });
      }
    });
  });

  const bench = sortedPool.filter((p) => !usedIds.has(p.id));
  bench.forEach((p) => {
    const def = defaultBandInfoForPosition(p.position);
    playerBandMap.set(p.id, {
      ...def,
      isStarter: false,
    });
  });

  return {
    formation,
    bands,
    starterIds: usedIds,
    bench,
    playerBandMap,
  };
}

interface FieldPitchLineupProps {
  club?: Club;
  squad: Player[];
  primaryColor: string;
  secondaryColor: string;
  selectedFormation?: string;
  activeBandFilter?: 'ALL' | PlayerPosition;
  canEdit?: boolean;
  editorUser?: { name: string; role: string } | null;
  onChangeFormation?: (formationId: string) => void;
  onChangeBandFilter?: (pos: 'ALL' | PlayerPosition) => void;
  onSelectPlayer: (p: Player) => void;
  onSavePlayer?: (player: Omit<Player, 'id'> & { id?: string }) => void;
  onNavigateTab?: (tab: 'visao' | 'plantel' | 'estatisticas' | 'historia') => void;
  onScrollToDetails?: () => void;
  onExit?: () => void;
}

interface EditingSlotState {
  slotKey: string;
  bandLabel: string;
  selectedPlayerId: string;
  playerName: string;
  jerseyNumber: string;
  position: PlayerPosition;
  tacticalRole: string;
  photoUrl: string;
}

export const FieldPitchLineup: React.FC<FieldPitchLineupProps> = ({
  club,
  squad,
  primaryColor,
  secondaryColor,
  selectedFormation,
  activeBandFilter = 'ALL',
  canEdit = false,
  editorUser = null,
  onChangeFormation,
  onChangeBandFilter,
  onSelectPlayer,
  onSavePlayer,
  onNavigateTab,
  onScrollToDetails,
  onExit,
}) => {
  const { state, language, tPos, tRole } = useMocambola();
  const copy = BOARD_COPY[language] || BOARD_COPY.pt;

  const { disciplineMap, suspendedPlayerIds } = useMemo(() => {
    const comp = club ? getClubPrimaryCompetition(state, club.id) : undefined;
    const occs = resolveAllCardOccurrences(state);
    const map = new Map<string, PlayerDisciplineSummary>();
    const suspSet = new Set<string>();
    for (const p of squad) {
      const summary = computePlayerDisciplineSummary(state, p, {
        competitionId: comp?.id,
        season: comp?.season,
        allOccurrencesCache: occs,
      });
      map.set(p.id, summary);
      if (summary.isSuspended) suspSet.add(p.id);
    }
    return { disciplineMap: map, suspendedPlayerIds: suspSet };
  }, [state, club?.id, squad]);

  const [savedMeta, setSavedMeta] = useState<SavedClubLineup | null>(() =>
    club ? loadSavedClubLineup(club.id) : null
  );
  const [slotOverrides, setSlotOverrides] = useState<Record<string, string>>(
    () => (club ? loadSavedClubLineup(club.id)?.slotPlayerIds || {} : {})
  );
  const [coachNote, setCoachNote] = useState<string>(
    () => (club ? loadSavedClubLineup(club.id)?.coachNote || '' : '')
  );
  const [internalFormation, setInternalFormation] = useState<string>(() => {
    const saved = club ? loadSavedClubLineup(club.id)?.formationId : undefined;
    return saved || getDefaultFormationForClub(club?.id, squad);
  });
  const [editMode, setEditMode] = useState(false);
  const [perspective, setPerspective] = useState<'2d' | '3d'>('2d');
  const [editingSlot, setEditingSlot] = useState<EditingSlotState | null>(null);
  const [slotBlockWarning, setSlotBlockWarning] = useState<string | null>(null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);

  useEffect(() => {
    const loaded = club ? loadSavedClubLineup(club.id) : null;
    setSavedMeta(loaded);
    setSlotOverrides(loaded?.slotPlayerIds || {});
    setCoachNote(loaded?.coachNote || '');
    setInternalFormation(loaded?.formationId || getDefaultFormationForClub(club?.id, squad));
    setEditMode(false);
    setEditingSlot(null);
    setSlotBlockWarning(null);
  }, [club?.id]);

  useEffect(() => {
    if (!saveFeedback) return;
    const id = window.setTimeout(() => setSaveFeedback(null), 2600);
    return () => window.clearTimeout(id);
  }, [saveFeedback]);

  const activeFormationId = selectedFormation || internalFormation;

  const { formation, bands, bench } = useMemo(
    () => assignSquadToFormation(squad, activeFormationId, slotOverrides, suspendedPlayerIds),
    [squad, activeFormationId, slotOverrides, suspendedPlayerIds]
  );

  const macroBands = useMemo(() => {
    const groups: {
      pos: PlayerPosition;
      title: string;
      code: string;
      filled: number;
      target: number;
      icon: 'shirt' | 'shield' | 'ball' | 'star';
    }[] = [
      { pos: 'GR', title: copy.band1, code: 'GR', filled: 0, target: 0, icon: 'shirt' },
      { pos: 'DEF', title: copy.band2, code: 'DEF', filled: 0, target: 0, icon: 'shield' },
      { pos: 'MED', title: copy.band3, code: 'MED', filled: 0, target: 0, icon: 'ball' },
      { pos: 'AVA', title: copy.band4, code: 'ATA', filled: 0, target: 0, icon: 'star' },
    ];
    bands.forEach((b) => {
      const target = groups.find((g) => g.pos === b.basePosition);
      if (target) {
        target.filled += b.filledCount;
        target.target += b.count;
      }
    });
    return groups;
  }, [bands, copy]);

  const totalTargetSlots = formation.bands.reduce((acc, b) => acc + b.count, 0);
  const totalStartersPlaced = bands.reduce((acc, b) => acc + b.filledCount, 0);

  const handleSelectFormation = (id: string) => {
    if (!canEdit) return;
    if (onChangeFormation) onChangeFormation(id);
    else setInternalFormation(id);
  };

  const handleSave = () => {
    if (!canEdit || !club) return;
    const payload: SavedClubLineup = {
      formationId: activeFormationId,
      slotPlayerIds: slotOverrides,
      coachNote: coachNote.trim() || undefined,
      updatedAt: new Date().toISOString(),
      updatedByName: editorUser?.name,
      updatedByRole: editorUser?.role,
    };
    saveClubLineupToStorage(club.id, payload);
    setSavedMeta(payload);
    setSaveFeedback(copy.saved);
  };

  const handleReset = () => {
    if (!canEdit || !club) return;
    try {
      localStorage.removeItem(`mocambola_lineup_v1_${club.id}`);
    } catch {
      // ignore
    }
    const suggested = getDefaultFormationForClub(club.id, squad);
    setSavedMeta(null);
    setSlotOverrides({});
    setCoachNote('');
    if (onChangeFormation) onChangeFormation(suggested);
    else setInternalFormation(suggested);
    onChangeBandFilter?.('ALL');
  };

  const openSlotEditor = (slotKey: string, bandLabel: string, p?: Player) => {
    if (!canEdit) return;
    setSlotBlockWarning(null);
    setEditingSlot({
      slotKey,
      bandLabel,
      selectedPlayerId: p?.id || '',
      playerName: p?.name || '',
      jerseyNumber: p ? String(p.number) : '',
      position: p?.position || 'MED',
      tacticalRole: p?.tacticalRole || '',
      photoUrl: p?.photoUrl || '',
    });
  };

  const handlePickSlotPlayer = (playerId: string) => {
    if (!editingSlot) return;
    const disc = playerId ? disciplineMap.get(playerId) : undefined;
    if (disc?.isSuspended) {
      setSlotBlockWarning(
        `Jogador suspenso (${disc.pendingGamesCount} jogo(s) por cumprir) — não pode ser colocado na formação tática.`
      );
      return;
    }
    setSlotBlockWarning(null);
    const p = squad.find((x) => x.id === playerId);
    if (!p) {
      setEditingSlot({ ...editingSlot, selectedPlayerId: '' });
      return;
    }
    setEditingSlot({
      ...editingSlot,
      selectedPlayerId: p.id,
      playerName: p.name,
      jerseyNumber: String(p.number),
      position: p.position,
      tacticalRole: p.tacticalRole || '',
      photoUrl: p.photoUrl || '',
    });
  };

  const handleApplySlotEdit = () => {
    if (!canEdit || !editingSlot) return;
    if (editingSlot.selectedPlayerId && disciplineMap.get(editingSlot.selectedPlayerId)?.isSuspended) {
      setSlotBlockWarning('Não é possível escalar um jogador suspenso na formação tática.');
      return;
    }
    const targetPlayer = squad.find((p) => p.id === editingSlot.selectedPlayerId);

    // Swap player into this slot
    const nextOverrides = { ...slotOverrides };
    if (editingSlot.selectedPlayerId) {
      Object.keys(nextOverrides).forEach((k) => {
        if (nextOverrides[k] === editingSlot.selectedPlayerId && k !== editingSlot.slotKey) {
          delete nextOverrides[k];
        }
      });
      nextOverrides[editingSlot.slotKey] = editingSlot.selectedPlayerId;
    } else {
      delete nextOverrides[editingSlot.slotKey];
    }
    setSlotOverrides(nextOverrides);

    // Save real player info updates (name, number, real position, photo)
    if (targetPlayer && onSavePlayer) {
      const parsedNum = Number(editingSlot.jerseyNumber);
      onSavePlayer({
        ...targetPlayer,
        name: editingSlot.playerName.trim() || targetPlayer.name,
        number: Number.isFinite(parsedNum) && parsedNum > 0 ? Math.round(parsedNum) : targetPlayer.number,
        position: editingSlot.position,
        tacticalRole: editingSlot.tacticalRole.trim() || undefined,
        photoUrl: editingSlot.photoUrl.trim() || undefined,
      });
    }

    if (club) {
      const payload: SavedClubLineup = {
        formationId: activeFormationId,
        slotPlayerIds: nextOverrides,
        coachNote: coachNote.trim() || undefined,
        updatedAt: new Date().toISOString(),
        updatedByName: editorUser?.name,
        updatedByRole: editorUser?.role,
      };
      saveClubLineupToStorage(club.id, payload);
      setSavedMeta(payload);
    }

    setEditingSlot(null);
    setSaveFeedback(copy.saved);
  };

  const renderBandIcon = (icon: 'shirt' | 'shield' | 'ball' | 'star', active: boolean) => {
    if (icon === 'shirt') {
      return (
        <Shirt
          className={`w-6 h-6 shrink-0 ${active ? 'text-white' : 'text-[#0044AA]'}`}
          fill={active ? 'currentColor' : '#1D6CE0'}
        />
      );
    }
    if (icon === 'shield') {
      return (
        <Shield
          className={`w-6 h-6 shrink-0 ${active ? 'text-white' : 'text-[#0044AA]'}`}
          fill={active ? 'currentColor' : '#1D6CE0'}
        />
      );
    }
    if (icon === 'ball') {
      return <SoccerBallIcon className="w-6 h-6 shrink-0 drop-shadow-xs" />;
    }
    return (
      <Star
        className={`w-6 h-6 shrink-0 ${active ? 'text-[#FACC15]' : 'text-[#D97706]'}`}
        fill="#FACC15"
      />
    );
  };

  const renderPlayerToken = (
    p: Player | undefined,
    slotKey: string,
    bandLabel: string,
    roleCode: string,
    dimmed: boolean
  ) => {
    if (!p) {
      return (
        <button
          type="button"
          onClick={() => (canEdit && editMode ? openSlotEditor(slotKey, bandLabel) : undefined)}
          className={`flex flex-col items-center transition-opacity ${
            dimmed ? 'opacity-25' : 'opacity-70'
          } ${canEdit && editMode ? 'cursor-pointer hover:opacity-100' : 'cursor-default'}`}
        >
          <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-full bg-[#0A3A12]/65 border-2 border-dashed border-white/70 flex items-center justify-center text-[10px] font-bold text-white/95 shadow">
            {canEdit && editMode ? <Edit3 className="w-4 h-4" /> : copy.vacant}
          </div>
          <span className="mt-1 px-2 py-0.5 rounded bg-black/55 text-[9.5px] font-bold text-white/90 whitespace-nowrap">
            {roleCode}
          </span>
        </button>
      );
    }

    const displayName = p.name.trim();
    const parts = displayName.split(/\s+/);
    const shortDisplay =
      displayName.length > 14 && parts.length > 1
        ? `${parts[0]} ${parts[parts.length - 1].slice(0, 1)}.`
        : parts.length > 2
        ? `${parts[0]} ${parts[parts.length - 1]}`
        : displayName;

    const realPosBadge = getRealPositionBadge(p);
    const fullPosTooltip = p.tacticalRole ? `${p.tacticalRole} (${tPos(p.position)})` : tPos(p.position);
    const disc = disciplineMap.get(p.id);
    const discStatus: PitchDisciplineIndicator = disc?.disciplineStatus || 'disponivel';
    const discDotColor =
      discStatus === 'suspenso'
        ? 'bg-[#EF4444]'
        : discStatus === 'em_risco'
        ? 'bg-[#F97316]'
        : discStatus === 'advertido'
        ? 'bg-[#FACC15]'
        : 'bg-[#22C55E]';
    const discTitle =
      discStatus === 'suspenso'
        ? `Suspenso (${disc?.pendingGamesCount || 1} jogo(s))`
        : discStatus === 'em_risco'
        ? `Em risco (${disc?.activeCycleYellows}/${disc?.yellowLimit} amarelos)`
        : discStatus === 'advertido'
        ? `Advertido (${disc?.yellowCards} amarelo(s))`
        : 'Disponível';

    return (
      <button
        type="button"
        onClick={() => (canEdit && editMode ? openSlotEditor(slotKey, bandLabel, p) : onSelectPlayer(p))}
        className={`group flex flex-col items-center transition-all cursor-pointer focus:outline-none relative ${
          dimmed ? 'opacity-35 scale-95' : 'hover:scale-105 hover:z-30'
        }`}
        title={`${p.name} (#${p.number} · ${fullPosTooltip} · ${discTitle})`}
      >
        <div className="relative">
          <div
            className={`w-11 h-11 sm:w-14 sm:h-14 rounded-full overflow-hidden shadow-lg border-[3px] ring-2 ring-white/90 bg-[#0F2A56] flex items-center justify-center ${
              canEdit && editMode ? 'border-[#FACC15]' : 'border-[#1D7BF2]'
            }`}
          >
            {p.photoUrl ? (
              <img
                src={p.photoUrl}
                alt={p.name}
                className="w-full h-full object-cover object-top"
              />
            ) : (
              <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
                <rect width="64" height="64" fill="#1E3A8A" />
                <path
                  d="M10 64 C10 46 20 39 32 39 C44 39 54 46 54 64 Z"
                  fill={primaryColor || '#0057C2'}
                />
                <path
                  d="M25 39 L32 47 L39 39"
                  fill="none"
                  stroke={secondaryColor || '#FFFFFF'}
                  strokeWidth="2.5"
                />
                <circle cx="32" cy="24" r="10.5" fill="#94A3B8" />
              </svg>
            )}
          </div>
          {canEdit && editMode && (
            <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-[#FACC15] text-[#0F172A] flex items-center justify-center border border-white shadow">
              <Edit3 className="w-2.5 h-2.5" />
            </span>
          )}
          {/* Disciplinary indicator badge */}
          <span
            className={`absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm ${discDotColor}`}
            title={discTitle}
            aria-label={discTitle}
          />
          {/* Jersey number badge */}
          <span className="absolute -bottom-0.5 -right-1 w-5 h-5 sm:w-[22px] sm:h-[22px] rounded-full bg-gradient-to-b from-[#2E8BFF] to-[#0044AA] text-white flex items-center justify-center text-[10px] sm:text-[11px] font-display font-extrabold border-2 border-white shadow tabular-nums">
            {p.number}
          </span>
        </div>

        <span className="mt-1 px-2.5 py-0.5 rounded bg-gradient-to-b from-[#0A2558] to-[#06183A] border border-[#1D7BF2]/55 text-[10px] sm:text-[11px] font-bold text-white whitespace-nowrap max-w-[120px] truncate shadow-md group-hover:from-[#0057C2] group-hover:to-[#003A8C] transition-colors">
          {shortDisplay}
        </span>
        <span className="mt-0.5 px-2 py-[1px] rounded bg-white border border-[#CBD5E1] text-[9px] font-extrabold text-[#0A2558] tracking-wide shadow-xs leading-tight max-w-[116px] truncate">
          {realPosBadge}
        </span>
      </button>
    );
  };

  return (
    <div className="w-full rounded-xl border border-[#B8C4D4] bg-[#F1F5F9] shadow-lg overflow-hidden select-none print:border-0 print:shadow-none">
      {/* 1. NAVY TOP HEADER BAR WITH GOLD ACCENT */}
      <div
        className="w-full px-4 sm:px-5 py-3 flex flex-col md:flex-row md:items-center justify-between gap-3 border-b-[4px] border-[#FACC15]"
        style={{
          background: 'linear-gradient(90deg, #001A44 0%, #003A8C 52%, #001F52 100%)',
        }}
      >
        <div className="flex items-center gap-3 min-w-0">
          {club ? (
            <ClubCrest
              clubId={club.id}
              logoUrl={club.logoUrl}
              shortName={club.shortName}
              primaryColor={club.primaryColor}
              secondaryColor={club.secondaryColor}
              shieldStyle={club.shieldStyle}
              size={52}
            />
          ) : (
            <div className="w-12 h-12 rounded-lg bg-white/15 border border-white/25 flex items-center justify-center">
              <SoccerBallIcon className="w-7 h-7" />
            </div>
          )}
          <div className="min-w-0">
            <h2 className="font-display font-extrabold text-xl sm:text-2xl text-white leading-tight truncate tracking-wide">
              {club ? club.name : 'MOÇAMBOLA'}
            </h2>
            <p className="text-xs sm:text-[13px] italic font-medium text-sky-100/95 truncate">
              {copy.subtitle}
            </p>
          </div>
        </div>

        {/* Right 5 Quick Navigation Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar print:hidden md:border-s md:border-white/25 md:ps-4">
          <button
            type="button"
            onClick={() => onNavigateTab?.('visao')}
            className="flex flex-col items-center justify-center min-w-[58px] px-2.5 py-1.5 rounded-md text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <Home className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
            <span className="text-[11px] font-semibold leading-none">{copy.navHome}</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeBandFilter?.('ALL')}
            className="flex flex-col items-center justify-center min-w-[66px] px-3 py-1.5 rounded-md text-white shadow-inner border border-sky-300/40 cursor-pointer"
            style={{ background: 'linear-gradient(180deg, #2196F3 0%, #0D62D9 100%)' }}
          >
            <SoccerBallIcon className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
            <span className="text-[11px] font-bold leading-none">{copy.navTeam}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab?.('estatisticas')}
            className="flex flex-col items-center justify-center min-w-[62px] px-2.5 py-1.5 rounded-md text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <BarChart2 className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
            <span className="text-[11px] font-semibold leading-none">{copy.navStats}</span>
          </button>
          <button
            type="button"
            onClick={() => onScrollToDetails?.()}
            className="flex flex-col items-center justify-center min-w-[62px] px-2.5 py-1.5 rounded-md text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <Settings className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
            <span className="text-[11px] font-semibold leading-none">{copy.navSettings}</span>
          </button>
          <button
            type="button"
            onClick={() => onExit?.()}
            className="flex flex-col items-center justify-center min-w-[54px] px-2.5 py-1.5 rounded-md text-white/90 hover:bg-white/12 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4 sm:w-5 sm:h-5 mb-0.5" />
            <span className="text-[11px] font-semibold leading-none">{copy.navExit}</span>
          </button>
        </div>
      </div>

      {/* INNER BODY */}
      <div className="p-3 sm:p-4 space-y-3.5 bg-gradient-to-b from-[#F8FAFC] to-[#E9EEF5]">
        {/* 2. BLUE TITLE BAR + INFO STRIP */}
        <div className="rounded-lg overflow-hidden border border-[#93B4E0] shadow-xs">
          <div
            className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-white"
            style={{ background: 'linear-gradient(90deg, #003A96 0%, #0A61CB 100%)' }}
          >
            <div className="flex items-center gap-2">
              <GitBranch className="w-4 h-4 shrink-0 text-sky-200" />
              <h3 className="font-display font-extrabold text-base sm:text-lg tracking-wide">
                {copy.barTitle}
              </h3>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <div
                className="inline-flex items-center rounded-md bg-black/30 border border-white/25 p-0.5 text-[11px] font-extrabold print:hidden"
                role="group"
                aria-label="Perspectiva do Plantel"
              >
                <button
                  type="button"
                  onClick={() => setPerspective('2d')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    perspective === '2d'
                      ? 'bg-[#FACC15] text-[#0F172A] shadow-xs'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>2D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPerspective('3d')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded transition-colors cursor-pointer ${
                    perspective === '3d'
                      ? 'bg-[#FACC15] text-[#0F172A] shadow-xs'
                      : 'text-white/90 hover:bg-white/10'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>3D</span>
                </button>
              </div>
              {canEdit ? (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-500/25 border border-emerald-300/60 text-[10.5px] font-bold text-white">
                  <CheckCircle2 className="w-3 h-3" />
                  {copy.authEditBadge}: {editorUser?.role ? tRole(editorUser.role as never) : ''}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-black/25 border border-white/25 text-[10.5px] font-semibold text-white/90">
                  <Lock className="w-3 h-3" />
                  {tRole('Treinador')} / {tRole('TI do Clube')}
                </span>
              )}
            </div>
          </div>
          <div className="px-3.5 py-2 bg-[#DCEBFF] flex items-center gap-2 text-xs text-[#0F2A56]">
            <span className="w-4 h-4 rounded-full bg-[#0057C2] text-white flex items-center justify-center shrink-0">
              <Info className="w-3 h-3" />
            </span>
            <p className="italic font-medium leading-snug">
              {canEdit && editMode ? copy.infoEditText : copy.infoText}
            </p>
          </div>
        </div>

        {/* 3. FOUR TACTICAL BAND CARDS */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {macroBands.map((b) => {
            const isSelected = activeBandFilter === b.pos;
            const isDefaultHighlight = activeBandFilter === 'ALL' && b.pos === 'MED';
            const useBlueStyle = isSelected || isDefaultHighlight;
            const isIncomplete = b.filled < b.target;
            return (
              <button
                key={b.pos}
                type="button"
                onClick={() =>
                  onChangeBandFilter?.(activeBandFilter === b.pos ? 'ALL' : b.pos)
                }
                className={`rounded-lg px-3 py-2.5 flex items-center justify-center gap-2.5 border shadow-xs transition-all cursor-pointer ${
                  useBlueStyle
                    ? 'border-[#003380] text-white shadow-md'
                    : 'bg-gradient-to-b from-white to-[#E6EDF5] border-[#B6C4D8] text-[#0F172A] hover:border-[#0057C2]'
                }`}
                style={
                  useBlueStyle
                    ? { background: 'linear-gradient(180deg, #0E6CE6 0%, #003A8C 100%)' }
                    : undefined
                }
              >
                {renderBandIcon(b.icon, useBlueStyle)}
                <div className="text-start leading-tight">
                  <div
                    className={`text-[10px] font-extrabold uppercase tracking-wider ${
                      useBlueStyle ? 'text-sky-100' : 'text-[#334155]'
                    }`}
                  >
                    {b.title}
                  </div>
                  <div className="font-display font-extrabold text-base sm:text-lg tabular-nums leading-tight mt-0.5">
                    {b.code}{' '}
                    <span
                      className={
                        useBlueStyle
                          ? isIncomplete
                            ? 'text-[#FDE047]'
                            : 'text-[#86EFAC]'
                          : isIncomplete
                          ? 'text-[#DC2626]'
                          : 'text-[#059669]'
                      }
                    >
                      ({b.filled}/{b.target})
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* 4. MAIN 2-COLUMN GRID */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_285px] xl:grid-cols-[1fr_305px] gap-3.5 items-stretch">
          {/* LEFT: 2D PITCH OR INTERACTIVE 3D STADIUM PERSPECTIVE */}
          {perspective === '3d' ? (
            <Suspense
              fallback={
                <div className="w-full h-[460px] sm:h-[520px] rounded-lg border-2 border-[#0F4D0B] bg-[#0B1E3F] flex items-center justify-center text-white text-sm font-bold">
                  A carregar perspectiva 3D do estádio...
                </div>
              }
            >
              <FieldPitch3DView
                club={club}
                bands={bands}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                activeBandFilter={activeBandFilter}
                canEdit={canEdit}
                editMode={editMode}
                language={language}
                disciplineMap={disciplineMap}
                getRealPositionBadge={getRealPositionBadge}
                onSelectPlayer={onSelectPlayer}
                onEditSlot={(slotKey, bandLabel, p) => openSlotEditor(slotKey, bandLabel, p)}
              />
            </Suspense>
          ) : (
          <div className="relative rounded-lg overflow-x-auto bg-[#146510] p-2 sm:p-2.5 border-2 border-[#0F4D0B] shadow-inner">
            <div
              className="relative min-w-[600px] w-full min-h-[395px] sm:min-h-[445px] rounded overflow-hidden flex flex-col"
              style={{
                background:
                  'repeating-linear-gradient(90deg, #1E7E14 0%, #1E7E14 7.142%, #29961B 7.142%, #29961B 14.285%)',
                boxShadow: 'inset 0 0 42px rgba(0, 0, 0, 0.35)',
              }}
            >
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 800 440"
                preserveAspectRatio="none"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                <rect x="16" y="14" width="768" height="412" stroke="rgba(255,255,255,0.9)" strokeWidth="2.8" />
                <line x1="400" y1="14" x2="400" y2="426" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <circle cx="400" cy="220" r="60" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <circle cx="400" cy="220" r="4.5" fill="#FFFFFF" />

                <rect x="16" y="102" width="114" height="236" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <rect x="16" y="160" width="44" height="120" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <circle cx="94" cy="220" r="3.8" fill="#FFFFFF" />
                <path d="M 130 174 A 50 50 0 0 1 130 266" stroke="rgba(255,255,255,0.9)" strokeWidth="2.5" fill="none" />
                <rect x="3" y="182" width="13" height="76" stroke="rgba(255,255,255,0.85)" strokeWidth="2" fill="rgba(255,255,255,0.16)" />

                <rect x="670" y="102" width="114" height="236" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <rect x="740" y="160" width="44" height="120" stroke="rgba(255,255,255,0.9)" strokeWidth="2.6" />
                <circle cx="706" cy="220" r="3.8" fill="#FFFFFF" />
                <path d="M 670 174 A 50 50 0 0 0 670 266" stroke="rgba(255,255,255,0.9)" strokeWidth="2.5" fill="none" />
                <rect x="784" y="182" width="13" height="76" stroke="rgba(255,255,255,0.85)" strokeWidth="2" fill="rgba(255,255,255,0.16)" />

                <path d="M 16 32 A 18 18 0 0 0 34 14" stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" fill="none" />
                <path d="M 16 408 A 18 18 0 0 1 34 426" stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" fill="none" />
                <path d="M 784 32 A 18 18 0 0 1 766 14" stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" fill="none" />
                <path d="M 784 408 A 18 18 0 0 0 766 426" stroke="rgba(255,255,255,0.9)" strokeWidth="2.2" fill="none" />
              </svg>

              <div className="relative z-10 flex flex-1 w-full h-full px-4 sm:px-6 py-4">
                {bands.map((band) => {
                  const dimmed =
                    activeBandFilter !== 'ALL' && band.basePosition !== activeBandFilter;
                  return (
                    <div
                      key={band.key}
                      className="flex-1 flex flex-col items-center justify-evenly gap-2 px-1"
                    >
                      {band.players.map((p, pIdx) => {
                        const slotKey = `${band.key}:${pIdx}`;
                        if (!p && !(canEdit && editMode)) {
                          return null;
                        }
                        return (
                          <div key={`${slotKey}-${p?.id || 'empty'}`}>
                            {renderPlayerToken(p, slotKey, `${band.label} (${band.short})`, band.short, dimmed)}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {/* RIGHT: LINHA TÁTICA & AÇÕES */}
          <div className="flex flex-col gap-3.5 justify-between">
            {/* CARD 1: LINHA TÁTICA */}
            <div className="rounded-lg border border-[#93B4E0] bg-white shadow-sm overflow-hidden">
              <div
                className="px-3.5 py-2 flex items-center gap-2 text-white"
                style={{ background: 'linear-gradient(90deg, #003A96 0%, #0A61CB 100%)' }}
              >
                <GitBranch className="w-4 h-4 shrink-0 text-sky-200" />
                <h4 className="font-display font-extrabold text-base tracking-wide">
                  {copy.tacticalLine}
                </h4>
              </div>

              <div className="p-3 space-y-2.5 bg-gradient-to-b from-white to-[#F1F5F9]">
                <div
                  className="rounded-md py-2 px-3 text-center text-white font-display font-extrabold text-2xl sm:text-3xl tracking-wider shadow-inner tabular-nums"
                  style={{ background: 'linear-gradient(180deg, #0D6EFD 0%, #0047B3 100%)' }}
                >
                  {formation.label}
                </div>
                <p className="text-[11px] italic text-center text-[#1E3A5F] font-medium px-1">
                  {formation.description}
                </p>

                <div className="grid grid-cols-3 gap-1.5 pt-0.5">
                  {TACTICAL_FORMATIONS.map((f) => {
                    const active = f.id === formation.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleSelectFormation(f.id)}
                        className={`relative py-2 px-1 rounded-md text-xs font-display font-extrabold tabular-nums border transition-all ${
                          active
                            ? 'text-white border-[#003380] shadow-md'
                            : 'bg-gradient-to-b from-white to-[#E8EEF6] border-[#B6C4D8] text-[#0F172A]'
                        } ${canEdit ? 'cursor-pointer hover:border-[#0057C2]' : 'opacity-75 cursor-not-allowed'}`}
                        style={
                          active
                            ? { background: 'linear-gradient(180deg, #1E7BF2 0%, #0047B3 100%)' }
                            : undefined
                        }
                        title={f.description}
                      >
                        {f.label}
                        {active && (
                          <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-white text-[#0047B3] flex items-center justify-center shadow border border-[#0047B3]">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* CARD 2: AÇÕES (Strictly Coach / Club IT) */}
            <div className="rounded-lg border border-[#93B4E0] bg-white shadow-sm overflow-hidden print:hidden">
              <div
                className="px-3.5 py-2 flex items-center gap-2 text-white"
                style={{ background: 'linear-gradient(90deg, #003A96 0%, #0A61CB 100%)' }}
              >
                <Zap className="w-4 h-4 shrink-0 text-[#FACC15]" fill="#FACC15" />
                <h4 className="font-display font-extrabold text-base tracking-wide">
                  {copy.actions}
                </h4>
              </div>

              <div className="p-3 space-y-2 bg-gradient-to-b from-white to-[#F1F5F9]">
                {canEdit ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setEditMode((v) => !v)}
                      className={`w-full py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
                        editMode
                          ? 'bg-[#FACC15] text-[#0F172A] border-[#CA8A04] shadow-sm'
                          : 'bg-[#0F2A56] text-white border-[#0A1F40] hover:bg-[#173A73]'
                      }`}
                    >
                      <Edit3 className="w-3.5 h-3.5 shrink-0" />
                      <span>{editMode ? copy.doneEdit : copy.editMode}</span>
                    </button>

                    <label className="block">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#334155] block mb-1">
                        {copy.coachNoteLabel}
                      </span>
                      <textarea
                        rows={2}
                        value={coachNote}
                        onChange={(e) => setCoachNote(e.target.value)}
                        placeholder={copy.coachNotePlaceholder}
                        className="w-full text-[11px] rounded border border-[#CBD5E1] bg-white px-2 py-1.5 text-[#0F172A] focus:outline-none focus:border-[#0057C2]"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleSave}
                      className="w-full py-2.5 px-3 rounded-md text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm border border-[#116516] hover:brightness-105 transition-all cursor-pointer"
                      style={{ background: 'linear-gradient(180deg, #22A827 0%, #147B19 100%)' }}
                    >
                      <Save className="w-4 h-4 shrink-0" />
                      <span>{saveFeedback || copy.save}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleReset}
                      className="w-full py-2 px-3 rounded-md text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm border border-[#B45309] hover:brightness-105 transition-all cursor-pointer"
                      style={{ background: 'linear-gradient(180deg, #FBBF24 0%, #D97706 100%)' }}
                    >
                      <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                      <span>{copy.reset}</span>
                    </button>
                  </>
                ) : (
                  <div className="p-2.5 rounded-md bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
                    <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
                    <p className="leading-snug">{copy.readOnlyBadge}</p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full py-2.5 px-3 rounded-md text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm border border-[#0047A8] hover:brightness-105 transition-all cursor-pointer"
                  style={{ background: 'linear-gradient(180deg, #1E7BF2 0%, #0051BD 100%)' }}
                >
                  <Printer className="w-4 h-4 shrink-0" />
                  <span>{copy.print}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 5. BOTTOM STATUS BAR + COACH NOTE / LAST UPDATE + CLUB MOTTO RIBBON */}
        <div className="rounded-lg overflow-hidden border border-[#93B4E0] bg-[#DCEBFF] flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
          <div className="px-3.5 py-2.5 flex items-start sm:items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#0F2A56] min-w-0">
            <CheckCircle2
              className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${
                totalStartersPlaced >= totalTargetSlots ? 'text-[#16A34A]' : 'text-[#D97706]'
              }`}
              fill={totalStartersPlaced >= totalTargetSlots ? '#16A34A' : '#F59E0B'}
              color="#FFFFFF"
            />
            <div className="min-w-0">
              <p className="italic leading-snug">
                {totalStartersPlaced >= totalTargetSlots
                  ? copy.readyMsg
                  : copy.incompleteMsg
                      .replace('{placed}', String(totalStartersPlaced))
                      .replace('{target}', String(totalTargetSlots))}
              </p>
              {(savedMeta?.coachNote || savedMeta?.updatedAt) && (
                <p className="text-[11px] font-normal text-[#1E3A5F] mt-0.5 truncate">
                  {savedMeta.coachNote ? `"${savedMeta.coachNote}"` : ''}
                  {savedMeta.coachNote && savedMeta.updatedAt ? ' · ' : ''}
                  {savedMeta.updatedAt
                    ? `${copy.lastUpdate}: ${savedMeta.updatedAt.slice(0, 10)}${
                        savedMeta.updatedByName ? ` (${savedMeta.updatedByName})` : ''
                      }`
                    : ''}
                </p>
              )}
            </div>
          </div>

          <div
            className="px-5 py-2.5 sm:ps-10 flex items-center justify-end gap-2.5 text-white font-display font-extrabold italic text-base sm:text-lg tracking-wide shrink-0"
            style={{
              background:
                'linear-gradient(125deg, transparent 0%, #FACC15 16%, #15803D 20%, #0B6633 100%)',
            }}
          >
            <span className="drop-shadow-xs">
              {copy.goTeam} {club?.shortName || club?.name || 'Moçambola'}!
            </span>
            <SoccerBallIcon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 drop-shadow" />
          </div>
        </div>

        {/* Discipline legend strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-[11px] text-[#334155]">
          <span className="font-bold text-[#0F2A56]">Estado Disciplinar em Campo:</span>
          <div className="flex flex-wrap items-center gap-3 font-medium">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#22C55E] inline-block" />
              Disponível
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FACC15] inline-block" />
              Advertido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#F97316] inline-block" />
              Em risco
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] inline-block" />
              Suspenso (bloqueado do XI)
            </span>
          </div>
        </div>

        {/* Bench / Remaining Registered Players with Real Position, Photo, Name & Number */}
        {bench.length > 0 && (
          <div className="bg-white border border-[#CBD5E1] rounded-lg p-3.5 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#0F2A56]">
                {copy.benchTitle} ({bench.length})
              </span>
              <span className="text-[11px] text-[#5A6270]">{copy.benchHint}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {bench.map((p) => {
                const disc = disciplineMap.get(p.id);
                const dStatus = disc?.disciplineStatus || 'disponivel';
                const dotCls =
                  dStatus === 'suspenso'
                    ? 'bg-[#EF4444]'
                    : dStatus === 'em_risco'
                    ? 'bg-[#F97316]'
                    : dStatus === 'advertido'
                    ? 'bg-[#FACC15]'
                    : 'bg-[#22C55E]';
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPlayer(p)}
                    className={`flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors cursor-pointer border ${
                      disc?.isSuspended
                        ? 'bg-red-50/70 border-red-300 hover:border-red-500'
                        : 'bg-[#F8FAFC] border-[#CBD5E1] hover:border-[#0057C2]'
                    }`}
                  >
                    <div className="relative shrink-0">
                      {p.photoUrl ? (
                        <img
                          src={p.photoUrl}
                          alt={p.name}
                          className="w-8 h-8 rounded-full object-cover object-top border border-[#1D7BF2]"
                        />
                      ) : (
                        <div
                          className="w-8 h-8 rounded-full flex items-center justify-center text-white border border-[#1D7BF2]"
                          style={{ backgroundColor: primaryColor || '#003A8C' }}
                        >
                          <User className="w-4 h-4" />
                        </div>
                      )}
                      <span
                        className={`absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border border-white ${dotCls}`}
                      />
                    </div>
                    <div className="leading-tight">
                      <div className="text-xs font-bold text-[#0F172A] flex items-center gap-1.5">
                        <span className="text-[#0044AA] font-extrabold tabular-nums">#{p.number}</span>
                        <span>{p.name}</span>
                        {disc?.isSuspended && (
                          <span className="px-1.5 py-0.2 rounded bg-red-600 text-white text-[9px] font-bold">
                            SUSPENSO
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] font-semibold text-[#334155] tabular-nums">
                        {getRealPositionBadge(p)} · {p.age}a · {p.nationality}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* SLOT & PLAYER EDITOR MODAL (Strictly for Coach / Club IT) */}
      {canEdit && editingSlot && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-[1px] flex items-center justify-center p-4"
          onClick={() => setEditingSlot(null)}
        >
          <div
            className="bg-white border border-[#93B4E0] rounded-lg w-full max-w-md overflow-hidden shadow-2xl text-xs"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 flex items-center justify-between text-white"
              style={{ background: 'linear-gradient(90deg, #001A44 0%, #0044AA 100%)' }}
            >
              <div>
                <h3 className="font-display font-extrabold text-base">{copy.modalTitle}</h3>
                <p className="text-[10.5px] text-sky-200">{editingSlot.bandLabel}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3">
              {slotBlockWarning && (
                <div className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[11px] font-semibold text-red-800">
                  {slotBlockWarning}
                </div>
              )}
              <label className="block">
                <span className="font-bold text-[#0F172A] block mb-1">{copy.slotPlayerLabel}</span>
                <select
                  value={editingSlot.selectedPlayerId}
                  onChange={(e) => handlePickSlotPlayer(e.target.value)}
                  className="w-full border border-[#CBD5E1] rounded px-2.5 py-2 bg-white text-[#0F172A]"
                >
                  <option value="">— ({copy.vacant}) —</option>
                  {squad.map((p) => {
                    const disc = disciplineMap.get(p.id);
                    const isSusp = Boolean(disc?.isSuspended);
                    const suffix = isSusp
                      ? ` — SUSPENSO (${disc?.pendingGamesCount || 1}j)`
                      : disc?.disciplineStatus === 'em_risco'
                      ? ' — Em risco'
                      : disc?.disciplineStatus === 'advertido'
                      ? ' — Advertido'
                      : '';
                    return (
                      <option key={p.id} value={p.id} disabled={isSusp}>
                        #{p.number} · {p.name} ({getRealPositionBadge(p)}){suffix}
                      </option>
                    );
                  })}
                </select>
              </label>

              {editingSlot.selectedPlayerId && (
                <>
                  <div className="grid grid-cols-[1fr_92px] gap-2.5">
                    <label className="block">
                      <span className="font-bold text-[#0F172A] block mb-1">
                        {copy.playerNameLabel}
                      </span>
                      <input
                        value={editingSlot.playerName}
                        onChange={(e) =>
                          setEditingSlot({ ...editingSlot, playerName: e.target.value })
                        }
                        className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                      />
                    </label>
                    <label className="block">
                      <span className="font-bold text-[#0F172A] block mb-1">
                        {copy.jerseyNumberLabel}
                      </span>
                      <input
                        type="number"
                        min={1}
                        max={99}
                        value={editingSlot.jerseyNumber}
                        onChange={(e) =>
                          setEditingSlot({ ...editingSlot, jerseyNumber: e.target.value })
                        }
                        className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white tabular-nums"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <label className="block">
                      <span className="font-bold text-[#0F172A] block mb-1">
                        {copy.realPositionLabel}
                      </span>
                      <select
                        value={
                          REAL_POSITION_OPTIONS.find(
                            (o) =>
                              o.label === editingSlot.tacticalRole ||
                              o.code === editingSlot.tacticalRole
                          )?.label || ''
                        }
                        onChange={(e) => {
                          const opt = REAL_POSITION_OPTIONS.find((o) => o.label === e.target.value);
                          if (!opt) return;
                          setEditingSlot({
                            ...editingSlot,
                            tacticalRole: opt.label,
                            position: opt.base,
                          });
                        }}
                        className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                      >
                        <option value="">—</option>
                        {REAL_POSITION_OPTIONS.map((o) => (
                          <option key={o.code} value={o.label}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-bold text-[#0F172A] block mb-1">
                        {copy.baseLineLabel}
                      </span>
                      <select
                        value={editingSlot.position}
                        onChange={(e) =>
                          setEditingSlot({
                            ...editingSlot,
                            position: e.target.value as PlayerPosition,
                          })
                        }
                        className="w-full border border-[#CBD5E1] rounded px-2 py-1.5 bg-white"
                      >
                        <option value="GR">GR</option>
                        <option value="DEF">DEF</option>
                        <option value="MED">MED</option>
                        <option value="AVA">ATA</option>
                      </select>
                    </label>
                  </div>

                  <label className="block">
                    <span className="font-bold text-[#0F172A] block mb-1">
                      {copy.customRoleLabel}
                    </span>
                    <input
                      value={editingSlot.tacticalRole}
                      onChange={(e) =>
                        setEditingSlot({ ...editingSlot, tacticalRole: e.target.value })
                      }
                      placeholder="Ex: Lateral Direito (DD), Trinco (MD), Ponta (PL)..."
                      className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                    />
                  </label>

                  <div className="space-y-1.5">
                    <span className="font-bold text-[#0F172A] block">{copy.photoLabel}</span>
                    <div className="flex items-center gap-2.5">
                      {editingSlot.photoUrl ? (
                        <img
                          src={editingSlot.photoUrl}
                          alt={editingSlot.playerName}
                          className="w-11 h-11 rounded-full object-cover object-top border-2 border-[#1D7BF2] shrink-0"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-slate-200 flex items-center justify-center text-slate-500 shrink-0">
                          <User className="w-5 h-5" />
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              setEditingSlot((prev) =>
                                prev ? { ...prev, photoUrl: reader.result as string } : null
                              );
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                        className="flex-1 min-w-0 text-[11px] border border-[#CBD5E1] rounded px-2 py-1 bg-white"
                      />
                    </div>
                    <input
                      value={editingSlot.photoUrl.startsWith('data:') ? '' : editingSlot.photoUrl}
                      onChange={(e) =>
                        setEditingSlot({ ...editingSlot, photoUrl: e.target.value })
                      }
                      placeholder={copy.photoUrlPlaceholder}
                      className="w-full border border-[#CBD5E1] rounded px-2.5 py-1.5 bg-white"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="px-4 py-3 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="px-3 py-1.5 rounded border border-[#CBD5E1] bg-white font-semibold cursor-pointer"
              >
                {copy.cancel}
              </button>
              <button
                type="button"
                onClick={handleApplySlotEdit}
                className="px-4 py-1.5 rounded bg-[#0057C2] hover:bg-[#0044AA] text-white font-bold cursor-pointer"
              >
                {copy.applyChanges}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
