# Find

Find is a local-services marketplace for Lagos: people hire nearby carpenters, generator repairers, drivers, designers and more, and providers manage enquiries, jobs and their public profile. One account can do both, switching between **Hiring** and **Working** modes.

Built from the *Find – Fresh Mobile Design* Figma prototype with Expo (React Native), Expo Router and Supabase.

## Run it

```bash
npm install
npx expo start          # press i / a for a simulator, or scan the QR code with Expo Go
npx expo start --web    # browser
```

Checks:

```bash
npx tsc --noEmit
npx expo lint
```

The app connects to the **find** Supabase project out of the box. To point it elsewhere, create `.env.local`:

```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_KEY=<publishable key>
```

## Before people can sign in

Sign-in uses phone numbers with a 6-digit SMS code, so Supabase needs SMS turned on:

1. Supabase dashboard → **Authentication → Sign In / Providers → Phone**: enable it.
2. Connect an SMS provider (Twilio, MessageBird, Vonage or Textlocal).
3. For testing without SMS, add **test phone numbers** with fixed codes on the same page (for example `+2348030000000` → `123456`).
4. **Authentication → URL Configuration**: add `find://auth/callback` (and your web URL + `/auth/callback`) to the redirect allow list. Account recovery sends an email link there.

Everything else (browsing, search, provider profiles) works signed out.

## What’s in it

| Area | Routes |
| --- | --- |
| Getting started | `onboarding/*`, `auth/*` — roles, account, SMS verification, location, provider setup, photos, recovery |
| Finding & hiring | `/`, `search`, `results`, `filters`, `sort`, `location`, `categories`, `category/[slug]`, `provider/[slug]` (+ `gallery`, `call`, `trust`, `verification`, `report`, `block`) |
| Messages & jobs | `inbox`, `chat/[id]`, `jobs`, `jobs/new`, `jobs/[id]` (+ `provider`, `edit`, `reschedule`, `attachments`, `review`) |
| Managing work | `business` (dashboard), `business/profile`, `business/edit`, `business/photos`, `business/settings`, `business/requests`, `business/complete`, `business/reviews/[id]` |
| Account | `account/*` — role, updates, notification settings, privacy, blocked providers, sign out |

Code layout: `src/app` routes, `src/components` shared UI (design-system components match the Figma *Foundations* page), `src/lib` data access and helpers, `src/state/AppState.tsx` session/profile/mode, `src/theme/tokens.ts` design tokens.

## Backend (Supabase)

Schema, row-level security, triggers and seed data live in `supabase/migrations/`. Highlights:

- Row-level security on every table; users only see their own conversations, jobs, notifications, blocks and reports.
- Triggers enforce the job lifecycle (draft → pending → accepted/declined → completed/cancelled), lock agreed scope and price, notify the other party, keep provider ratings in sync, and only let providers edit their *reply* to a review.
- Realtime on messages, notifications and jobs.
- Storage: `provider-photos` (public portfolio images) and `attachments` (private job files, readable only by the two people on the job).

### Sample providers

The six providers from the design are seeded as unclaimed sample listings. To keep the flows testable without a second person:

- New conversations get a greeting; asking a sample provider for their “starting price” gets an automatic reply.
- Job requests to sample providers are accepted automatically.
- Their phone numbers are placeholders, so the Call screen never dials them.

Delete or unpublish them (`update providers set published = false where owner_id is null`) before launch.

## Building

Use EAS: `npx eas-cli@latest build --profile development` for a dev build, `eas build` / `eas submit` for stores. Bundle id / package: `ng.find.app`.
