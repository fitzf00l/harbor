import { NextRequest, NextResponse } from 'next/server';
import { dockerClient } from '@/lib/docker/docker-client';
import { getDemoContainers } from '@/lib/docker/demo-data';
import { ContainersApiResponse } from '@/types/container';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

function unavailable(unraidHost: string, errorMessage: string, status = 503) {
  const allowDemo = process.env.NODE_ENV !== 'production';
  if (allowDemo) {
    const response: ContainersApiResponse = {
      success: true,
      containers: getDemoContainers(unraidHost),
      source: 'demo',
      connected: false,
      unraidHost,
      errorMessage,
    };
    return NextResponse.json(response);
  }
  return NextResponse.json({
    success: false,
    containers: [],
    source: 'socket',
    connected: false,
    unraidHost,
    errorMessage,
  }, { status });
}

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;

  const { searchParams } = new URL(request.url);
  const unraidHost = searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';

  try {
    const pingResult = await dockerClient.ping();

    if (pingResult.connected) {
      const liveContainers = await dockerClient.listContainers(unraidHost);
      await Promise.all(
        liveContainers
          .filter((container) => container.state === 'running')
          .map(async (container) => {
            const stats = await dockerClient.getContainerStats(container.id);
            if (stats) container.stats = stats;
          }),
      );
      const response: ContainersApiResponse = {
        success: true,
        containers: liveContainers,
        source: pingResult.source as 'socket' | 'tcp',
        connected: true,
        dockerVersion: pingResult.version,
        unraidHost,
        hostCpus: await dockerClient.getHostCpus(),
      };
      return NextResponse.json(response);
    }

    return unavailable(unraidHost, 'Docker socket not detected. Check that Harbor can reach /var/run/docker.sock.');
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Failed to query containers';
    return unavailable(unraidHost, errorMsg, 500);
  }
}
