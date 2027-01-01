# ბინათ მესაკუთრეთა ამხანაგობა · Apartment Owners’ Association

A responsive website for an apartment building, for desktop and mobile browsers: shared fund, expenses with receipts, payment status per
apartment, maintenance issues with photos, and ranked suggestions for improvements. Georgian and English. Next.js (App Router) + MongoDB.

## Run locally

```
npm install
npm run dev
```

Open http://localhost:3000, choose **Sign up**, then **Register a building**. You become its chairperson and get a
code for residents. Residents sign up with that code and wait for your approval on Overview. Select your name in the
header to edit the building details or deactivate a resident who moved out.

While `MONGODB_URI` is empty, development uses an empty temporary database that resets on every restart. To keep data,
copy `.env.example` to `.env.local` and fill in `MONGODB_URI` and `JWT_SECRET`.

| Command | What it does |
|---|---|
| `npm test` | Tests the billing, date, sign-in and new-building rules |
| `npm run build` | Production build |
| `npm run make-chairperson -- <email>` | Makes an existing resident a chairperson of their building |
| `npm run make-admin` | Opens the admin panel (`/admin`, every record of every building) to the one account named in `ADMIN_EMAIL` (`src/lib/types.ts`), and takes it out of its building |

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
- Service fee for using the site: the admin records each payment in the admin panel; `src/lib/service.ts` works out who has paid.
- Money is stored in tetri as whole numbers. Photos are shrunk in the browser and stored in MongoDB.

### Google sign-in

1. In Google Cloud Console, open **Google Auth Platform**, fill in the branding and choose the **External** audience.
2. Create a client of type **Web application** with these authorized redirect URIs:
   `http://localhost:3000/api/auth/google/callback` and `https://<your site>/api/auth/google/callback`.
3. Put its ID in `GOOGLE_CLIENT_ID` (`.env.local`, and Vercel for the live site). The client secret is not used.
4. Publish the app under **Audience**; until then only the test users listed there can sign in.

New Google users still choose a building and apartment, and residents still wait for approval. An email that already has
a password account is not linked to Google: password sign-ups do not prove who owns the address.

## Not included yet

Online payments, password reset, email verification, limits on how many buildings or accounts can be created,
notifications, handing the chairperson role over in the app, and changing the number of floors or apartments.
