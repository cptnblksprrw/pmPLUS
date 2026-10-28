-- Milestone 1a. Additive upgrade: retain existing PJ/PO values and permissions.
begin;

alter table public.jobs
  add column proposal_reference text check (length(proposal_reference) <= 160),
  add column design_associate text check (length(design_associate) <= 300);

create or replace function public.save_job(p_id uuid, p_version integer, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare j uuid; previous jsonb; part jsonb; mat jsonb; pi integer := 0; mi integer; pid uuid;
begin
  if not has_cap('job_edit') then raise exception 'Access denied' using errcode = '42501'; end if;
  if coalesce(jsonb_typeof(p_data->'portions'),'null') <> 'array' or jsonb_array_length(p_data->'portions') not between 1 and 20
    or nullif(trim(p_data->>'title'),'') is null then
    raise exception 'Invalid job jacket' using errcode = '22023';
  end if;
  -- Direct RPC callers must also supply text or null, never objects/numbers.
  if (p_data ? 'proposal_reference' and jsonb_typeof(p_data->'proposal_reference') not in ('string','null'))
    or (p_data ? 'design_associate' and jsonb_typeof(p_data->'design_associate') not in ('string','null')) then
    raise exception 'Invalid intake reference or design associate' using errcode = '22023';
  end if;
  if p_id is null then
    insert into jobs(title, customer_name, customer_contact, site_address, po_reference, proposal_reference, design_associate, scope, created_by, updated_by)
    values (trim(p_data->>'title'), nullif(trim(p_data->>'customer_name'),''), nullif(trim(p_data->>'customer_contact'),''),
      nullif(trim(p_data->>'site_address'),''), nullif(trim(p_data->>'po_reference'),''),
      nullif(trim(p_data->>'proposal_reference'),''), nullif(trim(p_data->>'design_associate'),''),
      nullif(trim(p_data->>'scope'),''), auth.uid(), auth.uid())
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
      -- Omitted keys from an older app preserve values; explicit null/blank clears.
      proposal_reference = case when p_data ? 'proposal_reference' then nullif(trim(p_data->>'proposal_reference'),'') else proposal_reference end,
      design_associate = case when p_data ? 'design_associate' then nullif(trim(p_data->>'design_associate'),'') else design_associate end,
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
  values(j,auth.uid(),case when p_id is null then 'job.created' else 'job.updated' end,previous,
    p_data || (select jsonb_build_object('proposal_reference', proposal_reference, 'design_associate', design_associate) from jobs where id = j));
  return j;
end $$;

-- CREATE OR REPLACE retains the existing ACL. Restate the intended callers.
revoke all on function public.save_job(uuid,integer,jsonb) from public, anon;
grant execute on function public.save_job(uuid,integer,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
