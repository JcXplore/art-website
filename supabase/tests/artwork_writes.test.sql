begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(9);

-- fixtures (as postgres)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test', '{"handle":"user_a","display_name":"User A"}');

insert into public.artworks (id, artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, width, height, stored_bytes)
values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A work', 'illustration',
        array['pop']::public.style[], 'for_sale', 10, 'orig', 'prev', 'thumb', 1600, 1200, 100);

-- ===== owner (user A) =====
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

select throws_ok(
  $$ update public.artworks set stored_bytes = 1 where id = 'cccccccc-0000-0000-0000-000000000001' $$,
  '42501', null, 'owner cannot update stored_bytes');
select throws_ok(
  $$ update public.artworks set original_path = 'elsewhere' where id = 'cccccccc-0000-0000-0000-000000000001' $$,
  '42501', null, 'owner cannot update original_path');
select throws_ok(
  $$ update public.artworks set artist_id = artist_id where id = 'cccccccc-0000-0000-0000-000000000001' $$,
  '42501', null, 'owner cannot update artist_id');
select results_eq(
  $$ update public.artworks
     set title = 'Renamed', description = 'd', medium = 'photography', styles = array['dark']::public.style[],
         price = 20, currency = 'USD', status = 'for_sale', watermark = 'corner'
     where id = 'cccccccc-0000-0000-0000-000000000001' returning title $$,
  $$ values ('Renamed') $$,
  'owner can update the editable columns');
select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, status, original_path, preview_path, thumb_path, stored_bytes)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'New', 'other', 'not_for_sale', 'o', 'p', 't', 1) $$,
  '42501', null, 'authenticated users cannot insert artworks');

-- ===== anon =====
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok(
  $$ insert into public.artworks (artist_id, title, medium, status, original_path, preview_path, thumb_path, stored_bytes)
     values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'New', 'other', 'not_for_sale', 'o', 'p', 't', 1) $$,
  '42501', null, 'anon cannot insert artworks');

-- ===== service role =====
reset role;
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';

select lives_ok(
  $$ insert into public.artworks (id, artist_id, title, medium, status, original_path, preview_path, thumb_path, stored_bytes)
     values ('cccccccc-0000-0000-0000-000000000002', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Server upload', 'other',
             'not_for_sale', 'o', 'p', 't', 1) $$,
  'service role can insert artworks');

-- ===== owner delete still allowed =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

select results_eq(
  $$ delete from public.artworks where id = 'cccccccc-0000-0000-0000-000000000002' returning title $$,
  $$ values ('Server upload') $$,
  'owner can delete own artwork');
select is((select count(*) from public.artworks where artist_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 1::bigint,
  'only the deleted artwork is gone');

select * from finish();
rollback;
