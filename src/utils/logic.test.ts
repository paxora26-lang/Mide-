import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  slugify,
  formatCurrency,
  validateEnquiry,
  isTokenValid,
  sanitizeWhatsAppNumber,
  buildWhatsAppClickToChatUrl,
  buildBookingWhatsAppMessage,
  buildBookingWhatsAppUrl,
  getPackageCategories,
  filterPackagesByCategory,
  normalizeNairaSymbol,
  normalizeNairaText,
  paginateItems,
  normalizeSettingsPatch,
  normalizeThemePatch,
  selectPublishedContent,
  resolveAppRoute,
  normalizeRoutePath,
  normalizeInstagramUrl,
  isSafeRedirectUrl,
  resolveDisplayCreatorName,
  resolvePageSeoTitle,
  serializeInlineBootstrapJson,
  POPUP_COOLDOWN_MS,
  shouldShowEntryPopup,
  parseBulkImageUrls,
  mergeGalleryImages,
  resolveBrandVisuals,
  resolveStudioWhatsAppNumber,
  resolveStudioWhatsAppDisplay,
  stripPrivateAdminFields,
  serializePublicSnapshotForCache,
  parseCachedPublicSnapshot,
  mergePublicSnapshotWithDefaults,
} from './logic.js';
import { PortfolioProjectSchema, SiteSettingsSchema, PackageSchema } from '../lib/schemas.js';
import { INITIAL_CONTENT } from '../lib/initialData.js';
import { CMSDataService } from '../server/cmsService.js';

test('slugify transforms Portuguese titles into clean URL slugs', () => {
  assert.equal(slugify('Mareté Cervejaria Artesanal'), 'marete-cervejaria-artesanal');
  assert.equal(slugify('Grão Miúdo Pães & Cia'), 'grao-miudo-paes-cia');
  assert.equal(slugify('  Projeto 2026!  '), 'projeto-2026');
});

test('formatCurrency and Naira normalizers format numbers accurately in Naira (₦)', () => {
  assert.equal(formatCurrency(2800), '₦ 2.800');
  assert.equal(formatCurrency(6500, '₦'), '₦ 6.500');
  assert.equal(formatCurrency(11900, 'R$'), 'R$ 11.900');
  assert.equal(normalizeNairaSymbol('R$'), '₦');
  assert.equal(normalizeNairaSymbol('$'), '₦');
  assert.equal(normalizeNairaSymbol('₦'), '₦');
  assert.equal(
    normalizeNairaText('or 3x of R$ 933.33 · R$ 2,660 via instant transfer'),
    'or 3x of ₦ 933.33 · ₦ 2,660 via instant transfer'
  );
});

test('validateEnquiry catches empty or invalid fields', () => {
  const invalid = validateEnquiry({
    client_name: '',
    client_email: 'invalid-email',
    message: 'short',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.client_name);
  assert.ok(invalid.errors.client_email);
  assert.ok(invalid.errors.message);

  const valid = validateEnquiry({
    client_name: 'Ana Beatriz Lins',
    client_email: 'ana@empresa.com.br',
    message: 'Gostaria de cotar um ensaio de embalagens para 8 novos produtos.',
  });
  assert.equal(valid.valid, true);
  assert.equal(Object.keys(valid.errors).length, 0);
});

test('isTokenValid checks expiration and used status accurately', () => {
  const future = Date.now() + 60000;
  const past = Date.now() - 60000;

  assert.equal(isTokenValid({ expires_at: future, used: false }), true);
  assert.equal(isTokenValid({ expires_at: future, used: true }), false);
  assert.equal(isTokenValid({ expires_at: past, used: false }), false);
  assert.equal(isTokenValid(null), false);
});

test('buildWhatsAppClickToChatUrl builds official wa.me links with and without selected package', () => {
  assert.equal(sanitizeWhatsAppNumber('+55 (81) 90000-2418'), '5581900002418');

  const withoutPkg = buildWhatsAppClickToChatUrl({
    phone: '+55 (81) 90000-2418',
    defaultMessage: "Hello! I'm interested in your photography services.",
  });
  assert.equal(
    withoutPkg,
    `https://wa.me/5581900002418?text=${encodeURIComponent(
      "Hello! I'm interested in your photography services."
    )}`
  );

  const withPkg = buildWhatsAppClickToChatUrl({
    phone: '5581900002418',
    defaultMessage: "Hello! I'm interested in your photography services.",
    selectedPackage: 'Editorial Campaign',
  });
  assert.equal(
    withPkg,
    `https://wa.me/5581900002418?text=${encodeURIComponent(
      "Hello! I'm interested in your photography services. I'd like to know more about the Editorial Campaign package."
    )}`
  );
});

test('buildBookingWhatsAppUrl formats exact details based on selected work category or package', () => {
  const categoryUrl = buildBookingWhatsAppUrl({
    phone: '0803 555 0199',
    brandName: 'Midecoys Photography',
    clientName: 'Clara Monteiro',
    clientEmail: 'clara@studio.com',
    selectionType: 'category',
    selectedLabel: 'Weddings',
    categoryName: 'Weddings',
    preferredDate: '2026-12-18',
    message: 'Full-day editorial wedding coverage in Lagos.',
  });

  assert.ok(categoryUrl.startsWith('https://wa.me/2348035550199?text='));
  const decodedCategory = decodeURIComponent(categoryUrl.split('?text=')[1]);
  assert.ok(decodedCategory.includes('• Name: Clara Monteiro'));
  assert.ok(decodedCategory.includes('• Email: clara@studio.com'));
  assert.ok(decodedCategory.includes('• Category of Work: Weddings'));
  assert.ok(decodedCategory.includes('• Target Date: 2026-12-18'));
  assert.ok(decodedCategory.includes('• Project Scope & Timeline: Full-day editorial wedding coverage in Lagos.'));

  const pkgMessage = buildBookingWhatsAppMessage({
    brandName: 'davi.arraes',
    clientName: 'Lucas Silva',
    clientEmail: 'lucas@brand.co',
    selectionType: 'package',
    selectedLabel: 'Full Campaign',
    categoryName: 'Commercial',
    packageName: 'Full Campaign',
    packagePriceFormatted: '₦ 6.500',
    message: 'Product launch lookbook for 12 SKUs.',
  });

  assert.ok(pkgMessage.includes('• Category of Work: Commercial'));
  assert.ok(pkgMessage.includes('• Selected Package: Full Campaign (₦ 6.500)'));
  assert.equal(pkgMessage.includes('Target Date'), false);
});

test('PortfolioProjectSchema accepts dynamic custom categories created in the CMS', () => {
  const parsed = PortfolioProjectSchema.safeParse({
    title: 'Fine Art Monochrome Study',
    slug: 'fine-art-monochrome-study',
    category: 'Fine Art Monochrome',
    description: 'Studio lighting exploration',
    cover_image: '/assets/studio/editorial-1.svg',
    images: ['/assets/studio/editorial-1.svg'],
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.category, 'Fine Art Monochrome');
  }
});

test('getPackageCategories and filterPackagesByCategory return distinct prices per selected category', () => {
  const samplePackages = [
    { id: '1', name: 'Essential Session', category: 'Commercial', price: 2800, order_index: 1 },
    { id: '2', name: 'Full Campaign', category: 'Commercial', price: 6500, order_index: 2 },
    { id: '3', name: 'Signature Wedding', category: 'Weddings', price: 7900, order_index: 3 },
    { id: '4', name: 'Studio Lookbook', category: 'Fashion', price: 3200, order_index: 4 },
  ];
  const sampleCategories = [
    { name: 'Commercial', visibility: true, sort_order: 1 },
    { name: 'Weddings', visibility: true, sort_order: 2 },
    { name: 'Fashion', visibility: true, sort_order: 3 },
  ];

  const cats = getPackageCategories(samplePackages, sampleCategories);
  assert.deepEqual(cats, ['Commercial', 'Weddings', 'Fashion']);

  const weddingPkgs = filterPackagesByCategory(samplePackages, 'Weddings');
  assert.equal(weddingPkgs.length, 1);
  assert.equal(weddingPkgs[0].name, 'Signature Wedding');
  assert.equal(weddingPkgs[0].price, 7900);

  const parsedPkg = PackageSchema.safeParse({
    name: 'Destination Wedding Weekend',
    category: 'Weddings',
    price: 12500,
    timeframe_label: '6 WEEKS',
    features: ['Full weekend documentary', 'Fine art linen album'],
  });
  assert.equal(parsedPkg.success, true);
  if (parsedPkg.success) {
    assert.equal(parsedPkg.data.category, 'Weddings');
    assert.equal(parsedPkg.data.price, 12500);
  }
});

test('SiteSettingsSchema preserves hero CTA button destinations and WhatsApp settings', () => {
  const parsed = SiteSettingsSchema.safeParse({
    brand_name: 'Lumina Studio',
    tagline: 'Visual Storytelling',
    hero_headline: 'Editorial & Commercial Photography',
    hero_subheadline: 'Crafting iconic imagery',
    hero_cta_text: 'Explore Works',
    hero_primary_cta_text: 'View Portfolio',
    hero_primary_cta_url: '#portfolio',
    hero_secondary_cta_text: 'Book a Shoot',
    hero_secondary_cta_url: '#contact',
    hero_image: '/assets/studio/hero.svg',
    about_text: 'Over a decade of visual storytelling.',
    about_image: '/assets/studio/portrait.svg',
    years_experience: 12,
    projects_completed: 240,
    awards_won: 18,
    client_satisfaction: '99%',
    contact_email: 'studio@lumina.com',
    contact_phone: '+1 555 234 5678',
    address: 'SoHo, New York',
    whatsapp_number: '+15552345678',
    whatsapp_default_message: 'Hello Studio!',
    whatsapp_enabled: true,
    navbar_cta_label: 'Book a Session',
    navbar_show_availability: false,
    navbar_show_guide_button: false,
    hero_show_stamp: true,
    hero_stamp_text: '• AVAILABLE FOR SHOOTS • 2026',
    hero_show_floating_cards: true,
    hero_show_card_1: false,
    hero_card_1_title: '12 years',
    hero_card_1_subtitle: 'of visual direction',
    hero_card_2_title: '+240 brands',
    hero_card_2_subtitle: 'worldwide',
    about_show_image_cards: true,
    about_show_stats: false,
    about_image_badge_text: 'NEW YORK • STUDIO',
    footer_copyright_text: '© 2026 Lumina Studio',
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.equal(parsed.data.hero_primary_cta_url, '#portfolio');
    assert.equal(parsed.data.hero_secondary_cta_url, '#contact');
    assert.equal(parsed.data.whatsapp_number, '+15552345678');
    assert.equal(parsed.data.navbar_cta_label, 'Book a Session');
    assert.equal(parsed.data.hero_card_1_title, '12 years');
    assert.equal(parsed.data.hero_card_2_title, '+240 brands');
    assert.equal(parsed.data.about_image_badge_text, 'NEW YORK • STUDIO');
    assert.equal(parsed.data.footer_copyright_text, '© 2026 Lumina Studio');
  }
});

test('paginateItems clamps page bounds and slices collections cleanly for CMS tabs', () => {
  const items = Array.from({ length: 10 }, (_, i) => `item-${i + 1}`);

  const p1 = paginateItems(items, 1, 4);
  assert.equal(p1.page, 1);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.startIndex, 0);
  assert.equal(p1.endIndex, 4);
  assert.deepEqual(p1.items, ['item-1', 'item-2', 'item-3', 'item-4']);

  const p3 = paginateItems(items, 99, 4);
  assert.equal(p3.page, 3);
  assert.equal(p3.startIndex, 8);
  assert.equal(p3.endIndex, 10);
  assert.deepEqual(p3.items, ['item-9', 'item-10']);

  const pZero = paginateItems(items, 0, 4);
  assert.equal(pZero.page, 1);
  assert.equal(pZero.items.length, 4);

  const empty = paginateItems([], 2, 4);
  assert.equal(empty.page, 1);
  assert.equal(empty.totalPages, 1);
  assert.equal(empty.totalItems, 0);
  assert.deepEqual(empty.items, []);
});

test('normalizeSettingsPatch mirrors WhatsApp channels and all CMS alias pairs bidirectionally', () => {
  const base = INITIAL_CONTENT.settings;

  const waUpdate = normalizeSettingsPatch(base, { contact_whatsapp: '+234 803 555 0199' });
  assert.equal(waUpdate.contact_whatsapp, '+234 803 555 0199');
  assert.equal(waUpdate.whatsapp_number, '2348035550199');
  assert.equal(waUpdate.chat_owner_whatsapp, '2348035550199');
  assert.equal(waUpdate.contact_phone, '+234 803 555 0199');

  const aliasUpdate = normalizeSettingsPatch(base, {
    announcement_enabled: true,
    announcement_text: 'Bookings open for Q4',
    cta_banner_subheadline: 'Tell us about your launch.',
    cta_banner_button_text: 'Book Session',
    availability_status: 'Q4 Slots Open',
    hero_primary_cta_text: 'Get Quote',
    hero_secondary_cta_text: 'See Portfolio',
    contact_location_text: 'Lagos · Victoria Island',
    seo_og_image: '/assets/studio/og-custom.png',
  });
  assert.equal(aliasUpdate.announcement_banner_enabled, true);
  assert.equal(aliasUpdate.announcement_banner_text, 'Bookings open for Q4');
  assert.equal(aliasUpdate.cta_banner_subtext, 'Tell us about your launch.');
  assert.equal(aliasUpdate.cta_banner_button_label, 'Book Session');
  assert.equal(aliasUpdate.cta_banner_badge, 'Q4 Slots Open');
  assert.equal(aliasUpdate.hero_cta_primary_label, 'Get Quote');
  assert.equal(aliasUpdate.hero_cta_secondary_label, 'See Portfolio');
  assert.equal(aliasUpdate.location, 'Lagos · Victoria Island');
  assert.equal(aliasUpdate.og_image, '/assets/studio/og-custom.png');
});

test('normalizeThemePatch keeps legacy and canonical theme keys synchronized', () => {
  const updated = normalizeThemePatch(INITIAL_CONTENT.theme, {
    background_primary: '#10120F',
    accent_color: '#D4FF4D',
    font_sans: 'Inter',
  });
  assert.equal(updated.background_primary, '#10120F');
  assert.equal(updated.bg_primary, '#10120F');
  assert.equal(updated.accent_primary, '#D4FF4D');
  assert.equal(updated.accent_color, '#D4FF4D');
  assert.equal(updated.font_body, 'Inter');
  assert.equal(updated.font_sans, 'Inter');
});

test('selectPublishedContent strips drafts, hidden items, and non-homepage pageSections', () => {
  const draftState = {
    ...INITIAL_CONTENT,
    portfolio: [
      ...INITIAL_CONTENT.portfolio,
      {
        ...INITIAL_CONTENT.portfolio[0],
        id: 'proj-draft-test',
        slug: 'draft-test',
        title: 'Secret Draft Shoot',
        status: 'draft' as const,
        published: false,
      },
    ],
    services: [
      ...INITIAL_CONTENT.services,
      {
        ...INITIAL_CONTENT.services[0],
        id: 'srv-hidden-test',
        title: 'Hidden Service',
        published: false,
      },
    ],
    packages: [
      ...INITIAL_CONTENT.packages,
      {
        ...INITIAL_CONTENT.packages[0],
        id: 'pkg-hidden-test',
        name: 'Hidden Tier',
        published: false,
      },
    ],
    faqs: [
      ...INITIAL_CONTENT.faqs,
      {
        ...INITIAL_CONTENT.faqs[0],
        id: 'faq-hidden-test',
        question: 'Hidden FAQ?',
        published: false,
      },
    ],
    categories: [
      ...INITIAL_CONTENT.categories,
      {
        id: 'cat-hidden-test',
        name: 'Internal Only',
        slug: 'internal-only',
        sort_order: 99,
        visibility: false,
      },
    ],
    pageSections: [
      ...INITIAL_CONTENT.pageSections,
      {
        id: 'sec-header',
        page_id: 'page-home',
        section_type: 'header',
        position: 99,
        enabled: true,
        content_json: {},
      },
      {
        id: 'sec-footer',
        page_id: 'page-home',
        section_type: 'footer',
        position: 100,
        enabled: true,
        content_json: {},
      },
    ],
  };

  const pub = selectPublishedContent(draftState);
  assert.equal(pub.portfolio.some((p) => p.id === 'proj-draft-test'), false);
  assert.equal(pub.services.some((s) => s.id === 'srv-hidden-test'), false);
  assert.equal(pub.packages.some((p) => p.id === 'pkg-hidden-test'), false);
  assert.equal(pub.faqs.some((f) => f.id === 'faq-hidden-test'), false);
  assert.equal(pub.categories.some((c) => c.id === 'cat-hidden-test'), false);
  assert.equal(
    pub.pageSections.some((s) => ['header', 'footer', 'process', 'workflow'].includes(s.section_type)),
    false
  );
});

test('CMSDataService preserves package category, defaults currency to ₦, and cascades category rename/delete to packages', async () => {
  const tmpFile = path.join(os.tmpdir(), `cms-sync-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`);
  try {
    const svc = new CMSDataService(tmpFile);

    // 1. Create custom category + package inside it
    const createdCat = await svc.createCategory(
      { name: 'Architecture', slug: 'architecture', visibility: true },
      'test-admin'
    );
    assert.equal(createdCat.name, 'Architecture');

    const pkg = await svc.createPackage(
      {
        name: 'Architectural Showcase',
        category: 'Architecture',
        price: 9500,
        features: ['Full interior & exterior set'],
      },
      'test-admin'
    );
    assert.equal(pkg.category, 'Architecture');
    assert.equal(pkg.currency, '₦');

    // 2. Rename category and confirm package category cascades
    const renamedCat = await svc.updateCategory(
      createdCat.id,
      { name: 'Real Estate', slug: 'real-estate' },
      'test-admin'
    );
    assert.equal(renamedCat.name, 'Real Estate');
    const afterRename = svc.getPublishedContent().packages.find((p) => p.id === pkg.id);
    assert.equal(afterRename?.category, 'Real Estate');

    // 3. Deleting category with assigned package requires reassignment
    await assert.rejects(
      () => svc.deleteCategory(createdCat.id, undefined, 'test-admin'),
      /package\(s\) assigned/i
    );

    // 4. Deleting with reassignment moves the package cleanly
    const reassignedDelete = await svc.deleteCategory(createdCat.id, 'Commercial', 'test-admin');
    assert.equal(reassignedDelete.reassignedCount, 1);
    const afterReassign = svc.getPublishedContent().packages.find((p) => p.id === pkg.id);
    assert.equal(afterReassign?.category, 'Commercial');

    // 5. Updating settings syncs all WhatsApp channels in published content immediately
    await svc.updateSettings({ contact_whatsapp: '+234 809 111 2233' }, 'test-admin');
    const pubSettings = svc.getPublishedContent().settings;
    assert.equal(pubSettings.contact_whatsapp, '+234 809 111 2233');
    assert.equal(pubSettings.whatsapp_number, '2348091112233');
    assert.equal(pubSettings.chat_owner_whatsapp, '2348091112233');
    assert.equal(pubSettings.contact_phone, '+234 809 111 2233');
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
});

test('resolveAppRoute normalizes paths, matches valid routes, and returns explicit not_found for unknown URLs', () => {
  assert.deepEqual(resolveAppRoute('/'), { type: 'home' });
  assert.deepEqual(resolveAppRoute('/about/'), { type: 'about' });
  assert.deepEqual(resolveAppRoute('/services?utm=1'), { type: 'services' });
  assert.deepEqual(resolveAppRoute('/packages'), { type: 'packages' });
  assert.deepEqual(resolveAppRoute('/contact#form'), { type: 'contact' });
  assert.deepEqual(resolveAppRoute('/portfolio'), { type: 'portfolio' });
  assert.deepEqual(resolveAppRoute('/portfolio/casamento-no-cariri/'), {
    type: 'portfolio_slug',
    slug: 'casamento-no-cariri',
  });
  assert.deepEqual(resolveAppRoute('/cmssuperadmin2026'), { type: 'admin' });
  assert.deepEqual(resolveAppRoute('/unknown-page'), {
    type: 'not_found',
    path: '/unknown-page',
  });
  assert.deepEqual(resolveAppRoute('/portfolio/nested/too/deep'), {
    type: 'not_found',
    path: '/portfolio/nested/too/deep',
  });
});

test('shouldShowEntryPopup only opens on initial visit or after 24 hours', () => {
  const now = Date.parse('2026-11-28T12:00:00.000Z');

  // First-time visitor (no prior timestamp)
  assert.equal(
    shouldShowEntryPopup({
      enabled: true,
      forceOpen: false,
      subscribed: false,
      lastShownAt: null,
      nowMs: now,
    }),
    true
  );

  // Returning visitor within 24 hours (e.g. 23h 59m ago) -> must NOT reopen
  assert.equal(
    shouldShowEntryPopup({
      enabled: true,
      forceOpen: false,
      subscribed: false,
      lastShownAt: new Date(now - POPUP_COOLDOWN_MS + 60_000).toISOString(),
      nowMs: now,
    }),
    false
  );

  // Returning visitor at or past 24 hours -> eligible again
  assert.equal(
    shouldShowEntryPopup({
      enabled: true,
      forceOpen: false,
      subscribed: false,
      lastShownAt: new Date(now - POPUP_COOLDOWN_MS).toISOString(),
      nowMs: now,
    }),
    true
  );

  // Already subscribed visitor -> never auto-opens even after 24h
  assert.equal(
    shouldShowEntryPopup({
      enabled: true,
      forceOpen: false,
      subscribed: true,
      lastShownAt: null,
      nowMs: now,
    }),
    false
  );

  // Disabled in CMS -> never auto-opens
  assert.equal(
    shouldShowEntryPopup({
      enabled: false,
      forceOpen: false,
      subscribed: false,
      lastShownAt: null,
      nowMs: now,
    }),
    false
  );

  // Explicit forceOpen button click -> always opens
  assert.equal(
    shouldShowEntryPopup({
      enabled: false,
      forceOpen: true,
      subscribed: true,
      lastShownAt: new Date(now - 1000).toISOString(),
      nowMs: now,
    }),
    true
  );
});

test('Selected Work supports adding, validating, and persisting at least 50+ gallery photographs', async () => {
  // 1. Parse 60 bulk-pasted URLs cleanly
  const rawBulk = Array.from(
    { length: 60 },
    (_, i) => `https://cdn.example.com/selected-work/photo-${i + 1}.jpg`
  ).join('\n');
  const parsedUrls = parseBulkImageUrls(rawBulk);
  assert.equal(parsedUrls.length, 60);

  // 2. Merge into existing gallery without dropping items
  const merged = mergeGalleryImages(['/uploads/existing-1.jpg'], parsedUrls);
  assert.equal(merged.length, 61);
  assert.equal(merged[0], '/uploads/existing-1.jpg');
  assert.equal(merged[60], 'https://cdn.example.com/selected-work/photo-60.jpg');

  // 3. PortfolioProjectSchema accepts 60+ gallery images cleanly
  const schemaCheck = PortfolioProjectSchema.safeParse({
    title: 'Grand Wedding Collection',
    category: 'Weddings',
    cover_image: merged[0],
    gallery_images: merged,
  });
  assert.equal(schemaCheck.success, true);
  if (schemaCheck.success) {
    assert.equal(schemaCheck.data.gallery_images.length, 61);
  }

  // 4. CMSDataService persists all 61 gallery photographs cleanly
  const tmpFile = path.join(os.tmpdir(), `cms-gallery50-test-${Date.now()}.json`);
  try {
    const svc = new CMSDataService(tmpFile);
    const created = await svc.createPortfolioProject(
      {
        title: 'Grand Wedding Collection',
        category: 'Weddings',
        cover_image: merged[0],
        gallery_images: merged,
        published: true,
      },
      'test-admin'
    );
    assert.equal(created.gallery_images.length, 61);
    const reloaded = new CMSDataService(tmpFile);
    const found = reloaded.getPublishedContent().portfolio.find((p) => p.id === created.id);
    assert.equal(found?.gallery_images.length, 61);
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
});

test('Brand visuals resolve header logo, footer logo, opaced footer watermark name, and MC favicon with persistence', async () => {
  // 1. Defaults & legacy placeholder cleanup
  const defaults = resolveBrandVisuals({
    brand_name: 'Midecoys Photography',
    logo_dark_url: '/assets/studio/photographer-portrait.svg',
    logo_light_url: '/assets/studio/photographer-portrait.svg',
    favicon_url: '/favicon.ico',
  });
  assert.equal(defaults.headerLogoUrl, '');
  assert.equal(defaults.footerLogoUrl, '');
  assert.equal(defaults.footerWatermarkText, 'Midecoys Photography');
  assert.equal(defaults.faviconUrl, '/icon.svg');

  // 2. Footer logo falls back to header logo when footer_logo_url is blank
  const inheritedFooter = resolveBrandVisuals({
    brand_name: 'Midecoys Photography',
    logo_url: '/uploads/main-logo.png',
  });
  assert.equal(inheritedFooter.headerLogoUrl, '/uploads/main-logo.png');
  assert.equal(inheritedFooter.footerLogoUrl, '/uploads/main-logo.png');

  // 3. Independent footer logo & custom opaced watermark name override cleanly
  const customized = resolveBrandVisuals({
    brand_name: 'Midecoys Photography',
    logo_url: '/uploads/header-logo.png',
    footer_logo_url: '/uploads/footer-logo.svg',
    footer_watermark_text: 'MIDECOYS STUDIO',
    favicon_url: '/uploads/mc-custom.png',
  });
  assert.equal(customized.headerLogoUrl, '/uploads/header-logo.png');
  assert.equal(customized.footerLogoUrl, '/uploads/footer-logo.svg');
  assert.equal(customized.footerWatermarkText, 'MIDECOYS STUDIO');
  assert.equal(customized.faviconUrl, '/uploads/mc-custom.png');

  // 4. normalizeSettingsPatch syncs logo_url <-> logo_dark_url and SiteSettingsSchema validates all fields
  const synced = normalizeSettingsPatch(INITIAL_CONTENT.settings, {
    logo_url: '/uploads/brand-mark.svg',
    footer_logo_url: '/uploads/footer-mark.svg',
    footer_watermark_text: 'MIDECOYS',
  });
  assert.equal(synced.logo_url, '/uploads/brand-mark.svg');
  assert.equal(synced.logo_dark_url, '/uploads/brand-mark.svg');
  assert.equal(synced.footer_logo_url, '/uploads/footer-mark.svg');
  assert.equal(synced.footer_watermark_text, 'MIDECOYS');

  const parsed = SiteSettingsSchema.safeParse({
    logo_url: '/uploads/brand-mark.svg',
    footer_logo_url: '/uploads/footer-mark.svg',
    footer_watermark_text: 'MIDECOYS',
    favicon_url: '/icon.svg',
  });
  assert.equal(parsed.success, true);

  // 5. CMSDataService persists all brand visual overrides cleanly
  const tmpFile = path.join(os.tmpdir(), `cms-brand-visuals-${Date.now()}.json`);
  try {
    const svc = new CMSDataService(tmpFile);
    await svc.updateSettings(
      {
        logo_url: '/uploads/header-logo.png',
        footer_logo_url: '/uploads/footer-logo.png',
        footer_watermark_text: 'MIDECOYS VISUALS',
      },
      'test-admin'
    );
    const reloaded = new CMSDataService(tmpFile);
    const s = reloaded.getPublishedContent().settings;
    assert.equal(s.logo_url, '/uploads/header-logo.png');
    assert.equal(s.footer_logo_url, '/uploads/footer-logo.png');
    assert.equal(s.footer_watermark_text, 'MIDECOYS VISUALS');
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
});

test('WhatsApp sanitization and resolution normalize Nigerian/international numbers and never open stale +55 foreign numbers', async () => {
  // 1. Nigerian local 11-digit, 10-digit, +234 0..., 00234..., and corrupted 550... formats
  assert.equal(sanitizeWhatsAppNumber('0803 555 0199'), '2348035550199');
  assert.equal(sanitizeWhatsAppNumber('08123456789'), '2348123456789');
  assert.equal(sanitizeWhatsAppNumber('8035550199'), '2348035550199');
  assert.equal(sanitizeWhatsAppNumber('+234 0803 555 0199'), '2348035550199');
  assert.equal(sanitizeWhatsAppNumber('002348035550199'), '2348035550199');
  assert.equal(sanitizeWhatsAppNumber('5508035550199'), '2348035550199');

  // 2. Explicit international numbers stay untouched
  assert.equal(sanitizeWhatsAppNumber('+44 7700 900123'), '447700900123');
  assert.equal(sanitizeWhatsAppNumber('+1 555 234 5678'), '15552345678');
  assert.equal(sanitizeWhatsAppNumber('+55 (81) 90000-2418'), '5581900002418');

  // 3. resolveStudioWhatsAppNumber prefers configured contact_whatsapp even if whatsapp_number still holds legacy Brazil default
  const resolvedFromContact = resolveStudioWhatsAppNumber({
    contact_whatsapp: '0809 111 2233',
    whatsapp_number: '5581900002418',
    chat_owner_whatsapp: '5581900002418',
  });
  assert.equal(resolvedFromContact, '2348091112233');
  assert.equal(
    resolveStudioWhatsAppDisplay({
      contact_whatsapp: '0809 111 2233',
      whatsapp_number: '5581900002418',
    }),
    '0809 111 2233'
  );

  // 4. normalizeSettingsPatch syncs Nigerian local number across all WhatsApp fields cleanly
  const synced = normalizeSettingsPatch(INITIAL_CONTENT.settings, {
    contact_whatsapp: '0803 777 8899',
    whatsapp_number: '0803 777 8899',
    chat_owner_whatsapp: '0803 777 8899',
  });
  assert.equal(synced.contact_whatsapp, '0803 777 8899');
  assert.equal(synced.whatsapp_number, '2348037778899');
  assert.equal(synced.chat_owner_whatsapp, '2348037778899');

  // 5. CMSDataService auto-heals stale Brazil default on load & updates settings rapidly with fresh ETag
  const tmpFile = path.join(os.tmpdir(), `cms-wa-fast-${Date.now()}.json`);
  try {
    const staleState = JSON.parse(JSON.stringify(INITIAL_CONTENT));
    staleState.settings.contact_whatsapp = '0805 222 3344';
    staleState.settings.whatsapp_number = '5581900002418';
    staleState.settings.chat_owner_whatsapp = '5581900002418';
    fs.writeFileSync(tmpFile, JSON.stringify(staleState, null, 2), 'utf-8');

    const svc = new CMSDataService(tmpFile);
    const healed = svc.getPublishedContent().settings;
    assert.equal(healed.whatsapp_number, '2348052223344');
    assert.equal(healed.chat_owner_whatsapp, '2348052223344');

    const beforePayload = svc.getCachedPublishedPayload();
    const t0 = Date.now();
    await svc.updateSettings({ contact_whatsapp: '0814 999 0011' }, 'test-admin');
    const elapsedMs = Date.now() - t0;
    assert.ok(elapsedMs < 250, `Expected fast local CMS save (<250ms), got ${elapsedMs}ms`);

    const afterPayload = svc.getCachedPublishedPayload(beforePayload.etag);
    assert.equal(afterPayload.notModified, false);
    assert.notEqual(afterPayload.etag, beforePayload.etag);
    const parsedAfter = JSON.parse(afterPayload.jsonString);
    assert.equal(parsedAfter.settings.whatsapp_number, '2348149990011');
  } finally {
    if (fs.existsSync(tmpFile)) {
      fs.unlinkSync(tmpFile);
    }
  }
});

test('normalizeSettingsPatch allows clearing and re-adding text & WhatsApp fields without resurrecting old values', () => {
  const base = {
    ...INITIAL_CONTENT.settings,
    contact_whatsapp: '+234 803 777 8899',
    whatsapp_number: '2348037778899',
    chat_owner_whatsapp: '2348037778899',
    contact_phone: '+234 803 777 8899',
    about_headline: 'Original Headline',
    footer_tagline: 'Original Tagline',
  };

  // Clearing WhatsApp & text fields must persist as empty strings
  const cleared = normalizeSettingsPatch(base, {
    contact_whatsapp: '',
    about_headline: '',
    footer_tagline: '',
  });
  assert.equal(cleared.contact_whatsapp, '');
  assert.equal(cleared.whatsapp_number, '');
  assert.equal(cleared.chat_owner_whatsapp, '');
  assert.equal(cleared.contact_phone, '');
  assert.equal(cleared.about_headline, '');
  assert.equal(cleared.footer_tagline, '');

  // Re-adding values afterward must restore synced values cleanly
  const readded = normalizeSettingsPatch(cleared, {
    contact_whatsapp: '0809 444 5566',
    about_headline: 'Fresh Brand Story',
    footer_tagline: 'Fresh Footer Copy',
  });
  assert.equal(readded.contact_whatsapp, '0809 444 5566');
  assert.equal(readded.whatsapp_number, '2348094445566');
  assert.equal(readded.chat_owner_whatsapp, '2348094445566');
  assert.equal(readded.about_headline, 'Fresh Brand Story');
  assert.equal(readded.footer_tagline, 'Fresh Footer Copy');
});

test('Public CMS snapshot cache round-trips saved text/images, strips private admin data, and preserves cleared fields', () => {
  const liveState = {
    ...INITIAL_CONTENT,
    settings: {
      ...INITIAL_CONTENT.settings,
      hero_headline_prefix: 'Midecoys Live Studio',
      hero_image_url: 'https://cdn.example.com/live-hero.jpg',
      about_headline: '',
    },
    portfolio: [
      {
        ...INITIAL_CONTENT.portfolio[0],
        id: 'live-proj-1',
        title: 'Saved Client Editorial',
        cover_image: 'https://cdn.example.com/saved-cover.jpg',
      },
    ],
    enquiries: [{ id: 'enq-secret', client_name: 'Private Client' }],
    crmLeads: [{ id: 'lead-secret', email: 'vip@example.com' }],
    subscribers: [{ id: 'sub-secret', email: 'sub@example.com' }],
    auditLogs: [{ id: 'audit-secret', action: 'UPDATE' }],
  };

  // 1. Private admin collections must never be included in the client display snapshot
  const stripped = stripPrivateAdminFields(liveState);
  assert.equal(stripped.enquiries, undefined);
  assert.equal(stripped.crmLeads, undefined);
  assert.equal(stripped.subscribers, undefined);
  assert.equal(stripped.auditLogs, undefined);
  assert.equal(stripped.settings.hero_headline_prefix, 'Midecoys Live Studio');

  // 2. Round-trip serialization & merge preserves saved values and explicitly cleared strings
  const raw = serializePublicSnapshotForCache(liveState);
  const parsed = parseCachedPublicSnapshot(raw);
  assert.ok(parsed);
  const hydrated = mergePublicSnapshotWithDefaults(INITIAL_CONTENT, parsed);
  assert.equal(hydrated.settings.hero_headline_prefix, 'Midecoys Live Studio');
  assert.equal(hydrated.settings.hero_image_url, 'https://cdn.example.com/live-hero.jpg');
  assert.equal(hydrated.settings.about_headline, '');
  assert.equal(hydrated.portfolio.length, 1);
  assert.equal(hydrated.portfolio[0].title, 'Saved Client Editorial');

  // 3. Corrupted or mismatched snapshot payloads fail safely to null
  assert.equal(parseCachedPublicSnapshot(null), null);
  assert.equal(parseCachedPublicSnapshot('not-json{'), null);
  assert.equal(parseCachedPublicSnapshot(JSON.stringify({ _snapshotVersion: 999, settings: {}, portfolio: [] })), null);
  assert.equal(parseCachedPublicSnapshot(JSON.stringify({ _snapshotVersion: 1, settings: {} })), null);
});

test('normalizeRoutePath strips trailing slashes, duplicate slashes, query strings, and hashes', () => {
  assert.equal(normalizeRoutePath('/'), '/');
  assert.equal(normalizeRoutePath(''), '/');
  assert.equal(normalizeRoutePath('///'), '/');
  assert.equal(normalizeRoutePath('/about/'), '/about');
  assert.equal(normalizeRoutePath('/portfolio///'), '/portfolio');
  assert.equal(normalizeRoutePath('services/'), '/services');
  assert.equal(normalizeRoutePath('/packages/?tier=pro#top'), '/packages');
  assert.equal(normalizeRoutePath('/portfolio/casamento-no-cariri/'), '/portfolio/casamento-no-cariri');
});

test('normalizeInstagramUrl handles @handles, plain handles, full URLs, and rejects unsafe schemes', () => {
  assert.equal(normalizeInstagramUrl('@midecoys'), 'https://instagram.com/midecoys');
  assert.equal(normalizeInstagramUrl('midecoys'), 'https://instagram.com/midecoys');
  assert.equal(normalizeInstagramUrl('https://instagram.com/midecoys'), 'https://instagram.com/midecoys');
  assert.equal(normalizeInstagramUrl('https://www.instagram.com/midecoys/'), 'https://www.instagram.com/midecoys/');
  assert.equal(normalizeInstagramUrl('instagram.com/midecoys'), 'https://instagram.com/midecoys');
  assert.equal(normalizeInstagramUrl('www.instagram.com/midecoys'), 'https://instagram.com/midecoys');
  assert.equal(normalizeInstagramUrl('   '), null);
  assert.equal(normalizeInstagramUrl('javascript:alert(1)'), null);
  assert.equal(normalizeInstagramUrl('data:text/html,hi'), null);
});

test('isSafeRedirectUrl permits safe http(s) and relative paths while blocking protocol-relative, script, and header-injection URLs', () => {
  assert.equal(isSafeRedirectUrl('https://example.supabase.co/storage/v1/object/public/portfolio/img.webp'), true);
  assert.equal(isSafeRedirectUrl('http://localhost:3000/uploads/img.jpg'), true);
  assert.equal(isSafeRedirectUrl('/uploads/media/sample.webp'), true);
  assert.equal(isSafeRedirectUrl(''), false);
  assert.equal(isSafeRedirectUrl('   '), false);
  assert.equal(isSafeRedirectUrl('//evil.example.com/phish'), false);
  assert.equal(isSafeRedirectUrl('javascript:alert(1)'), false);
  assert.equal(isSafeRedirectUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeRedirectUrl('https://example.com/ok\r\nSet-Cookie: bad=1'), false);
  assert.equal(isSafeRedirectUrl('/uploads/ok\nLocation: https://evil.com'), false);
});

test('resolveDisplayCreatorName prevents former template name from showing when brand_name is customized', () => {
  assert.equal(
    resolveDisplayCreatorName({ creator_name: 'Davi Arraes', brand_name: 'mide.coys' }),
    'mide.coys'
  );
  assert.equal(
    resolveDisplayCreatorName({ creator_name: 'Mide Oluwaseun', brand_name: 'mide.coys' }),
    'Mide Oluwaseun'
  );
  assert.equal(
    resolveDisplayCreatorName({ creator_name: '', brand_name: 'mide.coys' }),
    'mide.coys'
  );
  assert.equal(
    resolveDisplayCreatorName({ creator_name: '', brand_name: '' }),
    'Midecoys Photography'
  );
});

test('resolvePageSeoTitle replaces legacy template brand names on subpages when brand_name is customized', () => {
  assert.equal(
    resolvePageSeoTitle('About · Davi Arraes Photography', 'mide.coys'),
    'About · mide.coys'
  );
  assert.equal(
    resolvePageSeoTitle('Portfolio · Davi Arraes Photography', 'mide.coys'),
    'Portfolio · mide.coys'
  );
  assert.equal(
    resolvePageSeoTitle('Custom Editorial Title', 'mide.coys'),
    'Custom Editorial Title'
  );
});

test('serializeInlineBootstrapJson safely escapes HTML/script closing tags and Unicode separators', () => {
  const payload = {
    headline: 'Hello </script><script>alert(1)</script> & more',
    sep: 'line\u2028break\u2029here',
  };
  const serialized = serializeInlineBootstrapJson(payload);
  assert.equal(serialized.includes('</script>'), false);
  assert.equal(serialized.includes('<'), false);
  assert.equal(serialized.includes('>'), false);
  assert.equal(serialized.includes('&'), false);
  assert.deepEqual(JSON.parse(serialized), payload);
});




