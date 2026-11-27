-- Initial schema: profiles, artworks, likes, cart, waitlist, reports,
-- storage buckets and row level security.

create extension if not exists citext with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.medium as enum (
  'digital_painting', 'illustration', 'photography', 'render_3d',
  'pixel_art', 'collage_mixed', 'graphic_design', 'other'
);

create type public.style as enum (
  'abstract', 'figurative', 'portrait', 'landscape', 'surreal', 'minimal',
  'fantasy', 'classical', 'pop', 'dark', 'botanical', 'architectural'
);

create type public.artwork_status as enum ('for_sale', 'price_on_request', 'not_for_sale');
create type public.watermark_mode as enum ('none', 'corner');
create type public.report_reason as enum ('copyright', 'offensive', 'spam', 'other');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  handle       extensions.citext not null unique
               check (handle::text ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 80),
  bio          text,
  avatar_path  text,
  links        jsonb not null default '[]'::jsonb,
  created_at   timestamptz not null default now()
);

create table public.artworks (
  id            uuid primary key default gen_random_uuid(),
  artist_id     uuid not null references public.profiles (id) on delete cascade,
  title         text not null check (char_length(title) between 1 and 120),
  description   text check (char_length(description) <= 2000),
  medium        public.medium not null,
  styles        public.style[] not null default '{}' check (cardinality(styles) <= 3),
  price         numeric(10, 2),
  currency      text not null default 'USD' check (currency = 'USD'),
  status        public.artwork_status not null,
  watermark     public.watermark_mode not null default 'none',
  original_path text not null,
  preview_path  text not null,
  thumb_path    text not null,
  width         int,
  height        int,
  stored_bytes  bigint not null check (stored_bytes >= 0),
  created_at    timestamptz not null default now(),
  constraint artworks_price_positive check (price is null or price > 0),
  constraint artworks_for_sale_needs_price check (status <> 'for_sale' or price is not null)
);

create index artworks_artist_id_idx on public.artworks (artist_id);
create index artworks_created_at_idx on public.artworks (created_at desc);

create table public.likes (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create index likes_artwork_id_idx on public.likes (artwork_id, created_at);

create table public.cart_items (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  added_at   timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create table public.checkout_waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      extensions.citext not null unique,
  created_at timestamptz not null default now()
);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  artwork_id  uuid not null references public.artworks (id) on delete cascade,
  reporter_id uuid references public.profiles (id) on delete set null,
  reason      public.report_reason not null,
  note        text check (char_length(note) <= 1000),
  created_at  timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Signup trigger: create a profile from the signup metadata
-- ---------------------------------------------------------------------------
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, handle, display_name)
  values (
    new.id,
    new.raw_user_meta_data ->> 'handle',
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), new.raw_user_meta_data ->> 'handle')
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Functions and the public card view
-- ---------------------------------------------------------------------------
-- Actual bytes stored for an artist (originals + previews/thumbs in their
-- folder), so files without an artwork row still count against the quota.
-- Only the artist themself or the service role get a real answer; anyone
-- else gets 0.
create function public.artist_storage_used(p_user uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint
  from storage.objects o
  where o.bucket_id in ('originals', 'previews')
    and (storage.foldername(o.name))[1] = p_user::text
    and (auth.role() = 'service_role' or p_user = auth.uid());
$$;

revoke execute on function public.artist_storage_used(uuid) from public, anon;
grant execute on function public.artist_storage_used(uuid) to authenticated, service_role;

-- Likes rows are owner-only under RLS, so a security-invoker view could not
-- count them for anyone else. This definer function returns only the
-- aggregate count for one artwork; it never reveals who liked what.
create function public.artwork_like_count(p_artwork uuid)
returns bigint
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::bigint from public.likes where artwork_id = p_artwork;
$$;

create view public.artwork_cards
with (security_invoker = true)
as
select
  a.id,
  a.title,
  a.artist_id,
  p.display_name as artist_name,
  p.handle       as artist_handle,
  a.preview_path,
  a.thumb_path,
  a.width,
  a.height,
  a.price,
  a.currency,
  a.status,
  a.medium,
  a.styles,
  public.artwork_like_count(a.id) as like_count,
  a.created_at
from public.artworks a
join public.profiles p on p.id = a.artist_id;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.artworks          enable row level security;
alter table public.likes             enable row level security;
alter table public.cart_items        enable row level security;
alter table public.checkout_waitlist enable row level security;
alter table public.reports           enable row level security;

-- profiles: public read, owner writes
create policy "profiles are public" on public.profiles
  for select to anon, authenticated using (true);
create policy "owner inserts profile" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));
create policy "owner updates profile" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- artworks: public read. Inserts happen only server-side with the service role
-- (which bypasses RLS), so storage paths and stored_bytes can't be forged.
-- Owners may update only the editable metadata columns and may delete.
revoke insert, update on public.artworks from anon, authenticated;
grant update (title, description, medium, styles, price, currency, status, watermark)
  on public.artworks to authenticated;

create policy "artworks are public" on public.artworks
  for select to anon, authenticated using (true);
create policy "owner updates artwork" on public.artworks
  for update to authenticated
  using (artist_id = (select auth.uid())) with check (artist_id = (select auth.uid()));
create policy "owner deletes artwork" on public.artworks
  for delete to authenticated using (artist_id = (select auth.uid()));

-- likes: owner only
create policy "owner reads likes" on public.likes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "owner adds like" on public.likes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "owner removes like" on public.likes
  for delete to authenticated using (user_id = (select auth.uid()));

-- cart_items: owner only, and only artworks that are for sale
create policy "owner reads cart" on public.cart_items
  for select to authenticated using (user_id = (select auth.uid()));
create policy "owner adds to cart" on public.cart_items
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.artworks a
      where a.id = artwork_id and a.status = 'for_sale'
    )
  );
create policy "owner removes from cart" on public.cart_items
  for delete to authenticated using (user_id = (select auth.uid()));

-- checkout_waitlist: insert only, never readable through the API
create policy "anyone joins waitlist" on public.checkout_waitlist
  for insert to anon, authenticated with check (true);

-- reports: insert only; a signed-in reporter can only report as themselves
create policy "anyone files report" on public.reports
  for insert to anon, authenticated
  with check (reporter_id is null or reporter_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Storage buckets and policies
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('originals', 'originals', false, 10485760, array['image/jpeg', 'image/png']),
  ('previews',  'previews',  true,  null,     null);

-- originals: {userId}/{artworkId}.{jpg|png}, private to the owner.
-- No insert policy: uploads go through signed upload URLs created server-side
-- with the service role, after the quota check (artist_storage_used).
create policy "owner reads originals" on storage.objects
  for select to authenticated
  using (bucket_id = 'originals' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "owner deletes originals" on storage.objects
  for delete to authenticated
  using (bucket_id = 'originals' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- previews: public read; writes only through the service role (bypasses RLS)
create policy "previews are public" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'previews');
