import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  sha256Hex,
} from '@/lib/server/auth';
import { getD1Database } from '@/lib/server/db';
import { checkSameOrigin } from '@/lib/server/security';

export async function POST(request: NextRequest) {
  if (!checkSameOrigin(request)) {
    return NextResponse.json({ error: '不允許的跨站請求來源' }, { status: 403 });
  }

  try {
    const db = await getD1Database();
    const cookieStore = await cookies();
    const rawToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (db && rawToken) {
      const tokenHash = await sha256Hex(rawToken);
      await db.prepare(`DELETE FROM sessions WHERE token_hash = ?`).bind(tokenHash).run();
    }
  } catch (err) {
    console.error('[auth/logout] error:', err);
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', buildSessionCookieOptions(0));
  return res;
}
