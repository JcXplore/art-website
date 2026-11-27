begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(14);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ha@example.test', '{"handle":"harden_a","display_name":"Harden A"}');

insert into public.artworks (id, artist_id, title, medium, styles, status, price, original_path, preview_path, thumb_path, stored_bytes)
values ('c1c1c1c1-0000-0000-0000-000000000001', 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Hardened', 'illustration',
        array[]::public.style[], 'for_sale', 10, 'o', 'p', 't', 1);

set local role authenticated;
set local request.jwt.claims to '{"sub":"a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

-- profiles: only display_name, bio and links are client-writable
select throws_ok($$ update public.profiles set handle = 'stolen_handle' where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '42501', null, 'owner cannot change own handle');
select throws_ok($$ update public.profiles set avatar_path = 'someone/avatar.jpg' where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '42501', null, 'owner cannot set avatar_path directly');
select throws_ok($$ update public.profiles set avatar_updated_at = now() where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '42501', null, 'owner cannot set avatar_updated_at directly');
select throws_ok($$ update public.profiles set created_at = '2099-01-01' where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '42501', null, 'owner cannot change created_at');
select lives_ok(
  $$ update public.profiles set display_name = 'New Name', bio = 'Short bio',
       links = '[{"label":"Site","url":"https://example.com"}]'::jsonb
     where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  'owner can update display_name, bio and links');
select is((select display_name from public.profiles where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'New Name', 'update applied');
select throws_ok($$ update public.profiles set bio = repeat('x', 501) where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '23514', null, 'a bio over 500 characters is rejected');
select lives_ok($$ update public.profiles set bio = repeat('x', 500) where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  'a 500-character bio is fine');
select throws_ok(
  $$ update public.profiles set links = '[{"label":"1","url":"https://a.test"},{"label":"2","url":"https://b.test"},{"label":"3","url":"https://c.test"},{"label":"4","url":"https://d.test"}]'::jsonb
     where id = 'a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa' $$,
  '23514', null, 'more than 3 links are rejected');

-- likes / cart: timestamps are server-set
select throws_ok(
  $$ insert into public.likes (user_id, artwork_id, created_at) values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-000000000001', '2099-01-01') $$,
  '42501', null, 'a like cannot carry a client-chosen created_at');
select lives_ok(
  $$ insert into public.likes (user_id, artwork_id) values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-000000000001') $$,
  'a normal like insert works');
select throws_ok(
  $$ insert into public.cart_items (user_id, artwork_id, added_at) values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-000000000001', '2099-01-01') $$,
  '42501', null, 'a cart item cannot carry a client-chosen added_at');
select lives_ok(
  $$ insert into public.cart_items (user_id, artwork_id) values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-000000000001') $$,
  'a normal cart insert works');
select lives_ok(
  $$ insert into public.cart_items (user_id, artwork_id) values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'c1c1c1c1-0000-0000-0000-000000000001') on conflict do nothing $$,
  'an upsert that ignores duplicates still works');

select * from finish();
rollback;
