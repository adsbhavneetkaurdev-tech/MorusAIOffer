# Christmas Gift Drop: Brar Mortgages × Morus AI

A festive, mobile-first "gift drop" for a live Christmas event (~120 realtors).
The host shows a QR code and a 10-minute countdown on the projector. Guests scan it, tap to unwrap a gift box, see what they won, and enter their details to claim it. They get a unique gift code on screen, and their details are saved for the team in a private admin dashboard (`/admin`), with CSV export. **No emails are sent.**

- **Next.js 16 (App Router) + TypeScript + Tailwind CSS 4**
- Framer Motion (animation), canvas-confetti, qrcode.react
- All sounds are synthesised with the Web Audio API. There are no audio files.
- Fonts: Fraunces (headings) + Inter (body) via `next/font/google`
- No paid services. Deploys to Vercel with zero config beyond env vars.

> **Status:** front end and visuals are finished. Game state lives in **Upstash Redis** (free tier) when it is connected, which is required on Vercel. Without it, the app falls back to an in-memory store that is fine only for local development.

---

## Routes

| Route | What it is |
|---|---|
| `/` | Phone experience: waiting → unwrap → reveal → claim form → confirmation (or closed) |
| `/screen` | Projector screen (1920×1080, scales to any 16:9). Add `?host=HOST_KEY` for host controls |
| `/preview` | Every screen and state side by side, for design review (no API calls) |
| `/admin` | **Gift drop dashboard**: start / end / extend / reset the drop, edit the timer, jackpot rule, quantities, prize and bonus wording, upload the logo, see every lead and **Export CSV**. Needs the host key |
| `GET /api/session` | `{ sessionId, status, endsAt, claimedCount, jackpotUnwrapped, bonusCount, bonusTotal, offers, prizes, countdownSeconds, logoVersion, storeKind, serverNow }` |
| `POST /api/session/start` | `{ durationSeconds?, hostKey, restart? }`: starts the countdown (host only) |
| `POST /api/session/reset` | `{ hostKey }`: new session, full inventory (host only, for rehearsals) |
| `POST /api/unwrap` | `{ deviceId }` → `{ prizeId, prizeLabel, isJackpot, position, sessionId, bonusId, bonusLabel, code?, bonusCode? }` |
| `POST /api/claim` | `{ deviceId, name, email, company, phone, consent }` → `{ code, bonusCode? }` |
| `GET /api/admin/summary` | Dashboard data (header `x-host-key`) |
| `PUT /api/admin/offers` | Save the wording of one bonus offer: `{ id, copy: { short, title, detail, sponsor, label } }` or `{ id, restoreDefault: true }` (header `x-host-key`) |
| `POST /api/admin/drop` | `{ action: "start" \| "restart" \| "end" \| "extend" \| "reset", minutes? }` (header `x-host-key`) |
| `PUT /api/admin/settings` | `{ settings: { countdownMinutes, jackpotPosition, expectedGuests, prizes, bonusQty } }` or `{ restoreDefault: true }` (header `x-host-key`) |
| `PUT /api/admin/logo` / `DELETE` | `{ dataUrl }` upload a logo / go back to the built-in one (header `x-host-key`) |
| `GET /api/logo` | The current logo (uploaded one, else `public/morus-logo.png`) |
| `GET /api/admin/leads` | CSV export of every lead this round (header `x-host-key`, or `?hostKey=`) |

Notes:

- `claimedCount` is the number of gifts **unwrapped**, which is what the projector counter shows.
- `sessionId` and `jackpotUnwrapped` were added so phones can forget rehearsal results after a reset, and so the projector can show the "JACKPOT CLAIMED!" banner. `serverNow` lets every device correct its clock, so the projector and all phones show the same countdown.

---

## Run locally

Requires Node 20.9+.

```bash
npm install
```

```bash
cp .env.example .env.local
```

```bash
npm run dev
```

- Phone: http://localhost:3000. Open it in your browser's mobile emulator, or on your phone at `http://<your-LAN-IP>:3000`.
- Projector: http://localhost:3000/screen?host=change-me-to-something-secret (use the `HOST_KEY` from `.env.local`; if `HOST_KEY` is empty in development, the key is `dev`).
- Design review: http://localhost:3000/preview

To test on a phone with a real QR code, set `NEXT_PUBLIC_SITE_URL` to your LAN URL (e.g. `http://192.168.1.20:3000`) and restart.

## Environment variables

| Variable | Example | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://gift-drop.vercel.app` | The QR code points here |
| `HOST_KEY` | long random string | Protects start/reset and the admin dashboard. Required in production |
| `NEXT_PUBLIC_COUNTDOWN_SECONDS` | `600` | Default countdown length (can be changed in `/admin`) |
| `JACKPOT_POSITION` | `7` | Default: the Nth unique person to unwrap gets the jackpot (can be changed in `/admin`) |
| `BOOKING_URL` | `https://calendar.app.google/5RWsSL6BKcm3Wzxx6` | "Book my setup call" button |
| `CONTACT_EMAIL` | `info@morusai.com` | Shown on the confirmation and closed screens |
| `CLAIM_GRACE_MINUTES` | `30` (optional) | How long after the countdown ends people who already unwrapped can still submit the form |
| `EXPECTED_GUESTS` | `120` | Used to spread the bonus gifts evenly across the night |
| `KV_REST_API_URL` + `KV_REST_API_TOKEN` | set automatically | Shared Redis database. Added for you by the Vercel "Upstash for Redis" integration |
| `UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` | from console.upstash.com | Same thing, if you create the database yourself (use either pair) |
| `GIFT_DROP_KEY_PREFIX` | `giftdrop` (optional) | Key prefix inside Redis |

`NEXT_PUBLIC_*` values are baked in at build time, so redeploy after changing them.

## Deploy to Vercel (step by step)

1. Push this folder to a GitHub repository (or run `npx vercel` from the folder).
2. On vercel.com, click **Add New… → Project** and import the repository. The framework is detected as Next.js; leave the build settings as they are.
3. Under **Environment Variables**, add the variables from the table above. Use your final domain for `NEXT_PUBLIC_SITE_URL`, and pick a strong `HOST_KEY`.
4. Click **Deploy**.
5. **Connect the shared database (required).** In the Vercel project, open **Storage → Create Database → Upstash for Redis** (Marketplace, free plan), create it in the region closest to your Vercel functions, and connect it to the project. Vercel adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` automatically. Then **redeploy** (Deployments → ⋯ → Redeploy).
   - To check: open `/screen?host=<HOST_KEY>`. If the host bar shows a red **"Test mode: no shared database"** label, the database is not connected yet.
6. If the domain changed (e.g. you added a custom domain), update `NEXT_PUBLIC_SITE_URL` and **redeploy** so the QR code points at the right place.
7. Open `https://<your-domain>/preview` to check the visuals, then do a rehearsal (below).

### Troubleshooting: "the drop starts or stops by itself" / "couldn't find a gift"

This is what happens **without the shared database**. Vercel runs the API as several short-lived server instances. With the in-memory store, each instance has its own countdown and its own list of unwraps, so:

- phones and the projector flip between "Get ready…", the live timer and "closed", depending on which instance answers;
- a claim reaches an instance that never saw the unwrap and fails with "We couldn't find a gift…";
- an idle instance restarts and forgets everything.

Fix: connect Upstash Redis (step 5 above) and redeploy. The red warning in the host bar disappears once it is connected. The app also now ignores slow out-of-order poll responses, needs two consistent readings before a phone forgets its gift, and only shows "Reconnecting…" after repeated network failures.

## Running the event

1. On the projector laptop, open `https://<your-domain>/screen?host=<HOST_KEY>` in Chrome.
2. Press **F** for fullscreen.
3. Check the sound: click anywhere once (browsers block audio until a click), then set the level with the volume slider in the host bar (bottom-right; it fades until you hover over it).
4. Guests can scan early: their phones show "The gift drop starts soon, keep this page open".
5. Press **Start the gift drop**, either in the host bar on the projector or in **Drop controls** at the top of `/admin` (handy from a phone or a second laptop). The countdown starts on the projector and every phone, and waiting phones switch to the unwrap screen automatically.
6. The last 60 seconds pulse, and the last 10 seconds show a giant number with sleigh bells. At zero, "Gifts are wrapped up!" appears with confetti and a closing chime.
7. Watch the leads come in at `/admin` (the list icon in the host bar opens it in a new tab). After the event, click **Export CSV** there.

### Gift drop dashboard (`/admin`)

Open `https://<your-domain>/admin` and enter the `HOST_KEY` (or use the host-bar button, which signs you in automatically). The key stays only in that browser tab. The dashboard refreshes every 10 seconds and shows:

- **Drop controls** (top): the live status and countdown, and the buttons to run the drop:
  - before the start: set the minutes and press **Start the gift drop**;
  - while live: **+ 1 min**, **+ 5 min**, **− 1 min**, **Restart timer** (back to the full length, gifts already given stay) and **End now** (asks to confirm);
  - after it closes: **Reopen for N min**;
  - always: **Reset for a new round** (asks to confirm) and **Open projector screen**.
  The projector follows within about 3 seconds, phones within about 5.
- **Drop settings & Morus AI prizes**: countdown length, which person number wins the jackpot, expected guests (spreads the bonus gifts), and for each Morus AI prize its quantity and wording (big reveal text, phone pill, projector pill, name in leads & CSV). Also the quantity of each bonus gift. Saved settings are kept after a Reset; a quantity can't be set below what was already given this round. **Restore defaults** goes back to the values in `lib/prizes.ts` and the env vars.
- **Logo**: upload the real Morus AI logo (PNG with a transparent background, or SVG, up to 500 KB; bigger images are shrunk automatically). It replaces the logo on the phones, the projector and the dashboard within about a minute. **Use the built-in logo** undoes it.

- totals: gifts unwrapped, leads claimed, unwrapped but not claimed, and bonus gifts given;
- what's left of each Morus AI prize and each bonus gift;
- every lead: name, email, phone, brokerage, prize and gift code, bonus and bonus code, and consent. You can search by any field;
- the guests who unwrapped but haven't filled in the form yet, so you know which codes have no contact details;
- **Bonus offers: Brar Mortgages & Goodwill Inspections**: one card per offer, showing how many have been given and a live preview of the phone card and projector tile. You can edit:
  - **On the projector**: the short name on the big screen;
  - **Phone headline** and **Phone details**: the guest's reveal card;
  - **Sponsor line**: shown on the phone and the projector;
  - **Name in leads & CSV**.

  Click **Save wording**: phones and the projector update within about 15 seconds, even mid-event. **Restore default** goes back to the original wording in `lib/prizes.ts`. Edits are stored in the database (`giftdrop:offer-copy`), are not cleared by Reset, and don't change quantities or gift codes.

**Export CSV** downloads `gift-drop-leads-<date>.csv` (opens in Excel and Google Sheets, accents included) with the columns `claimed_at, unwrap_position, name, email, company, phone, prize, gift_code, bonus_gift, bonus_code, consent_to_contact`. Leads are stored only in the Redis database and leave it only through this dashboard. Values that a spreadsheet could run as a formula are neutralised on export.

### Rehearsal and reset

Do a full run-through with a short timer, then press **Reset for a new round** in `/admin` or **Reset** in the projector host bar (both ask you to confirm). Reset clears the countdown and all unwraps, and restores the full prize and bonus inventory. Claims from the old round are not deleted: they are moved to `giftdrop:archive:<sessionId>:claims` in Redis, so an accidental reset never loses leads. Phones used in the rehearsal automatically forget their old gift, because the session ID changes.

You can also reset from a terminal:

```bash
curl -X POST https://<your-domain>/api/session/reset -H "Content-Type: application/json" -d '{"hostKey":"<HOST_KEY>"}'
```

## Prizes and rules

Everything lives in **`lib/prizes.ts`**: quantities, labels, code prefixes, `DEFAULT_JACKPOT_POSITION` and `FALLBACK_PRIZE_ID`.

| Prize | Qty | Code |
|---|---|---|
| 1 Full Year FREE: AI-ready Website + AI Agent (jackpot) | 1 | `MORUS-1Y-XXXX` |
| 6 Months FREE: AI-ready Website + AI Agent | 20 | `MORUS-6M-XXXX` |
| 3 Months FREE: AI-ready Website + AI Agent | 30 | `MORUS-3M-XXXX` |
| 1 Month FREE: AI-ready Website + AI Agent | 50 | `MORUS-1M-XXXX` |

### Bonus gifts (on top of the Morus AI prize)

Everyone always gets exactly **one** Morus AI prize. A lucky few **also** get one bonus gift (at most one each):

| Bonus | Qty | Code |
|---|---|---|
| Brar Mortgages pays the appraisal fee when the realtor brings their next client to Brar Mortgages | 3 | `GIFT-AP-XXXX` |
| 50% off lawyer fees, courtesy of Brar Mortgages | 3 | `GIFT-LF-XXXX` |
| 50% off a home inspection with Goodwill Inspections | 3 | `GIFT-GI-XXXX` |

- Each unwrap has a chance of *bonuses left ÷ guests still expected* (`EXPECTED_GUESTS`, default 120), so the 9 bonuses are spread over the whole countdown instead of going to the first people. If more guests come than expected, the leftovers go to the next unwraps, so all 9 are handed out once `EXPECTED_GUESTS` people have unwrapped.
- Bonus winners see a red "Plus a bonus gift" card on the reveal screen, a second pill on the claim form, and a second coupon on the confirmation screen. The projector shows a "Bonus gift unwrapped! n of 9" toast.
- The default wording, quantities and code prefixes live in `BONUS_GIFTS` in `lib/prizes.ts`. The wording can be changed live from `/admin` with no redeploy.
- The projector shows a "Plus 9 bonus gifts" row with one tile per offer and its sponsor (Brar Mortgages, Goodwill Inspections).
- The dashboard and the CSV export show the bonus gift and bonus code for each lead.

### Main prize rules

- Unwrap #`JACKPOT_POSITION` (default 7) gets the jackpot. If fewer people unwrap, the jackpot is not given out.
- Everyone else gets a random prize, weighted by the quantity left.
- When 6M/3M/1M run out, everyone gets the fallback (`1m`), so nobody leaves empty-handed.
- Each device can unwrap once. The same `deviceId` (kept in localStorage) always gets the same prize back. Prizes are assigned only on the server (`lib/allocate.ts`, called from the store).
- Gift codes use 4 characters from an alphabet with no 0/O/1/I.

## Sound

`lib/sound.ts` synthesises every sound with oscillators and filtered noise:

- **Projector:** soft wooden tick each second, brighter in the last 60s; rising sleigh-bell jingles in the last 10s; bells plus a warm chord at zero; a sparkle when the counter goes up; a brass fanfare when the jackpot is unwrapped. Mute and volume controls are in the host bar.
- **Phone:** paper rustle, then ribbon pop, then reveal chime (with a fanfare for the jackpot). The speaker toggle sits in the top-right corner. Everything works with sound off or the phone on silent.

## Accessibility and performance

- Touch targets are 48px or larger; buttons are 58px tall with a 16px radius. Form fields have real labels, the right mobile keyboards, `autocomplete`, and inline errors linked with `aria-describedby`.
- `prefers-reduced-motion` turns off idle animations, snow motion, shimmer and pulsing, shortens the unwrap, and cuts confetti by about 85%.
- Slow event Wi-Fi: the logo is preloaded with fixed dimensions (no layout shift), confetti is lazy-loaded, Framer Motion uses `LazyMotion`, and API calls have timeouts and retries.

## Logo

The easiest way to use the real logo is **/admin → Logo → Choose image… → Use this logo**: no redeploy needed. Every screen loads the logo from `/api/logo`, which serves the uploaded one or falls back to `public/morus-logo.png` (the official Morus AI by Le Techie logo). To change the built-in logo, replace `public/morus-logo.png` and update `LOGO_WIDTH` / `LOGO_HEIGHT` in `lib/brand.ts`.

Partner logos for the bonus offers live in `public/brar-logo.png` and `public/goodwill-logo.png` (transparent backgrounds, set in `SPONSOR_LOGOS` in `lib/brand.ts`; each bonus picks one with `logo` in `BONUS_GIFTS`). They appear on the phone's bonus card, the bonus code coupon, the projector's bonus tiles and the admin offers editor, always on a cream label. On dark backgrounds the logo always sits on a cream label (`components/Logo.tsx`).

---

## For the developer

The UI never talks to storage directly. The layers are:

```
components/*  ->  lib/api.ts (browser client)  ->  app/api/** (route handlers)  ->  lib/store.ts (GiftStore)
```

The request and response types for every endpoint are in `lib/types.ts`.

### 1. Storage (`lib/store.ts`, `lib/store-redis.ts`)

`getStore()` returns `RedisGiftStore` when Upstash env vars are set, and `MemoryGiftStore` otherwise (local development only). The Redis store keeps state in five keys (`<prefix>:session`, `:unwraps`, `:issued`, `:claims`, `:codes`) and changes them only through Lua scripts. Redis runs one script at a time, so unwrap and claim are atomic: there is exactly one jackpot and no overdrawn prize or bonus, even with 100 simultaneous taps. The unwrap script mirrors `pickPrize()` and `pickBonus()` from `lib/allocate.ts`, so if you change the rules, change both.

Tested locally against a real Redis with 130 concurrent unwraps across three simulated instances, run 20 times: one jackpot, always at position 7; 20/30/50 + 29 fallback; 9 bonuses spread across positions; idempotent unwrap and claim.

If you would rather keep the leads in Postgres, implement `GiftStore` against it as described below and return it from `getStore()`. Nothing else needs to change.

#### Data model

```sql
create table sessions (
  id          uuid primary key,
  started_at  timestamptz,
  ends_at     timestamptz,           -- null = waiting
  is_current  boolean not null default true,
  created_at  timestamptz not null default now()
);

create table unwraps (
  session_id  uuid not null references sessions(id),
  device_id   text not null,
  prize_id    text not null,          -- 'jackpot' | '6m' | '3m' | '1m'
  bonus_id    text,                   -- null | 'appraisal' | 'lawyer' | 'inspection'
  position    int  not null,          -- 1-based unwrap order
  created_at  timestamptz not null default now(),
  primary key (session_id, device_id),
  unique (session_id, position)
);

create table claims (
  session_id    uuid not null references sessions(id),
  device_id     text not null,
  prize_id      text not null,
  code          text not null unique,
  bonus_id      text,
  bonus_code    text unique,
  name          text not null,
  email         text not null,
  company       text not null,
  phone         text not null,
  consent       boolean not null,
  consent_text  text not null,        -- exact CASL wording shown, for your records
  created_at    timestamptz not null default now(),
  primary key (session_id, device_id),
  foreign key (session_id, device_id) references unwraps(session_id, device_id)
);
```

- `startSession` sets `ends_at`.
- `resetSession` marks the old session `is_current = false` and inserts a new one. Keep old rows for auditing.

#### Atomic jackpot and inventory (important)

`unwrap()` must run in **one transaction that serialises unwraps for the session**:

```sql
begin;
select * from sessions where id = $session for update;             -- row lock: one unwrap at a time
select ... from unwraps where session_id = $s and device_id = $d;   -- existing? return it (and any claim code)
-- reject if ends_at is null (not_started) or now() >= ends_at (closed)
select count(*) from unwraps where session_id = $s;                  -- position = count + 1
select prize_id, count(*) from unwraps where session_id = $s group by prize_id;
-- prize = pickPrize(position, issued, JACKPOT_POSITION)          (lib/allocate.ts)
-- bonus = pickBonus(position, bonusIssued, EXPECTED_GUESTS)       (lib/allocate.ts)
insert into unwraps (...) values (...);
commit;
```

The `FOR UPDATE` lock (or `SERIALIZABLE` isolation with retry) guarantees that exactly one jackpot is given out and that no prize is overdrawn, even with 100 phones tapping in the same second. The `primary key (session_id, device_id)` enforces one gift per device.

`claim()` should insert with `unique(code)` and retry with a fresh code on a conflict. If the device already has a claim, return its existing code (the endpoint is idempotent).

Optional hardening: rate-limit `/api/unwrap` and `/api/claim` per IP (e.g. Upstash), and cache `GET /api/session` for about 1 second.

### 2. Smoke test

```bash
H=change-me-to-something-secret
curl -s -XPOST localhost:3000/api/session/reset -H 'Content-Type: application/json' -d "{\"hostKey\":\"$H\"}"
curl -s -XPOST localhost:3000/api/session/start -H 'Content-Type: application/json' -d "{\"hostKey\":\"$H\"}"
for i in $(seq 1 130); do curl -s -XPOST localhost:3000/api/unwrap -H 'Content-Type: application/json' -d "{\"deviceId\":\"device-$(printf %04d $i)\"}" & done; wait
curl -s localhost:3000/api/session
```

Expected result: exactly one `"isJackpot":true`, at position 7; 20 × 6m, 30 × 3m, and 50 + 29 fallback × 1m; and 9 unwraps carrying a `bonusId` (3 of each).

## Project structure

```
app/
  page.tsx                 phone experience
  screen/page.tsx          projector
  preview/page.tsx         all states side by side
  admin/page.tsx           dashboard: drop controls, settings, offers, logo, leads + CSV
  api/...                  session, start, reset, unwrap, claim, logo, admin/{summary,leads,drop,settings,offers,logo}
components/
  phone/*                  PhoneApp (state machine) + presentational views
  projector/*              ProjectorScreen (logic), ProjectorView, ScaledStage
  admin/AdminDashboard.tsx the /admin page (+ DropControls, SettingsEditor, OffersEditor, LogoEditor)
  GiftBox.tsx Snow.tsx Logo.tsx Icons.tsx ui.tsx
lib/
  prizes.ts      prize inventory + rules config (defaults)
  settings.ts    host-editable settings (timer, jackpot, quantities, prize wording)
  allocate.ts    pure prize-picking rule
  store.ts       GiftStore interface + in-memory store (dev)
  store-redis.ts shared atomic store on Upstash Redis (Lua scripts)
  admin.ts       dashboard data + CSV builder
  api.ts         browser API client
  types.ts       API contract
  sound.ts       Web Audio synth
  useSession.ts  server-synced countdown hook
```
