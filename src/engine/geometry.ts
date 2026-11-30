import type { BoardElement, RectBounds } from './types';

export function distanceToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) {
    return (px - x1) ** 2 + (py - y1) ** 2;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

export function getElementBounds(el: BoardElement): RectBounds {
  switch (el.type) {
    case 'stroke': {
      if (el.points.length === 0) return { x: 0, y: 0, width: 0, height: 0 };
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const p of el.points) {
        if (p.x < minX) minX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.x > maxX) maxX = p.x;
        if (p.y > maxY) maxY = p.y;
      }
      const pad = el.size * 0.5;
      return {
        x: minX - pad,
        y: minY - pad,
        width: Math.max(1, maxX - minX + pad * 2),
        height: Math.max(1, maxY - minY + pad * 2),
      };
    }
    case 'shape': {
      const minX = Math.min(el.x1, el.x2);
      const minY = Math.min(el.y1, el.y2);
      const maxX = Math.max(el.x1, el.x2);
      const maxY = Math.max(el.y1, el.y2);
      return {
        x: minX,
        y: minY,
        width: Math.max(1, maxX - minX),
        height: Math.max(1, maxY - minY),
      };
    }
    case 'text': {
      const lines = el.text.split('\n');
      const maxChars = Math.max(1, ...lines.map((l) => l.length));
      return {
        x: el.x,
        y: el.y - el.fontSize,
        width: maxChars * el.fontSize * 0.6,
        height: lines.length * el.fontSize * 1.25,
      };
    }
    case 'image':
      return { x: el.x, y: el.y, width: el.width, height: el.height };
  }
}

function rectsIntersect(a: RectBounds, b: RectBounds): boolean {
  return (
    a.x <= b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

function isElementLocked(el: BoardElement): boolean {
  return el.type === 'image' && Boolean(el.locked);
}

export function doesCircleHitElement(
  el: BoardElement,
  cx: number,
  cy: number,
  radius: number,
): boolean {
  if (isElementLocked(el)) return false;

  const bounds = getElementBounds(el);
  const circleBox: RectBounds = {
    x: cx - radius,
    y: cy - radius,
    width: radius * 2,
    height: radius * 2,
  };
  if (!rectsIntersect(bounds, circleBox)) return false;

  if (el.type === 'stroke') {
    const thresholdSq = (radius + el.size * 0.5) ** 2;
    if (el.points.length === 1) {
      const p = el.points[0];
      return (cx - p.x) ** 2 + (cy - p.y) ** 2 <= thresholdSq;
    }
    for (let i = 0; i < el.points.length - 1; i++) {
      const a = el.points[i];
      const b = el.points[i + 1];
      if (distanceToSegmentSq(cx, cy, a.x, a.y, b.x, b.y) <= thresholdSq) {
        return true;
      }
    }
    return false;
  }

  if (el.type === 'shape') {
    const thresholdSq = (radius + el.size * 0.5) ** 2;
    if (el.shape === 'line' || el.shape === 'arrow') {
      return distanceToSegmentSq(cx, cy, el.x1, el.y1, el.x2, el.y2) <= thresholdSq;
    }
    // Check perimeter edges of rect / triangle / ellipse bounding box
    const { x, y, width, height } = bounds;
    return (
      distanceToSegmentSq(cx, cy, x, y, x + width, y) <= thresholdSq ||
      distanceToSegmentSq(cx, cy, x + width, y, x + width, y + height) <= thresholdSq ||
      distanceToSegmentSq(cx, cy, x + width, y + height, x, y + height) <= thresholdSq ||
      distanceToSegmentSq(cx, cy, x, y + height, x, y) <= thresholdSq
    );
  }

  return true;
}

export function eraseElementsAtPoint(
  elements: BoardElement[],
  cx: number,
  cy: number,
  radius: number,
  zoneIndex?: number,
): BoardElement[] {
  let changed = false;
  const next = elements.filter((el) => {
    if (zoneIndex !== undefined && (el.type === 'stroke' || el.type === 'shape')) {
      if (el.zoneIndex !== undefined && el.zoneIndex !== zoneIndex) {
        return true;
      }
    }
    const hit = doesCircleHitElement(el, cx, cy, radius);
    if (hit) changed = true;
    return !hit;
  });
  return changed ? next : elements;
}

export function normalizeRect(x1: number, y1: number, x2: number, y2: number): RectBounds {
  return {
    x: Math.min(x1, x2),
    y: Math.min(y1, y2),
    width: Math.abs(x2 - x1),
    height: Math.abs(y2 - y1),
  };
}

export function hitTestElementsInRect(elements: BoardElement[], rect: RectBounds): string[] {
  const ids: string[] = [];
  for (const el of elements) {
    if (isElementLocked(el)) continue;
    if (rectsIntersect(getElementBounds(el), rect)) {
      ids.push(el.id);
    }
  }
  return ids;
}

export function translateElements(
  elements: BoardElement[],
  selectedIds: Set<string>,
  dx: number,
  dy: number,
): BoardElement[] {
  if (selectedIds.size === 0 || (dx === 0 && dy === 0)) return elements;
  return elements.map((el) => {
    if (!selectedIds.has(el.id) || isElementLocked(el)) return el;
    switch (el.type) {
      case 'stroke':
        return {
          ...el,
          points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy, pressure: p.pressure })),
        };
      case 'shape':
        return {
          ...el,
          x1: el.x1 + dx,
          y1: el.y1 + dy,
          x2: el.x2 + dx,
          y2: el.y2 + dy,
        };
      case 'text':
      case 'image':
        return { ...el, x: el.x + dx, y: el.y + dy };
    }
  });
}
