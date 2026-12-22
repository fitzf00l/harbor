import { NextRequest, NextResponse } from 'next/server';
import { authStatus, requestToken } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  return NextResponse.json(authStatus(requestToken(request)));
}
