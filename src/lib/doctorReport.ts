import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
  compute722Progress,
  computeMedicationComparison,
  computeMorningBedtimeComparison,
  computePulsePressure,
  formatTimeZh,
} from './bpClassification';
import { BpRecord, BpThresholds, ClientAuthUser } from './types';

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * 產生 A4 列印／存成 PDF 友善的「醫師就診血壓摘要報表」
 */
export function openDoctorSummaryReport(
  records: BpRecord[],
  thresholds: BpThresholds,
  user: ClientAuthUser | null,
  profileName?: string
): void {
  const sorted = [...records].sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );
  const recent30 = sorted.slice(0, 30);

  const avgSys = recent30.length
    ? Math.round(recent30.reduce((s, r) => s + r.sys, 0) / recent30.length)
    : 0;
  const avgDia = recent30.length
    ? Math.round(recent30.reduce((s, r) => s + r.dia, 0) / recent30.length)
    : 0;
  const avgPulse = recent30.length
    ? Math.round(recent30.reduce((s, r) => s + r.pulse, 0) / recent30.length)
    : 0;
  const avgPP = recent30.length
    ? Math.round(
        recent30.reduce((s, r) => s + computePulsePressure(r.sys, r.dia), 0) /
          recent30.length
      )
    : 0;

  const mb = computeMorningBedtimeComparison(records, '30d', thresholds);
  const med = computeMedicationComparison(records, '30d', thresholds);
  const p722 = compute722Progress(records);

  const generatedAt = new Date().toLocaleString('zh-TW', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

  const rowsHtml = recent30
    .map((r) => {
      const dt = new Date(r.timestamp);
      const dateStr = `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const lvl = classifyBpOverall(r.sys, r.dia, thresholds);
      const meta = BP_LEVEL_META[lvl];
      const pp = computePulsePressure(r.sys, r.dia);
      const tagsStr = r.tags.map((t) => TAG_META[t]?.label || t).join('、');
      return `
        <tr>
          <td>${dateStr} ${formatTimeZh(r.timestamp)}</td>
          <td><strong>${r.sys} / ${r.dia}</strong></td>
          <td>${r.pulse}</td>
          <td>${pp}</td>
          <td><span style="color:${meta.textColor};font-weight:700;">${meta.label}</span></td>
          <td>${escapeHtml(tagsStr || '—')}</td>
          <td>${escapeHtml(r.note || '—')}</td>
        </tr>
      `;
    })
    .join('');

  const html = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8" />
  <title>居家血壓就診摘要報表</title>
  <style>
    @page { size: A4; margin: 14mm; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'PingFang TC', 'PingFang SC', 'Microsoft JhengHei', 'Microsoft YaHei', sans-serif;
      color: #111827;
      margin: 0;
      padding: 20px;
      background: #FFFFFF;
      line-height: 1.5;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #3B7A6E;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .header h1 { margin: 0; font-size: 22px; color: #3B7A6E; }
    .header-meta { font-size: 12px; color: #4B5563; text-align: right; }
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .kpi-box {
      border: 1px solid #E5E7EB;
      border-radius: 10px;
      padding: 10px 12px;
      background: #F9FAFB;
    }
    .kpi-label { font-size: 11px; color: #6B7280; }
    .kpi-val { font-size: 18px; font-weight: 800; margin-top: 3px; color: #111827; }
    .kpi-sub { font-size: 11px; color: #4B5563; margin-top: 2px; }
    .med-bar {
      background: #F2F8F6;
      border: 1px solid #D3E4E0;
      border-radius: 10px;
      padding: 10px 14px;
      font-size: 12.5px;
      margin-bottom: 16px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12px;
    }
    th, td {
      border-bottom: 1px solid #E5E7EB;
      padding: 7px 6px;
      text-align: left;
    }
    th {
      background: #F4F5F7;
      color: #374151;
      font-weight: 700;
    }
    .print-bar {
      margin-bottom: 16px;
      display: flex;
      gap: 10px;
    }
    .print-btn {
      background: #3B7A6E;
      color: #FFFFFF;
      border: none;
      padding: 10px 18px;
      border-radius: 10px;
      font-size: 14px;
      font-weight: 700;
      cursor: pointer;
    }
    .footer {
      margin-top: 18px;
      font-size: 11px;
      color: #6B7280;
      text-align: center;
    }
    @media print {
      .print-bar { display: none; }
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">列印 / 另存為 PDF</button>
  </div>

  <div class="header">
    <div>
      <h1>居家血壓就診摘要報表</h1>
      <div style="font-size:12.5px;color:#4B5563;margin-top:4px;">
        受測者：${escapeHtml(
          profileName && profileName !== '本人'
            ? `${profileName}${user ? `（${user.name} 帳號管理）` : ''}`
            : user
            ? `${user.name}（${user.email}）`
            : '本機使用者'
        )} ｜ 判讀基準：正常 &lt; ${thresholds.sysNormalMax}/${thresholds.diaNormalMax} mmHg
      </div>
    </div>
    <div class="header-meta">
      <div>產出時間：${generatedAt}</div>
      <div>彙整筆數：最近 ${recent30.length} 筆（總計 ${records.length} 筆）</div>
    </div>
  </div>

  <div class="kpi-grid">
    <div class="kpi-box">
      <div class="kpi-label">近 ${recent30.length} 筆平均血壓</div>
      <div class="kpi-val">${avgSys || '—'} / ${avgDia || '—'}</div>
      <div class="kpi-sub">mmHg · 心率 ${avgPulse || '—'} bpm</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">晨間平均（近 30 天）</div>
      <div class="kpi-val">${mb.morning.avgSys ?? '—'} / ${mb.morning.avgDia ?? '—'}</div>
      <div class="kpi-sub">共 ${mb.morning.count} 次量測</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">睡前平均（近 30 天）</div>
      <div class="kpi-val">${mb.bedtime.avgSys ?? '—'} / ${mb.bedtime.avgDia ?? '—'}</div>
      <div class="kpi-sub">共 ${mb.bedtime.count} 次量測</div>
    </div>
    <div class="kpi-box">
      <div class="kpi-label">平均脈壓差 / 722 進度</div>
      <div class="kpi-val">${avgPP || '—'} mmHg</div>
      <div class="kpi-sub">近 7 天早晚達標 ${p722.completedDays}/7 天</div>
    </div>
  </div>

  ${
    med.beforeMed.count > 0 || med.afterMed.count > 0
      ? `<div class="med-bar">
          <strong>服藥前後血壓參考（近 30 天）：</strong>
          服藥前平均 ${med.beforeMed.avgSys ?? '—'}/${med.beforeMed.avgDia ?? '—'} mmHg（${med.beforeMed.count} 次）
          ｜ 服藥後平均 ${med.afterMed.avgSys ?? '—'}/${med.afterMed.avgDia ?? '—'} mmHg（${med.afterMed.count} 次）
          ${
            med.sysDelta !== null
              ? `｜ 變化：收縮壓 ${med.sysDelta <= 0 ? `下降 ${Math.abs(med.sysDelta)}` : `上升 ${med.sysDelta}`} mmHg`
              : ''
          }
        </div>`
      : ''
  }

  <table>
    <thead>
      <tr>
        <th>測量時間</th>
        <th>收縮壓 / 舒張壓</th>
        <th>心率</th>
        <th>脈壓差</th>
        <th>狀態</th>
        <th>情境標籤</th>
        <th>備註</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml || '<tr><td colspan="7" style="text-align:center;color:#9CA3AF;">尚無血壓紀錄</td></tr>'}
    </tbody>
  </table>

  <div class="footer">
    由「血壓隨手記」PWA 生成 · 本報表僅供居家健康追蹤與醫師看診參考，實際診斷與用藥請遵照醫囑。
  </div>
</body>
</html>`;

  const win = window.open('', '_blank');
  if (!win) {
    // 若行動瀏覽器攔截彈出視窗，改以 Blob 下載 HTML 報表
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `血壓就診摘要_${new Date().toISOString().slice(0, 10)}.html`;
    a.click();
    URL.revokeObjectURL(url);
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

/**
 * 產生 iOS / Android 通用的每日「晨間 + 睡前量血壓」重複行事曆提醒檔（.ics）
 */
export function download722CalendarReminders(): void {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const dateStamp = `${y}${m}${d}`;

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BP-PWA//722 Blood Pressure Reminder//ZH-TW',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:bp-morning-${dateStamp}@bp-pwa`,
    `DTSTAMP:${dateStamp}T000000Z`,
    `DTSTART:${dateStamp}T073000`,
    `DTEND:${dateStamp}T074000`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:☀ 晨間量血壓（722 原則）',
    'DESCRIPTION:起床排尿後、服藥前靜坐 5 分鐘，連續量 2 次取平均並拍照記錄至血壓隨手記。',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:晨間量血壓提醒',
    'END:VALARM',
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:bp-bedtime-${dateStamp}@bp-pwa`,
    `DTSTAMP:${dateStamp}T000000Z`,
    `DTSTART:${dateStamp}T220000`,
    `DTEND:${dateStamp}T221000`,
    'RRULE:FREQ=DAILY',
    'SUMMARY:☾ 睡前量血壓（722 原則）',
    'DESCRIPTION:睡前靜坐休息 5 分鐘（可先做 1 分鐘降壓呼吸），連續量 2 次取平均並記錄至血壓隨手記。',
    'BEGIN:VALARM',
    'TRIGGER:-PT0M',
    'ACTION:DISPLAY',
    'DESCRIPTION:睡前量血壓提醒',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '722血壓早晚提醒.ics';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
