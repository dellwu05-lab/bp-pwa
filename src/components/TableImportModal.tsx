'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  FileSpreadsheet,
  Camera,
  Images,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Trash2,
  Layers,
  Upload,
} from 'lucide-react';
import { BpRecord, BpTag, BpThresholds } from '@/lib/types';
import {
  BP_LEVEL_META,
  TAG_META,
  classifyBpOverall,
  inferTimeTagsFromDate,
} from '@/lib/bpClassification';
import { compressImageToBase64 } from '@/lib/imageCompress';
import {
  ParsedTableRow,
  PreviewImportRecord,
  buildPreviewRecords,
  parseSpreadsheetBuffer,
} from '@/lib/spreadsheetParser';

const MAX_TABLE_PHOTOS = 5;

const QUICK_TAGS: BpTag[] = [
  'early_morning',
  'noon',
  'evening',
  'morning',
  'bedtime',
  'before_med',
  'after_med',
];

interface TableImportModalProps {
  isOpen: boolean;
  initialTab?: 'excel' | 'photo';
  existingRecords: BpRecord[];
  thresholds: BpThresholds;
  onClose: () => void;
  onSaveBatch: (records: Array<Omit<BpRecord, 'id'>>) => void;
}

export function TableImportModal({
  isOpen,
  initialTab = 'excel',
  existingRecords,
  thresholds,
  onClose,
  onSaveBatch,
}: TableImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const photoCameraRef = useRef<HTMLInputElement | null>(null);
  const photoGalleryRef = useRef<HTMLInputElement | null>(null);

  const currentYear = new Date().getFullYear();
  const [activeTab, setActiveTab] = useState<'excel' | 'photo'>(initialTab);
  const [step, setStep] = useState<'upload' | 'processing' | 'review'>('upload');
  const [defaultYear, setDefaultYear] = useState<number>(currentYear);

  const [sourceLabel, setSourceLabel] = useState<string>('');
  const [importSourceType, setImportSourceType] = useState<'manual' | 'camera'>('manual');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [rawFallbackText, setRawFallbackText] = useState<string | null>(null);

  // 解析進度（AI 拍照表格多張時使用）
  const [progressText, setProgressText] = useState<string>('');
  const [progressPct, setProgressPct] = useState<number>(0);

  // 原始解析列 + 工作表 + 合併/展開模式
  const [parsedRows, setParsedRows] = useState<ParsedTableRow[]>([]);
  const [sheets, setSheets] = useState<Array<{ name: string; rowCount: number }>>([]);
  const [enabledSheets, setEnabledSheets] = useState<Set<string>>(new Set());
  const [multiMode, setMultiMode] = useState<'average' | 'expand'>('average');

  // 預覽可編輯清單
  const [previewList, setPreviewList] = useState<PreviewImportRecord[]>([]);

  useEffect(() => {
    if (!isOpen) return;
    queueMicrotask(() => {
      setActiveTab(initialTab);
      setStep('upload');
      setErrorMsg(null);
      setWarnings([]);
      setRawFallbackText(null);
      setParsedRows([]);
      setSheets([]);
      setEnabledSheets(new Set());
      setPreviewList([]);
      setMultiMode('average');
      setProgressText('');
      setProgressPct(0);
    });
  }, [isOpen, initialTab]);

  const hasMultiReadingRows = useMemo(
    () => parsedRows.some((r) => r.readings.length > 1),
    [parsedRows]
  );

  const applyParsedResult = (
    rows: ParsedTableRow[],
    sheetList: Array<{ name: string; rowCount: number }>,
    mode: 'average' | 'expand',
    label: string,
    srcType: 'manual' | 'camera',
    warnList: string[]
  ) => {
    setSourceLabel(label);
    setImportSourceType(srcType);
    setParsedRows(rows);
    setSheets(sheetList);
    setEnabledSheets(new Set(sheetList.map((s) => s.name)));
    setWarnings(warnList);
    setMultiMode(mode);
    setPreviewList(buildPreviewRecords(rows, mode, existingRecords));
    setStep('review');
  };

  const handleModeSwitch = (nextMode: 'average' | 'expand') => {
    if (nextMode === multiMode) return;
    setMultiMode(nextMode);
    const activeRows = parsedRows.filter((r) => enabledSheets.has(r.sheetName));
    setPreviewList(buildPreviewRecords(activeRows, nextMode, existingRecords));
  };

  const toggleSheetFilter = (sheetName: string) => {
    const next = new Set(enabledSheets);
    if (next.has(sheetName)) {
      if (next.size === 1) return; // 至少保留一個工作表
      next.delete(sheetName);
    } else {
      next.add(sheetName);
    }
    setEnabledSheets(next);
    const activeRows = parsedRows.filter((r) => next.has(r.sheetName));
    setPreviewList(buildPreviewRecords(activeRows, multiMode, existingRecords));
  };

  /* ---------------------------------------------------------
     方式 1：解析 Excel (.xlsx) / CSV / TSV 檔案
     --------------------------------------------------------- */
  const handleSpreadsheetUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setRawFallbackText(null);
    setWarnings([]);

    try {
      const buffer = await file.arrayBuffer();
      const result = parseSpreadsheetBuffer(buffer, file.name, defaultYear);

      if (result.rows.length === 0) {
        setRawFallbackText(result.rawPreviewText || null);
        setSourceLabel(file.name);
        setErrorMsg(
          result.warnings[0] ||
            '未在此檔案中找到符合格式之血壓紀錄，請確認欄位名稱或使用 Gemini AI 智慧解析。'
        );
        return;
      }

      applyParsedResult(
        result.rows,
        result.sheets,
        'average',
        file.name,
        'manual',
        result.warnings
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '解析試算表失敗，請確認檔案格式。');
    }
  };

  /* ---------------------------------------------------------
     備援：將無法自動偵測表頭的試算表文字交由 Gemini AI 解析
     --------------------------------------------------------- */
  const handleAiTextFallback = async () => {
    if (!rawFallbackText) return;
    setErrorMsg(null);
    setStep('processing');
    setProgressText('正在使用 Gemini AI 智慧解析表格欄位…');
    setProgressPct(45);

    try {
      const res = await fetch('/api/recognize-bp-table', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tableText: rawFallbackText,
          defaultYear,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.detail || data.error || 'AI 表格解析失敗');
        setStep('upload');
        return;
      }

      const aiRows: ParsedTableRow[] = (data.rows || []).map(
        (
          r: {
            date: string;
            time: string;
            period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
            readings: Array<{ sys: number; dia: number; pulse: number | null }>;
            note?: string;
          },
          idx: number
        ) => ({
          rowId: `ai-txt-${idx}`,
          sheetName: sourceLabel || 'AI 解析表格',
          date: r.date,
          time: r.time,
          period: r.period,
          readings: r.readings,
          note: r.note,
        })
      );

      if (aiRows.length === 0) {
        setErrorMsg('Gemini AI 未能在此表格中偵測到有效的血壓數字，請確認檔案內容。');
        setStep('upload');
        return;
      }

      applyParsedResult(
        aiRows,
        [{ name: sourceLabel || 'AI 解析表格', rowCount: aiRows.length }],
        'average',
        sourceLabel || 'AI 解析表格',
        'manual',
        data.warnings || []
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '連線失敗，請稍後再試');
      setStep('upload');
    }
  };

  /* ---------------------------------------------------------
     方式 2：AI 拍攝／批次選取紀錄表照片（單次最多 5 張）
     --------------------------------------------------------- */
  const handleTablePhotosUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files ? Array.from(e.target.files) : [];
    e.target.value = '';
    if (files.length === 0) return;

    if (files.length > MAX_TABLE_PHOTOS) {
      setErrorMsg(
        `紀錄表拍照單次最多僅限 ${MAX_TABLE_PHOTOS} 張（您選取了 ${files.length} 張），請重新選取 ${MAX_TABLE_PHOTOS} 張以內的照片。`
      );
      return;
    }

    setErrorMsg(null);
    setStep('processing');
    setProgressPct(10);
    setProgressText(`準備以 Gemini AI 解析 ${files.length} 張血壓紀錄表…`);

    const allRows: ParsedTableRow[] = [];
    const sheetSummary: Array<{ name: string; rowCount: number }> = [];
    const collectedWarnings: string[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const pageLabel = files.length === 1 ? '拍攝紀錄表' : `第 ${i + 1} 頁（${file.name.slice(0, 12)}）`;
      setProgressText(`正在解析第 ${i + 1} / ${files.length} 張表格照片…`);
      setProgressPct(Math.round(((i + 0.35) / files.length) * 100));

      try {
        // 表格文字較密，使用較高解析度 1600px 以保持數字清晰
        const { base64, mimeType } = await compressImageToBase64(file, 1600, 0.85);
        const res = await fetch('/api/recognize-bp-table', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType,
            defaultYear,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          collectedWarnings.push(`${pageLabel}：${data.detail || data.error || '辨識失敗'}`);
          continue;
        }

        const pageRows: ParsedTableRow[] = (data.rows || []).map(
          (
            r: {
              date: string;
              time: string;
              period?: 'early_morning' | 'noon' | 'evening' | 'bedtime';
              readings: Array<{ sys: number; dia: number; pulse: number | null }>;
              note?: string;
            },
            idx: number
          ) => ({
            rowId: `ai-img-${i}-${idx}`,
            sheetName: pageLabel,
            date: r.date,
            time: r.time,
            period: r.period,
            readings: r.readings,
            note: r.note,
          })
        );

        if (pageRows.length > 0) {
          allRows.push(...pageRows);
          sheetSummary.push({ name: pageLabel, rowCount: pageRows.length });
        } else {
          collectedWarnings.push(`${pageLabel}：未辨識到有效血壓列，請確認光線與對焦`);
        }

        if (Array.isArray(data.warnings)) {
          data.warnings.forEach((w: string) => collectedWarnings.push(`${pageLabel}：${w}`));
        }
      } catch (err) {
        collectedWarnings.push(
          `${pageLabel}：${err instanceof Error ? err.message : '圖片讀取或連線失敗'}`
        );
      }

      setProgressPct(Math.round(((i + 1) / files.length) * 100));
    }

    if (allRows.length === 0) {
      setErrorMsg(
        collectedWarnings[0] || '未能從照片中辨識出任何血壓紀錄，請確認表格清晰對焦後再試。'
      );
      setStep('upload');
      return;
    }

    applyParsedResult(
      allRows,
      sheetSummary,
      'average',
      `AI 紀錄表（${files.length} 張）`,
      'camera',
      collectedWarnings
    );
  };

  /* ---------------------------------------------------------
     預覽清單編輯與一鍵儲存
     --------------------------------------------------------- */
  const updateItem = (id: string, patch: Partial<PreviewImportRecord>) => {
    setPreviewList((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const toggleItemTag = (id: string, tag: BpTag) => {
    setPreviewList((prev) =>
      prev.map((it) => {
        if (it.id !== id) return it;
        const exists = it.tags.includes(tag);
        return {
          ...it,
          tags: exists ? it.tags.filter((t) => t !== tag) : [...it.tags, tag],
        };
      })
    );
  };

  const removeItem = (id: string) => {
    setPreviewList((prev) => prev.filter((it) => it.id !== id));
  };

  const selectOnlyNew = () => {
    setPreviewList((prev) => prev.map((it) => ({ ...it, selected: !it.isDuplicate })));
  };

  const selectAll = (checked: boolean) => {
    setPreviewList((prev) => prev.map((it) => ({ ...it, selected: checked })));
  };

  const selectedCount = useMemo(
    () => previewList.filter((it) => it.selected).length,
    [previewList]
  );
  const duplicateCount = useMemo(
    () => previewList.filter((it) => it.isDuplicate).length,
    [previewList]
  );

  const handleConfirmImport = () => {
    const payloads: Array<Omit<BpRecord, 'id'>> = [];

    for (const item of previewList) {
      if (!item.selected) continue;
      const sys = Number(item.sys);
      const dia = Number(item.dia);
      const pulse = Number(item.pulse) || 72;
      if (!sys || sys < 50 || sys > 280 || !dia || dia < 30 || dia > 180) {
        setErrorMsg(`日期 ${item.datetime.replace('T', ' ')} 的血壓數值不合理，請修正或取消勾選`);
        return;
      }
      const parsedDate = item.datetime ? new Date(item.datetime) : new Date();
      if (Number.isNaN(parsedDate.getTime())) {
        setErrorMsg(`有一筆紀錄的日期格式不正確，請檢查後再儲存`);
        return;
      }
      payloads.push({
        sys: Math.round(sys),
        dia: Math.round(dia),
        pulse: Math.round(Math.min(220, Math.max(30, pulse))),
        timestamp: parsedDate.toISOString(),
        tags: item.tags,
        note: item.note.trim() || undefined,
        source: importSourceType,
      });
    }

    if (payloads.length === 0) {
      setErrorMsg('請至少勾選一筆要匯入的血壓紀錄');
      return;
    }

    setErrorMsg(null);
    onSaveBatch(payloads);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div
        className="bottom-sheet table-import-sheet"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="sheet-header">
          <h2 className="sheet-title">
            {step === 'upload'
              ? '匯入血壓紀錄表'
              : step === 'processing'
              ? 'Gemini AI 解析表格中'
              : `核對匯入紀錄（共 ${previewList.length} 筆）`}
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

        {/* 隱藏檔案輸入 */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.csv,.tsv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv"
          className="sr-only"
          onChange={handleSpreadsheetUpload}
        />
        <input
          ref={photoCameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="sr-only"
          onChange={handleTablePhotosUpload}
        />
        <input
          ref={photoGalleryRef}
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          onChange={handleTablePhotosUpload}
        />

        {/* ============ STEP 1: 上傳或拍照選擇 ============ */}
        {step === 'upload' && (
          <div className="table-import-body">
            <div className="table-mode-tabs">
              <button
                type="button"
                className={`table-mode-tab ${activeTab === 'excel' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('excel');
                  setErrorMsg(null);
                }}
              >
                <FileSpreadsheet size={16} />
                Excel / CSV 匯入
              </button>
              <button
                type="button"
                className={`table-mode-tab ${activeTab === 'photo' ? 'active' : ''}`}
                onClick={() => {
                  setActiveTab('photo');
                  setErrorMsg(null);
                }}
              >
                <Sparkles size={15} />
                AI 拍攝紀錄表
              </button>
            </div>

            {errorMsg && (
              <div className="ai-banner warning" role="alert">
                <AlertTriangle size={16} />
                <div style={{ flex: 1 }}>
                  <span>{errorMsg}</span>
                  {rawFallbackText && (
                    <button
                      type="button"
                      className="btn-ai-fallback"
                      onClick={handleAiTextFallback}
                    >
                      <Sparkles size={13} /> 改用 Gemini AI 智慧解析此表格
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* 預設年份選擇（針對無年份日期如 6/23 或紙本手寫表） */}
            <div className="table-year-row">
              <label htmlFor="table-default-year">無年份日期預設套用年份</label>
              <select
                id="table-default-year"
                className="table-year-select"
                value={defaultYear}
                onChange={(e) => setDefaultYear(Number(e.target.value))}
              >
                {[currentYear + 1, currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(
                  (y) => (
                    <option key={y} value={y}>
                      {y} 年
                    </option>
                  )
                )}
              </select>
            </div>

            {activeTab === 'excel' ? (
              <div className="table-upload-zone">
                <button
                  id="btn-upload-excel"
                  type="button"
                  className="table-drop-card"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <div className="table-drop-icon">
                    <Upload size={26} />
                  </div>
                  <div className="table-drop-title">點選選擇 Excel（.xlsx）或 CSV 檔案</div>
                  <p className="table-drop-sub">
                    自動支援多工作表（如 Q1～Q4）、第一次／第二次／第三次合併表頭、底部統計列過濾，並自動套用早中晚標籤與重複偵測
                  </p>
                  <div className="table-format-badges">
                    <span className="tag-722-pill">.xlsx 多分頁</span>
                    <span className="tag-722-pill">.csv / .tsv</span>
                    <span className="ai-pill">自動防重複</span>
                  </div>
                </button>
              </div>
            ) : (
              <div className="choose-section">
                <div className="choose-section-head">
                  <span className="choose-section-title">
                    <Sparkles size={13} /> 智慧表格辨識
                  </span>
                  <span className="ai-pill">Gemini AI</span>
                </div>

                <div className="choose-grid">
                  <button
                    id="btn-table-camera"
                    type="button"
                    className="choose-card choose-card-primary"
                    onClick={() => photoCameraRef.current?.click()}
                  >
                    <div className="choose-icon-wrap primary">
                      <Camera size={25} />
                    </div>
                    <div className="choose-text">
                      <div className="choose-title">
                        拍攝紙本／螢幕血壓紀錄表
                        <span className="tag-722-pill">單頁快拍</span>
                      </div>
                      <p className="choose-desc">
                        對準紙本血壓紀錄本、醫院紀錄卡或電腦表格畫面，一次批次辨識整頁所有紀錄
                      </p>
                    </div>
                  </button>

                  <button
                    id="btn-table-gallery"
                    type="button"
                    className="choose-card choose-card-soft"
                    onClick={() => photoGalleryRef.current?.click()}
                  >
                    <div className="choose-icon-wrap soft">
                      <Images size={23} />
                    </div>
                    <div className="choose-text">
                      <div className="choose-title">
                        從相簿選取多頁紀錄表照片
                        <span className="tag-722-pill">最多 {MAX_TABLE_PHOTOS} 張</span>
                      </div>
                      <p className="choose-desc">
                        可一次選取最多 {MAX_TABLE_PHOTOS} 張表格照片或 Excel 截圖，自動批次轉成血壓紀錄
                      </p>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============ STEP 2: AI 解析進度 ============ */}
        {step === 'processing' && (
          <div className="scanning-box">
            <div className="scanning-status">
              <Loader2 size={20} className="spin" />
              <span>{progressText || '正在解析表格內容…'}</span>
            </div>
            <div className="progress-bar-track" style={{ width: '100%', maxWidth: 320 }}>
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
            <p className="scanning-hint">
              Gemini AI 正在辨識表格中的日期、時間、多次收縮壓／舒張壓與心跳數值，請稍候…
            </p>
          </div>
        )}

        {/* ============ STEP 3: 統一預覽核對與儲存 ============ */}
        {step === 'review' && (
          <div className="batch-import-wrap">
            {/* 摘要資訊列 */}
            <div className="table-summary-bar">
              <div className="table-summary-title">
                <CheckCircle2 size={15} />
                <span>
                  來源：<strong>{sourceLabel}</strong> · 已選 <strong>{selectedCount}</strong> /{' '}
                  {previewList.length} 筆
                  {duplicateCount > 0 && `（偵測 ${duplicateCount} 筆已存在預設略過）`}
                </span>
              </div>

              {/* 多工作表切換膠囊 */}
              {sheets.length > 1 && (
                <div className="table-sheet-pills">
                  <span className="table-control-label">
                    <Layers size={12} /> 工作表：
                  </span>
                  {sheets.map((s) => {
                    const active = enabledSheets.has(s.name);
                    return (
                      <button
                        key={s.name}
                        type="button"
                        className={`table-sheet-chip ${active ? 'active' : ''}`}
                        onClick={() => toggleSheetFilter(s.name)}
                      >
                        {s.name} ({s.rowCount})
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 多次量測合併／展開切換 */}
              {hasMultiReadingRows && (
                <div className="table-multi-toggle">
                  <span className="table-control-label">同列多次讀數：</span>
                  <div className="table-seg-wrap">
                    <button
                      type="button"
                      className={`table-seg-btn ${multiMode === 'average' ? 'active' : ''}`}
                      onClick={() => handleModeSwitch('average')}
                    >
                      合併取平均（推薦）
                    </button>
                    <button
                      type="button"
                      className={`table-seg-btn ${multiMode === 'expand' ? 'active' : ''}`}
                      onClick={() => handleModeSwitch('expand')}
                    >
                      展開為各自紀錄
                    </button>
                  </div>
                </div>
              )}

              {/* 快速勾選按鈕 */}
              <div className="table-quick-actions">
                {duplicateCount > 0 && (
                  <button type="button" className="table-mini-btn" onClick={selectOnlyNew}>
                    僅選新資料
                  </button>
                )}
                <button type="button" className="table-mini-btn" onClick={() => selectAll(true)}>
                  全選
                </button>
                <button type="button" className="table-mini-btn" onClick={() => selectAll(false)}>
                  取消全選
                </button>
              </div>
            </div>

            {warnings.length > 0 && (
              <div className="ai-banner warning" style={{ marginBottom: 8 }}>
                <AlertTriangle size={15} />
                <span>{warnings.slice(0, 2).join('；')}</span>
              </div>
            )}

            {/* 可編輯紀錄清單 */}
            <div className="batch-items-list table-review-list">
              {previewList.map((item) => {
                const sNum = Number(item.sys);
                const dNum = Number(item.dia);
                const validBp = sNum >= 50 && dNum >= 30 && sNum > dNum;
                const lvlMeta = validBp
                  ? BP_LEVEL_META[classifyBpOverall(sNum, dNum, thresholds)]
                  : null;

                return (
                  <div
                    key={item.id}
                    className={`batch-item-card ${!item.selected ? 'dimmed' : ''} ${
                      !validBp ? 'error' : ''
                    }`}
                  >
                    <div className="batch-item-top">
                      <label className="batch-check-label">
                        <input
                          type="checkbox"
                          checked={item.selected}
                          onChange={(e) => updateItem(item.id, { selected: e.target.checked })}
                        />
                        <span className="batch-filename">{item.sheetName}</span>
                      </label>

                      <div className="batch-item-badges">
                        {item.isDuplicate && (
                          <span className="batch-status-pill warn">已存在</span>
                        )}
                        {item.readingCount > 1 && (
                          <span className="batch-status-pill scanning">
                            {item.readingCount} 次平均
                          </span>
                        )}
                        {lvlMeta && (
                          <span
                            className="batch-status-pill done"
                            style={{ background: lvlMeta.softBg, color: lvlMeta.textColor }}
                          >
                            {lvlMeta.label}
                          </span>
                        )}
                        <button
                          type="button"
                          className="batch-remove-btn"
                          onClick={() => removeItem(item.id)}
                          aria-label="移除此筆"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>

                    <div className="table-edit-grid">
                      <label className="batch-num-field">
                        <span>高壓</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.sys}
                          onChange={(e) => updateItem(item.id, { sys: e.target.value })}
                        />
                      </label>
                      <label className="batch-num-field">
                        <span>低壓</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.dia}
                          onChange={(e) => updateItem(item.id, { dia: e.target.value })}
                        />
                      </label>
                      <label className="batch-num-field">
                        <span>心率</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          value={item.pulse}
                          onChange={(e) => updateItem(item.id, { pulse: e.target.value })}
                        />
                      </label>
                    </div>

                    <div className="batch-time-row">
                      <input
                        type="datetime-local"
                        className="batch-dt-input"
                        value={item.datetime}
                        onChange={(e) => {
                          const nextDt = e.target.value;
                          const parsed = nextDt ? new Date(nextDt) : null;
                          updateItem(item.id, {
                            datetime: nextDt,
                            ...(parsed && !Number.isNaN(parsed.getTime())
                              ? { tags: inferTimeTagsFromDate(parsed) }
                              : {}),
                          });
                        }}
                      />
                    </div>

                    {item.note && <p className="table-item-note">{item.note}</p>}

                    <div className="batch-tags-row">
                      {QUICK_TAGS.map((tagKey) => {
                        const active = item.tags.includes(tagKey);
                        return (
                          <button
                            key={tagKey}
                            type="button"
                            className={`tag-chip compact ${active ? 'active' : ''}`}
                            onClick={() => toggleItemTag(item.id, tagKey)}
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

            {errorMsg && <p className="form-error">{errorMsg}</p>}

            <div className="form-actions">
              <button
                type="button"
                className="btn-secondary-full"
                onClick={() => {
                  setStep('upload');
                  setErrorMsg(null);
                }}
              >
                重新選擇
              </button>
              <button
                id="btn-confirm-table-import"
                type="button"
                className="btn-primary-full"
                disabled={selectedCount === 0}
                onClick={handleConfirmImport}
              >
                一次匯入 {selectedCount} 筆紀錄
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
