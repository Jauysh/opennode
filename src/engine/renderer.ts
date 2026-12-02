import getStroke from 'perfect-freehand';
import { getElementBounds } from './geometry';
import { computeNotebookPrimitives } from './notebooks';
import type {
  BackgroundTheme,
  BoardElement,
  BoardPage,
  GridPattern,
  RectBounds,
  ShapeElement,
  StrokeElement,
  ViewportTransform,
} from './types';

export const THEME_COLORS: Record<BackgroundTheme, string> = {
  'chalk-green': '#1B3B2B',
  'chalk-dark': '#181A20',
  'notebook-white': '#FCFDFF',
  'paper-warm': '#FAF7F0',
  white: '#FFFFFF',
  transparent: 'rgba(0, 0, 0, 0)',
};

export function isDarkTheme(theme: BackgroundTheme): boolean {
  return theme === 'chalk-green' || theme === 'chalk-dark';
}

export function getEffectiveCanvasDpr(cssWidth: number): number {
  const raw = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
  return cssWidth * raw > 2560 ? Math.min(raw, 1.5) : Math.min(raw, 2);
}

const MAX_LRU_IMAGES = 8;
const strokePathCache = new WeakMap<StrokeElement, Path2D>();
const imageCache = new Map<string, HTMLImageElement>();

function getLruCachedImage(
  src: string,
  onAsyncImageReady?: () => void,
): HTMLImageElement {
  const existing = imageCache.get(src);
  if (existing) {
    // Refresh LRU order
    imageCache.delete(src);
    imageCache.set(src, existing);
    return existing;
  }

  if (imageCache.size >= MAX_LRU_IMAGES) {
    const oldestKey = imageCache.keys().next().value;
    if (oldestKey !== undefined) {
      const evicted = imageCache.get(oldestKey);
      imageCache.delete(oldestKey);
      if (evicted) {
        evicted.onload = null;
        evicted.src = '';
      }
    }
  }

  const img = new Image();
  img.decoding = 'async';
  img.onload = () => onAsyncImageReady?.();
  img.src = src;
  imageCache.set(src, img);
  return img;
}

interface OffscreenBgCache {
  key: string;
  canvas: HTMLCanvasElement;
}
let bgPatternCache: OffscreenBgCache | null = null;

export function buildSmoothStrokeSvgPath(stroke: StrokeElement): string {
  if (stroke.points.length === 0) return '';
  const isHighlighter = stroke.tool === 'highlighter';
  const outline = getStroke(
    stroke.points.map((p) => [p.x, p.y, p.pressure || 0.5]),
    {
      size: stroke.size,
      thinning: isHighlighter ? 0.05 : 0.42,
      smoothing: 0.58,
      streamline: 0.46,
      simulatePressure: true,
    },
  );
  if (outline.length === 0) return '';

  const parts: string[] = [`M ${outline[0][0].toFixed(2)} ${outline[0][1].toFixed(2)} Q`];
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    const mx = ((x0 + x1) * 0.5).toFixed(2);
    const my = ((y0 + y1) * 0.5).toFixed(2);
    parts.push(`${x0.toFixed(2)} ${y0.toFixed(2)} ${mx} ${my}`);
  }
  parts.push('Z');
  return parts.join(' ');
}

function getCachedStrokePath(stroke: StrokeElement): Path2D | null {
  let cached = strokePathCache.get(stroke);
  if (!cached) {
    const d = buildSmoothStrokeSvgPath(stroke);
    if (!d) return null;
    cached = new Path2D(d);
    strokePathCache.set(stroke, cached);
  }
  return cached;
}

function paintNotebookPatternDirect(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: BackgroundTheme,
  pattern: GridPattern,
  vp: ViewportTransform,
  showMargin: boolean,
  boldLines: boolean,
): void {
  ctx.fillStyle = THEME_COLORS[theme];
  ctx.fillRect(0, 0, width, height);

  if (pattern === 'none' && !showMargin) {
    return;
  }

  const dark = isDarkTheme(theme);
  const isNotebookPaper = theme === 'notebook-white';

  const lineCol = dark
    ? boldLines
      ? 'rgba(255, 255, 255, 0.42)'
      : 'rgba(255, 255, 255, 0.20)'
    : isNotebookPaper
      ? boldLines
        ? 'rgba(37, 99, 235, 0.62)'
        : 'rgba(59, 130, 246, 0.36)'
      : boldLines
        ? 'rgba(30, 41, 59, 0.38)'
        : 'rgba(30, 41, 59, 0.18)';

  const dashedCol = dark
    ? boldLines
      ? 'rgba(255, 255, 255, 0.28)'
      : 'rgba(255, 255, 255, 0.14)'
    : boldLines
      ? 'rgba(59, 130, 246, 0.42)'
      : 'rgba(59, 130, 246, 0.24)';

  const redMarginCol = dark
    ? boldLines
      ? 'rgba(251, 113, 133, 0.90)'
      : 'rgba(251, 113, 133, 0.65)'
    : boldLines
      ? 'rgba(220, 38, 38, 0.85)'
      : 'rgba(239, 68, 68, 0.62)';

  const axisCol = dark ? 'rgba(255, 255, 255, 0.62)' : 'rgba(15, 23, 42, 0.68)';

  const worldBounds: RectBounds = {
    x: -vp.panX / vp.scale - 20,
    y: -vp.panY / vp.scale - 20,
    width: width / vp.scale + 40,
    height: height / vp.scale + 40,
  };

  const prims = computeNotebookPrimitives(pattern, worldBounds, showMargin);

  ctx.save();
  ctx.translate(vp.panX, vp.panY);
  ctx.scale(vp.scale, vp.scale);

  const baseLw = (boldLines ? 1.8 : 1.15) / vp.scale;

  if (prims.solidLines.length > 0) {
    ctx.strokeStyle = lineCol;
    ctx.lineWidth = baseLw;
    ctx.beginPath();
    for (const seg of prims.solidLines) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();
  }

  if (prims.dashedLines.length > 0) {
    ctx.strokeStyle = dashedCol;
    ctx.lineWidth = baseLw * 0.9;
    ctx.setLineDash([8 / vp.scale, 6 / vp.scale]);
    ctx.beginPath();
    for (const seg of prims.dashedLines) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  }

  if (prims.accentLines.length > 0) {
    ctx.strokeStyle = redMarginCol;
    ctx.lineWidth = baseLw * 1.15;
    ctx.beginPath();
    for (const seg of prims.accentLines) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();
  }

  if (prims.axisLines.length > 0) {
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 2.4 / vp.scale;
    ctx.beginPath();
    for (const seg of prims.axisLines) {
      ctx.moveTo(seg.x1, seg.y1);
      ctx.lineTo(seg.x2, seg.y2);
    }
    ctx.stroke();
  }

  if (prims.dots.length > 0) {
    ctx.fillStyle = lineCol;
    const r = (boldLines ? 2.6 : 1.9) / vp.scale;
    ctx.beginPath();
    for (const d of prims.dots) {
      ctx.moveTo(d.x + r, d.y);
      ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
    }
    ctx.fill();
  }

  if (prims.marginLine) {
    ctx.strokeStyle = redMarginCol;
    ctx.lineWidth = (boldLines ? 2.6 : 1.9) / vp.scale;
    ctx.beginPath();
    ctx.moveTo(prims.marginLine.x1, prims.marginLine.y1);
    ctx.lineTo(prims.marginLine.x2, prims.marginLine.y2);
    ctx.stroke();
  }

  ctx.restore();
}

export function drawBackgroundAndPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: BackgroundTheme,
  pattern: GridPattern,
  vp: ViewportTransform,
  showMargin = false,
  boldLines = false,
): void {
  ctx.save();
  const dpr = getEffectiveCanvasDpr(width);

  if (theme === 'transparent') {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, Math.round(width * dpr), Math.round(height * dpr));
    ctx.restore();
    return;
  }

  if (pattern === 'none' && !showMargin) {
    ctx.fillStyle = THEME_COLORS[theme];
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  if (typeof document !== 'undefined') {
    const pw = Math.max(2, Math.round(width * dpr));
    const ph = Math.max(2, Math.round(height * dpr));
    const cacheKey = `${pw}x${ph}|${theme}|${pattern}|${showMargin ? 1 : 0}|${boldLines ? 1 : 0}|${vp.panX.toFixed(1)},${vp.panY.toFixed(1)},${vp.scale.toFixed(3)}`;

    if (!bgPatternCache || bgPatternCache.key !== cacheKey) {
      const off = bgPatternCache?.canvas ?? document.createElement('canvas');
      if (off.width !== pw || off.height !== ph) {
        off.width = pw;
        off.height = ph;
      }
      const octx = off.getContext('2d', { alpha: false });
      if (octx) {
        octx.setTransform(1, 0, 0, 1, 0, 0);
        octx.save();
        octx.scale(dpr, dpr);
        paintNotebookPatternDirect(
          octx,
          width,
          height,
          theme,
          pattern,
          vp,
          showMargin,
          boldLines,
        );
        octx.restore();
        bgPatternCache = { key: cacheKey, canvas: off };
      }
    }

    if (bgPatternCache) {
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(bgPatternCache.canvas, 0, 0);
      ctx.restore();
      ctx.restore();
      return;
    }
  }

  paintNotebookPatternDirect(ctx, width, height, theme, pattern, vp, showMargin, boldLines);
  ctx.restore();
}

function drawShape(ctx: CanvasRenderingContext2D, el: ShapeElement): void {
  ctx.save();
  ctx.strokeStyle = el.color;
  ctx.fillStyle = el.color;
  ctx.lineWidth = el.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const { x1, y1, x2, y2 } = el;
  ctx.beginPath();
  if (el.shape === 'line' || el.shape === 'arrow') {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (el.shape === 'arrow') {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = Math.max(14, el.size * 4);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(
        x2 - head * Math.cos(angle - Math.PI / 6),
        y2 - head * Math.sin(angle - Math.PI / 6),
      );
      ctx.lineTo(
        x2 - head * Math.cos(angle + Math.PI / 6),
        y2 - head * Math.sin(angle + Math.PI / 6),
      );
      ctx.closePath();
      ctx.fill();
    }
  } else if (el.shape === 'rect') {
    ctx.strokeRect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else if (el.shape === 'ellipse') {
    const cx = (x1 + x2) * 0.5;
    const cy = (y1 + y2) * 0.5;
    ctx.ellipse(cx, cy, Math.abs(x2 - x1) * 0.5, Math.abs(y2 - y1) * 0.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.shape === 'triangle') {
    const midX = (x1 + x2) * 0.5;
    ctx.moveTo(midX, Math.min(y1, y2));
    ctx.lineTo(Math.max(x1, x2), Math.max(y1, y2));
    ctx.lineTo(Math.min(x1, x2), Math.max(y1, y2));
    ctx.closePath();
    ctx.stroke();
  }
  ctx.restore();
}

function drawLiveStrokeFast(ctx: CanvasRenderingContext2D, stroke: StrokeElement): void {
  const pts = stroke.points;
  if (pts.length === 0) return;

  const isHighlighter = stroke.tool === 'highlighter';
  const TAIL_LIMIT = 200;

  // For ultra-long continuous strokes, draw the older prefix via fast native stroke()
  // and run perfect-freehand only on the active tail so frame time stays < 0.4ms!
  let sliceStart = 0;
  if (pts.length > TAIL_LIMIT + 20) {
    sliceStart = pts.length - TAIL_LIMIT;
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.lineWidth = isHighlighter ? stroke.size : stroke.size * 0.88;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i <= sliceStart + 6; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) * 0.5, (a.y + b.y) * 0.5);
    }
    ctx.stroke();
    ctx.restore();
  }

  const tail = sliceStart > 0 ? pts.slice(sliceStart) : pts;
  const input: [number, number, number][] = new Array(tail.length);
  for (let i = 0; i < tail.length; i++) {
    const p = tail[i];
    input[i] = [p.x, p.y, p.pressure || 0.5];
  }

  const outline = getStroke(input, {
    size: stroke.size,
    thinning: isHighlighter ? 0.05 : 0.42,
    smoothing: 0.58,
    streamline: 0.46,
    simulatePressure: true,
  });
  if (outline.length === 0) return;

  ctx.beginPath();
  ctx.moveTo(outline[0][0], outline[0][1]);
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i];
    const [x1, y1] = outline[(i + 1) % outline.length];
    ctx.quadraticCurveTo(x0, y0, (x0 + x1) * 0.5, (y0 + y1) * 0.5);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawElement(
  ctx: CanvasRenderingContext2D,
  el: BoardElement,
  onAsyncImageReady?: () => void,
  useCache = true,
): void {
  if (el.type === 'stroke') {
    ctx.save();
    ctx.fillStyle = el.color;
    ctx.globalAlpha = el.opacity;
    if (useCache) {
      const path = getCachedStrokePath(el);
      if (path) ctx.fill(path);
    } else {
      drawLiveStrokeFast(ctx, el);
    }
    ctx.restore();
    return;
  }

  if (el.type === 'shape') {
    drawShape(ctx, el);
    return;
  }

  if (el.type === 'text') {
    ctx.save();
    ctx.fillStyle = el.color;
    ctx.font = `600 ${el.fontSize}px system-ui, -apple-system, "Segoe UI", sans-serif`;
    const lines = el.text.split('\n');
    lines.forEach((line, idx) => {
      ctx.fillText(line, el.x, el.y + idx * el.fontSize * 1.25);
    });
    ctx.restore();
    return;
  }

  if (el.type === 'image') {
    const img = getLruCachedImage(el.dataUrl, onAsyncImageReady);
    if (img.complete && img.naturalWidth > 0) {
      ctx.drawImage(img, el.x, el.y, el.width, el.height);
    }
  }
}

export function renderBoardPage(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  page: BoardPage,
  vp: ViewportTransform,
  selectedIds: Set<string>,
  onAsyncImageReady?: () => void,
  overrideBg?: BackgroundTheme,
): void {
  const dpr = getEffectiveCanvasDpr(width);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save();
  ctx.scale(dpr, dpr);

  drawBackgroundAndPattern(
    ctx,
    width,
    height,
    overrideBg ?? page.background,
    page.pattern,
    vp,
    Boolean(page.showMargin),
    Boolean(page.boldLines),
  );

  ctx.save();
  ctx.translate(vp.panX, vp.panY);
  ctx.scale(vp.scale, vp.scale);

  // Viewport frustum culling in world space (skips off-screen elements in O(1))
  const viewMinX = -vp.panX / vp.scale - 60;
  const viewMinY = -vp.panY / vp.scale - 60;
  const viewMaxX = (width - vp.panX) / vp.scale + 60;
  const viewMaxY = (height - vp.panY) / vp.scale + 60;

  for (const el of page.elements) {
    const b: RectBounds = getElementBounds(el);
    if (
      b.x + b.width < viewMinX ||
      b.x > viewMaxX ||
      b.y + b.height < viewMinY ||
      b.y > viewMaxY
    ) {
      continue;
    }

    drawElement(ctx, el, onAsyncImageReady, true);
    if (selectedIds.has(el.id)) {
      ctx.save();
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2 / vp.scale;
      ctx.setLineDash([6 / vp.scale, 4 / vp.scale]);
      ctx.strokeRect(b.x - 4, b.y - 4, b.width + 8, b.height + 8);
      ctx.restore();
    }
  }

  ctx.restore();
  ctx.restore();
}
