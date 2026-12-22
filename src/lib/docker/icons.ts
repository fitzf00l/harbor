import fs from 'fs';
import path from 'path';

const ICON_DIR = process.env.UNRAID_ICON_DIR || '/unraid-icons';

function safeName(name: string): string | null {
  if (!name || name.includes('..') || /[\\/]/.test(name)) return null;
  return name;
}

export function localIconFile(name: string): string | null {
  const safe = safeName(name);
  if (!safe) return null;
  const file = path.join(ICON_DIR, `${safe}-icon.png`);
  try {
    if (fs.existsSync(file) && fs.statSync(file).size > 200) return file;
  } catch {
    return null;
  }
  return null;
}

export function resolveIconUrl(rawName: string, labelIcon: string | undefined, presetUrl?: string): string {
  if (localIconFile(rawName)) {
    return `/api/icons/${encodeURIComponent(rawName)}`;
  }
  if (labelIcon && /^https?:\/\//i.test(labelIcon)) return labelIcon;
  if (presetUrl) return presetUrl;
  return '';
}
