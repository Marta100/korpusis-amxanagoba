# კორპუსი · Korpusi

A responsive website for an apartment building, for desktop and mobile browsers: shared fund, expenses with receipts, payment status per
apartment, maintenance issues with photos, and ranked suggestions for improvements. Georgian and English. Next.js (App Router) + MongoDB.

## Run locally

```
npm install
npm run dev
```

Open http://localhost:3000, choose **Sign up**, then **Register a building**. You become its chairperson and get a
code for residents. Residents sign up with that code and wait for your approval on Overview.

While `MONGODB_URI` is empty, development uses an empty temporary database that resets on every restart. To keep data,
copy `.env.example` to `.env.local` and fill in `MONGODB_URI` and `JWT_SECRET`.

| Command | What it does |
|---|---|
| `npm test` | Tests the billing, date, sign-in and new-building rules |
| `npm run build` | Production build |
| `npm run make-chairperson -- <email>` | Makes an existing resident a chairperson of their building |

## Deploy to Vercel

1. Create a free MongoDB Atlas cluster and a database user. Under Network Access, allow `0.0.0.0/0`
   (Vercel has no fixed IP addresses), so use a long random database password.
2. Push this folder to a Git repository and import it in Vercel.
3. Add environment variables: `MONGODB_URI`, `JWT_SECRET` (32+ random characters), and optionally `MONGODB_DB`.
4. Deploy. The database starts empty; the first use creates the indexes.

## How it works

- `src/lib/data.ts`: everything the browser receives. Private fields are removed here, not hidden in the UI.
- `src/actions/`: all changes. `guard.ts` checks the user and role on every call.
- `src/lib/billing.ts`: paid / pending / overdue. Unpaid months become overdue after the building's due day (Tbilisi time).
- The fund balance is always calculated: opening balance + payments − expenses.
- Money is stored in tetri as whole numbers. Photos are shrunk in the browser and stored in MongoDB.

### Adding Google sign-in

Sign-in methods live in `src/lib/auth/providers/`. Add `google.ts` implementing `AuthProvider`, plus a callback
route that verifies Google's response, finds or creates the user through `identities`, and calls
`createSession(user._id)`. New Google users still need a step for the building code and apartment number.

## Not included yet

Online payments, password reset, email verification, limits on how many buildings or accounts can be created,
notifications, and editing the building, fee or apartments in the app.
