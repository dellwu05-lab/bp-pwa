import { NextRequest, NextResponse } from 'next/server';
import {
  MAX_PASSWORD_LENGTH,
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSessionForUser,
  getCurrentUser,
  hashPassword,
  revokeAllSessionsForUser,
  verifyPassword,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkRateLimit, checkSameOrigin } from '@/lib/server/security';

/**
 * POST /api/auth/password — 修改密碼（或為 Google 帳號設定密碼）並撤銷其他裝置 Session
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

  const rl = await checkRateLimit(db, `auth_pwd:${user.id}`, 8, 15 * 60);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: '操作過於頻繁，請稍後再試' },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
    );
  }

  let body: { currentPassword?: unknown; newPassword?: unknown };
  try {
    body = (await request.json()) as { currentPassword?: unknown; newPassword?: unknown };
  } catch {
    return NextResponse.json({ error: '無效的請求內容' }, { status: 400 });
  }

  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';

  if (newPassword.length < 8) {
    return NextResponse.json({ error: '新密碼長度至少需要 8 個字元' }, { status: 400 });
  }
  if (newPassword.length > MAX_PASSWORD_LENGTH) {
    return NextResponse.json({ error: '新密碼長度不可超過 128 個字元' }, { status: 400 });
  }

  const row = await db
    .prepare(`SELECT password_hash FROM users WHERE id = ?`)
    .bind(user.id)
    .first<{ password_hash: string | null }>();

  if (row?.password_hash) {
    if (!currentPassword) {
      return NextResponse.json({ error: '請輸入目前的密碼' }, { status: 400 });
    }
    const ok = await verifyPassword(currentPassword, row.password_hash);
    if (!ok) {
      return NextResponse.json({ error: '目前密碼不正確' }, { status: 401 });
    }
  }

  const newHash = await hashPassword(newPassword);
  await db
    .prepare(`UPDATE users SET password_hash = ? WHERE id = ?`)
    .bind(newHash, user.id)
    .run();

  // 撤銷所有舊裝置 Session 並為目前裝置核發新 Session
  await revokeAllSessionsForUser(db, user.id);
  const freshToken = await createSessionForUser(db, user.id);

  const res = NextResponse.json({
    ok: true,
    user: {
      ...user,
      hasPassword: true,
    },
  });
  res.cookies.set(SESSION_COOKIE_NAME, freshToken, buildSessionCookieOptions());
  return res;
}
