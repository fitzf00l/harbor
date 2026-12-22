import { NextRequest, NextResponse } from 'next/server';
import { discoverSpokarr } from '@/lib/integrations/spokarr';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const unraidHost = request.nextUrl.searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  try {
    const rows = await discoverSpokarr(unraidHost);
    return NextResponse.json({ rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Spokarr discover failed';
    return NextResponse.json({ error: message, rows: [] }, { status: 502 });
  }
}
