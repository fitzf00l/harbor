import { NextRequest, NextResponse } from 'next/server';
import { searchSeerr } from '@/lib/integrations/seerr';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const unraidHost = searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  const query = (searchParams.get('q') || '').trim();
  if (query.length < 2) return NextResponse.json({ results: [] });

  try {
    const results = await searchSeerr(unraidHost, query);
    return NextResponse.json({ results });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Seerr search failed';
    return NextResponse.json({ error: message, results: [] }, { status: 502 });
  }
}
