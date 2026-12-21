# კორპუსი · Korpusi

A responsive website for an apartment building, for desktop and mobile browsers: shared fund, expenses with receipts, payment status per
apartment, maintenance issues with photos, and ranked suggestions for improvements. Georgian and English. Next.js (App Router) + MongoDB.

## Run locally

```
npm install
npm run dev
```

Open http://localhost:3000 in your browser and use **Enter as Resident** or **Enter as Chairperson**.

No database is needed: while `MONGODB_URI` is empty, development uses temporary in-memory data from
`data.json`, which resets on every restart. To use MongoDB, copy `.env.example` to `.env.local` and fill it in.
An empty database is seeded automatically on first use.

| Command | What it does |
|---|---|
| `npm test` | Tests the billing, date, seed and suggestion ranking rules |
| `npm run build` | Production build |
| `npm run seed` | Seeds the `MONGODB_URI` database if it is empty |
| `npm run seed -- --reset` | **Deletes all app data** in that database, then seeds it again |
| `npm run make-chairperson -- <email>` | Promotes a signed-up account |

## Deploy to Vercel

**Without a database:** import the repository and deploy; no settings are needed. The site then runs as a demo from
`data.json`: only the demo buttons work, and changes are temporary and can differ between visitors.

**With MongoDB (required for real use):**

1. Create a free MongoDB Atlas cluster and a database user. Under Network Access, allow `0.0.0.0/0`
   (Vercel has no fixed IP addresses), so use a long random database password.
2. Push this folder to a Git repository and import it in Vercel.
3. Add environment variables: `MONGODB_URI`, `JWT_SECRET` (32+ random characters), and optionally `MONGODB_DB`.
   For a demo with saved data, also add `DEMO_MODE=true`.
4. Deploy. The first page view creates the indexes and loads the demo data.

**With a database, demo logins and simulated payments are off unless `DEMO_MODE=true`.** With it, anyone with the
link can enter as Chairperson and change the saved data, so use it only for a demo. For a real building, leave
`DEMO_MODE` empty, replace the contents of `data.json` before the first run, sign up, and promote yourself with
`make-chairperson` (this also approves your account). Later sign-ups wait for your approval on Overview. To show residents where to
pay, add `"bankAccount": { "recipient": "…", "iban": "…" }` to `building` in that file; without it they are told to
pay the chairperson or ask for the details.

## How it works

- `data.json`: demo data. Months and days are relative to the day of seeding, so the demo stays current.
- `src/lib/data.ts`: everything the browser receives. Private fields are removed here, not hidden in the UI.
- `src/actions/`: all changes. `guard.ts` checks the user and role on every call.
- `src/lib/billing.ts`: paid / pending / overdue. Unpaid months become overdue after the 15th (Tbilisi time).
- The fund balance is always calculated: opening balance + payments − expenses.
- Money is stored in tetri as whole numbers. Photos are shrunk in the browser and stored in MongoDB.

### Adding Google sign-in

Sign-in methods live in `src/lib/auth/providers/`. Add `google.ts` implementing `AuthProvider`, plus a callback
route that verifies Google's response, finds or creates the user through `identities`, and calls
`createSession(user._id)`. New Google users still need a step for the building code and apartment number.

## Not included yet

Real payments, password reset, email verification, sign-in rate limiting, notifications, and editing the
building, fee or apartments in the app.
