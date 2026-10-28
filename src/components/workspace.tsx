'use client';

import { useEffect, useState } from 'react';
import type { Attachment, Jacket, Job, Staff } from '@/lib/model';
import { jacketSchema, newJacket, newMaterial, newPortion, unknownFields } from '@/lib/model';

type Summary = { id: string; title: string; customer_name: string | null; po_reference: string | null; proposal_reference: string | null; updated_at: string };
async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api/${url}`, { cache: 'no-store', ...init });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Request failed.');
  return result;
}
const post = <T,>(url: string, body: unknown) => api<T>(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const when = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));
function Field({ label, value, onChange, multiline = false, type = 'text', max = 5000 }: { label: string; value?: string | null; onChange: (value: string) => void; multiline?: boolean; type?: string; max?: number }) {
  return <label className={multiline ? 'field wide' : 'field'}><span>{label}</span>{multiline
    ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} placeholder="Unknown — leave blank" maxLength={max} rows={3} />
    : <input type={type} value={value || ''} onChange={e => onChange(e.target.value)} placeholder="Unknown — leave blank" maxLength={max} />}</label>;
}
function Fact({ label, value }: { label: string; value?: string | null }) {
  return <div className="fact"><dt>{label}</dt><dd>{value || <span className="unknown">Unknown</span>}</dd></div>;
}

export default function Workspace({ initialId }: { initialId?: string }) {
  const [staff, setStaff] = useState<Staff | null>(null);
  const [loading, setLoading] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [jobs, setJobs] = useState<Summary[]>([]); const [job, setJob] = useState<Job | null>(null);
  const [draft, setDraft] = useState<Jacket | null>(null); const [note, setNote] = useState('');
  const [error, setError] = useState(''); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  const [file, setFile] = useState<File | null>(null); const [fileKey, setFileKey] = useState(0);
  const [query, setQuery] = useState('');
  const [attachmentError, setAttachmentError] = useState('');

  async function list() { setJobs(await api<Summary[]>('jobs')); }
  async function open(id: string) {
    const saved = await api<Job>(`jobs/${id}`); setJob(saved); setDraft(null); setNote(''); setFile(null); setFileKey(k => k + 1); setAttachmentError('');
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
        const health = await api<{ configured: boolean }>('health');
        if (!health.configured) { if (active) setConfigured(false); return; }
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
  const patch = (key: keyof Jacket, value: unknown) => setDraft(d => d ? { ...d, [key]: value } : d);
  const patchPortion = (i: number, key: string, value: unknown) => setDraft(d => d ? { ...d, portions: d.portions.map((p, n) => n === i ? { ...p, [key]: value } : p) } : d);
  async function upload(id: string, selected: File) {
    await api(`jobs/${id}/attachments`, { method: 'POST', headers: { 'Content-Type': selected.type, 'X-Filename': encodeURIComponent(selected.name) }, body: selected });
  }

  return <div className="app">
    <header className="topbar"><a className="brand" href="/">pm<span>PLUS</span><small>Production workspace</small></a>
      <div className="identity"><span className="trial">Synthetic trial · Milestone 1</span>{staff && <><span>{staff.display_name}</span><button className="quiet" disabled={busy} onClick={() => {
        if (draft && !window.confirm('Discard unsaved job changes and sign out?')) return;
        void run(async () => { await post('logout', {}); setStaff(null); setJob(null); setDraft(null); setJobs([]); window.history.replaceState(null, '', '/'); });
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
          {staff.job_edit && <button className="primary full" disabled={busy || !!draft} onClick={() => { setDraft(newJacket()); setJob(null); setError(''); setMessage(''); }}>+ New job jacket</button>}
          <label className="field search">Find a job<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Name, customer, PJ/PO or PN" /></label>
          <div className="job-list">{jobs.filter(j => `${j.title} ${j.customer_name || ''} ${j.po_reference || ''} ${j.proposal_reference || ''}`.toLowerCase().includes(query.toLowerCase())).map(j =>
            <button key={j.id} className={`job-link ${j.id === job?.id ? 'selected' : ''}`} disabled={busy || !!draft} onClick={() => void run(() => open(j.id))}><strong>{j.title}</strong><span>{j.customer_name || 'Customer unknown'}</span><small>PJ/PO: {j.po_reference || 'Unknown'}</small><small>PN: {j.proposal_reference || 'Unknown'}</small></button>)}
            {!jobs.length && <p className="subtle">No jobs yet. Start with a synthetic PDF and manual entry.</p>}</div>
          <button className="quiet full" disabled={busy || !!draft} onClick={() => void run(async () => { await list(); if (job) await open(job.id); })}>Refresh shared records</button>
          <p className="subtle">Changes appear when you open or refresh a job. All trial records are synthetic.</p></aside>
          <div className="jacket">
            {draft ? <form onSubmit={e => { e.preventDefault(); void run(async () => {
              const parsed = jacketSchema.safeParse(draft);
              if (!parsed.success) throw new Error(parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' '));
              const saved = await post<{ id: string }>('jobs', { id: job?.id || null, version: job?.version || null, data: parsed.data });
              const selected = file;
              await open(saved.id); await list();
              if (selected) { try { await upload(saved.id, selected); await open(saved.id); } catch (e) { setAttachmentError(e instanceof Error ? e.message : 'PDF upload failed.'); } }
              setMessage('Job jacket saved to the shared workspace.');
            }); }}>
              <div className="jacket-heading"><div><p className="eyebrow">Manual intake</p><h1>{job ? 'Edit job jacket' : 'New job jacket'}</h1><p>Enter what you know. Blank fields stay visibly unknown.</p></div></div>
              <fieldset disabled={busy} className="panel"><legend>Job details</legend><div className="form-grid">
                <Field label="Job name (required)" value={draft.title} onChange={v => patch('title', v)} max={160} />
                <Field label="Customer name" value={draft.customer_name} onChange={v => patch('customer_name', v)} max={300} />
                <Field label="Contact details" value={draft.customer_contact} onChange={v => patch('customer_contact', v)} max={500} />
                <Field label="Site address" value={draft.site_address} onChange={v => patch('site_address', v)} max={1000} />
                <Field label="PJ / PO reference" value={draft.po_reference} onChange={v => patch('po_reference', v)} max={160} />
                <Field label="PN / proposal reference" value={draft.proposal_reference} onChange={v => patch('proposal_reference', v)} max={160} />
                <Field label="Design associate / salesperson" value={draft.design_associate} onChange={v => patch('design_associate', v)} max={300} />
                <Field label="Overall scope" value={draft.scope} onChange={v => patch('scope', v)} multiline />
              </div></fieldset>
              <p className="subtle">Group each portion by product or distinct work. Rooms using the same product can share a portion; list the rooms, exclusions, and unresolved selections in its scope.</p>
              {draft.portions.map((p, i) => <fieldset className="panel" disabled={busy} key={p.id}><legend>Portion {i + 1}</legend>
                <div className="form-grid"><Field label="Portion name (required)" value={p.name} onChange={v => patchPortion(i, 'name', v)} max={160} />
                  <Field label="Flooring type" value={p.flooring_type} onChange={v => patchPortion(i, 'flooring_type', v)} max={160} />
                  <label className="check"><input type="checkbox" checked={p.supply_only} onChange={e => patchPortion(i, 'supply_only', e.target.checked)} />Supply only</label>
                  <Field label="Portion scope" value={p.scope} onChange={v => patchPortion(i, 'scope', v)} multiline />
                  <Field label="Dependencies / missing information" value={p.dependencies} onChange={v => patchPortion(i, 'dependencies', v)} multiline max={2000} />
                </div><h3>Proposed scheduling</h3><p className="subtle">Dates may remain unknown during intake and are unconfirmed.</p>
                <div className="form-grid"><Field label="Proposed date" type="date" value={p.proposed_date} onChange={v => patchPortion(i, 'proposed_date', v)} /></div>
                <h3>Materials required</h3><p className="subtle">Enter physical products and explicit units here. Keep labour, preparation instructions, and charges in scope or notes. Quantities do not record stock, an order, or readiness.</p>
                {p.materials.map((m, n) => <div className="material-edit" key={m.id}><h4>Material {n + 1}</h4><div className="form-grid">
                  {(['product','supplier','variation','quantity','unit'] as const).map(key => <Field key={key} label={{ product: 'Product / identifier', supplier: 'Supplier', variation: 'Colour / variation', quantity: 'Required quantity', unit: 'Unit (e.g. sq ft, box)' }[key]} value={m[key]} max={key === 'quantity' ? 17 : key === 'unit' ? 80 : 300} onChange={v => patchPortion(i, 'materials', p.materials.map((x, idx) => idx === n ? { ...x, [key]: v } : x))} />)}
                </div><button type="button" className="quiet danger" onClick={() => patchPortion(i, 'materials', p.materials.filter((_, idx) => idx !== n))}>Remove material {n + 1}</button></div>)}
                <div className="actions"><button type="button" disabled={p.materials.length >= 50} onClick={() => patchPortion(i, 'materials', [...p.materials, newMaterial()])}>+ Add material</button>
                  {draft.portions.length > 1 && <button type="button" className="quiet danger" onClick={() => patch('portions', draft.portions.filter((_, idx) => idx !== i))}>Remove portion {i + 1}</button>}</div>
              </fieldset>)}
              <button type="button" disabled={busy || draft.portions.length >= 20} onClick={() => patch('portions', [...draft.portions, newPortion()])}>+ Add portion</button>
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
                    {a.state === 'ready' && <a className="button" href={`/api/attachments/${a.id}`}>Download PDF</a>}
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
