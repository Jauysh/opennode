import type { StrokePoint } from './types';

export type SplitCount = 1 | 2 | 3;

export interface StudentZoneConfig {
  color: string;
  tool: 'pen' | 'eraser';
}

export interface RulerState {
  x: number;
  y: number;
  length: number;
  thickness: number;
  angleRad: number;
}

export interface ProtractorState {
  x: number;
  y: number;
  radius: number;
  angleRad: number;
  rayAngleDeg: number;
}

export interface CompassState {
  cx: number;
  cy: number;
  radius: number;
  angleRad: number;
}

export function getSplitZoneIndex(
  clientX: number,
  viewportWidth: number,
  splitCount: SplitCount,
): number {
  if (splitCount <= 1) return 0;
  const colWidth = viewportWidth / splitCount;
  return Math.max(0, Math.min(splitCount - 1, Math.floor(clientX / colWidth)));
}

export function clampPointToSplitZone(
  clientX: number,
  clientY: number,
  viewportWidth: number,
  viewportHeight: number,
  zoneIndex: number,
  splitCount: SplitCount,
): { x: number; y: number } {
  if (splitCount <= 1) {
    return { x: clientX, y: clientY };
  }
  const colW = viewportWidth / splitCount;
  const pad = 6;
  const minX = zoneIndex * colW + pad;
  const maxX = (zoneIndex + 1) * colW - pad;
  return {
    x: Math.max(minX, Math.min(maxX, clientX)),
    y: Math.max(pad, Math.min(viewportHeight - pad, clientY)),
  };
}

export function snapPointToRulerEdge(
  px: number,
  py: number,
  ruler: RulerState,
  snapThreshold = 26,
): { x: number; y: number; snapped: boolean } {
  // Transform point into ruler-local coordinates
  const dx = px - ruler.x;
  const dy = py - ruler.y;
  const cos = Math.cos(-ruler.angleRad);
  const sin = Math.sin(-ruler.angleRad);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;

  const halfLen = ruler.length * 0.5;
  const halfThick = ruler.thickness * 0.5;

  if (lx < -halfLen - 16 || lx > halfLen + 16) {
    return { x: px, y: py, snapped: false };
  }

  const distTop = Math.abs(ly - -halfThick);
  const distBottom = Math.abs(ly - halfThick);

  let targetLy: number | null = null;
  if (distTop <= snapThreshold && distTop <= distBottom) {
    targetLy = -halfThick;
  } else if (distBottom <= snapThreshold) {
    targetLy = halfThick;
  }

  if (targetLy === null) {
    return { x: px, y: py, snapped: false };
  }

  const clampedLx = Math.max(-halfLen, Math.min(halfLen, lx));
  const fCos = Math.cos(ruler.angleRad);
  const fSin = Math.sin(ruler.angleRad);

  return {
    x: ruler.x + clampedLx * fCos - targetLy * fSin,
    y: ruler.y + clampedLx * fSin + targetLy * fCos,
    snapped: true,
  };
}

export function measureAngleDegrees(
  ox: number,
  oy: number,
  px: number,
  py: number,
  baseAngleRad = 0,
): number {
  // Screen Y points down; standard math angle goes counter-clockwise from +X
  const rawRad = Math.atan2(-(py - oy), px - ox) - baseAngleRad;
  let deg = ((rawRad * 180) / Math.PI) % 360;
  if (deg < 0) deg += 360;
  if (deg > 180) deg = 360 - deg;
  return Math.round(deg * 10) / 10;
}

export function computeCompassArcPoints(
  cx: number,
  cy: number,
  radius: number,
  startRad: number,
  endRad: number,
): StrokePoint[] {
  const sweep = endRad - startRad;
  const steps = Math.max(24, Math.ceil((Math.abs(sweep) * Math.max(40, radius)) / 10));
  const points: StrokePoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = startRad + sweep * t;
    points.push({
      x: cx + Math.cos(a) * radius,
      y: cy + Math.sin(a) * radius,
      pressure: 0.6,
    });
  }
  return points;
}
