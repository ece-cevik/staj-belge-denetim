import { strToU8, zipSync } from 'fflate';

const kac = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const sutun = (i: number): string => (i >= 26 ? sutun(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26));

/** Tek sayfalık xlsx. Bütün hücreler metin olarak yazılır; formül çalıştırma riski yoktur, kimlik ve telefon baştaki sıfırı kaybetmez. */
export function excelYap(ad: string, satirlar: string[][]): Buffer {
  const en = satirlar[0].map((_, i) => Math.min(44, Math.max(...satirlar.map((r) => (r[i] ?? '').length)) + 3));
  const son = `${sutun(satirlar[0].length - 1)}${satirlar.length}`;
  const govde = satirlar
    .map((r, y) => `<row r="${y + 1}">${r.map((h, x) => `<c r="${sutun(x)}${y + 1}" t="inlineStr" s="${y ? 0 : 1}"><is><t xml:space="preserve">${kac(h ?? '')}</t></is></c>`).join('')}</row>`)
    .join('');
  const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const A = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const P = 'http://schemas.openxmlformats.org/package/2006';
  const M = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  return Buffer.from(zipSync({
    '[Content_Types].xml': strToU8(`${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${M}.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${M}.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${M}.styles+xml"/></Types>`),
    '_rels/.rels': strToU8(`${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    'xl/workbook.xml': strToU8(`${X}<workbook xmlns="${A}" xmlns:r="${R}"><sheets><sheet name="${kac(ad).slice(0, 31)}" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    'xl/_rels/workbook.xml.rels': strToU8(`${X}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`),
    'xl/styles.xml': strToU8(`${X}<styleSheet xmlns="${A}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF125B5B"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf numFmtId="49" applyNumberFormat="1"/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`),
    'xl/worksheets/sheet1.xml': strToU8(`${X}<worksheet xmlns="${A}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${en.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${govde}</sheetData><autoFilter ref="A1:${son}"/></worksheet>`),
  }));
}
export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
