import fs from 'fs';
import path from 'path';
import { parse, stringify } from 'yaml';
import { compareCategories } from '@/lib/docker/presets';
import { dockerClient } from '@/lib/docker/docker-client';

export interface HarborConfig {
  name: string;
  unraidHost: string;
  refreshInterval: number;
  customized: boolean;
  hidden: string[];
  urls: Record<string, string>;
  categories: Record<string, string>;
  order: string[];
  groups: Record<string, string[]>;
  positions: Record<string, { x: number; y: number }>;
  categoryList: string[];
  categorySizes: Record<string, { width?: number; height?: number }>;
  categoryFrames: Record<string, { x: number; y: number; width: number; height: number }>;
  path: string;
}

const HEADER = `# Harbor layout backup
# Edit this file, then refresh the Harbor page.
# On this server: /mnt/user/appdata/harbor/harbor.yml
#
# customized: true  -> this file controls the board
# customized: false -> Harbor keeps the layout in this browser and copies it here
#
# Move an icon by putting its name under another category.
# positions stores each icon's x/y on its category canvas.
# categoryList is the board order, including empty categories.
# categorySizes stores optional width/height for each category box.
# categoryFrames stores each category window's x/y/width/height after it is moved or resized.
# Names in hidden stay installed; they are only taken off the board.

`;

function configPath(): string {
  if (process.env.HARBOR_CONFIG) return process.env.HARBOR_CONFIG;
  if (process.platform === 'win32') return path.join(process.cwd(), 'harbor.yml');
  return '/config/harbor.yml';
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function asPositions(value: unknown): Record<string, { x: number; y: number }> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, { x: number; y: number }> = {};
  for (const [name, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const point = entry as { x?: unknown; y?: unknown };
    if (typeof point.x !== 'number' || typeof point.y !== 'number') continue;
    if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
    out[name] = { x: Math.round(point.x), y: Math.round(point.y) };
  }
  return out;
}

function asCategorySizes(value: unknown): Record<string, { width?: number; height?: number }> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, { width?: number; height?: number }> = {};
  for (const [name, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const size = entry as { width?: unknown; height?: unknown };
    const next: { width?: number; height?: number } = {};
    if (typeof size.width === 'number' && Number.isFinite(size.width) && size.width > 0) {
      next.width = Math.round(size.width);
    }
    if (typeof size.height === 'number' && Number.isFinite(size.height) && size.height > 0) {
      next.height = Math.round(size.height);
    }
    if (next.width || next.height) out[name] = next;
  }
  return out;
}

function asCategoryFrames(value: unknown): Record<string, { x: number; y: number; width: number; height: number }> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, { x: number; y: number; width: number; height: number }> = {};
  for (const [name, entry] of Object.entries(value as Record<string, unknown>)) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const frame = entry as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
    if (![frame.x, frame.y, frame.width, frame.height].every((part) => typeof part === 'number' && Number.isFinite(part))) continue;
    out[name] = {
      x: Math.max(0, Math.round(frame.x as number)),
      y: Math.max(0, Math.round(frame.y as number)),
      width: Math.max(180, Math.round(frame.width as number)),
      height: Math.max(160, Math.round(frame.height as number)),
    };
  }
  return out;
}

function asStringMap(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (typeof entry === 'string' && entry.trim()) out[key] = entry.trim();
  }
  return out;
}

function readGroups(order: unknown): { order: string[]; groups: Record<string, string[]> } {
  if (Array.isArray(order)) {
    const flat = asStringList(order);
    return { order: flat, groups: { 'Tools & Utilities': flat } };
  }
  if (!order || typeof order !== 'object') return { order: [], groups: {} };

  const source = order as Record<string, unknown>;
  const keys = Object.keys(source).sort(compareCategories);
  const groups: Record<string, string[]> = {};
  const flat: string[] = [];
  for (const key of keys) {
    const names = asStringList(source[key]);
    if (names.length === 0) continue;
    groups[key] = names;
    flat.push(...names);
  }
  return { order: flat, groups };
}

function defaults(): HarborConfig {
  return {
    name: 'Harbor',
    unraidHost: process.env.UNRAID_HOST || '192.168.0.180',
    refreshInterval: 10,
    customized: false,
    hidden: [],
    urls: {},
    categories: {},
    order: [],
    groups: {},
    positions: {},
    categoryList: [],
    categorySizes: {},
    categoryFrames: {},
    path: '/mnt/user/appdata/harbor/harbor.yml',
  };
}

export function readHarborConfig(): HarborConfig {
  const file = configPath();
  const base = defaults();
  if (!fs.existsSync(file)) return base;
  const parsed = parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown> | null;
  if (!parsed || typeof parsed !== 'object') return base;
  const grouped = readGroups(parsed.order);
  const categories = { ...groupedToCategories(grouped.groups), ...asStringMap(parsed.categories) };
  const savedList = asStringList(parsed.categoryList);
  const derivedList = [
    ...Object.keys(grouped.groups),
    ...Object.values(categories),
  ].filter((name, index, all) => all.indexOf(name) === index);
  return {
    name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name.trim() : base.name,
    unraidHost: typeof parsed.unraidHost === 'string' && parsed.unraidHost.trim() ? parsed.unraidHost.trim() : base.unraidHost,
    refreshInterval: typeof parsed.refreshInterval === 'number' ? parsed.refreshInterval : base.refreshInterval,
    customized: parsed.customized === true,
    hidden: asStringList(parsed.hidden),
    urls: asStringMap(parsed.urls),
    categories,
    order: grouped.order,
    groups: grouped.groups,
    positions: asPositions(parsed.positions),
    categoryList: savedList.length > 0 ? savedList : derivedList.sort(compareCategories),
    categorySizes: asCategorySizes(parsed.categorySizes),
    categoryFrames: asCategoryFrames(parsed.categoryFrames),
    path: base.path,
  };
}

function groupedToCategories(groups: Record<string, string[]>): Record<string, string> {
  const categories: Record<string, string> = {};
  for (const [category, names] of Object.entries(groups)) {
    for (const name of names) categories[name] = category;
  }
  return categories;
}

async function groupNames(
  names: string[],
  categories: Record<string, string>,
  hiddenNames: string[],
  unraidHost: string,
  categoryList: string[]
): Promise<Record<string, string[]>> {
  let live: { name: string; category: string }[] = [];
  try {
    live = await dockerClient.listContainers(unraidHost);
  } catch {
    live = [];
  }
  const known = new Map(live.map((container) => [container.name, container.category || 'Tools & Utilities']));
  const hidden = new Set(hiddenNames);
  const groups: Record<string, string[]> = {};
  const seen = new Set<string>();
  const fallback = categoryList.includes('Tools & Utilities')
    ? 'Tools & Utilities'
    : categoryList[0] || 'Tools & Utilities';

  for (const category of categoryList) groups[category] = [];

  const place = (name: string) => {
    if (seen.has(name) || hidden.has(name)) return;
    seen.add(name);
    let category = categories[name] || known.get(name) || 'Tools & Utilities';
    if (categoryList.length > 0 && !categoryList.includes(category)) category = fallback;
    (groups[category] ??= []).push(name);
  };

  for (const name of names) place(name);
  for (const container of live) place(container.name);

  const ordered: Record<string, string[]> = {};
  const keys = categoryList.length > 0
    ? [...categoryList, ...Object.keys(groups).filter((key) => !categoryList.includes(key))]
    : Object.keys(groups).sort(compareCategories);
  for (const key of keys) {
    if (categoryList.length === 0 && (groups[key] ?? []).length === 0) continue;
    ordered[key] = groups[key] ?? [];
  }
  return ordered;
}

export async function writeHarborConfig(input: Partial<HarborConfig> & { hidden?: string[] }): Promise<HarborConfig> {
  const current = readHarborConfig();
  const next: HarborConfig = {
    ...current,
    ...input,
    hidden: input.hidden ?? current.hidden,
    urls: input.urls ?? current.urls,
    categories: input.categories ?? current.categories,
    order: input.order ?? current.order,
    positions: input.positions !== undefined ? asPositions(input.positions) : current.positions,
    categoryList: input.categoryList !== undefined ? asStringList(input.categoryList) : current.categoryList,
    categorySizes: input.categorySizes !== undefined ? asCategorySizes(input.categorySizes) : current.categorySizes,
    categoryFrames: input.categoryFrames !== undefined ? asCategoryFrames(input.categoryFrames) : current.categoryFrames,
    groups: {},
    path: current.path,
  };
  const groups = await groupNames(next.order, next.categories, next.hidden, next.unraidHost, next.categoryList);
  next.groups = groups;
  next.order = Object.values(groups).flat();

  let automatic = new Map<string, string>();
  try {
    const live = await dockerClient.listContainers(next.unraidHost);
    automatic = new Map(live.map((container) => [container.name, container.category || 'Tools & Utilities']));
  } catch {
    automatic = new Map();
  }
  const explicitCategories: Record<string, string> = {};
  for (const [name, category] of Object.entries(next.categories)) {
    if (automatic.get(name) !== category) explicitCategories[name] = category;
  }
  next.categories = { ...groupedToCategories(groups), ...explicitCategories };

  const file = configPath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const body = stringify(
    {
      name: next.name,
      unraidHost: next.unraidHost,
      refreshInterval: next.refreshInterval,
      customized: next.customized,
      hidden: next.hidden,
      urls: next.urls,
      categories: explicitCategories,
      order: next.groups,
      positions: next.positions,
      categoryList: next.categoryList,
      categorySizes: next.categorySizes,
      categoryFrames: next.categoryFrames,
    },
    { lineWidth: 0 }
  );
  fs.writeFileSync(file, HEADER + body);
  return next;
}

export async function ensureHarborConfig(): Promise<HarborConfig> {
  const file = configPath();
  if (!fs.existsSync(file)) return writeHarborConfig(defaults());
  return readHarborConfig();
}
