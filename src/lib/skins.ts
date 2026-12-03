import { SkinId } from './types';

export interface SkinMeta {
  id: SkinId;
  name: string;
  tagline: string;
  emoji: string;
  previewBg: string;
  previewAccent: string;
  previewSecondary: string;
  exportBg: string;
  exportHeaderBg: string;
  exportHeaderText: string;
}

export const SKINS: SkinMeta[] = [
  {
    id: 'classic',
    name: '經典簡約',
    tagline: '清爽灰白底配深綠主色，專業俐落好閱讀',
    emoji: '🌿',
    previewBg: 'linear-gradient(135deg, #F4F5F7 0%, #E8F1EF 100%)',
    previewAccent: '#3B7A6E',
    previewSecondary: '#F48C2A',
    exportBg: '#F4F5F7',
    exportHeaderBg: '#3B7A6E',
    exportHeaderText: '#FFFFFF',
  },
  {
    id: 'ocean',
    name: '海洋與沙灘',
    tagline: '舒涼海水藍與沙灘金，點綴海星、貝殼、浪花與水滴圓體',
    emoji: '🏖️',
    previewBg: 'linear-gradient(135deg, #4DC1C4 0%, #1F7FA5 58%, #F4DEB5 100%)',
    previewAccent: '#1B6B97',
    previewSecondary: '#F28B66',
    exportBg: '#3BAEC0',
    exportHeaderBg: '#185F8A',
    exportHeaderText: '#FFFFFF',
  },
  {
    id: 'cute',
    name: '可愛風',
    tagline: '粉嫩奶油色調，搭配療癒兔兔、小熊、愛心與雲朵導覽列',
    emoji: '🐰',
    previewBg: 'linear-gradient(135deg, #FDE4E9 0%, #FFF4EB 55%, #EEF4F5 100%)',
    previewAccent: '#EC8F7B',
    previewSecondary: '#8DC4C8',
    exportBg: '#FDE8EC',
    exportHeaderBg: '#EC8F7B',
    exportHeaderText: '#FFFFFF',
  },
  {
    id: 'warm',
    name: '溫馨風',
    tagline: '燕麥奶油與赤陶暖棕配色，溫潤舒心宛如居家手帳',
    emoji: '☕',
    previewBg: 'linear-gradient(135deg, #F7EFE2 0%, #EFE2CE 60%, #E7D4BC 100%)',
    previewAccent: '#B55B3E',
    previewSecondary: '#7D936B',
    exportBg: '#F6EFE3',
    exportHeaderBg: '#B55B3E',
    exportHeaderText: '#FFFFFF',
  },
];

export function getSkinMeta(id: SkinId | undefined): SkinMeta {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}
