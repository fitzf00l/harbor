import fs from 'fs';
import { dockerClient } from '@/lib/docker/docker-client';

export type ServiceId = 'sonarr' | 'radarr' | 'chaptarr' | 'seerr';

export interface ServiceConnection {
  id: ServiceId;
  baseUrl: string;
  apiKey: string;
}

const CONFIG_PATHS: Record<ServiceId, string> = {
  sonarr: process.env.SONARR_CONFIG || '/integrations/sonarr/config.xml',
  radarr: process.env.RADARR_CONFIG || '/integrations/radarr/config.xml',
  chaptarr: process.env.CHAPTARR_CONFIG || '/integrations/chaptarr/config.xml',
  seerr: process.env.SEERR_CONFIG || '/integrations/seerr/settings.json',
};

const ENV_KEYS: Record<ServiceId, string> = {
  sonarr: 'SONARR_API_KEY',
  radarr: 'RADARR_API_KEY',
  chaptarr: 'CHAPTARR_API_KEY',
  seerr: 'SEERR_API_KEY',
};

const ENV_URLS: Record<ServiceId, string> = {
  sonarr: 'SONARR_URL',
  radarr: 'RADARR_URL',
  chaptarr: 'CHAPTARR_URL',
  seerr: 'SEERR_URL',
};

function readArrConfig(file: string): { apiKey?: string; urlBase?: string } {
  if (!fs.existsSync(file)) return {};
  const xml = fs.readFileSync(file, 'utf8');
  const apiKey = xml.match(/<ApiKey>([^<]+)<\/ApiKey>/)?.[1]?.trim();
  const urlBase = xml.match(/<UrlBase>([^<]*)<\/UrlBase>/)?.[1]?.trim().replace(/^\/|\/$/g, '');
  return { apiKey, urlBase };
}

function readSeerrKey(file: string): string | undefined {
  if (!fs.existsSync(file)) return undefined;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8')) as { main?: { apiKey?: string } };
    return parsed.main?.apiKey?.trim() || undefined;
  } catch {
    return undefined;
  }
}

function matchesService(id: ServiceId, name: string, image: string): boolean {
  const haystack = `${name} ${image}`.toLowerCase();
  if (id === 'seerr') return /(^|[^a-z])seerr([^a-z]|$)/.test(haystack) || haystack.includes('seerr-team/seerr');
  return haystack.includes(id);
}

export async function resolveService(id: ServiceId, unraidHost: string): Promise<ServiceConnection | { error: string }> {
  const envUrl = process.env[ENV_URLS[id]]?.trim();
  const envKey = process.env[ENV_KEYS[id]]?.trim();
  const fileKey = id === 'seerr' ? readSeerrKey(CONFIG_PATHS[id]) : readArrConfig(CONFIG_PATHS[id]).apiKey;
  const apiKey = envKey || fileKey;
  if (!apiKey) {
    return { error: `${id} API key was not found` };
  }

  if (envUrl) return { id, baseUrl: envUrl.replace(/\/$/, ''), apiKey };

  const containers = await dockerClient.listContainers(unraidHost);
  const container = containers.find((item) => matchesService(id, item.name, item.image) && item.state === 'running');
  if (!container?.webUrl) return { error: `${id} is not running` };

  const urlBase = id === 'seerr' ? '' : readArrConfig(CONFIG_PATHS[id]).urlBase;
  const origin = new URL(container.webUrl).origin;
  return { id, baseUrl: urlBase ? `${origin}/${urlBase}` : origin, apiKey };
}

export async function serviceFetch<T>(
  service: ServiceConnection,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(`${service.baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      'X-Api-Key': service.apiKey,
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {}),
    },
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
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
  if (!response.ok) {
    const message = data && typeof data === 'object' && 'message' in data && typeof data.message === 'string'
      ? data.message
      : `${service.id} returned ${response.status}`;
    throw new Error(message);
  }
  return data as T;
}

export function posterFromImages(images: Array<{ coverType?: string; remoteUrl?: string; url?: string }> | undefined): string | undefined {
  const poster = images?.find((image) => image.coverType === 'poster' || image.coverType === 'cover') || images?.[0];
  return poster?.remoteUrl || undefined;
}
