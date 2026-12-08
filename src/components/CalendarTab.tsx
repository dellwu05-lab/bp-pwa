'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Share2,
  Loader2,
  X,
  Heart,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  DaySummary,
  TAG_META,
  buildMonthDaySummaries,
  classifyBpOverall,
  formatDateKey,
  formatTimeZh,
} from '@/lib/bpClassification';
import { BpLevel, BpRecord, BpThresholds, SkinId } from '@/lib/types';
import { CapturedImage, captureElementAsPng } from '@/lib/screenshotExport';

interface CalendarTabProps {
  records: BpRecord[];
  thresholds: BpThresholds;
  skin: SkinId;
  onOpenAdd: () => void;
  onEditRecord: (record: BpRecord) => void;
  onCaptured: (img: CapturedImage) => void;
}

const MONTH_NAMES_ZH = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
];

const WEEKDAYS_ZH = ['週日', '週一', '週二', '週三', '週四', '週五', '週六'];

export function CalendarTab({
  records,
  thresholds,
  skin,
  onOpenAdd,
  onEditRecord,
  onCaptured,
}: CalendarTabProps) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDay, setSelectedDay] = useState<DaySummary | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const captureRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!selectedDay) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedDay(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDay]);

  const daySummaries = useMemo(
    () => buildMonthDaySummaries(records, viewYear, viewMonth, thresholds),
    [records, viewYear, viewMonth, thresholds]
  );

  // 月統計數據
  const monthStats = useMemo(() => {
    const days = Array.from(daySummaries.values());
    const counts: Record<BpLevel, number> = {
      low: 0,
      normal: 0,
      elevated: 0,
      high: 0,
    };
    const allMonthRecords: BpRecord[] = [];
    days.forEach((d) => {
      counts[d.overallLevel] += 1;
      allMonthRecords.push(...d.records);
    });

    if (allMonthRecords.length === 0) {
      return { avgSys: null, avgDia: null, overall: null as BpLevel | null, counts };
    }

    const avgSys = Math.round(
      allMonthRecords.reduce((s, r) => s + r.sys, 0) / allMonthRecords.length
    );
    const avgDia = Math.round(
      allMonthRecords.reduce((s, r) => s + r.dia, 0) / allMonthRecords.length
    );
    const overall = classifyBpOverall(avgSys, avgDia, thresholds);
    return { avgSys, avgDia, overall, counts };
  }, [daySummaries, thresholds]);

  // 建立 6 週 x 7 天月曆格子
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstDay.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDate = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      dateKey: string;
      dayNum: number;
      inCurrentMonth: boolean;
      isToday: boolean;
      isFuture: boolean;
    }> = [];

    const now = new Date();
    const todayKey = formatDateKey(now);
    const todayEndTs = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      23,
      59,
      59
    ).getTime();

    for (let i = 0; i < 42; i++) {
      let dt: Date;
      let inCurrentMonth = true;
      if (i < startWeekday) {
        const d = prevMonthLastDate - startWeekday + 1 + i;
        dt = new Date(viewYear, viewMonth - 1, d);
        inCurrentMonth = false;
      } else if (i >= startWeekday + daysInMonth) {
        const d = i - (startWeekday + daysInMonth) + 1;
        dt = new Date(viewYear, viewMonth + 1, d);
        inCurrentMonth = false;
      } else {
        const d = i - startWeekday + 1;
        dt = new Date(viewYear, viewMonth, d);
      }

      const key = formatDateKey(dt);
      cells.push({
        dateKey: key,
        dayNum: dt.getDate(),
        inCurrentMonth,
        isToday: key === todayKey,
        isFuture: dt.getTime() > todayEndTs,
      });
    }

    // 若最後一週全為下月日期則只保留 35 格
    const lastRowHasCurrent = cells.slice(35).some((c) => c.inCurrentMonth);
    return lastRowHasCurrent ? cells : cells.slice(0, 35);
  }, [viewYear, viewMonth]);

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleExportCalendar = async () => {
    if (!captureRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      const captured = await captureElementAsPng(captureRef.current, {
        filename: `血壓月曆_${viewYear}-${mStr}.png`,
        title: `BP History · ${viewYear}年 ${MONTH_NAMES_ZH[viewMonth]}`,
        subtitle:
          monthStats.avgSys && monthStats.avgDia
            ? `月平均 ${monthStats.avgSys}/${monthStats.avgDia} mmHg`
            : '本月血壓追蹤月曆',
        skin,
      });
      onCaptured(captured);
    } finally {
      setIsExporting(false);
    }
  };

  const bpKeys: BpLevel[] = ['low', 'normal', 'elevated', 'high'];

  return (
    <div className="page-container">
      {/* 頁首：BP History + 截圖分享 + 深綠圓形「+」 */}
      <header className="tab-header">
        <h1 className="page-title">BP History</h1>
        <div className="header-actions" data-html2canvas-ignore="true">
          <button
            id="btn-calendar-export"
            type="button"
            className="share-pill-btn large"
            onClick={handleExportCalendar}
            disabled={isExporting}
          >
            {isExporting ? (
              <Loader2 size={14} className="spin" />
            ) : (
              <Share2 size={14} />
            )}
            <span>截圖分享</span>
          </button>
          <button
            id="btn-calendar-add"
            type="button"
            className="circle-primary-btn"
            onClick={onOpenAdd}
            aria-label="添加血壓"
          >
            <Plus size={22} strokeWidth={2.5} />
          </button>
        </div>
      </header>

      {/* 可截圖匯出的月曆與統計區域 */}
      <div ref={captureRef} className="cards-stack">
        {/* 月份切換卡 */}
        <section className="month-nav-card">
          <button
            type="button"
            className="month-arrow-btn"
            onClick={goPrevMonth}
            aria-label="上一個月"
            data-html2canvas-ignore="true"
          >
            <ChevronLeft size={19} />
          </button>
          <div className="month-label-center">
            <span className="month-year">{viewYear}年</span>
            <span className="month-name">{MONTH_NAMES_ZH[viewMonth]}</span>
          </div>
          <button
            type="button"
            className="month-arrow-btn"
            onClick={goNextMonth}
            aria-label="下一個月"
            data-html2canvas-ignore="true"
          >
            <ChevronRight size={19} />
          </button>
        </section>

        {/* 月平均與狀態天數卡 */}
        <section className="surface-card">
          <div className="month-avg-header">
            <div>
              <div className="month-avg-label">月平均</div>
              <div className="month-avg-value">
                {monthStats.avgSys && monthStats.avgDia ? (
                  <>
                    <strong>
                      {monthStats.avgSys} / {monthStats.avgDia}
                    </strong>
                    <span> mmHg</span>
                  </>
                ) : (
                  <>
                    <strong>—</strong>
                    <span> mmHg</span>
                  </>
                )}
              </div>
            </div>

            {monthStats.overall ? (
              <span
                className="month-status-pill"
                style={{
                  backgroundColor: BP_LEVEL_META[monthStats.overall].softBg,
                  color: BP_LEVEL_META[monthStats.overall].textColor,
                }}
              >
                <span
                  className="status-dot"
                  style={{ backgroundColor: BP_LEVEL_META[monthStats.overall].dotColor }}
                />
                {BP_LEVEL_META[monthStats.overall].label}
              </span>
            ) : (
              <span className="month-status-pill muted">
                <span className="status-dot" style={{ backgroundColor: '#B8C0C8' }} />
                無測量
              </span>
            )}
          </div>

          <div className="month-days-grid">
            {bpKeys.map((key) => {
              const meta = BP_LEVEL_META[key];
              return (
                <div
                  key={key}
                  className="month-day-stat"
                  style={{ backgroundColor: meta.softBg }}
                >
                  <div className="month-day-stat-label" style={{ color: meta.textColor }}>
                    <span className="bucket-dot" style={{ backgroundColor: meta.dotColor }} />
                    {meta.label}
                  </div>
                  <div className="month-day-stat-num" style={{ color: meta.textColor }}>
                    <strong>{monthStats.counts[key]}</strong> 天
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 雙色圓圈月曆卡 */}
        <section className="surface-card calendar-card">
          <div className="calendar-weekdays">
            {WEEKDAYS_ZH.map((w, idx) => (
              <div
                key={w}
                className={`weekday-cell ${idx === 0 ? 'weekday-sun' : ''}`}
              >
                {w}
              </div>
            ))}
          </div>

          <div className="calendar-grid">
            {calendarCells.map((cell) => {
              const summary = cell.inCurrentMonth
                ? daySummaries.get(cell.dateKey)
                : undefined;

              const topColor = summary ? BP_LEVEL_META[summary.sysLevel].barColor : undefined;
              const bottomColor = summary
                ? BP_LEVEL_META[summary.diaLevel].barColor
                : undefined;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  disabled={!cell.inCurrentMonth}
                  className={`calendar-day-cell ${
                    !cell.inCurrentMonth ? 'calendar-day-outside' : ''
                  }`}
                  onClick={() => {
                    if (summary) setSelectedDay(summary);
                    else if (cell.inCurrentMonth) onOpenAdd();
                  }}
                >
                  <span
                    className={`calendar-day-num ${
                      cell.isToday ? 'calendar-day-today' : ''
                    } ${cell.isFuture && cell.inCurrentMonth ? 'calendar-day-future' : ''}`}
                  >
                    {cell.dayNum}
                  </span>

                  {summary ? (
                    <span
                      className="dual-circle-ring"
                      title={`平均 ${summary.avgSys}/${summary.avgDia} mmHg`}
                    >
                      <span
                        className="dual-half-top"
                        style={{ backgroundColor: topColor }}
                      />
                      <span
                        className="dual-half-bottom"
                        style={{ backgroundColor: bottomColor }}
                      />
                    </span>
                  ) : (
                    <span
                      className={`empty-circle-ring ${
                        !cell.inCurrentMonth || cell.isFuture ? 'dashed' : ''
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 底部雙色圓圈圖例卡（對齊 IMG_6256） */}
        <section className="surface-card legend-card">
          <div className="legend-top-explain">
            <div className="legend-sample-ring">
              <span className="dual-half-top" style={{ backgroundColor: '#4E7F2F' }} />
              <span className="dual-half-bottom" style={{ backgroundColor: '#8F6A08' }} />
            </div>
            <div>
              <div className="legend-bold-line">上半 = 高壓（收縮壓）</div>
              <div className="legend-bold-line">下半 = 低壓（舒張壓）</div>
            </div>
          </div>

          <div className="legend-divider" />

          <div className="legend-range-table">
            <div className="legend-range-row">
              <span className="legend-row-title">收縮壓</span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.low.dotColor }} />低 &lt;{thresholds.sysLowMax}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.normal.dotColor }} />正常 {thresholds.sysLowMax}–{thresholds.sysNormalMax - 1}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.elevated.dotColor }} />升高 {thresholds.sysNormalMax}–{thresholds.sysElevatedMax - 1}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.high.dotColor }} />高 ≥{thresholds.sysElevatedMax}
              </span>
            </div>
            <div className="legend-range-row">
              <span className="legend-row-title">舒張壓</span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.low.dotColor }} />低 &lt;{thresholds.diaLowMax}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.normal.dotColor }} />正常 {thresholds.diaLowMax}–{thresholds.diaNormalMax - 1}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.elevated.dotColor }} />升高 {thresholds.diaNormalMax}–{thresholds.diaElevatedMax - 1}
              </span>
              <span>
                <i style={{ backgroundColor: BP_LEVEL_META.high.dotColor }} />高 ≥{thresholds.diaElevatedMax}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* 點擊某天後顯示當日詳細紀錄抽屜 */}
      {selectedDay && (
        <div
          className="modal-backdrop"
          onClick={() => setSelectedDay(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="sheet-handle" />
            <div className="sheet-header">
              <div>
                <h2 className="sheet-title">{selectedDay.dateKey} 血壓明細</h2>
                <p className="sheet-sub">
                  當日平均 {selectedDay.avgSys} / {selectedDay.avgDia} mmHg · 心率 {selectedDay.avgPulse} bpm
                </p>
              </div>
              <button
                type="button"
                className="icon-circle-btn"
                onClick={() => setSelectedDay(null)}
                aria-label="關閉明細"
              >
                <X size={18} />
              </button>
            </div>

            <div className="log-cards-list">
              {selectedDay.records.map((rec) => {
                const lvl = classifyBpOverall(rec.sys, rec.dia, thresholds);
                const meta = BP_LEVEL_META[lvl];
                return (
                  <button
                    key={rec.id}
                    type="button"
                    className="log-record-card"
                    onClick={() => {
                      setSelectedDay(null);
                      onEditRecord(rec);
                    }}
                  >
                    <div className="log-card-main">
                      <div className="log-reading-row">
                        <span
                          className="log-status-bar"
                          style={{ backgroundColor: meta.barColor }}
                        />
                        <div>
                          <div className="log-bp-value">
                            {rec.sys} / {rec.dia}
                            <span className="log-bp-unit"> mmHg</span>
                          </div>
                          <div className="log-meta-row">
                            <span>{formatTimeZh(rec.timestamp)}</span>
                            <span className="meta-sep">·</span>
                            <span className="log-pulse">
                              <Heart size={12} /> {rec.pulse} bpm
                            </span>
                          </div>
                        </div>
                      </div>
                      <span
                        className="log-level-pill"
                        style={{
                          backgroundColor: meta.softBg,
                          color: meta.textColor,
                        }}
                      >
                        {meta.label}
                      </span>
                    </div>
                    {rec.tags.length > 0 && (
                      <div className="log-card-footer">
                        {rec.tags.map((t) => (
                          <span
                            key={t}
                            className="mini-tag"
                            style={{
                              backgroundColor: TAG_META[t].bg,
                              color: TAG_META[t].color,
                            }}
                          >
                            {TAG_META[t].label}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
