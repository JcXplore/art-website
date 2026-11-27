# Art Gallery Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** An online gallery where artists upload JPG/PNG artwork and visitors browse, like, share and add pieces to a cart (checkout "coming soon"), in a quiet cream-and-brown gallery style with Michelangelo's *Creation of Adam* as the landing hero.

**Architecture:** One Next.js App Router app (TypeScript, server components + server actions) on Vercel. Supabase provides Auth, Postgres (with row-level security) and Storage: a private `originals` bucket and a public `previews` bucket. Browsers upload originals straight to Storage via signed upload URLs; a server action then makes the watermarked preview + thumbnail with `sharp` and inserts the artwork row.

**Tech Stack:** Next.js 15 (App Router) · React 19 · TypeScript (strict) · CSS Modules + global CSS tokens · `next/font/google` · Supabase (`@supabase/supabase-js` v2, `@supabase/ssr`, Supabase CLI for local dev/migrations/pgTAP) · `sharp` · `zod` · GSAP 3 + ScrollTrigger · `lenis` · Vitest + Testing Library (jsdom) · Playwright (pre-installed; always `--trace off`) · `@axe-core/playwright`.

**Spec:** `docs/superpowers/specs/2026-11-27-art-gallery-website-design.md` (read it first; mockup Direction A: https://claude.ai/artifact/8Brx5t2F5HMHPp98wiZxRi, artboard "A — The Touch").

## Global Constraints

- Uploads: **JPG/PNG only**, max **10 MB** (10 × 1024 × 1024 bytes), min **1200 px** on the long side.
- Per-artist storage limit **150 MB** (originals + previews + thumbs), one config value.
- Preview **1600 px** long side (never upscaled), JPEG; thumbnail **480 px** long side. Only previews/thumbs are ever public; originals live in the private `originals` bucket and are never given a public URL.
- Watermark modes: `none` | `corner` (faint artist name, bottom-right).
- Buying model: unlimited digital copies — no sold/edition/quantity fields anywhere. Cart = one line per artwork.
- Artwork status: `for_sale` (requires price) | `price_on_request` | `not_for_sale`. Only `for_sale` pieces can be added to the cart.
- Mediums (exactly one): Digital painting, Illustration, Photography, 3D render, Pixel art, Collage / mixed media, Graphic design, Other.
- Styles (up to three): Abstract, Figurative, Portrait, Landscape, Surreal, Minimal, Fantasy, Classical, Pop, Dark, Botanical, Architectural.
- Featured: most-liked in the last **7 days**, topped up with newest; **8** works, **6** artists.
- Uploads go live immediately; likes require sign-in; cart works signed-out (localStorage) and merges on sign-in.
- Checkout button text: **"Checkout coming soon"**, collects an email into `checkout_waitlist`.
- Share shares the **artwork page URL**, never an image file URL.
- Palette: cream `#F3EEE6`, cream-alt `#F6F2EB`, ink `#4E3D37`, heading `#3F302B`, label `#6B5850`, darkest `#2B201C`, cloud `#E2D6C0`. Fonts: Italiana (display), Cormorant Garamond 300/400 + italics (body), Syncopate 400/700 (labels/nav/buttons, 11px, uppercase, 0.12em). Buttons square-cornered, ≥44 px tall.
- Motion respects `prefers-reduced-motion` (no GSAP/Lenis animation when reduced).
- Site name lives only in `siteConfig.name`, placeholder `"[Studio Name]"`. Single currency `USD` (Claude's call; one config value).
- No BOYD assets, copy, logo or paid fonts. Creation of Adam image is public domain from Wikimedia Commons, credited "Michelangelo, The Creation of Adam, c. 1512".
- Every page works at 360 px wide with no horizontal scroll.

## Review Focus

1. **Phone photos with EXIF rotation** — a portrait photo shot on a phone must not appear sideways in preview/thumb; pinned in Task 4 (`renderPreview` auto-rotates).
2. **Originals smaller than 1600 px** (e.g. 1300 px) — preview stays 1300 px, not upscaled; pinned in Task 4.
3. **Transparent PNGs** — preview background is cream `#F3EEE6`, not black; pinned in Task 4.
4. **Spoofed files** (a `.png` that is not an image, or a file whose real dimensions are under 1200 px despite client checks) — `finalizeArtwork` rejects it and deletes the uploaded original so it doesn't eat quota; pinned in Task 5.
5. **Artwork deleted while sitting in someone's cart** — cart silently drops it and the total stays correct; deleting an artwork also removes its storage files and frees quota; pinned in Tasks 8 and 11.

---

## File Structure

```
app/
  layout.tsx                    fonts, tokens, Header, Footer, CartProvider, MotionProvider
  globals.css                   tokens (CSS vars), resets, typography utilities
  page.tsx                      Home (Task 12)
  gallery/page.tsx              (Task 9)
  artwork/[id]/page.tsx         (Task 10) + opengraph via generateMetadata
  artists/page.tsx, artists/[handle]/page.tsx   (Task 11)
  cart/page.tsx                 (Task 8)
  upload/page.tsx               (Task 5)
  account/page.tsx, account/artworks/page.tsx, account/artworks/[id]/edit/page.tsx, account/liked/page.tsx  (Task 11)
  sign-in/page.tsx, sign-up/page.tsx, auth/callback/route.ts, auth/sign-out/route.ts  (Task 3)
  privacy/page.tsx, terms/page.tsx  (Task 13, placeholder copy)
components/
  layout/Header.tsx, MobileMenu.tsx, Footer.tsx           (Task 6)
  artwork/ArtworkImage.tsx, ArtworkCard.tsx, LikeButton.tsx, ShareButton.tsx, AddToCartButton.tsx, PriceTag.tsx  (Tasks 6–7)
  home/Hero.tsx, About.tsx, FeaturedCarousel.tsx, MeetArtists.tsx, ForArtists.tsx, Faq.tsx  (Task 12)
  motion/MotionProvider.tsx, Reveal.tsx                    (Task 12)
lib/
  config.ts                     siteConfig (Task 1)
  taxonomy.ts                   MEDIUMS, STYLES (Task 1)
  supabase/server.ts, client.ts, admin.ts, middleware.ts, types.ts  (Tasks 2–3)
  upload/validate.ts, quota.ts, actions.ts                 (Task 5)
  images/preview.ts                                        (Task 4)
  data/artworks.ts, artists.ts                             (Tasks 7, 9, 11)
  gallery/params.ts                                        (Task 9)
  likes/actions.ts                                         (Task 7)
  share/targets.ts                                         (Task 7)
  cart/cart.ts, CartProvider.tsx, actions.ts               (Task 8)
  reports/actions.ts                                       (Task 10)
middleware.ts                                              (Task 3)
supabase/
  config.toml, migrations/20261127000000_init.sql, 20261127000300_featured.sql, seed.sql
  tests/*.test.sql (pgTAP)
public/images/creation-of-adam-hands.jpg, creation-of-adam.jpg   (Task 12)
tests/unit/**.test.ts(x)   (Vitest)      e2e/*.spec.ts   (Playwright)
```

Shared types (defined in Task 2 `lib/supabase/types.ts` re-exports, used everywhere):

```ts
type Medium = 'digital_painting'|'illustration'|'photography'|'render_3d'|'pixel_art'|'collage_mixed'|'graphic_design'|'other'
type Style = 'abstract'|'figurative'|'portrait'|'landscape'|'surreal'|'minimal'|'fantasy'|'classical'|'pop'|'dark'|'botanical'|'architectural'
type ArtworkStatus = 'for_sale'|'price_on_request'|'not_for_sale'
type WatermarkMode = 'none'|'corner'
type ArtworkCard = { id: string; title: string; artistId: string; artistName: string; artistHandle: string;
  previewUrl: string; thumbUrl: string; width: number; height: number; price: number|null; currency: string;
  status: ArtworkStatus; medium: Medium; styles: Style[]; likeCount: number; createdAt: string }
type ArtistCard = { id: string; handle: string; displayName: string; avatarUrl: string|null; bio: string|null; artworkCount: number }
```

---

### Task 1: Project scaffold, design tokens, config and test tooling

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `vitest.setup.ts`, `playwright.config.ts`, `.gitignore` (include `.superpowers/`, `.env*.local`), `.env.example`
- Create: `app/layout.tsx`, `app/globals.css`, `app/page.tsx` (temporary: renders `siteConfig.name`)
- Create: `lib/config.ts`, `lib/taxonomy.ts`
- Test: `tests/unit/taxonomy.test.ts`, `tests/unit/layout.test.tsx`

**Interfaces:**
- Produces: `siteConfig` = `{ name: '[Studio Name]', description: string, currency: 'USD', uploadMaxBytes: 10485760, uploadMinLongSide: 1200, artistStorageLimitBytes: 157286400, previewLongSide: 1600, thumbLongSide: 480, featuredCount: 8, featuredArtistsCount: 6, featuredWindowDays: 7, galleryPageSize: 24, maxStyles: 3 }` (as const).
- Produces: `MEDIUMS: readonly {value: Medium; label: string}[]`, `STYLES: readonly {value: Style; label: string}[]`, `mediumLabel(m: Medium): string`, `styleLabel(s: Style): string`, `isMedium(x: string): x is Medium`, `isStyle(x: string): x is Style`.
- Produces CSS vars in `globals.css`: `--cream --cream-alt --ink --heading --label --darkest --cloud`, `--font-display --font-body --font-label` (set by `next/font` variables on `<html>`), utility classes `.display` (Italiana, uppercase, line-height 0.9), `.label` (Syncopate 11px uppercase 0.12em), `.btn` / `.btn--solid` / `.btn--outline` (min-height 44px, padding 0 22px, no radius).

- [ ] **Step 1:** Scaffold with `npx create-next-app@15 . --ts --app --eslint --no-tailwind --src-dir=false --import-alias "@/*" --use-npm` (repo already has `docs/`; keep it). Add deps: `@supabase/supabase-js @supabase/ssr sharp zod gsap lenis`; dev deps: `vitest @vitejs/plugin-react jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event @playwright/test@<version matching the pre-installed playwright> @axe-core/playwright supabase`. Scripts: `test` = `vitest run`, `test:db` = `supabase test db`, `e2e` = `playwright test --trace off`, `typecheck` = `tsc --noEmit`.
- [ ] **Step 2: Write failing tests**

```ts
// tests/unit/taxonomy.test.ts
expect(MEDIUMS.map(m => m.label)).toEqual(['Digital painting','Illustration','Photography','3D render','Pixel art','Collage / mixed media','Graphic design','Other'])
expect(STYLES.map(s => s.label)).toEqual(['Abstract','Figurative','Portrait','Landscape','Surreal','Minimal','Fantasy','Classical','Pop','Dark','Botanical','Architectural'])
expect(isMedium('photography')).toBe(true); expect(isMedium('oil')).toBe(false)
expect(siteConfig.uploadMaxBytes).toBe(10 * 1024 * 1024)
expect(siteConfig.artistStorageLimitBytes).toBe(150 * 1024 * 1024)
```
```tsx
// tests/unit/layout.test.tsx — render <Home/> ; expect(screen.getByText('[Studio Name]')).toBeInTheDocument()
```
- [ ] **Step 3:** Run `npm test` → FAIL (modules missing).
- [ ] **Step 4:** Implement `lib/config.ts`, `lib/taxonomy.ts`, `app/globals.css` tokens/utilities (body background `--cream`, color `--ink`, font `--font-body`), `app/layout.tsx` loading Italiana, Cormorant Garamond (300, 400, italic), Syncopate (400, 700) via `next/font/google` with CSS variables; `<html lang="en">`; metadata title from `siteConfig.name`.
- [ ] **Step 5:** Run `npm test && npm run typecheck && npm run build` → all pass.
- [ ] **Step 6:** Install skill for later tasks: `npx skills add vercel-labs/agent-skills@vercel-react-best-practices -g -y`.
- [ ] **Step 7:** Commit `feat: scaffold Next.js app with design tokens and config`.

---

### Task 2: Database schema, storage buckets, RLS (Supabase local)

**Files:**
- Create: `supabase/config.toml` (via `npx supabase init`), `supabase/migrations/20261127000000_init.sql`, `supabase/seed.sql`
- Create: `lib/supabase/types.ts` (generated `Database` type + the shared types listed above)
- Test: `supabase/tests/schema.test.sql`, `supabase/tests/rls.test.sql`

**Interfaces:**
- Produces enums `medium`, `style`, `artwork_status`, `watermark_mode`, `report_reason ('copyright','offensive','spam','other')` with the values in the shared types.
- Produces tables (all `id uuid default gen_random_uuid()` unless noted):
  - `profiles(id uuid pk references auth.users on delete cascade, handle citext unique not null check (handle ~ '^[a-z0-9_]{3,30}$'), display_name text not null, bio text, avatar_path text, links jsonb default '[]', created_at)`; trigger `handle_new_user` creates a profile on signup from `raw_user_meta_data.handle/display_name`.
  - `artworks(id, artist_id → profiles on delete cascade, title text not null (1–120), description text (≤2000), medium medium not null, styles style[] not null check cardinality ≤ 3, price numeric(10,2), currency text default 'USD', status artwork_status not null, watermark watermark_mode not null default 'none', original_path text not null, preview_path text not null, thumb_path text not null, width int, height int, stored_bytes bigint not null, created_at)`; check `status <> 'for_sale' or price > 0`.
  - `likes(user_id, artwork_id, created_at, primary key(user_id, artwork_id))`, `cart_items(user_id, artwork_id, added_at, pk(user_id, artwork_id))`, `checkout_waitlist(email citext unique, created_at)`, `reports(id, artwork_id, reporter_id nullable, reason report_reason, note text ≤1000, created_at)`.
  - View `artwork_cards` (security_invoker) exposing the `ArtworkCard` columns (snake_case) incl. `like_count` and artist `display_name`/`handle`.
  - Function `artist_storage_used(p_user uuid) returns bigint` = coalesce(sum(stored_bytes),0).
- Produces storage buckets: `originals` (private, 10 MB file limit, mime `image/jpeg,image/png`), `previews` (public). Path convention: originals `{userId}/{artworkId}.{jpg|png}`; previews `{userId}/{artworkId}-preview.jpg`, `{userId}/{artworkId}-thumb.jpg`.
- RLS: profiles/artworks/artwork_cards readable by all, writable by owner; likes & cart_items: owner only (select/insert/delete), but like counts come via the view; `checkout_waitlist` insert-only for anon/auth, no select; `reports` insert-only; storage `originals`: insert/select/delete only when `(storage.foldername(name))[1] = auth.uid()::text`; `previews`: public select, writes only by service role.

- [ ] **Step 0:** `npx skills add supabase/agent-skills@supabase -g -y`, then `npx supabase init` and `npx supabase start` (needs Docker; if the daemon is unavailable, stop and report — do not mock the DB).
- [ ] **Step 1: Write failing pgTAP tests** — `schema.test.sql`: `has_table` for all six tables, `has_view('artwork_cards')`, `enum_has_labels('public','medium', ARRAY[...8 values])`, `throws_ok` inserting an artwork with 4 styles, `throws_ok` status `for_sale` with null price. `rls.test.sql` (use `set local role authenticated; set local request.jwt.claims ...`): user B cannot update user A's artwork (0 rows), user B cannot select user A's likes or cart rows, anon can select `artwork_cards`, anon cannot select `checkout_waitlist`, anon cannot read objects in `originals`, user A cannot insert into `originals` under user B's folder.
- [ ] **Step 2:** `npm run test:db` → FAIL.
- [ ] **Step 3:** Write the migration; `seed.sql` creates 3 clearly fake demo artists (`demo_` handles) with no artworks (artworks are seeded by `scripts/seed-artworks.ts` in Task 5).
- [ ] **Step 4:** `npx supabase db reset && npm run test:db` → PASS. Generate types: `npx supabase gen types typescript --local > lib/supabase/database.types.ts`; `lib/supabase/types.ts` re-exports `Database` and declares the shared types.
- [ ] **Step 5:** Commit `feat: database schema, storage buckets and RLS`.

---

### Task 3: Supabase clients and authentication

**Files:**
- Create: `lib/supabase/server.ts`, `lib/supabase/client.ts`, `lib/supabase/admin.ts`, `lib/supabase/middleware.ts`, `middleware.ts`
- Create: `app/sign-in/page.tsx`, `app/sign-up/page.tsx`, `app/auth/callback/route.ts`, `app/auth/sign-out/route.ts`, `lib/auth/actions.ts`, `lib/auth/schema.ts`
- Test: `tests/unit/auth-schema.test.ts`, `e2e/auth.spec.ts`

**Interfaces:**
- Produces: `createServerSupabase(): Promise<SupabaseClient<Database>>` (cookie-based, `@supabase/ssr`), `createBrowserSupabase()`, `createAdminSupabase()` (service role, server-only; import `server-only`), `getCurrentUser(): Promise<{id: string; email: string; handle: string; displayName: string} | null>`.
- Produces: `signUpSchema` (zod: email, password ≥ 8, handle matching `^[a-z0-9_]{3,30}$`, displayName 1–60), `signUp(formData)`, `signIn(formData)` server actions returning `{ error?: string }`; on success redirect to `?next=` param or `/`.
- Auth method: email + password with Supabase email confirmation (Claude's call). Env: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL` (documented in `.env.example`).
- Middleware refreshes the session and redirects signed-out users from `/upload` and `/account/*` to `/sign-in?next=<path>`.

- [ ] **Step 1: Failing tests** — `auth-schema.test.ts`: rejects handle `"Ab"`, `"has space"`; accepts `"jane_doe"`; rejects 7-char password. `e2e/auth.spec.ts`: sign up (local Supabase has confirmations off via `config.toml` `enable_confirmations = false` for local only), lands signed in, header shows display name; visiting `/upload` signed out redirects to `/sign-in?next=%2Fupload`.
- [ ] **Step 2:** Run `npm test` and `npm run e2e -- auth` → FAIL.
- [ ] **Step 3:** Implement. Pages use the gallery look: centered narrow column, `.display` heading, labeled inputs (bottom-border-only fields, Cormorant 20px), `.btn--solid`; duplicate handle shows "That handle is taken".
- [ ] **Step 4:** Re-run → PASS. Commit `feat: Supabase auth with sign-up, sign-in and protected routes`.

---

### Task 4: Preview and thumbnail generation

**Files:**
- Create: `lib/images/preview.ts`
- Test: `tests/unit/preview.test.ts` (fixtures generated in-test with `sharp`, no binary fixtures committed)

**Interfaces:**
- Produces: `renderDerivatives(input: Buffer, opts: { watermark: WatermarkMode; artistName: string }): Promise<{ preview: Buffer; thumb: Buffer; width: number; height: number; format: 'jpeg'|'png' }>` — `width`/`height` are the original's after EXIF rotation; `format` is the detected input format.
- Throws `InvalidImageError` (exported class, `code: 'not_image'|'unsupported_type'|'too_small'`) when sharp can't read it, format isn't jpeg/png, or long side < `siteConfig.uploadMinLongSide`.
- Approach: `sharp(input).rotate()` → `flatten({ background: '#F3EEE6' })` → `resize({ width/height: siteConfig.previewLongSide, fit: 'inside', withoutEnlargement: true })` → for `corner` composite an SVG text of `artistName` (Cormorant-like serif fallback `Georgia, serif`, white at 35% opacity with 1px dark shadow, ~2.2% of long side, 2.5% inset bottom-right) → `jpeg({ quality: 82, mozjpeg: true })`. Thumb: same pipeline at `thumbLongSide`, watermark included, quality 78.

- [ ] **Step 1: Failing tests**
```ts
it('caps long side at 1600 and keeps aspect')        // 3000x2000 → preview meta 1600x1067
it('never upscales')                                  // 1300x1250 → preview 1300x1250
it('makes 480px thumb')                               // 3000x2000 → thumb 480x320
it('auto-rotates EXIF orientation 6')                 // 2000x1500 jpeg withMetadata({orientation:6}) → result width 1500, height 2000; preview 1200x1600
it('flattens transparent PNG onto cream')             // fully transparent 1500x1500 png → preview pixel (10,10) ≈ rgb(243,238,230) ±3
it('corner watermark changes only the corner')        // same input with 'none' vs 'corner': bottom-right 15% region differs, top-left 15% region identical
it('rejects non-images')                              // Buffer.from('not an image') → InvalidImageError code 'not_image'
it('rejects webp/gif')                                // webp input → 'unsupported_type'
it('rejects long side < 1200')                        // 1199x800 → 'too_small'
```
- [ ] **Step 2:** `npx vitest run tests/unit/preview.test.ts` → FAIL.
- [ ] **Step 3:** Implement per Interfaces.
- [ ] **Step 4:** Re-run → PASS. Commit `feat: preview and thumbnail generation with watermark`.

---

### Task 5: Upload flow (validation, quota, direct-to-storage, finalize) and upload page

**Files:**
- Create: `lib/upload/validate.ts`, `lib/upload/quota.ts`, `lib/upload/actions.ts`, `app/upload/page.tsx`, `app/upload/UploadForm.tsx` (client), `scripts/seed-artworks.ts`
- Test: `tests/unit/validate.test.ts`, `tests/unit/quota.test.ts`, `tests/integration/upload.test.ts` (Vitest against local Supabase, `describe.skipIf(!process.env.SUPABASE_LOCAL)`), `e2e/upload.spec.ts`

**Interfaces:**
- Consumes: `renderDerivatives`, `InvalidImageError` (Task 4); Supabase clients, `getCurrentUser` (Task 3); `siteConfig`, taxonomy (Task 1).
- Produces:
  - `validateFileMeta(meta: { type: string; size: number }): { ok: true } | { ok: false; error: 'unsupported_type' | 'too_large' }` (client + server).
  - `artworkFieldsSchema` (zod): `title` 1–120 trimmed, `description` ≤ 2000 optional, `medium` Medium, `styles` 0–3 unique Style, `status` ArtworkStatus, `price` number 1–1,000,000 with ≤ 2 decimals, required iff `status === 'for_sale'` and stripped otherwise, `watermark` WatermarkMode.
  - `quotaCheck(usedBytes: number, incomingBytes: number): { ok: boolean; remaining: number }` — estimates incoming stored size as `incomingBytes * 1.25` (original + derivatives).
  - Server action `createUploadTarget(meta: { type: string; size: number }): Promise<{ ok: true; artworkId: string; path: string; token: string } | { ok: false; error: 'auth'|'unsupported_type'|'too_large'|'quota' }>` — uses `storage.from('originals').createSignedUploadUrl(path)`.
  - Server action `finalizeArtwork(input: { artworkId: string; path: string; fields: unknown }): Promise<{ ok: true; id: string } | { ok: false; error: 'auth'|'invalid_fields'|'not_image'|'unsupported_type'|'too_small'|'quota'; fieldErrors?: Record<string,string> }>` — checks the path starts with the caller's id, downloads the original with the admin client, runs `renderDerivatives`, uploads preview/thumb to `previews`, inserts `artworks` with `stored_bytes = original + preview + thumb`. **On any failure after upload it deletes the original** (and any derivatives written).
- Upload page: drag-and-drop zone + file picker (`accept="image/jpeg,image/png"`), client-side checks (type, size, and long side ≥ 1200 via `createImageBitmap`) with plain-language errors ("This image is 900 px on its longest side — it needs to be at least 1200 px."), live preview, fields per schema (medium select, style checkboxes disabled after 3, status radio, price shown only for `for_sale`, watermark radio "None" / "Faint name in corner"), storage meter "X MB of 150 MB used". Uploads with `uploadToSignedUrl` showing progress, then calls `finalizeArtwork`, then redirects to `/artwork/{id}`.

- [ ] **Step 1: Failing unit tests** — `validate.test.ts`: `image/webp` → `unsupported_type`; `10*1024*1024 + 1` bytes → `too_large`; exactly 10 MB jpeg ok; schema: `for_sale` without price fails, `not_for_sale` with price → price stripped to `null`, 4 styles fails, duplicate styles fail, title of spaces fails. `quota.test.ts`: used 140 MB + incoming 8 MB → not ok; used 100 MB + 8 MB → ok, `remaining` = 150 MB − 100 MB.
- [ ] **Step 2: Failing integration tests** (`SUPABASE_LOCAL=1`): happy path creates row + 2 preview objects, original not publicly fetchable (`fetch(publicUrl('originals', path))` → 400/404); **text file uploaded as `.png` → `not_image` and original object deleted**; **1000×800 real PNG (client check bypassed) → `too_small` and original deleted**; path in another user's folder → `auth`; user at 149 MB used → `createUploadTarget` returns `quota`.
- [ ] **Step 3:** Run → FAIL. **Step 4:** Implement. **Step 5:** Run unit + integration → PASS.
- [ ] **Step 6:** `scripts/seed-artworks.ts` (run with `npx tsx`): uploads ~16 generated abstract gradient images (made with sharp, titled "Demo study 01…") through the same `renderDerivatives` + insert path for the seeded demo artists; adds a few likes. Document in README as removable demo data.
- [ ] **Step 7:** `e2e/upload.spec.ts`: signed-in user uploads a generated 2000×1500 JPEG, lands on its artwork page, sees title. Run → PASS. Commit `feat: artwork upload with direct storage upload and quota`.

---

### Task 6: Site chrome — header, mobile menu, footer, protected image

**Files:**
- Create: `components/layout/Header.tsx`, `components/layout/MobileMenu.tsx`, `components/layout/Footer.tsx`, `components/artwork/ArtworkImage.tsx` (+ `.module.css` each); Modify: `app/layout.tsx`
- Test: `tests/unit/header.test.tsx`, `tests/unit/artwork-image.test.tsx`

**Interfaces:**
- Consumes: `getCurrentUser`, `siteConfig`; `useCart().count` from Task 8 — until Task 8 lands, Header takes `cartCount` as a prop from a stub `CartCount` client component that Task 8 replaces.
- Produces: `<Header user={...|null} />` — grid: left nav "● Menu" (opens MobileMenu overlay on all sizes), "Gallery", "Artists"; center site name in Italiana 30px, letter-spacing 0.14em, uppercase, links `/`; right "Upload", "Cart (n)", "Sign in" or display name → `/account`. Below 900 px only "● Menu", name, "Cart (n)" remain; the rest move into MobileMenu. `variant: 'overlay' | 'solid'` prop (overlay = transparent over hero, used on Home).
- Produces: `<Footer />` — columns: E-mail (placeholder `hello@example.com` from `siteConfig.contactEmail`, add that key), Social (Instagram, WhatsApp links from config, placeholders), Newsletter (email input + "Send" → server action `joinNewsletter(email: string): Promise<{ ok: true } | { ok: false; error: 'invalid_email' }>` writing to new table `newsletter_signups(email citext unique, created_at)`, duplicates return ok); bottom row `© {year} {siteConfig.name}` · Privacy policy · Terms of use.
- Produces: `<ArtworkImage src alt width height sizes priority? />` — wraps `next/image`, `draggable={false}`, `onContextMenu` preventDefault, CSS `user-select: none; -webkit-touch-callout: none`. Remote pattern for the Supabase storage host added to `next.config.ts`.

- [ ] **Step 1: Failing tests** — header renders "Sign in" when `user=null`, display name when signed in, "Cart (2)" for count 2; MobileMenu opens on "● Menu" click, traps focus, closes on Escape; `ArtworkImage` contextmenu event is default-prevented and `draggable` is false.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (migration `20261127000200_newsletter.sql` + pgTAP line: anon can insert, cannot select). **Step 4:** `npm test && npm run test:db` → PASS. Commit `feat: header, footer, mobile menu and protected artwork image`.

---

### Task 7: Artwork card with like, share and add-to-cart

**Files:**
- Create: `components/artwork/ArtworkCard.tsx`, `LikeButton.tsx`, `ShareButton.tsx`, `AddToCartButton.tsx`, `PriceTag.tsx`; `lib/likes/actions.ts`; `lib/share/targets.ts`; `lib/data/artworks.ts` (row → `ArtworkCard` mapper + `getArtworkCardsByIds(ids: string[]): Promise<ArtworkCard[]>`, `getLikedIds(userId: string, ids: string[]): Promise<Set<string>>`)
- Test: `tests/unit/share-targets.test.ts`, `tests/unit/price-tag.test.tsx`, `tests/unit/like-button.test.tsx`, `tests/integration/likes.test.ts`

**Interfaces:**
- Produces: `toggleLike(artworkId: string): Promise<{ ok: true; liked: boolean; count: number } | { ok: false; error: 'auth' }>`.
- Produces: `shareTargets(url: string, title: string, imageUrl: string): { id: 'x'|'facebook'|'pinterest'|'whatsapp'; label: string; href: string }[]` (Pinterest uses `media=imageUrl` = the **preview** URL).
- Produces: `formatPrice(amount: number, currency: string): string` (Intl, no decimals when whole) and `<PriceTag status price currency />` → "$120" / "Price on request" / "Not for sale".
- Produces: `<ArtworkCard card={ArtworkCard} liked={boolean} />` — thumb (aspect kept, no crop; masonry-friendly), title (Cormorant 20px), artist link, PriceTag, row of LikeButton (heart + count), ShareButton, AddToCartButton (rendered only when `status === 'for_sale'`). Whole card image links to `/artwork/{id}`.
- LikeButton: optimistic toggle; on `error: 'auth'` shows a small popover "Sign in to like this piece" with link `/sign-in?next=<current path>` and reverts. `aria-pressed`, `aria-label="Like {title}"`.
- ShareButton: if `navigator.share` exists → `navigator.share({ title, url })`; else popover listing `shareTargets` + "Copy link" (clipboard, shows "Link copied"). URL = `${NEXT_PUBLIC_SITE_URL}/artwork/{id}`.
- AddToCartButton: uses `useCart()` (Task 8); label "Add to cart" / "In cart". Until Task 8, Task 7 includes a minimal `useCart` stub signature `{ ids: string[]; add(id): void; remove(id): void; has(id): boolean; count: number }` that Task 8 implements for real.

- [ ] **Step 1: Failing tests** — share targets contain url-encoded page URL and never the image URL except Pinterest `media`; `formatPrice(120,'USD')` → `"$120"`, `formatPrice(120.5,'USD')` → `"$120.50"`; PriceTag texts for all three statuses; LikeButton reverts and shows sign-in prompt when action returns `auth`; integration: toggle twice returns liked true/1 then false/0, unauthenticated returns `auth`.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: artwork card with like, share and add-to-cart`.

---

### Task 8: Cart (signed-out storage, merge on sign-in) and "Checkout coming soon"

**Files:**
- Create: `lib/cart/cart.ts`, `lib/cart/CartProvider.tsx`, `lib/cart/actions.ts`, `app/cart/page.tsx`, `app/cart/CartView.tsx`; Modify: `app/layout.tsx`, Header (real count)
- Test: `tests/unit/cart.test.ts`, `tests/unit/cart-view.test.tsx`, `e2e/cart.spec.ts`

**Interfaces:**
- Produces pure helpers: `addId(ids: string[], id: string): string[]` (no duplicates, append), `removeId(ids, id)`, `mergeCarts(local: string[], remote: string[]): string[]` (remote order first, then new local ids), `cartTotal(items: Pick<ArtworkCard,'price'|'status'>[]): number` (sums only `for_sale` prices), `reconcile(ids: string[], found: ArtworkCard[]): { items: ArtworkCard[]; missing: string[] }`.
- Produces `CartProvider` + `useCart()` = `{ ids, add, remove, has, count, clear }`. Signed out: localStorage key `cart:v1` (JSON array; all access wrapped in try/catch). Signed in: server actions `getCartIds(): Promise<string[]>`, `addCartItem(id)`, `removeCartItem(id)`, `mergeCart(localIds: string[]): Promise<string[]>`; on first render with a user and non-empty local cart → `mergeCart` then clear localStorage.
- Produces `joinCheckoutWaitlist(email: string): Promise<{ ok: true } | { ok: false; error: 'invalid_email' }>` (duplicate email still returns ok).
- Cart page: list (thumb, title, artist, price, Remove), total, button **"Checkout coming soon"** (disabled look but focusable) that reveals an email field "Tell me when buying opens" → waitlist; empty state "Your cart is empty" + link to Gallery. Missing artworks (deleted) are dropped from the stored cart via `reconcile`.

- [ ] **Step 1: Failing tests** — `addId(['a'],'a')` → `['a']`; `mergeCarts(['b','c'],['a','b'])` → `['a','b','c']`; `cartTotal` ignores non-`for_sale`; **`reconcile(['a','gone'], [cardA])` → items `[cardA]`, missing `['gone']`, and CartView renders total of only `cardA`**; `useCart` falls back to in-memory when localStorage throws. E2E: add two pieces signed out → `Cart (2)` → sign in → cart still 2 and persisted server-side; checkout button text exactly "Checkout coming soon"; waitlist email accepted.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: cart with sign-in merge and checkout waitlist`.

---

### Task 9: Gallery page — filters, search, sort, pagination

**Files:**
- Create: `lib/gallery/params.ts`, `app/gallery/page.tsx`, `app/gallery/Filters.tsx` (client), `app/gallery/Pagination.tsx`; Modify: `lib/data/artworks.ts`
- Test: `tests/unit/gallery-params.test.ts`, `tests/integration/gallery.test.ts`, `e2e/gallery.spec.ts`

**Interfaces:**
- Produces: `type GalleryParams = { medium?: Medium; styles: Style[]; q?: string; sort: 'newest'|'most_liked'; page: number }`, `parseGalleryParams(sp: Record<string, string|string[]|undefined>): GalleryParams` (invalid values dropped, page ≥ 1, q trimmed ≤ 80 chars), `toSearchParams(p: GalleryParams): URLSearchParams` (omits defaults).
- Produces: `getGalleryPage(p: GalleryParams): Promise<{ items: ArtworkCard[]; total: number; pageCount: number }>` — queries `artwork_cards`; `styles` filter = artwork contains **all** selected styles (`cs`); `q` = `ilike` on title or artist display name; sort `most_liked` = all-time `like_count desc, created_at desc`; page size `siteConfig.galleryPageSize`.
- Page: big `.display` title "Gallery", filter bar (medium select, style chips, search field, sort select) driving the URL (server-rendered, shareable); masonry-style CSS columns of `ArtworkCard`; numbered pagination; empty state "Nothing matches yet — try fewer filters." with "Clear filters".

- [ ] **Step 1: Failing tests** — `parseGalleryParams({medium:'oil', styles:['dark','nope'], page:'-3', sort:'x'})` → `{ styles:['dark'], sort:'newest', page:1 }`; round-trip `toSearchParams(parse(x))`; integration on seed data: medium filter returns only that medium; two styles returns only artworks having both; `q` matches artist name; `most_liked` order. E2E: choosing a style updates URL and results; layout has no horizontal scroll at 360 px.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: gallery with filters, search, sort and pagination`.

---

### Task 10: Artwork page, share metadata and report

**Files:**
- Create: `app/artwork/[id]/page.tsx`, `app/artwork/[id]/ReportDialog.tsx`, `app/artwork/[id]/not-found.tsx`, `lib/reports/actions.ts`; Modify: `lib/data/artworks.ts` (`getArtwork(id: string): Promise<(ArtworkCard & { description: string|null; artistBio: string|null }) | null>`)
- Test: `tests/unit/report-schema.test.ts`, `e2e/artwork.spec.ts`

**Interfaces:**
- Produces: `submitReport(input: { artworkId: string; reason: 'copyright'|'offensive'|'spam'|'other'; note?: string }): Promise<{ ok: true } | { ok: false; error: 'invalid' }>` (anyone may report; reporter_id set when signed in; note ≤ 1000).
- `generateMetadata`: title `"{title} by {artistName} — {siteConfig.name}"`, description = first 160 chars of description or "{medium} by {artist}", `openGraph.images = [previewUrl]` with width/height, `twitter.card = 'summary_large_image'`.
- Page layout: preview large on the left (ArtworkImage, priority), details right: title (Italiana), artist link, PriceTag, medium + styles as small labels, description, Like / Share / Add to cart row, "Report" text link → dialog (radio reasons, optional note, "Send report", success "Thanks — we'll take a look."). Below: "More from {artist}" (up to 4 cards). Invalid/unknown id → 404 page in site style.

- [ ] **Step 1: Failing tests** — report schema rejects unknown reason and 1001-char note. E2E: artwork page has `og:image` meta whose content contains `/previews/` and **not** `/originals/`; report dialog submits; unknown id returns 404.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: artwork detail page with share metadata and reporting`.

---

### Task 11: Artists, profiles and account area

**Files:**
- Create: `lib/data/artists.ts`, `app/artists/page.tsx`, `app/artists/[handle]/page.tsx`, `app/account/page.tsx` (+ `ProfileForm.tsx`), `app/account/artworks/page.tsx`, `app/account/artworks/[id]/edit/page.tsx`, `app/account/liked/page.tsx`, `lib/account/actions.ts`
- Test: `tests/integration/account.test.ts`, `e2e/account.spec.ts`

**Interfaces:**
- Produces: `getArtists(page: number): Promise<{ items: ArtistCard[]; pageCount: number }>` (artists with ≥ 1 artwork, newest first), `getArtistByHandle(handle: string): Promise<(ArtistCard & { links: {label: string; url: string}[] }) | null>`, `getArtistArtworks(artistId: string): Promise<ArtworkCard[]>`, `getLikedArtworks(userId: string): Promise<ArtworkCard[]>`.
- Produces server actions: `updateProfile(formData)` (display name 1–60, bio ≤ 500, up to 3 links with https URLs, avatar JPG/PNG ≤ 2 MB → `previews/{userId}/avatar.jpg` resized to 400 px), `updateArtwork(id: string, fields: unknown)` (uses `artworkFieldsSchema`; image not replaceable), `deleteArtwork(id: string): Promise<{ ok: true } | { ok: false; error: 'auth'|'not_found' }>` — deletes row **and** original + preview + thumb objects.
- Pages: Artists directory grid (avatar circle, name, count); profile (avatar, name in Italiana, bio, links, grid of works); Account (profile form, storage meter); My artworks (table/grid with Edit / Delete with confirm dialog); Liked ("Your inspiration board", grid, empty state linking to Gallery).

- [ ] **Step 1: Failing tests** — integration: **`deleteArtwork` removes the three storage objects and `artist_storage_used` drops by its `stored_bytes`**; user B cannot delete user A's artwork (`auth`); `updateArtwork` switching to `not_for_sale` clears price. E2E: edit profile bio shows on public profile; liked page lists a liked piece.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit `feat: artist profiles, directory and account area`.

---

### Task 12: Home page — Creation of Adam hero, sections, motion

**Files:**
- Create: `public/images/creation-of-adam-hands.jpg`, `public/images/creation-of-adam.jpg` (+ `public/images/CREDITS.md`), `components/home/Hero.tsx`, `About.tsx`, `FeaturedCarousel.tsx`, `MeetArtists.tsx`, `ForArtists.tsx`, `Faq.tsx`, `components/motion/MotionProvider.tsx`, `components/motion/Reveal.tsx`; `supabase/migrations/20261127000300_featured.sql`; Modify: `app/page.tsx`, `lib/data/artworks.ts`, `lib/data/artists.ts`
- Test: `supabase/tests/featured.test.sql`, `tests/unit/faq.test.tsx`, `tests/unit/motion.test.tsx`, `e2e/home.spec.ts`

**Interfaces:**
- Produces SQL: `featured_artworks(p_limit int default 8, p_days int default 7) returns setof artwork_cards` — artworks ranked by count of likes with `created_at > now() - p_days * interval '1 day'` desc then `created_at` desc, but only those with ≥ 1 recent like first; remaining slots filled by newest artworks not already included; no duplicates. `featured_artists(p_limit int default 6, p_days int default 7)` — same rule summing recent likes across each artist's works, topped up with newest artists who have ≥ 1 artwork.
- Produces: `getFeaturedArtworks(): Promise<ArtworkCard[]>`, `getFeaturedArtists(): Promise<ArtistCard[]>` (rpc).
- Image: download `https://upload.wikimedia.org/wikipedia/commons/5/5b/Michelangelo_-_Creation_of_Adam_%28cropped%29.jpg` (set a descriptive User-Agent; Wikimedia rate-limits). `creation-of-adam.jpg` = full, resized to 2000 px wide, q80. `creation-of-adam-hands.jpg` = crop centred on the gap between fingers at (37.7% x, 45% y) of the original, crop width 48% of original width, aspect ≈ 2.22:1, resized to 2400 px wide, q80. CREDITS.md: title, artist, date, source URL, "Public domain".
- Hero (Direction A, exact): full-bleed `creation-of-adam-hands.jpg` (`next/image` fill, priority, `object-position: center 46%`, opacity 0.9), radial cream vignette `ellipse 60% 55% at 50% 52%` from transparent (0%) → `rgba(243,238,230,.55)` (70%) → `.95` (100%); one `<h1>` with two block `<span>`s: "Where art" (Italiana, `clamp(64px, 11.7vw, 168px)`, uppercase, `--heading`) above the fingers and "begins" below, with a separate `<p>` italic Cormorant line "the space between two hands" positioned in the gap; intro sentence bottom-left ("A gallery for artists, collectors and anyone looking to be moved. Upload your work. Find your next inspiration."); buttons bottom-right "Explore the gallery" (solid → `/gallery`) and "Upload your art" (outline → `/upload`); caption centered bottom "Michelangelo, The Creation of Adam, c. 1512" in `.label` 9px. Header `variant="overlay"`. On phones: image `object-position` keeps both hands visible, text stacks, buttons full-width.
- Sections in order: About ("We are" split heading like the hero type, paragraph about the site — draft copy, owner will edit), FeaturedCarousel (title "Featured works", "View gallery" link, horizontal scroll-snap track of `ArtworkCard`s, prev/next buttons, keyboard scrollable), MeetArtists (6 avatars + names → profiles), ForArtists (three numbered steps "Create an account" / "Upload your work" / "Share it with the world" + "Upload your art" button), Faq (tabs "Visitors" / "Artists", accordion with `<button aria-expanded>`; 4 draft Q&As each, e.g. "Is it free to join?", "Who owns the art I upload?", "How do I protect my images?", "When can I buy art?"), Footer.
- Motion: `MotionProvider` (client) starts Lenis and registers ScrollTrigger only when `matchMedia('(prefers-reduced-motion: reduce)')` is false; `<Reveal>` fades/translates children up 24 px over 1.1 s once in view; hero image slow parallax (yPercent 8) and heading letter-spacing settle; carousel drifts 40 px on scroll. All disabled under reduced motion.

- [ ] **Step 0:** `npx skills add greensock/gsap-skills@gsap-scrolltrigger -g -y` and `npx skills add vercel-labs/agent-skills@web-design-guidelines -g -y`.
- [ ] **Step 1: Failing tests** — `featured.test.sql`: with 10 artworks where B has 3 likes this week, A has 1, C has 5 likes from 9 days ago → first two results are B, A, and the remaining 6 are newest others, C not ranked by its old likes, 8 total, no duplicates; with zero likes → 8 newest; with only 3 artworks → 3 rows. `faq.test.tsx`: switching to "Artists" tab shows artist questions; accordion toggles `aria-expanded`. `motion.test.tsx`: with reduced motion mocked true, `MotionProvider` does not construct Lenis (mock `lenis`, assert not called). `e2e/home.spec.ts`: hero `h1` accessible name is exactly "Where art begins" (the italic line sits outside the `h1` as a `<p>`); both hero buttons navigate; Featured shows 8 cards on seed data; no horizontal scroll at 360 px.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** `npm test && npm run test:db && npm run e2e -- home` → PASS.
- [ ] **Step 5:** Take 1440×900 and 390×844 screenshots of `/` (deviceScaleFactor 2) and compare by eye with mockup Direction A; fix spacing/type differences. Commit `feat: home page with Creation of Adam hero, featured sections and motion`.

---

### Task 13: Quality pass, legal placeholders, deploy guide

**Files:**
- Create: `app/privacy/page.tsx`, `app/terms/page.tsx` (clearly marked placeholder text for the owner to replace), `app/not-found.tsx`, `app/error.tsx`, `app/loading.tsx` (quiet "Loading…" in `.label`), `README.md`, `e2e/a11y.spec.ts`
- Modify: anything the checks below flag.

- [ ] **Step 1: Failing test** — `e2e/a11y.spec.ts`: axe on `/`, `/gallery`, one `/artwork/[id]`, `/artists`, `/cart`, `/sign-in`, `/upload` (signed in) reports **0 serious/critical** violations; every page has exactly one `h1`; at 360 px `document.documentElement.scrollWidth <= 360` on each.
- [ ] **Step 2:** Run → fix until PASS (common: contrast of `--label` on cream must stay ≥ 4.5:1 — `#6B5850` on `#F3EEE6` passes; don't lighten it).
- [ ] **Step 3:** README: what the site is; local setup (`npm i`, `npx supabase start`, copy `.env.example` → `.env.local` with keys from `supabase status`, `npx supabase db reset`, `npx tsx scripts/seed-artworks.ts`, `npm run dev`); tests (`npm test`, `npm run test:db`, `npm run e2e`); **deploy** — create Supabase project → `npx supabase link` → `npx supabase db push` → set Auth Site URL & redirect URL `https://<domain>/auth/callback` → create Vercel project from the GitHub repo with the four env vars → deploy; where to change the site name (`lib/config.ts`), storage limit, currency; removing demo data; Creation of Adam credit.
- [ ] **Step 4:** Full run: `npm run typecheck && npm test && npm run test:db && npm run e2e && npm run build` → all pass. Commit `chore: accessibility pass, legal placeholders and deploy guide`.

---

## Self-review notes

- Spec coverage: hero A (T12), about/featured/artists/for-artists/FAQ/footer (T12, T6), gallery + filters (T9), artwork page + OG + report (T10), profiles/directory/account/liked (T11), upload + fields + live immediately (T5), cart + coming-soon + waitlist (T8), like (T7), share (T7, T10), image protection (T2 buckets, T4, T5, T6), fixed taxonomies (T1, T2), 10 MB / 150 MB / 1200 px limits (T1, T5), free fonts & palette (T1), reduced motion (T12), phone width (T9, T12, T13), placeholder name (T1), skills (T1, T2, T12). Newsletter signup needed its own table (added in T6).
- Not built (spec non-goals): checkout/payments/payouts/original downloads, comments, follows, admin UI, non-JPG/PNG.
