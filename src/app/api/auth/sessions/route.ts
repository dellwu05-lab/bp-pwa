import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  getCurrentUser,
  revokeAllSessionsForUser,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkSameOrigin } from '@/lib/server/security';

/**
 * DELETE /api/auth/sessions — 撤銷該帳號所有裝置的登入狀態（登出全部裝置）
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

  await revokeAllSessionsForUser(db, user.id);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieOptions(0));
  return res;
}
