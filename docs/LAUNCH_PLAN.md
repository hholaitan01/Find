# Find launch plan

Ten features to make Find the best way to hire local help in Lagos, in build order. Each one lists what changes in the database, the server, and the app, and what has to be switched on before it works for real.

| # | Feature | Needs from us before launch |
| --- | --- | --- |
| 1 | Real distances and a map | Nothing (optional: Google Maps key later for native map tiles) |
| 4 | Lock-screen alerts with SMS/WhatsApp backup | `eas init` (push project id), Termii API key for the backup |
| 2 | Pay through the app, held until the job is done | Paystack secret key, Paystack webhook URL |
| 3 | Real verification | An admin account; optional Prembly/Dojah key for instant NIN checks |
| 5 | Quotes from several providers | Nothing |
| 6 | Before-and-after photos and job history | Nothing |
| 7 | Time slots, reminders and "on my way" | Nothing (uses pg_cron) |
| 8 | Better search | Nothing |
| 9 | Local languages and data saver | Native-speaker review of the Yoruba, Igbo, Hausa and Pidgin copy |
| 10 | Business tools for providers | `EXPO_PUBLIC_WEB_URL` for share links |

Status: all ten are built and the database changes are live. What's left is switching on the keys below.

Secrets are set in Supabase → Edge Functions → Secrets, never in the app.

---

## 1. Real distances and a map

**Problem:** every provider has a fixed `distance_m`, so "811 m away" is made up and "Nearest" sorting is meaningless.

- **Database:** `areas` table (Lagos areas with latitude/longitude). `lat`/`lng` on `providers` and `profiles`, filled from the chosen area; a provider's coordinates follow their location setting.
- **App:** distance is worked out on the phone from the user's area (or exact GPS position if they allow it) to each provider. Results, Home, category lists and cards all use it; "Nearest" sorts by it.
- **Map:** `/map` shows providers as pins around the user, works on phone and web without any API key. Each pin opens the profile. Provider profiles get **Directions**, which opens Google/Apple Maps.

## 4. Lock-screen alerts with SMS/WhatsApp backup

**Problem:** alerts only exist inside the app. A provider who doesn't open Find misses the job.

- **Database:** `push_tokens` (one row per device). On `profiles`: `sms_backup`, `whatsapp_backup`. On `notifications`: `pushed_at`, `fallback_sent_at`.
- **Server:**
  - `send-push` edge function. A trigger on `notifications` calls it through `pg_net`, and it delivers through Expo's push service.
  - `notify-fallback` runs every minute through `pg_cron`. Important alerts (new enquiry, job request, quote, payment) that are still unread after 5 minutes go out by SMS or WhatsApp through Termii, if the user turned that on.
- **App:** turning on notifications registers the device's push token. Notification settings get "Text me if I miss an alert" and "WhatsApp me if I miss an alert". Tapping a push notification opens the matching screen.

## 2. Pay through the app, held until the job is done

**Problem:** customers fear paying upfront, and providers fear not being paid. Find holding the money fixes both, and it's how Find earns.

- **Database:**
  - `payments`: the job, amount, Find's fee, Paystack reference, and status `pending → held → released`, or `refunded` / `disputed`.
  - `payout_accounts`: the provider's bank and Paystack recipient.
  - `payouts`: a ledger of money paid out to providers.
- **Server (edge functions):**
  - `payments`: `init` creates a Paystack checkout for an agreed job; `verify` confirms it.
  - `paystack-webhook` confirms payments even if the customer closes the app.
  - `payout-account` checks the bank account number with Paystack and saves the recipient.
- **Rules:** a payment can only be made for an agreed job by its customer. Marking the job complete releases the money: a transfer to the provider, less Find's 5% fee. Reporting a problem marks the payment disputed and stops the release until it's reviewed.
- **App:**
  - On an agreed job: "Pay ₦X securely", which opens Paystack checkout.
  - Status shown as "Payment held by Find", "Paid to provider", and so on.
  - "Report a problem" on paid jobs.
  - Providers add their bank account in Business settings.

## 3. Real verification

**Problem:** "Verified" is a flag anyone with database access sets. Providers could even set it on themselves.

- **Database:**
  - `verification_requests`: NIN (only the last 4 digits and a hash are stored), selfie, ID photo, trade certificate, status and reviewer note.
  - `admins`: who can review.
  - A private `verification` storage bucket.
  - On `providers`: `id_verified`, `trade_verified`, `verified_at`. A guard trigger stops owners changing `verified`, ratings, review counts or job counts themselves.
- **Server:** approving or rejecting is done through a function only admins can call. It sets the badges and notifies the provider. If a Prembly or Dojah key is added, the NIN check runs automatically before a person reviews it.
- **App:**
  - Business → "Get verified": NIN, selfie with the camera, ID photo, and an optional trade certificate (COREN, etc.).
  - Progress shown on the dashboard.
  - Admin review screen at `/admin/verifications`.
  - The public Verification screen shows exactly which checks passed.

## 5. Quotes from several providers ("I need this ASAP")

**Problem:** messaging providers one by one is slow when your generator has just died.

- **Database:** `quote_requests` (service, description, area, urgency, budget) and `quotes` (provider, price, available time, note).
- **Server:**
  - A trigger notifies matching providers: same service, published, not on a break, within 15 km, nearest first, up to 10.
  - Sample listings reply with a quote automatically, so the flow can be tested.
  - Accepting a quote creates an agreed job and a conversation, and declines the other quotes.
- **App:**
  - "Get quotes" on Home, search results and category pages.
  - The request screen.
  - A live list of quotes to compare by price, time, rating and distance.
  - Providers get "Quote requests" in Working mode with a "Send quote" form.

## 6. Before-and-after photos and job history

- **Database:** `stage` (`before` / `after` / `other`) on `job_attachments`; `before_image` on `provider_photos`.
- **App:**
  - Job attachments are grouped into Before and After.
  - When a provider marks work complete, they're asked for an after photo.
  - Providers can turn a job's before/after pair into a portfolio item.
  - The gallery shows a Before/After switch.
  - Completed jobs get "Book again".
  - Provider profiles show "Your history with them" when you've hired them before.

## 7. Time slots, reminders and "on my way"

- **Database:**
  - On `providers`: `availability`, holding days, start and end hours, and slot length.
  - On `jobs`: `scheduled_at`, `progress` (`on_the_way` / `arrived` / `started`), `eta_minutes` and reminder flags.
- **Server:** a `pg_cron` job every 15 minutes sends "Job tomorrow" and "Job in 1 hour" reminders to both sides. Progress changes notify the customer.
- **App:**
  - The job time picker shows real free slots for the next 7 days, taken from the provider's hours, minus their booked jobs.
  - Providers set their hours in Business settings.
  - On an agreed job, providers tap "On my way (ETA)", then "I've arrived", then "Started work"; the customer sees a progress tracker.

## 8. Better search

- **Database:**
  - `search_terms` maps everyday phrases to services, e.g. "nepa", "light", "gen", "AC not cooling", "aso ebi", "pipe leak", "barbing".
  - `pg_trgm` for spelling mistakes.
  - A `search_providers` function ranks by text match, rating, distance, reply speed and verification.
  - `saved_searches`, with a trigger that alerts people when a new provider matches.
- **App:** results use the ranked search. Search shows recent searches (on the device) and saved searches. Results get "Save this search".

## 9. Local languages and data saver

- **App:**
  - A language setting: English, Pidgin, Yorùbá, Igbo, Hausa.
  - Navigation, Home, search, provider profiles, chat quick replies and job statuses are translated; anything not yet translated falls back to English.
  - **Data saver:** photos load only when tapped, uploads are compressed harder, and data refreshes less often.
  - Everything viewed is cached on the device, so the app opens with the last data even offline.

## 10. Business tools for providers

- **Database:** a `provider_insights` function returns earnings by month (from released payments and completed jobs), profile views, enquiries, jobs, completion and response rates.
- **App:**
  - `/business/insights`: earnings, the funnel from views to enquiries to jobs to completed, and tips.
  - "Share my profile" with a link and a QR code.
  - Local badges on cards and profiles: "Top rated in Yaba", "Replies in minutes", "100+ jobs", "ID verified".

---

## Launch checklist

1. Supabase Auth: phone sign-in with an SMS provider (see README).
2. `npx eas-cli@latest init` so push notifications have a project id, then make a development build (push doesn't work in Expo Go).
3. Secrets in Supabase:
   - `PAYSTACK_SECRET_KEY`
   - `TERMII_API_KEY` and `TERMII_SENDER_ID`
   - optionally `PREMBLY_API_KEY` and `PREMBLY_APP_ID`
4. In Paystack, set the webhook URL to `https://<project>.supabase.co/functions/v1/paystack-webhook`.
5. Add yourself as an admin: `insert into admins (user_id) values ('<your user id>');`
6. Unpublish the sample providers.
7. Set `EXPO_PUBLIC_WEB_URL` once the website is live, so shared profile links and QR codes point to it (until then they open the app).
8. Have native speakers check the Pidgin, Yoruba, Igbo and Hausa copy in `src/i18n/strings.ts`.
