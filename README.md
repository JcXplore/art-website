# [Studio Name]

An online gallery of original digital art. Artists sign up, upload JPG/PNG work (previews and thumbnails
are public; originals stay private), and visitors browse, like, share and add pieces to a cart.
Checkout is not built yet: the button reads "Checkout coming soon" and collects an email for a waitlist.
Next.js 15 + Supabase.

## Local setup

```sh
npm i
npx supabase start
cp .env.example .env.local     # fill in the keys printed by `npx supabase status`
npx supabase db reset          # applies the migrations in supabase/migrations and the demo seed.sql
npm run seed:artworks          # optional demo artworks, see below
npm run dev                    # http://localhost:3000
```

`.env.local` needs `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
and `NEXT_PUBLIC_SITE_URL` (`http://localhost:3000` locally).

## Tests

```sh
npm run typecheck
npm test                                              # unit tests
npm run test:db                                       # database (pgTAP) tests, needs `supabase start`
SUPABASE_LOCAL=1 npx vitest run tests/integration     # integration tests against local Supabase
npm run e2e                                           # Playwright, includes the axe accessibility spec
```

To run one Playwright spec: `npx playwright test tests/e2e/a11y.spec.ts --trace off`.

## Deploy

1. Create a Supabase project, then `npx supabase link --project-ref <ref>` and `npx supabase db push`
   (applies all migrations: init, newsletter, artists, featured, hardening, pending_uploads).
2. In Supabase Auth settings, enable email confirmations, set the Site URL to `https://<domain>` and add the
   redirect URL `https://<domain>/auth/callback` (it is used for both sign-up confirmations and password
   resets).
   **Set up custom SMTP before inviting real users.** Hosted Supabase's built-in email sender is for testing
   only: it sends a handful of emails per hour and only to your project's team members. Configure a
   provider such as Resend or Postmark under Authentication → Emails → SMTP Settings, using a sender on
   your own domain. Confirmation and password-reset links must be opened in the same browser the request
   was made from (the sign-in flow keeps a one-time code there); a link opened elsewhere lands on the
   sign-in page with a "That link didn't work" message.
3. Create a Vercel project from the GitHub repo with four environment variables:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` and
   `NEXT_PUBLIC_SITE_URL`. **Production must set `NEXT_PUBLIC_SITE_URL` to the real domain**
   (`https://<domain>`, no trailing slash); it is used for email confirmation links, share URLs and the
   Open Graph `metadataBase`. Left blank it falls back to `http://localhost:3000`.
4. Deploy.

Things to check on the deploy target:

- The corner watermark is drawn with the bundled Cormorant Garamond font (`assets/fonts/`, SIL Open Font
  License — see `assets/fonts/OFL.txt`), so it does not depend on fonts installed on the host. The font is
  shipped with the server functions through `outputFileTracingIncludes` in `next.config.ts`. After the first
  upload with a watermark, still check that the artist name shows on the preview.
- The Supabase free tier includes about 1 GB of storage. At the 150 MB per-artist limit that is only a
  handful of full accounts; upgrade the plan before inviting many artists.
- Replace the placeholder text on `/privacy` and `/terms` and the placeholder contact details before launch.

## Configuration

Everything lives in `lib/config.ts`: the site name (`siteConfig.name`, the only place it is set),
contact email and social links, currency (`currency`, single currency `USD`), the per-artist storage limit
(`artistStorageLimitBytes`, 150 MB), upload size and minimum dimensions, image sizes and featured counts.

## Credits

The home page hero uses Michelangelo, The Creation of Adam, c. 1512 (public domain, via Wikimedia Commons).
Hero images are built by `scripts/make-hero-images.ts`.
The watermark font is Cormorant Garamond by the Cormorant Project Authors, under the SIL Open Font License 1.1
(`assets/fonts/OFL.txt`).

## Demo data (removable)

`supabase/seed.sql` creates three clearly fake demo artists (`demo_ada`, `demo_bram`,
`demo_cleo`; password `demo-password-123`). After `npx supabase db reset`, add their demo
artworks — 16 generated gradient images titled "Demo study 01…16", plus a few likes — with:

```sh
npm run seed:artworks   # npx tsx --conditions=react-server scripts/seed-artworks.ts
```

The script skips itself if the demo artists already have artworks. To remove all demo data,
delete the `demo_` users in Supabase Auth (their profiles, artworks and likes cascade) and
their folders in the `originals` and `previews` storage buckets, or just reset the local database.
Don't run the seed script against production.
