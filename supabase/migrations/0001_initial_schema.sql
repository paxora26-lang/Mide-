-- ============================================================================
-- MIGRATION 0001: INITIAL SCHEMA FOR LUMEN PHOTOGRAPHY PORTFOLIO & CMS
-- Database: Supabase PostgreSQL
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Helper function to automatically maintain updated_at columns
CREATE OR REPLACE FUNCTION public.trigger_set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. SITE SETTINGS
CREATE TABLE IF NOT EXISTS public.site_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  brand_name TEXT NOT NULL DEFAULT 'davi.arraes',
  tagline TEXT NOT NULL DEFAULT 'Fotografia autoral, direção de luz e ensaios comerciais para marcas e histórias reais.',
  creator_name TEXT NOT NULL DEFAULT 'Davi Arraes',
  creator_role TEXT NOT NULL DEFAULT 'PHOTOGRAPHER · RECIFE/PE',
  location TEXT NOT NULL DEFAULT 'Recife/PE · atendo o Brasil todo',
  coordinates TEXT NOT NULL DEFAULT '08°03''S · 34°54''O',
  availability_status TEXT NOT NULL DEFAULT 'AGENDA ABERTA · DEZ',
  logo_light_url TEXT NOT NULL DEFAULT '/assets/logo-light.svg',
  logo_dark_url TEXT NOT NULL DEFAULT '/assets/logo-dark.svg',
  favicon_url TEXT NOT NULL DEFAULT '/favicon.ico',
  hero_headline_prefix TEXT NOT NULL DEFAULT 'Oi, eu sou o Davi. Fotografo',
  hero_headline_highlight TEXT NOT NULL DEFAULT 'momentos',
  hero_headline_suffix TEXT NOT NULL DEFAULT 'que as pessoas lembram.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Casamentos, retratos editoriais, moda e fotografia comercial de produto para quem busca direção de arte e identidade própria.',
  hero_image_url TEXT NOT NULL DEFAULT '/assets/studio/photographer-portrait.svg',
  studio_image_url TEXT NOT NULL DEFAULT '/assets/studio/photographer-bw-studio.svg',
  about_headline TEXT NOT NULL DEFAULT 'Fotografia com direção, não só com técnica.',
  about_bio TEXT NOT NULL DEFAULT 'Antes de erguer a câmera, eu entendo a essência: quem está diante da lente, qual atmosfera transmite verdade e como a luz deve desenhar cada detalhe. Daí nasce um ensaio que funciona no álbum, na campanha, no outdoor e no Instagram.',
  about_experience_years INT NOT NULL DEFAULT 8,
  about_completed_projects INT NOT NULL DEFAULT 140,
  about_satisfaction_rate INT NOT NULL DEFAULT 100,
  about_packaging_count INT NOT NULL DEFAULT 32,
  about_awards_count INT NOT NULL DEFAULT 4,
  contact_email TEXT NOT NULL DEFAULT 'oi@daviarraes.com.br',
  contact_phone TEXT NOT NULL DEFAULT '+55 81 90000-2418',
  contact_whatsapp TEXT NOT NULL DEFAULT '(81) 90000-2418',
  contact_instagram TEXT NOT NULL DEFAULT '@daviarraes.photo',
  contact_location_text TEXT NOT NULL DEFAULT 'Recife/PE · atendo o Brasil todo',
  social_links JSONB NOT NULL DEFAULT '{"instagram": "https://instagram.com/daviarraes.photo", "whatsapp": "https://wa.me/5581900002418", "behance": "https://behance.net/daviarraes"}'::jsonb,
  currency_symbol TEXT NOT NULL DEFAULT 'R$',
  seo_title TEXT NOT NULL DEFAULT 'Davi Arraes · Fotografia Editorial, Casamentos, Retratos & Comercial',
  seo_description TEXT NOT NULL DEFAULT 'Portfólio de fotografia autoral e comercial por Davi Arraes. Ensaios de casamento, retratos, moda, eventos e fotografia de produto em Recife e todo o Brasil.',
  seo_og_image TEXT NOT NULL DEFAULT '/assets/studio/photographer-portrait.svg',
  section_order JSONB NOT NULL DEFAULT '["hero", "marquee", "about", "services", "cases", "process", "testimonials", "packages", "faq", "cta_banner", "contact"]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TRIGGER set_site_settings_updated_at
BEFORE UPDATE ON public.site_settings
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 2. THEME SETTINGS
CREATE TABLE IF NOT EXISTS public.theme_settings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  background_primary TEXT NOT NULL DEFAULT '#090A08',
  background_secondary TEXT NOT NULL DEFAULT '#151813',
  card_surface TEXT NOT NULL DEFAULT '#20231E',
  text_primary TEXT NOT NULL DEFAULT '#F6F7F3',
  text_muted TEXT NOT NULL DEFAULT '#A0A49B',
  accent_primary TEXT NOT NULL DEFAULT '#C5FF3D',
  font_display TEXT NOT NULL DEFAULT 'Syne',
  font_body TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
  button_style TEXT NOT NULL DEFAULT 'pill',
  card_radius TEXT NOT NULL DEFAULT '1.5rem',
  spacing_preset TEXT NOT NULL DEFAULT 'editorial-comfortable',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TRIGGER set_theme_settings_updated_at
BEFORE UPDATE ON public.theme_settings
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 3. NAVIGATION ITEMS
CREATE TABLE IF NOT EXISTS public.navigation_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  position INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  is_cta BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_navigation_items_position ON public.navigation_items(visibility, position);
CREATE TRIGGER set_navigation_items_updated_at
BEFORE UPDATE ON public.navigation_items
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 4. PAGES
CREATE TABLE IF NOT EXISTS public.pages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  seo_title TEXT,
  seo_description TEXT,
  seo_og_image TEXT,
  publication_status TEXT NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_pages_slug ON public.pages(slug, publication_status);
CREATE TRIGGER set_pages_updated_at
BEFORE UPDATE ON public.pages
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 5. PAGE SECTIONS
CREATE TABLE IF NOT EXISTS public.page_sections (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  page_id UUID NOT NULL REFERENCES public.pages(id) ON DELETE CASCADE,
  section_type TEXT NOT NULL,
  position INT NOT NULL DEFAULT 0,
  enabled BOOLEAN NOT NULL DEFAULT true,
  content_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_page_sections_page_pos ON public.page_sections(page_id, enabled, position);
CREATE TRIGGER set_page_sections_updated_at
BEFORE UPDATE ON public.page_sections
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 6. MEDIA ASSETS
CREATE TABLE IF NOT EXISTS public.media_assets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  storage_path TEXT UNIQUE NOT NULL,
  url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT '',
  width INT DEFAULT 1600,
  height INT DEFAULT 1200,
  file_size_bytes BIGINT DEFAULT 0,
  mime_type TEXT DEFAULT 'image/webp',
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  folder TEXT NOT NULL DEFAULT 'portfolio',
  is_private BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_media_assets_folder ON public.media_assets(folder, is_private);
CREATE TRIGGER set_media_assets_updated_at
BEFORE UPDATE ON public.media_assets
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 7. PORTFOLIO CATEGORIES
CREATE TABLE IF NOT EXISTS public.portfolio_categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_portfolio_categories_order ON public.portfolio_categories(visibility, sort_order);
CREATE TRIGGER set_portfolio_categories_updated_at
BEFORE UPDATE ON public.portfolio_categories
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 8. PORTFOLIO PROJECTS
CREATE TABLE IF NOT EXISTS public.portfolio_projects (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  category_id UUID REFERENCES public.portfolio_categories(id) ON DELETE SET NULL,
  category_name TEXT NOT NULL DEFAULT 'Commercial',
  summary TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  cover_image TEXT NOT NULL,
  client TEXT NOT NULL DEFAULT '',
  project_date TEXT NOT NULL DEFAULT '2025',
  year INT NOT NULL DEFAULT 2025,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published BOOLEAN NOT NULL DEFAULT true,
  featured BOOLEAN NOT NULL DEFAULT false,
  metrics_badge TEXT,
  camera_gear TEXT,
  deliverables JSONB NOT NULL DEFAULT '[]'::jsonb,
  seo_title TEXT,
  seo_description TEXT,
  order_index INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_portfolio_projects_slug ON public.portfolio_projects(slug);
CREATE INDEX IF NOT EXISTS idx_portfolio_projects_status_order ON public.portfolio_projects(status, published, order_index);
CREATE TRIGGER set_portfolio_projects_updated_at
BEFORE UPDATE ON public.portfolio_projects
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 9. PORTFOLIO PROJECT IMAGES
CREATE TABLE IF NOT EXISTS public.portfolio_project_images (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  project_id UUID NOT NULL REFERENCES public.portfolio_projects(id) ON DELETE CASCADE,
  asset_id UUID REFERENCES public.media_assets(id) ON DELETE SET NULL,
  image_url TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  alt_text TEXT NOT NULL DEFAULT '',
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_project_images_project_order ON public.portfolio_project_images(project_id, sort_order);

-- 10. SERVICES
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  number_code TEXT NOT NULL DEFAULT '01',
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  deliverables_summary TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'Camera',
  image_url TEXT,
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  turnaround_weeks TEXT NOT NULL DEFAULT '2 a 3 semanas',
  starting_price NUMERIC(10,2) NOT NULL DEFAULT 2800.00,
  order_index INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_services_visibility_order ON public.services(visibility, published, order_index);
CREATE TRIGGER set_services_updated_at
BEFORE UPDATE ON public.services
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 11. PACKAGES
CREATE TABLE IF NOT EXISTS public.packages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  price NUMERIC(10,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'R$',
  duration TEXT NOT NULL DEFAULT '4 SEMANAS',
  timeframe_label TEXT NOT NULL DEFAULT '4 SEMANAS',
  installments_label TEXT NOT NULL DEFAULT 'ou 3x sem juros',
  cash_discount_label TEXT DEFAULT 'ou 5% de desconto no Pix',
  features JSONB NOT NULL DEFAULT '[]'::jsonb,
  highlight BOOLEAN NOT NULL DEFAULT false,
  is_popular BOOLEAN NOT NULL DEFAULT false,
  cta_text TEXT NOT NULL DEFAULT 'Quero este pacote',
  order_index INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_packages_published_order ON public.packages(published, order_index);
CREATE TRIGGER set_packages_updated_at
BEFORE UPDATE ON public.packages
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 12. TESTIMONIALS
CREATE TABLE IF NOT EXISTS public.testimonials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_name TEXT NOT NULL,
  client_role TEXT NOT NULL DEFAULT '',
  client_company TEXT NOT NULL DEFAULT '',
  quote TEXT NOT NULL,
  photo_url TEXT,
  avatar_initials TEXT NOT NULL DEFAULT 'DA',
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0 CHECK (rating >= 1.0 AND rating <= 5.0),
  category_tag TEXT NOT NULL DEFAULT 'FOTOGRAFIA COMERCIAL',
  consent_status BOOLEAN NOT NULL DEFAULT true,
  order_index INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_testimonials_visibility_order ON public.testimonials(visibility, consent_status, order_index);
CREATE TRIGGER set_testimonials_updated_at
BEFORE UPDATE ON public.testimonials
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 13. FAQS
CREATE TABLE IF NOT EXISTS public.faqs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  published BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_faqs_visibility_order ON public.faqs(visibility, published, order_index);
CREATE TRIGGER set_faqs_updated_at
BEFORE UPDATE ON public.faqs
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 14. INQUIRIES (Client Contact Form Submissions)
CREATE TABLE IF NOT EXISTS public.inquiries (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  session_type TEXT NOT NULL DEFAULT 'Retratos & Editorial',
  project_type TEXT NOT NULL DEFAULT 'Retratos & Editorial',
  date_preference TEXT DEFAULT '',
  budget_range TEXT NOT NULL DEFAULT 'R$ 3–7 mil',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'booked', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_inquiries_status_created ON public.inquiries(status, created_at DESC);
CREATE TRIGGER set_inquiries_updated_at
BEFORE UPDATE ON public.inquiries
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 15. BOOKINGS
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  client_reference TEXT NOT NULL,
  client_email TEXT NOT NULL DEFAULT '',
  service_id UUID REFERENCES public.services(id) ON DELETE SET NULL,
  service_name TEXT NOT NULL,
  package_name TEXT DEFAULT '',
  requested_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'completed', 'cancelled')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_bookings_status_date ON public.bookings(status, requested_date);
CREATE TRIGGER set_bookings_updated_at
BEFORE UPDATE ON public.bookings
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 16. SITE STATISTICS
CREATE TABLE IF NOT EXISTS public.site_statistics (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  label TEXT NOT NULL,
  value TEXT NOT NULL,
  prefix TEXT DEFAULT '',
  suffix TEXT DEFAULT '',
  highlight_suffix BOOLEAN NOT NULL DEFAULT false,
  order_index INT NOT NULL DEFAULT 0,
  visibility BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_site_statistics_order ON public.site_statistics(visibility, order_index);
CREATE TRIGGER set_site_statistics_updated_at
BEFORE UPDATE ON public.site_statistics
FOR EACH ROW EXECUTE FUNCTION public.trigger_set_updated_at();

-- 17. ADMIN AUDIT LOGS
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor TEXT NOT NULL,
  action TEXT NOT NULL,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.admin_audit_logs(created_at DESC);

-- 18. CONTENT REVISIONS (Snapshot & Rollback System)
CREATE TABLE IF NOT EXISTS public.content_revisions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  entity TEXT NOT NULL,
  record_id TEXT NOT NULL,
  snapshot JSONB NOT NULL,
  editor TEXT NOT NULL,
  summary TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_content_revisions_entity ON public.content_revisions(entity, record_id, created_at DESC);
