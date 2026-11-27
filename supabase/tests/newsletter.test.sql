begin;
set local client_min_messages to warning;
create extension if not exists pgtap with schema extensions;

select plan(4);

insert into public.newsletter_signups (email) values ('seed@example.test');

set local role anon;
set local request.jwt.claims to '{"role":"anon"}';
select throws_ok($$ insert into public.newsletter_signups (email) values ('anon@example.test') $$,
  '42501', null, 'anon cannot insert into newsletter_signups directly (server action uses the service role)');
select is((select count(*) from public.newsletter_signups), 0::bigint, 'anon cannot select newsletter_signups');

set local role authenticated;
set local request.jwt.claims to '{"role":"authenticated","sub":"aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"}';
select throws_ok($$ insert into public.newsletter_signups (email) values ('auth@example.test') $$,
  '42501', null, 'authenticated cannot insert into newsletter_signups directly');
select is((select count(*) from public.newsletter_signups), 0::bigint, 'authenticated cannot select newsletter_signups');

select * from finish();
rollback;
