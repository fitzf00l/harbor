import { NextRequest, NextResponse } from 'next/server';
import { dockerClient } from '@/lib/docker/docker-client';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const { id } = await params;

  if (id.startsWith('demo-')) {
    // Generate slightly fluctuating realistic demo stats
    const randomCpu = Math.round((Math.random() * 4 + 0.2) * 10) / 10;
    const randomMemMb = Math.round(Math.random() * 200 + 300);
    return NextResponse.json({
      cpuPercent: randomCpu,
      memoryUsageBytes: randomMemMb * 1024 * 1024,
      memoryLimitBytes: 16 * 1024 * 1024 * 1024,
      memoryPercent: Math.round((randomMemMb / 16384) * 1000) / 10,
    });
  }

  const stats = await dockerClient.getContainerStats(id);
  if (!stats) {
    return NextResponse.json({ error: 'Stats unavailable' }, { status: 404 });
  }

  return NextResponse.json(stats);
}
