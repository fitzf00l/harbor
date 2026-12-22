'use client';

import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { getDemoSeerrDiscover, getDemoSeerrRequests, searchDemoSeerr } from '@/lib/demo/demo-widgets';
import { readWidgetCache, writeWidgetCache } from '@/lib/cache/harbor-cache';

interface SearchResult {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  year?: string;
  poster?: string;
  status?: number;
}

interface DiscoverRow {
  id: string;
  title: string;
  items: SearchResult[];
}

interface RequestItem {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  status: number;
  mediaStatus?: number;
  poster?: string;
}

const STATUS_LABEL: Record<number, string> = {
  2: 'Pending',
  3: 'Processing',
  4: 'Partial',
  5: 'Available',
};

function blockedStatus(status?: number): boolean {
  return status === 2 || status === 3 || status === 4 || status === 5;
}

function PosterCard({
  title,
  meta,
  poster,
  status,
  busy,
  onRequest,
}: {
  title: string;
  meta: string;
  poster?: string;
  status?: string;
  busy: boolean;
  onRequest?: () => void;
}) {
  return (
    <article className="w-[5.5rem] shrink-0">
      <button
        type="button"
        disabled={!onRequest || busy}
        onClick={onRequest}
        className="group relative block h-[8.25rem] w-full overflow-hidden rounded-md bg-slate-800 text-left disabled:cursor-default"
        title={onRequest ? `Request ${title}` : title}
      >
        {poster ? <img src={poster} alt="" className="h-full w-full object-cover" /> : <div className="h-full w-full bg-slate-800" />}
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
      <div className="mt-1 truncate text-[11px] font-medium text-slate-100">{title}</div>
      <div className="truncate text-[10px] text-slate-400">{meta}</div>
    </article>
  );
}

export function SeerrWidget({
  unraidHost,
  seerrUrl,
  embedded = false,
  fill = false,
  onRequestCount,
}: {
  unraidHost: string;
  seerrUrl?: string;
  embedded?: boolean;
  fill?: boolean;
  onRequestCount?: (count: number) => void;
}) {
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<DiscoverRow[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [requests, setRequests] = useState<RequestItem[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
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
    const cached = readWidgetCache<RequestItem, DiscoverRow>('seerr');
    if (cached) {
      setRequests(cached.requests);
      setRows(cached.rows);
    }
    setCountReady(true);
  }, []);

  const loadRequests = () => {
    if (isPublicDemo()) {
      setRequests(getDemoSeerrRequests());
      return;
    }
    fetch(`/api/seerr/requests?unraidHost=${encodeURIComponent(unraidHost)}`)
      .then(async (response) => {
        const body = (await response.json()) as { requests?: RequestItem[]; error?: string };
        if (!response.ok) throw new Error(body.error || 'Seerr is unavailable');
        const requests = body.requests || [];
        setRequests(requests);
        writeWidgetCache('seerr', {
          requests,
          rows: rowsRef.current.length > 0 ? rowsRef.current : readWidgetCache<RequestItem, DiscoverRow>('seerr')?.rows || [],
        });
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Seerr is unavailable');
      });
  };

  useEffect(() => {
    loadRequests();
    if (isPublicDemo()) {
      setRows(getDemoSeerrDiscover());
      setError(null);
      return;
    }
    fetch(`/api/seerr/discover?unraidHost=${encodeURIComponent(unraidHost)}`)
      .then(async (response) => {
        const body = (await response.json()) as { rows?: DiscoverRow[]; error?: string };
        if (!response.ok) throw new Error(body.error || 'Seerr is unavailable');
        const rows = body.rows || [];
        setRows(rows);
        writeWidgetCache('seerr', {
          requests: requestsRef.current.length > 0 ? requestsRef.current : readWidgetCache<RequestItem, DiscoverRow>('seerr')?.requests || [],
          rows,
        });
        setError(null);
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Seerr is unavailable');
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
        setResults(searchDemoSeerr(trimmed));
        setError(null);
        setSearching(false);
        return;
      }
      fetch(`/api/seerr/search?unraidHost=${encodeURIComponent(unraidHost)}&q=${encodeURIComponent(trimmed)}`)
        .then(async (response) => {
          const body = (await response.json()) as { results?: SearchResult[]; error?: string };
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

  const requestTitle = async (item: SearchResult) => {
    setBusyId(item.id);
    if (isPublicDemo()) {
      const mark = (entry: SearchResult) => (entry.id === item.id && entry.mediaType === item.mediaType ? { ...entry, status: 2 } : entry);
      setResults((current) => current.map(mark));
      setRows((current) => current.map((row) => ({ ...row, items: row.items.map(mark) })));
      setRequests((current) => [{ id: Date.now(), mediaType: item.mediaType, title: item.title, status: 2, mediaStatus: 2, poster: item.poster }, ...current]);
      setBusyId(null);
      return;
    }
    try {
      const response = await fetch('/api/seerr/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mediaType: item.mediaType, mediaId: item.id, unraidHost }),
      });
      const body = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(body.error || 'Request failed');
      const mark = (entry: SearchResult) => (entry.id === item.id && entry.mediaType === item.mediaType ? { ...entry, status: 2 } : entry);
      setResults((current) => current.map(mark));
      setRows((current) => current.map((row) => ({ ...row, items: row.items.map(mark) })));
      loadRequests();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusyId(null);
    }
  };

  const searchingNow = query.trim().length >= 2;

  return (
    <section className={embedded ? (fill ? 'flex h-full min-h-0 flex-col' : '') : 'overflow-hidden rounded-2xl border border-indigo-400/20 bg-[#0c1020] shadow-xl shadow-black/20'}>
      {!embedded && (
        <div className="flex items-center justify-between gap-3 border-b border-white/5 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-500 text-xs font-black text-white">S</span>
            <div>
              <h2 className="text-sm font-semibold text-white">Seerr</h2>
              <p className="text-[10px] text-slate-400">Discover movies and shows</p>
            </div>
          </div>
          {seerrUrl && (
            <a href={seerrUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] font-medium text-indigo-300 hover:text-indigo-200">
              Open
            </a>
          )}
        </div>
      )}

      <div className={embedded ? 'mb-3 flex items-center gap-3' : 'px-4 py-3'}>
        <label className="relative block min-w-0 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search movies and TV shows"
            className="w-full rounded-full border border-white/10 bg-black/40 py-2 pl-9 pr-3 text-sm text-white placeholder:text-slate-500 focus:border-indigo-400/70 focus:outline-none"
          />
        </label>
        {embedded && seerrUrl && (
          <a href={seerrUrl} target="_blank" rel="noopener noreferrer" className="shrink-0 text-[11px] font-medium text-indigo-300 hover:text-indigo-200">
            Open
          </a>
        )}
      </div>

      {error && <p className={`pb-2 text-xs text-amber-300 ${embedded ? '' : 'px-4'}`}>{error}</p>}

      <div className={`${fill ? 'min-h-0 flex-1 overflow-y-auto' : 'max-h-[34rem] overflow-y-auto'} space-y-4 ${embedded ? '' : 'px-4 pb-4'}`}>
        {searchingNow ? (
          <div>
            <div className="mb-2 text-xs font-semibold text-slate-200">{searching ? 'Searching…' : `Results for “${query.trim()}”`}</div>
            <div className="flex gap-3 overflow-x-auto pb-2">
              {results.map((item) => (
                <PosterCard
                  key={`${item.mediaType}-${item.id}`}
                  title={item.title}
                  meta={`${item.mediaType === 'tv' ? 'Series' : 'Movie'}${item.year ? ` · ${item.year}` : ''}`}
                  poster={item.poster}
                  status={item.status ? STATUS_LABEL[item.status] : undefined}
                  busy={busyId === item.id}
                  onRequest={blockedStatus(item.status) ? undefined : () => requestTitle(item)}
                />
              ))}
              {!searching && results.length === 0 && <p className="text-xs text-slate-400">No matches.</p>}
            </div>
          </div>
        ) : (
          rows.map((row) => (
            <div key={row.id}>
              <h3 className="mb-2 text-xs font-semibold text-slate-100">{row.title}</h3>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {row.items.map((item) => (
                  <PosterCard
                    key={`${row.id}-${item.mediaType}-${item.id}`}
                    title={item.title}
                    meta={`${item.mediaType === 'tv' ? 'Series' : 'Movie'}${item.year ? ` · ${item.year}` : ''}`}
                    poster={item.poster}
                    status={item.status ? STATUS_LABEL[item.status] : undefined}
                    busy={busyId === item.id}
                    onRequest={blockedStatus(item.status) ? undefined : () => requestTitle(item)}
                  />
                ))}
              </div>
            </div>
          ))
        )}

        {requests.length > 0 && (
          <div>
            <h3 className="mb-2 text-xs font-semibold text-slate-100">Recent requests</h3>
            <div className="flex gap-3 overflow-x-auto pb-1">
              {requests.map((item) => (
                <PosterCard
                  key={item.id}
                  title={item.title}
                  meta={item.mediaStatus ? STATUS_LABEL[item.mediaStatus] || 'Requested' : 'Requested'}
                  poster={item.poster}
                  status={item.mediaStatus ? STATUS_LABEL[item.mediaStatus] : undefined}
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
