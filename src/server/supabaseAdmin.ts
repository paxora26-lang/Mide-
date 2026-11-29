import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * SERVER-ONLY SUPABASE ADMIN CLIENT
 * Uses SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SERVICE_ROLE exclusively on the Node/Express server.
 * NEVER import this module in client-side React components.
 */

export function sanitizeEnvValue(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let val = raw.replace(/[\r\n]+/g, '').trim();
  // Strip accidental surrounding double or single quotes pasted from .env files
  if (
    (val.startsWith('"') && val.endsWith('"') && val.length >= 2) ||
    (val.startsWith("'") && val.endsWith("'") && val.length >= 2)
  ) {
    val = val.slice(1, -1).trim();
  }
  return val;
}

const getServerEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return sanitizeEnvValue(process.env[key]);
  }
  return '';
};

const URL_ENV_KEYS = [
  'SUPABASE_URL',
  'SUPABASE_PROJECT_URL',
  'SUPABASE_DATABASE_URL',
  'VITE_SUPABASE_URL',
  'NEXT_PUBLIC_SUPABASE_URL',
  'PUBLIC_SUPABASE_URL',
  'NETLIFY_SUPABASE_URL',
] as const;

const SERVICE_KEY_ENV_KEYS = [
  'SUPABASE_SERVICE_ROLE_KEY',
  'SUPABASE_SERVICE_ROLE',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_KEY',
  'SUPABASE_ADMIN_KEY',
  'SUPABASE_PRIVATE_KEY',
  'VITE_SUPABASE_SERVICE_ROLE_KEY',
] as const;

const ANON_KEY_ENV_KEYS = [
  'SUPABASE_ANON_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'NEXT_PUBLIC_SUPABASE_ANON_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
] as const;

export interface SupabaseDiagnostics {
  configured: boolean;
  mode: 'supabase-live' | 'server-persistent-store';
  urlConfigured: boolean;
  anonKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  hasUrl: boolean;
  hasAnonKey: boolean;
  hasServiceRoleKey: boolean;
  publicBucket: string;
  privateBucket: string;
  missingVariables: string[];
  detectedEnvKeys: string[];
  urlIssue: string | null;
}

function normalizeHttpUrl(raw: string): string {
  if (!raw) return '';
  // Skip Postgres connection URIs (e.g., postgres:// or postgresql://) if placed in SUPABASE_DATABASE_URL
  if (/^postgres(ql)?:\/\//i.test(raw)) return '';
  if (/^https?:\/\//i.test(raw)) return raw;
  // Auto-prefix bare Supabase hostnames (e.g., xyz.supabase.co)
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(raw) && !raw.includes(' ')) {
    return `https://${raw}`;
  }
  return raw;
}

export function resolveSupabaseCredentials() {
  let url = '';
  for (const key of URL_ENV_KEYS) {
    const candidate = normalizeHttpUrl(getServerEnv(key));
    if (candidate) {
      url = candidate;
      break;
    }
  }

  let anonKey = '';
  for (const key of ANON_KEY_ENV_KEYS) {
    const candidate = getServerEnv(key);
    if (candidate) {
      anonKey = candidate;
      break;
    }
  }

  // Prefer JWT service_role key (starts with eyJ) or Supabase secret key (sb_secret_) if multiple are set
  const rawServiceCandidates = SERVICE_KEY_ENV_KEYS.map((k) => getServerEnv(k)).filter(Boolean);
  const serviceKey =
    rawServiceCandidates.find((v) => v.startsWith('eyJ')) ||
    rawServiceCandidates.find((v) => v.startsWith('sb_secret_')) ||
    rawServiceCandidates[0] ||
    '';

  const detectedEnvKeys = [
    ...URL_ENV_KEYS,
    ...SERVICE_KEY_ENV_KEYS,
    ...ANON_KEY_ENV_KEYS,
  ].filter((key) => Boolean(getServerEnv(key)));

  return { url, anonKey, serviceKey, detectedEnvKeys };
}

export function getSupabaseDiagnostics(): SupabaseDiagnostics {
  const { url, anonKey, serviceKey, detectedEnvKeys } = resolveSupabaseCredentials();

  const isPlaceholder = (val: string) =>
    !val ||
    val.includes('your-project-ref') ||
    val.includes('your-public-anon-key') ||
    val.includes('your-secret-service-role-key');

  let urlIssue: string | null = null;
  const parsedUrlValid = (() => {
    if (!url || isPlaceholder(url)) {
      const rawDbUrl = getServerEnv('SUPABASE_DATABASE_URL');
      if (rawDbUrl && /^postgres(ql)?:\/\//i.test(rawDbUrl)) {
        urlIssue =
          'SUPABASE_DATABASE_URL looks like a Postgres URI; set SUPABASE_URL to your https://<ref>.supabase.co Project URL.';
      }
      return false;
    }
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return true;
      }
      urlIssue = 'SUPABASE_URL must start with https://';
      return false;
    } catch {
      urlIssue = 'SUPABASE_URL is not a valid URL format (expected https://<ref>.supabase.co).';
      return false;
    }
  })();

  const hasUrl = parsedUrlValid;
  const hasAnonKey = !isPlaceholder(anonKey);
  const hasServiceRoleKey = !isPlaceholder(serviceKey);

  const missingVariables: string[] = [];
  if (!hasUrl) missingVariables.push('SUPABASE_URL');
  if (!hasServiceRoleKey) missingVariables.push('SUPABASE_SERVICE_ROLE_KEY');
  if (!hasAnonKey) missingVariables.push('SUPABASE_ANON_KEY');

  const configured = hasUrl && hasServiceRoleKey;

  return {
    configured,
    mode: configured ? 'supabase-live' : 'server-persistent-store',
    urlConfigured: hasUrl,
    anonKeyConfigured: hasAnonKey,
    serviceRoleConfigured: hasServiceRoleKey,
    hasUrl,
    hasAnonKey,
    hasServiceRoleKey,
    publicBucket: getServerEnv('SUPABASE_PUBLIC_BUCKET') || 'portfolio-public',
    privateBucket: getServerEnv('SUPABASE_PRIVATE_BUCKET') || 'studio-private',
    missingVariables,
    detectedEnvKeys,
    urlIssue,
  };
}

const SUPABASE_REST_TIMEOUT_MS = 8_000;
const SUPABASE_STORAGE_TIMEOUT_MS = 20_000;
const SUPABASE_COOLDOWN_MS = 5_000;
let supabaseBackoffUntil = 0;

export function resetSupabaseCircuitBreaker(): void {
  supabaseBackoffUntil = 0;
}

const timedSupabaseFetch: typeof fetch = async (input, init) => {
  if (Date.now() < supabaseBackoffUntil) {
    throw new Error('Supabase origin temporarily unavailable (cooldown active)');
  }

  const requestUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
      ? input.toString()
      : input.url;
  const isStorageRequest = requestUrl.includes('/storage/v1/');
  const timeoutMs = isStorageRequest ? SUPABASE_STORAGE_TIMEOUT_MS : SUPABASE_REST_TIMEOUT_MS;

  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeout);
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }

  try {
    const response = await fetch(input, { ...init, signal: controller.signal });
    if (response.status >= 520 && response.status <= 526) {
      supabaseBackoffUntil = Date.now() + SUPABASE_COOLDOWN_MS;
    } else {
      supabaseBackoffUntil = 0;
    }
    return response;
  } catch (err) {
    // Only engage brief cooldown on real connectivity errors (not slow large storage uploads)
    if (!isStorageRequest || !timedOut) {
      supabaseBackoffUntil = Date.now() + SUPABASE_COOLDOWN_MS;
    }
    throw err;
  } finally {
    clearTimeout(timeout);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
};

let adminClientInstance: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  const diag = getSupabaseDiagnostics();
  if (!diag.configured) {
    return null;
  }

  if (!adminClientInstance) {
    const { url, serviceKey } = resolveSupabaseCredentials();
    adminClientInstance = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
      global: {
        fetch: timedSupabaseFetch,
      },
    });
  }

  return adminClientInstance;
}
