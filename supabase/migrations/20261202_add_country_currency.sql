-- ============================================================
-- Migration: Multi-currency + country support for vendors
-- ============================================================
-- 1. Creates public.currencies and seeds NGN, USD, GBP, EUR
-- 2. Adds country_code + currency_code to public.profiles (NOT NULL, defaults NG/NGN)
-- 3. Adds currency_code to public.orders (NOT NULL after backfill)
-- 4. Backfills existing profiles (NG / NGN) only where NULL
-- 5. Backfills existing orders (NGN) only where NULL, then NOT NULL
-- 6. BEFORE INSERT trigger: new orders get currency from vendor's profile
--    - Vendor profile missing → reject order
--    - Vendor profile exists, currency NULL → NGN fallback
--    - Vendor profile exists, currency set → use that currency
-- 7. BEFORE UPDATE trigger: historical order currency is immutable
-- 8. RLS + grants on currencies only
--
-- Safety:
--   - Existing profiles: backfilled only where NULL, then NOT NULL enforced
--   - Existing orders: backfilled to NGN only where NULL, then NOT NULL enforced
--   - No existing data overwritten beyond filling NULLs
--   - No changes to RLS policies on profiles, products, or orders
--   - place_storefront_order is NOT modified
--   - Country and currency are independent settings
-- ============================================================

-- 1. Currencies table
CREATE TABLE IF NOT EXISTS public.currencies (
  code text PRIMARY KEY,
  name text NOT NULL,
  symbol text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Seed all four supported currencies
INSERT INTO public.currencies (code, name, symbol, is_active) VALUES
  ('NGN', 'Nigerian Naira', '₦', true),
  ('USD', 'US Dollar', '$', true),
  ('GBP', 'British Pound', '£', true),
  ('EUR', 'Euro', '€', true)
ON CONFLICT (code) DO NOTHING;

-- 3. Add country_code and currency_code to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS country_code text
DEFAULT 'NG'
CHECK (country_code IN ('NG', 'US', 'GB', 'IT'));

ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS currency_code text
DEFAULT 'NGN'
REFERENCES public.currencies(code);

-- 4. Backfill existing profiles: only rows where at least one column is NULL
--    Existing profiles get NG/NGN; profiles already set are untouched.
UPDATE public.profiles
SET country_code = COALESCE(country_code, 'NG'),
    currency_code = COALESCE(currency_code, 'NGN')
WHERE country_code IS NULL OR currency_code IS NULL;

-- 5. Enforce NOT NULL on profiles (safe because step 4 filled all NULLs)
ALTER TABLE public.profiles
ALTER COLUMN country_code SET NOT NULL,
ALTER COLUMN currency_code SET NOT NULL;

-- 6. Add currency_code to orders
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS currency_code text
REFERENCES public.currencies(code);

-- 7. Backfill existing orders: all existing orders are NGN (Nigeria-only previously)
--    Updates only rows where currency_code is NULL.
UPDATE public.orders
SET currency_code = 'NGN'
WHERE currency_code IS NULL;

-- 8. Enforce NOT NULL on orders.currency_code
--    Safe because step 7 filled all NULLs, and the insert trigger guarantees
--    every future order receives a currency.
ALTER TABLE public.orders
ALTER COLUMN currency_code SET NOT NULL;

-- 9. Trigger function: new orders obtain currency from the vendor's profile
--    orders.user_id = the vendor (store owner), NOT the customer.
--    Single SELECT with FOUND check:
--    - Vendor profile missing (NOT FOUND) → reject the order
--    - Vendor profile exists with NULL currency → NGN fallback
--    - Vendor profile exists with currency set → use that currency
--    Client-submitted currency values are ignored.
CREATE OR REPLACE FUNCTION public.set_order_currency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_currency text;
BEGIN
  -- Single lookup of the vendor's currency; FOUND indicates whether the profile exists
  SELECT p.currency_code INTO v_currency
  FROM public.profiles p
  WHERE p.user_id = NEW.user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Vendor profile not found for this order.'
      USING ERRCODE = '22023';
  END IF;

  IF v_currency IS NULL THEN
    NEW.currency_code := 'NGN';
  ELSE
    NEW.currency_code := v_currency;
  END IF;

  RETURN NEW;
END;
$function$;

-- 10. Trigger function: protect historical order currency from changes
--     Fires only when currency_code would actually change (WHEN clause).
--     Rejects any attempt to mutate an existing order's currency.
CREATE OR REPLACE FUNCTION public.protect_order_currency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF OLD.currency_code IS DISTINCT FROM NEW.currency_code THEN
    RAISE EXCEPTION 'Order currency is immutable.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

-- 11. Attach triggers to orders
DROP TRIGGER IF EXISTS set_order_currency_trigger ON public.orders;
CREATE TRIGGER set_order_currency_trigger
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.set_order_currency();

DROP TRIGGER IF EXISTS protect_order_currency_trigger ON public.orders;
CREATE TRIGGER protect_order_currency_trigger
BEFORE UPDATE ON public.orders
FOR EACH ROW
WHEN (OLD.currency_code IS DISTINCT FROM NEW.currency_code)
EXECUTE FUNCTION public.protect_order_currency();

-- 12. RLS on currencies table only — public read access to active currencies
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view active currencies" ON public.currencies;
CREATE POLICY "Public can view active currencies"
ON public.currencies
FOR SELECT
TO public
USING (is_active = true);

-- 13. Grants on currencies
GRANT SELECT ON public.currencies TO anon, authenticated;
