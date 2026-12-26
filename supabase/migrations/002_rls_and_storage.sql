-- Nandini Opticals - Row Level Security & Storage Policies

-- Helper function to check admin role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql STABLE SECURITY DEFINER;

-- Enable RLS across all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lens_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lens_coatings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_enquiry_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_slots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointment_holidays ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.homepage_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Users read own profile" ON public.profiles
  FOR SELECT USING (auth.uid() = id OR public.is_admin());

CREATE POLICY "Users update own profile" ON public.profiles
  FOR UPDATE USING (auth.uid() = id);

-- PUBLIC CATALOGUE TABLES (Read published/active only for public; full access for admin)
CREATE POLICY "Public read active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manage categories" ON public.categories
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read active brands" ON public.brands
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manage brands" ON public.brands
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read published products" ON public.products
  FOR SELECT USING (is_published = TRUE OR public.is_admin());

CREATE POLICY "Admin manage products" ON public.products
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read published product images" ON public.product_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_images.product_id AND (p.is_published = TRUE OR public.is_admin())
    )
  );

CREATE POLICY "Admin manage product images" ON public.product_images
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read active lens options" ON public.lens_options
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manage lens options" ON public.lens_options
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read active lens coatings" ON public.lens_coatings
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manage lens coatings" ON public.lens_coatings
  FOR ALL USING (public.is_admin());

-- PRESCRIPTIONS (Private to owner and admin)
CREATE POLICY "Users manage own prescriptions" ON public.prescriptions
  FOR ALL USING (auth.uid() = user_id OR public.is_admin());

-- CARTS & CART ITEMS
CREATE POLICY "Users manage own cart" ON public.carts
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users manage own cart items" ON public.cart_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_items.cart_id AND c.user_id = auth.uid())
  );

-- ORDER ENQUIRIES (No customer order history exposure on client; backend uses service_role to create)
CREATE POLICY "Admin read and update order enquiries" ON public.order_enquiries
  FOR ALL USING (public.is_admin());

CREATE POLICY "Admin read order enquiry items" ON public.order_enquiry_items
  FOR ALL USING (public.is_admin());

-- REVIEWS (Public sees only approved; user sees own; admin manages all)
CREATE POLICY "Public read approved reviews" ON public.reviews
  FOR SELECT USING (status = 'approved' OR auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Authenticated users insert pending reviews" ON public.reviews
  FOR INSERT WITH CHECK (auth.uid() = user_id AND status = 'pending');

CREATE POLICY "Admin manage reviews" ON public.reviews
  FOR ALL USING (public.is_admin());

-- APPOINTMENTS & SLOTS
CREATE POLICY "Public read active appointment slots" ON public.appointment_slots
  FOR SELECT USING (is_active = TRUE OR public.is_admin());

CREATE POLICY "Admin manage appointment slots" ON public.appointment_slots
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read holidays" ON public.appointment_holidays
  FOR SELECT USING (TRUE);

CREATE POLICY "Admin manage holidays" ON public.appointment_holidays
  FOR ALL USING (public.is_admin());

CREATE POLICY "Users read own appointments" ON public.appointments
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Users create own appointments" ON public.appointments
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin manage appointments" ON public.appointments
  FOR ALL USING (public.is_admin());

-- ADDRESSES
CREATE POLICY "Users manage own addresses" ON public.addresses
  FOR ALL USING (auth.uid() = user_id);

-- SITE SETTINGS & HOMEPAGE SECTIONS
CREATE POLICY "Public read site settings" ON public.site_settings
  FOR SELECT USING (TRUE);

CREATE POLICY "Admin manage site settings" ON public.site_settings
  FOR ALL USING (public.is_admin());

CREATE POLICY "Public read homepage sections" ON public.homepage_sections
  FOR SELECT USING (TRUE);

CREATE POLICY "Admin manage homepage sections" ON public.homepage_sections
  FOR ALL USING (public.is_admin());

-- CONTACT ENQUIRIES
CREATE POLICY "Admin manage contact enquiries" ON public.contact_enquiries
  FOR ALL USING (public.is_admin());

-- ADMIN AUDIT LOGS
CREATE POLICY "Admin read audit logs" ON public.admin_audit_logs
  FOR SELECT USING (public.is_admin());

-- WISHLISTS
CREATE POLICY "Users manage own wishlist" ON public.wishlists
  FOR ALL USING (auth.uid() = user_id);

-- STORAGE BUCKETS
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('site-media', 'site-media', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('prescriptions', 'prescriptions', FALSE, 5242880, ARRAY['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'])
ON CONFLICT (id) DO NOTHING;

-- Storage Policies: product-images & site-media (public read, admin write)
CREATE POLICY "Public read product images bucket" ON storage.objects
  FOR SELECT USING (bucket_id IN ('product-images', 'site-media'));

CREATE POLICY "Admin upload product and site media" ON storage.objects
  FOR INSERT WITH CHECK (bucket_id IN ('product-images', 'site-media') AND public.is_admin());

CREATE POLICY "Admin delete product and site media" ON storage.objects
  FOR DELETE USING (bucket_id IN ('product-images', 'site-media') AND public.is_admin());

-- Storage Policies: prescriptions (strictly private; owner folder or admin via signed URLs)
CREATE POLICY "Owner or admin read private prescriptions" ON storage.objects
  FOR SELECT USING (
    bucket_id = 'prescriptions'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );

CREATE POLICY "Owner upload private prescription" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'prescriptions'
    AND auth.uid()::text = (storage.foldername(name))[1]
  );

CREATE POLICY "Owner or admin delete private prescription" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'prescriptions'
    AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
  );
