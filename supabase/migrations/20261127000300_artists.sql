-- Artist directory and profiles.
-- avatar_updated_at versions the avatar URL: the file is always
-- previews/{user}/avatar.jpg, so a changed avatar needs a cache-busting query.
alter table public.profiles add column avatar_updated_at timestamptz;

-- One row per profile with its artwork count (0 included; the directory
-- filters to artists with work). Security invoker: profiles and artworks are
-- both publicly readable.
create view public.artist_cards
with (security_invoker = true)
as
select
  p.id,
  p.handle,
  p.display_name,
  p.bio,
  p.avatar_path,
  p.avatar_updated_at,
  p.links,
  p.created_at,
  (select count(*) from public.artworks a where a.artist_id = p.id)::int as artwork_count
from public.profiles p;

grant select on public.artist_cards to anon, authenticated;
