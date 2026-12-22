import { posterFromImages, resolveService, serviceFetch } from './services';

export interface CalendarEvent {
  id: string;
  source: 'sonarr' | 'radarr' | 'chaptarr';
  date: string;
  title: string;
  subtitle: string;
  available: boolean;
  poster?: string;
  url?: string;
}

export interface CalendarSourceStatus {
  ok: boolean;
  error?: string;
  count: number;
}

interface ArrImage {
  coverType?: string;
  remoteUrl?: string;
}

function dayStamp(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const stamp = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(stamp) ? stamp : undefined;
}

function localDay(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function inRange(stamp: string | undefined, start: string, end: string): stamp is string {
  return Boolean(stamp && stamp >= start && stamp <= end);
}

function pickMovieDate(movie: {
  digitalRelease?: string;
  physicalRelease?: string;
  inCinemas?: string;
  releaseDate?: string;
}, start: string, end: string): string | undefined {
  const candidates = [movie.digitalRelease, movie.physicalRelease, movie.inCinemas, movie.releaseDate]
    .map(dayStamp)
    .filter((stamp): stamp is string => Boolean(stamp));
  return candidates.find((stamp) => inRange(stamp, start, end)) || candidates[0];
}

async function loadSonarr(unraidHost: string, start: string, end: string): Promise<CalendarEvent[]> {
  const service = await resolveService('sonarr', unraidHost);
  if ('error' in service) throw new Error(service.error);
  const rows = await serviceFetch<Array<{
    id: number;
    title?: string;
    airDate?: string;
    seasonNumber?: number;
    episodeNumber?: number;
    hasFile?: boolean;
    series?: { title?: string; titleSlug?: string; images?: ArrImage[] };
  }>>(service, `/api/v3/calendar?start=${start}&end=${end}&includeSeries=true&unmonitored=false`);

  return rows.flatMap((row) => {
    const date = dayStamp(row.airDate);
    if (!inRange(date, start, end)) return [];
    const season = String(row.seasonNumber ?? 0).padStart(2, '0');
    const episode = String(row.episodeNumber ?? 0).padStart(2, '0');
    return [{
      id: `sonarr-${row.id}`,
      source: 'sonarr' as const,
      date,
      title: row.series?.title || row.title || 'Episode',
      subtitle: `S${season}E${episode}${row.title ? ` · ${row.title}` : ''}`,
      available: Boolean(row.hasFile),
      poster: posterFromImages(row.series?.images),
      url: row.series?.titleSlug ? `${service.baseUrl}/series/${encodeURIComponent(row.series.titleSlug)}` : service.baseUrl,
    }];
  });
}

async function loadRadarr(unraidHost: string, start: string, end: string): Promise<CalendarEvent[]> {
  const service = await resolveService('radarr', unraidHost);
  if ('error' in service) throw new Error(service.error);
  const rows = await serviceFetch<Array<{
    id: number;
    title?: string;
    year?: number;
    hasFile?: boolean;
    digitalRelease?: string;
    physicalRelease?: string;
    inCinemas?: string;
    releaseDate?: string;
    titleSlug?: string;
    images?: ArrImage[];
  }>>(service, `/api/v3/calendar?start=${start}&end=${end}&unmonitored=false`);

  return rows.flatMap((row) => {
    const date = pickMovieDate(row, start, end);
    if (!inRange(date, start, end)) return [];
    const release = row.digitalRelease && dayStamp(row.digitalRelease) === date
      ? 'Digital'
      : row.physicalRelease && dayStamp(row.physicalRelease) === date
        ? 'Physical'
        : row.inCinemas && dayStamp(row.inCinemas) === date
          ? 'Cinema'
          : 'Release';
    return [{
      id: `radarr-${row.id}`,
      source: 'radarr' as const,
      date,
      title: row.title || 'Movie',
      subtitle: [row.year, release].filter(Boolean).join(' · '),
      available: Boolean(row.hasFile),
      poster: posterFromImages(row.images),
      url: row.titleSlug ? `${service.baseUrl}/movie/${encodeURIComponent(row.titleSlug)}` : service.baseUrl,
    }];
  });
}

async function loadChaptarr(unraidHost: string, start: string, end: string): Promise<CalendarEvent[]> {
  const service = await resolveService('chaptarr', unraidHost);
  if ('error' in service) throw new Error(service.error);
  const rows = await serviceFetch<Array<{
    id?: number;
    foreignBookId?: string;
    title?: string;
    titleSlug?: string;
    releaseDate?: string;
    mediaType?: string;
    hasFiles?: boolean;
    author?: { authorName?: string };
    authorTitle?: string;
    images?: ArrImage[];
  }>>(service, `/api/v1/calendar?start=${start}&end=${end}&unmonitored=false&includeAuthor=true`);

  const seen = new Set<string>();
  return rows.flatMap((row, index) => {
    const date = dayStamp(row.releaseDate);
    if (!inRange(date, start, end)) return [];
    const title = row.title || 'Book';
    const author = row.author?.authorName || row.authorTitle || 'Book';
    const kind = row.mediaType === 'ebook' ? 'Ebook' : row.mediaType === 'audiobook' ? 'Audiobook' : 'Book';
    const dedupe = `${date}|${title}|${author}|${kind}`;
    if (seen.has(dedupe)) return [];
    seen.add(dedupe);
    return [{
      id: `chaptarr-${row.id ?? row.foreignBookId ?? index}`,
      source: 'chaptarr' as const,
      date,
      title,
      subtitle: `${author} · ${kind}`,
      available: Boolean(row.hasFiles),
      poster: posterFromImages(row.images),
      url: row.titleSlug ? `${service.baseUrl}/book/${encodeURIComponent(row.titleSlug)}` : service.baseUrl,
    }];
  });
}

export async function loadCalendar(unraidHost: string, days: number, rangeStart?: string, rangeEnd?: string): Promise<{
  start: string;
  end: string;
  events: CalendarEvent[];
  sources: Record<'sonarr' | 'radarr' | 'chaptarr', CalendarSourceStatus>;
}> {
  const startDate = new Date();
  const endDate = new Date(Date.now() + days * 86400000);
  const start = rangeStart && /^\d{4}-\d{2}-\d{2}$/.test(rangeStart) ? rangeStart : localDay(startDate);
  const end = rangeEnd && /^\d{4}-\d{2}-\d{2}$/.test(rangeEnd) ? rangeEnd : localDay(endDate);

  const loaders = {
    sonarr: loadSonarr,
    radarr: loadRadarr,
    chaptarr: loadChaptarr,
  } as const;

  const sources = {} as Record<'sonarr' | 'radarr' | 'chaptarr', CalendarSourceStatus>;
  const events: CalendarEvent[] = [];

  await Promise.all((Object.keys(loaders) as Array<keyof typeof loaders>).map(async (source) => {
    try {
      const rows = await loaders[source](unraidHost, start, end);
      sources[source] = { ok: true, count: rows.length };
      events.push(...rows);
    } catch (error) {
      sources[source] = {
        ok: false,
        count: 0,
        error: error instanceof Error ? error.message : 'Unavailable',
      };
    }
  }));

  events.sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  return { start, end, events, sources };
}
