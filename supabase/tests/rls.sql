begin;

create extension if not exists pgtap with schema extensions;
select extensions.plan(35);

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
where id in ('10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003');
update public.profiles
set role = 'admin'
where id = '10000000-0000-0000-0000-000000000003';

-- 1. RLS enabled on all application, rate-limit, and AI budget tables
select extensions.is(
  (select count(*)::integer
    from pg_catalog.pg_class
    where relnamespace = 'public'::pg_catalog.regnamespace
      and relname in ('profiles', 'departments', 'categories', 'wards',
        'complaints', 'status_updates', 'reports', 'posting_attempts',
        'report_attempts', 'function_rate_limits', 'ai_usage_buckets',
        'user_quota_versions')
      and relrowsecurity),
  12,
  'Row-level security is enabled on every application, rate-limit, quota, and AI budget table'
);

insert into public.complaints (
  id, user_id, category_id, title, description, location, photo_path, moderation_status
)
values
  (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Approved road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
    '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001.jpg',
    'approved'
  ),
  (
    '20000000-0000-0000-0000-000000000002',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Held road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
    null,
    'held'
  );

insert into public.complaints (
  id, user_id, category_id, title, description, location
) values
  (
    '20000000-0000-0000-0000-000000000003',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Third road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
  ),
  (
    '20000000-0000-0000-0000-000000000004',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Fourth road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
  ),
  (
    '20000000-0000-0000-0000-000000000005',
    '10000000-0000-0000-0000-000000000001',
    'roads', 'Fifth road issue', 'A sufficiently long test description.',
    extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326)
  );

-- 2-3. Anonymous access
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
-- 4-5. is_approved_complaint_photo helper works without granting user_id SELECT
select extensions.is(
  public.is_approved_complaint_photo('10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001.jpg'),
  true,
  'Anonymous readers can verify approved owner-bound photo paths'
);
select extensions.is(
  public.is_approved_complaint_photo('10000000-0000-0000-0000-000000000001/sub/30000000-0000-0000-0000-000000000001.jpg'),
  false,
  'Nested subfolder photo paths are rejected by photo read check'
);
reset role;

-- 6-7. Resident Two isolation & adult gate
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

-- 8-9. Workflow protection for residents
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

-- 10-12. Profile protections & whitespace display_name check
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select extensions.throws_ok(
  $$update public.profiles set role = 'admin'
    where id = '10000000-0000-0000-0000-000000000002'$$,
  '42501',
  null,
  'Residents cannot change their role'
);
select extensions.throws_ok(
  $$update public.profiles set display_name = '   '
    where id = '10000000-0000-0000-0000-000000000002'$$,
  '23514',
  null,
  'Blank whitespace display_name values are rejected'
);
-- 12. Non-admins cannot call admin_reject_reported_complaint
select extensions.throws_ok(
  $$select public.admin_reject_reported_complaint('20000000-0000-0000-0000-000000000001')$$,
  '42501',
  'Admin access required.',
  'Non-admins cannot invoke admin_reject_reported_complaint'
);
reset role;

-- 13-16. Owner visibility, my_complaints (Trap #2), posting rate limit, confirm_adult coalesce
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
select extensions.is(
  public.confirm_adult(),
  (select adult_confirmed_at from public.profiles where id = '10000000-0000-0000-0000-000000000001'),
  'confirm_adult preserves existing attestation timestamp on repeat calls'
);
-- 17. Direct call to consume_function_rate_limit denied for authenticated users
select extensions.throws_ok(
  $$select public.consume_function_rate_limit('10000000-0000-0000-0000-000000000001', 'civic-chat', 20, 3600)$$,
  '42501',
  null,
  'Authenticated users cannot invoke consume_function_rate_limit directly'
);
reset role;

-- 18-20. photo_path owner binding & subfolder/uniqueness checks (SEN-001b & MISS-001)
-- Clear test-fixture posting_attempts for user 1 so the BEFORE INSERT rate-limit trigger
-- does not mask the CHECK (23514) and UNIQUE (23505) constraints below.
delete from public.posting_attempts
where user_id = '10000000-0000-0000-0000-000000000001';

select extensions.throws_ok(
  $$insert into public.complaints (user_id, category_id, title, description, location, photo_path)
    values (
      '10000000-0000-0000-0000-000000000001', 'roads', 'Spoofed photo path',
      'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
      '10000000-0000-0000-0000-000000000002/40000000-0000-0000-0000-000000000001.jpg'
    )$$,
  '23514',
  null,
  'Cross-user photo_path values are rejected by CHECK constraint'
);
select extensions.throws_ok(
  $$insert into public.complaints (user_id, category_id, title, description, location, photo_path)
    values (
      '10000000-0000-0000-0000-000000000001', 'roads', 'Nested photo path',
      'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
      '10000000-0000-0000-0000-000000000001/sub/40000000-0000-0000-0000-000000000001.jpg'
    )$$,
  '23514',
  null,
  'Nested subfolder photo_path values are rejected'
);
select extensions.throws_ok(
  $$insert into public.complaints (user_id, category_id, title, description, location, photo_path)
    values (
      '10000000-0000-0000-0000-000000000001', 'roads', 'Duplicate photo path',
      'A sufficiently long test description.',
      extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
      '10000000-0000-0000-0000-000000000001/30000000-0000-0000-0000-000000000001.jpg'
    )$$,
  '23505',
  null,
  'Duplicate photo_path values are rejected by unique index'
);

-- 21. Trap #1 & Trap #5: Admin can update a complaint with an owner photo_path,
-- and embedding-only update leaves updated_at unchanged.
do $$
declare
  v_before timestamptz;
  v_after timestamptz;
begin
  select updated_at into v_before from public.complaints where id = '20000000-0000-0000-0000-000000000001';
  update public.complaints
  set embedding = pg_catalog.array_fill(0.0::real, array[384])::extensions.vector(384)
  where id = '20000000-0000-0000-0000-000000000001';
  select updated_at into v_after from public.complaints where id = '20000000-0000-0000-0000-000000000001';
  if v_before is distinct from v_after then
    raise exception 'Embedding-only update unexpectedly bumped updated_at (% -> %)', v_before, v_after;
  end if;
end;
$$;
select extensions.ok(true, 'Embedding-only update preserves updated_at');

-- 22. Admin updates status on photo-bearing complaint without CHECK failure & atomic reject resolves all open reports
insert into public.reports (complaint_id, reporter_id, reason, details)
values
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'inaccurate', 'Report 1'),
  ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'spam', 'Report 2');

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000003';
select extensions.lives_ok(
  $$update public.complaints set status = 'acknowledged'
    where id = '20000000-0000-0000-0000-000000000001'$$,
  'Admin can update complaint carrying owner photo_path'
);
select extensions.throws_ok(
  $$select public.admin_reject_reported_complaint('20000000-0000-0000-0000-000000000001', '2000-01-01T00:00:00Z'::timestamptz)$$,
  '40001',
  null,
  'admin_reject_reported_complaint rejects stale expected_updated_at'
);
select extensions.is(
  (public.admin_reject_reported_complaint(
    '20000000-0000-0000-0000-000000000001',
    (select updated_at from public.complaints where id = '20000000-0000-0000-0000-000000000001')
  ) ->> 'reports_resolved')::integer,
  2,
  'admin_reject_reported_complaint atomically resolves all open reports'
);
reset role;

-- 25-30. Embedding cleared, accountability recorded, obsolete RPC removed,
-- upload quota helper validates path & adult gate, and report rate limit enforced.
select extensions.is(
  (select embedding is null from public.complaints where id = '20000000-0000-0000-0000-000000000001'),
  true,
  'Rejected complaint embedding is cleared automatically'
);
select extensions.is(
  (select changed_by from public.status_updates
    where complaint_id = '20000000-0000-0000-0000-000000000001'
      and status = 'rejected'
    order by created_at desc limit 1),
  '10000000-0000-0000-0000-000000000003'::uuid,
  'Status history records the rejecting admin account ID'
);
select extensions.is(
  (select count(*)::integer from public.reports
    where complaint_id = '20000000-0000-0000-0000-000000000001'
      and reviewed_at is not null
      and reviewed_by = '10000000-0000-0000-0000-000000000003'::uuid),
  2,
  'All resolved reports preserve timestamp and reviewing admin ID'
);
select extensions.is(
  (select count(*)::integer from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'hold_complaint_for_review'),
  0,
  'Obsolete hold_complaint_for_review RPC has been removed'
);

set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select extensions.is(
  public.can_upload_complaint_photo('10000000-0000-0000-0000-000000000001/sub/40000000-0000-0000-0000-000000000001.jpg'),
  false,
  'can_upload_complaint_photo rejects nested subfolder uploads'
);
reset role;

insert into public.complaints (
  id, user_id, category_id, title, description, location, moderation_status
) values (
  '20000000-0000-0000-0000-000000000009',
  '10000000-0000-0000-0000-000000000003',
  'roads', 'Approved report rate-limit target', 'A sufficiently long test description.',
  extensions.st_setsrid(extensions.st_makepoint(77.6, 12.9), 4326),
  'approved'
);
insert into public.report_attempts (user_id)
select '10000000-0000-0000-0000-000000000002'::uuid
from pg_catalog.generate_series(1, 15);
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000002';
select extensions.throws_ok(
  $$insert into public.reports (complaint_id, reason, details)
    values ('20000000-0000-0000-0000-000000000009', 'spam', 'Rate limit check')$$,
  'P0001',
  'Report rate limit exceeded. Try again later.',
  'Reporting is rate-limited to fifteen flags per hour per user'
);
reset role;

-- 31-34. Phase 6 AI shared budget table & RPC checks
set local role authenticated;
set local request.jwt.claim.sub = '10000000-0000-0000-0000-000000000001';
select extensions.throws_ok(
  $$select * from public.ai_usage_buckets$$,
  '42501',
  null,
  'Authenticated users cannot read ai_usage_buckets'
);
select extensions.throws_ok(
  $$select public.consume_ai_provider_call('chat', 15, 500, 400)$$,
  '42501',
  null,
  'Authenticated users cannot invoke consume_ai_provider_call'
);
reset role;

delete from public.ai_usage_buckets;
select extensions.is(
  ((public.consume_ai_provider_call('chat', 2, 5, 1)) ->> 'allowed')::boolean,
  true,
  'First chat call is allowed within purpose reserve'
);
select extensions.is(
  (public.consume_ai_provider_call('chat', 2, 5, 1)) ->> 'reason',
  'purpose_rpd',
  'Second chat call is blocked when purpose reserve (1) is exhausted'
);
set local role authenticated;
select extensions.throws_ok(
  $$select * from public.user_quota_versions$$,
  '42501',
  null,
  'Authenticated users cannot read user_quota_versions'
);
reset role;

select * from extensions.finish();
rollback;
