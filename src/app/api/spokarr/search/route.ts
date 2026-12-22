import { NextRequest, NextResponse } from 'next/server';
import { searchSpokarr } from '@/lib/integrations/spokarr';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const unraidHost = request.nextUrl.searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  const query = (request.nextUrl.searchParams.get('q') || '').trim();
  if (query.length < 2) return NextResponse.json({ results: [] });
  try {
    const results = await searchSpokarr(unraidHost, query);
    return NextResponse.json({ results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spokarr search failed';
    return NextResponse.json({ error: message, results: [] }, { status: 502 });
  }
}
