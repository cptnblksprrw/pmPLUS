create role pmplus_intake_reviewer nologin;

alter table public.intake_targets
  add column creation_key uuid,
  add column attempt_id uuid,
  add column draft jsonb check (jsonb_typeof(draft) = 'object' and octet_length(draft::text) <= 320000),
  add column dispositions jsonb check (jsonb_typeof(dispositions) = 'object' and octet_length(dispositions::text) <= 196608),
  add column selected_rows text[] not null default '{}' check (cardinality(selected_rows) <= 200),
  add column reviewed_revision integer,
  add column reviewed_by uuid references public.staff(id),
  add column reviewed_at timestamptz,
  add column reviewed_warnings jsonb,
  add column review_reason text check (length(review_reason) <= 500),
  add unique (source_id, creation_key),
  add foreign key (source_id, attempt_id) references public.intake_attempts(source_id, id),
  add check (
    (reviewed_revision is null and reviewed_by is null and reviewed_at is null and reviewed_warnings is null and review_reason is null)
    or (reviewed_revision is not null and reviewed_revision = revision and reviewed_by is not null and reviewed_at is not null
        and reviewed_warnings is not null and draft is not null)
  );

create table public.intake_jacket_ids (
  id uuid primary key,
  target_id uuid not null references public.intake_targets(id) on delete restrict,
  parent_id uuid
);
alter table public.intake_jacket_ids enable row level security;
revoke all on public.intake_jacket_ids from public, anon, authenticated;

create function public.add_intake_target(p_source uuid, p_operation uuid, p_confirmed boolean) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare target_id uuid;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  if p_operation is null or p_confirmed is not true then raise exception 'Confirm another jacket' using errcode = '22023'; end if;
  if not exists (select 1 from public.intake_sources where id = p_source and verified_at is not null) then
    raise exception 'Verified source not found' using errcode = 'P0002';
  end if;
  insert into public.intake_targets(source_id, creation_key, created_by, edited_by)
    values (p_source, p_operation, auth.uid(), auth.uid())
    on conflict (source_id, creation_key) do nothing;
  select id into strict target_id from public.intake_targets where source_id = p_source and creation_key = p_operation;
  return target_id;
end $$;

-- Draft writes, review and publication serialize their warning snapshots. Manual jacket
-- reference checks are advisory. A repeated reference never prevents a regular job save.
create function public.intake_warnings(p_target uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  with current_target as (
    select t.*, s.sha256, nullif(t.draft #>> '{data,po_reference}', '') as po,
      nullif(t.draft #>> '{data,proposal_reference}', '') as pn
    from public.intake_targets t join public.intake_sources s on s.id = t.source_id
    where t.id = p_target and public.can_use_intake()
  ), other_targets as (
    select t.id as target_id, p.job_id, coalesce(j.title, t.draft #>> '{data,title}') as title,
      case when p.job_id is not null then j.po_reference else t.draft #>> '{data,po_reference}' end as po,
      case when p.job_id is not null then j.proposal_reference else t.draft #>> '{data,proposal_reference}' end as pn,
      case when s.sha256 = c.sha256 then array(
        select r from unnest(t.selected_rows) r where r = any(c.selected_rows) order by r
      ) else '{}' end as rows, (t.source_id <> c.source_id and s.sha256 = c.sha256) as same_pdf
    from current_target c
    join public.intake_targets t on t.id <> c.id and t.draft is not null
    join public.intake_sources s on s.id = t.source_id
    left join public.intake_publications p on p.target_id = t.id
    left join public.jobs j on j.id = p.job_id
    union all
    select null, j.id, j.title, j.po_reference, j.proposal_reference, '{}'::text[], false
    from current_target c cross join public.jobs j
    where (j.po_reference = c.po or j.proposal_reference = c.pn)
      and not exists (select 1 from public.intake_publications p where p.job_id = j.id)
  ), findings as (
    select o.target_id, o.job_id, o.title, o.rows, o.same_pdf, coalesce(o.po = c.po, false) as po, coalesce(o.pn = c.pn, false) as pn
    from current_target c cross join other_targets o
    where o.same_pdf or cardinality(o.rows) > 0 or o.po = c.po or o.pn = c.pn
  )
  select coalesce(jsonb_agg(to_jsonb(findings) order by coalesce(job_id, target_id)), '[]'::jsonb) from findings;
$$;

create function public.save_intake_draft(
  p_target uuid, p_revision integer, p_attempt uuid, p_draft jsonb, p_dispositions jsonb, p_rows text[]
) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare target public.intake_targets; registered_count integer;
begin
  perform pg_advisory_xact_lock(61026, 2);
  target := public.lock_intake_target(p_target, p_revision);
  if target.reviewed_revision = target.revision and exists (select 1 from public.intake_publications where target_id = p_target) then
    raise exception 'This jacket is published' using errcode = 'PT409';
  end if;
  if p_attempt is not null and not exists (
    select 1 from public.intake_attempts where id = p_attempt and source_id = target.source_id and status = 'ready'
  ) then raise exception 'Candidate attempt is not available' using errcode = '22023'; end if;

  -- Reserve the UUIDs to their original target and portion, including across abandoned edits.
  with parts as (
    select portion from jsonb_array_elements(p_draft #> '{data,portions}') portion
  ), entities as (
    select (portion->>'id')::uuid as id, null::uuid as parent_id from parts
    union all
    select (material->>'id')::uuid, (portion->>'id')::uuid
    from parts cross join lateral jsonb_array_elements(portion->'materials') material
  ), registered as (
    insert into public.intake_jacket_ids as previous(id, target_id, parent_id)
      select id, p_target, parent_id from entities
      on conflict (id) do update set target_id = excluded.target_id
        where previous.target_id = excluded.target_id and previous.parent_id is not distinct from excluded.parent_id
      returning id
  )
  select count(*) into registered_count from registered;
  if registered_count is distinct from (
    select count(*) + coalesce(sum(jsonb_array_length(p->'materials')),0)
    from jsonb_array_elements(p_draft #> '{data,portions}') p
  ) then raise exception 'Jacket IDs already belong to another target or portion' using errcode = '22023'; end if;

  update public.intake_targets set revision = revision + 1, edited_by = auth.uid(), edited_at = now(),
    attempt_id = p_attempt, draft = p_draft, dispositions = p_dispositions, selected_rows = p_rows,
    reviewed_revision = null, reviewed_by = null, reviewed_at = null, reviewed_warnings = null, review_reason = null
    where id = p_target returning revision into target.revision;
  return target.revision;
end $$;

create function public.review_intake_target(
  p_target uuid, p_revision integer, p_warnings jsonb, p_reason text, p_whole_pdf boolean
) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare target public.intake_targets; warnings jsonb;
begin
  perform pg_advisory_xact_lock(61026, 2);
  target := public.lock_intake_target(p_target, p_revision);
  if target.draft is null or p_whole_pdf is not true then
    raise exception 'Save the draft and acknowledge access to the full original' using errcode = '22023';
  end if;
  if exists (select 1 from public.intake_publications where target_id = p_target) then
    raise exception 'This jacket is published' using errcode = 'PT409';
  end if;
  warnings := public.intake_warnings(p_target);
  if p_warnings is distinct from warnings then raise exception 'Review warnings changed' using errcode = 'PT409'; end if;
  if exists (select 1 from jsonb_array_elements(warnings) w where jsonb_array_length(w->'rows') > 0)
      and nullif(btrim(p_reason), '') is null then
    raise exception 'Explain the intentional overlap' using errcode = '22023';
  end if;
  -- A fresh review changes the revision, so a stale tab cannot publish using a newer approval.
  update public.intake_targets set revision = revision + 1, reviewed_revision = revision + 1,
    reviewed_by = auth.uid(), reviewed_at = now(), reviewed_warnings = warnings, review_reason = nullif(btrim(p_reason), '')
    where id = p_target returning revision into target.revision;
  return target.revision;
end $$;

create function public.publish_intake_target(p_target uuid, p_revision integer) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare target public.intake_targets; published_job uuid; link_id uuid;
begin
  if not public.can_use_intake() then raise exception 'Access denied' using errcode = '42501'; end if;
  perform pg_advisory_xact_lock(61026, 2);
  select job_id into published_job from public.intake_publications where target_id = p_target;
  if found then return published_job; end if;

  target := public.lock_intake_target(p_target, p_revision);
  if target.reviewed_revision is distinct from target.revision then
    raise exception 'Review the current draft before publishing' using errcode = 'PT409';
  end if;
  if not exists (select 1 from public.intake_sources where id = target.source_id and verified_at is not null) then
    raise exception 'Verify PDF before publishing' using errcode = 'PT409';
  end if;
  if target.reviewed_warnings is distinct from public.intake_warnings(p_target) then
    raise exception 'Review warnings changed' using errcode = 'PT409';
  end if;

  published_job := public.save_job(null, null, target.draft->'data');
  insert into public.intake_publications(source_id, target_id, job_id, reviewed_revision, reviewed_by, reviewed_at, published_by)
    values (target.source_id, p_target, published_job, p_revision, target.reviewed_by, target.reviewed_at, auth.uid())
    returning id into link_id;
  insert into public.audit_events(job_id, actor_id, action, after_data) values (
    published_job, auth.uid(), 'intake.published',
    jsonb_build_object('link_id', link_id, 'target_id', p_target, 'reviewed_revision', p_revision, 'reviewed_by', target.reviewed_by)
  );
  return published_job;
end $$;

create function public.intake_targets_for_source(p_source uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg((to_jsonb(t) - array['draft','dispositions','reviewed_warnings','review_reason','selected_rows']) || jsonb_build_object(
    'title', t.draft #>> '{data,title}',
    'creator_name', creator.display_name, 'editor_name', editor.display_name,
    'reviewer_name', reviewer.display_name, 'publication', to_jsonb(p) ||
      jsonb_build_object('publisher_name', publisher.display_name)
  ) order by t.created_at, t.id), '[]'::jsonb)
  from public.intake_targets t
  join public.staff creator on creator.id = t.created_by
  join public.staff editor on editor.id = t.edited_by
  left join public.staff reviewer on reviewer.id = t.reviewed_by
  left join public.intake_publications p on p.target_id = t.id
  left join public.staff publisher on publisher.id = p.published_by
  where t.source_id = p_source and public.can_use_intake();
$$;

-- All published-link access uses the same current job/PDF capability as Storage.
-- The workspace has no per-job access rules today. Any future job scope belongs here too.
create function public.can_read_intake_link(p_job uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select public.has_cap('attachment_read') and exists (select 1 from public.jobs where id = p_job);
$$;

create function public.intake_job_pdfs(p_job uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'job_id', p.job_id, 'filename', s.filename, 'state', 'ready', 'byte_size', s.byte_size,
    'uploader_name', s.uploader_name, 'created_at', s.created_at
  ) || case when public.can_use_intake()
    then jsonb_build_object('intake_review', jsonb_build_object('source_id', p.source_id, 'target_id', p.target_id))
    else '{}'::jsonb end order by p.published_at), '[]'::jsonb)
  from public.intake_publications p join public.intake_sources s on s.id = p.source_id
  where p.job_id = p_job and s.verified_at is not null and public.can_read_intake_link(p.job_id);
$$;

create function public.intake_link_pdf(p_link uuid) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select jsonb_build_object('object_key', s.object_key, 'filename', s.filename, 'byte_size', s.byte_size, 'sha256', s.sha256)
  from public.intake_publications p join public.intake_sources s on s.id = p.source_id
  where p.id = p_link and s.verified_at is not null and public.can_read_intake_link(p.job_id);
$$;

create function public.can_read_published_intake_object(p_key text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.intake_publications p join public.intake_sources s on s.id = p.source_id
    where s.object_key = p_key and s.verified_at is not null and public.can_read_intake_link(p.job_id)
  );
$$;

create policy published_intake_pdf_read on storage.objects for select to authenticated using (
  bucket_id = 'job-pdfs' and public.can_read_published_intake_object(name)
);

revoke all on function public.add_intake_target(uuid,uuid,boolean), public.intake_warnings(uuid),
  public.save_intake_draft(uuid,integer,uuid,jsonb,jsonb,text[]), public.review_intake_target(uuid,integer,jsonb,text,boolean),
  public.publish_intake_target(uuid,integer), public.intake_targets_for_source(uuid),
  public.can_read_intake_link(uuid), public.intake_job_pdfs(uuid), public.intake_link_pdf(uuid),
  public.can_read_published_intake_object(text) from public, anon, authenticated;
grant execute on function public.add_intake_target(uuid,uuid,boolean), public.intake_warnings(uuid),
  public.publish_intake_target(uuid,integer), public.intake_targets_for_source(uuid),
  public.intake_job_pdfs(uuid), public.intake_link_pdf(uuid), public.can_read_published_intake_object(text) to authenticated;
grant usage on schema public to pmplus_intake_reviewer;
grant execute on function public.save_intake_draft(uuid,integer,uuid,jsonb,jsonb,text[]),
  public.review_intake_target(uuid,integer,jsonb,text,boolean) to pmplus_intake_reviewer;
