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
  if (skin === 'alpine') return <AlpineTopBgArt />;
  if (skin === 'aurora') return <AuroraTopBgArt />;
  return null;
}

/**
 * 高山與苔原：頂部山脈積雪與松樹林背景裝飾
 */
export function AlpineTopBgArt() {
  return (
    <div className="skin-bg-art alpine-top-art" aria-hidden="true">
      <svg viewBox="0 0 440 260" width="100%" height="100%" preserveAspectRatio="none">
        {/* 遠山與等高線 */}
        <path
          d="M0,128 L65,76 L122,108 L195,58 L270,104 L345,52 L440,102 L440,260 L0,260 Z"
          fill="#CFDAD9"
          opacity="0.6"
        />
        <path
          d="M0,152 L88,98 L166,134 L250,86 L332,126 L440,80 L440,260 L0,260 Z"
          fill="#B6C6C3"
          opacity="0.5"
        />
        {/* 山頂白雪高光 */}
        <polygon points="195,58 175,78 194,74 214,82" fill="#FFFFFF" opacity="0.8" />
        <polygon points="345,52 325,74 348,69 366,78" fill="#FFFFFF" opacity="0.82" />
        {/* 左右側松樹剪影 */}
        <g fill="#3E5C4E" opacity="0.72">
          <polygon points="12,118 0,156 24,156" />
          <polygon points="12,134 -2,178 26,178" />
          <polygon points="34,136 22,172 46,172" />
          <polygon points="424,108 408,152 440,152" />
          <polygon points="424,126 404,176 444,176" />
          <polygon points="398,136 384,174 412,174" />
        </g>
      </svg>
    </div>
  );
}

/**
 * 高山與苔原：血壓卡片內的雪山手繪線條與左下高山雪絨花/松果點綴
 */
export function AlpineCardArt() {
  return (
    <div className="card-corner-art" aria-hidden="true">
      {/* 右上雪山素描 */}
      <svg className="alpine-card-peak" viewBox="0 0 180 70" width="168" height="64">
        <path
          d="M8,64 L54,28 L82,46 L118,12 L152,44 L176,34"
          fill="none"
          stroke="#B5C4C2"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path d="M118,12 L106,36 L118,30 L132,38 Z" fill="#E3ECEB" opacity="0.85" />
        <path d="M54,28 L44,44 L55,40 L64,46 Z" fill="#E3ECEB" opacity="0.75" />
      </svg>
      {/* 左下松果與高山小白花 */}
      <svg className="alpine-card-flora" viewBox="0 0 110 74" width="96" height="64">
        <path d="M6,68 C16,52 24,42 36,30" fill="none" stroke="#6E8778" strokeWidth="1.6" />
        <circle cx="24" cy="24" r="3.4" fill="#E8C96D" />
        <g fill="#FFFFFF" stroke="#9AAFA3" strokeWidth="0.9">
          <ellipse cx="24" cy="17" rx="2.5" ry="5" />
          <ellipse cx="24" cy="31" rx="2.5" ry="5" />
          <ellipse cx="17" cy="24" rx="5" ry="2.5" />
          <ellipse cx="31" cy="24" rx="5" ry="2.5" />
        </g>
        <ellipse cx="44" cy="60" rx="10" ry="7" transform="rotate(-24 44 60)" fill="#8B684E" stroke="#684B36" strokeWidth="1.2" />
        <path d="M60,68 C70,60 80,55 96,52" fill="none" stroke="#6E8778" strokeWidth="1.5" />
        <ellipse cx="76" cy="59" rx="5" ry="2.2" transform="rotate(-25 76 59)" fill="#7E9B87" />
        <ellipse cx="86" cy="55" rx="5" ry="2.2" transform="rotate(-20 86 55)" fill="#7E9B87" />
      </svg>
    </div>
  );
}

/**
 * 沙漠與綠洲：血壓卡片上的沙紋、蘆薈葉與小仙人掌點綴
 */
export function DesertCardArt() {
  return (
    <div className="card-corner-art" aria-hidden="true">
      {/* 右上棕櫚/沙漠葉影 */}
      <svg className="desert-card-palm" viewBox="0 0 84 84" width="70" height="70">
        <path d="M84,12 C62,14 44,24 28,36 C48,26 66,22 84,22 Z" fill="#7D967A" opacity="0.65" />
        <path d="M84,26 C64,30 48,40 34,54 C52,44 68,38 84,36 Z" fill="#6E896B" opacity="0.6" />
        <path d="M84,40 C68,46 56,56 46,68 C60,58 72,52 84,50 Z" fill="#88A184" opacity="0.55" />
      </svg>
      {/* 左下蘆薈與沙波 */}
      <svg className="desert-card-aloe" viewBox="0 0 96 68" width="84" height="60">
        <path d="M0,52 Q24,42 48,54 T96,52 L96,68 L0,68 Z" fill="#EBD3B0" opacity="0.65" />
        <path d="M6,52 C2,34 8,20 18,8 C16,24 14,38 14,52 Z" fill="#6E947A" />
        <path d="M12,52 C14,36 22,26 32,18 C26,32 22,42 20,52 Z" fill="#85AA8E" />
        <path d="M4,52 C-2,40 0,28 6,18 C6,32 8,42 10,52 Z" fill="#5D8269" />
      </svg>
    </div>
  );
}

/**
 * 沙漠與綠洲：晨間金沙日出 / 睡前晚霞沙丘小景
 */
export function DesertPeriodArt({ mode }: { mode: 'morning' | 'bedtime' }) {
  if (mode === 'morning') {
    return (
      <svg className="period-bg-svg" viewBox="0 0 180 96" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="112" cy="28" r="11" fill="#F2AE52" opacity="0.85" />
        <circle cx="112" cy="28" r="17" fill="#FAD48B" opacity="0.35" />
        <path d="M0,74 Q54,54 114,72 T180,66 L180,96 L0,96 Z" fill="#DFAA68" opacity="0.58" />
        <path d="M84,96 Q130,62 180,74 L180,96 Z" fill="#CA8C4C" opacity="0.52" />
      </svg>
    );
  }
  return (
    <svg className="period-bg-svg" viewBox="0 0 180 96" preserveAspectRatio="none" aria-hidden="true">
      <path d="M114,16 A10,10 0 1,0 126,30 A8,8 0 1,1 114,16 Z" fill="#FDE7A8" />
      <circle cx="136" cy="18" r="1.4" fill="#FFF2C6" opacity="0.85" />
      <circle cx="152" cy="28" r="1.1" fill="#FFF2C6" opacity="0.7" />
      <path d="M0,78 Q60,58 124,76 T180,68 L180,96 L0,96 Z" fill="#46445B" opacity="0.68" />
      <path d="M96,96 Q138,66 180,78 L180,96 Z" fill="#323348" opacity="0.72" />
    </svg>
  );
}

/**
 * 極光與星空：深邃星空、翠綠與夢幻紫極光帶、流星與寒帶松林剪影
 */
export function AuroraTopBgArt() {
  return (
    <div className="skin-bg-art aurora-top-art" aria-hidden="true">
      <svg viewBox="0 0 440 420" width="100%" height="100%" preserveAspectRatio="none">
        <defs>
          <radialGradient id="auroraGreenGlow" cx="62%" cy="32%" r="55%">
            <stop offset="0%" stopColor="#2EE5A8" stopOpacity="0.46" />
            <stop offset="55%" stopColor="#1B8A80" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#0B1320" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="auroraVioletGlow" cx="22%" cy="28%" r="48%">
            <stop offset="0%" stopColor="#925FF0" stopOpacity="0.42" />
            <stop offset="60%" stopColor="#462F82" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#0B1320" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="440" height="420" fill="url(#auroraGreenGlow)" />
        <rect width="440" height="420" fill="url(#auroraVioletGlow)" />
        {/* 極光流動波帶 */}
        <path
          d="M-20,175 Q95,95 215,135 T460,82"
          fill="none"
          stroke="#46F0B4"
          strokeWidth="36"
          strokeOpacity="0.14"
          strokeLinecap="round"
        />
        <path
          d="M-10,210 Q130,130 260,168 T455,118"
          fill="none"
          stroke="#A876FF"
          strokeWidth="28"
          strokeOpacity="0.15"
          strokeLinecap="round"
        />
        {/* 流星與點點繁星 */}
        <line x1="278" y1="36" x2="228" y2="68" stroke="#E0F9FF" strokeWidth="1.6" strokeOpacity="0.85" strokeLinecap="round" />
        <circle cx="278" cy="36" r="2" fill="#FFFFFF" />
        <circle cx="52" cy="48" r="1.3" fill="#FFFFFF" opacity="0.8" />
        <circle cx="122" cy="24" r="1.1" fill="#D5F6FF" opacity="0.7" />
        <circle cx="348" cy="44" r="1.4" fill="#FFFFFF" opacity="0.85" />
        <circle cx="394" cy="96" r="1.2" fill="#D5F6FF" opacity="0.75" />
        <circle cx="88" cy="112" r="1" fill="#FFFFFF" opacity="0.65" />
        <circle cx="298" cy="108" r="1.2" fill="#A6FFE4" opacity="0.8" />
        {/* 寒帶針葉林剪影 */}
        <g fill="#08111D" opacity="0.85">
          <polygon points="18,320 0,385 36,385" />
          <polygon points="48,336 30,395 66,395" />
          <polygon points="418,318 398,386 438,386" />
          <polygon points="386,338 368,396 404,396" />
        </g>
      </svg>
    </div>
  );
}

/**
 * 極光與星空：晨間微曦 / 睡前極光星空小景
 */
export function AuroraPeriodArt({ mode }: { mode: 'morning' | 'bedtime' }) {
  if (mode === 'morning') {
    return (
      <svg className="period-bg-svg" viewBox="0 0 180 96" preserveAspectRatio="none" aria-hidden="true">
        <circle cx="144" cy="58" r="14" fill="#FFE09C" opacity="0.92" />
        <circle cx="144" cy="58" r="24" fill="#FBB95C" opacity="0.32" />
        <line x1="120" y1="18" x2="102" y2="30" stroke="#FFF4D6" strokeWidth="1.2" opacity="0.7" />
        <path d="M0,76 Q62,62 126,78 T180,70 L180,96 L0,96 Z" fill="#1D2638" opacity="0.7" />
      </svg>
    );
  }
  return (
    <svg className="period-bg-svg" viewBox="0 0 180 96" preserveAspectRatio="none" aria-hidden="true">
      <path d="M100,12 Q128,28 156,16" fill="none" stroke="#3CE39B" strokeWidth="14" strokeOpacity="0.24" strokeLinecap="round" />
      <path d="M144,34 A11,11 0 1,0 158,50 A8.5,8.5 0 1,1 144,34 Z" fill="#E6F2FF" opacity="0.92" />
      <circle cx="118" cy="20" r="1.2" fill="#FFFFFF" opacity="0.8" />
      <circle cx="132" cy="34" r="1.1" fill="#A6FFE4" opacity="0.8" />
      <path d="M0,78 Q60,64 122,78 T180,70 L180,96 L0,96 Z" fill="#0B1424" opacity="0.78" />
    </svg>
  );
}

/**
 * 像素復古 RPG：HP 愛心血條與 LV 狀態列
 */
export function PixelRpgStatusBar() {
  return (
    <div className="pixel-rpg-hud" aria-hidden="true">
      <div className="pixel-hearts">
        {[0, 1, 2].map((idx) => (
          <svg key={idx} viewBox="0 0 12 11" width="14" height="13" shapeRendering="crispEdges">
            <rect x="2" y="0" width="3" height="2" fill="#E84C5E" />
            <rect x="7" y="0" width="3" height="2" fill="#E84C5E" />
            <rect x="0" y="2" width="12" height="3" fill="#E84C5E" />
            <rect x="1" y="5" width="10" height="2" fill="#E84C5E" />
            <rect x="3" y="7" width="6" height="2" fill="#E84C5E" />
            <rect x="5" y="9" width="2" height="2" fill="#E84C5E" />
            <rect x="2" y="2" width="2" height="2" fill="#FF9AA6" />
          </svg>
        ))}
      </div>
      <span className="pixel-hp-label">HP STATUS · LV.99</span>
    </div>
  );
}

/**
 * 賽博朋克：霓虹粉＋賽博青雙側光軌與機甲角標
 */
export function CyberpunkCardFrameArt() {
  return (
    <div className="card-corner-art" aria-hidden="true">
      <span className="cyber-corner tl" />
      <span className="cyber-corner br" />
    </div>
  );
}

/**
 * 賽博朋克 & 二次元音遊：英雄數值旁的霓虹心電脈衝波
 */
export function NeonEcgWave({ variant }: { variant: 'cyberpunk' | 'rhythm' }) {
  return (
    <svg
      className={`neon-ecg-svg ${variant}`}
      viewBox="0 0 100 28"
      width="86"
      height="24"
      aria-hidden="true"
    >
      <path
        d="M2,15 L22,15 L28,15 L34,4 L41,24 L48,9 L54,18 L60,15 L98,15"
        fill="none"
        stroke={variant === 'cyberpunk' ? '#FF6B4A' : '#FF725E'}
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M52,15 L64,15 L70,6 L76,22 L82,11 L87,15 L98,15"
        fill="none"
        stroke="#2CF5A5"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 日系奇幻冒險：精緻巴洛克古典金框四角捲草雕花
 */
export function JrpgFiligreeCorners() {
  const cornerPath = (
    <>
      <path
        d="M3,44 L3,11 Q3,3 11,3 L44,3"
        fill="none"
        stroke="#A47E3C"
        strokeWidth="2.4"
      />
      <path
        d="M7,38 L7,13 Q7,7 13,7 L38,7"
        fill="none"
        stroke="#DFBD72"
        strokeWidth="1.4"
      />
      {/* 捲草雕花葉片 */}
      <path
        d="M8,8 C16,8 22,12 24,18 C18,16 14,19 14,24 C10,20 8,15 8,8 Z"
        fill="#E5C57A"
        stroke="#9A7432"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <path
        d="M12,30 C16,28 21,23 23,19 C20,27 15,32 10,36"
        fill="none"
        stroke="#B68E45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M30,12 C28,16 23,21 19,23 C27,20 32,15 36,10"
        fill="none"
        stroke="#B68E45"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="11.5" cy="11.5" r="2.6" fill="#FFF3C6" stroke="#9A7432" strokeWidth="1" />
      <circle cx="29" cy="9.5" r="1.6" fill="#DFBD72" />
      <circle cx="9.5" cy="29" r="1.6" fill="#DFBD72" />
    </>
  );

  return (
    <div className="card-corner-art" aria-hidden="true">
      <svg className="jrpg-corner tl" viewBox="0 0 48 48" width="44" height="44">
        {cornerPath}
      </svg>
      <svg
        className="jrpg-corner tr"
        viewBox="0 0 48 48"
        width="44"
        height="44"
        style={{ transform: 'scaleX(-1)' }}
      >
        {cornerPath}
      </svg>
      <svg
        className="jrpg-corner bl"
        viewBox="0 0 48 48"
        width="44"
        height="44"
        style={{ transform: 'scaleY(-1)' }}
      >
        {cornerPath}
      </svg>
      <svg
        className="jrpg-corner br"
        viewBox="0 0 48 48"
        width="44"
        height="44"
        style={{ transform: 'scale(-1, -1)' }}
      >
        {cornerPath}
      </svg>
    </div>
  );
}

/**
 * 日系奇幻冒險：血壓數值兩側的金色小精靈羽翼與愛心點綴
 */
export function JrpgFairyWing({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 46 24"
      width="38"
      height="20"
      style={{ transform: flip ? 'scaleX(-1)' : undefined, flexShrink: 0 }}
      aria-hidden="true"
    >
      {/* 小金色愛心 */}
      <path
        d="M5.5,14.5 C3.5,12.5 1.5,11 1.8,9.2 C2,7.9 3.4,7.4 4.5,8.3 C5.1,8.8 5.4,9.2 5.5,9.5 C5.6,9.2 5.9,8.8 6.5,8.3 C7.6,7.4 9,7.9 9.2,9.2 C9.5,11 7.5,12.5 5.5,14.5 Z"
        fill="#E9C373"
        stroke="#A47B34"
        strokeWidth="0.9"
      />
      {/* 展開的雙層金色小羽翼 */}
      <path
        d="M42,18 C32,20 20,15 13,5 C21,7 28,10 34,12 C27,6 22,3 17,2.5 C27,3.5 36,9 42,15 Z"
        fill="#F5DA95"
        stroke="#A97F36"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M40,18.5 C31,19.5 23,17 17,12 C24,13 31,14.5 38,16.5 Z"
        fill="#E5BC66"
        stroke="#A97F36"
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 二次元電競音遊：霓虹漂浮音符與星芒裝飾
 */
export function RhythmNotesArt() {
  return (
    <div className="card-corner-art" aria-hidden="true">
      <span className="rhythm-note n1">♪</span>
      <span className="rhythm-note n2">♫</span>
      <span className="rhythm-note n3">✦</span>
      <span className="rhythm-note n4">✦</span>
    </div>
  );
}
