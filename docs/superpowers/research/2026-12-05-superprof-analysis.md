# Genesis → "Superprof for art services": analysis + roadmap

## Context

The user wants Genesis to change direction. Today Genesis is a gallery where artists upload digital art and visitors like, share and add it to a cart. The new idea is a **marketplace for art services**, modelled on Superprof (a tutoring marketplace) but for any art form: painting, illustration, cosplay, sewing, crafts, and so on. Four asks:

1. Analyse Superprof as the reference (today's task: *"just analyse Superprof first… gonna do this tomorrow, remind me"*).
2. Rebrand to Genesis's own identity: **red, minimal but playful**.
3. More interactivity.
4. Two kinds of account: **artists** (service givers) and **clients** (service users).

Today's deliverable is the analysis and a plan. Building starts tomorrow.

Uncommitted work in the repo (made just before plan mode, not yet committed or pushed):
- the Gymnopédie music, a 3 MB re-encode at `public/audio/gymnopedie-no-1.mp3`
- `siteConfig.music` in `lib/config.ts`
- the footer credit in `components/layout/Footer.tsx` and its CSS
- the licence note in `public/images/CREDITS.md`

The 218 unit tests pass with these changes.

---

## 1. Superprof analysis

Source: my knowledge of Superprof's public site and model. Superprof's site isn't reachable from this environment yet. Tomorrow I can allow `www.superprof.com` and check the live pages before building (step 0 below).

### What it is
A two-sided marketplace. Tutors post a free "ad" for a subject. Students search by subject and place, then message a tutor to arrange lessons. Lessons happen at the tutor's place, the student's place, or online.

### Core flows

| Flow | How Superprof does it | What Genesis should take |
|---|---|---|
| **Search** | One big field, "What do you want to learn?", plus a location. Results are grouped by subject and city, e.g. "Guitar lessons in Manila". | "What do you want made or learned?" plus location/online. Pages per craft and city (good for search engines). |
| **Results** | Grid of tutor cards: photo, first name, **ad headline written by the tutor**, rating ★ and number of reviews, **hourly rate**, location or online, badges ("1st lesson free", "Ambassador"), response time. | Artist cards: photo, name, headline, craft, starting price, rating, badges. |
| **Filters** | Price range, online / at tutor's / at student's, rating, availability, "first lesson free", tutor qualifications. | Craft, service type (commission / lesson / workshop / alteration), price, remote / in person, delivery time, rating. |
| **Tutor profile ("ad")** | Headline, "About me", "About the lesson" (method, level, audience), rate and package discounts, location map, languages, reviews, response time and rate, number of students. | Artist profile with **portfolio first** (this is art), then services and prices, process, turnaround, reviews. |
| **Contact / booking** | The student sends a message describing their need. The tutor accepts. They agree on a time. Payment goes through Superprof in some countries, directly to the tutor in others. | A **request form** (brief, budget, deadline, reference images), then a chat, then a quote, then acceptance. |
| **Reviews** | Only students who actually had a lesson can review. Stars and text. | Only after a completed request. |
| **Trust** | Verified identity, phone, diplomas; badges; response-time display. | Verified artist badge, response time, portfolio, completed jobs. |
| **Teacher side** | Free to list. The ad editor steps through subject, headline, description, rate and location. Inbox, availability calendar. | Artist dashboard: services, portfolio, requests inbox, availability. |

### Business model
Listing is free for tutors. Students pay a monthly **"Student Pass"** to contact unlimited tutors (around €39/month in Europe), and tutors keep their rates. There are also premium visibility options for tutors.

For Genesis, a **commission fee per completed job**, taken through the platform with Stripe Connect, fits art commissions better than a subscription. Commissions are one-off, high-value jobs, and the platform holding payment until delivery protects both sides. The fee and payment model is the owner's decision; it's open question 2.

### Where art services differ from tutoring, and the design should too
- **Portfolio is the product.** Tutors sell credentials; artists sell their past work. Images lead everywhere.
- **Commissions are projects, not hourly slots.** Requests need a brief, reference images, a budget, a deadline, revisions and delivery. Lessons and workshops still fit the hourly-slot model.
- **Physical goods** (cosplay, sewing) need shipping or pickup, measurements and materials.

---

## 2. What changes in Genesis (recommended approach)

Keep the stack: Next.js 15, Supabase and Vercel. Keep these as they are:
- auth
- upload and image pipeline
- storage quota
- inline validation
- menu, footer, motion tokens and the marquee

Reframe the domain from "artworks for sale" to "**artists and their services**". The existing artwork upload becomes the **portfolio**.

### Accounts (feature 4)
- Sign-up starts with "I want to **hire / learn**" or "I'm an **artist**", which sets `profiles.role` to `client` or `artist`. One login form serves both; the role decides what each person sees after signing in.
- An artist can also hire. Make the role switchable later rather than requiring two accounts.
- Migration: add `role` to profiles. The signup trigger reads it from the sign-up metadata. Row-level security restricts portfolio and services to artists.

### New data
- **`crafts`:** a fixed list replacing `medium`: painting, illustration, digital art, cosplay, sewing & tailoring, crafts, photography, sculpture, calligraphy, music, other.
- **`services`:** belongs to an artist, with craft, type (commission / lesson / workshop / alteration), title, description, starting price, turnaround, remote or in person, location.
- **`requests`:** client to artist for a service, carrying the brief, budget, deadline, reference images (private bucket) and a status: sent → quoted → accepted → in progress → delivered → completed / cancelled.
- **`messages`** per request, updated live with Supabase Realtime.
- **`reviews`:** one per completed request.
- **Reuse:** `artworks` becomes portfolio pieces, and the existing like and share stay.

### Pages
- **Home:** hero with a search box ("What do you want made or learned?"), a scrolling row of crafts, featured artists (the marquee), how it works for clients and for artists, FAQ.
- **Search** (`/find`): the existing gallery filters adapted to crafts, service type, price, remote/in person and rating.
- **Artist profile:** portfolio, services with prices, reviews, "Request" button.
- **Request flow:** the request form, a thread page with chat and quote, and a dashboard for each role.

### Brand (feature 2): red, minimal, playful
- **Colours:** one confident Genesis red as the primary (proposed `#D7263D`; finalise from a swatch the owner picks), warm off-white ground, near-black ink. The cream and brown shift to neutrals.
- **Shapes and type:** rounded radii on cards and buttons (12–16px). Keep Italiana for big display moments, and add a friendlier sans for the UI.
- **Playful but minimal:** small illustrated craft icons, red highlights, cheerful empty states, playful copy. No clutter.
- **The Creation of Adam hero:** keep it, or replace it with a playful red hero. That's the owner's call (open question 3).

### Interactivity (feature 3)
- **Search:** live search with instant results and filters that update as you type or tap.
- **Craft chips:** tapping one filters the results with a quick shared-layout animation.
- **Hover previews:** hovering an artist card previews their portfolio.
- **Request builder:** a step-by-step form (brief → references → budget → date) with a progress indicator.
- **Live chat:** messages arrive in real time, with typing feedback.
- **Small delights:** a like heart burst, and a red confetti-free success "stamp" when a request is accepted.
- **Rules:** everything follows the existing motion tokens and Emil's rules (short, ease-out, reduced-motion fallbacks).

### Build order
0. **Recon:**
   - allow `www.superprof.com` and confirm the analysis against the live site
   - get the owner's answers to the open questions
   - commit the music work
1. **Brand pass:** red tokens, radii, UI font. This is low-risk and changes everything visibly.
2. **Roles and sign-up:** client / artist choice and dashboards.
3. **Crafts, services, artist profile and search.**
4. **Requests, messages (Realtime) and reviews.**
5. **Payments:** Stripe Connect. Only after the owner chooses the model; the Stripe skill is noted in the design spec.

Each step goes through the same brainstorm → spec → plan → reviewed build process as before, with tests.

---

## 3. Open questions for the owner (tomorrow)
1. **Which services first?** Commissions only, or also lessons and workshops like Superprof?
2. **How does Genesis earn?** A fee per job paid through the site (my recommendation), a client subscription like Superprof's Student Pass, or free to start?
3. **The hero:** keep *The Creation of Adam*, or a new playful red look?
4. **The current gallery:** do the public-domain paintings and the "buy digital copies" cart stay? Or does the cart go, with artworks becoming portfolio pieces only?
5. **Where are users?** Philippines-first (₱, local cities) or worldwide (USD)?

---

## Reminder
After this plan is approved, schedule a reminder for **tomorrow morning** that brings back this analysis and the open questions. It uses `send_later`, which can't run in plan mode.

## Verification
- **Analysis:** checked against superprof.com in step 0, noting any differences.
- **Each build step:**
  - unit tests (Vitest), database tests (pgTAP), integration tests and browser tests (Playwright), the same as the current suite
  - an accessibility scan on new pages
  - checks at 360px and on desktop
  - screenshots sent to the owner before pushing `main`
