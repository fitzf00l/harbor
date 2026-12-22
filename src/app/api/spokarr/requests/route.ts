import { NextRequest, NextResponse } from 'next/server';
import { createSpokarrRequest, listSpokarrRequests } from '@/lib/integrations/spokarr';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const unraidHost = request.nextUrl.searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  try {
    const requests = await listSpokarrRequests(unraidHost);
    return NextResponse.json({ requests });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spokarr requests failed';
    return NextResponse.json({ error: message, requests: [] }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const body = (await request.json()) as { asin?: string; unraidHost?: string };
  const unraidHost = body.unraidHost || process.env.UNRAID_HOST || '192.168.0.180';
  if (!body.asin || !/^[A-Z0-9]{10}$/.test(body.asin)) {
    return NextResponse.json({ error: 'A valid audiobook id is required' }, { status: 400 });
  }
  try {
    await createSpokarrRequest(unraidHost, body.asin);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spokarr request failed';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
