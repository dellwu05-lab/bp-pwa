'use client';

import React, { useEffect, useState } from 'react';
import { AppSettings, BpRecord, TabId } from '@/lib/types';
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
import { ExportPreviewModal } from '@/components/ExportPreviewModal';

export default function BpAppPage() {
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [records, setRecords] = useState<BpRecord[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [sampleRecords, setSampleRecords] = useState<BpRecord[]>([]);
  const [hydrated, setHydrated] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<BpRecord | null>(null);
  const [capturedImage, setCapturedImage] = useState<CapturedImage | null>(null);

  // 初始化載入本地儲存資料並註冊 PWA Service Worker
  useEffect(() => {
    queueMicrotask(() => {
      setRecords(loadRecords());
      setSettings(loadSettings());
      setSampleRecords(getSampleRecords());
      setHydrated(true);
    });

    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  const useSampleOnHome =
    hydrated && records.length === 0 && settings.showSampleWhenEmpty;
  const homeRecords = useSampleOnHome ? sampleRecords : records;

  const handleSaveRecord = (
    payload: Omit<BpRecord, 'id'>,
    existingId?: string
  ) => {
    setRecords((prev) => {
      let next: BpRecord[];
      if (existingId) {
        next = prev.map((r) =>
          r.id === existingId ? { ...payload, id: existingId } : r
        );
      } else {
        const newRecord: BpRecord = {
          ...payload,
          id: `bp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        };
        next = [newRecord, ...prev];
      }
      saveRecords(next);
      return next;
    });
  };

  const handleDeleteRecord = (id: string) => {
    setRecords((prev) => {
      const next = prev.filter((r) => r.id !== id);
      saveRecords(next);
      return next;
    });
  };

  const handleUpdateSettings = (next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  };

  const handleImportRecords = (
    imported: BpRecord[],
    importedSettings?: AppSettings
  ) => {
    setRecords(imported);
    saveRecords(imported);
    if (importedSettings) {
      const merged: AppSettings = {
        ...DEFAULT_SETTINGS,
        ...importedSettings,
        thresholds: {
          ...DEFAULT_SETTINGS.thresholds,
          ...(importedSettings.thresholds || {}),
        },
      };
      setSettings(merged);
      saveSettings(merged);
    }
  };

  const handleClearAllRecords = () => {
    setRecords([]);
    saveRecords([]);
  };

  const openNewRecordModal = () => {
    setEditingRecord(null);
    setAddModalOpen(true);
  };

  const openEditRecordModal = (rec: BpRecord) => {
    setEditingRecord(rec);
    setAddModalOpen(true);
  };

  return (
    <div className="app-viewport">
      <main className="app-shell">
        {activeTab === 'home' && (
          <HomeTab
            records={homeRecords}
            isSample={useSampleOnHome}
            thresholds={settings.thresholds}
            onOpenAdd={openNewRecordModal}
            onGoToLog={() => setActiveTab('log')}
            onCaptured={setCapturedImage}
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
            onOpenAdd={openNewRecordModal}
            onEditRecord={openEditRecordModal}
            onCaptured={setCapturedImage}
          />
        )}

        {activeTab === 'breathe' && <BreatheTab />}

        {activeTab === 'settings' && (
          <SettingsTab
            records={records}
            settings={settings}
            onUpdateSettings={handleUpdateSettings}
            onImportRecords={handleImportRecords}
            onClearAllRecords={handleClearAllRecords}
          />
        )}

        <BottomNav
          activeTab={activeTab}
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
          onDelete={handleDeleteRecord}
        />
      )}

      <ExportPreviewModal
        captured={capturedImage}
        onClose={() => setCapturedImage(null)}
      />
    </div>
  );
}
