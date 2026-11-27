begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- tables & view
select has_table('public', 'profiles', 'profiles table exists');
select has_table('public', 'artworks', 'artworks table exists');
select has_table('public', 'likes', 'likes table exists');
select has_table('public', 'cart_items', 'cart_items table exists');
select has_table('public', 'checkout_waitlist', 'checkout_waitlist table exists');
select has_table('public', 'reports', 'reports table exists');
select has_view('public', 'artwork_cards', 'artwork_cards view exists');

-- enums
select enum_has_labels('public', 'medium',
  array['digital_painting','illustration','photography','render_3d','pixel_art','collage_mixed','graphic_design','other'],
  'medium enum has the 8 mediums');
select enum_has_labels('public', 'style',
  array['abstract','figurative','portrait','landscape','surreal','minimal','fantasy','classical','pop','dark','botanical','architectural'],
  'style enum has the 12 styles');
select enum_has_labels('public', 'artwork_status', array['for_sale','price_on_request','not_for_sale'], 'artwork_status labels');
select enum_has_labels('public', 'watermark_mode', array['none','corner'], 'watermark_mode labels');
select enum_has_labels('public', 'report_reason', array['copyright','offensive','spam','other'], 'report_reason labels');

-- buckets
select results_eq(
  $$ select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'originals' $$,
  $$ values (false, 10485760::bigint, array['image/jpeg','image/png']::text[]) $$,
  'originals bucket is private, 10 MB, jpeg/png only');
select results_eq(
  $$ select public from storage.buckets where id = 'previews' $$,
  $$ values (true) $$,
  'previews bucket is public');

-- fixtures: signup trigger creates the profile
insert into auth.users (id, email, raw_user_meta_data)
values ('11111111-1111-1111-1111-111111111111', 'a@example.test',
        '{"handle":"artist_a","display_name":"Artist A"}');

select is((select display_name from public.profiles where id = '11111111-1111-1111-1111-111111111111'),
  'Artist A', 'handle_new_user creates a profile from signup metadata');

select throws_ok(
  $$ update public.profiles set handle = 'Bad Handle!' where id = '11111111-1111-1111-1111-111111111111' $$,
  '23514', null, 'handle must match ^[a-z0-9_]{3,30}$');

-- artworks constraints
select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, styles, status, original_path, preview_path, thumb_path, stored_bytes)
     values ('11111111-1111-1111-1111-111111111111', 'Four styles', 'illustration',
             array['abstract','pop','dark','minimal']::public.style[], 'not_for_sale', 'o', 'p', 't', 1) $$,
  '23514', null, 'at most three styles');

select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, stored_bytes)
     values ('11111111-1111-1111-1111-111111111111', 'No price', 'illustration',
             array['abstract']::public.style[], 'for_sale', null, 'o', 'p', 't', 1) $$,
  '23514', null, 'for_sale requires a price');

select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, styles, status, original_path, preview_path, thumb_path, stored_bytes)
     values ('11111111-1111-1111-1111-111111111111', '', 'illustration',
             array[]::public.style[], 'not_for_sale', 'o', 'p', 't', 1) $$,
  '23514', null, 'title must not be empty');

-- like count
insert into public.artworks (id, artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, width, height, stored_bytes)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'One', 'photography',
   array['landscape']::public.style[], 'for_sale', 25, 'o1', 'p1', 't1', 1600, 1200, 1000),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'Two', 'photography',
   array[]::public.style[], 'not_for_sale', null, 'o2', 'p2', 't2', 1600, 1200, 500);

select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, styles, status, price, currency, original_path, preview_path, thumb_path, stored_bytes)
     values ('11111111-1111-1111-1111-111111111111', 'Euro', 'illustration',
             array[]::public.style[], 'for_sale', 10, 'EUR', 'o', 'p', 't', 1) $$,
  '23514', null, 'currency must be USD');
select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, stored_bytes)
     values ('11111111-1111-1111-1111-111111111111', 'Zero', 'illustration',
             array[]::public.style[], 'not_for_sale', 0, 'o', 'p', 't', 1) $$,
  '23514', null, 'a price, when set, must be positive');

insert into public.likes (user_id, artwork_id)
values ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001');

select results_eq(
  $$ select like_count, artist_handle::text, artist_name from public.artwork_cards where id = 'aaaaaaaa-0000-0000-0000-000000000001' $$,
  $$ values (1::bigint, 'artist_a', 'Artist A') $$,
  'artwork_cards exposes like_count and artist name/handle');

select * from finish();
rollback;
