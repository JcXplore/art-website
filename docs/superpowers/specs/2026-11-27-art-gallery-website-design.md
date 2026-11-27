# Art Gallery Website — Design

Status: draft for owner approval · 2026-11-27 (rev 2: buying model + upload limits decided)

## 1. Intent — what this is and why

An online gallery where **artists upload digital artwork (JPG/PNG images)** and
**art lovers and people looking for inspiration** browse it, like it, share it
and add it to a cart for a future buying feature.

Its feel is borrowed from the mood of [the-boyd.com](https://the-boyd.com/), a
Dubai online gallery: quiet, luxurious, warm cream and cloud tones, very large
thin display type, generous whitespace, slow scroll animations. We take the
*mood*, not the site: no copied layout pixel-for-pixel, no copied text, logo,
photos or paid fonts.

The signature of our version is Michelangelo's **The Creation of Adam**
(public domain) on the landing page: a close-up of the two nearly-touching hands
as the hero ("Where art … begins").

### Who it serves
- **Artists**: want their work seen in a setting that flatters it, and a
  portfolio page that's theirs.
- **Art enthusiasts**: browse and enjoy.
- **Inspiration seekers**: wander, like, and collect what moves them.

### Success looks like
Artists sign up and upload; visitors come back to browse, like and share; the
site feels like a gallery, not a template.

## 2. Goals, non-goals, anti-goals

**Goals (this build)**
- Landing page (introduction to the site) built on mockup Direction A.
- Gallery: browse all artworks, filter, open a piece.
- Free accounts; artists upload images with details; artist profile pages.
- Like, share, add-to-cart on artworks.
- Original files protected; only previews are public.
- Works well on phones.

**Non-goals (later)**
- Real purchasing: checkout, payments, payouts to artists, downloads of
  originals after purchase. **Decided model: a purchase buys an unlimited
  digital copy** — anyone can buy the same artwork, nothing is ever "sold
  out", no editions (limited editions may come much later). The cart and data
  model are built for this so buying only replaces the checkout step.
- Comments, following artists, messaging.
- File types other than JPG/PNG.
- Admin curation tools (featured content is automatic).

**Anti-goals (would be a failure even if it works)**
- Looks like a generic template / generic AI site.
- Feels like a copy of the BOYD (its fonts, photos, copy, logo).
- Originals leak: a public URL to an artist's full-quality file.
- Home page looks empty in the early weeks.

## 3. Constraints
- Images are **JPG/PNG only**, max **10 MB**, min **1200 px** on the long side
  (owner chose to stay on the free tier longer; raise later if needed).
- **Per-artist storage limit** (originals + previews): **150 MB**, kept in one
  config value. Upload form shows usage and blocks uploads past the limit.
  *(Builder's-default number chosen by Claude; owner can change it.)*
- Supabase free tier ≈ 1 GB storage total → watch usage; moving to the paid
  plan is a later decision.
- Vercel function request bodies are limited (~4.5 MB), so **uploads go
  directly from the browser to Supabase Storage** (signed upload URL), and the
  preview/thumbnail is generated afterwards (server action or Edge Function
  reading from storage).
- Fonts must be free (Google Fonts); BOYD's Canela/Adieu/Love are licensed.
- The Creation of Adam image is public domain, sourced from Wikimedia Commons
  (`Michelangelo_-_Creation_of_Adam_(cropped).jpg`), stored in the repo.
- Start on free tiers (Supabase, Vercel). Owner creates those accounts at
  deploy time; everything must build and run locally before that.
- Site name is not decided yet → keep it in one config value, placeholder
  `[Studio Name]`.

## 4. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| **A ✅ chosen** | **Next.js (App Router, TypeScript) + Supabase** (Auth, Postgres, Storage) hosted on **Vercel** | One backend service for accounts, data and files incl. private storage; free tier; full control of custom look and animations; Stripe later is a well-worn path. |
| B | Next.js + separate services (e.g. Clerk + Neon + Cloudinary) | Each excellent, but three accounts/bills/key sets for no gain at this size. |
| C | Shopify / WordPress / Webflow | Fastest online, but built for one store owner — multi-artist uploads need paid plugins, and the BOYD-level custom feel fights the theme. Monthly fees. |

The owner picked **A**.

## 5. Visual design (decided)

Reference mockups: https://claude.ai/artifact/8Brx5t2F5HMHPp98wiZxRi —
**Direction A "The Touch"** chosen (B and C rejected).

- **Palette**: cream ground `#F3EEE6` (alt `#F6F2EB`), ink brown `#4E3D37`,
  deep brown headings `#3F302B`, muted label brown `#6B5850`, darkest
  `#2B201C`. Soft beige cloud tones `#E2D6C0` for textured backgrounds.
- **Type**: display **Italiana** (thin, all caps, very large, tight leading);
  body **Cormorant Garamond** (300/400, italic for accents); labels, nav and
  buttons **Syncopate** (11px, uppercase, ~0.12em tracking).
- **Buttons**: rectangular, no radius; solid brown with cream text, or 1px
  brown outline. Min 44px tall.
- **Motion** (GSAP + ScrollTrigger, Lenis smooth scroll): slow reveals of big
  headings, gentle parallax on the hero image, sideways drift on the featured
  carousel. Respect `prefers-reduced-motion`.
- **Hero (A)**: full-bleed crop of the two hands, cream vignette fading to the
  edges; "WHERE ART" above and "BEGINS" below, italic line "the space between
  two hands" in the gap; intro sentence bottom-left; buttons "Explore the
  gallery" / "Upload your art" bottom-right; small caption "Michelangelo, The
  Creation of Adam, c. 1512".
- **Nav**: Menu · Gallery · Artists | site name (centre) | Upload · Cart (n) ·
  Sign in / account. Collapses to a menu on phones.
- Headline copy in the mockups is a proposal; owner may change it.

## 6. Pages and behaviour

### Home (introduction)
1. **Hero**: Direction A.
2. **About / "We are"**: what the site is, why it exists, who it's for.
3. **Featured works**: carousel of the **most-liked artworks in the last 7
   days**; if fewer than the slot count (e.g. 8), top up with the **newest**
   uploads. Each card: image preview, title, artist, price/status, like,
   share, add-to-cart. Link "View gallery".
4. **Meet the artists**: artists whose works got the most likes in the last
   7 days, topped up with newest artists.
5. **For artists**: Create account → Upload → Share; button "Upload your art".
6. **FAQ**, tabs "Visitors" / "Artists".
7. **Footer**: socials, newsletter email, privacy policy, terms.

### Gallery
- Grid of all public artworks, newest first by default; sort by newest / most
  liked.
- Filter by medium and style tags (and colour if cheap to add — builder's call).
- Search by title or artist name.
- Paged or infinite scroll (builder's call).

### Artwork page
- Large preview, title, artist (link to profile), description, tags, price or
  status, like (with count), share, add-to-cart, report link.
- Proper Open Graph image/title so shared links show the artwork.

### Artist profile
- Name, avatar, short bio, links; grid of their artworks.

### Artists directory
- List/grid of artists.

### Account
- Sign up / sign in (email + password or magic link — builder's call; Supabase
  Auth). One account type: anyone can like and also upload.
- Edit profile.
- **My artworks**: upload, edit, delete.
- **Liked**: the user's liked artworks (their inspiration board).

### Upload
- Fields: image (JPG/PNG, ≤10 MB, ≥1200 px long side), title, description,
  **medium** (exactly one, fixed list), **style** (up to three, fixed list),
  optional price, availability status (`for sale` with
  price / `price on request` / `not for sale`), optional watermark (none /
  faint corner mark with artist name).
- Goes **live immediately** (no approval queue).

### Cart (future buying)
- Add/remove; shows listed prices and total.
- Only pieces with a price can be added; others show "Price on request" or
  "Not for sale".
- One line per artwork, **no quantity** (buying one copy is the only option);
  adding the same piece again does nothing.
- Works signed-out (stored in browser) and merges into the account on sign-in.
- Checkout button reads **"Checkout coming soon"** and collects an email to
  notify when buying opens.

### Like
- Heart on every artwork card and page with a count. Requires sign-in
  (signed-out click → sign-in prompt). One like per user per artwork; toggle.

### Share
- One button. Phones: native share sheet (Web Share API). Desktop: copy link,
  X, Facebook, Pinterest, WhatsApp. Shares the **artwork page link**, never the
  file.

### Report
- "Report" link on artwork pages stores a report (reason + optional note) for
  the owner to review in the Supabase dashboard. No admin UI in this build.

## 7. Image protection (decided)
- On upload, store the **original** in a **private** Supabase Storage bucket —
  never served publicly.
- Generate a **preview** (~1600 px long side, compressed, with watermark if
  chosen) and store it in a **public** bucket; plus a small thumbnail for grids.
  Only previews/thumbnails appear anywhere on the site or in share cards.
- Right-click save disabled on artwork images (light deterrent only).
- Future purchase = signed, short-lived download URL to the original.

## 8. Data (sketch — builder may refine)
- `profiles` (id = auth user, display name, handle, bio, avatar, links)
- `artworks` (id, artist_id, title, description, medium, styles[], price,
  currency, status [`for_sale` | `price_on_request` | `not_for_sale`],
  watermark, original_path, preview_path, thumb_path, width, height,
  file_bytes, created_at) — no sold/edition fields (unlimited copies).
- Medium and style values come from fixed lists (Postgres enum or lookup
  table — builder's call).
- `likes` (user_id, artwork_id, created_at) — unique pair
- `cart_items` (user_id, artwork_id, added_at)
- `checkout_waitlist` (email, created_at)
- `reports` (artwork_id, reporter_id nullable, reason, note, created_at)
- Row-level security: artists edit only their own artworks/profile; likes and
  cart only by their owner; everything public is read-only to visitors.

## 8b. Tag lists (Claude's call — owner may edit)
- **Medium** (one): Digital painting, Illustration, Photography, 3D render,
  Pixel art, Collage / mixed media, Graphic design, Other.
- **Style** (up to three): Abstract, Figurative, Portrait, Landscape,
  Surreal, Minimal, Fantasy, Classical, Pop, Dark, Botanical, Architectural.

## 9. Left to the builder
- Project structure, component breakdown, testing approach.
- Where preview generation runs (Next.js server action with `sharp`, or a
  Supabase Edge Function).
- Auth method details, pagination style, colour filter, exact carousel slot
  counts, currency (single default currency is fine).
- Free-font substitutes if Italiana/Syncopate pairing renders poorly at
  some sizes — keep the thin-display / wide-sans-label character.
- Seed/demo content for local development (clearly fake, removable).
- Skills worth installing when reaching those parts:
  `greensock/gsap-skills@gsap-scrolltrigger`, `supabase/agent-skills@supabase`,
  `vercel-labs/agent-skills@vercel-react-best-practices`,
  `vercel-labs/agent-skills@web-design-guidelines`; later
  `stripe/ai@stripe-best-practices` for buying.

## 10. Open items for the owner
- Site name (placeholder `[Studio Name]`).
- Final headline and about-us copy.
