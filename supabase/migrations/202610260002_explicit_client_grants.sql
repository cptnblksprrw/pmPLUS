-- Supabase projects may grant ALL to authenticated through default privileges.
-- Revoke the full set (including TRUNCATE/TRIGGER/REFERENCES), then allow reads.
revoke all on public.staff, public.jobs, public.portions, public.materials,
  public.notes, public.attachments, public.audit_events from anon, authenticated;
grant select on public.staff, public.jobs, public.portions, public.materials,
  public.notes, public.attachments to authenticated;
revoke all on sequence public.audit_events_id_seq from anon, authenticated;
-- SECURITY DEFINER RPCs retain their explicit per-operation access checks.
