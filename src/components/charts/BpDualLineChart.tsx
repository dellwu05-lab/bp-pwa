'use client';

import React, { useState } from 'react';
import { ChartPoint } from '@/lib/bpClassification';
import { SkinId } from '@/lib/types';

interface BpDualLineChartProps {
  points: ChartPoint[];
  sysNormalMax: number;
  diaLowMax: number;
  skin?: SkinId;
}

const CHART_PALETTE: Record<
  SkinId,
  { sys: string; dia: string; grid: string; axis: string; text: string }
> = {
  classic: {
    sys: '#F48C2A',
    dia: '#35C759',
    grid: '#E5E9ED',
    axis: '#C2C9D0',
    text: '#374151',
  },
  ocean: {
    sys: '#F08860',
    dia: '#3CC07A',
    grid: '#BBE4EE',
    axis: '#8CC9D8',
    text: '#16455E',
  },
  cute: {
    sys: '#EB9680',
    dia: '#85C7A8',
    grid: '#F2E1E4',
    axis: '#DEC4C9',
    text: '#5A413B',
  },
  warm: {
    sys: '#D6895B',
    dia: '#89986A',
    grid: '#EAE0D2',
    axis: '#CBBCA9',
    text: '#544337',
  },
  alpine: {
    sys: '#D89050',
    dia: '#5A7F6E',
    grid: '#DFE7E6',
    axis: '#B4C3C1',
    text: '#354844',
  },
  desert: {
    sys: '#E1914D',
    dia: '#6F967B',
    grid: '#E9DCC6',
    axis: '#CBB492',
    text: '#5A4231',
  },
  aurora: {
    sys: '#FF8A50',
    dia: '#3DE39C',
    grid: 'rgba(155, 195, 215, 0.16)',
    axis: 'rgba(155, 195, 215, 0.34)',
    text: '#DCEFF7',
  },
  pixel: {
    sys: '#FF6B6B',
    dia: '#50E38C',
    grid: 'rgba(242, 223, 173, 0.2)',
    axis: '#F2DFAD',
    text: '#F9EBC4',
  },
  cyberpunk: {
    sys: '#FF6B4A',
    dia: '#20F6A8',
    grid: 'rgba(0, 240, 255, 0.14)',
    axis: 'rgba(0, 240, 255, 0.42)',
    text: '#C8F4FF',
  },
  jrpg: {
    sys: '#DF7F39',
    dia: '#4D9D5B',
    grid: 'rgba(176, 145, 92, 0.22)',
    axis: '#B99860',
    text: '#5A4329',
  },
  rhythm: {
    sys: '#FF7852',
    dia: '#37F69A',
    grid: 'rgba(178, 152, 240, 0.16)',
    axis: 'rgba(178, 152, 240, 0.35)',
    text: '#E6DCFF',
  },
};

export function BpDualLineChart({
  points,
  sysNormalMax,
  diaLowMax,
  skin = 'classic',
}: BpDualLineChartProps) {
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const activePoint =
    selectedIndex !== null && selectedIndex < points.length ? points[selectedIndex] : null;
  const width = 340;
  const height = 186;
  const padLeft = 34;
  const padRight = 16;
  const padTop = 26;
  const padBottom = 26;

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const palette = CHART_PALETTE[skin] || CHART_PALETTE.classic;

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

  const sysAreaPath =
    points.length > 1
      ? `${sysPath} L ${getX(points.length - 1).toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const bandTop = getY(Math.min(yMax, sysNormalMax));
  const bandMid = getY(Math.min(yMax, Math.max(yMin, 90)));
  const bandBottom = getY(Math.max(yMin, diaLowMax));

  const useAreaFill =
    skin === 'alpine' ||
    skin === 'desert' ||
    skin === 'aurora' ||
    skin === 'cyberpunk' ||
    skin === 'jrpg' ||
    skin === 'rhythm';
  const useSolidDots =
    skin === 'alpine' ||
    skin === 'desert' ||
    skin === 'aurora' ||
    skin === 'cyberpunk' ||
    skin === 'rhythm';

  // 音遊風等化器音波柱高度序列
  const eqHeights = [
    6, 12, 8, 18, 24, 14, 10, 20, 28, 16, 11, 22, 17, 9, 25, 19, 13, 21, 15, 9, 18, 26, 14, 10,
    22, 16, 8, 14, 20, 12, 7,
  ];

  return (
    <div className="chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="收縮壓與舒張壓雙折線趨勢圖"
      >
        <defs>
          <pattern id="bpSafeStripe" width="6" height="4" patternUnits="userSpaceOnUse">
            <rect width="6" height="4" fill="#EEF4EA" />
            <line x1="0" y1="2" x2="6" y2="2" stroke="#D7E5D0" strokeWidth="1.2" />
          </pattern>

          <pattern id="oceanWavePattern" width="44" height="22" patternUnits="userSpaceOnUse">
            <rect width="44" height="22" fill="#BBEAEF" fillOpacity="0.55" />
            <path
              d="M0,11 Q11,4 22,11 T44,11"
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeOpacity="0.65"
            />
            <path
              d="M0,20 Q11,14 22,20 T44,20"
              fill="none"
              stroke="#8FD6E1"
              strokeWidth="1.5"
              strokeOpacity="0.55"
            />
          </pattern>

          <linearGradient id="alpineAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#D89050" stopOpacity="0.24" />
            <stop offset="60%" stopColor="#8CA59A" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#5A7F6E" stopOpacity="0.04" />
          </linearGradient>

          <linearGradient id="desertAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E1914D" stopOpacity="0.28" />
            <stop offset="55%" stopColor="#E9C290" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#6F967B" stopOpacity="0.06" />
          </linearGradient>

          <linearGradient id="auroraAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF8A50" stopOpacity="0.34" />
            <stop offset="55%" stopColor="#28C794" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0D1A2B" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* 背景安全區間帶（依 Skin 變化風格） */}
        {skin === 'classic' && bandBottom > bandTop && (
          <rect
            x={padLeft}
            y={bandTop}
            width={plotW}
            height={bandBottom - bandTop}
            fill="url(#bpSafeStripe)"
            rx="2"
          />
        )}

        {skin === 'ocean' && bandBottom > bandTop && (
          <rect
            x={padLeft}
            y={bandTop}
            width={plotW}
            height={bandBottom - bandTop}
            fill="url(#oceanWavePattern)"
            rx="6"
          />
        )}

        {skin === 'cute' && bandBottom > bandTop && (
          <>
            <rect
              x={padLeft}
              y={bandTop}
              width={plotW}
              height={Math.max(0, bandMid - bandTop)}
              fill="#FDECEF"
              rx="4"
            />
            <rect
              x={padLeft}
              y={bandMid}
              width={plotW}
              height={Math.max(0, bandBottom - bandMid)}
              fill="#E9F6F0"
              rx="4"
            />
            <text x={width - 28} y={padTop + 6} fontSize="11" fill="#F2C85B">★</text>
            <text x={width - 17} y={padTop + 18} fontSize="9" fill="#9BC3E6">✦</text>
            <text x={padLeft + 6} y={bandBottom - 6} fontSize="10" fill="#F28F9E">♥</text>
          </>
        )}

        {skin === 'warm' && bandBottom > bandTop && (
          <>
            <rect
              x={padLeft}
              y={bandTop}
              width={plotW}
              height={Math.max(0, bandMid - bandTop)}
              fill="#F6E8D7"
              rx="3"
            />
            <rect
              x={padLeft}
              y={bandMid}
              width={plotW}
              height={Math.max(0, bandBottom - bandMid)}
              fill="#E9E9D8"
              rx="3"
            />
          </>
        )}

        {useAreaFill && sysAreaPath && (
          <path
            d={sysAreaPath}
            fill={
              skin === 'alpine'
                ? 'url(#alpineAreaGrad)'
                : skin === 'desert' || skin === 'jrpg'
                ? 'url(#desertAreaGrad)'
                : 'url(#auroraAreaGrad)'
            }
          />
        )}

        {/* 日系奇幻風：背景垂直羊皮紙細格與淡金星座連線 */}
        {skin === 'jrpg' && (
          <>
            <g stroke="#D9C59E" strokeWidth="0.8" strokeOpacity="0.65">
              {points.map((p, idx) => (
                <line
                  key={`vgrid-${p.timestamp}-${idx}`}
                  x1={getX(idx)}
                  y1={padTop}
                  x2={getX(idx)}
                  y2={padTop + plotH}
                />
              ))}
            </g>
            <g stroke="#B8924C" strokeWidth="1" strokeOpacity="0.52" fill="#D4AF62">
              <polyline points="42,58 76,38 112,48 96,76" fill="none" />
              <line x1="76" y1="38" x2="128" y2="28" />
              <circle cx="42" cy="58" r="2.2" />
              <circle cx="76" cy="38" r="2.5" />
              <circle cx="112" cy="48" r="2" />
              <circle cx="96" cy="76" r="2" />
              <circle cx="128" cy="28" r="1.8" />
              <polyline points="236,34 274,48 306,28 292,72" fill="none" />
              <circle cx="236" cy="34" r="2.2" />
              <circle cx="274" cy="48" r="2.4" />
              <circle cx="306" cy="28" r="2.2" />
              <circle cx="292" cy="72" r="2" />
              <text x="292" y="102" fontSize="13" fill="#C7A258" opacity="0.65">✦</text>
              <text x="64" y="104" fontSize="11" fill="#C7A258" opacity="0.55">✦</text>
            </g>
          </>
        )}

        {/* 二次元音遊風：中間霓虹音波等化器柱狀 */}
        {skin === 'rhythm' && (
          <g opacity="0.45">
            {eqHeights.map((h, idx) => {
              const x = padLeft + 10 + idx * ((plotW - 20) / eqHeights.length);
              const cy = padTop + plotH * 0.56;
              return (
                <rect
                  key={`eq-${idx}`}
                  x={x}
                  y={cy - h / 2}
                  width="3"
                  height={h}
                  rx="1.5"
                  fill={idx % 2 === 0 ? '#FF6E7A' : '#32F2B6'}
                />
              );
            })}
          </g>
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
                stroke={palette.grid}
                strokeDasharray={skin === 'pixel' ? '4 4' : skin === 'jrpg' ? undefined : '2 3'}
                strokeWidth="1"
              />
              <text
                x={padLeft - 7}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10.5"
                fill={palette.text}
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
          stroke={palette.axis}
          strokeWidth={skin === 'pixel' ? '2' : '1'}
        />
        <line
          x1={padLeft}
          y1={padTop + plotH}
          x2={width - padRight}
          y2={padTop + plotH}
          stroke={palette.axis}
          strokeWidth={skin === 'pixel' ? '2' : '1'}
        />

        {/* 折線 */}
        {points.length > 1 && (
          <>
            <path
              d={sysPath}
              fill="none"
              stroke={palette.sys}
              strokeWidth="3.2"
              strokeLinecap={skin === 'pixel' ? 'square' : 'round'}
              strokeLinejoin={skin === 'pixel' ? 'miter' : 'round'}
            />
            <path
              d={diaPath}
              fill="none"
              stroke={palette.dia}
              strokeWidth="3.2"
              strokeLinecap={skin === 'pixel' ? 'square' : 'round'}
              strokeLinejoin={skin === 'pixel' ? 'miter' : 'round'}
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
              {showVal && skin === 'cyberpunk' && !dense ? (
                <g>
                  <rect
                    x={cx - 17}
                    y={cySys - 22}
                    width="34"
                    height="13"
                    rx="3"
                    fill="rgba(34, 18, 28, 0.9)"
                    stroke="#FF6B4A"
                    strokeWidth="0.9"
                  />
                  <text
                    x={cx}
                    y={cySys - 12.5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#FFD3C4"
                  >
                    {p.sys.toFixed(1)}
                  </text>
                </g>
              ) : (
                showVal && (
                  <text
                    x={cx}
                    y={cySys - (dense ? 8 : 13)}
                    textAnchor="middle"
                    fontSize={dense ? '8.5' : '9.8'}
                    fontWeight="700"
                    fill={
                      skin === 'rhythm'
                        ? '#FFB59E'
                        : skin === 'jrpg'
                        ? '#7C2E14'
                        : palette.text
                    }
                  >
                    {dense ? Math.round(p.sys) : p.sys.toFixed(1)}
                  </text>
                )
              )}

              {skin === 'ocean' && !dense ? (
                <g transform={`translate(${cx - 8}, ${cySys - 8})`}>
                  <polygon
                    points="8,0.5 10.2,5.3 15.5,5.9 11.4,9.4 12.6,14.6 8,11.9 3.4,14.6 4.6,9.4 0.5,5.9 5.8,5.3"
                    fill="#F48B64"
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                </g>
              ) : skin === 'jrpg' && !dense ? (
                <g transform={`translate(${cx - 9}, ${cySys - 9})`}>
                  <polygon
                    points="9,0 11.2,5.6 17.2,5.2 12.6,9.4 16.5,14.2 10.6,12.6 9,18 7.4,12.6 1.5,14.2 5.4,9.4 0.8,5.2 6.8,5.6"
                    fill="#FFE484"
                    stroke="#C65F21"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="9" cy="9" r="2.2" fill="#FFFDF0" />
                </g>
              ) : skin === 'pixel' ? (
                <rect
                  x={cx - (dense ? 3 : 4.5)}
                  y={cySys - (dense ? 3 : 4.5)}
                  width={dense ? 6 : 9}
                  height={dense ? 6 : 9}
                  fill={palette.sys}
                  stroke="#FFF7D6"
                  strokeWidth="1.5"
                />
              ) : useSolidDots ? (
                <circle
                  cx={cx}
                  cy={cySys}
                  r={dense ? '3.4' : '5.2'}
                  fill={palette.sys}
                  stroke={
                    skin === 'aurora' || skin === 'cyberpunk' || skin === 'rhythm'
                      ? 'rgba(255, 204, 168, 0.78)'
                      : '#FFFFFF'
                  }
                  strokeWidth={
                    skin === 'aurora' || skin === 'cyberpunk' || skin === 'rhythm' ? '2' : '1.4'
                  }
                />
              ) : (
                <circle
                  cx={cx}
                  cy={cySys}
                  r={dense ? '3.6' : '5.6'}
                  fill="#FFFFFF"
                  stroke={palette.sys}
                  strokeWidth={dense ? '2.4' : '3.4'}
                />
              )}

              {showVal && skin === 'cyberpunk' && !dense ? (
                <g>
                  <rect
                    x={cx - 15}
                    y={cyDia - 22}
                    width="30"
                    height="13"
                    rx="3"
                    fill="rgba(10, 34, 38, 0.92)"
                    stroke="#20F6A8"
                    strokeWidth="0.9"
                  />
                  <text
                    x={cx}
                    y={cyDia - 12.5}
                    textAnchor="middle"
                    fontSize="8.5"
                    fontWeight="700"
                    fill="#B7FFE3"
                  >
                    {p.dia.toFixed(1)}
                  </text>
                </g>
              ) : (
                showVal && (
                  <text
                    x={cx}
                    y={cyDia - (dense ? 8 : 13)}
                    textAnchor="middle"
                    fontSize={dense ? '8.5' : '9.8'}
                    fontWeight="700"
                    fill={
                      skin === 'rhythm'
                        ? '#9AFFCE'
                        : skin === 'jrpg'
                        ? '#235F33'
                        : palette.text
                    }
                  >
                    {dense ? Math.round(p.dia) : p.dia.toFixed(1)}
                  </text>
                )
              )}

              {skin === 'ocean' && !dense ? (
                <g transform={`translate(${cx - 7}, ${cyDia - 7})`}>
                  <circle cx="7" cy="7" r="6.6" fill="#3CC07A" />
                  <path
                    d="M7,11.8 C3.6,10.5 2.4,6.8 3.8,4.3 C5.2,2.4 8.8,2.4 10.2,4.3 C11.6,6.8 10.4,10.5 7,11.8 Z"
                    fill="#FCE6C9"
                    stroke="#D9A87E"
                    strokeWidth="0.9"
                  />
                  <line x1="7" y1="11.2" x2="5" y2="4.2" stroke="#D9A87E" strokeWidth="0.7" />
                  <line x1="7" y1="11.2" x2="7" y2="3.6" stroke="#D9A87E" strokeWidth="0.7" />
                  <line x1="7" y1="11.2" x2="9" y2="4.2" stroke="#D9A87E" strokeWidth="0.7" />
                </g>
              ) : skin === 'jrpg' && !dense ? (
                <g transform={`translate(${cx - 9}, ${cyDia - 9})`}>
                  <polygon
                    points="9,0 11.2,5.6 17.2,5.2 12.6,9.4 16.5,14.2 10.6,12.6 9,18 7.4,12.6 1.5,14.2 5.4,9.4 0.8,5.2 6.8,5.6"
                    fill="#CCF7BE"
                    stroke="#388948"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  />
                  <circle cx="9" cy="9" r="2.2" fill="#F6FFF4" />
                </g>
              ) : skin === 'pixel' ? (
                <rect
                  x={cx - (dense ? 3 : 4.5)}
                  y={cyDia - (dense ? 3 : 4.5)}
                  width={dense ? 6 : 9}
                  height={dense ? 6 : 9}
                  fill={palette.dia}
                  stroke="#FFF7D6"
                  strokeWidth="1.5"
                />
              ) : useSolidDots ? (
                <circle
                  cx={cx}
                  cy={cyDia}
                  r={dense ? '3.4' : '5.2'}
                  fill={palette.dia}
                  stroke={
                    skin === 'aurora' || skin === 'cyberpunk' || skin === 'rhythm'
                      ? 'rgba(155, 255, 214, 0.78)'
                      : '#FFFFFF'
                  }
                  strokeWidth={
                    skin === 'aurora' || skin === 'cyberpunk' || skin === 'rhythm' ? '2' : '1.4'
                  }
                />
              ) : (
                <circle
                  cx={cx}
                  cy={cyDia}
                  r={dense ? '3.6' : '5.6'}
                  fill="#FFFFFF"
                  stroke={palette.dia}
                  strokeWidth={dense ? '2.4' : '3.4'}
                />
              )}

              {showXLabel && (
                <text
                  x={cx}
                  y={height - 7}
                  textAnchor="middle"
                  fontSize={dense ? '9.5' : '10.5'}
                  fontWeight={selectedIndex === i ? '700' : '400'}
                  fill={palette.text}
                >
                  {p.label}
                </text>
              )}

              {/* 手機友善加寬觸控熱區，點擊可檢視該日確切血壓與心率 */}
              <rect
                x={cx - 12}
                y={padTop}
                width={24}
                height={plotH}
                fill="transparent"
                style={{ cursor: 'pointer' }}
                onClick={() => setSelectedIndex(selectedIndex === i ? null : i)}
              />
            </g>
          );
        })}
      </svg>

      {activePoint && (
        <div
          data-html2canvas-ignore="true"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '6px 10px',
            marginBottom: 6,
            borderRadius: 10,
            background: 'rgba(59, 122, 110, 0.08)',
            fontSize: 12.5,
            color: 'var(--text-primary, #111827)',
          }}
        >
          <span>
            <strong>{activePoint.label}</strong>：收縮壓{' '}
            <strong style={{ color: palette.sys }}>{activePoint.sys}</strong> / 舒張壓{' '}
            <strong style={{ color: palette.dia }}>{activePoint.dia}</strong> mmHg · 心率{' '}
            <strong>{activePoint.pulse}</strong> bpm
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
            aria-label="關閉折線數值提示"
          >
            ✕
          </button>
        </div>
      )}

      {/* 圖例 */}
      <div className="dual-legend">
        <span className="dual-legend-item">
          <span className="legend-line-dot" style={{ background: palette.sys }} />
          收縮壓
        </span>
        <span className="dual-legend-item">
          <span className="legend-line-dot" style={{ background: palette.dia }} />
          舒張壓
        </span>
      </div>
    </div>
  );
}
