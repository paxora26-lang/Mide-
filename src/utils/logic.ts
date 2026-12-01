/**
 * Pure utility functions for davi.arraes Studio Portfolio & CMS
 */

export function slugify(text: string): string {
  return text
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-');
}

export function normalizeNairaSymbol(symbol?: string | null): string {
  const clean = (symbol || '').trim();
  if (!clean || clean === 'R$' || clean === '$' || clean === 'USD' || clean === 'BRL') {
    return '₦';
  }
  return clean;
}

export function normalizeNairaText(text?: string | null): string {
  if (!text) return '';
  return text.replace(/R\$\s?/g, '₦ ').replace(/\$\s?(?=\d)/g, '₦ ');
}

export function formatCurrency(amount: number, symbol: string = '₦'): string {
  if (isNaN(amount)) return `${symbol} 0`;
  const formatted = new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
  return `${symbol} ${formatted}`;
}

export function validateEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(String(email).toLowerCase());
}

export interface EnquiryInput {
  client_name?: string;
  client_email?: string;
  message?: string;
  project_type?: string;
  budget_range?: string;
}

export function validateEnquiry(input: EnquiryInput): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (!input.client_name || input.client_name.trim().length < 2) {
    errors.client_name = 'Name must be at least 2 characters.';
  }

  if (!input.client_email || !validateEmail(input.client_email)) {
    errors.client_email = 'Please provide a valid email address.';
  }

  if (!input.message || input.message.trim().length < 10) {
    errors.message = 'Please share more details about your project (at least 10 characters).';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function isTokenValid(tokenRecord?: { expires_at: number; used: boolean } | null): boolean {
  if (!tokenRecord) return false;
  if (tokenRecord.used) return false;
  return Date.now() < tokenRecord.expires_at;
}

export const LEGACY_DEFAULT_WHATSAPP_DIGITS = '5581900002418';
const LEGACY_DEFAULT_WHATSAPP_SET = new Set(['5581900002418', '81900002418']);

/**
 * Strips all non-digit characters from a phone number for official wa.me links.
 * Properly normalizes Nigerian local numbers (e.g. 0803..., 0812..., 0901..., 0701...
 * or 10-digit 803...) to +234 international format, preserves numbers that already
 * contain a country code, and auto-heals legacy numbers corrupted by a +55 prefix.
 */
export function sanitizeWhatsAppNumber(rawPhone?: string | null): string {
  let digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits) return LEGACY_DEFAULT_WHATSAPP_DIGITS;

  // Strip international dialing prefix "00" (e.g. 00234803...)
  if (digits.startsWith('00') && digits.length > 10) {
    digits = digits.slice(2);
  }

  // Auto-heal Nigerian local numbers previously corrupted with a Brazilian "55" prefix (e.g. 5508031234567)
  if (digits.length === 13 && /^550[789][01]\d{8}$/.test(digits)) {
    return `234${digits.slice(3)}`;
  }

  // Normalize "+234 0803..." where a trunk zero was included after 234
  if (digits.length === 14 && digits.startsWith('2340')) {
    return `234${digits.slice(4)}`;
  }

  // Nigerian 11-digit local number starting with 0 (e.g. 0803..., 0812..., 0901..., 0701...)
  if (digits.length === 11 && digits.startsWith('0')) {
    return `234${digits.slice(1)}`;
  }

  // Nigerian 10-digit mobile number without leading 0 (e.g. 803..., 812..., 901..., 701...)
  if (digits.length === 10 && /^[789][01]\d{8}$/.test(digits)) {
    return `234${digits}`;
  }

  return digits;
}

/**
 * Resolves the active studio WhatsApp number in clean international digits across
 * all SiteSettings phone fields, prioritizing any user-configured number over the
 * legacy default placeholder so WhatsApp icons never open a stale foreign number.
 */
export function resolveStudioWhatsAppNumber(settings?: {
  contact_whatsapp?: string | null;
  whatsapp_number?: string | null;
  chat_owner_whatsapp?: string | null;
  contact_phone?: string | null;
} | null): string {
  const candidates = [
    settings?.contact_whatsapp,
    settings?.whatsapp_number,
    settings?.chat_owner_whatsapp,
    settings?.contact_phone,
  ];

  let fallbackDigits = '';
  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    const sanitized = sanitizeWhatsAppNumber(trimmed);
    if (!fallbackDigits) fallbackDigits = sanitized;
    if (!LEGACY_DEFAULT_WHATSAPP_SET.has(sanitized)) {
      return sanitized;
    }
  }

  return fallbackDigits || LEGACY_DEFAULT_WHATSAPP_DIGITS;
}

/**
 * Resolves the human-readable WhatsApp display phone number from SiteSettings,
 * prioritizing any user-configured value over legacy placeholder strings.
 */
export function resolveStudioWhatsAppDisplay(settings?: {
  contact_whatsapp?: string | null;
  whatsapp_number?: string | null;
  chat_owner_whatsapp?: string | null;
  contact_phone?: string | null;
} | null): string {
  const candidates = [
    settings?.contact_whatsapp,
    settings?.whatsapp_number,
    settings?.chat_owner_whatsapp,
    settings?.contact_phone,
  ];

  let fallback = '';
  for (const raw of candidates) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) continue;
    if (!fallback) fallback = trimmed;
    if (!LEGACY_DEFAULT_WHATSAPP_SET.has(sanitizeWhatsAppNumber(trimmed))) {
      return trimmed;
    }
  }

  return fallback;
}

/**
 * Builds the official https://wa.me/<number>?text=<encodedMessage> Click-to-Chat URL.
 * Includes the selected photography package name when present.
 */
export function buildWhatsAppClickToChatUrl(options: {
  phone?: string | null;
  defaultMessage?: string | null;
  selectedPackage?: string | null;
}): string {
  const cleanPhone = sanitizeWhatsAppNumber(options.phone);
  const baseDefault =
    options.defaultMessage && options.defaultMessage.trim().length > 0
      ? options.defaultMessage.trim()
      : "Hello! I'm interested in your photography services.";

  const pkg = options.selectedPackage ? options.selectedPackage.trim() : '';
  const hasValidPackage =
    pkg.length > 0 &&
    pkg.toLowerCase() !== 'undecided' &&
    pkg.toLowerCase() !== 'general';

  let finalMessage = baseDefault;

  if (hasValidPackage) {
    if (baseDefault.includes('[Selected Package]')) {
      finalMessage = baseDefault.replace(/\[Selected Package\]/g, pkg);
    } else if (baseDefault.includes('{{package}}')) {
      finalMessage = baseDefault.replace(/\{\{package\}\}/g, pkg);
    } else {
      const normalizedBase = baseDefault.endsWith('.') || baseDefault.endsWith('!') || baseDefault.endsWith('?')
        ? baseDefault
        : `${baseDefault}.`;
      finalMessage = `${normalizedBase} I'd like to know more about the ${pkg} package.`;
    }
  } else {
    // Strip any unreplaced placeholder tokens if no package is selected yet
    finalMessage = baseDefault
      .replace(/\s*I'd like to know more about the \[Selected Package\] package\.?/gi, '')
      .replace(/\[Selected Package\]/g, 'photography')
      .replace(/\{\{package\}\}/g, 'photography')
      .trim();
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(finalMessage)}`;
}

export interface BookingWhatsAppPayload {
  phone?: string | null;
  brandName?: string | null;
  clientName: string;
  clientEmail: string;
  selectionType: 'category' | 'package' | 'project';
  selectedLabel: string;
  categoryName?: string | null;
  packageName?: string | null;
  packagePriceFormatted?: string | null;
  preferredDate?: string | null;
  message: string;
}

/**
 * Formats an exact, structured WhatsApp quote message tailored to the
 * visitor's selected work category / package and submitted booking details.
 */
export function buildBookingWhatsAppMessage(payload: BookingWhatsAppPayload): string {
  const studio = (payload.brandName || 'Midecoys Photography').trim();
  const lines: string[] = [
    `Hello ${studio}! I'd like to request a production quote.`,
    '',
    `• Name: ${payload.clientName.trim()}`,
    `• Email: ${payload.clientEmail.trim()}`,
  ];

  if (payload.selectionType === 'package') {
    const cat = (payload.categoryName || '').trim();
    if (cat) {
      lines.push(`• Category of Work: ${cat}`);
    }
    const pkgLabel = (payload.packageName || payload.selectedLabel).trim();
    const pricePart = payload.packagePriceFormatted?.trim()
      ? ` (${payload.packagePriceFormatted.trim()})`
      : '';
    lines.push(`• Selected Package: ${pkgLabel}${pricePart}`);
  } else if (payload.selectionType === 'category') {
    lines.push(`• Category of Work: ${(payload.categoryName || payload.selectedLabel).trim()}`);
  } else {
    lines.push(`• Project / Service: ${payload.selectedLabel.trim()}`);
  }

  if (payload.preferredDate && payload.preferredDate.trim().length > 0) {
    lines.push(`• Target Date: ${payload.preferredDate.trim()}`);
  }

  lines.push(`• Project Scope & Timeline: ${payload.message.trim()}`);

  return lines.join('\n');
}

/**
 * Builds the official https://wa.me/<phone>?text=<encoded> forwarding URL
 * carrying the exact quote form selections and user-entered details.
 */
export function buildBookingWhatsAppUrl(payload: BookingWhatsAppPayload): string {
  const cleanPhone = sanitizeWhatsAppNumber(payload.phone);
  const formattedMessage = buildBookingWhatsAppMessage(payload);
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(formattedMessage)}`;
}

export interface CategoryPackageLike {
  id: string;
  name: string;
  category?: string;
  price: number;
  order_index?: number;
  published?: boolean;
}

export interface CategoryRecordLike {
  name: string;
  visibility?: boolean;
  sort_order?: number;
}

/**
 * Returns the ordered list of distinct photography categories that have pricing packages
 * or are enabled in the CMS category list.
 */
export function getPackageCategories(
  packages: CategoryPackageLike[],
  categories?: CategoryRecordLike[]
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  const addCategory = (raw?: string) => {
    const clean = (raw || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  };

  if (categories && categories.length > 0) {
    const sortedCats = [...categories]
      .filter((c) => c.visibility !== false)
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
    for (const c of sortedCats) {
      addCategory(c.name);
    }
  }

  for (const pkg of packages) {
    addCategory(pkg.category || 'Commercial');
  }

  if (result.length === 0) {
    result.push('Commercial');
  }

  return result;
}

/**
 * Filters pricing packages for a selected photography category (case-insensitive).
 * Falls back to 'Commercial' when a package has no explicit category field.
 */
export function filterPackagesByCategory<T extends CategoryPackageLike>(
  packages: T[],
  selectedCategory: string
): T[] {
  const target = (selectedCategory || 'Commercial').trim().toLowerCase();
  if (!target || target === 'all') {
    return [...packages].sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
  }
  const matching = packages.filter(
    (pkg) => ((pkg.category || 'Commercial').trim().toLowerCase() === target)
  );
  return matching.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  endIndex: number;
}

/**
 * Pure pagination helper that safely clamps page bounds and returns the slice
 * for viewport-fitted CMS lists and grids.
 */
export function paginateItems<T>(
  items: T[],
  requestedPage: number,
  perPage: number
): PaginatedResult<T> {
  const safePerPage = Math.max(1, Math.floor(perPage));
  const totalItems = items.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safePerPage));
  const page = Math.min(Math.max(1, Math.floor(requestedPage || 1)), totalPages);
  const startIndex = (page - 1) * safePerPage;
  const endIndex = Math.min(startIndex + safePerPage, totalItems);
  return {
    items: items.slice(startIndex, endIndex),
    page,
    totalPages,
    totalItems,
    startIndex,
    endIndex,
  };
}

/**
 * Synchronizes paired SiteSettings alias fields whenever any member of an alias
 * group is updated so CMS editors and public components never drift out of sync.
 */
export function normalizeSettingsPatch<T extends Record<string, any>>(
  current: T,
  patch: Partial<T>
): T {
  const next: Record<string, any> = { ...current, ...patch };

  const syncPair = (a: string, b: string) => {
    const aProvided = Object.prototype.hasOwnProperty.call(patch, a) && patch[a] !== undefined;
    const bProvided = Object.prototype.hasOwnProperty.call(patch, b) && patch[b] !== undefined;
    const aChanged = aProvided && patch[a] !== current[a];
    const bChanged = bProvided && patch[b] !== current[b];

    if (aChanged && !bChanged) {
      next[b] = patch[a];
    } else if (bChanged && !aChanged) {
      next[a] = patch[b];
    } else if (aProvided && !bProvided && next[b] === undefined) {
      next[b] = patch[a];
    } else if (bProvided && !aProvided && next[a] === undefined) {
      next[a] = patch[b];
    }
  };

  // Sync WhatsApp / phone channels together whenever any one of them changes
  // Prioritize contact_whatsapp first so human-readable formatting is preserved while
  // whatsapp_number & chat_owner_whatsapp always carry clean international digits.
  // Also allow explicit deletion (clearing to empty string) to clear paired aliases.
  const waKeys = ['contact_whatsapp', 'whatsapp_number', 'chat_owner_whatsapp'] as const;
  const changedWaKey = waKeys.find(
    (k) =>
      Object.prototype.hasOwnProperty.call(patch, k) &&
      patch[k] !== undefined &&
      patch[k] !== current[k]
  );
  if (changedWaKey) {
    const updatedWa = String(patch[changedWaKey] ?? '').trim();
    if (updatedWa === '') {
      next.contact_whatsapp = '';
      next.whatsapp_number = '';
      next.chat_owner_whatsapp = '';
      if (
        !Object.prototype.hasOwnProperty.call(patch, 'contact_phone') ||
        patch.contact_phone === current.contact_phone
      ) {
        next.contact_phone = '';
      }
    } else {
      const sanitized = sanitizeWhatsAppNumber(updatedWa);
      next.whatsapp_number = sanitized;
      next.chat_owner_whatsapp = sanitized;
      if (changedWaKey === 'contact_whatsapp') {
        next.contact_whatsapp = updatedWa;
        next.contact_phone = updatedWa;
      } else {
        if (
          !Object.prototype.hasOwnProperty.call(patch, 'contact_whatsapp') ||
          patch.contact_whatsapp === current.contact_whatsapp
        ) {
          next.contact_whatsapp = updatedWa;
        }
        if (
          !Object.prototype.hasOwnProperty.call(patch, 'contact_phone') ||
          patch.contact_phone === current.contact_phone
        ) {
          next.contact_phone = next.contact_whatsapp;
        }
      }
    }
  }

  // Paired text & toggle aliases
  syncPair('announcement_enabled', 'announcement_banner_enabled');
  syncPair('announcement_text', 'announcement_banner_text');
  syncPair('cta_banner_subheadline', 'cta_banner_subtext');
  syncPair('cta_banner_button_text', 'cta_banner_button_label');
  syncPair('availability_status', 'cta_banner_badge');
  syncPair('hero_primary_cta_text', 'hero_cta_primary_label');
  syncPair('hero_secondary_cta_text', 'hero_cta_secondary_label');
  syncPair('contact_location_text', 'location');
  syncPair('about_image_url', 'studio_image_url');
  syncPair('seo_og_image', 'og_image');
  syncPair('welcome_email_cta_text', 'welcome_email_cta_label');
  syncPair('logo_url', 'logo_dark_url');

  return next as T;
}

/**
 * Synchronizes paired ThemeSettings alias fields so CSS tokens and CMS theme editor
 * stay consistent across background, accent, and typography properties.
 */
export function normalizeThemePatch<T extends Record<string, any>>(
  current: T,
  patch: Partial<T>
): T {
  const next: Record<string, any> = { ...current, ...patch };

  const syncPair = (a: string, b: string) => {
    const aProvided = Object.prototype.hasOwnProperty.call(patch, a) && patch[a] !== undefined;
    const bProvided = Object.prototype.hasOwnProperty.call(patch, b) && patch[b] !== undefined;
    const aChanged = aProvided && patch[a] !== current[a];
    const bChanged = bProvided && patch[b] !== current[b];

    if (aChanged && !bChanged) {
      next[b] = patch[a];
    } else if (bChanged && !aChanged) {
      next[a] = patch[b];
    } else if (aProvided && !bProvided && next[b] === undefined) {
      next[b] = patch[a];
    } else if (bProvided && !aProvided && next[a] === undefined) {
      next[a] = patch[b];
    }
  };

  syncPair('background_primary', 'bg_primary');
  syncPair('background_secondary', 'bg_secondary');
  syncPair('accent_primary', 'accent_color');
  syncPair('font_body', 'font_sans');

  return next as T;
}

/**
 * Filters a full CMS state (including admin drafts) down to strictly published &
 * visible public records so authenticated admins viewing the public site see the
 * exact same published output as anonymous visitors.
 */
export function selectPublishedContent<
  T extends {
    navigation?: Array<{ visibility?: boolean; position: number }>;
    pages?: Array<{ publication_status?: string }>;
    pageSections?: Array<{ enabled?: boolean; position: number; section_type: string }>;
    categories?: Array<{ visibility?: boolean; sort_order: number }>;
    portfolio?: Array<{ published?: boolean; status?: string; order_index: number }>;
    services?: Array<{ published?: boolean; visibility?: boolean; order_index: number }>;
    packages?: Array<{ published?: boolean; order_index: number }>;
    faqs?: Array<{ published?: boolean; visibility?: boolean; order_index: number }>;
    testimonials?: Array<{
      published?: boolean;
      visibility?: boolean;
      consent_status?: boolean;
      order_index: number;
    }>;
    statistics?: Array<{ visibility?: boolean; order_index: number }>;
  }
>(state: T) {
  const hiddenHomeSectionTypes = new Set(['header', 'footer', 'process', 'workflow']);

  return {
    ...state,
    navigation: [...(state.navigation || [])]
      .filter((n) => n.visibility !== false)
      .sort((a, b) => a.position - b.position),
    pages: [...(state.pages || [])].filter(
      (p) => !p.publication_status || p.publication_status === 'published'
    ),
    pageSections: [...(state.pageSections || [])]
      .filter((s) => s.enabled !== false && !hiddenHomeSectionTypes.has(s.section_type))
      .sort((a, b) => a.position - b.position),
    categories: [...(state.categories || [])]
      .filter((c) => c.visibility !== false)
      .sort((a, b) => a.sort_order - b.sort_order),
    portfolio: [...(state.portfolio || [])]
      .filter((p) => p.published !== false && (!p.status || p.status === 'published'))
      .sort((a, b) => a.order_index - b.order_index),
    services: [...(state.services || [])]
      .filter((s) => s.published !== false && s.visibility !== false)
      .sort((a, b) => a.order_index - b.order_index),
    packages: [...(state.packages || [])]
      .filter((pkg) => pkg.published !== false)
      .sort((a, b) => a.order_index - b.order_index),
    faqs: [...(state.faqs || [])]
      .filter((f) => f.published !== false && f.visibility !== false)
      .sort((a, b) => a.order_index - b.order_index),
    testimonials: [...(state.testimonials || [])]
      .filter(
        (t) =>
          t.published !== false &&
          t.visibility !== false &&
          t.consent_status !== false
      )
      .sort((a, b) => a.order_index - b.order_index),
    statistics: [...(state.statistics || [])]
      .filter((st) => st.visibility !== false)
      .sort((a, b) => a.order_index - b.order_index),
  };
}

export type ResolvedAppRoute =
  | { type: 'admin' }
  | { type: 'home' }
  | { type: 'about' }
  | { type: 'portfolio' }
  | { type: 'portfolio_slug'; slug: string }
  | { type: 'services' }
  | { type: 'packages' }
  | { type: 'contact' }
  | { type: 'not_found'; path: string };

/**
 * Normalizes a URL pathname and resolves it to a known application route
 * or an explicit 404 not_found route so invalid URLs never render blank views.
 */
export function resolveAppRoute(rawPathname: string): ResolvedAppRoute {
  const withoutQuery = (rawPathname || '/').split(/[?#]/)[0] || '/';
  const trimmed = withoutQuery.length > 1 ? withoutQuery.replace(/\/+$/, '') : withoutQuery;
  const normalized = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;

  if (normalized === '/cmssuperadmin2026' || normalized.startsWith('/cmssuperadmin2026/')) {
    return { type: 'admin' };
  }
  if (normalized === '/' || normalized === '') return { type: 'home' };
  if (normalized === '/about') return { type: 'about' };
  if (normalized === '/portfolio') return { type: 'portfolio' };
  if (normalized.startsWith('/portfolio/')) {
    const slug = normalized.slice('/portfolio/'.length).trim();
    if (slug && !slug.includes('/')) {
      return { type: 'portfolio_slug', slug };
    }
    return { type: 'not_found', path: normalized };
  }
  if (normalized === '/services') return { type: 'services' };
  if (normalized === '/packages') return { type: 'packages' };
  if (normalized === '/contact') return { type: 'contact' };

  return { type: 'not_found', path: normalized };
}

export const POPUP_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours

/**
 * Determines whether the initial-entry pricing/guide popup should open.
 * - Always opens when explicitly triggered via `forceOpen`.
 * - Never auto-opens when disabled or when the visitor has already subscribed.
 * - Auto-opens on initial visit (no prior timestamp) or once >= 24 hours have elapsed
 *   since the last time the popup was shown/dismissed.
 */
export function shouldShowEntryPopup(params: {
  enabled: boolean;
  forceOpen: boolean;
  subscribed: boolean;
  lastShownAt: string | number | null | undefined;
  nowMs?: number;
  cooldownMs?: number;
}): boolean {
  if (params.forceOpen) return true;
  if (!params.enabled) return false;
  if (params.subscribed) return false;

  const { lastShownAt } = params;
  if (lastShownAt === null || lastShownAt === undefined || lastShownAt === '') {
    return true;
  }

  const parsedMs =
    typeof lastShownAt === 'number' ? lastShownAt : Date.parse(String(lastShownAt));
  if (!Number.isFinite(parsedMs)) {
    return true;
  }

  const nowMs = params.nowMs ?? Date.now();
  const cooldownMs = params.cooldownMs ?? POPUP_COOLDOWN_MS;
  return nowMs - parsedMs >= cooldownMs;
}

export const MAX_PROJECT_GALLERY_IMAGES = 200;

/**
 * Parses one or many image URLs pasted into the Selected Work gallery uploader
 * (separated by newlines, commas, or spaces) and returns clean non-empty entries.
 */
export function parseBulkImageUrls(rawInput: string): string[] {
  if (!rawInput || !rawInput.trim()) return [];
  const lines = rawInput
    .split(/[\r\n]+/)
    .flatMap((line) => {
      const trimmed = line.trim();
      if (!trimmed) return [];
      // Preserve data:image/...;base64,... URLs intact (they contain a comma)
      if (trimmed.startsWith('data:image/')) return [trimmed];
      return trimmed.split(',').map((part) => part.trim());
    })
    .filter(Boolean);

  return lines.filter(
    (entry) =>
      entry.startsWith('http://') ||
      entry.startsWith('https://') ||
      entry.startsWith('/') ||
      entry.startsWith('data:image/')
  );
}

/**
 * Appends incoming photographs into an existing Selected Work gallery cleanly,
 * preserving order and supporting at least 50+ (up to 200) photographs per project.
 */
export function mergeGalleryImages(
  existing: string[] | undefined,
  incoming: string[],
  maxCount: number = MAX_PROJECT_GALLERY_IMAGES
): string[] {
  const base = Array.isArray(existing) ? existing.filter(Boolean) : [];
  const additions = incoming.map((u) => (u || '').trim()).filter(Boolean);
  if (additions.length === 0) return base.slice(0, maxCount);
  return [...base, ...additions].slice(0, maxCount);
}

export interface ResolvedBrandVisuals {
  headerLogoUrl: string;
  footerLogoUrl: string;
  footerWatermarkText: string;
  faviconUrl: string;
}

const LEGACY_PLACEHOLDER_LOGOS = new Set([
  '/assets/studio/photographer-portrait.svg',
]);

const LEGACY_PLACEHOLDER_FAVICONS = new Set([
  '/favicon.ico',
]);

/**
 * Resolves brand visual assets (header logo, footer logo, opaced footer watermark name,
 * and favicon) cleanly with predictable fallbacks while ignoring legacy placeholder paths.
 */
export function resolveBrandVisuals(settings?: {
  brand_name?: string;
  logo_url?: string;
  logo_dark_url?: string;
  logo_light_url?: string;
  footer_logo_url?: string;
  footer_watermark_text?: string;
  favicon_url?: string;
} | null): ResolvedBrandVisuals {
  const clean = (value?: string | null) => (typeof value === 'string' ? value.trim() : '');
  const cleanLogo = (value?: string | null) => {
    const v = clean(value);
    return v && !LEGACY_PLACEHOLDER_LOGOS.has(v) ? v : '';
  };
  const cleanFavicon = (value?: string | null) => {
    const v = clean(value);
    return v && !LEGACY_PLACEHOLDER_FAVICONS.has(v) ? v : '';
  };

  const brandName = clean(settings?.brand_name) || 'Midecoys Photography';
  const headerLogoUrl =
    cleanLogo(settings?.logo_url) ||
    cleanLogo(settings?.logo_dark_url) ||
    cleanLogo(settings?.logo_light_url);
  const footerLogoUrl = cleanLogo(settings?.footer_logo_url) || headerLogoUrl;
  const footerWatermarkText = clean(settings?.footer_watermark_text) || brandName;
  const faviconUrl = cleanFavicon(settings?.favicon_url) || '/icon.svg';

  return {
    headerLogoUrl,
    footerLogoUrl,
    footerWatermarkText,
    faviconUrl,
  };
}

export const CMS_PUBLIC_SNAPSHOT_KEY = 'midecoys_live_snapshot_v1';
export const CMS_PUBLIC_SNAPSHOT_VERSION = 1;

const PUBLIC_SNAPSHOT_KEYS = [
  'settings',
  'theme',
  'navigation',
  'pages',
  'pageSections',
  'categories',
  'portfolio',
  'services',
  'packages',
  'faqs',
  'testimonials',
  'processSteps',
  'statistics',
] as const;

/**
 * Extracts strictly public CMS fields for fast client display caching on refresh,
 * stripping all private admin collections (enquiries, bookings, CRM leads, subscribers,
 * chat conversations, email logs, audit logs, revisions, diagnostics).
 */
export function stripPrivateAdminFields(
  state: Record<string, any> | null | undefined
): Record<string, any> {
  if (!state || typeof state !== 'object') return {};
  const result: Record<string, any> = {
    _snapshotVersion: CMS_PUBLIC_SNAPSHOT_VERSION,
    _cachedAt: Date.now(),
  };
  for (const key of PUBLIC_SNAPSHOT_KEYS) {
    if (Object.prototype.hasOwnProperty.call(state, key) && state[key] !== undefined) {
      result[key] = state[key];
    }
  }
  return result;
}

/**
 * Serializes the public portion of CMSContentState for instant zero-flash
 * rendering on page refresh while live Supabase data revalidates.
 */
export function serializePublicSnapshotForCache(
  state: Record<string, any> | null | undefined
): string {
  return JSON.stringify(stripPrivateAdminFields(state));
}

/**
 * Safely parses a cached public CMS snapshot string from browser storage.
 * Returns null if missing, malformed, wrong version, or missing required structure.
 */
export function parseCachedPublicSnapshot(
  raw: string | null | undefined
): Record<string, any> | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    if (parsed._snapshotVersion !== CMS_PUBLIC_SNAPSHOT_VERSION) return null;
    if (!parsed.settings || typeof parsed.settings !== 'object' || Array.isArray(parsed.settings)) {
      return null;
    }
    if (!Array.isArray(parsed.portfolio)) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Merges a validated cached public snapshot on top of factory defaults so newly
 * added schema keys exist while explicitly saved empty strings and empty arrays
 * from Supabase are preserved verbatim.
 */
export function mergePublicSnapshotWithDefaults<
  T extends { settings: Record<string, any>; theme: Record<string, any> }
>(defaults: T, snapshot: Record<string, any> | null | undefined): T {
  if (!snapshot || typeof snapshot !== 'object') return defaults;
  const merged: Record<string, any> = { ...defaults };
  for (const key of PUBLIC_SNAPSHOT_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(snapshot, key) || snapshot[key] === undefined) {
      continue;
    }
    if (key === 'settings') {
      merged.settings = { ...defaults.settings, ...(snapshot.settings || {}) };
    } else if (key === 'theme') {
      merged.theme = { ...defaults.theme, ...(snapshot.theme || {}) };
    } else if (Array.isArray(snapshot[key])) {
      merged[key] = snapshot[key];
    }
  }
  return merged as T;
}

/**
 * Normalizes internal app route paths by stripping query strings, hashes, and
 * trailing slashes (except root '/') so page SEO lookups and active nav states
 * never mismatch on '/about/' or '/#faq'.
 */
export function normalizeRoutePath(rawPath?: string | null): string {
  const withoutQuery = (rawPath || '/').split(/[?#]/)[0] || '/';
  const collapsed = withoutQuery.replace(/\/{2,}/g, '/');
  const trimmed = collapsed.length > 1 ? collapsed.replace(/\/+$/, '') : collapsed;
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

/**
 * Normalizes a CMS Instagram field (either '@handle', 'handle', or full
 * 'https://instagram.com/handle') into a valid external Instagram profile URL.
 * Returns null if the field is empty or uses a disallowed scheme.
 */
export function normalizeInstagramUrl(raw?: string | null): string | null {
  const value = (raw || '').trim();
  if (!value) return null;
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.toString();
      }
      return null;
    } catch {
      return null;
    }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    // Reject javascript:, data:, vbscript:, etc.
    return null;
  }
  const handle = value
    .replace(/^(?:www\.)?instagram\.com\//i, '')
    .replace(/^@+/, '')
    .replace(/^\/+/, '')
    .trim();
  if (!handle) return null;
  return `https://instagram.com/${handle}`;
}

/**
 * Validates that a server redirect target is either a safe http(s) URL or a
 * single-slash root-relative path (blocking protocol-relative '//evil.com',
 * CRLF/control-character header injection, and javascript:/data: schemes).
 */
export function isSafeRedirectUrl(raw?: string | null): boolean {
  const value = (raw || '').trim();
  if (!value) return false;
  if (/[\r\n\x00-\x1f\x7f]/.test(value)) return false;
  if (value.startsWith('/')) {
    return !value.startsWith('//');
  }
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const LEGACY_TEMPLATE_BRANDS = new Set([
  'davi arraes',
  'davi.arraes',
  'davi arraes photography',
  'davi arraes studio',
]);

/**
 * Resolves the public display creator/studio name. If `creator_name` still holds
 * the untouched legacy template value ("Davi Arraes") while `brand_name` has been
 * customized (e.g. "mide.coys"), displays the live `brand_name` instead so former
 * placeholder branding never leaks into modals, signatures, or headers.
 */
export function resolveDisplayCreatorName(settings?: {
  creator_name?: string | null;
  brand_name?: string | null;
} | null): string {
  const creator = (settings?.creator_name || '').trim();
  const brand = (settings?.brand_name || '').trim();
  const brandIsCustom = Boolean(brand) && !LEGACY_TEMPLATE_BRANDS.has(brand.toLowerCase());
  const creatorIsLegacy = !creator || LEGACY_TEMPLATE_BRANDS.has(creator.toLowerCase());

  if (creatorIsLegacy && brandIsCustom) {
    return brand;
  }
  if (creator) return creator;
  if (brand) return brand;
  return 'Midecoys Photography';
}

/**
 * Resolves a page's SEO title without leaking legacy template branding
 * ("Davi Arraes Photography" / "Davi Arraes") when the studio brand name has
 * been customized in CMS settings.
 */
export function resolvePageSeoTitle(
  pageSeoTitle?: string | null,
  brandName?: string | null,
  fallbackTitle?: string | null
): string {
  const cleanBrand = (brandName || '').trim();
  const brandIsCustom = Boolean(cleanBrand) && !LEGACY_TEMPLATE_BRANDS.has(cleanBrand.toLowerCase());
  const raw = (pageSeoTitle || fallbackTitle || '').trim();
  if (!raw) return cleanBrand || 'Midecoys Photography';
  if (!brandIsCustom) return raw;
  return raw
    .replace(/Davi Arraes Photography/gi, cleanBrand)
    .replace(/Davi Arraes Studio/gi, cleanBrand)
    .replace(/Davi Arraes/gi, cleanBrand);
}

/**
 * Safely serializes an object for embedding inside an HTML `<script>` tag,
 * escaping `<`, `>`, `&`, and Unicode line separators to prevent script breakout.
 */
export function serializeInlineBootstrapJson(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}



