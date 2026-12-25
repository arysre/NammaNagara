-- Sentinel FIX & RETEST additive remediation migration.
-- Do NOT rewrite previously deployed migrations. Run pre-flight checks below
-- on staging/production BEFORE validating NOT VALID constraints:
--
-- Pre-flight 1 (complaints.photo_path):
--   select id, user_id, photo_path from public.complaints
--   where photo_path is not null
--     and (
--       photo_path !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
--       or pg_catalog.split_part(photo_path, '/', 1) <> user_id::text
--     );
--
-- Pre-flight 2 (duplicate photo_path):
--   select photo_path, count(*) from public.complaints
--   where photo_path is not null group by photo_path having count(*) > 1;
--
-- Pre-flight 3 (storage.objects depth/format):
--   select id, name from storage.objects
--   where bucket_id = 'complaint-photos'
--     and name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$';
--
-- Pre-flight 4 (blank display_name):
--   select id, display_name from public.profiles
--   where char_length(pg_catalog.btrim(display_name)) not between 1 and 80;
--
-- After pre-flight queries return 0 rows, run:
--   alter table public.complaints validate constraint complaints_photo_path_owner_format;
--   alter table public.profiles validate constraint profiles_display_name_not_blank;
--
-- Note on public.my_complaints: intentionally preserved with
-- `security_barrier = true` (without `security_invoker = true`) because anon
-- and authenticated roles intentionally lack SELECT privilege on
-- public.complaints.user_id.

-- 1. SEN-001b & MISS-001: Bind photo_path to complaint owner (user_id::text,
-- NOT auth.uid(), so admin and service_role updates keep working) and restrict
-- storage paths strictly to <uuid>/<uuid>.(jpg|png|webp).
create unique index if not exists complaints_photo_path_unique_idx
  on public.complaints (photo_path)
  where photo_path is not null;

alter table public.complaints
  add constraint complaints_photo_path_owner_format
  check (
    photo_path is null
    or (
      photo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
      and pg_catalog.split_part(photo_path, '/', 1) = user_id::text
    )
  ) not valid;

-- Security-definer helper avoids granting anon/authenticated SELECT on
-- public.complaints.user_id while verifying object-path ownership on reads.
create or replace function public.is_approved_complaint_photo(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select object_name is not null
    and object_name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and exists (
      select 1
      from public.complaints c
      where c.photo_path = object_name
        and c.moderation_status = 'approved'
        and c.user_id::text = pg_catalog.split_part(object_name, '/', 1)
    );
$$;

revoke all on function public.is_approved_complaint_photo(text) from public;
grant execute on function public.is_approved_complaint_photo(text) to anon, authenticated;

drop policy "Residents and public can read complaint photos" on storage.objects;
create policy "Residents and public can read complaint photos"
  on storage.objects for select to anon, authenticated
  using (
    bucket_id = 'complaint-photos'
    and (
      (storage.foldername(name))[1] = (select auth.uid())::text
      or (select public.is_approved_complaint_photo(name))
      or (select public.is_admin())
    )
  );

-- 2. SEN-006 & MISS-001: Atomic photo upload quota using VOLATILE PL/pgSQL and
-- a row-level `FOR NO KEY UPDATE` lock on public.profiles (serializes across
-- READ COMMITTED, REPEATABLE READ, and SERIALIZABLE without blocking FK KEY
-- SHARE checks; excludes object_name so threshold < 25 is exact regardless of
-- whether WITH CHECK sees the pending row).
drop policy "Residents upload photos to their own folder" on storage.objects;
drop function if exists public.can_upload_complaint_photo();

create function public.can_upload_complaint_photo(object_name text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_other_count integer;
begin
  if v_uid is null then
    return false;
  end if;

  if object_name is null
    or object_name !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    or pg_catalog.split_part(object_name, '/', 1) <> v_uid::text
  then
    return false;
  end if;

  perform 1
  from public.profiles
  where id = v_uid
    and adult_confirmed_at is not null
  for no key update;

  if not found then
    return false;
  end if;

  select count(*)::integer into v_other_count
  from storage.objects existing
  where existing.bucket_id = 'complaint-photos'
    and pg_catalog.split_part(existing.name, '/', 1) = v_uid::text
    and existing.name <> object_name;

  return v_other_count < 25;
end;
$$;

revoke all on function public.can_upload_complaint_photo(text) from public, anon, authenticated;
grant execute on function public.can_upload_complaint_photo(text) to authenticated;

create policy "Residents upload photos to their own folder"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'complaint-photos'
    and pg_catalog.split_part(name, '/', 1) = (select auth.uid())::text
    and name ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
    and (select public.can_upload_complaint_photo(name))
  );

-- Align posting rate limit with `FOR NO KEY UPDATE` on public.profiles so it
-- is serialized under REPEATABLE READ / SERIALIZABLE as well as READ COMMITTED.
create or replace function public.set_complaint_ward_and_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_attempts integer;
begin
  if tg_op = 'INSERT' then
    perform 1
    from public.profiles
    where id = new.user_id
    for no key update;

    perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(new.user_id::text, 0)
    );

    delete from public.posting_attempts
    where user_id = new.user_id
      and created_at <= pg_catalog.now() - interval '1 hour';

    select count(*)::integer into recent_attempts
    from public.posting_attempts
    where user_id = new.user_id
      and created_at > pg_catalog.now() - interval '1 hour';

    if recent_attempts >= 5 then
      raise exception using
        errcode = 'P0001',
        message = 'Posting rate limit exceeded. Try again later.';
    end if;

    insert into public.posting_attempts (user_id)
    values (new.user_id);
  end if;

  select id into new.ward_id
  from public.wards
  where extensions.st_covers(boundary, new.location)
  order by id
  limit 1;

  return new;
end;
$$;

revoke all on function public.set_complaint_ward_and_rate_limit() from public;

-- 3. SEN-006: Durable per-user rate limiting for Edge Functions (service_role only).
create table if not exists public.function_rate_limits (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null check (endpoint in ('civic-chat', 'similar-complaints', 'delete-account')),
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists function_rate_limits_lookup_idx
  on public.function_rate_limits (user_id, endpoint, created_at);

alter table public.function_rate_limits enable row level security;

revoke all on table public.function_rate_limits from public, anon, authenticated;
grant all on table public.function_rate_limits to service_role;

create or replace function public.consume_function_rate_limit(
  target_user_id uuid,
  target_endpoint text,
  max_requests integer,
  window_seconds integer
)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  recent_count integer;
begin
  if target_user_id is null
    or target_endpoint not in ('civic-chat', 'similar-complaints', 'delete-account')
    or max_requests is null or max_requests < 1
    or window_seconds is null or window_seconds < 1
  then
    raise exception using errcode = '22023', message = 'Invalid rate limit parameters.';
  end if;

  perform 1
  from public.profiles
  where id = target_user_id
  for no key update;

  if not found then
    return false;
  end if;

  delete from public.function_rate_limits
  where user_id = target_user_id
    and endpoint = target_endpoint
    and created_at <= pg_catalog.now() - pg_catalog.make_interval(secs => window_seconds);

  select count(*)::integer into recent_count
  from public.function_rate_limits
  where user_id = target_user_id
    and endpoint = target_endpoint
    and created_at > pg_catalog.now() - pg_catalog.make_interval(secs => window_seconds);

  if recent_count >= max_requests then
    return false;
  end if;

  insert into public.function_rate_limits (user_id, endpoint)
  values (target_user_id, target_endpoint);

  return true;
end;
$$;

revoke all on function public.consume_function_rate_limit(uuid, text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_function_rate_limit(uuid, text, integer, integer)
  to service_role;

-- 4. MISS-004: Per-user rate limit on public.reports INSERT (15/hour) to prevent
-- starving the admin community-flag queue.
create table if not exists public.report_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default pg_catalog.now()
);

create index if not exists report_attempts_user_created_idx
  on public.report_attempts (user_id, created_at);

alter table public.report_attempts enable row level security;

revoke all on table public.report_attempts from public, anon, authenticated;
grant all on table public.report_attempts to service_role;

create or replace function public.enforce_report_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_reports integer;
begin
  perform 1
  from public.profiles
  where id = new.reporter_id
  for no key update;

  delete from public.report_attempts
  where user_id = new.reporter_id
    and created_at <= pg_catalog.now() - interval '1 hour';

  select count(*)::integer into recent_reports
  from public.report_attempts
  where user_id = new.reporter_id
    and created_at > pg_catalog.now() - interval '1 hour';

  if recent_reports >= 15 then
    raise exception using
      errcode = 'P0001',
      message = 'Report rate limit exceeded. Try again later.';
  end if;

  insert into public.report_attempts (user_id)
  values (new.reporter_id);

  return new;
end;
$$;

revoke all on function public.enforce_report_rate_limit() from public;

drop trigger if exists reports_enforce_rate_limit on public.reports;
create trigger reports_enforce_rate_limit
  before insert on public.reports
  for each row execute function public.enforce_report_rate_limit();

-- 5. BUG-001 (Regression trap #5) & Info #4a:
--    - Do NOT bump updated_at on embedding-only updates (prevents spurious
--      optimistic-concurrency conflicts when admins update status right after
--      indexing completes).
--    - Clear stored vector embedding whenever a complaint is rejected.
create or replace function public.update_complaint_timestamp()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id is not distinct from old.user_id
    and new.category_id is not distinct from old.category_id
    and new.ward_id is not distinct from old.ward_id
    and new.title is not distinct from old.title
    and new.description is not distinct from old.description
    and extensions.st_orderingequals(new.location, old.location)
    and new.photo_path is not distinct from old.photo_path
    and new.status is not distinct from old.status
    and new.moderation_status is not distinct from old.moderation_status
  then
    new.updated_at := old.updated_at;
    return new;
  end if;

  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

revoke all on function public.update_complaint_timestamp() from public;

create or replace function public.clear_embedding_on_reject()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.moderation_status = 'rejected' then
    new.embedding := null;
  end if;
  return new;
end;
$$;

revoke all on function public.clear_embedding_on_reject() from public;

drop trigger if exists complaints_a_clear_embedding_on_reject on public.complaints;
create trigger complaints_a_clear_embedding_on_reject
  before update of moderation_status on public.complaints
  for each row execute function public.clear_embedding_on_reject();

-- 6. BUG-001: Atomic admin removal of a reported complaint that resolves ALL
-- open reports for that complaint while preserving status history, timestamps,
-- and admin accountability (auth.uid() recorded in changed_by & reviewed_by).
create or replace function public.admin_reject_reported_complaint(
  target_complaint_id uuid,
  expected_updated_at timestamptz default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_admin_id uuid := (select auth.uid());
  v_complaint record;
  v_reports_resolved integer := 0;
  v_already_rejected boolean := false;
begin
  if v_admin_id is null or not (select public.is_admin()) then
    raise exception using
      errcode = '42501',
      message = 'Admin access required.';
  end if;

  if target_complaint_id is null then
    raise exception using
      errcode = '22023',
      message = 'Complaint ID is required.';
  end if;

  select id, status, moderation_status, updated_at
  into v_complaint
  from public.complaints
  where id = target_complaint_id
  for update;

  if not found then
    raise exception using
      errcode = 'P0002',
      message = 'Complaint not found.';
  end if;

  if expected_updated_at is not null
    and v_complaint.updated_at is distinct from expected_updated_at
  then
    raise exception using
      errcode = '40001',
      message = 'This complaint changed since you loaded it. Reload the queue and review it again.';
  end if;

  if v_complaint.moderation_status = 'rejected' and v_complaint.status = 'rejected' then
    v_already_rejected := true;
  else
    update public.complaints
    set moderation_status = 'rejected',
        status = 'rejected',
        embedding = null
    where id = target_complaint_id;
  end if;

  update public.reports
  set reviewed_at = pg_catalog.now(),
      reviewed_by = v_admin_id
  where complaint_id = target_complaint_id
    and reviewed_at is null;

  get diagnostics v_reports_resolved = row_count;

  return pg_catalog.jsonb_build_object(
    'complaint_id', target_complaint_id,
    'reports_resolved', v_reports_resolved,
    'already_rejected', v_already_rejected
  );
end;
$$;

revoke all on function public.admin_reject_reported_complaint(uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.admin_reject_reported_complaint(uuid, timestamptz)
  to authenticated;

-- 7. Obsolete RPC removal (hold_complaint_for_review / app.allow_complaint_hold),
-- BUG-006 display_name non-blank check, and confirm_adult() preserve-timestamp fix.
create or replace function public.protect_complaint_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is not null
    and coalesce((select auth.role()), '') <> 'service_role'
    and not (select public.is_admin())
    and (
      old.status is distinct from new.status
      or old.moderation_status is distinct from new.moderation_status
    )
  then
    raise exception using
      errcode = '42501',
      message = 'Only admins can change complaint status or moderation.';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_complaint_workflow() from public;
drop function if exists public.hold_complaint_for_review(uuid);

create or replace function public.confirm_adult()
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  confirmed_at timestamptz;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '28000', message = 'Authentication required.';
  end if;

  update public.profiles
  set adult_confirmed_at = coalesce(adult_confirmed_at, pg_catalog.now())
  where id = (select auth.uid())
  returning adult_confirmed_at into confirmed_at;

  if confirmed_at is null then
    raise exception using errcode = 'P0002', message = 'Profile not found.';
  end if;

  return confirmed_at;
end;
$$;

revoke all on function public.confirm_adult() from public;
grant execute on function public.confirm_adult() to authenticated;

alter table public.profiles
  add constraint profiles_display_name_not_blank
  check (char_length(pg_catalog.btrim(display_name)) between 1 and 80) not valid;
