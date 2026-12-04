/**
 * 讀取照片的真實建立／拍攝時間：
 * 1. 優先解析 JPEG EXIF（DateTimeOriginal 0x9003 / CreateDate 0x9004 / DateTime 0x0132）
 * 2. 若照片無 EXIF（例如截圖或已去 EXIF 的檔案），自動退回使用 File.lastModified
 * 3. 若皆無法取得，使用當前時間
 */
export interface PhotoTimeResult {
  date: Date;
  source: 'exif' | 'file' | 'now';
}

function parseExifDateString(raw: string): Date | null {
  // 標準 EXIF 格式：YYYY:MM:DD HH:MM:SS
  const cleaned = raw.replace(/\0/g, '').trim();
  const match = cleaned.match(/^(\d{4})[:/-](\d{2})[:/-](\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = Number(match[6] || '0');
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const dt = new Date(year, month - 1, day, hour, minute, second);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function readAscii(view: DataView, start: number, length: number): string {
  let out = '';
  const end = Math.min(view.byteLength, start + length);
  for (let i = start; i < end; i++) {
    const code = view.getUint8(i);
    if (code === 0) break;
    out += String.fromCharCode(code);
  }
  return out;
}

function readExifDateFromTiff(view: DataView, tiffStart: number): Date | null {
  if (tiffStart + 8 > view.byteLength) return null;
  const endian = view.getUint16(tiffStart, false);
  const littleEndian = endian === 0x4949; // "II"
  if (!littleEndian && endian !== 0x4d4d) return null; // "MM"

  const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + firstIfdOffset;
  if (ifd0Start + 2 > view.byteLength) return null;

  let fallbackDate: Date | null = null;
  let exifIfdOffset: number | null = null;

  const scanIfd = (ifdStart: number, isExifSubIfd: boolean): Date | null => {
    if (ifdStart + 2 > view.byteLength) return null;
    const entryCount = view.getUint16(ifdStart, littleEndian);
    for (let i = 0; i < entryCount; i++) {
      const entryOffset = ifdStart + 2 + i * 12;
      if (entryOffset + 12 > view.byteLength) break;
      const tag = view.getUint16(entryOffset, littleEndian);
      const count = view.getUint32(entryOffset + 4, littleEndian);
      const valueOffset = view.getUint32(entryOffset + 8, littleEndian);

      if (!isExifSubIfd && tag === 0x8769) {
        // ExifIFD 指標
        exifIfdOffset = valueOffset;
      } else if (
        (isExifSubIfd && (tag === 0x9003 || tag === 0x9004)) ||
        (!isExifSubIfd && tag === 0x0132)
      ) {
        if (count >= 19 && tiffStart + valueOffset + 19 <= view.byteLength) {
          const str = readAscii(view, tiffStart + valueOffset, count);
          const parsed = parseExifDateString(str);
          if (parsed) {
            if (isExifSubIfd && tag === 0x9003) {
              return parsed; // 優先使用 DateTimeOriginal
            }
            if (!fallbackDate) fallbackDate = parsed;
          }
        }
      }
    }
    return null;
  };

  scanIfd(ifd0Start, false);
  if (exifIfdOffset !== null) {
    const exact = scanIfd(tiffStart + exifIfdOffset, true);
    if (exact) return exact;
  }
  return fallbackDate;
}

function extractJpegExifDate(buffer: ArrayBuffer): Date | null {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return null;
  }

  let offset = 2;
  while (offset + 4 < view.byteLength) {
    if (view.getUint8(offset) !== 0xff) break;
    const marker = view.getUint8(offset + 1);
    if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
    const segLen = view.getUint16(offset + 2, false);
    if (segLen < 2 || offset + 2 + segLen > view.byteLength) break;

    if (marker === 0xe1 && segLen >= 8) {
      // APP1: 檢查 "Exif\0\0"
      const header = readAscii(view, offset + 4, 6);
      if (header === 'Exif') {
        const dt = readExifDateFromTiff(view, offset + 10);
        if (dt) return dt;
      }
    }
    offset += 2 + segLen;
  }
  return null;
}

export async function extractPhotoTimestamp(file: File): Promise<PhotoTimeResult> {
  try {
    // 僅讀取前 256KB 即可取得絕大多數 JPEG EXIF 標頭
    const slice = file.slice(0, 262144);
    const buffer = await slice.arrayBuffer();
    const exifDate = extractJpegExifDate(buffer);
    if (exifDate) {
      return { date: exifDate, source: 'exif' };
    }
  } catch {
    // 解析失敗時退回使用檔案建立時間
  }

  if (file.lastModified && Number.isFinite(file.lastModified) && file.lastModified > 946684800000) {
    return { date: new Date(file.lastModified), source: 'file' };
  }

  return { date: new Date(), source: 'now' };
}
