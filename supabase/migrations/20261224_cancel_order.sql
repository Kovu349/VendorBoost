-- Cancel an order and put its items back in stock.
--
-- The vendor can only cancel their own order, and only while it is
-- Pending or Confirmed. The status check makes it safe to tap twice.
--
-- Apply this in the Supabase SQL editor:
--   https://supabase.com/dashboard/project/_/sql

CREATE OR REPLACE FUNCTION public.cancel_order(p_order_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'You must be signed in.' USING ERRCODE = '42501';
  END IF;

  -- Lock the order row so two taps (or two devices) can't restore stock twice.
  SELECT status INTO v_status
  FROM public.orders
  WHERE id = p_order_id AND user_id = auth.uid()
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.' USING ERRCODE = 'P0002';
  END IF;

  IF v_status NOT IN ('Pending', 'Confirmed') THEN
    RAISE EXCEPTION 'Only pending or confirmed orders can be cancelled.'
      USING ERRCODE = 'P0001';
  END IF;

  -- Give every ordered item back to the vendor's stock.
  UPDATE public.products AS product
  SET stock = product.stock + item.quantity
  FROM public.order_items AS item
  WHERE item.order_id = p_order_id
    AND item.product_id = product.id
    AND product.user_id = auth.uid();

  UPDATE public.orders
  SET status = 'Cancelled'
  WHERE id = p_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.cancel_order(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.cancel_order(uuid) TO authenticated;
