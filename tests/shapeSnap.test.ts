import { describe, expect, it } from 'vitest';
import { recognizeHeldShape } from '../src/engine/shapeSnap';
import type { StrokePoint } from '../src/engine/types';

function makePt(x: number, y: number): StrokePoint {
  return { x, y, pressure: 0.5 };
}

describe('Smart Hold-to-Shape Recognizer (0.4s dwell)', () => {
  it('snaps a hand-drawn nearly-horizontal line to a clean straight horizontal line', () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 20; i++) {
      pts.push(makePt(100 + i * 15, 200 + Math.sin(i * 0.4) * 2.5));
    }
    const res = recognizeHeldShape(pts, '#FFFFFF', 4);
    expect(res).not.toBeNull();
    expect(res?.shape).toBe('line');
    expect(res?.y1).toBeCloseTo(res!.y2, 1);
  });

  it('recognizes a hand-drawn circle and snaps it to an exact equal-radius circle', () => {
    const pts: StrokePoint[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      pts.push(makePt(300 + Math.cos(a) * 92, 300 + Math.sin(a) * 86));
    }
    const res = recognizeHeldShape(pts, '#FACC15', 4);
    expect(res).not.toBeNull();
    expect(res?.shape).toBe('ellipse');
    const w = Math.abs(res!.x2 - res!.x1);
    const h = Math.abs(res!.y2 - res!.y1);
    expect(w).toBeCloseTo(h, 1);
  });

  it('recognizes a hand-drawn rectangle and triangle accurately', () => {
    const rectPts: StrokePoint[] = [];
    for (let t = 0; t <= 10; t++) rectPts.push(makePt(100 + t * 20, 100));
    for (let t = 1; t <= 10; t++) rectPts.push(makePt(300, 100 + t * 14));
    for (let t = 1; t <= 10; t++) rectPts.push(makePt(300 - t * 20, 240));
    for (let t = 1; t <= 10; t++) rectPts.push(makePt(100, 240 - t * 14));

    const rectShape = recognizeHeldShape(rectPts, '#FFFFFF', 4);
    expect(rectShape?.shape).toBe('rect');

    const triPts: StrokePoint[] = [];
    for (let t = 0; t <= 10; t++) triPts.push(makePt(200 + t * 10, 100 + t * 18));
    for (let t = 1; t <= 10; t++) triPts.push(makePt(300 - t * 20, 280));
    for (let t = 1; t <= 10; t++) triPts.push(makePt(100 + t * 10, 280 - t * 18));

    const triShape = recognizeHeldShape(triPts, '#FFFFFF', 4);
    expect(triShape?.shape).toBe('triangle');
  });

  it('does NOT misclassify cursive S-waves or open handwriting strokes', () => {
    const sWave: StrokePoint[] = [];
    for (let i = 0; i <= 30; i++) {
      sWave.push(makePt(100 + i * 8, 200 + Math.sin(i * 0.35) * 65));
    }
    expect(recognizeHeldShape(sWave, '#FFFFFF', 4)).toBeNull();
  });
});
