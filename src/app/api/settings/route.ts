import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkSameOrigin, sanitizeSettingsPayload } from '@/lib/server/security';

export async function PUT(request: NextRequest) {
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

  let body: { settings?: unknown };
  try {
    body = (await request.json()) as { settings?: unknown };
  } catch {
    return NextResponse.json({ error: '無效的 JSON 請求內容' }, { status: 400 });
  }

  const validated = sanitizeSettingsPayload(body.settings);
  if (!validated.ok) {
    return NextResponse.json({ error: validated.error }, { status: 400 });
  }

  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO user_settings (user_id, settings_json, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(user_id) DO UPDATE SET
         settings_json = excluded.settings_json,
         updated_at = excluded.updated_at`
    )
    .bind(user.id, validated.json, now)
    .run();

  return NextResponse.json({ ok: true });
}
