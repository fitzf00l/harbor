'use client';

import React, { useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { isPublicDemo } from '@/lib/demo/public-demo';
import { getDemoCalendar } from '@/lib/demo/demo-widgets';
import { readCalendarCache, writeCalendarCache } from '@/lib/cache/harbor-cache';

type Source = 'sonarr' | 'radarr' | 'chaptarr';
type ComingUpView = 'list' | 'calendar';

interface CalendarEvent {
  id: string;
  source: Source;
  date: string;
  title: string;
  subtitle: string;
  available: boolean;
  poster?: string;
  url?: string;
}

interface CalendarResponse {
  events: CalendarEvent[];
  sources: Record<Source, { ok: boolean; error?: string; count: number }>;
}

const SOURCE_LABEL: Record<Source, string> = {
  sonarr: 'Sonarr',
  radarr: 'Radarr',
  chaptarr: 'Chaptarr',
};

const SOURCE_CLASS: Record<Source, string> = {
  sonarr: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  radarr: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  chaptarr: 'bg-orange-500/15 text-orange-300 border-orange-500/30',
};

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatDay(stamp: string): string {
  const date = new Date(`${stamp}T12:00:00`);
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function dayStamp(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

export function CalendarWidget({
  unraidHost,
  fill = false,
  onCount,
}: {
  unraidHost: string;
  fill?: boolean;
  onCount?: (count: number) => void;
}) {
  const [days, setDays] = useState(14);
  const [view, setView] = useState<ComingUpView>('list');
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [enabled, setEnabled] = useState<Record<Source, boolean>>({ sonarr: true, radarr: true, chaptarr: true });
  const [data, setData] = useState<CalendarResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const saved = localStorage.getItem('harbor_coming_up_view');
    if (saved === 'list' || saved === 'calendar') setView(saved);
  }, []);

  const cacheKey = `${unraidHost}|${view}|${days}|${cursor.year}|${cursor.month}`;

  useLayoutEffect(() => {
    if (isPublicDemo()) return;
    const cached = readCalendarCache<CalendarResponse>(cacheKey);
    if (!cached) return;
    setData(cached);
    setLoading(false);
  }, [cacheKey]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const monthStart = dayStamp(new Date(cursor.year, cursor.month, 1));
    const monthEnd = dayStamp(new Date(cursor.year, cursor.month + 1, 0));
    const query = view === 'calendar'
      ? `start=${monthStart}&end=${monthEnd}`
      : `days=${days}`;
    const load = isPublicDemo()
      ? Promise.resolve(getDemoCalendar(days, view === 'calendar' ? monthStart : undefined, view === 'calendar' ? monthEnd : undefined))
      : fetch(`/api/calendar?unraidHost=${encodeURIComponent(unraidHost)}&${query}`).then(async (response) => {
          const body = (await response.json()) as CalendarResponse & { error?: string };
          if (!response.ok) throw new Error(body.error || 'Calendar could not be loaded');
          return body;
        });
    load
      .then((body) => {
        if (!cancelled) {
          setData(body);
          setError(null);
          if (!isPublicDemo()) writeCalendarCache(cacheKey, body);
        }
      })
      .catch(() => {
        if (!cancelled) setError('Calendar could not be loaded');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [unraidHost, days, view, cursor.year, cursor.month, cacheKey]);

  const events = useMemo(
    () => (data?.events || []).filter((event) => enabled[event.source]),
    [data, enabled]
  );

  useEffect(() => {
    if (!data) return;
    onCount?.(events.length);
  }, [data, events.length, onCount]);

  const groups = useMemo(() => {
    const buckets = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const list = buckets.get(event.date) ?? [];
      list.push(event);
      buckets.set(event.date, list);
    }
    return [...buckets.entries()];
  }, [events]);

  const eventsByDate = useMemo(() => {
    const buckets = new Map<string, CalendarEvent[]>();
    for (const event of events) {
      const list = buckets.get(event.date) ?? [];
      list.push(event);
      buckets.set(event.date, list);
    }
    return buckets;
  }, [events]);

  const monthCells = useMemo(() => {
    const first = new Date(cursor.year, cursor.month, 1);
    const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
    const cells: Array<{ stamp: string; day: number } | null> = [];
    for (let i = 0; i < first.getDay(); i += 1) cells.push(null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ stamp: dayStamp(new Date(cursor.year, cursor.month, day)), day });
    }
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
  }, [cursor.year, cursor.month]);

  const changeView = (next: ComingUpView) => {
    setView(next);
    localStorage.setItem('harbor_coming_up_view', next);
  };

  const shiftMonth = (delta: number) => {
    setCursor((current) => {
      const next = new Date(current.year, current.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const today = dayStamp(new Date());

  return (
    <section className={`${fill ? 'flex h-full min-h-0 flex-col' : 'glass-card rounded-2xl border border-slate-800/80 p-4 sm:p-5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        {!fill && (
          <div className="flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-cyan-300" />
            <h2 className="text-sm font-semibold text-slate-100">Coming up</h2>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-1">
          {(['list', 'calendar'] as ComingUpView[]).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => changeView(value)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                view === value
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                  : 'bg-slate-900/70 text-slate-400 border-slate-700'
              }`}
            >
              {value === 'list' ? 'List' : 'Calendar'}
            </button>
          ))}
          {view === 'list' && [7, 14, 30].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setDays(value)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${
                days === value
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/40'
                  : 'bg-slate-900/70 text-slate-400 border-slate-700'
              }`}
            >
              {value}d
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 mb-4">
        {(Object.keys(SOURCE_LABEL) as Source[]).map((source) => {
          const status = data?.sources?.[source];
          return (
            <button
              key={source}
              type="button"
              onClick={() => setEnabled((current) => ({ ...current, [source]: !current[source] }))}
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                enabled[source] ? SOURCE_CLASS[source] : 'bg-slate-900/60 text-slate-500 border-slate-700'
              }`}
              title={status?.error || `${status?.count ?? 0} items`}
            >
              {SOURCE_LABEL[source]}
              {status ? ` · ${status.ok ? status.count : 'off'}` : ''}
            </button>
          );
        })}
      </div>

      {view === 'calendar' && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <div className="text-xs font-semibold text-slate-200">{monthLabel(cursor.year, cursor.month)}</div>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}

      {loading && !data && <p className="text-xs text-slate-400">Loading calendar…</p>}
      {error && !data && <p className="text-xs text-amber-300">{error}</p>}
      {!loading && !error && view === 'list' && groups.length === 0 && (
        <p className="text-xs text-slate-400">Nothing scheduled in this window.</p>
      )}

      {view === 'list' ? (
        <div className={`${fill ? 'min-h-0 flex-1' : 'max-h-[28rem]'} overflow-y-auto space-y-4 pr-1`}>
          {groups.map(([date, dayEvents]) => (
            <div key={date}>
              <div className="text-[11px] uppercase tracking-wide text-slate-500 mb-2">{formatDay(date)}</div>
              <div className="space-y-2">
                {dayEvents.map((event) => {
                  const body = (
                    <>
                      {event.poster ? (
                        <img src={event.poster} alt="" className="w-8 h-12 rounded object-cover bg-slate-800" />
                      ) : (
                        <div className="w-8 h-12 rounded bg-slate-800" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="text-sm text-slate-100 truncate">{event.title}</div>
                        <div className="text-[11px] text-slate-400 truncate">{event.subtitle}</div>
                      </div>
                      <span className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${SOURCE_CLASS[event.source]}`}>
                        {event.available ? 'Have' : SOURCE_LABEL[event.source]}
                      </span>
                    </>
                  );
                  const className = 'flex items-center gap-3 rounded-xl bg-slate-950/40 border border-slate-800/80 px-2 py-2 hover:border-cyan-500/40';
                  return event.url ? (
                    <a key={event.id} href={event.url} target="_blank" rel="noopener noreferrer" className={className}>
                      {body}
                    </a>
                  ) : (
                    <div key={event.id} className={className}>
                      {body}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`${fill ? 'min-h-0 flex-1' : ''} overflow-auto`}>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAYS.map((day) => (
              <div key={day} className="px-1 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell, index) => {
              if (!cell) return <div key={`empty-${index}`} className="min-h-[4.5rem] rounded-lg bg-slate-950/20" />;
              const dayEvents = eventsByDate.get(cell.stamp) ?? [];
              return (
                <div
                  key={cell.stamp}
                  className={`min-h-[4.5rem] rounded-lg border px-1 py-1 ${
                    cell.stamp === today ? 'border-cyan-400/50 bg-cyan-500/10' : 'border-slate-800/80 bg-slate-950/40'
                  }`}
                >
                  <div className={`text-[10px] font-semibold ${cell.stamp === today ? 'text-cyan-200' : 'text-slate-400'}`}>{cell.day}</div>
                  <div className="mt-1 space-y-0.5">
                    {dayEvents.slice(0, 3).map((event) => (
                      event.url ? (
                        <a
                          key={event.id}
                          href={event.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`${event.title} · ${event.subtitle}`}
                          className={`block truncate rounded px-1 text-[10px] ${SOURCE_CLASS[event.source]}`}
                        >
                          {event.title}
                        </a>
                      ) : (
                        <div
                          key={event.id}
                          title={`${event.title} · ${event.subtitle}`}
                          className={`truncate rounded px-1 text-[10px] ${SOURCE_CLASS[event.source]}`}
                        >
                          {event.title}
                        </div>
                      )
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="px-1 text-[10px] text-slate-500">+{dayEvents.length - 3}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
