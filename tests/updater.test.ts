import { describe, expect, it } from 'vitest';
import { isNewerSemver, normalizeVersion } from '../src/updater/version';

describe('Opt-in Semi-Automatic Updater Semver Comparison', () => {
  it('normalizes v-prefixed tags and compares major/minor/patch accurately', () => {
    expect(normalizeVersion('v0.7.0')).toEqual([0, 7, 0]);
    expect(isNewerSemver('0.6.0', 'v0.7.0')).toBe(true);
    expect(isNewerSemver('0.7.0', 'v0.7.1')).toBe(true);
    expect(isNewerSemver('0.7.9', 'v1.0.0')).toBe(true);
    expect(isNewerSemver('0.7.0', 'v0.7.0')).toBe(false);
    expect(isNewerSemver('0.8.0', 'v0.7.5')).toBe(false);
  });

  it('returns false safely on malformed tags or offline empty responses', () => {
    expect(isNewerSemver('0.7.0', '')).toBe(false);
    expect(isNewerSemver('0.7.0', 'invalid-tag')).toBe(false);
  });
});
