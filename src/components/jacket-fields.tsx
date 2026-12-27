'use client';

import { newMaterial, newPortion } from '@/lib/model';
import type { DraftJacket } from '@/lib/intake-review';

function Field({ label, value, onChange, multiline = false, type = 'text', max = 5000 }: { label: string; value?: string | null; onChange: (value: string) => void; multiline?: boolean; type?: string; max?: number }) {
  return <label className={multiline ? 'field wide' : 'field'}><span>{label}</span>{multiline
    ? <textarea value={value || ''} onChange={e => onChange(e.target.value)} placeholder="Unknown — leave blank" maxLength={max} rows={3} />
    : <input type={type} value={value || ''} onChange={e => onChange(e.target.value)} placeholder="Unknown — leave blank" maxLength={max} />}</label>;
}

export default function JacketFields<T extends DraftJacket>({ draft, onChange, busy, confirmSupply = false }:
  { draft: T; onChange: (value: T) => void; busy: boolean; confirmSupply?: boolean }) {
  const patch = (key: keyof DraftJacket, value: unknown) => onChange({ ...draft, [key]: value });
  const patchPortion = (index: number, key: keyof DraftJacket['portions'][number], value: unknown) =>
    patch('portions', draft.portions.map((portion, position) => position === index ? { ...portion, [key]: value } : portion));
  return <>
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
        {confirmSupply ? <label className="field">Work type<select value={p.supply_only === null ? '' : p.supply_only ? 'supply' : 'install'}
          onChange={e => patchPortion(i, 'supply_only', e.target.value ? e.target.value === 'supply' : null)}>
          <option value="">Unknown — choose before review</option><option value="install">Installation</option><option value="supply">Supply only</option>
        </select></label> : <label className="check"><input type="checkbox" checked={p.supply_only ?? false}
          onChange={e => patchPortion(i, 'supply_only', e.target.checked)} />Supply only</label>}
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
    <button type="button" disabled={busy || draft.portions.length >= 20} onClick={() => patch('portions', [...draft.portions, { ...newPortion(), ...(confirmSupply ? { supply_only: null, materials: [] } : {}) }])}>+ Add portion</button>
  </>;
}
