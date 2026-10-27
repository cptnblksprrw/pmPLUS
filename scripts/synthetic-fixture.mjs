// Deliberately fictional source document; no business/customer data.
export function syntheticPdf() {
  const text = 'BT /F1 18 Tf 50 740 Td (SYNTHETIC pmPLUS intake) Tj 0 -30 Td /F1 12 Tf (Example Customer - TEST-100 - not a real order) Tj 0 -24 Td (Main floor: 425.125 sq ft example vinyl) Tj 0 -24 Td (Bedroom: carpet - quantity and supplier unknown) Tj ET';
  const objects = [
    '<</Type /Catalog /Pages 2 0 R>>',
    '<</Type /Pages /Kids [3 0 R] /Count 1>>',
    '<</Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources <</Font <</F1 4 0 R>>>> /Contents 5 0 R>>',
    '<</Type /Font /Subtype /Type1 /BaseFont /Helvetica>>',
    `<</Length ${Buffer.byteLength(text)}>>\nstream\n${text}\nendstream`,
  ];
  let output = '%PDF-1.4\n'; const offsets = [0];
  objects.forEach((object,i) => { offsets.push(Buffer.byteLength(output)); output += `${i+1} 0 obj\n${object}\nendobj\n`; });
  const xref = Buffer.byteLength(output);
  output += `xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(o => String(o).padStart(10,'0')+' 00000 n \n').join('')}trailer\n<</Size 6 /Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(output);
}
