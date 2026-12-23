-- Shared, private synthetic intake. The verifier role has no login or table grants.
create role pmplus_intake_verifier nologin;

create table public.intake_sources (
  id uuid primary key default gen_random_uuid(),
  operation_key uuid not null,
  object_key text generated always as ('intake/' || id::text || '.pdf') stored unique,
  filename text not null check (length(filename) between 1 and 180),
  byte_size integer not null check (byte_size between 10 and 20971520),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  version integer not null default 1 check (version = 1),
  uploaded_by uuid not null references public.staff(id),
  uploader_name text not null,
  created_at timestamptz not null default now(),
  pages integer check (pages between 1 and 20),
  verified_by uuid references public.staff(id),
  verified_at timestamptz,
  unique (uploaded_by, operation_key),
  check ((verified_at is null and pages is null and verified_by is null)
      or (verified_at is not null and pages is not null and verified_by is not null))
);
create index intake_verified_digest on public.intake_sources (sha256) where verified_at is not null;

create table public.intake_targets (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.intake_sources(id) on delete restrict,
  created_by uuid not null references public.staff(id),
  created_at timestamptz not null default now(),
  revision integer not null default 1 check (revision > 0),
  edited_by uuid not null references public.staff(id),
  edited_at timestamptz not null default now(),
  unique (source_id, id)
);

create table public.intake_publications (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null,
  target_id uuid not null unique,
  job_id uuid not null unique references public.jobs(id) on delete restrict,
  reviewed_revision integer not null check (reviewed_revision > 0),
  reviewed_by uuid not null references public.staff(id),
  reviewed_at timestamptz not null,
  published_by uuid not null references public.staff(id),
  published_at timestamptz not null default now(),
  foreign key (source_id, target_id) references public.intake_targets(source_id, id) on delete restrict
);
create index intake_publications_source on public.intake_publications(source_id);

create function public.can_use_intake() returns boolean
language sql stable set search_path = public, pg_temp as $$
  select public.has_cap('job_edit') and public.has_cap('attachment_upload');
$$;

alter table public.intake_sources enable row level security;
alter table public.intake_targets enable row level security;
alter table public.intake_publications enable row level security;
revoke all on public.intake_sources, public.intake_targets, public.intake_publications from public, anon, authenticated;
grant select on public.intake_sources, public.intake_targets to authenticated;
create policy intake_sources_read on public.intake_sources for select to authenticated using (public.can_use_intake());
create policy intake_targets_read on public.intake_targets for select to authenticated using (public.can_use_intake());

create function public.begin_intake(p_operation uuid, p_filename text, p_size integer, p_sha256 text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare source public.intake_sources;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  insert into public.intake_sources(operation_key, filename, byte_size, sha256, uploaded_by, uploader_name)
    select p_operation, p_filename, p_size, p_sha256, id, display_name from public.staff where id = auth.uid()
    on conflict (uploaded_by, operation_key) do nothing;
  select * into strict source from public.intake_sources where uploaded_by = auth.uid() and operation_key = p_operation;
  if (source.filename, source.byte_size, source.sha256) is distinct from (p_filename, p_size, p_sha256) then
    raise exception 'Upload operation changed' using errcode = 'PT409';
  end if;
  return source.id;
end $$;

create function public.verify_intake(
  p_source uuid, p_version integer, p_key text, p_size integer, p_sha256 text, p_pages integer
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare source public.intake_sources;
begin
  -- The harness passes the current authorized staff identity while assuming only the verifier role.
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  select * into source from public.intake_sources where id = p_source for update;
  if source.id is null
    or (source.version, source.object_key, source.byte_size, source.sha256) is distinct from (p_version, p_key, p_size, p_sha256)
    or p_pages is null or p_pages not between 1 and 20
    or not exists (
      select 1 from storage.objects where bucket_id = 'job-pdfs' and name = source.object_key and metadata->>'size' = source.byte_size::text
    ) then
    raise exception 'Storage verification did not match' using errcode = '22023';
  end if;
  if source.verified_at is not null then
    if source.pages is distinct from p_pages then raise exception 'Verification cannot change' using errcode = '22023'; end if;
    return;
  end if;
  update public.intake_sources set pages = p_pages, verified_at = now(), verified_by = auth.uid() where id = source.id;
  insert into public.intake_targets(source_id, created_by, edited_by) values (source.id, auth.uid(), auth.uid());
end $$;

revoke all on function public.can_use_intake(), public.begin_intake(uuid,text,integer,text),
  public.verify_intake(uuid,integer,text,integer,text,integer) from public, anon, authenticated;
grant execute on function public.can_use_intake(), public.begin_intake(uuid,text,integer,text) to authenticated;
grant usage on schema public to pmplus_intake_verifier;
grant execute on function public.verify_intake(uuid,integer,text,integer,text,integer) to pmplus_intake_verifier;

create policy intake_pdf_read on storage.objects for select to authenticated using (
  bucket_id = 'job-pdfs' and exists (select 1 from public.intake_sources where object_key = name)
);
create policy intake_pdf_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'job-pdfs' and exists (select 1 from public.intake_sources where object_key = name and verified_at is null)
);

-- Writers take the source lock first when checking other targets, then this lock.
create function public.lock_intake_target(p_target uuid, p_revision integer) returns public.intake_targets
language plpgsql set search_path = public, pg_temp as $$
declare target public.intake_targets;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  select * into target from public.intake_targets where id = p_target for update;
  if target.id is null then raise exception 'Target not found' using errcode = 'P0002'; end if;
  if target.revision is distinct from p_revision then raise exception 'Review revision changed' using errcode = 'PT409'; end if;
  return target;
end $$;
revoke all on function public.lock_intake_target(uuid,integer) from public, anon, authenticated;
