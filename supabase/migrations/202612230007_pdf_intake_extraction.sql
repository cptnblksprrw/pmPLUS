create role pmplus_intake_extractor nologin;

create table public.intake_attempts (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.intake_sources(id) on delete restrict,
  source_version integer not null check (source_version = 1),
  contract_version integer not null check (contract_version = 1),
  operation_key uuid not null,
  started_by uuid not null references public.staff(id),
  started_at timestamptz not null default clock_timestamp(),
  deadline_at timestamptz not null default (clock_timestamp() + interval '30 seconds'),
  finished_at timestamptz,
  status text not null default 'running' check (status in ('running', 'ready', 'failed')),
  failure text check (failure in ('timeout', 'unavailable', 'missing_text', 'invalid_result', 'source_unavailable')),
  result jsonb check (jsonb_typeof(result) = 'object' and octet_length(result::text) <= 65536),
  unique (source_id, operation_key),
  unique (source_id, id),
  check ((status = 'running' and finished_at is null and result is null and failure is null)
      or (status = 'ready' and finished_at is not null and result is not null and failure is null)
      or (status = 'failed' and finished_at is not null and result is null and failure is not null))
);
create unique index intake_one_running_attempt on public.intake_attempts (source_id) where status = 'running';
create index intake_attempt_history on public.intake_attempts (source_id, started_at desc);

alter table public.intake_attempts enable row level security;
revoke all on public.intake_attempts from public, anon, authenticated;
grant select on public.intake_attempts to authenticated;
create policy intake_attempts_read on public.intake_attempts for select to authenticated using (public.can_use_intake());

-- Record even requests that encountered an existing attempt, so their retries
-- keep referring to it after a failure or timeout.
create table public.intake_extraction_requests (
  source_id uuid not null,
  operation_key uuid not null,
  attempt_id uuid not null,
  primary key (source_id, operation_key),
  foreign key (source_id, attempt_id) references public.intake_attempts(source_id, id)
);
alter table public.intake_extraction_requests enable row level security;
revoke all on public.intake_extraction_requests from public, anon, authenticated;

create function public.claim_intake_extraction(p_source uuid, p_operation uuid, p_retry boolean) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare source public.intake_sources; attempt public.intake_attempts; prior_count integer;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  select * into source from public.intake_sources where id = p_source for update;
  if source.id is null then raise exception 'Source not found' using errcode = 'P0002'; end if;
  if source.verified_at is null then raise exception 'Verify this source first' using errcode = 'PT409'; end if;

  update public.intake_attempts set status = 'failed', failure = 'timeout', finished_at = clock_timestamp()
    where source_id = p_source and status = 'running' and deadline_at <= clock_timestamp();

  select a.* into attempt from public.intake_extraction_requests r join public.intake_attempts a on a.id = r.attempt_id
    where r.source_id = p_source and r.operation_key = p_operation;
  if found then return jsonb_build_object('claimed', false, 'attempt', to_jsonb(attempt)); end if;
  select * into attempt from public.intake_attempts where source_id = p_source order by started_at desc, id desc limit 1;
  if attempt.id is not null and (attempt.status in ('running', 'ready') or p_retry is not true) then
    insert into public.intake_extraction_requests values (p_source, p_operation, attempt.id);
    return jsonb_build_object('claimed', false, 'attempt', to_jsonb(attempt));
  end if;

  select count(*) into prior_count from public.intake_attempts where source_id = p_source;
  insert into public.intake_attempts(source_id, source_version, contract_version, operation_key, started_by)
    values (p_source, source.version, 1, p_operation, auth.uid()) returning * into attempt;
  insert into public.intake_extraction_requests values (p_source, p_operation, attempt.id);
  return jsonb_build_object('claimed', true, 'attempt', to_jsonb(attempt), 'prior_count', prior_count);
end $$;

create function public.finish_intake_extraction(
  p_source uuid, p_version integer, p_attempt uuid, p_result jsonb, p_failure text
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare attempt public.intake_attempts;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  if not exists (select 1 from public.intake_sources where id = p_source and version = p_version and verified_at is not null) then
    raise exception 'Verified source not found' using errcode = 'P0002';
  end if;

  select * into attempt from public.intake_attempts
    where id = p_attempt and source_id = p_source and source_version = p_version and contract_version = 1 for update;
  if attempt.id is null then raise exception 'Attempt not found' using errcode = 'P0002'; end if;
  -- Lock before checking the clock so a writer that waited cannot commit after its lease.
  if attempt.status = 'running' then
    if attempt.deadline_at <= clock_timestamp() then
      p_result := null;
      p_failure := 'timeout';
    end if;
    update public.intake_attempts set result = p_result, failure = p_failure,
      status = case when p_failure is null then 'ready' else 'failed' end, finished_at = clock_timestamp()
      where id = attempt.id returning * into attempt;
  end if;
  return to_jsonb(attempt);
end $$;

revoke all on function public.claim_intake_extraction(uuid,uuid,boolean),
  public.finish_intake_extraction(uuid,integer,uuid,jsonb,text) from public, anon, authenticated;
grant usage on schema public to pmplus_intake_extractor;
grant execute on function public.claim_intake_extraction(uuid,uuid,boolean),
  public.finish_intake_extraction(uuid,integer,uuid,jsonb,text) to pmplus_intake_extractor;
