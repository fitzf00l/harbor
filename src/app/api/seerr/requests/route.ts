import { NextRequest, NextResponse } from 'next/server';
import { createSeerrRequest, listSeerrRequests } from '@/lib/integrations/seerr';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const unraidHost = searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  try {
    const requests = await listSeerrRequests(unraidHost);
    return NextResponse.json({ requests });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Seerr requests failed';
    return NextResponse.json({ error: message, requests: [] }, { status: 502 });
  }
}

export async function POST(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const body = (await request.json()) as { mediaType?: string; mediaId?: number; unraidHost?: string };
  const unraidHost = body.unraidHost || process.env.UNRAID_HOST || '192.168.0.180';
  if ((body.mediaType !== 'movie' && body.mediaType !== 'tv') || !Number.isInteger(body.mediaId)) {
    return NextResponse.json({ error: 'mediaType and mediaId are required' }, { status: 400 });
  }

  try {
    await createSeerrRequest(unraidHost, body.mediaType, body.mediaId as number);
    return NextResponse.json({ success: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Seerr request failed';
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
