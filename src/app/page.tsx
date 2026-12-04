'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  AppSettings,
  AuthReadyStatus,
  BpRecord,
  ClientAuthUser,
  SkinId,
  TabId,
} from '@/lib/types';
import {
  DEFAULT_SETTINGS,
  getSampleRecords,
  loadRecords,
  loadSettings,
  saveRecords,
  saveSettings,
} from '@/lib/storage';
import { CapturedImage } from '@/lib/screenshotExport';
import { BottomNav } from '@/components/BottomNav';
import { HomeTab } from '@/components/HomeTab';
import { LogTab } from '@/components/LogTab';
import { CalendarTab } from '@/components/CalendarTab';
import { BreatheTab } from '@/components/BreatheTab';
import { SettingsTab } from '@/components/SettingsTab';
import { AddRecordModal } from '@/components/AddRecordModal';
import { TableImportModal } from '@/components/TableImportModal';
import { ExportPreviewModal, ExportVariant } from '@/components/ExportPreviewModal';
import { AuthModal } from '@/components/AuthModal';
import { SkinPickerModal } from '@/components/SkinPickerModal';
import { AppSkinBackground } from '@/components/SkinDecorations';

const OAUTH_ERROR_MAP: Record<string, string> = {
  db_not_configured: '尚未綁定 Cloudflare D1 資料庫（變數名稱 DB），請於 Cloudflare 後台完成綁定。',
  google_not_configured: '尚未設定 GOOGLE_CLIENT_ID 與 GOOGLE_CLIENT_SECRET。',
  google_cancelled: '您已取消 Google 登入。',
  invalid_state: '登入驗證已逾時，請重新點擊「使用 Google 帳號繼續」。',
  google_token_failed: 'Google 授權交換失敗，請確認重新導向 URI 與 Client Secret 設定。',
  google_profile_failed: '無法讀取 Google 帳號資訊，請稍後再試。',
  google_unknown: 'Google 登入發生錯誤，請稍後再試。',
};

export default function BpAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [records, setRecords] = useState<BpRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [sampleRecords, setSampleRecords] = useState<BpRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [user, setUser] = useState<ClientAuthUser | null>(null);
  const [authReady, setAuthReady] = useState<AuthReadyStatus>({
    db: false,
    google: false,
  });
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authErrorMsg, setAuthErrorMsg] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [skinModalOpen, setSkinModalOpen] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tableImportOpen, setTableImportOpen] = useState(false);
  const [tableImportTab, setTableImportTab] = useState<'excel' | 'photo'>('excel');
  const [editingRecord, setEditingRecord] = useState<BpRecord | null>(null);
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportInitialVariant, setExportInitialVariant] = useState<ExportVariant>('current');

  const activeSkin: SkinId = settings.skin || 'classic';

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', activeSkin);
  }, [activeSkin]);

  /**
   * 登入後與 Cloudflare D1 雙向合併同步（保留未上傳的本機訪客紀錄）
   */
  const syncWithCloud = useCallback(async (localSnapshot: BpRecord[]) => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/records');
      if (!res.ok) return;
      const data = (await res.json()) as {
        records: BpRecord[];
        settings: AppSettings | null;
      };

      const cloudMap = new Map<string, BpRecord>();
      for (const r of data.records || []) {
        cloudMap.set(r.id, r);
      }

      // 找出僅存在本機、尚未上傳雲端的紀錄並自動上傳
      const missingInCloud = localSnapshot.filter((r) => !cloudMap.has(r.id));
      if (missingInCloud.length > 0) {
        await fetch('/api/records', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ records: missingInCloud }),
        });
        for (const r of missingInCloud) {
          cloudMap.set(r.id, r);
        }
      }

      const merged = Array.from(cloudMap.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      setRecords(merged);
      saveRecords(merged);

      if (data.settings) {
        const mergedSettings: AppSettings = {
          ...DEFAULT_SETTINGS,
          ...data.settings,
          thresholds: {
            ...DEFAULT_SETTINGS.thresholds,
            ...(data.settings.thresholds || {}),
          },
        };
        setSettings(mergedSettings);
        saveSettings(mergedSettings);
      }
    } catch {
      // 離線時維持本機資料
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // 初始化載入本地儲存資料、檢查登入狀態並註冊 PWA Service Worker
  useEffect(() => {
    const localRecs = loadRecords();
    const localSets = loadSettings();

    queueMicrotask(() => {
      setRecords(localRecs);
      setSettings(localSets);
      setSampleRecords(getSampleRecords());
      setHydrated(true);
    });

    // 檢查 URL 是否有 Google OAuth 回調訊息
    const params = new URLSearchParams(window.location.search);
    const oauthErr = params.get('auth_error');
    const authOk = params.get('auth');
    if (oauthErr) {
      queueMicrotask(() => {
        setAuthErrorMsg(OAUTH_ERROR_MAP[oauthErr] || '登入發生錯誤，請稍後再試');
        setAuthModalOpen(true);
      });
      window.history.replaceState({}, '', '/');
    } else if (authOk) {
      window.history.replaceState({}, '', '/');
    }

    // 檢查後端 Session 與 D1 / Google OAuth 狀態
    fetch('/api/auth/me')
      .then((res) => res.json())
      .then((data: { user: ClientAuthUser | null; authReady?: AuthReadyStatus }) => {
        if (data.authReady) setAuthReady(data.authReady);
        if (data.user) {
          setUser(data.user);
          syncWithCloud(localRecs);
        }
      })
      .catch(() => {});

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [syncWithCloud]);

  const useSampleOnHome =
    hydrated && records.length === 0 && settings.showSampleWhenEmpty;
  const homeRecords = useSampleOnHome ? sampleRecords : records;

  const handleSaveRecord = (
    payload: Omit<BpRecord, 'id'>,
    existingId?: string
  ) => {
    const savedRecord: BpRecord = existingId
      ? { ...payload, id: existingId }
      : {
          ...payload,
          id: `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        };

    setRecords((prev) => {
      const next = existingId
        ? prev.map((r) => (r.id === existingId ? savedRecord : r))
        : [savedRecord, ...prev];
      saveRecords(next);
      return next;
    });

    if (user) {
      fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record: savedRecord }),
      }).catch(() => {});
    }
  };

  const handleSaveBatch = (payloads: Array<Omit<BpRecord, 'id'>>) => {
    const nowMs = Date.now();
    const newRecords: BpRecord[] = payloads.map((payload, idx) => ({
      ...payload,
      id: `bp-${nowMs + idx}-${Math.random().toString(36).slice(2, 7)}`,
    }));

    setRecords((prev) => {
      const next = [...newRecords, ...prev].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      saveRecords(next);
      return next;
    });

    if (user && newRecords.length > 0) {
      fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: newRecords }),
      }).catch(() => {});
    }
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveRecords(next);
      return next;
    });

    if (user) {
      fetch(`/api/records?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      }).catch(() => {});
    }
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
    if (user) {
      fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ settings: next }),
      }).catch(() => {});
    }
  };

  const handleImportRecords = (
    imported: BpRecord[],
    importedSettings?: AppSettings
  ) => {
    setRecords(imported);
    saveRecords(imported);
    if (user && imported.length > 0) {
      fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: imported }),
      }).catch(() => {});
    }

    if (importedSettings) {
      const merged: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...importedSettings,
        thresholds: {
          ...DEFAULT_SETTINGS.thresholds,
          ...(importedSettings.thresholds || {}),
        },
      };
      handleUpdateSettings(merged);
    }
  };

  const handleClearAllRecords = () => {
    setRecords([]);
    saveRecords([]);
    if (user) {
      fetch('/api/records?all=true', { method: 'DELETE' }).catch(() => {});
    }
  };

  const handleAuthSuccess = (loggedInUser: ClientAuthUser) => {
    setUser(loggedInUser);
    setAuthErrorMsg(null);
    syncWithCloud(records);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
  };

  const openNewRecordModal = () => {
    setEditingRecord(null);
    setAddModalOpen(true);
  };

  const openEditRecordModal = (rec: BpRecord) => {
    setEditingRecord(rec);
    setAddModalOpen(true);
  };

  const handleCapturedScreenshot = (img: CapturedImage) => {
    setCapturedImage(img);
    setExportInitialVariant('current');
    setExportModalOpen(true);
  };

  const openLandscapeExport = (variant: '1m' | '3m') => {
    setCapturedImage(null);
    setExportInitialVariant(variant);
    setExportModalOpen(true);
  };

  return (
    <div className="app-viewport" data-skin={activeSkin}>
      <main className="app-shell">
        <AppSkinBackground skin={activeSkin} />

        {activeTab === 'home' && (
          <HomeTab
            records={homeRecords}
            isSample={useSampleOnHome}
            thresholds={settings.thresholds}
            skin={activeSkin}
            user={user}
            onOpenAuth={() => {
              if (user) setActiveTab('settings');
              else {
                setAuthErrorMsg(null);
                setAuthModalOpen(true);
              }
            }}
            onOpenSkinPicker={() => setSkinModalOpen(true)}
            onOpenAdd={openNewRecordModal}
            onGoToLog={() => setActiveTab('log')}
            onCaptured={handleCapturedScreenshot}
          />
        )}

        {activeTab === 'log' && (
          <LogTab
            records={records}
            thresholds={settings.thresholds}
            onEditRecord={openEditRecordModal}
            onOpenAdd={openNewRecordModal}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            records={records}
            thresholds={settings.thresholds}
            skin={activeSkin}
            onOpenAdd={openNewRecordModal}
            onEditRecord={openEditRecordModal}
            onCaptured={handleCapturedScreenshot}
          />
        )}

        {activeTab === 'breathe' && <BreatheTab />}

        {activeTab === 'settings' && (
          <SettingsTab
            records={records}
            settings={settings}
            user={user}
            authReady={authReady}
            isSyncing={isSyncing}
            onOpenAuth={() => {
              setAuthErrorMsg(null);
              setAuthModalOpen(true);
            }}
            onLogout={handleLogout}
            onManualSync={() => syncWithCloud(records)}
            onUpdateSettings={handleUpdateSettings}
            onImportRecords={handleImportRecords}
            onOpenTableImport={(tab) => {
              setTableImportTab(tab);
              setTableImportOpen(true);
            }}
            onOpenLandscapeExport={openLandscapeExport}
            onClearAllRecords={handleClearAllRecords}
          />
        )}

        <BottomNav
          activeTab={activeTab}
          skin={activeSkin}
          onSelectTab={setActiveTab}
          onOpenAdd={openNewRecordModal}
        />
      </main>

      {addModalOpen && (
        <AddRecordModal
          key={editingRecord ? editingRecord.id : 'new'}
          isOpen={addModalOpen}
          editingRecord={editingRecord}
          thresholds={settings.thresholds}
          onClose={() => {
            setAddModalOpen(false);
            setEditingRecord(null);
          }}
          onSave={handleSaveRecord}
          onSaveBatch={handleSaveBatch}
          onOpenTableImport={(tab = 'excel') => {
            setTableImportTab(tab);
            setTableImportOpen(true);
          }}
          onDelete={handleDeleteRecord}
        />
      )}

      {tableImportOpen && (
        <TableImportModal
          isOpen={tableImportOpen}
          initialTab={tableImportTab}
          existingRecords={records}
          thresholds={settings.thresholds}
          onClose={() => setTableImportOpen(false)}
          onSaveBatch={handleSaveBatch}
        />
      )}

      <AuthModal
        isOpen={authModalOpen}
        authReady={authReady}
        initialError={authErrorMsg}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthErrorMsg(null);
        }}
        onAuthSuccess={handleAuthSuccess}
      />

      <SkinPickerModal
        isOpen={skinModalOpen}
        currentSkin={activeSkin}
        onSelectSkin={(nextSkin) =>
          handleUpdateSettings({ ...settings, skin: nextSkin })
        }
        onClose={() => setSkinModalOpen(false)}
      />

      <ExportPreviewModal
        isOpen={exportModalOpen}
        captured={capturedImage}
        initialVariant={exportInitialVariant}
        records={homeRecords}
        isSample={useSampleOnHome}
        thresholds={settings.thresholds}
        skin={activeSkin}
        onClose={() => {
          setExportModalOpen(false);
          setCapturedImage(null);
        }}
      />
    </div>
  );
}
