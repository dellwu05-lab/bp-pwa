'use client';

import React from 'react';
import { Check, Palette, X } from 'lucide-react';
import { SKINS } from '@/lib/skins';
import { SkinId } from '@/lib/types';

interface SkinGridProps {
  currentSkin: SkinId;
  onSelectSkin: (skin: SkinId) => void;
}

export function SkinGrid({ currentSkin, onSelectSkin }: SkinGridProps) {
  return (
    <div className="skin-picker-grid">
      {SKINS.map((skin) => {
        const active = currentSkin === skin.id;
        return (
          <button
            key={skin.id}
            id={`btn-skin-${skin.id}`}
            type="button"
            className={`skin-option-card ${active ? 'skin-option-active' : ''}`}
            onClick={() => onSelectSkin(skin.id)}
          >
            <div
              className="skin-preview-banner"
              style={{ background: skin.previewBg }}
            >
              <span className="skin-preview-emoji">{skin.emoji}</span>
              <div className="skin-swatches">
                <span
                  className="skin-dot"
                  style={{ backgroundColor: skin.previewAccent }}
                />
                <span
                  className="skin-dot"
                  style={{ backgroundColor: skin.previewSecondary }}
                />
              </div>
              {active && (
                <span className="skin-active-check">
                  <Check size={13} strokeWidth={3} />
                </span>
              )}
            </div>
            <div className="skin-option-body">
              <div className="skin-option-name">{skin.name}</div>
              <p className="skin-option-desc">{skin.tagline}</p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

interface SkinPickerModalProps {
  isOpen: boolean;
  currentSkin: SkinId;
  onSelectSkin: (skin: SkinId) => void;
  onClose: () => void;
}

export function SkinPickerModal({
  isOpen,
  currentSkin,
  onSelectSkin,
  onClose,
}: SkinPickerModalProps) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="bottom-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <div className="sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Palette size={20} color="var(--primary)" />
            <div>
              <h2 className="sheet-title">更換主題風格（Skin）</h2>
              <p className="sheet-sub">即時預覽並套用至全站與截圖報表</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label="關閉風格切換"
          >
            <X size={18} />
          </button>
        </div>

        <SkinGrid
          currentSkin={currentSkin}
          onSelectSkin={(next) => {
            onSelectSkin(next);
          }}
        />

        <button
          type="button"
          className="btn-primary-full"
          style={{ width: '100%', marginTop: 14 }}
          onClick={onClose}
        >
          套用並返回
        </button>
      </div>
    </div>
  );
}
