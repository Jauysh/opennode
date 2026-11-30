import type { PointerSample, ViewportTransform } from './types';

export interface GestureClassification {
  kind: 'primary' | 'palm-erase';
  eraserRadius: number;
}

const PALM_MIN_AXIS_PX = 42;
const PALM_MIN_AREA_PX = 1400;
const MIN_SCALE = 0.35;
const MAX_SCALE = 4.0;

export function classifyPointerGesture(sample: PointerSample): GestureClassification {
  if (sample.pointerType === 'touch') {
    const w = Math.max(0, sample.width || 0);
    const h = Math.max(0, sample.height || 0);
    if (w >= PALM_MIN_AXIS_PX || h >= PALM_MIN_AXIS_PX || w * h >= PALM_MIN_AREA_PX) {
      const span = Math.max(w, h);
      const radius = Math.max(38, Math.min(96, Math.round(span * 0.9)));
      return { kind: 'palm-erase', eraserRadius: radius };
    }
  }
  return { kind: 'primary', eraserRadius: 0 };
}

export function screenToWorld(
  clientX: number,
  clientY: number,
  vp: ViewportTransform,
): { x: number; y: number } {
  return {
    x: (clientX - vp.panX) / vp.scale,
    y: (clientY - vp.panY) / vp.scale,
  };
}

export function worldToScreen(
  worldX: number,
  worldY: number,
  vp: ViewportTransform,
): { x: number; y: number } {
  return {
    x: worldX * vp.scale + vp.panX,
    y: worldY * vp.scale + vp.panY,
  };
}

export function computeTwoFingerTransform(
  prev: ViewportTransform,
  prevA: { x: number; y: number },
  prevB: { x: number; y: number },
  currA: { x: number; y: number },
  currB: { x: number; y: number },
): ViewportTransform {
  const prevMidX = (prevA.x + prevB.x) * 0.5;
  const prevMidY = (prevA.y + prevB.y) * 0.5;
  const currMidX = (currA.x + currB.x) * 0.5;
  const currMidY = (currA.y + currB.y) * 0.5;

  const prevDist = Math.hypot(prevB.x - prevA.x, prevB.y - prevA.y);
  const currDist = Math.hypot(currB.x - currA.x, currB.y - currA.y);

  const ratio = prevDist > 8 ? currDist / prevDist : 1;
  const nextScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, prev.scale * ratio));

  // Anchor world point that was under prevMid so it lands under currMid
  const worldAnchorX = (prevMidX - prev.panX) / prev.scale;
  const worldAnchorY = (prevMidY - prev.panY) / prev.scale;

  return {
    scale: nextScale,
    panX: currMidX - worldAnchorX * nextScale,
    panY: currMidY - worldAnchorY * nextScale,
  };
}
