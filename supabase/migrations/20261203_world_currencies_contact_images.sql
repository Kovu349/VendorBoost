-- ============================================================
-- Migration: World currencies, contact preference, multi-images
-- ============================================================
-- 1. Seeds all currencies used across WORLD_COUNTRIES into public.currencies
-- 2. Removes any legacy country_code CHECK constraint if still present
-- 3. Adds profiles.contact_preference ('whatsapp' | 'sms' | 'call')
-- 4. Adds products.image_urls (text[]) and backfills from image_url
-- 5. Grants anon SELECT on the new storefront columns (if anon has access)
-- ============================================================

-- 1. Seed all currencies for listed countries
INSERT INTO public.currencies (code, name, symbol, is_active) VALUES
  ('NGN', 'Nigerian Naira', '₦', true),
  ('USD', 'US Dollar', '$', true),
  ('GBP', 'British Pound', '£', true),
  ('EUR', 'Euro', '€', true),
  ('AED', 'UAE Dirham', 'د.إ', true),
  ('AFN', 'Afghan Afghani', '؋', true),
  ('AMD', 'Armenian Dram', '֏', true),
  ('ARS', 'Argentine Peso', 'ARS', true),
  ('AUD', 'Australian Dollar', 'A$', true),
  ('AZN', 'Azerbaijani Manat', '₼', true),
  ('BBD', 'Barbadian Dollar', 'Bds$', true),
  ('BDT', 'Bangladeshi Taka', '৳', true),
  ('BHD', 'Bahraini Dinar', '.د.ب', true),
  ('BND', 'Brunei Dollar', 'B$', true),
  ('BOB', 'Bolivian Boliviano', 'Bs.', true),
  ('BRL', 'Brazilian Real', 'R$', true),
  ('BSD', 'Bahamian Dollar', 'B$', true),
  ('BTN', 'Bhutanese Ngultrum', 'Nu.', true),
  ('BWP', 'Botswana Pula', 'P', true),
  ('CAD', 'Canadian Dollar', 'CA$', true),
  ('CHF', 'Swiss Franc', 'CHF', true),
  ('CLP', 'Chilean Peso', 'CLP$', true),
  ('CNY', 'Chinese Yuan', '¥', true),
  ('COP', 'Colombian Peso', 'COL$', true),
  ('CUP', 'Cuban Peso', 'CUP', true),
  ('CVE', 'Cape Verdean Escudo', 'CVE', true),
  ('CZK', 'Czech Koruna', 'Kč', true),
  ('DJF', 'Djiboutian Franc', 'Fdj', true),
  ('DKK', 'Danish Krone', 'kr', true),
  ('DOP', 'Dominican Peso', 'RD$', true),
  ('DZD', 'Algerian Dinar', 'دج', true),
  ('EGP', 'Egyptian Pound', 'E£', true),
  ('ERN', 'Eritrean Nakfa', 'Nfk', true),
  ('ETB', 'Ethiopian Birr', 'Br', true),
  ('FJD', 'Fijian Dollar', 'FJ$', true),
  ('GEL', 'Georgian Lari', '₾', true),
  ('GHS', 'Ghanaian Cedi', '₵', true),
  ('GYD', 'Guyanese Dollar', 'GY$', true),
  ('HKD', 'Hong Kong Dollar', 'HK$', true),
  ('HTG', 'Haitian Gourde', 'G', true),
  ('IDR', 'Indonesian Rupiah', 'Rp', true),
  ('ILS', 'Israeli New Shekel', '₪', true),
  ('INR', 'Indian Rupee', '₹', true),
  ('IQD', 'Iraqi Dinar', 'ع.د', true),
  ('IRR', 'Iranian Rial', '﷼', true),
  ('ISK', 'Icelandic Króna', 'kr', true),
  ('JMD', 'Jamaican Dollar', 'J$', true),
  ('JOD', 'Jordanian Dinar', 'JD', true),
  ('JPY', 'Japanese Yen', '¥', true),
  ('KES', 'Kenyan Shilling', 'KSh', true),
  ('KGS', 'Kyrgyzstani Som', 'с', true),
  ('KHR', 'Cambodian Riel', '៛', true),
  ('KRW', 'South Korean Won', '₩', true),
  ('KWD', 'Kuwaiti Dinar', 'KD', true),
  ('KZT', 'Kazakhstani Tenge', '₸', true),
  ('LAK', 'Lao Kip', '₭', true),
  ('LBP', 'Lebanese Pound', 'L£', true),
  ('LKR', 'Sri Lankan Rupee', 'Rs', true),
  ('LRD', 'Liberian Dollar', 'L$', true),
  ('LYD', 'Libyan Dinar', 'LD', true),
  ('MAD', 'Moroccan Dirham', 'MAD', true),
  ('MGA', 'Malagasy Ariary', 'Ar', true),
  ('MMK', 'Myanmar Kyat', 'K', true),
  ('MNT', 'Mongolian Tögrög', '₮', true),
  ('MRU', 'Mauritanian Ouguiya', 'UM', true),
  ('MUR', 'Mauritian Rupee', '₨', true),
  ('MVR', 'Maldivian Rufiyaa', 'Rf', true),
  ('MWK', 'Malawian Kwacha', 'MK', true),
  ('MXN', 'Mexican Peso', 'MX$', true),
  ('MYR', 'Malaysian Ringgit', 'RM', true),
  ('MZN', 'Mozambican Metical', 'MT', true),
  ('NAD', 'Namibian Dollar', 'N$', true),
  ('NOK', 'Norwegian Krone', 'kr', true),
  ('NPR', 'Nepalese Rupee', '₨', true),
  ('NZD', 'New Zealand Dollar', 'NZ$', true),
  ('OMR', 'Omani Rial', 'OMR', true),
  ('PEN', 'Peruvian Sol', 'S/', true),
  ('PGK', 'Papua New Guinean Kina', 'K', true),
  ('PHP', 'Philippine Peso', '₱', true),
  ('PKR', 'Pakistani Rupee', '₨', true),
  ('PLN', 'Polish Złoty', 'zł', true),
  ('PYG', 'Paraguayan Guaraní', '₲', true),
  ('QAR', 'Qatari Riyal', 'QR', true),
  ('RUB', 'Russian Ruble', '₽', true),
  ('RWF', 'Rwandan Franc', 'FRw', true),
  ('SAR', 'Saudi Riyal', 'SAR', true),
  ('SBD', 'Solomon Islands Dollar', 'SI$', true),
  ('SCR', 'Seychellois Rupee', '₨', true),
  ('SDG', 'Sudanese Pound', 'SDG', true),
  ('SEK', 'Swedish Krona', 'kr', true),
  ('SGD', 'Singapore Dollar', 'S$', true),
  ('SLL', 'Sierra Leonean Leone', 'Le', true),
  ('SOS', 'Somali Shilling', 'Sh', true),
  ('SRD', 'Surinamese Dollar', 'SR$', true),
  ('SSP', 'South Sudanese Pound', 'SSP', true),
  ('SYP', 'Syrian Pound', 'S£', true),
  ('THB', 'Thai Baht', '฿', true),
  ('TJS', 'Tajikistani Somoni', 'SM', true),
  ('TMT', 'Turkmenistani Manat', 'm', true),
  ('TND', 'Tunisian Dinar', 'DT', true),
  ('TOP', 'Tongan Paʻanga', 'T$', true),
  ('TRY', 'Turkish Lira', '₺', true),
  ('TTD', 'Trinidad & Tobago Dollar', 'TT$', true),
  ('TWD', 'New Taiwan Dollar', 'NT$', true),
  ('TZS', 'Tanzanian Shilling', 'TSh', true),
  ('UAH', 'Ukrainian Hryvnia', '₴', true),
  ('UGX', 'Ugandan Shilling', 'USh', true),
  ('UYU', 'Uruguayan Peso', '$U', true),
  ('UZS', 'Uzbekistani Som', 'so''m', true),
  ('VES', 'Venezuelan Bolívar', 'Bs.', true),
  ('VND', 'Vietnamese Đồng', '₫', true),
  ('VUV', 'Vanuatu Vatu', 'VT', true),
  ('WST', 'Samoan Tālā', 'WS$', true),
  ('XAF', 'Central African CFA Franc', 'FCFA', true),
  ('XOF', 'West African CFA Franc', 'CFA', true),
  ('XPF', 'CFP Franc', '₣', true),
  ('YER', 'Yemeni Rial', '﷼', true),
  ('ZAR', 'South African Rand', 'R', true),
  ('ZMW', 'Zambian Kwacha', 'ZK', true),
  ('ZWL', 'Zimbabwean Dollar', 'Z$', true)
ON CONFLICT (code) DO NOTHING;

-- 2. Ensure any world country code is accepted
ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_country_code_check;

-- 3. Add preferred contact method to profiles
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS contact_preference text
NOT NULL DEFAULT 'whatsapp'
CHECK (contact_preference IN ('whatsapp', 'sms', 'call'));

-- 4. Add multiple product images array (image_url remains the cover image)
ALTER TABLE public.products
ADD COLUMN IF NOT EXISTS image_urls text[]
NOT NULL DEFAULT '{}';

UPDATE public.products
SET image_urls = ARRAY[image_url]
WHERE image_url IS NOT NULL
  AND array_length(image_urls, 1) IS NULL;

-- 5. Allow the public storefront (anon) to read the new storefront fields
GRANT SELECT (currency_code, contact_preference) ON TABLE public.profiles TO anon;
GRANT SELECT (image_urls) ON TABLE public.products TO anon;
