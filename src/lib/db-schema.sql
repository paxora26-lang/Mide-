-- ====================================================================
-- DAVI ARRAES STUDIO & CMS - SUPABASE POSTGRESQL ENTERPRISE SCHEMA
-- High-Traffic Ready (100k Concurrent Users) + RLS + Composite Indexes
-- ====================================================================

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Site Settings Table
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'davi-arraes-settings-2026',
  brand_name TEXT NOT NULL DEFAULT 'davi.arraes',
  tagline TEXT NOT NULL DEFAULT 'Signature photography, lighting direction, and visual systems for authentic brands and real stories.',
  creator_name TEXT NOT NULL DEFAULT 'Davi Arraes',
  creator_role TEXT NOT NULL DEFAULT 'EDITORIAL & COMMERCIAL PHOTOGRAPHER · RECIFE/PE',
  location TEXT NOT NULL DEFAULT 'Recife/PE · available nationwide',
  coordinates TEXT NOT NULL DEFAULT '08°03''S · 34°54''W',
  availability_status TEXT NOT NULL DEFAULT 'BOOKINGS OPEN · DEC',
  hero_headline_prefix TEXT NOT NULL DEFAULT 'Hi, I''m Davi. I photograph',
  hero_headline_highlight TEXT NOT NULL DEFAULT 'stories',
  hero_headline_suffix TEXT NOT NULL DEFAULT 'people remember.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Commercial photography, editorial weddings, portraits, and fashion campaigns for brands and people ready to look as iconic as they already are.',
  hero_primary_cta_text TEXT NOT NULL DEFAULT 'Request a Quote',
  hero_secondary_cta_text TEXT NOT NULL DEFAULT 'Explore Portfolio',
  hero_image_url TEXT NOT NULL DEFAULT '/assets/studio/photographer-portrait.svg',
  studio_image_url TEXT NOT NULL DEFAULT '/assets/studio/photographer-bw-studio.svg',
  marquee_items JSONB NOT NULL DEFAULT '["Commercial Photography", "Weddings", "Portraits", "Fashion & Lookbooks", "Product & Still Life", "Lighting Direction"]'::jsonb,
  announcement_text TEXT NOT NULL DEFAULT 'December & Q1 2027 Studio Bookings Now Open · Nationwide Production',
  announcement_enabled BOOLEAN NOT NULL DEFAULT false,
  about_headline TEXT NOT NULL DEFAULT 'Photography driven by art direction, not just aesthetics.',
  about_bio TEXT NOT NULL DEFAULT 'Before raising the camera or firing a strobe, I study the essence: who stands in front of the lens, who experiences the brand, and why that image needs to exist.',
  about_experience_years INT NOT NULL DEFAULT 8,
  about_completed_projects INT NOT NULL DEFAULT 140,
  about_satisfaction_rate INT NOT NULL DEFAULT 100,
  about_packaging_count INT NOT NULL DEFAULT 32,
  about_awards_count INT NOT NULL DEFAULT 4,
  cta_banner_headline TEXT NOT NULL DEFAULT 'Shall we plan your next shoot?',
  cta_banner_subheadline TEXT NOT NULL DEFAULT 'Share your project scope, product line, or event date. I reply within 24 business hours with a tailored creative direction and transparent quote.',
  cta_banner_button_text TEXT NOT NULL DEFAULT 'Book a Session Now',
  contact_email TEXT NOT NULL DEFAULT 'oi@daviarraes.com.br',
  contact_phone TEXT NOT NULL DEFAULT '(81) 90000-2418',
  contact_whatsapp TEXT NOT NULL DEFAULT '(81) 90000-2418',
  contact_instagram TEXT NOT NULL DEFAULT '@daviarraes.photo',
  contact_location_text TEXT NOT NULL DEFAULT 'Recife/PE · available nationwide',
  currency_symbol TEXT NOT NULL DEFAULT 'R$',
  seo_title TEXT NOT NULL DEFAULT 'Davi Arraes · Commercial, Wedding, Portrait & Fashion Photography',
  seo_description TEXT NOT NULL DEFAULT 'Signature and commercial photography portfolio by Davi Arraes.',
  seo_og_image TEXT NOT NULL DEFAULT '/assets/studio/photographer-portrait.svg',
  welcome_email_subject TEXT NOT NULL DEFAULT 'Welcome to Davi Arraes Studio · Your Photography Guide & Package Details',
  welcome_email_body TEXT NOT NULL DEFAULT 'Hi {{name}}, thank you for connecting with Davi Arraes Photography Studio!',
  welcome_email_cta_text TEXT NOT NULL DEFAULT 'Explore Selected Works & Packages',
  chat_widget_enabled BOOLEAN NOT NULL DEFAULT true,
  chat_welcome_message TEXT NOT NULL DEFAULT 'Hi! Welcome to Davi Arraes Studio. Tell me about the shoot or project you''re planning.',
  chat_offline_message TEXT NOT NULL DEFAULT 'We received your message! Davi has been notified on WhatsApp and will reply right here shortly.',
  chat_owner_whatsapp TEXT NOT NULL DEFAULT '+5581900002418',
  section_order JSONB NOT NULL DEFAULT '["hero", "marquee", "about", "services", "cases", "process", "testimonials", "packages", "faq", "cta_banner", "contact"]'::jsonb,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Portfolio Projects Table
CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  category_name TEXT NOT NULL,
  client TEXT NOT NULL,
  year INT NOT NULL DEFAULT 2025,
  cover_image TEXT NOT NULL,
  gallery_images JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL,
  description TEXT NOT NULL,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  metrics_badge TEXT,
  camera_gear TEXT,
  status TEXT NOT NULL DEFAULT 'published',
  featured BOOLEAN NOT NULL DEFAULT false,
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Services Table
CREATE TABLE IF NOT EXISTS public.services (
  id TEXT PRIMARY KEY,
  number_code TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  deliverables_summary TEXT NOT NULL,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  turnaround_weeks TEXT NOT NULL DEFAULT '2 to 3 weeks',
  starting_price NUMERIC NOT NULL DEFAULT 2800,
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. Packages Table
CREATE TABLE IF NOT EXISTS public.packages (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  subtitle TEXT,
  timeframe_label TEXT NOT NULL,
  price NUMERIC NOT NULL,
  installments_label TEXT NOT NULL,
  cash_discount_label TEXT,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  cta_text TEXT NOT NULL DEFAULT 'Select Package',
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. FAQs Table
CREATE TABLE IF NOT EXISTS public.faqs (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Testimonials Table
CREATE TABLE IF NOT EXISTS public.testimonials (
  id TEXT PRIMARY KEY,
  quote TEXT NOT NULL,
  client_name TEXT NOT NULL,
  client_role TEXT NOT NULL,
  client_company TEXT NOT NULL,
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  category_tag TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  consent_status BOOLEAN NOT NULL DEFAULT true,
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. Process Steps Table
CREATE TABLE IF NOT EXISTS public.process_steps (
  id TEXT PRIMARY KEY,
  step_number TEXT NOT NULL,
  timeframe TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Inquiries Table (Client Contact Form Submissions)
CREATE TABLE IF NOT EXISTS public.inquiries (
  id TEXT PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  phone TEXT,
  session_type TEXT,
  project_type TEXT NOT NULL,
  date_preference TEXT,
  budget_range TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 10. Email Subscribers Table (First-Visit Email Capture + Consent Audit)
CREATE TABLE IF NOT EXISTS public.email_subscribers (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  photography_interest TEXT NOT NULL DEFAULT 'General',
  package_interest TEXT NOT NULL DEFAULT 'Undecided',
  preferred_session_date TEXT,
  consent_granted BOOLEAN NOT NULL DEFAULT true,
  consent_timestamp TIMESTAMP WITH TIME ZONE NOT NULL,
  consent_notice_version TEXT NOT NULL DEFAULT 'v2026.1-en',
  unsubscribed BOOLEAN NOT NULL DEFAULT false,
  unsubscribed_at TIMESTAMP WITH TIME ZONE,
  source TEXT NOT NULL DEFAULT 'first_visit_modal',
  welcome_email_status TEXT NOT NULL DEFAULT 'queued',
  welcome_email_sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 11. Email Delivery Logs Table (Transactional & Welcome Email Queue)
CREATE TABLE IF NOT EXISTS public.email_delivery_logs (
  id TEXT PRIMARY KEY,
  subscriber_id TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  subject TEXT NOT NULL,
  body_preview TEXT NOT NULL,
  template_name TEXT NOT NULL DEFAULT 'welcome_subscriber_v1',
  status TEXT NOT NULL DEFAULT 'queued',
  provider TEXT NOT NULL DEFAULT 'studio-transactional-mailer',
  error_message TEXT,
  retry_count INT NOT NULL DEFAULT 0,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 12. CRM Leads Table (Unified Lead & Customer Lifecycle Pipeline)
CREATE TABLE IF NOT EXISTS public.crm_leads (
  id TEXT PRIMARY KEY,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  photography_interest TEXT NOT NULL DEFAULT 'General',
  package_interest TEXT NOT NULL DEFAULT 'Undecided',
  preferred_date TEXT,
  budget_range TEXT,
  status TEXT NOT NULL DEFAULT 'New',
  source TEXT NOT NULL DEFAULT 'email_capture',
  notes TEXT NOT NULL DEFAULT '',
  consent_granted BOOLEAN NOT NULL DEFAULT true,
  subscriber_id TEXT,
  enquiry_id TEXT,
  conversation_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 13. Chat Conversations Table (Website Live Chat <-> Owner WhatsApp Bridge)
CREATE TABLE IF NOT EXISTS public.chat_conversations (
  id TEXT PRIMARY KEY,
  visitor_name TEXT NOT NULL,
  visitor_email TEXT NOT NULL,
  visitor_phone TEXT,
  visitor_token_hash TEXT NOT NULL,
  photography_interest TEXT,
  package_interest TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  whatsapp_notified BOOLEAN NOT NULL DEFAULT false,
  whatsapp_last_sync_at TIMESTAMP WITH TIME ZONE,
  unread_owner_count INT NOT NULL DEFAULT 1,
  last_message_preview TEXT NOT NULL DEFAULT '',
  last_message_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 14. Chat Messages Table
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES public.chat_conversations(id) ON DELETE CASCADE,
  sender TEXT NOT NULL, -- 'visitor' | 'owner' | 'system'
  sender_name TEXT NOT NULL,
  content TEXT NOT NULL,
  whatsapp_message_id TEXT,
  whatsapp_delivery_status TEXT NOT NULL DEFAULT 'queued',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ====================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ====================================================================
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.process_steps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- Public read policies for published content only
CREATE POLICY "Public can view site settings" ON public.site_settings FOR SELECT USING (true);
CREATE POLICY "Public can view published portfolio" ON public.portfolio_projects FOR SELECT USING (published = true);
CREATE POLICY "Public can view published services" ON public.services FOR SELECT USING (published = true);
CREATE POLICY "Public can view published packages" ON public.packages FOR SELECT USING (published = true);
CREATE POLICY "Public can view published faqs" ON public.faqs FOR SELECT USING (published = true);
CREATE POLICY "Public can view published testimonials" ON public.testimonials FOR SELECT USING (published = true AND consent_status = true);
CREATE POLICY "Public can view process steps" ON public.process_steps FOR SELECT USING (true);

-- Public write-only policies for lead capture & inquiries (no public SELECT on private PII)
CREATE POLICY "Public can submit inquiries" ON public.inquiries FOR INSERT WITH CHECK (true);

-- ====================================================================
-- HIGH-CONCURRENCY COMPOSITE INDEXES (100K TRAFFIC READINESS)
-- ====================================================================
CREATE INDEX IF NOT EXISTS idx_portfolio_slug ON public.portfolio_projects(slug);
CREATE INDEX IF NOT EXISTS idx_portfolio_published_order ON public.portfolio_projects(published, status, order_index);
CREATE INDEX IF NOT EXISTS idx_portfolio_category_published ON public.portfolio_projects(category_name, published, order_index);
CREATE INDEX IF NOT EXISTS idx_services_published_order ON public.services(published, order_index);
CREATE INDEX IF NOT EXISTS idx_packages_published_order ON public.packages(published, order_index);
CREATE INDEX IF NOT EXISTS idx_faqs_published_order ON public.faqs(published, order_index);
CREATE INDEX IF NOT EXISTS idx_testimonials_published_order ON public.testimonials(published, consent_status, order_index);
CREATE INDEX IF NOT EXISTS idx_inquiries_status_created ON public.inquiries(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscribers_email ON public.email_subscribers(email);
CREATE INDEX IF NOT EXISTS idx_subscribers_interest ON public.email_subscribers(photography_interest, package_interest, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_leads_status_interest ON public.crm_leads(status, photography_interest, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_conversations_status_updated ON public.chat_conversations(status, last_message_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_conv_created ON public.chat_messages(conversation_id, created_at ASC);
