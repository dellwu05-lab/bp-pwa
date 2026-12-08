import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkSameOrigin } from '@/lib/server/security';

/**
 * PATCH /api/auth/profile — 更新使用者顯示名稱
 */
export async function PATCH(request: NextRequest) {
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

  let body: { name?: unknown };
  try {
    body = (await request.json()) as { name?: unknown };
  } catch {
    return NextResponse.json({ error: '無效的請求內容' }, { status: 400 });
  }

  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 32) {
    return NextResponse.json({ error: '暱稱長度需介於 1 至 32 個字元' }, { status: 400 });
  }

  await db.prepare(`UPDATE users SET name = ? WHERE id = ?`).bind(name, user.id).run();

  return NextResponse.json({
    user: {
      ...user,
      name,
    },
  });
}
