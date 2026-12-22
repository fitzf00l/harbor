import { ContainerItem } from '@/types/container';

const SNAPSHOT_KEY = 'harbor_last_state';
const AUTH_KEY = 'harbor_auth_required';
const CALENDAR_KEY = 'harbor_calendar_cache';
const SEERR_KEY = 'harbor_seerr_cache';
const SPOKARR_KEY = 'harbor_spokarr_cache';

export interface HarborSnapshot {
  savedAt: number;
  containers: ContainerItem[];
  source: 'socket' | 'tcp' | 'demo';
  connected: boolean;
  dockerVersion?: string;
  hostCpus?: number;
  comingUpCount: number;
  requestCount: number;
}

export interface CalendarCache<T> {
  key: string;
  data: T;
}

export interface WidgetCache<TRequest, TRow> {
  requests: TRequest[];
  rows: TRow[];
}

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked. The live fetch still updates the page.
  }
}

export function readSnapshot(): HarborSnapshot | null {
  const snapshot = readJson<HarborSnapshot>(SNAPSHOT_KEY);
  if (!snapshot || !Array.isArray(snapshot.containers)) return null;
  return snapshot;
}

export function writeSnapshot(snapshot: HarborSnapshot) {
  writeJson(SNAPSHOT_KEY, snapshot);
}

export function readAuthRequired(): boolean {
  try {
    return localStorage.getItem(AUTH_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeAuthRequired(required: boolean) {
  try {
    localStorage.setItem(AUTH_KEY, required ? '1' : '0');
  } catch {
    // Ignore storage failures. The auth check still runs.
  }
}

export function readCalendarCache<T>(key: string): T | null {
  const cached = readJson<CalendarCache<T>>(CALENDAR_KEY);
  if (!cached || cached.key !== key || !cached.data) return null;
  return cached.data;
}

export function writeCalendarCache<T>(key: string, data: T) {
  writeJson(CALENDAR_KEY, { key, data });
}

export function readWidgetCache<TRequest, TRow>(kind: 'seerr' | 'spokarr'): WidgetCache<TRequest, TRow> | null {
  const cached = readJson<WidgetCache<TRequest, TRow>>(kind === 'seerr' ? SEERR_KEY : SPOKARR_KEY);
  if (!cached || !Array.isArray(cached.requests) || !Array.isArray(cached.rows)) return null;
  return cached;
}

export function writeWidgetCache<TRequest, TRow>(kind: 'seerr' | 'spokarr', cache: WidgetCache<TRequest, TRow>) {
  writeJson(kind === 'seerr' ? SEERR_KEY : SPOKARR_KEY, cache);
}

export function clearHarborCache() {
  try {
    localStorage.removeItem(SNAPSHOT_KEY);
    localStorage.removeItem(CALENDAR_KEY);
    localStorage.removeItem(SEERR_KEY);
    localStorage.removeItem(SPOKARR_KEY);
  } catch {
    // Ignore storage failures.
  }
}
