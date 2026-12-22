import fs from 'fs';
import { NextRequest, NextResponse } from 'next/server';
import { localIconFile } from '@/lib/docker/icons';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

function contentType(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  if (buf[0] === 0x52 && buf[1] === 0x49) return 'image/webp';
  const head = buf.subarray(0, 80).toString('utf8').trimStart();
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return 'image/svg+xml';
  return 'image/png';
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
  if (!file) return new NextResponse('Not found', { status: 404 });

  const buf = fs.readFileSync(file);
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      'Content-Type': contentType(buf),
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
