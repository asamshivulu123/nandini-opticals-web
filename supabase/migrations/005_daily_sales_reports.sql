-- Nandini Opticals - Daily Sales Reports & Atomic Stock Management Migration

-- 1. Atomic stock adjustment helpers (safe against concurrent orders)
CREATE OR REPLACE FUNCTION public.adjust_product_stock(
  p_product_id UUID,
  p_delta INTEGER
)
RETURNS INTEGER AS $$
DECLARE
  v_new_stock INTEGER;
BEGIN
  UPDATE public.products
  SET stock_quantity = GREATEST(0, stock_quantity + p_delta)
  WHERE id = p_product_id
  RETURNING stock_quantity INTO v_new_stock;

  RETURN COALESCE(v_new_stock, 0);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 2. Saved Daily Sales Reports table
CREATE TABLE IF NOT EXISTS public.daily_sales_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  report_date DATE NOT NULL UNIQUE,
  total_orders INTEGER NOT NULL DEFAULT 0,
  pending_orders INTEGER NOT NULL DEFAULT 0,
  dispatched_orders INTEGER NOT NULL DEFAULT 0,
  cancelled_orders INTEGER NOT NULL DEFAULT 0,
  total_pieces_sold INTEGER NOT NULL DEFAULT 0,
  gross_frame_sales NUMERIC(10, 2) NOT NULL DEFAULT 0,
  lens_sales NUMERIC(10, 2) NOT NULL DEFAULT 0,
  coating_sales NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_total NUMERIC(10, 2) NOT NULL DEFAULT 0,
  net_sales NUMERIC(10, 2) NOT NULL DEFAULT 0,
  payment_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  delivery_breakdown JSONB NOT NULL DEFAULT '{}'::jsonb,
  product_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  lens_breakdown JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  saved_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_daily_sales_reports_date
  ON public.daily_sales_reports (report_date DESC);

DROP TRIGGER IF EXISTS trg_daily_sales_reports_updated_at ON public.daily_sales_reports;
CREATE TRIGGER trg_daily_sales_reports_updated_at
  BEFORE UPDATE ON public.daily_sales_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.daily_sales_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin manage daily sales reports" ON public.daily_sales_reports;
CREATE POLICY "Admin manage daily sales reports" ON public.daily_sales_reports
  FOR ALL USING (public.is_admin());
