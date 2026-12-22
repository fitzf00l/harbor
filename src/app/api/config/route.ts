import { NextRequest, NextResponse } from 'next/server';
import { ensureHarborConfig, HarborConfig, writeHarborConfig } from '@/lib/config/harbor-config';
import { denyIfLocked } from '@/lib/auth/harbor-auth';

export const dynamic = 'force-dynamic';

function payload(config: HarborConfig) {
  return {
    name: config.name,
    unraidHost: config.unraidHost,
    refreshInterval: config.refreshInterval,
    customized: config.customized,
    hidden: config.hidden,
    urls: config.urls,
    categories: config.categories,
    order: config.order,
    positions: config.positions,
    categoryList: config.categoryList,
    categorySizes: config.categorySizes,
    categoryFrames: config.categoryFrames,
    path: config.path,
  };
}

export async function GET(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const config = await ensureHarborConfig();
  return NextResponse.json(payload(config));
}

export async function PUT(request: NextRequest) {
  const denied = denyIfLocked(request);
  if (denied) return denied;
  const body = (await request.json()) as Partial<HarborConfig> & { hidden?: string[] };
  const config = await writeHarborConfig({
    name: body.name,
    unraidHost: body.unraidHost,
    refreshInterval: body.refreshInterval,
    customized: body.customized,
    hidden: Array.isArray(body.hidden) ? body.hidden : undefined,
    urls: body.urls,
    categories: body.categories,
    order: Array.isArray(body.order) ? body.order : undefined,
    positions: body.positions,
    categoryList: Array.isArray(body.categoryList) ? body.categoryList : undefined,
    categorySizes: body.categorySizes,
    categoryFrames: body.categoryFrames,
  });
  return NextResponse.json(payload(config));
}
