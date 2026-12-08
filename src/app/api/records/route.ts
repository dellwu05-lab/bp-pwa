import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { MAX_RECORDS_BATCH, checkSameOrigin, sanitizeBpRecord } from '@/lib/server/security';
import { BpRecord } from '@/lib/types';

/**
 * GET /api/records — 取得已登入使用者的雲端血壓紀錄與設定
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '尚未登入' }, { status: 401 });
  }
  const db = await getD1Database();
  if (!db) {
    return NextResponse.json({ error: 'D1 資料庫未綁定' }, { status: 503 });
  }

  const rows = await db
    .prepare(
      `SELECT id, sys, dia, pulse, timestamp, tags, note, source, profile_id
       FROM bp_records
       WHERE user_id = ?
       ORDER BY timestamp DESC`
    )
    .bind(user.id)
    .all<{
      id: string;
      sys: number;
      dia: number;
      pulse: number;
      timestamp: string;
      tags: string;
      note: string | null;
      source: string | null;
      profile_id: string | null;
    }>();

  const records: BpRecord[] = (rows.results || []).map((r) => {
    let parsedTags: BpRecord['tags'] = [];
    try {
      parsedTags = JSON.parse(r.tags || '[]');
    } catch {
      parsedTags = [];
    }
    return {
      id: r.id,
      sys: r.sys,
      dia: r.dia,
      pulse: r.pulse,
      timestamp: r.timestamp,
      tags: parsedTags,
      note: r.note || undefined,
      source: r.source === 'camera' ? 'camera' : 'manual',
      profileId: r.profile_id || 'default',
    };
  });

  const settingsRow = await db
    .prepare(`SELECT settings_json FROM user_settings WHERE user_id = ?`)
    .bind(user.id)
    .first<{ settings_json: string }>();

  let settings = null;
  if (settingsRow?.settings_json) {
    try {
      settings = JSON.parse(settingsRow.settings_json);
    } catch {
      settings = null;
    }
  }

  return NextResponse.json({ records, settings });
}

/**
 * POST /api/records — 新增／更新單筆或批次同步多筆血壓紀錄至 D1
 */
export async function POST(request: NextRequest) {
  if (!checkSameOrigin(request)) {
    return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '尚未登入' }, { status: 401 });
  }
  const db = await getD1Database();
  if (!db) {
    return NextResponse.json({ error: 'D1 資料庫未綁定' }, { status: 503 });
  }

  let body: { record?: unknown; records?: unknown[] };
  try {
    body = (await request.json()) as { record?: unknown; records?: unknown[] };
  } catch {
    return NextResponse.json({ error: '無效的 JSON 請求內容' }, { status: 400 });
  }

  const rawList: unknown[] = Array.isArray(body.records)
    ? body.records
    : body.record
    ? [body.record]
    : [];

  if (rawList.length === 0) {
    return NextResponse.json({ ok: true, count: 0 });
  }
  if (rawList.length > MAX_RECORDS_BATCH) {
    return NextResponse.json(
      { error: `單次批次上限為 ${MAX_RECORDS_BATCH} 筆，請分批同步` },
      { status: 400 }
    );
  }

  const list: BpRecord[] = [];
  for (const item of rawList) {
    const clean = sanitizeBpRecord(item);
    if (clean) list.push(clean);
  }

  if (list.length === 0) {
    return NextResponse.json({ error: '無有效的血壓紀錄資料' }, { status: 400 });
  }

  const now = new Date().toISOString();
  const stmts = list.map((rec) =>
    db
      .prepare(
        `INSERT INTO bp_records (id, user_id, sys, dia, pulse, timestamp, tags, note, source, profile_id, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           sys = excluded.sys,
           dia = excluded.dia,
           pulse = excluded.pulse,
           timestamp = excluded.timestamp,
           tags = excluded.tags,
           note = excluded.note,
           source = excluded.source,
           profile_id = excluded.profile_id,
           updated_at = excluded.updated_at
         WHERE bp_records.user_id = excluded.user_id`
      )
      .bind(
        rec.id,
        user.id,
        rec.sys,
        rec.dia,
        rec.pulse,
        rec.timestamp,
        JSON.stringify(rec.tags),
        rec.note || null,
        rec.source || 'manual',
        rec.profileId || 'default',
        now
      )
  );

  // D1 單次 batch 分塊（每批 50 筆），確保大量表格匯入穩定寫入
  const CHUNK_SIZE = 50;
  for (let i = 0; i < stmts.length; i += CHUNK_SIZE) {
    await db.batch(stmts.slice(i, i + CHUNK_SIZE));
  }
  return NextResponse.json({ ok: true, count: list.length });
}

/**
 * DELETE /api/records?id=xxx 或 DELETE /api/records?all=true
 */
export async function DELETE(request: NextRequest) {
  if (!checkSameOrigin(request)) {
    return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
  }
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: '尚未登入' }, { status: 401 });
  }
  const db = await getD1Database();
  if (!db) {
    return NextResponse.json({ error: 'D1 資料庫未綁定' }, { status: 503 });
  }

  const url = new URL(request.url);
  const id = url.searchParams.get('id');
  const clearAll = url.searchParams.get('all') === 'true';

  if (clearAll) {
    await db.prepare(`DELETE FROM bp_records WHERE user_id = ?`).bind(user.id).run();
    return NextResponse.json({ ok: true });
  }

  if (!id) {
    return NextResponse.json({ error: '缺少紀錄 id' }, { status: 400 });
  }

  await db
    .prepare(`DELETE FROM bp_records WHERE id = ? AND user_id = ?`)
    .bind(id, user.id)
    .run();

  return NextResponse.json({ ok: true });
}
