-- Home page "featured" picks: most-liked in the last p_days, topped up with
-- the newest. Likes are owner-only under RLS, so these run with definer rights
-- to count them for anonymous visitors; they return only the public card
-- columns (never who liked what). p_limit is clamped so callers can't ask for
-- the whole table.

create function public.featured_artworks(p_limit int default 8, p_days int default 7)
returns setof public.artwork_cards
language sql
stable
security definer
set search_path = ''
as $$
  with recent as (
    select l.artwork_id, count(*) as n
    from public.likes l
    where l.created_at > now() - greatest(p_days, 0) * interval '1 day'
    group by l.artwork_id
  )
  select c.*
  from public.artwork_cards c
  left join recent r on r.artwork_id = c.id
  order by coalesce(r.n, 0) desc, c.created_at desc, c.id
  limit least(greatest(p_limit, 0), 48);
$$;

create function public.featured_artists(p_limit int default 6, p_days int default 7)
returns setof public.artist_cards
language sql
stable
security definer
set search_path = ''
as $$
  with recent as (
    select a.artist_id, count(*) as n
    from public.likes l
    join public.artworks a on a.id = l.artwork_id
    where l.created_at > now() - greatest(p_days, 0) * interval '1 day'
    group by a.artist_id
  )
  select ac.*
  from public.artist_cards ac
  left join recent r on r.artist_id = ac.id
  where ac.artwork_count > 0
  order by coalesce(r.n, 0) desc, ac.created_at desc, ac.id
  limit least(greatest(p_limit, 0), 48);
$$;

revoke execute on function public.featured_artworks(int, int) from public;
revoke execute on function public.featured_artists(int, int) from public;
grant execute on function public.featured_artworks(int, int) to anon, authenticated;
grant execute on function public.featured_artists(int, int) to anon, authenticated;
