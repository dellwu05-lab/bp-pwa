'use client';

import React, { useState } from 'react';

export interface BarDatum {
  label: string;
  value: number;
  color: string;
  key: string;
}

export interface StatBucket {
  label: string;
  percent: number;
  textColor: string;
  softBg: string;
  dotColor: string;
}

interface MetricBarChartProps {
  data: BarDatum[];
  buckets: StatBucket[];
  yMin: number;
  yMax: number;
  yTicks: number[];
  bandRange?: [number, number];
  showValueLabels?: boolean;
  ariaLabel: string;
}

export function MetricBarChart({
  data,
  buckets,
  yMin,
  yMax,
  yTicks,
  bandRange,
  showValueLabels = true,
  ariaLabel,
}: MetricBarChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const activeItem =
    selectedIndex !== null && selectedIndex < data.length ? data[selectedIndex] : null;
  const width = 340;
  const height = 162;
  const padLeft = 34;
  const padRight = 14;
  const padTop = 24;
  const padBottom = 24;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const actualMax = Math.max(yMax, ...data.map((d) => d.value + 12));
  const actualMin = Math.min(yMin, ...data.map((d) => Math.max(0, d.value - 10)));

  const dynamicTicks = [...yTicks];
  if (dynamicTicks.length >= 2) {
    const tickStep = dynamicTicks[dynamicTicks.length - 1] - dynamicTicks[dynamicTicks.length - 2];
    if (tickStep > 0) {
      let nextTick = dynamicTicks[dynamicTicks.length - 1] + tickStep;
      while (nextTick <= actualMax && dynamicTicks.length < 10) {
        dynamicTicks.push(nextTick);
        nextTick += tickStep;
      }
    }
  }

  const getY = (val: number) => {
    const clamped = Math.max(actualMin, Math.min(actualMax, val));
    const ratio = (clamped - actualMin) / (actualMax - actualMin || 1);
    return padTop + plotH - ratio * plotH;
  };

  const getX = (index: number) => {
    if (data.length <= 1) return padLeft + plotW / 2;
    const innerPad = 20;
    const usableW = plotW - innerPad * 2;
    return padLeft + innerPad + (index / (data.length - 1)) * usableW;
  };

  // 計算平滑移動平均線（還原截圖中的淺藍色趨勢線）
  const trendPoints = data.map((_, i) => {
    const slice = data.slice(0, i + 1);
    const avg = slice.reduce((acc, item) => acc + item.value, 0) / slice.length;
    return { x: getX(i), y: getY(avg) };
  });

  const trendPath = trendPoints
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(' ');

  const patternId = `barSafeStripe-${ariaLabel.replace(/\s+/g, '')}`;

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={ariaLabel}
      >
        <defs>
          <pattern id={patternId} width="6" height="4" patternUnits="userSpaceOnUse">
            <rect width="6" height="4" fill="#EEF4EA" />
            <line x1="0" y1="2" x2="6" y2="2" stroke="#D7E5D0" strokeWidth="1.2" />
          </pattern>
        </defs>

        {/* 正常目標區間條紋背景 */}
        {bandRange && (
          <rect
            x={padLeft}
            y={getY(bandRange[1])}
            width={plotW}
            height={Math.max(0, getY(bandRange[0]) - getY(bandRange[1]))}
            fill={`url(#${patternId})`}
            className="bar-safe-band"
          />
        )}

        {/* Y 軸刻度與虛線 */}
        {dynamicTicks.map((tick) => {
          if (tick < actualMin || tick > actualMax) return null;
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--chart-grid, #E5E9ED)"
                strokeDasharray="2 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 7}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill="var(--chart-text, #4B5563)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* 座標軸 */}
        <line
          x1={padLeft}
          y1={padTop - 8}
          x2={padLeft}
          y2={padTop + plotH}
          stroke="var(--chart-axis, #C2C9D0)"
          strokeWidth="1"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke="var(--chart-axis, #C2C9D0)"
          strokeWidth="1"
        />

        {/* 長條柱狀 */}
        {data.map((item, i) => {
          const cx = getX(i);
          const dense = data.length > 8;
          const barW = data.length > 18 ? 5 : dense ? 7 : 10;
          const labelStep = data.length > 16 ? 4 : data.length > 10 ? 3 : 2;
          const showXLabel =
            !dense ||
            i === 0 ||
            i === data.length - 1 ||
            (i % labelStep === 0 && data.length - 1 - i >= 2);
          const topY = getY(item.value);
          const baseY = padTop + plotH;
          const barH = Math.max(4, baseY - topY);
          const isSelected = selectedIndex === i;
          return (
            <g
              key={item.key}
              style={{ cursor: 'pointer' }}
              onClick={() => setSelectedIndex(isSelected ? null : i)}
            >
              {/* 加寬觸控熱區，方便手機手指點擊檢視 */}
              <rect
                x={cx - Math.max(barW, 14) / 2}
                y={padTop}
                width={Math.max(barW, 14)}
                height={plotH}
                fill="transparent"
              />
              <rect
                x={cx - barW / 2}
                y={topY}
                width={barW}
                height={barH}
                fill={item.color}
                opacity={selectedIndex === null || isSelected ? 1 : 0.45}
                rx="2"
              />
              {(isSelected || (showValueLabels && !dense)) && (
                <text
                  x={cx}
                  y={topY - 6}
                  textAnchor="middle"
                  fontSize={isSelected ? '10.5' : '9.5'}
                  fontWeight={isSelected ? '700' : '500'}
                  fill="var(--chart-text, #374151)"
                >
                  {Math.round(item.value)}
                </text>
              )}
              {showXLabel && (
                <text
                  x={cx}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize={dense ? '9.5' : '10.5'}
                  fontWeight={isSelected ? '700' : '400'}
                  fill="var(--chart-text, #374151)"
                >
                  {item.label}
                </text>
              )}
            </g>
          );
        })}

        {/* 淺藍色移動平均趨勢線 */}
        {trendPoints.length > 1 && (
          <>
            <path
              d={trendPath}
              fill="none"
              stroke="#9FDDF7"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {trendPoints.map((pt, i) => (
              <circle
                key={`tp-${i}`}
                cx={pt.x}
                cy={pt.y}
                r="2.4"
                fill="#FFFFFF"
                stroke="#85D2F4"
                strokeWidth="1.6"
              />
            ))}
          </>
        )}
      </svg>

      {activeItem && (
        <div
          data-html2canvas-ignore="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 10px',
            marginBottom: 8,
            borderRadius: 10,
            background: 'rgba(59, 122, 110, 0.08)',
            fontSize: 12.5,
            color: 'var(--text-primary, #111827)',
          }}
        >
          <span>
            <span
              className="bucket-dot"
              style={{
                backgroundColor: activeItem.color,
                display: 'inline-block',
                marginRight: 6,
              }}
            />
            <strong>{activeItem.label}</strong>：{Math.round(activeItem.value)}
          </span>
          <button
            type="button"
            onClick={() => setSelectedIndex(null)}
            style={{
              background: 'none',
              border: 'none',
              color: '#6B7280',
              cursor: 'pointer',
              fontSize: 12,
            }}
            aria-label="關閉數值提示"
          >
            ✕
          </button>
        </div>
      )}

      {/* 下方四格區間百分比卡片 */}
      <div className="bucket-grid">
        {buckets.map((bucket) => (
          <div
            key={bucket.label}
            className="bucket-card"
            style={{ backgroundColor: bucket.softBg }}
          >
            <div className="bucket-percent" style={{ color: bucket.textColor }}>
              {bucket.percent}%
            </div>
            <div className="bucket-label" style={{ color: bucket.textColor }}>
              <span
                className="bucket-dot"
                style={{ backgroundColor: bucket.dotColor }}
              />
              {bucket.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
