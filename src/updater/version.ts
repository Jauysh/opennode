export function normalizeVersion(raw: string): [number, number, number] | null {
  const cleaned = raw.trim().replace(/^v/i, '').split('-')[0];
  if (!cleaned) return null;
  const parts = cleaned.split('.');
  if (parts.length < 2) return null;
  const major = Number(parts[0]);
  const minor = Number(parts[1]);
  const patch = Number(parts[2] ?? '0');
  if ([major, minor, patch].some((n) => Number.isNaN(n) || n < 0)) {
    return null;
  }
  return [major, minor, patch];
}

export function isNewerSemver(currentVersion: string, latestTag: string): boolean {
  const curr = normalizeVersion(currentVersion);
  const next = normalizeVersion(latestTag);
  if (!curr || !next) return false;
  if (next[0] !== curr[0]) return next[0] > curr[0];
  if (next[1] !== curr[1]) return next[1] > curr[1];
  return next[2] > curr[2];
}
