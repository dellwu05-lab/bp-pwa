'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Edit3,
  Image as ImageIcon,
  X,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  RotateCcw,
  Trash2,
  Repeat,
  Clock,
  ArrowRight,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
  computeMeanArterialPressure,
  computePulsePressure,
  isHypertensiveCrisis,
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

interface DualReadingSlot {
  sys: string;
  dia: string;
  pulse: string;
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

  const [step, setStep] = useState<'choose' | 'scanning' | 'dual' | 'form'>(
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

  // 722 連量兩次取平均狀態
  const [dualTargetSlot, setDualTargetSlot] = useState<1 | 2 | null>(null);
  const [dualStage, setDualStage] = useState<'first' | 'rest' | 'second'>('first');
  const [restSeconds, setRestSeconds] = useState<number>(60);
  const [reading1, setReading1] = useState<DualReadingSlot>({
    sys: '',
    dia: '',
    pulse: '',
  });
  const [reading2, setReading2] = useState<DualReadingSlot>({
    sys: '',
    dia: '',
    pulse: '',
  });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<RecognizeBpResult | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // 722 兩次量測間隔 60 秒倒數
  useEffect(() => {
    if (step !== 'dual' || dualStage !== 'rest') return;
    if (restSeconds <= 0) {
      queueMicrotask(() => setDualStage('second'));
      return;
    }
    const timer = window.setInterval(() => {
      setRestSeconds((prev) => {
        if (prev <= 1) {
          setDualStage('second');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [step, dualStage, restSeconds]);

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

    const targetSlot = dualTargetSlot;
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
        setStep(targetSlot ? 'dual' : 'form');
        return;
      }

      const parsed = data as RecognizeBpResult;
      setAiResult(parsed);
      setSource('camera');

      if (targetSlot === 1) {
        setReading1({
          sys: parsed.sys !== null ? String(parsed.sys) : reading1.sys,
          dia: parsed.dia !== null ? String(parsed.dia) : reading1.dia,
          pulse: parsed.pulse !== null ? String(parsed.pulse) : reading1.pulse,
        });
        setDualTargetSlot(null);
        setStep('dual');
        return;
      }
      if (targetSlot === 2) {
        setReading2({
          sys: parsed.sys !== null ? String(parsed.sys) : reading2.sys,
          dia: parsed.dia !== null ? String(parsed.dia) : reading2.dia,
          pulse: parsed.pulse !== null ? String(parsed.pulse) : reading2.pulse,
        });
        setDualTargetSlot(null);
        setStep('dual');
        return;
      }

      if (parsed.sys !== null) setSys(String(parsed.sys));
      if (parsed.dia !== null) setDia(String(parsed.dia));
      if (parsed.pulse !== null) setPulse(String(parsed.pulse));
      setDatetime(toLocalDatetimeInput());
      setStep('form');
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : '圖片處理或網路連線失敗，請改用手動輸入'
      );
      setStep(targetSlot ? 'dual' : 'form');
    }
  };

  const applyDualAverage = () => {
    const s1 = Number(reading1.sys);
    const d1 = Number(reading1.dia);
    const p1 = Number(reading1.pulse);
    const s2 = Number(reading2.sys);
    const d2 = Number(reading2.dia);
    const p2 = Number(reading2.pulse);

    if (!s1 || !d1 || !p1 || !s2 || !d2 || !p2) {
      setAiError('請完整填入第 1 次與第 2 次的收縮壓、舒張壓與心率');
      return;
    }

    const avgS = Math.round((s1 + s2) / 2);
    const avgD = Math.round((d1 + d2) / 2);
    const avgP = Math.round((p1 + p2) / 2);

    setSys(String(avgS));
    setDia(String(avgD));
    setPulse(String(avgP));
    setNote(`722 兩次平均（第1次 ${s1}/${d1} · 第2次 ${s2}/${d2}）`);
    setDatetime(toLocalDatetimeInput());
    setAiError(null);
    setStep('form');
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
  const pulsePressure = validPreview
    ? computePulsePressure(sysNumPreview, diaNumPreview)
    : null;
  const mapValue = validPreview
    ? computeMeanArterialPressure(sysNumPreview, diaNumPreview)
    : null;
  const crisisAlert = validPreview
    ? isHypertensiveCrisis(sysNumPreview, diaNumPreview)
    : false;

  const dualDiffSys =
    Number(reading1.sys) > 0 && Number(reading2.sys) > 0
      ? Math.abs(Number(reading1.sys) - Number(reading2.sys))
      : null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 className="sheet-title">
            {editingRecord
              ? '編輯血壓紀錄'
              : step === 'choose'
              ? '添加血壓數據'
              : step === 'scanning'
              ? 'AI 辨識血壓計中'
              : step === 'dual'
              ? '722 連量 2 次取平均'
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
              onClick={() => {
                setDualTargetSlot(null);
                cameraInputRef.current?.click();
              }}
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
              id="btn-choose-dual-722"
              type="button"
              className="choose-card choose-card-soft"
              onClick={() => {
                setDualStage('first');
                setRestSeconds(60);
                setAiError(null);
                setStep('dual');
              }}
            >
              <div className="choose-icon-wrap soft">
                <Repeat size={22} />
              </div>
              <div className="choose-text">
                <div className="choose-title">
                  722 連量 2 次取平均
                  <span className="tag-722-pill">醫師推薦</span>
                </div>
                <p className="choose-desc">
                  間隔 1 分鐘量測兩次（可拍照或手輸），自動計算精準平均值
                </p>
              </div>
            </button>

            <button
              id="btn-choose-gallery"
              type="button"
              className="choose-card choose-card-soft"
              onClick={() => {
                setDualTargetSlot(null);
                galleryInputRef.current?.click();
              }}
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

        {step === 'dual' && (
          <div className="dual-722-wrap">
            {/* 步驟指示條 */}
            <div className="dual-steps-bar">
              <span className={`dual-step-pill ${dualStage === 'first' ? 'active' : 'done'}`}>
                1. 第一次量測
              </span>
              <span className={`dual-step-pill ${dualStage === 'rest' ? 'active' : dualStage === 'second' ? 'done' : ''}`}>
                2. 間隔 1 分鐘
              </span>
              <span className={`dual-step-pill ${dualStage === 'second' ? 'active' : ''}`}>
                3. 第二次取平均
              </span>
            </div>

            {aiError && (
              <div className="ai-result-err" style={{ marginBottom: 10 }}>
                <AlertCircle size={15} />
                <span>{aiError}</span>
              </div>
            )}

            {dualStage === 'first' && (
              <div className="dual-panel">
                <div className="dual-panel-head">
                  <strong>第 1 次量測數值</strong>
                  <button
                    type="button"
                    className="dual-cam-btn"
                    onClick={() => {
                      setDualTargetSlot(1);
                      cameraInputRef.current?.click();
                    }}
                  >
                    <Camera size={14} />
                    拍照辨識
                  </button>
                </div>

                <div className="metrics-input-grid">
                  <label className="metric-field">
                    <span className="metric-field-label">收縮壓 SYS</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="122"
                      value={reading1.sys}
                      onChange={(e) => setReading1({ ...reading1, sys: e.target.value })}
                    />
                    <span className="metric-unit">mmHg</span>
                  </label>
                  <label className="metric-field">
                    <span className="metric-field-label">舒張壓 DIA</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="80"
                      value={reading1.dia}
                      onChange={(e) => setReading1({ ...reading1, dia: e.target.value })}
                    />
                    <span className="metric-unit">mmHg</span>
                  </label>
                  <label className="metric-field">
                    <span className="metric-field-label">心率 PULSE</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="72"
                      value={reading1.pulse}
                      onChange={(e) => setReading1({ ...reading1, pulse: e.target.value })}
                    />
                    <span className="metric-unit">bpm</span>
                  </label>
                </div>

                <button
                  type="button"
                  className="btn-primary-full"
                  style={{ marginTop: 14, width: '100%' }}
                  onClick={() => {
                    if (!Number(reading1.sys) || !Number(reading1.dia) || !Number(reading1.pulse)) {
                      setAiError('請先拍照辨識或輸入第 1 次完整數值');
                      return;
                    }
                    setAiError(null);
                    setRestSeconds(60);
                    setDualStage('rest');
                  }}
                >
                  <span>完成第 1 次，開始 1 分鐘靜坐間隔</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            )}

            {dualStage === 'rest' && (
              <div className="dual-rest-box">
                <div className="rest-timer-circle">
                  <Clock size={22} color="#3B7A6E" />
                  <strong>{restSeconds}s</strong>
                  <span>靜坐放鬆中</span>
                </div>
                <p className="dual-rest-hint">
                  第 1 次紀錄：{reading1.sys} / {reading1.dia} mmHg（心率 {reading1.pulse}）
                  <br />
                  請維持靜坐不翹腳，間隔 1 分鐘後量測第 2 次數值更準確。
                </p>
                <button
                  type="button"
                  className="btn-secondary-full"
                  style={{ width: '100%' }}
                  onClick={() => setDualStage('second')}
                >
                  跳過倒數，立即輸入第 2 次
                </button>
              </div>
            )}

            {dualStage === 'second' && (
              <div className="dual-panel">
                <div className="dual-summary-chip">
                  第 1 次：{reading1.sys} / {reading1.dia} mmHg · {reading1.pulse} bpm
                </div>

                <div className="dual-panel-head">
                  <strong>第 2 次量測數值</strong>
                  <button
                    type="button"
                    className="dual-cam-btn"
                    onClick={() => {
                      setDualTargetSlot(2);
                      cameraInputRef.current?.click();
                    }}
                  >
                    <Camera size={14} />
                    拍照辨識
                  </button>
                </div>

                <div className="metrics-input-grid">
                  <label className="metric-field">
                    <span className="metric-field-label">收縮壓 SYS</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="118"
                      value={reading2.sys}
                      onChange={(e) => setReading2({ ...reading2, sys: e.target.value })}
                    />
                    <span className="metric-unit">mmHg</span>
                  </label>
                  <label className="metric-field">
                    <span className="metric-field-label">舒張壓 DIA</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="78"
                      value={reading2.dia}
                      onChange={(e) => setReading2({ ...reading2, dia: e.target.value })}
                    />
                    <span className="metric-unit">mmHg</span>
                  </label>
                  <label className="metric-field">
                    <span className="metric-field-label">心率 PULSE</span>
                    <input
                      type="number"
                      inputMode="numeric"
                      placeholder="70"
                      value={reading2.pulse}
                      onChange={(e) => setReading2({ ...reading2, pulse: e.target.value })}
                    />
                    <span className="metric-unit">bpm</span>
                  </label>
                </div>

                {dualDiffSys !== null && dualDiffSys > 10 && (
                  <div className="inline-tip" style={{ marginTop: 10 }}>
                    提醒：兩次收縮壓差距達 {dualDiffSys} mmHg（超過 10 mmHg），建議可休息 1 分鐘後確認壓脈帶鬆緊。
                  </div>
                )}

                <button
                  type="button"
                  className="btn-primary-full"
                  style={{ marginTop: 14, width: '100%' }}
                  onClick={applyDualAverage}
                >
                  計算兩次平均並前往儲存
                </button>
              </div>
            )}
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
                  onClick={() => {
                    setDualTargetSlot(null);
                    cameraInputRef.current?.click();
                  }}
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

            {crisisAlert && (
              <div className="crisis-alert-box">
                <AlertTriangle size={18} />
                <div>
                  <strong>高血壓危象提醒（≥ 180 / 120 mmHg）</strong>
                  <p>
                    請先靜坐休息 5 分鐘後重新量測；若伴隨胸痛、呼吸困難、劇烈頭痛或視力模糊，請立即就醫。
                  </p>
                </div>
              </div>
            )}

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
                  判讀狀態：<strong>{previewMeta.label}</strong>
                  {pulsePressure !== null && mapValue !== null && (
                    <> · 脈壓差 {pulsePressure} · MAP {mapValue}</>
                  )}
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
                maxLength={100}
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
