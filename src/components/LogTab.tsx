'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Info,
  Inbox,
  Camera,
  Heart,
  Layers,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
  formatDateHeadingZh,
  formatDateKey,
  formatTimeZh,
} from '@/lib/bpClassification';
import { BpLevel, BpRecord, BpTag, BpThresholds } from '@/lib/types';

interface LogTabProps {
  records: BpRecord[];
  thresholds: BpThresholds;
  onEditRecord: (record: BpRecord) => void;
  onOpenAdd: () => void;
}

type FilterKey = 'all' | BpLevel | BpTag;
type DateRangeKey = 'all' | '7d' | '30d' | '90d';
const PAGE_SIZE = 30;

const DATE_RANGES: Array<{ key: DateRangeKey; label: string; days?: number }> = [
  { key: 'all', label: '全部時間' },
  { key: '7d', label: '近 7 天', days: 7 },
  { key: '30d', label: '近 30 天', days: 30 },
  { key: '90d', label: '近 90 天', days: 90 },
];

const FILTERS: Array<{ key: FilterKey; label: string; dotColor?: string }> = [
  { key: 'all', label: '全部' },
  { key: 'normal', label: '正常', dotColor: BP_LEVEL_META.normal.dotColor },
  { key: 'elevated', label: '升高', dotColor: BP_LEVEL_META.elevated.dotColor },
  { key: 'high', label: '過高', dotColor: BP_LEVEL_META.high.dotColor },
  { key: 'low', label: '偏低', dotColor: BP_LEVEL_META.low.dotColor },
  { key: 'early_morning', label: '早上', dotColor: TAG_META.early_morning.color },
  { key: 'noon', label: '中午', dotColor: TAG_META.noon.color },
  { key: 'evening', label: '晚上', dotColor: TAG_META.evening.color },
  { key: 'morning', label: '晨間', dotColor: TAG_META.morning.color },
  { key: 'bedtime', label: '睡前', dotColor: TAG_META.bedtime.color },
  { key: 'before_med', label: '服藥前', dotColor: TAG_META.before_med.color },
  { key: 'after_med', label: '服藥後', dotColor: TAG_META.after_med.color },
];

export function LogTab({
  records,
  thresholds,
  onEditRecord,
  onOpenAdd,
}: LogTabProps) {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [dateRange, setDateRange] = useState<DateRangeKey>('all');
  const [nowMs, setNowMs] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [showInfo, setShowInfo] = useState(false);

  useEffect(() => {
    queueMicrotask(() => setNowMs(Date.now()));
  }, []);

  const filtered = useMemo(() => {
    const sorted = [...records].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    let list = sorted;
    if (dateRange !== 'all' && nowMs > 0) {
      const rangeMeta = DATE_RANGES.find((d) => d.key === dateRange);
      if (rangeMeta?.days) {
        const cutoff = nowMs - rangeMeta.days * 24 * 60 * 60 * 1000;
        list = list.filter((r) => new Date(r.timestamp).getTime() >= cutoff);
      }
    }
    if (filter !== 'all') {
      if (['low', 'normal', 'elevated', 'high'].includes(filter)) {
        list = list.filter((r) => classifyBpOverall(r.sys, r.dia, thresholds) === filter);
      } else {
        list = list.filter((r) => r.tags.includes(filter as BpTag));
      }
    }
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter((r) => {
        const dateStr = formatDateKey(new Date(r.timestamp));
        const bpStr = `${r.sys}/${r.dia}`;
        const noteStr = (r.note || '').toLowerCase();
        const tagStr = r.tags.map((t) => TAG_META[t]?.label || '').join(' ');
        return (
          dateStr.includes(q) ||
          bpStr.includes(q) ||
          noteStr.includes(q) ||
          tagStr.toLowerCase().includes(q)
        );
      });
    }
    return list;
  }, [records, dateRange, nowMs, filter, searchQuery, thresholds]);

  const filteredAvg = useMemo(() => {
    if (filtered.length === 0) return null;
    return {
      sys: Math.round(filtered.reduce((s, r) => s + r.sys, 0) / filtered.length),
      dia: Math.round(filtered.reduce((s, r) => s + r.dia, 0) / filtered.length),
      pulse: Math.round(filtered.reduce((s, r) => s + r.pulse, 0) / filtered.length),
    };
  }, [filtered]);

  const visibleRecords = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, BpRecord[]>();
    for (const r of visibleRecords) {
      const key = formatDateKey(new Date(r.timestamp));
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [visibleRecords]);

  return (
    <div className="page-container">
      <header className="tab-header">
        <div>
          <h1 className="page-title">記錄</h1>
          <p className="page-subtitle">全部測量（共 {filtered.length} 筆）</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="circle-white-btn"
            onClick={() => setShowInfo((v) => !v)}
            aria-label="記錄說明"
          >
            <Info size={19} />
          </button>
          <button
            type="button"
            className="circle-primary-btn"
            onClick={onOpenAdd}
            aria-label="新增紀錄"
          >
            <Plus size={20} />
          </button>
        </div>
      </header>

      {showInfo && (
        <div className="inline-tip" style={{ marginBottom: 12 }}>
          點擊任一筆紀錄即可修改數值、調整情境標籤或刪除紀錄。可使用下方搜尋列、時間區間與分類膠囊快速篩選並即時計算區間平均血壓。
        </div>
      )}

      {/* 搜尋列 */}
      <div
        className="auth-input-wrap"
        style={{ marginBottom: 8, background: 'var(--card-bg, #FFFFFF)' }}
      >
        <Search size={15} className="auth-input-icon" />
        <input
          type="search"
          placeholder="搜尋日期（如 2026-04）、數值（120/80）或備註…"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setVisibleCount(PAGE_SIZE);
          }}
          aria-label="搜尋血壓紀錄"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            aria-label="清除搜尋"
            style={{
              background: 'none',
              border: 'none',
              color: '#6B7280',
              cursor: 'pointer',
              padding: 4,
              display: 'inline-flex',
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {/* 日期區間快速篩選 */}
      <div
        style={{ display: 'flex', gap: 6, marginBottom: 8, flexWrap: 'wrap' }}
        role="tablist"
        aria-label="日期區間篩選"
      >
        {DATE_RANGES.map((dr) => {
          const active = dateRange === dr.key;
          return (
            <button
              key={dr.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setDateRange(dr.key);
                setVisibleCount(PAGE_SIZE);
              }}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: active ? 700 : 500,
                border: active ? '1px solid var(--primary, #3B7A6E)' : '1px solid #D1D5DB',
                background: active ? 'var(--primary, #3B7A6E)' : 'var(--card-bg, #FFFFFF)',
                color: active ? '#FFFFFF' : 'var(--text-secondary, #4B5563)',
                cursor: 'pointer',
              }}
            >
              {dr.label}
            </button>
          );
        })}
      </div>

      {/* 橫向分類篩選膠囊 */}
      <div className="filter-scroll" role="tablist" aria-label="紀錄分類篩選">
        {FILTERS.map((item) => {
          const active = filter === item.key;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={active}
              className={`filter-pill ${active ? 'filter-pill-active' : ''}`}
              onClick={() => {
                setFilter(item.key);
                setVisibleCount(PAGE_SIZE);
              }}
            >
              {item.key === 'all' ? (
                <Layers size={14} />
              ) : (
                <span
                  className="filter-dot"
                  style={{ backgroundColor: active ? '#FFFFFF' : item.dotColor }}
                />
              )}
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* 篩選結果即時均值摘要列 */}
      {filteredAvg && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 12px',
            marginBottom: 12,
            borderRadius: 12,
            background: 'rgba(59, 122, 110, 0.08)',
            fontSize: 12.5,
            color: 'var(--text-primary, #1F2937)',
          }}
        >
          <span>篩選區間平均（{filtered.length} 筆）</span>
          <strong>
            {filteredAvg.sys} / {filteredAvg.dia} mmHg · ♥ {filteredAvg.pulse}
          </strong>
        </div>
      )}

      {/* 歷史紀錄列表或空狀態 */}
      {grouped.length === 0 ? (
        <div className="empty-state">
          <Inbox size={44} strokeWidth={1.6} />
          <p className="empty-title">{searchQuery ? '查無符合條件的紀錄' : '暫無紀錄'}</p>
          <p className="empty-sub">
            {searchQuery
              ? '請嘗試其他關鍵字或清除篩選條件'
              : '點擊右上角「＋」拍照辨識或手動新增第一筆血壓紀錄'}
          </p>
        </div>
      ) : (
        <div className="log-groups">
          {grouped.map(([dateKey, dayRecords]) => (
            <div key={dateKey} className="log-date-group">
              <h2 className="log-date-heading">{formatDateHeadingZh(dateKey)}</h2>
              <div className="log-cards-list">
                {dayRecords.map((rec) => {
                  const lvl = classifyBpOverall(rec.sys, rec.dia, thresholds);
                  const meta = BP_LEVEL_META[lvl];
                  return (
                    <button
                      key={rec.id}
                      type="button"
                      className="log-record-card"
                      onClick={() => onEditRecord(rec)}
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
                              <span className="meta-sep">·</span>
                              <span>脈壓差 {Math.max(0, rec.sys - rec.dia)}</span>
                              {rec.source === 'camera' && (
                                <>
                                  <span className="meta-sep">·</span>
                                  <span className="log-camera-badge">
                                    <Camera size={11} /> AI 拍照
                                  </span>
                                </>
                              )}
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
                          <span
                            className="status-dot"
                            style={{ backgroundColor: meta.dotColor }}
                          />
                          {meta.label}
                        </span>
                      </div>

                      {(rec.tags.length > 0 || rec.note) && (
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
                          {rec.note && <span className="log-note-text">{rec.note}</span>}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          {visibleCount < filtered.length && (
            <button
              type="button"
              className="btn-sync-sm"
              style={{ width: '100%', justifyContent: 'center', padding: '12px' }}
              onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
            >
              載入更多（尚餘 {filtered.length - visibleCount} 筆）
            </button>
          )}
        </div>
      )}
    </div>
  );
}
