import test from 'node:test';
import assert from 'node:assert/strict';

// 提供測試環境的記憶體版 window.localStorage
const store = new Map<string, string>();
(globalThis as unknown as { window: unknown }).window = {
  localStorage: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
    removeItem: (k: string) => store.delete(k),
    clear: () => store.clear(),
  },
};

const {
  clearLocalUserData,
  dequeuePendingDeletes,
  dequeuePendingUpserts,
  enqueuePendingDelete,
  enqueuePendingUpserts,
  loadPendingSyncQueue,
  sanitizeImportedRecords,
} = await import('../src/lib/storage.ts');

test('pending sync queue tracks upserts and deletes without conflicts', () => {
  store.clear();
  enqueuePendingUpserts(['r1', 'r2']);
  assert.deepEqual(loadPendingSyncQueue(), { upserts: ['r1', 'r2'], deletes: [] });

  // 刪除 r2 時應將其移出 pendingUpserts 並加入 pendingDeletes
  enqueuePendingDelete('r2');
  assert.deepEqual(loadPendingSyncQueue(), { upserts: ['r1'], deletes: ['r2'] });

  dequeuePendingUpserts(['r1']);
  dequeuePendingDeletes(['r2']);
  assert.deepEqual(loadPendingSyncQueue(), { upserts: [], deletes: [] });

  enqueuePendingUpserts(['r3']);
  clearLocalUserData();
  assert.deepEqual(loadPendingSyncQueue(), { upserts: [], deletes: [] });
});

test('sanitizeImportedRecords filters invalid entries and preserves profileId', () => {
  const result = sanitizeImportedRecords([
    {
      id: 'valid-1',
      sys: 122,
      dia: 78,
      pulse: 72,
      timestamp: '2026-04-02T08:00:00.000Z',
      tags: ['morning', 'unknown_tag'],
      note: '早起量測',
      profileId: 'p_mom',
    },
    {
      id: 'bad-1',
      sys: 70,
      dia: 90,
      pulse: 70,
      timestamp: '2026-04-02T08:00:00.000Z',
    },
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, 'valid-1');
  assert.deepEqual(result[0].tags, ['morning']);
  assert.equal(result[0].profileId, 'p_mom');
});
