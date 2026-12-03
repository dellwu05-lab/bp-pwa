'use client';

import React from 'react';
import {
  Home,
  ClipboardList,
  Calendar,
  Wind,
  Settings,
  Plus,
} from 'lucide-react';
import { TabId } from '@/lib/types';

interface BottomNavProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  onOpenAdd: () => void;
}

const NAV_ITEMS: Array<{ id: TabId; label: string; Icon: React.ComponentType<{ size?: number; strokeWidth?: number }> }> = [
  { id: 'home', label: '首頁', Icon: Home },
  { id: 'log', label: '日誌', Icon: ClipboardList },
  { id: 'calendar', label: '日曆', Icon: Calendar },
  { id: 'breathe', label: '呼吸', Icon: Wind },
  { id: 'settings', label: '設置', Icon: Settings },
];

export function BottomNav({ activeTab, onSelectTab, onOpenAdd }: BottomNavProps) {
  return (
    <div className="bottom-chrome" data-html2canvas-ignore="true">
      {activeTab === 'home' && (
        <button
          id="fab-add-data"
          type="button"
          className="fab-add-btn"
          onClick={onOpenAdd}
          aria-label="添加血壓數據"
        >
          <Plus size={20} strokeWidth={2.6} />
          <span>添加數據</span>
        </button>
      )}

      <nav className="floating-nav" aria-label="主導覽列">
        {NAV_ITEMS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              id={`nav-tab-${id}`}
              type="button"
              className={`nav-item ${isActive ? 'nav-item-active' : ''}`}
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
            >
              <Icon size={21} strokeWidth={isActive ? 2.4 : 1.9} />
              <span className="nav-label">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
