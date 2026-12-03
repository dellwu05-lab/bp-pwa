'use client';

import React from 'react';
import { SkinId } from '@/lib/types';

/**
 * 海洋與沙灘：頁面頂部右側的沙灘、白色浪花、棕櫚葉、貝殼與海星背景裝飾
 */
export function OceanTopCornerArt() {
  return (
    <div className="skin-bg-art ocean-top-art" aria-hidden="true">
      <svg viewBox="0 0 440 240" width="100%" height="100%" preserveAspectRatio="none">
        {/* 右上沙灘區塊與白色浪花邊緣 */}
        <path
          d="M250,0 L440,0 L440,215 C385,175 370,130 335,88 C302,48 272,30 250,0 Z"
          fill="#F6DFBE"
        />
        <path
          d="M242,0 C266,34 295,52 329,92 C365,135 382,182 440,223"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="10"
          strokeLinecap="round"
          opacity="0.88"
        />
        <path
          d="M228,0 C252,38 282,58 318,98 C355,140 374,188 440,232"
          fill="none"
          stroke="#DFF7FA"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* 棕櫚葉 */}
        <g transform="translate(352, -8)">
          <path d="M88,8 C52,14 26,34 6,58 C34,42 58,28 88,18 Z" fill="#4E8C46" />
          <path d="M88,16 C56,30 32,54 18,82 C44,60 66,42 88,26 Z" fill="#5D9E52" />
          <path d="M88,24 C66,46 52,72 44,102 C64,76 76,54 88,34 Z" fill="#467E3F" />
          <path d="M88,4 C56,2 30,10 2,26 C32,18 58,14 88,12 Z" fill="#6AA85B" />
        </g>
        {/* 粉橘扇貝 */}
        <g transform="translate(362, 74) rotate(-14)">
          <path
            d="M16,28 C6,24 2,14 6,7 C10,2 22,2 26,7 C30,14 26,24 16,28 Z"
            fill="#F9DCD1"
            stroke="#DC9F8F"
            strokeWidth="1.5"
          />
          <line x1="16" y1="27" x2="10" y2="7" stroke="#E4AFA0" strokeWidth="1.2" />
          <line x1="16" y1="27" x2="16" y2="5" stroke="#E4AFA0" strokeWidth="1.2" />
          <line x1="16" y1="27" x2="22" y2="7" stroke="#E4AFA0" strokeWidth="1.2" />
        </g>
        {/* 珊瑚海星 */}
        <g transform="translate(392, 102) rotate(12)">
          <polygon
            points="16,2 20,11 30,12 22,19 25,29 16,23 7,29 10,19 2,12 12,11"
            fill="#F2855E"
            stroke="#D6623B"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="15" r="2.2" fill="#FAD2C2" />
        </g>
      </svg>
    </div>
  );
}

/**
 * 海洋與沙灘：底部導覽列下方的金黃沙灘、浪花與海星裝飾
 */
export function OceanBottomBeachArt() {
  return (
    <div className="ocean-nav-decor" aria-hidden="true">
      <svg viewBox="0 0 440 86" width="100%" height="100%" preserveAspectRatio="none">
        {/* 白色浪花頂線 */}
        <path
          d="M0,18 Q55,4 115,16 T235,14 T355,18 T440,12 L440,86 L0,86 Z"
          fill="#FFFFFF"
          opacity="0.88"
        />
        <path
          d="M0,24 Q60,12 120,22 T240,20 T360,24 T440,18 L440,86 L0,86 Z"
          fill="#F6DFBE"
        />
        {/* 左側小海星 */}
        <g transform="translate(8, 36) scale(0.85) rotate(-14)">
          <polygon
            points="16,2 20,11 30,12 22,19 25,29 16,23 7,29 10,19 2,12 12,11"
            fill="#F2855E"
            stroke="#D4653F"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
        </g>
        {/* 右側棕櫚葉角 */}
        <g transform="translate(378, 32)">
          <path d="M62,54 C40,34 22,22 2,18 C22,30 38,42 52,54 Z" fill="#5D9E52" />
          <path d="M62,54 C48,28 38,14 24,2 C34,20 44,36 56,54 Z" fill="#467E3F" />
        </g>
      </svg>
    </div>
  );
}

/**
 * 海洋與沙灘：血壓卡片上的水滴微點綴
 */
export function OceanCardDroplets() {
  return (
    <div className="ocean-droplets" aria-hidden="true">
      <span className="drop d1" />
      <span className="drop d2" />
      <span className="drop d3" />
      <span className="drop d4" />
    </div>
  );
}

/**
 * 海洋與沙灘：晨間日出海浪 / 睡前星空海洋小景
 */
export function OceanPeriodArt({ mode }: { mode: 'morning' | 'bedtime' }) {
  if (mode === 'morning') {
    return (
      <svg className="period-bg-svg" viewBox="0 0 180 90" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="142" cy="54" r="18" fill="#FBB946" opacity="0.88" />
        <circle cx="142" cy="54" r="24" fill="#FDE18E" opacity="0.35" />
        <path d="M0,62 Q45,54 90,62 T180,60 L180,90 L0,90 Z" fill="#8CD7DA" opacity="0.65" />
        <path d="M0,72 Q50,66 105,74 T180,70 L180,90 L0,90 Z" fill="#63BDC9" opacity="0.55" />
      </svg>
    );
  }
  return (
    <svg className="period-bg-svg" viewBox="0 0 180 90" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="132" cy="20" r="1.4" fill="#FFF7CC" opacity="0.8" />
      <circle cx="158" cy="16" r="1.1" fill="#FFF7CC" opacity="0.7" />
      <circle cx="118" cy="34" r="1.2" fill="#FFF7CC" opacity="0.6" />
      <path
        d="M148,24 A12,12 0 1,0 162,40 A9.5,9.5 0 1,1 148,24 Z"
        fill="#FFF3C2"
      />
      <path d="M0,66 Q45,58 90,66 T180,62 L180,90 L0,90 Z" fill="#2A658E" opacity="0.65" />
      <path d="M0,76 Q55,70 110,77 T180,73 L180,90 L0,90 Z" fill="#3B82AD" opacity="0.55" />
    </svg>
  );
}

/**
 * 可愛風：趴在第一張血壓卡片頂端的瞌睡小白兔與微笑雲朵
 */
export function CuteBunnyTopper() {
  return (
    <div className="cute-bunny-topper" aria-hidden="true">
      <svg viewBox="0 0 130 56" width="116" height="50">
        {/* 微笑雲朵 */}
        <g transform="translate(68, 2)">
          <path
            d="M12,24 C6,24 3,19 5,14 C7,9 13,8 17,10 C19,5 28,4 32,9 C37,8 43,12 42,18 C42,22 38,24 34,24 Z"
            fill="#FFFFFF"
            stroke="#6C524B"
            strokeWidth="1.5"
          />
          <circle cx="19" cy="16" r="1.3" fill="#6C524B" />
          <circle cx="29" cy="16" r="1.3" fill="#6C524B" />
          <path d="M22,18 Q24,20 26,18" fill="none" stroke="#6C524B" strokeWidth="1.2" strokeLinecap="round" />
        </g>
        {/* 趴睡小白兔 */}
        <g transform="translate(8, 12)">
          {/* 耳朵 */}
          <ellipse cx="14" cy="14" rx="10" ry="5" transform="rotate(-24 14 14)" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.7" />
          <ellipse cx="15" cy="14" rx="6" ry="2.4" transform="rotate(-24 15 14)" fill="#F9C5CE" />
          <ellipse cx="32" cy="10" rx="10" ry="5" transform="rotate(24 32 10)" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.7" />
          <ellipse cx="31" cy="10" rx="6" ry="2.4" transform="rotate(24 31 10)" fill="#F9C5CE" />
          {/* 身體 */}
          <ellipse cx="52" cy="31" rx="22" ry="12" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.7" />
          <circle cx="74" cy="27" r="4.5" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.5" />
          {/* 頭 */}
          <ellipse cx="28" cy="27" rx="15" ry="13" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.7" />
          {/* 閉眼笑臉 */}
          <path d="M21,26 Q23,28 25,26" fill="none" stroke="#6C524B" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M31,26 Q33,28 35,26" fill="none" stroke="#6C524B" strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="19" cy="29" r="2.2" fill="#F9B8C2" opacity="0.75" />
          <circle cx="37" cy="29" r="2.2" fill="#F9B8C2" opacity="0.75" />
          <path d="M26,30 Q28,32 30,30" fill="none" stroke="#6C524B" strokeWidth="1.3" strokeLinecap="round" />
          {/* zZz */}
          <text x="2" y="34" fontSize="9" fontWeight="800" fill="#8C6D67">z</text>
          <text x="7" y="40" fontSize="7.5" fontWeight="800" fill="#8C6D67">z</text>
        </g>
      </svg>
    </div>
  );
}

/**
 * 可愛風：趴在「+ 添加血壓」按鈕右上角的小泰迪熊
 */
export function CuteBearButtonPeek() {
  return (
    <span className="cute-bear-peek" aria-hidden="true">
      <svg viewBox="0 0 64 42" width="54" height="36">
        <circle cx="16" cy="14" r="7" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.8" />
        <circle cx="16" cy="14" r="3.5" fill="#E8C7AE" />
        <circle cx="48" cy="14" r="7" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.8" />
        <circle cx="48" cy="14" r="3.5" fill="#E8C7AE" />
        <ellipse cx="32" cy="26" rx="20" ry="15" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.8" />
        <ellipse cx="32" cy="29" rx="8" ry="6" fill="#F4DFCE" />
        <circle cx="24" cy="24" r="2" fill="#5A3E31" />
        <circle cx="40" cy="24" r="2" fill="#5A3E31" />
        <ellipse cx="32" cy="27" rx="2.6" ry="1.8" fill="#5A3E31" />
        <circle cx="19" cy="28" r="2.6" fill="#F4A5AC" opacity="0.7" />
        <circle cx="45" cy="28" r="2.6" fill="#F4A5AC" opacity="0.7" />
        {/* 小手趴在按鈕上 */}
        <ellipse cx="14" cy="36" rx="6" ry="4.5" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
        <ellipse cx="50" cy="36" rx="6" ry="4.5" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
      </svg>
    </span>
  );
}

/**
 * 可愛風：晨間小兔 / 睡前小熊卡片貼紙
 */
export function CutePeriodSticker({ mode }: { mode: 'morning' | 'bedtime' }) {
  if (mode === 'morning') {
    return (
      <svg className="cute-period-sticker" viewBox="0 0 54 58" width="46" height="50" aria-hidden="true">
        <ellipse cx="20" cy="14" rx="5" ry="11" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.6" />
        <ellipse cx="20" cy="15" rx="2.4" ry="6.5" fill="#FBC4CE" />
        <ellipse cx="34" cy="14" rx="5" ry="11" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.6" />
        <ellipse cx="34" cy="15" rx="2.4" ry="6.5" fill="#FBC4CE" />
        <ellipse cx="27" cy="46" rx="11" ry="9" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.6" />
        <circle cx="27" cy="31" r="13" fill="#FFFFFF" stroke="#6C524B" strokeWidth="1.6" />
        <circle cx="22" cy="30" r="1.7" fill="#5A3E31" />
        <circle cx="32" cy="30" r="1.7" fill="#5A3E31" />
        <circle cx="18.5" cy="33" r="2.4" fill="#F9B5BF" opacity="0.8" />
        <circle cx="35.5" cy="33" r="2.4" fill="#F9B5BF" opacity="0.8" />
        <path d="M25,33 Q27,35 29,33" fill="none" stroke="#5A3E31" strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg className="cute-period-sticker" viewBox="0 0 56 58" width="46" height="50" aria-hidden="true">
      <text x="6" y="13" fontSize="9" fontWeight="800" fill="#7D88B8">zZ</text>
      <circle cx="17" cy="20" r="5.5" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
      <circle cx="39" cy="20" r="5.5" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
      <ellipse cx="28" cy="46" rx="12" ry="9" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
      <ellipse cx="28" cy="31" rx="13" ry="11.5" fill="#C99A78" stroke="#6B4C3B" strokeWidth="1.6" />
      <ellipse cx="28" cy="34" rx="5.5" ry="4" fill="#F4DFCE" />
      <path d="M21,29 Q23,31 25,29" fill="none" stroke="#5A3E31" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M31,29 Q33,31 35,29" fill="none" stroke="#5A3E31" strokeWidth="1.4" strokeLinecap="round" />
      <ellipse cx="28" cy="33" rx="2" ry="1.3" fill="#5A3E31" />
    </svg>
  );
}

/**
 * 根據目前 Skin 決定是否渲染頂部背景裝飾
 */
export function AppSkinBackground({ skin }: { skin: SkinId }) {
  if (skin === 'ocean') return <OceanTopCornerArt />;
  return null;
}
