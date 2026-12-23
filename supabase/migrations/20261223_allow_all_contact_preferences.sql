-- Allow every contact method the app offers.
--
-- Before this, profiles.contact_preference only accepted
-- 'whatsapp', 'sms' and 'call', so saving Messenger, Telegram, X or Email
-- failed with a check-constraint error.
--
-- Apply this in the Supabase SQL editor:
--   https://supabase.com/dashboard/project/_/sql

ALTER TABLE public.profiles
DROP CONSTRAINT IF EXISTS profiles_contact_preference_check;

ALTER TABLE public.profiles
ADD CONSTRAINT profiles_contact_preference_check
CHECK (
  contact_preference IN (
    'whatsapp', 'sms', 'call', 'messenger', 'telegram', 'twitter', 'email'
  )
);
