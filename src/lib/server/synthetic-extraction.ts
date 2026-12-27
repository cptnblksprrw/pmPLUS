import { CONTRACT_VERSION, type Candidates, type ExtractionFailure } from '../intake-candidates';

// These are fingerprints of the three versioned fictional harness fixtures.
// This adapter never interprets PDF instructions or sends document data anywhere.
const sales = '4fcae1ff1335a36c379986fc0e34a1fa5b07771db6aee0aa8792aef64ac5c2fb';
const legacy = 'ffb69c8eca5cc896b857d9e038cd7514867e2fdb1ff1376104b1a862a3edbe38';
const temporaryFailure = '5302c8135ff4577c543f47946d7e6fd538b4309746914addf99c09b5d812393a';

const unknown = { status: 'unknown' } as const;
const at = (page: number, locator: string) => ({ page, locator });
const proposed = <T,>(value: T, page: number, locator: string) =>
  ({ status: 'proposed' as const, value, source: at(page, locator) });

const unknownJob = {
  title: unknown, customer_name: unknown, customer_contact: unknown, site_address: unknown,
  po_reference: unknown, proposal_reference: unknown, design_associate: unknown, scope: unknown,
};
const unknownRow = { product: unknown, supplier: unknown, variation: unknown, sku: unknown, quantity: unknown, unit: unknown };

export function simulateExtraction(
  hash: string,
  input: Pick<Candidates, 'sourceId' | 'sourceVersion' | 'attemptId' | 'pageCount'>,
  priorAttempts: number,
): { result: Candidates } | { failure: ExtractionFailure } {
  const base = { ...input, contractVersion: CONTRACT_VERSION } as const;
  if (hash === sales) return { result: {
    ...base,
    job: {
      ...unknownJob,
      title: proposed('Juniper House', 1, 'Printed job label'),
      customer_name: proposed('Sample Juniper', 1, 'Customer'),
      site_address: {
        status: 'ambiguous', reason: 'Two addresses appear on the same line.',
        alternatives: [
          { value: '1 Fictional Way', source: at(1, 'Site, first address') },
          { value: '2 Fictional Way', source: at(1, 'Site, second address') },
        ],
      },
      po_reference: proposed('0300142', 1, 'PJ / PO'),
      proposal_reference: proposed('0000175', 1, 'PN'),
      design_associate: proposed('Alex Example', 1, 'Design associate'),
    },
    portions: [
      { id: 'bedrooms', source: at(2, 'R1'), name: proposed('Bedroom carpet', 2, 'R1'),
        rooms: proposed('Bedrooms one and two', 2, 'R1'), flooring_type: proposed('Carpet', 2, 'R1'),
        scope: unknown, proposed_date: unknown, supply_only: unknown },
      { id: 'bathroom', source: at(2, 'R2'), name: proposed('Bathroom LVT', 2, 'R2'),
        rooms: proposed('Bathroom', 2, 'R2'), flooring_type: proposed('LVT', 2, 'R2'),
        scope: unknown, proposed_date: unknown, supply_only: unknown },
    ],
    rows: [
      { ...unknownRow, id: 'r1', source: at(2, 'R1'), classification: 'material', description: 'Bedroom carpet',
        product: proposed('Carpet', 2, 'R1'), variation: proposed('Cloud Grey', 2, 'R1'),
        quantity: proposed('140.25', 2, 'R1'), unit: proposed('sq ft', 2, 'R1') },
      { ...unknownRow, id: 'r2', source: at(2, 'R2'), classification: 'material', description: 'Bathroom LVT',
        product: proposed('LVT', 2, 'R2'), sku: proposed('LVT-EXAMPLE', 2, 'R2'),
        quantity: proposed('33', 2, 'R2'), unit: proposed('sq ft', 2, 'R2') },
      { ...unknownRow, id: 'r3', source: at(2, 'R3'), classification: 'work_charge', description: 'Carpet installation labour' },
      { ...unknownRow, id: 'r4', source: at(2, 'R4'), classification: 'unresolved', description: 'Preparation charge or patch compound' },
    ],
  } };
  if (hash === legacy) return { result: {
    ...base, job: {
      ...unknownJob, customer_name: proposed('Example Customer', 1, 'Example Customer'),
      po_reference: proposed('TEST-100', 1, 'PJ / PO example'),
    }, portions: [], rows: [
      { ...unknownRow, id: 'main-floor', source: at(1, 'Main floor'), description: 'Example vinyl', classification: 'material',
        product: proposed('Example vinyl', 1, 'Main floor'), quantity: proposed('425.125', 1, 'Main floor'),
        unit: proposed('sq ft', 1, 'Main floor') },
      { ...unknownRow, id: 'bedroom', source: at(1, 'Bedroom'), description: 'Bedroom carpet', classification: 'material',
        product: proposed('Carpet', 1, 'Bedroom') },
    ],
  } };
  if (hash !== temporaryFailure) return { failure: 'missing_text' };
  if (priorAttempts === 0) return { failure: 'unavailable' };
  return { result: {
    ...base, job: { ...unknownJob, po_reference: proposed('0300142', 1, 'PJ / PO'), proposal_reference: proposed('0000175', 1, 'PN') },
    portions: [], rows: [],
  } };
}
