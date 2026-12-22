import { NextRequest, NextResponse } from 'next/server';
import { dockerClient } from '@/lib/docker/docker-client';
import { denyIfLocked } from '@/lib/auth/harbor-auth';
import os from 'os';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const ping = await dockerClient.ping();

  return NextResponse.json({
    docker: ping,
    host: {
      hostname: os.hostname(),
      platform: os.platform(),
      arch: os.arch(),
      cpus: os.cpus().length,
      totalMemGb: Math.round((os.totalmem() / (1024 * 1024 * 1024)) * 10) / 10,
      freeMemGb: Math.round((os.freemem() / (1024 * 1024 * 1024)) * 10) / 10,
    },
    timestamp: Date.now(),
  });
}
