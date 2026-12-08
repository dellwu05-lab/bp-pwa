export type TabId = 'home' | 'log' | 'calendar' | 'breathe' | 'settings';

export type BpTag =
  | 'early_morning'
  | 'noon'
  | 'evening'
  | 'morning'
  | 'bedtime'
  | 'before_med'
  | 'after_med'
  | 'resting'
  | 'after_exercise';

export type BpLevel = 'low' | 'normal' | 'elevated' | 'high';

export type PulseLevel = 'good' | 'normal' | 'high' | 'very_high';

export interface FamilyProfile {
  id: string;
  name: string;
  color: string;
}

export interface BpRecord {
  id: string;
  sys: number;
  dia: number;
  pulse: number;
  timestamp: string; // ISO string
  tags: BpTag[];
  note?: string;
  source?: 'camera' | 'manual';
  profileId?: string;
}

export interface BpThresholds {
  presetName: 'aha' | 'who' | 'custom';
  sysLowMax: number;       // < sysLowMax => low (default 90)
  sysNormalMax: number;    // < sysNormalMax => normal (default 120)
  sysElevatedMax: number;  // < sysElevatedMax => elevated, >= => high (default 130)
  diaLowMax: number;       // < diaLowMax => low (default 60)
  diaNormalMax: number;    // < diaNormalMax => normal (default 80)
  diaElevatedMax: number;  // < diaElevatedMax => elevated, >= => high (default 85)
  pulseGoodMax: number;    // <= 70 => good
  pulseNormalMax: number;  // <= 85 => normal
  pulseHighMax: number;    // <= 100 => high, > 100 => very_high
}

export type SkinId =
  | 'classic'
  | 'ocean'
  | 'cute'
  | 'warm'
  | 'alpine'
  | 'desert'
  | 'aurora'
  | 'pixel'
  | 'cyberpunk'
  | 'jrpg'
  | 'rhythm';

export interface AppSettings {
  thresholds: BpThresholds;
  showSampleWhenEmpty: boolean;
  skin: SkinId;
  largeText?: boolean;
  profiles?: FamilyProfile[];
  activeProfileId?: string;
}

export interface RecognizeBpResult {
  sys: number | null;
  dia: number | null;
  pulse: number | null;
  confidence: 'high' | 'medium' | 'low';
  unitDetected: 'mmHg' | 'kPa' | 'unknown';
  note: string;
}

export interface BreathingExercise {
  id: string;
  title: string;
  subtitle?: string;
  category: 'bp' | 'general';
  description: string;
  inhaleSec: number;
  holdInSec: number;
  exhaleSec: number;
  holdOutSec: number;
  durationSec: number; // default 60s
  accentBg: string;
  accentColor: string;
  iconType:
    | 'lungs'
    | 'moon'
    | 'breeze'
    | 'meditate'
    | 'relax'
    | 'energy'
    | 'sleep'
    | 'focus'
    | 'soothe';
}

export interface ClientAuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  provider: 'google' | 'email';
  hasPassword?: boolean;
}

export interface AuthReadyStatus {
  db: boolean;
  google: boolean;
}
