'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { getDemoSpokarrDiscover, getDemoSpokarrRequests, searchDemoSpokarr } from '@/lib/demo/demo-widgets';
import { readWidgetCache, writeWidgetCache } from '@/lib/cache/harbor-cache';

interface Book {
  asin: string;
  title: string;
  authors: string;
  narrators: string;
  year?: string;
  cover?: string;
  status?: string;
}

interface DiscoverRow {
  id: string;
  title: string;
  items: Book[];
}

interface RequestItem {
  id: string;
  asin: string;
  title: string;
  authors: string;
  cover?: string;
  status: string;
}

const STATUS_LABEL: Record<string, string> = {
  pending: 'Pending',
  searching: 'Searching',
  downloading: 'Downloading',
  processing: 'Processing',
  available: 'Available',
  not_found: 'Not found',
  failed: 'Failed',
  declined: 'Declined',
};

function blockedStatus(status?: string): boolean {
  return Boolean(status && status !== 'declined' && status !== 'failed');
}

function Cover({
  book,
  busy,
  onRequest,
}: {
  book: Book;
  busy: boolean;
  onRequest?: () => void;
}) {
  const status = book.status ? STATUS_LABEL[book.status] || book.status : undefined;
  return (
    <article className="w-[5.5rem] shrink-0">
      <button
        type="button"
        disabled={!onRequest || busy}
        onClick={onRequest}
        className="group relative block h-[8.25rem] w-full overflow-hidden rounded-md bg-stone-800 text-left disabled:cursor-default"
        title={onRequest ? `Request ${book.title}` : book.title}
      >
        {book.cover ? <img src={book.cover} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-stone-800" />}
        {status && (
          <span className="absolute left-1 top-1 rounded bg-black/75 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
            {status}
          </span>
        )}
        {onRequest && (
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent px-1 pb-1 pt-5 text-[10px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">
            {busy ? 'Requesting…' : 'Request'}
          </span>
        )}
      </button>
      <div className="mt-1 truncate text-[11px] font-medium text-stone-100">{book.title}</div>
      <div className="truncate text-[10px] text-stone-400">{book.authors || book.narrators || book.year || 'Audiobook'}</div>
    </article>
  );
}

export function SpokarrWidget({
  unraidHost,
  spokarrUrl,
  embedded = false,
  fill = false,
  onRequestCount,
}: {
  unraidHost: string;
  spokarrUrl?: string;
  embedded?: boolean;
  fill?: boolean;
  onRequestCount?: (count: number) => void;
}) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<DiscoverRow[]>([]);
  const [results, setResults] = useState<Book[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyAsin, setBusyAsin] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);
  const requestsRef = useRef(requests);
  const rowsRef = useRef(rows);
  const [countReady, setCountReady] = useState(false);
  requestsRef.current = requests;
  rowsRef.current = rows;

  useEffect(() => {
    if (!countReady) return;
    onRequestCount?.(requests.length);
  }, [countReady, requests.length, onRequestCount]);

  useLayoutEffect(() => {
    if (isPublicDemo()) {
      setCountReady(true);
      return;
    }
    const cached = readWidgetCache<RequestItem, DiscoverRow>('spokarr');
    if (cached) {
      setRequests(cached.requests);
      setRows(cached.rows);
    }
    setCountReady(true);
  }, []);

  const loadRequests = () => {
    if (isPublicDemo()) {
      setRequests(getDemoSpokarrRequests());
      return;
    }
    fetch(`/api/spokarr/requests?unraidHost=${encodeURIComponent(unraidHost)}`)
      .then(async (response) => {
        const body = (await response.json()) as { requests?: RequestItem[]; error?: string };
        if (!response.ok) throw new Error(body.error || 'Spokarr is unavailable');
        const requests = body.requests || [];
        setRequests(requests);
        writeWidgetCache('spokarr', {
          requests,
          rows: rowsRef.current.length > 0 ? rowsRef.current : readWidgetCache<RequestItem, DiscoverRow>('spokarr')?.rows || [],
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Spokarr is unavailable');
      });
  };

  useEffect(() => {
    loadRequests();
    if (isPublicDemo()) {
      setRows(getDemoSpokarrDiscover());
      setError(null);
      return;
    }
    fetch(`/api/spokarr/discover?unraidHost=${encodeURIComponent(unraidHost)}`)
      .then(async (response) => {
        const body = (await response.json()) as { rows?: DiscoverRow[]; error?: string };
        if (!response.ok) throw new Error(body.error || 'Spokarr is unavailable');
        const rows = body.rows || [];
        setRows(rows);
        writeWidgetCache('spokarr', {
          requests: requestsRef.current.length > 0 ? requestsRef.current : readWidgetCache<RequestItem, DiscoverRow>('spokarr')?.requests || [],
          rows,
        });
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Spokarr is unavailable');
      });
  }, [unraidHost]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    const handle = window.setTimeout(() => {
      setSearching(true);
      if (isPublicDemo()) {
        setResults(searchDemoSpokarr(trimmed));
        setError(null);
        setSearching(false);
        return;
      }
      fetch(`/api/spokarr/search?unraidHost=${encodeURIComponent(unraidHost)}&q=${encodeURIComponent(trimmed)}`)
        .then(async (response) => {
          const body = (await response.json()) as { results?: Book[]; error?: string };
          if (!response.ok) throw new Error(body.error || 'Search failed');
          setResults(body.results || []);
          setError(null);
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Search failed');
        })
        .finally(() => setSearching(false));
    }, 300);
    return () => window.clearTimeout(handle);
  }, [query, unraidHost]);

  const requestBook = async (book: Book) => {
    setBusyAsin(book.asin);
    if (isPublicDemo()) {
      const mark = (entry: Book) => (entry.asin === book.asin ? { ...entry, status: 'pending' } : entry);
      setResults((current) => current.map(mark));
      setRows((current) => current.map((row) => ({ ...row, items: row.items.map(mark) })));
      setRequests((current) => [{ id: `demo-${book.asin}`, asin: book.asin, title: book.title, authors: book.authors, cover: book.cover, status: 'pending' }, ...current]);
      setBusyAsin(null);
      return;
    }
    try {
      const response = await fetch('/api/spokarr/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ asin: book.asin, unraidHost }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Request failed');
      const mark = (entry: Book) => (entry.asin === book.asin ? { ...entry, status: 'pending' } : entry);
      setResults((current) => current.map(mark));
      setRows((current) => current.map((row) => ({ ...row, items: row.items.map(mark) })));
      loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusyAsin(null);
    }
  };

  const searchingNow = query.trim().length >= 2;

  return (
    <section className={embedded ? (fill ? 'flex h-full min-h-0 flex-col' : '') : 'overflow-hidden rounded-2xl border border-amber-400/20 bg-[#16120d] shadow-xl shadow-black/20'}>
      {!embedded && (
        <div className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-amber-500 text-xs font-black text-stone-950">S</span>
            <div>
              <h2 className="text-sm font-semibold text-white">Spokarr</h2>
              <p className="text-[10px] text-stone-400">Discover audiobooks</p>
            </div>
          </div>
          {spokarrUrl && (
            <a href={spokarrUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-medium text-amber-300 hover:text-amber-200">
              Open
            </a>
          )}
        </div>
      )}

      <div className={embedded ? 'mb-3 flex items-center gap-3' : 'px-4 py-3'}>
        <label className="relative block min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search audiobooks, authors, narrators"
            className="w-full rounded-full border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-sm text-white placeholder:text-stone-500 focus:border-amber-400/70 focus:outline-none"
          />
        </label>
        {embedded && spokarrUrl && (
          <a href={spokarrUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-medium text-amber-300 hover:text-amber-200">
            Open
          </a>
        )}
      </div>

      {error && <p className={`pb-2 text-xs text-amber-300 ${embedded ? '' : 'px-4'}`}>{error}</p>}

      <div className={`${fill ? 'min-h-0 flex-1 overflow-y-auto' : 'max-h-[34rem] overflow-y-auto'} space-y-4 ${embedded ? '' : 'px-4 pb-4'}`}>
        {searchingNow ? (
          <div>
            <div className="mb-2 text-xs font-semibold text-stone-200">{searching ? 'Searching…' : `Results for “${query.trim()}”`}</div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {results.map((book) => (
                <Cover
                  key={book.asin}
                  book={book}
                  busy={busyAsin === book.asin}
                  onRequest={blockedStatus(book.status) ? undefined : () => requestBook(book)}
                />
              ))}
              {!searching && results.length === 0 && <p className="text-xs text-stone-400">No matches.</p>}
            </div>
          </div>
        ) : (
          rows.map((row) => (
            <div key={row.id}>
              <h3 className="mb-2 text-xs font-semibold text-stone-100">{row.title}</h3>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {row.items.map((book) => (
                  <Cover
                    key={`${row.id}-${book.asin}`}
                    book={book}
                    busy={busyAsin === book.asin}
                    onRequest={blockedStatus(book.status) ? undefined : () => requestBook(book)}
                  />
                ))}
              </div>
            </div>
          ))
        )}

        {requests.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold text-stone-100">Recent requests</h3>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {requests.map((item) => (
                <Cover
                  key={item.id}
                  book={{
                    asin: item.asin,
                    title: item.title,
                    authors: item.authors,
                    narrators: '',
                    cover: item.cover,
                    status: item.status,
                  }}
                  busy={false}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
