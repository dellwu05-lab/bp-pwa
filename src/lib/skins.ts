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
  isDark?: boolean;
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
  {
    id: 'alpine',
    name: '高山與苔原',
    tagline: '冷冽灰藍、松葉暗綠與積雪白，點綴松林山稜與高山花卉',
    emoji: '🏔️',
    previewBg: 'linear-gradient(135deg, #DCE5E6 0%, #B8C8C5 55%, #2D4F40 100%)',
    previewAccent: '#2D4F40',
    previewSecondary: '#D89050',
    exportBg: '#E6ECEB',
    exportHeaderBg: '#2D4F40',
    exportHeaderText: '#FFFFFF',
  },
  {
    id: 'desert',
    name: '沙漠與綠洲',
    tagline: '溫暖沙丘土黃、晚霞赤陶紅與仙人掌蘆薈，手作沙紋質感',
    emoji: '🌵',
    previewBg: 'linear-gradient(135deg, #F5E6CB 0%, #E7C393 55%, #B8603F 100%)',
    previewAccent: '#B8603F',
    previewSecondary: '#6F967B',
    exportBg: '#F1E1C6',
    exportHeaderBg: '#B8603F',
    exportHeaderText: '#FFFFFF',
  },
  {
    id: 'aurora',
    name: '極光與星空',
    tagline: '深邃夜幕暗色模式，迷幻極光翠綠與紫光搭配針葉林剪影',
    emoji: '🌌',
    previewBg: 'linear-gradient(135deg, #0D1829 0%, #1F5B5E 48%, #54337A 100%)',
    previewAccent: '#3CE39B',
    previewSecondary: '#FF8A50',
    exportBg: '#0C1625',
    exportHeaderBg: '#173A47',
    exportHeaderText: '#E9FBF5',
    isDark: true,
  },
  {
    id: 'pixel',
    name: '像素復古 RPG',
    tagline: '8-bit / 16-bit 經典像素遊戲介面、血條愛心與點陣字體',
    emoji: '👾',
    previewBg: 'linear-gradient(135deg, #1B2447 0%, #273463 60%, #F2DFAD 100%)',
    previewAccent: '#E84C5E',
    previewSecondary: '#47D67C',
    exportBg: '#141B36',
    exportHeaderBg: '#273566',
    exportHeaderText: '#F8EAC0',
    isDark: true,
  },
  {
    id: 'cyberpunk',
    name: '賽博朋克動漫',
    tagline: '高飽和霓虹粉、賽博藍與能量黃，發光機甲 HUD 數據圖表',
    emoji: '⚡',
    previewBg: 'linear-gradient(135deg, #090D1A 0%, #241338 52%, #0A2E3D 100%)',
    previewAccent: '#FF2A85',
    previewSecondary: '#00F0FF',
    exportBg: '#090D1A',
    exportHeaderBg: '#1B1636',
    exportHeaderText: '#00F0FF',
    isDark: true,
  },
  {
    id: 'jrpg',
    name: '日系奇幻冒險',
    tagline: '復古羊皮紙與古典金框雕花，冒險者公會徽章與星芒圖表',
    emoji: '🛡️',
    previewBg: 'linear-gradient(135deg, #F5EBD4 0%, #E7D4AF 58%, #2C4C74 100%)',
    previewAccent: '#2E5580',
    previewSecondary: '#C89B4C',
    exportBg: '#F2E6CC',
    exportHeaderBg: '#2A4A70',
    exportHeaderText: '#FBF1D7',
  },
  {
    id: 'rhythm',
    name: '二次元電競音遊',
    tagline: '霓虹紫與極光青綠舞台光影，動態音波等化器與漂浮音符',
    emoji: '🎧',
    previewBg: 'linear-gradient(135deg, #120E29 0%, #5B1E6E 50%, #146E78 100%)',
    previewAccent: '#F03BA8',
    previewSecondary: '#22F3D2',
    exportBg: '#0C0B1C',
    exportHeaderBg: '#3D1E63',
    exportHeaderText: '#F4F0FF',
    isDark: true,
  },
];

export function getSkinMeta(id: SkinId | undefined): SkinMeta {
  return SKINS.find((s) => s.id === id) || SKINS[0];
}
