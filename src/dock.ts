import './styles/main.css';
import { t } from './i18n/translations';
import { isTauriRuntime } from './storage/autosave';
import { ICONS } from './ui/icons';
import type { LanguageCode } from './engine/types';

type OverlayMode = 'board' | 'cursor' | 'pen' | 'eraser' | 'crop';

const OVERLAY_COLORS = ['#EF4444', '#FFD600', '#2563EB', '#10B981', '#FFFFFF', '#0F172A'];

const GRIP_DOTS_SVG = `<svg viewBox="0 0 16 24" width="16" height="24" fill="currentColor"><circle cx="5" cy="5" r="1.9"/><circle cx="11" cy="5" r="1.9"/><circle cx="5" cy="12" r="1.9"/><circle cx="11" cy="12" r="1.9"/><circle cx="5" cy="19" r="1.9"/><circle cx="11" cy="19" r="1.9"/></svg>`;
const COLLAPSE_SVG = `<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="12 5 7 10 12 15"/></svg>`;

let activeMode: OverlayMode = 'cursor';
let activeColor = OVERLAY_COLORS[0];
let capturedCount = 0;
let isCollapsed = false;

let activeDragPointerId: number | null = null;
let dragStartScreenX = 0;
let dragStartScreenY = 0;
let dragMovedDistance = 0;
let pendingDragDelta: { dx: number; dy: number } | null = null;
let dragIpcBusy = false;

async function flushDockDrag(): Promise<void> {
  if (dragIpcBusy || !pendingDragDelta || !isTauriRuntime()) return;
  dragIpcBusy = true;
  const { invoke } = await import('@tauri-apps/api/core');
  while (pendingDragDelta) {
    const { dx, dy } = pendingDragDelta;
    pendingDragDelta = null;
    try {
      await invoke('update_dock_drag', { dxCss: dx, dyCss: dy });
    } catch {
      break;
    }
  }
  dragIpcBusy = false;
}

async function startCustomDockDrag(e: PointerEvent, captureEl: HTMLElement): Promise<void> {
  if (!isTauriRuntime() || activeDragPointerId !== null) return;
  e.preventDefault();
  e.stopPropagation();

  activeDragPointerId = e.pointerId;
  dragStartScreenX = e.screenX;
  dragStartScreenY = e.screenY;
  dragMovedDistance = 0;
  pendingDragDelta = null;
  captureEl.setPointerCapture(e.pointerId);
  captureEl.classList.add('dragging');

  dragIpcBusy = true;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('begin_dock_drag');
  } finally {
    dragIpcBusy = false;
  }
  void flushDockDrag();
}

function moveCustomDockDrag(e: PointerEvent): void {
  if (activeDragPointerId !== e.pointerId) return;
  e.preventDefault();
  const dx = e.screenX - dragStartScreenX;
  const dy = e.screenY - dragStartScreenY;
  dragMovedDistance = Math.max(dragMovedDistance, Math.hypot(dx, dy));
  pendingDragDelta = { dx, dy };
  void flushDockDrag();
}

function endCustomDockDrag(e: PointerEvent, captureEl: HTMLElement, onTapWithoutDrag?: () => void): void {
  if (activeDragPointerId !== e.pointerId) return;
  activeDragPointerId = null;
  const wasTap = dragMovedDistance < 5;
  captureEl.classList.remove('dragging');
  try {
    if (captureEl.hasPointerCapture(e.pointerId)) {
      captureEl.releasePointerCapture(e.pointerId);
    }
  } catch {
    // Ignore if already released
  }
  if (wasTap && onTapWithoutDrag) {
    onTapWithoutDrag();
  }
}

async function setDockCollapsedState(next: boolean): Promise<void> {
  isCollapsed = next;
  renderDock();
  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('set_dock_collapsed', { collapsed: next });
  }
}

function scheduleDockWindowResize(): void {
  if (!isTauriRuntime()) return;
  requestAnimationFrame(async () => {
    const target = document.querySelector<HTMLElement>(
      isCollapsed ? '[data-mini-orb]' : '[data-pill-surface]',
    );
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 40) return;
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('sync_dock_size', {
        widthCss: Math.ceil(rect.width) + 8,
        heightCss: Math.ceil(rect.height) + 8,
      });
    } catch {
      // Ignore during shutdown
    }
  });
}

function getLang(): LanguageCode {
  return (
    (localStorage.getItem('opennote_lang') as LanguageCode) ||
    (localStorage.getItem('opennode_lang') as LanguageCode) ||
    'ro'
  );
}

async function sendMode(mode: OverlayMode): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import('@tauri-apps/api/core');

  // Tapping active Eraser a second time clears all desktop overlay strokes!
  if (mode === 'eraser' && activeMode === 'eraser') {
    const { emit } = await import('@tauri-apps/api/event');
    await emit('clear-overlay-ink', {});
    return;
  }

  activeMode = mode;
  renderDock();
  await invoke('set_desktop_overlay_mode', { mode });
}

async function selectColorAndPen(color: string): Promise<void> {
  activeColor = color;
  if (!isTauriRuntime()) {
    renderDock();
    return;
  }
  const { invoke } = await import('@tauri-apps/api/core');
  await invoke('set_overlay_pen_color', { color });
  if (activeMode !== 'pen') {
    activeMode = 'pen';
    await invoke('set_desktop_overlay_mode', { mode: 'pen' });
  }
  renderDock();
}

async function triggerCapturePage(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('request-capture-overlay-page', {});
}

async function triggerExportPdf(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('request-export-overlay-pdf', {});
}

async function triggerClearInk(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('clear-overlay-ink', {});
}

async function triggerQuitApp(): Promise<void> {
  if (!isTauriRuntime()) return;
  const { emit } = await import('@tauri-apps/api/event');
  await emit('request-quit-app', {});
  setTimeout(async () => {
    const { invoke } = await import('@tauri-apps/api/core');
    await invoke('quit_application');
  }, 550);
}

function renderDock(): void {
  const root = document.getElementById('dock-app');
  if (!root) return;
  const L = getLang();

  if (isCollapsed) {
    root.innerHTML = `
      <button type="button" class="mini-collapsed-orb" data-mini-orb title="OpenNote (Tap to expand, drag to move)">
        <img src="/opennote-mark.svg" alt="OpenNote" style="width:42px;height:42px;pointer-events:none;" />
        ${capturedCount > 0 ? `<span class="dock-badge-pill">${capturedCount}</span>` : ''}
      </button>
    `;
    const orb = root.querySelector<HTMLElement>('[data-mini-orb]');
    if (orb) {
      orb.addEventListener('pointerdown', (e) => void startCustomDockDrag(e, orb));
      orb.addEventListener('pointermove', (e) => moveCustomDockDrag(e));
      orb.addEventListener('pointerup', (e) =>
        endCustomDockDrag(e, orb, () => void setDockCollapsedState(false)),
      );
      orb.addEventListener('pointercancel', (e) => endCustomDockDrag(e, orb));
    }
    scheduleDockWindowResize();
    return;
  }

  root.innerHTML = `
    <div class="floating-pill-dock" data-pill-surface>
      <button type="button" class="drag-grip" data-drag-handle title="Drag toolbar (Double-tap to minimize)">
        ${GRIP_DOTS_SVG}
      </button>
      <button class="dock-btn ${activeMode === 'cursor' ? 'active' : ''}" data-mode="cursor">
        ${ICONS.cursor}
        <span class="dock-label">${t(L, 'cursorMode')}</span>
      </button>
      <button class="dock-btn ${activeMode === 'pen' ? 'active' : ''}" data-mode="pen">
        ${ICONS.pen}
        <span class="color-dot-indicator" style="background:${activeColor};box-shadow:0 0 0 1px rgba(255,255,255,0.45);"></span>
        <span class="dock-label">${t(L, 'pen')}</span>
      </button>
      <div class="inline-color-strip">
        ${OVERLAY_COLORS.map(
          (col) => `
          <button class="quick-color-dot ${activeMode === 'pen' && activeColor === col ? 'selected' : ''}"
            data-ovcol="${col}"
            style="background:${col};"
            title="${col}"></button>
        `,
        ).join('')}
      </div>
      <button class="dock-btn ${activeMode === 'eraser' ? 'active' : ''}" data-mode="eraser">
        ${ICONS.eraser}
        <span class="dock-label">${t(L, 'eraser')}</span>
      </button>
      <button class="dock-btn" data-act="clear-ink" title="${t(L, 'clearScreenInk')}">
        ${ICONS.trash}
        <span class="dock-label">${t(L, 'clearScreenInk')}</span>
      </button>
      <button class="dock-btn ${activeMode === 'crop' ? 'active' : ''}" data-mode="crop">
        ${ICONS.crop}
        <span class="dock-label">${t(L, 'cropToBoard')}</span>
      </button>
      <div class="dock-divider"></div>
      <button class="dock-btn" data-act="capture-page" title="${t(L, 'capturePageSaved')}">
        ${ICONS.camera}
        ${capturedCount > 0 ? `<span class="dock-badge-pill">${capturedCount}</span>` : ''}
        <span class="dock-label">${t(L, 'capturePageBtn')}</span>
      </button>
      <button class="dock-btn classroom-highlight" data-act="export-pdf" title="${t(L, 'exportPdf')}">
        ${ICONS.pdfDoc}
        <span class="dock-label">${t(L, 'quickPdfBtn')}</span>
      </button>
      <button class="dock-btn classroom-highlight" data-mode="board">
        ${ICONS.board}
        <span class="dock-label">${t(L, 'boardMode')}</span>
      </button>
      <button type="button" class="collapse-pill-btn" data-collapse title="Minimize">
        ${COLLAPSE_SVG}
      </button>
      <button type="button" class="close-pill-btn" data-close-app title="${t(L, 'exitApp')}">
        ${ICONS.closeX}
      </button>
    </div>
  `;

  const gripBtn = root.querySelector<HTMLElement>('[data-drag-handle]');
  if (gripBtn) {
    gripBtn.addEventListener('pointerdown', (e) => void startCustomDockDrag(e, gripBtn));
    gripBtn.addEventListener('pointermove', (e) => moveCustomDockDrag(e));
    gripBtn.addEventListener('pointerup', (e) => endCustomDockDrag(e, gripBtn));
    gripBtn.addEventListener('pointercancel', (e) => endCustomDockDrag(e, gripBtn));
    gripBtn.addEventListener('dblclick', () => void setDockCollapsedState(true));
  }

  root.querySelector('[data-collapse]')?.addEventListener('pointerdown', (e) => e.stopPropagation());
  root.querySelector('[data-collapse]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void setDockCollapsedState(true);
  });

  const pillSurface = root.querySelector<HTMLElement>('[data-pill-surface]');
  if (pillSurface) {
    pillSurface.addEventListener('pointerdown', (e) => {
      if (e.target === pillSurface) {
        void startCustomDockDrag(e, pillSurface);
      }
    });
    pillSurface.addEventListener('pointermove', (e) => moveCustomDockDrag(e));
    pillSurface.addEventListener('pointerup', (e) => endCustomDockDrag(e, pillSurface));
    pillSurface.addEventListener('pointercancel', (e) => endCustomDockDrag(e, pillSurface));
  }

  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', () => {
      const m = btn.dataset.mode as OverlayMode;
      void sendMode(m);
    });
  });

  root.querySelectorAll<HTMLButtonElement>('[data-ovcol]').forEach((btn) => {
    btn.addEventListener('pointerdown', (e) => e.stopPropagation());
    btn.addEventListener('click', () => {
      void selectColorAndPen(btn.dataset.ovcol!);
    });
  });

  root.querySelector('[data-act="capture-page"]')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  root.querySelector('[data-act="capture-page"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerCapturePage();
  });

  root.querySelector('[data-act="export-pdf"]')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  root.querySelector('[data-act="export-pdf"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerExportPdf();
  });

  root.querySelector('[data-act="clear-ink"]')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  root.querySelector('[data-act="clear-ink"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerClearInk();
  });

  root.querySelector('[data-close-app]')?.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  root.querySelector('[data-close-app]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerQuitApp();
  });

  scheduleDockWindowResize();
}

async function initDockEvents(): Promise<void> {
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  renderDock();
  window.addEventListener('storage', () => renderDock());
  if (isTauriRuntime()) {
    const { listen } = await import('@tauri-apps/api/event');
    await listen<{ mode: OverlayMode }>('overlay-mode-changed', (ev) => {
      activeMode = ev.payload.mode;
      renderDock();
    });
    await listen<{ count: number }>('overlay-deck-count', (ev) => {
      capturedCount = ev.payload.count;
      renderDock();
    });
  }
}

void initDockEvents();
