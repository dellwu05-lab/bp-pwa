'use client';

import React from 'react';
import { ChartPoint } from '@/lib/bpClassification';

interface BpDualLineChartProps {
  points: ChartPoint[];
  sysNormalMax: number;
  diaLowMax: number;
}

export function BpDualLineChart({
  points,
  sysNormalMax,
  diaLowMax,
}: BpDualLineChartProps) {
  const width = 340;
  const height = 178;
  const padLeft = 34;
  const padRight = 16;
  const padTop = 22;
  const padBottom = 26;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allVals = points.flatMap((p) => [p.sys, p.dia]);
  const maxData = allVals.length ? Math.max(...allVals) : 140;
  const minData = allVals.length ? Math.min(...allVals) : 60;

  const yMin = Math.min(60, Math.floor((minData - 10) / 20) * 20);
  const yMax = Math.max(140, Math.ceil((maxData + 12) / 20) * 20);
  const yTicks: number[] = [];
  const step = yMax - yMin > 100 ? 30 : 20;
  for (let v = yMin; v <= yMax; v += step) {
    yTicks.push(v);
  }

  const getY = (val: number) => {
    const ratio = (val - yMin) / (yMax - yMin || 1);
    return padTop + plotH - ratio * plotH;
  };

  const getX = (index: number) => {
    if (points.length <= 1) return padLeft + plotW / 2;
    const innerPad = 18;
    const usableW = plotW - innerPad * 2;
    return padLeft + innerPad + (index / (points.length - 1)) * usableW;
  };

  const sysPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.sys).toFixed(1)}`)
    .join(' ');

  const diaPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(p.dia).toFixed(1)}`)
    .join(' ');

  const bandTop = getY(Math.min(yMax, sysNormalMax));
  const bandBottom = getY(Math.max(yMin, diaLowMax));

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="收縮壓與舒張壓雙折線趨勢圖"
      >
        <defs>
          <pattern
            id="bpSafeStripe"
            width="6"
            height="4"
            patternUnits="userSpaceOnUse"
          >
            <rect width="6" height="4" fill="#EEF4EA" />
            <line x1="0" y1="2" x2="6" y2="2" stroke="#D7E5D0" strokeWidth="1.2" />
          </pattern>
        </defs>

        {/* 安全血壓區間淺綠條紋背景 */}
        {bandBottom > bandTop && (
          <rect
            x={padLeft}
            y={bandTop}
            width={plotW}
            height={bandBottom - bandTop}
            fill="url(#bpSafeStripe)"
            rx="2"
          />
        )}

        {/* 水平虛線網格與 Y 軸刻度 */}
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#E5E9ED"
                strokeDasharray="2 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 7}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill="#4B5563"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* X 與 Y 軸基準線 */}
        <line
          x1={padLeft}
          y1={padTop - 4}
          x2={padLeft}
          y2={padTop + plotH}
          stroke="#C2C9D0"
          strokeWidth="1"
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke="#C2C9D0"
          strokeWidth="1"
        />

        {/* 折線 */}
        {points.length > 1 && (
          <>
            <path
              d={sysPath}
              fill="none"
              stroke="#F48C2A"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={diaPath}
              fill="none"
              stroke="#35C759"
              strokeWidth="3.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}

        {/* 節點與數值標籤 */}
        {points.map((p, i) => {
          const cx = getX(i);
          const cySys = getY(p.sys);
          const cyDia = getY(p.dia);
          const dense = points.length > 8;
          const labelStep = points.length > 16 ? 4 : points.length > 10 ? 3 : 2;
          const showXLabel =
            !dense ||
            i === 0 ||
            i === points.length - 1 ||
            (i % labelStep === 0 && points.length - 1 - i >= 2);
          const showVal = showXLabel;
          return (
            <g key={`${p.timestamp}-${i}`}>
              {showVal && (
                <text
                  x={cx}
                  y={cySys - (dense ? 8 : 11)}
                  textAnchor="middle"
                  fontSize={dense ? '8.5' : '9.5'}
                  fontWeight="500"
                  fill="#374151"
                >
                  {dense ? Math.round(p.sys) : p.sys.toFixed(1)}
                </text>
              )}
              <circle
                cx={cx}
                cy={cySys}
                r={dense ? '3.6' : '5.6'}
                fill="#FFFFFF"
                stroke="#F48C2A"
                strokeWidth={dense ? '2.4' : '3.4'}
              />

              {showVal && (
                <text
                  x={cx}
                  y={cyDia - (dense ? 8 : 11)}
                  textAnchor="middle"
                  fontSize={dense ? '8.5' : '9.5'}
                  fontWeight="500"
                  fill="#374151"
                >
                  {dense ? Math.round(p.dia) : p.dia.toFixed(1)}
                </text>
              )}
              <circle
                cx={cx}
                cy={cyDia}
                r={dense ? '3.6' : '5.6'}
                fill="#FFFFFF"
                stroke="#35C759"
                strokeWidth={dense ? '2.4' : '3.4'}
              />

              {showXLabel && (
                <text
                  x={cx}
                  y={height - 7}
                  textAnchor="middle"
                  fontSize={dense ? '9.5' : '10.5'}
                  fill="#374151"
                >
                  {p.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* 圖例 */}
      <div className="dual-legend">
        <span className="dual-legend-item">
          <span className="legend-line-dot" style={{ background: '#F48C2A' }} />
          收縮壓
        </span>
        <span className="dual-legend-item">
          <span className="legend-line-dot" style={{ background: '#35C759' }} />
          舒張壓
        </span>
      </div>
    </div>
  );
}
