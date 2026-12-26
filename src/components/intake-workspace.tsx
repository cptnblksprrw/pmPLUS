'use client';

import { useEffect, useRef, useState } from 'react';
import { api, post } from '@/lib/client-api';
import type { IntakeSource } from '@/lib/intake';
import type { ExtractionAttempt, ExtractionFailure } from '@/lib/intake-candidates';
import { newIntakeDraft, type DraftJacket, type IntakeDetail, type IntakeDraft, type IntakeTargetDetail } from '@/lib/intake-review';
import IntakeCandidates, { PublishedReview } from './intake-candidates';
import JacketFields from './jacket-fields';

const failures: Record<ExtractionFailure, string> = {
  unavailable: 'The simulated extractor is temporarily unavailable.',
  missing_text: 'No supported synthetic text was available.',
  invalid_result: 'The simulated result failed validation.',
  source_unavailable: 'The verified source could not be read.',
  timeout: 'The attempt reached its time limit.',
};

type Action = () => Promise<void>;

export default function IntakeWorkspace({ onPublished, onDirtyChange }:
  { onPublished: () => Promise<void>; onDirtyChange: (dirty: boolean) => void }) {
  const [sources, setSources] = useState<IntakeSource[]>([]);
  const [detail, setDetail] = useState<IntakeDetail | null>(null);
  const [target, setTarget] = useState<IntakeTargetDetail | null>(null);
  const [draft, setDraft] = useState<IntakeDraft | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [another, setAnother] = useState(false);
  const [wholePdf, setWholePdf] = useState(false);
  const [confirmedWarnings, setConfirmedWarnings] = useState(false);
  const [reason, setReason] = useState('');
  const uploadOperation = useRef('');
  const targetOperation = useRef('');
  const extractionRequest = useRef<{ source: string; retry: boolean; operation: string } | null>(null);
  const actionActive = useRef(false);

  async function run(action: Action) {
    if (actionActive.current) return;
    actionActive.current = true;
    setBusy(true);
    setError('');
    setStatus('');
    try { await action(); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'The request could not be completed.'); }
    finally {
      setBusy(false);
      actionActive.current = false;
    }
  }
  async function listSources() {
    setSources(await api<IntakeSource[]>('intake'));
  }
  async function refreshSource(source: string) {
    const result = await api<IntakeDetail>(`intake/${source}`);
    setDetail(result);
    return result;
  }
  function targetPath(source: string, id: string) { return `intake/${source}/targets/${id}`; }
  function keepLocation(source: string, id?: string) {
    const query = new URLSearchParams({ source });
    if (id) query.set('target', id);
    window.history.replaceState(null, '', `/intake?${query}`);
  }
  function loadSaved(result: IntakeTargetDetail) {
    setTarget(result);
    setDraft(result.draft || newIntakeDraft());
    setDirty(false);
    setWholePdf(false);
    setConfirmedWarnings(false);
    setReason(result.review_reason || '');
  }
  async function openTarget(source: string, id: string) {
    loadSaved(await api<IntakeTargetDetail>(targetPath(source, id)));
    keepLocation(source, id);
  }
  async function openSource(id: string, selected?: string | null) {
    const saved = await refreshSource(id);
    setTarget(null);
    setDraft(null);
    setDirty(false);
    setResumeFile(null);
    setAnother(false);
    targetOperation.current = '';
    const first = saved.targets.find(item => item.id === selected) || saved.targets[0];
    if (first) await openTarget(id, first.id);
    else keepLocation(id);
  }
  useEffect(() => {
    void run(async () => {
      await listSources();
      const query = new URLSearchParams(window.location.search);
      const source = query.get('source');
      if (source) await openSource(source, query.get('target'));
    });
  }, []);

  useEffect(() => {
    onDirtyChange(dirty);
    if (!dirty) return;
    const protect = (event: BeforeUnloadEvent) => { event.preventDefault(); };
    window.addEventListener('beforeunload', protect);
    return () => {
      window.removeEventListener('beforeunload', protect);
      onDirtyChange(false);
    };
  }, [dirty, onDirtyChange]);

  function edit(value: IntakeDraft) {
    setDraft({ ...value, scopeRows: value.scopeRows.filter(id => {
      const row = candidates?.rows.find(item => item.id === id);
      return row && value.data.scope?.includes(row.description);
    }) });
    setDirty(true);
  }
  function updateJacket(value: DraftJacket) {
    if (!draft) return;
    const parts = new Set(value.portions.map(part => part.id));
    const lines = new Set(value.portions.flatMap(part => part.materials.map(line => line.id)));
    edit({ ...draft, data: value,
      portions: draft.portions.filter(choice => parts.has(choice.portion)),
      materials: draft.materials.filter(choice => lines.has(choice.material)),
      scopeRows: value.scope ? draft.scopeRows : [],
    });
  }
  function canLeave() { return !dirty || window.confirm('Discard unsaved changes to this intake draft?'); }
  const source = detail?.source;
  const extraction = detail?.extraction;
  const candidates = extraction?.status === 'ready' ? extraction.result : null;
  const expired = extraction?.status === 'running' && Date.parse(extraction.deadline_at) <= Date.now();
  const summary = detail?.targets.find(item => item.id === target?.id);
  const published = summary?.publication;
  const reviewed = target?.reviewed_revision === target?.revision;
  const warnings = target?.warnings || [];
  const overlaps = warnings.some(warning => warning.rows.length);
  const attemptLabel = extraction?.status === 'failed' ? failures[extraction.failure!] : expired ? failures.timeout : '';

  async function uploadPdf(url: string, selected: File, operation?: string) {
    return api<IntakeSource>(url, {
      method: 'POST', body: selected, headers: {
        'Content-Type': selected.type || 'application/pdf', 'X-Filename': encodeURIComponent(selected.name),
        ...(operation ? { 'X-Upload-Operation': operation } : {}),
      },
    });
  }
  async function extract(id: string, retry: boolean) {
    if (extractionRequest.current?.source !== id || extractionRequest.current.retry !== retry)
      extractionRequest.current = { source: id, retry, operation: crypto.randomUUID() };
    await post<ExtractionAttempt>(`intake/${id}/extract`, { operation: extractionRequest.current.operation, retry });
    extractionRequest.current = null;
    await refreshSource(id);
  }

  return <div className="intake-workspace">
    <div className="jacket-heading"><div><p className="eyebrow">Synthetic workspace</p><h1>PDF intake</h1>
      <p>Review a shared source and publish each jacket separately.</p></div><a className="button" href="/">Job jackets</a></div>
    {error && <div className="notice error" role="alert">{error}</div>}
    {status && <div className="notice success" role="status">{status}</div>}
    <section className="panel">
      <h2>Shared source PDFs</h2>
      <form className="intake-upload" onSubmit={event => {
        event.preventDefault();
        if (!file || !canLeave()) return;
        void run(async () => {
          try {
            const uploaded = await uploadPdf('intake', file, uploadOperation.current);
            await openSource(uploaded.id);
            setFile(null);
            setFileKey(key => key + 1);
            uploadOperation.current = '';
            setStatus('Original verified. The first draft is ready.');
          } finally { await listSources(); }
        });
      }}>
        <label className="field">Upload a synthetic PDF<input key={fileKey} disabled={busy}
          type="file" accept="application/pdf,.pdf" onChange={event => {
            setFile(event.target.files?.[0] || null);
            uploadOperation.current = crypto.randomUUID();
          }} /></label>
        <button className="primary" disabled={busy || !file}>Upload and verify</button>
        <small>Use a supported fictional PDF from the demo. Limit 20 MiB.</small>
      </form>
      <div className="actions">
        <label className="field grow">Open an intake source<select value={source?.id || ''} disabled={busy} onChange={event => {
          const id = event.target.value;
          if (id && canLeave()) void run(() => openSource(id));
        }}>
          <option value="" disabled>Select a source</option>
          {sources.map(item => <option key={item.id} value={item.id}>
            {item.filename} · {item.verified_at ? 'Verified' : 'Pending'} · {item.id.slice(0,8)}
          </option>)}
        </select></label>
        <button type="button" disabled={busy} onClick={() => void run(listSources)}>Refresh sources</button>
      </div>
    </section>
    {source && <section className="panel">
      <h2>{source.filename}</h2>
      <p className="subtle">Uploaded by {source.uploader_name} · {source.verified_at ? `Verified original · ${source.pages} pages` : 'Awaiting verification'}</p>
      {!!detail.matches.length && <div className="intake-warning"><h3>Matching verified originals</h3>
        <p>The same PDF bytes are registered on these sources. Open one to check its jackets before starting another.</p>
        <ul>{detail.matches.map(match => <li key={match.id}><button type="button" disabled={busy}
          onClick={() => { if (canLeave()) void run(() => openSource(match.id)); }}>Open {match.filename} · {match.id.slice(0,8)}</button></li>)}</ul>
      </div>}
      {!source.verified_at ? <>
        <p>Check the stored upload or select the same original to resume. A manual jacket is available from the job list.</p>
        <label className="field">PDF to resume<input type="file" accept="application/pdf,.pdf" disabled={busy}
          onChange={event => setResumeFile(event.target.files?.[0] || null)} /></label>
        <div className="actions">
          <button type="button" disabled={busy} onClick={() => void run(async () => {
            await post(`intake/${source.id}/verify`, {}); await openSource(source.id); await listSources();
          })}>Check stored upload</button>
          <button type="button" disabled={busy || !resumeFile} onClick={() => void run(async () => {
            if (resumeFile) await uploadPdf(`intake/${source.id}/resume`, resumeFile);
            await openSource(source.id); await listSources();
          })}>Resume upload</button>
        </div>
      </> : <>
        <p><a href={`/api/intake/${source.id}/pdf`}>Download verified original</a></p>
        <div className="actions">
          {!extraction && <button type="button" disabled={busy} onClick={() => void run(() => extract(source.id, false))}>Extract simulated candidates</button>}
          {extraction?.status === 'running' && <button type="button" disabled={busy} onClick={() => void run(async () => {
            await refreshSource(source.id);
          })}>Check extraction status</button>}
          {(extraction?.status === 'failed' || expired) && <button type="button" disabled={busy}
            onClick={() => void run(() => extract(source.id, true))}>Retry simulated extraction</button>}
        </div>
        {attemptLabel && <p className="notice error" role="status">{attemptLabel} You can continue with manual entry below.</p>}
        {extraction?.status === 'running' && !expired && <p role="status">Extraction is running. You can keep editing the draft.</p>}
        {!extraction && <p className="subtle">You can enter the jacket manually and keep the verified original attached.</p>}
      </>}
    </section>}
    {source?.verified_at && <section className="panel">
      <h2>Jackets from this PDF</h2>
      <label className="field">Open a jacket draft<select value={target?.id || ''} disabled={busy} onChange={event => {
        const id = event.target.value;
        if (canLeave()) void run(() => openTarget(source.id, id));
      }}>
        {detail?.targets.map((item, index) => <option value={item.id} key={item.id}>
          {item.title || `Draft ${index + 1}`}{item.publication ? ' · Published' : ''}
        </option>)}
      </select></label>
      {summary && <p className="subtle">Created by {summary.creator_name} · Last edited by {summary.editor_name}
        {summary.reviewer_name && ` · Reviewed by ${summary.reviewer_name}`}{` · Revision ${summary.revision}`}</p>}
      <label className="check"><input type="checkbox" checked={another} disabled={busy} onChange={event => setAnother(event.target.checked)} />
        I intend to create a separate jacket linked to this entire PDF.</label>
      <button type="button" disabled={busy || !another} onClick={() => {
        if (!canLeave()) return;
        if (!targetOperation.current) targetOperation.current = crypto.randomUUID();
        void run(async () => {
          const added = await post<{ id: string }>(`intake/${source.id}/targets`, { operation: targetOperation.current, confirmed: true });
          targetOperation.current = '';
          setAnother(false);
          await refreshSource(source.id);
          await openTarget(source.id, added.id);
        });
      }}>Add another jacket from this PDF</button>
      {published && <p className="notice success">Published by {published.publisher_name}. <a href={`/jobs/${published.job_id}`}>Open published jacket</a></p>}
    </section>}
    {target && published && <PublishedReview target={target} candidates={candidates} />}
    {target && draft && source && !published && <>
      {candidates && <IntakeCandidates key={target.id} candidates={candidates} draft={draft} disabled={busy} edit={edit} />}
      <div className="jacket-heading"><div><h2>Jacket draft</h2><p>Blank optional fields remain unknown.</p></div></div>
      <JacketFields draft={draft.data} onChange={updateJacket} busy={busy} confirmSupply />
      <section className="panel">
        <h2>Review and publish</h2>
        <div className="actions">
          <button type="button" disabled={busy} onClick={() => void run(async () => {
            const saved = await post<IntakeTargetDetail>(`${targetPath(source.id, target.id)}/save`, {
              revision: target.revision, attempt: target.attempt_id || candidates?.attemptId || null, draft,
            });
            loadSaved(saved);
            await refreshSource(source.id);
            setStatus('Draft saved for shared review.');
          })}>Save draft</button>
          <button type="button" disabled={busy} onClick={() => { if (canLeave()) void run(async () => {
            await openTarget(source.id, target.id); await refreshSource(source.id);
          }); }}>Reload saved draft</button>
        </div>
        {!!warnings.length && <div className="intake-warning">
          <h3>Possible duplicate work</h3>
          <ul>{warnings.map(warning => <li key={warning.target_id || warning.job_id}>
            {warning.job_id ? <a href={`/jobs/${warning.job_id}`}>{warning.title || 'Published jacket'}</a> : warning.title || 'Another draft'}
            {warning.same_pdf && ' · Same PDF uploaded separately'}{warning.po && ' · Same PJ / PO'}{warning.pn && ' · Same PN'}
            {!!warning.rows.length && ` · Overlapping source material rows ${warning.rows.join(', ')}`}
          </li>)}</ul>
          <label className="check"><input type="checkbox" checked={confirmedWarnings} disabled={busy || dirty}
            onChange={event => setConfirmedWarnings(event.target.checked)} />I checked these duplicates and intend to continue.</label>
          {overlaps && <label className="field">Explain the intentional overlap<textarea maxLength={500} rows={3}
            disabled={busy || dirty} value={reason} onChange={event => setReason(event.target.value)} /></label>}
        </div>}
        {dirty && <p className="subtle">Save the current edits to update duplicate checks and review the new revision.</p>}
        <label className="check"><input type="checkbox" checked={wholePdf} disabled={busy || dirty || !target.draft}
          onChange={event => setWholePdf(event.target.checked)} />I reviewed this draft and confirm that each linked jacket shares the entire PDF with authorized PDF readers.</label>
        <div className="actions">
          <button type="button" disabled={busy || dirty || !target.draft || !wholePdf || (!!warnings.length && !confirmedWarnings) || (overlaps && !reason.trim())}
            onClick={() => void run(async () => {
              const reviewed = await post<IntakeTargetDetail>(`${targetPath(source.id, target.id)}/review`, {
                revision: target.revision, warnings, reason, wholePdf,
              });
              loadSaved(reviewed);
              await refreshSource(source.id);
              setStatus('This revision has been reviewed.');
            })}>Approve this revision</button>
          <button className="primary" type="button" disabled={busy || dirty || !reviewed} onClick={() => void run(async () => {
            await post(`${targetPath(source.id, target.id)}/publish`, { revision: target.revision });
            await refreshSource(source.id);
            await onPublished();
            setStatus('Jacket published. The verified PDF is linked.');
          })}>Publish jacket</button>
        </div>
      </section>
    </>}
  </div>;
}
