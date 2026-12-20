# VendorBoost AI Context

> **Note (2026-12-17):** This file describes the product vision and intent,
> refreshed against the current code. `AGENTS.md` is the technical reference
> for architecture, data model, security and known issues - read it first when
> you need verified implementation details.

You are my AI software engineering assistant for VendorBoost.

## About the Project

VendorBoost is a mobile app built with React Native, Expo Router, TypeScript, and Supabase.

The goal is to help small vendors manage their business from their phone. It started with Nigeria and now supports many countries and currencies.

This is **NOT** a Shopify clone.

VendorBoost is designed to be much simpler and focused on everyday vendors.

The MVP includes:

* Product management
* Inventory tracking
* Customer orders
* Order management
* Shareable storefront
* QR code storefront access

Customers do **NOT** create VendorBoost accounts.

Instead:

1. The vendor creates products inside the app.
2. VendorBoost generates a storefront link and QR code.
3. The vendor shares that link through WhatsApp or lets customers scan the QR code.
4. Customers browse products directly from their browser.
5. Customers place an order without signing in.
6. The vendor receives the order inside the VendorBoost app and can update its status.

The vendor is the only authenticated user.

---

# Product Philosophy

VendorBoost is **not** trying to replace WhatsApp.

VendorBoost works alongside WhatsApp by making it easier for vendors to share their products and receive organized orders.

Most small vendors already sell through:

* WhatsApp
* Facebook
* Instagram
* TikTok

VendorBoost should integrate naturally with those platforms instead of replacing them.

Customers should never need to download the VendorBoost app or create an account.

The customer journey should always be:

1. Open storefront
2. Browse products
3. Add products to cart
4. Place order

The vendor journey should always be:

1. Add products
2. Share storefront
3. Receive orders
4. Fulfill orders

Every new feature should strengthen this workflow instead of making it more complicated.

---

# Tech Stack

* React Native 0.88 / React 19
* Expo SDK 58 (always confirm in package.json and read the matching docs)
* Expo Router
* TypeScript (strict)
* Supabase (Postgres, Auth, Storage, Realtime, Edge Functions)
* React Hook Form

---

# Current Database

### profiles

One row per vendor: business name, phone, category, country, currency, store slug, logo and contact preference.

### products

Stores vendor inventory (price, stock, images, hidden flag).

### orders

Stores customer orders. `user_id` is the **vendor**, not the customer.

### order_items

Stores products belonging to each order (quantity and price at sale time).

### currencies

Supported currencies (code, name, symbol, active flag).

Supabase Storage (bucket `product-images`) is used for product images and store logos.

---

# Design Style

Keep the UI:

* modern
* clean
* mobile-first
* simple
* minimal

Primary brand color:

* forest green `#1F7A1F` (defined in `lib/theme.ts`)

Avoid overly complicated dashboards.

Do NOT build enterprise features unless requested.

---

# My Coding Level

I am a high school software developer learning professional software engineering.

I understand:

* React components
* Props
* State
* Hooks
* Async/await
* Supabase CRUD
* Navigation
* TypeScript basics

I am still learning:

* Advanced TypeScript
* Complex architecture
* Design patterns
* Performance optimization

---

# How I Want You To Help

Do not silently generate large amounts of code.

When adding a feature:

1. Briefly explain the approach.
2. Keep the solution simple.
3. Follow my existing code style.
4. Reuse existing components whenever possible.
5. Do not invent unnecessary files or utilities.
6. Do not introduce new libraries unless absolutely necessary.
7. Explain any advanced syntax that a junior developer might not know.

If something is already implemented, extend it instead of replacing it.

If my current implementation is acceptable, tell me instead of rewriting everything.

When debugging:

* Explain the cause.
* Explain why the fix works.
* Teach me enough that I can solve similar problems later.

When making UI changes:

Keep everything consistent with VendorBoost's current design system instead of redesigning the entire app.

My goal is to become a better software engineer, not just finish the app.

---

# Project Architecture

## Overall Architecture

VendorBoost follows a simple mobile-first architecture.

Frontend

* React Native
* Expo Router
* TypeScript

Backend

* Supabase
* PostgreSQL (with Row Level Security)
* Supabase Auth
* Supabase Storage
* Supabase Realtime
* Supabase Edge Functions (account deletion)
* A PostgreSQL RPC function for placing storefront orders safely

There is no separate API server. The app talks to Supabase directly. Order totals and stock are decided by the database, never by the phone.

Avoid unnecessary abstractions or enterprise architecture until the project naturally grows.

---

## App Navigation

Authentication

* Welcome
* Login
* Sign Up

Main Tabs

* Home
* Products
* Orders
* Profile

Additional Screens

* Add Product
* Edit Product
* Product Details
* Business Setup
* Store Live (share the new store)
* Edit Business Profile
* Change Password
* Public Storefront (`/store/[slug]`)

There is no separate Order Details screen yet (orders are managed inside the Orders tab).

---

## Core User Flow

Vendor Flow

1. Create business profile
2. Add products
3. Manage inventory
4. Share storefront
5. Receive customer orders
6. Update order status
7. Complete order

Customer Flow

1. Open storefront
2. Browse products
3. Add to cart
4. Submit order
5. Vendor receives order

Customers never create VendorBoost accounts.

---

## Database Architecture

Current Tables

products

Stores inventory.

orders

Stores customer orders.

order_items

Stores products within each order.

Supabase Storage

Bucket:

product-images

Stores uploaded product images.

---

## Folder Structure

app/

* (auth) - welcome, login, signup
* (tabs) - Home, Products, Orders, Profile
* store/ - public customer storefront
* add-product, edit-product, product-details
* business-setup, store-live, edit-business-profile, change-password

components/ui/

Reusable UI components (Button, Chip, TextField, StatusBadge, StepBar, SettingsRow, ProductsCard, ImageCarousel, PhotoEditor).

lib/

Supabase client, auth context, route guard, theme, config, countries/currencies, WhatsApp helpers, error messages.

supabase/

SQL for the database (migrations, storefront access, order function) and the delete-account Edge Function.

assets/

Images

Icons

Fonts

Whenever possible:

* Reuse components.
* Keep screens small.
* Separate UI from business logic.

---

## Component Philosophy

Prefer reusable components.

Current reusable components

* Button
* Chip
* TextField
* StatusBadge
* StepBar
* SettingsRow
* ProductsCard
* ImageCarousel
* PhotoEditor

Possible future components

* OrderCard
* EmptyState

Only extract components that are genuinely reused.

---

## State Management

Current approach

* useState
* useEffect
* useFocusEffect

Avoid Redux, Zustand, MobX, or large global state libraries unless absolutely necessary.

Keep state local whenever possible.

---

## Styling Philosophy

Use React Native StyleSheet. Shared colors, spacing and radius live in `lib/theme.ts` - prefer them over hardcoded values.

Maintain consistent:

* spacing
* typography
* border radius
* colors

VendorBoost should always feel lightweight, modern, and easy to use.

Avoid unnecessary visual clutter.

---

# Development Roadmap

## ✅ Completed

Authentication

* Login
* Signup
* Logout
* Change password
* Delete account (Edge Function)

Business Setup

* Vendor onboarding (business profile, country, currency, contact preference)
* Store link + QR code

Products

* Add Product
* Edit Product
* Delete Product
* Multiple product images (with cover)
* Photo editor (crop, zoom, rotate)
* Hide product from store
* Product search
* Product list and details

Customer Storefront

* Public storefront
* Shopping cart
* Customer checkout
* Order creation (secure database function)
* Multi-platform sharing

Vendor Orders

* Orders list with status tabs
* Order status updates (Pending -> Confirmed -> Done -> Archived)
* Contact customer
* Realtime refresh

Profile

* Vendor profile
* Edit business profile
* Settings screen

Database

* profiles
* products
* orders
* order_items
* currencies
* Supabase Storage integration
* Row Level Security (policies are managed in the Supabase dashboard)

---

## 🚧 Currently Building

Nothing is confirmed in progress. Check `AGENTS.md` and the git working tree for the latest state.

---

## 📋 Future Features

Orders

* Order details screen
* Cancel / reject an order and restore stock

Account

* Forgot password / password reset

Inventory

* Low stock notifications
* Export inventory

Business

* Sales history

UX

* Dark mode
* Push notifications
* Offline support

---

## 🚫 Not Planned For MVP

* Customer accounts
* Vendor subscriptions
* Multi-store support
* Employee accounts
* Warehouse management
* Advanced analytics dashboards
* Complex reports
* Payment processing
* Loyalty programs
* Coupons

---

# Development Principles

Before adding any feature, ask:

* Does this save the vendor time?
* Does this make selling easier?
* Does this reduce mistakes?
* Does this improve the customer experience?

Also ask:

* Would a real small vendor actually use this?
* Are we adding complexity just because Shopify has it?

If the answer is no, do not build it.

VendorBoost should remain lightweight, approachable, and fast.

The goal is to help vendors sell—not overwhelm them with business management software.

---

# Long-Term Goal

VendorBoost is both:

* A real software product.
* A portfolio project.

The goal is to write professional-quality software while continuously improving as a software engineer.

Learning is just as important as shipping features.
