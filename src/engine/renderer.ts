import getStroke from 'perfect-freehand';
import { getElementBounds } from './geometry';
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
  'paper-warm': '#FAF7F0',
  white: '#FFFFFF',
  transparent: 'rgba(0, 0, 0, 0)',
};

export function isDarkTheme(theme: BackgroundTheme): boolean {
  return theme === 'chalk-green' || theme === 'chalk-dark';
}

const strokePathCache = new WeakMap<StrokeElement, Path2D>();
const imageCache = new Map<string, HTMLImageElement>();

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

export function drawBackgroundAndPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  theme: BackgroundTheme,
  pattern: GridPattern,
  vp: ViewportTransform,
): void {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (theme === 'transparent') {
    ctx.clearRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  ctx.fillStyle = THEME_COLORS[theme];
  ctx.fillRect(0, 0, width, height);

  if (pattern === 'none') {
    ctx.restore();
    return;
  }

  const dark = isDarkTheme(theme);
  const lineCol = dark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(25, 45, 75, 0.13)';
  const accentCol = dark ? 'rgba(255, 130, 130, 0.28)' : 'rgba(220, 60, 60, 0.30)';
  const axisCol = dark ? 'rgba(255, 255, 255, 0.48)' : 'rgba(20, 30, 45, 0.55)';

  const step = 44 * vp.scale;
  if (step >= 10) {
    const startX = ((vp.panX % step) + step) % step;
    const startY = ((vp.panY % step) + step) % step;

    ctx.lineWidth = 1;
    ctx.strokeStyle = lineCol;

    if (pattern === 'grid' || pattern === 'axes') {
      ctx.beginPath();
      for (let x = startX; x < width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = startY; y < height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    } else if (pattern === 'ruled') {
      ctx.beginPath();
      for (let y = startY; y < height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    } else if (pattern === 'english-4line') {
      const band = step * 2.2;
      const bandStart = ((vp.panY % band) + band) % band - band;
      for (let base = bandStart; base < height + band; base += band) {
        const sub = band * 0.22;
        ctx.strokeStyle = lineCol;
        ctx.beginPath();
        ctx.moveTo(0, base);
        ctx.lineTo(width, base);
        ctx.moveTo(0, base + sub);
        ctx.lineTo(width, base + sub);
        ctx.moveTo(0, base + sub * 3);
        ctx.lineTo(width, base + sub * 3);
        ctx.stroke();

        ctx.strokeStyle = accentCol;
        ctx.beginPath();
        ctx.moveTo(0, base + sub * 2);
        ctx.lineTo(width, base + sub * 2);
        ctx.stroke();
      }
    }
  }

  if (pattern === 'axes') {
    const originX = width * 0.5 + vp.panX;
    const originY = height * 0.5 + vp.panY;
    ctx.strokeStyle = axisCol;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, originY);
    ctx.lineTo(width, originY);
    ctx.moveTo(originX, 0);
    ctx.lineTo(originX, height);
    ctx.stroke();
  }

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
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 6), y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 6), y2 - head * Math.sin(angle + Math.PI / 6));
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
    if (el.tool === 'highlighter') {
      ctx.globalCompositeOperation = 'source-over';
    }
    const path = useCache
      ? getCachedStrokePath(el)
      : (() => {
          const d = buildSmoothStrokeSvgPath(el);
          return d ? new Path2D(d) : null;
        })();
    if (path) ctx.fill(path);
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
    let img = imageCache.get(el.dataUrl);
    if (!img) {
      img = new Image();
      img.onload = () => onAsyncImageReady?.();
      img.src = el.dataUrl;
      imageCache.set(el.dataUrl, img);
    }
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
  const dpr = window.devicePixelRatio || 1;
  ctx.save();
  ctx.scale(dpr, dpr);

  drawBackgroundAndPattern(ctx, width, height, overrideBg ?? page.background, page.pattern, vp);

  ctx.save();
  ctx.translate(vp.panX, vp.panY);
  ctx.scale(vp.scale, vp.scale);

  for (const el of page.elements) {
    drawElement(ctx, el, onAsyncImageReady, true);
    if (selectedIds.has(el.id)) {
      const b: RectBounds = getElementBounds(el);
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
