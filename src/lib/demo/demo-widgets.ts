export interface DemoCalendarEvent {
  id: string;
  source: 'sonarr' | 'radarr' | 'chaptarr';
  date: string;
  title: string;
  subtitle: string;
  available: boolean;
}

export interface DemoSeerrItem {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  year?: string;
  poster?: string;
  status?: number;
}

export interface DemoSpokarrBook {
  asin: string;
  title: string;
  authors: string;
  narrators: string;
  year?: string;
  cover?: string;
  status?: string;
}

function dayStamp(offset: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function poster(path: string): string {
  return `https://image.tmdb.org/t/p/w185${path}`;
}

function cover(isbn: string): string {
  return `https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg`;
}

const CALENDAR: Array<Omit<DemoCalendarEvent, 'date'> & { offset: number }> = [
  { id: 'demo-cal-1', source: 'sonarr', offset: 1, title: 'The Expanse', subtitle: 'S06E04 · Why We Fight', available: false },
  { id: 'demo-cal-2', source: 'radarr', offset: 1, title: 'Dune: Part Three', subtitle: '2026 · Cinema', available: false },
  { id: 'demo-cal-3', source: 'chaptarr', offset: 2, title: 'Project Hail Mary', subtitle: 'Andy Weir · Audiobook', available: true },
  { id: 'demo-cal-4', source: 'sonarr', offset: 3, title: 'Severance', subtitle: 'S03E01 · TBA', available: false },
  { id: 'demo-cal-5', source: 'radarr', offset: 4, title: 'The Odyssey', subtitle: '2026 · Digital', available: false },
  { id: 'demo-cal-6', source: 'chaptarr', offset: 5, title: 'The Hobbit', subtitle: 'J.R.R. Tolkien · Ebook', available: true },
  { id: 'demo-cal-7', source: 'sonarr', offset: 6, title: 'Andor', subtitle: 'S02E08 · Who Are You?', available: false },
  { id: 'demo-cal-8', source: 'radarr', offset: 8, title: 'Spider-Man: Brand New Day', subtitle: '2026 · Cinema', available: false },
  { id: 'demo-cal-9', source: 'chaptarr', offset: 9, title: 'Neuromancer', subtitle: 'William Gibson · Audiobook', available: false },
  { id: 'demo-cal-10', source: 'sonarr', offset: 11, title: 'Slow Horses', subtitle: 'S05E02 · Strange Games', available: false },
];

export function getDemoCalendar(days = 14, start?: string, end?: string) {
  const events = CALENDAR.map(({ offset, ...event }) => ({ ...event, date: dayStamp(offset) })).filter((event) => {
    if (start && event.date < start) return false;
    if (end && event.date > end) return false;
    if (!start && !end) {
      const last = dayStamp(days);
      return event.date <= last;
    }
    return true;
  });
  const count = (source: DemoCalendarEvent['source']) => events.filter((event) => event.source === source).length;
  return {
    events,
    sources: {
      sonarr: { ok: true, count: count('sonarr') },
      radarr: { ok: true, count: count('radarr') },
      chaptarr: { ok: true, count: count('chaptarr') },
    },
  };
}

const SEERR_CATALOG: DemoSeerrItem[] = [
  { id: 693134, mediaType: 'movie', title: 'Dune: Part Two', year: '2024', poster: poster('/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg'), status: 5 },
  { id: 157336, mediaType: 'movie', title: 'Interstellar', year: '2014', poster: poster('/gEU2QniE6E77NI6lCU6MxlNBvIx.jpg'), status: 5 },
  { id: 872585, mediaType: 'movie', title: 'Oppenheimer', year: '2023', poster: poster('/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg') },
  { id: 533535, mediaType: 'movie', title: 'Deadpool & Wolverine', year: '2024', poster: poster('/8cdWjvZQUExUUTzyp4t6EDMubfO.jpg') },
  { id: 823464, mediaType: 'movie', title: 'Godzilla x Kong: The New Empire', year: '2024', poster: poster('/z1p34vh7dEOnLDmyCrlUVLuoDzd.jpg') },
  { id: 438631, mediaType: 'movie', title: 'Dune', year: '2021', poster: poster('/d5NXSklXo0qyIYkgV94XAgMIckC.jpg'), status: 5 },
  { id: 95396, mediaType: 'tv', title: 'Severance', year: '2022', poster: poster('/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg'), status: 3 },
  { id: 83867, mediaType: 'tv', title: 'Andor', year: '2022', poster: poster('/59SVNwLfoMnZPPB6ukW6dlPxAdI.jpg') },
  { id: 94997, mediaType: 'tv', title: 'House of the Dragon', year: '2022', poster: poster('/7QMsOTMUswlwxJP0rTTZfmz2tX2.jpg') },
  { id: 1396, mediaType: 'tv', title: 'Breaking Bad', year: '2008', poster: poster('/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg'), status: 5 },
  { id: 66732, mediaType: 'tv', title: 'Stranger Things', year: '2016', poster: poster('/uOOtwVbSr4QDjAGIifLDwpb2Pdl.jpg') },
  { id: 100088, mediaType: 'tv', title: 'The Last of Us', year: '2023', poster: poster('/uKvVjHNqB5VmOrdxqAt2F7J78ED.jpg') },
];

export function getDemoSeerrDiscover() {
  return [
    { id: 'trending', title: 'Trending', items: SEERR_CATALOG.slice(0, 6) },
    { id: 'movies', title: 'Popular Movies', items: SEERR_CATALOG.filter((item) => item.mediaType === 'movie') },
    { id: 'upcoming', title: 'Upcoming Movies', items: SEERR_CATALOG.filter((item) => item.mediaType === 'movie').slice(0, 4) },
    { id: 'tv', title: 'Popular Series', items: SEERR_CATALOG.filter((item) => item.mediaType === 'tv') },
  ];
}

export function searchDemoSeerr(query: string): DemoSeerrItem[] {
  const needle = query.trim().toLowerCase();
  return SEERR_CATALOG.filter((item) => item.title.toLowerCase().includes(needle));
}

export function getDemoSeerrRequests() {
  return [
    { id: 1, mediaType: 'tv' as const, title: 'Severance', status: 3, mediaStatus: 3, poster: poster('/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg') },
    { id: 2, mediaType: 'movie' as const, title: 'Dune: Part Two', status: 5, mediaStatus: 5, poster: poster('/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg') },
    { id: 3, mediaType: 'movie' as const, title: 'Oppenheimer', status: 2, mediaStatus: 2, poster: poster('/8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg') },
  ];
}

const SPOKARR_CATALOG: DemoSpokarrBook[] = [
  { asin: 'B08G9PRS1K', title: 'Project Hail Mary', authors: 'Andy Weir', narrators: 'Ray Porter', year: '2021', cover: cover('9780593135204'), status: 'available' },
  { asin: 'B017V4IM1G', title: 'The Martian', authors: 'Andy Weir', narrators: 'R. C. Bray', year: '2014', cover: cover('9780553418026') },
  { asin: 'B0036I54I6', title: 'The Hobbit', authors: 'J.R.R. Tolkien', narrators: 'Rob Inglis', year: '1937', cover: cover('9780547928227'), status: 'available' },
  { asin: 'B002V1OF70', title: 'Neuromancer', authors: 'William Gibson', narrators: 'Robertson Dean', year: '1984', cover: cover('9780441569595') },
  { asin: 'B08GB58KD5', title: 'Dune', authors: 'Frank Herbert', narrators: 'Scott Brick', year: '1965', cover: cover('9780441172719') },
  { asin: 'B09YFWNLLR', title: 'Leviathan Wakes', authors: 'James S. A. Corey', narrators: 'Jefferson Mays', year: '2011', cover: cover('9780316129084') },
  { asin: 'B003ZWFO7E', title: 'The Name of the Wind', authors: 'Patrick Rothfuss', narrators: 'Nick Podehl', year: '2007', cover: cover('9780756404741') },
  { asin: 'B00I8288T6', title: 'Ready Player One', authors: 'Ernest Cline', narrators: 'Wil Wheaton', year: '2011', cover: cover('9780307887443') },
];

export function getDemoSpokarrDiscover() {
  return [
    { id: 'popular', title: 'Popular', items: SPOKARR_CATALOG.slice(0, 6) },
    { id: 'new', title: 'New releases', items: SPOKARR_CATALOG.slice(2, 8) },
  ];
}

export function searchDemoSpokarr(query: string): DemoSpokarrBook[] {
  const needle = query.trim().toLowerCase();
  return SPOKARR_CATALOG.filter((book) => `${book.title} ${book.authors}`.toLowerCase().includes(needle));
}

export function getDemoSpokarrRequests() {
  return [
    { id: 'req-1', asin: 'B08G9PRS1K', title: 'Project Hail Mary', authors: 'Andy Weir', cover: cover('9780593135204'), status: 'available' },
    { id: 'req-2', asin: 'B017V4IM1G', title: 'The Martian', authors: 'Andy Weir', cover: cover('9780553418026'), status: 'downloading' },
    { id: 'req-3', asin: 'B002V1OF70', title: 'Neuromancer', authors: 'William Gibson', cover: cover('9780441569595'), status: 'pending' },
  ];
}

export function getDemoLogs(name: string): string {
  const timestamp = new Date().toISOString();
  return `[${timestamp}] [INFO] ${name} demo container is running.
[${timestamp}] [INFO] Listening on 0.0.0.0 and ready for incoming connections.
[${timestamp}] [INFO] Healthcheck probe status: OK (200 in 12ms)
[${timestamp}] [INFO] This GitHub demo uses sample containers, not a live Unraid server.`;
}
