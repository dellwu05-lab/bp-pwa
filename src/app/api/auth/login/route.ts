import { NextRequest, NextResponse } from 'next/server';
import {
  MAX_PASSWORD_LENGTH,
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSessionForUser,
  verifyPassword,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkRateLimit, checkSameOrigin, getClientIp } from '@/lib/server/security';

export async function POST(request: NextRequest) {
  try {
    if (!checkSameOrigin(request)) {
      return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
    }

    const db = await getD1Database();
    if (!db) {
      return NextResponse.json(
        {
          error: '尚未綁定 Cloudflare D1 資料庫',
          detail:
            '請在 Cloudflare Worker 的 Settings → Bindings 新增 D1 資料庫並將變數名稱設為 DB。',
        },
        { status: 503 }
      );
    }

    const body = (await request.json()) as { email?: string; password?: string };
    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';

    if (!email || !password) {
      return NextResponse.json({ error: '請輸入電子郵件與密碼' }, { status: 400 });
    }
    if (password.length > MAX_PASSWORD_LENGTH) {
      return NextResponse.json({ error: '電子郵件或密碼錯誤' }, { status: 401 });
    }

    const ip = getClientIp(request);
    const rl = await checkRateLimit(db, `auth_login:${ip}:${email}`, 10, 15 * 60);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: `嘗試次數過多，請於 ${Math.ceil(rl.retryAfterSec / 60)} 分鐘後再試` },
        { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } }
      );
    }

    const userRow = await db
      .prepare(
        `SELECT id, email, name, avatar_url, password_hash, google_sub
         FROM users WHERE email = ?`
      )
      .bind(email)
      .first<{
        id: string;
        email: string;
        name: string;
        avatar_url: string | null;
        password_hash: string | null;
        google_sub: string | null;
      }>();

    if (!userRow || !userRow.password_hash) {
      return NextResponse.json(
        { error: '電子郵件或密碼錯誤（若您是以 Google 註冊，請改點「使用 Google 帳號繼續」）' },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(password, userRow.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: '電子郵件或密碼錯誤（若您是以 Google 註冊，請改點「使用 Google 帳號繼續」）' },
        { status: 401 }
      );
    }

    const sessionToken = await createSessionForUser(db, userRow.id);
    const res = NextResponse.json({
      user: {
        id: userRow.id,
        email: userRow.email,
        name: userRow.name,
        avatarUrl: userRow.avatar_url,
        provider: userRow.google_sub ? 'google' : 'email',
        hasPassword: true,
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error('[auth/login] error:', err);
    return NextResponse.json({ error: '登入失敗，請稍後再試' }, { status: 500 });
  }
}
