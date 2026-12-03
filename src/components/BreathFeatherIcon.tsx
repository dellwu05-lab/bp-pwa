'use client';

import React from 'react';

interface BreathFeatherIconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

/**
 * 柔和清風搭配羽毛的「呼吸」專屬圖示（統一取代肺部圖案，自動繼承各主題色）
 */
export function BreathFeatherIcon({
  size = 22,
  color = 'currentColor',
  strokeWidth = 1.9,
}: BreathFeatherIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* 上方微風捲流 */}
      <path
        d="M4.5 10.5H12.2C14.1 10.5 15.2 9.2 15.2 7.8C15.2 6.3 14 5.3 12.6 5.3C11.4 5.3 10.5 6.1 10.4 7.1"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 中央氣流銜接羽毛主軸 */}
      <path
        d="M3.5 14.4H14.6C17.4 14.4 20.5 12.1 23.2 7.2"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* 輕盈羽毛輪廓 */}
      <path
        d="M15.4 13.8C15.8 9.9 18.6 6.4 23.6 5.2C23.4 10.2 20.8 14.2 16.2 14.6"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        fill={color}
        fillOpacity="0.16"
      />
      {/* 下方迴旋氣流 */}
      <path
        d="M6.2 18.2H16.6C18.6 18.2 19.9 19.5 19.9 21C19.9 22.5 18.6 23.6 17.2 23.6C15.9 23.6 15 22.8 14.9 21.8"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
