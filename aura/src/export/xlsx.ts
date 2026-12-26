import { strToU8, zipSync, type Zippable } from 'fflate';
import type { ISODate } from '@/domain/dates';

/** Gerador OOXML mínimo: números e datas nativos, fórmulas com valor em cache, filtros, painéis, formatação condicional e gráficos. */
export type CellType = 'text' | 'money' | 'date' | 'pct' | 'int';
export interface Cell { v: string | number | null; t: CellType; f?: string; bold?: boolean; head?: boolean; title?: boolean; muted?: boolean; total?: boolean }
export interface CondFormat { ref: string; kind: 'negative' | 'over100' | 'text' | 'bar'; text?: string }
export interface Chart { type: 'bar' | 'line' | 'doughnut'; title: string; cats: Ref; series: { name: string; ref: Ref; color: string }[]; colors?: string[]; anchor: { col: number; row: number; w: number; h: number } }
export interface Ref { formula: string; values: (string | number)[] }
export interface Sheet { name: string; widths: number[]; rows: (Cell | null)[][]; freezeRow?: number; filter?: string; cond?: CondFormat[]; charts?: Chart[] }

const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const colName = (i: number): string => (i < 26 ? '' : colName(Math.floor(i / 26) - 1)) + String.fromCharCode(65 + (i % 26));
export const dateSerial = (d: ISODate) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) / 86400000 + 25569;
const X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';

const MONEY = '&quot;R$&quot;\\ #,##0.00;[Red]\\-&quot;R$&quot;\\ #,##0.00';
const NUMFMT: Record<CellType, number> = { text: 0, money: 164, date: 165, pct: 166, int: 1 };

class Styles {
  private keys = new Map<string, number>([['base', 0]]);
  private xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  id(c: Cell): number {
    const literal = c.t === 'text' && typeof c.v === 'string' && /^[=+\-@\t\r]/.test(c.v);
    const font = c.title ? 3 : c.head ? 2 : c.muted ? 4 : c.bold || c.total ? 1 : 0;
    const fill = c.head ? 2 : c.total ? 3 : 0;
    const key = [c.t, font, fill, literal].join();
    let i = this.keys.get(key);
    if (i === undefined) {
      i = this.xfs.length;
      this.keys.set(key, i);
      const align = c.head ? '<alignment vertical="center" wrapText="1"/>' : '';
      this.xfs.push(`<xf numFmtId="${NUMFMT[c.t]}" fontId="${font}" fillId="${fill}" borderId="${c.head || c.total ? 1 : 0}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1"${literal ? ' quotePrefix="1"' : ''}${align ? ` applyAlignment="1">${align}</xf>` : '/>'}`);
    }
    return i;
  }
  xml() {
    const f = (extra: string, color = 'FF18181B', sz = 11) => `<font>${extra}<sz val="${sz}"/><color rgb="${color}"/><name val="Calibri"/><family val="2"/></font>`;
    return `${X}<styleSheet xmlns="${NS}"><numFmts count="3"><numFmt numFmtId="164" formatCode="${MONEY}"/><numFmt numFmtId="165" formatCode="dd/mm/yyyy"/><numFmt numFmtId="166" formatCode="0.0%"/></numFmts>`
      + `<fonts count="5">${f('')}${f('<b/>')}${f('<b/>', 'FFFFFFFF')}${f('<b/>', 'FF18181B', 16)}${f('', 'FF71717A', 10)}</fonts>`
      + `<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF27272A"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF1F1F4"/><bgColor indexed="64"/></patternFill></fill></fills>`
      + `<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left/><right/><top/><bottom style="thin"><color rgb="FFD4D4D8"/></bottom><diagonal/></border></borders>`
      + `<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>`
      + `<dxfs count="1"><dxf><font><b/><color rgb="FFB91C1C"/></font><fill><patternFill patternType="solid"><fgColor rgb="FFFEE2E2"/><bgColor rgb="FFFEE2E2"/></patternFill></fill></dxf></dxfs></styleSheet>`;
  }
}

function sheetXml(s: Sheet, styles: Styles, strings: Map<string, number>): string {
  const str = (v: string) => { let i = strings.get(v); if (i === undefined) { i = strings.size; strings.set(v, i); } return i; };
  const rows = s.rows.map((r, ri) => {
    const cells = r.map((c, ci) => {
      if (!c || (c.v === null && !c.f && !c.head && !c.total)) return '';
      const at = `r="${colName(ci)}${ri + 1}" s="${styles.id(c)}"`;
      const f = c.f ? `<f>${esc(c.f)}</f>` : '';
      if (c.v === null) return `<c ${at}>${f}</c>`;
      if (typeof c.v === 'string') return c.f ? `<c ${at} t="str">${f}<v>${esc(c.v)}</v></c>` : `<c ${at} t="s"><v>${str(c.v)}</v></c>`;
      return `<c ${at}>${f}<v>${c.v}</v></c>`;
    }).join('');
    return cells ? `<row r="${ri + 1}"${r.some((c) => c?.title) ? ' ht="24" customHeight="1"' : ''}>${cells}</row>` : '';
  }).join('');
  let prio = 1;
  const cond = (s.cond ?? []).map((c) => {
    const first = c.ref.split(':')[0];
    const rule = c.kind === 'negative' ? `<cfRule type="cellIs" dxfId="0" priority="${prio++}" operator="lessThan"><formula>0</formula></cfRule>`
      : c.kind === 'over100' ? `<cfRule type="cellIs" dxfId="0" priority="${prio++}" operator="greaterThan"><formula>1</formula></cfRule>`
        : c.kind === 'text' ? `<cfRule type="containsText" dxfId="0" priority="${prio++}" operator="containsText" text="${esc(c.text!)}"><formula>NOT(ISERROR(SEARCH("${esc(c.text!)}",${first})))</formula></cfRule>`
          : `<cfRule type="dataBar" priority="${prio++}"><dataBar><cfvo type="num" val="0"/><cfvo type="num" val="1"/><color rgb="FF4F8CFF"/></dataBar></cfRule>`;
    return `<conditionalFormatting sqref="${c.ref}">${rule}</conditionalFormatting>`;
  }).join('');
  const pane = s.freezeRow ? `<pane ySplit="${s.freezeRow}" topLeftCell="A${s.freezeRow + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>` : '';
  return `${X}<worksheet xmlns="${NS}" xmlns:r="${REL}"><sheetViews><sheetView showGridLines="0" workbookViewId="0">${pane}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>`
    + `<cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows}</sheetData>`
    + (s.filter ? `<autoFilter ref="${s.filter}"/>` : '') + cond + '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape"/>'
    + (s.charts?.length ? '<drawing r:id="rId1"/>' : '') + '</worksheet>';
}

function chartXml(c: Chart): string {
  const fill = (hex: string) => `<a:solidFill><a:srgbClr val="${hex.replace('#', '')}"/></a:solidFill>`;
  const strRef = (r: Ref) => `<c:strRef><c:f>${esc(r.formula)}</c:f><c:strCache><c:ptCount val="${r.values.length}"/>${r.values.map((v, i) => `<c:pt idx="${i}"><c:v>${esc(String(v))}</c:v></c:pt>`).join('')}</c:strCache></c:strRef>`;
  const numRef = (r: Ref) => `<c:numRef><c:f>${esc(r.formula)}</c:f><c:numCache><c:formatCode>${MONEY}</c:formatCode><c:ptCount val="${r.values.length}"/>${r.values.map((v, i) => `<c:pt idx="${i}"><c:v>${v}</c:v></c:pt>`).join('')}</c:numCache></c:numRef>`;
  const ser = c.series.map((s, i) => `<c:ser><c:idx val="${i}"/><c:order val="${i}"/><c:tx><c:v>${esc(s.name)}</c:v></c:tx><c:spPr>${c.type === 'line' ? `<a:ln w="28575" cap="rnd">${fill(s.color)}<a:round/></a:ln>` : c.type === 'bar' ? fill(s.color) : ''}</c:spPr>`
    + (c.type === 'bar' ? '<c:invertIfNegative val="0"/>' : c.type === 'line' ? '<c:marker><c:symbol val="none"/></c:marker>' : (c.colors ?? []).map((k, j) => `<c:dPt><c:idx val="${j}"/><c:bubble3D val="0"/><c:spPr>${fill(k)}</c:spPr></c:dPt>`).join(''))
    + `<c:cat>${strRef(c.cats)}</c:cat><c:val>${numRef(s.ref)}</c:val>${c.type === 'line' ? '<c:smooth val="0"/>' : ''}</c:ser>`).join('');
  const axes = '<c:catAx><c:axId val="111"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="b"/><c:numFmt formatCode="General" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="low"/><c:crossAx val="222"/><c:crosses val="autoZero"/></c:catAx>'
    + '<c:valAx><c:axId val="222"/><c:scaling><c:orientation val="minMax"/></c:scaling><c:delete val="0"/><c:axPos val="l"/><c:majorGridlines><c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E4E4E7"/></a:solidFill></a:ln></c:spPr></c:majorGridlines><c:numFmt formatCode="#,##0" sourceLinked="0"/><c:majorTickMark val="none"/><c:minorTickMark val="none"/><c:tickLblPos val="nextTo"/><c:crossAx val="111"/><c:crosses val="autoZero"/></c:valAx>';
  const body = c.type === 'doughnut' ? `<c:doughnutChart><c:varyColors val="1"/>${ser}<c:firstSliceAng val="0"/><c:holeSize val="65"/></c:doughnutChart>`
    : c.type === 'bar' ? `<c:barChart><c:barDir val="col"/><c:grouping val="clustered"/><c:varyColors val="0"/>${ser}<c:gapWidth val="80"/><c:axId val="111"/><c:axId val="222"/></c:barChart>${axes}`
      : `<c:lineChart><c:grouping val="standard"/><c:varyColors val="0"/>${ser}<c:marker val="1"/><c:axId val="111"/><c:axId val="222"/></c:lineChart>${axes}`;
  return `${X}<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="${REL}"><c:roundedCorners val="0"/><c:chart><c:title><c:tx><c:rich><a:bodyPr/><a:p><a:pPr><a:defRPr sz="1200" b="1"/></a:pPr><a:r><a:rPr lang="pt-BR" sz="1200" b="1"/><a:t>${esc(c.title)}</a:t></a:r></a:p></c:rich></c:tx><c:overlay val="0"/></c:title><c:autoTitleDeleted val="0"/><c:plotArea><c:layout/>${body}</c:plotArea><c:legend><c:legendPos val="${c.type === 'doughnut' ? 'r' : 'b'}"/><c:overlay val="0"/></c:legend><c:plotVisOnly val="1"/><c:dispBlanksAs val="gap"/></c:chart></c:chartSpace>`;
}
function drawingXml(charts: Chart[]): string {
  const EMU = 9525;
  return `${X}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${charts.map((c, i) => `<xdr:oneCellAnchor><xdr:from><xdr:col>${c.anchor.col}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${c.anchor.row}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${c.anchor.w * EMU}" cy="${c.anchor.h * EMU}"/><xdr:graphicFrame macro=""><xdr:nvGraphicFramePr><xdr:cNvPr id="${i + 2}" name="Gráfico ${i + 1}" descr="${esc(c.title)}"/><xdr:cNvGraphicFramePr/></xdr:nvGraphicFramePr><xdr:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/></xdr:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart"><c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="${REL}" r:id="rId${i + 1}"/></a:graphicData></a:graphic></xdr:graphicFrame><xdr:clientData/></xdr:oneCellAnchor>`).join('')}</xdr:wsDr>`;
}

export function buildXlsx(sheets: Sheet[], createdAt: Date): Uint8Array {
  const styles = new Styles(), strings = new Map<string, number>();
  const files: Zippable = {};
  const put = (p: string, s: string) => { files[p] = strToU8(s); };
  const types: string[] = [];
  let chartN = 0, drawN = 0;
  sheets.forEach((s, i) => {
    put(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s, styles, strings));
    types.push(`<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`);
    if (!s.charts?.length) return;
    const d = ++drawN;
    put(`xl/worksheets/_rels/sheet${i + 1}.xml.rels`, `${X}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing${d}.xml"/></Relationships>`);
    put(`xl/drawings/drawing${d}.xml`, drawingXml(s.charts));
    types.push(`<Override PartName="/xl/drawings/drawing${d}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`);
    const rels = s.charts.map((c, k) => {
      const n = ++chartN;
      put(`xl/charts/chart${n}.xml`, chartXml(c));
      types.push(`<Override PartName="/xl/charts/chart${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.chart+xml"/>`);
      return `<Relationship Id="rId${k + 1}" Type="${REL}/chart" Target="../charts/chart${n}.xml"/>`;
    });
    put(`xl/drawings/_rels/drawing${d}.xml.rels`, `${X}<Relationships xmlns="${PKG}">${rels.join('')}</Relationships>`);
  });
  const n = sheets.length;
  const names = sheets.map((s, i) => (s.filter ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${esc(s.name)}'!${s.filter.replace(/([A-Z]+)(\d+)/g, '$$$1$$$2')}</definedName>` : '')).join('');
  put('xl/workbook.xml', `${X}<workbook xmlns="${NS}" xmlns:r="${REL}"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${names ? `<definedNames>${names}</definedNames>` : ''}<calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  put('xl/_rels/workbook.xml.rels', `${X}<Relationships xmlns="${PKG}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${n + 1}" Type="${REL}/styles" Target="styles.xml"/><Relationship Id="rId${n + 2}" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>`);
  put('xl/styles.xml', styles.xml());
  put('xl/sharedStrings.xml', `${X}<sst xmlns="${NS}" uniqueCount="${strings.size}">${[...strings.keys()].map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`);
  put('docProps/core.xml', `${X}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Aura</dc:title><dc:creator>Aura</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${createdAt.toISOString()}</dcterms:created></cp:coreProperties>`);
  put('_rels/.rels', `${X}<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`);
  put('[Content_Types].xml', `${X}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>${types.join('')}</Types>`);
  // [Content_Types].xml precisa ser a primeira entrada para alguns leitores.
  const { '[Content_Types].xml': ct, ...rest } = files;
  return zipSync({ '[Content_Types].xml': ct, ...rest }, { level: 6 });
}
