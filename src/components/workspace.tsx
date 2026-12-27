'use client';

import { useEffect, useState } from 'react';
import type { Attachment, Jacket, Job, Staff } from '@/lib/model';
import { api, post } from '@/lib/client-api';
import { canUseIntake } from '@/lib/intake';
import JacketFields from './jacket-fields';
import IntakeWorkspace from './intake-workspace';
import { jacketSchema, newJacket, unknownFields } from '@/lib/model';

type Summary = { id: string; title: string; customer_name: string | null; po_reference: string | null; proposal_reference: string | null; updated_at: string };
const when = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
function Fact({ label, value }: { label: string; value?: string | null }) {
  return <div className="fact"><dt>{label}</dt><dd>{value || <span className="unknown">Unknown</span>}</dd></div>;
}

export default function Workspace({ initialId, initialIntake = false }: { initialId?: string; initialIntake?: boolean }) {
  const [staff, setStaff] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [intakeAvailable, setIntakeAvailable] = useState(false);
  const [intakeOpen, setIntakeOpen] = useState(initialIntake);
  const [intakeDirty, setIntakeDirty] = useState(false);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [jobs, setJobs] = useState<Summary[]>([]); const [job, setJob] = useState<Job | null>(null);
  const [draft, setDraft] = useState<Jacket | null>(null); const [note, setNote] = useState('');
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null); const [fileKey, setFileKey] = useState(0);
  const [query, setQuery] = useState('');
  const [attachmentError, setAttachmentError] = useState('');

  async function list() { setJobs(await api<Summary[]>('jobs')); }
  async function open(id: string) {
    const saved = await api<Job>(`jobs/${id}`); setJob(saved); setIntakeOpen(false); setDraft(null); setNote(''); setFile(null); setFileKey(k => k + 1); setAttachmentError('');
    window.history.replaceState(null, '', `/jobs/${id}`);
  }
  async function run(action: () => Promise<void>) {
    setBusy(true); setError(''); setMessage('');
    try { await action(); } catch (e) { setError(e instanceof Error ? e.message : 'The request failed.'); }
    finally { setBusy(false); }
  }
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const health = await api<{ configured: boolean; syntheticIntake: boolean }>('health');
        if (!health.configured) { if (active) setConfigured(false); return; }
        if (active) setIntakeAvailable(health.syntheticIntake);
        const current = await api<Staff>('session');
        if (!active) return;
        setStaff(current); await list();
        if (initialId) await open(initialId);
      } catch (e) {
        if (active && initialId) setError(e instanceof Error ? e.message : 'Sign in to open this job.');
      } finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, [initialId]);
  useEffect(() => {
    if (!draft) return;
    const protect = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [draft]);

  const missing = job ? unknownFields(job) : { intake: [], scheduling: [] };
  async function upload(id: string, selected: File) {
    await api(`jobs/${id}/attachments`, { method: 'POST', headers: { 'Content-Type': selected.type, 'X-Filename': encodeURIComponent(selected.name) }, body: selected });
  }

  return <div className="app">
    <header className="topbar"><a className="brand" href="/">pm<span>PLUS</span><small>Production workspace</small></a>
      <div className="identity"><span className="trial">Synthetic trial · Milestone 1</span>{staff && <><span>{staff.display_name}</span><button className="quiet" disabled={busy} onClick={() => {
        if ((draft || intakeDirty) && !window.confirm('Discard unsaved jacket changes and sign out?')) return;
        void run(async () => { await post('logout', {}); setStaff(null); setJob(null); setIntakeOpen(initialIntake); setDraft(null); setJobs([]); window.history.replaceState(null, '', '/'); });
      }}>Sign out</button></>}</div></header>
    <main>
      {error && <div className="notice error" role="alert">{error}</div>}
      {message && <div className="notice success" role="status">{message}</div>}
      {loading ? <p role="status">Opening workspace…</p> : !configured ? <section className="panel login"><p className="eyebrow">Setup needed</p><h1>Connect the shared workspace</h1><p>Configure Supabase and apply the database migration using the setup guide in this repository. No records are stored in this browser.</p></section> : !staff ?
        <section className="panel login"><p className="eyebrow">Staff access</p><h1>Your jobs, together.</h1><p>Sign in with your invited staff account to open shared job jackets.</p>
          <form onSubmit={e => { e.preventDefault(); void run(async () => {
            await post('login', { email, password }); setPassword(''); const current = await api<Staff>('session'); setStaff(current); await list(); if (initialId) await open(initialId);
          }); }}><label className="field">Email<input type="email" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></label>
            <label className="field">Password<input type="password" autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} required /></label>
            <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button></form><p className="subtle">Need an invitation or password reset? Contact the project owner.</p></section> :
        <div className="workspace"><aside className="sidebar"><div className="section-heading"><h2>Job jackets</h2><span className="count">{jobs.length}</span></div>
          {staff.job_edit && <button className="primary full" disabled={busy || !!draft} onClick={() => { if (intakeDirty && !window.confirm('Discard unsaved PDF intake changes?')) return; setIntakeOpen(false); setDraft(newJacket()); setJob(null); setError(''); setMessage(''); }}>+ New job jacket</button>}
          {intakeAvailable && canUseIntake(staff) && <a className="button full" href="/intake" onClick={e => {
            if ((draft || intakeDirty) && !window.confirm('Discard unsaved jacket changes and open PDF intake?')) e.preventDefault();
          }}>PDF intake</a>}
          <label className="field search">Find a job<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, customer, PJ/PO or PN" /></label>
          <div className="job-list">{jobs.filter(j => `${j.title} ${j.customer_name || ''} ${j.po_reference || ''} ${j.proposal_reference || ''}`.toLowerCase().includes(query.toLowerCase())).map(j =>
            <button key={j.id} className={`job-link ${j.id === job?.id ? 'selected' : ''}`} disabled={busy || !!draft} onClick={() => { if (!intakeDirty || window.confirm('Discard unsaved PDF intake changes?')) void run(() => open(j.id)); }}><strong>{j.title}</strong><span>{j.customer_name || 'Customer unknown'}</span><small>PJ/PO: {j.po_reference || 'Unknown'}</small><small>PN: {j.proposal_reference || 'Unknown'}</small></button>)}
            {!jobs.length && <p className="subtle">No jobs yet. Start with a synthetic PDF and manual entry.</p>}</div>
          <button className="quiet full" disabled={busy || !!draft} onClick={() => void run(async () => { await list(); if (job) await open(job.id); })}>Refresh shared records</button>
          <p className="subtle">Changes appear when you open or refresh a job. All trial records are synthetic.</p></aside>
          <div className="jacket">
            {intakeOpen ? intakeAvailable && canUseIntake(staff) ? <IntakeWorkspace onPublished={list} onDirtyChange={setIntakeDirty} />
              : <section className="panel"><h1>PDF intake unavailable</h1><p>Open an existing job or start a manual jacket.</p></section>
              : draft ? <form onSubmit={e => { e.preventDefault(); void run(async () => {
              const parsed = jacketSchema.safeParse(draft);
              if (!parsed.success) throw new Error(parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' '));
              const saved = await post<{ id: string }>('jobs', { id: job?.id || null, version: job?.version || null, data: parsed.data });
              const selected = file;
              await open(saved.id); await list();
              if (selected) { try { await upload(saved.id, selected); await open(saved.id); } catch (e) { setAttachmentError(e instanceof Error ? e.message : 'PDF upload failed.'); } }
              setMessage('Job jacket saved to the shared workspace.');
            }); }}>
              <div className="jacket-heading"><div><p className="eyebrow">Manual intake</p><h1>{job ? 'Edit job jacket' : 'New job jacket'}</h1><p>Enter what you know. Blank fields stay visibly unknown.</p></div></div>
              <JacketFields draft={draft} onChange={setDraft} busy={busy} />
              {!job && staff.attachment_upload && <section className="panel"><h2>Original PDF</h2><p>Attach a synthetic source PDF now, or add it after saving. No information is extracted.</p><input key={fileKey} type="file" accept="application/pdf,.pdf" aria-label="Original PDF" onChange={e => setFile(e.target.files?.[0] || null)} disabled={busy} /><p className="subtle">PDF only, up to 20 MiB. Private to authorized staff.</p></section>}
              <div className="savebar"><button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save job jacket'}</button><button type="button" disabled={busy} onClick={() => { if (window.confirm('Discard unsaved changes?')) setDraft(null); }}>Cancel</button>
                {job && <button type="button" className="quiet" disabled={busy} onClick={() => { if (window.confirm('Discard your unsaved entry and load the latest saved version?')) void run(() => open(job.id)); }}>Reload latest job</button>}</div>
            </form> : job ? <>
              <div className="jacket-heading"><div><p className="eyebrow">Job jacket · {job.id.slice(0,8)}</p><h1>{job.title}</h1><p>Saved {when(job.updated_at)} · Version {job.version}</p></div>{staff.job_edit && <button disabled={busy} onClick={() => setDraft(structuredClone(job))}>Edit intake</button>}</div>
              <section className="panel"><h2>Customer & scope</h2><dl className="facts"><Fact label="Customer" value={job.customer_name} /><Fact label="Contact" value={job.customer_contact} /><Fact label="Site" value={job.site_address} /><Fact label="PJ / PO reference" value={job.po_reference} /><Fact label="PN / proposal reference" value={job.proposal_reference} /><Fact label="Design associate / salesperson" value={job.design_associate} /><Fact label="Scope" value={job.scope} /></dl></section>
              {(missing.intake.length > 0 || missing.scheduling.length > 0) && <details className="unknown-panel" open><summary>Unknown information</summary>
                <section aria-label="Intake follow-up"><h3>Intake details · {missing.intake.length} unknown</h3>{missing.intake.length ? <ul>{missing.intake.map(m => <li key={m}>{m}</li>)}</ul> : <p>No unknown intake fields.</p>}</section>
                {missing.scheduling.length > 0 && <section aria-label="Proposed scheduling follow-up"><h3>Proposed scheduling</h3><p>Dates can stay unknown during intake.</p><ul>{missing.scheduling.map(m => <li key={m}>{m}</li>)}</ul></section>}
              </details>}
              <section className="panel"><h2>Portions & material requirements</h2>{job.portions.map((p, i) => <article className="portion" key={p.id}><div className="section-heading"><h3><span className="portion-number">{i + 1}</span>{p.name}</h3><span className="badge">{p.supply_only ? 'Supply only' : 'Installation'}</span></div>
                <dl className="facts"><Fact label="Flooring type" value={p.flooring_type} /><Fact label="Proposed date (unconfirmed)" value={p.proposed_date} /><Fact label="Scope" value={p.scope} /><Fact label="Dependencies" value={p.dependencies} /></dl>
                {!p.materials.length && <p className="unknown">Materials unknown — none entered.</p>}
                {p.materials.map((m, n) => <div className="material" key={m.id}><strong>{m.product || `Material ${n + 1} · Product unknown`}</strong><dl className="facts"><Fact label="Supplier" value={m.supplier} /><Fact label="Variation" value={m.variation} /><Fact label="Required quantity" value={m.quantity} /><Fact label="Unit" value={m.unit} /></dl></div>)}
                <p className="subtle">Ordering, stock, and readiness have not been recorded in this slice.</p></article>)}</section>
              <section className="panel"><h2>Source PDFs</h2>{attachmentError && <p className="notice error" role="alert">{attachmentError}</p>}
                {!staff.attachment_read ? <p>Attachment access is restricted for your account.</p> : <>
                  {!job.attachments.length && <p className="unknown">Source PDF unknown — no attachment recorded.</p>}
                  {job.attachments.map((a: Attachment) => <div className="attachment" key={a.id}><div><strong>{a.filename}</strong><small>{Math.ceil(a.byte_size / 1024)} KiB · {a.uploader_name} · {when(a.created_at)}</small><span className="badge">{a.state === 'ready' ? 'Private PDF' : a.state === 'pending' ? 'Upload pending — not available' : 'Upload failed — attach again'}</span></div>
                    {a.state === 'ready' && <div className="actions">
                      <a className="button" href={`/api/attachments/${a.id}`}>Download PDF</a>
                      {intakeAvailable && a.intake_review && <a className="button"
                        href={`/intake?source=${a.intake_review.source_id}&target=${a.intake_review.target_id}`}>View intake review</a>}
                    </div>}
                    {a.state === 'pending' && staff.attachment_upload && <button disabled={busy} onClick={() => void run(async () => { await post(`attachments/${a.id}/reconcile`, {}); await open(job.id); })}>Check upload</button>}</div>)}
                  {staff.attachment_upload && <form className="upload" onSubmit={e => { e.preventDefault(); void run(async () => { if (!file) throw new Error('Choose a PDF first.'); await upload(job.id, file); await open(job.id); setMessage('Private PDF attached.'); }); }}><label className="field">Add source PDF<input key={fileKey} type="file" accept="application/pdf,.pdf" onChange={e => setFile(e.target.files?.[0] || null)} disabled={busy} /></label><button disabled={busy || !file}>Attach PDF</button><p className="subtle">PDF only, up to 20 MiB. Use synthetic documents.</p></form>}
                </>}</section>
              <section className="panel"><h2>Shared notes</h2><p className="subtle">Record checked information and conversation outcomes. For a source check, identify the PDF filename/pages reviewed and any unresolved items. Notes keep their author and time.</p>
                {!job.notes.length && <p>No notes yet.</p>}{job.notes.map(n => <article className="note" key={n.id}><p>{n.body}</p><small>{n.author_name} · {when(n.created_at)}</small></article>)}
                {staff.note_add && <form onSubmit={e => { e.preventDefault(); void run(async () => { await post(`jobs/${job.id}/notes`, { body: note }); await open(job.id); setMessage('Note added.'); }); }}><label className="field">New note<textarea rows={3} value={note} maxLength={5000} onChange={e => setNote(e.target.value)} required /></label><button disabled={busy || !note.trim()}>Add note</button></form>}</section>
            </> : <section className="panel empty"><p className="eyebrow">One shared job jacket</p><h1>Keep the handoff together.</h1><p>Open a job to see its scope, portions, materials, original PDF, and staff notes.</p>{staff.job_edit && <button className="primary" onClick={() => { setDraft(newJacket()); setError(''); }}>Create the first job jacket</button>}</section>}
          </div></div>}
    </main><footer>pmPLUS · Manual intake trial · Connected workspace</footer>
  </div>;
}
