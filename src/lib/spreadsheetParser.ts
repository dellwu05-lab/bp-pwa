import { unzipSync, strFromU8 } from 'fflate';
import { BpRecord, BpTag } from './types';
import { inferTimeTagsFromDate } from './bpClassification';

export interface ParsedReading {
  sys: number;
  dia: number;
  pulse: number | null;
}

export interface ParsedTableRow {
  rowId: string;
  sheetName: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
  readings: ParsedReading[];
  note?: string;
  tags?: BpTag[];
}

export interface ParsedTableResult {
  fileName: string;
  sheets: Array<{ name: string; rowCount: number }>;
  rows: ParsedTableRow[];
  rawPreviewText?: string;
  warnings: string[];
}

export interface PreviewImportRecord {
  id: string;
  sheetName: string;
  selected: boolean;
  isDuplicate: boolean;
  sys: string;
  dia: string;
  pulse: string;
  datetime: string; // YYYY-MM-DDTHH:mm
  tags: BpTag[];
  note: string;
  readingCount: number;
}

interface RawCell {
  raw: string;
  numFmtId: number;
  formatCode: string;
  type: 's' | 'n' | 'b' | 'str';
}

/* =========================================================
   極簡 XML 工具（無 DOMParser 依賴，瀏覽器與 Node 皆可執行）
   ========================================================= */
function decodeXmlEntities(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

function getAttr(tag: string, name: string): string | undefined {
  const m = new RegExp(`(?:\\s|^)${name}="([^"]*)"`, 'i').exec(tag);
  return m ? decodeXmlEntities(m[1]) : undefined;
}

function colLettersToIndex(letters: string): number {
  let n = 0;
  for (let i = 0; i < letters.length; i++) {
    n = n * 26 + (letters.charCodeAt(i) - 64);
  }
  return n - 1;
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

/* =========================================================
   Excel 序號日期 / 時間與文字日期時間解析
   ========================================================= */
function isExcelDateFormat(numFmtId: number, formatCode: string): boolean {
  if (numFmtId >= 14 && numFmtId <= 22) return true;
  if (numFmtId >= 45 && numFmtId <= 47) return true;
  const cleaned = formatCode.replace(/"[^"]*"/g, '').replace(/\[[^\]]*\]/g, '').toLowerCase();
  if (!cleaned) return false;
  return /(?:y{2,4}|m{1,4}|d{1,4}|h{1,2}|s{1,2})/.test(cleaned) && !/#|0\.0/.test(cleaned);
}

function excelSerialToDateParts(serial: number): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  // Excel epoch: 1899-12-30 UTC (accounts for Lotus 1-2-3 1900 leap year bug)
  const wholeDays = Math.floor(serial);
  const fracDay = serial - wholeDays;
  const totalMinutes = Math.round(fracDay * 24 * 60);
  const extraDays = Math.floor(totalMinutes / 1440);
  const remMinutes = totalMinutes % 1440;
  const hour = Math.floor(remMinutes / 60);
  const minute = remMinutes % 60;

  const baseMs = Date.UTC(1899, 11, 30) + (wholeDays + extraDays) * 86400000;
  const d = new Date(baseMs);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour,
    minute,
  };
}

function formatCellValue(cell: RawCell): string {
  if (cell.type !== 'n') return cell.raw.trim();
  const num = Number(cell.raw);
  if (!Number.isFinite(num)) return cell.raw.trim();

  if (isExcelDateFormat(cell.numFmtId, cell.formatCode)) {
    // 純時間（0 <= num < 1）
    if (num >= 0 && num < 1) {
      const totalMinutes = Math.round(num * 24 * 60) % 1440;
      return `${pad2(Math.floor(totalMinutes / 60))}:${pad2(totalMinutes % 60)}`;
    }
    if (num >= 20000 && num <= 80000) {
      const p = excelSerialToDateParts(num);
      const hasTime = Math.abs(num - Math.floor(num)) > 0.0001;
      const dateStr = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
      return hasTime ? `${dateStr} ${pad2(p.hour)}:${pad2(p.minute)}` : dateStr;
    }
  }
  return cell.raw.trim();
}

function parseDateValue(
  raw: string,
  defaultYear: number
): { date: string; time?: string } | null {
  const s = raw.trim();
  if (!s) return null;

  // 若為未標記日期格式的純 Excel 序號（20000~80000，對應 1954~2119）
  if (/^\d{5}(?:\.\d+)?$/.test(s)) {
    const num = Number(s);
    if (num >= 25000 && num <= 75000) {
      const p = excelSerialToDateParts(num);
      const hasTime = Math.abs(num - Math.floor(num)) > 0.0001;
      return {
        date: `${p.year}-${pad2(p.month)}-${pad2(p.day)}`,
        time: hasTime ? `${pad2(p.hour)}:${pad2(p.minute)}` : undefined,
      };
    }
  }

  // ISO / YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD (可帶時間)
  const fullMatch = s.match(
    /(\d{4})[\/\-\.年](\d{1,2})[\/\-\.月](\d{1,2})日?(?:[\sT]+(\d{1,2}):(\d{2})(?::\d{2})?)?/
  );
  if (fullMatch) {
    const y = Number(fullMatch[1]);
    const m = Number(fullMatch[2]);
    const d = Number(fullMatch[3]);
    if (y >= 1990 && y <= 2100 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const time =
        fullMatch[4] !== undefined
          ? `${pad2(Number(fullMatch[4]))}:${pad2(Number(fullMatch[5]))}`
          : undefined;
      return { date: `${y}-${pad2(m)}-${pad2(d)}`, time };
    }
  }

  // 民國年 (e.g. 115/06/23 or 115年6月23日)
  const rocMatch = s.match(
    /^(\d{2,3})[\/\-\.年](\d{1,2})[\/\-\.月](\d{1,2})日?(?:[\sT]+(\d{1,2}):(\d{2}))?/
  );
  if (rocMatch) {
    const rocY = Number(rocMatch[1]);
    const m = Number(rocMatch[2]);
    const d = Number(rocMatch[3]);
    if (rocY >= 80 && rocY <= 200 && m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const time =
        rocMatch[4] !== undefined
          ? `${pad2(Number(rocMatch[4]))}:${pad2(Number(rocMatch[5]))}`
          : undefined;
      return { date: `${rocY + 1911}-${pad2(m)}-${pad2(d)}`, time };
    }
  }

  // 無年份 M/D 或 M月D日
  const mdMatch = s.match(
    /^(\d{1,2})[\/\-\.月](\d{1,2})日?(?:[\s]+(\d{1,2}):(\d{2}))?$/
  );
  if (mdMatch) {
    const m = Number(mdMatch[1]);
    const d = Number(mdMatch[2]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      const time =
        mdMatch[3] !== undefined
          ? `${pad2(Number(mdMatch[3]))}:${pad2(Number(mdMatch[4]))}`
          : undefined;
      return { date: `${defaultYear}-${pad2(m)}-${pad2(d)}`, time };
    }
  }

  return null;
}

function parseTimeValue(raw: string): {
  time?: string;
  period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
} {
  const s = raw.trim();
  if (!s) return {};

  // 純小數 Excel 時間（0 <= n < 1）
  if (/^0?\.\d+$/.test(s)) {
    const n = Number(s);
    if (n >= 0 && n < 1) {
      const totalMinutes = Math.round(n * 24 * 60) % 1440;
      return { time: `${pad2(Math.floor(totalMinutes / 60))}:${pad2(totalMinutes % 60)}` };
    }
  }

  // 上午/下午/AM/PM 搭配 HH:mm
  const isPm = /下午|晚上|晚間|pm/i.test(s);
  const isAm = /上午|早上|清晨|am/i.test(s);
  const hm = s.match(/(\d{1,2})\s*[:：點時]\s*(\d{1,2})/);
  if (hm) {
    let h = Number(hm[1]);
    const m = Number(hm[2]);
    if (isPm && h < 12) h += 12;
    if (isAm && h === 12) h = 0;
    if (h >= 0 && h <= 23 && m >= 0 && m <= 59) {
      return { time: `${pad2(h)}:${pad2(m)}` };
    }
  }

  // 文字時段（無精確分鐘）
  if (/睡前/.test(s)) return { time: '22:00', period: 'bedtime' };
  if (/早|晨|上午/.test(s)) return { time: '07:30', period: 'early_morning' };
  if (/中|午|下午/.test(s)) return { time: '12:30', period: 'noon' };
  if (/晚|夜/.test(s)) return { time: '20:30', period: 'evening' };

  return {};
}

function parseIntInRange(raw: string | undefined, min: number, max: number): number | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  // 排除統計平均小數（例如 124.2580645...）
  if (Math.abs(n - Math.round(n)) > 0.01) return null;
  const rounded = Math.round(n);
  return rounded >= min && rounded <= max ? rounded : null;
}

function parseCombinedBp(raw: string | undefined): { sys: number; dia: number } | null {
  if (!raw) return null;
  const m = raw.trim().match(/^(\d{2,3})\s*[\/／\-]\s*(\d{2,3})$/);
  if (!m) return null;
  const sys = Number(m[1]);
  const dia = Number(m[2]);
  if (sys >= 50 && sys <= 280 && dia >= 30 && dia <= 180 && sys > dia) {
    return { sys, dia };
  }
  return null;
}

const SUMMARY_KEYWORDS = /^(max|min|mean|avg|average|delta|sd|std|stdev|sum|total|count|最大|最小|平均|均值|標準差|差值|合計|總計|統計)/i;

function isSummaryRow(row: string[]): boolean {
  for (let i = 0; i < Math.min(row.length, 4); i++) {
    const v = (row[i] || '').trim();
    if (v && SUMMARY_KEYWORDS.test(v)) return true;
  }
  return false;
}

/* =========================================================
   .xlsx 解壓與工作表擷取
   ========================================================= */
function extractXlsxSheets(buffer: ArrayBuffer): Array<{ name: string; grid: string[][] }> {
  const files = unzipSync(new Uint8Array(buffer));
  const readText = (path: string): string | null => {
    const normalized = path.replace(/^\/+/, '');
    const entry = files[normalized];
    return entry ? strFromU8(entry) : null;
  };

  // 1. sharedStrings.xml
  const sharedStrings: string[] = [];
  const sstXml = readText('xl/sharedStrings.xml');
  if (sstXml) {
    const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
    let m: RegExpExecArray | null;
    while ((m = siRegex.exec(sstXml)) !== null) {
      const inner = m[1];
      let text = '';
      const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
      let tm: RegExpExecArray | null;
      while ((tm = tRegex.exec(inner)) !== null) {
        text += decodeXmlEntities(tm[1]);
      }
      sharedStrings.push(text);
    }
  }

  // 2. styles.xml（讀取 numFmtId 與自訂 formatCode）
  const numFmts = new Map<number, string>();
  const cellXfs: number[] = [];
  const stylesXml = readText('xl/styles.xml');
  if (stylesXml) {
    const nfRegex = /<numFmt\b([^>]*)\/?>/g;
    let m: RegExpExecArray | null;
    while ((m = nfRegex.exec(stylesXml)) !== null) {
      const idStr = getAttr(m[1], 'numFmtId');
      const code = getAttr(m[1], 'formatCode');
      if (idStr && code) numFmts.set(Number(idStr), code);
    }

    const xfsMatch = /<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(stylesXml);
    if (xfsMatch) {
      const xfRegex = /<xf\b([^>]*)\/?>/g;
      let xm: RegExpExecArray | null;
      while ((xm = xfRegex.exec(xfsMatch[1])) !== null) {
        const nfId = Number(getAttr(xm[1], 'numFmtId') || '0');
        cellXfs.push(nfId);
      }
    }
  }

  // 3. workbook.xml & rels
  const wbXml = readText('xl/workbook.xml');
  const relsXml = readText('xl/_rels/workbook.xml.rels');
  if (!wbXml || !relsXml) {
    throw new Error('無效的 .xlsx 檔案結構，請確認檔案未損毀且未加密');
  }

  const relMap = new Map<string, string>();
  const relRegex = /<Relationship\b([^>]*)\/?>/g;
  let rm: RegExpExecArray | null;
  while ((rm = relRegex.exec(relsXml)) !== null) {
    const id = getAttr(rm[1], 'Id');
    const target = getAttr(rm[1], 'Target');
    if (id && target) relMap.set(id, target);
  }

  const sheetDefs: Array<{ name: string; target: string }> = [];
  const sheetRegex = /<sheet\b([^>]*)\/?>/g;
  let sm: RegExpExecArray | null;
  while ((sm = sheetRegex.exec(wbXml)) !== null) {
    const name = getAttr(sm[1], 'name') || `Sheet${sheetDefs.length + 1}`;
    const rid = getAttr(sm[1], 'r:id') || getAttr(sm[1], 'id');
    const target = rid ? relMap.get(rid) : undefined;
    if (target) {
      const fullPath = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^xl\//, '')}`;
      sheetDefs.push({ name, target: fullPath });
    }
  }

  // 4. 逐一解析每個 worksheet
  const result: Array<{ name: string; grid: string[][] }> = [];
  for (const sdef of sheetDefs) {
    const wsXml = readText(sdef.target);
    if (!wsXml) continue;

    const grid: string[][] = [];
    const rowRegex = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
    let rowMatch: RegExpExecArray | null;
    while ((rowMatch = rowRegex.exec(wsXml)) !== null) {
      const rowInner = rowMatch[2];
      const rowArr: string[] = [];
      let hasNonEmpty = false;

      const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g;
      let cellMatch: RegExpExecArray | null;
      while ((cellMatch = cellRegex.exec(rowInner)) !== null) {
        const attrs = cellMatch[1];
        const body = cellMatch[2] || '';
        const ref = getAttr(attrs, 'r');
        if (!ref) continue;
        const colMatch = /^([A-Z]+)/.exec(ref);
        if (!colMatch) continue;
        const colIdx = colLettersToIndex(colMatch[1]);
        if (colIdx > 40) continue; // 忽略過遠空白欄

        const tAttr = getAttr(attrs, 't');
        const sIdx = Number(getAttr(attrs, 's') || '0');
        const numFmtId = cellXfs[sIdx] ?? 0;
        const formatCode = numFmts.get(numFmtId) ?? '';

        let formatted = '';
        if (tAttr === 'inlineStr') {
          const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
          let tm: RegExpExecArray | null;
          while ((tm = tRegex.exec(body)) !== null) {
            formatted += decodeXmlEntities(tm[1]);
          }
          formatted = formatted.trim();
        } else {
          const vMatch = /<v>([\s\S]*?)<\/v>/.exec(body);
          if (vMatch) {
            const vRaw = decodeXmlEntities(vMatch[1]);
            if (tAttr === 's') {
              formatted = (sharedStrings[Number(vRaw)] ?? '').trim();
            } else if (tAttr === 'str' || tAttr === 'e') {
              formatted = vRaw.trim();
            } else if (tAttr === 'b') {
              formatted = vRaw === '1' ? 'TRUE' : 'FALSE';
            } else {
              formatted = formatCellValue({
                raw: vRaw,
                numFmtId,
                formatCode,
                type: 'n',
              });
            }
          }
        }

        if (formatted) {
          hasNonEmpty = true;
          while (rowArr.length <= colIdx) rowArr.push('');
          rowArr[colIdx] = formatted;
        }
      }

      if (hasNonEmpty) {
        grid.push(rowArr);
      }
    }

    result.push({ name: sdef.name, grid });
  }

  return result;
}

/* =========================================================
   CSV / TSV 解析（支援 UTF-8 BOM 與 Big5）
   ========================================================= */
function decodeTextBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  // 檢查 UTF-8 BOM
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) {
    return new TextDecoder('utf-8').decode(bytes.subarray(3));
  }
  const utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  // 若有大量替換字元 \uFFFD，嘗試以 Big5 解碼（舊版繁體中文 Excel 匯出 CSV）
  const replacementCount = (utf8.match(/\uFFFD/g) || []).length;
  if (replacementCount > 2) {
    try {
      return new TextDecoder('big5').decode(bytes);
    } catch {
      return utf8;
    }
  }
  return utf8;
}

function parseDelimitedText(text: string): string[][] {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const firstNonEmpty = lines.find((l) => l.trim().length > 0) || '';
  const tabCount = (firstNonEmpty.match(/\t/g) || []).length;
  const commaCount = (firstNonEmpty.match(/,/g) || []).length;
  const delimiter = tabCount > commaCount ? '\t' : ',';

  const rows: string[][] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          current += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        cells.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current.trim());
    if (cells.some((c) => c.length > 0)) {
      rows.push(cells);
    }
  }
  return rows;
}

/* =========================================================
   智慧表頭偵測與資料列抽取（支援 3 種常見血壓表格版型）
   ========================================================= */
interface ReadingGroup {
  sysCol: number;
  diaCol: number;
  pulseCol?: number;
  combinedBpCol?: number;
  period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
  defaultTime?: string;
}

interface DetectedSchema {
  headerEndRow: number;
  dateCol: number;
  timeCol?: number;
  noteCol?: number;
  tagsCol?: number;
  groups: ReadingGroup[];
}

const isDateHeader = (h: string) => /日期|量測日期|測量日期|日期時間|date|datetime/i.test(h);
const isTimeHeader = (h: string) => /^(時間|量測時間|測量時間|時段|time)$/i.test(h) || (/時間|時段|time/i.test(h) && !/日期|date/i.test(h));
const isSysHeader = (h: string) => /收縮壓|高壓|最高血壓|sys|systolic|sbp/i.test(h);
const isDiaHeader = (h: string) => /舒張壓|低壓|最低血壓|dia|diastolic|dbp/i.test(h);
const isPulseHeader = (h: string) => /心跳|心率|脈搏|脈博|pulse|hr|bpm/i.test(h);
const isCombinedBpHeader = (h: string) => /^(血壓|血壓值|bp|blood\s*pressure)$/i.test(h);
const isNoteHeader = (h: string) => /備註|備注|說明|note|remark|memo/i.test(h);
const isTagsHeader = (h: string) => /標籤|標簽|情境|tag/i.test(h);

function detectPeriodFromText(text: string): {
  period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
  defaultTime?: string;
} {
  if (/睡前/.test(text)) return { period: 'bedtime', defaultTime: '22:00' };
  if (/早|晨|上午|am/i.test(text)) return { period: 'early_morning', defaultTime: '07:30' };
  if (/中|午|下午/.test(text)) return { period: 'noon', defaultTime: '12:30' };
  if (/晚|夜|pm/i.test(text)) return { period: 'evening', defaultTime: '20:30' };
  return {};
}

function detectSchema(grid: string[][]): DetectedSchema | null {
  const scanLimit = Math.min(grid.length, 12);

  for (let r = 0; r < scanLimit; r++) {
    const row = grid[r];
    const nextRow = grid[r + 1] || [];
    const maxCols = Math.max(row.length, nextRow.length);

    // 嘗試單列或雙層（r + r+1）表頭
    for (const twoRow of [true, false]) {
      if (twoRow && r + 1 >= grid.length) continue;

      // 雙層表頭時，上列合併儲存格文字向右繼承（直到下一個非空上列標題）
      const inheritedTop: string[] = [];
      let lastTop = '';
      for (let c = 0; c < maxCols; c++) {
        const topVal = (row[c] || '').trim();
        if (topVal) lastTop = topVal;
        inheritedTop[c] = topVal || (twoRow && (nextRow[c] || '').trim() ? lastTop : '');
      }

      const combinedHeaders: string[] = [];
      const subHeaders: string[] = [];
      for (let c = 0; c < maxCols; c++) {
        const top = (row[c] || '').trim();
        const sub = twoRow ? (nextRow[c] || '').trim() : '';
        subHeaders[c] = twoRow ? sub || top : top;
        combinedHeaders[c] = twoRow ? `${inheritedTop[c]} ${sub}`.trim() : top;
      }

      let dateCol = -1;
      let timeCol: number | undefined;
      let noteCol: number | undefined;
      let tagsCol: number | undefined;

      for (let c = 0; c < maxCols; c++) {
        const h = subHeaders[c];
        const full = combinedHeaders[c];
        if (dateCol === -1 && (isDateHeader(h) || isDateHeader(full))) {
          dateCol = c;
          continue;
        }
        if (timeCol === undefined && (isTimeHeader(h) || isTimeHeader(full))) {
          timeCol = c;
          continue;
        }
        if (noteCol === undefined && (isNoteHeader(h) || isNoteHeader(full))) {
          noteCol = c;
        }
        if (tagsCol === undefined && (isTagsHeader(h) || isTagsHeader(full))) {
          tagsCol = c;
        }
      }

      // 掃描所有 (SYS, DIA, optional PULSE) 讀數群組
      const groups: ReadingGroup[] = [];
      let c = 0;
      while (c < maxCols) {
        const h = subHeaders[c];
        const full = combinedHeaders[c];

        if (isSysHeader(h) || isSysHeader(full)) {
          // 往右尋找配對的 DIA 與可選的 PULSE
          let diaCol = -1;
          let pulseCol: number | undefined;
          if (c + 1 < maxCols && (isDiaHeader(subHeaders[c + 1]) || isDiaHeader(combinedHeaders[c + 1]))) {
            diaCol = c + 1;
            if (
              c + 2 < maxCols &&
              (isPulseHeader(subHeaders[c + 2]) || isPulseHeader(combinedHeaders[c + 2]))
            ) {
              pulseCol = c + 2;
            }
          }
          if (diaCol !== -1) {
            const pInfo = detectPeriodFromText(twoRow ? inheritedTop[c] : full);
            groups.push({
              sysCol: c,
              diaCol,
              pulseCol,
              ...pInfo,
            });
            c = pulseCol !== undefined ? pulseCol + 1 : diaCol + 1;
            continue;
          }
        }

        if (isCombinedBpHeader(h) || isCombinedBpHeader(full)) {
          let pulseCol: number | undefined;
          if (
            c + 1 < maxCols &&
            (isPulseHeader(subHeaders[c + 1]) || isPulseHeader(combinedHeaders[c + 1]))
          ) {
            pulseCol = c + 1;
          }
          const pInfo = detectPeriodFromText(twoRow ? inheritedTop[c] : full);
          groups.push({
            sysCol: -1,
            diaCol: -1,
            combinedBpCol: c,
            pulseCol,
            ...pInfo,
          });
          c = pulseCol !== undefined ? pulseCol + 1 : c + 1;
          continue;
        }

        c++;
      }

      if (groups.length > 0 && (dateCol !== -1 || timeCol !== undefined)) {
        // 若雙層模式但 nextRow 其實已經是數據列（包含合法日期或血壓數字），就退回單列模式
        if (twoRow) {
          const nextLooksLikeData =
            (dateCol !== -1 && parseDateValue(nextRow[dateCol] || '', 2026) !== null) ||
            groups.some((g) => g.sysCol >= 0 && parseIntInRange(nextRow[g.sysCol], 50, 280) !== null);
          if (nextLooksLikeData) continue;
        }
        return {
          headerEndRow: twoRow ? r + 1 : r,
          dateCol: dateCol !== -1 ? dateCol : 0,
          timeCol,
          noteCol,
          tagsCol,
          groups,
        };
      }
    }
  }

  return null;
}

const TAG_LABEL_TO_KEY: Record<string, BpTag> = {
  早上: 'early_morning',
  中午: 'noon',
  晚上: 'evening',
  晨間: 'morning',
  睡前: 'bedtime',
  服藥前: 'before_med',
  服藥後: 'after_med',
  靜坐休息: 'resting',
  運動後: 'after_exercise',
};

function parseTagsCell(raw: string | undefined): BpTag[] {
  if (!raw) return [];
  const parts = raw.split(/[\/、,，;；\s]+/).map((s) => s.trim()).filter(Boolean);
  const found: BpTag[] = [];
  for (const p of parts) {
    const key = TAG_LABEL_TO_KEY[p];
    if (key && !found.includes(key)) found.push(key);
  }
  return found;
}

function parseSheetGrid(
  sheetName: string,
  grid: string[][],
  defaultYear: number
): ParsedTableRow[] {
  const schema = detectSchema(grid);
  if (!schema) return [];

  const rows: ParsedTableRow[] = [];
  let lastValidDate = '';

  // 若表分組為時段分欄（例如「早」欄與「晚」欄並排），每一組產生獨立 ParsedTableRow
  const isPeriodSplitGroups =
    schema.groups.length > 1 && schema.groups.some((g) => g.period !== undefined);

  for (let r = schema.headerEndRow + 1; r < grid.length; r++) {
    const line = grid[r];
    if (!line || line.length === 0) continue;
    if (isSummaryRow(line)) continue;

    const rawDate = line[schema.dateCol] || '';
    const parsedDate = parseDateValue(rawDate, defaultYear);
    if (parsedDate) {
      lastValidDate = parsedDate.date;
    }

    // 日期欄為空且無可延續日期 → 跳過（例如底部統計列或孤立文字）
    const dateStr = parsedDate?.date || (rawDate.trim() === '' ? '' : '');
    const effectiveDate = dateStr || (schema.timeCol !== undefined && (line[schema.timeCol] || '').trim() ? lastValidDate : '');
    if (!effectiveDate) continue;

    const rawTime = schema.timeCol !== undefined ? line[schema.timeCol] || '' : '';
    const timeInfo = parseTimeValue(rawTime);
    const baseTime = timeInfo.time || parsedDate?.time || '08:00';
    const note = schema.noteCol !== undefined ? (line[schema.noteCol] || '').trim() : '';
    const explicitTags = schema.tagsCol !== undefined ? parseTagsCell(line[schema.tagsCol]) : [];

    if (isPeriodSplitGroups) {
      schema.groups.forEach((g, gi) => {
        const bp =
          g.combinedBpCol !== undefined
            ? parseCombinedBp(line[g.combinedBpCol])
            : (() => {
                const sys = parseIntInRange(line[g.sysCol], 50, 280);
                const dia = parseIntInRange(line[g.diaCol], 30, 180);
                return sys !== null && dia !== null ? { sys, dia } : null;
              })();
        if (!bp) return;
        const pulse = g.pulseCol !== undefined ? parseIntInRange(line[g.pulseCol], 30, 220) : null;
        rows.push({
          rowId: `${sheetName}-r${r}-g${gi}`,
          sheetName,
          date: effectiveDate,
          time: g.defaultTime || baseTime,
          period: g.period,
          readings: [{ sys: bp.sys, dia: bp.dia, pulse }],
          note: note || undefined,
          tags: explicitTags.length > 0 ? explicitTags : undefined,
        });
      });
    } else {
      const readings: ParsedReading[] = [];
      for (const g of schema.groups) {
        const bp =
          g.combinedBpCol !== undefined
            ? parseCombinedBp(line[g.combinedBpCol])
            : (() => {
                const sys = parseIntInRange(line[g.sysCol], 50, 280);
                const dia = parseIntInRange(line[g.diaCol], 30, 180);
                return sys !== null && dia !== null ? { sys, dia } : null;
              })();
        if (!bp) continue;
        const pulse = g.pulseCol !== undefined ? parseIntInRange(line[g.pulseCol], 30, 220) : null;
        readings.push({ sys: bp.sys, dia: bp.dia, pulse });
      }
      if (readings.length === 0) continue;

      rows.push({
        rowId: `${sheetName}-r${r}`,
        sheetName,
        date: effectiveDate,
        time: baseTime,
        period: timeInfo.period,
        readings,
        note: note || undefined,
        tags: explicitTags.length > 0 ? explicitTags : undefined,
      });
    }
  }

  return rows;
}

function buildRawPreviewText(sheets: Array<{ name: string; grid: string[][] }>): string {
  const chunks: string[] = [];
  for (const s of sheets.slice(0, 4)) {
    chunks.push(`=== 工作表: ${s.name} ===`);
    for (const row of s.grid.slice(0, 50)) {
      chunks.push(row.slice(0, 14).join('\t'));
    }
  }
  return chunks.join('\n').slice(0, 14000);
}

/* =========================================================
   對外主函式：解析 .xlsx / .csv / .tsv 緩衝區
   ========================================================= */
export function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  fileName: string,
  defaultYear = new Date().getFullYear()
): ParsedTableResult {
  const lower = fileName.toLowerCase();
  const warnings: string[] = [];
  let rawSheets: Array<{ name: string; grid: string[][] }> = [];

  if (lower.endsWith('.xlsx')) {
    rawSheets = extractXlsxSheets(buffer);
  } else if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
    const text = decodeTextBuffer(buffer);
    const grid = parseDelimitedText(text);
    rawSheets = [{ name: fileName.replace(/\.[^.]+$/, ''), grid }];
  } else if (lower.endsWith('.xls')) {
    throw new Error('舊版 .xls（Excel 97-2003）格式不支援直接解析，請先在 Excel 另存為 .xlsx 或 .csv，或直接截圖改用「AI 拍攝紀錄表」匯入。');
  } else {
    throw new Error('不支援的檔案格式，請選擇 .xlsx、.csv 或 .tsv 血壓紀錄表。');
  }

  const allRows: ParsedTableRow[] = [];
  const sheetSummary: Array<{ name: string; rowCount: number }> = [];

  for (const s of rawSheets) {
    const parsedRows = parseSheetGrid(s.name, s.grid, defaultYear);
    if (parsedRows.length > 0) {
      sheetSummary.push({ name: s.name, rowCount: parsedRows.length });
      allRows.push(...parsedRows);
    }
  }

  if (allRows.length === 0) {
    warnings.push('未能自動辨識此檔案的表頭欄位，您可點擊下方「改用 Gemini AI 智慧解析」自動擷取紀錄。');
  }

  return {
    fileName,
    sheets: sheetSummary,
    rows: allRows,
    rawPreviewText: allRows.length === 0 ? buildRawPreviewText(rawSheets) : undefined,
    warnings,
  };
}

/* =========================================================
   展開 / 合併多次讀數 + 自動時間標籤 + 重複資料偵測
   ========================================================= */
function addMinutesToDatetime(dateStr: string, timeStr: string, addMinutes: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '08:00').split(':').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1, hh || 8, (mm || 0) + addMinutes);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}T${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

function isDuplicateRecord(
  datetimeLocal: string,
  sys: number,
  dia: number,
  existingRecords: BpRecord[]
): boolean {
  const targetMs = new Date(datetimeLocal).getTime();
  if (!Number.isFinite(targetMs)) return false;
  return existingRecords.some((rec) => {
    const recMs = new Date(rec.timestamp).getTime();
    return (
      Math.abs(recMs - targetMs) <= 90 * 1000 &&
      rec.sys === sys &&
      rec.dia === dia
    );
  });
}

function deriveTagsForRow(row: ParsedTableRow, datetimeLocal: string): BpTag[] {
  const dt = new Date(datetimeLocal);
  const autoTags = Number.isNaN(dt.getTime()) ? [] : inferTimeTagsFromDate(dt);
  const merged = new Set<BpTag>(autoTags);

  if (row.period === 'early_morning') {
    merged.add('early_morning');
    merged.add('morning');
  } else if (row.period === 'noon') {
    merged.add('noon');
  } else if (row.period === 'evening') {
    merged.add('evening');
  } else if (row.period === 'bedtime') {
    merged.add('evening');
    merged.add('bedtime');
  }

  if (row.tags) {
    row.tags.forEach((t) => merged.add(t));
  }
  return Array.from(merged);
}

export function buildPreviewRecords(
  rows: ParsedTableRow[],
  mode: 'average' | 'expand',
  existingRecords: BpRecord[]
): PreviewImportRecord[] {
  const output: PreviewImportRecord[] = [];

  for (const row of rows) {
    if (row.readings.length === 0) continue;

    if (mode === 'average' || row.readings.length === 1) {
      const n = row.readings.length;
      const avgSys = Math.round(row.readings.reduce((s, r) => s + r.sys, 0) / n);
      const avgDia = Math.round(row.readings.reduce((s, r) => s + r.dia, 0) / n);
      const pulses = row.readings.map((r) => r.pulse).filter((p): p is number => p !== null);
      const avgPulse =
        pulses.length > 0
          ? Math.round(pulses.reduce((s, p) => s + p, 0) / pulses.length)
          : 72;

      const datetimeLocal = addMinutesToDatetime(row.date, row.time, 0);
      const detailText =
        n > 1
          ? `表單 ${n} 次平均（${row.readings.map((r) => `${r.sys}/${r.dia}`).join(' · ')}）`
          : '';
      const combinedNote = [row.note, detailText].filter(Boolean).join('｜');
      const dup = isDuplicateRecord(datetimeLocal, avgSys, avgDia, existingRecords);

      output.push({
        id: `${row.rowId}-avg`,
        sheetName: row.sheetName,
        selected: !dup,
        isDuplicate: dup,
        sys: String(avgSys),
        dia: String(avgDia),
        pulse: String(avgPulse),
        datetime: datetimeLocal,
        tags: deriveTagsForRow(row, datetimeLocal),
        note: combinedNote,
        readingCount: n,
      });
    } else {
      row.readings.forEach((rd, idx) => {
        const datetimeLocal = addMinutesToDatetime(row.date, row.time, idx);
        const pulse = rd.pulse ?? 72;
        const nthNote = `第 ${idx + 1} 次量測`;
        const combinedNote = [row.note, nthNote].filter(Boolean).join('｜');
        const dup = isDuplicateRecord(datetimeLocal, rd.sys, rd.dia, existingRecords);

        output.push({
          id: `${row.rowId}-i${idx}`,
          sheetName: row.sheetName,
          selected: !dup,
          isDuplicate: dup,
          sys: String(rd.sys),
          dia: String(rd.dia),
          pulse: String(pulse),
          datetime: datetimeLocal,
          tags: deriveTagsForRow(row, datetimeLocal),
          note: combinedNote,
          readingCount: 1,
        });
      });
    }
  }

  return output;
}
