import type { NextRequest } from 'next/server';
import type { BpRecord, BpTag, SkinId } from '@/lib/types';
import type { D1DatabaseLike } from './db';

const ALLOWED_TAGS = new Set<BpTag>([
  'early_morning',
  'noon',
  'evening',
  'morning',
  'bedtime',
  'before_med',
  'after_med',
  'resting',
  'after_exercise',
]);

const ALLOWED_SKINS = new Set<SkinId>([
  'classic',
  'ocean',
  'cute',
  'warm',
  'alpine',
  'desert',
  'aurora',
  'pixel',
  'cyberpunk',
  'jrpg',
  'rhythm',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

// Base64 encoding inflates binary by ~33%; 5.5M chars ≈ 4.1MB raw image
const MAX_IMAGE_BASE64_CHARS = 5_500_000;
const MAX_TABLE_TEXT_CHARS = 50_000;
export const MAX_RECORDS_BATCH = 500;
const MAX_SETTINGS_JSON_BYTES = 10_240;

// In-memory fallback limiter for local dev without D1
const memoryRateMap = new Map<string, { count: number; resetAt: number }>();

/**
 * Verify that state-changing requests originate from the same origin (CSRF defense-in-depth).
 */
export function checkSameOrigin(request: NextRequest): boolean {
  const expectedOrigin = new URL(request.url).origin;
  const origin = request.headers.get('origin');
  if (origin) {
    return origin === expectedOrigin;
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).origin === expectedOrigin;
    } catch {
      return false;
    }
  }
  // Allow same-origin requests where fetch metadata explicitly confirms same-origin/same-site
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin' && fetchSite !== 'none') {
    return false;
  }
  return true;
}

export function getClientIp(request: NextRequest): string {
  const cfIp = request.headers.get('cf-connecting-ip');
  if (cfIp && cfIp.trim()) return cfIp.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return 'unknown';
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

/**
 * Fixed-window rate limiter backed by Cloudflare D1 (with in-memory fallback for local dev).
 */
export async function checkRateLimit(
  db: D1DatabaseLike | null,
  key: string,
  maxRequests: number,
  windowSec: number
): Promise<RateLimitResult> {
  const nowSec = Math.floor(Date.now() / 1000);
  const resetAt = nowSec + windowSec;

  if (!db) {
    const existing = memoryRateMap.get(key);
    if (!existing || existing.resetAt <= nowSec) {
      memoryRateMap.set(key, { count: 1, resetAt });
      return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSec: 0 };
    }
    if (existing.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, existing.resetAt - nowSec),
      };
    }
    existing.count += 1;
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - existing.count),
      retryAfterSec: 0,
    };
  }

  try {
    const row = await db
      .prepare(`SELECT count, reset_at FROM rate_limits WHERE key = ?`)
      .bind(key)
      .first<{ count: number; reset_at: number }>();

    if (!row || row.reset_at <= nowSec) {
      await db
        .prepare(
          `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
           ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at`
        )
        .bind(key, resetAt)
        .run();
      return { allowed: true, remaining: Math.max(0, maxRequests - 1), retryAfterSec: 0 };
    }

    if (row.count >= maxRequests) {
      return {
        allowed: false,
        remaining: 0,
        retryAfterSec: Math.max(1, row.reset_at - nowSec),
      };
    }

    const nextCount = row.count + 1;
    await db
      .prepare(`UPDATE rate_limits SET count = ? WHERE key = ?`)
      .bind(nextCount, key)
      .run();

    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - nextCount),
      retryAfterSec: 0,
    };
  } catch (err) {
    console.error('[rateLimit] D1 error, failing open:', err);
    return { allowed: true, remaining: 1, retryAfterSec: 0 };
  }
}

export function validateImagePayload(
  imageBase64: unknown,
  mimeType: unknown
): { ok: true; mimeType: string; data: string } | { ok: false; error: string } {
  if (typeof imageBase64 !== 'string' || imageBase64.length < 50) {
    return { ok: false, error: '缺少有效的圖片資料，請重新拍攝或選擇清晰的照片。' };
  }
  if (imageBase64.length > MAX_IMAGE_BASE64_CHARS) {
    return { ok: false, error: '圖片檔案過大（上限約 4MB），請壓縮或重新拍攝後再試。' };
  }
  const normalizedMime =
    typeof mimeType === 'string' && mimeType.trim()
      ? mimeType.trim().toLowerCase()
      : 'image/jpeg';
  if (!ALLOWED_IMAGE_MIMES.has(normalizedMime)) {
    return { ok: false, error: '不支援的圖片格式，僅支援 JPEG、PNG、WebP 或 HEIC。' };
  }
  return { ok: true, mimeType: normalizedMime, data: imageBase64 };
}

export function validateTableTextPayload(
  tableText: unknown
): { ok: true; text: string } | { ok: false; error: string } {
  if (typeof tableText !== 'string' || tableText.trim().length < 10) {
    return { ok: false, error: '缺少有效的表格文字資料。' };
  }
  if (tableText.length > MAX_TABLE_TEXT_CHARS) {
    return { ok: false, error: '表格文字內容過長，請分批匯入。' };
  }
  return { ok: true, text: tableText };
}

export function sanitizeBpRecord(raw: unknown): BpRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  if (!id || id.length > 100) return null;

  const sys = typeof obj.sys === 'number' && Number.isFinite(obj.sys) ? Math.round(obj.sys) : NaN;
  const dia = typeof obj.dia === 'number' && Number.isFinite(obj.dia) ? Math.round(obj.dia) : NaN;
  const pulse =
    typeof obj.pulse === 'number' && Number.isFinite(obj.pulse) ? Math.round(obj.pulse) : NaN;

  if (
    Number.isNaN(sys) ||
    Number.isNaN(dia) ||
    Number.isNaN(pulse) ||
    sys < 50 ||
    sys > 280 ||
    dia < 30 ||
    dia > 180 ||
    sys <= dia ||
    pulse < 30 ||
    pulse > 220
  ) {
    return null;
  }

  const tsStr = typeof obj.timestamp === 'string' ? obj.timestamp.trim() : '';
  const tsDate = new Date(tsStr);
  if (!tsStr || Number.isNaN(tsDate.getTime())) return null;

  const rawTags = Array.isArray(obj.tags) ? obj.tags : [];
  const tags: BpTag[] = [];
  for (const t of rawTags) {
    if (typeof t === 'string' && ALLOWED_TAGS.has(t as BpTag) && !tags.includes(t as BpTag)) {
      tags.push(t as BpTag);
    }
  }

  const note =
    typeof obj.note === 'string' && obj.note.trim().length > 0
      ? obj.note.trim().slice(0, 500)
      : undefined;

  const source: 'camera' | 'manual' = obj.source === 'camera' ? 'camera' : 'manual';

  const profileId =
    typeof obj.profileId === 'string' && /^[a-zA-Z0-9_-]{1,40}$/.test(obj.profileId.trim())
      ? obj.profileId.trim()
      : 'default';

  return {
    id,
    sys,
    dia,
    pulse,
    timestamp: tsDate.toISOString(),
    tags,
    note,
    source,
    profileId,
  };
}

export function sanitizeSettingsPayload(
  raw: unknown
): { ok: true; json: string } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: '設定格式不正確' };
  }

  const obj = raw as Record<string, unknown>;
  const cleaned: Record<string, unknown> = {};

  if (typeof obj.showSampleWhenEmpty === 'boolean') {
    cleaned.showSampleWhenEmpty = obj.showSampleWhenEmpty;
  }
  if (typeof obj.largeText === 'boolean') {
    cleaned.largeText = obj.largeText;
  }
  if (typeof obj.skin === 'string' && ALLOWED_SKINS.has(obj.skin as SkinId)) {
    cleaned.skin = obj.skin;
  }
  if (Array.isArray(obj.profiles)) {
    const validProfiles: Array<{ id: string; name: string; color: string }> = [];
    for (const p of obj.profiles.slice(0, 8)) {
      if (!p || typeof p !== 'object') continue;
      const po = p as Record<string, unknown>;
      const pid = typeof po.id === 'string' ? po.id.trim() : '';
      const pname = typeof po.name === 'string' ? po.name.trim().slice(0, 20) : '';
      const pcolor =
        typeof po.color === 'string' && /^#[0-9a-fA-F]{6}$/.test(po.color.trim())
          ? po.color.trim()
          : '#3B7A6E';
      if (pid && /^[a-zA-Z0-9_-]{1,40}$/.test(pid) && pname) {
        validProfiles.push({ id: pid, name: pname, color: pcolor });
      }
    }
    if (validProfiles.length > 0) {
      cleaned.profiles = validProfiles;
    }
  }
  if (
    typeof obj.activeProfileId === 'string' &&
    /^[a-zA-Z0-9_-]{1,40}$/.test(obj.activeProfileId.trim())
  ) {
    cleaned.activeProfileId = obj.activeProfileId.trim();
  }

  if (obj.thresholds && typeof obj.thresholds === 'object' && !Array.isArray(obj.thresholds)) {
    const t = obj.thresholds as Record<string, unknown>;
    const num = (v: unknown, min: number, max: number, fallback: number): number => {
      if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
      const r = Math.round(v);
      return r >= min && r <= max ? r : fallback;
    };

    const sysLowMax = num(t.sysLowMax, 60, 120, 90);
    const sysNormalMax = num(t.sysNormalMax, sysLowMax + 5, 180, 120);
    const sysElevatedMax = num(t.sysElevatedMax, sysNormalMax + 5, 220, 130);

    const diaLowMax = num(t.diaLowMax, 40, 80, 60);
    const diaNormalMax = num(t.diaNormalMax, diaLowMax + 5, 120, 80);
    const diaElevatedMax = num(t.diaElevatedMax, diaNormalMax + 5, 140, 85);

    const pulseGoodMax = num(t.pulseGoodMax, 45, 90, 70);
    const pulseNormalMax = num(t.pulseNormalMax, pulseGoodMax + 1, 110, 85);
    const pulseHighMax = num(t.pulseHighMax, pulseNormalMax + 1, 150, 100);

    const presetName =
      t.presetName === 'aha' || t.presetName === 'who' || t.presetName === 'custom'
        ? t.presetName
        : 'custom';

    cleaned.thresholds = {
      presetName,
      sysLowMax,
      sysNormalMax,
      sysElevatedMax,
      diaLowMax,
      diaNormalMax,
      diaElevatedMax,
      pulseGoodMax,
      pulseNormalMax,
      pulseHighMax,
    };
  }

  const json = JSON.stringify(cleaned);
  if (json.length > MAX_SETTINGS_JSON_BYTES) {
    return { ok: false, error: '設定資料過大' };
  }

  return { ok: true, json };
}
