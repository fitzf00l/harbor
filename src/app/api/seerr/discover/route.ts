import { NextRequest, NextResponse } from 'next/server';
import { discoverSeerr } from '@/lib/integrations/seerr';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const unraidHost = request.nextUrl.searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  try {
    const rows = await discoverSeerr(unraidHost);
    return NextResponse.json({ rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Seerr discover failed';
    return NextResponse.json({ error: message, rows: [] }, { status: 502 });
  }
}
