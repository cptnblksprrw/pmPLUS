-- Milestone 1 only. Apply with Supabase migrations (not at web process startup).
create table public.staff (
  id uuid primary key references auth.users(id),
  display_name text not null check (length(display_name) between 1 and 100),
  active boolean not null default false,
  job_read boolean not null default false,
  job_edit boolean not null default false,
  attachment_read boolean not null default false,
  attachment_upload boolean not null default false,
  note_add boolean not null default false
);

-- Initial capabilities are workspace-wide, restricted to explicitly provisioned staff.
create function public.has_cap(cap text) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from staff where id = auth.uid() and active and
    case cap when 'job_read' then job_read when 'job_edit' then job_read and job_edit
      when 'attachment_read' then job_read and attachment_read
      when 'attachment_upload' then job_read and attachment_read and attachment_upload
      when 'note_add' then job_read and note_add else false end);
$$;

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 160),
  customer_name text check (length(customer_name) <= 300),
  customer_contact text check (length(customer_contact) <= 500),
  site_address text check (length(site_address) <= 1000),
  po_reference text check (length(po_reference) <= 160),
  scope text check (length(scope) <= 5000),
  version integer not null default 1,
  created_by uuid not null references staff(id),
  updated_by uuid not null references staff(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.portions (
  id uuid primary key,
  job_id uuid not null references jobs(id) on delete cascade,
  position integer not null,
  name text not null check (length(name) between 1 and 160),
  flooring_type text check (length(flooring_type) <= 160),
  scope text check (length(scope) <= 5000),
  dependencies text check (length(dependencies) <= 2000),
  proposed_date date,
  supply_only boolean not null default false
);
create table public.materials (
  id uuid primary key,
  portion_id uuid not null references portions(id) on delete cascade,
  position integer not null,
  product text check (length(product) <= 300),
  supplier text check (length(supplier) <= 300),
  variation text check (length(variation) <= 300),
  quantity numeric(16,4) check (quantity > 0),
  unit text check (length(unit) between 1 and 80),
  check (quantity is null or unit is not null)
);
create table public.notes (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id),
  body text not null check (length(body) between 1 and 5000),
  author_id uuid not null references staff(id),
  author_name text not null,
  created_at timestamptz not null default now()
);
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references jobs(id),
  object_key text unique not null,
  filename text not null check (length(filename) <= 180),
  byte_size integer not null check (byte_size between 1 and 20971520),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  content_type text not null default 'application/pdf' check (content_type = 'application/pdf'),
  state text not null default 'pending' check (state in ('pending','ready','failed')),
  uploaded_by uuid not null references staff(id),
  uploader_name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.audit_events (
  id bigint generated always as identity primary key,
  job_id uuid not null references jobs(id),
  actor_id uuid not null references staff(id),
  action text not null,
  before_data jsonb,
  after_data jsonb,
  created_at timestamptz not null default now()
);
create index on portions(job_id);
create index on materials(portion_id);
create index on notes(job_id, created_at);
create index on attachments(job_id);
create index on audit_events(job_id);

alter table staff enable row level security;
alter table jobs enable row level security;
alter table portions enable row level security;
alter table materials enable row level security;
alter table notes enable row level security;
alter table attachments enable row level security;
alter table audit_events enable row level security;
create policy staff_self on staff for select to authenticated using (id = auth.uid());
create policy jobs_read on jobs for select to authenticated using (has_cap('job_read'));
create policy portions_read on portions for select to authenticated using (has_cap('job_read'));
create policy materials_read on materials for select to authenticated using (has_cap('job_read'));
create policy notes_read on notes for select to authenticated using (has_cap('job_read'));
create policy attachments_read on attachments for select to authenticated using (has_cap('attachment_read'));
-- No staff-facing audit endpoint; audit contains prior private values.
grant select on staff, jobs, portions, materials, notes, attachments to authenticated;
revoke all on staff, jobs, portions, materials, notes, attachments, audit_events from anon;
revoke insert, update, delete on staff, jobs, portions, materials, notes, attachments, audit_events from authenticated;

-- Writes are checked transactional RPCs. SQL validation is required even if the UI validates.
create function public.save_job(p_id uuid, p_version integer, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare j uuid; previous jsonb; part jsonb; mat jsonb; pi integer := 0; mi integer; pid uuid;
begin
  if not has_cap('job_edit') then raise exception 'Access denied' using errcode = '42501'; end if;
  if coalesce(jsonb_typeof(p_data->'portions'),'null') <> 'array' or jsonb_array_length(p_data->'portions') not between 1 and 20
    or nullif(trim(p_data->>'title'),'') is null then
    raise exception 'Invalid job jacket' using errcode = '22023';
  end if;
  if p_id is null then
    insert into jobs(title, customer_name, customer_contact, site_address, po_reference, scope, created_by, updated_by)
    values (trim(p_data->>'title'), nullif(trim(p_data->>'customer_name'),''), nullif(trim(p_data->>'customer_contact'),''),
      nullif(trim(p_data->>'site_address'),''), nullif(trim(p_data->>'po_reference'),''), nullif(trim(p_data->>'scope'),''), auth.uid(), auth.uid())
    returning id into j;
  else
    select to_jsonb(jobs) into previous from jobs where id = p_id for update;
    if previous is null then raise exception 'Job not found' using errcode = 'P0002'; end if;
    if p_version is distinct from (previous->>'version')::integer then
      raise exception 'Another person saved this job. Reload and review their changes.' using errcode = '40001';
    end if;
    j := p_id;
    previous := previous || jsonb_build_object('portions', (select jsonb_agg(to_jsonb(p) || jsonb_build_object('materials',
      (select jsonb_agg(to_jsonb(m)) from materials m where m.portion_id = p.id))) from portions p where p.job_id = j));
    update jobs set title = trim(p_data->>'title'), customer_name = nullif(trim(p_data->>'customer_name'),''),
      customer_contact = nullif(trim(p_data->>'customer_contact'),''), site_address = nullif(trim(p_data->>'site_address'),''),
      po_reference = nullif(trim(p_data->>'po_reference'),''), scope = nullif(trim(p_data->>'scope'),''),
      version = version + 1, updated_at = now(), updated_by = auth.uid() where id = j;
    delete from portions where job_id = j;
  end if;
  for part in select value from jsonb_array_elements(p_data->'portions') loop
    if nullif(trim(part->>'name'),'') is null or coalesce(jsonb_typeof(part->'materials'),'null') <> 'array'
      or jsonb_array_length(part->'materials') > 50 then raise exception 'Invalid portion' using errcode = '22023'; end if;
    pid := (part->>'id')::uuid;
    insert into portions(id,job_id,position,name,flooring_type,scope,dependencies,proposed_date,supply_only)
    values(pid,j,pi,trim(part->>'name'),nullif(trim(part->>'flooring_type'),''),nullif(trim(part->>'scope'),''),
      nullif(trim(part->>'dependencies'),''),nullif(part->>'proposed_date','')::date,coalesce((part->>'supply_only')::boolean,false));
    pi := pi + 1; mi := 0;
    for mat in select value from jsonb_array_elements(part->'materials') loop
      if nullif(mat->>'quantity','') is not null and (mat->>'quantity') !~ '^[0-9]{1,12}(\.[0-9]{1,4})?$' then
        raise exception 'Invalid quantity' using errcode = '22023'; end if;
      insert into materials(id,portion_id,position,product,supplier,variation,quantity,unit)
      values((mat->>'id')::uuid,pid,mi,nullif(trim(mat->>'product'),''),nullif(trim(mat->>'supplier'),''),
        nullif(trim(mat->>'variation'),''),nullif(mat->>'quantity','')::numeric,nullif(trim(mat->>'unit'),''));
      mi := mi + 1;
    end loop;
  end loop;
  insert into audit_events(job_id,actor_id,action,before_data,after_data)
  values(j,auth.uid(),case when p_id is null then 'job.created' else 'job.updated' end,previous,p_data);
  return j;
end $$;

create function public.add_note(p_job_id uuid, p_body text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare n uuid;
begin
  if not has_cap('note_add') then raise exception 'Access denied' using errcode = '42501'; end if;
  if nullif(trim(p_body),'') is null then raise exception 'Note is empty' using errcode = '22023'; end if;
  insert into notes(job_id,body,author_id,author_name)
  select p_job_id,trim(p_body),id,display_name from staff where id = auth.uid() returning id into n;
  insert into audit_events(job_id,actor_id,action,after_data) values(p_job_id,auth.uid(),'note.added',jsonb_build_object('note_id',n));
  return n;
end $$;

create function public.begin_attachment(p_job_id uuid,p_filename text,p_size integer,p_sha256 text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare a uuid := gen_random_uuid();
begin
  if not has_cap('attachment_upload') then raise exception 'Access denied' using errcode = '42501'; end if;
  insert into attachments(id,job_id,object_key,filename,byte_size,sha256,uploaded_by,uploader_name)
  select a,p_job_id,p_job_id::text || '/' || a::text || '.pdf',p_filename,p_size,p_sha256,id,display_name from staff where id = auth.uid();
  insert into audit_events(job_id,actor_id,action,after_data) values(p_job_id,auth.uid(),'attachment.pending',jsonb_build_object('attachment_id',a));
  return a;
end $$;

create function public.finish_attachment(p_id uuid,p_ready boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare a attachments; object_size bigint;
begin
  if not has_cap('attachment_upload') then raise exception 'Access denied' using errcode = '42501'; end if;
  select * into a from attachments where id = p_id and uploaded_by = auth.uid() for update;
  if a.id is null or a.state <> 'pending' then raise exception 'Upload is not pending' using errcode = '22023'; end if;
  if p_ready then
    select (metadata->>'size')::bigint into object_size from storage.objects where bucket_id = 'job-pdfs' and name = a.object_key;
    if object_size is distinct from a.byte_size then raise exception 'Upload incomplete' using errcode = '22023'; end if;
  end if;
  update attachments set state = case when p_ready then 'ready' else 'failed' end, updated_at = now() where id = p_id;
  insert into audit_events(job_id,actor_id,action,after_data)
  values(a.job_id,auth.uid(),case when p_ready then 'attachment.ready' else 'attachment.failed' end,jsonb_build_object('attachment_id',p_id));
end $$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('job-pdfs','job-pdfs',false,20971520,array['application/pdf']);
create policy pdf_read on storage.objects for select to authenticated using (
  bucket_id = 'job-pdfs' and public.has_cap('attachment_read') and exists (
    select 1 from public.attachments a where a.object_key = name and
      (a.state = 'ready' or (a.state = 'pending' and a.uploaded_by = auth.uid()))));
create policy pdf_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'job-pdfs' and public.has_cap('attachment_upload') and exists (
    select 1 from public.attachments a where a.object_key = name and a.state = 'pending' and a.uploaded_by = auth.uid()));
-- No update/delete policies: PDF keys are immutable. Cleanup is an operator action.
revoke all on function has_cap(text), save_job(uuid,integer,jsonb), add_note(uuid,text),
  begin_attachment(uuid,text,integer,text), finish_attachment(uuid,boolean) from public, anon;
grant execute on function has_cap(text), save_job(uuid,integer,jsonb), add_note(uuid,text),
  begin_attachment(uuid,text,integer,text), finish_attachment(uuid,boolean) to authenticated;
