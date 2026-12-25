-- Phase 6: Shared atomic AI provider budget counters (chat + moderation + translation + retries).
-- Additive migration; does NOT store raw prompts, queries, or citizen text.
-- Feature flag ENABLE_GEMINI_CHAT defaults to false in Edge Functions.

create table if not exists public.ai_usage_buckets (
  bucket_key text primary key check (char_length(bucket_key) between 3 and 80),
  scope text not null check (scope in ('global_rpm', 'global_rpd', 'chat_rpd', 'moderation_rpd', 'complex_rpd')),
  request_count integer not null default 0 check (request_count >= 0),
  expires_at timestamptz not null,
  updated_at timestamptz not null default pg_catalog.now()
);

create index if not exists ai_usage_buckets_expires_idx
  on public.ai_usage_buckets (expires_at);

alter table public.ai_usage_buckets enable row level security;

revoke all on table public.ai_usage_buckets from public, anon, authenticated;
grant all on table public.ai_usage_buckets to service_role;

-- Atomically reserves 1 outbound provider HTTP request across BOTH the shared
-- global RPM/RPD buckets and the purpose-specific daily reserve bucket.
-- Every actual outbound call — including retries and query-translation calls —
-- MUST invoke this RPC before issuing fetch().
create or replace function public.consume_ai_provider_call(
  target_purpose text,
  max_global_rpm integer default 15,
  max_global_rpd integer default 500,
  max_purpose_rpd integer default 400
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := pg_catalog.now();
  v_min_bucket text := 'global:rpm:' || pg_catalog.to_char(v_now at time zone 'UTC', 'YYYYMMDDHH24MI');
  v_day_key text := pg_catalog.to_char(v_now at time zone 'UTC', 'YYYYMMDD');
  v_day_bucket text := 'global:rpd:' || v_day_key;
  v_purpose_scope text;
  v_purpose_bucket text;
  v_rpm integer;
  v_rpd integer;
  v_purpose_count integer;
begin
  if target_purpose not in ('chat', 'moderation', 'complex') then
    raise exception using errcode = '22023', message = 'Invalid AI budget purpose.';
  end if;
  if max_global_rpm is null or max_global_rpm < 1
    or max_global_rpd is null or max_global_rpd < 1
    or max_purpose_rpd is null or max_purpose_rpd < 1
  then
    raise exception using errcode = '22023', message = 'Invalid AI budget limits.';
  end if;

  v_purpose_scope := target_purpose || '_rpd';
  v_purpose_bucket := target_purpose || ':rpd:' || v_day_key;

  -- Prune expired buckets opportunistically (small bounded table).
  delete from public.ai_usage_buckets where expires_at <= v_now;

  -- Ensure all 3 bucket rows exist before taking ordered row locks (deadlock-free).
  insert into public.ai_usage_buckets (bucket_key, scope, request_count, expires_at)
  values
    (v_min_bucket, 'global_rpm', 0, v_now + interval '5 minutes'),
    (v_day_bucket, 'global_rpd', 0, v_now + interval '2 days'),
    (v_purpose_bucket, v_purpose_scope, 0, v_now + interval '2 days')
  on conflict (bucket_key) do nothing;

  -- Lock in canonical alphabetical bucket_key order to prevent deadlocks.
  perform 1
  from public.ai_usage_buckets
  where bucket_key in (v_min_bucket, v_day_bucket, v_purpose_bucket)
  order by bucket_key
  for update;

  select request_count into v_rpm from public.ai_usage_buckets where bucket_key = v_min_bucket;
  select request_count into v_rpd from public.ai_usage_buckets where bucket_key = v_day_bucket;
  select request_count into v_purpose_count from public.ai_usage_buckets where bucket_key = v_purpose_bucket;

  if v_rpm >= max_global_rpm then
    return pg_catalog.jsonb_build_object('allowed', false, 'reason', 'global_rpm', 'rpm', v_rpm, 'rpd', v_rpd, 'purpose_rpd', v_purpose_count);
  end if;
  if v_rpd >= max_global_rpd then
    return pg_catalog.jsonb_build_object('allowed', false, 'reason', 'global_rpd', 'rpm', v_rpm, 'rpd', v_rpd, 'purpose_rpd', v_purpose_count);
  end if;
  if v_purpose_count >= max_purpose_rpd then
    return pg_catalog.jsonb_build_object('allowed', false, 'reason', 'purpose_rpd', 'rpm', v_rpm, 'rpd', v_rpd, 'purpose_rpd', v_purpose_count);
  end if;

  update public.ai_usage_buckets
  set request_count = request_count + 1,
      updated_at = v_now
  where bucket_key in (v_min_bucket, v_day_bucket, v_purpose_bucket);

  return pg_catalog.jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'rpm', v_rpm + 1,
    'rpd', v_rpd + 1,
    'purpose_rpd', v_purpose_count + 1
  );
end;
$$;

revoke all on function public.consume_ai_provider_call(text, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.consume_ai_provider_call(text, integer, integer, integer)
  to service_role;
