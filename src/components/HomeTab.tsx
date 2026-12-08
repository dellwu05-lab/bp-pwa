'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Info,
  ChevronRight,
  ChevronDown,
  Plus,
  Share2,
  Loader2,
  Sun,
  Moon,
  CheckCircle2,
  CalendarCheck2,
  Pill,
  Palette,
  AlertTriangle,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  ChartRange,
  PULSE_LEVEL_META,
  buildHomeSeries,
  classifyDia,
  classifyPulse,
  classifySys,
  compute722Progress,
  computeMedicationComparison,
  computeMorningBedtimeComparison,
  computePercentages,
  isHypertensiveCrisis,
} from '@/lib/bpClassification';
import {
  BpLevel,
  BpRecord,
  BpThresholds,
  ClientAuthUser,
  FamilyProfile,
  PulseLevel,
  SkinId,
} from '@/lib/types';
import { CapturedImage, captureElementAsPng } from '@/lib/screenshotExport';
import { BpDualLineChart } from './charts/BpDualLineChart';
import { MetricBarChart } from './charts/MetricBarChart';
import {
  AlpineCardArt,
  AuroraPeriodArt,
  CuteBearButtonPeek,
  CuteBunnyTopper,
  CutePeriodSticker,
  CyberpunkCardFrameArt,
  DesertCardArt,
  DesertPeriodArt,
  JrpgFairyWing,
  JrpgFiligreeCorners,
  NeonEcgWave,
  OceanCardDroplets,
  OceanPeriodArt,
  PixelRpgStatusBar,
  RhythmNotesArt,
} from './SkinDecorations';

interface HomeTabProps {
  records: BpRecord[];
  isSample: boolean;
  thresholds: BpThresholds;
  skin: SkinId;
  user: ClientAuthUser | null;
  profiles: FamilyProfile[];
  activeProfileId: string;
  onSelectProfile: (profileId: string) => void;
  onOpenAuth: () => void;
  onOpenSkinPicker: () => void;
  onOpenAdd: () => void;
  onGoToLog: () => void;
  onCaptured: (img: CapturedImage) => void;
}

const FAQ_ITEMS = [
  {
    q: '如何正確量測居家血壓（722 原則）？',
    a: '建議採用居家血壓管理「722 原則」：連續 7 天量測、每天 2 回（起床後 1 小時內排尿後且服藥前；以及睡前）、每回量 2 次取平均（間隔 1～2 分鐘）。量測前請靜坐休息 5 分鐘，雙腳平放不翹腳，壓脈帶與心臟同高。',
  },
  {
    q: '收縮壓與舒張壓分別代表什麼？',
    a: '收縮壓（高壓，SYS）是心臟收縮將血液打出時對動脈壁產生的最大壓力；舒張壓（低壓，DIA）則是心臟舒張回充時動脈壁承受的壓力。兩者皆需持續追蹤，任一偏高都值得留意。',
  },
  {
    q: '如何把紀錄分享給醫師或家人？',
    a: '點擊首頁或日曆頁右上角的「截圖分享」按鈕，系統會自動隱藏底部導覽列，產出高解析度 PNG 長圖報表，可直接一鍵下載或透過手機系統分享傳送至 LINE、訊息或 Email。',
  },
];

export function HomeTab({
  records,
  isSample,
  thresholds,
  skin,
  user,
  profiles,
  activeProfileId,
  onSelectProfile,
  onOpenAuth,
  onOpenSkinPicker,
  onOpenAdd,
  onGoToLog,
  onCaptured,
}: HomeTabProps) {
  const captureRef = useRef<HTMLDivElement | null>(null);
  const [range, setRange] = useState<ChartRange>('7d');
  const [mounted, setMounted] = useState(false);
  const [nowMs, setNowMs] = useState<number>(0);
  const [isExporting, setIsExporting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [infoTip, setInfoTip] = useState<string | null>(null);

  useEffect(() => {
    queueMicrotask(() => {
      setNowMs(Date.now());
      setMounted(true);
    });
  }, []);

  const series = mounted ? buildHomeSeries(records, range) : [];
  const mbComparison = mounted
    ? computeMorningBedtimeComparison(records, range, thresholds)
    : null;
  const medComparison = mounted
    ? computeMedicationComparison(records, range, thresholds)
    : null;
  const progress722 = mounted ? compute722Progress(records) : null;

  const avgSys = series.length
    ? Math.round(series.reduce((s, p) => s + p.sys, 0) / series.length)
    : 0;
  const avgDia = series.length
    ? Math.round(series.reduce((s, p) => s + p.dia, 0) / series.length)
    : 0;
  const avgPulse = series.length
    ? (series.reduce((s, p) => s + p.pulse, 0) / series.length).toFixed(1)
    : '0.0';

  const sysLevels = series.map((p) => classifySys(p.sys, thresholds));
  const diaLevels = series.map((p) => classifyDia(p.dia, thresholds));
  const pulseLevels = series.map((p) => classifyPulse(p.pulse, thresholds));

  const bpKeys: BpLevel[] = ['low', 'normal', 'elevated', 'high'];
  const pulseKeys: PulseLevel[] = ['normal', 'good', 'high', 'very_high'];

  const sysPct = computePercentages(sysLevels, bpKeys);
  const diaPct = computePercentages(diaLevels, bpKeys);
  const pulsePct = computePercentages(pulseLevels, pulseKeys);

  const handleExportHome = async () => {
    if (!captureRef.current || isExporting) return;
    setIsExporting(true);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const rangeText = range === '7d' ? '近 7 天' : '近 30 天';
      const captured = await captureElementAsPng(captureRef.current, {
        filename: `血壓趨勢報表_${rangeText}_${today}.png`,
        title: `血壓趨勢報表（${rangeText}）`,
        subtitle: isSample
          ? '目前顯示為範例示範數據'
          : `${rangeText}平均 ${avgSys}/${avgDia} mmHg · 心率 ${avgPulse} bpm`,
        skin,
      });
      onCaptured(captured);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="page-container">
      {/* 頂部時間區間切換列（近 7 天 / 近 30 天）+ 風格切換 + 截圖分享 + 帳號頭像 */}
      <div className="home-range-bar" data-html2canvas-ignore="true">
        <div className="range-segment" role="tablist" aria-label="統計區間切換">
          <button
            id="btn-range-7d"
            type="button"
            role="tab"
            aria-selected={range === '7d'}
            className={`range-seg-btn ${range === '7d' ? 'active' : ''}`}
            onClick={() => setRange('7d')}
          >
            近 7 天
          </button>
          <button
            id="btn-range-30d"
            type="button"
            role="tab"
            aria-selected={range === '30d'}
            className={`range-seg-btn ${range === '30d' ? 'active' : ''}`}
            onClick={() => setRange('30d')}
          >
            近 30 天
          </button>
        </div>

        <div className="home-top-right">
          <button
            id="btn-home-skin"
            type="button"
            className="skin-quick-btn"
            onClick={onOpenSkinPicker}
            aria-label="更換主題風格"
            title="更換主題風格（Skin）"
          >
            <Palette size={15} />
          </button>

          <button
            id="btn-home-export"
            type="button"
            className="share-pill-btn large"
            onClick={handleExportHome}
            disabled={isExporting}
          >
            {isExporting ? (
              <Loader2 size={14} className="spin" />
            ) : (
              <Share2 size={14} />
            )}
            <span>截圖</span>
          </button>

          <button
            id="btn-home-account"
            type="button"
            className={`account-mini-btn ${user ? 'signed-in' : ''}`}
            onClick={onOpenAuth}
            aria-label={user ? `已登入：${user.name}` : '登入帳號'}
            title={user ? `${user.name}（已雲端同步）` : '登入 / 註冊帳號'}
          >
            {user?.avatarUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img src={user.avatarUrl} alt={user.name} className="account-mini-avatar" />
            ) : user ? (
              <span>{user.name.slice(0, 1).toUpperCase()}</span>
            ) : (
              <span>登入</span>
            )}
          </button>
        </div>
      </div>

      {/* 家庭成員快速切換列（多於 1 位受測者時顯示） */}
      {profiles.length > 1 && (
        <div
          className="filter-scroll"
          role="tablist"
          aria-label="切換受測者檔案"
          data-html2canvas-ignore="true"
          style={{ marginBottom: 10, paddingTop: 2 }}
        >
          {profiles.map((p) => {
            const active = p.id === activeProfileId;
            return (
              <button
                key={p.id}
                type="button"
                role="tab"
                aria-selected={active}
                className={`filter-pill ${active ? 'filter-pill-active' : ''}`}
                onClick={() => onSelectProfile(p.id)}
              >
                <span
                  className="filter-dot"
                  style={{ backgroundColor: active ? '#FFFFFF' : p.color }}
                />
                <span>{p.name}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* 可截圖匯出的主儀表板區域 */}
      <div ref={captureRef} className="cards-stack">
        {/* 卡片 1：血壓雙折線圖 */}
        <section className="surface-card bp-hero-card">
          {skin === 'cute' && <CuteBunnyTopper />}
          {skin === 'ocean' && <OceanCardDroplets />}
          {skin === 'alpine' && <AlpineCardArt />}
          {skin === 'desert' && <DesertCardArt />}
          {skin === 'cyberpunk' && <CyberpunkCardFrameArt />}
          {skin === 'jrpg' && <JrpgFiligreeCorners />}
          {skin === 'rhythm' && <RhythmNotesArt />}

          {isSample && (
            <div className="sample-banner">
              <Info size={15} />
              <span>範例數據（新增首筆紀錄後將自動切換為您的真實數據）</span>
            </div>
          )}

          {mounted &&
            !isSample &&
            records.length > 0 &&
            (() => {
              const latest = [...records].sort(
                (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
              )[0];
              const within24h =
                nowMs > 0 &&
                nowMs - new Date(latest.timestamp).getTime() <= 24 * 60 * 60 * 1000;
              if (!within24h || !isHypertensiveCrisis(latest.sys, latest.dia)) return null;
              return (
                <div
                  role="alert"
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: 8,
                    padding: '10px 12px',
                    borderRadius: 12,
                    background: '#FEF2F2',
                    border: '1px solid #FECACA',
                    color: '#991B1B',
                    fontSize: 12.5,
                    lineHeight: 1.45,
                    marginBottom: 10,
                  }}
                >
                  <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>
                    <strong>高血壓危象警示：</strong>最近一筆紀錄為{' '}
                    <strong>
                      {latest.sys}/{latest.dia} mmHg
                    </strong>
                    （≥180/120）。請靜坐休息 5 分鐘後複測，若持續偏高或伴隨胸痛、呼吸困難、視力模糊，請立即就醫。
                  </span>
                </div>
              );
            })()}

          {skin === 'pixel' && <PixelRpgStatusBar />}

          <div className="card-top-row">
            <div className="card-title-group">
              <h1 className="card-title">
                血壓
                <span className="range-tag-inline">
                  {range === '7d' ? '近 7 天日均' : '近 30 天日均'}
                </span>
              </h1>
              <button
                type="button"
                className="info-icon-btn"
                onClick={() => setInfoTip(infoTip === 'bp' ? null : 'bp')}
                aria-label="血壓標準說明"
              >
                <Info size={15} />
              </button>
            </div>

            <button
              type="button"
              className="detail-pill-btn"
              onClick={onGoToLog}
              data-html2canvas-ignore="true"
            >
              <span>查看詳情</span>
              <ChevronRight size={13} />
            </button>
          </div>

          {infoTip === 'bp' && (
            <div className="inline-tip">
              目前標準：正常收縮壓 &lt; {thresholds.sysNormalMax} 且舒張壓 &lt; {thresholds.diaNormalMax} mmHg
            </div>
          )}

          <div className="hero-reading">
            {skin === 'jrpg' && <JrpgFairyWing />}
            <span className="hero-num hero-sys-num">{avgSys || '—'}</span>
            <span className="hero-slash">/</span>
            <span className="hero-num hero-dia-num">{avgDia || '—'}</span>
            <span className="hero-unit">mmHg</span>
            {skin === 'jrpg' && <JrpgFairyWing flip />}
            {skin === 'cyberpunk' && <NeonEcgWave variant="cyberpunk" />}
            {skin === 'rhythm' && <NeonEcgWave variant="rhythm" />}
          </div>

          <BpDualLineChart
            points={series}
            sysNormalMax={thresholds.sysNormalMax}
            diaLowMax={thresholds.diaLowMax}
            skin={skin}
          />

          <div className="cta-peek-wrap" data-html2canvas-ignore="true">
            {skin === 'cute' && <CuteBearButtonPeek />}
            <button
              id="btn-card-add-bp"
              type="button"
              className="card-primary-cta"
              onClick={onOpenAdd}
            >
              <span className="cta-plus-circle">
                <Plus size={14} strokeWidth={3} />
              </span>
              <span>添加血壓</span>
            </button>
          </div>
        </section>

        {/* 新增卡片 A：晨間 vs 睡前平均對比 */}
        {mbComparison && (
          <section className="surface-card jrpg-ornate-card" id="card-morning-bedtime">
            {skin === 'jrpg' && <JrpgFiligreeCorners />}
            <div className="card-top-row" style={{ marginBottom: 12 }}>
              <div className="card-title-group">
                <h2 className="card-title">晨間 vs 睡前對比</h2>
                <button
                  type="button"
                  className="info-icon-btn"
                  onClick={() => setInfoTip(infoTip === 'mb' ? null : 'mb')}
                  aria-label="晨間與睡前對比說明"
                >
                  <Info size={15} />
                </button>
              </div>
              <span className="subtle-range-pill">
                {range === '7d' ? '近 7 天' : '近 30 天'}
              </span>
            </div>

            {infoTip === 'mb' && (
              <div className="inline-tip" style={{ marginBottom: 12, marginTop: 0 }}>
                優先依據「晨間／睡前」標籤歸類；若未勾選標籤，則自動以 04:00–12:00 歸為晨間、19:00–04:00 歸為睡前。
              </div>
            )}

            <div className="compare-grid">
              {/* 晨間面板 */}
              <div className="compare-panel morning">
                {skin === 'ocean' && <OceanPeriodArt mode="morning" />}
                {skin === 'cute' && <CutePeriodSticker mode="morning" />}
                {skin === 'desert' && <DesertPeriodArt mode="morning" />}
                {skin === 'aurora' && <AuroraPeriodArt mode="morning" />}
                <div className="compare-panel-head">
                  <span className="compare-icon-badge morning">
                    <Sun size={15} />
                  </span>
                  <span className="compare-period-name">晨間平均</span>
                  <span className="compare-count">{mbComparison.morning.count} 次</span>
                </div>
                <div className="compare-bp-value">
                  {mbComparison.morning.avgSys !== null ? (
                    <>
                      <strong>
                        {mbComparison.morning.avgSys}/{mbComparison.morning.avgDia}
                      </strong>
                      <span> mmHg</span>
                    </>
                  ) : (
                    <span className="compare-empty">尚無紀錄</span>
                  )}
                </div>
                {mbComparison.morning.level && (
                  <span
                    className="compare-level-tag"
                    style={{
                      backgroundColor:
                        skin === 'aurora' ||
                        skin === 'pixel' ||
                        skin === 'cyberpunk' ||
                        skin === 'rhythm'
                          ? 'rgba(255, 210, 96, 0.16)'
                          : BP_LEVEL_META[mbComparison.morning.level].softBg,
                      color:
                        skin === 'aurora' ||
                        skin === 'pixel' ||
                        skin === 'cyberpunk' ||
                        skin === 'rhythm'
                          ? '#FFE39B'
                          : BP_LEVEL_META[mbComparison.morning.level].textColor,
                    }}
                  >
                    <span
                      className="bucket-dot"
                      style={{
                        backgroundColor:
                          skin === 'aurora' ||
                          skin === 'pixel' ||
                          skin === 'cyberpunk' ||
                          skin === 'rhythm'
                            ? '#FFB94F'
                            : BP_LEVEL_META[mbComparison.morning.level].dotColor,
                      }}
                    />
                    {BP_LEVEL_META[mbComparison.morning.level].label} · 心率{' '}
                    {mbComparison.morning.avgPulse}
                  </span>
                )}
              </div>

              {/* 睡前面板 */}
              <div className="compare-panel bedtime">
                {skin === 'ocean' && <OceanPeriodArt mode="bedtime" />}
                {skin === 'cute' && <CutePeriodSticker mode="bedtime" />}
                {skin === 'desert' && <DesertPeriodArt mode="bedtime" />}
                {skin === 'aurora' && <AuroraPeriodArt mode="bedtime" />}
                <div className="compare-panel-head">
                  <span className="compare-icon-badge bedtime">
                    <Moon size={15} />
                  </span>
                  <span className="compare-period-name">睡前平均</span>
                  <span className="compare-count">{mbComparison.bedtime.count} 次</span>
                </div>
                <div className="compare-bp-value">
                  {mbComparison.bedtime.avgSys !== null ? (
                    <>
                      <strong>
                        {mbComparison.bedtime.avgSys}/{mbComparison.bedtime.avgDia}
                      </strong>
                      <span> mmHg</span>
                    </>
                  ) : (
                    <span className="compare-empty">尚無紀錄</span>
                  )}
                </div>
                {mbComparison.bedtime.level && (
                  <span
                    className="compare-level-tag"
                    style={{
                      backgroundColor:
                        skin === 'ocean' ||
                        skin === 'desert' ||
                        skin === 'aurora' ||
                        skin === 'pixel' ||
                        skin === 'cyberpunk' ||
                        skin === 'rhythm'
                          ? 'rgba(255, 255, 255, 0.16)'
                          : BP_LEVEL_META[mbComparison.bedtime.level].softBg,
                      color:
                        skin === 'ocean' ||
                        skin === 'desert' ||
                        skin === 'aurora' ||
                        skin === 'pixel' ||
                        skin === 'cyberpunk' ||
                        skin === 'rhythm'
                          ? '#F0F8FF'
                          : BP_LEVEL_META[mbComparison.bedtime.level].textColor,
                    }}
                  >
                    <span
                      className="bucket-dot"
                      style={{
                        backgroundColor:
                          skin === 'ocean'
                            ? '#8FE3FF'
                            : skin === 'desert'
                            ? '#F5B58B'
                            : skin === 'aurora' || skin === 'rhythm'
                            ? '#FF7E9D'
                            : skin === 'cyberpunk'
                            ? '#C878FF'
                            : skin === 'pixel'
                            ? '#50E38C'
                            : BP_LEVEL_META[mbComparison.bedtime.level].dotColor,
                      }}
                    />
                    {BP_LEVEL_META[mbComparison.bedtime.level].label} · 心率{' '}
                    {mbComparison.bedtime.avgPulse}
                  </span>
                )}
              </div>
            </div>

            {mbComparison.sysDiff !== null && (
              <div className="compare-insight">
                {mbComparison.sysDiff >= 10
                  ? `晨間收縮壓較睡前高出 ${mbComparison.sysDiff} mmHg，建議留意「清晨血壓偏高」並於回診時與醫師討論。`
                  : mbComparison.sysDiff <= -10
                  ? `睡前收縮壓較晨間高出 ${Math.abs(mbComparison.sysDiff)} mmHg，建議睡前先進行 1 分鐘降壓呼吸再量測。`
                  : `晨間與睡前收縮壓差距僅 ${Math.abs(mbComparison.sysDiff)} mmHg，早晚血壓波動相對平穩。`}
              </div>
            )}
          </section>
        )}

        {/* 新增卡片：服藥前 vs 服藥後對比 */}
        {medComparison &&
          (medComparison.beforeMed.count > 0 || medComparison.afterMed.count > 0) && (
            <section className="surface-card" id="card-med-comparison">
              <div className="card-top-row" style={{ marginBottom: 12 }}>
                <div className="card-title-group">
                  <Pill size={17} color="#3B7A6E" />
                  <h2 className="card-title">服藥前後對比</h2>
                </div>
                <span className="subtle-range-pill">
                  {range === '7d' ? '近 7 天' : '近 30 天'}
                </span>
              </div>

              <div className="compare-grid">
                <div className="compare-panel med-before">
                  <div className="compare-panel-head">
                    <span className="compare-period-name">服藥前</span>
                    <span className="compare-count">
                      {medComparison.beforeMed.count} 次
                    </span>
                  </div>
                  <div className="compare-bp-value">
                    {medComparison.beforeMed.avgSys !== null ? (
                      <>
                        <strong>
                          {medComparison.beforeMed.avgSys}/{medComparison.beforeMed.avgDia}
                        </strong>
                        <span> mmHg</span>
                      </>
                    ) : (
                      <span className="compare-empty">尚無紀錄</span>
                    )}
                  </div>
                </div>

                <div className="compare-panel med-after">
                  <div className="compare-panel-head">
                    <span className="compare-period-name">服藥後</span>
                    <span className="compare-count">
                      {medComparison.afterMed.count} 次
                    </span>
                  </div>
                  <div className="compare-bp-value">
                    {medComparison.afterMed.avgSys !== null ? (
                      <>
                        <strong>
                          {medComparison.afterMed.avgSys}/{medComparison.afterMed.avgDia}
                        </strong>
                        <span> mmHg</span>
                      </>
                    ) : (
                      <span className="compare-empty">尚無紀錄</span>
                    )}
                  </div>
                </div>
              </div>

              {medComparison.sysDelta !== null && (
                <div className="compare-insight">
                  {medComparison.sysDelta < 0
                    ? `服藥後收縮壓平均下降 ${Math.abs(medComparison.sysDelta)} mmHg，可於回診時提供醫師評估藥效。`
                    : medComparison.sysDelta === 0
                    ? '服藥前後收縮壓平均維持一致，請持續依醫囑定時服藥追蹤。'
                    : `服藥後收縮壓平均高出 ${medComparison.sysDelta} mmHg，可能受量測時段活動影響，建議多累積紀錄供醫師參考。`}
                </div>
              )}
            </section>
          )}

        {/* 新增卡片 B：722 居家血壓達成進度 */}
        {progress722 && (
          <section className="surface-card" id="card-722-tracker">
            <div className="card-top-row" style={{ marginBottom: 10 }}>
              <div className="card-title-group">
                <CalendarCheck2 size={18} color="#3B7A6E" />
                <h2 className="card-title">722 居家量測進度</h2>
              </div>
              <span className="progress-722-pill">
                <CheckCircle2 size={13} />
                {progress722.completedDays} / 7 天完成早晚
              </span>
            </div>

            <div className="progress-bar-track">
              <div
                className="progress-bar-fill"
                style={{ width: `${Math.round((progress722.completedDays / 7) * 100)}%` }}
              />
            </div>

            <div className="tracker-722-grid">
              {progress722.days.map((d) => (
                <div
                  key={d.dateKey}
                  className={`tracker-day-col ${d.isToday ? 'is-today' : ''}`}
                >
                  <span className="tracker-weekday">週{d.weekday}</span>
                  <span className="tracker-daynum">{d.dayNum}</span>
                  <div className="tracker-dots">
                    <span
                      className={`slot-dot morning ${d.morningCount > 0 ? 'done' : ''}`}
                      title={`晨間：${d.morningCount} 次`}
                    >
                      ☀
                    </span>
                    <span
                      className={`slot-dot bedtime ${d.bedtimeCount > 0 ? 'done' : ''}`}
                      title={`睡前：${d.bedtimeCount} 次`}
                    >
                      ☾
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="tracker-722-footer">
              <span>連量 7 天 · 早晚 2 回 · 每回 2 次</span>
              {progress722.avgSys7d !== null && (
                <strong>
                  7 日均值 {progress722.avgSys7d}/{progress722.avgDia7d} mmHg
                </strong>
              )}
            </div>
          </section>
        )}

        {/* 卡片 2：收縮壓獨立長條圖 */}
        <section className="surface-card">
          {isSample && (
            <div className="sample-banner">
              <Info size={15} />
              <span>範例數據</span>
            </div>
          )}

          <div className="card-top-row">
            <div className="card-title-group">
              <h2 className="card-title">收縮壓</h2>
              <button
                type="button"
                className="info-icon-btn"
                onClick={() => setInfoTip(infoTip === 'sys' ? null : 'sys')}
                aria-label="收縮壓說明"
              >
                <Info size={15} />
              </button>
            </div>
            <button
              type="button"
              className="detail-pill-btn"
              onClick={onGoToLog}
              data-html2canvas-ignore="true"
            >
              <span>查看詳情</span>
              <ChevronRight size={13} />
            </button>
          </div>

          {infoTip === 'sys' && (
            <div className="inline-tip">
              低 &lt;{thresholds.sysLowMax} ｜ 正常 {thresholds.sysLowMax}–{thresholds.sysNormalMax - 1} ｜ 升高 {thresholds.sysNormalMax}–{thresholds.sysElevatedMax - 1} ｜ 高 ≥{thresholds.sysElevatedMax} mmHg
            </div>
          )}

          <MetricBarChart
            ariaLabel="收縮壓長條圖"
            yMin={80}
            yMax={145}
            yTicks={[80, 100, 120, 140]}
            bandRange={[thresholds.sysLowMax, thresholds.sysNormalMax]}
            data={series.map((p, idx) => {
              const lvl = sysLevels[idx];
              return {
                key: `sys-${idx}`,
                label: p.label,
                value: p.sys,
                color: BP_LEVEL_META[lvl].barColor,
              };
            })}
            buckets={bpKeys.map((k) => ({
              label: BP_LEVEL_META[k].label,
              percent: sysPct[k],
              textColor: BP_LEVEL_META[k].textColor,
              softBg: BP_LEVEL_META[k].softBg,
              dotColor: BP_LEVEL_META[k].dotColor,
            }))}
          />
        </section>

        {/* 卡片 3：舒張壓獨立長條圖 */}
        <section className="surface-card">
          {isSample && (
            <div className="sample-banner">
              <Info size={15} />
              <span>範例數據</span>
            </div>
          )}

          <div className="card-top-row">
            <div className="card-title-group">
              <h2 className="card-title">舒張壓</h2>
              <button
                type="button"
                className="info-icon-btn"
                onClick={() => setInfoTip(infoTip === 'dia' ? null : 'dia')}
                aria-label="舒張壓說明"
              >
                <Info size={15} />
              </button>
            </div>
            <button
              type="button"
              className="detail-pill-btn"
              onClick={onGoToLog}
              data-html2canvas-ignore="true"
            >
              <span>查看詳情</span>
              <ChevronRight size={13} />
            </button>
          </div>

          {infoTip === 'dia' && (
            <div className="inline-tip">
              低 &lt;{thresholds.diaLowMax} ｜ 正常 {thresholds.diaLowMax}–{thresholds.diaNormalMax - 1} ｜ 升高 {thresholds.diaNormalMax}–{thresholds.diaElevatedMax - 1} ｜ 高 ≥{thresholds.diaElevatedMax} mmHg
            </div>
          )}

          <MetricBarChart
            ariaLabel="舒張壓長條圖"
            yMin={55}
            yMax={100}
            yTicks={[60, 80, 100]}
            bandRange={[thresholds.diaLowMax, thresholds.diaNormalMax]}
            data={series.map((p, idx) => {
              const lvl = diaLevels[idx];
              return {
                key: `dia-${idx}`,
                label: p.label,
                value: p.dia,
                color: BP_LEVEL_META[lvl].barColor,
              };
            })}
            buckets={bpKeys.map((k) => ({
              label: BP_LEVEL_META[k].label,
              percent: diaPct[k],
              textColor: BP_LEVEL_META[k].textColor,
              softBg: BP_LEVEL_META[k].softBg,
              dotColor: BP_LEVEL_META[k].dotColor,
            }))}
          />
        </section>

        {/* 卡片 4：心率獨立長條圖 */}
        <section className="surface-card">
          {isSample && (
            <div className="sample-banner">
              <Info size={15} />
              <span>範例數據</span>
            </div>
          )}

          <div className="card-top-row">
            <div className="card-title-group">
              <h2 className="card-title">心率</h2>
              <button
                type="button"
                className="info-icon-btn"
                onClick={() => setInfoTip(infoTip === 'pulse' ? null : 'pulse')}
                aria-label="心率說明"
              >
                <Info size={15} />
              </button>
            </div>
            <button
              type="button"
              className="detail-pill-btn"
              onClick={onGoToLog}
              data-html2canvas-ignore="true"
            >
              <span>查看詳情</span>
              <ChevronRight size={13} />
            </button>
          </div>

          {infoTip === 'pulse' && (
            <div className="inline-tip">
              成人靜息心率一般以 60～100 bpm 為參考範圍，長期偏高建議諮詢醫師。
            </div>
          )}

          <div className="pulse-hero">{avgPulse} bpm</div>

          <MetricBarChart
            ariaLabel="心率長條圖"
            yMin={0}
            yMax={100}
            yTicks={[0, 20, 40, 60, 80]}
            showValueLabels={false}
            data={series.map((p, idx) => {
              const lvl = pulseLevels[idx];
              return {
                key: `pulse-${idx}`,
                label: p.label,
                value: p.pulse,
                color: PULSE_LEVEL_META[lvl].barColor,
              };
            })}
            buckets={pulseKeys.map((k) => ({
              label: PULSE_LEVEL_META[k].label,
              percent: pulsePct[k],
              textColor: PULSE_LEVEL_META[k].textColor,
              softBg: PULSE_LEVEL_META[k].softBg,
              dotColor: PULSE_LEVEL_META[k].dotColor,
            }))}
          />
        </section>
      </div>

      {/* 底部知識摺疊卡片 */}
      <div className="faq-stack">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openFaq === idx;
          return (
            <div key={item.q} className="faq-card">
              <button
                type="button"
                className="faq-trigger"
                onClick={() => setOpenFaq(isOpen ? null : idx)}
                aria-expanded={isOpen}
              >
                <span>{item.q}</span>
                <ChevronDown
                  size={18}
                  className={`faq-chevron ${isOpen ? 'rotated' : ''}`}
                />
              </button>
              {isOpen && <p className="faq-answer">{item.a}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
