import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/server/auth';
import { getD1Database, getEnvVar } from '@/lib/server/db';

export async function GET() {
  const db = await getD1Database();
  const googleClientId = await getEnvVar('GOOGLE_CLIENT_ID');
  const googleClientSecret = await getEnvVar('GOOGLE_CLIENT_SECRET');
  const user = db ? await getCurrentUser() : null;

  return NextResponse.json({
    user,
    authReady: {
      db: Boolean(db),
      google: Boolean(googleClientId && googleClientSecret),
    },
  });
}
