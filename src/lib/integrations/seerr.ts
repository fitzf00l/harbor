import { resolveService, serviceFetch } from './services';

export interface SeerrSearchResult {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  year?: string;
  overview?: string;
  poster?: string;
  status?: number;
}

export interface SeerrRequestItem {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  status: number;
  mediaStatus?: number;
  createdAt?: string;
  poster?: string;
}

const MEDIA_STATUS: Record<number, string> = {
  2: 'Pending',
  3: 'Processing',
  4: 'Partial',
  5: 'Available',
};

const REQUEST_STATUS: Record<number, string> = {
  1: 'Pending',
  2: 'Approved',
  3: 'Declined',
  4: 'Failed',
  5: 'Completed',
};

export function mediaStatusLabel(status?: number): string | undefined {
  return status ? MEDIA_STATUS[status] : undefined;
}

export function requestStatusLabel(status: number): string {
  return REQUEST_STATUS[status] || 'Requested';
}

function posterUrl(path?: string | null): string | undefined {
  return path ? `https://image.tmdb.org/t/p/w185${path}` : undefined;
}

async function seerrService(unraidHost: string) {
  const service = await resolveService('seerr', unraidHost);
  if ('error' in service) throw new Error(service.error);
  return service;
}

interface SeerrDiscoverRow {
  id: string;
  title: string;
  items: SeerrSearchResult[];
}

function mapSearchItem(item: {
  id: number;
  mediaType?: string;
  title?: string;
  name?: string;
  releaseDate?: string;
  firstAirDate?: string;
  overview?: string;
  posterPath?: string;
  mediaInfo?: { status?: number };
}): SeerrSearchResult | null {
  if (item.mediaType !== 'movie' && item.mediaType !== 'tv') return null;
  return {
    id: item.id,
    mediaType: item.mediaType,
    title: item.title || item.name || 'Untitled',
    year: (item.releaseDate || item.firstAirDate || '').slice(0, 4) || undefined,
    overview: item.overview,
    poster: posterUrl(item.posterPath),
    status: item.mediaInfo?.status,
  };
}

export async function discoverSeerr(unraidHost: string): Promise<SeerrDiscoverRow[]> {
  const service = await seerrService(unraidHost);
  const rows: Array<{ id: string; title: string; path: string }> = [
    { id: 'trending', title: 'Trending', path: '/api/v1/discover/trending?page=1' },
    { id: 'movies', title: 'Popular Movies', path: '/api/v1/discover/movies?page=1' },
    { id: 'upcoming', title: 'Upcoming Movies', path: '/api/v1/discover/movies/upcoming?page=1' },
    { id: 'tv', title: 'Popular Series', path: '/api/v1/discover/tv?page=1' },
  ];

  return Promise.all(rows.map(async (row) => {
    const data = await serviceFetch<{ results?: Array<Parameters<typeof mapSearchItem>[0]> }>(service, row.path);
    return {
      id: row.id,
      title: row.title,
      items: (data.results || []).map(mapSearchItem).filter((item): item is SeerrSearchResult => Boolean(item)).slice(0, 16),
    };
  }));
}

export async function searchSeerr(unraidHost: string, query: string): Promise<SeerrSearchResult[]> {
  const service = await seerrService(unraidHost);
  const data = await serviceFetch<{
    results?: Array<{
      id: number;
      mediaType?: string;
      title?: string;
      name?: string;
      releaseDate?: string;
      firstAirDate?: string;
      overview?: string;
      posterPath?: string;
      mediaInfo?: { status?: number };
    }>;
  }>(service, `/api/v1/search?query=${encodeURIComponent(query)}&page=1`);

  return (data.results || [])
    .map(mapSearchItem)
    .filter((item): item is SeerrSearchResult => Boolean(item))
    .slice(0, 18);
}

async function titleForMedia(
  service: Awaited<ReturnType<typeof seerrService>>,
  mediaType: 'movie' | 'tv',
  tmdbId: number,
): Promise<{ title: string; poster?: string }> {
  try {
    const data = await serviceFetch<{ title?: string; name?: string; posterPath?: string }>(
      service,
      `/api/v1/${mediaType}/${tmdbId}`,
    );
    return { title: data.title || data.name || `${mediaType} ${tmdbId}`, poster: posterUrl(data.posterPath) };
  } catch {
    return { title: `${mediaType} ${tmdbId}` };
  }
}

export async function listSeerrRequests(unraidHost: string): Promise<SeerrRequestItem[]> {
  const service = await seerrService(unraidHost);
  const data = await serviceFetch<{
    results?: Array<{
      id: number;
      status: number;
      type?: string;
      createdAt?: string;
      media?: { tmdbId?: number; mediaType?: string; status?: number };
    }>;
  }>(service, '/api/v1/request?take=8&skip=0&sort=added&filter=all');

  const rows = data.results || [];
  return Promise.all(rows.map(async (row) => {
    const mediaType = row.media?.mediaType === 'tv' || row.type === 'tv' ? 'tv' : 'movie';
    const tmdbId = row.media?.tmdbId || 0;
    const details = tmdbId ? await titleForMedia(service, mediaType, tmdbId) : { title: 'Request' };
    return {
      id: row.id,
      mediaType,
      title: details.title,
      status: row.status,
      mediaStatus: row.media?.status,
      createdAt: row.createdAt,
      poster: details.poster,
    };
  }));
}

export async function createSeerrRequest(
  unraidHost: string,
  mediaType: 'movie' | 'tv',
  mediaId: number,
): Promise<void> {
  const service = await seerrService(unraidHost);
  await serviceFetch(service, '/api/v1/request', {
    method: 'POST',
    body: JSON.stringify({
      mediaType,
      mediaId,
      ...(mediaType === 'tv' ? { seasons: 'all' } : {}),
    }),
  });
}
