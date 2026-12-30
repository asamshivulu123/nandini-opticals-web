-- Nandini Opticals - Razorpay Payment Integration & Order Fulfillment Migration
-- Adds payment tracking, dispatch timestamps, and Realtime publication on order_enquiries.

ALTER TABLE public.order_enquiries
  ADD COLUMN IF NOT EXISTS payment_provider TEXT NOT NULL DEFAULT 'razorpay',
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_signature TEXT,
  ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS amount_paise INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS tracking_details TEXT NOT NULL DEFAULT '';

-- Update payment_status check constraint safely
ALTER TABLE public.order_enquiries
  DROP CONSTRAINT IF EXISTS order_enquiries_payment_status_check;

ALTER TABLE public.order_enquiries
  ADD CONSTRAINT order_enquiries_payment_status_check
  CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded'));

-- Update fulfillment status check constraint safely to support awaiting_payment, pending, dispatched
ALTER TABLE public.order_enquiries
  DROP CONSTRAINT IF EXISTS order_enquiries_status_check;

ALTER TABLE public.order_enquiries
  ADD CONSTRAINT order_enquiries_status_check
  CHECK (status IN ('awaiting_payment', 'new', 'contacted', 'pending', 'confirmed', 'dispatched', 'cancelled'));

CREATE INDEX IF NOT EXISTS idx_order_enquiries_payment_paid
  ON public.order_enquiries (payment_status, paid_at DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_order_enquiries_dispatched
  ON public.order_enquiries (status, dispatched_at DESC);

-- Enable Supabase Realtime on order_enquiries and order_enquiry_items for live Admin updates
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_enquiries'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_enquiries;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'order_enquiry_items'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.order_enquiry_items;
  END IF;
END $$;
