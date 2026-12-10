// A minimal valid PDF for the MSW report handlers (D16): catalog, pages, Helvetica and an xref
// table with real byte offsets, so browser viewers open it. The PDF is built as a "byte string"
// (one char per byte, 0–255), so string lengths are byte offsets.

const PAGE_WIDTH = 612; // US Letter, in points
const PAGE_HEIGHT = 792;
const MARGIN = 72;
const FONT_SIZE = 14;
const LEADING = 20;

/** Text as WinAnsi bytes (Latin-1 is close enough for a mock); other characters become "?". */
function toPdfBytes(text: string): string {
  let out = '';
  for (const char of text) {
    const code = char.codePointAt(0) ?? 63;
    out += code >= 0x20 && code <= 0xff && !(code >= 0x7f && code <= 0x9f) ? char : '?';
  }
  return out;
}

/** A PDF literal string: `\`, `(` and `)` are escaped. */
function literal(text: string): string {
  return `(${toPdfBytes(text).replace(/[\\()]/g, (match) => `\\${match}`)})`;
}

function contentStream(lines: string[]): string {
  const operations = lines.map((line, index) => `${index === 0 ? '' : 'T* '}${literal(line)} Tj`);
  return [
    'BT',
    `/F1 ${FONT_SIZE} Tf`,
    `${LEADING} TL`,
    `${MARGIN} ${PAGE_HEIGHT - MARGIN} Td`,
    ...operations,
    'ET',
  ].join('\n');
}

/**
 * A PDF with one page per entry of `pages`, each with its lines of text, for example
 * `[['MOCK PDF', 'Change order #5', 'Job 2408 · Main St', 'Prepared by Jane Doe']]`.
 * Starts with `%PDF-` and ends with `%%EOF`.
 */
export function buildFakePdf(pages: string[][]): Uint8Array<ArrayBuffer> {
  // Objects 1–3 are fixed; each page adds a page object and its content stream.
  const pageIds = pages.map((_, index) => 4 + index * 2);
  const objects: string[] = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ];
  pages.forEach((lines, index) => {
    const contentId = pageIds[index] + 1;
    const stream = contentStream(lines);
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] ` +
        `/Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`,
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    );
  });

  // The binary comment tells tools the file holds 8-bit data.
  let pdf = '%PDF-1.4\n%\xe2\xe3\xcf\xd3\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });

  const xrefOffset = pdf.length;
  const size = objects.length + 1;
  pdf += `xref\n0 ${size}\n0000000000 65535 f \n`;
  pdf += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  pdf += `trailer\n<< /Size ${size} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const bytes = new Uint8Array(pdf.length);
  for (let index = 0; index < pdf.length; index += 1) bytes[index] = pdf.charCodeAt(index);
  return bytes;
}
