'use client';

import React, { useMemo, useState } from 'react';
import {
  Info,
  Inbox,
  Camera,
  Heart,
  Layers,
  Plus,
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
  const [showInfo, setShowInfo] = useState(false);

  const filtered = useMemo(() => {
    const sorted = [...records].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
    if (filter === 'all') return sorted;
    if (['low', 'normal', 'elevated', 'high'].includes(filter)) {
      return sorted.filter(
        (r) => classifyBpOverall(r.sys, r.dia, thresholds) === filter
      );
    }
    return sorted.filter((r) => r.tags.includes(filter as BpTag));
  }, [records, filter, thresholds]);

  const grouped = useMemo(() => {
    const map = new Map<string, BpRecord[]>();
    for (const r of filtered) {
      const key = formatDateKey(new Date(r.timestamp));
      const list = map.get(key) || [];
      list.push(r);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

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
          點擊任一筆紀錄即可修改數值、調整情境標籤或刪除紀錄。可使用下方分類膠囊快速篩選晨間、睡前或服藥前後的血壓變化。
        </div>
      )}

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
              onClick={() => setFilter(item.key)}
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

      {/* 歷史紀錄列表或空狀態 */}
      {grouped.length === 0 ? (
        <div className="empty-state">
          <Inbox size={44} strokeWidth={1.6} />
          <p className="empty-title">暫無紀錄</p>
          <p className="empty-sub">點擊右上角「＋」拍照辨識或手動新增第一筆血壓紀錄</p>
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
        </div>
      )}
    </div>
  );
}
