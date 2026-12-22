import { dockerClient } from '@/lib/docker/docker-client';
import { readHarborConfig } from '@/lib/config/harbor-config';

const MAX_BYTES = 1_500_000;
const HIT_TTL_MS = 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 45 * 1000;

export interface IconBytes {
  buf: Buffer;
  type: string;
}

type CacheEntry = { icon: IconBytes; expires: number } | { icon: null; expires: number };

const cache = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<IconBytes | null>>();

export function iconContentType(buf: Buffer): string {
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0x47 && buf[1] === 0x49) return 'image/gif';
  if (buf[0] === 0x52 && buf[1] === 0x49 && buf[8] === 0x57) return 'image/webp';
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) return 'image/x-icon';
  const head = buf.subarray(0, 120).toString('utf8').trimStart();
  if (head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'))) return 'image/svg+xml';
  return 'image/png';
}

function looksLikeImage(buf: Buffer): boolean {
  if (buf.length < 16 || buf.length > MAX_BYTES) return false;
  const head = buf.subarray(0, 64).toString('utf8').trimStart().toLowerCase();
  if (head.startsWith('<!doctype') || head.startsWith('<html')) return false;
  if (buf[0] === 0xff && buf[1] === 0xd8) return true;
  if (buf[0] === 0x89 && buf[1] === 0x50) return true;
  if (buf[0] === 0x47 && buf[1] === 0x49) return true;
  if (buf[0] === 0x52 && buf[1] === 0x49) return true;
  if (buf[0] === 0x00 && buf[1] === 0x00 && buf[2] === 0x01 && buf[3] === 0x00) return true;
  return head.startsWith('<svg') || (head.startsWith('<?xml') && head.includes('<svg'));
}

async function fetchBuffer(url: URL, timeoutMs: number): Promise<{ buf: Buffer; finalUrl: URL } | null> {
  try {
    const response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: 'image/*,text/html;q=0.8,*/*;q=0.5', 'User-Agent': 'Harbor-Icon/1.0' },
    });
    if (!response.ok) return null;
    const length = Number(response.headers.get('content-length') || '0');
    if (length > MAX_BYTES) return null;
    const buf = Buffer.from(await response.arrayBuffer());
    if (buf.length === 0 || buf.length > MAX_BYTES) return null;
    return { buf, finalUrl: new URL(response.url) };
  } catch {
    return null;
  }
}

async function fetchImage(url: URL, allowedHost: (host: string) => boolean): Promise<IconBytes | null> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  if (!allowedHost(url.host)) return null;
  const fetched = await fetchBuffer(url, 2500);
  if (!fetched || !allowedHost(fetched.finalUrl.host) || !looksLikeImage(fetched.buf)) return null;
  return { buf: fetched.buf, type: iconContentType(fetched.buf) };
}

function iconHrefs(html: string): string[] {
  const hrefs: string[] = [];
  const tags = html.match(/<link\b[^>]*>/gi) || [];
  for (const tag of tags) {
    if (!/\brel\s*=\s*["'][^"']*icon/i.test(tag)) continue;
    const href = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];
    if (href) hrefs.push(href);
  }
  return hrefs;
}

async function discoverWebIcon(webUrl: string): Promise<IconBytes | null> {
  let page: URL;
  try {
    page = new URL(webUrl);
  } catch {
    return null;
  }
  if (page.protocol !== 'http:' && page.protocol !== 'https:') return null;

  const sameHost = (host: string) => host === page.host;
  const fetched = await fetchBuffer(page, 2500);
  const html = fetched && sameHost(fetched.finalUrl.host) && fetched.buf.subarray(0, 32).toString('utf8').toLowerCase().includes('<')
    ? fetched.buf.toString('utf8')
    : '';

  const candidates = [
    ...iconHrefs(html),
    '/favicon.ico',
    '/favicon.png',
    '/favicon.svg',
    '/logo.svg',
    '/logo.png',
    '/icon.png',
    '/icon.svg',
    '/apple-touch-icon.png',
  ];

  const seen = new Set<string>();
  for (const href of candidates) {
    let iconUrl: URL;
    try {
      iconUrl = new URL(href, page);
    } catch {
      continue;
    }
    if (seen.has(iconUrl.href)) continue;
    seen.add(iconUrl.href);
    const icon = await fetchImage(iconUrl, sameHost);
    if (icon) return icon;
  }
  return null;
}

function githubRepo(source: string | undefined): { owner: string; repo: string } | null {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (url.hostname !== 'github.com' && url.hostname !== 'www.github.com') return null;
    const [owner, repo] = url.pathname.split('/').filter(Boolean);
    if (!owner || !repo) return null;
    return { owner, repo: repo.replace(/\.git$/i, '') };
  } catch {
    return null;
  }
}

async function discoverSourceIcon(source: string | undefined): Promise<IconBytes | null> {
  const repo = githubRepo(source);
  if (!repo) return null;
  const allowed = (host: string) => (
    host === 'github.com'
    || host === 'raw.githubusercontent.com'
    || host.endsWith('.githubusercontent.com')
  );
  const paths = [
    'desktop/build/icon.png',
    'desktop/build/icon.svg',
    'build/icon.png',
    'public/favicon.ico',
    'public/logo.svg',
    'public/icon.png',
    'frontend/public/favicon.ico',
    'favicon.ico',
    'icon.png',
    'logo.svg',
  ];
  for (const file of paths) {
    const url = new URL(`https://github.com/${repo.owner}/${repo.repo}/raw/HEAD/${file}`);
    const icon = await fetchImage(url, allowed);
    if (icon) return icon;
  }
  return null;
}

async function lookupIcon(name: string): Promise<IconBytes | null> {
  const unraidHost = readHarborConfig().unraidHost;
  const hints = await dockerClient.getIconHints(name, unraidHost);
  if (!hints) return null;
  if (hints.webUrl) {
    const webIcon = await discoverWebIcon(hints.webUrl);
    if (webIcon) return webIcon;
  }
  return discoverSourceIcon(hints.imageSource);
}

export async function discoverContainerIcon(name: string): Promise<IconBytes | null> {
  const cached = cache.get(name);
  if (cached && cached.expires > Date.now()) return cached.icon;

  const pending = inflight.get(name);
  if (pending) return pending;

  const task = lookupIcon(name).then((icon) => {
    cache.set(name, { icon, expires: Date.now() + (icon ? HIT_TTL_MS : MISS_TTL_MS) });
    return icon;
  }).finally(() => {
    inflight.delete(name);
  });
  inflight.set(name, task);
  return task;
}
