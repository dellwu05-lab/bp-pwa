import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRateLimit,
  sanitizeBpRecord,
  sanitizeSettingsPayload,
  validateImagePayload,
} from '../src/lib/server/security.ts';

test('sanitizeBpRecord accepts valid records and rejects invalid ranges', () => {
  const valid = sanitizeBpRecord({
    id: 'bp-1',
    sys: 122,
    dia: 78,
    pulse: 72,
    timestamp: '2026-04-01T08:00:00.000Z',
    tags: ['morning', 'invalid_tag'],
    note: '  靜坐五分鐘  ',
    source: 'camera',
    profileId: 'p_mom',
  });
  assert.ok(valid);
  assert.deepEqual(valid.tags, ['morning']);
  assert.equal(valid.note, '靜坐五分鐘');
  assert.equal(valid.profileId, 'p_mom');

  // sys <= dia must be rejected
  assert.equal(
    sanitizeBpRecord({
      id: 'bp-2',
      sys: 80,
      dia: 90,
      pulse: 70,
      timestamp: '2026-04-01T08:00:00.000Z',
    }),
    null
  );

  // out-of-range sys must be rejected
  assert.equal(
    sanitizeBpRecord({
      id: 'bp-3',
      sys: 400,
      dia: 80,
      pulse: 70,
      timestamp: '2026-04-01T08:00:00.000Z',
    }),
    null
  );
});

test('sanitizeSettingsPayload validates skin, profiles, and thresholds', () => {
  const res = sanitizeSettingsPayload({
    skin: 'ocean',
    largeText: true,
    profiles: [
      { id: 'default', name: '本人', color: '#3B7A6E' },
      { id: 'p_dad', name: '爸爸', color: '#C86A2B' },
    ],
    activeProfileId: 'p_dad',
    thresholds: {
      presetName: 'aha',
      sysLowMax: 90,
      sysNormalMax: 120,
      sysElevatedMax: 130,
      diaLowMax: 60,
      diaNormalMax: 80,
      diaElevatedMax: 85,
      pulseGoodMax: 70,
      pulseNormalMax: 85,
      pulseHighMax: 100,
    },
  });
  assert.equal(res.ok, true);
  if (res.ok) {
    const parsed = JSON.parse(res.json);
    assert.equal(parsed.skin, 'ocean');
    assert.equal(parsed.largeText, true);
    assert.equal(parsed.profiles.length, 2);
    assert.equal(parsed.activeProfileId, 'p_dad');
  }
});

test('validateImagePayload rejects oversized or unsupported MIME images', () => {
  const badMime = validateImagePayload('a'.repeat(100), 'application/javascript');
  assert.equal(badMime.ok, false);

  const tooBig = validateImagePayload('a'.repeat(6_000_000), 'image/jpeg');
  assert.equal(tooBig.ok, false);

  const ok = validateImagePayload('a'.repeat(200), 'image/webp');
  assert.equal(ok.ok, true);
});

test('checkRateLimit enforces window limit in memory fallback mode', async () => {
  const key = `test_rl_${Date.now()}`;
  const r1 = await checkRateLimit(null, key, 2, 60);
  const r2 = await checkRateLimit(null, key, 2, 60);
  const r3 = await checkRateLimit(null, key, 2, 60);
  assert.equal(r1.allowed, true);
  assert.equal(r2.allowed, true);
  assert.equal(r3.allowed, false);
  assert.ok(r3.retryAfterSec >= 1);
});
