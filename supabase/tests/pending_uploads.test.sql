begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(9);

insert into auth.users (id, email, raw_user_meta_data) values
  ('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'pu@example.test', '{"handle":"pending_a","display_name":"Pending A"}');

-- ===== service role: the reservation logic =====
set local role service_role;
set local request.jwt.claims to '{"role":"service_role"}';

select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000001', 'p1', 1000, 7200, 100000, 1.25, 2),
  'ok', 'first reservation is accepted');
select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000002', 'p2', 1000, 7200, 100000, 1.25, 2),
  'ok', 'second reservation is accepted');
select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000003', 'p3', 1000, 7200, 100000, 1.25, 2),
  'too_many_pending', 'a third outstanding reservation is refused');

update public.pending_uploads set expires_at = now() - interval '1 minute' where id = 'f0000000-0000-0000-0000-000000000001';
select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000003', 'p3', 1000, 7200, 100000, 1.25, 2),
  'ok', 'an expired reservation frees its slot');
select is((select count(*) from public.pending_uploads where id = 'f0000000-0000-0000-0000-000000000001'), 0::bigint,
  'the expired reservation was deleted');

delete from public.pending_uploads;
-- limit 10000: 1000 reserved (1250 counted) + 6000 incoming (7500) fits; a further 6000 does not.
select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000004', 'p4', 6000, 7200, 10000, 1.25, 2),
  'ok', 'a reservation within the quota is accepted');
select is(public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000005', 'p5', 6000, 7200, 10000, 1.25, 2),
  'quota', 'reserved bytes count toward the quota');

-- ===== clients: no access =====
reset role;
set local role authenticated;
set local request.jwt.claims to '{"sub":"e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa","role":"authenticated"}';
select throws_ok($$ select * from public.pending_uploads $$, '42501', null, 'authenticated cannot read pending_uploads');
select throws_ok(
  $$ select public.reserve_upload('e1e1e1e1-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'f0000000-0000-0000-0000-000000000006', 'p6', 1, 7200, 1000000000, 1.25, 99) $$,
  '42501', null, 'authenticated cannot call reserve_upload');

select * from finish();
rollback;
