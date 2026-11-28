import { createClient, SupabaseClient } from '@supabase/supabase-js';

/**
 * SERVER-ONLY SUPABASE ADMIN CLIENT
 * Uses SUPABASE_SERVICE_ROLE_KEY / SUPABASE_SERVICE_ROLE exclusively on the Node/Express server.
 * NEVER import this module in client-side React components.
 */

const getServerEnv = (key: string): string => {
  if (typeof process !== 'undefined' && process.env && process.env[key]) {
    return (process.env[key] as string).trim();
  }
  return '';
};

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
}

export function resolveSupabaseCredentials() {
  const url =
    getServerEnv('SUPABASE_URL') ||
    getServerEnv('SUPABASE_PROJECT_URL') ||
    getServerEnv('VITE_SUPABASE_URL');

  const anonKey =
    getServerEnv('SUPABASE_ANON_KEY') ||
    getServerEnv('VITE_SUPABASE_ANON_KEY') ||
    getServerEnv('SUPABASE_PUBLISHABLE_KEY');

  // Prefer JWT service_role key (starts with eyJ) over short secret if both are set
  const rawServiceRoleKey = getServerEnv('SUPABASE_SERVICE_ROLE_KEY');
  const rawServiceRole = getServerEnv('SUPABASE_SERVICE_ROLE');
  const rawSecretKey = getServerEnv('SUPABASE_SECRET_KEY');

  const serviceKey =
    (rawServiceRoleKey.startsWith('eyJ') && rawServiceRoleKey) ||
    (rawServiceRole.startsWith('eyJ') && rawServiceRole) ||
    rawServiceRoleKey ||
    rawServiceRole ||
    rawSecretKey;

  return { url, anonKey, serviceKey };
}

export function getSupabaseDiagnostics(): SupabaseDiagnostics {
  const { url, anonKey, serviceKey } = resolveSupabaseCredentials();

  const isPlaceholder = (val: string) =>
    !val ||
    val.includes('your-project-ref') ||
    val.includes('your-public-anon-key') ||
    val.includes('your-secret-service-role-key');

  const parsedUrlValid = (() => {
    if (!url || isPlaceholder(url)) return false;
    try {
      const parsed = new URL(url);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  })();

  const hasUrl = parsedUrlValid;
  const hasAnonKey = !isPlaceholder(anonKey);
  const hasServiceRoleKey = !isPlaceholder(serviceKey);

  const missingVariables: string[] = [];
  if (!hasUrl) missingVariables.push('SUPABASE_URL');
  if (!hasAnonKey) missingVariables.push('SUPABASE_ANON_KEY');
  if (!hasServiceRoleKey) missingVariables.push('SUPABASE_SERVICE_ROLE_KEY');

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
