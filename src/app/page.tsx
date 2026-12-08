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
  DEFAULT_PROFILES,
  DEFAULT_SETTINGS,
  clearLocalUserData,
  dequeuePendingDeletes,
  dequeuePendingUpserts,
  enqueuePendingDelete,
  enqueuePendingUpserts,
  getSampleRecords,
  loadPendingSyncQueue,
  loadRecords,
  loadSettings,
  loadStorageOwner,
  saveRecords,
  saveSettings,
  saveStorageOwner,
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
  google_unverified_email: '您的 Google 信箱尚未通過驗證，無法自動連結帳號。',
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
  const [syncError, setSyncError] = useState<string | null>(null);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [isOffline, setIsOffline] = useState(false);
  const [swUpdateReady, setSwUpdateReady] = useState(false);
  const [skinModalOpen, setSkinModalOpen] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [tableImportOpen, setTableImportOpen] = useState(false);
  const [tableImportTab, setTableImportTab] = useState<'excel' | 'photo'>('excel');
  const [editingRecord, setEditingRecord] = useState<BpRecord | null>(null);
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);
  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [exportInitialVariant, setExportInitialVariant] = useState<ExportVariant>('current');

  const activeSkin: SkinId = settings.skin || 'classic';
  const profiles =
    settings.profiles && settings.profiles.length > 0 ? settings.profiles : DEFAULT_PROFILES;
  const activeProfileId = profiles.some((p) => p.id === settings.activeProfileId)
    ? settings.activeProfileId!
    : profiles[0].id;

  const refreshPendingCount = useCallback(() => {
    const q = loadPendingSyncQueue();
    setPendingSyncCount(q.upserts.length + q.deletes.length);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-skin', activeSkin);
  }, [activeSkin]);

  useEffect(() => {
    if (settings.largeText) {
      document.documentElement.setAttribute('data-font-scale', 'large');
    } else {
      document.documentElement.removeAttribute('data-font-scale');
    }
  }, [settings.largeText]);

  /**
   * 可靠雲端同步引擎：
   * 1. 先重放離線待刪除佇列（pendingDeletes）至 D1
   * 2. 再重放離線待上傳佇列（pendingUpserts）或尚未綁定帳號的訪客紀錄
   * 3. 最後以雲端為權威來源刷新本機，絕不將他機已刪除的紀錄「復活」
   */
  const syncWithCloud = useCallback(
    async (localSnapshot: BpRecord[], targetUserId?: string) => {
      setIsSyncing(true);
      setSyncError(null);
      try {
        const storageOwner = loadStorageOwner();
        const isGuestLocal = !storageOwner;
        const isSameOwner = Boolean(targetUserId && storageOwner === targetUserId);
        const queue = loadPendingSyncQueue();

        // 1. 重放離線刪除佇列
        if (isSameOwner && queue.deletes.length > 0) {
          const deletedOk: string[] = [];
          for (const delId of queue.deletes) {
            const delRes = await fetch(`/api/records?id=${encodeURIComponent(delId)}`, {
              method: 'DELETE',
            });
            if (delRes.ok) deletedOk.push(delId);
          }
          if (deletedOk.length > 0) dequeuePendingDeletes(deletedOk);
        }

        // 2. 重放離線新增／修改佇列，或合併首次登入前的訪客紀錄
        const localById = new Map(localSnapshot.map((r) => [r.id, r]));
        let toUpload: BpRecord[] = [];
        if (isGuestLocal) {
          toUpload = localSnapshot;
        } else if (isSameOwner && queue.upserts.length > 0) {
          toUpload = queue.upserts
            .map((id) => localById.get(id))
            .filter((r): r is BpRecord => Boolean(r));
        }

        if (toUpload.length > 0) {
          const upRes = await fetch('/api/records', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ records: toUpload }),
          });
          if (upRes.ok) {
            dequeuePendingUpserts(toUpload.map((r) => r.id));
          } else {
            setSyncError('部分本機紀錄未能上傳至雲端，請稍後點擊「立即同步」');
          }
        }

        // 3. 讀取雲端最新權威清單（不再盲目把本機殘留舊紀錄重新寫回雲端）
        const res = await fetch('/api/records');
        if (!res.ok) {
          setSyncError('雲端同步暫時失敗，目前顯示本機資料');
          return;
        }
        const data = (await res.json()) as {
          records: BpRecord[];
          settings: AppSettings | null;
        };

        const remainingQueue = loadPendingSyncQueue();
        const stillPendingDelete = new Set(remainingQueue.deletes);
        const cloudMap = new Map<string, BpRecord>();
        for (const r of data.records || []) {
          if (!stillPendingDelete.has(r.id)) {
            cloudMap.set(r.id, r);
          }
        }
        // 保留尚未成功上傳的本機 pending upserts
        for (const pendingId of remainingQueue.upserts) {
          const rec = localById.get(pendingId);
          if (rec) cloudMap.set(rec.id, rec);
        }

        const merged = Array.from(cloudMap.values()).sort(
          (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
        );
        setRecords(merged);
        saveRecords(merged);
        if (targetUserId) {
          saveStorageOwner(targetUserId);
        }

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
        setSyncError('目前離線或無法連線雲端，變更已暫存本機');
      } finally {
        refreshPendingCount();
        setIsSyncing(false);
      }
    },
    [refreshPendingCount]
  );

  // 初始化載入本地儲存資料、檢查登入狀態並註冊 PWA Service Worker（含版本更新偵測）
  useEffect(() => {
    const localRecs = loadRecords();
    const localSets = loadSettings();

    queueMicrotask(() => {
      setRecords(localRecs);
      setSettings(localSets);
      setSampleRecords(getSampleRecords());
      refreshPendingCount();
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
          syncWithCloud(localRecs, data.user.id);
        }
      })
      .catch(() => {});

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/sw.js')
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const installing = reg.installing;
            if (!installing) return;
            installing.addEventListener('statechange', () => {
              if (
                installing.state === 'installed' &&
                navigator.serviceWorker.controller
              ) {
                setSwUpdateReady(true);
              }
            });
          });
        })
        .catch(() => {});
    }
  }, [syncWithCloud, refreshPendingCount]);

  // 監聽網路離線／恢復上線狀態，恢復連線時自動觸發雲端同步
  useEffect(() => {
    if (typeof window === 'undefined') return;
    queueMicrotask(() => setIsOffline(!navigator.onLine));
    const onOffline = () => setIsOffline(true);
    const onOnline = () => {
      setIsOffline(false);
      if (user) {
        syncWithCloud(loadRecords(), user.id);
      }
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, [user, syncWithCloud]);

  const profileRecords = records.filter(
    (r) => (r.profileId || 'default') === activeProfileId
  );

  const useSampleOnHome =
    hydrated && profileRecords.length === 0 && settings.showSampleWhenEmpty;
  const homeRecords = useSampleOnHome ? sampleRecords : profileRecords;

  const handleSaveRecord = (
    payload: Omit<BpRecord, 'id'>,
    existingId?: string
  ) => {
    const savedRecord: BpRecord = existingId
      ? { ...payload, id: existingId, profileId: payload.profileId || activeProfileId }
      : {
          ...payload,
          id: `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          profileId: activeProfileId,
        };

    setRecords((prev) => {
      const next = existingId
        ? prev.map((r) => (r.id === existingId ? savedRecord : r))
        : [savedRecord, ...prev];
      saveRecords(next);
      return next;
    });

    if (user) {
      enqueuePendingUpserts([savedRecord.id]);
      refreshPendingCount();
      fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ record: savedRecord }),
      })
        .then((res) => {
          if (res.ok) {
            dequeuePendingUpserts([savedRecord.id]);
            setSyncError(null);
          } else {
            setSyncError('此筆紀錄尚未成功同步至雲端，已排入待同步佇列');
          }
          refreshPendingCount();
        })
        .catch(() => {
          setSyncError('目前離線，此筆紀錄已排入待同步佇列');
          refreshPendingCount();
        });
    }
  };

  const handleSaveBatch = (payloads: Array<Omit<BpRecord, 'id'>>) => {
    const nowMs = Date.now();
    const newRecords: BpRecord[] = payloads.map((payload, idx) => ({
      ...payload,
      id: `bp-${nowMs + idx}-${Math.random().toString(36).slice(2, 7)}`,
      profileId: payload.profileId || activeProfileId,
    }));

    setRecords((prev) => {
      const next = [...newRecords, ...prev].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      saveRecords(next);
      return next;
    });

    if (user && newRecords.length > 0) {
      const ids = newRecords.map((r) => r.id);
      enqueuePendingUpserts(ids);
      refreshPendingCount();
      fetch('/api/records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: newRecords }),
      })
        .then((res) => {
          if (res.ok) {
            dequeuePendingUpserts(ids);
            setSyncError(null);
          } else {
            setSyncError('批次紀錄尚未完全同步至雲端，已排入待同步佇列');
          }
          refreshPendingCount();
        })
        .catch(() => {
          setSyncError('目前離線，批次紀錄已排入待同步佇列');
          refreshPendingCount();
        });
    }
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveRecords(next);
      return next;
    });

    if (user) {
      enqueuePendingDelete(id);
      refreshPendingCount();
      fetch(`/api/records?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
        .then((res) => {
          if (res.ok) {
            dequeuePendingDeletes([id]);
          } else {
            setSyncError('雲端刪除失敗，將於下次同步自動重試');
          }
          refreshPendingCount();
        })
        .catch(() => {
          setSyncError('目前離線，刪除操作將於恢復連線後自動同步');
          refreshPendingCount();
        });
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
      })
        .then((res) => {
          if (!res.ok) setSyncError('還原的紀錄尚未同步至雲端');
        })
        .catch(() => setSyncError('目前離線，還原紀錄已暫存於本機'));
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

  const handleClearLocalOnly = () => {
    setRecords([]);
    clearLocalUserData();
  };

  const handleClearAllRecords = () => {
    setRecords([]);
    saveRecords([]);
    if (user) {
      fetch('/api/records?all=true', { method: 'DELETE' })
        .then((res) => {
          if (!res.ok) setSyncError('雲端清空失敗，請稍後重試');
        })
        .catch(() => setSyncError('目前離線，無法清除雲端紀錄'));
    }
  };

  const handleAuthSuccess = (loggedInUser: ClientAuthUser) => {
    setUser(loggedInUser);
    setAuthErrorMsg(null);
    syncWithCloud(records, loggedInUser.id);
  };

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => {});
    setUser(null);
    setSyncError(null);
    // 登出即清除本機快取與擁有者標記，避免共用裝置的下一位使用者看到或誤併前一位使用者的健康紀錄
    setRecords([]);
    clearLocalUserData();
  };

  const handleAccountDeletedOrRevoked = () => {
    setUser(null);
    setSyncError(null);
    setRecords([]);
    clearLocalUserData();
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

        {swUpdateReady && (
          <div
            role="status"
            data-html2canvas-ignore="true"
            style={{
              margin: '8px 16px 0',
              padding: '8px 12px',
              borderRadius: 10,
              background: '#ECFDF5',
              color: '#065F46',
              border: '1px solid #A7F3D0',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>偵測到新版血壓隨手記，建議立即更新</span>
            <button
              type="button"
              onClick={() => window.location.reload()}
              style={{
                background: '#059669',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 8,
                padding: '4px 10px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              立即更新
            </button>
          </div>
        )}

        {user && !isOffline && pendingSyncCount > 0 && !isSyncing && (
          <div
            role="status"
            data-html2canvas-ignore="true"
            style={{
              margin: '8px 16px 0',
              padding: '7px 12px',
              borderRadius: 10,
              background: '#FFFBEB',
              color: '#92400E',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>尚有 {pendingSyncCount} 筆變更待同步至雲端</span>
            <button
              type="button"
              onClick={() => syncWithCloud(records, user.id)}
              style={{
                background: '#D97706',
                color: '#FFFFFF',
                border: 'none',
                borderRadius: 8,
                padding: '3px 10px',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              立即同步
            </button>
          </div>
        )}

        {isOffline && (
          <div
            role="status"
            data-html2canvas-ignore="true"
            style={{
              margin: '8px 16px 0',
              padding: '7px 12px',
              borderRadius: 10,
              background: '#EEF2FF',
              color: '#3730A3',
              fontSize: 12,
              textAlign: 'center',
              fontWeight: 600,
            }}
          >
            目前處於離線模式：仍可正常記錄與檢視血壓，恢復連線後將自動同步
          </div>
        )}

        {syncError && (
          <div
            role="status"
            data-html2canvas-ignore="true"
            style={{
              margin: '8px 16px 0',
              padding: '8px 12px',
              borderRadius: 10,
              background: '#FEF3C7',
              color: '#92400E',
              fontSize: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <span>{syncError}</span>
            <button
              type="button"
              onClick={() => setSyncError(null)}
              style={{
                background: 'none',
                border: 'none',
                color: '#92400E',
                fontWeight: 700,
                cursor: 'pointer',
              }}
              aria-label="關閉同步提醒"
            >
              ✕
            </button>
          </div>
        )}

        {activeTab === 'home' && (
          <HomeTab
            records={homeRecords}
            isSample={useSampleOnHome}
            thresholds={settings.thresholds}
            skin={activeSkin}
            user={user}
            profiles={profiles}
            activeProfileId={activeProfileId}
            onSelectProfile={(pid) =>
              handleUpdateSettings({ ...settings, activeProfileId: pid })
            }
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
            records={profileRecords}
            thresholds={settings.thresholds}
            onEditRecord={openEditRecordModal}
            onOpenAdd={openNewRecordModal}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTab
            records={profileRecords}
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
            records={profileRecords}
            settings={settings}
            user={user}
            authReady={authReady}
            isSyncing={isSyncing}
            onOpenAuth={() => {
              setAuthErrorMsg(null);
              setAuthModalOpen(true);
            }}
            onLogout={handleLogout}
            onUserUpdated={(updatedUser) => setUser(updatedUser)}
            onAccountCleared={handleAccountDeletedOrRevoked}
            onManualSync={() => syncWithCloud(records, user?.id)}
            onUpdateSettings={handleUpdateSettings}
            onImportRecords={handleImportRecords}
            onOpenTableImport={(tab) => {
              setTableImportTab(tab);
              setTableImportOpen(true);
            }}
            onOpenLandscapeExport={openLandscapeExport}
            onClearLocalOnly={handleClearLocalOnly}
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
          existingRecords={profileRecords}
          thresholds={settings.thresholds}
          onClose={() => setTableImportOpen(false)}
          onSaveBatch={handleSaveBatch}
        />
      )}

      {authModalOpen && (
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
      )}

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
