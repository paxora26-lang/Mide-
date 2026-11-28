-- ============================================================================
-- MIGRATION 0003: SUPABASE STORAGE BUCKETS & ACCESS POLICIES
-- ============================================================================

-- 1. Create public bucket for portfolio & editorial showcase assets
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'portfolio-public',
  'portfolio-public',
  true,
  20971520, -- 20MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/svg+xml']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 2. Create private bucket for client proofs, unedited RAW previews, & private contracts
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'studio-private',
  'studio-private',
  false,
  52428800, -- 50MB limit
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 3. Storage RLS Policies
-- Allow public read access only to 'portfolio-public' bucket
CREATE POLICY "Public can view portfolio-public assets"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'portfolio-public');

-- Deny direct public uploads/updates/deletes; all uploads are routed through
-- the authenticated server API using the service_role client.
