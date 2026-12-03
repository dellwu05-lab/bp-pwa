import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSessionForUser,
  hashPassword,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';

export async function POST(request: NextRequest) {
  try {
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

    const body = (await request.json()) as {
      email?: string;
      password?: string;
      name?: string;
    };

    const email = (body.email || '').trim().toLowerCase();
    const password = body.password || '';
    const name = (body.name || '').trim() || email.split('@')[0] || '使用者';

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: '請輸入正確的電子郵件格式' }, { status: 400 });
    }
    if (password.length < 6) {
      return NextResponse.json({ error: '密碼長度至少需要 6 個字元' }, { status: 400 });
    }

    const existing = await db
      .prepare(`SELECT id FROM users WHERE email = ?`)
      .bind(email)
      .first<{ id: string }>();

    if (existing) {
      return NextResponse.json(
        { error: '此電子郵件已註冊，請直接登入或改用 Google 登入' },
        { status: 409 }
      );
    }

    const userId = `u_${crypto.randomUUID()}`;
    const passwordHash = await hashPassword(password);
    const now = new Date().toISOString();

    await db
      .prepare(
        `INSERT INTO users (id, email, name, avatar_url, password_hash, google_sub, created_at)
         VALUES (?, ?, ?, NULL, ?, NULL, ?)`
      )
      .bind(userId, email, name, passwordHash, now)
      .run();

    const sessionToken = await createSessionForUser(db, userId);

    const res = NextResponse.json({
      user: {
        id: userId,
        email,
        name,
        avatarUrl: null,
        provider: 'email' as const,
      },
    });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, buildSessionCookieOptions());
    return res;
  } catch (err) {
    console.error('[auth/register] error:', err);
    return NextResponse.json({ error: '註冊失敗，請稍後再試' }, { status: 500 });
  }
}
