'use client';

import React, { useEffect, useState } from 'react';
import { Download, Share2, X, Check, Smartphone, Loader2 } from 'lucide-react';
import {
  CapturedImage,
  downloadCapturedImage,
  shareCapturedImage,
} from '@/lib/screenshotExport';
import {
  LandscapeTrendPeriod,
  generateLandscapeTrendReport,
} from '@/lib/landscapeTrendExport';
import { BpRecord, BpThresholds, SkinId } from '@/lib/types';

export type ExportVariant = 'current' | '1m' | '3m';

interface ExportPreviewModalProps {
  isOpen: boolean;
  captured: CapturedImage | null;
  initialVariant?: ExportVariant;
  records: BpRecord[];
  isSample?: boolean;
  thresholds: BpThresholds;
  skin: SkinId;
  onClose: () => void;
}

export function ExportPreviewModal({
  isOpen,
  captured,
  initialVariant = 'current',
  records,
  isSample = false,
  thresholds,
  skin,
  onClose,
}: ExportPreviewModalProps) {
  const [variant, setVariant] = useState<ExportVariant>(initialVariant);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loadingTrend, setLoadingTrend] = useState(false);
  const [trendCache, setTrendCache] = useState<
    Partial<Record<LandscapeTrendPeriod, CapturedImage>>
  >({});

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setVariant(captured ? initialVariant : initialVariant === 'current' ? '1m' : initialVariant);
      setFeedback(null);
      setTrendCache({});
    });
  }, [isOpen, captured, initialVariant]);

  useEffect(() => {
    if (!isOpen || variant === 'current') return;
    if (trendCache[variant]) return;

    let cancelled = false;
    queueMicrotask(() => setLoadingTrend(true));

    generateLandscapeTrendReport({
      records,
      period: variant,
      thresholds,
      skin,
      isSample,
    })
      .then((img) => {
        if (!cancelled) {
          setTrendCache((prev) => ({ ...prev, [variant]: img }));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFeedback('生成橫式趨勢圖失敗，請稍後再試');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingTrend(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, variant, trendCache, records, thresholds, skin, isSample]);

  if (!isOpen) return null;

  const activeImage: CapturedImage | null =
    variant === 'current' ? captured : trendCache[variant] || null;

  const handleShare = async () => {
    if (!activeImage) return;
    const shared = await shareCapturedImage(activeImage);
    if (!shared) {
      downloadCapturedImage(activeImage);
      setFeedback('此瀏覽器不支援系統原生分享，已改為直接下載 PNG 圖片');
    } else {
      setFeedback('已開啟分享選單');
    }
  };

  const handleDownload = () => {
    if (!activeImage) return;
    downloadCapturedImage(activeImage);
    setFeedback(
      variant === 'current'
        ? '已下載高解析 PNG 長圖'
        : variant === '1m'
        ? '已下載近 1 個月橫式血壓趨勢圖（1920×1080）'
        : '已下載近 3 個月橫式血壓趨勢圖（1920×1080）'
    );
  };

  const downloadLabel =
    variant === 'current'
      ? '下載 PNG 長圖'
      : variant === '1m'
      ? '下載 1 個月橫式圖'
      : '下載 3 個月橫式圖';

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="export-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">
              {variant === 'current'
                ? '長圖報表已生成'
                : variant === '1m'
                ? '近 1 個月血壓趨勢（橫式）'
                : '近 3 個月血壓趨勢（橫式）'}
            </h2>
            <p className="sheet-sub">
              {variant === 'current'
                ? '已自動隱藏底部導覽列，可切換為 1 個月／3 個月橫放趨勢版型'
                : '16:9 手機橫放高清版型（1920×1080），橫看或傳給醫師更清楚'}
            </p>
          </div>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="關閉預覽"
          >
            <X size={18} />
          </button>
        </div>

        {/* 報表版型切換：目前畫面（直式） / 1 個月（橫式） / 3 個月（橫式） */}
        <div className="export-variant-tabs" role="tablist" aria-label="匯出報表版型">
          {captured && (
            <button
              id="btn-export-var-current"
              type="button"
              role="tab"
              aria-selected={variant === 'current'}
              className={`export-variant-btn ${variant === 'current' ? 'active' : ''}`}
              onClick={() => {
                setVariant('current');
                setFeedback(null);
              }}
            >
              目前畫面
            </button>
          )}
          <button
            id="btn-export-var-1m"
            type="button"
            role="tab"
            aria-selected={variant === '1m'}
            className={`export-variant-btn ${variant === '1m' ? 'active' : ''}`}
            onClick={() => {
              setVariant('1m');
              setFeedback(null);
            }}
          >
            <Smartphone size={13} className="icon-landscape-rot" />
            1 個月橫式
          </button>
          <button
            id="btn-export-var-3m"
            type="button"
            role="tab"
            aria-selected={variant === '3m'}
            className={`export-variant-btn ${variant === '3m' ? 'active' : ''}`}
            onClick={() => {
              setVariant('3m');
              setFeedback(null);
            }}
          >
            <Smartphone size={13} className="icon-landscape-rot" />
            3 個月橫式
          </button>
        </div>

        <div
          className={`export-preview-scroll ${variant !== 'current' ? 'landscape-mode' : ''}`}
        >
          {loadingTrend || !activeImage ? (
            <div className="export-loading-box">
              <Loader2 size={22} className="spin" />
              <span>正在繪製高清橫式血壓趨勢圖…</span>
            </div>
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img
              src={activeImage.dataUrl}
              alt={activeImage.title}
              className={`export-preview-image ${variant !== 'current' ? 'landscape' : ''}`}
            />
          )}
        </div>

        {feedback && (
          <div className="export-feedback">
            <Check size={15} />
            <span>{feedback}</span>
          </div>
        )}

        <div className="export-actions">
          <button
            id="btn-export-share"
            type="button"
            className="btn-primary-full"
            disabled={!activeImage || loadingTrend}
            onClick={handleShare}
          >
            <Share2 size={17} />
            分享給家人／醫師
          </button>
          <button
            id="btn-export-download"
            type="button"
            className="btn-secondary-full"
            disabled={!activeImage || loadingTrend}
            onClick={handleDownload}
          >
            <Download size={17} />
            {downloadLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
