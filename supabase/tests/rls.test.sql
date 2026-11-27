begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(22);

-- fixtures (as postgres, bypassing RLS)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test', '{"handle":"user_a","display_name":"User A"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@example.test', '{"handle":"user_b","display_name":"User B"}');

insert into public.artworks (id, artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, width, height, stored_bytes)
values ('cccccccc-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'A work', 'illustration',
        array['pop']::public.style[], 'for_sale', 10, 'orig', 'prev', 'thumb', 1600, 1200, 100);

insert into public.artworks (id, artist_id, title, medium, styles, status, original_path, preview_path, thumb_path, stored_bytes)
values ('dddddddd-0000-0000-0000-000000000001', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Not for sale', 'other',
        array[]::public.style[], 'not_for_sale', 'o2', 'p2', 't2', 50);

insert into public.likes (user_id, artwork_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001');
insert into public.cart_items (user_id, artwork_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001');
insert into public.checkout_waitlist (email) values ('someone@example.test');
insert into storage.objects (bucket_id, name, owner)
values ('originals', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/cccccccc-0000-0000-0000-000000000001.png', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa');

-- ===== anon =====
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select count(*) from public.artwork_cards where artist_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 2::bigint, 'anon can select artwork_cards');
select is((select like_count from public.artwork_cards where id = 'cccccccc-0000-0000-0000-000000000001'), 1::bigint,
  'anon sees like_count through the view');
select is((select count(*) from public.likes), 0::bigint, 'anon cannot see who liked what');
select is((select count(*) from public.profiles where handle in ('user_a', 'user_b')), 2::bigint, 'anon can read profiles');
select is((select count(*) from public.checkout_waitlist), 0::bigint, 'anon cannot select checkout_waitlist');
select throws_ok($$ insert into public.checkout_waitlist (email) values ('new@example.test') $$,
  '42501', null, 'anon cannot insert into the waitlist directly (server action uses the service role)');
select lives_ok($$ insert into public.reports (artwork_id, reason) values ('cccccccc-0000-0000-0000-000000000001', 'spam') $$,
  'anon can file a report');
select is((select count(*) from public.reports), 0::bigint, 'anon cannot read reports');
select is((select count(*) from storage.objects where bucket_id = 'originals'), 0::bigint, 'anon cannot read originals');
select throws_ok($$ insert into public.likes (user_id, artwork_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001') $$,
  '42501', null, 'anon cannot like');

-- ===== user B =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';

select is_empty($$ update public.artworks set title = 'hacked' where id = 'cccccccc-0000-0000-0000-000000000001' returning id $$,
  'user B cannot update user A''s artwork');
select is_empty($$ delete from public.artworks where id = 'cccccccc-0000-0000-0000-000000000001' returning id $$,
  'user B cannot delete user A''s artwork');
select is_empty($$ update public.profiles set display_name = 'hacked' where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa' returning id $$,
  'user B cannot update user A''s profile');
select is((select count(*) from public.likes), 0::bigint, 'user B cannot select user A''s likes');
select is((select count(*) from public.cart_items), 0::bigint, 'user B cannot select user A''s cart');
select throws_ok($$ insert into public.cart_items (user_id, artwork_id) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'cccccccc-0000-0000-0000-000000000001') $$,
  '42501', null, 'user B cannot write into user A''s cart');
select is((select count(*) from storage.objects where bucket_id = 'originals'), 0::bigint, 'user B cannot read user A''s originals');
select throws_ok($$ insert into public.cart_items (user_id, artwork_id) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'dddddddd-0000-0000-0000-000000000001') $$,
  '42501', null, 'only for_sale artworks can be added to the cart');

-- ===== user A =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

select is((select count(*) from public.likes), 1::bigint, 'user A sees own likes');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('originals', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/own.png', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  '42501', null, 'user A cannot upload originals directly, even into own folder (signed upload URLs only)');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('originals', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/x.png', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  '42501', null, 'user A cannot upload into user B''s originals folder');
select throws_ok(
  $$ insert into storage.objects (bucket_id, name, owner) values ('previews', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x-preview.jpg', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  '42501', null, 'only the service role writes previews');

select * from finish();
rollback;
