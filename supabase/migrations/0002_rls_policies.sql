-- ============================================================================
-- MIGRATION 0002: ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

-- Enable RLS across all 18 tables
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.theme_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.page_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_project_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.testimonials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_statistics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- PUBLIC READ POLICIES (SELECT ONLY FOR PUBLISHED / VISIBLE RECORDS)
-- ============================================================================

CREATE POLICY "Public can read site_settings"
  ON public.site_settings FOR SELECT
  USING (true);

CREATE POLICY "Public can read theme_settings"
  ON public.theme_settings FOR SELECT
  USING (true);

CREATE POLICY "Public can read visible navigation_items"
  ON public.navigation_items FOR SELECT
  USING (visibility = true);

CREATE POLICY "Public can read published pages"
  ON public.pages FOR SELECT
  USING (publication_status = 'published');

CREATE POLICY "Public can read enabled page_sections of published pages"
  ON public.page_sections FOR SELECT
  USING (
    enabled = true
    AND EXISTS (
      SELECT 1 FROM public.pages p
      WHERE p.id = page_sections.page_id
        AND p.publication_status = 'published'
    )
  );

CREATE POLICY "Public can read public media_assets"
  ON public.media_assets FOR SELECT
  USING (is_private = false);

CREATE POLICY "Public can read visible portfolio_categories"
  ON public.portfolio_categories FOR SELECT
  USING (visibility = true);

CREATE POLICY "Public can read published portfolio_projects"
  ON public.portfolio_projects FOR SELECT
  USING (status = 'published' AND published = true);

CREATE POLICY "Public can read portfolio_project_images of published projects"
  ON public.portfolio_project_images FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.portfolio_projects proj
      WHERE proj.id = portfolio_project_images.project_id
        AND proj.status = 'published'
        AND proj.published = true
    )
  );

CREATE POLICY "Public can read visible services"
  ON public.services FOR SELECT
  USING (visibility = true AND published = true);

CREATE POLICY "Public can read published packages"
  ON public.packages FOR SELECT
  USING (published = true);

CREATE POLICY "Public can read consented visible testimonials"
  ON public.testimonials FOR SELECT
  USING (visibility = true AND published = true AND consent_status = true);

CREATE POLICY "Public can read visible faqs"
  ON public.faqs FOR SELECT
  USING (visibility = true AND published = true);

CREATE POLICY "Public can read visible site_statistics"
  ON public.site_statistics FOR SELECT
  USING (visibility = true);

-- ============================================================================
-- DENY PUBLIC WRITES & PROTECT PRIVATE TABLES
-- Note: With RLS enabled and no public INSERT/UPDATE/DELETE policies defined,
-- anonymous/public roles are strictly denied write access to all CMS tables,
-- and strictly denied SELECT access to inquiries, bookings, admin_audit_logs,
-- and content_revisions. All mutations and admin reads occur exclusively
-- through server-side verified endpoints using SUPABASE_SERVICE_ROLE_KEY.
-- ============================================================================
