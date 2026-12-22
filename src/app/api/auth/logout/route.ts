import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, logout, requestToken } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  logout(requestToken(request));
  const response = NextResponse.json({ success: true });
  response.headers.set('Set-Cookie', clearSessionCookie());
  return response;
}
