'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  Upload,
  FileSpreadsheet,
  Sliders,
  Trash2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  UserCircle2,
  LogOut,
  RefreshCw,
  Cloud,
  FileText,
  Bell,
  Palette,
  Camera,
} from 'lucide-react';
import { AHA_THRESHOLDS, WHO_THRESHOLDS } from '@/lib/bpClassification';
import { exportBackupJson, exportRecordsToCsv } from '@/lib/storage';
import {
  download722CalendarReminders,
  openDoctorSummaryReport,
} from '@/lib/doctorReport';
import { SkinGrid } from './SkinPickerModal';
import {
  AppSettings,
  AuthReadyStatus,
  BpRecord,
  BpThresholds,
  ClientAuthUser,
} from '@/lib/types';

interface SettingsTabProps {
  records: BpRecord[];
  settings: AppSettings;
  user: ClientAuthUser | null;
  authReady: AuthReadyStatus;
  isSyncing: boolean;
  onOpenAuth: () => void;
  onLogout: () => void;
  onManualSync: () => void;
  onUpdateSettings: (next: AppSettings) => void;
  onImportRecords: (records: BpRecord[], nextSettings?: AppSettings) => void;
  onOpenTableImport: (tab: 'excel' | 'photo') => void;
  onOpenLandscapeExport: (variant: '1m' | '3m') => void;
  onClearAllRecords: () => void;
}

export function SettingsTab({
  records,
  settings,
  user,
  authReady,
  isSyncing,
  onOpenAuth,
  onLogout,
  onManualSync,
  onUpdateSettings,
  onImportRecords,
  onOpenTableImport,
  onOpenLandscapeExport,
  onClearAllRecords,
}: SettingsTabProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [aiStatus, setAiStatus] = useState<{
    loading: boolean;
    configured: boolean;
    message: string;
  }>({
    loading: true,
    configured: false,
    message: '正在檢查後端 Gemini API 狀態…',
  });

  useEffect(() => {
    let mounted = true;
    fetch('/api/recognize-bp')
      .then((res) => res.json())
      .then((data) => {
        if (!mounted) return;
        setAiStatus({
          loading: false,
          configured: Boolean(data.configured),
          message: data.message || '',
        });
      })
      .catch(() => {
        if (!mounted) return;
        setAiStatus({
          loading: false,
          configured: false,
          message: '無法連線至後端辨識服務',
        });
      });
    return () => {
      mounted = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3200);
  };

  const updateThreshold = (key: keyof BpThresholds, val: number) => {
    if (Number.isNaN(val)) return;
    onUpdateSettings({
      ...settings,
      thresholds: {
        ...settings.thresholds,
        presetName: 'custom',
        [key]: val,
      },
    });
  };

  const applyPreset = (preset: 'aha' | 'who') => {
    onUpdateSettings({
      ...settings,
      thresholds: preset === 'aha' ? AHA_THRESHOLDS : WHO_THRESHOLDS,
    });
    showToast(
      preset === 'aha'
        ? '已套用 AHA 2017 / 居家標準（120/80）'
        : '已套用 WHO 傳統標準（140/90）'
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const list = Array.isArray(parsed) ? parsed : parsed?.records;
      if (!Array.isArray(list)) {
        showToast('備份檔案格式不正確');
        return;
      }
      onImportRecords(list, parsed?.settings);
      showToast(`已成功還原 ${list.length} 筆血壓紀錄`);
    } catch {
      showToast('無法解析 JSON 備份檔案');
    }
  };

  const { thresholds } = settings;

  return (
    <div className="page-container">
      <header className="tab-header">
        <div>
          <h1 className="page-title">設置</h1>
          <p className="page-subtitle">血壓警戒值、資料匯出與備份管理</p>
        </div>
      </header>

      {toast && <div className="settings-toast">{toast}</div>}

      <div className="cards-stack">
        {/* 帳號與雲端同步（Google OAuth + Email + Cloudflare D1） */}
        <section className="surface-card" id="card-account-sync">
          <div className="settings-card-head">
            <Cloud size={18} color="#3B7A6E" />
            <h2>帳號與雲端同步（Cloudflare D1）</h2>
          </div>

          {user ? (
            <div className="account-signed-box">
              <div className="account-profile-row">
                {user.avatarUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={user.avatarUrl}
                    alt={user.name}
                    className="account-avatar-img"
                  />
                ) : (
                  <div className="account-avatar-fallback">
                    {user.name.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="account-info">
                  <div className="account-name">
                    {user.name}
                    <span className="provider-badge">
                      {user.provider === 'google' ? 'Google 帳號' : 'Email 帳號'}
                    </span>
                  </div>
                  <div className="account-email">{user.email}</div>
                </div>
              </div>

              <div className="account-btn-row">
                <button
                  type="button"
                  className="btn-sync-sm"
                  onClick={() => {
                    onManualSync();
                    showToast('已觸發雲端資料同步');
                  }}
                  disabled={isSyncing}
                >
                  <RefreshCw size={14} className={isSyncing ? 'spin' : ''} />
                  <span>{isSyncing ? '同步中…' : '立即同步'}</span>
                </button>
                <button
                  type="button"
                  className="btn-logout-sm"
                  onClick={() => {
                    onLogout();
                    showToast('已登出帳號（本機紀錄仍保留）');
                  }}
                >
                  <LogOut size={14} />
                  <span>登出</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="account-guest-box">
              <p className="settings-desc" style={{ marginBottom: 10 }}>
                登入 <strong>Google 帳號</strong> 或 <strong>Email 帳號</strong>，即可將血壓紀錄自動備份至 Cloudflare D1 並在多台手機間同步。
              </p>

              <div className="auth-ready-badges">
                <span className={`ready-chip ${authReady.db ? 'ok' : 'warn'}`}>
                  {authReady.db ? '✓ D1 資料庫已連線' : '○ 尚未綁定 D1 (DB)'}
                </span>
                <span className={`ready-chip ${authReady.google ? 'ok' : 'warn'}`}>
                  {authReady.google ? '✓ Google 登入已就緒' : '○ 尚未設定 Google OAuth'}
                </span>
              </div>

              <button
                id="btn-settings-open-auth"
                type="button"
                className="card-primary-cta"
                style={{ marginTop: 10 }}
                onClick={onOpenAuth}
              >
                <UserCircle2 size={18} />
                <span>登入 / 註冊帳號（支援 Google）</span>
              </button>
            </div>
          )}
        </section>

        {/* 外觀主題風格（Skin） */}
        <section className="surface-card" id="card-skin-settings">
          <div className="settings-card-head">
            <Palette size={18} color="var(--primary)" />
            <h2>外觀主題風格（Skin）</h2>
          </div>
          <p className="settings-desc">
            點擊即可切換全站配色、圖表插畫點綴與字體風格，並自動隨帳號雲端同步。
          </p>
          <SkinGrid
            currentSkin={settings.skin || 'classic'}
            onSelectSkin={(nextSkin) => {
              onUpdateSettings({ ...settings, skin: nextSkin });
              showToast('已套用新主題風格');
            }}
          />
        </section>

        {/* AI 辨識服務狀態 */}
        <section className="surface-card">
          <div className="settings-card-head">
            <Sparkles size={18} color="#3B7A6E" />
            <h2>AI 血壓計拍照辨識（Gemini 3.5 Flash Lite）</h2>
          </div>

          <div
            className={`ai-status-box ${
              aiStatus.configured ? 'status-ok' : 'status-warn'
            }`}
          >
            {aiStatus.configured ? (
              <CheckCircle2 size={18} />
            ) : (
              <AlertTriangle size={18} />
            )}
            <div>
              <div className="ai-status-title">
                {aiStatus.loading
                  ? '檢查中…'
                  : aiStatus.configured
                  ? '服務已就緒'
                  : '尚未設定 GEMINI_API_KEY'}
              </div>
              <p className="ai-status-desc">{aiStatus.message}</p>
            </div>
          </div>
        </section>

        {/* 血壓警戒值設定 */}
        <section className="surface-card">
          <div className="settings-card-head">
            <Sliders size={18} color="#3B7A6E" />
            <h2>血壓警戒值標準</h2>
          </div>
          <p className="settings-desc">
            修改後，首頁長條圖顏色、區間百分比與月曆雙色圓圈將即時重新計算。
          </p>

          <div className="preset-row">
            <button
              type="button"
              className={`preset-btn ${
                thresholds.presetName === 'aha' ? 'preset-btn-active' : ''
              }`}
              onClick={() => applyPreset('aha')}
            >
              AHA / 居家標準 (120/80)
            </button>
            <button
              type="button"
              className={`preset-btn ${
                thresholds.presetName === 'who' ? 'preset-btn-active' : ''
              }`}
              onClick={() => applyPreset('who')}
            >
              WHO 標準 (140/90)
            </button>
          </div>

          <div className="threshold-grid">
            <label className="threshold-item">
              <span>收縮壓正常上限</span>
              <input
                type="number"
                value={thresholds.sysNormalMax}
                onChange={(e) => updateThreshold('sysNormalMax', Number(e.target.value))}
              />
            </label>
            <label className="threshold-item">
              <span>收縮壓過高警戒</span>
              <input
                type="number"
                value={thresholds.sysElevatedMax}
                onChange={(e) => updateThreshold('sysElevatedMax', Number(e.target.value))}
              />
            </label>
            <label className="threshold-item">
              <span>舒張壓正常上限</span>
              <input
                type="number"
                value={thresholds.diaNormalMax}
                onChange={(e) => updateThreshold('diaNormalMax', Number(e.target.value))}
              />
            </label>
            <label className="threshold-item">
              <span>舒張壓過高警戒</span>
              <input
                type="number"
                value={thresholds.diaElevatedMax}
                onChange={(e) => updateThreshold('diaElevatedMax', Number(e.target.value))}
              />
            </label>
          </div>
        </section>

        {/* 資料匯出與備份 */}
        <section className="surface-card">
          <div className="settings-card-head">
            <FileSpreadsheet size={18} color="#3B7A6E" />
            <h2>資料匯出與備份（目前 {records.length} 筆紀錄）</h2>
          </div>

          <div className="settings-action-list">
            <button
              id="btn-landscape-trend-export"
              type="button"
              className="settings-row-btn"
              onClick={() => onOpenLandscapeExport('1m')}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <Smartphone size={17} className="icon-landscape-rot" />
                </span>
                <div>
                  <div className="settings-row-title">
                    1 個月／3 個月血壓趨勢圖（手機橫放版型）
                  </div>
                  <div className="settings-row-sub">
                    16:9 高清橫式趨勢報表（1920×1080），支援一鍵分享或下載 PNG
                  </div>
                </div>
              </div>
              <Download size={17} color="#6B7280" />
            </button>

            <button
              id="btn-doctor-pdf"
              type="button"
              className="settings-row-btn"
              onClick={() => {
                if (records.length === 0) {
                  showToast('目前尚無真實紀錄可產生就診摘要');
                  return;
                }
                openDoctorSummaryReport(records, thresholds, user);
                showToast('已開啟 A4 醫師就診摘要（可列印或另存 PDF）');
              }}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <FileText size={17} />
                </span>
                <div>
                  <div className="settings-row-title">醫師就診摘要報表（列印 / 存 PDF）</div>
                  <div className="settings-row-sub">彙整近 30 筆紀錄、早晚與服藥對比、722 達標率</div>
                </div>
              </div>
              <Download size={17} color="#6B7280" />
            </button>

            <button
              id="btn-722-ics"
              type="button"
              className="settings-row-btn"
              onClick={() => {
                download722CalendarReminders();
                showToast('已下載 722 早晚提醒（.ics），點開即可加入手機行事曆');
              }}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <Bell size={17} />
                </span>
                <div>
                  <div className="settings-row-title">匯出 722 早晚量測行事曆提醒</div>
                  <div className="settings-row-sub">一鍵加入每日 07:30 晨間與 22:00 睡前提醒（iOS / Android）</div>
                </div>
              </div>
              <Download size={17} color="#6B7280" />
            </button>

            <button
              id="btn-settings-import-excel"
              type="button"
              className="settings-row-btn"
              onClick={() => onOpenTableImport('excel')}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <FileSpreadsheet size={17} />
                </span>
                <div>
                  <div className="settings-row-title">匯入 Excel / CSV 血壓紀錄表</div>
                  <div className="settings-row-sub">
                    支援 .xlsx 多工作表、1～3 次量測平均與自動防重複
                  </div>
                </div>
              </div>
              <Upload size={17} color="#6B7280" />
            </button>

            <button
              id="btn-settings-import-table-photo"
              type="button"
              className="settings-row-btn"
              onClick={() => onOpenTableImport('photo')}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <Camera size={17} />
                </span>
                <div>
                  <div className="settings-row-title" style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    AI 拍攝血壓紀錄表批次匯入
                    <span className="ai-pill">Gemini AI</span>
                  </div>
                  <div className="settings-row-sub">
                    拍攝紙本紀錄本、醫院紀錄卡或螢幕表格，一次最多 5 張
                  </div>
                </div>
              </div>
              <Sparkles size={17} color="#3B7A6E" />
            </button>

            <button
              id="btn-export-csv"
              type="button"
              className="settings-row-btn"
              onClick={() => {
                if (records.length === 0) {
                  showToast('目前尚無真實紀錄可匯出');
                  return;
                }
                exportRecordsToCsv(records);
                showToast('已匯出 CSV 報表（支援 Excel 繁體中文）');
              }}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <FileSpreadsheet size={17} />
                </span>
                <div>
                  <div className="settings-row-title">匯出 CSV 試算表</div>
                  <div className="settings-row-sub">可用 Excel / Google 試算表開啟供醫師檢視</div>
                </div>
              </div>
              <Download size={17} color="#6B7280" />
            </button>

            <button
              id="btn-export-json"
              type="button"
              className="settings-row-btn"
              onClick={() => {
                exportBackupJson(records, settings);
                showToast('已下載 JSON 完整備份檔');
              }}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <Download size={17} />
                </span>
                <div>
                  <div className="settings-row-title">下載 JSON 完整備份</div>
                  <div className="settings-row-sub">包含所有血壓紀錄與警戒值設定</div>
                </div>
              </div>
              <Download size={17} color="#6B7280" />
            </button>

            <button
              type="button"
              className="settings-row-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <div className="settings-row-left">
                <span className="settings-icon-chip">
                  <Upload size={17} />
                </span>
                <div>
                  <div className="settings-row-title">從 JSON 備份還原</div>
                  <div className="settings-row-sub">匯入先前備份的 JSON 檔案</div>
                </div>
              </div>
              <Upload size={17} color="#6B7280" />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleImportJson}
            />

            <label className="settings-toggle-row">
              <div>
                <div className="settings-row-title">無紀錄時顯示範例數據</div>
                <div className="settings-row-sub">首頁尚無真實紀錄時預覽圖表樣式</div>
              </div>
              <input
                type="checkbox"
                className="switch-input"
                checked={settings.showSampleWhenEmpty}
                onChange={(e) =>
                  onUpdateSettings({
                    ...settings,
                    showSampleWhenEmpty: e.target.checked,
                  })
                }
              />
            </label>
          </div>

          <div className="danger-zone">
            {!confirmClear ? (
              <button
                type="button"
                className="btn-danger-ghost"
                onClick={() => setConfirmClear(true)}
                disabled={records.length === 0}
              >
                <Trash2 size={15} />
                清除全部本地紀錄
              </button>
            ) : (
              <div className="confirm-clear-bar">
                <span>確定要永久刪除全部 {records.length} 筆紀錄？</span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn-cancel-sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    className="btn-danger-sm"
                    onClick={() => {
                      onClearAllRecords();
                      setConfirmClear(false);
                      showToast('已清除全部紀錄');
                    }}
                  >
                    確定清除
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* PWA 安裝說明 */}
        <section className="surface-card">
          <div className="settings-card-head">
            <Smartphone size={18} color="#3B7A6E" />
            <h2>加入手機主畫面（PWA）</h2>
          </div>
          <p className="settings-desc">
            • <strong>iOS Safari</strong>：點擊底部「分享」按鈕 → 選擇「加入主畫面」。
            <br />• <strong>Android Chrome</strong>：點擊右上角選單 → 選擇「安裝應用程式」或「加到主畫面」。
          </p>
        </section>
      </div>
    </div>
  );
}
