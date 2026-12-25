-- Phase 3 remediation fix: enforce true mutual exclusion under READ COMMITTED,
-- REPEATABLE READ, and SERIALIZABLE isolation levels.
-- A pure SELECT ... FOR NO KEY UPDATE on public.profiles does NOT bump tuple
-- xmin/xmax, so PostgreSQL REPEATABLE READ allowed two concurrent sessions to
-- read the same stale snapshot and exceed posting/report/photo/function limits
-- (verified live on PostgreSQL 17.12: 6/5 posting attempts, 16/15 reports).
-- Updating a per-user monotonic version row forces a real 40001 serialization
-- failure under REPEATABLE READ and SERIALIZABLE while serializing cleanly
-- under READ COMMITTED.

create table if not exists public.user_quota_versions (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  version bigint not null default 0
);

alter table public.user_quota_versions enable row level security;

revoke all on table public.user_quota_versions from public, anon, authenticated;
grant all on table public.user_quota_versions to service_role;

create or replace function public.bump_user_quota_version(target_user_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if target_user_id is null then
    raise exception using errcode = '22023', message = 'User ID is required.';
  end if;

  insert into public.user_quota_versions (user_id, version)
  values (target_user_id, 1)
  on conflict (user_id) do update
    set version = public.user_quota_versions.version + 1;
end;
$$;

revoke all on function public.bump_user_quota_version(uuid) from public, anon, authenticated;

create or replace function public.can_upload_complaint_photo(object_name text)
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
    and adult_confirmed_at is not null;

  if not found then
    return false;
  end if;

  perform public.bump_user_quota_version(v_uid);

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
    perform public.bump_user_quota_version(new.user_id);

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

create or replace function public.enforce_report_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent_reports integer;
begin
  perform public.bump_user_quota_version(new.reporter_id);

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

  perform 1 from public.profiles where id = target_user_id;
  if not found then
    return false;
  end if;

  perform public.bump_user_quota_version(target_user_id);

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
