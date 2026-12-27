'use client';

import { useState } from 'react';
import type { Candidates, CandidateValue } from '@/lib/intake-candidates';
import type { IntakeDraft, IntakeTargetDetail } from '@/lib/intake-review';
import { newMaterial, newPortion } from '@/lib/model';

const jobLabels: Record<keyof Candidates['job'], string> = {
  title: 'Job name', customer_name: 'Customer', customer_contact: 'Contact', site_address: 'Site address',
  po_reference: 'PJ / PO reference', proposal_reference: 'PN / proposal reference', design_associate: 'Design associate', scope: 'Job scope',
};
const lineLabels = {
  product: 'Product', supplier: 'Supplier', variation: 'Colour / variation', sku: 'Printed SKU (unverified)',
  quantity: 'Quantity', unit: 'Unit',
} as const;

function Evidence({ value }: { value: CandidateValue }) {
  if (value.status === 'unknown') return <span className="unknown">Unknown</span>;
  if (value.status === 'ambiguous') return <>{value.reason}
    {value.alternatives.map(({value,source}, index) => <small className="evidence" key={index}>
      {String(value)} · Page {source.page}{source.locator && ` · ${source.locator}`}
    </small>)}</>;
  return <>{typeof value.value === 'boolean' ? value.value ? 'Supply only' : 'Installation' : value.value}
    <small className="evidence">Page {value.source.page}{value.source.locator && ` · ${value.source.locator}`}</small></>;
}

const proposal = <T extends string | boolean,>(field: {status: string; value?: T}) =>
  field.status === 'proposed' ? field.value ?? null : null;

export default function IntakeCandidates({ candidates, draft, disabled, edit }:
  { candidates: Candidates; draft: IntakeDraft; disabled: boolean; edit: (draft: IntakeDraft) => void }) {
  const [portionId, setPortionId] = useState(draft.data.portions[0].id);
  const portion = draft.data.portions.find(part => part.id === portionId) || draft.data.portions[0];

  function applyField(key: keyof Candidates['job'], value: string) {
    if (draft.data[key] && draft.data[key] !== value && !window.confirm('Replace your current value with this candidate?')) return;
    edit({ ...draft, data: { ...draft.data, [key]: value }, jobFields: [...new Set([...draft.jobFields, key])] });
  }
  function copyPortion(candidate: Candidates['portions'][number]) {
    const first = draft.data.portions[0];
    const reuse = draft.data.portions.length === 1 && !first.name && !first.flooring_type && !first.scope
      && !first.dependencies && !first.proposed_date && first.supply_only === null && !first.materials.length
      && !draft.portions.some(choice => choice.portion === first.id);
    const part = reuse ? first : newPortion();
    const copied = {
      ...part, name: proposal(candidate.name) || '', flooring_type: proposal(candidate.flooring_type),
      scope: [proposal(candidate.rooms), proposal(candidate.scope)].filter(Boolean).join('\n') || null,
      proposed_date: proposal(candidate.proposed_date), supply_only: proposal(candidate.supply_only), materials: [],
    };
    edit({ ...draft, data: { ...draft.data, portions: reuse ? [copied] : [...draft.data.portions, copied] },
      portions: [...draft.portions, { candidate: candidate.id, portion: copied.id }] });
    setPortionId(copied.id);
  }
  function copyMaterial(row: Candidates['rows'][number]) {
    if (row.classification === 'unresolved' && !window.confirm('Confirm that the source row describes a physical product. Enter its reviewed details before publishing.')) return;
    const line = {
      ...newMaterial(), product: proposal(row.product), supplier: proposal(row.supplier),
      variation: proposal(row.variation), quantity: proposal(row.quantity), unit: proposal(row.unit),
    };
    edit({ ...draft,
      data: { ...draft.data, portions: draft.data.portions.map(part => part.id === portion.id ? { ...part, materials: [...part.materials, line] } : part) },
      materials: [...draft.materials, { row: row.id, material: line.id, confirmedPhysical: row.classification === 'unresolved' }],
    });
  }

  return <section className="panel candidate-panel">
    <h2>Simulated candidates</h2>
    <p>Check the original pages. Apply only the values and rows that belong to this jacket. Correct details in the draft below.</p>
    <details open><summary>Job details</summary><dl className="facts">
      {(Object.keys(jobLabels) as Array<keyof Candidates['job']>).map(key => {
        const field = candidates.job[key];
        return <div className="fact" key={key}><dt>{jobLabels[key]}</dt><dd><Evidence value={field} />
          {field.status === 'proposed' && <button type="button" disabled={disabled} onClick={() => applyField(key, field.value)}>
            {draft.jobFields.includes(key) ? 'Applied' : `Use ${jobLabels[key]}`}
          </button>}
          {field.status === 'ambiguous' && field.alternatives.map(item => <button key={item.value} type="button" disabled={disabled}
            onClick={() => applyField(key, item.value)}>Use {item.value}</button>)}
        </dd></div>;
      })}
    </dl></details>
    {!!candidates.portions.length && <details open><summary>Suggested portions</summary>
      <div className="intake-cards">{candidates.portions.map(part => <article className="intake-card" key={part.id}>
        <h3>{proposal(part.name) || 'Suggested portion'} <small>· Page {part.source.page}</small></h3>
        <dl className="facts">
          {([
            ['Rooms',part.rooms], ['Flooring',part.flooring_type], ['Scope',part.scope],
            ['Proposed date',part.proposed_date], ['Work type',part.supply_only],
          ] as const).map(([label,field]) => <div className="fact" key={label}><dt>{label}</dt><dd><Evidence value={field} /></dd></div>)}
        </dl>
        <button type="button" disabled={disabled || draft.data.portions.length >= 20 || draft.portions.some(choice => choice.candidate === part.id)}
          onClick={() => copyPortion(part)}>Use {proposal(part.name) || 'portion'}</button>
      </article>)}</div>
    </details>}
    {!!candidates.rows.length && <details open><summary>Source rows</summary>
      <label className="field">Add material candidates to<select value={portion.id} onChange={event => setPortionId(event.target.value)}>
        {draft.data.portions.map((part, index) => <option key={part.id} value={part.id}>{part.name || `Portion ${index + 1}`}</option>)}
      </select></label>
      <div className="intake-cards">{candidates.rows.map(row => {
        const inMaterials = draft.materials.some(choice => choice.row === row.id);
        const inScope = draft.scopeRows.includes(row.id);
        return <article className="intake-card" key={row.id} aria-label={row.description}>
          <h3>{row.description}</h3>
          <p className="subtle">Page {row.source.page}{row.source.locator && ` · ${row.source.locator}`}
            {' · '}{row.classification === 'material' ? 'Physical material' : row.classification === 'work_charge' ? 'Work / charge' : 'Unclassified'}</p>
          {row.classification === 'material' && <dl className="facts">
            {(Object.keys(lineLabels) as Array<keyof typeof lineLabels>).map(key =>
              <div className="fact" key={key}><dt>{lineLabels[key]}</dt><dd><Evidence value={row[key]} /></dd></div>)}
          </dl>}
          <div className="actions">
            {row.classification !== 'work_charge' && <button type="button"
              disabled={disabled || inMaterials || inScope || portion.materials.length >= 50} onClick={() => copyMaterial(row)}>
              {inMaterials ? 'Added to materials' : row.classification === 'material' ? 'Add material row' : 'Confirm physical material'}
            </button>}
            {row.classification !== 'material' && <button type="button" disabled={disabled || inScope || inMaterials}
              onClick={() => {
                const scope = [draft.data.scope, row.description].filter(Boolean).join('\n');
                if (scope.length > 5000) return;
                edit({ ...draft, scopeRows: [...draft.scopeRows, row.id], data: { ...draft.data, scope } });
              }}>{inScope ? 'Retained in scope' : 'Retain in job scope'}</button>}
          </div>
        </article>;
      })}</div>
    </details>}
  </section>;
}

export function PublishedReview({ target, candidates }: { target: IntakeTargetDetail; candidates: Candidates | null }) {
  const snapshot = target.dispositions;
  const data = target.draft?.data;
  return <section className="panel">
    <h2>Published review</h2>
    <p>Reviewed revision {target.reviewed_revision}. The published jacket retains the original review snapshot.</p>
    {target.review_reason && <p>Overlap explanation · {target.review_reason}</p>}
    {!target.attempt_id ? <p>This jacket was reviewed from manual entry and the verified original.</p> : snapshot && <>
      <h3>Job details</h3>
      <ul>{(Object.entries(snapshot.job) as Array<[keyof Candidates['job'], (typeof snapshot.job)[string]]>)
        .filter(([,item]) => item.decision !== 'unknown').map(([key, item]) =>
          <li key={key}>{jobLabels[key]} · {item.decision}{item.evidence?.map((ref, index) =>
            <small key={index} className="evidence"> · Page {ref.page}{ref.locator && ` · ${ref.locator}`}</small>)}</li>)}</ul>
      <h3>Portions and rows</h3>
      <ul>
        {snapshot.portions.map(part => <li key={part.id}>
          {data?.portions.find(item => item.id === part.portion)?.name || part.id} · {part.decision || 'Used in draft'} · Page {part.source.page}
          {part.source.locator && ` · ${part.source.locator}`}</li>)}
        {snapshot.rows.map(row => <li key={row.id}>
          {candidates?.rows.find(item => item.id === row.id)?.description || row.id} · {row.decision || 'Material requirement'}
          {' · '}Page {row.source.page}{row.source.locator && ` · ${row.source.locator}`}</li>)}
      </ul>
    </>}
  </section>;
}
