'use client';

import React, { useRef, useState } from 'react';
import {
  Camera,
  Edit3,
  Image as ImageIcon,
  X,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
} from '@/lib/bpClassification';
import { compressImageToBase64 } from '@/lib/imageCompress';
import { BpRecord, BpTag, BpThresholds, RecognizeBpResult } from '@/lib/types';

interface AddRecordModalProps {
  isOpen: boolean;
  initialMode?: 'choose' | 'manual' | 'edit';
  editingRecord?: BpRecord | null;
  thresholds: BpThresholds;
  onClose: () => void;
  onSave: (record: Omit<BpRecord, 'id'>, existingId?: string) => void;
  onDelete?: (id: string) => void;
}

const ALL_TAGS: BpTag[] = [
  'morning',
  'bedtime',
  'before_med',
  'after_med',
  'resting',
  'after_exercise',
];

function toLocalDatetimeInput(iso?: string): string {
  const dt = iso ? new Date(iso) : new Date();
  const offset = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - offset).toISOString().slice(0, 16);
}

export function AddRecordModal({
  isOpen,
  initialMode = 'choose',
  editingRecord = null,
  thresholds,
  onClose,
  onSave,
  onDelete,
}: AddRecordModalProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'choose' | 'scanning' | 'form'>(
    editingRecord ? 'form' : initialMode === 'manual' ? 'form' : 'choose'
  );
  const [sys, setSys] = useState<string>(editingRecord ? String(editingRecord.sys) : '120');
  const [dia, setDia] = useState<string>(editingRecord ? String(editingRecord.dia) : '80');
  const [pulse, setPulse] = useState<string>(editingRecord ? String(editingRecord.pulse) : '72');
  const [datetime, setDatetime] = useState<string>(
    toLocalDatetimeInput(editingRecord?.timestamp)
  );
  const [tags, setTags] = useState<BpTag[]>(editingRecord?.tags || []);
  const [note, setNote] = useState<string>(editingRecord?.note || '');
  const [source, setSource] = useState<'camera' | 'manual'>(
    editingRecord?.source || 'manual'
  );

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<RecognizeBpResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  if (!isOpen) return null;

  const toggleTag = (tag: BpTag) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setAiError(null);
    setAiResult(null);
    setStep('scanning');

    try {
      const { base64, mimeType, previewUrl: url } = await compressImageToBase64(file);
      setPreviewUrl(url);

      const res = await fetch('/api/recognize-bp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64, mimeType }),
      });

      const data = await res.json();
      if (!res.ok) {
        setAiError(data.detail || data.error || '辨識失敗，請重拍或手動輸入');
        setSource('camera');
        setStep('form');
        return;
      }

      const parsed = data as RecognizeBpResult;
      setAiResult(parsed);
      setSource('camera');
      if (parsed.sys !== null) setSys(String(parsed.sys));
      if (parsed.dia !== null) setDia(String(parsed.dia));
      if (parsed.pulse !== null) setPulse(String(parsed.pulse));
      setDatetime(toLocalDatetimeInput());
      setStep('form');
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : '圖片處理或網路連線失敗，請改用手動輸入'
      );
      setStep('form');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const sysNum = Number(sys);
    const diaNum = Number(dia);
    const pulseNum = Number(pulse);

    if (!sysNum || sysNum < 50 || sysNum > 280) {
      setFormError('請輸入合理的收縮壓數值（50～280 mmHg）');
      return;
    }
    if (!diaNum || diaNum < 30 || diaNum > 180) {
      setFormError('請輸入合理的舒張壓數值（30～180 mmHg）');
      return;
    }
    if (!pulseNum || pulseNum < 30 || pulseNum > 220) {
      setFormError('請輸入合理的心率數值（30～220 bpm）');
      return;
    }

    setFormError(null);
    const iso = datetime ? new Date(datetime).toISOString() : new Date().toISOString();
    onSave(
      {
        sys: Math.round(sysNum),
        dia: Math.round(diaNum),
        pulse: Math.round(pulseNum),
        timestamp: iso,
        tags,
        note: note.trim() || undefined,
        source,
      },
      editingRecord?.id
    );
    onClose();
  };

  const sysNumPreview = Number(sys);
  const diaNumPreview = Number(dia);
  const validPreview = sysNumPreview >= 50 && diaNumPreview >= 30;
  const previewLevel = validPreview
    ? classifyBpOverall(sysNumPreview, diaNumPreview, thresholds)
    : null;
  const previewMeta = previewLevel ? BP_LEVEL_META[previewLevel] : null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="bottom-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 className="sheet-title">
            {editingRecord
              ? '編輯血壓紀錄'
              : step === 'choose'
              ? '添加血壓數據'
              : step === 'scanning'
              ? 'AI 辨識血壓計中'
              : '確認血壓數值'}
          </h2>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="關閉視窗"
          >
            <X size={18} />
          </button>
        </div>

        {/* 隱藏的相機與相簿輸入 */}
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={handleFileChange}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={handleFileChange}
        />

        {step === 'choose' && (
          <div className="choose-grid">
            <button
              id="btn-choose-camera"
              type="button"
              className="choose-card choose-card-primary"
              onClick={() => cameraInputRef.current?.click()}
            >
              <div className="choose-icon-wrap primary">
                <Camera size={26} />
              </div>
              <div className="choose-text">
                <div className="choose-title">
                  拍照辨識血壓計
                  <span className="ai-pill">Gemini AI</span>
                </div>
                <p className="choose-desc">
                  開啟手機相機對準血壓計螢幕，自動讀取收縮壓、舒張壓與心率
                </p>
              </div>
            </button>

            <button
              id="btn-choose-gallery"
              type="button"
              className="choose-card choose-card-soft"
              onClick={() => galleryInputRef.current?.click()}
            >
              <div className="choose-icon-wrap soft">
                <ImageIcon size={22} />
              </div>
              <div className="choose-text">
                <div className="choose-title">從相簿選擇血壓計照片</div>
                <p className="choose-desc">匯入已拍好的血壓計螢幕照片進行 AI 辨識</p>
              </div>
            </button>

            <button
              id="btn-choose-manual"
              type="button"
              className="choose-card"
              onClick={() => {
                setSource('manual');
                setStep('form');
              }}
            >
              <div className="choose-icon-wrap neutral">
                <Edit3 size={22} />
              </div>
              <div className="choose-text">
                <div className="choose-title">手動輸入數據</div>
                <p className="choose-desc">自行輸入收縮壓、舒張壓、心率與情境標籤</p>
              </div>
            </button>
          </div>
        )}

        {step === 'scanning' && (
          <div className="scanning-box">
            {previewUrl && (
              <div className="scan-preview-frame">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="血壓計照片預覽" className="scan-preview-img" />
                <div className="scan-laser" />
              </div>
            )}
            <div className="scanning-status">
              <Sparkles size={18} className="spin-pulse" />
              <span>正在使用 Gemini 3.5 Flash Lite 解析血壓計數值…</span>
            </div>
            <p className="scanning-hint">正在讀取收縮壓 (SYS)、舒張壓 (DIA) 與心率 (PULSE)</p>
          </div>
        )}

        {step === 'form' && (
          <form className="bp-form" onSubmit={handleSubmit}>
            {previewUrl && (
              <div className="mini-photo-bar">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={previewUrl} alt="已拍攝照片" className="mini-photo-thumb" />
                <div className="mini-photo-info">
                  {aiResult && !aiError && (
                    <div className="ai-result-ok">
                      <CheckCircle2 size={15} />
                      <span>
                        AI 辨識完成（信心度：
                        {aiResult.confidence === 'high'
                          ? '高'
                          : aiResult.confidence === 'medium'
                          ? '中'
                          : '低'}
                        ）
                      </span>
                    </div>
                  )}
                  {aiResult?.note && <p className="ai-note-text">{aiResult.note}</p>}
                  {aiError && (
                    <div className="ai-result-err">
                      <AlertCircle size={15} />
                      <span>{aiError}</span>
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  className="retake-btn"
                  onClick={() => cameraInputRef.current?.click()}
                  title="重新拍照"
                >
                  <RotateCcw size={15} />
                  重拍
                </button>
              </div>
            )}

            {/* 三大核心數值輸入 */}
            <div className="metrics-input-grid">
              <label className="metric-field">
                <span className="metric-field-label">收縮壓 SYS</span>
                <input
                  id="input-sys"
                  type="number"
                  inputMode="numeric"
                  min={50}
                  max={280}
                  value={sys}
                  onChange={(e) => setSys(e.target.value)}
                  required
                />
                <span className="metric-unit">mmHg</span>
              </label>

              <label className="metric-field">
                <span className="metric-field-label">舒張壓 DIA</span>
                <input
                  id="input-dia"
                  type="number"
                  inputMode="numeric"
                  min={30}
                  max={180}
                  value={dia}
                  onChange={(e) => setDia(e.target.value)}
                  required
                />
                <span className="metric-unit">mmHg</span>
              </label>

              <label className="metric-field">
                <span className="metric-field-label">心率 PULSE</span>
                <input
                  id="input-pulse"
                  type="number"
                  inputMode="numeric"
                  min={30}
                  max={220}
                  value={pulse}
                  onChange={(e) => setPulse(e.target.value)}
                  required
                />
                <span className="metric-unit">bpm</span>
              </label>
            </div>

            {previewMeta && (
              <div
                className="live-status-banner"
                style={{
                  backgroundColor: previewMeta.softBg,
                  color: previewMeta.textColor,
                }}
              >
                <span
                  className="status-dot"
                  style={{ backgroundColor: previewMeta.dotColor }}
                />
                <span>
                  目前判讀狀態：<strong>{previewMeta.label}</strong>（{sys} / {dia} mmHg）
                </span>
              </div>
            )}

            {/* 測量時間 */}
            <label className="form-row">
              <span className="form-label">測量時間</span>
              <input
                type="datetime-local"
                className="text-input"
                value={datetime}
                onChange={(e) => setDatetime(e.target.value)}
                required
              />
            </label>

            {/* 情境標籤 */}
            <div className="form-row">
              <span className="form-label">情境標籤（可複選）</span>
              <div className="tag-chip-list">
                {ALL_TAGS.map((tagKey) => {
                  const selected = tags.includes(tagKey);
                  const meta = TAG_META[tagKey];
                  return (
                    <button
                      key={tagKey}
                      type="button"
                      className={`tag-chip ${selected ? 'tag-chip-selected' : ''}`}
                      onClick={() => toggleTag(tagKey)}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 備註 */}
            <label className="form-row">
              <span className="form-label">備註（選填）</span>
              <input
                type="text"
                className="text-input"
                placeholder="例如：左手量測、剛起床、頭微暈…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                maxLength={80}
              />
            </label>

            {formError && <p className="form-error">{formError}</p>}

            <div className="form-actions">
              {editingRecord && onDelete && (
                <button
                  type="button"
                  className="btn-danger-outline"
                  onClick={() => {
                    onDelete(editingRecord.id);
                    onClose();
                  }}
                >
                  <Trash2 size={16} />
                  刪除
                </button>
              )}
              <button id="btn-save-record" type="submit" className="btn-primary-full">
                {editingRecord ? '儲存修改' : '確認並儲存紀錄'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
