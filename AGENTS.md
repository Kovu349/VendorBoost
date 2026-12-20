# VendorBoost — Project Guide for AI Agents

> Verified directly from the repository on 2026-12-16 (deployment host confirmed
> separately by the project owner). This file describes what exists in the code
> today. It deliberately separates **implemented** features from **planned**
> ones. `PROJECT_RULES.md` holds the product vision; where the two disagree,
> this file is the verified source of truth.

## 1. What VendorBoost is

VendorBoost is a mobile-first commerce app for small vendors, built with
React Native + Expo Router + TypeScript + Supabase. A vendor manages their
business from their phone; customers browse a public storefront link and place
orders **without creating an account**.

Target users: everyday small vendors (the product was designed Nigeria-first and
now supports many countries and currencies).

Two experiences in one codebase:

1. **Vendor app** (authenticated): onboarding, products, storefront sharing,
   orders, profile/settings.
2. **Customer storefront** (public, no login): `/store/[slug]` with browsing,
   cart and checkout.

There is **no admin dashboard**, no customer account system, and no payment
processing. The customer never authenticates; the vendor is the only
authenticated user.

## 2. Verified technology stack

Read the exact versions from `package.json` before using any API that changes
between releases. Current state:

- **Expo SDK 58** (`expo ^58.0.0`), Expo Router `^58.0.33`
- **React Native 0.88.1**, **React 19.3.0**
- **TypeScript ~6.0.3**, `strict: true`, path alias `@/*` → project root
- **Supabase** (`@supabase/supabase-js ^2.108.2`): Postgres, Auth, Storage,
  Realtime, Edge Functions (Deno)
- **react-hook-form** for product forms
- **AsyncStorage** for session persistence on native
- **expo-image-picker**, **expo-image-manipulator**, **expo-file-system** for
  photo selection/cropping/upload
- **expo-clipboard**, **expo-localization**, **react-native-gesture-handler**,
  **react-native-reanimated** (used by the photo editor)
- Web support through **react-native-web**; `app.json` sets `web.output: "single"`
  (a single-page app)
- Package manager: **npm** (`package-lock.json` is present)

**Important:** older instructions claimed Expo SDK 54. The installed project is
SDK 58. Always fetch the docs for the installed SDK:
`https://docs.expo.dev/versions/v58.0.0/` (or `llms.txt` for the index) before
writing Expo/EAS/React Native code. Never answer from memory.

Enabled Expo experiments (`app.json`): `typedRoutes` and `reactCompiler`.
EAS project id is configured in `app.json`; `eas.json` defines development,
preview and production profiles.

## 3. Repository layout

```
app/                      Expo Router screens (file-based routing)
  _layout.tsx             Root Stack + AuthProvider + route guard
  index.tsx               Splash / web landing
  (auth)/                 Welcome, login, signup
  (tabs)/                 Home, Products, Orders, Profile
  store/                  Public storefront ([slug]) and its stack layout
  add-product.tsx         Create product
  edit-product/[id].tsx   Edit product
  product-details/[id].tsx View / share / delete product
  business-setup.tsx       Vendor onboarding step 2
  store-live.tsx           Onboarding step 3 (share the new store)
  edit-business-profile.tsx
  change-password.tsx
components/ui/            Reusable UI (Button, Chip, TextField, StatusBadge,
                          StepBar, SettingsRow, ProductsCard, ImageCarousel,
                          PhotoEditor)
lib/                      Supabase client, auth context, route guard, theme,
                          config, countries/currencies, WhatsApp helpers,
                          error messages
supabase/                 SQL applied to the Supabase project + edge function
  migrations/             Column/table additions (country/currency, contact
                          preference, product image array)
  place-storefront-order.sql
  storefront-public-read.sql
  functions/delete-account/
assets/images/            App icons, splash, brand mark
public/_redirects         SPA fallback for static hosting
scripts/reset-project.js  Expo starter helper (not app code)
dist/                     Gitignored stale web export (do not treat as source)
_tmp_stale_mc54/          Tracked stale Metro cache (do not treat as source)
```

Config files: `app.json`, `eas.json`, `tsconfig.json`, `metro.config.js`,
`eslint.config.js`, `vercel.json`, `package.json`.

`metro.config.js` blocks `react-native-screens/android` sources because the
project lives in OneDrive and Metro misreads them as symlinks. Keep that in mind
before removing it.

## 4. Application architecture

- **Routing:** Expo Router file-based tree. Root `_layout.tsx` renders a
  `Stack` (headers hidden) wrapped in `AuthProvider`, and calls
  `useProtectedRoute()`.
- **Route guard** (`lib/useProtectedRoute.ts`): `(auth)` and `store` are public;
  the splash (`index`, no group) is exempt; logged-out users are redirected to
  `/(auth)`; logged-in users are redirected away from `(auth)` to `/(tabs)`.
  This guard is **UX only** — Supabase Row Level Security is the real security
  boundary.
- **Splash/entry** (`app/index.tsx`): waits for auth + logo, then routes to
  `/(tabs)` or `/(auth)` after a short delay. On **web** it renders a
  customer-facing landing card and does not navigate.
- **No data/service layer:** screens call the Supabase client directly
  (`supabase.from(...)`, `.rpc(...)`, `.storage...`, `.channel(...)`). `lib/`
  contains helpers only. This is intentional (simple, explicit code), so follow
  the existing pattern instead of introducing a repository pattern.
- **State:** local `useState` / `useEffect` / `useFocusEffect`; the only global
  state is `AuthContext` (`lib/AuthProvider.tsx`). Do not add Redux/Zustand/etc.
  without a strong reason.
- **Styling:** React Native `StyleSheet`, shared values in `lib/theme.ts`
  (`colors`, `spacing`, `radius`). Some screens still hardcode colors such as
  `"forestgreen"` or `"#F8FAF8"`; prefer the theme constants for new code.
- **Backend:** Supabase only. No custom API server. Postgres + RLS, Storage,
  Realtime, one RPC and one Edge Function.

## 5. Implemented features and workflows

### Vendor onboarding
Signup (email/password) → `business-setup` (store name, category, phone +
country dial code, country, currency, contact preference, optional logo) →
`store-live` (share link on WhatsApp, add first product). A `profiles` row is
inserted with a generated slug (`name-1234`).

### Products
Create/edit/delete, multiple images (first image is the cover), hide from the
storefront without deleting (`hidden` column), stock-aware badges, search in the
products tab, share, and a photo editor with crop/zoom/rotate.

### Storefront (public)
`/store/[slug]` reads the vendor profile and non-hidden products. Customers add
to cart, change quantities (clamped to stock), and check out with name, phone
and optional notes. Order placement goes through the
`place_storefront_order` RPC, which:
- validates the vendor has a slug and the products belong to that vendor,
- rejects hidden/unavailable products and invalid quantities,
- locks product rows `FOR UPDATE`,
- computes the total server-side from database prices,
- inserts the order (`Pending`) and `order_items` with `price_at_sale`,
- decrements product stock.
The client never decides the total or the stock. Keep it that way.

### Orders (vendor)
Orders tab groups by status: **Pending → Confirmed → Done → Archived**.
Vendors confirm, mark done, archive, and contact the customer using their
preferred contact method. Realtime subscriptions refresh the list. Stock is
**not** restored when an order is archived (no cancel/reject flow exists).

### Profile and account
Business profile edit (name, phone, category, country, currency, contact
preference, logo), change password, log out, and delete account via the
`delete-account` Edge Function (the service-role key stays server-side).

### Sharing
Store link is `${STORE_BASE_URL}/store/${slug}` (`lib/config.ts` points at
`https://vendorboost-storefront.pages.dev`). The QR code is generated at render
time by the third-party `api.qrserver.com`. Share sheet supports WhatsApp,
Facebook, Instagram (copy link), Messenger, Telegram, X and SMS.

## 6. Data model (verified from SQL and queries)

Base table definitions are **not** checked into this repository; the schema
below is reconstructed from migrations, SQL files and client queries. RLS
policies for the core tables are also **not** in the repo (they are managed in
the Supabase dashboard) — never assume their contents.

- **profiles** (one per auth user): `user_id` (FK to `auth.users`),
  `business_name`, `phone`, `category`, `logo_url`, `slug`, `country_code`,
  `currency_code` (FK `currencies.code`), `contact_preference`. Queried with
  `.eq("user_id", ...)`.
- **products**: `id`, `user_id` (vendor), `name`, `price`, `stock`,
  `description`, `image_url` (cover), `image_urls text[]`, `hidden`,
  `created_at`.
- **orders**: `id`, `user_id` (**the vendor**, not the customer),
  `customer_name`, `customer_phone`, `notes`, `total`, `status`,
  `currency_code`, `created_at`.
- **order_items**: `order_id`, `product_id`, `quantity`, `price_at_sale`.
- **currencies**: `code` PK, `name`, `symbol`, `is_active`, `created_at`.

Relationships: auth user 1–1 profile; profile 1–N products; profile 1–N orders;
order 1–N order_items; order_items reference products and orders; profiles and
orders reference currencies.

Database behavior added by migrations:
- `orders.currency_code` is filled by a BEFORE INSERT trigger from the vendor's
  profile and made immutable by a BEFORE UPDATE trigger.
- Country and currency are independent settings.
- The country CHECK on profiles was dropped to accept world countries.
- `contact_preference` CHECK currently allows only
  `whatsapp | sms | call` (see known issues).

Storage: one public `product-images` bucket holds both product photos and
business logos, referenced by public URLs. Object paths are flat
(`<timestamp>-<index>.jpg`, `logo-<timestamp>.jpg`) with no per-user folder.

## 7. Auth, permissions and security

- **Auth:** Supabase email/password. Vendor only; customers are anonymous.
  Sessions persist in AsyncStorage on native (not SecureStore).
- **Public (anon) access:** limited SELECT on storefront columns of `profiles`
  and `products`, plus EXECUTE on `place_storefront_order`. `storefront-public-read.sql`
  fails closed if the expected RLS policies/grants are not as expected.
- **Secrets:** `.env` contains only `EXPO_PUBLIC_SUPABASE_URL` and
  `EXPO_PUBLIC_SUPABASE_KEY` (the anon key is public by design and ships in every
  client bundle). Never put the service-role key in the app. The Edge Function
  reads `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` from the
  server environment. `.env` is gitignored; do not commit secrets.
- **RPC hardening:** `place_storefront_order` is `SECURITY DEFINER` with
  `SET search_path = ''`, schema-qualified names, input validation, ownership
  checks and row locks. Preserve this pattern when changing it.
- **RLS is the real boundary.** The route guard can be bypassed by a modified
  client. Any new table needs RLS and owner-scoped policies.
- **Storage policies are not in the repo.** Verify them in the dashboard before
  relying on per-user isolation.
- Do not expose new columns to `anon` without reviewing whether they are PII.

## 8. Development conventions

- Keep code simple and readable; this developer is still learning engineering.
  Explain unfamiliar concepts, prefer beginner-friendly implementations, avoid
  overengineering and unnecessary abstractions (see `copilot-instructions.md`).
- Follow the existing structure: screens in `app/`, reusable UI in
  `components/ui/`, helpers in `lib/`, SQL in `supabase/`.
- Reuse `components/ui/*` and `lib/theme.ts`; centralize country/currency data in
  `lib/countries.ts`.
- Use TypeScript properly (no lazy `any`); `tsconfig` is strict.
- Keep business logic out of the client where the server must own it (totals,
  stock, currency).
- Comments in this codebase are intentionally explanatory and educational.
- npm scripts: `npm start`, `npm run android|ios|web`, `npm run lint`.
  Typecheck with `npx tsc --noEmit`. There is **no test script**.

Before declaring work done, run:
```
npx tsc --noEmit
npx expo lint
```
At the time of writing, typecheck passes but lint fails (see known issues).

## 9. Known limitations and current issues (verified)

These are real behaviors in the current code, not plans:

- **Contact preference mismatch:** the UI offers Messenger, Telegram, X and
  Email, but the DB CHECK allows only `whatsapp | sms | call`; saving the others
  fails. "Email" also has no stored email address.
- **Slug regenerated on every profile save** (`edit-business-profile.tsx`),
  invalidating previously shared store links/QR codes. Collisions are not
  retried.
- **Deleting a product deletes its `order_items`**, destroying order line
  history (the order total remains).
- **Phone double prefix:** entering a local number starting with `0` can store
  `+2340801...`, producing invalid WhatsApp links.
- **Contact routing:** several contact preferences fall back to WhatsApp, and
  Messenger/Telegram/Email buttons do not open the expected app.
- **No profile check after login:** a user without a `profiles` row reaches the
  tabs instead of onboarding.
- **Changing store currency does not convert product prices** (values are
  reinterpreted in the new currency).
- **Price/stock accept negative or non-finite values**, which can corrupt the
  storefront cart math.
- **No stock restore/cancel flow** for orders.
- **No password reset ("forgot password") screen.**
- Minimum password length is 6.
- **Web root never enters the vendor app:** `app/index.tsx` shows a marketing
  card on web with no login link.
- **Lint currently fails:** 12 errors / 2 warnings. Most are
  `react-hooks/immutability` in `PhotoEditor.tsx` (Reanimated shared values;
  likely React Compiler false positives), plus `set-state-in-effect` and two
  unused variables in `app/(tabs)/index.tsx`.
- **No tests and no CI.** No `.github` workflows, no test framework.
- **Unused dependencies:** `yaml`, `expo-haptics`, `expo-symbols`,
  `expo-web-browser`, `expo-image`, `expo-font` are not imported by app source
  (some are still referenced as config plugins).
- `_tmp_stale_mc54/` is committed stale Metro cache (27 files).
- `README.md` is still the create-expo-app boilerplate.
- Deployment host: **Cloudflare Pages** (confirmed by the project owner on
  2026-12-16; store links point at `vendorboost-storefront.pages.dev`).
  `public/_redirects` is the SPA fallback for it. A legacy `vercel.json` also
  exists and `dist/` is a stale export; don't assume either is the live target.
- `store/[slug].tsx` exports a `metadata` function; with `web.output: "single"`
  it is likely inert (needs verification against Expo Router docs).
- No safe-area handling: screens use fixed top padding despite
  `react-native-safe-area-context` being installed.
- Recurring duplication: slug generation, image upload (two different
  mechanisms), picker/permission blocks, profile+currency lookups, and three
  near-identical modals in `edit-business-profile.tsx`.

## 10. Implemented vs planned

**Implemented and working in code:** vendor auth, onboarding, business profile,
product CRUD with multi-image and hide, public storefront, cart + checkout RPC,
order status management with realtime refresh, store sharing + QR, multi-country
and multi-currency support, account deletion, password change, support email.

**Not implemented (do not assume they exist):** customer accounts (explicitly
not planned), payments, subscriptions, multi-store/employee accounts, analytics
dashboards, push notifications, dark mode, offline mode, password reset, order
cancellation/stock restore, a separate vendor order-details screen, admin
dashboard, automated tests/CI.

`PROJECT_RULES.md` describes the product vision. Its "Tech Stack" (SDK 54) and
some roadmap/completed markers are outdated compared with the code.
