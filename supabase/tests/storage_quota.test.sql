begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(7);

-- fixtures (as postgres)
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'a@example.test', '{"handle":"user_a","display_name":"User A"}'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'b@example.test', '{"handle":"user_b","display_name":"User B"}');

-- ===== service role stores files, incl. an orphan original with no artwork row =====
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';

insert into storage.objects (bucket_id, name, owner, metadata) values
  ('originals', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x.jpg', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '{"size": 1000}'),
  ('previews',  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x-preview.jpg', null, '{"size": 200}'),
  ('previews',  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/x-thumb.jpg', null, '{"size": 30}'),
  ('originals', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb/y.png', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', '{"size": 5000}');

select is(public.artist_storage_used('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 1230::bigint,
  'service role: counts originals + previews in the artist folder, including orphans');
select is(public.artist_storage_used('dddddddd-dddd-dddd-dddd-dddddddddddd'), 0::bigint,
  'service role: 0 for an artist with no files');

-- ===== user A =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';

select ok(public.artist_storage_used('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') >= 1000,
  'user A sees own usage including the orphan original');
select is(public.artist_storage_used('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 1230::bigint,
  'user A own usage is exact');

-- ===== user B =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb","role":"authenticated"}';

select is(public.artist_storage_used('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 0::bigint,
  'user B gets 0 when asking about user A');

-- ===== anon =====
reset role;
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select throws_ok($$ select public.artist_storage_used('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa') $$,
  '42501', null, 'anon cannot execute artist_storage_used');

reset role;
select ok(
  (select prosecdef from pg_proc where oid = 'public.artist_storage_used(uuid)'::regprocedure),
  'artist_storage_used is security definer');

select * from finish();
rollback;
