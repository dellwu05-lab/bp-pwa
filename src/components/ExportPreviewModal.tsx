'use client';

import React, { useState } from 'react';
import { Download, Share2, X, Check } from 'lucide-react';
import {
  CapturedImage,
  downloadCapturedImage,
  shareCapturedImage,
} from '@/lib/screenshotExport';

interface ExportPreviewModalProps {
  captured: CapturedImage | null;
  onClose: () => void;
}

export function ExportPreviewModal({ captured, onClose }: ExportPreviewModalProps) {
  const [feedback, setFeedback] = useState<string | null>(null);

  if (!captured) return null;

  const handleShare = async () => {
    const shared = await shareCapturedImage(captured);
    if (!shared) {
      downloadCapturedImage(captured);
      setFeedback('此瀏覽器不支援系統原生分享，已改為直接下載 PNG 圖片');
    } else {
      setFeedback('已開啟分享選單');
    }
  };

  const handleDownload = () => {
    downloadCapturedImage(captured);
    setFeedback('已下載高解析 PNG 長圖');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="export-modal" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-header">
          <div>
            <h2 className="sheet-title">長圖報表已生成</h2>
            <p className="sheet-sub">已自動隱藏底部導覽列，適合傳送給家人或醫師</p>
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

        <div className="export-preview-scroll">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={captured.dataUrl}
            alt={captured.title}
            className="export-preview-image"
          />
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
            onClick={handleShare}
          >
            <Share2 size={17} />
            分享給家人／醫師
          </button>
          <button
            id="btn-export-download"
            type="button"
            className="btn-secondary-full"
            onClick={handleDownload}
          >
            <Download size={17} />
            下載 PNG 長圖
          </button>
        </div>
      </div>
    </div>
  );
}
