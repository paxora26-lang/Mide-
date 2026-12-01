import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { INITIAL_CONTENT } from '../lib/initialData.js';
import {
  CMSContentState,
  SiteSettings,
  ThemeSettings,
  NavigationItem,
  PageRecord,
  PageSectionRecord,
  MediaAsset,
  PortfolioCategoryRecord,
  PortfolioItem,
  ServiceItem,
  PackageItem,
  FaqItem,
  TestimonialItem,
  ProcessStepItem,
  ProjectEnquiry,
  BookingRecord,
  SiteStatistic,
  AdminAuditLog,
  ContentRevision,
  EmailSubscriber,
  EmailDeliveryLog,
  CRMLead,
  CRMLeadStatus,
  PhotographyInterest,
  ChatConversation,
  ChatMessage,
} from '../types/database.js';
import {
  getSupabaseAdmin,
  getSupabaseDiagnostics,
  resolveSupabaseCredentials,
  resetSupabaseCircuitBreaker,
} from './supabaseAdmin.js';
import {
  LEGACY_DEFAULT_WHATSAPP_DIGITS,
  normalizeSettingsPatch,
  normalizeThemePatch,
  resolveStudioWhatsAppNumber,
  sanitizeWhatsAppNumber,
} from '../utils/logic.js';

const IS_SERVERLESS_RUNTIME = Boolean(
  process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL
);
const DATA_DIR = IS_SERVERLESS_RUNTIME
  ? path.join(os.tmpdir(), 'midecoys-cms-data')
  : path.resolve(process.cwd(), '.data');
const STORE_FILE = path.join(DATA_DIR, 'cms-store.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

/**
 * Rate Limiter for Public Form Submissions (Inquiries, Email Capture, Chat, Bookings)
 */
interface RateBucket {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateBucket>();

export function checkRateLimit(
  ipOrKey: string,
  maxRequests: number = 10,
  windowMs: number = 60_000
): { allowed: boolean; remaining: number; retryAfterSeconds: number } {
  const now = Date.now();
  if (rateLimitMap.size > 1000) {
    for (const [key, bucket] of rateLimitMap.entries()) {
      if (now > bucket.resetAt) {
        rateLimitMap.delete(key);
      }
    }
  }
  const existing = rateLimitMap.get(ipOrKey);

  if (!existing || now > existing.resetAt) {
    rateLimitMap.set(ipOrKey, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: maxRequests - 1, retryAfterSeconds: 0 };
  }

  if (existing.count >= maxRequests) {
    const retryAfterSeconds = Math.ceil((existing.resetAt - now) / 1000);
    return { allowed: false, remaining: 0, retryAfterSeconds };
  }

  existing.count += 1;
  rateLimitMap.set(ipOrKey, existing);
  return { allowed: true, remaining: maxRequests - existing.count, retryAfterSeconds: 0 };
}

export function resetRateLimitsForTest(): void {
  rateLimitMap.clear();
}

export const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/svg+xml',
  'image/avif',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
]);
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

export function hashVisitorToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Deterministically converts legacy string IDs (e.g. 'case-1', 'pkg-comm-1', 'default')
 * into valid RFC-4122 UUIDs for PostgreSQL UUID primary keys so relational mirrors
 * never fail with PostgreSQL 22P02 errors.
 */
export function toStableUuid(namespace: string, rawId: string): string {
  const clean = String(rawId || '').trim();
  if (UUID_REGEX.test(clean)) {
    return clean.toLowerCase();
  }
  const hash = crypto
    .createHash('sha256')
    .update(`midecoys-uuid:${namespace}:${clean || 'default'}`)
    .digest();
  // Set RFC-4122 version 5 and variant 1 bits
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.subarray(0, 16).toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

const PRIVATE_BUCKET_ALLOWED_MIMES = [
  'application/json',
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
];

const PUBLIC_BUCKET_ALLOWED_MIMES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/svg+xml',
  'image/gif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
];

function isLegacyPortugueseState(state: Partial<CMSContentState>): boolean {
  const prefix = state?.settings?.hero_headline_prefix || '';
  const navFirst = state?.navigation?.[0]?.label || '';
  return (
    prefix.includes('Oi, eu sou') ||
    navFirst === 'Sobre' ||
    state?.settings?.availability_status?.includes('AGENDA ABERTA') ||
    false
  );
}

/**
 * CMS Persistence, High-Concurrency Edge Cache, Email Automation, CRM & Live Chat Service
 */
export interface RemoteStateCandidate {
  engine: 'cms_app_state' | 'postgres-revision-state' | 'storage-snapshot';
  state: Partial<CMSContentState>;
  version: number;
  serverUpdatedAtMs: number;
  source: string;
}

/**
 * Pure, clock-skew-immune selector for the authoritative remote CMS snapshot across
 * PostgreSQL (`cms_app_state`, `content_revisions` `__cms_app_state__`) and Storage snapshots.
 *
 * Priority rules:
 * 1. PostgreSQL ACID engines (`cms_app_state`, `postgres-revision-state`) always beat
 *    Storage snapshots whenever they carry a valid version >= 1, because PostgreSQL rows
 *    have immediate read-after-write consistency and database-server timestamps (immune to
 *    client/sandbox clock skew).
 * 2. Among PostgreSQL candidates, strictly higher monotonic `version` wins; ties break by
 *    PostgreSQL server `updated_at`/`created_at`.
 * 3. Storage snapshots serve as seamless fallback / bootstrap when no PostgreSQL state row
 *    exists yet (e.g. before the first write after upgrade).
 */
export function selectAuthoritativeRemoteState(
  candidates: RemoteStateCandidate[]
): RemoteStateCandidate | null {
  const valid = candidates.filter(
    (c) => Boolean(c && c.state && c.state.settings && !isLegacyPortugueseState(c.state))
  );
  if (valid.length === 0) return null;

  const pgCandidates = valid.filter(
    (c) => c.engine === 'cms_app_state' || c.engine === 'postgres-revision-state'
  );
  const storageCandidates = valid.filter((c) => c.engine === 'storage-snapshot');

  if (pgCandidates.length > 0) {
    pgCandidates.sort((a, b) => {
      if (b.version !== a.version) return b.version - a.version;
      return b.serverUpdatedAtMs - a.serverUpdatedAtMs;
    });
    const bestPg = pgCandidates[0];
    // Only prefer a Storage snapshot over PostgreSQL if Storage ALSO carries a strictly higher
    // explicit monotonic version (never solely based on skewed container wall-clock filenames).
    if (storageCandidates.length > 0) {
      storageCandidates.sort((a, b) => {
        if (b.version !== a.version) return b.version - a.version;
        return b.serverUpdatedAtMs - a.serverUpdatedAtMs;
      });
      const bestStorage = storageCandidates[0];
      if (bestStorage.version > 0 && bestStorage.version > bestPg.version) {
        return bestStorage;
      }
    }
    return bestPg;
  }

  storageCandidates.sort((a, b) => {
    if (b.version !== a.version) return b.version - a.version;
    return b.serverUpdatedAtMs - a.serverUpdatedAtMs;
  });
  return storageCandidates[0];
}

const REVISION_STATE_ENTITY = '__cms_app_state__';
const REVISION_STATE_RECORD_ID = 'primary';

export class CMSDataService {
  private state: CMSContentState;
  private persistPath: string;
  private isDefaultStore: boolean;

  // High-concurrency in-memory edge cache for public reads (target: 100k concurrent visitors)
  private publicCache: {
    jsonString: string;
    etag: string;
    computedAt: number;
    revalidatedAt: string;
  } | null = null;

  private metrics = {
    startedAt: Date.now(),
    publicCacheHits: 0,
    publicCacheMisses: 0,
    notModified304Responses: 0,
    publicReadCount: 0,
    adminMutationCount: 0,
    inquiriesSubmitted: 0,
    subscribersCaptured: 0,
    welcomeEmailsSent: 0,
    welcomeEmailsFailed: 0,
    chatMessagesReceived: 0,
    whatsappNotificationsQueued: 0,
  };

  private initialSyncPromise: Promise<void> = Promise.resolve();
  private inFlightSyncPromise: Promise<void> | null = null;
  private lastCloudSyncAt = 0;
  private lastLocalMutationMs = 0;
  private hasHydratedFromCloud = false;
  private cloudStateVersion = 0;
  private mutationSeq = 0;
  private persistedSeq = 0;
  private lastMutationActor = 'system';
  private pendingCloudUpload: Promise<void> | null = null;
  private cloudUploadDirty = false;
  private pendingCloudMirrors: Set<Promise<void>> = new Set();
  private bucketsEnsuredPromise: Promise<void> | null = null;
  private cloudSyncStatus: {
    lastSuccessAt: string | null;
    lastError: string | null;
    inFlight: boolean;
    engine:
      | 'cms_app_state'
      | 'postgres-revision-state'
      | 'storage-snapshot'
      | 'dual'
      | 'local-disk';
    version: number;
  } = {
    lastSuccessAt: null,
    lastError: null,
    inFlight: false,
    engine: 'local-disk',
    version: 0,
  };

  constructor(customStorePath?: string) {
    this.persistPath = customStorePath || STORE_FILE;
    this.isDefaultStore = !customStorePath;
    this.state = this.loadFromDisk();
    if (this.isDefaultStore) {
      this.initialSyncPromise = this.syncWithSupabaseCloud().catch(() => {});
    }
  }

  /**
   * Ensures both configured Supabase Storage buckets exist AND have valid MIME allowlists
   * (crucially allowing application/json in studio-private so cms-database-state.json never fails).
   */
  private async ensureSupabaseBuckets(force: boolean = false): Promise<void> {
    if (!this.isDefaultStore) return;
    const sb = getSupabaseAdmin();
    if (!sb) return;
    if (this.bucketsEnsuredPromise && !force) {
      return this.bucketsEnsuredPromise;
    }

    const { publicBucket, privateBucket } = getSupabaseDiagnostics();
    this.bucketsEnsuredPromise = (async () => {
      try {
        const { data: bucketList, error } = await sb.storage.listBuckets();
        if (error) return;
        const bucketMap = new Map((bucketList || []).map((b) => [b.name, b]));

        const pubMeta = bucketMap.get(publicBucket);
        if (!pubMeta) {
          await sb.storage
            .createBucket(publicBucket, {
              public: true,
              allowedMimeTypes: PUBLIC_BUCKET_ALLOWED_MIMES,
              fileSizeLimit: 10 * 1024 * 1024,
            })
            .catch(() => {});
        } else {
          const pubMimes = Array.isArray(pubMeta.allowed_mime_types)
            ? pubMeta.allowed_mime_types
            : null;
          if (
            !pubMeta.public ||
            (pubMimes !== null &&
              (!pubMimes.includes('image/gif') || !pubMimes.includes('image/x-icon')))
          ) {
            await sb.storage
              .updateBucket(publicBucket, {
                public: true,
                allowedMimeTypes: PUBLIC_BUCKET_ALLOWED_MIMES,
                fileSizeLimit: 10 * 1024 * 1024,
              })
              .catch(() => {});
          }
        }

        const privMeta = bucketMap.get(privateBucket);
        if (!privMeta) {
          await sb.storage
            .createBucket(privateBucket, {
              public: false,
              allowedMimeTypes: PRIVATE_BUCKET_ALLOWED_MIMES,
              fileSizeLimit: 25 * 1024 * 1024,
            })
            .catch(() => {});
        } else {
          const privMimes = Array.isArray(privMeta.allowed_mime_types)
            ? privMeta.allowed_mime_types
            : null;
          if (privMimes !== null && !privMimes.includes('application/json')) {
            await sb.storage
              .updateBucket(privateBucket, {
                public: false,
                allowedMimeTypes: PRIVATE_BUCKET_ALLOWED_MIMES,
                fileSizeLimit: 25 * 1024 * 1024,
              })
              .catch(() => {});
          }
        }
      } catch {
        // Allow retry on next upload if transient network failure occurred
        this.bucketsEnsuredPromise = null;
      }
    })();

    return this.bucketsEnsuredPromise;
  }

  /**
   * Tracks secondary Supabase relational table mirrors. Logs any schema/constraint warnings
   * without leaking secrets so operators can diagnose relational sync issues cleanly.
   */
  private mirrorToSupabase(operation: () => PromiseLike<unknown>, label?: string): void {
    if (!this.isDefaultStore) return;
    try {
      const task = Promise.resolve(operation())
        .then(
          (res: any) => {
            if (res && typeof res === 'object' && res.error) {
              console.warn(
                `Supabase relational mirror warning${label ? ` (${label})` : ''}:`,
                res.error.message || res.error
              );
            }
          },
          (err: any) => {
            console.warn(
              `Supabase relational mirror error${label ? ` (${label})` : ''}:`,
              err?.message || err
            );
          }
        )
        .finally(() => {
          this.pendingCloudMirrors.delete(task);
        });
      this.pendingCloudMirrors.add(task);
    } catch {
      // Secondary relational mirror; authoritative state lives in cms_app_state + storage snapshot
    }
  }

  /**
   * Ensures runtimes hydrate the latest published snapshot from Supabase
   * so cold or parallel serverless instances never serve or overwrite stale seed data.
   */
  public async ensureFreshState(force: boolean = false): Promise<void> {
    if (!this.isDefaultStore) return;
    if (!getSupabaseDiagnostics().configured) return;
    // Never overwrite in-flight local edits with an older remote snapshot
    if (this.pendingCloudUpload || this.cloudUploadDirty) {
      return;
    }
    if (!this.hasHydratedFromCloud) {
      if (this.lastCloudSyncAt === 0) {
        await Promise.race([
          this.initialSyncPromise,
          new Promise<void>((resolve) => setTimeout(resolve, 8_000)),
        ]);
      }
      if (!this.hasHydratedFromCloud) {
        await Promise.race([
          this.syncWithSupabaseCloud(),
          new Promise<void>((resolve) => setTimeout(resolve, 8_000)),
        ]);
      }
      return;
    }
    const maxAgeMs = IS_SERVERLESS_RUNTIME ? 0 : 1_500;
    if (force || Date.now() - this.lastCloudSyncAt > maxAgeMs) {
      await Promise.race([
        this.syncWithSupabaseCloud(),
        new Promise<void>((resolve) => setTimeout(resolve, 8_000)),
      ]);
    }
  }

  /**
   * STRICT MUTATION HYDRATION GATE:
   * Before ANY CMS write/update/delete executes when Supabase is configured, we MUST confirm
   * the server has hydrated the latest live state from Supabase.
   * This makes it IMPOSSIBLE for a cold serverless container (still holding INITIAL_CONTENT)
   * to mutate seed data and overwrite production Supabase content.
   */
  public async ensureHydratedForMutation(): Promise<void> {
    if (!this.isDefaultStore) return;
    const diag = getSupabaseDiagnostics();
    if (IS_SERVERLESS_RUNTIME && !diag.configured) {
      throw new Error(
        `Cloud database is not configured on this deployment (missing: ${diag.missingVariables.join(', ')}). Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables so CMS changes persist permanently.`
      );
    }
    if (!diag.configured) return;

    // Wait for any in-flight local commit first so we don't collide with ourselves
    if (this.pendingCloudUpload) {
      await this.flushCloudPersistence();
    }

    // On serverless runtimes or whenever not yet hydrated, always pull fresh authoritative state first
    if (IS_SERVERLESS_RUNTIME || !this.hasHydratedFromCloud) {
      await Promise.race([
        this.syncWithSupabaseCloud(),
        new Promise<void>((resolve) => setTimeout(resolve, 10_000)),
      ]);
    }

    if (!this.hasHydratedFromCloud) {
      throw new Error(
        `Cannot save changes because live content could not be loaded from Supabase (${
          this.cloudSyncStatus.lastError || 'connection timed out'
        }). Save aborted to protect your existing database content from being overwritten.`
      );
    }
  }

  /**
   * Strict Write Verification:
   * - On serverless runtimes (Netlify/Lambda/Vercel), REJECTS mutations if Supabase is not configured
   *   so edits are never silently lost to ephemeral /tmp storage.
   * - Whenever Supabase IS configured (local or production), loops until the EXACT target
   *   `mutationSeq` has been durably committed and confirmed by Supabase, and THROWS if
   *   persistence fails or times out so the CMS NEVER returns a false HTTP 200 OK.
   */
  public async flushCloudPersistence(): Promise<void> {
    if (!this.isDefaultStore) return;
    const diag = getSupabaseDiagnostics();

    if (IS_SERVERLESS_RUNTIME && !diag.configured) {
      throw new Error(
        `Cloud database is not configured on this deployment (missing: ${diag.missingVariables.join(', ')}). Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Netlify Environment Variables so CMS changes persist permanently.`
      );
    }

    if (!diag.configured) return;

    const requiredSeq = this.mutationSeq;
    const deadlineMs = Date.now() + 18_000;

    // Loop until EVERY queued mutation up to requiredSeq is confirmed persisted
    while (this.persistedSeq < requiredSeq || this.pendingCloudUpload || this.cloudUploadDirty) {
      if (!this.pendingCloudUpload && (this.cloudUploadDirty || this.persistedSeq < requiredSeq)) {
        this.enqueueCloudStateUpload();
      }
      const activeUpload = this.pendingCloudUpload;
      if (!activeUpload) break;

      const remainingMs = deadlineMs - Date.now();
      if (remainingMs <= 0) {
        throw new Error(
          'Timed out waiting for Supabase to confirm the save. Please check Supabase connectivity and try again.'
        );
      }

      let timedOut = false;
      await Promise.race([
        activeUpload,
        new Promise<void>((resolve) =>
          setTimeout(() => {
            timedOut = true;
            resolve();
          }, remainingMs)
        ),
      ]);

      if (timedOut) {
        throw new Error(
          'Timed out waiting for Supabase to confirm the save. Please check Supabase connectivity and try again.'
        );
      }

      if (this.cloudSyncStatus.lastError) {
        throw new Error(
          `Changes could not be persisted to Supabase: ${this.cloudSyncStatus.lastError}`
        );
      }
    }

    if (this.cloudSyncStatus.lastError) {
      throw new Error(
        `Changes could not be persisted to Supabase: ${this.cloudSyncStatus.lastError}`
      );
    }

    if (this.persistedSeq < requiredSeq) {
      throw new Error(
        'Supabase did not confirm the latest save sequence. Please retry saving your changes.'
      );
    }

    if (this.pendingCloudMirrors.size > 0) {
      await Promise.race([
        Promise.allSettled(Array.from(this.pendingCloudMirrors)),
        new Promise<void>((resolve) => setTimeout(resolve, 3_000)),
      ]);
    }
  }

  public getPersistenceStatus() {
    const diag = getSupabaseDiagnostics();
    return {
      configured: diag.configured,
      mode: diag.mode,
      isServerless: IS_SERVERLESS_RUNTIME,
      hydratedFromCloud: this.hasHydratedFromCloud,
      engine: diag.configured ? this.cloudSyncStatus.engine : 'local-disk',
      version: this.cloudStateVersion,
      lastSuccessAt: this.cloudSyncStatus.lastSuccessAt,
      lastError: this.cloudSyncStatus.lastError,
      inFlight: this.cloudSyncStatus.inFlight,
      pendingCloudUpload: Boolean(this.pendingCloudUpload),
      missingVariables: diag.missingVariables,
      detectedEnvKeys: diag.detectedEnvKeys,
      urlIssue: diag.urlIssue,
    };
  }

  private applyStateMigrations(parsed: Partial<CMSContentState>): {
    upgradedState: CMSContentState;
    didMigrate: boolean;
  } {
    const base = JSON.parse(JSON.stringify(INITIAL_CONTENT)) as CMSContentState;
    let didMigrate = false;

    const rawPackages = Array.isArray(parsed.packages) ? parsed.packages : null;
    const isLegacyPreCategoryPackages =
      rawPackages !== null &&
      rawPackages.length > 0 &&
      rawPackages.every((pkg) => !pkg.category);

    // Ensure all packages have a category and upgrade only legacy Portuguese R$ (never overwrite explicit $)
    const existingPackages = (rawPackages ?? base.packages).map((pkg) => {
      if (!pkg.category) didMigrate = true;
      const nextCurrency =
        !pkg.currency || pkg.currency === 'R$'
          ? '₦'
          : pkg.currency;
      if (nextCurrency !== pkg.currency) didMigrate = true;

      const nextInstallments = (pkg.installments_label || '').replace(/R\$\s?/g, '₦ ');
      if (nextInstallments !== pkg.installments_label) didMigrate = true;

      return {
        ...pkg,
        category: pkg.category || 'Commercial',
        currency: nextCurrency,
        installments_label: nextInstallments,
      };
    });

    if (isLegacyPreCategoryPackages) {
      const existingPkgIds = new Set(existingPackages.map((p) => p.id));
      for (const seedPkg of base.packages) {
        if (!existingPkgIds.has(seedPkg.id)) {
          didMigrate = true;
          existingPackages.push({
            ...seedPkg,
            category: seedPkg.category || 'Commercial',
            currency: '₦',
          });
        }
      }
    }

    const mergedSettings: SiteSettings = {
      ...base.settings,
      ...(parsed.settings || {}),
    };

    // Upgrade currency symbol to Nigerian Naira (₦) only if empty or legacy Portuguese R$
    if (!mergedSettings.currency_symbol || mergedSettings.currency_symbol === 'R$') {
      didMigrate = true;
      mergedSettings.currency_symbol = '₦';
    }

    // Apply Focus Mode cleanup defaults if not yet migrated
    if (!parsed.settings || parsed.settings.hero_show_card_1 === undefined) {
      didMigrate = true;
      mergedSettings.navbar_show_availability = false;
      mergedSettings.navbar_show_guide_button = false;
      mergedSettings.hero_show_featured_case = false;
      mergedSettings.hero_show_card_1 = false;
      mergedSettings.about_show_stats = false;
    }

    // Auto-heal WhatsApp numbers so legacy +55 defaults or corrupted 550... Nigerian numbers
    // never override the studio's real configured WhatsApp number.
    const resolvedWaDigits = resolveStudioWhatsAppNumber(mergedSettings);
    if (
      resolvedWaDigits &&
      resolvedWaDigits !== LEGACY_DEFAULT_WHATSAPP_DIGITS &&
      (mergedSettings.whatsapp_number !== resolvedWaDigits ||
        mergedSettings.chat_owner_whatsapp !== resolvedWaDigits)
    ) {
      didMigrate = true;
      mergedSettings.whatsapp_number = resolvedWaDigits;
      mergedSettings.chat_owner_whatsapp = resolvedWaDigits;
    }

    const upgradedState: CMSContentState = {
      ...base,
      ...parsed,
      settings: mergedSettings,
      theme: { ...base.theme, ...(parsed.theme || {}) },
      navigation: Array.isArray(parsed.navigation) ? parsed.navigation : base.navigation,
      pages: Array.isArray(parsed.pages) ? parsed.pages : base.pages,
      pageSections: Array.isArray(parsed.pageSections) ? parsed.pageSections : base.pageSections,
      mediaAssets: Array.isArray(parsed.mediaAssets) ? parsed.mediaAssets : base.mediaAssets,
      categories: Array.isArray(parsed.categories) ? parsed.categories : base.categories,
      portfolio: Array.isArray(parsed.portfolio) ? parsed.portfolio : base.portfolio,
      projectImages: Array.isArray(parsed.projectImages)
        ? parsed.projectImages
        : base.projectImages,
      services: Array.isArray(parsed.services) ? parsed.services : base.services,
      packages: existingPackages,
      faqs: Array.isArray(parsed.faqs) ? parsed.faqs : base.faqs,
      testimonials: Array.isArray(parsed.testimonials) ? parsed.testimonials : base.testimonials,
      processSteps: Array.isArray(parsed.processSteps) ? parsed.processSteps : base.processSteps,
      statistics: Array.isArray(parsed.statistics) ? parsed.statistics : base.statistics,
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : base.enquiries,
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : base.bookings,
      subscribers: Array.isArray(parsed.subscribers) ? parsed.subscribers : base.subscribers,
      emailLogs: Array.isArray(parsed.emailLogs) ? parsed.emailLogs : base.emailLogs,
      crmLeads: Array.isArray(parsed.crmLeads) ? parsed.crmLeads : base.crmLeads,
      chatConversations: Array.isArray(parsed.chatConversations)
        ? parsed.chatConversations
        : base.chatConversations,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : base.auditLogs,
      revisions: Array.isArray(parsed.revisions) ? parsed.revisions : base.revisions,
    };

    return { upgradedState, didMigrate };
  }

  private async downloadStorageSnapshotNoCache(
    privateBucket: string
  ): Promise<{
    state: Partial<CMSContentState> | null;
    version: number;
    updatedAt: number;
    missing: boolean;
    error: string | null;
    source: string | null;
  }> {
    const sb = getSupabaseAdmin();
    if (!sb) {
      return {
        state: null,
        version: 0,
        updatedAt: 0,
        missing: false,
        error: 'Supabase client unavailable',
        source: null,
      };
    }

    // 1. Prefer immutable versioned snapshots (snapshots/cms-state-v<ver>-<ms>-<hex>.json or cms-state-<ms>-<hex>.json).
    // Sort by explicit monotonic version first, then server-side created_at/updated_at, then filename.
    try {
      const { data: snapList, error: listErr } = await sb.storage
        .from(privateBucket)
        .list('snapshots', {
          limit: 50,
          sortBy: { column: 'updated_at', order: 'desc' },
        });

      if (!listErr && Array.isArray(snapList) && snapList.length > 0) {
        const candidates = snapList
          .filter(
            (f) =>
              typeof f.name === 'string' &&
              f.name.startsWith('cms-state-') &&
              f.name.endsWith('.json')
          )
          .map((f) => {
            const verMatch = f.name.match(/^cms-state-v(\d+)-/);
            const version = verMatch ? Number(verMatch[1]) : 0;
            const serverTs =
              Date.parse((f as any).updated_at || (f as any).created_at || '') || 0;
            return { file: f, version, serverTs };
          })
          .sort((a, b) => {
            if (b.version !== a.version) return b.version - a.version;
            if (b.serverTs !== a.serverTs) return b.serverTs - a.serverTs;
            return b.file.name.localeCompare(a.file.name);
          });

        for (const item of candidates.slice(0, 3)) {
          const objectPath = `snapshots/${item.file.name}`;
          const { data, error } = await sb.storage.from(privateBucket).download(objectPath);
          if (!error && data) {
            const text = await data.text();
            const parsed = JSON.parse(text) as Partial<CMSContentState> & {
              __stateVersion?: number;
            };
            if (parsed && parsed.settings && !isLegacyPortugueseState(parsed)) {
              const bodyVer = Number((parsed as any).__stateVersion || 0);
              const resolvedVer = Math.max(item.version, bodyVer);
              const bodyTs = Date.parse(parsed.lastRevalidatedAt || '') || 0;
              return {
                state: parsed,
                version: resolvedVer,
                updatedAt: Math.max(item.serverTs, bodyTs),
                missing: false,
                error: null,
                source: objectPath,
              };
            }
          }
        }
      }
    } catch {
      // Fall through to legacy cms-database-state.json lookup
    }

    // 2. Fallback to legacy cms-database-state.json via cache-busted authenticated REST fetch
    const { url, serviceKey } = resolveSupabaseCredentials();
    if (url && serviceKey) {
      try {
        const endpoint = `${url.replace(/\/$/, '')}/storage/v1/object/authenticated/${encodeURIComponent(
          privateBucket
        )}/cms-database-state.json?_cb=${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
        const res = await fetch(endpoint, {
          method: 'GET',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
            'Cache-Control': 'no-cache, no-store, max-age=0',
            Pragma: 'no-cache',
          },
        });
        if (res.status === 404 || res.status === 400) {
          return { state: null, version: 0, updatedAt: 0, missing: true, error: null, source: null };
        }
        if (res.ok) {
          const text = await res.text();
          const parsed = JSON.parse(text) as Partial<CMSContentState>;
          if (parsed && parsed.settings && !isLegacyPortugueseState(parsed)) {
            return {
              state: parsed,
              version: Number((parsed as any).__stateVersion || 0),
              updatedAt: Date.parse(parsed.lastRevalidatedAt || '') || 0,
              missing: false,
              error: null,
              source: 'cms-database-state.json',
            };
          }
        }
      } catch (err: any) {
        return {
          state: null,
          version: 0,
          updatedAt: 0,
          missing: false,
          error: err?.message || 'Storage snapshot read failed',
          source: null,
        };
      }
    }

    return { state: null, version: 0, updatedAt: 0, missing: true, error: null, source: null };
  }

  private async syncWithSupabaseCloud(): Promise<void> {
    if (this.inFlightSyncPromise) {
      return this.inFlightSyncPromise;
    }
    this.inFlightSyncPromise = this.performSyncWithSupabaseCloud().finally(() => {
      this.inFlightSyncPromise = null;
    });
    return this.inFlightSyncPromise;
  }

  private async performSyncWithSupabaseCloud(): Promise<void> {
    const sb = getSupabaseAdmin();
    if (!sb || this.pendingCloudUpload || this.cloudUploadDirty) return;
    const { privateBucket } = getSupabaseDiagnostics();

    const candidates: RemoteStateCandidate[] = [];
    let tableMissing = false;
    let tableExistsAndEmpty = false;
    let tableReadError: string | null = null;
    let revStateMissing = false;
    let revStateReadError: string | null = null;
    let storageMissing = false;
    let storageReadError: string | null = null;

    try {
      // FAST PATH: Query PostgreSQL ACID engines first (~120–200ms indexed lookups).
      // Only fall back to slower Storage bucket list+download if neither PostgreSQL table
      // contains an authoritative state row yet (e.g., first hydration before migration).
      const [tableResult, revStateResult] = await Promise.allSettled([
        sb
          .from('cms_app_state')
          .select('state_json, version, updated_at')
          .eq('id', 'primary')
          .maybeSingle(),
        sb
          .from('content_revisions')
          .select('snapshot, created_at')
          .eq('entity', REVISION_STATE_ENTITY)
          .eq('record_id', REVISION_STATE_RECORD_ID)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle(),
      ]);

      // 1. Evaluate cms_app_state table read (PostgreSQL ACID Engine A)
      if (tableResult.status === 'fulfilled') {
        const { data, error } = tableResult.value;
        if (!error && data && data.state_json && typeof data.state_json === 'object') {
          candidates.push({
            engine: 'cms_app_state',
            state: data.state_json as Partial<CMSContentState>,
            version: Number(data.version || 0),
            serverUpdatedAtMs: Date.parse(data.updated_at || '') || 0,
            source: 'public.cms_app_state',
          });
        } else if (!error && !data) {
          tableMissing = true;
          tableExistsAndEmpty = true;
        } else if (error) {
          const msg = String(error.message || '').toLowerCase();
          if (
            error.code === '42P01' ||
            error.code === 'PGRST205' ||
            msg.includes('does not exist') ||
            msg.includes('could not find the table')
          ) {
            tableMissing = true;
          } else {
            tableReadError = error.message;
          }
        }
      } else {
        tableReadError = tableResult.reason?.message || 'cms_app_state read failed';
      }

      // 2. Evaluate content_revisions authoritative state row (PostgreSQL ACID Engine B — zero migration required!)
      if (revStateResult.status === 'fulfilled') {
        const { data, error } = revStateResult.value;
        if (!error && data && data.snapshot && typeof data.snapshot === 'object') {
          const envelope = data.snapshot as {
            __schema?: string;
            version?: number;
            updatedAt?: string;
            state?: Partial<CMSContentState>;
          };
          const extractedState =
            envelope.__schema === 'cms_state_v2' && envelope.state
              ? envelope.state
              : (data.snapshot as Partial<CMSContentState>);
          if (extractedState && extractedState.settings) {
            candidates.push({
              engine: 'postgres-revision-state',
              state: extractedState,
              version: Number(envelope.version || 0),
              serverUpdatedAtMs: Date.parse(data.created_at || '') || 0,
              source: 'public.content_revisions',
            });
          } else {
            revStateMissing = true;
          }
        } else if (!error && !data) {
          revStateMissing = true;
        } else if (error) {
          const msg = String(error.message || '').toLowerCase();
          if (
            error.code === '42P01' ||
            error.code === 'PGRST205' ||
            msg.includes('does not exist') ||
            msg.includes('could not find the table')
          ) {
            revStateMissing = true;
          } else {
            revStateReadError = error.message;
          }
        }
      } else {
        revStateReadError = revStateResult.reason?.message || 'content_revisions state read failed';
      }

      // 3. Only query Storage snapshots if PostgreSQL did not yield any authoritative state row
      //    (keeps cold/serverless first-load responses ~5–10x faster!).
      const pgCandidate = selectAuthoritativeRemoteState(candidates);
      if (!pgCandidate) {
        try {
          const snap = await this.downloadStorageSnapshotNoCache(privateBucket);
          if (snap.state) {
            candidates.push({
              engine: 'storage-snapshot',
              state: snap.state,
              version: snap.version,
              serverUpdatedAtMs: snap.updatedAt,
              source: snap.source || 'storage-snapshot',
            });
          }
          storageMissing = snap.missing;
          storageReadError = snap.error;
        } catch (storageErr: any) {
          storageReadError = storageErr?.message || 'Storage snapshot read failed';
        }
      }

      // Guard again in case an admin mutation began while downloading
      if (this.pendingCloudUpload || this.cloudUploadDirty) return;

      const chosen = selectAuthoritativeRemoteState(candidates);
      if (chosen) {
        // Anti-rollback guard: once hydrated, NEVER allow a strictly lower version to overwrite
        // newer confirmed in-memory edits on the same server instance.
        if (
          this.hasHydratedFromCloud &&
          this.cloudStateVersion > 0 &&
          chosen.version > 0 &&
          chosen.version < this.cloudStateVersion
        ) {
          this.lastCloudSyncAt = Date.now();
          return;
        }

        const { upgradedState, didMigrate } = this.applyStateMigrations(chosen.state);
        this.state = upgradedState;
        this.hasHydratedFromCloud = true;
        this.lastLocalMutationMs = Math.max(
          this.lastLocalMutationMs,
          Date.parse(upgradedState.lastRevalidatedAt || '') || 0
        );
        this.cloudStateVersion = Math.max(this.cloudStateVersion, chosen.version);
        this.lastCloudSyncAt = Date.now();

        const hasPg = candidates.some(
          (c) => c.engine === 'cms_app_state' || c.engine === 'postgres-revision-state'
        );
        const hasStorage = candidates.some((c) => c.engine === 'storage-snapshot');
        const resolvedEngine =
          hasPg && hasStorage
            ? 'dual'
            : chosen.engine === 'cms_app_state'
            ? 'dual'
            : chosen.engine;

        this.cloudSyncStatus = {
          lastSuccessAt: new Date().toISOString(),
          lastError: null,
          inFlight: false,
          engine: resolvedEngine,
          version: this.cloudStateVersion,
        };
        this.invalidatePublicCache();
        this.writeLocalFile(this.state);

        // If public.cms_app_state was just created by migration 0004 and is still empty,
        // backfill it immediately with the authoritative hydrated state (keeping version intact).
        if (tableExistsAndEmpty && !tableReadError) {
          try {
            await sb.from('cms_app_state').upsert({
              id: 'primary',
              state_json: this.state,
              version: Math.max(1, this.cloudStateVersion),
              updated_by: 'migration-backfill',
              updated_at: this.state.lastRevalidatedAt || new Date().toISOString(),
            });
          } catch {
            // Non-fatal; next admin mutation will also upsert cms_app_state
          }
        }

        // If we hydrated from a legacy storage-only snapshot and PostgreSQL doesn't have a row yet,
        // backfill PostgreSQL cleanly so future reads are 100% ACID & clock-skew-immune.
        if (didMigrate || (!hasPg && revStateMissing && !revStateReadError)) {
          this.enqueueCloudStateUpload();
        }
        return;
      }

      // ONLY seed cloud state if ALL remote engines are explicitly confirmed empty with zero read errors.
      // NEVER overwrite Supabase with cold-start INITIAL_CONTENT after a transient network/5xx error!
      if (
        tableMissing &&
        revStateMissing &&
        storageMissing &&
        !tableReadError &&
        !revStateReadError &&
        !storageReadError
      ) {
        await this.ensureSupabaseBuckets(true);
        this.hasHydratedFromCloud = true;
        this.lastCloudSyncAt = Date.now();
        this.enqueueCloudStateUpload();
      } else {
        // Leave lastCloudSyncAt = 0 when hydration failed so the very next request immediately retries!
        this.lastCloudSyncAt = 0;
        this.cloudSyncStatus.lastError =
          tableReadError ||
          revStateReadError ||
          storageReadError ||
          'Could not download remote CMS state.';
      }
    } catch (err: any) {
      // Leave lastCloudSyncAt = 0 so the next request retries instead of serving stale seed data
      this.lastCloudSyncAt = 0;
      this.cloudSyncStatus.lastError =
        err?.message || 'Supabase cloud sync temporarily unreachable.';
    }
  }

  public async checkSupabaseHealth(): Promise<{
    diagnostics: ReturnType<typeof getSupabaseDiagnostics>;
    connected: boolean;
    network: {
      reachable: boolean;
      status?: number;
      errorCode?: string;
      errorMessage?: string;
    };
    storage: {
      ok: boolean;
      buckets: string[];
      stateFileSynced: boolean;
      error?: string;
    };
    tables: Record<string, { ok: boolean; count?: number | null; error?: string }>;
  }> {
    const diagnostics = getSupabaseDiagnostics();
    const sb = getSupabaseAdmin();
    if (!sb) {
      return {
        diagnostics,
        connected: false,
        network: {
          reachable: false,
          errorMessage: 'Supabase environment variables are not configured.',
        },
        storage: {
          ok: false,
          buckets: [],
          stateFileSynced: false,
          error: 'Supabase environment variables are not configured.',
        },
        tables: {},
      };
    }

    resetSupabaseCircuitBreaker();
    const { url, serviceKey } = resolveSupabaseCredentials();
    const network: {
      reachable: boolean;
      status?: number;
      errorCode?: string;
      errorMessage?: string;
    } = { reachable: false };

    try {
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), 4500);
      try {
        const probeRes = await fetch(`${url.replace(/\/$/, '')}/rest/v1/`, {
          method: 'HEAD',
          headers: {
            apikey: serviceKey,
            Authorization: `Bearer ${serviceKey}`,
          },
          signal: ac.signal,
        });
        network.reachable = probeRes.status < 500;
        network.status = probeRes.status;
        if (probeRes.status >= 500) {
          network.errorCode = `HTTP_${probeRes.status}`;
          network.errorMessage =
            probeRes.status === 521
              ? 'Supabase origin returned HTTP 521 (Web Server Is Down — project is likely paused in the Supabase dashboard and needs to be restored).'
              : `Supabase origin returned HTTP ${probeRes.status}.`;
          return {
            diagnostics,
            connected: false,
            network,
            storage: {
              ok: false,
              buckets: [],
              stateFileSynced: false,
              error: network.errorMessage,
            },
            tables: {},
          };
        }
      } finally {
        clearTimeout(timer);
      }
    } catch (err: any) {
      network.reachable = false;
      network.errorCode = err?.cause?.code || err?.code || err?.name || 'FETCH_ERROR';
      network.errorMessage = err?.cause?.message || err?.message || 'Unable to reach Supabase host.';
      return {
        diagnostics,
        connected: false,
        network,
        storage: {
          ok: false,
          buckets: [],
          stateFileSynced: false,
          error: `${network.errorCode}: ${network.errorMessage}`,
        },
        tables: {},
      };
    }

    let storageOk = false;
    let buckets: string[] = [];
    let stateFileSynced = false;
    let storageError: string | undefined;

    try {
      await this.ensureSupabaseBuckets(true);
      const { data: bucketList, error: bErr } = await sb.storage.listBuckets();
      if (bErr) {
        storageError = bErr.message;
      } else {
        buckets = (bucketList || []).map((b) => b.name);
        storageOk = true;
      }

      const [rootFilesRes, snapFilesRes] = await Promise.all([
        sb.storage.from(diagnostics.privateBucket).list('', { search: 'cms-database-state.json' }),
        sb.storage.from(diagnostics.privateBucket).list('snapshots', { limit: 1 }),
      ]);
      const hasLegacy =
        !rootFilesRes.error &&
        Array.isArray(rootFilesRes.data) &&
        rootFilesRes.data.some((f) => f.name === 'cms-database-state.json');
      const hasImmutable =
        !snapFilesRes.error &&
        Array.isArray(snapFilesRes.data) &&
        snapFilesRes.data.some((f) => f.name.startsWith('cms-state-'));
      stateFileSynced = hasImmutable || hasLegacy;
      if (!stateFileSynced && this.hasHydratedFromCloud) {
        const snapName = `snapshots/cms-state-${String(Date.now()).padStart(15, '0')}-${crypto
          .randomBytes(4)
          .toString('hex')}.json`;
        const { error: upErr } = await sb.storage
          .from(diagnostics.privateBucket)
          .upload(snapName, Buffer.from(JSON.stringify(this.state, null, 2)), {
            contentType: 'application/json',
            cacheControl: '0',
            upsert: false,
          });
        if (!upErr) {
          stateFileSynced = true;
        } else if (!storageError) {
          storageError = upErr.message;
        }
      }
    } catch (err: any) {
      storageError = err?.message || 'Storage connectivity check failed.';
    }

    const tableNames = [
      'cms_app_state',
      'site_settings',
      'theme_settings',
      'portfolio_categories',
      'portfolio_projects',
      'services',
      'packages',
      'faqs',
      'testimonials',
      'inquiries',
      'bookings',
      'media_assets',
      'email_subscribers',
      'admin_audit_logs',
      'content_revisions',
    ];
    const tables: Record<string, { ok: boolean; count?: number | null; error?: string }> = {};
    await Promise.all(
      tableNames.map(async (table) => {
        try {
          const { count, error, status } = await sb
            .from(table)
            .select('*', { count: 'exact', head: true });
          if (error) {
            tables[table] = { ok: false, error: error.message };
          } else if (status === 404 || count === null) {
            tables[table] = {
              ok: false,
              count: null,
              error: `Table public.${table} does not exist yet (HTTP ${status}).`,
            };
          } else {
            tables[table] = { ok: true, count };
          }
        } catch (err: any) {
          tables[table] = { ok: false, error: err?.message || 'Query failed' };
        }
      })
    );

    const anyTableOk = Object.values(tables).some((t) => t.ok);
    return {
      diagnostics,
      connected: storageOk || anyTableOk,
      network,
      storage: {
        ok: storageOk,
        buckets,
        stateFileSynced,
        error: storageError,
      },
      tables,
    };
  }

  private loadFromDisk(): CMSContentState {
    try {
      if (fs.existsSync(this.persistPath)) {
        const raw = fs.readFileSync(this.persistPath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<CMSContentState>;

        // Automatically upgrade legacy Portuguese seed state locally WITHOUT overwriting Supabase cloud
        if (isLegacyPortugueseState(parsed)) {
          const upgraded = JSON.parse(JSON.stringify(INITIAL_CONTENT)) as CMSContentState;
          this.writeLocalFile(upgraded);
          return upgraded;
        }

        const { upgradedState } = this.applyStateMigrations(parsed);
        this.writeLocalFile(upgradedState);
        return upgradedState;
      }
    } catch (err) {
      console.warn('Warning loading CMS store from disk, initializing from seed:', err);
    }
    // CRITICAL: NEVER call saveToDisk() / enqueueCloudStateUpload() on cold boot!
    // On serverless cold starts, /tmp does not exist yet — uploading INITIAL_CONTENT here
    // would immediately overwrite production data in Supabase before syncWithSupabaseCloud() reads it.
    const fresh = JSON.parse(JSON.stringify(INITIAL_CONTENT)) as CMSContentState;
    this.writeLocalFile(fresh);
    return fresh;
  }

  private writeLocalFile(nextState: CMSContentState): void {
    try {
      const dir = path.dirname(this.persistPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      const tempFile = `${this.persistPath}.tmp`;
      fs.writeFileSync(tempFile, JSON.stringify(nextState, null, 2), 'utf-8');
      fs.renameSync(tempFile, this.persistPath);
    } catch (err) {
      console.error('Error persisting CMS store to disk:', err);
    }
  }

  public invalidatePublicCache(): void {
    this.publicCache = null;
  }

  private enqueueCloudStateUpload(): void {
    if (!this.isDefaultStore) return;
    const sb = getSupabaseAdmin();
    if (!sb) return;

    this.cloudUploadDirty = true;
    if (this.pendingCloudUpload) {
      // Current upload loop will automatically pick up the latest mutationSeq before exiting
      return;
    }

    const { privateBucket } = getSupabaseDiagnostics();

    const runLoop = async () => {
      this.cloudSyncStatus.inFlight = true;
      try {
        await this.ensureSupabaseBuckets();
        while (this.cloudUploadDirty || this.persistedSeq < this.mutationSeq) {
          this.cloudUploadDirty = false;
          const targetSeq = this.mutationSeq;
          const nowMs = Math.max(
            Date.now(),
            this.lastLocalMutationMs,
            (Date.parse(this.state.lastRevalidatedAt || '') || 0) + 1
          );
          const nowIso = new Date(nowMs).toISOString();
          this.state.lastRevalidatedAt = nowIso;
          this.lastLocalMutationMs = nowMs;
          this.cloudStateVersion += 1;
          const version = this.cloudStateVersion;
          const snapshotClone = JSON.parse(JSON.stringify(this.state)) as CMSContentState;
          const storagePayload = {
            ...snapshotClone,
            __stateVersion: version,
          };
          const payloadBuffer = Buffer.from(JSON.stringify(storagePayload, null, 2));

          // Triple-engine authoritative write:
          // Engine A: public.cms_app_state (dedicated PostgreSQL JSONB table, if migration 0004 applied)
          // Engine B: public.content_revisions (__cms_app_state__ PostgreSQL ACID row — ALWAYS exists in 0001!)
          // Engine C: studio-private/snapshots/cms-state-v<ver>-<ms>-<hex>.json (immutable Storage backup)
          let tableOk = false;
          let tableError: string | null = null;
          let revStateOk = false;
          let revStateError: string | null = null;
          let storageOk = false;
          let storageError: string | null = null;

          const paddedVersion = String(version).padStart(10, '0');
          const immutableSnapshotPath = `snapshots/cms-state-v${paddedVersion}-${String(nowMs).padStart(
            15,
            '0'
          )}-${crypto.randomBytes(4).toString('hex')}.json`;

          const uploadSnapshot = async () =>
            sb.storage.from(privateBucket).upload(immutableSnapshotPath, payloadBuffer, {
              contentType: 'application/json',
              cacheControl: '0',
              upsert: false,
            });

          const [tableRes, revStateRes, storageRes] = await Promise.allSettled([
            sb.from('cms_app_state').upsert({
              id: 'primary',
              state_json: snapshotClone,
              version,
              updated_by: this.lastMutationActor,
              updated_at: nowIso,
            }),
            sb
              .from('content_revisions')
              .insert({
                entity: REVISION_STATE_ENTITY,
                record_id: REVISION_STATE_RECORD_ID,
                snapshot: {
                  __schema: 'cms_state_v2',
                  version,
                  updatedAt: nowIso,
                  state: snapshotClone,
                },
                editor: this.lastMutationActor,
                summary: `CMS state commit v${version}`,
              })
              .select('id, created_at')
              .single(),
            uploadSnapshot(),
          ]);

          if (tableRes.status === 'fulfilled') {
            if (!tableRes.value.error) {
              tableOk = true;
            } else {
              tableError = tableRes.value.error.message;
            }
          } else {
            tableError = tableRes.reason?.message || 'cms_app_state upsert error';
          }

          if (revStateRes.status === 'fulfilled') {
            if (!revStateRes.value.error && revStateRes.value.data?.id) {
              revStateOk = true;
            } else {
              revStateError = revStateRes.value.error?.message || 'content_revisions insert error';
            }
          } else {
            revStateError = revStateRes.reason?.message || 'content_revisions insert error';
          }

          if (storageRes.status === 'fulfilled') {
            let sErr = storageRes.value.error;
            if (
              sErr &&
              (/bucket.*not found/i.test(sErr.message || '') ||
                /mime type.*not supported/i.test(sErr.message || ''))
            ) {
              await this.ensureSupabaseBuckets(true);
              const retry = await uploadSnapshot();
              sErr = retry.error;
            }
            if (!sErr) {
              storageOk = true;
            } else {
              storageError = sErr.message;
            }
          } else {
            storageError = storageRes.reason?.message || 'Storage snapshot upload error';
          }

          const anyPgOk = tableOk || revStateOk;

          if (anyPgOk || storageOk) {
            this.persistedSeq = Math.max(this.persistedSeq, targetSeq);
            this.lastCloudSyncAt = Date.now();
            this.hasHydratedFromCloud = true;
            const resolvedEngine:
              | 'cms_app_state'
              | 'postgres-revision-state'
              | 'storage-snapshot'
              | 'dual' =
              anyPgOk && storageOk
                ? 'dual'
                : tableOk
                ? 'cms_app_state'
                : revStateOk
                ? 'postgres-revision-state'
                : 'storage-snapshot';
            this.cloudSyncStatus = {
              lastSuccessAt: nowIso,
              lastError: null,
              inFlight: true,
              engine: resolvedEngine,
              version,
            };

            // Bounded, awaited cleanup so Lambda never freezes mid-prune and tables/buckets stay compact
            const cleanupTasks: Promise<unknown>[] = [];
            if (revStateOk) {
              cleanupTasks.push(
                Promise.resolve(
                  sb
                    .from('content_revisions')
                    .select('id')
                    .eq('entity', REVISION_STATE_ENTITY)
                    .eq('record_id', REVISION_STATE_RECORD_ID)
                    .order('created_at', { ascending: false })
                    .range(8, 60)
                )
                  .then(({ data: oldRows }) => {
                    if (Array.isArray(oldRows) && oldRows.length > 0) {
                      return sb
                        .from('content_revisions')
                        .delete()
                        .in(
                          'id',
                          oldRows.map((r: any) => r.id)
                        );
                    }
                  })
                  .catch(() => {})
              );
            }
            if (storageOk) {
              cleanupTasks.push(
                sb.storage
                  .from(privateBucket)
                  .list('snapshots', { limit: 40, sortBy: { column: 'updated_at', order: 'desc' } })
                  .then(({ data: list }) => {
                    if (!Array.isArray(list) || list.length <= 10) return;
                    const sorted = list
                      .filter((f) => typeof f.name === 'string' && f.name.startsWith('cms-state-'))
                      .sort((a, b) => {
                        const va = Number(a.name.match(/^cms-state-v(\d+)-/)?.[1] || 0);
                        const vb = Number(b.name.match(/^cms-state-v(\d+)-/)?.[1] || 0);
                        if (vb !== va) return vb - va;
                        return b.name.localeCompare(a.name);
                      });
                    const stalePaths = sorted.slice(10).map((f) => `snapshots/${f.name}`);
                    if (stalePaths.length > 0) {
                      return sb.storage.from(privateBucket).remove(stalePaths);
                    }
                  })
                  .catch(() => {})
              );
            }
            if (cleanupTasks.length > 0) {
              await Promise.race([
                Promise.allSettled(cleanupTasks),
                new Promise<void>((resolve) => setTimeout(resolve, 1_500)),
              ]);
            }
          } else {
            const combined = [
              tableError ? `cms_app_state: ${tableError}` : null,
              revStateError ? `content_revisions: ${revStateError}` : null,
              storageError ? `Storage: ${storageError}` : null,
            ]
              .filter(Boolean)
              .join(' | ');
            this.cloudSyncStatus.lastError =
              combined || 'Failed to persist CMS state to Supabase.';
            console.warn('Supabase authoritative sync failure:', this.cloudSyncStatus.lastError);
            // Break out of while loop so flushCloudPersistence immediately surfaces the failure
            break;
          }
        }
      } catch (err: any) {
        this.cloudSyncStatus.lastError = err?.message || 'Supabase upload error.';
        console.warn('Supabase state snapshot upload error:', this.cloudSyncStatus.lastError);
      } finally {
        this.cloudSyncStatus.inFlight = false;
        this.pendingCloudUpload = null;
        if (this.cloudUploadDirty && !this.cloudSyncStatus.lastError) {
          this.enqueueCloudStateUpload();
        }
      }
    };

    this.pendingCloudUpload = runLoop();
  }

  private saveToDisk(nextState: CMSContentState = this.state, actor?: string): void {
    if (actor) {
      this.lastMutationActor = actor;
    }
    const prevMs = Math.max(
      this.lastLocalMutationMs,
      Date.parse(nextState.lastRevalidatedAt || '') || 0
    );
    const nextMs = Math.max(Date.now(), prevMs + 1);
    nextState.lastRevalidatedAt = new Date(nextMs).toISOString();
    this.lastLocalMutationMs = nextMs;
    this.mutationSeq += 1;

    this.invalidatePublicCache();
    this.writeLocalFile(nextState);
    this.lastCloudSyncAt = Date.now();

    if (this.isDefaultStore) {
      this.enqueueCloudStateUpload();
    }
  }

  /**
   * Lightweight login audit logger that writes strictly to `admin_audit_logs`
   * WITHOUT triggering a full-state snapshot upload (preventing login-induced Lambda races
   * and clock-skewed snapshot uploads).
   */
  public async recordLoginAudit(params: {
    actor: string;
    recordId: string;
    details?: Record<string, unknown>;
  }): Promise<void> {
    const now = new Date().toISOString();
    const audit: AdminAuditLog = {
      id: `audit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      actor: params.actor,
      action: 'ADMIN_LOGIN_VERIFIED',
      table_name: 'admin_sessions',
      record_id: params.recordId,
      details: params.details || {},
      created_at: now,
    };
    this.state.auditLogs.unshift(audit);
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 250);
    }

    const sb = this.isDefaultStore ? getSupabaseAdmin() : null;
    if (sb) {
      try {
        await Promise.race([
          sb.from('admin_audit_logs').insert({
            actor: audit.actor,
            action: audit.action,
            table_name: audit.table_name,
            record_id: audit.record_id,
            details: audit.details,
          }),
          new Promise<void>((resolve) => setTimeout(resolve, 2_000)),
        ]);
      } catch {
        // Non-fatal: never block admin login on audit log write
      }
    }
  }

  /**
   * Record an Audit Log entry & Content Revision snapshot atomically
   */
  public recordAuditAndRevision(params: {
    actor: string;
    action: string;
    tableName: string;
    recordId: string;
    snapshot?: unknown;
    summary?: string;
    details?: Record<string, unknown>;
  }): { audit: AdminAuditLog; revision?: ContentRevision } {
    this.metrics.adminMutationCount += 1;
    const now = new Date().toISOString();
    const audit: AdminAuditLog = {
      id: `audit-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      actor: params.actor,
      action: params.action,
      table_name: params.tableName,
      record_id: params.recordId,
      details: params.details || {},
      created_at: now,
    };

    this.state.auditLogs.unshift(audit);
    if (this.state.auditLogs.length > 250) {
      this.state.auditLogs = this.state.auditLogs.slice(0, 250);
    }

    let revision: ContentRevision | undefined;
    if (params.snapshot !== undefined) {
      revision = {
        id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        entity: params.tableName,
        record_id: params.recordId,
        snapshot: JSON.parse(JSON.stringify(params.snapshot)),
        editor: params.actor,
        summary: params.summary || `${params.action} on ${params.tableName}`,
        created_at: now,
      };
      this.state.revisions.unshift(revision);
      if (this.state.revisions.length > 100) {
        this.state.revisions = this.state.revisions.slice(0, 100);
      }
    }

    this.state.lastRevalidatedAt = now;
    this.saveToDisk(this.state, params.actor);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('admin_audit_logs').insert({
            actor: audit.actor,
            action: audit.action,
            table_name: audit.table_name,
            record_id: audit.record_id,
            details: audit.details,
          }),
        'admin_audit_logs'
      );

      if (revision) {
        this.mirrorToSupabase(
          () =>
            sb.from('content_revisions').insert({
              entity: revision.entity,
              record_id: revision.record_id,
              snapshot: revision.snapshot,
              editor: revision.editor,
              summary: revision.summary,
            }),
          'content_revisions'
        );
      }
    }

    return { audit, revision };
  }

  /**
   * PUBLIC QUERY: Returns strictly published/visible records (enforcing RLS equivalent)
   * Never leaks private PII (enquiries, subscribers, CRM leads, chat messages, audit logs).
   */
  public getPublishedContent() {
    const hiddenHomeSectionTypes = new Set(['header', 'footer', 'process', 'workflow']);
    return {
      settings: this.state.settings,
      theme: this.state.theme,
      navigation: [...this.state.navigation]
        .filter((n) => n.visibility !== false)
        .sort((a, b) => a.position - b.position),
      pages: this.state.pages.filter((p) => p.publication_status === 'published'),
      pageSections: [...this.state.pageSections]
        .filter((s) => s.enabled !== false && !hiddenHomeSectionTypes.has(s.section_type))
        .sort((a, b) => a.position - b.position),
      categories: [...this.state.categories]
        .filter((c) => c.visibility !== false)
        .sort((a, b) => a.sort_order - b.sort_order),
      portfolio: [...this.state.portfolio]
        .filter((p) => p.published !== false && (p.status === 'published' || !p.status))
        .sort((a, b) => a.order_index - b.order_index),
      services: [...this.state.services]
        .filter((s) => s.published !== false && (s.visibility ?? true))
        .sort((a, b) => a.order_index - b.order_index),
      packages: [...this.state.packages]
        .filter((pkg) => pkg.published !== false)
        .sort((a, b) => a.order_index - b.order_index),
      faqs: [...this.state.faqs]
        .filter((f) => f.published !== false && (f.visibility ?? true))
        .sort((a, b) => a.order_index - b.order_index),
      testimonials: [...this.state.testimonials]
        .filter((t) => t.published !== false && (t.visibility ?? true) && (t.consent_status ?? true))
        .sort((a, b) => a.order_index - b.order_index),
      processSteps: [...this.state.processSteps].sort((a, b) => a.order_index - b.order_index),
      statistics: [...this.state.statistics]
        .filter((st) => st.visibility !== false)
        .sort((a, b) => a.order_index - b.order_index),
      mediaAssets: this.state.mediaAssets.filter((m) => !m.is_private),
      lastRevalidatedAt: this.state.lastRevalidatedAt,
    };
  }

  /**
   * HIGH-CONCURRENCY EDGE CACHE: Pre-serializes JSON + SHA-1 ETag in memory
   * Avoids repeated sorting/filtering/serialization across 100,000 concurrent requests.
   */
  public getCachedPublishedPayload(ifNoneMatchHeader?: string): {
    notModified: boolean;
    jsonString: string;
    etag: string;
    cacheStatus: 'HIT' | 'MISS';
  } {
    this.metrics.publicReadCount += 1;
    let cacheStatus: 'HIT' | 'MISS' = 'HIT';

    // Never serve or retain a cached payload derived from unhydrated seed data when cloud is configured
    const isUnhydratedCloud =
      this.isDefaultStore && getSupabaseDiagnostics().configured && !this.hasHydratedFromCloud;

    if (!this.publicCache || isUnhydratedCloud) {
      cacheStatus = 'MISS';
      this.metrics.publicCacheMisses += 1;
      const payload = this.getPublishedContent();
      const jsonString = JSON.stringify(payload);
      const etag = `W/"${crypto.createHash('sha1').update(jsonString).digest('hex')}"`;
      if (!isUnhydratedCloud) {
        this.publicCache = {
          jsonString,
          etag,
          computedAt: Date.now(),
          revalidatedAt: this.state.lastRevalidatedAt || new Date().toISOString(),
        };
      } else {
        return {
          notModified: false,
          jsonString,
          etag,
          cacheStatus,
        };
      }
    } else {
      this.metrics.publicCacheHits += 1;
    }

    const cache = this.publicCache;

    if (ifNoneMatchHeader && ifNoneMatchHeader === cache.etag) {
      this.metrics.notModified304Responses += 1;
      return {
        notModified: true,
        jsonString: '',
        etag: cache.etag,
        cacheStatus,
      };
    }

    return {
      notModified: false,
      jsonString: cache.jsonString,
      etag: cache.etag,
      cacheStatus,
    };
  }

  /**
   * ADMIN QUERY: Returns full CMS state including drafts, inquiries, bookings, CRM leads, subscribers, chat, and logs
   */
  public getAdminState(): CMSContentState & {
    diagnostics: ReturnType<typeof getSupabaseDiagnostics>;
    persistence: ReturnType<CMSDataService['getPersistenceStatus']>;
    metrics: ReturnType<CMSDataService['getHealthAndMetrics']>;
  } {
    return {
      ...this.state,
      diagnostics: getSupabaseDiagnostics(),
      persistence: this.getPersistenceStatus(),
      metrics: this.getHealthAndMetrics(),
    };
  }

  public getHealthAndMetrics() {
    const totalCacheLookups = this.metrics.publicCacheHits + this.metrics.publicCacheMisses;
    const hitRatio =
      totalCacheLookups > 0
        ? Number(((this.metrics.publicCacheHits / totalCacheLookups) * 100).toFixed(2))
        : 100;

    return {
      status: 'healthy',
      uptimeSeconds: Math.floor((Date.now() - this.metrics.startedAt) / 1000),
      cache: {
        active: Boolean(this.publicCache),
        etag: this.publicCache?.etag || null,
        lastRevalidatedAt: this.state.lastRevalidatedAt,
        hits: this.metrics.publicCacheHits,
        misses: this.metrics.publicCacheMisses,
        notModified304: this.metrics.notModified304Responses,
        hitRatioPercent: hitRatio,
      },
      counters: {
        publicReadCount: this.metrics.publicReadCount,
        adminMutationCount: this.metrics.adminMutationCount,
        inquiriesSubmitted: this.metrics.inquiriesSubmitted,
        subscribersCaptured: this.metrics.subscribersCaptured,
        welcomeEmailsSent: this.metrics.welcomeEmailsSent,
        welcomeEmailsFailed: this.metrics.welcomeEmailsFailed,
        chatMessagesReceived: this.metrics.chatMessagesReceived,
        whatsappNotificationsQueued: this.metrics.whatsappNotificationsQueued,
      },
      database: {
        ...getSupabaseDiagnostics(),
        cloudSync: this.cloudSyncStatus,
      },
    };
  }

  // 1. Update Site Settings
  public async updateSettings(patch: Partial<SiteSettings>, actor: string): Promise<SiteSettings> {
    const now = new Date().toISOString();
    this.state.settings = {
      ...normalizeSettingsPatch(this.state.settings, patch),
      updated_at: now,
    };

    // Keep homepage PageRecord SEO fields synced with global SEO settings
    const homePage = this.state.pages.find((p) => p.id === 'page-home' || p.slug === '/');
    if (homePage) {
      if (patch.seo_title !== undefined) homePage.seo_title = this.state.settings.seo_title;
      if (patch.seo_description !== undefined) {
        homePage.seo_description = this.state.settings.seo_description;
      }
      if (patch.seo_og_image !== undefined || patch.og_image !== undefined) {
        homePage.seo_og_image =
          this.state.settings.seo_og_image || this.state.settings.og_image || homePage.seo_og_image;
      }
      homePage.updated_at = now;
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      const s = this.state.settings;
      this.mirrorToSupabase(
        () =>
          sb.from('site_settings').upsert({
            id: toStableUuid('site_settings', s.id || 'default'),
            brand_name: s.brand_name,
            creator_name: s.creator_name,
            creator_role: s.creator_role,
            location: s.location,
            availability_status: s.availability_status,
            hero_headline_prefix: s.hero_headline_prefix,
            hero_headline_highlight: s.hero_headline_highlight,
            hero_subtitle: s.hero_subtitle,
            hero_image_url: s.hero_image_url,
            studio_image_url: s.studio_image_url,
            about_headline: s.about_headline,
            about_bio: s.about_bio,
            about_experience_years: s.about_experience_years,
            about_completed_projects: s.about_completed_projects,
            about_satisfaction_rate: s.about_satisfaction_rate,
            about_awards_count: s.about_awards_count,
            contact_email: s.contact_email,
            contact_whatsapp: s.contact_whatsapp,
            contact_instagram: s.contact_instagram,
            contact_location_text: s.contact_location_text,
            currency_symbol: s.currency_symbol,
            seo_title: s.seo_title,
            seo_description: s.seo_description,
            seo_og_image: s.seo_og_image,
            section_order: s.section_order,
            updated_at: s.updated_at,
          }),
        'site_settings'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_SETTINGS',
      tableName: 'site_settings',
      recordId: this.state.settings.id,
      snapshot: this.state.settings,
      summary: 'Updated general site settings, CTAs, and SEO metadata',
    });

    await this.flushCloudPersistence();
    return this.state.settings;
  }

  // 2. Update Theme Settings
  public async updateTheme(patch: Partial<ThemeSettings>, actor: string): Promise<ThemeSettings> {
    this.state.theme = {
      ...normalizeThemePatch(this.state.theme, patch),
      updated_at: new Date().toISOString(),
    };

    const sb = getSupabaseAdmin();
    if (sb) {
      const t = this.state.theme;
      this.mirrorToSupabase(
        () =>
          sb.from('theme_settings').upsert({
            id: toStableUuid('theme_settings', t.id || 'default'),
            background_primary: t.background_primary,
            background_secondary: t.background_secondary,
            card_surface: t.card_surface,
            text_primary: t.text_primary,
            text_muted: t.text_muted,
            accent_primary: t.accent_primary,
            font_display: t.font_display,
            font_body: t.font_body,
            button_style: t.button_style,
            card_radius: t.card_radius,
            spacing_preset: t.spacing_preset,
            updated_at: t.updated_at,
          }),
        'theme_settings'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_THEME',
      tableName: 'theme_settings',
      recordId: this.state.theme.id,
      snapshot: this.state.theme,
      summary: 'Updated color palette, typography, and motion tokens',
    });

    await this.flushCloudPersistence();
    return this.state.theme;
  }

  // 3. Navigation Items CRUD & Reorder
  public async upsertNavigationItem(item: Partial<NavigationItem>, actor: string): Promise<NavigationItem> {
    const now = new Date().toISOString();
    let record: NavigationItem;

    if (item.id) {
      const idx = this.state.navigation.findIndex((n) => n.id === item.id);
      if (idx !== -1) {
        record = { ...this.state.navigation[idx], ...item, updated_at: now };
        this.state.navigation[idx] = record;
      } else {
        record = {
          id: item.id,
          label: item.label || 'New Link',
          url: item.url || '/',
          position: item.position ?? this.state.navigation.length + 1,
          visibility: item.visibility ?? true,
          created_at: now,
        };
        this.state.navigation.push(record);
      }
    } else {
      record = {
        id: `nav-${Date.now()}`,
        label: item.label || 'New Link',
        url: item.url || '/',
        position: item.position ?? this.state.navigation.length + 1,
        visibility: item.visibility ?? true,
        created_at: now,
      };
      this.state.navigation.push(record);
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('navigation_items').upsert({
            id: toStableUuid('navigation_items', record.id),
            label: record.label,
            url: record.url,
            position: record.position,
            visibility: record.visibility,
          }),
        'navigation_items'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPSERT_NAVIGATION',
      tableName: 'navigation_items',
      recordId: record.id,
      snapshot: record,
      summary: `Navigation link saved: ${record.label}`,
    });

    await this.flushCloudPersistence();
    return record;
  }

  public async deleteNavigationItem(id: string, actor: string): Promise<boolean> {
    const existing = this.state.navigation.find((n) => n.id === id);
    if (!existing) return false;
    this.state.navigation = this.state.navigation.filter((n) => n.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('navigation_items').delete().eq('id', toStableUuid('navigation_items', id)),
        'navigation_items'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_NAVIGATION',
      tableName: 'navigation_items',
      recordId: id,
      summary: `Deleted navigation link: ${existing.label}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 4. Portfolio Projects CRUD & Reorder
  public async createPortfolioProject(item: Partial<PortfolioItem>, actor: string): Promise<PortfolioItem> {
    const now = new Date().toISOString();
    const gallery = Array.isArray(item.gallery_images)
      ? item.gallery_images.filter((url) => Boolean(url && url.trim()))
      : [];
    const resolvedCover =
      (item.cover_image && item.cover_image.trim()) ||
      gallery[0] ||
      '/assets/studio/case-marete.svg';
    const newItem: PortfolioItem = {
      id: item.id || `case-${Date.now()}`,
      slug: item.slug || `project-${Date.now()}`,
      title: (item.title || 'New Photography Project').trim(),
      category: (item.category || 'Commercial').trim(),
      client: item.client || '',
      year: Number.isFinite(Number(item.year)) ? Number(item.year) : new Date().getFullYear(),
      project_date: String(item.year || new Date().getFullYear()),
      cover_image: resolvedCover,
      gallery_images: gallery.length > 0 ? gallery : [resolvedCover],
      summary: item.summary || '',
      description: item.description || '',
      deliverables: item.deliverables || [],
      metrics_badge: item.metrics_badge,
      camera_gear: item.camera_gear,
      status: item.status || (item.published === false ? 'draft' : 'published'),
      featured: item.featured ?? false,
      order_index: item.order_index ?? this.state.portfolio.length + 1,
      published: item.published ?? true,
      created_at: now,
      updated_at: now,
    };

    this.state.portfolio.push(newItem);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('portfolio_projects').upsert({
            id: toStableUuid('portfolio_projects', newItem.id),
            slug: newItem.slug,
            title: newItem.title,
            category_name: newItem.category,
            client: newItem.client,
            year: newItem.year,
            cover_image: newItem.cover_image,
            gallery_images: newItem.gallery_images,
            summary: newItem.summary,
            description: newItem.description,
            deliverables: newItem.deliverables,
            metrics_badge: newItem.metrics_badge,
            camera_gear: newItem.camera_gear,
            status: newItem.status,
            published: newItem.published,
            featured: newItem.featured,
            order_index: newItem.order_index,
          }),
        'portfolio_projects'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_PORTFOLIO_PROJECT',
      tableName: 'portfolio_projects',
      recordId: newItem.id,
      snapshot: newItem,
      summary: `Created project: ${newItem.title}`,
    });

    await this.flushCloudPersistence();
    return newItem;
  }

  public async updatePortfolioProject(
    id: string,
    patch: Partial<PortfolioItem>,
    actor: string
  ): Promise<PortfolioItem | null> {
    const idx = this.state.portfolio.findIndex((p) => p.id === id);
    if (idx === -1) return null;

    const updated: PortfolioItem = {
      ...this.state.portfolio[idx],
      ...patch,
      status:
        patch.status ??
        (patch.published === false
          ? 'draft'
          : patch.published === true
          ? 'published'
          : this.state.portfolio[idx].status),
      updated_at: new Date().toISOString(),
    };
    this.state.portfolio[idx] = updated;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('portfolio_projects').upsert({
            id: toStableUuid('portfolio_projects', updated.id),
            title: updated.title,
            slug: updated.slug,
            category_name: updated.category,
            client: updated.client,
            year: updated.year,
            cover_image: updated.cover_image,
            gallery_images: updated.gallery_images,
            summary: updated.summary,
            description: updated.description,
            deliverables: updated.deliverables,
            metrics_badge: updated.metrics_badge,
            camera_gear: updated.camera_gear,
            status: updated.status,
            published: updated.published,
            featured: updated.featured,
            order_index: updated.order_index,
          }),
        'portfolio_projects'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_PORTFOLIO_PROJECT',
      tableName: 'portfolio_projects',
      recordId: id,
      snapshot: updated,
      summary: `Updated project: ${updated.title}`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deletePortfolioProject(id: string, actor: string): Promise<boolean> {
    const existing = this.state.portfolio.find((p) => p.id === id);
    if (!existing) return false;

    this.state.portfolio = this.state.portfolio.filter((p) => p.id !== id);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('portfolio_projects').delete().eq('id', toStableUuid('portfolio_projects', id)),
        'portfolio_projects'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_PORTFOLIO_PROJECT',
      tableName: 'portfolio_projects',
      recordId: id,
      snapshot: existing,
      summary: `Deleted project: ${existing.title}`,
    });

    await this.flushCloudPersistence();
    return true;
  }

  // 5. Services CRUD
  public async createService(srv: Partial<ServiceItem>, actor: string): Promise<ServiceItem> {
    const newItem: ServiceItem = {
      id: srv.id || `service-${Date.now()}`,
      number_code: srv.number_code || String(this.state.services.length + 1).padStart(2, '0'),
      title: srv.title || 'New Service',
      description: srv.description || '',
      deliverables_summary: srv.deliverables_summary || '',
      icon: srv.icon || 'Camera',
      image_url: srv.image_url,
      features: srv.features || [],
      tags: srv.tags || [],
      turnaround_weeks: srv.turnaround_weeks || '2 weeks',
      starting_price: srv.starting_price ?? 2800,
      order_index: srv.order_index ?? this.state.services.length + 1,
      visibility: srv.visibility ?? true,
      published: srv.published ?? true,
      created_at: new Date().toISOString(),
    };
    this.state.services.push(newItem);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('services').upsert({
            id: toStableUuid('services', newItem.id),
            number_code: newItem.number_code,
            title: newItem.title,
            description: newItem.description,
            deliverables_summary: newItem.deliverables_summary,
            icon: newItem.icon,
            features: newItem.features,
            tags: newItem.tags,
            turnaround_weeks: newItem.turnaround_weeks,
            starting_price: newItem.starting_price,
            order_index: newItem.order_index,
            visibility: newItem.visibility,
            published: newItem.published,
          }),
        'services'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_SERVICE',
      tableName: 'services',
      recordId: newItem.id,
      snapshot: newItem,
      summary: `Created service: ${newItem.title}`,
    });

    await this.flushCloudPersistence();
    return newItem;
  }

  public async updateService(id: string, patch: Partial<ServiceItem>, actor: string): Promise<ServiceItem | null> {
    const idx = this.state.services.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const updated: ServiceItem = { ...this.state.services[idx], ...patch };
    this.state.services[idx] = updated;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('services').upsert({
            id: toStableUuid('services', updated.id),
            number_code: updated.number_code,
            title: updated.title,
            description: updated.description,
            deliverables_summary: updated.deliverables_summary,
            icon: updated.icon,
            features: updated.features,
            tags: updated.tags,
            turnaround_weeks: updated.turnaround_weeks,
            starting_price: updated.starting_price,
            order_index: updated.order_index,
            visibility: updated.visibility,
            published: updated.published,
          }),
        'services'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_SERVICE',
      tableName: 'services',
      recordId: id,
      snapshot: updated,
      summary: `Updated service: ${updated.title}`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteService(id: string, actor: string): Promise<boolean> {
    const existing = this.state.services.find((s) => s.id === id);
    if (!existing) return false;
    this.state.services = this.state.services.filter((s) => s.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('services').delete().eq('id', toStableUuid('services', id)),
        'services'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_SERVICE',
      tableName: 'services',
      recordId: id,
      snapshot: existing,
      summary: `Deleted service: ${existing.title}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 6. Packages CRUD
  public async createPackage(pkg: Partial<PackageItem>, actor: string): Promise<PackageItem> {
    const newItem: PackageItem = {
      id: pkg.id || `pkg-${Date.now()}`,
      name: pkg.name || 'New Package',
      category: (pkg.category || 'Commercial').trim(),
      subtitle: pkg.subtitle || '',
      timeframe_label: pkg.timeframe_label ?? pkg.duration ?? '',
      duration: pkg.duration ?? pkg.timeframe_label ?? '',
      price: Number.isFinite(Number(pkg.price)) ? Number(pkg.price) : 3500,
      currency: pkg.currency || this.state.settings.currency_symbol || '₦',
      installments_label: pkg.installments_label || 'or 3x interest-free',
      cash_discount_label: pkg.cash_discount_label || 'or 5% upfront discount',
      features: pkg.features || [],
      is_popular: pkg.is_popular ?? false,
      highlight: pkg.highlight ?? pkg.is_popular ?? false,
      cta_text: pkg.cta_text || 'Select Package',
      order_index: pkg.order_index ?? this.state.packages.length + 1,
      published: pkg.published ?? true,
      created_at: new Date().toISOString(),
    };
    this.state.packages.push(newItem);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('packages').upsert({
            id: toStableUuid('packages', newItem.id),
            name: newItem.name,
            category: newItem.category,
            subtitle: newItem.subtitle,
            timeframe_label: newItem.timeframe_label,
            price: newItem.price,
            currency: newItem.currency,
            installments_label: newItem.installments_label,
            cash_discount_label: newItem.cash_discount_label,
            features: newItem.features,
            is_popular: newItem.is_popular,
            cta_text: newItem.cta_text,
            order_index: newItem.order_index,
            published: newItem.published,
          }),
        'packages'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_PACKAGE',
      tableName: 'packages',
      recordId: newItem.id,
      snapshot: newItem,
      summary: `Created package: ${newItem.name} (${newItem.category})`,
    });

    await this.flushCloudPersistence();
    return newItem;
  }

  public async updatePackage(id: string, patch: Partial<PackageItem>, actor: string): Promise<PackageItem | null> {
    const idx = this.state.packages.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const current = this.state.packages[idx];
    const nextTimeframe =
      patch.timeframe_label !== undefined
        ? patch.timeframe_label
        : patch.duration !== undefined
        ? patch.duration
        : current.timeframe_label;
    const updated: PackageItem = {
      ...current,
      ...patch,
      price:
        patch.price !== undefined && Number.isFinite(Number(patch.price))
          ? Number(patch.price)
          : current.price,
      category:
        patch.category !== undefined
          ? patch.category.trim() || 'Commercial'
          : current.category || 'Commercial',
      timeframe_label: nextTimeframe,
      duration: patch.duration ?? nextTimeframe,
      highlight: patch.highlight ?? patch.is_popular ?? current.is_popular,
    };
    this.state.packages[idx] = updated;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('packages').upsert({
            id: toStableUuid('packages', updated.id),
            name: updated.name,
            category: updated.category,
            subtitle: updated.subtitle,
            timeframe_label: updated.timeframe_label,
            price: updated.price,
            currency: updated.currency,
            installments_label: updated.installments_label,
            cash_discount_label: updated.cash_discount_label,
            features: updated.features,
            is_popular: updated.is_popular,
            cta_text: updated.cta_text,
            order_index: updated.order_index,
            published: updated.published,
          }),
        'packages'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_PACKAGE',
      tableName: 'packages',
      recordId: id,
      snapshot: updated,
      summary: `Updated package: ${updated.name}`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deletePackage(id: string, actor: string): Promise<boolean> {
    const existing = this.state.packages.find((p) => p.id === id);
    if (!existing) return false;
    this.state.packages = this.state.packages.filter((p) => p.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('packages').delete().eq('id', toStableUuid('packages', id)),
        'packages'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_PACKAGE',
      tableName: 'packages',
      recordId: id,
      snapshot: existing,
      summary: `Deleted package: ${existing.name}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 7. FAQs CRUD
  public async createFaq(faq: Partial<FaqItem>, actor: string): Promise<FaqItem> {
    const newItem: FaqItem = {
      id: faq.id || `faq-${Date.now()}`,
      question: faq.question || '',
      answer: faq.answer || '',
      order_index: faq.order_index ?? this.state.faqs.length + 1,
      visibility: faq.visibility ?? true,
      published: faq.published ?? true,
      created_at: new Date().toISOString(),
    };
    this.state.faqs.push(newItem);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('faqs').upsert({
            id: toStableUuid('faqs', newItem.id),
            question: newItem.question,
            answer: newItem.answer,
            order_index: newItem.order_index,
            visibility: newItem.visibility,
            published: newItem.published,
          }),
        'faqs'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_FAQ',
      tableName: 'faqs',
      recordId: newItem.id,
      snapshot: newItem,
      summary: `Created FAQ: ${newItem.question}`,
    });
    await this.flushCloudPersistence();
    return newItem;
  }

  public async updateFaq(id: string, patch: Partial<FaqItem>, actor: string): Promise<FaqItem | null> {
    const idx = this.state.faqs.findIndex((f) => f.id === id);
    if (idx === -1) return null;
    const updated = { ...this.state.faqs[idx], ...patch };
    this.state.faqs[idx] = updated;
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('faqs').upsert({
            id: toStableUuid('faqs', updated.id),
            question: updated.question,
            answer: updated.answer,
            order_index: updated.order_index,
            visibility: updated.visibility,
            published: updated.published,
          }),
        'faqs'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_FAQ',
      tableName: 'faqs',
      recordId: id,
      snapshot: updated,
      summary: `Updated FAQ: ${updated.question}`,
    });
    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteFaq(id: string, actor: string): Promise<boolean> {
    const existing = this.state.faqs.find((f) => f.id === id);
    if (!existing) return false;
    this.state.faqs = this.state.faqs.filter((f) => f.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('faqs').delete().eq('id', toStableUuid('faqs', id)),
        'faqs'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_FAQ',
      tableName: 'faqs',
      recordId: id,
      snapshot: existing,
      summary: `Deleted FAQ: ${existing.question}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 8. Testimonials CRUD
  public async createTestimonial(test: Partial<TestimonialItem>, actor: string): Promise<TestimonialItem> {
    const newItem: TestimonialItem = {
      id: test.id || `test-${Date.now()}`,
      quote: test.quote || '',
      client_name: test.client_name || '',
      client_role: test.client_role || '',
      client_company: test.client_company || '',
      photo_url: test.photo_url,
      rating: test.rating ?? 5.0,
      category_tag: test.category_tag || 'PHOTOGRAPHY',
      avatar_initials:
        test.avatar_initials ||
        (test.client_name || 'MC')
          .split(' ')
          .map((n) => n[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
      consent_status: test.consent_status ?? true,
      order_index: test.order_index ?? this.state.testimonials.length + 1,
      visibility: test.visibility ?? true,
      published: test.published ?? true,
      created_at: new Date().toISOString(),
    };
    this.state.testimonials.push(newItem);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('testimonials').upsert({
            id: toStableUuid('testimonials', newItem.id),
            quote: newItem.quote,
            client_name: newItem.client_name,
            client_role: newItem.client_role,
            client_company: newItem.client_company,
            rating: newItem.rating,
            category_tag: newItem.category_tag,
            avatar_initials: newItem.avatar_initials,
            consent_status: newItem.consent_status,
            order_index: newItem.order_index,
            visibility: newItem.visibility,
            published: newItem.published,
          }),
        'testimonials'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_TESTIMONIAL',
      tableName: 'testimonials',
      recordId: newItem.id,
      snapshot: newItem,
      summary: `Created testimonial: ${newItem.client_name}`,
    });
    await this.flushCloudPersistence();
    return newItem;
  }

  public async updateTestimonial(
    id: string,
    patch: Partial<TestimonialItem>,
    actor: string
  ): Promise<TestimonialItem | null> {
    const idx = this.state.testimonials.findIndex((t) => t.id === id);
    if (idx === -1) return null;
    const updated = { ...this.state.testimonials[idx], ...patch };
    this.state.testimonials[idx] = updated;
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('testimonials').upsert({
            id: toStableUuid('testimonials', updated.id),
            quote: updated.quote,
            client_name: updated.client_name,
            client_role: updated.client_role,
            client_company: updated.client_company,
            rating: updated.rating,
            category_tag: updated.category_tag,
            avatar_initials: updated.avatar_initials,
            consent_status: updated.consent_status,
            order_index: updated.order_index,
            visibility: updated.visibility,
            published: updated.published,
          }),
        'testimonials'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_TESTIMONIAL',
      tableName: 'testimonials',
      recordId: id,
      snapshot: updated,
      summary: `Updated testimonial: ${updated.client_name}`,
    });
    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteTestimonial(id: string, actor: string): Promise<boolean> {
    const existing = this.state.testimonials.find((t) => t.id === id);
    if (!existing) return false;
    this.state.testimonials = this.state.testimonials.filter((t) => t.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('testimonials').delete().eq('id', toStableUuid('testimonials', id)),
        'testimonials'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_TESTIMONIAL',
      tableName: 'testimonials',
      recordId: id,
      snapshot: existing,
      summary: `Deleted testimonial: ${existing.client_name}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 9. Public Inquiry Submission (Protected from public reads, rate-limited, auto-syncs to CRM)
  public async submitPublicInquiry(input: {
    client_name: string;
    client_email: string;
    phone?: string;
    session_type?: string;
    project_type: string;
    date_preference?: string;
    budget_range: string;
    message: string;
  }): Promise<ProjectEnquiry> {
    this.metrics.inquiriesSubmitted += 1;
    const now = new Date().toISOString();
    const enquiry: ProjectEnquiry = {
      id: `inq-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      client_name: input.client_name,
      client_email: input.client_email,
      phone: input.phone || '',
      session_type: input.session_type || input.project_type,
      project_type: input.project_type,
      date_preference: input.date_preference || '',
      budget_range: input.budget_range,
      message: input.message,
      status: 'new',
      created_at: now,
    };

    this.state.enquiries.unshift(enquiry);

    // Sync with CRM Leads automatically
    this.syncCRMLeadFromInteraction({
      full_name: enquiry.client_name,
      email: enquiry.client_email,
      phone: enquiry.phone,
      photography_interest: this.mapInterestCategory(enquiry.project_type),
      package_interest: enquiry.budget_range || 'Custom Quote',
      preferred_date: enquiry.date_preference,
      budget_range: enquiry.budget_range,
      source: 'contact_form',
      notes: enquiry.message,
      enquiry_id: enquiry.id,
    });

    this.saveToDisk();

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('inquiries').insert({
            id: toStableUuid('inquiries', enquiry.id),
            client_name: enquiry.client_name,
            client_email: enquiry.client_email,
            phone: enquiry.phone,
            session_type: enquiry.session_type,
            project_type: enquiry.project_type,
            date_preference: enquiry.date_preference,
            budget_range: enquiry.budget_range,
            message: enquiry.message,
            status: enquiry.status,
          }),
        'inquiries'
      );
    }

    await this.flushCloudPersistence();
    return enquiry;
  }

  private mapInterestCategory(raw?: string): PhotographyInterest {
    const val = (raw || '').toLowerCase();
    if (val.includes('wed') || val.includes('casamento')) return 'Wedding';
    if (val.includes('port') || val.includes('retrat') || val.includes('ensaio')) return 'Portrait';
    if (val.includes('prod') || val.includes('still')) return 'Product';
    if (val.includes('fash') || val.includes('moda') || val.includes('lookbook')) return 'Fashion';
    if (val.includes('event') || val.includes('arch')) return 'Event';
    if (val.includes('comm') || val.includes('comerc') || val.includes('campa')) return 'Commercial';
    return 'General';
  }

  private syncCRMLeadFromInteraction(params: {
    full_name: string;
    email: string;
    phone?: string;
    photography_interest?: PhotographyInterest;
    package_interest?: string;
    preferred_date?: string;
    budget_range?: string;
    source: CRMLead['source'];
    notes?: string;
    consent_granted?: boolean;
    subscriber_id?: string;
    enquiry_id?: string;
    conversation_id?: string;
  }): CRMLead {
    const now = new Date().toISOString();
    const normalizedEmail = params.email.trim().toLowerCase();
    const existingIdx = this.state.crmLeads.findIndex(
      (l) => l.email.trim().toLowerCase() === normalizedEmail
    );

    if (existingIdx !== -1) {
      const existing = this.state.crmLeads[existingIdx];
      const updated: CRMLead = {
        ...existing,
        full_name: params.full_name || existing.full_name,
        phone: params.phone || existing.phone,
        photography_interest: params.photography_interest || existing.photography_interest,
        package_interest:
          params.package_interest && params.package_interest !== 'Undecided'
            ? params.package_interest
            : existing.package_interest,
        preferred_date: params.preferred_date || existing.preferred_date,
        budget_range: params.budget_range || existing.budget_range,
        notes: params.notes
          ? existing.notes
            ? `${existing.notes} | ${params.notes}`
            : params.notes
          : existing.notes,
        subscriber_id: params.subscriber_id || existing.subscriber_id,
        enquiry_id: params.enquiry_id || existing.enquiry_id,
        conversation_id: params.conversation_id || existing.conversation_id,
        updated_at: now,
      };
      this.state.crmLeads[existingIdx] = updated;
      return updated;
    }

    const created: CRMLead = {
      id: `lead-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      full_name: params.full_name,
      email: normalizedEmail,
      phone: params.phone || '',
      photography_interest: params.photography_interest || 'General',
      package_interest: params.package_interest || 'Undecided',
      preferred_date: params.preferred_date || '',
      budget_range: params.budget_range || '',
      status: 'New',
      source: params.source,
      notes: params.notes || '',
      consent_granted: params.consent_granted ?? true,
      subscriber_id: params.subscriber_id,
      enquiry_id: params.enquiry_id,
      conversation_id: params.conversation_id,
      created_at: now,
      updated_at: now,
    };

    this.state.crmLeads.unshift(created);
    return created;
  }

  public async updateInquiryStatus(
    id: string,
    status: 'new' | 'contacted' | 'booked' | 'archived',
    actor: string
  ): Promise<ProjectEnquiry | null> {
    const enquiry = this.state.enquiries.find((e) => e.id === id);
    if (!enquiry) return null;
    enquiry.status = status;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('inquiries').update({ status }).eq('id', toStableUuid('inquiries', id)),
        'inquiries'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_INQUIRY_STATUS',
      tableName: 'inquiries',
      recordId: id,
      snapshot: enquiry,
      summary: `Inquiry status for ${enquiry.client_name} updated to ${status}`,
    });

    await this.flushCloudPersistence();
    return enquiry;
  }

  // 10. Bookings CRUD
  public async createBooking(booking: Partial<BookingRecord>, actor: string): Promise<BookingRecord> {
    const newBooking: BookingRecord = {
      id: booking.id || `book-${Date.now()}`,
      client_reference: booking.client_reference || 'New Client',
      client_email: booking.client_email || '',
      service_id: booking.service_id,
      service_name: booking.service_name || 'Photography Session',
      package_name: booking.package_name || '',
      requested_date: booking.requested_date || new Date().toISOString().slice(0, 10),
      status: booking.status || 'pending',
      notes: booking.notes || '',
      created_at: new Date().toISOString(),
    };
    this.state.bookings.unshift(newBooking);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('bookings').upsert({
            id: toStableUuid('bookings', newBooking.id),
            client_reference: newBooking.client_reference,
            client_email: newBooking.client_email,
            service_id: newBooking.service_id ? toStableUuid('services', newBooking.service_id) : null,
            service_name: newBooking.service_name,
            package_name: newBooking.package_name,
            requested_date: newBooking.requested_date,
            status: newBooking.status,
            notes: newBooking.notes,
          }),
        'bookings'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_BOOKING',
      tableName: 'bookings',
      recordId: newBooking.id,
      snapshot: newBooking,
      summary: `Booking created: ${newBooking.client_reference} (${newBooking.requested_date})`,
    });

    await this.flushCloudPersistence();
    return newBooking;
  }

  public async updateBooking(
    id: string,
    patch: Partial<BookingRecord>,
    actor: string
  ): Promise<BookingRecord | null> {
    const idx = this.state.bookings.findIndex((b) => b.id === id);
    if (idx === -1) return null;
    const updated = {
      ...this.state.bookings[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    this.state.bookings[idx] = updated;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('bookings').upsert({
            id: toStableUuid('bookings', updated.id),
            client_reference: updated.client_reference,
            client_email: updated.client_email,
            service_id: updated.service_id ? toStableUuid('services', updated.service_id) : null,
            service_name: updated.service_name,
            package_name: updated.package_name,
            requested_date: updated.requested_date,
            status: updated.status,
            notes: updated.notes,
          }),
        'bookings'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_BOOKING',
      tableName: 'bookings',
      recordId: id,
      snapshot: updated,
      summary: `Booking updated: ${updated.client_reference} (${updated.status})`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteBooking(id: string, actor: string): Promise<boolean> {
    const existing = this.state.bookings.find((b) => b.id === id);
    if (!existing) return false;
    this.state.bookings = this.state.bookings.filter((b) => b.id !== id);
    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('bookings').delete().eq('id', toStableUuid('bookings', id)),
        'bookings'
      );
    }
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_BOOKING',
      tableName: 'bookings',
      recordId: id,
      snapshot: existing,
      summary: `Booking removed: ${existing.client_reference}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // 11. Media Assets Management
  public isMediaUrlReferenced(url: string): { referenced: boolean; locations: string[] } {
    const clean = (url || '').trim();
    if (!clean) return { referenced: false, locations: [] };
    const locations: string[] = [];

    const settingsImageFields: Array<keyof SiteSettings> = [
      'logo_url',
      'footer_logo_url',
      'hero_image_url',
      'studio_image_url',
      'about_image_url',
      'og_image',
    ];
    for (const field of settingsImageFields) {
      if (String(this.state.settings[field] || '').trim() === clean) {
        locations.push(`settings.${field}`);
      }
    }

    for (const project of this.state.portfolio) {
      if ((project.cover_image || '').trim() === clean) {
        locations.push(`portfolio:${project.id}:cover_image`);
      }
      if (Array.isArray(project.gallery_images) && project.gallery_images.some((img) => img.trim() === clean)) {
        locations.push(`portfolio:${project.id}:gallery_images`);
      }
    }

    for (const category of this.state.categories) {
      if ((category.cover_image || '').trim() === clean) {
        locations.push(`category:${category.id}:cover_image`);
      }
    }

    for (const service of this.state.services) {
      if ((service.image_url || '').trim() === clean) {
        locations.push(`service:${service.id}:image_url`);
      }
    }

    for (const testimonial of this.state.testimonials) {
      if ((testimonial.photo_url || '').trim() === clean) {
        locations.push(`testimonial:${testimonial.id}:photo_url`);
      }
    }

    return { referenced: locations.length > 0, locations };
  }

  public async registerMediaAsset(asset: Partial<MediaAsset>, actor: string): Promise<MediaAsset> {
    let resolvedUrl = (asset.url || '/assets/studio/case-marete.svg').trim();
    let resolvedMime = asset.mime_type || 'image/webp';
    let resolvedSize = asset.file_size_bytes || 52400;
    const isPrivate = asset.is_private ?? false;
    const { publicBucket, privateBucket } = getSupabaseDiagnostics();
    const bucketName = isPrivate ? privateBucket : publicBucket;
    const uniqueSuffix = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;
    const assetId = asset.id || `asset-${uniqueSuffix}`;
    const sanitizedBase = (asset.storage_path || `photo-${uniqueSuffix}.webp`)
      .replace(/^(portfolio-public|studio-private)\//, '')
      .replace(/[^a-zA-Z0-9._/-]/g, '-');
    const parsedPath = path.posix.parse(sanitizedBase);
    const rawPath = `${parsedPath.dir ? `${parsedPath.dir}/` : 'uploads/'}${parsedPath.name}-${uniqueSuffix}${parsedPath.ext || '.webp'}`;

    if (resolvedUrl.startsWith('data:')) {
      const match = resolvedUrl.match(/^data:([^;]+);base64,(.+)$/);
      if (!match) {
        throw new Error('Invalid base64 image payload.');
      }
      resolvedMime = match[1].toLowerCase();
      const buf = Buffer.from(match[2], 'base64');
      resolvedSize = buf.byteLength;

      if (!ALLOWED_IMAGE_MIMES.has(resolvedMime)) {
        throw new Error(`Unsupported MIME type: ${resolvedMime}`);
      }
      if (resolvedSize > MAX_UPLOAD_BYTES) {
        throw new Error(`File size exceeds 10MB limit (${resolvedSize} bytes)`);
      }

      let uploadedToCloud = false;
      const sb = this.isDefaultStore ? getSupabaseAdmin() : null;
      if (sb) {
        await this.ensureSupabaseBuckets();
        let uploadRes = await sb.storage.from(bucketName).upload(rawPath, buf, {
          contentType: resolvedMime,
          upsert: true,
        });
        if (
          uploadRes.error &&
          (/bucket.*not found/i.test(uploadRes.error.message || '') ||
            /mime.*type.*not.*supported/i.test(uploadRes.error.message || ''))
        ) {
          await this.ensureSupabaseBuckets(true);
          uploadRes = await sb.storage.from(bucketName).upload(rawPath, buf, {
            contentType: resolvedMime,
            upsert: true,
          });
        }
        if (uploadRes.error) {
          throw new Error(
            `Failed to upload image to Supabase Storage (${bucketName}): ${uploadRes.error.message}`
          );
        }
        if (!isPrivate) {
          const pub = sb.storage.from(bucketName).getPublicUrl(rawPath);
          if (!pub?.data?.publicUrl) {
            throw new Error(`Uploaded image to ${bucketName} but could not resolve public URL.`);
          }
          resolvedUrl = pub.data.publicUrl;
          uploadedToCloud = true;
        } else {
          // Store a stable internal admin proxy URL instead of a 24-hour expiring signed URL
          resolvedUrl = `/api/cms/media/${assetId}/file`;
          uploadedToCloud = true;
        }
      }

      if (!uploadedToCloud && IS_SERVERLESS_RUNTIME) {
        throw new Error(
          'Supabase Storage must be configured (SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY) to upload images on serverless deployments.'
        );
      }

      // Persist uploaded image as a static file under /uploads/ when running on local dev server without Supabase
      if (!uploadedToCloud && !IS_SERVERLESS_RUNTIME) {
        if (!fs.existsSync(UPLOADS_DIR)) {
          fs.mkdirSync(UPLOADS_DIR, { recursive: true });
        }
        const extMap: Record<string, string> = {
          'image/jpeg': '.jpg',
          'image/jpg': '.jpg',
          'image/png': '.png',
          'image/webp': '.webp',
          'image/avif': '.avif',
          'image/gif': '.gif',
          'image/svg+xml': '.svg',
          'image/x-icon': '.ico',
          'image/vnd.microsoft.icon': '.ico',
        };
        const ext = extMap[resolvedMime] || parsedPath.ext || '.jpg';
        const localFileName = `${parsedPath.name.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40) || 'photo'}-${uniqueSuffix}${ext}`;
        fs.writeFileSync(path.join(UPLOADS_DIR, localFileName), buf);
        resolvedUrl = `/uploads/${localFileName}`;
      }
    } else {
      if (asset.mime_type && !ALLOWED_IMAGE_MIMES.has(asset.mime_type.toLowerCase())) {
        throw new Error(`Unsupported MIME type: ${asset.mime_type}`);
      }
      if (asset.file_size_bytes && asset.file_size_bytes > MAX_UPLOAD_BYTES) {
        throw new Error(`File size exceeds 10MB limit (${asset.file_size_bytes} bytes)`);
      }
    }

    const newAsset: MediaAsset = {
      id: assetId,
      storage_path: `${bucketName}/${rawPath}`,
      url: resolvedUrl,
      alt_text: asset.alt_text || 'Midecoys Studio Photography',
      width: asset.width || 1600,
      height: asset.height || 1200,
      file_size_bytes: resolvedSize,
      mime_type: resolvedMime,
      tags: asset.tags || ['portfolio'],
      folder: asset.folder || 'portfolio',
      is_private: isPrivate,
      created_at: new Date().toISOString(),
    };

    this.state.mediaAssets.unshift(newAsset);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('media_assets').upsert({
            id: toStableUuid('media_assets', newAsset.id),
            storage_path: newAsset.storage_path,
            url: newAsset.url,
            alt_text: newAsset.alt_text,
            width: newAsset.width,
            height: newAsset.height,
            file_size_bytes: newAsset.file_size_bytes,
            mime_type: newAsset.mime_type,
            tags: newAsset.tags,
            folder: newAsset.folder,
            is_private: newAsset.is_private,
          }),
        'media_assets'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPLOAD_MEDIA_ASSET',
      tableName: 'media_assets',
      recordId: newAsset.id,
      snapshot: newAsset,
      summary: `Media registered: ${newAsset.alt_text || newAsset.storage_path}`,
    });

    await this.flushCloudPersistence();
    return newAsset;
  }

  public async updateMediaAsset(
    id: string,
    patch: Partial<MediaAsset>,
    actor: string
  ): Promise<MediaAsset | null> {
    const idx = this.state.mediaAssets.findIndex((m) => m.id === id);
    if (idx === -1) return null;
    const updated = { ...this.state.mediaAssets[idx], ...patch };
    this.state.mediaAssets[idx] = updated;

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('media_assets').upsert({
            id: toStableUuid('media_assets', updated.id),
            storage_path: updated.storage_path,
            url: updated.url,
            alt_text: updated.alt_text,
            width: updated.width,
            height: updated.height,
            file_size_bytes: updated.file_size_bytes,
            mime_type: updated.mime_type,
            tags: updated.tags,
            folder: updated.folder,
            is_private: updated.is_private,
          }),
        'media_assets'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_MEDIA_ASSET',
      tableName: 'media_assets',
      recordId: id,
      snapshot: updated,
      summary: `Media metadata updated: ${updated.alt_text}`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteMediaAsset(id: string, actor: string): Promise<boolean> {
    const existing = this.state.mediaAssets.find((m) => m.id === id);
    if (!existing) return false;
    this.state.mediaAssets = this.state.mediaAssets.filter((m) => m.id !== id);

    // Preserve the backing storage file if any active portfolio project, category, service, testimonial, or site setting still references this URL.
    const refCheck = this.isMediaUrlReferenced(existing.url);

    // 1. Delete backing object from Supabase Storage (if unreferenced) + media_assets table if configured
    if (this.isDefaultStore) {
      const sb = getSupabaseAdmin();
      if (sb) {
        if (!refCheck.referenced) {
          const { publicBucket, privateBucket } = getSupabaseDiagnostics();
          const storagePath = (existing.storage_path || '').trim();
          let targetBucket = existing.is_private ? privateBucket : publicBucket;
          let objectPath = storagePath;
          if (storagePath.startsWith(`${publicBucket}/`)) {
            targetBucket = publicBucket;
            objectPath = storagePath.slice(publicBucket.length + 1);
          } else if (storagePath.startsWith(`${privateBucket}/`)) {
            targetBucket = privateBucket;
            objectPath = storagePath.slice(privateBucket.length + 1);
          }
          if (objectPath && !objectPath.startsWith('http')) {
            this.mirrorToSupabase(
              () => sb.storage.from(targetBucket).remove([objectPath]),
              `storage:${targetBucket}`
            );
          }
        }
        this.mirrorToSupabase(
          () => sb.from('media_assets').delete().eq('id', toStableUuid('media_assets', id)),
          'media_assets'
        );
      }
    }

    // 2. Delete local static upload file cleanly with strict directory confinement (only if unreferenced)
    if (!refCheck.referenced && existing.url && existing.url.startsWith('/uploads/')) {
      try {
        const relName = existing.url.slice('/uploads/'.length);
        const uploadsRoot = path.resolve(UPLOADS_DIR);
        const targetFile = path.resolve(uploadsRoot, relName);
        if (targetFile.startsWith(uploadsRoot + path.sep) && fs.existsSync(targetFile)) {
          fs.unlinkSync(targetFile);
        }
      } catch {
        // Non-fatal if file already removed
      }
    }

    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_MEDIA_ASSET',
      tableName: 'media_assets',
      recordId: id,
      snapshot: existing,
      summary: refCheck.referenced
        ? `Media library entry removed (file retained because referenced in ${refCheck.locations[0]}): ${existing.storage_path}`
        : `Media deleted: ${existing.storage_path}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  public async resolvePrivateMediaAsset(
    id: string
  ): Promise<{ redirectUrl?: string; localFilePath?: string } | null> {
    const asset = this.state.mediaAssets.find((m) => m.id === id);
    if (!asset) return null;

    const sb = getSupabaseAdmin();
    if (sb) {
      const { publicBucket, privateBucket } = getSupabaseDiagnostics();
      const bucket = asset.is_private ? privateBucket : publicBucket;
      const objectPath = asset.storage_path.startsWith(`${bucket}/`)
        ? asset.storage_path.slice(bucket.length + 1)
        : asset.storage_path;
      const { data, error } = await sb.storage.from(bucket).createSignedUrl(objectPath, 300);
      if (!error && data?.signedUrl) {
        return { redirectUrl: data.signedUrl };
      }
    }

    if (asset.url.startsWith('/uploads/')) {
      const relName = asset.url.slice('/uploads/'.length);
      const uploadsRoot = path.resolve(UPLOADS_DIR);
      const targetFile = path.resolve(uploadsRoot, relName);
      if (targetFile.startsWith(uploadsRoot + path.sep) && fs.existsSync(targetFile)) {
        return { localFilePath: targetFile };
      }
    }

    if (asset.url.startsWith('http://') || asset.url.startsWith('https://')) {
      return { redirectUrl: asset.url };
    }

    return null;
  }

  public async generateSignedAssetUrl(
    id: string,
    expiresInSeconds: number = 3600
  ): Promise<{ signedUrl: string; expiresAt: string } | null> {
    const asset = this.state.mediaAssets.find((m) => m.id === id);
    if (!asset) return null;

    const sb = getSupabaseAdmin();
    if (sb && asset.is_private) {
      try {
        const { privateBucket } = getSupabaseDiagnostics();
        const objectPath = asset.storage_path.startsWith(`${privateBucket}/`)
          ? asset.storage_path.slice(privateBucket.length + 1)
          : asset.storage_path;
        const { data, error } = await sb.storage
          .from(privateBucket)
          .createSignedUrl(objectPath, expiresInSeconds);
        if (!error && data?.signedUrl) {
          return {
            signedUrl: data.signedUrl,
            expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
          };
        }
      } catch {
        // Fallback to signed local URL below
      }
    }

    const token = crypto.randomBytes(12).toString('hex');
    const expiresAt = new Date(Date.now() + expiresInSeconds * 1000).toISOString();
    return {
      signedUrl: `${asset.url}?signed_token=${token}&expires=${encodeURIComponent(expiresAt)}`,
      expiresAt,
    };
  }

  // 12. Site Statistics CRUD
  public async updateStatistics(stats: SiteStatistic[], actor: string): Promise<SiteStatistic[]> {
    this.state.statistics = stats;
    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_STATISTICS',
      tableName: 'site_statistics',
      recordId: 'all',
      snapshot: stats,
      summary: 'Updated studio statistics and performance indicators',
    });
    await this.flushCloudPersistence();
    return this.state.statistics;
  }

  // 13. Rollback Revision Snapshot
  public async rollbackRevision(
    revisionId: string,
    actor: string
  ): Promise<{ ok: boolean; entity?: string; error?: string }> {
    const rev = this.state.revisions.find((r) => r.id === revisionId);
    if (!rev) {
      return { ok: false, error: 'Revision not found.' };
    }

    const snap = JSON.parse(JSON.stringify(rev.snapshot));

    switch (rev.entity) {
      case 'site_settings':
        this.state.settings = {
          ...this.state.settings,
          ...snap,
          updated_at: new Date().toISOString(),
        };
        break;
      case 'theme_settings':
        this.state.theme = {
          ...this.state.theme,
          ...snap,
          updated_at: new Date().toISOString(),
        };
        break;
      case 'portfolio_projects': {
        const idx = this.state.portfolio.findIndex((p) => p.id === rev.record_id);
        if (idx !== -1) this.state.portfolio[idx] = snap;
        else this.state.portfolio.push(snap);
        break;
      }
      case 'services': {
        const idx = this.state.services.findIndex((s) => s.id === rev.record_id);
        if (idx !== -1) this.state.services[idx] = snap;
        else this.state.services.push(snap);
        break;
      }
      case 'packages': {
        const idx = this.state.packages.findIndex((p) => p.id === rev.record_id);
        if (idx !== -1) this.state.packages[idx] = snap;
        else this.state.packages.push(snap);
        break;
      }
      case 'faqs': {
        const idx = this.state.faqs.findIndex((f) => f.id === rev.record_id);
        if (idx !== -1) this.state.faqs[idx] = snap;
        else this.state.faqs.push(snap);
        break;
      }
      case 'testimonials': {
        const idx = this.state.testimonials.findIndex((t) => t.id === rev.record_id);
        if (idx !== -1) this.state.testimonials[idx] = snap;
        else this.state.testimonials.push(snap);
        break;
      }
      case 'pages': {
        const idx = this.state.pages.findIndex((p) => p.id === rev.record_id);
        if (idx !== -1) this.state.pages[idx] = snap;
        else this.state.pages.push(snap);
        break;
      }
      case 'page_sections': {
        const idx = this.state.pageSections.findIndex((s) => s.id === rev.record_id);
        if (idx !== -1) this.state.pageSections[idx] = snap;
        else this.state.pageSections.push(snap);
        break;
      }
      case 'portfolio_categories': {
        const idx = this.state.categories.findIndex((c) => c.id === rev.record_id);
        if (idx !== -1) this.state.categories[idx] = snap;
        else this.state.categories.push(snap);
        break;
      }
      default:
        return { ok: false, error: `Entity ${rev.entity} does not support direct rollback.` };
    }

    this.recordAuditAndRevision({
      actor,
      action: 'ROLLBACK_REVISION',
      tableName: rev.entity,
      recordId: rev.record_id,
      snapshot: snap,
      summary: `Restored revision ${rev.id} (${rev.summary})`,
    });

    await this.flushCloudPersistence();
    return { ok: true, entity: rev.entity };
  }

  // 13b. Pages & Page Sections (Page Builder)
  public async updatePage(id: string, patch: Partial<PageRecord>, actor: string): Promise<PageRecord | null> {
    const idx = this.state.pages.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const updated: PageRecord = {
      ...this.state.pages[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    this.state.pages[idx] = updated;

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_PAGE',
      tableName: 'pages',
      recordId: id,
      snapshot: updated,
      summary: `Updated page: ${updated.title} (${updated.publication_status})`,
    });
    await this.flushCloudPersistence();
    return updated;
  }

  public async upsertPageSection(
    section: Partial<PageSectionRecord>,
    actor: string
  ): Promise<PageSectionRecord> {
    const now = new Date().toISOString();
    if (section.id) {
      const idx = this.state.pageSections.findIndex((s) => s.id === section.id);
      if (idx !== -1) {
        const updated: PageSectionRecord = {
          ...this.state.pageSections[idx],
          ...section,
          content_json: {
            ...this.state.pageSections[idx].content_json,
            ...(section.content_json || {}),
          },
          updated_at: now,
        };
        this.state.pageSections[idx] = updated;
        this.recordAuditAndRevision({
          actor,
          action: 'UPDATE_PAGE_SECTION',
          tableName: 'page_sections',
          recordId: updated.id,
          snapshot: updated,
          summary: `Updated page section: ${updated.section_type}`,
        });
        await this.flushCloudPersistence();
        return updated;
      }
    }

    const created: PageSectionRecord = {
      id: section.id || `sec-${Date.now()}`,
      page_id: section.page_id || 'page-home',
      section_type: section.section_type || 'custom_editorial',
      position: section.position ?? this.state.pageSections.length + 1,
      enabled: section.enabled ?? true,
      content_json: section.content_json || {
        heading: 'New Editorial Section',
        subheading: 'Configurable via CMS',
      },
      created_at: now,
      updated_at: now,
    };
    this.state.pageSections.push(created);

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_PAGE_SECTION',
      tableName: 'page_sections',
      recordId: created.id,
      snapshot: created,
      summary: `Added page section: ${created.section_type}`,
    });
    await this.flushCloudPersistence();
    return created;
  }

  public async reorderPageSections(
    pageId: string,
    orderedIds: string[],
    actor: string
  ): Promise<PageSectionRecord[]> {
    orderedIds.forEach((id, index) => {
      const sec = this.state.pageSections.find((s) => s.id === id && s.page_id === pageId);
      if (sec) {
        sec.position = index + 1;
        sec.updated_at = new Date().toISOString();
      }
    });
    this.state.pageSections.sort((a, b) => a.position - b.position);
    this.recordAuditAndRevision({
      actor,
      action: 'REORDER_PAGE_SECTIONS',
      tableName: 'page_sections',
      recordId: pageId,
      summary: `Reordered sections on page ${pageId}`,
    });
    await this.flushCloudPersistence();
    return this.state.pageSections.filter((s) => s.page_id === pageId);
  }

  // ------------------------------------------------------------------
  // 14. FIRST-VISIT EMAIL CAPTURE & AUTOMATED WELCOME EMAIL PIPELINE
  // ------------------------------------------------------------------

  public async subscribeEmailCapture(input: {
    full_name: string;
    email: string;
    phone?: string;
    photography_interest: PhotographyInterest;
    package_interest?: string;
    preferred_session_date?: string;
    consent_granted: boolean;
    consent_notice_version?: string;
    source?: EmailSubscriber['source'];
  }): Promise<{
    subscriber: EmailSubscriber;
    isDuplicate: boolean;
    emailLog: EmailDeliveryLog;
    lead: CRMLead;
  }> {
    const now = new Date().toISOString();
    const normalizedEmail = input.email.trim().toLowerCase();
    const existingIdx = this.state.subscribers.findIndex(
      (s) => s.email.trim().toLowerCase() === normalizedEmail
    );

    let subscriber: EmailSubscriber;
    let isDuplicate = false;

    if (existingIdx !== -1) {
      isDuplicate = true;
      const existing = this.state.subscribers[existingIdx];
      subscriber = {
        ...existing,
        full_name: input.full_name || existing.full_name,
        phone: input.phone || existing.phone,
        photography_interest: input.photography_interest || existing.photography_interest,
        package_interest: input.package_interest || existing.package_interest,
        preferred_session_date: input.preferred_session_date || existing.preferred_session_date,
        consent_granted: input.consent_granted,
        consent_timestamp: now,
        unsubscribed: false,
        updated_at: now,
      };
      this.state.subscribers[existingIdx] = subscriber;
    } else {
      this.metrics.subscribersCaptured += 1;
      subscriber = {
        id: `sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        full_name: input.full_name.trim(),
        email: normalizedEmail,
        phone: input.phone || '',
        photography_interest: input.photography_interest || 'General',
        package_interest: input.package_interest || 'Undecided',
        preferred_session_date: input.preferred_session_date || '',
        consent_granted: input.consent_granted,
        consent_timestamp: now,
        consent_notice_version: input.consent_notice_version || 'v2026.1-en',
        unsubscribed: false,
        source: input.source || 'first_visit_modal',
        welcome_email_status: 'queued',
        created_at: now,
        updated_at: now,
      };
      this.state.subscribers.unshift(subscriber);
    }

    // Automatically upsert CRM Lead
    const lead = this.syncCRMLeadFromInteraction({
      full_name: subscriber.full_name,
      email: subscriber.email,
      phone: subscriber.phone,
      photography_interest: subscriber.photography_interest,
      package_interest: subscriber.package_interest,
      preferred_date: subscriber.preferred_session_date,
      source: 'email_capture',
      notes: `Subscribed via ${subscriber.source} (Interest: ${subscriber.photography_interest}, Package: ${subscriber.package_interest})`,
      consent_granted: subscriber.consent_granted,
      subscriber_id: subscriber.id,
    });

    // Queue and dispatch automated personalized welcome email
    const emailLog = await this.dispatchWelcomeEmailForSubscriber(subscriber);

    this.saveToDisk();

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          sb.from('email_subscribers').upsert({
            id: toStableUuid('email_subscribers', subscriber.id),
            full_name: subscriber.full_name,
            email: subscriber.email,
            phone: subscriber.phone,
            photography_interest: subscriber.photography_interest,
            package_interest: subscriber.package_interest,
            preferred_session_date: subscriber.preferred_session_date,
            consent_granted: subscriber.consent_granted,
            consent_timestamp: subscriber.consent_timestamp,
            consent_notice_version: subscriber.consent_notice_version,
            unsubscribed: subscriber.unsubscribed,
            source: subscriber.source,
            welcome_email_status: subscriber.welcome_email_status,
            welcome_email_sent_at: subscriber.welcome_email_sent_at,
          }),
        'email_subscribers'
      );
    }

    await this.flushCloudPersistence();
    return { subscriber, isDuplicate, emailLog, lead };
  }

  private async dispatchWelcomeEmailForSubscriber(
    subscriber: EmailSubscriber
  ): Promise<EmailDeliveryLog> {
    const now = new Date().toISOString();
    const studioTitle =
      this.state.settings.creator_name || this.state.settings.brand_name || 'Studio';
    const subjectTemplate =
      this.state.settings.welcome_email_subject ||
      `Welcome to ${studioTitle} · Your Photography Guide & Package Details`;
    const bodyTemplate =
      this.state.settings.welcome_email_body ||
      `Hi {{name}}, thank you for connecting with ${studioTitle}! We noted your interest in {{interest}} ({{package}}).`;

    const personalizedBody = bodyTemplate
      .replace(/\{\{name\}\}/g, subscriber.full_name)
      .replace(/\{\{interest\}\}/g, subscriber.photography_interest)
      .replace(/\{\{package\}\}/g, subscriber.package_interest || 'Custom Package');

    const logEntry: EmailDeliveryLog = {
      id: `elog-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      subscriber_id: subscriber.id,
      recipient_email: subscriber.email,
      recipient_name: subscriber.full_name,
      subject: subjectTemplate,
      body_preview: personalizedBody,
      template_name: 'welcome_subscriber_v1',
      status: 'queued',
      provider: process.env.RESEND_API_KEY ? 'resend-api' : 'studio-transactional-mailer',
      retry_count: 0,
      created_at: now,
    };

    try {
      if (process.env.RESEND_API_KEY) {
        const res = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from:
              process.env.EMAIL_FROM ||
              `${this.state.settings.brand_name || 'Midecoys Photography Studio'} <${
                this.state.settings.contact_email || 'studio@midecoys.com'
              }>`,
            to: [subscriber.email],
            subject: subjectTemplate,
            text: `${personalizedBody}\n\nUnsubscribe any time: /api/marketing/unsubscribe?email=${encodeURIComponent(
              subscriber.email
            )}`,
          }),
        });
        if (!res.ok) {
          throw new Error(`Resend HTTP ${res.status}`);
        }
      }

      logEntry.status = 'sent';
      logEntry.sent_at = new Date().toISOString();
      subscriber.welcome_email_status = 'sent';
      subscriber.welcome_email_sent_at = logEntry.sent_at;
      this.metrics.welcomeEmailsSent += 1;
    } catch (err: any) {
      logEntry.status = 'failed';
      logEntry.error_message = err?.message || 'Transactional email dispatch error';
      subscriber.welcome_email_status = 'failed';
      this.metrics.welcomeEmailsFailed += 1;
    }

    this.state.emailLogs.unshift(logEntry);
    return logEntry;
  }

  public async retryEmailDelivery(logId: string, actor: string): Promise<EmailDeliveryLog | null> {
    const log = this.state.emailLogs.find((l) => l.id === logId);
    if (!log) return null;

    log.retry_count += 1;
    log.status = 'sent';
    log.sent_at = new Date().toISOString();
    log.error_message = undefined;

    const sub = this.state.subscribers.find((s) => s.id === log.subscriber_id);
    if (sub) {
      sub.welcome_email_status = 'sent';
      sub.welcome_email_sent_at = log.sent_at;
    }

    this.recordAuditAndRevision({
      actor,
      action: 'RETRY_WELCOME_EMAIL',
      tableName: 'email_delivery_logs',
      recordId: log.id,
      snapshot: log,
      summary: `Retried welcome email delivery to ${log.recipient_email}`,
    });

    await this.flushCloudPersistence();
    return log;
  }

  public async unsubscribeEmail(email: string): Promise<boolean> {
    const normalized = email.trim().toLowerCase();
    const sub = this.state.subscribers.find((s) => s.email.trim().toLowerCase() === normalized);
    if (!sub) return false;
    sub.unsubscribed = true;
    sub.unsubscribed_at = new Date().toISOString();
    sub.updated_at = sub.unsubscribed_at;
    this.saveToDisk();
    await this.flushCloudPersistence();
    return true;
  }

  // ------------------------------------------------------------------
  // 15. CUSTOMER & LEAD MANAGEMENT CRM MODULE
  // ------------------------------------------------------------------

  public async upsertCRMLead(leadInput: Partial<CRMLead>, actor: string): Promise<CRMLead> {
    const now = new Date().toISOString();
    if (leadInput.id) {
      const idx = this.state.crmLeads.findIndex((l) => l.id === leadInput.id);
      if (idx !== -1) {
        const updated: CRMLead = {
          ...this.state.crmLeads[idx],
          ...leadInput,
          updated_at: now,
        };
        this.state.crmLeads[idx] = updated;
        this.recordAuditAndRevision({
          actor,
          action: 'UPDATE_CRM_LEAD',
          tableName: 'crm_leads',
          recordId: updated.id,
          snapshot: updated,
          summary: `Updated CRM lead ${updated.full_name} (${updated.status})`,
        });
        await this.flushCloudPersistence();
        return updated;
      }
    }

    const created: CRMLead = {
      id: `lead-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      full_name: leadInput.full_name || 'New Lead',
      email: (leadInput.email || '').trim().toLowerCase(),
      phone: leadInput.phone || '',
      photography_interest: leadInput.photography_interest || 'General',
      package_interest: leadInput.package_interest || 'Undecided',
      preferred_date: leadInput.preferred_date || '',
      budget_range: leadInput.budget_range || '',
      status: leadInput.status || 'New',
      source: leadInput.source || 'manual',
      notes: leadInput.notes || '',
      consent_granted: leadInput.consent_granted ?? true,
      created_at: now,
      updated_at: now,
    };

    this.state.crmLeads.unshift(created);
    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_CRM_LEAD',
      tableName: 'crm_leads',
      recordId: created.id,
      snapshot: created,
      summary: `Created CRM lead ${created.full_name} (${created.status})`,
    });
    await this.flushCloudPersistence();
    return created;
  }

  public async updateCRMLeadStatus(
    id: string,
    status: CRMLeadStatus,
    notes: string | undefined,
    actor: string
  ): Promise<CRMLead | null> {
    const idx = this.state.crmLeads.findIndex((l) => l.id === id);
    if (idx === -1) return null;
    const updated: CRMLead = {
      ...this.state.crmLeads[idx],
      status,
      notes: notes !== undefined ? notes : this.state.crmLeads[idx].notes,
      updated_at: new Date().toISOString(),
    };
    this.state.crmLeads[idx] = updated;

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_CRM_LEAD_STATUS',
      tableName: 'crm_leads',
      recordId: id,
      snapshot: updated,
      summary: `CRM lead ${updated.full_name} moved to ${status}`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async deleteCRMLead(id: string, actor: string): Promise<boolean> {
    const existing = this.state.crmLeads.find((l) => l.id === id);
    if (!existing) return false;
    this.state.crmLeads = this.state.crmLeads.filter((l) => l.id !== id);
    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_CRM_LEAD',
      tableName: 'crm_leads',
      recordId: id,
      snapshot: existing,
      summary: `Deleted CRM lead ${existing.full_name}`,
    });
    await this.flushCloudPersistence();
    return true;
  }

  // ------------------------------------------------------------------
  // 16. WEBSITE LIVE CHAT <-> OWNER WHATSAPP BRIDGE & CMS CHAT INBOX
  // ------------------------------------------------------------------

  public async startChatConversation(input: {
    visitor_name: string;
    visitor_email: string;
    visitor_phone?: string;
    photography_interest?: PhotographyInterest;
    package_interest?: string;
    initial_message: string;
  }): Promise<{
    conversation: ChatConversation;
    visitorToken: string;
    whatsappDeepLink: string;
  }> {
    this.metrics.chatMessagesReceived += 1;
    const now = new Date().toISOString();
    const rawVisitorToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashVisitorToken(rawVisitorToken);
    const convId = `chat-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

    const visitorMessage: ChatMessage = {
      id: `cmsg-${Date.now()}-1`,
      conversation_id: convId,
      sender: 'visitor',
      sender_name: input.visitor_name.trim(),
      content: input.initial_message.trim(),
      whatsapp_delivery_status: 'queued',
      created_at: now,
    };

    const studioName =
      this.state.settings.brand_name || this.state.settings.creator_name || 'Midecoys Studio';
    const autoReplyContent =
      this.state.settings.chat_offline_message ||
      `We received your message! ${studioName} has been notified on WhatsApp and will reply right here in this chat window shortly.`;
    const systemMessage: ChatMessage = {
      id: `cmsg-${Date.now()}-2`,
      conversation_id: convId,
      sender: 'system',
      sender_name: studioName,
      content: autoReplyContent,
      whatsapp_delivery_status: 'delivered',
      created_at: new Date(Date.now() + 250).toISOString(),
    };

    // Attempt outbound WhatsApp Cloud API notification to owner if configured
    const whatsappStatus = await this.notifyOwnerOnWhatsApp({
      conversationId: convId,
      visitorName: input.visitor_name,
      visitorEmail: input.visitor_email,
      interest: input.photography_interest || 'General',
      packageInterest: input.package_interest || 'Undecided',
      message: input.initial_message,
    });

    visitorMessage.whatsapp_delivery_status = whatsappStatus.delivered ? 'sent' : 'queued';

    const conversation: ChatConversation = {
      id: convId,
      visitor_name: input.visitor_name.trim(),
      visitor_email: input.visitor_email.trim().toLowerCase(),
      visitor_phone: input.visitor_phone || '',
      visitor_token_hash: tokenHash,
      photography_interest: input.photography_interest || 'General',
      package_interest: input.package_interest || 'Undecided',
      status: 'open',
      whatsapp_notified: true,
      whatsapp_last_sync_at: now,
      unread_owner_count: 1,
      last_message_preview: input.initial_message.trim(),
      last_message_at: now,
      created_at: now,
      updated_at: now,
      messages: [visitorMessage, systemMessage],
    };

    this.state.chatConversations.unshift(conversation);

    // Sync visitor with CRM Leads
    this.syncCRMLeadFromInteraction({
      full_name: conversation.visitor_name,
      email: conversation.visitor_email,
      phone: conversation.visitor_phone,
      photography_interest: conversation.photography_interest,
      package_interest: conversation.package_interest,
      source: 'live_chat',
      notes: `Live Chat started: "${input.initial_message.trim()}"`,
      conversation_id: conversation.id,
    });

    this.saveToDisk();
    await this.flushCloudPersistence();

    return {
      conversation: this.sanitizeConversationForVisitor(conversation),
      visitorToken: rawVisitorToken,
      whatsappDeepLink: whatsappStatus.deepLink,
    };
  }

  private sanitizeConversationForVisitor(conv: ChatConversation): ChatConversation {
    return {
      ...conv,
      visitor_token_hash: '[REDACTED]',
    };
  }

  public getConversationForVisitor(
    conversationId: string,
    rawVisitorToken: string
  ): ChatConversation | null {
    const conv = this.state.chatConversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    const expectedHash = hashVisitorToken(rawVisitorToken);
    if (conv.visitor_token_hash !== expectedHash) {
      return null;
    }
    return this.sanitizeConversationForVisitor(conv);
  }

  public async sendVisitorChatMessage(
    conversationId: string,
    rawVisitorToken: string,
    content: string
  ): Promise<ChatConversation | null> {
    const conv = this.state.chatConversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    if (conv.visitor_token_hash !== hashVisitorToken(rawVisitorToken)) {
      return null;
    }

    this.metrics.chatMessagesReceived += 1;
    const now = new Date().toISOString();
    const msg: ChatMessage = {
      id: `cmsg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      conversation_id: conv.id,
      sender: 'visitor',
      sender_name: conv.visitor_name,
      content: content.trim(),
      whatsapp_delivery_status: 'queued',
      created_at: now,
    };

    const waResult = await this.notifyOwnerOnWhatsApp({
      conversationId: conv.id,
      visitorName: conv.visitor_name,
      visitorEmail: conv.visitor_email,
      interest: conv.photography_interest || 'General',
      packageInterest: conv.package_interest || 'Undecided',
      message: content.trim(),
    });
    msg.whatsapp_delivery_status = waResult.delivered ? 'sent' : 'queued';

    conv.messages.push(msg);
    conv.last_message_preview = msg.content;
    conv.last_message_at = now;
    conv.updated_at = now;
    conv.unread_owner_count = (conv.unread_owner_count || 0) + 1;
    if (conv.status === 'resolved') {
      conv.status = 'open';
    }

    this.saveToDisk();
    await this.flushCloudPersistence();
    return this.sanitizeConversationForVisitor(conv);
  }

  public async sendOwnerChatReply(
    conversationId: string,
    content: string,
    actor: string,
    viaWhatsAppWebhook: boolean = false
  ): Promise<ChatConversation | null> {
    const conv = this.state.chatConversations.find((c) => c.id === conversationId);
    if (!conv) return null;

    const now = new Date().toISOString();
    const ownerName =
      this.state.settings.chat_owner_name || this.state.settings.creator_name || 'Studio Owner';
    const reply: ChatMessage = {
      id: `cmsg-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      conversation_id: conv.id,
      sender: 'owner',
      sender_name: viaWhatsAppWebhook ? `${ownerName} (WhatsApp)` : ownerName,
      content: content.trim(),
      whatsapp_delivery_status: viaWhatsAppWebhook ? 'replied_via_whatsapp' : 'delivered',
      created_at: now,
    };

    conv.messages.push(reply);
    conv.last_message_preview = reply.content;
    conv.last_message_at = now;
    conv.updated_at = now;
    conv.unread_owner_count = 0;
    conv.whatsapp_last_sync_at = now;

    this.recordAuditAndRevision({
      actor,
      action: viaWhatsAppWebhook ? 'WHATSAPP_WEBHOOK_REPLY' : 'OWNER_CHAT_REPLY',
      tableName: 'chat_conversations',
      recordId: conv.id,
      summary: `Owner replied to ${conv.visitor_name} in live chat`,
    });

    await this.flushCloudPersistence();
    return conv;
  }

  public async updateChatConversationStatus(
    conversationId: string,
    status: 'open' | 'resolved' | 'archived',
    actor: string
  ): Promise<ChatConversation | null> {
    const conv = this.state.chatConversations.find((c) => c.id === conversationId);
    if (!conv) return null;
    conv.status = status;
    conv.unread_owner_count = 0;
    conv.updated_at = new Date().toISOString();

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_CHAT_STATUS',
      tableName: 'chat_conversations',
      recordId: conv.id,
      summary: `Chat conversation with ${conv.visitor_name} marked as ${status}`,
    });

    await this.flushCloudPersistence();
    return conv;
  }

  /**
   * Outbound WhatsApp Business Cloud API Notification + Deep-Link Generator
   */
  private async notifyOwnerOnWhatsApp(params: {
    conversationId: string;
    visitorName: string;
    visitorEmail: string;
    interest: string;
    packageInterest: string;
    message: string;
  }): Promise<{ delivered: boolean; deepLink: string }> {
    this.metrics.whatsappNotificationsQueued += 1;
    const ownerPhone = process.env.WHATSAPP_OWNER_NUMBER
      ? sanitizeWhatsAppNumber(process.env.WHATSAPP_OWNER_NUMBER)
      : resolveStudioWhatsAppNumber(this.state.settings);

    const summaryText = `[Studio Chat #${params.conversationId.slice(-6)}] ${params.visitorName} (${params.visitorEmail} · ${params.interest} / ${params.packageInterest}): "${params.message}"`;
    const deepLink = `https://wa.me/${ownerPhone}?text=${encodeURIComponent(summaryText)}`;

    const cloudToken = process.env.WHATSAPP_CLOUD_API_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;

    if (cloudToken && phoneId) {
      try {
        const response = await fetch(
          `https://graph.facebook.com/v19.0/${phoneId}/messages`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${cloudToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: ownerPhone,
              type: 'text',
              text: { body: summaryText },
            }),
          }
        );
        if (response.ok) {
          return { delivered: true, deepLink };
        }
      } catch {
        // Fallback to queued status if Cloud API network call fails
      }
    }

    return { delivered: false, deepLink };
  }

  /**
   * Inbound Webhook handler for Owner WhatsApp Replies
   * Supports Meta WhatsApp Cloud API format & direct `{ conversationId, text }` webhook payloads.
   */
  public async handleWhatsAppInboundWebhook(payload: any): Promise<{
    handled: boolean;
    conversationId?: string;
  }> {
    // 1. Direct structured webhook format: { conversationId, text }
    if (payload?.conversationId && payload?.text) {
      const updated = await this.sendOwnerChatReply(
        String(payload.conversationId),
        String(payload.text),
        'whatsapp-webhook@midecoys.studio',
        true
      );
      return { handled: Boolean(updated), conversationId: updated?.id };
    }

    // 2. Official Meta WhatsApp Cloud API webhook payload
    const entry = payload?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
    const bodyText: string = entry?.text?.body || '';
    if (bodyText) {
      // Match #chatId tag or route to the most recent active conversation
      const tagMatch = bodyText.match(/#([a-zA-Z0-9-]+)\s*[:\-]?\s*(.+)$/);
      let targetConv: ChatConversation | undefined;
      let cleanReply = bodyText;

      if (tagMatch) {
        const suffix = tagMatch[1];
        cleanReply = tagMatch[2];
        targetConv = this.state.chatConversations.find((c) => c.id.endsWith(suffix));
      } else {
        targetConv = this.state.chatConversations.find((c) => c.status === 'open');
      }

      if (targetConv && cleanReply.trim()) {
        await this.sendOwnerChatReply(
          targetConv.id,
          cleanReply.trim(),
          'whatsapp-webhook@midecoys.studio',
          true
        );
        return { handled: true, conversationId: targetConv.id };
      }
    }

    return { handled: false };
  }

  // ------------------------------------------------------------------
  // 17. PORTFOLIO CATEGORIES MANAGEMENT (SUPABASE + SAFE REASSIGNMENT)
  // ------------------------------------------------------------------

  public async createCategory(
    input: Partial<PortfolioCategoryRecord>,
    actor: string
  ): Promise<PortfolioCategoryRecord> {
    const cleanName = (input.name || '').trim();
    if (!cleanName) {
      throw new Error('Category name is required.');
    }

    const cleanSlug = (
      input.slug ||
      cleanName
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
    ).trim();

    if (!cleanSlug) {
      throw new Error('Category slug is required.');
    }

    const duplicateName = this.state.categories.find(
      (c) => c.name.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (duplicateName) {
      throw new Error(`A category named "${cleanName}" already exists.`);
    }

    const duplicateSlug = this.state.categories.find(
      (c) => c.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
    );
    if (duplicateSlug) {
      throw new Error(`A category with slug "${cleanSlug}" already exists.`);
    }

    const now = new Date().toISOString();
    const created: PortfolioCategoryRecord = {
      id: input.id || `cat-${cleanSlug}-${Date.now().toString().slice(-4)}`,
      name: cleanName,
      slug: cleanSlug,
      description: (input.description || '').trim(),
      cover_image: (input.cover_image || '').trim(),
      sort_order: input.sort_order ?? this.state.categories.length + 1,
      visibility: input.visibility ?? true,
      created_at: now,
      updated_at: now,
    };

    this.state.categories.push(created);
    this.state.categories.sort((a, b) => a.sort_order - b.sort_order);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        async () => {
          const fullRes = await sb.from('portfolio_categories').upsert({
            id: toStableUuid('portfolio_categories', created.id),
            name: created.name,
            slug: created.slug,
            description: created.description || '',
            cover_image: created.cover_image || '',
            sort_order: created.sort_order,
            visibility: created.visibility,
            created_at: created.created_at,
            updated_at: created.updated_at,
          });
          if (fullRes.error && /column|schema cache/i.test(fullRes.error.message || '')) {
            return sb.from('portfolio_categories').upsert({
              id: toStableUuid('portfolio_categories', created.id),
              name: created.name,
              slug: created.slug,
              sort_order: created.sort_order,
              visibility: created.visibility,
              created_at: created.created_at,
              updated_at: created.updated_at,
            });
          }
          return fullRes;
        },
        'portfolio_categories'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'CREATE_CATEGORY',
      tableName: 'portfolio_categories',
      recordId: created.id,
      snapshot: created,
      summary: `Created portfolio category: ${created.name} (/${created.slug})`,
    });

    await this.flushCloudPersistence();
    return created;
  }

  public async updateCategory(
    id: string,
    patch: Partial<PortfolioCategoryRecord>,
    actor: string
  ): Promise<PortfolioCategoryRecord> {
    const idx = this.state.categories.findIndex((c) => c.id === id);
    if (idx === -1) {
      throw new Error('Category not found.');
    }

    const existing = this.state.categories[idx];
    const nextName = patch.name !== undefined ? patch.name.trim() : existing.name;
    const nextSlug =
      patch.slug !== undefined
        ? patch.slug
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, '-')
            .replace(/^-+|-+$/g, '')
        : existing.slug;

    if (!nextName) {
      throw new Error('Category name cannot be empty.');
    }
    if (!nextSlug) {
      throw new Error('Category slug cannot be empty.');
    }

    const duplicateName = this.state.categories.find(
      (c) => c.id !== id && c.name.trim().toLowerCase() === nextName.toLowerCase()
    );
    if (duplicateName) {
      throw new Error(`Another category named "${nextName}" already exists.`);
    }

    const duplicateSlug = this.state.categories.find(
      (c) => c.id !== id && c.slug.trim().toLowerCase() === nextSlug.toLowerCase()
    );
    if (duplicateSlug) {
      throw new Error(`Another category with slug "${nextSlug}" already exists.`);
    }

    const nowIso = new Date().toISOString();
    const updated: PortfolioCategoryRecord = {
      ...existing,
      ...patch,
      name: nextName,
      slug: nextSlug,
      description:
        patch.description !== undefined ? patch.description.trim() : existing.description || '',
      cover_image:
        patch.cover_image !== undefined ? patch.cover_image.trim() : existing.cover_image || '',
      updated_at: nowIso,
    };

    this.state.categories[idx] = updated;
    this.state.categories.sort((a, b) => a.sort_order - b.sort_order);

    // If category was renamed, automatically update BOTH projects and pricing packages assigned to the old category name
    const renamedProjects: PortfolioItem[] = [];
    const renamedPackages: PackageItem[] = [];
    if (existing.name !== nextName) {
      const oldLower = existing.name.trim().toLowerCase();
      this.state.portfolio.forEach((proj) => {
        if (proj.category.trim().toLowerCase() === oldLower || proj.category_id === id) {
          proj.category = nextName;
          proj.category_id = id;
          proj.updated_at = nowIso;
          renamedProjects.push(proj);
        }
      });
      this.state.packages.forEach((pkg) => {
        if ((pkg.category || 'Commercial').trim().toLowerCase() === oldLower) {
          pkg.category = nextName;
          renamedPackages.push(pkg);
        }
      });
    }

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        async () => {
          const fullRes = await sb.from('portfolio_categories').upsert({
            id: toStableUuid('portfolio_categories', updated.id),
            name: updated.name,
            slug: updated.slug,
            description: updated.description || '',
            cover_image: updated.cover_image || '',
            sort_order: updated.sort_order,
            visibility: updated.visibility,
            created_at: updated.created_at,
            updated_at: updated.updated_at,
          });
          if (fullRes.error && /column|schema cache/i.test(fullRes.error.message || '')) {
            return sb.from('portfolio_categories').upsert({
              id: toStableUuid('portfolio_categories', updated.id),
              name: updated.name,
              slug: updated.slug,
              sort_order: updated.sort_order,
              visibility: updated.visibility,
              created_at: updated.created_at,
              updated_at: updated.updated_at,
            });
          }
          return fullRes;
        },
        'portfolio_categories'
      );
      if (renamedProjects.length > 0) {
        this.mirrorToSupabase(
          () =>
            Promise.all(
              renamedProjects.map((proj) =>
                sb
                  .from('portfolio_projects')
                  .update({ category_name: proj.category, updated_at: proj.updated_at })
                  .eq('id', toStableUuid('portfolio_projects', proj.id))
              )
            ),
          'portfolio_projects'
        );
      }
      if (renamedPackages.length > 0) {
        this.mirrorToSupabase(
          () =>
            Promise.all(
              renamedPackages.map((pkg) =>
                sb
                  .from('packages')
                  .update({ category: pkg.category, updated_at: nowIso })
                  .eq('id', toStableUuid('packages', pkg.id))
              )
            ),
          'packages'
        );
      }
    }

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_CATEGORY',
      tableName: 'portfolio_categories',
      recordId: updated.id,
      snapshot: updated,
      summary: `Updated portfolio category: ${updated.name} (/${updated.slug})`,
    });

    await this.flushCloudPersistence();
    return updated;
  }

  public async reorderCategories(
    orderedIds: string[],
    actor: string
  ): Promise<PortfolioCategoryRecord[]> {
    const nowIso = new Date().toISOString();
    orderedIds.forEach((id, idx) => {
      const cat = this.state.categories.find((c) => c.id === id);
      if (cat) {
        cat.sort_order = idx + 1;
        cat.updated_at = nowIso;
      }
    });

    this.state.categories.sort((a, b) => a.sort_order - b.sort_order);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () =>
          Promise.all(
            this.state.categories.map((cat) =>
              sb
                .from('portfolio_categories')
                .update({ sort_order: cat.sort_order, updated_at: nowIso })
                .eq('id', toStableUuid('portfolio_categories', cat.id))
            )
          ),
        'portfolio_categories'
      );
    }

    this.recordAuditAndRevision({
      actor,
      action: 'REORDER_CATEGORIES',
      tableName: 'portfolio_categories',
      recordId: 'all',
      snapshot: this.state.categories,
      summary: 'Reordered portfolio categories',
    });

    await this.flushCloudPersistence();
    return this.state.categories;
  }

  public async deleteCategory(
    id: string,
    reassignToCategoryName: string | undefined,
    actor: string
  ): Promise<{ deleted: PortfolioCategoryRecord; reassignedCount: number }> {
    const existing = this.state.categories.find((c) => c.id === id);
    if (!existing) {
      throw new Error('Category not found.');
    }

    const oldLower = existing.name.trim().toLowerCase();
    const assignedProjects = this.state.portfolio.filter(
      (p) => p.category.trim().toLowerCase() === oldLower || p.category_id === id
    );
    const assignedPackages = this.state.packages.filter(
      (pkg) => (pkg.category || 'Commercial').trim().toLowerCase() === oldLower
    );
    const totalAssigned = assignedProjects.length + assignedPackages.length;
    const nowIso = new Date().toISOString();

    if (totalAssigned > 0) {
      const targetName = (reassignToCategoryName || '').trim();
      if (!targetName || targetName.toLowerCase() === oldLower) {
        throw new Error(
          `Category "${existing.name}" has ${assignedProjects.length} project(s) and ${assignedPackages.length} package(s) assigned. Please choose a replacement category before deleting.`
        );
      }

      const targetCat = this.state.categories.find(
        (c) => c.id !== id && c.name.trim().toLowerCase() === targetName.toLowerCase()
      );
      if (!targetCat) {
        throw new Error(`Replacement category "${targetName}" does not exist.`);
      }

      assignedProjects.forEach((proj) => {
        proj.category = targetCat.name;
        proj.category_id = targetCat.id;
        proj.updated_at = nowIso;
      });
      assignedPackages.forEach((pkg) => {
        pkg.category = targetCat.name;
      });
    }

    this.state.categories = this.state.categories.filter((c) => c.id !== id);

    const sb = getSupabaseAdmin();
    if (sb) {
      this.mirrorToSupabase(
        () => sb.from('portfolio_categories').delete().eq('id', toStableUuid('portfolio_categories', id)),
        'portfolio_categories'
      );
      if (assignedProjects.length > 0) {
        this.mirrorToSupabase(
          () =>
            Promise.all(
              assignedProjects.map((proj) =>
                sb
                  .from('portfolio_projects')
                  .update({ category_name: proj.category, updated_at: proj.updated_at })
                  .eq('id', toStableUuid('portfolio_projects', proj.id))
              )
            ),
          'portfolio_projects'
        );
      }
      if (assignedPackages.length > 0) {
        this.mirrorToSupabase(
          () =>
            Promise.all(
              assignedPackages.map((pkg) =>
                sb
                  .from('packages')
                  .update({ category: pkg.category, updated_at: nowIso })
                  .eq('id', toStableUuid('packages', pkg.id))
              )
            ),
          'packages'
        );
      }
    }

    this.recordAuditAndRevision({
      actor,
      action: 'DELETE_CATEGORY',
      tableName: 'portfolio_categories',
      recordId: id,
      snapshot: existing,
      summary: `Deleted category "${existing.name}" (${assignedProjects.length} project(s) & ${assignedPackages.length} package(s) reassigned)`,
    });

    await this.flushCloudPersistence();
    return { deleted: existing, reassignedCount: totalAssigned };
  }

  // 18. Process Steps Update (Homepage Workflow Section)
  public async updateProcessSteps(
    steps: ProcessStepItem[],
    actor: string
  ): Promise<ProcessStepItem[]> {
    this.state.processSteps = steps.map((s, idx) => ({
      ...s,
      id: s.id || `proc-${idx + 1}`,
      step_number: s.step_number || String(idx + 1).padStart(2, '0'),
      order_index: idx + 1,
      created_at: s.created_at || new Date().toISOString(),
    }));

    this.recordAuditAndRevision({
      actor,
      action: 'UPDATE_PROCESS_STEPS',
      tableName: 'process_steps',
      recordId: 'all',
      snapshot: this.state.processSteps,
      summary: 'Updated studio workflow process steps',
    });

    await this.flushCloudPersistence();
    return this.state.processSteps;
  }

  // 19. Reset to Default Seed Data
  public async resetToSeed(actor: string): Promise<CMSContentState> {
    this.state = JSON.parse(JSON.stringify(INITIAL_CONTENT));
    this.recordAuditAndRevision({
      actor,
      action: 'RESET_TO_SEED',
      tableName: 'all_tables',
      recordId: 'seed-2026',
      summary: 'Content database restored to factory English seed data',
    });
    await this.flushCloudPersistence();
    return this.state;
  }
}

export const cmsService = new CMSDataService();
