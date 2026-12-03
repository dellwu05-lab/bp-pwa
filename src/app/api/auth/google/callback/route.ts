import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  buildSessionCookieOptions,
  createSessionForUser,
} from '@/lib/server/auth';
import { getD1Database, getEnvVar } from '@/lib/server/db';

interface GoogleUserInfo {
  sub: string;
  email: string;
  email_verified?: boolean;
  name?: string;
  picture?: string;
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const origin = url.origin;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError) {
    return NextResponse.redirect(`${origin}/?auth_error=google_cancelled`);
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get(OAUTH_STATE_COOKIE_NAME)?.value;
  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${origin}/?auth_error=invalid_state`);
  }

  const db = await getD1Database();
  const clientId = await getEnvVar('GOOGLE_CLIENT_ID');
  const clientSecret = await getEnvVar('GOOGLE_CLIENT_SECRET');
  if (!db || !clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?auth_error=google_not_configured`);
  }

  try {
    const redirectUri = `${origin}/api/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenRes.ok) {
      console.error('[google/callback] token exchange failed:', await tokenRes.text());
      return NextResponse.redirect(`${origin}/?auth_error=google_token_failed`);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${origin}/?auth_error=google_token_failed`);
    }

    const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    if (!userInfoRes.ok) {
      return NextResponse.redirect(`${origin}/?auth_error=google_profile_failed`);
    }

    const profile = (await userInfoRes.json()) as GoogleUserInfo;
    const email = (profile.email || '').trim().toLowerCase();
    if (!profile.sub || !email) {
      return NextResponse.redirect(`${origin}/?auth_error=google_profile_failed`);
    }

    const displayName = (profile.name || email.split('@')[0] || 'Google 使用者').trim();
    const avatarUrl = profile.picture || null;

    // 依 google_sub 或 email 查找既有帳號（支援同 Email 自動關聯）
    const existing = await db
      .prepare(`SELECT id FROM users WHERE google_sub = ? OR email = ?`)
      .bind(profile.sub, email)
      .first<{ id: string }>();

    let userId: string;
    if (existing) {
      userId = existing.id;
      await db
        .prepare(`UPDATE users SET google_sub = ?, name = ?, avatar_url = ? WHERE id = ?`)
        .bind(profile.sub, displayName, avatarUrl, userId)
        .run();
    } else {
      userId = `u_${crypto.randomUUID()}`;
      await db
        .prepare(
          `INSERT INTO users (id, email, name, avatar_url, password_hash, google_sub, created_at)
           VALUES (?, ?, ?, ?, NULL, ?, ?)`
        )
        .bind(userId, email, displayName, avatarUrl, profile.sub, new Date().toISOString())
        .run();
    }

    const sessionToken = await createSessionForUser(db, userId);

    const res = NextResponse.redirect(`${origin}/?auth=success`);
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, buildSessionCookieOptions());
    res.cookies.set(OAUTH_STATE_COOKIE_NAME, '', buildSessionCookieOptions(0));
    return res;
  } catch (err) {
    console.error('[google/callback] error:', err);
    return NextResponse.redirect(`${origin}/?auth_error=google_unknown`);
  }
}
