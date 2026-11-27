begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(5);

insert into auth.users (id, email, raw_user_meta_data) values
  ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ac_a@example.test', '{"handle":"ac_user_a","display_name":"Artist A"}'),
  ('b1b1b1b1-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'ac_b@example.test', '{"handle":"ac_user_b","display_name":"Artist B"}');

insert into public.artworks (artist_id, title, medium, status, original_path, preview_path, thumb_path, stored_bytes)
values ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'One', 'other', 'not_for_sale', 'o', 'p', 't', 1),
       ('a1a1a1a1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Two', 'other', 'not_for_sale', 'o', 'p', 't', 1);

select has_column('public', 'profiles', 'avatar_updated_at', 'profiles has avatar_updated_at');

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';

select is((select artwork_count from public.artist_cards where handle = 'ac_user_a'), 2, 'artist_cards counts artworks');
select is((select artwork_count from public.artist_cards where handle = 'ac_user_b'), 0, 'artists without works count 0');
select is((select display_name from public.artist_cards where handle = 'ac_user_a'), 'Artist A', 'anon can read artist_cards');
select is((select links from public.artist_cards where handle = 'ac_user_a'), '[]'::jsonb, 'artist_cards exposes links');

select * from finish();
rollback;
