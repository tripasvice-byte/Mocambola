import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  FileText,
  KeyRound,
  Layers,
  ListChecks,
  Lock,
  Mail,
  Send,
  ShieldCheck,
  Target,
  Unlock,
} from 'lucide-react';
import { useMocambola } from '../../store/MocambolaContext';
import { ALL_ADMIN_MODULES, ALL_ROLES, CURRENT_SEASON } from '../../utils/football';
import {
  BUDGET_ROWS,
  createMemorialPdfBlobUrl,
  downloadMemorialPdf,
  formatMt,
  getMemorialBudgetTotal,
  MEMORIAL_PAGES,
  MemorialMetrics,
  SCHEDULE_PHASES,
  TOTAL_MEMORIAL_PAGES,
} from '../../utils/memorialPdf';

interface MemoriaDescritivaViewProps {
  version: string;
  buildDate: string;
  buildId: string;
}

interface PendingRequestState {
  requestId: string;
  expiresAt: string;
  developerEmailMasked: string;
}

const SESSION_REQ_KEY = 'mocambola_memorial_req_v1';

export const MemoriaDescritivaView: React.FC<MemoriaDescritivaViewProps> = ({
  version,
  buildDate,
  buildId,
}) => {
  const { state } = useMocambola();

  // Pagination & reader mode
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [viewMode, setViewMode] = useState<'single' | 'all'>('single');

  // Visitor read-only & developer download-code authorization flow
  const [gateOpen, setGateOpen] = useState<boolean>(false);
  const [isAuthorized, setIsAuthorized] = useState<boolean>(false);
  const [showPdfPreview, setShowPdfPreview] = useState<boolean>(false);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);

  const [emailServiceConfigured, setEmailServiceConfigured] = useState<boolean | null>(null);
  const [developerEmailMasked, setDeveloperEmailMasked] = useState<string>('ft***@gmail.com');

  const [requesterName, setRequesterName] = useState<string>('');
  const [requesterEmail, setRequesterEmail] = useState<string>('');
  const [reason, setReason] = useState<string>('');

  const [pendingRequest, setPendingRequest] = useState<PendingRequestState | null>(() => {
    try {
      const raw = sessionStorage.getItem(SESSION_REQ_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as PendingRequestState;
      if (parsed.requestId && parsed.expiresAt && new Date(parsed.expiresAt).getTime() > Date.now()) {
        return parsed;
      }
    } catch {
      // ignore invalid session cache
    }
    return null;
  });

  const [codeInput, setCodeInput] = useState<string>('');
  const [requestLoading, setRequestLoading] = useState<boolean>(false);
  const [verifyLoading, setVerifyLoading] = useState<boolean>(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(
    null
  );

  const budgetTotal = useMemo(() => getMemorialBudgetTotal(), []);

  const metrics: MemorialMetrics = useMemo(
    () => ({
      version,
      buildDate,
      buildId,
      competitionsCount: state.competitions.length,
      clubsCount: state.clubs.length,
      playersCount: state.players.length,
      matchesCount: state.matches.length,
    }),
    [
      version,
      buildDate,
      buildId,
      state.competitions.length,
      state.clubs.length,
      state.players.length,
      state.matches.length,
    ]
  );

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      try {
        const resp = await fetch('/api/memorial/status');
        const ctype = resp.headers.get('content-type') || '';
        if (!resp.ok || !ctype.includes('application/json')) {
          if (active) setEmailServiceConfigured(false);
          return;
        }
        const data = (await resp.json()) as {
          emailServiceConfigured?: boolean;
          developerEmailMasked?: string;
        };
        if (active) {
          setEmailServiceConfigured(Boolean(data.emailServiceConfigured));
          if (data.developerEmailMasked) setDeveloperEmailMasked(data.developerEmailMasked);
        }
      } catch {
        if (active) setEmailServiceConfigured(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    };
  }, [pdfBlobUrl]);

  const goToPage = (pageNum: number) => {
    const clamped = Math.max(1, Math.min(TOTAL_MEMORIAL_PAGES, pageNum));
    setCurrentPage(clamped);
    if (viewMode === 'all') {
      const target = document.getElementById(`memorial-page-${clamped}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setRequestLoading(true);

    try {
      const resp = await fetch('/api/memorial/request-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requesterName: requesterName.trim(),
          requesterEmail: requesterEmail.trim(),
          reason: reason.trim(),
        }),
      });

      const ctype = resp.headers.get('content-type') || '';
      if (!ctype.includes('application/json')) {
        setFeedback({
          type: 'error',
          text: 'O servidor de envio de e-mail não está activo neste ambiente. Contacte o programador em fttripas@gmail.com.',
        });
        return;
      }

      const data = (await resp.json()) as {
        ok?: boolean;
        requestId?: string;
        expiresAt?: string;
        developerEmailMasked?: string;
        message?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.requestId) {
        setFeedback({
          type: 'error',
          text: data.error || 'Não foi possível enviar o pedido ao programador.',
        });
        return;
      }

      const pending: PendingRequestState = {
        requestId: data.requestId,
        expiresAt: data.expiresAt || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        developerEmailMasked: data.developerEmailMasked || developerEmailMasked,
      };
      setPendingRequest(pending);
      try {
        sessionStorage.setItem(SESSION_REQ_KEY, JSON.stringify(pending));
      } catch {
        // ignore storage errors
      }
      setFeedback({
        type: 'success',
        text:
          data.message ||
          `Código enviado para o e-mail do programador (${pending.developerEmailMasked}). Introduza-o abaixo após a partilha.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erro de ligação ao solicitar o código de download.',
      });
    } finally {
      setRequestLoading(false);
    }
  };

  const handleVerifyCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingRequest?.requestId) {
      setFeedback({
        type: 'error',
        text: 'Solicite primeiro o envio do código para o e-mail do programador.',
      });
      return;
    }

    setFeedback(null);
    setVerifyLoading(true);

    try {
      const resp = await fetch('/api/memorial/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestId: pendingRequest.requestId,
          code: codeInput.trim(),
        }),
      });

      const ctype = resp.headers.get('content-type') || '';
      if (!ctype.includes('application/json')) {
        setFeedback({
          type: 'error',
          text: 'Serviço de validação indisponível neste ambiente.',
        });
        return;
      }

      const data = (await resp.json()) as {
        ok?: boolean;
        authorized?: boolean;
        message?: string;
        error?: string;
      };

      if (!resp.ok || !data.ok || !data.authorized) {
        setFeedback({
          type: 'error',
          text: data.error || 'Código inválido. Confirme o código partilhado pelo programador.',
        });
        return;
      }

      setIsAuthorized(true);
      setPendingRequest(null);
      try {
        sessionStorage.removeItem(SESSION_REQ_KEY);
      } catch {
        // ignore
      }
      setFeedback({
        type: 'success',
        text: data.message || 'Código validado! O download do PDF oficial foi desbloqueado.',
      });
      await downloadMemorialPdf(metrics);
    } catch {
      setFeedback({
        type: 'error',
        text: 'Erro de ligação ao validar o código.',
      });
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleDownloadPdf = async () => {
    if (!isAuthorized) {
      setGateOpen(true);
      return;
    }
    await downloadMemorialPdf(metrics);
  };

  const handleTogglePdfPreview = async () => {
    if (!isAuthorized) {
      setGateOpen(true);
      return;
    }
    if (showPdfPreview) {
      setShowPdfPreview(false);
      return;
    }
    if (pdfBlobUrl) URL.revokeObjectURL(pdfBlobUrl);
    const url = await createMemorialPdfBlobUrl(metrics);
    setPdfBlobUrl(url);
    setShowPdfPreview(true);
  };

  const renderPageShell = (
    pageNumber: number,
    headerTag: string,
    children: React.ReactNode,
    skipTopHeader = false
  ) => (
    <article
      key={pageNumber}
      id={`memorial-page-${pageNumber}`}
      className={`relative bg-white border border-[#CBD5E1] rounded-lg shadow-md mx-auto w-full max-w-[794px] flex flex-col justify-between overflow-hidden ${
        !isAuthorized ? 'select-none' : ''
      }`}
      onCopy={(e) => {
        if (!isAuthorized) e.preventDefault();
      }}
      onCut={(e) => {
        if (!isAuthorized) e.preventDefault();
      }}
      onContextMenu={(e) => {
        if (!isAuthorized) e.preventDefault();
      }}
    >
      {/* Read-only protection banner watermark */}
      {!isAuthorized && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.045] select-none overflow-hidden"
          aria-hidden="true"
        >
          <p className="-rotate-25 font-display font-black text-3xl sm:text-4xl tracking-widest text-[#041C48] whitespace-nowrap">
            MODO LEITURA · VISITANTE · DOWNLOAD PROTEGIDO
          </p>
        </div>
      )}

      {/* Running PDF Header */}
      {!skipTopHeader && (
        <div className="px-5 sm:px-8 pt-5 pb-2">
          <div className="bg-[#041C48] text-white px-3.5 py-2 rounded-t flex items-center justify-between gap-2 border-b-2 border-[#0B6633]">
            <span className="text-[10px] sm:text-[11px] font-extrabold tracking-wide truncate">
              MOÇAMBOLA · MEMÓRIA DESCRITIVA DO PROJECTO DE PESQUISA
            </span>
            <span className="text-[10px] font-bold text-[#F5C518] shrink-0">{headerTag}</span>
          </div>
        </div>
      )}

      {/* A4 Page Content */}
      <div
        className={`relative z-10 flex-1 px-5 sm:px-8 ${
          skipTopHeader ? 'pt-6 sm:pt-8' : 'pt-3'
        } pb-5 text-xs text-[#1E293B] leading-relaxed space-y-4`}
      >
        {children}
      </div>

      {/* Running PDF Footer */}
      <div className="relative z-10 px-5 sm:px-8 pb-4 pt-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/80 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <span className="text-[#64748B]">
          República de Moçambique · Época {CURRENT_SEASON} · Sistema MOÇAMBOLA v{version}
        </span>
        <div className="flex items-center gap-3">
          {!isAuthorized && (
            <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
              <Lock className="w-3 h-3" />
              Modo Leitura (Visitante)
            </span>
          )}
          <span className="font-extrabold text-[#041C48] tabular-nums">
            Página {pageNumber} de {TOTAL_MEMORIAL_PAGES}
          </span>
        </div>
      </div>
    </article>
  );

  const renderPageContent = (pageNumber: number): React.ReactNode => {
    switch (pageNumber) {
      case 1:
        return renderPageShell(
          1,
          '1. Elementos Pré-Textuais',
          <div className="space-y-5">
            {/* 1.1 Capa */}
            <div className="rounded-xl border-2 border-[#041C48] bg-gradient-to-b from-[#041C48] to-[#072B6E] text-white p-6 sm:p-8 text-center space-y-5 shadow-sm">
              <div className="space-y-1.5">
                <img
                  src="/assets/aistudio/mocambola_2026_3fb4fab1.png"
                  alt="MOÇAMBOLA"
                  className="w-16 h-16 mx-auto rounded-xl bg-white p-1 border-2 border-[#F5C518]/70 object-contain"
                />
                <p className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-[#F5C518] pt-1">
                  1.1. Capa · República de Moçambique
                </p>
                <p className="text-xs text-white/85 font-semibold">
                  Federação Moçambicana de Futebol · Engenharia de Sistemas Desportivos
                </p>
              </div>

              <div className="space-y-2 py-4 border-y border-white/20">
                <h4 className="font-display font-extrabold text-lg sm:text-xl leading-snug text-white">
                  MOÇAMBOLA: Sistema Integrado de Gestão, Estatística em Tempo Real e Governação do Futebol Moçambicano
                </h4>
                <p className="text-xs text-[#F5C518] font-bold">
                  Época Desportiva {CURRENT_SEASON} · Plataforma Web &amp; PWA
                </p>
              </div>

              <div className="text-xs text-white/90 space-y-1">
                <p>
                  <strong>Autor / Proponente:</strong> Franzíssi Tripalonga
                </p>
                <p>
                  <strong>Maputo, Moçambique</strong> · Compilação {buildDate || CURRENT_SEASON}
                </p>
              </div>
            </div>

            {/* 1.2 Folha de Rosto */}
            <div className="rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-5 space-y-3">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#0A3D91]">
                1.2. Folha de Rosto
              </p>
              <h5 className="font-display font-bold text-sm text-[#0F172A]">
                Memória Descritiva de Projecto de Pesquisa Científica e Desenvolvimento Tecnológico
              </h5>
              <p className="text-xs text-[#475569] leading-relaxed">
                Documento técnico-académico apresentado para fundamentação teórica, formulação da problemática, especificação arquitectural, planificação temporal em cronograma e orçamentação detalhada da plataforma digital integrada do futebol nacional moçambicano (Nacional, Provincial, Distrital e Jogos Escolares).
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] pt-3 border-t border-[#E2E8F0]">
                <div>
                  <span className="text-[#64748B] block">Versão do Sistema</span>
                  <strong className="text-[#0F172A] tabular-nums">
                    v{version} (#{buildId})
                  </strong>
                </div>
                <div>
                  <span className="text-[#64748B] block">Contacto Oficial do Programador</span>
                  <strong className="text-[#0F172A]">fttripas@gmail.com · +258849547771</strong>
                </div>
              </div>
            </div>
          </div>,
          true
        );

      case 2:
        return renderPageShell(
          2,
          '1. Elementos Pré-Textuais (Cont.)',
          <div className="space-y-5">
            <div className="space-y-2.5">
              <div className="flex items-center gap-2 pb-1.5 border-b-2 border-[#041C48]">
                <FileText className="w-4 h-4 text-[#0A3D91]" />
                <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48]">
                  1.3. Índice Geral (Organizado Página a Página)
                </h4>
              </div>
              <div className="divide-y divide-[#E2E8F0] border border-[#E2E8F0] rounded-lg overflow-hidden">
                {MEMORIAL_PAGES.map((pg) => (
                  <button
                    key={pg.pageNumber}
                    type="button"
                    onClick={() => goToPage(pg.pageNumber)}
                    className="w-full px-3.5 py-2 flex items-center justify-between gap-2 text-start hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                  >
                    <span className="font-semibold text-[#0F172A]">{pg.chapterTitle}</span>
                    <span className="font-extrabold text-[#0A3D91] tabular-nums shrink-0">
                      Pág. {pg.pageNumber}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
                1.4. Lista de Abreviaturas e Siglas
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11.5px]">
                {[
                  ['FMF', 'Federação Moçambicana de Futebol'],
                  ['LMF', 'Liga Moçambicana de Futebol'],
                  ['APF', 'Associação Provincial de Futebol'],
                  ['ADF', 'Associação Distrital de Futebol'],
                  ['CAF', 'Confederação Africana de Futebol'],
                  ['FIFA', 'Fédération Internationale de Football Association'],
                  ['RBAC', 'Controlo de Acesso Baseado em Papéis'],
                  ['PWA', 'Aplicação Web Progressiva Offline'],
                  ['SPA', 'Single Page Application'],
                  ['MT', 'Metical Moçambicano (Moeda Oficial)'],
                ].map(([sigla, desc]) => (
                  <div
                    key={sigla}
                    className="flex items-start gap-2 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2"
                  >
                    <strong className="text-[#041C48] min-w-12">{sigla}</strong>
                    <span className="text-[#334155]">{desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        );

      case 3:
        return renderPageShell(
          3,
          '2. Introdução (Parte I)',
          <div className="space-y-4">
            <div className="flex items-center gap-2 pb-1.5 border-b-2 border-[#041C48]">
              <Target className="w-4 h-4 text-[#0B6633]" />
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48]">
                2. Introdução
              </h4>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">2.1. Contextualização do tema</h5>
              <p className="text-[#334155]">
                O futebol constitui a principal modalidade desportiva em Moçambique, mobilizando clubes, associações provinciais, ligas distritais, jogos escolares e milhões de adeptos do Rovuma ao Maputo. Com o crescimento competitivo do Moçambola, da Taça de Moçambique, da Liga Feminina e da representação nacional nas competições da CAF, torna-se indispensável modernizar os processos de gestão federativa através de sistemas informáticos integrados.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">2.2. Problemática</h5>
              <p className="text-[#334155]">
                Historicamente, a gestão de competições desportivas em diferentes escalões apresenta fragmentação informacional: registos manuais ou em folhas de cálculo isoladas, atrasos na actualização de classificações e actas, dificuldade de controlo automático de suspensões por acumulação de cartões, ausência de rastreabilidade territorial por distrito nas fases de qualificação e falta de um portal público unificado que garanta consulta fiável em computadores e telemóveis.
              </p>
            </div>

            <div className="rounded-lg bg-[#F0FDF4] border-2 border-[#0B6633]/40 p-4">
              <h5 className="font-bold text-[#05381C] mb-1">2.3. Formulação do problema</h5>
              <p className="text-[#14532D] font-medium italic">
                «Como conceber e implementar uma plataforma digital integrada, segura e escalável que centralize em tempo real os dados competitivos, territoriais (nacional, provincial, distrital e escolar), disciplinares e multimédia do futebol moçambicano, garantindo transparência pública e autonomia operacional às entidades organizadoras?»
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">2.4. Justificativa do projecto</h5>
              <p className="text-[#334155]">
                A solução justifica-se pela necessidade urgente de eliminar duplicação de dados, acelerar a homologação de resultados pelos delegados de jogo, dar visibilidade igualitária às ligas provinciais, distritais, escolares e femininas, e fornecer aos clubes ferramentas avançadas de gestão de plantéis (perspectivas tácticas 2D e 3D) alinhadas aos padrões internacionais FIFA Connect.
              </p>
            </div>
          </div>
        );

      case 4:
        return renderPageShell(
          4,
          '2. Introdução (Parte II)',
          <div className="space-y-4">
            <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
              2. Introdução · Objectivos, Hipóteses e Delimitação
            </h4>

            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <h5 className="font-bold text-[#041C48] mb-1">2.5. Objectivo geral</h5>
              <p className="text-[#334155]">
                Desenvolver e validar o sistema integrado <strong>MOÇAMBOLA</strong> para gestão unificada, acompanhamento em directo, governação disciplinar e difusão estatística oficial do futebol moçambicano em todos os escalões territoriais.
              </p>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-1.5">
              <h5 className="font-bold text-[#041C48]">2.6. Objectivos específicos</h5>
              <ul className="list-disc ps-5 space-y-1 text-[#334155]">
                <li>Estruturar base de dados hierárquica por liga, província e distrito;</li>
                <li>Implementar filtros dinâmicos reactivos combinados (competição, época, casa/fora);</li>
                <li>Automatizar o motor disciplinar (cartões, acumulação e cumprimento de sanções);</li>
                <li>Disponibilizar visualização táctica de plantéis em 2D e 3D (Three.js);</li>
                <li>Assegurar persistência Cloud Firestore, controlo RBAC e funcionamento PWA offline.</li>
              </ul>
            </div>

            <div className="space-y-1.5">
              <h5 className="font-bold text-[#041C48]">2.7. Questões de pesquisa / Hipóteses</h5>
              <ul className="list-disc ps-5 space-y-1.5 text-[#334155]">
                <li>
                  <strong>H1:</strong> A centralização reactiva reduz o tempo de publicação oficial de resultados e tabelas classificativas para menos de 1 minuto após o apito final.
                </li>
                <li>
                  <strong>H2:</strong> Um motor disciplinar automático reduz erros de utilização irregular de atletas suspensos entre jornadas e competições.
                </li>
                <li>
                  <strong>H3:</strong> A separação territorial por província e distrito preserva a integridade histórica das equipas promovidas e despromovidas.
                </li>
              </ul>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">2.8. Delimitação do estudo</h5>
              <p className="text-[#334155]">
                O estudo delimita-se ao ecossistema do futebol federado e escolar de Moçambique (11 províncias e respectivos distritos), cobrindo provas nacionais, provinciais, distritais, escolares, femininas e a participação de clubes nacionais na Liga dos Campeões da CAF, para a época desportiva {CURRENT_SEASON}.
              </p>
            </div>
          </div>
        );

      case 5:
        return renderPageShell(
          5,
          '3. Fundamentação Teórica',
          <div className="space-y-4">
            <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
              3. Fundamentação Teórica
            </h4>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">3.1. Revisão da literatura</h5>
              <p className="text-[#334155]">
                A literatura em Sistemas de Informação Desportiva (SID) demonstra que plataformas centralizadas em nuvem aumentam a fiabilidade das estatísticas oficiais, reduzem a latência informacional entre órgãos federativos e democratizam o acesso público em países com ampla cobertura de dispositivos móveis.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">3.2. Definição dos conceitos fundamentais</h5>
              <p className="text-[#334155]">
                Compreende os conceitos de <em>Governação Desportiva Multi-Entidade</em>,{' '}
                <em>Homologação de Actas Digitais</em>, <em>Controlo de Acesso Baseado em Papéis (RBAC)</em>,{' '}
                <em>Progressive Web App (PWA)</em> e <em>Persistência Reactiva em Tempo Real</em>.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">3.3. Teorias relacionadas com o tema</h5>
              <p className="text-[#334155]">
                Fundamenta-se na <em>Teoria Geral dos Sistemas</em> (interdependência entre federação, associações provinciais/distritais, clubes, árbitros e adeptos), no <em>Domain-Driven Design (DDD)</em> para separação dos motores de competição e disciplina, e no <em>Modelo de Aceitação Tecnológica (TAM)</em> focado em usabilidade multilingue.
              </p>
            </div>

            <div>
              <h5 className="font-bold text-[#041C48] mb-1">3.4. Estudos e trabalhos relacionados</h5>
              <p className="text-[#334155]">
                Referenciam-se ecossistemas como <em>FIFA Connect</em> (identificação única de jogadores e clubes) e plataformas internacionais de gestão de ligas (COMET/Genius Sports), adaptando tais padrões à realidade territorial moçambicana (distritos, províncias, ligas femininas e desporto escolar).
              </p>
            </div>
          </div>
        );

      case 6:
        return renderPageShell(
          6,
          '4. Metodologia da Pesquisa',
          <div className="space-y-4">
            <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
              4. Metodologia da Pesquisa
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
                <p>
                  <strong className="text-[#041C48] block">4.1. Tipo de pesquisa</strong>
                  Pesquisa aplicada e tecnológica orientada pela metodologia <em>Design Science Research (DSR)</em>, visando produzir um artefacto funcional de elevado impacto institucional.
                </p>
                <p>
                  <strong className="text-[#041C48] block">4.2. Abordagem metodológica</strong>
                  Mista (qualitativa na interpretação de regulamentos da FMF/CAF e quantitativa na agregação de indicadores de jogos, golos e sanções).
                </p>
                <p>
                  <strong className="text-[#041C48] block">4.3. Métodos de investigação</strong>
                  Análise documental de regulamentos de provas, modelagem iterativa incremental (Agile/Scrum) e prototipagem rápida validada em ambiente web.
                </p>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] p-3.5 space-y-2">
                <p>
                  <strong className="text-[#041C48] block">4.4. Técnicas e instrumentos de recolha</strong>
                  Levantamento de fichas técnicas oficiais, formulários digitais estruturados por distrito/província e observação dos fluxos de arbitragem e delegados.
                </p>
                <p>
                  <strong className="text-[#041C48] block">4.5. População e amostra operacional</strong>
                  Base activa configurada no sistema com{' '}
                  <strong className="tabular-nums">{state.competitions.length}</strong> competições,{' '}
                  <strong className="tabular-nums">{state.clubs.length}</strong> clubes,{' '}
                  <strong className="tabular-nums">{state.players.length}</strong> atletas,{' '}
                  <strong className="tabular-nums">{state.matches.length}</strong> jogos e{' '}
                  <strong className="tabular-nums">{ALL_ROLES.length}</strong> perfis de utilizador.
                </p>
                <p>
                  <strong className="text-[#041C48] block">4.6. Procedimentos de análise de dados</strong>
                  Validação cruzada de classificações (pontos, confronto directo, diferença de golos) e auditoria de consistência disciplinar.
                </p>
              </div>
            </div>
          </div>
        );

      case 7:
        return renderPageShell(
          7,
          '5. Método de Resolução',
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
              5. Método de Resolução do Problema
            </h4>
            <p>
              <strong className="text-[#041C48]">5.1. Diagnóstico da situação actual:</strong> Comunicação descentralizada entre províncias/distritos e sede central, falta de histórico consolidado por época e ausência de portais dedicados por escalão.
            </p>
            <p>
              <strong className="text-[#041C48]">5.2. Identificação das causas do problema:</strong> Inexistência de uma base de dados única estruturada por entidade organizadora, dependência de ferramentas offline não sincronizadas e falta de automatização regulamentar.
            </p>
            <p>
              <strong className="text-[#041C48]">5.3. Identificação das possíveis soluções:</strong> Foram avaliadas três alternativas: (a) folhas de cálculo partilhadas; (b) CMS genérico com plugins desportivos limitados; (c) aplicação web SPA/PWA desenhada à medida com motor de domínio próprio e base NoSQL Cloud Firestore.
            </p>
            <p>
              <strong className="text-[#041C48]">5.4. Apresentação da solução proposta:</strong> Adoptou-se a alternativa (c), implementando o portal integrado MOÇAMBOLA com contexto centralizado de estado, filtros combinados sem recarregamento, motor disciplinar e gestão territorial por província e distrito.
            </p>
            <p>
              <strong className="text-[#041C48]">5.5. Estratégia de implementação:</strong> Desenvolvimento modular em fases: núcleo de dados → portal público interactivo → painéis administrativos RBAC → motores disciplinar, FIFA Connect e visualização táctica 2D/3D → sincronização Firestore e PWA.
            </p>
            <p>
              <strong className="text-[#041C48]">5.6. Tecnologias e recursos necessários:</strong> React 19, TypeScript, Vite 8, Tailwind CSS, Lucide Icons, Three.js (campo 3D), Firebase Firestore &amp; Authentication, Node.js/Express e Service Worker PWA.
            </p>
            <p>
              <strong className="text-[#041C48]">5.7. Procedimentos de teste e validação:</strong> Verificação estática rigorosa via compilador TypeScript (<code>tsc --noEmit</code>), validação de produção Vite (<code>npm run build</code>), verificação de latência Firestore, testes de filtragem combinada e auditoria de regras de acesso.
            </p>
          </div>
        );

      case 8:
        return renderPageShell(
          8,
          '6. Descrição do Projecto',
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b-2 border-[#041C48]">
              <Layers className="w-4 h-4 text-[#0A3D91]" />
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48]">
                6. Descrição do Projecto
              </h4>
            </div>

            <p>
              <strong className="text-[#041C48]">6.1. Apresentação geral &amp; 6.2. Caracterização:</strong> O MOÇAMBOLA integra portal público de acesso livre (notícias, classificações, jogos em directo, clubes, atletas, multimédia e páginas dedicadas por liga) e área institucional protegida composta por{' '}
              <strong className="tabular-nums">{ALL_ADMIN_MODULES.length}</strong> módulos administrativos.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
                <p className="font-bold text-[#041C48]">6.3. Requisitos Funcionais (RF)</p>
                <ul className="list-disc ps-4 space-y-1 text-[11px] text-[#334155]">
                  <li>
                    <strong>RF01:</strong> Filtragem dinâmica combinada (Todas/Nacionais/CAF e Todos/Casa/Fora) com contadores reais;
                  </li>
                  <li>
                    <strong>RF02:</strong> Gestão territorial completa (Nacional, Provincial, Distrital e Jogos Escolares) com registo por distrito;
                  </li>
                  <li>
                    <strong>RF03:</strong> Portal exclusivo de clubes com plantel em perspectivas 2D e 3D e detalhe posicional;
                  </li>
                  <li>
                    <strong>RF04:</strong> Motor disciplinar automático com registo de actas, cartões, sanções e recursos;
                  </li>
                  <li>
                    <strong>RF05:</strong> Publicação editorial segmentada (notícias e multimédia masculina e feminina) com controlo de aprovação.
                  </li>
                </ul>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 space-y-1">
                <p className="font-bold text-[#041C48]">6.4. Requisitos Não Funcionais (RNF)</p>
                <ul className="list-disc ps-4 space-y-1 text-[11px] text-[#334155]">
                  <li>
                    <strong>RNF01 (Desempenho):</strong> Actualização reactiva instantânea sem recarregamento da página;
                  </li>
                  <li>
                    <strong>RNF02 (Segurança):</strong> Controlo RBAC granular por entidade/clube e regras Cloud Firestore;
                  </li>
                  <li>
                    <strong>RNF03 (Disponibilidade):</strong> Modo offline via cache local e Service Worker PWA;
                  </li>
                  <li>
                    <strong>RNF04 (Internacionalização):</strong> Suporte a 5 idiomas (PT, EN, FR, AR com RTL, SW);
                  </li>
                  <li>
                    <strong>RNF05 (Usabilidade):</strong> Interface responsiva adaptada a computadores, tablets e telemóveis.
                  </li>
                </ul>
              </div>
            </div>

            <div className="rounded-lg border border-[#E2E8F0] p-3 space-y-2">
              <p className="font-bold text-[#041C48]">
                6.5. Arquitectura e Componentes &amp; 6.6. Resultados Esperados
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="rounded bg-[#EFF6FF] border border-[#BFDBFE] p-2.5">
                  <strong className="text-[#1E3A8A] block">Camada de Apresentação</strong>
                  <span>Portal Público, Painel Institucional, Modais de Detalhe e Visualização 2D/3D.</span>
                </div>
                <div className="rounded bg-[#ECFDF5] border border-[#A7F3D0] p-2.5">
                  <strong className="text-[#065F46] block">Camada Lógica &amp; Estado</strong>
                  <span>MocambolaContext, competitionEngine, disciplineEngine e i18n multilingue.</span>
                </div>
                <div className="rounded bg-[#FEFCE8] border border-[#FDE047] p-2.5">
                  <strong className="text-[#854D0E] block">Camada de Dados</strong>
                  <span>Firebase Cloud Firestore, LocalStorage resiliente e Cache PWA.</span>
                </div>
              </div>
            </div>
          </div>
        );

      case 9:
        return renderPageShell(
          9,
          '7. Planificação e Cronograma',
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 pb-1.5 border-b-2 border-[#041C48]">
              <ListChecks className="w-4 h-4 text-[#0B6633]" />
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48]">
                7. Planificação e Cronograma
              </h4>
            </div>
            <p>
              <strong className="text-[#041C48]">7.1. Actividades &amp; 7.2. Etapas de execução:</strong> O plano de trabalho estrutura-se em 6 etapas sequenciais e incrementais ao longo de 24 semanas (6 meses), assegurando entregas funcionais validadas em cada marco.
            </p>

            <div className="overflow-x-auto">
              <table className="w-full text-[11px] border border-[#CBD5E1] rounded-lg overflow-hidden">
                <thead>
                  <tr className="bg-[#041C48] text-white">
                    <th className="py-2 px-2.5 text-start font-bold">7.3. Etapa / Actividades</th>
                    <th className="py-2 px-2 text-start font-bold whitespace-nowrap">Período</th>
                    <th className="py-2 px-1.5 text-center font-bold">M1</th>
                    <th className="py-2 px-1.5 text-center font-bold">M2</th>
                    <th className="py-2 px-1.5 text-center font-bold">M3</th>
                    <th className="py-2 px-1.5 text-center font-bold">M4</th>
                    <th className="py-2 px-1.5 text-center font-bold">M5</th>
                    <th className="py-2 px-1.5 text-center font-bold">M6</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {SCHEDULE_PHASES.map((ph) => (
                    <tr key={ph.etapa} className="hover:bg-[#F8FAFC]">
                      <td className="py-2 px-2.5">
                        <strong className="text-[#0F172A] block">{ph.etapa}</strong>
                        <span className="text-[10.5px] text-[#475569]">{ph.actividades}</span>
                      </td>
                      <td className="py-2 px-2 whitespace-nowrap font-semibold text-[#334155]">
                        {ph.periodo}
                      </td>
                      {ph.weeks.map((active, i) => (
                        <td key={i} className="py-2 px-1.5 text-center">
                          <span
                            className={`inline-block w-5 h-3.5 rounded-sm ${
                              active ? 'bg-[#0B6633]' : 'bg-[#E2E8F0]/60'
                            }`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="text-[11px] text-[#475569]">
              <strong className="text-[#041C48]">7.4. Recursos necessários:</strong> Equipa técnica de desenvolvimento, infraestrutura cloud (Firebase), conectividade de internet estável, dispositivos móveis e computadores para validação multi-ecrã e apoio documental das associações provinciais.
            </p>
          </div>
        );

      case 10:
        return renderPageShell(
          10,
          '8. Orçamentação do Projecto',
          <div className="space-y-3.5">
            <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
              8. Orçamentação do Projecto
            </h4>
            <p className="text-[11.5px] text-[#334155]">
              <strong>8.1. – 8.7. Estrutura de custos:</strong> O orçamento contempla os recursos materiais (<strong>8.2</strong>), equipamentos informáticos (<strong>8.3</strong>), licenças e serviços cloud (<strong>8.4</strong>), equipa técnica especializada (<strong>8.5</strong>), despesas operacionais de internet, transporte e escritório (<strong>8.6</strong>) e reserva para despesas imprevistas (<strong>8.7</strong>).
            </p>

            <div>
              <p className="font-bold text-[#041C48] mb-1.5">
                8.8. Orçamento Geral do Projecto (Valores estimados em Meticais — MT)
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-[11px] border border-[#CBD5E1] tabular-nums">
                  <thead>
                    <tr className="bg-[#041C48] text-white">
                      <th className="py-2 px-2 text-center font-bold w-10">N.º</th>
                      <th className="py-2 px-2.5 text-start font-bold">Descrição</th>
                      <th className="py-2 px-2 text-center font-bold">Quantidade</th>
                      <th className="py-2 px-2.5 text-end font-bold">Preço unitário (MT)</th>
                      <th className="py-2 px-2.5 text-end font-bold">Total (MT)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {BUDGET_ROWS.map((row) => {
                      const rowTotal = row.quantity * row.unitPriceMt;
                      return (
                        <tr key={row.num} className="hover:bg-[#F8FAFC]">
                          <td className="py-2 px-2 text-center font-bold text-[#0F172A]">{row.num}</td>
                          <td className="py-2 px-2.5">
                            <strong className="text-[#0F172A] block">{row.description}</strong>
                            <span className="text-[10px] text-[#64748B]">{row.detail}</span>
                          </td>
                          <td className="py-2 px-2 text-center font-semibold text-[#334155] whitespace-nowrap">
                            {row.quantity} {row.unitLabel}
                          </td>
                          <td className="py-2 px-2.5 text-end text-[#334155] whitespace-nowrap">
                            {formatMt(row.unitPriceMt)}
                          </td>
                          <td className="py-2 px-2.5 text-end font-bold text-[#0F172A] whitespace-nowrap">
                            {formatMt(rowTotal)}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-[#F0FDF4] border-t-2 border-[#0B6633]">
                      <td
                        colSpan={4}
                        className="py-2.5 px-3 text-end font-display font-extrabold text-xs text-[#05381C]"
                      >
                        TOTAL GERAL
                      </td>
                      <td className="py-2.5 px-2.5 text-end font-display font-extrabold text-sm text-[#0B6633] whitespace-nowrap">
                        {formatMt(budgetTotal)} MT
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-[10.5px] text-[#64748B] italic mt-2">
                Nota: Os valores apresentados correspondem a estimativas de referência em Meticais (MT) para um ciclo completo de 6 meses de desenvolvimento, implantação e validação piloto, podendo ser ajustados mediante cotações reais de aquisição.
              </p>
            </div>
          </div>
        );

      case 11:
        return renderPageShell(
          11,
          '9. Viabilidade e 10. Finais',
          <div className="space-y-4">
            <div className="space-y-2.5">
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
                9. Análise de Viabilidade
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11.5px]">
                <div className="rounded-lg border border-[#E2E8F0] p-3">
                  <strong className="text-[#0B6633] block mb-0.5">9.1. Viabilidade técnica</strong>
                  <p className="text-[#334155]">
                    Plenamente viável com recurso a tecnologias web abertas e consolidadas (React, TypeScript, Firebase), dispensando servidores dedicados on-premise e garantindo compatibilidade em dispositivos de gama média.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] p-3">
                  <strong className="text-[#0A3D91] block mb-0.5">
                    9.2. Viabilidade económica e financeira
                  </strong>
                  <p className="text-[#334155]">
                    O investimento estimado ({formatMt(budgetTotal)} MT) apresenta retorno elevado através da eliminação de custos recorrentes com papel, deslocações redundantes e falhas de registo, além de potenciar patrocínios digitais.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] p-3">
                  <strong className="text-[#7C3AED] block mb-0.5">9.3. Viabilidade operacional</strong>
                  <p className="text-[#334155]">
                    A interface orientada por perfis (delegado, árbitro, clube, APF, ADF, jornalista) alinha-se directamente aos fluxos regulamentares já praticados nas jornadas desportivas.
                  </p>
                </div>
                <div className="rounded-lg border border-[#E2E8F0] p-3">
                  <strong className="text-[#B45309] block mb-0.5">
                    9.4. Riscos e limitações do projecto
                  </strong>
                  <p className="text-[#334155]">
                    Mitigam-se riscos de conectividade intermitente em distritos rurais mediante cache local persistente e suporte PWA offline, exigindo apenas formação inicial aos operadores locais.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
                10. Considerações Finais
              </h4>
              <p>
                <strong className="text-[#041C48]">10.1. Síntese da proposta:</strong> A presente Memória Descritiva demonstra a solidez científica, arquitectural e económica do sistema MOÇAMBOLA enquanto plataforma central do ecossistema futebolístico nacional.
              </p>
              <p>
                <strong className="text-[#041C48]">10.2. Contributos esperados:</strong> Maior transparência competitiva, valorização das competições provinciais, distritais, femininas e escolares, rastreabilidade disciplinar e modernização institucional.
              </p>
              <p>
                <strong className="text-[#041C48]">10.3. Perspectivas de implementação:</strong> Expansão progressiva às 11 associações provinciais e associações distritais com integração contínua de dados históricos e interoperabilidade internacional FIFA/CAF.
              </p>
            </div>
          </div>
        );

      case 12:
      default:
        return renderPageShell(
          12,
          '11. Referências e 12. Apêndices',
          <div className="space-y-5">
            <div className="space-y-2">
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
                11. Referências Bibliográficas
              </h4>
              <ul className="list-disc ps-5 space-y-1.5 text-[11.5px] text-[#334155]">
                <li>
                  BERTALANFFY, L. v. <em>Teoria Geral dos Sistemas</em>. Petrópolis: Vozes, 2010.
                </li>
                <li>
                  FMF — Federação Moçambicana de Futebol.{' '}
                  <em>Regulamento Geral das Competições e Código Disciplinar</em>. Maputo, {CURRENT_SEASON}.
                </li>
                <li>
                  FIFA.{' '}
                  <em>FIFA Connect Programme — Technical &amp; Data Standards for Member Associations</em>. Zurique, 2024.
                </li>
                <li>
                  HEVNER, A. et al. Design Science in Information Systems Research.{' '}
                  <em>MIS Quarterly</em>, v. 28, n. 1, p. 75-105, 2004.
                </li>
                <li>
                  SOMMERVILLE, I. <em>Engenharia de Software</em>. 10. ed. São Paulo: Pearson, 2019.
                </li>
                <li>
                  EVANS, E. <em>Domain-Driven Design: Tackling Complexity in the Heart of Software</em>. Addison-Wesley, 2003.
                </li>
              </ul>
            </div>

            <div className="space-y-2">
              <h4 className="font-display font-extrabold text-sm uppercase text-[#041C48] pb-1.5 border-b-2 border-[#041C48]">
                12. Apêndices e Anexos
              </h4>
              <ul className="list-disc ps-5 space-y-1.5 text-[11.5px] text-[#334155]">
                <li>
                  <strong>Apêndice A:</strong> Matriz de Permissões RBAC dos {ALL_ROLES.length} perfis institucionais e públicos configurados na plataforma.
                </li>
                <li>
                  <strong>Apêndice B:</strong> Esquema hierárquico territorial (11 Províncias, Distritos e Escolas Secundárias) e formulários de registo.
                </li>
                <li>
                  <strong>Apêndice C:</strong> Documentação do Motor Disciplinar Automático e visualização táctica de plantéis em 2D e 3D.
                </li>
                <li>
                  <strong>Anexo I:</strong> Regras de Segurança Cloud Firestore e Manifesto PWA em produção.
                </li>
              </ul>
            </div>

            <div className="rounded-lg border border-[#041C48]/30 bg-[#F8FAFC] p-4 space-y-1 text-[11px]">
              <p className="font-extrabold text-[#041C48] uppercase tracking-wider text-[10px]">
                Termo de Autoria e Contacto Técnico do Programador
              </p>
              <p className="text-[#0F172A]">
                <strong>Autor e Proprietário do Sistema:</strong> Franzíssi Tripalonga
              </p>
              <p className="text-[#475569]">
                E-mail: <strong>fttripas@gmail.com</strong> · WhatsApp: <strong>+258849547771</strong> · Documento oficial MOÇAMBOLA
              </p>
            </div>
          </div>
        );
    }
  };

  const activeMeta = MEMORIAL_PAGES[currentPage - 1] || MEMORIAL_PAGES[0];

  return (
    <div className="space-y-4">
      {/* Top PDF Toolbar + Read-Only / Authorization Status */}
      <div className="rounded-xl border border-[#CBD5E1] bg-white p-3.5 sm:p-4 shadow-xs space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[#041C48] text-[#F5C518] flex items-center justify-center shrink-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display font-extrabold text-sm sm:text-base text-[#0F172A] truncate">
                  Memória Descritiva do Projecto (PDF)
                </h3>
                {isAuthorized ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-[#0B6633] text-[10px] font-extrabold">
                    <Unlock className="w-3 h-3" />
                    Download Autorizado
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 border border-amber-300 text-amber-800 text-[10px] font-extrabold">
                    <Lock className="w-3 h-3" />
                    Modo Leitura · Visitante
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[#64748B] truncate">
                Documento académico organizado em {TOTAL_MEMORIAL_PAGES} páginas A4 · v{version}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAuthorized ? (
              <>
                <button
                  type="button"
                  onClick={() => void handleTogglePdfPreview()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] text-[#0F172A] text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <Eye className="w-3.5 h-3.5 text-[#0A3D91]" />
                  <span>{showPdfPreview ? 'Voltar ao Leitor' : 'Pré-visualizar PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPdf()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B6633] hover:bg-[#085228] text-white text-[11px] font-extrabold shadow-xs cursor-pointer transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descarregar PDF (.pdf)</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setGateOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#041C48] hover:bg-[#072B6E] text-white text-[11px] font-extrabold shadow-xs cursor-pointer transition-colors"
              >
                <KeyRound className="w-3.5 h-3.5 text-[#F5C518]" />
                <span>{gateOpen ? 'Ocultar Autorização PDF' : 'Solicitar Download PDF'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Locked Download Gate Panel (Developer Email Code Flow) */}
        {!isAuthorized && gateOpen && (
          <div className="rounded-xl border-2 border-[#0A3D91]/25 bg-[#F8FAFC] p-3.5 sm:p-4 space-y-3.5">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#0A3D91] text-white flex items-center justify-center shrink-0">
                <Mail className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="font-display font-extrabold text-xs sm:text-sm text-[#041C48]">
                  Autorização de Download via E-mail do Programador
                </h4>
                <p className="text-[11px] text-[#475569] leading-relaxed">
                  Para visitantes, a Memória Descritiva encontra-se em <strong>modo leitura</strong>. Ao solicitar o download, o sistema envia um código de autorização para o e-mail oficial do programador (<strong>{developerEmailMasked}</strong>). Após o programador partilhar o código consigo, introduza-o abaixo para descarregar o ficheiro PDF.
                </p>
              </div>
            </div>

            {emailServiceConfigured === false && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-900 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  O serviço de envio automático de e-mail requer configuração da chave <code>RESEND_API_KEY</code> no servidor. Também pode contactar directamente o programador em <strong>fttripas@gmail.com</strong> ou WhatsApp <strong>+258849547771</strong>.
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {/* Step 1: Send code to developer email */}
              <form
                onSubmit={(e) => void handleRequestCode(e)}
                className="rounded-lg border border-[#CBD5E1] bg-white p-3 space-y-2.5"
              >
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#041C48]">
                  1.º Passo · Enviar Código para o Programador
                </p>
                <div className="space-y-2">
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={requesterName}
                    onChange={(e) => setRequesterName(e.target.value)}
                    placeholder="O seu nome completo"
                    className="w-full px-3 py-1.5 rounded-md border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0A3D91]"
                  />
                  <input
                    type="email"
                    required
                    maxLength={120}
                    value={requesterEmail}
                    onChange={(e) => setRequesterEmail(e.target.value)}
                    placeholder="O seu e-mail para resposta do programador"
                    className="w-full px-3 py-1.5 rounded-md border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0A3D91]"
                  />
                  <input
                    type="text"
                    maxLength={240}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Finalidade / Instituição (opcional)"
                    className="w-full px-3 py-1.5 rounded-md border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#0A3D91]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={requestLoading}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#0A3D91] hover:bg-[#072B6E] disabled:opacity-65 text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {requestLoading ? 'A enviar para o programador…' : 'Enviar Código ao Programador'}
                  </span>
                </button>
              </form>

              {/* Step 2: Enter shared code to unlock PDF download */}
              <form
                onSubmit={(e) => void handleVerifyCode(e)}
                className="rounded-lg border border-[#CBD5E1] bg-white p-3 flex flex-col justify-between space-y-2.5"
              >
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#0B6633]">
                    2.º Passo · Introduzir Código Partilhado
                  </p>
                  <p className="text-[11px] text-[#475569]">
                    {pendingRequest
                      ? `Pedido activo enviado para ${pendingRequest.developerEmailMasked}. Introduza abaixo o código que o programador partilhou consigo:`
                      : 'Após concluir o 1.º passo e receber o código do programador, valide-o aqui para descarregar o PDF.'}
                  </p>
                  <input
                    type="text"
                    maxLength={16}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="Ex.: XXXX-XXXX"
                    className="w-full px-3 py-2 rounded-md border border-[#CBD5E1] text-sm font-mono font-extrabold tracking-widest uppercase text-center text-[#041C48] focus:outline-none focus:border-[#0B6633]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={verifyLoading || !pendingRequest}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-[#0B6633] hover:bg-[#085228] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer transition-colors"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>
                    {verifyLoading ? 'A validar código…' : 'Validar Código e Descarregar PDF'}
                  </span>
                </button>
              </form>
            </div>

            {feedback && (
              <div
                className={`rounded-lg px-3 py-2 text-[11px] font-semibold flex items-start gap-2 border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-50 border-emerald-300 text-[#05381C]'
                    : feedback.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-800'
                    : 'bg-blue-50 border-blue-200 text-blue-900'
                }`}
              >
                {feedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span>{feedback.text}</span>
              </div>
            )}
          </div>
        )}

        {/* Success notification after unlock */}
        {isAuthorized && feedback?.type === 'success' && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-300 px-3 py-2 text-[11px] font-semibold text-[#05381C] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#0B6633] shrink-0" />
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Page-by-Page Navigation Strip */}
        {!showPdfPreview && (
          <div className="pt-2.5 border-t border-[#E2E8F0] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 text-[11px] font-bold text-[#0F172A] cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Anterior</span>
                </button>
                <span className="px-2.5 py-1 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[11px] font-extrabold text-[#041C48] tabular-nums">
                  Página {currentPage} de {TOTAL_MEMORIAL_PAGES}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= TOTAL_MEMORIAL_PAGES}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-[#F1F5F9] disabled:opacity-40 text-[11px] font-bold text-[#0F172A] cursor-pointer"
                >
                  <span>Seguinte</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden sm:inline text-[11px] font-semibold text-[#475569]">
                  {activeMeta.chapterTitle}
                </span>
                <div className="inline-flex rounded-md border border-[#CBD5E1] bg-[#F8FAFC] p-0.5 text-[10.5px] font-bold">
                  <button
                    type="button"
                    onClick={() => setViewMode('single')}
                    className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                      viewMode === 'single'
                        ? 'bg-[#041C48] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Página a Página
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('all')}
                    className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                      viewMode === 'all'
                        ? 'bg-[#041C48] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Todas ({TOTAL_MEMORIAL_PAGES})
                  </button>
                </div>
              </div>
            </div>

            {/* Quick Page Selector (1..12) */}
            <div className="flex flex-wrap items-center gap-1">
              {MEMORIAL_PAGES.map((pg) => {
                const isActive = currentPage === pg.pageNumber;
                return (
                  <button
                    key={pg.pageNumber}
                    type="button"
                    onClick={() => goToPage(pg.pageNumber)}
                    title={pg.chapterTitle}
                    className={`px-2 py-1 rounded text-[10.5px] font-bold cursor-pointer transition-colors border ${
                      isActive
                        ? 'bg-[#041C48] text-[#F5C518] border-[#041C48]'
                        : 'bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#334155] border-[#E2E8F0]'
                    }`}
                  >
                    <span className="tabular-nums">{pg.pageNumber}.</span>{' '}
                    <span className="hidden md:inline">{pg.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Authorized Embedded PDF Preview OR Page-by-Page A4 Reader */}
      {isAuthorized && showPdfPreview && pdfBlobUrl ? (
        <div className="rounded-xl border border-[#CBD5E1] bg-[#E2E8F0] p-2 sm:p-3">
          <iframe
            src={pdfBlobUrl}
            title="Pré-visualização PDF — Memória Descritiva MOÇAMBOLA"
            className="w-full h-[640px] rounded-lg bg-white border border-[#CBD5E1]"
          />
        </div>
      ) : (
        <div className="rounded-xl border border-[#CBD5E1] bg-[#E2E8F0]/70 p-3 sm:p-5 space-y-5">
          {viewMode === 'single' ? (
            <>
              {renderPageContent(currentPage)}
              <div className="flex items-center justify-between max-w-[794px] mx-auto pt-1">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] disabled:opacity-40 text-xs font-bold text-[#0F172A] shadow-xs cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Página Anterior</span>
                </button>
                <span className="text-[11px] font-bold text-[#475569] tabular-nums">
                  Página {currentPage} / {TOTAL_MEMORIAL_PAGES}
                </span>
                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={currentPage >= TOTAL_MEMORIAL_PAGES}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#041C48] hover:bg-[#072B6E] disabled:opacity-40 text-white text-xs font-bold shadow-xs cursor-pointer"
                >
                  <span>Próxima Página</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </>
          ) : (
            MEMORIAL_PAGES.map((pg) => renderPageContent(pg.pageNumber))
          )}
        </div>
      )}
    </div>
  );
};
