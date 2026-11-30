import { describe, expect, it } from 'vitest';
import {
  clampPointToSplitZone,
  computeCompassArcPoints,
  getSplitZoneIndex,
  measureAngleDegrees,
  snapPointToRulerEdge,
} from '../src/engine/tools';

describe('Multi-Student Split-Board Zone Isolation (2 & 3 students)', () => {
  it('assigns touch coordinates to the right student column and clamps cross-border strokes', () => {
    expect(getSplitZoneIndex(200, 1800, 3)).toBe(0);
    expect(getSplitZoneIndex(850, 1800, 3)).toBe(1);
    expect(getSplitZoneIndex(1650, 1800, 3)).toBe(2);

    // Student 0 (range 0..600) drags finger past divider to x=720 -> clamped inside zone 0!
    const clamped = clampPointToSplitZone(720, 400, 1800, 1000, 0, 3);
    expect(clamped.x).toBeLessThanOrEqual(596);
    expect(clamped.y).toBe(400);
  });
});

describe('Magnetic Geometry Instruments (Ruler, Protractor, Compass)', () => {
  it('snaps pen points near the ruler top edge onto the exact rotated straight line', () => {
    const ruler = {
      x: 500,
      y: 400,
      length: 400,
      thickness: 60,
      angleRad: 0, // horizontal ruler: top edge at y = 370
    };
    const snapped = snapPointToRulerEdge(540, 362, ruler, 24);
    expect(snapped.snapped).toBe(true);
    expect(snapped.x).toBeCloseTo(540, 2);
    expect(snapped.y).toBeCloseTo(370, 2);

    const farPoint = snapPointToRulerEdge(540, 200, ruler, 24);
    expect(farPoint.snapped).toBe(false);
  });

  it('computes protractor ray angle in [0, 180] degrees accurately', () => {
    const deg90 = measureAngleDegrees(400, 400, 400, 250, 0);
    expect(deg90).toBeCloseTo(90, 1);

    const deg45 = measureAngleDegrees(400, 400, 500, 300, 0);
    expect(deg45).toBeCloseTo(45, 1);
  });

  it('generates smooth compass arc stroke points for a given center, radius, and sweep', () => {
    const pts = computeCompassArcPoints(300, 300, 120, 0, Math.PI);
    expect(pts.length).toBeGreaterThan(20);
    expect(pts[0].x).toBeCloseTo(420, 1);
    expect(pts[0].y).toBeCloseTo(300, 1);
    const last = pts[pts.length - 1];
    expect(last.x).toBeCloseTo(180, 1);
    expect(last.y).toBeCloseTo(300, 1);
  });
});
