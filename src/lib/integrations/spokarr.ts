import fs from 'fs';
import { dockerClient } from '@/lib/docker/docker-client';

export interface SpokarrBook {
  asin: string;
  title: string;
  authors: string;
  narrators: string;
  year?: string;
  cover?: string;
  status?: string;
}

export interface SpokarrRow {
  id: string;
  title: string;
  items: SpokarrBook[];
}

export interface SpokarrRequestItem {
  id: string;
  asin: string;
  title: string;
  authors: string;
  cover?: string;
  status: string;
}

const ROW_TITLES: Record<string, string> = {
  popular: 'Popular',
  new: 'New releases',
};

function sessionToken(): string {
  const file = process.env.SPOKARR_SESSION || '/config/spokarr.session';
  if (!fs.existsSync(file)) throw new Error('Spokarr is not signed in from Harbor');
  const token = fs.readFileSync(file, 'utf8').trim();
  if (!token) throw new Error('Spokarr is not signed in from Harbor');
  return token;
}

async function spokarrOrigin(unraidHost: string): Promise<string> {
  const configured = process.env.SPOKARR_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  const containers = await dockerClient.listContainers(unraidHost);
  const container = containers.find((item) => /spokarr/i.test(`${item.name} ${item.image}`) && item.state === 'running');
  if (!container?.webUrl) throw new Error('Spokarr is not running');
  return new URL(container.webUrl).origin;
}

async function spokarrFetch<T>(unraidHost: string, path: string, init?: RequestInit): Promise<T> {
  const origin = await spokarrOrigin(unraidHost);
  const response = await fetch(`${origin}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      Cookie: `spokarr_session=${sessionToken()}`,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(12000),
  });
  const text = await response.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  if (response.status === 401) throw new Error('Spokarr sign-in expired');
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'error' in data && typeof data.error === 'string'
      ? data.error
      : `Spokarr returned ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

interface RawBook {
  asin?: string;
  title?: string;
  authors?: string[];
  narrators?: string[];
  release?: string;
  coverSmall?: string;
  cover?: string;
  status?: { state?: string } | string;
}

function mapBook(book: RawBook): SpokarrBook | null {
  if (!book.asin || !book.title) return null;
  const state = typeof book.status === 'string' ? book.status : book.status?.state;
  return {
    asin: book.asin,
    title: book.title,
    authors: (book.authors || []).slice(0, 2).join(', '),
    narrators: (book.narrators || []).slice(0, 2).join(', '),
    year: (book.release || '').slice(0, 4) || undefined,
    cover: book.coverSmall || book.cover || undefined,
    status: state,
  };
}

export async function discoverSpokarr(unraidHost: string): Promise<SpokarrRow[]> {
  const rows = await spokarrFetch<Array<{ id?: string; title?: string | null; items?: RawBook[] }>>(unraidHost, '/api/discover');
  return rows.map((row, index) => ({
    id: row.id || `row-${index}`,
    title: row.title || ROW_TITLES[row.id || ''] || 'Discover',
    items: (row.items || []).map(mapBook).filter((item): item is SpokarrBook => Boolean(item)).slice(0, 16),
  })).filter((row) => row.items.length > 0);
}

export async function searchSpokarr(unraidHost: string, query: string): Promise<SpokarrBook[]> {
  const rows = await spokarrFetch<RawBook[]>(unraidHost, `/api/search?q=${encodeURIComponent(query)}&limit=20`);
  return (rows || []).map(mapBook).filter((item): item is SpokarrBook => Boolean(item)).slice(0, 18);
}

export async function listSpokarrRequests(unraidHost: string): Promise<SpokarrRequestItem[]> {
  const rows = await spokarrFetch<Array<{
    id: string;
    asin?: string;
    status: string;
    book?: RawBook;
  }>>(unraidHost, '/api/requests');
  return rows.slice(0, 8).map((row) => ({
    id: row.id,
    asin: row.asin || row.book?.asin || '',
    title: row.book?.title || 'Audiobook',
    authors: (row.book?.authors || []).slice(0, 2).join(', '),
    cover: row.book?.coverSmall || row.book?.cover,
    status: row.status,
  }));
}

export async function createSpokarrRequest(unraidHost: string, asin: string): Promise<void> {
  await spokarrFetch(unraidHost, '/api/requests', {
    method: 'POST',
    body: JSON.stringify({ asin }),
  });
}
