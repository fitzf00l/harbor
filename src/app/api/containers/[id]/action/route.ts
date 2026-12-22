import { NextRequest, NextResponse } from 'next/server';
import { dockerClient } from '@/lib/docker/docker-client';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const action = body.action as 'start' | 'stop' | 'restart';

  if (!action || !['start', 'stop', 'restart'].includes(action)) {
    return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
  }

  if (id.startsWith('demo-')) {
    // In demo mode, simulate success
    return NextResponse.json({ success: true, message: `Simulated ${action} on ${id}` });
  }

  const result = await dockerClient.containerAction(id, action);
  if (!result.success) {
    return NextResponse.json({ error: result.message || 'Action failed' }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
