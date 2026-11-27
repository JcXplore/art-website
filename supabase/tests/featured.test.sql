begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(16);

-- Start from an empty gallery inside this (rolled back) transaction so seed
-- data and likes left by other test runs don't affect the ranking.
delete from public.likes;
delete from public.artworks;

-- Artists: two with work, one without. Five likers.
insert into auth.users (id, email, raw_user_meta_data) values
  ('f0000000-0000-0000-0000-00000000000a', 'fa@example.test', '{"handle":"ft_artist_a","display_name":"Artist A"}'),
  ('f0000000-0000-0000-0000-00000000000b', 'fb@example.test', '{"handle":"ft_artist_b","display_name":"Artist B"}'),
  ('f0000000-0000-0000-0000-00000000000c', 'fc@example.test', '{"handle":"ft_artist_c","display_name":"No Work"}'),
  ('f1000000-0000-0000-0000-000000000001', 'l1@example.test', '{"handle":"ft_liker_1","display_name":"L1"}'),
  ('f1000000-0000-0000-0000-000000000002', 'l2@example.test', '{"handle":"ft_liker_2","display_name":"L2"}'),
  ('f1000000-0000-0000-0000-000000000003', 'l3@example.test', '{"handle":"ft_liker_3","display_name":"L3"}'),
  ('f1000000-0000-0000-0000-000000000004', 'l4@example.test', '{"handle":"ft_liker_4","display_name":"L4"}'),
  ('f1000000-0000-0000-0000-000000000005', 'l5@example.test', '{"handle":"ft_liker_5","display_name":"L5"}');

-- Artist B joined most recently, then the no-work artist, then A (oldest).
update public.profiles set created_at = now() - interval '3 days' where id = 'f0000000-0000-0000-0000-00000000000a';
update public.profiles set created_at = now() - interval '1 day'  where id = 'f0000000-0000-0000-0000-00000000000b';
update public.profiles set created_at = now() - interval '2 hours' where id = 'f0000000-0000-0000-0000-00000000000c';

-- Ten works w01 (newest) .. w10 (oldest), all by artist A except w01 by B.
-- "B" = w09 (3 likes this week), "A" = w10 (1 like this week), "C" = w05 (5 likes 9 days ago).
insert into public.artworks (id, artist_id, title, medium, status, original_path, preview_path, thumb_path, stored_bytes, created_at)
select ('e0000000-0000-0000-0000-0000000000' || lpad(i::text, 2, '0'))::uuid,
       case when i = 1 then 'f0000000-0000-0000-0000-00000000000b'::uuid else 'f0000000-0000-0000-0000-00000000000a'::uuid end,
       'w' || lpad(i::text, 2, '0'), 'other', 'not_for_sale', 'o' || i, 'p' || i, 't' || i, 1,
       now() - i * interval '1 hour'
from generate_series(1, 10) as i;

insert into public.likes (user_id, artwork_id, created_at)
select ('f1000000-0000-0000-0000-00000000000' || u)::uuid, 'e0000000-0000-0000-0000-000000000009', now() - interval '2 days'
from generate_series(1, 3) as u;
insert into public.likes (user_id, artwork_id, created_at)
values ('f1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000010', now() - interval '6 days');
insert into public.likes (user_id, artwork_id, created_at)
select ('f1000000-0000-0000-0000-00000000000' || u)::uuid, 'e0000000-0000-0000-0000-000000000005', now() - interval '9 days'
from generate_series(1, 5) as u;

-- Functions are definer-rights with a pinned search_path.
select ok((select prosecdef from pg_proc where oid = 'public.featured_artworks(int, int)'::regprocedure),
          'featured_artworks is security definer');
select ok((select prosecdef from pg_proc where oid = 'public.featured_artists(int, int)'::regprocedure),
          'featured_artists is security definer');
select ok((select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.featured_artworks(int, int)'::regprocedure),
          'featured_artworks pins search_path');
select ok((select proconfig @> array['search_path=""'] from pg_proc where oid = 'public.featured_artists(int, int)'::regprocedure),
          'featured_artists pins search_path');

-- ===== anon (likes are owner-only under RLS; the ranking must still count them) =====
set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is_empty($$ select 1 from public.likes $$, 'anon cannot read likes directly');

select is((select array_agg(title) from (select title from public.featured_artworks() limit 2) t),
          array['w09', 'w10'], 'recently liked works come first, most liked first');
select is((select array_agg(title) from (select title from public.featured_artworks() offset 2) t),
          array['w01', 'w02', 'w03', 'w04', 'w05', 'w06'],
          'remaining slots are the newest other works; old likes do not rank');
select is((select count(*) from public.featured_artworks()), 8::bigint, 'eight works by default');
select is((select count(distinct id) from public.featured_artworks()), 8::bigint, 'no duplicates');
select is((select like_count from public.featured_artworks() where title = 'w09'), 3::bigint,
          'returned rows carry the public like count');

-- Artists: A has 4 recent likes (w09 + w10), B none; B is newer than A. The
-- artist with no work is never featured.
select is((select array_agg(handle::text) from public.featured_artists()),
          array['ft_artist_a', 'ft_artist_b'], 'artists ranked by recent likes, topped up with newest');
select is((select count(*) from public.featured_artists() where handle = 'ft_artist_c'), 0::bigint,
          'artists without works are not featured');

reset role;

-- No likes at all: the eight newest.
delete from public.likes;
set local role anon;
select is((select array_agg(title) from public.featured_artworks()),
          array['w01', 'w02', 'w03', 'w04', 'w05', 'w06', 'w07', 'w08'], 'zero likes gives the eight newest');
select is((select array_agg(handle::text) from public.featured_artists()),
          array['ft_artist_b', 'ft_artist_a'], 'zero likes gives the newest artists with work');

reset role;

-- Only three works: three rows.
delete from public.artworks where title not in ('w01', 'w02', 'w03');
set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"f1000000-0000-0000-0000-000000000001"}';
select is((select count(*) from public.featured_artworks()), 3::bigint, 'only three works gives three rows');
select is((select count(*) from public.featured_artworks(2)), 2::bigint, 'p_limit caps the result');

select * from finish();
rollback;
