begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(11);

insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at, is_sso_user,
  is_anonymous
)
values
  ('10000000-0000-0000-0000-000000000001', null, 'authenticated', 'authenticated', 'one@example.test', null, pg_catalog.now(), '{}', '{"name":"Resident One"}', pg_catalog.now(), pg_catalog.now(), false, false),
  ('10000000-0000-0000-0000-000000000002', null, 'authenticated', 'authenticated', 'two@example.test', null, pg_catalog.now(), '{}', '{"name":"Resident Two"}', pg_catalog.now(), pg_catalog.now(), false, false),
  ('10000000-0000-0000-0000-000000000003', null, 'authenticated', 'authenticated', 'admin@example.test', null, pg_catalog.now(), '{}', '{"name":"Admin"}', pg_catalog.now(), pg_catalog.now(), false, false);

update public.profiles
set adult_confirmed_at = pg_catalog.now()
where id = '10000000-0000-0000-0000-000000000001';
update public.profiles
set role = 'admin'
where id = '10000000-0000-0000-0000-000000000003';

select extensions.is(
  (select count(*)::integer
    from pg_catalog.pg_class
    where relnamespace = 'public'::pg_catalog.regnamespace
      and relname in ('profiles', 'departments', 'categories', 'wards',
        'complaints', 'status_updates', 'reports')
      and relrowsecurity),
  7,
  'Row-level security is enabled on every application table'
);

insert into public.complaints (
  id, user_id, category_id, title, description, location, moderation_status
)
values
  (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Approved road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326), 'approved'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Held road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326), 'held'
  );

insert into public.complaints (
  id, user_id, category_id, title, description, location
) values (
  '20000000-0000-0000-0000-000000000003',
  '10000000-0000-0000-0000-000000000001',
  'roads', 'Third road issue', 'A sufficiently long test description.',
  extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
);
insert into public.complaints (
  id, user_id, category_id, title, description, location
) values (
  '20000000-0000-0000-0000-000000000004',
  '10000000-0000-0000-0000-000000000001',
  'roads', 'Fourth road issue', 'A sufficiently long test description.',
  extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
);
insert into public.complaints (
  id, user_id, category_id, title, description, location
) values (
  '20000000-0000-0000-0000-000000000005',
  '10000000-0000-0000-0000-000000000001',
  'roads', 'Fifth road issue', 'A sufficiently long test description.',
  extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
);

set local role anon;
select extensions.is(
  (select count(id)::integer from public.complaints),
  1,
  'Anonymous users see only approved complaints'
);
select extensions.throws_ok(
  $$insert into public.complaints (category_id, title, description, location)
    values ('roads', 'A test title', 'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326))$$,
  '42501',
  null,
  'Anonymous users cannot post complaints'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select extensions.is(
  (select count(id)::integer from public.complaints
    where id = '20000000-0000-0000-0000-000000000002'),
  0,
  'Residents cannot read another resident''s held complaint'
);
select extensions.throws_ok(
  $$insert into public.complaints (category_id, title, description, location)
    values ('roads', 'A test title', 'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326))$$,
  '42501',
  null,
  'Unconfirmed adults cannot post complaints'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select extensions.throws_ok(
  $$update public.complaints set status = 'resolved'
    where id = '20000000-0000-0000-0000-000000000002'$$,
  '42501',
  null,
  'Residents cannot directly change complaint status'
);
select extensions.throws_ok(
  $$update public.complaints set moderation_status = 'approved'
    where id = '20000000-0000-0000-0000-000000000002'$$,
  '42501',
  null,
  'Residents cannot directly change moderation state'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select extensions.throws_ok(
  $$update public.profiles set role = 'admin'
    where id = '10000000-0000-0000-0000-000000000002'$$,
  '42501',
  null,
  'Residents cannot change their role'
);
reset role;

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select extensions.is(
  (select count(*)::integer from public.complaints
    where id = '20000000-0000-0000-0000-000000000002'),
  1,
  'Owners can read their held complaint'
);
select extensions.is(
  (select count(*)::integer from public.my_complaints),
  5,
  'Owners can list all their complaints without exposing owner IDs'
);
select extensions.throws_ok(
  $$insert into public.complaints (category_id, title, description, location)
    values ('roads', 'A sixth test title', 'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326))$$,
  'P0001',
  'Posting rate limit exceeded. Try again later.',
  'Posting is rate-limited to five complaints per hour'
);

select * from extensions.finish();
rollback;
