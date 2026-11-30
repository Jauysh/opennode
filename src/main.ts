import './styles/main.css';
import { EphemeralClassroomSession } from './classroom/session';
import {
  eraseElementsAtPoint,
  hitTestElementsInRect,
  normalizeRect,
  translateElements,
} from './engine/geometry';
import {
  classifyPointerGesture,
  computeTwoFingerTransform,
  screenToWorld,
} from './engine/gestures';
import { drawElement, isDarkTheme, renderBoardPage } from './engine/renderer';
import { BoardStore, createId } from './engine/store';
import type {
  ActiveTool,
  BackgroundTheme,
  GridPattern,
  LanguageCode,
  RectBounds,
  ShapeElement,
  ShapeKind,
  StrokeElement,
  ViewportTransform,
} from './engine/types';
import { t } from './i18n/translations';
import { exportDocumentToPdfBytes, importPdfPagesAsImages } from './pdf/pdfService';
import {
  isTauriRuntime,
  loadCrashSafeAutosave,
  saveCrashSafeAutosave,
  triggerBrowserDownload,
} from './storage/autosave';
import { openClassroomModal } from './ui/classroomModal';
import { ICONS } from './ui/icons';

const CHALK_PALETTE = ['#FFFFFF', '#FACC15', '#38BDF8', '#FB7185', '#4ADE80', '#1E293B'];
const PEN_SIZES = [3, 5, 9, 14];

type PopoverKind = 'menu' | 'pen' | 'eraser' | 'shapes' | 'backgrounds' | 'pages' | null;

interface ActivePointerState {
  pointerId: number;
  clientX: number;
  clientY: number;
  mode: 'ink' | 'palm-erase' | 'eraser' | 'shape' | 'lasso-box' | 'lasso-move' | 'touch-pan';
  eraserRadius?: number;
  stroke?: StrokeElement;
  shape?: ShapeElement;
  startWorldX: number;
  startWorldY: number;
  lastWorldX: number;
  lastWorldY: number;
}

class OpenNodeApp {
  private store = new BoardStore();
  private classroomSession = new EphemeralClassroomSession();
  private lang: LanguageCode = (localStorage.getItem('opennode_lang') as LanguageCode) || 'ro';
  private dockSwapped = localStorage.getItem('opennode_swapped') === '1';

  private tool: ActiveTool = 'pen';
  private penColor = '#FFFFFF';
  private penSize = 4;
  private highlighterColor = '#FACC15';
  private eraserRadius = 28;
  private shapeKind: ShapeKind = 'line';
  private popover: PopoverKind = null;

  private viewport: ViewportTransform = { panX: 0, panY: 0, scale: 1 };
  private selectedIds = new Set<string>();
  private lassoRect: RectBounds | null = null;
  private activeEraserIndicator: { x: number; y: number; r: number } | null = null;
  private pointers = new Map<number, ActivePointerState>();
  private twoFingerPrev: { a: { x: number; y: number }; b: { x: number; y: number } } | null = null;

  private rootEl!: HTMLElement;
  private boardCanvas!: HTMLCanvasElement;
  private liveCanvas!: HTMLCanvasElement;
  private boardCtx!: CanvasRenderingContext2D;
  private liveCtx!: CanvasRenderingContext2D;
  private uiLayer!: HTMLElement;
  private popoverEl: HTMLElement | null = null;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;

  async mount(target: HTMLElement): Promise<void> {
    const recovered = await loadCrashSafeAutosave();
    if (recovered && recovered.pages.length > 0) {
      this.store = new BoardStore(recovered);
    }

    target.innerHTML = `
      <div class="board-root">
        <canvas class="board-canvas"></canvas>
        <canvas class="live-canvas"></canvas>
        <div class="ui-shell"></div>
      </div>
    `;

    this.rootEl = target.querySelector('.board-root')!;
    this.boardCanvas = target.querySelector('.board-canvas')!;
    this.liveCanvas = target.querySelector('.live-canvas')!;
    this.uiLayer = target.querySelector('.ui-shell')!;

    this.boardCtx =
      this.boardCanvas.getContext('2d', { desynchronized: true }) ||
      this.boardCanvas.getContext('2d')!;
    this.liveCtx = this.liveCanvas.getContext('2d')!;

    this.resizeCanvases();
    window.addEventListener('resize', () => this.resizeCanvases());
    window.addEventListener('pagehide', () => this.classroomSession.logout());
    window.addEventListener('keydown', (e) => this.handleKeyDown(e));

    this.bindCanvasPointers();
    this.store.subscribe(() => {
      this.renderBoard();
      this.renderUiShell();
      this.scheduleAutosave();
    });

    this.renderBoard();
    this.renderLiveLayer();
    this.renderUiShell();
  }

  private scheduleAutosave(): void {
    if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(() => {
      void saveCrashSafeAutosave(this.store.doc);
    }, 550);
  }

  private resizeCanvases(): void {
    const dpr = window.devicePixelRatio || 1;
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (const c of [this.boardCanvas, this.liveCanvas]) {
      c.width = Math.round(w * dpr);
      c.height = Math.round(h * dpr);
    }
    this.renderBoard();
    this.renderLiveLayer();
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) this.store.redo();
      else this.store.undo();
    } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      this.store.redo();
    } else if (e.key === 'Escape') {
      this.closePopover();
      this.selectedIds.clear();
      this.renderBoard();
    }
  }

  private bindCanvasPointers(): void {
    const c = this.boardCanvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('pointerdown', (e) => {
      if (this.popover) this.closePopover();
      c.setPointerCapture(e.pointerId);

      const gesture = classifyPointerGesture({
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        clientX: e.clientX,
        clientY: e.clientY,
        width: e.width,
        height: e.height,
        pressure: e.pressure,
      });

      const world = screenToWorld(e.clientX, e.clientY, this.viewport);

      // 1. Automatic IR Palm / Fist Erase
      if (gesture.kind === 'palm-erase') {
        this.store.beginTransaction();
        const rWorld = gesture.eraserRadius / this.viewport.scale;
        this.pointers.set(e.pointerId, {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          mode: 'palm-erase',
          eraserRadius: gesture.eraserRadius,
          startWorldX: world.x,
          startWorldY: world.y,
          lastWorldX: world.x,
          lastWorldY: world.y,
        });
        this.activeEraserIndicator = { x: e.clientX, y: e.clientY, r: gesture.eraserRadius };
        this.store.updateElementsLive(
          eraseElementsAtPoint(this.store.activePage.elements, world.x, world.y, rWorld),
        );
        this.renderLiveLayer();
        return;
      }

      // 2. Check if 2nd finger arrived -> switch both to smooth 2-finger pinch/pan
      if (e.pointerType === 'touch' && this.pointers.size === 1) {
        const first = [...this.pointers.values()][0];
        if (first.mode !== 'palm-erase') {
          // Cancel transient tiny 1-finger stroke before committing
          first.stroke = undefined;
          first.shape = undefined;
          first.mode = 'touch-pan';
          this.pointers.set(e.pointerId, {
            pointerId: e.pointerId,
            clientX: e.clientX,
            clientY: e.clientY,
            mode: 'touch-pan',
            startWorldX: world.x,
            startWorldY: world.y,
            lastWorldX: world.x,
            lastWorldY: world.y,
          });
          this.twoFingerPrev = {
            a: { x: first.clientX, y: first.clientY },
            b: { x: e.clientX, y: e.clientY },
          };
          this.renderLiveLayer();
          return;
        }
      }

      // 3. Inline Text tool
      if (this.tool === 'text') {
        this.spawnFloatingTextInput(e.clientX, e.clientY, world.x, world.y);
        return;
      }

      // 4. Explicit Eraser tool
      if (this.tool === 'eraser') {
        this.store.beginTransaction();
        const rWorld = this.eraserRadius / this.viewport.scale;
        this.pointers.set(e.pointerId, {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          mode: 'eraser',
          eraserRadius: this.eraserRadius,
          startWorldX: world.x,
          startWorldY: world.y,
          lastWorldX: world.x,
          lastWorldY: world.y,
        });
        this.activeEraserIndicator = { x: e.clientX, y: e.clientY, r: this.eraserRadius };
        this.store.updateElementsLive(
          eraseElementsAtPoint(this.store.activePage.elements, world.x, world.y, rWorld),
        );
        this.renderLiveLayer();
        return;
      }

      // 5. Select / Lasso tool
      if (this.tool === 'select') {
        const hitUnderFinger = hitTestElementsInRect(this.store.activePage.elements, {
          x: world.x - 8,
          y: world.y - 8,
          width: 16,
          height: 16,
        });
        const touchingSelected = hitUnderFinger.some((id) => this.selectedIds.has(id));
        if (touchingSelected && this.selectedIds.size > 0) {
          this.store.beginTransaction();
          this.pointers.set(e.pointerId, {
            pointerId: e.pointerId,
            clientX: e.clientX,
            clientY: e.clientY,
            mode: 'lasso-move',
            startWorldX: world.x,
            startWorldY: world.y,
            lastWorldX: world.x,
            lastWorldY: world.y,
          });
        } else {
          this.selectedIds.clear();
          this.lassoRect = { x: world.x, y: world.y, width: 0, height: 0 };
          this.pointers.set(e.pointerId, {
            pointerId: e.pointerId,
            clientX: e.clientX,
            clientY: e.clientY,
            mode: 'lasso-box',
            startWorldX: world.x,
            startWorldY: world.y,
            lastWorldX: world.x,
            lastWorldY: world.y,
          });
          this.renderBoard();
          this.renderLiveLayer();
        }
        return;
      }

      // 6. Shape tool
      if (this.tool === 'shape') {
        const shape: ShapeElement = {
          id: createId('shape'),
          type: 'shape',
          shape: this.shapeKind,
          x1: world.x,
          y1: world.y,
          x2: world.x,
          y2: world.y,
          color: this.penColor,
          size: this.penSize,
        };
        this.pointers.set(e.pointerId, {
          pointerId: e.pointerId,
          clientX: e.clientX,
          clientY: e.clientY,
          mode: 'shape',
          shape,
          startWorldX: world.x,
          startWorldY: world.y,
          lastWorldX: world.x,
          lastWorldY: world.y,
        });
        this.renderLiveLayer();
        return;
      }

      // 7. Pen or Highlighter stroke
      const isHi = this.tool === 'highlighter';
      const stroke: StrokeElement = {
        id: createId('ink'),
        type: 'stroke',
        tool: isHi ? 'highlighter' : 'pen',
        color: isHi ? this.highlighterColor : this.penColor,
        size: isHi ? 22 : this.penSize,
        opacity: isHi ? 0.36 : 1,
        points: [{ x: world.x, y: world.y, pressure: e.pressure || 0.5 }],
      };
      this.pointers.set(e.pointerId, {
        pointerId: e.pointerId,
        clientX: e.clientX,
        clientY: e.clientY,
        mode: 'ink',
        stroke,
        startWorldX: world.x,
        startWorldY: world.y,
        lastWorldX: world.x,
        lastWorldY: world.y,
      });
      this.renderLiveLayer();
    });

    c.addEventListener('pointermove', (e) => {
      const state = this.pointers.get(e.pointerId);
      if (!state) return;

      state.clientX = e.clientX;
      state.clientY = e.clientY;

      // Check dynamic palm expansion mid-stroke on IR panels
      if (state.mode === 'ink' && e.pointerType === 'touch' && state.stroke && state.stroke.points.length < 5) {
        const g = classifyPointerGesture({
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          clientX: e.clientX,
          clientY: e.clientY,
          width: e.width,
          height: e.height,
          pressure: e.pressure,
        });
        if (g.kind === 'palm-erase') {
          state.stroke = undefined;
          state.mode = 'palm-erase';
          state.eraserRadius = g.eraserRadius;
          this.store.beginTransaction();
        }
      }

      if (state.mode === 'touch-pan') {
        const panPointers = [...this.pointers.values()].filter((p) => p.mode === 'touch-pan');
        if (panPointers.length >= 2 && this.twoFingerPrev) {
          const [pA, pB] = panPointers;
          const currA = { x: pA.clientX, y: pA.clientY };
          const currB = { x: pB.clientX, y: pB.clientY };
          this.viewport = computeTwoFingerTransform(
            this.viewport,
            this.twoFingerPrev.a,
            this.twoFingerPrev.b,
            currA,
            currB,
          );
          this.twoFingerPrev = { a: currA, b: currB };
          this.renderBoard();
          this.renderLiveLayer();
        }
        return;
      }

      const world = screenToWorld(e.clientX, e.clientY, this.viewport);

      if (state.mode === 'ink' && state.stroke) {
        const coalesced = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const ce of coalesced) {
          const w = screenToWorld(ce.clientX, ce.clientY, this.viewport);
          state.stroke.points.push({ x: w.x, y: w.y, pressure: ce.pressure || 0.5 });
        }
        this.renderLiveLayer();
        return;
      }

      if (state.mode === 'palm-erase' || state.mode === 'eraser') {
        const rScreen = state.eraserRadius ?? this.eraserRadius;
        const rWorld = rScreen / this.viewport.scale;
        this.activeEraserIndicator = { x: e.clientX, y: e.clientY, r: rScreen };
        this.store.updateElementsLive(
          eraseElementsAtPoint(this.store.activePage.elements, world.x, world.y, rWorld),
        );
        this.renderLiveLayer();
        return;
      }

      if (state.mode === 'shape' && state.shape) {
        state.shape.x2 = world.x;
        state.shape.y2 = world.y;
        this.renderLiveLayer();
        return;
      }

      if (state.mode === 'lasso-box') {
        this.lassoRect = normalizeRect(state.startWorldX, state.startWorldY, world.x, world.y);
        this.renderLiveLayer();
        return;
      }

      if (state.mode === 'lasso-move') {
        const dx = world.x - state.lastWorldX;
        const dy = world.y - state.lastWorldY;
        state.lastWorldX = world.x;
        state.lastWorldY = world.y;
        this.store.updateElementsLive(
          translateElements(this.store.activePage.elements, this.selectedIds, dx, dy),
        );
      }
    });

    const finishPointer = (e: PointerEvent) => {
      const state = this.pointers.get(e.pointerId);
      if (!state) return;
      this.pointers.delete(e.pointerId);

      if (state.mode === 'ink' && state.stroke && state.stroke.points.length > 0) {
        this.store.addElement(state.stroke);
      } else if (state.mode === 'shape' && state.shape) {
        if (Math.hypot(state.shape.x2 - state.shape.x1, state.shape.y2 - state.shape.y1) > 4) {
          this.store.addElement(state.shape);
        }
      } else if (state.mode === 'palm-erase' || state.mode === 'eraser' || state.mode === 'lasso-move') {
        this.activeEraserIndicator = null;
        this.store.commitTransaction();
      } else if (state.mode === 'lasso-box' && this.lassoRect) {
        const hits = hitTestElementsInRect(this.store.activePage.elements, this.lassoRect);
        this.selectedIds = new Set(hits);
        this.lassoRect = null;
        this.renderBoard();
      }

      if (this.pointers.size < 2) {
        this.twoFingerPrev = null;
      }
      this.renderLiveLayer();
    };

    c.addEventListener('pointerup', finishPointer);
    c.addEventListener('pointercancel', finishPointer);

    // Wheel zoom/pan for teacher laptop / mouse convenience
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey) {
          const factor = e.deltaY < 0 ? 1.08 : 0.92;
          const nextScale = Math.max(0.35, Math.min(4.0, this.viewport.scale * factor));
          const wx = (e.clientX - this.viewport.panX) / this.viewport.scale;
          const wy = (e.clientY - this.viewport.panY) / this.viewport.scale;
          this.viewport = {
            scale: nextScale,
            panX: e.clientX - wx * nextScale,
            panY: e.clientY - wy * nextScale,
          };
        } else {
          this.viewport.panX -= e.deltaX;
          this.viewport.panY -= e.deltaY;
        }
        this.renderBoard();
        this.renderLiveLayer();
      },
      { passive: false },
    );
  }

  private spawnFloatingTextInput(sx: number, sy: number, wx: number, wy: number): void {
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'floating-text-editor';
    input.placeholder = t(this.lang, 'enterTextPrompt');
    input.style.left = `${Math.min(window.innerWidth - 260, sx)}px`;
    input.style.top = `${Math.min(window.innerHeight - 120, sy - 20)}px`;
    input.style.color = this.penColor;
    this.rootEl.appendChild(input);
    input.focus();

    let committed = false;
    const commit = () => {
      if (committed) return;
      committed = true;
      const val = input.value.trim();
      input.remove();
      if (val) {
        this.store.addElement({
          id: createId('txt'),
          type: 'text',
          x: wx,
          y: wy,
          text: val,
          color: this.penColor,
          fontSize: 30,
        });
      }
    };

    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') commit();
      else if (ev.key === 'Escape') {
        committed = true;
        input.remove();
      }
    });
    input.addEventListener('blur', commit);
  }

  private renderBoard(): void {
    renderBoardPage(
      this.boardCtx,
      window.innerWidth,
      window.innerHeight,
      this.store.activePage,
      this.viewport,
      this.selectedIds,
      () => this.renderBoard(),
    );
  }

  private renderLiveLayer(): void {
    const dpr = window.devicePixelRatio || 1;
    const ctx = this.liveCtx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.liveCanvas.width, this.liveCanvas.height);

    ctx.save();
    ctx.scale(dpr, dpr);

    // World-space live strokes, shapes, and lasso rect
    ctx.save();
    ctx.translate(this.viewport.panX, this.viewport.panY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    for (const p of this.pointers.values()) {
      if (p.stroke) drawElement(ctx, p.stroke, undefined, false);
      if (p.shape) drawElement(ctx, p.shape, undefined, false);
    }

    if (this.lassoRect) {
      ctx.strokeStyle = '#38BDF8';
      ctx.fillStyle = 'rgba(56, 189, 248, 0.12)';
      ctx.lineWidth = 1.5 / this.viewport.scale;
      ctx.setLineDash([6 / this.viewport.scale, 4 / this.viewport.scale]);
      ctx.fillRect(this.lassoRect.x, this.lassoRect.y, this.lassoRect.width, this.lassoRect.height);
      ctx.strokeRect(this.lassoRect.x, this.lassoRect.y, this.lassoRect.width, this.lassoRect.height);
    }
    ctx.restore();

    // Screen-space glowing palm/eraser ring
    if (this.activeEraserIndicator) {
      const { x, y, r } = this.activeEraserIndicator;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.9)';
      ctx.lineWidth = 2.5;
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  private showToast(msg: string): void {
    const el = document.createElement('div');
    el.className = 'toast-banner';
    el.textContent = msg;
    this.rootEl.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  private closePopover(): void {
    this.popover = null;
    if (this.popoverEl) {
      this.popoverEl.remove();
      this.popoverEl = null;
    }
  }

  private togglePopover(kind: PopoverKind): void {
    if (this.popover === kind) {
      this.closePopover();
      return;
    }
    this.closePopover();
    this.popover = kind;
    this.renderPopover();
  }

  private renderUiShell(): void {
    const L = this.lang;
    const pIdx = this.store.doc.activePageIndex + 1;
    const pTotal = this.store.doc.pages.length;

    this.uiLayer.innerHTML = `
      <div class="bottom-zone ${this.dockSwapped ? 'swapped' : ''}">
        <!-- Left Cluster: Menu + Classroom + Desktop -->
        <div class="dock-cluster">
          <button class="dock-btn ${this.popover === 'menu' ? 'active' : ''}" data-nav="menu">
            ${ICONS.menu}
            <span class="dock-label">${t(L, 'menu')}</span>
          </button>
          <button class="dock-btn classroom-highlight" data-nav="classroom">
            ${ICONS.classroom}
            <span class="dock-label">Classroom</span>
          </button>
          <button class="dock-btn" data-nav="desktop">
            ${ICONS.desktop}
            <span class="dock-label">${t(L, 'desktopMode')}</span>
          </button>
        </div>

        <!-- Center Cluster: Core Note 5 Classroom Tools -->
        <div class="dock-cluster">
          <button class="dock-btn ${this.tool === 'select' ? 'active' : ''}" data-tool="select">
            ${ICONS.select}
            <span class="dock-label">${t(L, 'select')}</span>
          </button>
          <button class="dock-btn ${this.tool === 'pen' ? 'active' : ''}" data-tool="pen">
            ${ICONS.pen}
            <span class="color-dot-indicator" style="background:${this.penColor}"></span>
            <span class="dock-label">${t(L, 'pen')}</span>
          </button>
          <button class="dock-btn ${this.tool === 'highlighter' ? 'active' : ''}" data-tool="highlighter">
            ${ICONS.highlighter}
            <span class="color-dot-indicator" style="background:${this.highlighterColor}"></span>
            <span class="dock-label">${t(L, 'highlighter')}</span>
          </button>
          <button class="dock-btn ${this.tool === 'eraser' ? 'active' : ''}" data-tool="eraser">
            ${ICONS.eraser}
            <span class="dock-label">${t(L, 'eraser')}</span>
          </button>
          <button class="dock-btn ${this.tool === 'shape' ? 'active' : ''}" data-tool="shape">
            ${ICONS.shapes}
            <span class="dock-label">${t(L, 'shapes')}</span>
          </button>
          <button class="dock-btn ${this.tool === 'text' ? 'active' : ''}" data-tool="text">
            ${ICONS.text}
            <span class="dock-label">${t(L, 'text')}</span>
          </button>
          <div class="dock-divider"></div>
          <button class="dock-btn" data-nav="undo" ${!this.store.canUndo ? 'disabled' : ''}>
            ${ICONS.undo}
            <span class="dock-label">${t(L, 'undo')}</span>
          </button>
          <button class="dock-btn" data-nav="redo" ${!this.store.canRedo ? 'disabled' : ''}>
            ${ICONS.redo}
            <span class="dock-label">${t(L, 'redo')}</span>
          </button>
          <button class="dock-btn" data-nav="swap" title="${t(L, 'swapDockSide')}">
            ${ICONS.swap}
          </button>
        </div>

        <!-- Right Cluster: Multi-Page Navigation -->
        <div class="dock-cluster">
          <button class="dock-btn" data-nav="prev-page" ${pIdx <= 1 ? 'disabled' : ''}>
            ${ICONS.prev}
          </button>
          <button class="dock-btn page-counter-btn" data-nav="pages">
            <span>${pIdx} / ${pTotal}</span>
          </button>
          <button class="dock-btn" data-nav="next-page" ${pIdx >= pTotal ? 'disabled' : ''}>
            ${ICONS.next}
          </button>
          <button class="dock-btn" data-nav="add-page" title="${t(L, 'newPage')}">
            ${ICONS.plus}
          </button>
        </div>
      </div>
    `;

    this.uiLayer.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.dataset.tool as ActiveTool;
        if (picked === 'pen' && this.tool === 'pen') {
          this.togglePopover('pen');
          return;
        }
        if (picked === 'eraser' && this.tool === 'eraser') {
          this.togglePopover('eraser');
          return;
        }
        if (picked === 'shape') {
          this.tool = 'shape';
          this.togglePopover('shapes');
          this.renderUiShell();
          return;
        }
        this.closePopover();
        this.tool = picked;
        if (picked === 'pen' || picked === 'eraser') {
          this.togglePopover(picked);
        }
        this.renderUiShell();
      });
    });

    this.uiLayer.querySelector('[data-nav="menu"]')?.addEventListener('click', () => {
      this.togglePopover('menu');
    });
    this.uiLayer.querySelector('[data-nav="classroom"]')?.addEventListener('click', () => {
      this.closePopover();
      openClassroomModal(
        this.rootEl,
        this.store.doc,
        this.lang,
        this.classroomSession,
        (m) => this.showToast(m),
      );
    });
    this.uiLayer.querySelector('[data-nav="desktop"]')?.addEventListener('click', () => {
      void this.enterDesktopOverlayMode();
    });
    this.uiLayer.querySelector('[data-nav="undo"]')?.addEventListener('click', () => {
      this.store.undo();
    });
    this.uiLayer.querySelector('[data-nav="redo"]')?.addEventListener('click', () => {
      this.store.redo();
    });
    this.uiLayer.querySelector('[data-nav="swap"]')?.addEventListener('click', () => {
      this.dockSwapped = !this.dockSwapped;
      localStorage.setItem('opennode_swapped', this.dockSwapped ? '1' : '0');
      this.renderUiShell();
    });
    this.uiLayer.querySelector('[data-nav="prev-page"]')?.addEventListener('click', () => {
      this.viewport = { panX: 0, panY: 0, scale: 1 };
      this.store.goToPage(this.store.doc.activePageIndex - 1);
    });
    this.uiLayer.querySelector('[data-nav="next-page"]')?.addEventListener('click', () => {
      this.viewport = { panX: 0, panY: 0, scale: 1 };
      this.store.goToPage(this.store.doc.activePageIndex + 1);
    });
    this.uiLayer.querySelector('[data-nav="add-page"]')?.addEventListener('click', () => {
      this.viewport = { panX: 0, panY: 0, scale: 1 };
      this.store.addPage(true);
    });
    this.uiLayer.querySelector('[data-nav="pages"]')?.addEventListener('click', () => {
      this.togglePopover('pages');
    });

    if (this.popover) this.renderPopover();
  }

  private renderPopover(): void {
    if (this.popoverEl) this.popoverEl.remove();
    if (!this.popover) return;

    const L = this.lang;
    const panel = document.createElement('div');
    panel.className = 'popover-panel';
    if (this.popover === 'menu') {
      panel.classList.add(this.dockSwapped ? 'align-right' : 'align-left');
    } else if (this.popover === 'pages') {
      panel.classList.add(this.dockSwapped ? 'align-left' : 'align-right');
    }

    if (this.popover === 'pen') {
      panel.innerHTML = `
        <p class="popover-section-title">${t(L, 'pen')}</p>
        <div class="swatch-row" style="margin-bottom:12px;">
          ${CHALK_PALETTE.map(
            (c) => `
            <button class="color-swatch ${this.penColor === c ? 'selected' : ''}" data-color="${c}" style="background:${c}"></button>
          `,
          ).join('')}
        </div>
        <div class="size-row">
          ${PEN_SIZES.map(
            (sz) => `
            <button class="size-pill ${this.penSize === sz ? 'selected' : ''}" data-size="${sz}">
              <span style="width:${sz * 1.4}px;height:${sz * 1.4}px;border-radius:50%;background:currentColor;"></span>
              ${sz}px
            </button>
          `,
          ).join('')}
        </div>
      `;
      panel.querySelectorAll<HTMLButtonElement>('[data-color]').forEach((b) => {
        b.addEventListener('click', () => {
          this.penColor = b.dataset.color!;
          this.closePopover();
          this.renderUiShell();
        });
      });
      panel.querySelectorAll<HTMLButtonElement>('[data-size]').forEach((b) => {
        b.addEventListener('click', () => {
          this.penSize = Number(b.dataset.size);
          this.closePopover();
          this.renderUiShell();
        });
      });
    } else if (this.popover === 'eraser') {
      panel.innerHTML = `
        <p class="popover-section-title">${t(L, 'eraser')}</p>
        <div class="size-row">
          ${[20, 34, 56].map(
            (r) => `
            <button class="size-pill ${this.eraserRadius === r ? 'selected' : ''}" data-er="${r}">${r}px</button>
          `,
          ).join('')}
        </div>
        <div class="slide-clear-wrap">
          <input type="range" min="0" max="100" value="0" class="slide-clear-input" />
        </div>
        <div class="slide-clear-hint">👉 ${t(L, 'slideToClear')}</div>
      `;
      panel.querySelectorAll<HTMLButtonElement>('[data-er]').forEach((b) => {
        b.addEventListener('click', () => {
          this.eraserRadius = Number(b.dataset.er);
          this.renderPopover();
        });
      });
      const slider = panel.querySelector<HTMLInputElement>('.slide-clear-input');
      slider?.addEventListener('change', () => {
        if (Number(slider.value) >= 90) {
          this.store.clearActivePageInk();
          this.closePopover();
        } else {
          slider.value = '0';
        }
      });
    } else if (this.popover === 'shapes') {
      const shapes: { id: ShapeKind; label: string }[] = [
        { id: 'line', label: '╱ Line' },
        { id: 'arrow', label: '↗ Arrow' },
        { id: 'rect', label: '▭ Rect' },
        { id: 'ellipse', label: '◯ Circle' },
        { id: 'triangle', label: '△ Triangle' },
      ];
      panel.innerHTML = `
        <p class="popover-section-title">${t(L, 'shapes')}</p>
        <div class="chip-grid">
          ${shapes
            .map(
              (s) => `
            <button class="action-chip ${this.shapeKind === s.id ? 'selected' : ''}" data-shape="${s.id}">${s.label}</button>
          `,
            )
            .join('')}
        </div>
      `;
      panel.querySelectorAll<HTMLButtonElement>('[data-shape]').forEach((b) => {
        b.addEventListener('click', () => {
          this.shapeKind = b.dataset.shape as ShapeKind;
          this.closePopover();
        });
      });
    } else if (this.popover === 'menu') {
      const page = this.store.activePage;
      const themes: { id: BackgroundTheme; label: string; color: string }[] = [
        { id: 'chalk-green', label: t(L, 'bgChalkGreen'), color: '#1B3B2B' },
        { id: 'chalk-dark', label: t(L, 'bgChalkDark'), color: '#181A20' },
        { id: 'paper-warm', label: t(L, 'bgPaperWarm'), color: '#FAF7F0' },
        { id: 'white', label: t(L, 'bgWhite'), color: '#FFFFFF' },
      ];
      const grids: { id: GridPattern; label: string }[] = [
        { id: 'none', label: t(L, 'gridNone') },
        { id: 'grid', label: t(L, 'gridSquare') },
        { id: 'ruled', label: t(L, 'gridRuled') },
        { id: 'english-4line', label: t(L, 'gridEnglish') },
        { id: 'axes', label: t(L, 'gridAxes') },
      ];

      panel.innerHTML = `
        <div class="lang-bar">
          ${(['ro', 'ru', 'en', 'tr'] as LanguageCode[])
            .map(
              (code) => `
            <button class="lang-btn ${this.lang === code ? 'selected' : ''}" data-lang="${code}">
              ${code.toUpperCase()}
            </button>
          `,
            )
            .join('')}
        </div>

        <p class="popover-section-title">${t(L, 'backgrounds')}</p>
        <div class="chip-grid" style="margin-bottom:10px;">
          ${themes
            .map(
              (th) => `
            <button class="action-chip ${page.background === th.id ? 'selected' : ''}" data-bg="${th.id}">
              <span style="width:16px;height:16px;border-radius:4px;background:${th.color};border:1px solid rgba(255,255,255,0.3);"></span>
              ${th.label}
            </button>
          `,
            )
            .join('')}
        </div>
        <div class="chip-grid" style="margin-bottom:14px;">
          ${grids
            .map(
              (g) => `
            <button class="action-chip ${page.pattern === g.id ? 'selected' : ''}" data-grid="${g.id}">${g.label}</button>
          `,
            )
            .join('')}
        </div>

        <div class="chip-grid">
          <button class="action-chip" data-file="import-pdf">📄 ${t(L, 'importPdf')}</button>
          <button class="action-chip" data-file="export-pdf">💾 ${t(L, 'exportPdf')}</button>
          <button class="action-chip" data-file="save-onode">📦 ${t(L, 'saveLesson')}</button>
          <button class="action-chip" data-file="open-onode">📂 ${t(L, 'openLesson')}</button>
        </div>
      `;

      panel.querySelectorAll<HTMLButtonElement>('[data-lang]').forEach((b) => {
        b.addEventListener('click', () => {
          this.lang = b.dataset.lang as LanguageCode;
          localStorage.setItem('opennode_lang', this.lang);
          this.renderUiShell();
        });
      });

      panel.querySelectorAll<HTMLButtonElement>('[data-bg]').forEach((b) => {
        b.addEventListener('click', () => {
          const nextBg = b.dataset.bg as BackgroundTheme;
          if (!isDarkTheme(nextBg) && this.penColor === '#FFFFFF') {
            this.penColor = '#1E293B';
          } else if (isDarkTheme(nextBg) && this.penColor === '#1E293B') {
            this.penColor = '#FFFFFF';
          }
          this.store.setBackground(nextBg);
        });
      });

      panel.querySelectorAll<HTMLButtonElement>('[data-grid]').forEach((b) => {
        b.addEventListener('click', () => {
          this.store.setPattern(b.dataset.grid as GridPattern);
        });
      });

      panel.querySelector('[data-file="import-pdf"]')?.addEventListener('click', () => {
        this.closePopover();
        this.pickAndImportPdf();
      });
      panel.querySelector('[data-file="export-pdf"]')?.addEventListener('click', () => {
        this.closePopover();
        void this.exportPdfDirect();
      });
      panel.querySelector('[data-file="save-onode"]')?.addEventListener('click', () => {
        this.closePopover();
        triggerBrowserDownload(
          this.store.serialize(),
          `${this.store.doc.title}.onode`,
          'application/json',
        );
      });
      panel.querySelector('[data-file="open-onode"]')?.addEventListener('click', () => {
        this.closePopover();
        this.pickAndOpenOnode();
      });
    } else if (this.popover === 'pages') {
      panel.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <span class="popover-section-title" style="margin:0;">Pages (${this.store.doc.pages.length})</span>
          <button class="action-chip" data-del-page style="min-height:36px;color:#fca5a5;">🗑 ${t(L, 'deletePage')}</button>
        </div>
        <div class="chip-grid">
          ${this.store.doc.pages
            .map(
              (_, i) => `
            <button class="action-chip ${i === this.store.doc.activePageIndex ? 'selected' : ''}" data-goto="${i}">
              #${i + 1}
            </button>
          `,
            )
            .join('')}
        </div>
      `;
      panel.querySelectorAll<HTMLButtonElement>('[data-goto]').forEach((b) => {
        b.addEventListener('click', () => {
          this.viewport = { panX: 0, panY: 0, scale: 1 };
          this.store.goToPage(Number(b.dataset.goto));
          this.closePopover();
        });
      });
      panel.querySelector('[data-del-page]')?.addEventListener('click', () => {
        this.store.deletePage();
        this.closePopover();
      });
    }

    this.rootEl.appendChild(panel);
    this.popoverEl = panel;
  }

  private pickAndImportPdf(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/pdf';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const buf = await file.arrayBuffer();
      const slides = await importPdfPagesAsImages(buf, window.innerWidth, window.innerHeight);
      for (const img of slides) {
        this.store.insertPageWithElements([img], this.store.activePage.background);
      }
    });
    input.click();
  }

  private async exportPdfDirect(): Promise<void> {
    const bytes = await exportDocumentToPdfBytes(this.store.doc, { printFriendlyWhite: false });
    triggerBrowserDownload(bytes, `${this.store.doc.title}.pdf`, 'application/pdf');
  }

  private pickAndOpenOnode(): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.onode,application/json';
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      if (!file) return;
      const raw = await file.text();
      const loaded = BoardStore.deserialize(raw);
      this.store.loadDocument(loaded.doc);
    });
    input.click();
  }

  private async enterDesktopOverlayMode(): Promise<void> {
    if (isTauriRuntime()) {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('set_desktop_overlay_mode', { mode: 'cursor' });
    }
  }
}

const appTarget = document.getElementById('app');
if (appTarget) {
  void new OpenNodeApp().mount(appTarget);
}
