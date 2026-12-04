import {
  BP_LEVEL_META,
  classifyBpOverall,
  formatDateKey,
} from './bpClassification';
import { getSkinMeta } from './skins';
import { CapturedImage } from './screenshotExport';
import { BpLevel, BpRecord, BpThresholds, SkinId } from './types';

export type LandscapeTrendPeriod = '1m' | '3m';

interface DailyPoint {
  dateKey: string;
  ts: number; // local midnight ms
  label: string; // MM/DD
  sys: number;
  dia: number;
  pulse: number;
  count: number;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function formatYmdSlash(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}/${m}/${day}`;
}

function formatMd(d: Date): string {
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

function parseDateKeyLocal(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * 依指定期間（1 個月 = 30 天 / 3 個月 = 90 天）篩選並按日彙整趨勢資料。
 * 若近 30/90 天無紀錄但歷史有紀錄（例如匯入過去 Excel），自動以最新一筆紀錄日期往回推算區間。
 */
function buildWindowData(records: BpRecord[], days: number): {
  filtered: BpRecord[];
  dailyPoints: DailyPoint[];
  startDate: Date;
  endDate: Date;
  anchoredToLatest: boolean;
} {
  const today = new Date();
  today.setHours(23, 59, 59, 999);

  const filterWithAnchor = (endAnchor: Date) => {
    const start = new Date(endAnchor);
    start.setHours(0, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));
    const startMs = start.getTime();
    const endMs = endAnchor.getTime();
    const list = records.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return Number.isFinite(t) && t >= startMs && t <= endMs;
    });
    return { list, start, end: endAnchor };
  };

  let anchoredToLatest = false;
  let { list, start, end } = filterWithAnchor(today);

  if (list.length === 0 && records.length > 0) {
    const latestTs = Math.max(
      ...records.map((r) => new Date(r.timestamp).getTime()).filter(Number.isFinite)
    );
    if (Number.isFinite(latestTs)) {
      const latestEnd = new Date(latestTs);
      latestEnd.setHours(23, 59, 59, 999);
      const res = filterWithAnchor(latestEnd);
      list = res.list;
      start = res.start;
      end = res.end;
      anchoredToLatest = true;
    }
  }

  const byDay = new Map<string, BpRecord[]>();
  for (const r of list) {
    const key = formatDateKey(new Date(r.timestamp));
    const arr = byDay.get(key) || [];
    arr.push(r);
    byDay.set(key, arr);
  }

  const dailyPoints: DailyPoint[] = Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([dateKey, arr]) => {
      const d = parseDateKeyLocal(dateKey);
      const n = arr.length;
      return {
        dateKey,
        ts: d.getTime(),
        label: formatMd(d),
        sys: Math.round(arr.reduce((s, r) => s + r.sys, 0) / n),
        dia: Math.round(arr.reduce((s, r) => s + r.dia, 0) / n),
        pulse: Math.round(arr.reduce((s, r) => s + r.pulse, 0) / n),
        count: n,
      };
    });

  return { filtered: list, dailyPoints, startDate: start, endDate: end, anchoredToLatest };
}

/**
 * 產出 16:9 手機橫放高解析 PNG 血壓趨勢報表（1920 × 1080）
 */
export async function generateLandscapeTrendReport(options: {
  records: BpRecord[];
  period: LandscapeTrendPeriod;
  thresholds: BpThresholds;
  skin: SkinId;
  isSample?: boolean;
}): Promise<CapturedImage> {
  const { records, period, thresholds, skin, isSample } = options;
  const days = period === '1m' ? 30 : 90;
  const periodTitle = period === '1m' ? '近 1 個月（30 天）' : '近 3 個月（90 天）';
  const periodFileTag = period === '1m' ? '1個月橫式' : '3個月橫式';

  const skinMeta = getSkinMeta(skin);
  const isDark = Boolean(skinMeta.isDark);
  const isOcean = skin === 'ocean';

  const { filtered, dailyPoints, startDate, endDate, anchoredToLatest } = buildWindowData(
    records,
    days
  );

  // 邏輯尺寸 960 x 540（16:9 手機橫放比例），以 2x Retina 繪製成 1920 x 1080 高清 PNG
  const W = 960;
  const H = 540;
  const SCALE = 2;

  const canvas = document.createElement('canvas');
  canvas.width = W * SCALE;
  canvas.height = H * SCALE;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('瀏覽器不支援 Canvas 2D 圖片輸出');
  }
  ctx.scale(SCALE, SCALE);

  const fontStack =
    '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", -apple-system, BlinkMacSystemFont, sans-serif';

  // 主題色彩配置
  const pageBg = skinMeta.exportBg;
  const cardBg = isDark
    ? 'rgba(18, 28, 48, 0.92)'
    : skin === 'jrpg'
    ? '#FBF4E4'
    : '#FFFFFF';
  const cardBorder = isDark
    ? 'rgba(145, 175, 220, 0.25)'
    : skin === 'jrpg'
    ? '#D1B378'
    : 'rgba(15, 23, 42, 0.08)';
  const textMain = isDark ? '#F1F5F9' : '#1E293B';
  const textMuted = isDark ? '#94A3B8' : '#64748B';
  const gridLine = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E5EAEF';
  const sysColor = isDark ? '#FF8A50' : '#F07A22';
  const diaColor = isDark ? '#3CE39B' : '#2EB85C';
  const pulseColor = isDark ? '#7DD3FC' : '#5B7CFA';
  const safeBandFill = isDark ? 'rgba(60, 227, 155, 0.10)' : 'rgba(59, 122, 110, 0.08)';

  // 1. 畫布底色
  ctx.fillStyle = pageBg;
  ctx.fillRect(0, 0, W, H);

  // 2. 頂部報表標題列
  const headerX = 20;
  const headerY = 16;
  const headerW = W - 40;
  const headerH = 56;

  drawRoundedRect(ctx, headerX, headerY, headerW, headerH, 16);
  ctx.fillStyle = skinMeta.exportHeaderBg;
  ctx.fill();

  ctx.fillStyle = skinMeta.exportHeaderText;
  ctx.font = `700 18px ${fontStack}`;
  ctx.textBaseline = 'middle';
  ctx.fillText(`血壓趨勢報表 · ${periodTitle}`, headerX + 18, headerY + 21);

  const spanText = `${formatYmdSlash(startDate)} – ${formatYmdSlash(endDate)} · 共 ${
    filtered.length
  } 筆量測（${dailyPoints.length} 天）${
    anchoredToLatest ? ' · 依最新紀錄回推' : ''
  }${isSample ? ' · 範例數據' : ''}`;
  ctx.globalAlpha = 0.9;
  ctx.font = `500 11.5px ${fontStack}`;
  ctx.fillText(spanText, headerX + 18, headerY + 42);
  ctx.globalAlpha = 1;

  // 右側：橫放版型標記與產出時間
  const nowStr = new Date().toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.textAlign = 'right';
  ctx.font = `700 11px ${fontStack}`;
  ctx.fillStyle = skinMeta.exportHeaderText;
  ctx.fillText('手機橫放趨勢版型 · 16:9', headerX + headerW - 18, headerY + 21);
  ctx.globalAlpha = 0.88;
  ctx.font = `500 11px ${fontStack}`;
  ctx.fillText(`產出時間 ${nowStr}`, headerX + headerW - 18, headerY + 41);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';

  // 計算統計指標
  const count = filtered.length;
  const avgSys = count ? Math.round(filtered.reduce((s, r) => s + r.sys, 0) / count) : 0;
  const avgDia = count ? Math.round(filtered.reduce((s, r) => s + r.dia, 0) / count) : 0;
  const avgPulse = count ? Math.round(filtered.reduce((s, r) => s + r.pulse, 0) / count) : 0;
  const maxSys = count ? Math.max(...filtered.map((r) => r.sys)) : 0;
  const minSys = count ? Math.min(...filtered.map((r) => r.sys)) : 0;
  const maxDia = count ? Math.max(...filtered.map((r) => r.dia)) : 0;
  const minDia = count ? Math.min(...filtered.map((r) => r.dia)) : 0;

  const levelCounts: Record<BpLevel, number> = { low: 0, normal: 0, elevated: 0, high: 0 };
  for (const r of filtered) {
    levelCounts[classifyBpOverall(r.sys, r.dia, thresholds)] += 1;
  }
  const normalPct = count ? Math.round((levelCounts.normal / count) * 100) : 0;
  const overallLevel = count ? classifyBpOverall(avgSys, avgDia, thresholds) : 'normal';
  const overallMeta = BP_LEVEL_META[overallLevel];

  // 3. KPI 摘要卡片列（4 欄）
  const kpiY = 82;
  const kpiH = 68;
  const kpiGap = 12;
  const kpiW = (W - 40 - kpiGap * 3) / 4;

  const kpiCards = [
    {
      label: '期間平均血壓',
      value: count ? `${avgSys} / ${avgDia}` : '-- / --',
      unit: 'mmHg',
      sub: count ? `整體評級：${overallMeta.label}` : '尚無量測資料',
      badge: count ? overallMeta.label : null,
      badgeBg: overallMeta.softBg,
      badgeColor: overallMeta.textColor,
      accent: skinMeta.previewAccent,
    },
    {
      label: '收縮壓（高壓）範圍',
      value: count ? `${minSys} – ${maxSys}` : '--',
      unit: 'mmHg',
      sub: count ? `平均 ${avgSys} · 正常 < ${thresholds.sysNormalMax}` : '尚無量測資料',
      badge: null,
      badgeBg: '',
      badgeColor: '',
      accent: sysColor,
    },
    {
      label: '舒張壓（低壓）範圍',
      value: count ? `${minDia} – ${maxDia}` : '--',
      unit: 'mmHg',
      sub: count ? `平均 ${avgDia} · 正常 < ${thresholds.diaNormalMax}` : '尚無量測資料',
      badge: null,
      badgeBg: '',
      badgeColor: '',
      accent: diaColor,
    },
    {
      label: '平均心率 & 達標率',
      value: count ? `${avgPulse} bpm` : '--',
      unit: '',
      sub: count ? `正常血壓佔比 ${normalPct}%（${levelCounts.normal}/${count} 筆）` : '尚無量測資料',
      badge: null,
      badgeBg: '',
      badgeColor: '',
      accent: pulseColor,
    },
  ];

  kpiCards.forEach((card, idx) => {
    const cx = 20 + idx * (kpiW + kpiGap);
    drawRoundedRect(ctx, cx, kpiY, kpiW, kpiH, 14);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = 1;
    ctx.stroke();

    // 左側細色條
    drawRoundedRect(ctx, cx + 10, kpiY + 13, 4, kpiH - 26, 2);
    ctx.fillStyle = card.accent;
    ctx.fill();

    ctx.fillStyle = textMuted;
    ctx.font = `600 11px ${fontStack}`;
    ctx.fillText(card.label, cx + 22, kpiY + 18);

    ctx.fillStyle = textMain;
    ctx.font = `800 20px ${fontStack}`;
    ctx.fillText(card.value, cx + 22, kpiY + 40);

    if (card.unit) {
      const valWidth = ctx.measureText(card.value).width;
      ctx.fillStyle = textMuted;
      ctx.font = `600 11px ${fontStack}`;
      ctx.fillText(card.unit, cx + 26 + valWidth, kpiY + 42);
    }

    if (card.badge) {
      ctx.font = `700 10.5px ${fontStack}`;
      const bw = ctx.measureText(card.badge).width + 14;
      const bx = cx + kpiW - bw - 10;
      const by = kpiY + 10;
      drawRoundedRect(ctx, bx, by, bw, 20, 10);
      ctx.fillStyle = card.badgeBg;
      ctx.fill();
      ctx.fillStyle = card.badgeColor;
      ctx.textAlign = 'center';
      ctx.fillText(card.badge, bx + bw / 2, by + 10.5);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = textMuted;
    ctx.font = `500 10.5px ${fontStack}`;
    ctx.fillText(card.sub, cx + 22, kpiY + 57);
  });

  // 4. 主體：全寬橫向雙折線趨勢圖
  const chartCardX = 20;
  const chartCardY = 160;
  const chartCardW = W - 40;
  const chartCardH = 304;

  drawRoundedRect(ctx, chartCardX, chartCardY, chartCardW, chartCardH, 16);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  // 圖表標題與圖例列
  ctx.fillStyle = textMain;
  ctx.font = `700 13.5px ${fontStack}`;
  ctx.fillText(
    `每日血壓趨勢變化（${period === '1m' ? '30 天時間軸' : '90 天時間軸'}）`,
    chartCardX + 18,
    chartCardY + 22
  );

  // 右側圖例
  const legends = [
    { label: '收縮壓 SYS', color: sysColor, dashed: false },
    { label: '舒張壓 DIA', color: diaColor, dashed: false },
    { label: '心率 PULSE', color: pulseColor, dashed: true },
    {
      label: `理想區間 <${thresholds.sysNormalMax}/${thresholds.diaNormalMax}`,
      color: isDark ? 'rgba(60, 227, 155, 0.5)' : 'rgba(59, 122, 110, 0.45)',
      box: true,
    },
  ];
  let lx = chartCardX + chartCardW - 18;
  ctx.font = `600 11px ${fontStack}`;
  for (let i = legends.length - 1; i >= 0; i--) {
    const leg = legends[i];
    const tw = ctx.measureText(leg.label).width;
    lx -= tw;
    ctx.fillStyle = textMuted;
    ctx.fillText(leg.label, lx, chartCardY + 22);
    lx -= 18;
    if (leg.box) {
      ctx.fillStyle = leg.color;
      ctx.fillRect(lx, chartCardY + 17, 12, 10);
    } else {
      ctx.save();
      ctx.strokeStyle = leg.color;
      ctx.lineWidth = leg.dashed ? 2 : 2.8;
      if (leg.dashed) ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(lx - 2, chartCardY + 22);
      ctx.lineTo(lx + 12, chartCardY + 22);
      ctx.stroke();
      ctx.restore();
    }
    lx -= 16;
  }

  // 繪圖區座標
  const plotLeft = chartCardX + 52;
  const plotRight = chartCardX + chartCardW - 24;
  const plotTop = chartCardY + 44;
  const plotBottom = chartCardY + chartCardH - 34;
  const plotW = plotRight - plotLeft;
  const plotH = plotBottom - plotTop;

  if (dailyPoints.length === 0) {
    ctx.fillStyle = textMuted;
    ctx.font = `600 15px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText('此期間尚無血壓量測紀錄', plotLeft + plotW / 2, plotTop + plotH / 2);
    ctx.textAlign = 'left';
  } else {
    const allVals = dailyPoints.flatMap((p) => [p.sys, p.dia, p.pulse]);
    const minVal = Math.min(...allVals, 60);
    const maxVal = Math.max(...allVals, 140);
    const yMin = Math.max(40, Math.floor((minVal - 10) / 20) * 20);
    const yMax = Math.min(240, Math.ceil((maxVal + 14) / 20) * 20);
    const yRange = yMax - yMin || 80;

    const getY = (val: number) => plotTop + plotH - ((val - yMin) / yRange) * plotH;

    // 時間軸 X 座標（依實際日期比例，避免日期跨度扭曲）
    const startTs = new Date(
      startDate.getFullYear(),
      startDate.getMonth(),
      startDate.getDate()
    ).getTime();
    const endTs = new Date(
      endDate.getFullYear(),
      endDate.getMonth(),
      endDate.getDate()
    ).getTime();
    const spanTs = Math.max(endTs - startTs, 86400000);
    const innerPadX = 16;
    const usableW = plotW - innerPadX * 2;
    const getX = (ts: number) =>
      dailyPoints.length === 1
        ? plotLeft + plotW / 2
        : plotLeft + innerPadX + Math.min(1, Math.max(0, (ts - startTs) / spanTs)) * usableW;

    // 理想安全區間底帶（diaLowMax ~ sysNormalMax）
    const bandTop = getY(Math.min(yMax, thresholds.sysNormalMax));
    const bandBot = getY(Math.max(yMin, thresholds.diaLowMax));
    if (bandBot > bandTop) {
      ctx.fillStyle = safeBandFill;
      ctx.fillRect(plotLeft, bandTop, plotW, bandBot - bandTop);
    }

    // 水平格線與 Y 軸刻度
    const yStep = yRange > 120 ? 30 : 20;
    ctx.font = `600 10.5px ${fontStack}`;
    ctx.textAlign = 'right';
    for (let v = yMin; v <= yMax; v += yStep) {
      const y = getY(v);
      ctx.strokeStyle = gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(plotLeft, y);
      ctx.lineTo(plotRight, y);
      ctx.stroke();

      ctx.fillStyle = textMuted;
      ctx.fillText(String(v), plotLeft - 8, y);
    }
    ctx.textAlign = 'left';

    // 警戒參考虛線（sysNormalMax / diaNormalMax）
    const drawRefLine = (val: number, color: string, label: string) => {
      if (val <= yMin || val >= yMax) return;
      const y = getY(val);
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(plotLeft, y);
      ctx.lineTo(plotRight, y);
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = color;
      ctx.font = `700 9.5px ${fontStack}`;
      ctx.textAlign = 'right';
      ctx.fillText(label, plotRight - 4, y - 7);
      ctx.textAlign = 'left';
    };

    drawRefLine(thresholds.sysNormalMax, sysColor, `高壓上限 ${thresholds.sysNormalMax}`);
    drawRefLine(thresholds.diaNormalMax, diaColor, `低壓上限 ${thresholds.diaNormalMax}`);

    // X 軸日期刻度（約 9～11 個均勻日期點）
    const tickCount = period === '1m' ? 9 : 10;
    ctx.font = `600 10.5px ${fontStack}`;
    ctx.fillStyle = textMuted;
    ctx.textAlign = 'center';
    for (let i = 0; i <= tickCount; i++) {
      const frac = i / tickCount;
      const tickTs = startTs + frac * spanTs;
      const x = plotLeft + innerPadX + frac * usableW;
      const d = new Date(tickTs);
      ctx.fillText(formatMd(d), x, plotBottom + 16);

      ctx.strokeStyle = gridLine;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, plotBottom);
      ctx.lineTo(x, plotBottom + 4);
      ctx.stroke();
    }
    ctx.textAlign = 'left';

    // 收縮壓下方柔和漸層區域
    if (dailyPoints.length > 1) {
      const grad = ctx.createLinearGradient(0, plotTop, 0, plotBottom);
      grad.addColorStop(0, isDark ? 'rgba(255, 138, 80, 0.22)' : 'rgba(240, 122, 34, 0.16)');
      grad.addColorStop(1, 'rgba(240, 122, 34, 0.0)');
      ctx.beginPath();
      dailyPoints.forEach((p, idx) => {
        const x = getX(p.ts);
        const y = getY(p.sys);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.lineTo(getX(dailyPoints[dailyPoints.length - 1].ts), plotBottom);
      ctx.lineTo(getX(dailyPoints[0].ts), plotBottom);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }

    // 繪製心率虛線（Pulse）
    if (dailyPoints.length > 1) {
      ctx.save();
      ctx.strokeStyle = pulseColor;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      dailyPoints.forEach((p, idx) => {
        const x = getX(p.ts);
        const y = getY(p.pulse);
        if (idx === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.restore();
    }

    // 繪製舒張壓實線（DIA）
    ctx.strokeStyle = diaColor;
    ctx.lineWidth = 2.6;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    dailyPoints.forEach((p, idx) => {
      const x = getX(p.ts);
      const y = getY(p.dia);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // 繪製收縮壓實線（SYS）
    ctx.strokeStyle = sysColor;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    dailyPoints.forEach((p, idx) => {
      const x = getX(p.ts);
      const y = getY(p.sys);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // 找出高壓最高／最低點索引，確保一定標示數字
    let maxSysIdx = 0;
    let minSysIdx = 0;
    dailyPoints.forEach((p, idx) => {
      if (p.sys > dailyPoints[maxSysIdx].sys) maxSysIdx = idx;
      if (p.sys < dailyPoints[minSysIdx].sys) minSysIdx = idx;
    });

    const dotRadius = dailyPoints.length > 40 ? 2.6 : 3.8;
    let lastLabelX = -999;

    dailyPoints.forEach((p, idx) => {
      const x = getX(p.ts);
      const ySys = getY(p.sys);
      const yDia = getY(p.dia);

      // SYS 節點
      ctx.beginPath();
      ctx.arc(x, ySys, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.strokeStyle = sysColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // DIA 節點
      ctx.beginPath();
      ctx.arc(x, yDia, dotRadius, 0, Math.PI * 2);
      ctx.fillStyle = cardBg;
      ctx.fill();
      ctx.strokeStyle = diaColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 智慧不重疊數值標註
      const isKeyPoint =
        idx === 0 ||
        idx === dailyPoints.length - 1 ||
        idx === maxSysIdx ||
        idx === minSysIdx;
      const minSpacing = dailyPoints.length > 25 ? 46 : 34;

      if (isKeyPoint || x - lastLabelX >= minSpacing) {
        ctx.textAlign = 'center';
        ctx.font = `700 10px ${fontStack}`;
        ctx.fillStyle = sysColor;
        ctx.fillText(String(p.sys), x, Math.max(plotTop + 8, ySys - 11));

        ctx.fillStyle = diaColor;
        ctx.fillText(String(p.dia), x, Math.min(plotBottom - 5, yDia + 13));
        ctx.textAlign = 'left';
        lastLabelX = x;
      }
    });
  }

  // 5. 底部血壓分級分布條 & 頁尾
  const footY = 474;
  const footH = 50;
  drawRoundedRect(ctx, 20, footY, W - 40, footH, 14);
  ctx.fillStyle = cardBg;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.stroke();

  const distOrder: BpLevel[] = ['normal', 'elevated', 'high', 'low'];
  const barX = 36;
  const barY = footY + 12;
  const barW = 420;
  const barH = 10;

  // 分布條背景
  drawRoundedRect(ctx, barX, barY, barW, barH, 5);
  ctx.fillStyle = gridLine;
  ctx.fill();

  if (count > 0) {
    let curX = barX;
    ctx.save();
    drawRoundedRect(ctx, barX, barY, barW, barH, 5);
    ctx.clip();
    for (const lvl of distOrder) {
      const w = (levelCounts[lvl] / count) * barW;
      if (w > 0) {
        ctx.fillStyle = BP_LEVEL_META[lvl].barColor;
        ctx.fillRect(curX, barY, w + 0.5, barH);
        curX += w;
      }
    }
    ctx.restore();
  }

  // 分布百分比說明
  let dlx = barX;
  const dly = footY + 36;
  ctx.font = `600 10.5px ${fontStack}`;
  for (const lvl of distOrder) {
    const pct = count ? Math.round((levelCounts[lvl] / count) * 100) : 0;
    const meta = BP_LEVEL_META[lvl];
    ctx.beginPath();
    ctx.arc(dlx + 4, dly, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = meta.barColor;
    ctx.fill();

    const label = `${meta.label} ${pct}%`;
    ctx.fillStyle = textMuted;
    ctx.fillText(label, dlx + 12, dly);
    dlx += ctx.measureText(label).width + 26;
  }

  // 右下浮水印
  ctx.textAlign = 'right';
  ctx.fillStyle = isDark || isOcean ? textMuted : '#64748B';
  ctx.font = `600 11px ${fontStack}`;
  ctx.fillText('血壓隨手記 · 16:9 橫式趨勢報表', W - 36, footY + 20);
  ctx.font = `500 10px ${fontStack}`;
  ctx.fillText('僅供日常健康追蹤與門診就醫參考', W - 36, footY + 37);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('無法生成橫式血壓趨勢圖片'));
    }, 'image/png');
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  return {
    dataUrl,
    blob,
    filename: `血壓趨勢報表_${periodFileTag}_${todayStr}.png`,
    title: `血壓趨勢報表（${periodTitle} · 橫式）`,
  };
}
