-- Read-only triage for the selected Supabase branch. No staff or job data.
-- Compare with migration list and review full definitions before any repair.
select to_regclass('supabase_migrations.schema_migrations') as history_table,
       to_regclass('public.staff') as staff_relation,
       exists (select from pg_constraint
               where conrelid = to_regclass('public.staff') and contype = 'f'
                 and confrelid = to_regclass('auth.users')) as staff_auth_fk,
       (select array_agg(attname order by attname) from pg_attribute
        where attrelid = to_regclass('public.jobs') and not attisdropped
          and attname in ('proposal_reference','design_associate')) as intake_columns,
       (select public from storage.buckets where id = 'job-pdfs') as pdf_bucket_public,
       (select jsonb_object_agg(t.name, jsonb_build_object(
          'kind', c.relkind, 'rls', c.relrowsecurity, 'acl', c.relacl,
          'policies', (select array_agg(polname order by polname)
                       from pg_policy where polrelid = c.oid)))
        from unnest(array['staff','jobs','portions','materials','notes','attachments',
                          'audit_events','audit_events_id_seq','storage.objects']) t(name)
        left join pg_class c on c.oid = to_regclass(
          case when t.name = 'storage.objects' then t.name else 'public.' || t.name end)
       ) as relations,
       (select jsonb_object_agg(p.oid::regprocedure::text,
                 jsonb_build_object('acl', p.proacl, 'definition', pg_get_functiondef(p.oid)))
        from pg_proc p where p.pronamespace = 'public'::regnamespace
          and p.prokind = 'f' and p.proname in
          ('has_cap','save_job','add_note','begin_attachment','finish_attachment')
       ) as routines;
