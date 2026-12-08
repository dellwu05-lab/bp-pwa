import type { BpLevel, BpRecord, BpTag, BpThresholds, PulseLevel } from './types';

export const AHA_THRESHOLDS: BpThresholds = {
  presetName: 'aha',
  sysLowMax: 90,
  sysNormalMax: 120,
  sysElevatedMax: 130,
  diaLowMax: 60,
  diaNormalMax: 80,
  diaElevatedMax: 85,
  pulseGoodMax: 70,
  pulseNormalMax: 85,
  pulseHighMax: 100,
};

export const WHO_THRESHOLDS: BpThresholds = {
  presetName: 'who',
  sysLowMax: 90,
  sysNormalMax: 130,
  sysElevatedMax: 140,
  diaLowMax: 60,
  diaNormalMax: 85,
  diaElevatedMax: 90,
  pulseGoodMax: 70,
  pulseNormalMax: 85,
  pulseHighMax: 100,
};

export const TAG_META: Record<BpTag, { label: string; color: string; bg: string }> = {
  early_morning: { label: '早上', color: '#C27813', bg: '#FFF5DC' },
  noon: { label: '中午', color: '#C9621C', bg: '#FFEFE2' },
  evening: { label: '晚上', color: '#5154A3', bg: '#ECEEFF' },
  morning: { label: '晨間', color: '#B5741A', bg: '#FDF4E3' },
  bedtime: { label: '睡前', color: '#4B5E9A', bg: '#EDF0FA' },
  before_med: { label: '服藥前', color: '#3B7A6E', bg: '#E8F1EF' },
  after_med: { label: '服藥後', color: '#2E7D4F', bg: '#E9F5EE' },
  resting: { label: '靜坐休息', color: '#5A6B78', bg: '#EFF2F5' },
  after_exercise: { label: '運動後', color: '#C05639', bg: '#FCEEE9' },
};

export const BP_LEVEL_META: Record<
  BpLevel,
  {
    label: string;
    barColor: string;
    textColor: string;
    softBg: string;
    dotColor: string;
  }
> = {
  low: {
    label: '低',
    barColor: '#C86A2B',
    textColor: '#C86A2B',
    softBg: '#F5EBE5',
    dotColor: '#C86A2B',
  },
  normal: {
    label: '正常',
    barColor: '#4E7F2F',
    textColor: '#4E7F2F',
    softBg: '#EBF1EC',
    dotColor: '#4E7F2F',
  },
  elevated: {
    label: '升高',
    barColor: '#8F6A08',
    textColor: '#8F6A08',
    softBg: '#F5F0E2',
    dotColor: '#8F6A08',
  },
  high: {
    label: '高',
    barColor: '#B8383B',
    textColor: '#B8383B',
    softBg: '#F7E9EB',
    dotColor: '#B8383B',
  },
};

export const PULSE_LEVEL_META: Record<
  PulseLevel,
  {
    label: string;
    barColor: string;
    textColor: string;
    softBg: string;
    dotColor: string;
  }
> = {
  normal: {
    label: '正常',
    barColor: '#81BDBB',
    textColor: '#6EA8A6',
    softBg: '#EDF3F4',
    dotColor: '#81BDBB',
  },
  good: {
    label: '良好',
    barColor: '#4E7F2F',
    textColor: '#4E7F2F',
    softBg: '#ECF1EC',
    dotColor: '#4E7F2F',
  },
  high: {
    label: '高',
    barColor: '#D28B56',
    textColor: '#C97B40',
    softBg: '#F6EEEA',
    dotColor: '#D28B56',
  },
  very_high: {
    label: '非常高',
    barColor: '#B23A3E',
    textColor: '#B23A3E',
    softBg: '#F7EAEC',
    dotColor: '#B23A3E',
  },
};

export function classifySys(sys: number, thresholds: BpThresholds): BpLevel {
  if (sys < thresholds.sysLowMax) return 'low';
  if (sys < thresholds.sysNormalMax) return 'normal';
  if (sys < thresholds.sysElevatedMax) return 'elevated';
  return 'high';
}

export function classifyDia(dia: number, thresholds: BpThresholds): BpLevel {
  if (dia < thresholds.diaLowMax) return 'low';
  if (dia < thresholds.diaNormalMax) return 'normal';
  if (dia < thresholds.diaElevatedMax) return 'elevated';
  return 'high';
}

export function classifyBpOverall(sys: number, dia: number, thresholds: BpThresholds): BpLevel {
  const s = classifySys(sys, thresholds);
  const d = classifyDia(dia, thresholds);
  const rank: Record<BpLevel, number> = { normal: 0, low: 1, elevated: 2, high: 3 };
  return rank[s] >= rank[d] ? s : d;
}

export function classifyPulse(pulse: number, thresholds: BpThresholds): PulseLevel {
  if (pulse <= thresholds.pulseGoodMax) return 'good';
  if (pulse <= thresholds.pulseNormalMax) return 'normal';
  if (pulse <= thresholds.pulseHighMax) return 'high';
  return 'very_high';
}

export function formatWeekdayZh(iso: string): string {
  const days = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];
  const d = new Date(iso);
  return days[d.getDay()] ?? '';
}

export function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTimeZh(iso: string): string {
  const d = new Date(iso);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function formatDateHeadingZh(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'][dt.getDay()];
  return `${y}年${m}月${d}日 ${weekday}`;
}

export function computePercentages<T extends string>(
  items: T[],
  keys: T[]
): Record<T, number> {
  const counts = {} as Record<T, number>;
  keys.forEach((k) => {
    counts[k] = 0;
  });
  items.forEach((item) => {
    counts[item] = (counts[item] || 0) + 1;
  });
  const total = items.length;
  const result = {} as Record<T, number>;
  if (total === 0) {
    keys.forEach((k) => {
      result[k] = 0;
    });
    return result;
  }

  // 最大餘數法（Largest Remainder Method），確保百分比加總恆為 100%
  const raw = keys.map((k) => {
    const exact = (counts[k] / total) * 100;
    const floored = Math.floor(exact);
    return { key: k, floored, remainder: exact - floored };
  });
  let remaining = 100 - raw.reduce((s, r) => s + r.floored, 0);
  raw
    .slice()
    .sort((a, b) => b.remainder - a.remainder)
    .forEach((entry) => {
      if (remaining > 0) {
        entry.floored += 1;
        remaining -= 1;
      }
    });
  raw.forEach((entry) => {
    result[entry.key] = entry.floored;
  });
  return result;
}

export type ChartRange = '7d' | '30d';

export interface ChartPoint {
  label: string;
  sys: number;
  dia: number;
  pulse: number;
  timestamp: string;
}

/**
 * 依所選區間（近 7 天 / 近 30 天）彙整首頁折線與長條圖資料（皆採每日平均，與早晚對比及 722 口徑一致）
 */
export function buildHomeSeries(
  records: BpRecord[],
  range: ChartRange = '7d'
): ChartPoint[] {
  const sorted = [...records].sort(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
  );

  const days = range === '7d' ? 7 : 30;
  const now = Date.now();
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  const withinWindow = sorted.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  const source = withinWindow.length > 0 ? withinWindow : sorted;

  const byDay = new Map<string, BpRecord[]>();
  for (const r of source) {
    const key = formatDateKey(new Date(r.timestamp));
    const list = byDay.get(key) || [];
    list.push(r);
    byDay.set(key, list);
  }

  const entries = Array.from(byDay.entries());
  const sliced = withinWindow.length > 0 ? entries : entries.slice(-days);

  return sliced.map(([dateKey, list]) => {
    const [, m, d] = dateKey.split('-').map(Number);
    const avgSys = Math.round(list.reduce((s, r) => s + r.sys, 0) / list.length);
    const avgDia = Math.round(list.reduce((s, r) => s + r.dia, 0) / list.length);
    const avgPulse = Math.round(list.reduce((s, r) => s + r.pulse, 0) / list.length);
    const lastTs = list[list.length - 1].timestamp;
    return {
      label: range === '7d' ? formatWeekdayZh(lastTs) : `${m}/${d}`,
      sys: avgSys,
      dia: avgDia,
      pulse: avgPulse,
      timestamp: lastTs,
    };
  });
}

export function inferTimeTagsFromDate(date: Date): BpTag[] {
  const h = date.getHours();
  const m = date.getMinutes();
  const totalMin = h * 60 + m;

  // 05:00 - 10:59：早上 + 晨間（自動對應 722 晨間量測）
  if (totalMin >= 5 * 60 && totalMin < 11 * 60) {
    return ['early_morning', 'morning'];
  }
  // 11:00 - 16:59：中午
  if (totalMin >= 11 * 60 && totalMin < 17 * 60) {
    return ['noon'];
  }
  // 17:00 - 21:29：晚上
  if (totalMin >= 17 * 60 && totalMin < 21 * 60 + 30) {
    return ['evening'];
  }
  // 21:30 - 04:59：晚上 + 睡前（自動對應 722 睡前量測）
  return ['evening', 'bedtime'];
}

export function isMorningRecord(r: BpRecord): boolean {
  if (r.tags.includes('morning') || r.tags.includes('early_morning')) return true;
  if (r.tags.includes('bedtime') || r.tags.includes('evening') || r.tags.includes('noon')) {
    return false;
  }
  const h = new Date(r.timestamp).getHours();
  return h >= 4 && h < 12;
}

export function isBedtimeRecord(r: BpRecord): boolean {
  if (r.tags.includes('bedtime') || r.tags.includes('evening')) return true;
  if (r.tags.includes('morning') || r.tags.includes('early_morning') || r.tags.includes('noon')) {
    return false;
  }
  const h = new Date(r.timestamp).getHours();
  return h >= 19 || h < 4;
}

export interface PeriodSummary {
  count: number;
  avgSys: number | null;
  avgDia: number | null;
  avgPulse: number | null;
  level: BpLevel | null;
}

export interface MorningBedtimeComparison {
  morning: PeriodSummary;
  bedtime: PeriodSummary;
  sysDiff: number | null; // morning - bedtime
}

export function computeMorningBedtimeComparison(
  records: BpRecord[],
  range: ChartRange,
  thresholds: BpThresholds
): MorningBedtimeComparison {
  const days = range === '7d' ? 7 : 30;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const inWindow = records.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  const pool = inWindow.length > 0 ? inWindow : records;

  const summarize = (list: BpRecord[]): PeriodSummary => {
    if (list.length === 0) {
      return { count: 0, avgSys: null, avgDia: null, avgPulse: null, level: null };
    }
    const avgSys = Math.round(list.reduce((s, r) => s + r.sys, 0) / list.length);
    const avgDia = Math.round(list.reduce((s, r) => s + r.dia, 0) / list.length);
    const avgPulse = Math.round(list.reduce((s, r) => s + r.pulse, 0) / list.length);
    return {
      count: list.length,
      avgSys,
      avgDia,
      avgPulse,
      level: classifyBpOverall(avgSys, avgDia, thresholds),
    };
  };

  const morning = summarize(pool.filter(isMorningRecord));
  const bedtime = summarize(pool.filter(isBedtimeRecord));
  const sysDiff =
    morning.avgSys !== null && bedtime.avgSys !== null
      ? morning.avgSys - bedtime.avgSys
      : null;

  return { morning, bedtime, sysDiff };
}

export interface Day722Status {
  dateKey: string;
  weekday: string;
  dayNum: number;
  morningCount: number;
  bedtimeCount: number;
  bothDone: boolean;
  isToday: boolean;
}

export interface Progress722 {
  days: Day722Status[];
  completedDays: number;      // 晨間與睡前皆至少量測 1 次的天數
  strictCompletedDays: number; // 晨間與睡前皆達 2 次（完整 722）的天數
  totalReadings7d: number;
  avgSys7d: number | null;
  avgDia7d: number | null;
}

export function compute722Progress(records: BpRecord[]): Progress722 {
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

  const byDay = new Map<string, BpRecord[]>();
  for (const r of records) {
    const key = formatDateKey(new Date(r.timestamp));
    const list = byDay.get(key) || [];
    list.push(r);
    byDay.set(key, list);
  }

  const days: Day722Status[] = [];
  const weekRecords: BpRecord[] = [];

  for (let offset = -6; offset <= 0; offset++) {
    const dt = new Date(todayStart);
    dt.setDate(todayStart.getDate() + offset);
    const key = formatDateKey(dt);
    const list = byDay.get(key) || [];
    weekRecords.push(...list);

    const morningCount = list.filter(isMorningRecord).length;
    const bedtimeCount = list.filter(isBedtimeRecord).length;

    days.push({
      dateKey: key,
      weekday: weekdays[dt.getDay()],
      dayNum: dt.getDate(),
      morningCount,
      bedtimeCount,
      bothDone: morningCount >= 1 && bedtimeCount >= 1,
      isToday: offset === 0,
    });
  }

  const completedDays = days.filter((d) => d.bothDone).length;
  const strictCompletedDays = days.filter(
    (d) => d.morningCount >= 2 && d.bedtimeCount >= 2
  ).length;

  const avgSys7d =
    weekRecords.length > 0
      ? Math.round(weekRecords.reduce((s, r) => s + r.sys, 0) / weekRecords.length)
      : null;
  const avgDia7d =
    weekRecords.length > 0
      ? Math.round(weekRecords.reduce((s, r) => s + r.dia, 0) / weekRecords.length)
      : null;

  return {
    days,
    completedDays,
    strictCompletedDays,
    totalReadings7d: weekRecords.length,
    avgSys7d,
    avgDia7d,
  };
}

export interface DaySummary {
  dateKey: string;
  avgSys: number;
  avgDia: number;
  avgPulse: number;
  sysLevel: BpLevel;
  diaLevel: BpLevel;
  overallLevel: BpLevel;
  records: BpRecord[];
}

export function buildMonthDaySummaries(
  records: BpRecord[],
  year: number,
  monthZeroBased: number,
  thresholds: BpThresholds
): Map<string, DaySummary> {
  const grouped = new Map<string, BpRecord[]>();
  for (const r of records) {
    const dt = new Date(r.timestamp);
    if (dt.getFullYear() === year && dt.getMonth() === monthZeroBased) {
      const key = formatDateKey(dt);
      const list = grouped.get(key) || [];
      list.push(r);
      grouped.set(key, list);
    }
  }

  const summaries = new Map<string, DaySummary>();
  grouped.forEach((list, dateKey) => {
    const avgSys = Math.round(list.reduce((s, r) => s + r.sys, 0) / list.length);
    const avgDia = Math.round(list.reduce((s, r) => s + r.dia, 0) / list.length);
    const avgPulse = Math.round(list.reduce((s, r) => s + r.pulse, 0) / list.length);
    summaries.set(dateKey, {
      dateKey,
      avgSys,
      avgDia,
      avgPulse,
      sysLevel: classifySys(avgSys, thresholds),
      diaLevel: classifyDia(avgDia, thresholds),
      overallLevel: classifyBpOverall(avgSys, avgDia, thresholds),
      records: list.sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      ),
    });
  });

  return summaries;
}

export interface MedicationComparison {
  beforeMed: PeriodSummary;
  afterMed: PeriodSummary;
  sysDelta: number | null; // afterMed - beforeMed (負值代表下降)
}

export function computeMedicationComparison(
  records: BpRecord[],
  range: ChartRange,
  thresholds: BpThresholds
): MedicationComparison {
  const days = range === '7d' ? 7 : 30;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  const inWindow = records.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
  const pool = inWindow.length > 0 ? inWindow : records;

  const summarize = (list: BpRecord[]): PeriodSummary => {
    if (list.length === 0) {
      return { count: 0, avgSys: null, avgDia: null, avgPulse: null, level: null };
    }
    const avgSys = Math.round(list.reduce((s, r) => s + r.sys, 0) / list.length);
    const avgDia = Math.round(list.reduce((s, r) => s + r.dia, 0) / list.length);
    const avgPulse = Math.round(list.reduce((s, r) => s + r.pulse, 0) / list.length);
    return {
      count: list.length,
      avgSys,
      avgDia,
      avgPulse,
      level: classifyBpOverall(avgSys, avgDia, thresholds),
    };
  };

  const beforeMed = summarize(pool.filter((r) => r.tags.includes('before_med')));
  const afterMed = summarize(pool.filter((r) => r.tags.includes('after_med')));
  const sysDelta =
    beforeMed.avgSys !== null && afterMed.avgSys !== null
      ? afterMed.avgSys - beforeMed.avgSys
      : null;

  return { beforeMed, afterMed, sysDelta };
}

export function computePulsePressure(sys: number, dia: number): number {
  return Math.max(0, Math.round(sys - dia));
}

export function computeMeanArterialPressure(sys: number, dia: number): number {
  return Math.round(dia + (sys - dia) / 3);
}

export function isHypertensiveCrisis(sys: number, dia: number): boolean {
  return sys >= 180 || dia >= 120;
}
