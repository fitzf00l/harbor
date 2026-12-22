import { NextRequest, NextResponse } from 'next/server';
import { authStatus, denyIfLocked, requestToken, setAuth } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const status = authStatus(requestToken(request));
  if (status.required) {
    const denied = denyIfLocked(request);
    if (denied) return denied;
  }
  const body = (await request.json().catch(() => ({}))) as { enabled?: boolean; password?: string };
  try {
    setAuth(body.enabled === true, body.password);
    return NextResponse.json(authStatus(requestToken(request)));
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Could not update login';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
