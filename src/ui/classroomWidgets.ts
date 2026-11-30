// Clean modular Classroom Widgets & Geometry Instruments overlay renderer (used in v0.3)
import {
  computeCompassArcPoints,
  measureAngleDegrees,
  type CompassState,
  type ProtractorState,
  type RulerState,
} from '../engine/tools';
import { t } from '../i18n/translations';
import type { LanguageCode, StrokeElement } from '../engine/types';
import { createId } from '../engine/store';

export interface ActiveInstruments {
  ruler: RulerState | null;
  protractor: ProtractorState | null;
  compass: CompassState | null;
  spotlight: { x: number; y: number; r: number } | null;
  curtainY: number | null; // Height covered from current curtain top
}

export function drawClassroomInstruments(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  inst: ActiveInstruments,
): void {
  // 1. Screen Curtain (reveals board gradually top-to-bottom)
  if (inst.curtainY !== null) {
    ctx.save();
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0, inst.curtainY, width, height - inst.curtainY);
    ctx.fillStyle = '#10B981';
    ctx.beginPath();
    ctx.roundRect(width * 0.5 - 48, inst.curtainY - 8, 96, 16, 8);
    ctx.fill();
    ctx.restore();
  }

  // 2. Spotlight (dims everything except circular focus beam)
  if (inst.spotlight) {
    const { x, y, r } = inst.spotlight;
    ctx.save();
    ctx.fillStyle = 'rgba(8, 12, 18, 0.84)';
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    ctx.arc(x, y, r, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Magnetic Ruler
  if (inst.ruler) {
    const { x, y, length, thickness, angleRad } = inst.ruler;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);

    const hw = length * 0.5;
    const hh = thickness * 0.5;

    ctx.fillStyle = 'rgba(241, 245, 249, 0.90)';
    ctx.strokeStyle = '#0EA5E9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-hw, -hh, length, thickness, 8);
    ctx.fill();
    ctx.stroke();

    // Centimeter ticks along top magnetic edge
    ctx.strokeStyle = '#0F172A';
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 10px system-ui, sans-serif';
    const pxPerCm = 20;
    const totalCm = Math.floor((length - 24) / pxPerCm);
    const startX = -(totalCm * pxPerCm) * 0.5;

    for (let mm = 0; mm <= totalCm * 2; mm++) {
      const tx = startX + mm * (pxPerCm * 0.5);
      const isCm = mm % 2 === 0;
      const tickH = isCm ? 14 : 8;
      ctx.beginPath();
      ctx.moveTo(tx, -hh);
      ctx.lineTo(tx, -hh + tickH);
      ctx.stroke();
      if (isCm && mm / 2 % 2 === 0) {
        ctx.fillText(String(mm / 2), tx - 4, -hh + 25);
      }
    }

    // Angle readout badge + rotate handle on right end, close button on left
    const deg = Math.round(((angleRad * 180) / Math.PI) % 360);
    ctx.fillStyle = '#0284C7';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(`${deg}°`, -14, 12);

    // Rotate handle circle at (+hw - 20, 0)
    ctx.beginPath();
    ctx.arc(hw - 20, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#0EA5E9';
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('↻', hw - 25, 4);

    // Close circle at (-hw + 20, 0)
    ctx.beginPath();
    ctx.arc(-hw + 20, 0, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.fillText('✕', -hw + 15, 4);

    ctx.restore();
  }

  // 4. Interactive Protractor
  if (inst.protractor) {
    const { x, y, radius, angleRad, rayAngleDeg } = inst.protractor;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angleRad);

    ctx.fillStyle = 'rgba(241, 245, 249, 0.88)';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, radius, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Degree tick marks (0..180)
    ctx.strokeStyle = '#1E293B';
    ctx.fillStyle = '#1E293B';
    ctx.font = '600 10px system-ui, sans-serif';
    for (let deg = 0; deg <= 180; deg += 5) {
      const a = Math.PI - (deg * Math.PI) / 180;
      const inner = deg % 10 === 0 ? radius - 16 : radius - 8;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, -Math.sin((deg * Math.PI) / 180) * inner);
      ctx.lineTo(Math.cos(a) * radius, -Math.sin((deg * Math.PI) / 180) * radius);
      ctx.stroke();

      if (deg % 30 === 0) {
        const lx = Math.cos(a) * (radius - 30);
        const ly = -Math.sin((deg * Math.PI) / 180) * (radius - 30);
        ctx.fillText(`${deg}°`, lx - 10, ly + 4);
      }
    }

    // Measurement ray + handle
    const rayRad = (rayAngleDeg * Math.PI) / 180;
    const rx = Math.cos(rayRad) * (radius + 14);
    const ry = -Math.sin(rayRad) * (radius + 14);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(rx, ry);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(rx, ry, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();

    ctx.fillStyle = '#6D28D9';
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillText(`${rayAngleDeg.toFixed(1)}°`, -22, -26);

    // Close button at (-radius + 24, -18)
    ctx.beginPath();
    ctx.arc(-radius + 24, -18, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('✕', -radius + 19, -14);

    ctx.restore();
  }

  // 5. Interactive Compass
  if (inst.compass) {
    const { cx, cy, radius, angleRad } = inst.compass;
    const penX = cx + Math.cos(angleRad) * radius;
    const penY = cy + Math.sin(angleRad) * radius;
    const hingeX = (cx + penX) * 0.5;
    const hingeY = Math.min(cy, penY) - 65;

    ctx.save();
    // Guide dashed circle
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Compass legs
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(hingeX, hingeY);
    ctx.lineTo(penX, penY);
    ctx.stroke();

    // Center needle (draggable) + Close badge above hinge + Pen tip (draggable to draw arc!)
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fillStyle = '#38BDF8';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(penX, penY, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#10B981';
    ctx.fill();
    ctx.fillStyle = '#042F1A';
    ctx.font = '800 11px sans-serif';
    ctx.fillText('✒', penX - 5, penY + 4);

    ctx.beginPath();
    ctx.arc(hingeX, hingeY, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#EF4444';
    ctx.fill();
    ctx.fillStyle = '#FFF';
    ctx.fillText('✕', hingeX - 4, hingeY + 4);

    ctx.restore();
  }
}

export function buildCompassStroke(
  cx: number,
  cy: number,
  radius: number,
  startRad: number,
  endRad: number,
  color: string,
  size: number,
  scale: number,
  panX: number,
  panY: number,
): StrokeElement {
  const screenPts = computeCompassArcPoints(cx, cy, radius, startRad, endRad);
  return {
    id: createId('compass-arc'),
    type: 'stroke',
    tool: 'pen',
    color,
    size,
    opacity: 1,
    points: screenPts.map((p) => ({
      x: (p.x - panX) / scale,
      y: (p.y - panY) / scale,
      pressure: 0.6,
    })),
  };
}

export function mountClassroomTimerWidget(
  container: HTMLElement,
  lang: LanguageCode,
): void {
  const existing = container.querySelector('.timer-widget');
  if (existing) {
    existing.remove();
    return;
  }

  let totalSec = 300;
  let running = false;
  let intervalId: ReturnType<typeof setInterval> | null = null;

  const widget = document.createElement('div');
  widget.className = 'floating-widget timer-widget';

  const playChime = () => {
    try {
      const ac = new AudioContext();
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = 'sine';
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.25, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + 0.8);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + 0.8);
    } catch {
      // Audio optional
    }
  };

  const render = () => {
    const mins = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const secs = String(totalSec % 60).padStart(2, '0');
    widget.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-size:12px;font-weight:700;color:#94a3b8;">⏱ ${t(lang, 'timer')}</span>
        <button class="close-icon-btn" style="width:28px;height:28px;font-size:13px;" data-close>✕</button>
      </div>
      <div style="font-size:40px;font-weight:800;text-align:center;font-variant-numeric:tabular-nums;letter-spacing:1px;margin:4px 0 10px;">
        ${mins}:${secs}
      </div>
      <div style="display:flex;gap:6px;justify-content:center;">
        <button class="action-chip" style="min-height:38px;padding:4px 10px;" data-add="-60">-1m</button>
        <button class="action-chip selected" style="min-height:38px;padding:4px 14px;" data-toggle>${running ? '⏸' : '▶'}</button>
        <button class="action-chip" style="min-height:38px;padding:4px 10px;" data-add="60">+1m</button>
        <button class="action-chip" style="min-height:38px;padding:4px 10px;" data-reset>↺</button>
      </div>
    `;

    widget.querySelector('[data-close]')?.addEventListener('click', () => {
      if (intervalId) clearInterval(intervalId);
      widget.remove();
    });
    widget.querySelectorAll<HTMLButtonElement>('[data-add]').forEach((b) => {
      b.addEventListener('click', () => {
        totalSec = Math.max(0, totalSec + Number(b.dataset.add));
        render();
      });
    });
    widget.querySelector('[data-reset]')?.addEventListener('click', () => {
      running = false;
      if (intervalId) clearInterval(intervalId);
      totalSec = 300;
      render();
    });
    widget.querySelector('[data-toggle]')?.addEventListener('click', () => {
      running = !running;
      if (running) {
        intervalId = setInterval(() => {
          if (totalSec > 0) {
            totalSec -= 1;
            render();
            if (totalSec === 0) {
              running = false;
              if (intervalId) clearInterval(intervalId);
              playChime();
              render();
            }
          }
        }, 1000);
      } else if (intervalId) {
        clearInterval(intervalId);
      }
      render();
    });
  };

  render();
  container.appendChild(widget);
}

export function mountRandomStudentWidget(
  container: HTMLElement,
  lang: LanguageCode,
): void {
  const existing = container.querySelector('.random-widget');
  if (existing) {
    existing.remove();
    return;
  }

  let maxStudents = Number(localStorage.getItem('opennode_class_size') || '28');
  let picked: number | null = null;

  const widget = document.createElement('div');
  widget.className = 'floating-widget random-widget';
  widget.style.top = '200px';

  const render = () => {
    widget.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
        <span style="font-size:12px;font-weight:700;color:#94a3b8;">🎲 ${t(lang, 'randomPicker')} (1–${maxStudents})</span>
        <button class="close-icon-btn" style="width:28px;height:28px;font-size:13px;" data-close>✕</button>
      </div>
      <div style="font-size:44px;font-weight:900;text-align:center;color:#34d399;margin:6px 0 10px;">
        ${picked !== null ? `#${picked}` : '—'}
      </div>
      <div style="display:flex;gap:6px;justify-content:center;">
        <button class="action-chip" style="min-height:38px;padding:4px 10px;" data-cnt="-1">−</button>
        <button class="action-chip selected" style="min-height:38px;padding:4px 16px;" data-spin>🎲 Pick</button>
        <button class="action-chip" style="min-height:38px;padding:4px 10px;" data-cnt="1">+</button>
      </div>
    `;

    widget.querySelector('[data-close]')?.addEventListener('click', () => widget.remove());
    widget.querySelectorAll<HTMLButtonElement>('[data-cnt]').forEach((b) => {
      b.addEventListener('click', () => {
        maxStudents = Math.max(2, Math.min(60, maxStudents + Number(b.dataset.cnt)));
        localStorage.setItem('opennode_class_size', String(maxStudents));
        render();
      });
    });
    widget.querySelector('[data-spin]')?.addEventListener('click', () => {
      picked = Math.floor(Math.random() * maxStudents) + 1;
      render();
    });
  };

  render();
  container.appendChild(widget);
}

export { measureAngleDegrees };
