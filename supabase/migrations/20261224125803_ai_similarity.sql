create extension if not exists vector with schema extensions;

alter table public.complaints
  add column embedding extensions.vector(384);

create index complaints_embedding_hnsw_idx
  on public.complaints
  using hnsw (embedding extensions.vector_cosine_ops);

create function public.search_similar_complaints(
  query_embedding extensions.vector(384),
  query_category text default null,
  match_count integer default 5,
  query_threshold double precision default 0.6
)
returns table (
  id uuid,
  title text,
  category_id text,
  ward_id uuid,
  status public.complaint_status,
  similarity double precision
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.title,
    c.category_id,
    c.ward_id,
    c.status,
    (1 - (c.embedding operator(extensions.<=>) query_embedding))::double precision
  from public.complaints c
  where c.moderation_status = 'approved'
    and c.embedding is not null
    and (query_category is null or c.category_id = query_category)
    and (c.embedding operator(extensions.<=>) query_embedding)
      <= (1 - least(greatest(query_threshold, 0), 1))
  order by c.embedding operator(extensions.<=>) query_embedding
  limit least(greatest(match_count, 1), 10);
$$;

revoke all on function public.search_similar_complaints(
  extensions.vector, text, integer, double precision
) from public, anon, authenticated;
grant execute on function public.search_similar_complaints(
  extensions.vector, text, integer, double precision
) to service_role;
