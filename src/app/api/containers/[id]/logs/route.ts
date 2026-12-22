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
  const { searchParams } = new URL(request.url);
  const tail = Math.min(1000, Math.max(1, parseInt(searchParams.get('tail') || '100', 10) || 100));

  if (id.startsWith('demo-')) {
    const timestamp = new Date().toISOString();
    return NextResponse.json({
      logs: `[${timestamp}] [INFO] Container initialized successfully.
[${timestamp}] [INFO] Listening on 0.0.0.0 and ready for incoming connections.
[${timestamp}] [INFO] Healthcheck probe status: OK (200 in 12ms)
[${timestamp}] [INFO] Database pool connected: 5 active connections.
[${timestamp}] [DEBUG] Worker thread synced cache and updated state.
[${timestamp}] [INFO] WebUI operational and responding to requests.`,
    });
  }

  const logs = await dockerClient.getContainerLogs(id, tail);
  return NextResponse.json({ logs });
}
