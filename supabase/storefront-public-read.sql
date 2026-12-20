DO $$
BEGIN
  IF NOT COALESCE(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.profiles'::regclass),
    FALSE
  ) OR NOT COALESCE(
    (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.products'::regclass),
    FALSE
  ) THEN
    RAISE EXCEPTION
      'Enable and review row-level security on public.profiles and public.products before applying storefront access.';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'profiles'
      AND policyname = 'Public can view profiles'
      AND cmd = 'SELECT'
      AND roles && ARRAY['public']::name[]
  ) OR NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'products'
      AND policyname = 'Public can view products'
      AND cmd = 'SELECT'
      AND roles && ARRAY['public']::name[]
  ) THEN
    RAISE EXCEPTION
      'Expected named public SELECT policies were not found on profiles and products. Review the current policies before applying storefront access.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN ('profiles', 'products')
      AND cmd IN ('SELECT', 'ALL')
      AND roles && ARRAY['anon', 'public']::name[]
      AND NOT (
        (tablename = 'profiles' AND policyname = 'Public can view profiles')
        OR (tablename = 'products' AND policyname = 'Public can view products')
      )
  ) THEN
    RAISE EXCEPTION
      'An unexpected anonymous or public SELECT policy exists on profiles or products. Review it before applying storefront access.';
  END IF;

  EXECUTE
    'GRANT SELECT (slug, user_id, business_name, category, phone, logo_url) ON TABLE public.profiles TO anon';
  EXECUTE
    'GRANT SELECT (id, user_id, name, price, stock, description, image_url, hidden, created_at) ON TABLE public.products TO anon';

  EXECUTE $policy$
    ALTER POLICY "Public can view profiles"
      ON public.profiles
      USING (slug IS NOT NULL AND btrim(slug) <> '')
  $policy$;

  EXECUTE $policy$
    ALTER POLICY "Public can view products"
      ON public.products
      USING (
        hidden IS FALSE
        AND EXISTS (
          SELECT 1
          FROM public.profiles AS vendor
          WHERE vendor.user_id = products.user_id
            AND vendor.slug IS NOT NULL
            AND btrim(vendor.slug) <> ''
        )
      )
  $policy$;
END
$$;
