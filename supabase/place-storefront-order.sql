CREATE OR REPLACE FUNCTION public.place_storefront_order(
  p_order_id uuid,
  p_vendor_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_notes text,
  p_items jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_total numeric := 0;
  v_item_count integer := 0;
  v_item record;
BEGIN
  IF p_order_id IS NULL
    OR p_vendor_id IS NULL
    OR NULLIF(btrim(COALESCE(p_customer_name, '')), '') IS NULL
    OR NULLIF(btrim(COALESCE(p_customer_phone, '')), '') IS NULL
  THEN
    RAISE EXCEPTION 'Order details are incomplete.'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'The order must contain at least one product.'
      USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'The order must contain at least one product.'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM jsonb_to_recordset(p_items) AS requested(product_id uuid, quantity integer)
    WHERE requested.product_id IS NULL OR requested.quantity IS NULL OR requested.quantity < 1
  ) THEN
    RAISE EXCEPTION 'Order quantities must be positive.'
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT requested.product_id
    FROM jsonb_to_recordset(p_items) AS requested(product_id uuid, quantity integer)
    GROUP BY requested.product_id
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'A product can only appear once in an order.'
      USING ERRCODE = '22023';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS vendor
    WHERE vendor.user_id = p_vendor_id
      AND vendor.slug IS NOT NULL
      AND btrim(vendor.slug) <> ''
  ) THEN
    RAISE EXCEPTION 'This store is not available.'
      USING ERRCODE = '22023';
  END IF;

  FOR v_item IN
    SELECT product.id, product.price, product.stock, requested.quantity
    FROM jsonb_to_recordset(p_items) AS requested(product_id uuid, quantity integer)
    JOIN public.products AS product
      ON product.id = requested.product_id
      AND product.user_id = p_vendor_id
      AND product.hidden IS FALSE
    ORDER BY product.id
    FOR UPDATE OF product
  LOOP
    v_item_count := v_item_count + 1;

    IF v_item.stock IS NULL OR v_item.stock < v_item.quantity THEN
      RAISE EXCEPTION 'One or more products are no longer in stock.'
        USING ERRCODE = 'P0001';
    END IF;

    v_total := v_total + v_item.price * v_item.quantity;
  END LOOP;

  IF v_item_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'One or more products are unavailable in this store.'
      USING ERRCODE = 'P0001';
  END IF;

  INSERT INTO public.orders (
    id,
    user_id,
    customer_name,
    customer_phone,
    notes,
    total,
    status
  )
  VALUES (
    p_order_id,
    p_vendor_id,
    btrim(p_customer_name),
    btrim(p_customer_phone),
    COALESCE(btrim(p_notes), ''),
    v_total,
    'Pending'
  );

  INSERT INTO public.order_items (order_id, product_id, quantity, price_at_sale)
  SELECT p_order_id, requested.product_id, requested.quantity, product.price
  FROM jsonb_to_recordset(p_items) AS requested(product_id uuid, quantity integer)
  JOIN public.products AS product
    ON product.id = requested.product_id
    AND product.user_id = p_vendor_id;

  UPDATE public.products AS product
  SET stock = product.stock - requested.quantity
  FROM jsonb_to_recordset(p_items) AS requested(product_id uuid, quantity integer)
  WHERE product.id = requested.product_id
    AND product.user_id = p_vendor_id;

  RETURN p_order_id;
END;
$function$;

REVOKE ALL
ON FUNCTION public.place_storefront_order(uuid, uuid, text, text, text, jsonb)
FROM PUBLIC;

GRANT EXECUTE
ON FUNCTION public.place_storefront_order(uuid, uuid, text, text, text, jsonb)
TO anon, authenticated;

DO $publication$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication
    WHERE pubname = 'supabase_realtime'
  ) THEN
    RAISE EXCEPTION 'The supabase_realtime publication does not exist.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'orders'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.orders';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'products'
  ) THEN
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.products';
  END IF;
END;
$publication$;
