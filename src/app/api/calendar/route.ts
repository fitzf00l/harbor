import { NextRequest, NextResponse } from 'next/server';
import { loadCalendar } from '@/lib/integrations/calendar';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const unraidHost = searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  const days = Math.min(60, Math.max(7, Number(searchParams.get('days') || 14) || 14));
  const start = searchParams.get('start') || undefined;
  const end = searchParams.get('end') || undefined;
  const calendar = await loadCalendar(unraidHost, days, start, end);
  return NextResponse.json(calendar);
}
