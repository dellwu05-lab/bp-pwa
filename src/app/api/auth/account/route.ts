import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  getCurrentUser,
  verifyPassword,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkSameOrigin } from '@/lib/server/security';

/**
 * DELETE /api/auth/account — 永久刪除帳號及所有雲端血壓紀錄、設定與 Session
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

  let body: { password?: unknown; confirmEmail?: unknown } = {};
  try {
    body = (await request.json()) as { password?: unknown; confirmEmail?: unknown };
  } catch {
    // allow empty body check below
  }

  const row = await db
    .prepare(`SELECT password_hash, email FROM users WHERE id = ?`)
    .bind(user.id)
    .first<{ password_hash: string | null; email: string }>();

  if (!row) {
    return NextResponse.json({ error: '帳號不存在' }, { status: 404 });
  }

  // 若有設定密碼則需驗證密碼；若為純 Google 帳號則需輸入完整 Email 確認
  if (row.password_hash) {
    const pwd = typeof body.password === 'string' ? body.password : '';
    if (!pwd || !(await verifyPassword(pwd, row.password_hash))) {
      return NextResponse.json({ error: '密碼驗證失敗，無法刪除帳號' }, { status: 401 });
    }
  } else {
    const confirmEmail =
      typeof body.confirmEmail === 'string' ? body.confirmEmail.trim().toLowerCase() : '';
    if (confirmEmail !== row.email.toLowerCase()) {
      return NextResponse.json({ error: '請輸入正確的帳號電子郵件以確認永久刪除' }, { status: 400 });
    }
  }

  // 明確批次刪除所有關聯資料，不依賴 SQLite PRAGMA foreign_keys 狀態
  await db.batch([
    db.prepare(`DELETE FROM sessions WHERE user_id = ?`).bind(user.id),
    db.prepare(`DELETE FROM bp_records WHERE user_id = ?`).bind(user.id),
    db.prepare(`DELETE FROM user_settings WHERE user_id = ?`).bind(user.id),
    db.prepare(`DELETE FROM users WHERE id = ?`).bind(user.id),
  ]);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieOptions(0));
  return res;
}
