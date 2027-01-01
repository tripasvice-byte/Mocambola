import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseConfigFile {
  projectId?: string;
}

function loadFirebaseProjectId(): string {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      const parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
      if (parsed.projectId && parsed.projectId !== 'remixed-project-id') {
        return parsed.projectId;
      }
    }
  } catch {
    // ignore missing config
  }
  return process.env.GOOGLE_CLOUD_PROJECT || '';
}

const projectId = loadFirebaseProjectId();
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

const BOOTSTRAPPED_ADMIN_EMAIL = 'tripasvice@gmail.com';

function getAllowedAdminEmails(): Set<string> {
  const set = new Set<string>([BOOTSTRAPPED_ADMIN_EMAIL]);
  const extra = process.env.FIFA_CONNECT_ADMIN_EMAILS || '';
  for (const part of extra.split(',')) {
    const trimmed = part.trim().toLowerCase();
    if (trimmed) set.add(trimmed);
  }
  return set;
}

interface AuthedRequest extends Request {
  firebaseUser?: DecodedIdToken;
}

async function requireVerifiedAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      ok: false,
      error: 'Autenticação Firebase obrigatória para aceder ao módulo FIFA Connect.',
    });
    return;
  }

  if (!adminApp) {
    res.status(503).json({
      ok: false,
      error: 'Projeto Firebase não configurado no servidor.',
    });
    return;
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    res.status(401).json({ ok: false, error: 'Token de autenticação em falta.' });
    return;
  }

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(token);
    const email = (decoded.email || '').toLowerCase();
    if (!decoded.email_verified || !email) {
      res.status(403).json({
        ok: false,
        error: 'É necessário um e-mail verificado para aceder ao FIFA Connect.',
      });
      return;
    }

    const allowedEmails = getAllowedAdminEmails();
    if (!allowedEmails.has(email)) {
      res.status(403).json({
        ok: false,
        error: 'Perfil sem permissão administrativa para operações FIFA Connect.',
      });
      return;
    }

    req.firebaseUser = decoded;
    next();
  } catch {
    res.status(401).json({
      ok: false,
      error: 'Sessão Firebase inválida ou expirada. Inicie sessão novamente.',
    });
  }
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === 'ip6-localhost' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipVersion = net.isIP(lower);
  if (ipVersion === 4) {
    const octets = lower.split('.').map(Number);
    if (octets.length !== 4) return true;
    const [a, b] = octets;
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  if (ipVersion === 6) {
    return (
      lower === '::1' ||
      lower.startsWith('fc') ||
      lower.startsWith('fd') ||
      lower.startsWith('fe80')
    );
  }
  return false;
}

function validateSafeExternalHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (isPrivateOrLoopbackHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

interface EnvConfigStatus {
  configured: boolean;
  connectionStatus: 'aguardar_configuracao' | 'ligado' | 'erro_configuracao';
  missingKeys: string[];
  invalidKeys: string[];
  maCode: string;
  autoSyncSupported: boolean;
  tokenUrl: URL | null;
  baseUrl: URL | null;
}

function getFifaEnvConfigStatus(): EnvConfigStatus {
  const clientId = (process.env.FIFA_CONNECT_CLIENT_ID || '').trim();
  const clientSecret = (process.env.FIFA_CONNECT_CLIENT_SECRET || '').trim();
  const tokenUrlRaw = (process.env.FIFA_CONNECT_TOKEN_URL || '').trim();
  const baseUrlRaw = (process.env.FIFA_CONNECT_BASE_URL || '').trim();
  const maCode = (process.env.FIFA_CONNECT_MA_CODE || '').trim();

  const missingKeys: string[] = [];
  if (!clientId) missingKeys.push('FIFA_CONNECT_CLIENT_ID');
  if (!clientSecret) missingKeys.push('FIFA_CONNECT_CLIENT_SECRET');
  if (!tokenUrlRaw) missingKeys.push('FIFA_CONNECT_TOKEN_URL');
  if (!baseUrlRaw) missingKeys.push('FIFA_CONNECT_BASE_URL');

  const invalidKeys: string[] = [];
  const tokenUrl = tokenUrlRaw ? validateSafeExternalHttpsUrl(tokenUrlRaw) : null;
  const baseUrl = baseUrlRaw ? validateSafeExternalHttpsUrl(baseUrlRaw) : null;
  if (tokenUrlRaw && !tokenUrl) invalidKeys.push('FIFA_CONNECT_TOKEN_URL');
  if (baseUrlRaw && !baseUrl) invalidKeys.push('FIFA_CONNECT_BASE_URL');

  if (missingKeys.length > 0) {
    return {
      configured: false,
      connectionStatus: 'aguardar_configuracao',
      missingKeys,
      invalidKeys,
      maCode,
      autoSyncSupported: false,
      tokenUrl: null,
      baseUrl: null,
    };
  }

  if (invalidKeys.length > 0 || !tokenUrl || !baseUrl) {
    return {
      configured: false,
      connectionStatus: 'erro_configuracao',
      missingKeys,
      invalidKeys,
      maCode,
      autoSyncSupported: false,
      tokenUrl: null,
      baseUrl: null,
    };
  }

  return {
    configured: true,
    connectionStatus: 'ligado',
    missingKeys: [],
    invalidKeys: [],
    maCode,
    autoSyncSupported: true,
    tokenUrl,
    baseUrl,
  };
}

function mapFifaPosition(rawPos: unknown): 'GR' | 'DEF' | 'MED' | 'AVA' {
  const val = String(rawPos || '').trim().toUpperCase();
  if (val === 'GK' || val === 'GR' || val.includes('GOAL')) return 'GR';
  if (val === 'DF' || val === 'DEF' || val.includes('DEF')) return 'DEF';
  if (val === 'FW' || val === 'AVA' || val.includes('FORW') || val.includes('STRIK')) return 'AVA';
  return 'MED';
}

function sanitizeHttpsPhotoUrl(rawUrl: unknown): string {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return '';
  const parsed = validateSafeExternalHttpsUrl(rawUrl);
  return parsed ? parsed.toString().slice(0, 600) : '';
}

function cleanText(raw: unknown, maxLen: number): string {
  return String(raw || '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

interface RawExternalRecord {
  [key: string]: unknown;
}

interface NormalizedExternalClub {
  fifaClubId: string;
  name: string;
  shortName: string;
  province: string;
  country: string;
}

interface NormalizedExternalPlayer {
  fifaId: string;
  fullName: string;
  nationality: string;
  birthDate: string;
  position: 'GR' | 'DEF' | 'MED' | 'AVA';
  photoUrl: string;
  fifaClubId: string;
  clubName: string;
  sportsHistory: string[];
}

async function fetchFifaAccessToken(tokenUrl: URL): Promise<string> {
  const clientId = (process.env.FIFA_CONNECT_CLIENT_ID || '').trim();
  const clientSecret = (process.env.FIFA_CONNECT_CLIENT_SECRET || '').trim();
  const subscriptionKey = (process.env.FIFA_CONNECT_SUBSCRIPTION_KEY || '').trim();

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: clientId,
    client_secret: clientSecret,
  });

  const headers: Record<string, string> = {
    'Content-Type': 'application/x-www-form-urlencoded',
    Accept: 'application/json',
  };
  if (subscriptionKey) {
    headers['Ocp-Apim-Subscription-Key'] = subscriptionKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const resp = await fetch(tokenUrl.toString(), {
      method: 'POST',
      headers,
      body: body.toString(),
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`Falha na autenticação OAuth2 FIFA Connect (HTTP ${resp.status}).`);
    }
    const json = (await resp.json()) as { access_token?: string };
    if (!json.access_token || typeof json.access_token !== 'string') {
      throw new Error('Resposta do serviço de autenticação sem access_token válido.');
    }
    return json.access_token;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchAuthorizedFifaEndpoint(
  baseUrl: URL,
  relativePath: string,
  accessToken: string,
  incrementalCursor?: string
): Promise<RawExternalRecord[]> {
  const target = new URL(relativePath.replace(/^\//, ''), baseUrl.toString().replace(/\/?$/, '/'));
  if (target.origin !== baseUrl.origin) {
    throw new Error('Origem de endpoint externa inválida.');
  }
  if (incrementalCursor) {
    target.searchParams.set('updatedSince', incrementalCursor);
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
  };
  const subscriptionKey = (process.env.FIFA_CONNECT_SUBSCRIPTION_KEY || '').trim();
  if (subscriptionKey) {
    headers['Ocp-Apim-Subscription-Key'] = subscriptionKey;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);

  try {
    const resp = await fetch(target.toString(), {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`Endpoint ${relativePath} respondeu HTTP ${resp.status}.`);
    }
    const payload = (await resp.json()) as unknown;
    if (Array.isArray(payload)) {
      return payload.filter((item): item is RawExternalRecord => Boolean(item && typeof item === 'object'));
    }
    if (payload && typeof payload === 'object') {
      const obj = payload as { items?: unknown; data?: unknown; results?: unknown };
      const list = obj.items || obj.data || obj.results;
      if (Array.isArray(list)) {
        return list.filter((item): item is RawExternalRecord => Boolean(item && typeof item === 'object'));
      }
    }
    return [];
  } finally {
    clearTimeout(timer);
  }
}

function normalizeClubRecord(raw: RawExternalRecord): NormalizedExternalClub | null {
  const fifaClubId = cleanText(raw.fifaId ?? raw.fifaClubId ?? raw.id, 64);
  const name = cleanText(raw.name ?? raw.officialName ?? raw.clubName, 140);
  if (!fifaClubId || !name) return null;
  return {
    fifaClubId,
    name,
    shortName: cleanText(raw.shortName ?? raw.code ?? name.slice(0, 12), 20),
    province: cleanText(raw.province ?? raw.region ?? '', 80),
    country: cleanText(raw.country ?? 'Moçambique', 80),
  };
}

function normalizePlayerRecord(raw: RawExternalRecord): NormalizedExternalPlayer | null {
  const fifaId = cleanText(raw.fifaId ?? raw.personFifaId ?? raw.id, 64);
  const given = cleanText(raw.firstName ?? raw.givenName ?? '', 60);
  const family = cleanText(raw.lastName ?? raw.familyName ?? '', 60);
  const fullName = cleanText(
    raw.fullName ?? raw.name ?? `${given} ${family}`.trim(),
    140
  );
  if (!fifaId || !fullName) return null;

  const birthDate = cleanText(raw.birthDate ?? raw.dateOfBirth ?? '', 20);
  const nationality = cleanText(raw.nationality ?? 'Moçambique', 80);
  const position = mapFifaPosition(raw.position ?? raw.primaryPosition);
  const photoUrl = sanitizeHttpsPhotoUrl(raw.photoUrl ?? raw.pictureUrl ?? '');
  const fifaClubId = cleanText(raw.clubFifaId ?? raw.fifaClubId ?? '', 64);
  const clubName = cleanText(raw.clubName ?? raw.currentClubName ?? '', 140);

  const historyRaw = Array.isArray(raw.sportsHistory)
    ? raw.sportsHistory
    : Array.isArray(raw.registrations)
    ? raw.registrations
    : [];
  const sportsHistory = historyRaw
    .slice(0, 30)
    .map((entry) => {
      if (typeof entry === 'string') return cleanText(entry, 180);
      if (entry && typeof entry === 'object') {
        const rec = entry as RawExternalRecord;
        const c = cleanText(rec.clubName ?? rec.club ?? 'Clube autorizado', 80);
        const s = cleanText(rec.startDate ?? rec.season ?? '', 30);
        const e = cleanText(rec.endDate ?? '', 30);
        return cleanText(`${c}${s ? ` (${s}${e ? ` – ${e}` : '–'})` : ''}`, 180);
      }
      return '';
    })
    .filter(Boolean);

  return {
    fifaId,
    fullName,
    nationality,
    birthDate,
    position,
    photoUrl,
    fifaClubId,
    clubName,
    sportsHistory,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Public health endpoint (no sensitive info)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'mocambola-api' });
  });

  // Status of FIFA Connect integration (strictly verified admin)
  app.get(
    '/api/fifa-connect/status',
    requireVerifiedAdmin,
    (_req: AuthedRequest, res: Response) => {
      const cfg = getFifaEnvConfigStatus();
      res.json({
        ok: true,
        configured: cfg.configured,
        connectionStatus: cfg.connectionStatus,
        missingEnvKeys: cfg.missingKeys,
        invalidEnvKeys: cfg.invalidKeys,
        maCode: cfg.maCode || 'Não definido',
        autoSyncSupported: cfg.autoSyncSupported,
        officialContactEmail: 'connect@fifa.org',
        credentialsProtectedOnServer: true,
        serverTime: new Date().toISOString(),
      });
    }
  );

  // Test connection endpoint (never invents fake endpoints or credentials)
  app.post(
    '/api/fifa-connect/test-connection',
    requireVerifiedAdmin,
    async (_req: AuthedRequest, res: Response) => {
      const cfg = getFifaEnvConfigStatus();
      if (!cfg.configured || !cfg.tokenUrl || !cfg.baseUrl) {
        res.json({
          ok: false,
          connectionStatus: cfg.connectionStatus,
          status: 'aguardar_configuracao',
          message:
            'A aguardar configuração oficial das credenciais e endpoints do FIFA Connect no servidor (connect@fifa.org / FMF).',
          missingEnvKeys: cfg.missingKeys,
          invalidEnvKeys: cfg.invalidKeys,
          testedAt: new Date().toISOString(),
        });
        return;
      }

      try {
        await fetchFifaAccessToken(cfg.tokenUrl);
        res.json({
          ok: true,
          connectionStatus: 'ligado',
          status: 'sucesso',
          message: 'Autenticação oficial OAuth2 FIFA Connect validada com sucesso.',
          testedAt: new Date().toISOString(),
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Erro ao testar ligação FIFA Connect.';
        res.json({
          ok: false,
          connectionStatus: 'erro_configuracao',
          status: 'erro',
          message,
          testedAt: new Date().toISOString(),
        });
      }
    }
  );

  // Sync endpoint: Manual, Automatic, or Incremental (no mock FIFA data ever returned)
  app.post(
    '/api/fifa-connect/sync',
    requireVerifiedAdmin,
    async (req: AuthedRequest, res: Response) => {
      const rawBody = (req.body || {}) as { mode?: unknown; incrementalCursor?: unknown };
      const mode =
        rawBody.mode === 'automatico' || rawBody.mode === 'incremental'
          ? rawBody.mode
          : 'manual';
      const incrementalCursor =
        mode === 'incremental' && typeof rawBody.incrementalCursor === 'string'
          ? rawBody.incrementalCursor.trim().slice(0, 64)
          : undefined;

      const cfg = getFifaEnvConfigStatus();
      if (!cfg.configured || !cfg.tokenUrl || !cfg.baseUrl) {
        res.json({
          ok: false,
          connectionStatus: cfg.connectionStatus,
          status: 'aguardar_configuracao',
          mode,
          message:
            'A aguardar configuração oficial FIFA Connect (credenciais e URLs não configuradas no servidor). Nenhum dado fictício foi gerado.',
          players: [],
          clubs: [],
          errors: [
            `Variáveis em falta no servidor: ${cfg.missingKeys.join(', ') || 'configuração inválida'}.`,
          ],
          incrementalCursor: incrementalCursor || null,
          syncedAt: new Date().toISOString(),
        });
        return;
      }

      const errors: string[] = [];
      const clubs: NormalizedExternalClub[] = [];
      const players: NormalizedExternalPlayer[] = [];

      try {
        const token = await fetchFifaAccessToken(cfg.tokenUrl);

        try {
          const rawClubs = await fetchAuthorizedFifaEndpoint(
            cfg.baseUrl,
            'clubs',
            token,
            incrementalCursor
          );
          for (const rc of rawClubs) {
            const norm = normalizeClubRecord(rc);
            if (norm) clubs.push(norm);
          }
        } catch (err) {
          errors.push(err instanceof Error ? err.message : 'Erro ao consultar clubes autorizados.');
        }

        try {
          const rawPlayers = await fetchAuthorizedFifaEndpoint(
            cfg.baseUrl,
            'players',
            token,
            incrementalCursor
          );
          for (const rp of rawPlayers) {
            const norm = normalizePlayerRecord(rp);
            if (norm) players.push(norm);
          }
        } catch (err) {
          errors.push(
            err instanceof Error ? err.message : 'Erro ao consultar jogadores autorizados.'
          );
        }

        const nowIso = new Date().toISOString();
        const syncStatus =
          errors.length === 0
            ? 'sucesso'
            : players.length > 0 || clubs.length > 0
            ? 'parcial'
            : 'erro';

        res.json({
          ok: syncStatus !== 'erro',
          connectionStatus: syncStatus === 'erro' ? 'erro_configuracao' : 'ligado',
          status: syncStatus,
          mode,
          message:
            syncStatus === 'sucesso'
              ? `Sincronização ${mode} concluída: ${players.length} jogador(es) e ${clubs.length} clube(s) recebidos.`
              : `Sincronização ${mode} concluída com ${errors.length} aviso(s)/erro(s).`,
          players,
          clubs,
          errors,
          incrementalCursor: nowIso,
          syncedAt: nowIso,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Falha na sincronização FIFA Connect.';
        res.json({
          ok: false,
          connectionStatus: 'erro_configuracao',
          status: 'erro',
          mode,
          message: msg,
          players: [],
          clubs: [],
          errors: [msg],
          incrementalCursor: incrementalCursor || null,
          syncedAt: new Date().toISOString(),
        });
      }
    }
  );

  // Webhook endpoint for automatic incremental updates from FIFA Connect
  app.post('/api/fifa-connect/webhook', (req: Request, res: Response) => {
    const secret = (process.env.FIFA_CONNECT_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      res.status(503).json({
        ok: false,
        status: 'aguardar_configuracao',
        message: 'Webhook FIFA Connect a aguardar configuração oficial de segredo no servidor.',
      });
      return;
    }

    const signature = String(req.headers['x-fifa-signature'] || '').trim();
    if (!signature) {
      res.status(401).json({ ok: false, error: 'Assinatura do webhook em falta.' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', secret)
      .update(JSON.stringify(req.body || {}))
      .digest('hex');

    const sigBuf = Buffer.from(signature, 'utf8');
    const expBuf = Buffer.from(expected, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ ok: false, error: 'Assinatura do webhook inválida.' });
      return;
    }

    res.json({
      ok: true,
      receivedAt: new Date().toISOString(),
    });
  });

  // ---------------------------------------------------------------------------
  // Memória Descritiva — Visitor Read-Only Gate & Developer Email Code Flow
  // ---------------------------------------------------------------------------
  const MEMORIAL_CODE_SECRET =
    (process.env.MEMORIAL_CODE_SECRET || '').trim() || crypto.randomBytes(32).toString('hex');
  const MEMORIAL_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const MEMORIAL_TTL_MS = 24 * 60 * 60 * 1000;
  const MEMORIAL_MAX_ATTEMPTS = 5;

  interface MemorialChallenge {
    codeHash: string;
    requesterName: string;
    requesterEmail: string;
    expiresAt: number;
    attempts: number;
    used: boolean;
  }

  const memorialCodeStore = new Map<string, MemorialChallenge>();
  const memorialRequestHits = new Map<string, number[]>();
  const memorialVerifyHits = new Map<string, number[]>();

  const pruneMemorialMaps = (now: number) => {
    for (const [id, entry] of memorialCodeStore.entries()) {
      if (entry.used || entry.expiresAt <= now) {
        memorialCodeStore.delete(id);
      }
    }
    const cutoff = now - 15 * 60 * 1000;
    for (const [ip, timestamps] of memorialRequestHits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) memorialRequestHits.delete(ip);
      else memorialRequestHits.set(ip, fresh);
    }
    for (const [ip, timestamps] of memorialVerifyHits.entries()) {
      const fresh = timestamps.filter((t) => t > cutoff);
      if (fresh.length === 0) memorialVerifyHits.delete(ip);
      else memorialVerifyHits.set(ip, fresh);
    }
  };

  const checkRateLimit = (store: Map<string, number[]>, key: string, maxHits: number): boolean => {
    const now = Date.now();
    const cutoff = now - 15 * 60 * 1000;
    const recent = (store.get(key) || []).filter((t) => t > cutoff);
    if (recent.length >= maxHits) {
      store.set(key, recent);
      return false;
    }
    recent.push(now);
    store.set(key, recent);
    return true;
  };

  const escapeHtmlSafe = (value: string): string =>
    value
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const getDeveloperEmail = (): string => {
    const envEmail = (process.env.DEVELOPER_DOWNLOAD_EMAIL || '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(envEmail)) {
      return envEmail;
    }
    return 'fttripas@gmail.com';
  };

  const maskEmailAddress = (email: string): string => {
    const [local, domain] = email.split('@');
    if (!local || !domain) return '***';
    const prefix = local.slice(0, 2);
    return `${prefix}${'*'.repeat(Math.max(2, local.length - 2))}@${domain}`;
  };

  const computeMemorialHash = (requestId: string, normalizedCode: string): string =>
    crypto
      .createHmac('sha256', MEMORIAL_CODE_SECRET)
      .update(`${requestId}:${normalizedCode}`)
      .digest('hex');

  const generateMemorialCode = (): { raw: string; formatted: string } => {
    let raw = '';
    for (let i = 0; i < 8; i += 1) {
      raw += MEMORIAL_CODE_ALPHABET[crypto.randomInt(0, MEMORIAL_CODE_ALPHABET.length)];
    }
    return {
      raw,
      formatted: `${raw.slice(0, 4)}-${raw.slice(4)}`,
    };
  };

  app.get('/api/memorial/status', (_req: Request, res: Response) => {
    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const developerEmail = getDeveloperEmail();
    res.json({
      ok: true,
      emailServiceConfigured: Boolean(resendKey),
      developerEmailMasked: maskEmailAddress(developerEmail),
    });
  });

  app.post('/api/memorial/request-code', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    pruneMemorialMaps(Date.now());

    if (!checkRateLimit(memorialRequestHits, clientIp, 5)) {
      res.status(429).json({
        ok: false,
        error: 'Muitos pedidos consecutivos. Aguarde alguns minutos antes de solicitar novo código.',
      });
      return;
    }

    const body = (req.body || {}) as {
      requesterName?: unknown;
      requesterEmail?: unknown;
      reason?: unknown;
    };

    const requesterName = cleanText(body.requesterName, 80);
    const requesterEmail = cleanText(body.requesterEmail, 120).toLowerCase();
    const reason = cleanText(body.reason, 240);

    if (requesterName.length < 2) {
      res.status(400).json({
        ok: false,
        error: 'Indique o seu nome completo (mínimo 2 caracteres) para solicitar o código.',
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(requesterEmail)) {
      res.status(400).json({
        ok: false,
        error: 'Indique um endereço de e-mail válido para identificação do pedido.',
      });
      return;
    }

    const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
    const developerEmail = getDeveloperEmail();
    if (!resendApiKey) {
      res.status(503).json({
        ok: false,
        emailServiceConfigured: false,
        error: `O envio automático de e-mail ainda não está configurado no servidor (RESEND_API_KEY em falta). Contacte o programador (${developerEmail}) para activar o serviço ou obter autorização.`,
      });
      return;
    }

    const mailFrom =
      (process.env.MEMORIAL_MAIL_FROM || '').trim() || 'MOÇAMBOLA Portal <onboarding@resend.dev>';
    const requestId = crypto.randomUUID();
    const { raw: rawCode, formatted: formattedCode } = generateMemorialCode();
    const codeHash = computeMemorialHash(requestId, rawCode);
    const now = Date.now();
    const expiresAt = now + MEMORIAL_TTL_MS;
    const requestedAtIso = new Date(now).toISOString();

    const htmlBody = `
      <div style="font-family: Arial, Helvetica, sans-serif; color: #0F172A; max-width: 560px; margin: 0 auto; border: 1px solid #CBD5E1; border-radius: 10px; overflow: hidden;">
        <div style="background: #041C48; color: #FFFFFF; padding: 18px 22px;">
          <div style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #F5C518; font-weight: bold;">MOÇAMBOLA · Autorização de Download</div>
          <h2 style="margin: 6px 0 0; font-size: 18px;">Código da Memória Descritiva</h2>
        </div>
        <div style="padding: 20px 22px; font-size: 13px; line-height: 1.6;">
          <p style="margin-top: 0;">Um visitante solicitou autorização para descarregar o PDF oficial da <strong>Memória Descritiva do Projecto MOÇAMBOLA</strong>.</p>
          <table style="width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 12px;">
            <tr><td style="padding: 6px 8px; border: 1px solid #E2E8F0; background: #F8FAFC; font-weight: bold;">Solicitante</td><td style="padding: 6px 8px; border: 1px solid #E2E8F0;">${escapeHtmlSafe(requesterName)}</td></tr>
            <tr><td style="padding: 6px 8px; border: 1px solid #E2E8F0; background: #F8FAFC; font-weight: bold;">E-mail</td><td style="padding: 6px 8px; border: 1px solid #E2E8F0;">${escapeHtmlSafe(requesterEmail)}</td></tr>
            <tr><td style="padding: 6px 8px; border: 1px solid #E2E8F0; background: #F8FAFC; font-weight: bold;">Finalidade</td><td style="padding: 6px 8px; border: 1px solid #E2E8F0;">${escapeHtmlSafe(reason || 'Consulta académica / técnica')}</td></tr>
            <tr><td style="padding: 6px 8px; border: 1px solid #E2E8F0; background: #F8FAFC; font-weight: bold;">Data / Hora</td><td style="padding: 6px 8px; border: 1px solid #E2E8F0;">${escapeHtmlSafe(requestedAtIso)}</td></tr>
          </table>
          <div style="background: #F0FDF4; border: 2px solid #0B6633; border-radius: 8px; padding: 14px; text-align: center; margin: 18px 0;">
            <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 0.1em; color: #05381C; font-weight: bold;">Código de Download a Partilhar</div>
            <div style="font-family: monospace; font-size: 26px; font-weight: bold; letter-spacing: 0.18em; color: #041C48; margin-top: 6px;">${escapeHtmlSafe(formattedCode)}</div>
          </div>
          <p style="font-size: 12px; color: #475569; margin-bottom: 0;">Se aprovar este pedido, partilhe o código acima com o solicitante. O código é válido durante 24 horas e para uma única validação.</p>
        </div>
      </div>
    `;

    const textBody = [
      'MOÇAMBOLA — Pedido de Download da Memória Descritiva',
      `Solicitante: ${requesterName}`,
      `E-mail: ${requesterEmail}`,
      `Finalidade: ${reason || 'Consulta académica / técnica'}`,
      `Data: ${requestedAtIso}`,
      '',
      `Código de Download: ${formattedCode}`,
      'Validade: 24 horas (uso único).',
    ].join('\n');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);

    try {
      const mailResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: mailFrom,
          to: [developerEmail],
          reply_to: requesterEmail,
          subject: `[MOÇAMBOLA] Código de Download — Memória Descritiva (${requesterName})`,
          html: htmlBody,
          text: textBody,
        }),
        signal: controller.signal,
      });

      if (!mailResp.ok) {
        res.status(502).json({
          ok: false,
          error: `Não foi possível enviar o e-mail para o programador (HTTP ${mailResp.status}). Verifique a configuração de RESEND_API_KEY e MEMORIAL_MAIL_FROM.`,
        });
        return;
      }

      if (memorialCodeStore.size >= 500) {
        const oldestKey = memorialCodeStore.keys().next().value;
        if (oldestKey) memorialCodeStore.delete(oldestKey);
      }

      memorialCodeStore.set(requestId, {
        codeHash,
        requesterName,
        requesterEmail,
        expiresAt,
        attempts: 0,
        used: false,
      });

      res.json({
        ok: true,
        requestId,
        expiresAt: new Date(expiresAt).toISOString(),
        developerEmailMasked: maskEmailAddress(developerEmail),
        message: `Código de autorização enviado para o e-mail do programador (${maskEmailAddress(developerEmail)}). Após o programador partilhar o código consigo, introduza-o abaixo para descarregar o PDF.`,
      });
    } catch {
      res.status(502).json({
        ok: false,
        error: 'Falha de comunicação ao enviar o código por e-mail. Tente novamente.',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  app.post('/api/memorial/verify-code', (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    pruneMemorialMaps(Date.now());

    if (!checkRateLimit(memorialVerifyHits, clientIp, 15)) {
      res.status(429).json({
        ok: false,
        error: 'Muitas tentativas de validação. Aguarde alguns minutos.',
      });
      return;
    }

    const body = (req.body || {}) as { requestId?: unknown; code?: unknown };
    const requestId = cleanText(body.requestId, 64);
    const normalizedCode = String(body.code || '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 16);

    if (!requestId || normalizedCode.length < 6) {
      res.status(400).json({
        ok: false,
        error: 'Introduza o código completo partilhado pelo programador.',
      });
      return;
    }

    const entry = memorialCodeStore.get(requestId);
    if (!entry || entry.used || entry.expiresAt <= Date.now()) {
      res.status(400).json({
        ok: false,
        error: 'Pedido de código inexistente, expirado ou já utilizado. Solicite um novo código.',
      });
      return;
    }

    if (entry.attempts >= MEMORIAL_MAX_ATTEMPTS) {
      memorialCodeStore.delete(requestId);
      res.status(429).json({
        ok: false,
        error: 'Número máximo de tentativas excedido. Solicite um novo código ao programador.',
      });
      return;
    }

    const providedHash = computeMemorialHash(requestId, normalizedCode);
    const expectedBuf = Buffer.from(entry.codeHash, 'utf8');
    const providedBuf = Buffer.from(providedHash, 'utf8');

    if (expectedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(expectedBuf, providedBuf)) {
      entry.attempts += 1;
      const remaining = Math.max(0, MEMORIAL_MAX_ATTEMPTS - entry.attempts);
      if (remaining === 0) {
        memorialCodeStore.delete(requestId);
      }
      res.status(401).json({
        ok: false,
        attemptsRemaining: remaining,
        error:
          remaining > 0
            ? `Código incorrecto. Restam ${remaining} tentativa(s).`
            : 'Código incorrecto e limite de tentativas atingido. Solicite um novo código.',
      });
      return;
    }

    entry.used = true;
    memorialCodeStore.delete(requestId);

    const downloadGrant = crypto
      .createHmac('sha256', MEMORIAL_CODE_SECRET)
      .update(`grant:${requestId}:${Date.now()}`)
      .digest('hex');

    res.json({
      ok: true,
      authorized: true,
      downloadGrant,
      authorizedAt: new Date().toISOString(),
      message: 'Código validado com sucesso! O download do PDF oficial foi desbloqueado.',
    });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        allowedHosts: true,
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`MOÇAMBOLA server running on port ${port}`);
  });
}

void startServer();
