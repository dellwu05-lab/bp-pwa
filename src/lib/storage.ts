import { AHA_THRESHOLDS, TAG_META } from './bpClassification';
import { AppSettings, BpRecord } from './types';

const RECORDS_KEY = 'bp_pwa_records_v1';
const SETTINGS_KEY = 'bp_pwa_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  thresholds: AHA_THRESHOLDS,
  showSampleWhenEmpty: true,
  skin: 'classic',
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
    const noteSafe = (r.note || '').replace(/"/g, '""');
    const sourceStr = r.source === 'camera' ? '拍照辨識' : '手動輸入';
    return [dateStr, timeStr, r.sys, r.dia, r.pulse, `"${tagsStr}"`, `"${noteSafe}"`, sourceStr].join(
      ','
    );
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
