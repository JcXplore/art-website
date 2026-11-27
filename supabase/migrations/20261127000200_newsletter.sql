-- Newsletter signups: insert-only for the public, never readable through the API.
create table public.newsletter_signups (
  email      extensions.citext not null unique,
  created_at timestamptz not null default now()
);

alter table public.newsletter_signups enable row level security;

create policy "anyone joins newsletter" on public.newsletter_signups
  for insert to anon, authenticated with check (true);
