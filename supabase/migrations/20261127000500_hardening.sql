-- Hardening: column-level grants so clients can only write the columns the
-- app actually lets them edit, plus size limits enforced in the database.
--
-- Supabase grants table-wide privileges to anon/authenticated by default; RLS
-- only decides which ROWS a user may touch, not which COLUMNS.

-- profiles: owners edit display_name, bio and links only. handle, avatar_path,
-- avatar_updated_at and created_at are written by the signup trigger or the
-- server (service role) after the caller is verified.
revoke insert, update on public.profiles from anon, authenticated;
grant update (display_name, bio, links) on public.profiles to authenticated;
drop policy "owner inserts profile" on public.profiles;

alter table public.profiles
  add constraint profiles_bio_length check (char_length(bio) <= 500),
  add constraint profiles_links_max check (
    case when jsonb_typeof(links) = 'array' then jsonb_array_length(links) <= 3 else false end
  );

-- likes: created_at drives the "featured" ranking, so it is always server-set.
revoke insert on public.likes from anon, authenticated;
grant insert (user_id, artwork_id) on public.likes to authenticated;

-- cart_items: added_at orders the cart; server-set too.
revoke insert on public.cart_items from anon, authenticated;
grant insert (user_id, artwork_id) on public.cart_items to authenticated;

-- Waitlist and newsletter: the server actions write with the service role.
-- Direct PostgREST inserts would leak who is already signed up (409 on the
-- unique email), so clients get no insert path at all.
drop policy "anyone joins waitlist" on public.checkout_waitlist;
revoke insert on public.checkout_waitlist from anon, authenticated;
drop policy "anyone joins newsletter" on public.newsletter_signups;
revoke insert on public.newsletter_signups from anon, authenticated;
