import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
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
  CRMLead,
  CRMLeadStatus,
  PhotographyInterest,
} from '../types/database';
import { INITIAL_CONTENT } from '../lib/initialData';
import {
  CMS_PUBLIC_SNAPSHOT_KEY,
  serializePublicSnapshotForCache,
  parseCachedPublicSnapshot,
  mergePublicSnapshotWithDefaults,
} from '../utils/logic';

declare global {
  interface Window {
    __MIDECOYS_CONTENT_PROMISE__?: Promise<any> | null;
    __MIDECOYS_INITIAL_DATA__?: any;
  }
}

function isAdminLocation(): boolean {
  if (typeof window === 'undefined') return false;
  return /^\/cmssuperadmin2026(?:\/|$)/i.test(window.location.pathname || '/');
}

function safeStorageGet(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeStorageSet(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore Safari Private Browsing or storage quota limits gracefully
  }
}

function safeStorageRemove(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage removal errors in restricted contexts
  }
}

async function safeReadJson<T = any>(res: Response): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

function readWarmPublicSnapshot(): CMSContentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = safeStorageGet(CMS_PUBLIC_SNAPSHOT_KEY);
    const parsed = parseCachedPublicSnapshot(raw);
    if (!parsed) return null;
    return mergePublicSnapshotWithDefaults(INITIAL_CONTENT, parsed);
  } catch {
    return null;
  }
}

function writeWarmPublicSnapshot(state: CMSContentState): void {
  if (typeof window === 'undefined') return;
  try {
    const serialized = serializePublicSnapshotForCache(state);
    safeStorageSet(CMS_PUBLIC_SNAPSHOT_KEY, serialized);
  } catch {
    // Ignore Safari Private Browsing or storage quota limits gracefully
  }
}

function readServerBootstrapData(): { state: CMSContentState; raw: any } | null {
  if (typeof window === 'undefined' || isAdminLocation()) return null;
  try {
    const raw = window.__MIDECOYS_INITIAL_DATA__;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    if (!raw.settings || typeof raw.settings !== 'object' || !Array.isArray(raw.portfolio)) {
      return null;
    }
    const merged = mergePublicSnapshotWithDefaults(INITIAL_CONTENT, raw);
    writeWarmPublicSnapshot(merged);
    return { state: merged, raw };
  } catch {
    return null;
  }
}

export interface SupabaseDiagnostics {
  urlConfigured: boolean;
  anonKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  mode: 'supabase-live' | 'server-persistent-store';
}

export interface PlatformMetrics {
  status: string;
  uptimeSeconds: number;
  cache: {
    active: boolean;
    etag: string | null;
    lastRevalidatedAt: string;
    hits: number;
    misses: number;
    notModified304: number;
    hitRatioPercent: number;
  };
  counters: {
    publicReadCount: number;
    adminMutationCount: number;
    inquiriesSubmitted: number;
    subscribersCaptured: number;
    welcomeEmailsSent: number;
    welcomeEmailsFailed: number;
    chatMessagesReceived: number;
    whatsappNotificationsQueued: number;
  };
}

export interface PersistenceStatus {
  configured: boolean;
  mode: 'supabase-live' | 'server-persistent-store';
  isServerless: boolean;
  hydratedFromCloud: boolean;
  engine:
    | 'dual'
    | 'cms_app_state'
    | 'postgres-revision-state'
    | 'storage-snapshot'
    | 'local-disk';
  version: number;
  lastSuccessAt: string | null;
  lastError: string | null;
  inFlight: boolean;
  pendingCloudUpload: boolean;
  missingVariables: string[];
  detectedEnvKeys?: string[];
  urlIssue?: string | null;
}

interface CMSContextType {
  content: CMSContentState;
  diagnostics: SupabaseDiagnostics | null;
  persistence: PersistenceStatus | null;
  metrics: PlatformMetrics | null;
  loading: boolean;
  hydrated: boolean;
  loadFailed: boolean;
  error: string | null;
  getLastError: () => string | null;
  checkSupabaseHealth: () => Promise<any>;
  isAuthenticated: boolean;
  adminUser: { email: string; role: string } | null;
  // Auth operations
  checkAuth: () => Promise<boolean>;
  verifyAdmin: (token?: string, masterKey?: string) => Promise<{ ok: boolean; error?: string }>;
  requestMagicLink: (email?: string) => Promise<{ ok: boolean; accessLink?: string; token?: string; error?: string }>;
  logout: () => Promise<void>;
  // Public operations
  submitEnquiry: (enquiry: Partial<ProjectEnquiry>) => Promise<{ ok: boolean; message?: string; errors?: Record<string, string> }>;
  subscribeMarketing: (payload: {
    full_name: string;
    email: string;
    phone?: string;
    photography_interest: PhotographyInterest;
    package_interest?: string;
    preferred_session_date?: string;
    consent_granted: boolean;
    source?: 'first_visit_modal' | 'footer_newsletter' | 'booking_modal' | 'contact_form';
    website_honeypot?: string;
  }) => Promise<{ ok: boolean; message?: string; isDuplicate?: boolean; errors?: Record<string, string> }>;
  // Protected CMS operations
  updateSettings: (settings: Partial<SiteSettings>) => Promise<boolean>;
  updateTheme: (theme: Partial<ThemeSettings>) => Promise<boolean>;
  upsertNavigationItem: (item: Partial<NavigationItem>) => Promise<boolean>;
  deleteNavigationItem: (id: string) => Promise<boolean>;
  updatePage: (id: string, page: Partial<PageRecord>) => Promise<boolean>;
  upsertPageSection: (section: Partial<PageSectionRecord>) => Promise<boolean>;
  reorderPageSections: (pageId: string, orderedIds: string[]) => Promise<boolean>;
  // Category Management operations
  createCategory: (
    category: Partial<PortfolioCategoryRecord>
  ) => Promise<{ ok: boolean; category?: PortfolioCategoryRecord; error?: string }>;
  updateCategory: (
    id: string,
    category: Partial<PortfolioCategoryRecord>
  ) => Promise<{ ok: boolean; category?: PortfolioCategoryRecord; error?: string }>;
  reorderCategories: (orderedIds: string[]) => Promise<boolean>;
  deleteCategory: (
    id: string,
    reassignTo?: string
  ) => Promise<{ ok: boolean; error?: string; reassignedCount?: number }>;
  // Portfolio & Services operations
  createPortfolioItem: (item: Partial<PortfolioItem>) => Promise<boolean>;
  updatePortfolioItem: (id: string, item: Partial<PortfolioItem>) => Promise<boolean>;
  deletePortfolioItem: (id: string) => Promise<boolean>;
  createService: (service: Partial<ServiceItem>) => Promise<boolean>;
  updateService: (id: string, service: Partial<ServiceItem>) => Promise<boolean>;
  deleteService: (id: string) => Promise<boolean>;
  createPackage: (pkg: Partial<PackageItem>) => Promise<boolean>;
  updatePackage: (id: string, pkg: Partial<PackageItem>) => Promise<boolean>;
  deletePackage: (id: string) => Promise<boolean>;
  createFaq: (faq: Partial<FaqItem>) => Promise<boolean>;
  updateFaq: (id: string, faq: Partial<FaqItem>) => Promise<boolean>;
  deleteFaq: (id: string) => Promise<boolean>;
  createTestimonial: (testimonial: Partial<TestimonialItem>) => Promise<boolean>;
  updateTestimonial: (id: string, testimonial: Partial<TestimonialItem>) => Promise<boolean>;
  deleteTestimonial: (id: string) => Promise<boolean>;
  updateProcessSteps: (steps: ProcessStepItem[]) => Promise<boolean>;
  updateEnquiryStatus: (id: string, status: 'new' | 'contacted' | 'booked' | 'archived') => Promise<boolean>;
  createBooking: (booking: Partial<BookingRecord>) => Promise<boolean>;
  updateBooking: (id: string, booking: Partial<BookingRecord>) => Promise<boolean>;
  deleteBooking: (id: string) => Promise<boolean>;
  registerMediaAsset: (asset: Partial<MediaAsset>) => Promise<MediaAsset | null>;
  updateMediaAsset: (id: string, asset: Partial<MediaAsset>) => Promise<boolean>;
  deleteMediaAsset: (id: string) => Promise<boolean>;
  generateSignedUrl: (id: string) => Promise<{ signedUrl: string; expiresAt: string } | null>;
  updateStatistics: (stats: SiteStatistic[]) => Promise<boolean>;
  // CRM, Email Automation & Revisions operations
  upsertCRMLead: (lead: Partial<CRMLead>) => Promise<boolean>;
  updateCRMLeadStatus: (id: string, status: CRMLeadStatus, notes?: string) => Promise<boolean>;
  deleteCRMLead: (id: string) => Promise<boolean>;
  retryEmailDelivery: (logId: string) => Promise<boolean>;
  sendOwnerChatReply: (conversationId: string, content: string) => Promise<boolean>;
  updateChatStatus: (conversationId: string, status: 'open' | 'resolved' | 'archived') => Promise<boolean>;
  rollbackRevision: (revisionId: string) => Promise<boolean>;
  revalidateCache: () => Promise<boolean>;
  resetToDefaults: () => Promise<boolean>;
  refreshContent: () => Promise<void>;
}

const CMSContext = createContext<CMSContextType | undefined>(undefined);

export const CMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Keep cached localStorage snapshot strictly as an OFFLINE fallback when the live
  // Supabase API cannot be reached. NEVER paint stale localStorage content on first load
  // before the live Supabase response arrives (otherwise returning devices flash old text/photos).
  const offlineFallbackSnapshotRef = useRef<CMSContentState | null | undefined>(undefined);
  if (offlineFallbackSnapshotRef.current === undefined) {
    offlineFallbackSnapshotRef.current = readWarmPublicSnapshot();
  }

  // Synchronously adopt server-inlined live Supabase data on Frame 0 so the page
  // renders once immediately with live content and ZERO former placeholder flash.
  const initialBootstrapRef = useRef<{ state: CMSContentState; raw: any } | null | undefined>(
    undefined
  );
  if (initialBootstrapRef.current === undefined) {
    initialBootstrapRef.current = readServerBootstrapData();
  }
  const hasServerBootstrap = Boolean(initialBootstrapRef.current);

  const [content, setContent] = useState<CMSContentState>(
    () => initialBootstrapRef.current?.state || INITIAL_CONTENT
  );
  const [diagnostics, setDiagnostics] = useState<SupabaseDiagnostics | null>(
    () => initialBootstrapRef.current?.raw?.diagnostics || null
  );
  const [persistence, setPersistence] = useState<PersistenceStatus | null>(
    () => initialBootstrapRef.current?.raw?.persistence || null
  );
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(
    () => initialBootstrapRef.current?.raw?.metrics || null
  );
  const [loading, setLoading] = useState<boolean>(() => !hasServerBootstrap);
  const [hydrated, setHydrated] = useState<boolean>(() => hasServerBootstrap);
  const [loadFailed, setLoadFailed] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<{ email: string; role: string } | null>(null);
  const hasLoadedRef = useRef<boolean>(hasServerBootstrap);
  const isAuthenticatedRef = useRef<boolean>(false);
  const lastVisibilitySyncRef = useRef<number>(0);
  const silentSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stateVersionRef = useRef<number>(0);
  const lastConfirmedVersionRef = useRef<number>(
    Number(initialBootstrapRef.current?.raw?.persistence?.version || 0)
  );
  const lastConfirmedRevalidatedAtRef = useRef<number>(
    Date.parse(String(initialBootstrapRef.current?.raw?.lastRevalidatedAt || '')) || 0
  );
  const lastApiErrorRef = useRef<string | null>(null);
  const initialPrefetchConsumedRef = useRef<boolean>(hasServerBootstrap);

  const getLastError = useCallback(() => lastApiErrorRef.current, []);

  const recordServerPersistence = useCallback((data: any, allowRollback = false) => {
    if (!data || typeof data !== 'object') return;
    if (data.persistence) {
      setPersistence(data.persistence);
      const v = Number(data.persistence.version || 0);
      if (allowRollback) {
        lastConfirmedVersionRef.current = v;
      } else if (v > lastConfirmedVersionRef.current) {
        lastConfirmedVersionRef.current = v;
      }
    }
    const revalMs = Date.parse(String(data.lastRevalidatedAt || '')) || 0;
    if (revalMs > 0) {
      if (allowRollback) {
        lastConfirmedRevalidatedAtRef.current = revalMs;
      } else if (revalMs > lastConfirmedRevalidatedAtRef.current) {
        lastConfirmedRevalidatedAtRef.current = revalMs;
      }
    }
  }, []);

  const confirmMutationResponse = useCallback(
    async (
      res: Response,
      fallbackError: string,
      allowRollback = false
    ): Promise<{ ok: boolean; data: any }> => {
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || data.ok === false) {
        lastApiErrorRef.current =
          data?.error || lastApiErrorRef.current || `${fallbackError} (HTTP ${res.status})`;
        return { ok: false, data };
      }
      lastApiErrorRef.current = null;
      recordServerPersistence(data, allowRollback);
      return { ok: true, data };
    },
    [recordServerPersistence]
  );

  const commitLocalState = useCallback(
    (updater: (prev: CMSContentState) => CMSContentState, lastRevalidatedAt?: string) => {
      setContent((prev) => {
        const updated = updater(prev);
        const next: CMSContentState = lastRevalidatedAt
          ? { ...updated, lastRevalidatedAt }
          : updated;
        writeWarmPublicSnapshot(next);
        return next;
      });
    },
    []
  );

  const notifyContentUpdated = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      const ts = String(Date.now());
      localStorage.setItem('midecoys_cms_updated_at', ts);
      if (typeof BroadcastChannel !== 'undefined') {
        const ch = new BroadcastChannel('midecoys-cms-sync');
        ch.postMessage({ type: 'cms-updated', ts });
        ch.close();
      }
    } catch {
      // Ignore storage/channel errors in restricted contexts
    }
  }, []);

  const getAuthHeaders = (): Record<string, string> => {
    const token = safeStorageGet('davi_admin_session_token');
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Admin-Token'] = token;
    }
    return headers;
  };

  const authedFetch = useCallback(async (url: string, options: RequestInit = {}) => {
    const authHeaders = getAuthHeaders();
    const mergedHeaders = {
      'Cache-Control': 'no-cache',
      Pragma: 'no-cache',
      ...authHeaders,
      ...(options.headers || {}),
    };
    try {
      const res = await fetch(url, {
        cache: 'no-store',
        ...options,
        headers: mergedHeaders,
      });
      if (res.ok) {
        if (options.method && options.method !== 'GET') {
          lastApiErrorRef.current = null;
        }
      } else if (url.startsWith('/api/cms/')) {
        const errData = await res.clone().json().catch(() => null);
        if (res.status === 401) {
          lastApiErrorRef.current =
            errData?.error || 'Your admin session expired. Please sign in again.';
          isAuthenticatedRef.current = false;
          setIsAuthenticated(false);
        } else {
          lastApiErrorRef.current =
            errData?.error || `Request failed with status ${res.status}.`;
        }
      }
      return res;
    } catch (err) {
      if (url.startsWith('/api/cms/')) {
        lastApiErrorRef.current = 'Network error — could not connect to the CMS server.';
      }
      throw err;
    }
  }, []);

  const checkAuth = useCallback(async (): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/auth/me?_ts=${Date.now()}`);
      if (res.ok) {
        const data = await safeReadJson(res);
        if (data?.authenticated) {
          isAuthenticatedRef.current = true;
          setIsAuthenticated(true);
          if (data.admin) setAdminUser(data.admin);
          if (data.sessionId) {
            safeStorageSet('davi_admin_session_token', data.sessionId);
          }
          return true;
        }
      }
    } catch {
      // Fallback
    }
    isAuthenticatedRef.current = false;
    setIsAuthenticated(false);
    setAdminUser(null);
    return false;
  }, [authedFetch]);

  const applyIncomingData = useCallback(
    (data: any, options?: { allowRollback?: boolean }) => {
      const allowRollback = Boolean(options?.allowRollback);
      if (!allowRollback) {
        const incomingVersion = Number(data?.persistence?.version || 0);
        if (
          incomingVersion > 0 &&
          lastConfirmedVersionRef.current > 0 &&
          incomingVersion < lastConfirmedVersionRef.current
        ) {
          return;
        }
        const incomingRevalMs = Date.parse(String(data?.lastRevalidatedAt || '')) || 0;
        if (
          incomingRevalMs > 0 &&
          lastConfirmedRevalidatedAtRef.current > 0 &&
          incomingRevalMs < lastConfirmedRevalidatedAtRef.current
        ) {
          return;
        }
      }

      if (data.diagnostics) {
        setDiagnostics(data.diagnostics);
      }
      recordServerPersistence(data, allowRollback);
      if (data.metrics) {
        setMetrics(data.metrics);
      }
      setContent((prev) => {
        const next: CMSContentState = {
          ...prev,
          ...data,
          settings: data.settings ? { ...INITIAL_CONTENT.settings, ...data.settings } : prev.settings,
          theme: data.theme ? { ...INITIAL_CONTENT.theme, ...data.theme } : prev.theme,
          categories: Array.isArray(data.categories) ? data.categories : prev.categories,
          portfolio: Array.isArray(data.portfolio) ? data.portfolio : prev.portfolio,
          services: Array.isArray(data.services) ? data.services : prev.services,
          packages: Array.isArray(data.packages) ? data.packages : prev.packages,
          faqs: Array.isArray(data.faqs) ? data.faqs : prev.faqs,
          testimonials: Array.isArray(data.testimonials) ? data.testimonials : prev.testimonials,
          navigation: Array.isArray(data.navigation) ? data.navigation : prev.navigation,
          processSteps: Array.isArray(data.processSteps) ? data.processSteps : prev.processSteps,
          statistics: Array.isArray(data.statistics) ? data.statistics : prev.statistics,
          mediaAssets: Array.isArray(data.mediaAssets) ? data.mediaAssets : prev.mediaAssets,
          pages: Array.isArray(data.pages) ? data.pages : prev.pages,
          pageSections: Array.isArray(data.pageSections) ? data.pageSections : prev.pageSections,
          enquiries: Array.isArray(data.enquiries) ? data.enquiries : prev.enquiries,
          bookings: Array.isArray(data.bookings) ? data.bookings : prev.bookings,
          subscribers: Array.isArray(data.subscribers) ? data.subscribers : prev.subscribers,
          emailLogs: Array.isArray(data.emailLogs) ? data.emailLogs : prev.emailLogs,
          crmLeads: Array.isArray(data.crmLeads) ? data.crmLeads : prev.crmLeads,
          chatConversations: Array.isArray(data.chatConversations)
            ? data.chatConversations
            : prev.chatConversations,
          auditLogs: Array.isArray(data.auditLogs) ? data.auditLogs : prev.auditLogs,
          revisions: Array.isArray(data.revisions) ? data.revisions : prev.revisions,
        };
        writeWarmPublicSnapshot(next);
        return next;
      });
      setError(null);
      setLoadFailed(false);
      hasLoadedRef.current = true;
      setHydrated(true);
    },
    [recordServerPersistence]
  );

  const refreshContent = useCallback(
    async (options?: { silent?: boolean; skipAuthCheck?: boolean; allowRollback?: boolean }) => {
      const fetchVersion = ++stateVersionRef.current;
      const shouldShowLoading = !hasLoadedRef.current && !options?.silent;
      if (shouldShowLoading) {
        setLoading(true);
        setLoadFailed(false);
      }
      const applyOfflineFallback = (message: string) => {
        if (!hasLoadedRef.current && fetchVersion === stateVersionRef.current) {
          setError(message);
          if (offlineFallbackSnapshotRef.current) {
            setContent(offlineFallbackSnapshotRef.current);
            setHydrated(true);
            setLoadFailed(false);
          } else {
            // Never silently render hardcoded former INITIAL_CONTENT when no live or
            // previously saved snapshot exists — keep hydrated=false and show Retry UI.
            setLoadFailed(true);
          }
        }
      };

      try {
        const onAdminRoute = isAdminLocation();
        const shouldUseAdminFlow = onAdminRoute || isAuthenticatedRef.current;

        if (!shouldUseAdminFlow) {
          // Public route: NEVER block content behind /api/auth/me waterfall.
          // Reuse the early <head> prefetch promise cleanly (including across StrictMode remounts).
          let data: any = null;
          if (
            !initialPrefetchConsumedRef.current &&
            typeof window !== 'undefined' &&
            window.__MIDECOYS_CONTENT_PROMISE__
          ) {
            try {
              data = await window.__MIDECOYS_CONTENT_PROMISE__;
            } catch {
              data = null;
            }
            if (data) {
              initialPrefetchConsumedRef.current = true;
              window.__MIDECOYS_CONTENT_PROMISE__ = null;
            }
          }
          if (!data) {
            let res = await authedFetch(`/api/public/content?_ts=${Date.now()}`, {
              cache: 'no-store',
            });
            // If cold serverless instance is still finishing initial Supabase sync (503), retry once
            if (res.status === 503) {
              await new Promise((r) => setTimeout(r, 900));
              res = await authedFetch(`/api/public/content?_ts=${Date.now()}`, {
                cache: 'no-store',
              });
            }
            if (res.ok) {
              data = await safeReadJson(res);
            }
          }

          if (data) {
            if (fetchVersion < stateVersionRef.current) {
              return;
            }
            applyIncomingData(data, { allowRollback: options?.allowRollback });
          } else {
            applyOfflineFallback(
              'Unable to load latest live studio content. Please tap Retry to reconnect.'
            );
          }

          // If an admin session token exists locally, verify auth in background without delaying paint
          const hasStoredToken = Boolean(safeStorageGet('davi_admin_session_token'));
          if (hasStoredToken && !options?.skipAuthCheck) {
            void checkAuth();
          }
          return;
        }

        const isAuth = options?.skipAuthCheck ? isAuthenticatedRef.current : await checkAuth();
        const baseEndpoint = isAuth ? '/api/cms/all' : '/api/public/content';
        const endpoint = `${baseEndpoint}?_ts=${Date.now()}`;
        let res = await authedFetch(endpoint, { cache: 'no-store' });
        if (res.status === 503) {
          await new Promise((r) => setTimeout(r, 900));
          res = await authedFetch(`${baseEndpoint}?_ts=${Date.now()}`, { cache: 'no-store' });
        }
        const data = res.ok ? await safeReadJson(res) : null;
        if (data) {
          if (fetchVersion < stateVersionRef.current) {
            return;
          }
          applyIncomingData(data, { allowRollback: options?.allowRollback });
        } else {
          applyOfflineFallback(
            'Unable to sync latest studio content. Please tap Retry to reconnect.'
          );
        }
      } catch (err) {
        console.warn('Network issue fetching content, using active fallback state:', err);
        applyOfflineFallback(
          'Connection issue while syncing studio data. Please tap Retry to reconnect.'
        );
      } finally {
        // Never allow a superseded/stale fetch to clear loading while a newer fetch is in flight
        if (shouldShowLoading && fetchVersion === stateVersionRef.current) {
          setLoading(false);
        }
      }
    },
    [checkAuth, authedFetch, applyIncomingData]
  );

  // Keep the local display snapshot immediately updated whenever live content changes
  // (e.g., right after any CMS create/edit/delete operation) so refreshing shows new content at 0ms.
  useEffect(() => {
    if (hasLoadedRef.current) {
      writeWarmPublicSnapshot(content);
    }
  }, [content]);

  const scheduleSilentSync = useCallback(() => {
    stateVersionRef.current += 1;
    notifyContentUpdated();
    if (silentSyncTimerRef.current) {
      clearTimeout(silentSyncTimerRef.current);
    }
    silentSyncTimerRef.current = setTimeout(() => {
      silentSyncTimerRef.current = null;
      void refreshContent({ silent: true, skipAuthCheck: true });
    }, 350);
  }, [notifyContentUpdated, refreshContent]);

  useEffect(() => {
    // If server-inlined live data already hydrated Frame 0, only verify auth/sync silently
    refreshContent({ silent: hasLoadedRef.current });
    return () => {
      if (silentSyncTimerRef.current) clearTimeout(silentSyncTimerRef.current);
    };
  }, [refreshContent]);

  // Keep live website tabs automatically fresh when CMS edits publish or user switches back to tab
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        channel = new BroadcastChannel('midecoys-cms-sync');
        channel.onmessage = () => {
          refreshContent({ silent: true, skipAuthCheck: true });
        };
      } catch {
        channel = null;
      }
    }

    const onStorage = (e: StorageEvent) => {
      if (e.key === 'midecoys_cms_updated_at') {
        refreshContent({ silent: true, skipAuthCheck: true });
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        const now = Date.now();
        if (now - lastVisibilitySyncRef.current > 2000) {
          lastVisibilitySyncRef.current = now;
          refreshContent({ silent: true, skipAuthCheck: true });
        }
      }
    };

    window.addEventListener('storage', onStorage);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      if (channel) channel.close();
      window.removeEventListener('storage', onStorage);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [refreshContent]);

  const requestMagicLink = async (email?: string) => {
    try {
      const res = await fetch('/api/auth/request-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await safeReadJson(res);
      if (!data) {
        return { ok: false, error: `Server returned an unexpected response (HTTP ${res.status}).` };
      }
      return data;
    } catch {
      return { ok: false, error: 'Failed to generate administrator access link.' };
    }
  };

  const verifyAdmin = async (token?: string, masterKey?: string) => {
    try {
      const res = await fetch('/api/auth/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, masterKey }),
      });
      const data = await safeReadJson(res);
      if (data?.ok) {
        const sId = data.sessionId || data.token;
        if (sId) {
          safeStorageSet('davi_admin_session_token', sId);
        }
        isAuthenticatedRef.current = true;
        setIsAuthenticated(true);
        setAdminUser(data.admin);
        await refreshContent({ silent: true, skipAuthCheck: true });
        return { ok: true };
      }
      return { ok: false, error: data?.error || 'Invalid credentials.' };
    } catch {
      return { ok: false, error: 'Connection error while verifying administrator access.' };
    }
  };

  const logout = async () => {
    try {
      await authedFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore
    }
    safeStorageRemove('davi_admin_session_token');
    isAuthenticatedRef.current = false;
    setIsAuthenticated(false);
    setAdminUser(null);
    await refreshContent({ silent: true, skipAuthCheck: true });
  };

  const submitEnquiry = async (enquiry: Partial<ProjectEnquiry>) => {
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enquiry),
      });
      const data = await safeReadJson(res);
      if (res.ok && data?.ok) {
        if (data.enquiry) {
          setContent((prev) => ({
            ...prev,
            enquiries: [data.enquiry, ...prev.enquiries],
          }));
        }
        return { ok: true, message: data.message };
      }
      return {
        ok: false,
        errors: data?.errors || { form: 'Could not submit inquiry right now. Please try again.' },
      };
    } catch {
      return { ok: false, errors: { form: 'Failed to submit inquiry. Please try again later.' } };
    }
  };

  const subscribeMarketing: CMSContextType['subscribeMarketing'] = async (payload) => {
    try {
      const res = await fetch('/api/marketing/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await safeReadJson(res);
      if (res.ok && data?.ok) {
        return {
          ok: true,
          message: data.message,
          isDuplicate: data.isDuplicate,
        };
      }
      return {
        ok: false,
        errors: data?.errors || { form: 'Could not complete signup right now. Please try again.' },
      };
    } catch {
      return {
        ok: false,
        errors: { form: 'Network error while subscribing. Please try again shortly.' },
      };
    }
  };

  const updateSettings = async (newSettings: Partial<SiteSettings>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newSettings),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save studio settings');
      if (ok) {
        if (data?.settings) {
          commitLocalState((prev) => ({ ...prev, settings: data.settings }), data.lastRevalidatedAt);
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateTheme = async (theme: Partial<ThemeSettings>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/theme', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(theme),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save theme settings');
      if (ok) {
        if (data?.theme) {
          commitLocalState((prev) => ({ ...prev, theme: data.theme }), data.lastRevalidatedAt);
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const upsertNavigationItem = async (item: Partial<NavigationItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/navigation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save navigation item');
      if (ok) {
        if (data?.item) {
          commitLocalState((prev) => {
            const exists = prev.navigation.some((n) => n.id === data.item.id);
            return {
              ...prev,
              navigation: exists
                ? prev.navigation.map((n) => (n.id === data.item.id ? data.item : n))
                : [...prev.navigation, data.item],
            };
          }, data.lastRevalidatedAt);
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteNavigationItem = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/navigation/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete navigation item');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            navigation: prev.navigation.filter((n) => n.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updatePage = async (id: string, page: Partial<PageRecord>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/pages/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(page),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save page settings');
      if (ok) {
        if (data?.page) {
          commitLocalState(
            (prev) => ({
              ...prev,
              pages: prev.pages.map((p) => (p.id === id ? data.page : p)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const upsertPageSection = async (section: Partial<PageSectionRecord>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/page-sections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(section),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save page section');
      if (ok) {
        if (data?.section) {
          commitLocalState((prev) => {
            const exists = prev.pageSections.some((s) => s.id === data.section.id);
            return {
              ...prev,
              pageSections: exists
                ? prev.pageSections.map((s) => (s.id === data.section.id ? data.section : s))
                : [...prev.pageSections, data.section],
            };
          }, data.lastRevalidatedAt);
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const reorderPageSections = async (pageId: string, orderedIds: string[]): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/pages/${pageId}/reorder-sections`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to reorder page sections');
      if (ok) {
        if (Array.isArray(data?.sections)) {
          commitLocalState(
            (prev) => ({ ...prev, pageSections: data.sections }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  // Category Management operations
  const createCategory = async (
    category: Partial<PortfolioCategoryRecord>
  ): Promise<{ ok: boolean; category?: PortfolioCategoryRecord; error?: string }> => {
    try {
      const res = await authedFetch('/api/cms/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(category),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create category');
      if (ok) {
        if (data?.category) {
          commitLocalState(
            (prev) => ({
              ...prev,
              categories: [...prev.categories, data.category],
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return { ok: true, category: data.category };
      }
      return { ok: false, error: data?.error || lastApiErrorRef.current || 'Failed to create category.' };
    } catch {
      return { ok: false, error: 'Network error while creating category.' };
    }
  };

  const updateCategory = async (
    id: string,
    category: Partial<PortfolioCategoryRecord>
  ): Promise<{ ok: boolean; category?: PortfolioCategoryRecord; error?: string }> => {
    try {
      const res = await authedFetch(`/api/cms/categories/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(category),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update category');
      if (ok) {
        if (data?.category) {
          commitLocalState(
            (prev) => ({
              ...prev,
              categories: prev.categories.map((c) => (c.id === id ? data.category : c)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return { ok: true, category: data.category };
      }
      return { ok: false, error: data?.error || lastApiErrorRef.current || 'Failed to update category.' };
    } catch {
      return { ok: false, error: 'Network error while updating category.' };
    }
  };

  const reorderCategories = async (orderedIds: string[]): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/categories/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to reorder categories');
      if (ok) {
        if (Array.isArray(data?.categories)) {
          commitLocalState(
            (prev) => ({ ...prev, categories: data.categories }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteCategory = async (
    id: string,
    reassignTo?: string
  ): Promise<{ ok: boolean; error?: string; reassignedCount?: number }> => {
    try {
      const url = reassignTo
        ? `/api/cms/categories/${id}?reassignTo=${encodeURIComponent(reassignTo)}`
        : `/api/cms/categories/${id}`;
      const res = await authedFetch(url, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reassignTo }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete category');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            categories: prev.categories.filter((c) => c.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return { ok: true, reassignedCount: data?.reassignedCount };
      }
      return { ok: false, error: data?.error || lastApiErrorRef.current || 'Failed to delete category.' };
    } catch {
      return { ok: false, error: 'Network error while deleting category.' };
    }
  };

  const createPortfolioItem = async (item: Partial<PortfolioItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/portfolio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create portfolio project');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({ ...prev, portfolio: [...prev.portfolio, data.item] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updatePortfolioItem = async (id: string, item: Partial<PortfolioItem>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/portfolio/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(item),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update portfolio project');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({
              ...prev,
              portfolio: prev.portfolio.map((p) => (p.id === id ? data.item : p)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deletePortfolioItem = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/portfolio/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete portfolio project');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            portfolio: prev.portfolio.filter((p) => p.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const createService = async (service: Partial<ServiceItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/services', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(service),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create service');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({ ...prev, services: [...prev.services, data.item] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateService = async (id: string, service: Partial<ServiceItem>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/services/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(service),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update service');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({
              ...prev,
              services: prev.services.map((s) => (s.id === id ? data.item : s)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteService = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/services/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete service');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            services: prev.services.filter((s) => s.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const createPackage = async (pkg: Partial<PackageItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/packages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pkg),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create package');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({ ...prev, packages: [...prev.packages, data.item] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updatePackage = async (id: string, pkg: Partial<PackageItem>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/packages/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(pkg),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update package');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({
              ...prev,
              packages: prev.packages.map((p) => (p.id === id ? data.item : p)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deletePackage = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/packages/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete package');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            packages: prev.packages.filter((p) => p.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const createFaq = async (faq: Partial<FaqItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/faqs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(faq),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create FAQ');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({ ...prev, faqs: [...prev.faqs, data.item] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateFaq = async (id: string, faq: Partial<FaqItem>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/faqs/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(faq),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update FAQ');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({
              ...prev,
              faqs: prev.faqs.map((f) => (f.id === id ? data.item : f)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteFaq = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/faqs/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete FAQ');
      if (ok) {
        commitLocalState(
          (prev) => ({ ...prev, faqs: prev.faqs.filter((f) => f.id !== id) }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const createTestimonial = async (test: Partial<TestimonialItem>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/testimonials', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(test),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create testimonial');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({ ...prev, testimonials: [...prev.testimonials, data.item] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateTestimonial = async (id: string, test: Partial<TestimonialItem>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/testimonials/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(test),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update testimonial');
      if (ok) {
        if (data?.item) {
          commitLocalState(
            (prev) => ({
              ...prev,
              testimonials: prev.testimonials.map((t) => (t.id === id ? data.item : t)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteTestimonial = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/testimonials/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete testimonial');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            testimonials: prev.testimonials.filter((t) => t.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateProcessSteps = async (steps: ProcessStepItem[]): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/process-steps', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ steps }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save process steps');
      if (ok) {
        if (Array.isArray(data?.processSteps)) {
          commitLocalState(
            (prev) => ({ ...prev, processSteps: data.processSteps }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateEnquiryStatus = async (
    id: string,
    status: 'new' | 'contacted' | 'booked' | 'archived'
  ): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/enquiries/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update inquiry status');
      if (ok) {
        if (data?.enquiry) {
          commitLocalState(
            (prev) => ({
              ...prev,
              enquiries: prev.enquiries.map((e) => (e.id === id ? data.enquiry : e)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const createBooking = async (booking: Partial<BookingRecord>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booking),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to create booking');
      if (ok) {
        if (data?.booking) {
          commitLocalState(
            (prev) => ({ ...prev, bookings: [data.booking, ...prev.bookings] }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateBooking = async (id: string, booking: Partial<BookingRecord>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/bookings/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(booking),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update booking');
      if (ok) {
        if (data?.booking) {
          commitLocalState(
            (prev) => ({
              ...prev,
              bookings: prev.bookings.map((b) => (b.id === id ? data.booking : b)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteBooking = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/bookings/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete booking');
      if (ok) {
        commitLocalState(
          (prev) => ({ ...prev, bookings: prev.bookings.filter((b) => b.id !== id) }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const registerMediaAsset = async (asset: Partial<MediaAsset>): Promise<MediaAsset | null> => {
    try {
      const res = await authedFetch('/api/cms/media', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to upload media asset');
      if (ok && data?.asset) {
        commitLocalState(
          (prev) => ({ ...prev, mediaAssets: [data.asset, ...prev.mediaAssets] }),
          data.lastRevalidatedAt
        );
        scheduleSilentSync();
        return data.asset;
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  };

  const updateMediaAsset = async (id: string, asset: Partial<MediaAsset>): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/media/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(asset),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update media asset');
      if (ok) {
        if (data?.asset) {
          commitLocalState(
            (prev) => ({
              ...prev,
              mediaAssets: prev.mediaAssets.map((m) => (m.id === id ? data.asset : m)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteMediaAsset = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/media/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete media asset');
      if (ok) {
        commitLocalState(
          (prev) => ({
            ...prev,
            mediaAssets: prev.mediaAssets.filter((m) => m.id !== id),
          }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const generateSignedUrl = async (id: string): Promise<{ signedUrl: string; expiresAt: string } | null> => {
    try {
      const res = await authedFetch(`/api/cms/media/${id}/signed-url`, { method: 'POST' });
      if (res.ok) {
        return await safeReadJson<{ signedUrl: string; expiresAt: string }>(res);
      }
    } catch (e) {
      console.error(e);
    }
    return null;
  };

  const updateStatistics = async (statistics: SiteStatistic[]): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/statistics', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ statistics }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save site statistics');
      if (ok) {
        if (Array.isArray(data?.statistics)) {
          commitLocalState(
            (prev) => ({ ...prev, statistics: data.statistics }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const upsertCRMLead = async (lead: Partial<CRMLead>): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/crm-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(lead),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to save CRM lead');
      if (ok) {
        if (data?.lead) {
          commitLocalState((prev) => {
            const exists = prev.crmLeads.some((l) => l.id === data.lead.id);
            return {
              ...prev,
              crmLeads: exists
                ? prev.crmLeads.map((l) => (l.id === data.lead.id ? data.lead : l))
                : [data.lead, ...prev.crmLeads],
            };
          }, data.lastRevalidatedAt);
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateCRMLeadStatus = async (
    id: string,
    status: CRMLeadStatus,
    notes?: string
  ): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/crm-leads/${id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update CRM lead status');
      if (ok) {
        if (data?.lead) {
          commitLocalState(
            (prev) => ({
              ...prev,
              crmLeads: prev.crmLeads.map((l) => (l.id === id ? data.lead : l)),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const deleteCRMLead = async (id: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/crm-leads/${id}`, { method: 'DELETE' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to delete CRM lead');
      if (ok) {
        commitLocalState(
          (prev) => ({ ...prev, crmLeads: prev.crmLeads.filter((l) => l.id !== id) }),
          data?.lastRevalidatedAt
        );
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const retryEmailDelivery = async (logId: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/emails/${logId}/retry`, { method: 'POST' });
      const { ok } = await confirmMutationResponse(res, 'Failed to retry email delivery');
      if (ok) {
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const sendOwnerChatReply = async (conversationId: string, contentText: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/chat/${conversationId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: contentText }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to send chat reply');
      if (ok) {
        if (data?.conversation) {
          commitLocalState(
            (prev) => ({
              ...prev,
              chatConversations: prev.chatConversations.map((c) =>
                c.id === conversationId ? data.conversation : c
              ),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const updateChatStatus = async (
    conversationId: string,
    status: 'open' | 'resolved' | 'archived'
  ): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/chat/${conversationId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to update chat status');
      if (ok) {
        if (data?.conversation) {
          commitLocalState(
            (prev) => ({
              ...prev,
              chatConversations: prev.chatConversations.map((c) =>
                c.id === conversationId ? data.conversation : c
              ),
            }),
            data.lastRevalidatedAt
          );
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const rollbackRevision = async (revisionId: string): Promise<boolean> => {
    try {
      const res = await authedFetch(`/api/cms/revisions/${revisionId}/rollback`, { method: 'POST' });
      const { ok, data } = await confirmMutationResponse(res, 'Failed to rollback revision', true);
      if (ok) {
        if (data?.state) {
          applyIncomingData(data.state, { allowRollback: true });
        }
        scheduleSilentSync();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const revalidateCache = async (): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/revalidate', { method: 'POST' });
      const { ok } = await confirmMutationResponse(res, 'Failed to revalidate cache');
      if (ok) {
        notifyContentUpdated();
        await refreshContent({ silent: true, skipAuthCheck: true });
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const resetToDefaults = async (): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/cms/reset-defaults', { method: 'POST' });
      const { ok } = await confirmMutationResponse(res, 'Failed to reset defaults', true);
      if (ok) {
        notifyContentUpdated();
        await refreshContent({ silent: true, skipAuthCheck: true, allowRollback: true });
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  const checkSupabaseHealth = useCallback(async () => {
    try {
      const res = await authedFetch(`/api/cms/supabase-health?_ts=${Date.now()}`);
      const data = await res.json().catch(() => null);
      if (data?.persistence) {
        setPersistence(data.persistence);
      }
      return data || { ok: false, error: `HTTP ${res.status}` };
    } catch {
      return { ok: false, error: 'Network error while testing Supabase connection.' };
    }
  }, [authedFetch]);

  return (
    <CMSContext.Provider
      value={{
        content,
        diagnostics,
        persistence,
        metrics,
        loading,
        hydrated,
        loadFailed,
        error,
        getLastError,
        checkSupabaseHealth,
        isAuthenticated,
        adminUser,
        checkAuth,
        verifyAdmin,
        requestMagicLink,
        logout,
        submitEnquiry,
        subscribeMarketing,
        updateSettings,
        updateTheme,
        upsertNavigationItem,
        deleteNavigationItem,
        updatePage,
        upsertPageSection,
        reorderPageSections,
        createCategory,
        updateCategory,
        reorderCategories,
        deleteCategory,
        createPortfolioItem,
        updatePortfolioItem,
        deletePortfolioItem,
        createService,
        updateService,
        deleteService,
        createPackage,
        updatePackage,
        deletePackage,
        createFaq,
        updateFaq,
        deleteFaq,
        createTestimonial,
        updateTestimonial,
        deleteTestimonial,
        updateProcessSteps,
        updateEnquiryStatus,
        createBooking,
        updateBooking,
        deleteBooking,
        registerMediaAsset,
        updateMediaAsset,
        deleteMediaAsset,
        generateSignedUrl,
        updateStatistics,
        upsertCRMLead,
        updateCRMLeadStatus,
        deleteCRMLead,
        retryEmailDelivery,
        sendOwnerChatReply,
        updateChatStatus,
        rollbackRevision,
        revalidateCache,
        resetToDefaults,
        refreshContent,
      }}
    >
      {children}
    </CMSContext.Provider>
  );
};

export const useCMS = (): CMSContextType => {
  const context = useContext(CMSContext);
  if (!context) {
    throw new Error('useCMS must be used within a CMSProvider');
  }
  return context;
};
