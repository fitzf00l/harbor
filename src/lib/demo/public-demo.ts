export function isPublicDemo(): boolean {
  return process.env.NEXT_PUBLIC_HARBOR_DEMO === '1';
}

export function assetPath(path: string): string {
  const base = process.env.NEXT_PUBLIC_BASE_PATH || '';
  return `${base}${path}`;
}
