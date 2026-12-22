import fs from 'fs';
import path from 'path';

const ICON_DIR = process.env.UNRAID_ICON_DIR || '/unraid-icons';

export function safeIconName(name: string): string | null {
  if (!name || name.includes('..') || /[\\/]/.test(name)) return null;
  return name;
}

function usableIcon(file: string): boolean {
  try {
    return fs.existsSync(file) && fs.statSync(file).size > 200;
  } catch {
    return false;
  }
}

export function localIconFile(name: string): string | null {
  const safe = safeIconName(name);
  if (!safe) return null;
  const exact = path.join(ICON_DIR, `${safe}-icon.png`);
  if (usableIcon(exact)) return exact;

  try {
    const wanted = `${safe}-icon.png`.toLowerCase();
    const match = fs.readdirSync(ICON_DIR).find((entry) => entry.toLowerCase() === wanted);
    if (!match) return null;
    const file = path.join(ICON_DIR, match);
    return usableIcon(file) ? file : null;
  } catch {
    return null;
  }
}

export function resolveIconUrl(rawName: string, labelIcon: string | undefined, presetUrl?: string): string {
  if (localIconFile(rawName)) {
    return `/api/icons/${encodeURIComponent(rawName)}`;
  }
  if (labelIcon && /^https?:\/\//i.test(labelIcon)) return labelIcon;
  if (presetUrl) return presetUrl;
  // Custom containers often have no Unraid icon file. The icon route then
  // looks up the app's own favicon or published artwork.
  if (!safeIconName(rawName)) return '';
  return `/api/icons/${encodeURIComponent(rawName)}`;
}
