-- Add per-product 3D GLB model support for 3D Viewer & Virtual Try-On

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS try_on_model_url TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS try_on_model_path TEXT NOT NULL DEFAULT '';

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'product-models',
  'product-models',
  TRUE,
  26214400,
  ARRAY['model/gltf-binary', 'application/octet-stream']
)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read product models bucket'
  ) THEN
    CREATE POLICY "Public read product models bucket" ON storage.objects
      FOR SELECT USING (bucket_id = 'product-models');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Admin manage product models bucket'
  ) THEN
    CREATE POLICY "Admin manage product models bucket" ON storage.objects
      FOR ALL USING (bucket_id = 'product-models' AND public.is_admin());
  END IF;
END $$;
