import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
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

interface CMSContextType {
  content: CMSContentState;
  diagnostics: SupabaseDiagnostics | null;
  metrics: PlatformMetrics | null;
  loading: boolean;
  error: string | null;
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
  const [content, setContent] = useState<CMSContentState>(INITIAL_CONTENT);
  const [diagnostics, setDiagnostics] = useState<SupabaseDiagnostics | null>(null);
  const [metrics, setMetrics] = useState<PlatformMetrics | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [adminUser, setAdminUser] = useState<{ email: string; role: string } | null>(null);

  const getAuthHeaders = (): Record<string, string> => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('davi_admin_session_token') : null;
    const headers: Record<string, string> = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['X-Admin-Token'] = token;
    }
    return headers;
  };

  const authedFetch = useCallback((url: string, options: RequestInit = {}) => {
    const authHeaders = getAuthHeaders();
    const mergedHeaders = {
      ...authHeaders,
      ...(options.headers || {}),
    };
    return fetch(url, {
      ...options,
      headers: mergedHeaders,
    });
  }, []);

  const checkAuth = useCallback(async (): Promise<boolean> => {
    try {
      const res = await authedFetch('/api/auth/me');
      if (res.ok) {
        const data = await res.json();
        if (data.authenticated) {
          setIsAuthenticated(true);
          if (data.admin) setAdminUser(data.admin);
          if (data.sessionId) {
            localStorage.setItem('davi_admin_session_token', data.sessionId);
          }
          return true;
        }
      }
    } catch {
      // Fallback
    }
    setIsAuthenticated(false);
    setAdminUser(null);
    return false;
  }, [authedFetch]);

  const refreshContent = useCallback(async () => {
    setLoading(true);
    try {
      const isAuth = await checkAuth();
      const endpoint = isAuth ? '/api/cms/all' : '/api/public/content';
      const res = await authedFetch(endpoint, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.diagnostics) {
          setDiagnostics(data.diagnostics);
        }
        if (data.metrics) {
          setMetrics(data.metrics);
        }
        setContent((prev) => ({
          ...prev,
          ...data,
          categories: data.categories || prev.categories || INITIAL_CONTENT.categories,
          processSteps: data.processSteps || prev.processSteps || INITIAL_CONTENT.processSteps,
          enquiries: data.enquiries || prev.enquiries || [],
          bookings: data.bookings || prev.bookings || [],
          subscribers: data.subscribers || prev.subscribers || [],
          emailLogs: data.emailLogs || prev.emailLogs || [],
          crmLeads: data.crmLeads || prev.crmLeads || [],
          chatConversations: data.chatConversations || prev.chatConversations || [],
          auditLogs: data.auditLogs || prev.auditLogs || [],
          revisions: data.revisions || prev.revisions || [],
        }));
        setError(null);
      } else {
        setError('Unable to sync latest studio content. Showing saved portfolio snapshot.');
        setContent((prev) => prev || INITIAL_CONTENT);
      }
    } catch (err) {
      console.warn('Network issue fetching content, using active fallback state:', err);
      setError('Connection issue while syncing studio data. Showing saved portfolio snapshot.');
      setContent((prev) => prev || INITIAL_CONTENT);
    } finally {
      setLoading(false);
    }
  }, [checkAuth, authedFetch]);

  useEffect(() => {
    refreshContent();
  }, [refreshContent]);

  const requestMagicLink = async (email?: string) => {
    try {
      const res = await fetch('/api/auth/request-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      return await res.json();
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
      const data = await res.json();
      if (data.ok) {
        const sId = data.sessionId || data.token;
        if (sId) {
          localStorage.setItem('davi_admin_session_token', sId);
        }
        setIsAuthenticated(true);
        setAdminUser(data.admin);
        await refreshContent();
        return { ok: true };
      }
      return { ok: false, error: data.error || 'Invalid credentials.' };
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
    localStorage.removeItem('davi_admin_session_token');
    setIsAuthenticated(false);
    setAdminUser(null);
    await refreshContent();
  };

  const submitEnquiry = async (enquiry: Partial<ProjectEnquiry>) => {
    try {
      const res = await fetch('/api/public/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(enquiry),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.enquiry) {
          setContent((prev) => ({
            ...prev,
            enquiries: [data.enquiry, ...prev.enquiries],
          }));
        }
        return { ok: true, message: data.message };
      }
      return { ok: false, errors: data.errors };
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
      const data = await res.json();
      if (res.ok && data.ok) {
        return {
          ok: true,
          message: data.message,
          isDuplicate: data.isDuplicate,
        };
      }
      return { ok: false, errors: data.errors };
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      const data = await res.json();
      if (res.ok && data.ok) {
        await refreshContent();
        return { ok: true, category: data.category };
      }
      return { ok: false, error: data.error || 'Failed to create category.' };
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
      const data = await res.json();
      if (res.ok && data.ok) {
        await refreshContent();
        return { ok: true, category: data.category };
      }
      return { ok: false, error: data.error || 'Failed to update category.' };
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
      if (res.ok) {
        await refreshContent();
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
      const data = await res.json();
      if (res.ok && data.ok) {
        await refreshContent();
        return { ok: true, reassignedCount: data.reassignedCount };
      }
      return { ok: false, error: data.error || 'Failed to delete category.' };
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        const data = await res.json();
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
        return await res.json();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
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
      if (res.ok) {
        await refreshContent();
        return true;
      }
    } catch (e) {
      console.error(e);
    }
    return false;
  };

  return (
    <CMSContext.Provider
      value={{
        content,
        diagnostics,
        metrics,
        loading,
        error,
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
