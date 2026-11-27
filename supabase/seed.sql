-- Local development seed: three clearly fake demo artists (no artworks;
-- artworks are seeded by scripts/seed-artworks.ts).
-- Password for every demo account: demo-password-123

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
)
select
  '00000000-0000-0000-0000-000000000000', d.id, 'authenticated', 'authenticated', d.email,
  extensions.crypt('demo-password-123', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb,
  jsonb_build_object('handle', d.handle, 'display_name', d.display_name),
  now(), now(), '', '', '', ''
from (values
  ('d0000000-0000-4000-8000-000000000001'::uuid, 'demo_ada@example.test',  'demo_ada',  'Ada Demo (demo)'),
  ('d0000000-0000-4000-8000-000000000002'::uuid, 'demo_bram@example.test', 'demo_bram', 'Bram Demo (demo)'),
  ('d0000000-0000-4000-8000-000000000003'::uuid, 'demo_cleo@example.test', 'demo_cleo', 'Cleo Demo (demo)')
) as d(id, email, handle, display_name);

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), u.id, u.id::text,
       jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
       'email', now(), now(), now()
from auth.users u
where u.email like 'demo\_%@example.test';

update public.profiles
set bio = 'Demo account for local development. Not a real artist.'
where handle like 'demo\_%';
