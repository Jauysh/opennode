import { distanceToSegmentSq } from './geometry';
import { createId } from './store';
import type { ShapeElement, StrokePoint } from './types';

function rdpSimplify(points: StrokePoint[], epsilon: number): StrokePoint[] {
  if (points.length <= 2) return points;
  const first = points[0];
  const last = points[points.length - 1];
  let maxDistSq = 0;
  let index = 0;

  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dSq = distanceToSegmentSq(p.x, p.y, first.x, first.y, last.x, last.y);
    if (dSq > maxDistSq) {
      maxDistSq = dSq;
      index = i;
    }
  }

  if (maxDistSq > epsilon * epsilon) {
    const left = rdpSimplify(points.slice(0, index + 1), epsilon);
    const right = rdpSimplify(points.slice(index), epsilon);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

function countDistinctPolygonCorners(closedPts: StrokePoint[], minTurnDeg = 42): number {
  if (closedPts.length < 4) return 0;
  // Drop closing point duplicate if near start
  const ring = closedPts.slice(0, -1);
  const n = ring.length;
  if (n < 3) return 0;

  const minRad = (minTurnDeg * Math.PI) / 180;
  let corners = 0;
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n];
    const curr = ring[i];
    const next = ring[(i + 1) % n];
    const a1 = Math.atan2(curr.y - prev.y, curr.x - prev.x);
    const a2 = Math.atan2(next.y - curr.y, next.x - curr.x);
    let diff = Math.abs(a2 - a1);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff >= minRad) {
      corners += 1;
    }
  }
  return corners;
}

/**
 * Recognizes a freehand stroke held steady for >= 400ms into a clean geometric ShapeElement
 * (line, circle/ellipse, rectangle, or triangle), or returns null for cursive/irregular curves.
 */
export function recognizeHeldShape(
  points: StrokePoint[],
  color: string,
  size: number,
  zoneIndex?: number,
): ShapeElement | null {
  if (points.length < 4) return null;

  let pathLen = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      pathLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }

  const width = maxX - minX;
  const height = maxY - minY;
  const diag = Math.hypot(width, height);
  if (pathLen < 44 || diag < 28) return null;

  const start = points[0];
  const end = points[points.length - 1];
  const chord = Math.hypot(end.x - start.x, end.y - start.y);

  // 1. Straight Line (with gentle 3.5-degree magnetic horizontal/vertical snap)
  if (chord / pathLen >= 0.89) {
    let x2 = end.x;
    let y2 = end.y;
    const dx = Math.abs(x2 - start.x);
    const dy = Math.abs(y2 - start.y);
    if (dx > 30 && dy / dx < 0.06) y2 = start.y;
    else if (dy > 30 && dx / dy < 0.06) x2 = start.x;

    return {
      id: createId('shape'),
      type: 'shape',
      shape: 'line',
      x1: start.x,
      y1: start.y,
      x2,
      y2,
      color,
      size,
      zoneIndex,
    };
  }

  // 2. Closed-Loop Shapes (Circle/Ellipse, Triangle, Rectangle)
  const isClosed = chord <= Math.max(52, diag * 0.36);
  if (!isClosed || width < 24 || height < 24) {
    return null;
  }

  // Compute normalized radial fit error to an ellipse centered in the bounding box
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const rx = width * 0.5;
  const ry = height * 0.5;
  let radialErrSum = 0;
  for (const p of points) {
    const nx = (p.x - cx) / rx;
    const ny = (p.y - cy) / ry;
    radialErrSum += Math.abs(Math.hypot(nx, ny) - 1);
  }
  const meanRadialErr = radialErrSum / points.length;

  const closedLoop = [...points, start];
  const simplified = rdpSimplify(closedLoop, diag * 0.085);
  const corners = countDistinctPolygonCorners(simplified, 44);

  if (corners === 3 && meanRadialErr > 0.1) {
    return {
      id: createId('shape'),
      type: 'shape',
      shape: 'triangle',
      x1: minX,
      y1: minY,
      x2: maxX,
      y2: maxY,
      color,
      size,
      zoneIndex,
    };
  }

  if (corners === 4 && meanRadialErr > 0.115) {
    return {
      id: createId('shape'),
      type: 'shape',
      shape: 'rect',
      x1: minX,
      y1: minY,
      x2: maxX,
      y2: maxY,
      color,
      size,
      zoneIndex,
    };
  }

  if (meanRadialErr <= 0.175) {
    // Snap near-circular loops to an exact circle!
    const aspectDiff = Math.abs(width - height) / Math.max(width, height);
    if (aspectDiff <= 0.2) {
      const r = (width + height) * 0.25;
      return {
        id: createId('shape'),
        type: 'shape',
        shape: 'ellipse',
        x1: cx - r,
        y1: cy - r,
        x2: cx + r,
        y2: cy + r,
        color,
        size,
        zoneIndex,
      };
    }
    return {
      id: createId('shape'),
      type: 'shape',
      shape: 'ellipse',
      x1: minX,
      y1: minY,
      x2: maxX,
      y2: maxY,
      color,
      size,
      zoneIndex,
    };
  }

  return null;
}
