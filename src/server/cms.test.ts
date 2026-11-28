import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
  CMSDataService,
  checkRateLimit,
  resetRateLimitsForTest,
} from './cmsService.js';
import {
  PublicInquirySchema,
} from '../lib/schemas.js';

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
});
