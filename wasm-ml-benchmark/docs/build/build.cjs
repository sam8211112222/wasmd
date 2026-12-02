// Builds the thesis draft (Word) from the measured results of wasm-ml-benchmark.
// Usage: node build.cjs <project-root> <output.docx> [en|zh]
// zh: every Chinese block is followed directly by its English text.
const fs = require('fs');
const path = require('path');
const {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, HeadingLevel, AlignmentType,
  WidthType, ShadingType, BorderStyle, LevelFormat, PageBreak, Footer, PageNumber, TableOfContents,
} = require('docx');

const ROOT = process.argv[2];
const OUT = process.argv[3];
const ZH = process.argv[4] === 'zh' ? require('./zh.cjs') : null;
const GRAY = { color: '444444', size: 22 };

// Chinese text is matched to the English blocks by position; these checks catch a slip.
let block = 0;
function zh(en) {
  const text = ZH.TEXT[block++];
  if (text === undefined) throw new Error(`no Chinese text for block ${block - 1}: ${en.slice(0, 40)}`);
  const keys = (t) => (t.match(/\{[a-z0-9_,]+\}/g) ?? []).join('').replace(/[{}]/g, ',').split(',').filter(Boolean).sort().join();
  if (keys(text) !== keys(en)) throw new Error(`citations differ in block ${block - 1}: ${en.slice(0, 40)}`);
  const number = (t) => (t.match(/^(\d+(\.\d+)*\.?|RQ\d)/) ?? [''])[0].replace(/\.$/, '');
  if (number(en) && number(text) !== number(en)) throw new Error(`numbering differs in block ${block - 1}: ${en.slice(0, 40)}`);
  return text;
}
const bilingual = (en, base = {}) => [...runs(zh(en), base), new TextRun({ break: 1, text: '' }), ...runs(en, { ...base, ...GRAY, size: (base.size ?? 24) - 2 })];
const headingText = (en) => (ZH ? `${zh(en)} ${en.replace(/^\d+(\.\d+)*\.?\s*/, '')}` : en);
const REFS = JSON.parse(fs.readFileSync(path.join(__dirname, 'refs.json'), 'utf8'));
const FONT = { ascii: 'Times New Roman', hAnsi: 'Times New Roman', eastAsia: 'DFKai-SB', cs: 'Times New Roman' };
const WIDTH = 9026; // A4 with 1 inch margins, in DXA

// ---- citations: {key} in text becomes [n], numbered by first appearance ----
const order = [];
function cite(text) {
  return text.replace(/\{([a-z0-9_,]+)\}/g, (_, keys) => '[' + keys.split(',').map((key) => {
    if (!REFS[key]) throw new Error(`unknown reference: ${key}`);
    if (!order.includes(key)) order.push(key);
    return order.indexOf(key) + 1;
  }).join(', ') + ']');
}

// ---- inline formatting: *italic* and `code` ----
function runs(text, base = {}) {
  const out = [];
  for (const part of cite(text).split(/(\*[^*]+\*|`[^`]+`)/)) {
    if (!part) continue;
    if (part.startsWith('*')) out.push(new TextRun({ ...base, text: part.slice(1, -1), italics: true }));
    else if (part.startsWith('`')) out.push(new TextRun({ ...base, text: part.slice(1, -1), font: 'Courier New', size: (base.size ?? 24) - 2 }));
    else out.push(new TextRun({ ...base, text: part }));
  }
  return out;
}

const body = [];
const P = (text, opts = {}) => {
  if (ZH) body.push(new Paragraph({ children: runs(zh(text)), alignment: AlignmentType.JUSTIFIED, spacing: { after: 60, line: 360 } }));
  body.push(new Paragraph({
    children: runs(text, ZH ? GRAY : {}), alignment: AlignmentType.JUSTIFIED, spacing: { after: ZH ? 220 : 160, line: ZH ? 310 : 340 }, ...opts,
  }));
};
const H1 = (text) => body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(headingText(text))], pageBreakBefore: true }));
const H2 = (text) => body.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(headingText(text))] }));
const H3 = (text) => body.push(new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(headingText(text))] }));
const BULLETS = (items) => items.forEach((item) => body.push(new Paragraph({
  children: ZH ? bilingual(item) : runs(item), numbering: { reference: 'bullets', level: 0 }, alignment: AlignmentType.JUSTIFIED, spacing: { after: 80, line: 320 },
})));
const EQ = (text) => body.push(new Paragraph({
  children: [new TextRun({ text, italics: true })], alignment: AlignmentType.CENTER, spacing: { before: 80, after: 200 },
}));
const NOTE = (text) => body.push(new Paragraph({
  children: runs(text, { size: 20, color: '555555' }), spacing: { after: 200 },
}));

let tableNo = 0;
let figureNo = 0;
const CAPTION = (text) => new Paragraph({
  children: runs(text, { size: 21 }), alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 }, keepNext: true,
});
const border = { style: BorderStyle.SINGLE, size: 4, color: '999999' };
const borders = { top: border, bottom: border, left: border, right: border };

/** rows[0] is the header. weights give relative column widths. First column left-aligned, others centred. */
function TABLE(caption, rows, weights) {
  tableNo += 1;
  const total = weights.reduce((a, b) => a + b, 0);
  const widths = weights.map((w) => Math.floor((w / total) * WIDTH));
  widths[widths.length - 1] += WIDTH - widths.reduce((a, b) => a + b, 0);
  body.push(ZH
    ? new Paragraph({
      children: [...runs(`${ZH.UI.table} ${tableNo}　${zh(caption)}`, { size: 21 }), new TextRun({ break: 1, text: '' }), ...runs(`Table ${tableNo}. ${caption}`, { size: 20, color: '444444' })],
      alignment: AlignmentType.CENTER, spacing: { before: 120, after: 120 }, keepNext: true,
    })
    : CAPTION(`Table ${tableNo}. ${caption}`));
  body.push(new Table({
    width: { size: WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    rows: rows.map((row, r) => new TableRow({
      tableHeader: r === 0,
      cantSplit: true,
      children: row.map((cell, c) => new TableCell({
        width: { size: widths[c], type: WidthType.DXA },
        borders,
        shading: r === 0 ? { type: ShadingType.CLEAR, fill: 'E8EDF2' } : undefined,
        margins: { top: 50, bottom: 50, left: 90, right: 90 },
        children: [
          ...(ZH && ZH.CELLS[cell] ? [new Paragraph({
            children: runs(ZH.CELLS[cell], { size: 19, bold: r === 0 }), alignment: c === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
          })] : []),
          new Paragraph({
            children: runs(String(cell), ZH && ZH.CELLS[cell] ? { size: 17, color: '444444' } : { size: 19, bold: r === 0 }),
            alignment: c === 0 ? AlignmentType.LEFT : AlignmentType.CENTER,
          }),
        ],
      })),
    })),
  }));
  body.push(new Paragraph({ children: [], spacing: { after: 160 } }));
}

function FIGURE(file, pxW, pxH, caption) {
  figureNo += 1;
  const width = 600; // points-ish units used by docx-js (pixels at 96 dpi); fits the text width
  body.push(new Paragraph({
    alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 160 },
    children: [new ImageRun({ type: 'png', data: fs.readFileSync(path.join(ROOT, file)), transformation: { width, height: Math.round((width * pxH) / pxW) } })],
  }));
  body.push(new Paragraph({
    children: ZH
      ? [...runs(`${ZH.UI.figure} ${figureNo}　${zh(caption)}`, { size: 21 }), new TextRun({ break: 1, text: '' }), ...runs(`Figure ${figureNo}. ${caption}`, { size: 20, color: '444444' })]
      : runs(`Figure ${figureNo}. ${caption}`, { size: 21 }), alignment: AlignmentType.CENTER, spacing: { before: 80, after: 240 },
  }));
}

require('./content.cjs')({ P, H1, H2, H3, BULLETS, EQ, NOTE, TABLE, FIGURE });

// ---- references, in order of first citation ----
body.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(ZH ? `${ZH.UI.references} References` : 'References')], pageBreakBefore: true }));
if (ZH && block !== ZH.TEXT.length) throw new Error(`${ZH.TEXT.length - block} Chinese blocks were not used`);
for (const key of Object.keys(REFS)) if (!order.includes(key)) console.warn(`not cited: ${key}`);
order.forEach((key, i) => body.push(new Paragraph({
  children: runs(`[${i + 1}] ${REFS[key]}`, { size: 22 }), spacing: { after: 110 }, indent: { left: 500, hanging: 500 },
})));

// ---- front matter ----
const centered = (text, size, extra = {}) => new Paragraph({
  children: [new TextRun({ text, size, ...extra })], alignment: AlignmentType.CENTER, spacing: { after: 240 },
});
const front = [
  new Paragraph({ children: [], spacing: { before: 2400 } }),
  centered('基於效能成本模型之 WebAssembly 與 Docker', 40, { bold: true }),
  centered('機器學習推論部署決策研究', 40, { bold: true }),
  new Paragraph({ children: [], spacing: { before: 400 } }),
  centered('A Performance Cost Model for Deployment Decisions of', 32, { bold: true }),
  centered('Machine Learning Inference with WebAssembly and Docker', 32, { bold: true }),
  new Paragraph({ children: [], spacing: { before: 1600 } }),
  ...(ZH ? [centered(ZH.UI.subtitle, 26)] : []),
  centered('Thesis draft: topic, related work and experiments', ZH ? 22 : 26, ZH ? { color: '444444' } : {}),
  ...(ZH ? [centered(ZH.UI.date, 24, { color: '555555' })] : []),
  centered('Draft of 2 December 2026', ZH ? 22 : 24, { color: '555555' }),
  new Paragraph({ children: [new PageBreak()] }),
  new Paragraph({ children: [new TextRun({ text: ZH ? `${ZH.UI.contents} Contents` : 'Contents', bold: true, size: 32 })], spacing: { after: 240 } }),
  new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-3' }),
];

const heading = (size, before, after) => ({
  run: { font: FONT, size, bold: true, color: '000000' }, paragraph: { spacing: { before, after }, keepNext: true },
});
const doc = new Document({
  features: { updateFields: true },
  styles: {
    default: {
      document: { run: { font: FONT, size: 24 } },
      heading1: heading(34, 0, 280),
      heading2: heading(27, 320, 160),
      heading3: heading(24, 240, 120),
    },
  },
  numbering: { config: [{ reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 600, hanging: 300 } } } }] }] },
  sections: [{
    properties: { page: { margin: { top: 1440, bottom: 1440, left: 1440, right: 1440 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) },
    children: [...front, ...body],
  }],
});

Packer.toBuffer(doc).then((buffer) => {
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, buffer);
  console.log(`wrote ${OUT} (${order.length} references, ${tableNo} tables, ${figureNo} figures)`);
});
