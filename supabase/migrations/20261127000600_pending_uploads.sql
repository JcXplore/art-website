-- Outstanding upload reservations. Every signed upload URL handed to a browser
-- reserves its declared size until the upload is finalized (or expires), so
-- parallel createUploadTarget calls can't each claim the same free space.
-- Service role only: RLS is on and there are no policies or grants.
create table public.pending_uploads (
  id         uuid primary key,  -- the artwork id the upload will become
  user_id    uuid not null references auth.users (id) on delete cascade,
  path       text not null,
  bytes      bigint not null check (bytes >= 0),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index pending_uploads_user_id_idx on public.pending_uploads (user_id);
create index pending_uploads_expires_at_idx on public.pending_uploads (expires_at);

alter table public.pending_uploads enable row level security;
revoke all on public.pending_uploads from anon, authenticated;

-- Atomically: drop the user's expired reservations, enforce the cap on
-- outstanding uploads, check the quota (stored bytes + reserved bytes, both
-- scaled by p_factor for the derivatives) and insert the reservation.
-- A per-user advisory lock serializes concurrent calls for the same user.
-- Returns 'ok', 'too_many_pending' or 'quota'.
create function public.reserve_upload(
  p_user        uuid,
  p_id          uuid,
  p_path        text,
  p_bytes       bigint,
  p_ttl_seconds int,
  p_limit_bytes bigint,
  p_factor      numeric,
  p_max_pending int
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_pending  int;
  v_reserved bigint;
  v_used     bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('pending_uploads:' || p_user::text, 0));

  delete from public.pending_uploads where user_id = p_user and expires_at <= now();

  select count(*), coalesce(sum(bytes), 0) into v_pending, v_reserved
  from public.pending_uploads where user_id = p_user;
  if v_pending >= p_max_pending then
    return 'too_many_pending';
  end if;

  v_used := public.artist_storage_used(p_user);
  if p_bytes * p_factor >= greatest(0, p_limit_bytes - (v_used + v_reserved * p_factor)) then
    return 'quota';
  end if;

  insert into public.pending_uploads (id, user_id, path, bytes, expires_at)
  values (p_id, p_user, p_path, p_bytes, now() + make_interval(secs => p_ttl_seconds));
  return 'ok';
end;
$$;

revoke execute on function public.reserve_upload(uuid, uuid, text, bigint, int, bigint, numeric, int) from public, anon, authenticated;
grant execute on function public.reserve_upload(uuid, uuid, text, bigint, int, bigint, numeric, int) to service_role;
