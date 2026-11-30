import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  CMSDataService,
  UPLOADS_DIR,
  checkRateLimit,
  resetRateLimitsForTest,
  selectAuthoritativeRemoteState,
  toStableUuid,
} from './cmsService.js';
import {
  PublicInquirySchema,
} from '../lib/schemas.js';
import {
  getSupabaseDiagnostics,
  resolveSupabaseCredentials,
  sanitizeEnvValue,
} from './supabaseAdmin.js';

describe('CMS Backend, Edge Cache, CRM, Email Automation & WhatsApp Chat Integration Tests', () => {
  let tempFile: string;
  let service: CMSDataService;

  beforeEach(() => {
    tempFile = path.join(
      os.tmpdir(),
      `cms-test-${Date.now()}-${Math.random().toString(36).slice(2)}.json`
    );
    service = new CMSDataService(tempFile);
    resetRateLimitsForTest();
  });

  afterEach(() => {
    try {
      if (fs.existsSync(tempFile)) {
        fs.unlinkSync(tempFile);
      }
    } catch {
      // Ignore cleanup errors
    }
  });

  test('loads 100% English initial content while preserving brand names and exact prices', () => {
    const pub = service.getPublishedContent();
    assert.equal(pub.settings.brand_name, 'davi.arraes');
    assert.equal(pub.settings.creator_name, 'Davi Arraes');
    assert.equal(pub.settings.availability_status, 'BOOKINGS OPEN · DEC');
    assert.ok(
      pub.settings.hero_headline_highlight.includes('stories') ||
        pub.settings.hero_headline_highlight.includes('memorable')
    );
    assert.equal(pub.packages[0].price, 2800);
    assert.equal(pub.packages[1].price, 6500);
    assert.equal(pub.packages[2].price, 11900);
    assert.equal(pub.navigation[0].label, 'About');
  });

  test('serves ETag-cached public payload and invalidates cache immediately on CMS mutation', async () => {
    const first = service.getCachedPublishedPayload();
    assert.equal(first.cacheStatus, 'MISS');
    assert.ok(first.etag.startsWith('W/"'));

    const second = service.getCachedPublishedPayload();
    assert.equal(second.cacheStatus, 'HIT');
    assert.equal(second.etag, first.etag);

    // Mutate hero headline in CMS
    await service.updateSettings(
      { hero_headline_highlight: 'iconic & unforgettable.' },
      'admin@test.com'
    );

    const third = service.getCachedPublishedPayload();
    assert.equal(third.cacheStatus, 'MISS');
    assert.notEqual(third.etag, first.etag);
    assert.ok(third.jsonString.includes('iconic & unforgettable.'));
  });

  test('persists settings, theme, and portfolio mutations across service restarts', async () => {
    await service.updateSettings(
      { brand_name: 'davi.arraes.studio', availability_status: '2026 SCHEDULE OPEN' },
      'admin@test.com'
    );
    await service.updateTheme({ accent_color: '#C5FF3D' }, 'admin@test.com');

    const createdCase = await service.createPortfolioProject(
      {
        title: 'Contemporary Sertão Editorial',
        category: 'Fashion',
        client: 'Nordeste Magazine',
        year: 2026,
        published: true,
        featured: true,
      },
      'admin@test.com'
    );

    // Reload from disk in a brand new instance
    const reloaded = new CMSDataService(tempFile);
    const pub = reloaded.getPublishedContent();

    assert.equal(pub.settings.brand_name, 'davi.arraes.studio');
    assert.equal(pub.theme.accent_color, '#C5FF3D');
    assert.ok(pub.portfolio.some((p) => p.id === createdCase.id));
  });

  test('enforces public RLS rules: hides drafts, private media, inquiries, bookings, CRM leads, and chat logs', async () => {
    const draft = await service.createPortfolioProject(
      {
        title: 'Secret Campaign 2027',
        category: 'Commercial',
        client: 'Confidential',
        published: false,
        status: 'draft',
      },
      'admin@test.com'
    );

    const privAsset = await service.registerMediaAsset(
      {
        storage_path: 'studio-private/raw-proof.webp',
        url: '/assets/studio/case-marete.svg',
        alt_text: 'Private RAW Proof',
        is_private: true,
      },
      'admin@test.com'
    );

    await service.submitPublicInquiry({
      client_name: 'Ana Beatriz Lins',
      client_email: 'ana@empresa.com.br',
      project_type: 'Commercial & Product Campaign',
      budget_range: 'R$ 3k–7k',
      message: 'Quote request for a new specialty coffee line launch.',
    });

    const published = service.getPublishedContent() as Record<string, unknown>;
    const adminState = service.getAdminState();

    assert.equal(
      (published.portfolio as Array<{ id: string }>).some((p) => p.id === draft.id),
      false
    );
    assert.equal(
      (published.mediaAssets as Array<{ id: string }>).some((m) => m.id === privAsset.id),
      false
    );

    // Public response must NOT leak inquiries, bookings, CRM leads, subscribers, or chatConversations
    assert.equal('enquiries' in published, false);
    assert.equal('bookings' in published, false);
    assert.equal('auditLogs' in published, false);
    assert.equal('crmLeads' in published, false);
    assert.equal('subscribers' in published, false);
    assert.equal('chatConversations' in published, false);

    // Admin state MUST include them
    assert.equal(adminState.portfolio.some((p) => p.id === draft.id), true);
    assert.equal(adminState.mediaAssets.some((m) => m.id === privAsset.id), true);
    assert.ok(adminState.enquiries.length > 0);
  });

  test('captures first-visit email subscriber, logs automated welcome email, creates CRM lead, and supports unsubscribe', async () => {
    const res = await service.subscribeEmailCapture({
      full_name: 'Clara Monteiro',
      email: 'clara@studio-brand.com',
      photography_interest: 'Product',
      package_interest: 'Full Campaign',
      consent_granted: true,
      consent_notice_version: 'v2026.1-en',
    });

    assert.equal(res.isDuplicate, false);
    assert.equal(res.subscriber.email, 'clara@studio-brand.com');
    assert.equal(res.subscriber.welcome_email_status, 'sent');
    assert.equal(res.emailLog.status, 'sent');
    assert.ok(res.emailLog.body_preview.includes('Full Campaign'));
    assert.equal(res.lead.email, 'clara@studio-brand.com');

    // Duplicate email submission updates preferences gracefully without duplicating subscriber rows
    const dup = await service.subscribeEmailCapture({
      full_name: 'Clara Monteiro',
      email: 'clara@studio-brand.com',
      photography_interest: 'Fashion',
      package_interest: 'Campaign + 360° Still Life',
      consent_granted: true,
    });
    assert.equal(dup.isDuplicate, true);
    assert.equal(dup.subscriber.photography_interest, 'Fashion');

    // Unsubscribe
    const unsubbed = await service.unsubscribeEmail('clara@studio-brand.com');
    assert.equal(unsubbed, true);
  });

  test('supports Website Live Chat, Owner Replies, and WhatsApp Business Webhook inbound replies', async () => {
    const started = await service.startChatConversation({
      visitor_name: 'Lucas Prado',
      visitor_email: 'lucas@agency.io',
      visitor_phone: '+55 11 98888-7777',
      photography_interest: 'Commercial',
      package_interest: 'Full Campaign',
      initial_message: 'Hi Davi, do you have studio dates available in May?',
    });

    assert.ok(started.conversation.id);
    assert.ok(started.visitorToken.length >= 24);
    assert.equal(started.conversation.messages.length, 2); // Visitor message + Automated studio welcome
    assert.ok(started.whatsappDeepLink.includes('wa.me/'));

    // Verify visitor can read their own conversation with visitorToken
    const fetched = service.getConversationForVisitor(
      started.conversation.id,
      started.visitorToken
    );
    assert.ok(fetched);
    assert.equal(fetched?.visitor_name, 'Lucas Prado');

    // Verify unauthorized token cannot read conversation
    const unauthorized = service.getConversationForVisitor(
      started.conversation.id,
      'invalid-token'
    );
    assert.equal(unauthorized, null);

    // Owner replies from CMS dashboard
    const ownerConv = await service.sendOwnerChatReply(
      started.conversation.id,
      'Hello Lucas! Yes, we have May 14–16 open in our Recife studio.',
      'Davi Arraes',
      false
    );
    assert.ok(ownerConv);
    assert.equal(ownerConv?.messages[2].sender, 'owner');

    // Owner replies via WhatsApp Business Cloud API webhook
    const webhookRes = await service.handleWhatsAppInboundWebhook({
      conversationId: started.conversation.id,
      text: 'I just sent the lighting moodboard to your email as well.',
    });
    assert.equal(webhookRes.handled, true);

    const updatedConv = service.getConversationForVisitor(
      started.conversation.id,
      started.visitorToken
    );
    assert.equal(updatedConv?.messages.length, 4);
    assert.equal(updatedConv?.messages[3].whatsapp_delivery_status, 'replied_via_whatsapp');
  });

  test('validates public inquiries with Zod and enforces rate limiting', () => {
    const invalidInquiry = PublicInquirySchema.safeParse({
      client_name: 'A',
      client_email: 'invalid-email',
      project_type: '',
      budget_range: '',
      message: 'short',
    });
    assert.equal(invalidInquiry.success, false);

    const validInquiry = PublicInquirySchema.safeParse({
      client_name: 'Marina Cavalcanti',
      client_email: 'marina@brand.com',
      project_type: 'Commercial & Product Campaign',
      budget_range: 'R$ 3k–7k',
      message: 'We need to photograph 20 products for our new skincare line in Recife.',
    });
    assert.equal(validInquiry.success, true);

    const ip = '192.0.2.99';
    for (let i = 0; i < 3; i++) {
      const res = checkRateLimit(ip, 3, 60_000);
      assert.equal(res.allowed, true);
    }
    const blocked = checkRateLimit(ip, 3, 60_000);
    assert.equal(blocked.allowed, false);
    assert.ok(blocked.retryAfterSeconds > 0);
  });

  test('deleted seed packages never resurrect after service restart', async () => {
    const initialPackages = service.getAdminState().packages;
    assert.ok(initialPackages.length > 0);
    const target = initialPackages[0];

    const deleted = await service.deletePackage(target.id, 'admin@test.com');
    assert.equal(deleted, true);
    assert.equal(
      service.getAdminState().packages.some((p) => p.id === target.id),
      false
    );

    // Reload from disk — deleted seed package MUST stay deleted
    const reloaded = new CMSDataService(tempFile);
    assert.equal(
      reloaded.getAdminState().packages.some((p) => p.id === target.id),
      false
    );
  });

  test('deleting services, testimonials, faqs, and portfolio items persists across restarts', async () => {
    const srv = await service.createService(
      { title: 'Temp Service', description: 'Short desc' },
      'admin@test.com'
    );
    const tm = await service.createTestimonial(
      { client_name: 'Ada', quote: 'Great!' },
      'admin@test.com'
    );
    const faq = await service.createFaq(
      { question: 'Open?', answer: 'Yes.' },
      'admin@test.com'
    );
    const proj = await service.createPortfolioProject(
      {
        title: 'Gallery Only',
        category: 'Commercial',
        gallery_images: ['https://example.com/photo-1.jpg'],
      },
      'admin@test.com'
    );
    assert.equal(proj.cover_image, 'https://example.com/photo-1.jpg');

    assert.equal(await service.deleteService(srv.id, 'admin@test.com'), true);
    assert.equal(await service.deleteTestimonial(tm.id, 'admin@test.com'), true);
    assert.equal(await service.deleteFaq(faq.id, 'admin@test.com'), true);
    assert.equal(await service.deletePortfolioProject(proj.id, 'admin@test.com'), true);

    const reloaded = new CMSDataService(tempFile);
    const state = reloaded.getAdminState();
    assert.equal(state.services.some((s) => s.id === srv.id), false);
    assert.equal(state.testimonials.some((t) => t.id === tm.id), false);
    assert.equal(state.faqs.some((f) => f.id === faq.id), false);
    assert.equal(state.portfolio.some((p) => p.id === proj.id), false);
  });

  test('uploads base64 image and deletes actual file on deleteMediaAsset', async () => {
    const tinyPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const asset = await service.registerMediaAsset(
      {
        storage_path: 'uploads/pixel.png',
        url: tinyPngBase64,
        alt_text: 'Test Pixel',
        mime_type: 'image/png',
      },
      'admin@test.com'
    );
    assert.ok(asset.id);
    assert.ok(asset.url.length > 0);

    const localUploadFile = asset.url.startsWith('/uploads/')
      ? path.resolve(UPLOADS_DIR, asset.url.slice('/uploads/'.length))
      : null;
    if (localUploadFile) {
      assert.equal(fs.existsSync(localUploadFile), true);
    }

    const removed = await service.deleteMediaAsset(asset.id, 'admin@test.com');
    assert.equal(removed, true);
    assert.equal(
      service.getAdminState().mediaAssets.some((m) => m.id === asset.id),
      false
    );
    if (localUploadFile) {
      assert.equal(fs.existsSync(localUploadFile), false);
    }
  });

  test('CMS Zod schemas accept short valid inputs, 3-char hex colors, and gallery-first projects', async () => {
    const {
      PortfolioProjectSchema,
      TestimonialSchema,
      FaqSchema,
      ThemeSettingsSchema,
      SiteSettingsSchema,
    } = await import('../lib/schemas.js');

    assert.equal(
      PortfolioProjectSchema.safeParse({
        title: 'AI',
        category: 'Commercial',
        gallery_images: ['https://example.com/1.jpg'],
      }).success,
      true
    );
    assert.equal(
      TestimonialSchema.safeParse({
        client_name: 'Mo',
        quote: 'Loved it.',
      }).success,
      true
    );
    assert.equal(
      FaqSchema.safeParse({
        question: 'FAQ?',
        answer: 'Yes.',
      }).success,
      true
    );
    assert.equal(
      ThemeSettingsSchema.safeParse({
        background_primary: '#000',
        accent_primary: '#C5FF3D',
      }).success,
      true
    );
    assert.equal(
      SiteSettingsSchema.partial().safeParse({
        brand_name: 'Midecoys',
        contact_email: '',
        logo_url: '',
      }).success,
      true
    );
  });

  test('toStableUuid deterministically maps string IDs to valid RFC-4122 UUIDs and preserves existing UUIDs', () => {
    const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const mapped1 = toStableUuid('portfolio_projects', 'case-1');
    const mapped2 = toStableUuid('portfolio_projects', 'case-1');
    const otherTable = toStableUuid('packages', 'case-1');

    assert.match(mapped1, uuidRegex);
    assert.equal(mapped1, mapped2);
    assert.notEqual(mapped1, otherTable);

    const existingUuid = '550e8400-e29b-41d4-a716-446655440000';
    assert.equal(toStableUuid('portfolio_projects', existingUuid), existingUuid);
  });

  test('cold-boot initialization does not schedule a cloud overwrite before hydration', () => {
    const status = service.getPersistenceStatus();
    assert.equal(status.pendingCloudUpload, false);
    assert.equal(status.lastError, null);
  });

  test('Category description, cover_image, rename propagation, and safe deletion persist across restarts', async () => {
    const created = await service.createCategory(
      {
        name: 'Editorial Beauty',
        slug: 'editorial-beauty',
        description: 'High-fashion studio beauty & skincare lighting.',
        cover_image: 'https://example.com/beauty-cover.jpg',
        visibility: true,
      },
      'admin@test.com'
    );
    assert.equal(created.description, 'High-fashion studio beauty & skincare lighting.');
    assert.equal(created.cover_image, 'https://example.com/beauty-cover.jpg');

    const proj = await service.createPortfolioProject(
      {
        title: 'Glow Campaign',
        category: 'Editorial Beauty',
        gallery_images: ['https://example.com/glow-1.jpg'],
      },
      'admin@test.com'
    );

    const updated = await service.updateCategory(
      created.id,
      {
        name: 'Beauty & Skincare',
        description: 'Updated skincare direction description.',
        cover_image: 'https://example.com/skincare-cover.jpg',
      },
      'admin@test.com'
    );
    assert.equal(updated.name, 'Beauty & Skincare');
    assert.equal(updated.description, 'Updated skincare direction description.');

    const reloaded = new CMSDataService(tempFile);
    const reloadedCat = reloaded.getAdminState().categories.find((c) => c.id === created.id);
    assert.ok(reloadedCat);
    assert.equal(reloadedCat?.name, 'Beauty & Skincare');
    assert.equal(reloadedCat?.description, 'Updated skincare direction description.');
    assert.equal(reloadedCat?.cover_image, 'https://example.com/skincare-cover.jpg');

    const reloadedProj = reloaded.getAdminState().portfolio.find((p) => p.id === proj.id);
    assert.equal(reloadedProj?.category, 'Beauty & Skincare');
  });

  test('deleting a media asset still referenced by a portfolio project preserves the file on disk', async () => {
    const tinyPngBase64 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const asset = await service.registerMediaAsset(
      {
        storage_path: 'uploads/referenced-pixel.png',
        url: tinyPngBase64,
        alt_text: 'Referenced Pixel',
        mime_type: 'image/png',
      },
      'admin@test.com'
    );

    await service.createPortfolioProject(
      {
        title: 'Uses Uploaded Asset',
        category: 'Commercial',
        cover_image: asset.url,
        gallery_images: [asset.url],
      },
      'admin@test.com'
    );

    const refCheck = service.isMediaUrlReferenced(asset.url);
    assert.equal(refCheck.referenced, true);
    assert.ok(refCheck.locations.length > 0);

    const removed = await service.deleteMediaAsset(asset.id, 'admin@test.com');
    assert.equal(removed, true);

    const localUploadFile = asset.url.startsWith('/uploads/')
      ? path.resolve(UPLOADS_DIR, asset.url.slice('/uploads/'.length))
      : null;
    if (localUploadFile) {
      // Backing file MUST remain on disk while still referenced by the portfolio project
      assert.equal(fs.existsSync(localUploadFile), true);
      fs.unlinkSync(localUploadFile);
    }
  });

  test('intentionally emptying an entire collection persists as [] across restarts without seed resurrection', async () => {
    const allTestimonials = [...service.getAdminState().testimonials];
    for (const t of allTestimonials) {
      await service.deleteTestimonial(t.id, 'admin@test.com');
    }
    assert.equal(service.getAdminState().testimonials.length, 0);

    const reloaded = new CMSDataService(tempFile);
    assert.equal(reloaded.getAdminState().testimonials.length, 0);
    assert.equal(reloaded.getPublishedContent().testimonials.length, 0);
  });

  test('Supabase env parser strips quotes, supports Netlify aliases, ignores postgres:// URIs, and reports exact missing keys', () => {
    const watchedKeys = [
      'SUPABASE_URL',
      'SUPABASE_PROJECT_URL',
      'SUPABASE_DATABASE_URL',
      'VITE_SUPABASE_URL',
      'NEXT_PUBLIC_SUPABASE_URL',
      'PUBLIC_SUPABASE_URL',
      'NETLIFY_SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_SERVICE_ROLE',
      'SUPABASE_SECRET_KEY',
      'SUPABASE_SERVICE_KEY',
      'SUPABASE_ADMIN_KEY',
      'SUPABASE_PRIVATE_KEY',
      'VITE_SUPABASE_SERVICE_ROLE_KEY',
      'SUPABASE_ANON_KEY',
      'VITE_SUPABASE_ANON_KEY',
    ];
    const backup = Object.fromEntries(watchedKeys.map((k) => [k, process.env[k]]));

    try {
      for (const k of watchedKeys) delete process.env[k];

      assert.equal(sanitizeEnvValue('  "https://demo.supabase.co"  '), 'https://demo.supabase.co');
      assert.equal(sanitizeEnvValue("'sb_secret_12345'\n"), 'sb_secret_12345');

      // Case 1: Quoted values pasted from .env.example still resolve cleanly
      process.env.SUPABASE_URL = '"https://demo-proj.supabase.co"';
      process.env.SUPABASE_SERVICE_ROLE_KEY = '"eyJhbGciOiJIUzI1NiJ9.secret"';
      const quotedDiag = getSupabaseDiagnostics();
      assert.equal(quotedDiag.configured, true);
      assert.equal(resolveSupabaseCredentials().url, 'https://demo-proj.supabase.co');
      assert.ok(quotedDiag.detectedEnvKeys.includes('SUPABASE_URL'));
      assert.ok(quotedDiag.detectedEnvKeys.includes('SUPABASE_SERVICE_ROLE_KEY'));

      // Case 2: Bare hostname + Netlify alias key
      for (const k of watchedKeys) delete process.env[k];
      process.env.SUPABASE_DATABASE_URL = 'demo-netlify.supabase.co';
      process.env.SUPABASE_SERVICE_KEY = 'sb_secret_netlify_key';
      assert.equal(getSupabaseDiagnostics().configured, true);
      assert.equal(resolveSupabaseCredentials().url, 'https://demo-netlify.supabase.co');

      // Case 3: Postgres URI in SUPABASE_DATABASE_URL gives explicit actionable urlIssue
      for (const k of watchedKeys) delete process.env[k];
      process.env.SUPABASE_DATABASE_URL = 'postgresql://postgres:pass@db.demo.supabase.co:5432/postgres';
      const pgDiag = getSupabaseDiagnostics();
      assert.equal(pgDiag.configured, false);
      assert.ok(pgDiag.urlIssue?.includes('Postgres URI'));
      assert.ok(pgDiag.missingVariables.includes('SUPABASE_URL'));
      assert.ok(pgDiag.missingVariables.includes('SUPABASE_SERVICE_ROLE_KEY'));
    } finally {
      for (const k of watchedKeys) {
        if (backup[k] === undefined) delete process.env[k];
        else process.env[k] = backup[k];
      }
    }
  });

  test('every edit, addition, and deletion strictly advances lastRevalidatedAt monotonically for anti-rollback safety', async () => {
    const t0 = Date.parse(service.getAdminState().lastRevalidatedAt || '') || 0;

    await service.updateSettings({ brand_name: 'Midecoys Studio' }, 'admin@test.com');
    const t1 = Date.parse(service.getAdminState().lastRevalidatedAt || '') || 0;
    assert.ok(t1 > t0, `Expected t1 (${t1}) > t0 (${t0})`);

    const faq = await service.createFaq(
      { question: 'Do edits stay saved?', answer: 'Yes, permanently.' },
      'admin@test.com'
    );
    const t2 = Date.parse(service.getAdminState().lastRevalidatedAt || '') || 0;
    assert.ok(t2 > t1, `Expected t2 (${t2}) > t1 (${t1})`);

    await service.deleteFaq(faq.id, 'admin@test.com');
    const t3 = Date.parse(service.getAdminState().lastRevalidatedAt || '') || 0;
    assert.ok(t3 > t2, `Expected t3 (${t3}) > t2 (${t2})`);

    const reloaded = new CMSDataService(tempFile);
    assert.equal(reloaded.getAdminState().settings.brand_name, 'Midecoys Studio');
    assert.equal(
      reloaded.getAdminState().faqs.some((f) => f.id === faq.id),
      false
    );
    assert.equal(Date.parse(reloaded.getAdminState().lastRevalidatedAt || ''), t3);
  });

  test('selectAuthoritativeRemoteState prefers PostgreSQL ACID state over future-clock legacy Storage snapshots', () => {
    const baseState = service.getAdminState();
    const oldSeedState = {
      ...baseState,
      settings: { ...baseState.settings, brand_name: 'OLD_FUTURE_CLOCK_SNAPSHOT' },
    };
    const livePgState = {
      ...baseState,
      settings: { ...baseState.settings, brand_name: 'Midecoys Live Production' },
    };

    // Simulate AI Studio sandbox future clock (2026-11-29) on a legacy unversioned Storage snapshot
    // competing with a real-time PostgreSQL commit from earlier in 2026
    const winner = selectAuthoritativeRemoteState([
      {
        engine: 'storage-snapshot',
        version: 0,
        serverUpdatedAtMs: Date.parse('2026-11-29T18:00:00.000Z'),
        source: 'snapshots/cms-state-001795966878771-abc.json',
        state: oldSeedState,
      },
      {
        engine: 'postgres-revision-state',
        version: 1,
        serverUpdatedAtMs: Date.parse('2026-04-15T10:00:00.000Z'),
        source: 'public.content_revisions',
        state: livePgState,
      },
    ]);

    assert.ok(winner);
    assert.equal(winner?.engine, 'postgres-revision-state');
    assert.equal(winner?.state.settings?.brand_name, 'Midecoys Live Production');

    // Higher monotonic integer version MUST always win regardless of wall-clock skew
    const newerPgState = {
      ...baseState,
      settings: { ...baseState.settings, brand_name: 'Midecoys Re-Edited C' },
    };
    const versionWinner = selectAuthoritativeRemoteState([
      {
        engine: 'postgres-revision-state',
        version: 4,
        serverUpdatedAtMs: Date.parse('2027-01-01T00:00:00.000Z'),
        source: 'public.content_revisions',
        state: livePgState,
      },
      {
        engine: 'cms_app_state',
        version: 5,
        serverUpdatedAtMs: Date.parse('2026-04-15T10:05:00.000Z'),
        source: 'public.cms_app_state',
        state: newerPgState,
      },
    ]);
    assert.equal(versionWinner?.version, 5);
    assert.equal(versionWinner?.state.settings?.brand_name, 'Midecoys Re-Edited C');

    // Falls back cleanly to Storage snapshot when PostgreSQL has no state yet
    const storageOnly = selectAuthoritativeRemoteState([
      {
        engine: 'storage-snapshot',
        version: 0,
        serverUpdatedAtMs: Date.parse('2026-04-15T09:00:00.000Z'),
        source: 'snapshots/cms-state-legacy.json',
        state: oldSeedState,
      },
    ]);
    assert.equal(storageOnly?.engine, 'storage-snapshot');
    assert.equal(storageOnly?.state.settings?.brand_name, 'OLD_FUTURE_CLOCK_SNAPSHOT');
  });

  test('supports repeated A -> B -> restart -> C -> restart edits and preserves explicit $ currency', async () => {
    // Edit A -> B (including setting explicit $ currency)
    await service.updateSettings(
      {
        brand_name: 'Midecoys Visuals B',
        hero_subtitle: 'Version B Subtitle',
        currency_symbol: '$',
      },
      'admin@test.com'
    );

    const afterRestart1 = new CMSDataService(tempFile);
    assert.equal(afterRestart1.getPublishedContent().settings.brand_name, 'Midecoys Visuals B');
    assert.equal(afterRestart1.getPublishedContent().settings.hero_subtitle, 'Version B Subtitle');
    assert.equal(afterRestart1.getPublishedContent().settings.currency_symbol, '$');

    // Re-edit B -> C (saved content must remain editable, never immutable)
    await afterRestart1.updateSettings(
      {
        brand_name: 'Midecoys Visuals C',
        hero_subtitle: 'Version C Subtitle',
      },
      'admin@test.com'
    );

    const afterRestart2 = new CMSDataService(tempFile);
    assert.equal(afterRestart2.getPublishedContent().settings.brand_name, 'Midecoys Visuals C');
    assert.equal(afterRestart2.getPublishedContent().settings.hero_subtitle, 'Version C Subtitle');
    assert.equal(afterRestart2.getPublishedContent().settings.currency_symbol, '$');
  });

  test('recordLoginAudit records login event without altering published CMS content or version', async () => {
    await service.updateSettings({ brand_name: 'Midecoys Verified' }, 'admin@test.com');
    const beforeReval = service.getAdminState().lastRevalidatedAt;
    const beforeLogs = service.getAdminState().auditLogs.length;

    await service.recordLoginAudit({
      actor: 'admin@midecoys.studio',
      recordId: 'sess-1234',
      details: { method: 'magic-link-token' },
    });

    const afterState = service.getAdminState();
    assert.equal(afterState.settings.brand_name, 'Midecoys Verified');
    assert.equal(afterState.lastRevalidatedAt, beforeReval);
    assert.equal(afterState.auditLogs.length, beforeLogs + 1);
    assert.equal(afterState.auditLogs[0].action, 'ADMIN_LOGIN_VERIFIED');
  });
});

