-- Preserve the identity and ownership of retained jacket rows. Existing data
-- and applied migrations do not need to change.
begin;

create or replace function public.save_job(p_id uuid, p_version integer, p_data jsonb) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  j uuid; previous jsonb; part jsonb; mat jsonb;
  pi integer := 0; mi integer; pid uuid; mid uuid;
  portion_ids uuid[] := '{}'; material_ids uuid[] := '{}';
begin
  if not has_cap('job_edit') then raise exception 'Access denied' using errcode = '42501'; end if;
  if coalesce(jsonb_typeof(p_data->'portions'),'null') <> 'array' or jsonb_array_length(p_data->'portions') not between 1 and 20
    or nullif(trim(p_data->>'title'),'') is null then
    raise exception 'Invalid job jacket' using errcode = '22023';
  end if;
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
      raise exception 'Another person saved this job. Reload and review their changes.' using errcode = 'PT409';
    end if;
    j := p_id;
    previous := previous || jsonb_build_object('portions', (
      select jsonb_agg(to_jsonb(p) || jsonb_build_object('materials', (
        select jsonb_agg(to_jsonb(m) order by m.position, m.id) from materials m where m.portion_id = p.id
      )) order by p.position, p.id) from portions p where p.job_id = j
    ));
    update jobs set title = trim(p_data->>'title'), customer_name = nullif(trim(p_data->>'customer_name'),''),
      customer_contact = nullif(trim(p_data->>'customer_contact'),''), site_address = nullif(trim(p_data->>'site_address'),''),
      po_reference = nullif(trim(p_data->>'po_reference'),''), scope = nullif(trim(p_data->>'scope'),''),
      proposal_reference = case when p_data ? 'proposal_reference' then nullif(trim(p_data->>'proposal_reference'),'') else proposal_reference end,
      design_associate = case when p_data ? 'design_associate' then nullif(trim(p_data->>'design_associate'),'') else design_associate end,
      version = version + 1, updated_at = now(), updated_by = auth.uid() where id = j;
  end if;

  for part in select value from jsonb_array_elements(p_data->'portions') loop
    if nullif(trim(part->>'name'),'') is null or coalesce(jsonb_typeof(part->'materials'),'null') <> 'array'
      or jsonb_array_length(part->'materials') > 50 then raise exception 'Invalid portion' using errcode = '22023'; end if;
    pid := (part->>'id')::uuid;
    if pid is null or pid = any(portion_ids) or pid = any(material_ids) then
      raise exception 'Missing or duplicate jacket row ID' using errcode = '22023';
    end if;
    portion_ids := array_append(portion_ids, pid);
    insert into portions(id, job_id, position, name, flooring_type, scope, dependencies, proposed_date, supply_only)
    values(pid, j, pi, trim(part->>'name'), nullif(trim(part->>'flooring_type'),''), nullif(trim(part->>'scope'),''),
      nullif(trim(part->>'dependencies'),''), nullif(part->>'proposed_date','')::date, coalesce((part->>'supply_only')::boolean,false))
    on conflict (id) do update set position = excluded.position, name = excluded.name, flooring_type = excluded.flooring_type,
      scope = excluded.scope, dependencies = excluded.dependencies, proposed_date = excluded.proposed_date, supply_only = excluded.supply_only
    where portions.job_id = excluded.job_id;
    if not found then raise exception 'Invalid portion ID for this job' using errcode = '22023'; end if;

    pi := pi + 1; mi := 0;
    for mat in select value from jsonb_array_elements(part->'materials') loop
      mid := (mat->>'id')::uuid;
      if mid is null or mid = any(portion_ids) or mid = any(material_ids) then
        raise exception 'Missing or duplicate jacket row ID' using errcode = '22023';
      end if;
      material_ids := array_append(material_ids, mid);
      if nullif(mat->>'quantity','') is not null and (mat->>'quantity') !~ '^[0-9]{1,12}(\.[0-9]{1,4})?$' then
        raise exception 'Invalid quantity' using errcode = '22023';
      end if;
      insert into materials(id, portion_id, position, product, supplier, variation, quantity, unit)
      values(mid, pid, mi, nullif(trim(mat->>'product'),''), nullif(trim(mat->>'supplier'),''),
        nullif(trim(mat->>'variation'),''), nullif(mat->>'quantity','')::numeric, nullif(trim(mat->>'unit'),''))
      on conflict (id) do update set position = excluded.position, product = excluded.product, supplier = excluded.supplier,
        variation = excluded.variation, quantity = excluded.quantity, unit = excluded.unit
      where materials.portion_id = excluded.portion_id;
      if not found then raise exception 'Invalid material ID for this portion' using errcode = '22023'; end if;
      mi := mi + 1;
    end loop;
  end loop;

  if p_id is not null then
    begin
      -- The existing composition FK removes materials of omitted portions.
      -- Immediate restrictive FKs from dependent records protect either kind of row.
      delete from portions where job_id = j and not (id = any(portion_ids));
      delete from materials m using portions p
      where p.job_id = j and m.portion_id = p.id and not (m.id = any(material_ids));
    exception when restrict_violation or foreign_key_violation then
      raise exception 'A linked portion or material cannot be removed' using errcode = 'PT422';
    end;
  end if;

  insert into audit_events(job_id,actor_id,action,before_data,after_data)
  values(j,auth.uid(),case when p_id is null then 'job.created' else 'job.updated' end,previous,
    p_data || (select jsonb_build_object('proposal_reference', proposal_reference, 'design_associate', design_associate) from jobs where id = j));
  return j;
end $$;

revoke all on function public.save_job(uuid,integer,jsonb) from public, anon;
grant execute on function public.save_job(uuid,integer,jsonb) to authenticated;
notify pgrst, 'reload schema';
commit;
