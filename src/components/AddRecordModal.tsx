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
  Images,
  Loader2,
  FileSpreadsheet,
} from 'lucide-react';
import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
  computeMeanArterialPressure,
  computePulsePressure,
  inferTimeTagsFromDate,
  isHypertensiveCrisis,
} from '@/lib/bpClassification';
import { extractPhotoTimestamp } from '@/lib/exifTime';
import { compressImageToBase64 } from '@/lib/imageCompress';
import { BpRecord, BpTag, BpThresholds, RecognizeBpResult } from '@/lib/types';

interface AddRecordModalProps {
  isOpen: boolean;
  initialMode?: 'choose' | 'manual' | 'edit';
  editingRecord?: BpRecord | null;
  thresholds: BpThresholds;
  onClose: () => void;
  onSave: (record: Omit<BpRecord, 'id'>, existingId?: string) => void;
  onSaveBatch?: (records: Array<Omit<BpRecord, 'id'>>) => void;
  onOpenTableImport?: (tab?: 'excel' | 'photo') => void;
  onDelete?: (id: string) => void;
}

const MAX_BATCH_PHOTOS = 10;

const ALL_TAGS: BpTag[] = [
  'early_morning',
  'noon',
  'evening',
  'morning',
  'bedtime',
  'before_med',
  'after_med',
  'resting',
  'after_exercise',
];

function toLocalDatetimeInput(dateOrIso?: Date | string): string {
  const dt =
    dateOrIso instanceof Date
      ? dateOrIso
      : dateOrIso
      ? new Date(dateOrIso)
      : new Date();
  const offset = dt.getTimezoneOffset() * 60000;
  return new Date(dt.getTime() - offset).toISOString().slice(0, 16);
}

interface DualReadingSlot {
  sys: string;
  dia: string;
  pulse: string;
}

interface BatchItem {
  localId: string;
  fileName: string;
  previewUrl: string | null;
  status: 'pending' | 'scanning' | 'done' | 'error';
  selected: boolean;
  sys: string;
  dia: string;
  pulse: string;
  datetime: string;
  timeSource: 'exif' | 'file' | 'now';
  tags: BpTag[];
  note: string;
  errorMsg?: string;
}

export function AddRecordModal({
  isOpen,
  initialMode = 'choose',
  editingRecord = null,
  thresholds,
  onClose,
  onSave,
  onSaveBatch,
  onOpenTableImport,
  onDelete,
}: AddRecordModalProps) {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const [step, setStep] = useState<'choose' | 'scanning' | 'dual' | 'batch' | 'form'>(
    editingRecord ? 'form' : initialMode === 'manual' ? 'form' : 'choose'
  );
  const [sys, setSys] = useState<string>(editingRecord ? String(editingRecord.sys) : '120');
  const [dia, setDia] = useState<string>(editingRecord ? String(editingRecord.dia) : '80');
  const [pulse, setPulse] = useState<string>(editingRecord ? String(editingRecord.pulse) : '72');
  const [datetime, setDatetime] = useState<string>(
    toLocalDatetimeInput(editingRecord?.timestamp)
  );
  const [timeSourceLabel, setTimeSourceLabel] = useState<string | null>(null);
  const [tags, setTags] = useState<BpTag[]>(
    editingRecord ? editingRecord.tags : inferTimeTagsFromDate(new Date())
  );
  const [note, setNote] = useState<string>(editingRecord?.note || '');
  const [source, setSource] = useState<'camera' | 'manual'>(
    editingRecord?.source || 'manual'
  );

  // 批量匯入照片狀態
  const [batchItems, setBatchItems] = useState<BatchItem[]>([]);
  const [batchProcessing, setBatchProcessing] = useState(false);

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

  // 支援鍵盤 Escape 關閉彈窗
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleTag = (tag: BpTag) => {
    setTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  /**
   * 批量處理多張血壓計照片：自動讀取每張照片 EXIF/建立時間、依時間挑標籤、並行呼叫 Gemini 辨識
   */
  const startBatchImport = async (rawFiles: File[]) => {
    const files = rawFiles.slice(0, MAX_BATCH_PHOTOS);
    setStep('batch');
    setBatchProcessing(true);
    setFormError(null);

    // 1. 先並行解析所有照片的建立時間並初始化預覽清單
    const initialItems: BatchItem[] = await Promise.all(
      files.map(async (file, idx) => {
        const timeInfo = await extractPhotoTimestamp(file);
        const autoTags = inferTimeTagsFromDate(timeInfo.date);
        return {
          localId: `batch-${Date.now()}-${idx}`,
          fileName: file.name,
          previewUrl: null,
          status: 'pending' as const,
          selected: true,
          sys: '',
          dia: '',
          pulse: '',
          datetime: toLocalDatetimeInput(timeInfo.date),
          timeSource: timeInfo.source,
          tags: autoTags,
          note: '',
        };
      })
    );

    setBatchItems(initialItems);

    // 2. 以 2 張並行方式壓縮並呼叫後端 AI 辨識，兼顧速度與 API 穩定性
    const processOne = async (idx: number) => {
      const file = files[idx];
      const itemId = initialItems[idx].localId;

      setBatchItems((prev) =>
        prev.map((it) => (it.localId === itemId ? { ...it, status: 'scanning' } : it))
      );

      try {
        const { base64, mimeType, previewUrl: url } = await compressImageToBase64(file);
        setBatchItems((prev) =>
          prev.map((it) => (it.localId === itemId ? { ...it, previewUrl: url } : it))
        );

        const res = await fetch('/api/recognize-bp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        });

        const data = await res.json();
        if (!res.ok) {
          setBatchItems((prev) =>
            prev.map((it) =>
              it.localId === itemId
                ? {
                    ...it,
                    status: 'error',
                    selected: false,
                    errorMsg: data.detail || data.error || '辨識失敗，可手動補填',
                  }
                : it
            )
          );
          return;
        }

        const parsed = data as RecognizeBpResult;
        const hasValues = parsed.sys !== null && parsed.dia !== null;
        setBatchItems((prev) =>
          prev.map((it) =>
            it.localId === itemId
              ? {
                  ...it,
                  status: hasValues ? 'done' : 'error',
                  selected: hasValues,
                  sys: parsed.sys !== null ? String(parsed.sys) : '',
                  dia: parsed.dia !== null ? String(parsed.dia) : '',
                  pulse: parsed.pulse !== null ? String(parsed.pulse) : '72',
                  errorMsg: hasValues
                    ? undefined
                    : parsed.note || '未能讀取完整血壓數字，請手動補填',
                }
              : it
          )
        );
      } catch (err) {
        setBatchItems((prev) =>
          prev.map((it) =>
            it.localId === itemId
              ? {
                  ...it,
                  status: 'error',
                  selected: false,
                  errorMsg:
                    err instanceof Error ? err.message : '圖片讀取或連線失敗',
                }
              : it
          )
        );
      }
    };

    const concurrency = 2;
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, files.length) }, async () => {
      while (cursor < files.length) {
        const current = cursor++;
        await processOne(current);
      }
    });

    await Promise.all(workers);
    setBatchProcessing(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (fileList.length === 0) return;

    // 單次最多僅限辨識 10 張照片
    if (!dualTargetSlot && fileList.length > MAX_BATCH_PHOTOS) {
      setFormError(
        `單次最多僅限辨識 ${MAX_BATCH_PHOTOS} 張照片（您已選取 ${fileList.length} 張），請重新選取 ${MAX_BATCH_PHOTOS} 張以內的照片。`
      );
      return;
    }

    setFormError(null);

    // 多張照片 → 進入批量辨識與時間自動標註流程
    if (fileList.length > 1 && !dualTargetSlot) {
      await startBatchImport(fileList);
      return;
    }

    const file = fileList[0];
    const targetSlot = dualTargetSlot;
    setAiError(null);
    setAiResult(null);
    setStep('scanning');

    try {
      // 同步讀取照片 EXIF 拍攝時間／檔案建立時間，並自動對應早中晚標籤
      const [timeInfo, compressed] = await Promise.all([
        extractPhotoTimestamp(file),
        compressImageToBase64(file),
      ]);
      const { base64, mimeType, previewUrl: url } = compressed;
      setPreviewUrl(url);

      if (!targetSlot) {
        setDatetime(toLocalDatetimeInput(timeInfo.date));
        setTags(inferTimeTagsFromDate(timeInfo.date));
        setTimeSourceLabel(
          timeInfo.source === 'exif'
            ? '已自動套用照片 EXIF 拍攝時間與時段標籤'
            : timeInfo.source === 'file'
            ? '已自動套用照片建立時間與時段標籤'
            : null
        );
      }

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
      setStep('form');
    } catch (err) {
      setAiError(
        err instanceof Error ? err.message : '圖片處理或網路連線失敗，請改用手動輸入'
      );
      setStep(targetSlot ? 'dual' : 'form');
    }
  };

  const updateBatchItem = (localId: string, patch: Partial<BatchItem>) => {
    setBatchItems((prev) =>
      prev.map((it) => (it.localId === localId ? { ...it, ...patch } : it))
    );
  };

  const toggleBatchTag = (localId: string, tag: BpTag) => {
    setBatchItems((prev) =>
      prev.map((it) => {
        if (it.localId !== localId) return it;
        const exists = it.tags.includes(tag);
        return {
          ...it,
          tags: exists ? it.tags.filter((t) => t !== tag) : [...it.tags, tag],
        };
      })
    );
  };

  const handleSaveAllBatch = () => {
    const validPayloads: Array<Omit<BpRecord, 'id'>> = [];
    for (const item of batchItems) {
      if (!item.selected) continue;
      const s = Number(item.sys);
      const d = Number(item.dia);
      const p = Number(item.pulse) || 72;
      if (!s || s < 50 || s > 280 || !d || d < 30 || d > 180) {
        setFormError(`「${item.fileName}」的血壓數值不完整，請補填或取消勾選`);
        return;
      }
      validPayloads.push({
        sys: Math.round(s),
        dia: Math.round(d),
        pulse: Math.round(Math.min(220, Math.max(30, p))),
        timestamp: item.datetime
          ? new Date(item.datetime).toISOString()
          : new Date().toISOString(),
        tags: item.tags,
        note: item.note.trim() || undefined,
        source: 'camera',
      });
    }

    if (validPayloads.length === 0) {
      setFormError('請至少勾選一筆有效的血壓紀錄');
      return;
    }

    setFormError(null);
    if (onSaveBatch) {
      onSaveBatch(validPayloads);
    } else {
      validPayloads.forEach((p) => onSave(p));
    }
    onClose();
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
    const now = new Date();

    setSys(String(avgS));
    setDia(String(avgD));
    setPulse(String(avgP));
    setNote(`722 兩次平均（第1次 ${s1}/${d1} · 第2次 ${s2}/${d2}）`);
    setDatetime(toLocalDatetimeInput(now));
    setTags(inferTimeTagsFromDate(now));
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

  const batchCompletedCount = batchItems.filter(
    (it) => it.status === 'done' || it.status === 'error'
  ).length;
  const batchSelectedCount = batchItems.filter((it) => it.selected).length;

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
              : step === 'batch'
              ? `批量匯入照片（${batchItems.length}/${MAX_BATCH_PHOTOS} 張）`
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

        {/* 隱藏的相機（單拍）與相簿（支援多選批量匯入，單次上限 10 張）輸入 */}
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
          multiple
          className="sr-only"
          onChange={handleFileChange}
        />

        {step === 'choose' && (
          <div className="choose-sections">
            {formError && (
              <div className="ai-banner warning" role="alert">
                <AlertTriangle size={16} />
                <span>{formError}</span>
              </div>
            )}

            {/* 區塊 1：Gemini AI 智慧辨識群組（統一於標頭顯示一次 Gemini AI 徽章） */}
            <div className="choose-section">
              <div className="choose-section-head">
                <span className="choose-section-title">
                  <Sparkles size={13} /> 智慧辨識與批次匯入
                </span>
                <span className="ai-pill">Gemini AI</span>
              </div>

              <div className="choose-grid">
                <button
                  id="btn-choose-camera"
                  type="button"
                  className="choose-card choose-card-primary"
                  onClick={() => {
                    setFormError(null);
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
                      <span className="tag-722-pill">單張快拍</span>
                    </div>
                    <p className="choose-desc">
                      開啟手機相機對準血壓計螢幕，自動讀取數值與時段標籤
                    </p>
                  </div>
                </button>

                <button
                  id="btn-choose-gallery"
                  type="button"
                  className="choose-card choose-card-soft"
                  onClick={() => {
                    setFormError(null);
                    setDualTargetSlot(null);
                    galleryInputRef.current?.click();
                  }}
                >
                  <div className="choose-icon-wrap soft">
                    <Images size={23} />
                  </div>
                  <div className="choose-text">
                    <div className="choose-title">
                      從相簿批量匯入照片
                      <span className="tag-722-pill">最多 {MAX_BATCH_PHOTOS} 張</span>
                    </div>
                    <p className="choose-desc">
                      一次最多選取 {MAX_BATCH_PHOTOS} 張裝置照片，自動讀取建立時間並套用早上／中午／晚上標籤
                    </p>
                  </div>
                </button>

                <button
                  id="btn-choose-dual-722"
                  type="button"
                  className="choose-card choose-card-soft"
                  onClick={() => {
                    setFormError(null);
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
                      間隔 1 分鐘量測兩次（支援 AI 拍照辨識或手輸），自動計算精準平均值
                    </p>
                  </div>
                </button>

                {onOpenTableImport && (
                  <button
                    id="btn-choose-table-import"
                    type="button"
                    className="choose-card choose-card-soft"
                    onClick={() => {
                      setFormError(null);
                      onClose();
                      onOpenTableImport('excel');
                    }}
                  >
                    <div className="choose-icon-wrap soft">
                      <FileSpreadsheet size={23} />
                    </div>
                    <div className="choose-text">
                      <div className="choose-title">
                        匯入 Excel ／ 拍攝紀錄表
                        <span className="tag-722-pill">Excel / 拍照</span>
                      </div>
                      <p className="choose-desc">
                        直接匯入多工作表 Excel／CSV 血壓表，或拍攝紙本／螢幕表格整頁批次匯入
                      </p>
                    </div>
                  </button>
                )}
              </div>
            </div>

            {/* 區塊 2：手動紀錄 */}
            <div className="choose-section">
              <div className="choose-section-head subtle">
                <span className="choose-section-title">手動紀錄</span>
              </div>

              <button
                id="btn-choose-manual"
                type="button"
                className="choose-card"
                onClick={() => {
                  const now = new Date();
                  setFormError(null);
                  setSource('manual');
                  setDatetime(toLocalDatetimeInput(now));
                  setTags(inferTimeTagsFromDate(now));
                  setTimeSourceLabel(null);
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
            <p className="scanning-hint">正在讀取收縮壓 (SYS)、舒張壓 (DIA) 與照片拍攝時間</p>
          </div>
        )}

        {step === 'batch' && (
          <div className="batch-import-wrap">
            {/* 批量辨識進度條 */}
            <div className="batch-progress-bar">
              <div className="batch-progress-head">
                <span>
                  {batchProcessing ? (
                    <>
                      <Loader2 size={14} className="spin" /> 正在 AI 辨識照片（{batchCompletedCount} /{' '}
                      {batchItems.length}）…
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={14} /> 已完成 {batchItems.length} 張照片解析，請確認後一鍵儲存
                    </>
                  )}
                </span>
              </div>
              <div className="progress-bar-track" style={{ marginBottom: 0, marginTop: 6 }}>
                <div
                  className="progress-bar-fill"
                  style={{
                    width: `${
                      batchItems.length
                        ? Math.round((batchCompletedCount / batchItems.length) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="batch-items-list">
              {batchItems.map((item) => {
                const sNum = Number(item.sys);
                const dNum = Number(item.dia);
                const validBp = sNum >= 50 && dNum >= 30;
                const lvl = validBp ? classifyBpOverall(sNum, dNum, thresholds) : null;
                const lvlMeta = lvl ? BP_LEVEL_META[lvl] : null;

                return (
                  <div
                    key={item.localId}
                    className={`batch-item-card ${!item.selected ? 'unselected' : ''}`}
                  >
                    <div className="batch-item-top">
                      <label className="batch-check-label">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) =>
                            updateBatchItem(item.localId, { selected: e.target.checked })
                          }
                        />
                        {item.previewUrl ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={item.previewUrl}
                            alt={item.fileName}
                            className="batch-thumb"
                          />
                        ) : (
                          <div className="batch-thumb placeholder">
                            <ImageIcon size={16} />
                          </div>
                        )}
                      </label>

                      <div className="batch-item-meta">
                        <div className="batch-file-row">
                          <span className="batch-file-name">{item.fileName}</span>
                          {item.status === 'scanning' || item.status === 'pending' ? (
                            <span className="batch-status-pill scanning">
                              <Loader2 size={11} className="spin" /> 辨識中
                            </span>
                          ) : item.status === 'done' ? (
                            <span className="batch-status-pill ok">
                              <CheckCircle2 size={11} /> 已辨識
                            </span>
                          ) : (
                            <span className="batch-status-pill warn">
                              <AlertCircle size={11} /> 待補填
                            </span>
                          )}
                        </div>
                        <div className="batch-time-source">
                          {item.timeSource === 'exif'
                            ? '📷 EXIF 拍攝時間'
                            : item.timeSource === 'file'
                            ? '📄 檔案建立時間'
                            : '🕒 預設當前時間'}
                          {lvlMeta && (
                            <span
                              className="batch-level-inline"
                              style={{ color: lvlMeta.textColor }}
                            >
                              {' '}
                              · {lvlMeta.label}
                            </span>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        className="batch-remove-btn"
                        aria-label="移除此張"
                        onClick={() =>
                          setBatchItems((prev) =>
                            prev.filter((it) => it.localId !== item.localId)
                          )
                        }
                      >
                        <X size={15} />
                      </button>
                    </div>

                    {item.errorMsg && (
                      <div className="batch-item-error">{item.errorMsg}</div>
                    )}

                    {/* 可直接微調的三項數值 */}
                    <div className="batch-inputs-row">
                      <label className="batch-num-field">
                        <span>收縮壓</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="SYS"
                          value={item.sys}
                          onChange={(e) =>
                            updateBatchItem(item.localId, {
                              sys: e.target.value,
                              selected: true,
                            })
                          }
                        />
                      </label>
                      <label className="batch-num-field">
                        <span>舒張壓</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="DIA"
                          value={item.dia}
                          onChange={(e) =>
                            updateBatchItem(item.localId, {
                              dia: e.target.value,
                              selected: true,
                            })
                          }
                        />
                      </label>
                      <label className="batch-num-field">
                        <span>心率</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          placeholder="BPM"
                          value={item.pulse}
                          onChange={(e) =>
                            updateBatchItem(item.localId, { pulse: e.target.value })
                          }
                        />
                      </label>
                    </div>

                    {/* 可微調的測量時間（修改時間時自動同步調整早中晚標籤） */}
                    <input
                      type="datetime-local"
                      className="text-input batch-dt-input"
                      value={item.datetime}
                      onChange={(e) => {
                        const val = e.target.value;
                        const dt = val ? new Date(val) : null;
                        updateBatchItem(item.localId, {
                          datetime: val,
                          ...(dt && !Number.isNaN(dt.getTime())
                            ? { tags: inferTimeTagsFromDate(dt) }
                            : {}),
                        });
                      }}
                    />

                    {/* 時段與情境標籤 */}
                    <div className="batch-tags-row">
                      {ALL_TAGS.map((tagKey) => {
                        const active = item.tags.includes(tagKey);
                        return (
                          <button
                            key={tagKey}
                            type="button"
                            className={`tag-chip compact ${
                              active ? 'tag-chip-selected' : ''
                            }`}
                            onClick={() => toggleBatchTag(item.localId, tagKey)}
                          >
                            {TAG_META[tagKey].label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {formError && <p className="form-error">{formError}</p>}

            <div className="form-actions">
              <button
                type="button"
                className="btn-secondary-full"
                onClick={() => galleryInputRef.current?.click()}
                disabled={batchProcessing}
              >
                重新選圖
              </button>
              <button
                id="btn-save-batch"
                type="button"
                className="btn-primary-full"
                disabled={batchProcessing || batchSelectedCount === 0}
                onClick={handleSaveAllBatch}
              >
                {batchProcessing
                  ? 'AI 辨識中…'
                  : `一次儲存 ${batchSelectedCount} 筆紀錄`}
              </button>
            </div>
          </div>
        )}

        {step === 'dual' && (
          <div className="dual-722-wrap">
            {/* 步驟指示條 */}
            <div className="dual-steps-bar">
              <span className={`dual-step-pill ${dualStage === 'first' ? 'active' : 'done'}`}>
                1. 第一次量測
              </span>
              <span
                className={`dual-step-pill ${
                  dualStage === 'rest'
                    ? 'active'
                    : dualStage === 'second'
                    ? 'done'
                    : ''
                }`}
              >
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
                    if (
                      !Number(reading1.sys) ||
                      !Number(reading1.dia) ||
                      !Number(reading1.pulse)
                    ) {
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
                  <Clock size={22} color="var(--primary)" />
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
                  {timeSourceLabel && (
                    <p className="ai-time-badge">{timeSourceLabel}</p>
                  )}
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

            {/* 測量時間（修改時自動更新早／中／晚標籤） */}
            <label className="form-row">
              <span className="form-label">測量時間</span>
              <input
                type="datetime-local"
                className="text-input"
                value={datetime}
                onChange={(e) => {
                  const val = e.target.value;
                  setDatetime(val);
                  if (!editingRecord && val) {
                    const dt = new Date(val);
                    if (!Number.isNaN(dt.getTime())) {
                      setTags(inferTimeTagsFromDate(dt));
                    }
                  }
                }}
                required
              />
            </label>

            {/* 情境標籤 */}
            <div className="form-row">
              <span className="form-label">時段與情境標籤（可複選）</span>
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
