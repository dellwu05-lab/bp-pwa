import { AHA_THRESHOLDS, TAG_META } from './bpClassification.ts';
import type { AppSettings, BpRecord } from './types';

const RECORDS_KEY = 'bp_pwa_records_v1';
const SETTINGS_KEY = 'bp_pwa_settings_v1';
const OWNER_KEY = 'bp_pwa_owner_v1';
const PENDING_UPSERTS_KEY = 'bp_pwa_pending_upserts_v1';
const PENDING_DELETES_KEY = 'bp_pwa_pending_deletes_v1';

export const DEFAULT_PROFILES = [
  { id: 'default', name: '本人', color: '#3B7A6E' },
];

export const DEFAULT_SETTINGS: AppSettings = {
  thresholds: AHA_THRESHOLDS,
  showSampleWhenEmpty: true,
  skin: 'classic',
  largeText: false,
  profiles: DEFAULT_PROFILES,
  activeProfileId: 'default',
};

/**
 * 與參考截圖 IMG_6251 & IMG_6252 完全對應的 7 筆範例數據
 * 收縮壓: 120, 118, 125, 122, 130, 115, 128 (平均 123)
 * 舒張壓: 80, 82, 78, 81, 85, 75, 79 (平均 80)
 * 心率:   84, 81, 75, 66, 77, 72, 62 (平均 74.1)
 */
export function getSampleRecords(): BpRecord[] {
  const now = new Date();
  const todayBase = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 8, 15, 0);

  // 較早兩週的範例紀錄（供「近 30 天」切換預覽）
  const olderRaw: Array<{
    offsetDays: number;
    hour: number;
    sys: number;
    dia: number;
    pulse: number;
    tags: BpRecord['tags'];
  }> = [
    { offsetDays: -20, hour: 8, sys: 126, dia: 82, pulse: 74, tags: ['morning'] },
    { offsetDays: -18, hour: 22, sys: 121, dia: 78, pulse: 70, tags: ['bedtime'] },
    { offsetDays: -16, hour: 8, sys: 129, dia: 84, pulse: 76, tags: ['morning', 'before_med'] },
    { offsetDays: -14, hour: 22, sys: 119, dia: 77, pulse: 68, tags: ['bedtime'] },
    { offsetDays: -12, hour: 8, sys: 124, dia: 81, pulse: 73, tags: ['morning'] },
    { offsetDays: -10, hour: 21, sys: 117, dia: 76, pulse: 69, tags: ['bedtime', 'after_med'] },
    { offsetDays: -8, hour: 8, sys: 127, dia: 83, pulse: 75, tags: ['morning'] },
  ];

  // 最近 7 筆完全對齊參考截圖 IMG_6251 & IMG_6252 數值，並涵蓋晨間與睡前
  const recentRaw: Array<{
    offsetDays: number;
    hour: number;
    sys: number;
    dia: number;
    pulse: number;
    tags: BpRecord['tags'];
  }> = [
    { offsetDays: -6, hour: 8, sys: 120, dia: 80, pulse: 84, tags: ['morning', 'before_med'] },
    { offsetDays: -5, hour: 8, sys: 118, dia: 82, pulse: 81, tags: ['morning'] },
    { offsetDays: -4, hour: 22, sys: 125, dia: 78, pulse: 75, tags: ['bedtime'] },
    { offsetDays: -3, hour: 8, sys: 122, dia: 81, pulse: 66, tags: ['morning', 'after_med'] },
    { offsetDays: -2, hour: 22, sys: 130, dia: 85, pulse: 77, tags: ['bedtime'] },
    { offsetDays: -1, hour: 8, sys: 115, dia: 75, pulse: 72, tags: ['morning', 'resting'] },
    { offsetDays: 0, hour: 8, sys: 128, dia: 79, pulse: 62, tags: ['morning', 'before_med'] },
  ];

  return [...olderRaw, ...recentRaw].map((item, idx) => {
    const dt = new Date(todayBase);
    dt.setDate(todayBase.getDate() + item.offsetDays);
    dt.setHours(item.hour, 15, 0, 0);
    return {
      id: `sample-${idx + 1}`,
      sys: item.sys,
      dia: item.dia,
      pulse: item.pulse,
      timestamp: dt.toISOString(),
      tags: item.tags,
      note: '範例示範紀錄',
      source: 'manual',
    };
  });
}

export function loadRecords(): BpRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveRecords(records: BpRecord[]): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(RECORDS_KEY, JSON.stringify(records));
}

export function loadSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      thresholds: {
        ...DEFAULT_SETTINGS.thresholds,
        ...(parsed?.thresholds || {}),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadStorageOwner(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(OWNER_KEY);
  } catch {
    return null;
  }
}

export function saveStorageOwner(userId: string | null): void {
  if (typeof window === 'undefined') return;
  if (userId) {
    window.localStorage.setItem(OWNER_KEY, userId);
  } else {
    window.localStorage.removeItem(OWNER_KEY);
  }
}

function readIdList(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeIdList(key: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  if (ids.length === 0) {
    window.localStorage.removeItem(key);
  } else {
    window.localStorage.setItem(key, JSON.stringify(ids));
  }
}

export function loadPendingSyncQueue(): { upserts: string[]; deletes: string[] } {
  return {
    upserts: readIdList(PENDING_UPSERTS_KEY),
    deletes: readIdList(PENDING_DELETES_KEY),
  };
}

export function enqueuePendingUpserts(ids: string[]): void {
  if (ids.length === 0) return;
  const set = new Set(readIdList(PENDING_UPSERTS_KEY));
  const delSet = new Set(readIdList(PENDING_DELETES_KEY));
  for (const id of ids) {
    set.add(id);
    delSet.delete(id);
  }
  writeIdList(PENDING_UPSERTS_KEY, Array.from(set));
  writeIdList(PENDING_DELETES_KEY, Array.from(delSet));
}

export function dequeuePendingUpserts(ids: string[]): void {
  if (ids.length === 0) return;
  const removeSet = new Set(ids);
  const next = readIdList(PENDING_UPSERTS_KEY).filter((id) => !removeSet.has(id));
  writeIdList(PENDING_UPSERTS_KEY, next);
}

export function enqueuePendingDelete(id: string): void {
  const upSet = new Set(readIdList(PENDING_UPSERTS_KEY));
  upSet.delete(id);
  writeIdList(PENDING_UPSERTS_KEY, Array.from(upSet));

  const delSet = new Set(readIdList(PENDING_DELETES_KEY));
  delSet.add(id);
  writeIdList(PENDING_DELETES_KEY, Array.from(delSet));
}

export function dequeuePendingDeletes(ids: string[]): void {
  if (ids.length === 0) return;
  const removeSet = new Set(ids);
  const next = readIdList(PENDING_DELETES_KEY).filter((id) => !removeSet.has(id));
  writeIdList(PENDING_DELETES_KEY, next);
}

export function clearLocalUserData(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(RECORDS_KEY);
  window.localStorage.removeItem(OWNER_KEY);
  window.localStorage.removeItem(PENDING_UPSERTS_KEY);
  window.localStorage.removeItem(PENDING_DELETES_KEY);
}

/**
 * 驗證並清理從 JSON 備份檔還原的血壓紀錄陣列
 */
export function sanitizeImportedRecords(raw: unknown): BpRecord[] {
  if (!Array.isArray(raw)) return [];
  const validTags = new Set(Object.keys(TAG_META));
  const out: BpRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const sys = typeof r.sys === 'number' && Number.isFinite(r.sys) ? Math.round(r.sys) : NaN;
    const dia = typeof r.dia === 'number' && Number.isFinite(r.dia) ? Math.round(r.dia) : NaN;
    const pulse =
      typeof r.pulse === 'number' && Number.isFinite(r.pulse) ? Math.round(r.pulse) : NaN;
    if (
      Number.isNaN(sys) ||
      Number.isNaN(dia) ||
      Number.isNaN(pulse) ||
      sys < 50 ||
      sys > 280 ||
      dia < 30 ||
      dia > 180 ||
      sys <= dia ||
      pulse < 30 ||
      pulse > 220
    ) {
      continue;
    }
    const ts = typeof r.timestamp === 'string' ? new Date(r.timestamp) : new Date(NaN);
    if (Number.isNaN(ts.getTime())) continue;
    const id =
      typeof r.id === 'string' && r.id.trim().length > 0
        ? r.id.trim().slice(0, 100)
        : `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const tags = Array.isArray(r.tags)
      ? (r.tags.filter((t): t is BpRecord['tags'][number] => typeof t === 'string' && validTags.has(t)))
      : [];
    const note =
      typeof r.note === 'string' && r.note.trim() ? r.note.trim().slice(0, 500) : undefined;
    const source: 'camera' | 'manual' = r.source === 'camera' ? 'camera' : 'manual';
    const profileId =
      typeof r.profileId === 'string' && r.profileId.trim().length > 0
        ? r.profileId.trim().slice(0, 40)
        : 'default';
    out.push({ id, sys, dia, pulse, timestamp: ts.toISOString(), tags, note, source, profileId });
  }
  return out;
}

function escapeCsvCell(value: string): string {
  // 防止 Excel 公式注入（CSV Injection）
  const neutralized = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function exportRecordsToCsv(records: BpRecord[]): void {
  const sorted = [...records].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  const header = ['測量日期', '測量時間', '收縮壓(mmHg)', '舒張壓(mmHg)', '心率(bpm)', '情境標籤', '備註', '來源'];
  const rows = sorted.map((r) => {
    const dt = new Date(r.timestamp);
    const dateStr = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
      dt.getDate()
    ).padStart(2, '0')}`;
    const timeStr = `${String(dt.getHours()).padStart(2, '0')}:${String(
      dt.getMinutes()
    ).padStart(2, '0')}`;
    const tagsStr = r.tags.map((t) => TAG_META[t]?.label || t).join(' / ');
    const sourceStr = r.source === 'camera' ? '拍照辨識' : '手動輸入';
    return [
      dateStr,
      timeStr,
      r.sys,
      r.dia,
      r.pulse,
      escapeCsvCell(tagsStr),
      escapeCsvCell(r.note || ''),
      sourceStr,
    ].join(',');
  });

  // 加入 UTF-8 BOM 以確保 Excel 開啟繁體中文不亂碼
  const csvContent = '\uFEFF' + [header.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `血壓紀錄_${today}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportBackupJson(records: BpRecord[], settings: AppSettings): void {
  const payload = {
    app: 'bp-pwa',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings,
    records,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `血壓備份_${today}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
