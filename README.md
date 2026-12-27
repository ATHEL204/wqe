# eventora.

Everything your event needs, in one place. A multi-vendor event services marketplace for Nigeria.
All vendors, prices and reviews in the seed data are fictional.

## Run it
Needs Node 22+ and a PostgreSQL database (a free Neon or Supabase one works).

    npm install
    cp .env.example .env      # fill in DATABASE_URL, AUTH_SECRET, SEED_ADMIN_PASSWORD
    npm run db:push           # create the tables
    npm run db:seed           # WIPES the database, then adds 30 demo vendors
    npm run dev               # http://localhost:3000

Demo logins: `customer@eventora.test` and `vendor@eventora.test`, password `demo1234`.
Admin: `admin@eventora.test`, password is your `SEED_ADMIN_PASSWORD`.

## Deploy (Vercel)
1. Push to GitHub and import the repo in Vercel.
2. Add `DATABASE_URL`, `AUTH_SECRET` and `DEMO_MODE=true` as environment variables.
3. Run `npm run db:push` and `npm run db:seed` once from your computer, with `.env` pointing at the hosted database.

Demo logins are public: anyone can change that demo data. Re-seed to reset it.

## Built
- Customer, vendor and admin roles (Auth.js)
- Vendor search, filters, pagination and profiles
- Booking requests with row-locked conflict prevention (`lib/booking.ts`)
- Events, budget planner and suggestions within budget
- Vendor services, blocked dates and earnings summary
- Reviews, saved vendors, vendor approval

## Not built yet
- Paystack payments (vendors mark payment received by hand)
- Messaging and notifications
- Cloudinary portfolio uploads (covers are generated patterns)
- Settings pages, revenue chart, admin dispute handling
- Login rate limiting, email verification and password reset. Add these before real users.

## Differences from the blueprint
- Forms use Next.js server actions instead of REST endpoints. Paystack will need `/api/webhooks/paystack`.
- UI components are hand-written Tailwind rather than Shadcn.
- A vendor's capacity is stored on the profile; dates they can't work are stored as blocked slots.

## Tests
`npm test` runs the booking conflict and permission checks against a seeded local database.
