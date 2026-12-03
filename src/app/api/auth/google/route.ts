import { NextRequest, NextResponse } from 'next/server';
import {
  OAUTH_STATE_COOKIE_NAME,
  buildSessionCookieOptions,
  generateRandomToken,
} from '@/lib/server/auth';
import { getD1Database, getEnvVar } from '@/lib/server/db';

export async function GET(request: NextRequest) {
  const origin = new URL(request.url).origin;
  const db = await getD1Database();
  const clientId = await getEnvVar('GOOGLE_CLIENT_ID');
  const clientSecret = await getEnvVar('GOOGLE_CLIENT_SECRET');

  if (!db) {
    return NextResponse.redirect(`${origin}/?auth_error=db_not_configured`);
  }
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/?auth_error=google_not_configured`);
  }

  const state = generateRandomToken(16);
  const redirectUri = `${origin}/api/auth/google/callback`;

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', clientId);
  authUrl.searchParams.set('redirect_uri', redirectUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', 'openid email profile');
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('prompt', 'select_account');

  const res = NextResponse.redirect(authUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE_NAME, state, buildSessionCookieOptions(600));
  return res;
}
