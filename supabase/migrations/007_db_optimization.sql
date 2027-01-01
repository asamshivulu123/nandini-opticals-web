-- Database Optimization, Product Video Support, and Covering Indexes

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS try_on_video_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS try_on_video_path TEXT NOT NULL DEFAULT '';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-videos',
  'product-videos',
  TRUE,
  26214400,
  ARRAY['video/mp4', 'video/webm', 'video/quicktime']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read product videos bucket'
  ) THEN
    CREATE POLICY "Public read product videos bucket" ON storage.objects
      FOR SELECT USING (bucket_id = 'product-videos');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admin manage product videos bucket'
  ) THEN
    CREATE POLICY "Admin manage product videos bucket" ON storage.objects
      FOR ALL USING (bucket_id = 'product-videos' AND public.is_admin());
  END IF;
END $$;

-- Performance & Query Optimization Indexes
CREATE INDEX IF NOT EXISTS idx_products_published_featured_created
  ON public.products (is_featured DESC, created_at DESC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_products_published_new_created
  ON public.products (is_new_arrival DESC, created_at DESC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_products_published_price
  ON public.products (discounted_price ASC)
  WHERE is_published = TRUE;

CREATE INDEX IF NOT EXISTS idx_order_enquiries_paid_at
  ON public.order_enquiries (paid_at DESC NULLS LAST, created_at DESC)
  WHERE payment_status = 'paid';

CREATE INDEX IF NOT EXISTS idx_reviews_approved_featured
  ON public.reviews (is_featured DESC, created_at DESC)
  WHERE status = 'approved';

CREATE INDEX IF NOT EXISTS idx_appointments_date_status
  ON public.appointments (appointment_date ASC, status);

CREATE INDEX IF NOT EXISTS idx_categories_active_sort
  ON public.categories (sort_order ASC)
  WHERE is_active = TRUE;
