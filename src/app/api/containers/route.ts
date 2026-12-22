import { NextRequest, NextResponse } from 'next/server';
import { dockerClient } from '@/lib/docker/docker-client';
import { getDemoContainers } from '@/lib/docker/demo-data';
import { ContainersApiResponse } from '@/types/container';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const unraidHost = searchParams.get('unraidHost') || process.env.UNRAID_HOST || '192.168.0.180';
  const forceDemo = searchParams.get('demo') === 'true';

  try {
    if (!forceDemo) {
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
        };
        return NextResponse.json(response);
      }
    }

    // Graceful fallback to demo mode
    const demoContainers = getDemoContainers(unraidHost);
    const response: ContainersApiResponse = {
      success: true,
      containers: demoContainers,
      source: 'demo',
      connected: false,
      unraidHost,
      errorMessage: forceDemo ? undefined : 'Docker socket not detected. Showing simulated Unraid containers. Configure Unraid connection in Settings.',
    };

    return NextResponse.json(response);
  } catch (error: unknown) {
    const errorMsg = error instanceof Error ? error.message : 'Failed to query containers';
    const demoContainers = getDemoContainers(unraidHost);

    return NextResponse.json({
      success: true,
      containers: demoContainers,
      source: 'demo',
      connected: false,
      unraidHost,
      errorMessage: `${errorMsg}. Showing simulated containers.`,
    });
  }
}
