import fs from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import { localIconFile } from '@/lib/docker/icons';
import { discoverContainerIcon, iconContentType } from '@/lib/docker/icon-fetch';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

function imageResponse(buf: Buffer, cacheControl: string): NextResponse {
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': iconContentType(buf),
      'Cache-Control': cacheControl,
    },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ name: string }> }
) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const { name } = await params;
  const decoded = decodeURIComponent(name);
  const file = localIconFile(decoded);
  if (file) return imageResponse(fs.readFileSync(file), 'public, max-age=86400');

  const discovered = await discoverContainerIcon(decoded);
  if (!discovered) {
    return new NextResponse('Not found', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  return imageResponse(discovered.buf, 'public, max-age=86400');
}
