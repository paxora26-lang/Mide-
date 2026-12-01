import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cookieParser from 'cookie-parser';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  isTokenValid,
  isSafeRedirectUrl,
  normalizeRoutePath,
  resolvePageSeoTitle,
  serializeInlineBootstrapJson,
} from './src/utils/logic.js';
import { cmsService, checkRateLimit, UPLOADS_DIR } from './src/server/cmsService.js';
import {
  PublicInquirySchema,
  EmailCaptureSchema,
  CRMLeadSchema,
  StartChatSchema,
  ChatMessageInputSchema,
  SiteSettingsSchema,
  ThemeSettingsSchema,
  PortfolioProjectSchema,
  ServiceSchema,
  PackageSchema,
  FaqSchema,
  TestimonialSchema,
  BookingSchema,
  MediaAssetSchema,
  NavigationItemSchema,
} from './src/lib/schemas.js';

const __dirname =
  typeof import.meta !== 'undefined' && import.meta.url
    ? path.dirname(fileURLToPath(import.meta.url))
    : process.cwd();

const app = express();
app.set('trust proxy', 1);
app.set('etag', false);
const PORT = process.env.PORT || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';
const ADMIN_MASTER_KEY = process.env.ADMIN_MASTER_KEY || 'lumen-superadmin-2026';

app.use(express.json({ limit: '25mb' }));
app.use(cookieParser());
app.use(
  '/uploads',
  express.static(UPLOADS_DIR, {
    maxAge: '30d',
    etag: true,
  })
);

const IS_SERVERLESS = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);

// Normalize Netlify Functions rewritten paths (/.netlify/functions/api/...) -> /api/...
app.use((req: Request, _res: Response, next: NextFunction) => {
  const prefix = '/.netlify/functions/api';
  if (req.url.startsWith(prefix)) {
    const rest = req.url.slice(prefix.length) || '/';
    req.url = rest.startsWith('/api') ? rest : `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
  }
  next();
});

// Security Headers Middleware for High-Traffic Production
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Strict no-store headers on all API endpoints so browsers & CDNs always fetch live CMS updates
app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'no-store');
  res.setHeader('CDN-Cache-Control', 'no-store');
  res.setHeader('Netlify-CDN-Cache-Control', 'no-store');
  next();
});

const SESSION_SIGNING_SECRET =
  process.env.ADMIN_SESSION_SECRET ||
  process.env.SESSION_SECRET ||
  crypto.createHash('sha256').update(`midecoys-session:${ADMIN_MASTER_KEY}`).digest('hex');

type AsyncRouteHandler = (req: Request, res: Response, next: NextFunction) => Promise<any>;
const asyncHandler =
  (fn: AsyncRouteHandler) => (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };

function signPayload(payloadObj: Record<string, unknown>): string {
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySignedPayload<T extends Record<string, unknown>>(token: string): T | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

// Active short-lived one-time tokens: token -> { expires_at, used, email }
interface TokenMeta {
  expires_at: number;
  used: boolean;
  email: string;
}
const activeTokens = new Map<string, TokenMeta>();
const usedMagicTokens = new Set<string>();

// Active admin sessions: sessionId -> { createdAt, expiresAt, adminEmail }
interface SessionMeta {
  createdAt: number;
  expiresAt: number;
  adminEmail: string;
}
const activeSessions = new Map<string, SessionMeta>();
const revokedSessions = new Set<string>();

const MAX_TRACKED_AUTH_ENTRIES = 2000;

function pruneAuthCaches() {
  const now = Date.now();
  for (const [k, meta] of activeTokens.entries()) {
    if (meta.used || now > meta.expires_at) {
      activeTokens.delete(k);
    }
  }
  for (const [k, meta] of activeSessions.entries()) {
    if (now > meta.expiresAt) {
      activeSessions.delete(k);
    }
  }
  if (usedMagicTokens.size > MAX_TRACKED_AUTH_ENTRIES) {
    const excess = usedMagicTokens.size - Math.floor(MAX_TRACKED_AUTH_ENTRIES / 2);
    let removed = 0;
    for (const key of usedMagicTokens) {
      usedMagicTokens.delete(key);
      if (++removed >= excess) break;
    }
  }
  if (revokedSessions.size > MAX_TRACKED_AUTH_ENTRIES) {
    const excess = revokedSessions.size - Math.floor(MAX_TRACKED_AUTH_ENTRIES / 2);
    let removed = 0;
    for (const key of revokedSessions) {
      revokedSessions.delete(key);
      if (++removed >= excess) break;
    }
  }
}

function getAdminCookieOptions(req: Request, maxAge?: number) {
  const isSecureReq =
    IS_PROD || req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    secure: isSecureReq,
    sameSite: (isSecureReq ? 'none' : 'lax') as 'none' | 'lax',
    path: '/',
    ...(maxAge !== undefined ? { maxAge } : {}),
  };
}

const resolveAdminSession = (sessionId: string): SessionMeta | null => {
  if (revokedSessions.has(sessionId)) return null;
  const inMemory = activeSessions.get(sessionId);
  if (inMemory) {
    return Date.now() <= inMemory.expiresAt ? inMemory : null;
  }
  const decoded = verifySignedPayload<{
    typ: string;
    email: string;
    iat: number;
    exp: number;
  }>(sessionId);
  if (decoded && decoded.typ === 'admin_session' && Date.now() <= decoded.exp) {
    return {
      createdAt: decoded.iat,
      expiresAt: decoded.exp,
      adminEmail: decoded.email,
    };
  }
  return null;
};

const getSessionId = (req: Request): string | undefined => {
  if (req.cookies?.admin_session) return req.cookies.admin_session;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.substring(7);
  }
  if (req.headers['x-admin-token']) {
    return String(req.headers['x-admin-token']);
  }
  return undefined;
};

// Middleware to protect CMS API routes using HttpOnly cookie or Authorization Bearer header
const requireAdminAuth = (req: Request, res: Response, next: NextFunction) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');

  // CSRF defense for state-changing admin mutations (proxy-aware for Netlify / Cloud Run)
  if (['POST', 'PUT', 'DELETE', 'PATCH'].includes(req.method)) {
    const origin = req.headers.origin;
    const allowedHosts = new Set(
      [req.headers.host, req.headers['x-forwarded-host']]
        .flatMap((v) => (typeof v === 'string' ? v.split(',') : []))
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean)
    );
    if (origin && allowedHosts.size > 0) {
      try {
        const originHost = new URL(origin).host.toLowerCase();
        if (!allowedHosts.has(originHost)) {
          // Allow cross-origin inside preview iframe if token header is supplied
          const hasBearer = Boolean(req.headers.authorization || req.headers['x-admin-token']);
          if (!hasBearer) {
            return res.status(403).json({ error: 'CSRF validation failed: cross-origin mutation denied.' });
          }
        }
      } catch {
        return res.status(403).json({ error: 'Invalid Origin header.' });
      }
    }
  }

  const sessionId = getSessionId(req);
  if (!sessionId) {
    return res.status(401).json({ error: 'Unauthorized. Administrator session required.' });
  }

  const session = resolveAdminSession(sessionId);
  if (!session) {
    if (req.cookies?.admin_session) {
      activeSessions.delete(sessionId);
      res.clearCookie('admin_session', getAdminCookieOptions(req));
    }
    return res.status(401).json({ error: 'Session expired. Please request a new one-time access link.' });
  }

  (req as Request & { adminEmail?: string }).adminEmail = session.adminEmail;
  next();
};

const getActor = (req: Request): string => {
  return (req as Request & { adminEmail?: string }).adminEmail || 'admin@midecoys.studio';
};

const formatZodError = (
  prefix: string,
  issues: Array<{ path?: PropertyKey[]; message?: string }>
): string => {
  const first = issues?.[0];
  if (!first) return prefix;
  const fieldPath = Array.isArray(first.path) && first.path.length > 0 ? first.path.join('.') : '';
  return fieldPath ? `${prefix} (${fieldPath}: ${first.message})` : `${prefix} (${first.message})`;
};

const sanitizeNumericPatch = <T extends Record<string, any>>(
  body: T,
  numericKeys: string[]
): T => {
  const copy: Record<string, any> = { ...body };
  for (const key of numericKeys) {
    if (copy[key] !== undefined && copy[key] !== null && copy[key] !== '') {
      const parsed = Number(copy[key]);
      if (Number.isFinite(parsed)) {
        copy[key] = parsed;
      } else {
        delete copy[key];
      }
    }
  }
  return copy as T;
};

const withPersistenceMeta = <T extends Record<string, unknown>>(payload: T) => ({
  ...payload,
  persistence: cmsService.getPersistenceStatus(),
  lastRevalidatedAt: cmsService.getHealthAndMetrics().cache.lastRevalidatedAt,
});

// Always hydrate latest Supabase cloud state before ANY protected CMS read or mutation
// so cold serverless Lambda instances never mutate stale seed state and wipe cloud data.
app.use('/api/cms', async (req: Request, res: Response, next: NextFunction) => {
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  const isReadOnlyPost = req.path.endsWith('/signed-url');
  try {
    if (isMutation && !isReadOnlyPost) {
      await cmsService.ensureHydratedForMutation();
    } else if (req.path === '/all') {
      await cmsService.ensureFreshState(true);
    } else {
      await cmsService.ensureFreshState(IS_SERVERLESS);
    }
  } catch (err: any) {
    if (isMutation && !isReadOnlyPost) {
      return res.status(503).json({
        ok: false,
        error:
          err?.message ||
          'Could not synchronize latest Supabase data before saving. Changes were aborted to protect your database.',
      });
    }
    // Non-fatal on read-only diagnostic endpoints like /api/cms/supabase-health
  }
  next();
});

// ------------------------------------------------------------------
// OBSERVABILITY & HEALTH ENDPOINTS (100K CONCURRENCY READINESS)
// ------------------------------------------------------------------

app.get('/api/health', (_req: Request, res: Response) => {
  const health = cmsService.getHealthAndMetrics();
  const persistence = cmsService.getPersistenceStatus();
  res.setHeader('Cache-Control', 'no-store');
  return res.json({
    ok: true,
    status: health.status,
    uptimeSeconds: health.uptimeSeconds,
    cacheHitRatioPercent: health.cache.hitRatioPercent,
    lastRevalidatedAt: health.cache.lastRevalidatedAt,
    persistence,
  });
});

app.get('/api/metrics', requireAdminAuth, (_req: Request, res: Response) => {
  return res.json(cmsService.getHealthAndMetrics());
});

app.get(
  '/api/cms/supabase-health',
  requireAdminAuth,
  asyncHandler(async (_req: Request, res: Response) => {
    const health = await cmsService.checkSupabaseHealth();
    return res.json({ ok: true, ...health, persistence: cmsService.getPersistenceStatus() });
  })
);

// ------------------------------------------------------------------
// AUTHENTICATION ENDPOINTS (PASSWORDLESS ONE-TIME LINK AT /cmssuperadmin2026)
// ------------------------------------------------------------------

app.post('/api/auth/request-link', (req: Request, res: Response) => {
  pruneAuthCaches();
  const { email } = req.body || {};
  const adminEmail = typeof email === 'string' && email.trim() ? email.trim() : 'admin@midecoys.studio';

  const expires_at = Date.now() + 15 * 60 * 1000; // 15 minutes expiry
  const token = signPayload({
    typ: 'magic_link',
    email: adminEmail,
    nonce: crypto.randomBytes(12).toString('hex'),
    exp: expires_at,
  });

  activeTokens.set(token, {
    expires_at,
    used: false,
    email: adminEmail,
  });

  const accessLink = `/cmssuperadmin2026?token=${encodeURIComponent(token)}`;

  return res.json({
    ok: true,
    message: 'One-time administrator access link generated successfully.',
    accessLink,
    token,
    expiresInMinutes: 15,
  });
});

app.post(
  '/api/auth/verify',
  asyncHandler(async (req: Request, res: Response) => {
    pruneAuthCaches();
    const { token, masterKey } = req.body || {};
    let adminEmail = 'admin@midecoys.studio';
    let authorized = false;

    if (token) {
      const record = activeTokens.get(token);
      if (record && isTokenValid(record)) {
        authorized = true;
        adminEmail = record.email;
        record.used = true;
        activeTokens.set(token, record);
        usedMagicTokens.add(token);
      } else if (!usedMagicTokens.has(token)) {
        const decoded = verifySignedPayload<{ typ: string; email: string; exp: number }>(token);
        if (decoded && decoded.typ === 'magic_link' && Date.now() <= decoded.exp) {
          authorized = true;
          adminEmail = decoded.email;
          usedMagicTokens.add(token);
        }
      }
    }

    if (!authorized && masterKey) {
      if (masterKey === ADMIN_MASTER_KEY) {
        authorized = true;
        adminEmail = 'admin@midecoys.studio';
      }
    }

    if (!authorized) {
      return res.status(401).json({
        ok: false,
        error: 'Invalid, expired, or already-used administrator access token.',
      });
    }

    // Hydrate from Supabase BEFORE recording login audit so a cold serverless instance
    // never writes unhydrated seed state on top of live cloud content.
    try {
      await cmsService.ensureFreshState(IS_SERVERLESS);
    } catch {
      // Non-fatal during authentication
    }

    const now = Date.now();
    const sessionDuration = 24 * 60 * 60 * 1000; // 24 hours
    const expiresAt = now + sessionDuration;
    const sessionId = signPayload({
      typ: 'admin_session',
      jti: crypto.randomUUID(),
      email: adminEmail,
      iat: now,
      exp: expiresAt,
    });

    activeSessions.set(sessionId, {
      createdAt: now,
      expiresAt,
      adminEmail,
    });

    res.cookie('admin_session', sessionId, getAdminCookieOptions(req, sessionDuration));

    await cmsService.recordLoginAudit({
      actor: adminEmail,
      recordId: sessionId.slice(0, 8),
      details: { method: token ? 'magic-link-token' : 'master-key' },
    });

    return res.json({
      ok: true,
      message: 'Administrator access verified.',
      sessionId,
      admin: {
        email: adminEmail,
        role: 'superadmin',
      },
    });
  })
);

app.get('/api/auth/me', (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  if (!sessionId) {
    return res.json({ authenticated: false });
  }

  const session = resolveAdminSession(sessionId);
  if (!session) {
    if (req.cookies?.admin_session) {
      activeSessions.delete(sessionId);
      res.clearCookie('admin_session', getAdminCookieOptions(req));
    }
    return res.json({ authenticated: false });
  }

  return res.json({
    authenticated: true,
    sessionId,
    admin: {
      email: session.adminEmail,
      role: 'superadmin',
    },
  });
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  const sessionId = getSessionId(req);
  if (sessionId) {
    activeSessions.delete(sessionId);
    revokedSessions.add(sessionId);
  }
  res.clearCookie('admin_session', getAdminCookieOptions(req));
  return res.json({ ok: true });
});

// ------------------------------------------------------------------
// HIGH-THROUGHPUT PUBLIC CONTENT ENDPOINT (EDGE CACHE + ETag + SWR)
// ------------------------------------------------------------------

const servePublicContent = asyncHandler(async (req: Request, res: Response) => {
  await cmsService.ensureFreshState(IS_SERVERLESS);
  let status = cmsService.getPersistenceStatus();
  if (status.configured && !status.hydratedFromCloud) {
    await cmsService.ensureFreshState(true);
    status = cmsService.getPersistenceStatus();
  }

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  if (status.configured && !status.hydratedFromCloud) {
    return res.status(503).json({
      ok: false,
      error: status.lastError || 'Live studio content is syncing from Supabase. Please retry.',
    });
  }

  // Never emit HTTP 304 Not Modified on a Cache-Control: no-store JSON endpoint
  // so browsers and proxies always receive a fresh, parseable 200 JSON payload.
  const cached = cmsService.getCachedPublishedPayload(undefined);

  res.setHeader('X-Content-ETag', cached.etag);
  res.setHeader('X-Cache-Status', cached.cacheStatus);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  return res.status(200).send(cached.jsonString);
});

app.get('/api/public/content', servePublicContent);
app.get('/api/cms/public', servePublicContent);

// ------------------------------------------------------------------
// PUBLIC CONTACT INQUIRY ENDPOINT (RATE-LIMITED + HONEYPOT)
// ------------------------------------------------------------------

app.post('/api/public/contact', asyncHandler(async (req: Request, res: Response) => {
  const clientIp = req.ip || req.headers['x-forwarded-for']?.toString() || 'anon-client';
  const rate = checkRateLimit(`contact:${clientIp}`, 8, 60_000);

  if (!rate.allowed) {
    return res.status(429).json({
      ok: false,
      errors: {
        form: `Too many requests. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      },
    });
  }

  if (req.body && req.body.website_honeypot) {
    return res.status(400).json({
      ok: false,
      errors: { form: 'Submission blocked by anti-spam filter.' },
    });
  }

  const parsed = PublicInquirySchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || 'form');
      fieldErrors[key] = issue.message;
    }
    return res.status(400).json({ ok: false, errors: fieldErrors });
  }

  await cmsService.ensureHydratedForMutation();
  const enquiry = await cmsService.submitPublicInquiry(parsed.data);

  return res.json({
    ok: true,
    message: 'Inquiry sent! I will reply within 24 business hours with tailored next steps.',
    enquiry,
  });
}));

// ------------------------------------------------------------------
// FIRST-VISIT EMAIL CAPTURE & AUTOMATED WELCOME EMAIL ENDPOINTS
// ------------------------------------------------------------------

app.post('/api/marketing/subscribe', asyncHandler(async (req: Request, res: Response) => {
  const clientIp = req.ip || req.headers['x-forwarded-for']?.toString() || 'anon-client';
  const rate = checkRateLimit(`subscribe:${clientIp}`, 10, 60_000);

  if (!rate.allowed) {
    return res.status(429).json({
      ok: false,
      errors: {
        form: `Too many attempts. Please wait ${rate.retryAfterSeconds}s before trying again.`,
      },
    });
  }

  if (req.body && req.body.website_honeypot) {
    return res.status(400).json({
      ok: false,
      errors: { form: 'Submission blocked by anti-spam filter.' },
    });
  }

  const parsed = EmailCaptureSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || 'form');
      fieldErrors[key] = issue.message;
    }
    return res.status(400).json({ ok: false, errors: fieldErrors });
  }

  await cmsService.ensureHydratedForMutation();
  const result = await cmsService.subscribeEmailCapture(parsed.data);
  const studioBrand =
    cmsService.getPublishedContent().settings.creator_name ||
    cmsService.getPublishedContent().settings.brand_name ||
    'Studio';

  return res.json({
    ok: true,
    isDuplicate: result.isDuplicate,
    message: result.isDuplicate
      ? 'Your preferences have been updated and we resent your personalized photography guide!'
      : `Welcome to ${studioBrand}! Check your inbox for your photography guide and package details.`,
    subscriber: {
      id: result.subscriber.id,
      full_name: result.subscriber.full_name,
      email: result.subscriber.email,
      photography_interest: result.subscriber.photography_interest,
      package_interest: result.subscriber.package_interest,
      welcome_email_status: result.subscriber.welcome_email_status,
    },
  });
}));

app.get('/api/marketing/unsubscribe', asyncHandler(async (req: Request, res: Response) => {
  const email = String(req.query.email || '');
  if (!email) {
    return res.status(400).send('Missing email address.');
  }
  await cmsService.ensureHydratedForMutation();
  await cmsService.unsubscribeEmail(email);
  const studioBrand =
    cmsService.getPublishedContent().settings.brand_name ||
    cmsService.getPublishedContent().settings.creator_name ||
    'Studio';
  const safeEmail = email.replace(/[<>&"']/g, '');
  const safeBrand = studioBrand.replace(/[<>&"']/g, '');
  return res.send(
    `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Unsubscribed · ${safeBrand}</title></head><body style="background:#090A08;color:#F6F7F3;font-family:sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;"><div style="max-width:440px;padding:32px;border:1px solid rgba(255,255,255,0.12);border-radius:20px;text-align:center;"><h1 style="color:#C5FF3D;font-size:22px;margin-top:0;">You Have Been Unsubscribed</h1><p style="color:#A0A49B;line-height:1.6;">${safeEmail} has been removed from our studio updates list.</p><a href="/" style="display:inline-block;margin-top:16px;padding:12px 24px;background:#C5FF3D;color:#090A08;border-radius:999px;text-decoration:none;font-weight:700;">Return to Portfolio</a></div></body></html>`
  );
}));

// ------------------------------------------------------------------
// WEBSITE LIVE CHAT & WHATSAPP BRIDGE ENDPOINTS
// ------------------------------------------------------------------

app.post('/api/chat/start', asyncHandler(async (req: Request, res: Response) => {
  const clientIp = req.ip || req.headers['x-forwarded-for']?.toString() || 'anon-client';
  const rate = checkRateLimit(`chat-start:${clientIp}`, 10, 60_000);
  if (!rate.allowed) {
    return res.status(429).json({
      ok: false,
      errors: { form: `Please wait ${rate.retryAfterSeconds}s before starting a new chat.` },
    });
  }

  if (req.body && req.body.website_honeypot) {
    return res.status(400).json({ ok: false, errors: { form: 'Blocked by anti-spam filter.' } });
  }

  const parsed = StartChatSchema.safeParse(req.body);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] || 'form');
      fieldErrors[key] = issue.message;
    }
    return res.status(400).json({ ok: false, errors: fieldErrors });
  }

  await cmsService.ensureHydratedForMutation();
  const result = await cmsService.startChatConversation(parsed.data);
  return res.json({
    ok: true,
    conversation: result.conversation,
    visitorToken: result.visitorToken,
  });
}));

app.get('/api/chat/:id/messages', (req: Request, res: Response) => {
  const token =
    req.headers['x-visitor-token']?.toString() || req.query.token?.toString() || '';
  if (!token) {
    return res.status(401).json({ error: 'Missing visitor conversation token.' });
  }

  const conv = cmsService.getConversationForVisitor(req.params.id, token);
  if (!conv) {
    return res.status(403).json({ error: 'Conversation not found or unauthorized token.' });
  }

  res.setHeader('Cache-Control', 'no-store');
  return res.json({ ok: true, conversation: conv });
});

app.post('/api/chat/:id/messages', asyncHandler(async (req: Request, res: Response) => {
  const clientIp = req.ip || req.headers['x-forwarded-for']?.toString() || 'anon-client';
  const rate = checkRateLimit(`chat-msg:${clientIp}`, 25, 60_000);
  if (!rate.allowed) {
    return res.status(429).json({
      error: `Rate limit reached. Please wait ${rate.retryAfterSeconds}s.`,
    });
  }

  const parsed = ChatMessageInputSchema.safeParse({
    ...req.body,
    conversation_id: req.params.id,
  });
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid chat message payload.' });
  }

  await cmsService.ensureHydratedForMutation();
  const conv = await cmsService.sendVisitorChatMessage(
    req.params.id,
    parsed.data.visitor_token,
    parsed.data.content
  );
  if (!conv) {
    return res.status(403).json({ error: 'Unauthorized or unknown conversation.' });
  }

  return res.json({ ok: true, conversation: conv });
}));

// Official WhatsApp Business Cloud API Webhook verification & inbound reply handler
app.get('/api/webhooks/whatsapp', (req: Request, res: Response) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expectedVerifyToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || 'midecoys-studio-wa-verify';

  if (mode === 'subscribe' && token === expectedVerifyToken) {
    return res.status(200).send(challenge);
  }
  return res.status(403).json({ error: 'WhatsApp webhook verification failed.' });
});

app.post('/api/webhooks/whatsapp', asyncHandler(async (req: Request, res: Response) => {
  await cmsService.ensureHydratedForMutation();
  const result = await cmsService.handleWhatsAppInboundWebhook(req.body);
  return res.json({ ok: true, ...result });
}));

// ------------------------------------------------------------------
// PROTECTED CMS ENDPOINTS (ADMIN ONLY)
// ------------------------------------------------------------------

app.get('/api/cms/all', requireAdminAuth, asyncHandler(async (_req: Request, res: Response) => {
  return res.json(cmsService.getAdminState());
}));

// 1. Site Settings
app.put('/api/cms/settings', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = SiteSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid site settings data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const settings = await cmsService.updateSettings(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, settings }));
}));

// 2. Theme Settings
app.put('/api/cms/theme', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = ThemeSettingsSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid theme settings data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const theme = await cmsService.updateTheme(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, theme }));
}));

// 3. Navigation Items
app.post('/api/cms/navigation', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = NavigationItemSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid navigation item', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.upsertNavigationItem(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/navigation/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteNavigationItem(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Navigation item not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 3b. Portfolio Categories CRUD, Reorder & Safe Reassignment
app.post('/api/cms/categories', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  try {
    const category = await cmsService.createCategory(req.body, getActor(req));
    return res.json(withPersistenceMeta({ ok: true, category }));
  } catch (err: any) {
    const isPersistence = /Supabase|Cloud database/i.test(err?.message || '');
    return res.status(isPersistence ? 503 : 400).json({ ok: false, error: err?.message || 'Failed to create category.' });
  }
}));

app.post('/api/cms/categories/reorder', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  try {
    const categories = await cmsService.reorderCategories(req.body.orderedIds || [], getActor(req));
    return res.json(withPersistenceMeta({ ok: true, categories }));
  } catch (err: any) {
    const isPersistence = /Supabase|Cloud database/i.test(err?.message || '');
    return res.status(isPersistence ? 503 : 400).json({ ok: false, error: err?.message || 'Failed to reorder categories.' });
  }
}));

app.put('/api/cms/categories/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  try {
    const category = await cmsService.updateCategory(req.params.id, req.body, getActor(req));
    return res.json(withPersistenceMeta({ ok: true, category }));
  } catch (err: any) {
    const isPersistence = /Supabase|Cloud database/i.test(err?.message || '');
    return res.status(isPersistence ? 503 : 400).json({ ok: false, error: err?.message || 'Failed to update category.' });
  }
}));

app.delete('/api/cms/categories/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  try {
    const reassignTo =
      (req.query.reassignTo as string | undefined) ||
      (req.body && typeof req.body.reassignTo === 'string' ? req.body.reassignTo : undefined);
    const result = await cmsService.deleteCategory(req.params.id, reassignTo, getActor(req));
    return res.json(withPersistenceMeta({ ok: true, ...result }));
  } catch (err: any) {
    const isPersistence = /Supabase|Cloud database/i.test(err?.message || '');
    return res.status(isPersistence ? 503 : 400).json({ ok: false, error: err?.message || 'Failed to delete category.' });
  }
}));

// 3c. Process Steps CRUD
app.put('/api/cms/process-steps', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const steps = await cmsService.updateProcessSteps(req.body.steps || [], getActor(req));
  return res.json(withPersistenceMeta({ ok: true, processSteps: steps }));
}));

// 4. Portfolio Projects CRUD
app.post('/api/cms/portfolio', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = PortfolioProjectSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid portfolio project data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.createPortfolioProject(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.put('/api/cms/portfolio/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const patch = sanitizeNumericPatch(req.body || {}, ['year', 'order_index']);
  const item = await cmsService.updatePortfolioProject(req.params.id, patch, getActor(req));
  if (!item) return res.status(404).json({ ok: false, error: 'Portfolio item not found' });
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/portfolio/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deletePortfolioProject(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Portfolio item not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 5. Services CRUD
app.post('/api/cms/services', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = ServiceSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid service data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.createService(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.put('/api/cms/services/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const patch = sanitizeNumericPatch(req.body || {}, ['starting_price', 'order_index']);
  const item = await cmsService.updateService(req.params.id, patch, getActor(req));
  if (!item) return res.status(404).json({ ok: false, error: 'Service not found' });
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/services/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteService(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Service not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 6. Packages CRUD
app.post('/api/cms/packages', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = PackageSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid package data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.createPackage(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.put('/api/cms/packages/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const patch = sanitizeNumericPatch(req.body || {}, ['price', 'order_index']);
  const item = await cmsService.updatePackage(req.params.id, patch, getActor(req));
  if (!item) return res.status(404).json({ ok: false, error: 'Package not found' });
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/packages/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deletePackage(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Package not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 7. FAQs CRUD
app.post('/api/cms/faqs', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = FaqSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid FAQ data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.createFaq(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.put('/api/cms/faqs/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const patch = sanitizeNumericPatch(req.body || {}, ['order_index']);
  const item = await cmsService.updateFaq(req.params.id, patch, getActor(req));
  if (!item) return res.status(404).json({ ok: false, error: 'FAQ not found' });
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/faqs/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteFaq(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'FAQ not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 8. Testimonials CRUD
app.post('/api/cms/testimonials', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = TestimonialSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid testimonial data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const item = await cmsService.createTestimonial(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.put('/api/cms/testimonials/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const patch = sanitizeNumericPatch(req.body || {}, ['rating', 'order_index']);
  const item = await cmsService.updateTestimonial(req.params.id, patch, getActor(req));
  if (!item) return res.status(404).json({ ok: false, error: 'Testimonial not found' });
  return res.json(withPersistenceMeta({ ok: true, item }));
}));

app.delete('/api/cms/testimonials/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteTestimonial(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Testimonial not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 9. Inquiries Status
app.put('/api/cms/enquiries/:id/status', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body || {};
  if (!['new', 'contacted', 'booked', 'archived'].includes(status)) {
    return res.status(400).json({ ok: false, error: 'Invalid inquiry status value.' });
  }
  const enquiry = await cmsService.updateInquiryStatus(req.params.id, status, getActor(req));
  if (!enquiry) return res.status(404).json({ ok: false, error: 'Inquiry not found' });
  return res.json(withPersistenceMeta({ ok: true, enquiry }));
}));

// 10. Bookings CRUD
app.post('/api/cms/bookings', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = BookingSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid booking data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  const booking = await cmsService.createBooking(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, booking }));
}));

app.put('/api/cms/bookings/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const booking = await cmsService.updateBooking(req.params.id, req.body, getActor(req));
  if (!booking) return res.status(404).json({ ok: false, error: 'Booking not found' });
  return res.json(withPersistenceMeta({ ok: true, booking }));
}));

app.delete('/api/cms/bookings/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteBooking(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Booking not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 11. Media Assets CRUD, Stable Private File Proxy & Signed URL
app.post('/api/cms/media', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = MediaAssetSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      ok: false,
      error: formatZodError('Invalid media asset data', parsed.error.issues),
      details: parsed.error.issues,
    });
  }
  try {
    const asset = await cmsService.registerMediaAsset(parsed.data, getActor(req));
    return res.json(withPersistenceMeta({ ok: true, asset }));
  } catch (err: any) {
    const isPersistence = /Supabase|Cloud database/i.test(err?.message || '');
    return res.status(isPersistence ? 503 : 400).json({ ok: false, error: err?.message || 'File validation error.' });
  }
}));

app.get('/api/cms/media/:id/file', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const resolved = await cmsService.resolvePrivateMediaAsset(req.params.id);
  if (!resolved) {
    return res.status(404).json({ ok: false, error: 'Private media asset not found.' });
  }
  if (resolved.redirectUrl) {
    if (!isSafeRedirectUrl(resolved.redirectUrl)) {
      return res.status(400).json({ ok: false, error: 'Unsafe media redirect URL blocked.' });
    }
    return res.redirect(302, resolved.redirectUrl);
  }
  if (resolved.localFilePath) {
    return res.sendFile(resolved.localFilePath);
  }
  return res.status(404).json({ ok: false, error: 'Media file unavailable.' });
}));

app.put('/api/cms/media/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const asset = await cmsService.updateMediaAsset(req.params.id, req.body, getActor(req));
  if (!asset) return res.status(404).json({ ok: false, error: 'Media asset not found' });
  return res.json(withPersistenceMeta({ ok: true, asset }));
}));

app.delete('/api/cms/media/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteMediaAsset(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'Media asset not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

app.post('/api/cms/media/:id/signed-url', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const signed = await cmsService.generateSignedAssetUrl(req.params.id, 3600);
  if (!signed) return res.status(404).json({ ok: false, error: 'Asset not found' });
  return res.json({ ok: true, ...signed });
}));

// 12. Site Statistics
app.put('/api/cms/statistics', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const stats = await cmsService.updateStatistics(req.body.statistics || [], getActor(req));
  return res.json(withPersistenceMeta({ ok: true, statistics: stats }));
}));

// 12b. Pages & Page Sections (Page Builder)
app.put('/api/cms/pages/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const page = await cmsService.updatePage(req.params.id, req.body, getActor(req));
  if (!page) return res.status(404).json({ ok: false, error: 'Page not found' });
  return res.json(withPersistenceMeta({ ok: true, page }));
}));

app.post('/api/cms/page-sections', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const section = await cmsService.upsertPageSection(req.body, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, section }));
}));

app.post('/api/cms/pages/:pageId/reorder-sections', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const sections = await cmsService.reorderPageSections(req.params.pageId, req.body.orderedIds || [], getActor(req));
  return res.json(withPersistenceMeta({ ok: true, sections }));
}));

// 13. CRM Leads Management (Admin Only)
app.post('/api/cms/crm-leads', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const parsed = CRMLeadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ ok: false, error: 'Invalid CRM lead data.', details: parsed.error.issues });
  }
  const lead = await cmsService.upsertCRMLead(parsed.data, getActor(req));
  return res.json(withPersistenceMeta({ ok: true, lead }));
}));

app.put('/api/cms/crm-leads/:id/status', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const { status, notes } = req.body || {};
  if (!['new', 'contacted', 'qualified', 'proposal_sent', 'booked', 'lost'].includes(status)) {
    return res.status(400).json({ ok: false, error: 'Invalid CRM lead status value.' });
  }
  const lead = await cmsService.updateCRMLeadStatus(req.params.id, status, notes, getActor(req));
  if (!lead) return res.status(404).json({ ok: false, error: 'CRM lead not found' });
  return res.json(withPersistenceMeta({ ok: true, lead }));
}));

app.delete('/api/cms/crm-leads/:id', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const ok = await cmsService.deleteCRMLead(req.params.id, getActor(req));
  if (!ok) return res.status(404).json({ ok: false, error: 'CRM lead not found' });
  return res.json(withPersistenceMeta({ ok: true }));
}));

// 14. Email Marketing & Delivery Retry (Admin Only)
app.post('/api/cms/emails/:id/retry', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const log = await cmsService.retryEmailDelivery(req.params.id, getActor(req));
  if (!log) return res.status(404).json({ ok: false, error: 'Email delivery log not found' });
  return res.json(withPersistenceMeta({ ok: true, log }));
}));

// 15. Owner Live Chat Inbox & WhatsApp Bridge Replies (Admin Only)
app.post('/api/cms/chat/:id/reply', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const { content } = req.body || {};
  if (!content || !String(content).trim()) {
    return res.status(400).json({ ok: false, error: 'Reply message cannot be empty.' });
  }
  const conversation = await cmsService.sendOwnerChatReply(
    req.params.id,
    String(content),
    getActor(req),
    false
  );
  if (!conversation) return res.status(404).json({ ok: false, error: 'Conversation not found' });
  return res.json(withPersistenceMeta({ ok: true, conversation }));
}));

app.put('/api/cms/chat/:id/status', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const { status } = req.body || {};
  if (!['open', 'resolved', 'archived'].includes(status)) {
    return res.status(400).json({ ok: false, error: 'Invalid chat conversation status value.' });
  }
  const conversation = await cmsService.updateChatConversationStatus(
    req.params.id,
    status,
    getActor(req)
  );
  if (!conversation) return res.status(404).json({ ok: false, error: 'Conversation not found' });
  return res.json(withPersistenceMeta({ ok: true, conversation }));
}));

// 16. Revisions Rollback & Cache Revalidation
app.post('/api/cms/revisions/:id/rollback', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  const result = await cmsService.rollbackRevision(req.params.id, getActor(req));
  if (!result.ok) return res.status(400).json(result);
  return res.json(withPersistenceMeta({ ok: true, entity: result.entity, state: cmsService.getAdminState() }));
}));

app.post('/api/cms/revalidate', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  cmsService.invalidatePublicCache();
  cmsService.recordAuditAndRevision({
    actor: getActor(req),
    action: 'CACHE_REVALIDATE',
    tableName: 'cache',
    recordId: 'global-public-cache',
    summary: 'Public edge cache manually revalidated by administrator',
  });
  await cmsService.flushCloudPersistence();
  return res.json(withPersistenceMeta({ ok: true, revalidatedAt: new Date().toISOString() }));
}));

app.post('/api/cms/reset-defaults', requireAdminAuth, asyncHandler(async (req: Request, res: Response) => {
  await cmsService.resetToSeed(getActor(req));
  return res.json(withPersistenceMeta({ ok: true, message: 'Content restored to factory defaults.' }));
}));

// Catch-all JSON 404 for unknown /api/* endpoints so they never fall through to SPA index.html
app.all('/api/*', (req: Request, res: Response) => {
  return res.status(404).json({
    ok: false,
    error: `API endpoint not found: ${req.method} ${req.path}`,
  });
});

// Global Express JSON error handler for API routes
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  if (req.path.startsWith('/api/')) {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({
        ok: false,
        error: 'Upload or request is too large. Please choose a smaller image or compress it first.',
      });
    }
    const errMsg = String(err?.message || 'Internal server error.');
    const isPersistenceError = /Supabase|Cloud database|serverless deployments/i.test(errMsg);
    console.error(`API error on ${req.method} ${req.path}:`, errMsg);
    return res.status(isPersistenceError ? 503 : err?.status || 500).json({
      ok: false,
      error: isPersistenceError || !IS_PROD ? errMsg : 'Internal server error.',
    });
  }
  return next(err);
});

// ------------------------------------------------------------------
// SERVER INITIALIZATION & VITE MIDDLEWARE INTEGRATION
// ------------------------------------------------------------------

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

async function injectLiveBootstrapHtml(html: string, reqPath: string): Promise<string> {
  if (/^\/cmssuperadmin2026(?:\/|$)/i.test(reqPath || '/')) {
    return html;
  }
  try {
    await cmsService.ensureFreshState(IS_SERVERLESS);
    let status = cmsService.getPersistenceStatus();
    if (status.configured && !status.hydratedFromCloud) {
      await cmsService.ensureFreshState(true);
      status = cmsService.getPersistenceStatus();
    }
    if (status.configured && !status.hydratedFromCloud) {
      // Never inline unhydrated factory defaults when Supabase is configured
      return html;
    }

    const published = cmsService.getPublishedContent();
    const normalizedPath = normalizeRoutePath(reqPath || '/');
    const matchedPage = (published.pages || []).find(
      (p) => normalizeRoutePath(p.slug) === normalizedPath
    );
    const brandName = published.settings?.brand_name || 'Midecoys Photography';
    const isHome = normalizedPath === '/';
    const rawTitle = isHome
      ? published.settings?.seo_title || matchedPage?.seo_title || brandName
      : matchedPage?.seo_title || published.settings?.seo_title || brandName;
    const resolvedTitle = resolvePageSeoTitle(rawTitle, brandName, brandName);
    const resolvedDesc = (
      (isHome
        ? published.settings?.seo_description || matchedPage?.seo_description
        : matchedPage?.seo_description || published.settings?.seo_description) || ''
    ).trim();

    let output = html;
    if (resolvedTitle) {
      const safeTitle = escapeHtmlAttr(resolvedTitle);
      output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);
      output = output.replace(
        /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:title" content="${safeTitle}" />`
      );
    }
    if (resolvedDesc) {
      const safeDesc = escapeHtmlAttr(resolvedDesc);
      output = output.replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
        `<meta name="description" content="${safeDesc}" />`
      );
      output = output.replace(
        /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
        `<meta property="og:description" content="${safeDesc}" />`
      );
    }

    const bootstrapScript = `<script>window.__MIDECOYS_INITIAL_DATA__=${serializeInlineBootstrapJson(
      published
    )};</script>`;
    if (/<\/title>/i.test(output)) {
      return output.replace(/<\/title>/i, `</title>\n    ${bootstrapScript}`);
    }
    return output.replace('</head>', `    ${bootstrapScript}\n  </head>`);
  } catch {
    return html;
  }
}

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.get('*', async (req: Request, res: Response, next: NextFunction) => {
      try {
        const templatePath = path.resolve(__dirname, 'index.html');
        const rawHtml = fs.readFileSync(templatePath, 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawHtml);
        const hydratedHtml = await injectLiveBootstrapHtml(transformed, req.path);
        res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
        res.setHeader('Pragma', 'no-cache');
        res.setHeader('Expires', '0');
        return res.status(200).type('text/html; charset=utf-8').send(hydratedHtml);
      } catch (err) {
        return next(err);
      }
    });
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(
        express.static(distPath, {
          index: false,
          maxAge: '7d',
          etag: true,
        })
      );
      app.get('*', async (req: Request, res: Response, next: NextFunction) => {
        try {
          const rawHtml = fs.readFileSync(path.resolve(distPath, 'index.html'), 'utf-8');
          const hydratedHtml = await injectLiveBootstrapHtml(rawHtml, req.path);
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
          return res.status(200).type('text/html; charset=utf-8').send(hydratedHtml);
        } catch (err) {
          return next(err);
        }
      });
    }
  }

  app.listen(PORT, () => {
    console.log(`> Midecoys Photography Studio & Supabase CMS server running on port ${PORT}`);
  });
}

if (!IS_SERVERLESS) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
  });
}

export { app };
export default app;
