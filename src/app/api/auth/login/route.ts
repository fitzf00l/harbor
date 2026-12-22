import { NextRequest, NextResponse } from 'next/server';
import { login, sessionCookie } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { password?: string };
  const token = login(body.password || '');
  if (!token) return NextResponse.json({ error: 'Wrong password' }, { status: 401 });
  const response = NextResponse.json({ success: true });
  response.headers.set('Set-Cookie', sessionCookie(token));
  return response;
}
