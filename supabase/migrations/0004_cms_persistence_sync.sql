-- ============================================================================
-- MIGRATION 0004: Authoritative CMS Persistence, Schema Sync & Storage Repair
-- Purely additive & idempotent — NEVER drops or truncates production tables.
-- ============================================================================

-- 1. Authoritative CMS State Table (Atomic JSONB persistence with versioning)
CREATE TABLE IF NOT EXISTS public.cms_app_state (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  state_json JSONB NOT NULL,
  version BIGINT NOT NULL DEFAULT 1,
  updated_by TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.cms_app_state ENABLE ROW LEVEL SECURITY;

-- Explicitly ensure no anonymous/public access to cms_app_state (service_role bypasses RLS)
DROP POLICY IF EXISTS "public_read_cms_app_state" ON public.cms_app_state;
DROP POLICY IF EXISTS "public_write_cms_app_state" ON public.cms_app_state;

CREATE INDEX IF NOT EXISTS idx_cms_app_state_updated_at
  ON public.cms_app_state (updated_at DESC);

-- 2. Non-destructive column additions for existing relational tables
ALTER TABLE public.portfolio_categories
  ADD COLUMN IF NOT EXISTS description TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS cover_image TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.packages
  ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Commercial',
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.portfolio_projects
  ADD COLUMN IF NOT EXISTS gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_logo_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_watermark_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_tagline TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_copyright_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_credit_text TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS footer_show_watermark BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS footer_show_guide_button BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS whatsapp_number TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS whatsapp_button_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS whatsapp_default_message TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email_capture_enabled BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS email_capture_headline TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email_capture_subtext TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS email_capture_delay_seconds INTEGER NOT NULL DEFAULT 6,
  ADD COLUMN IF NOT EXISTS extra_settings JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 3. Missing operational tables (private, service_role only)
CREATE TABLE IF NOT EXISTS public.process_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  step_number TEXT NOT NULL DEFAULT '01',
  timeframe TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  order_index INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_subscribers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT DEFAULT '',
  photography_interest TEXT DEFAULT 'General',
  package_interest TEXT DEFAULT '',
  preferred_session_date TEXT DEFAULT '',
  consent_granted BOOLEAN NOT NULL DEFAULT false,
  consent_timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  consent_notice_version TEXT DEFAULT 'v2026.1-en',
  unsubscribed BOOLEAN NOT NULL DEFAULT false,
  unsubscribed_at TIMESTAMPTZ,
  source TEXT DEFAULT 'first_visit_modal',
  welcome_email_status TEXT DEFAULT 'queued',
  welcome_email_sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.crm_leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  photography_interest TEXT DEFAULT 'General',
  package_interest TEXT DEFAULT '',
  preferred_date TEXT DEFAULT '',
  budget_range TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'New',
  source TEXT NOT NULL DEFAULT 'manual',
  notes TEXT DEFAULT '',
  consent_granted BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visitor_name TEXT NOT NULL,
  visitor_email TEXT NOT NULL,
  visitor_phone TEXT DEFAULT '',
  visitor_token_hash TEXT NOT NULL,
  photography_interest TEXT DEFAULT 'General',
  package_interest TEXT DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  unread_owner_count INTEGER NOT NULL DEFAULT 0,
  last_message_preview TEXT DEFAULT '',
  messages JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.process_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "public_read_process_steps" ON public.process_steps;
CREATE POLICY "public_read_process_steps"
  ON public.process_steps FOR SELECT TO anon, authenticated USING (true);

-- 4. Performance indexes for category & published content queries
CREATE INDEX IF NOT EXISTS idx_portfolio_projects_category_pub_order
  ON public.portfolio_projects (category_name, published, order_index);

CREATE INDEX IF NOT EXISTS idx_packages_category_pub_order
  ON public.packages (category, published, order_index);

CREATE INDEX IF NOT EXISTS idx_portfolio_categories_vis_order
  ON public.portfolio_categories (visibility, sort_order);

-- 5. Repair Supabase Storage bucket MIME allowlists
--    CRITICAL FIX: studio-private previously rejected application/json (cms-database-state.json),
--    causing every CMS state snapshot upload to fail!
UPDATE storage.buckets
SET
  allowed_mime_types = ARRAY[
    'application/json',
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/gif',
    'image/svg+xml',
    'application/pdf'
  ],
  file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 26214400)
WHERE id = 'studio-private';

UPDATE storage.buckets
SET
  public = true,
  allowed_mime_types = ARRAY[
    'image/jpeg',
    'image/png',
    'image/webp',
    'image/avif',
    'image/svg+xml',
    'image/gif',
    'image/x-icon',
    'image/vnd.microsoft.icon'
  ],
  file_size_limit = GREATEST(COALESCE(file_size_limit, 0), 10485760)
WHERE id = 'portfolio-public';
