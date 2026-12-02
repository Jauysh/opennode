import './styles/main.css';
import { t } from './i18n/translations';
import { isTauriRuntime } from './storage/autosave';
import { ICONS } from './ui/icons';
import type { LanguageCode } from './engine/types';

type OverlayMode = 'board' | 'cursor' | 'pen' | 'eraser' | 'crop';

const OVERLAY_COLORS = ['#EF4444', '#FFD600', '#2563EB', '#10B981', '#FFFFFF', '#0F172A'];

let activeMode: OverlayMode = 'cursor';
let activeColor = OVERLAY_COLORS[0];
let capturedCount = 0;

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

function renderDock(): void {
  const root = document.getElementById('dock-app');
  if (!root) return;
  const L = getLang();

  root.innerHTML = `
    <div class="floating-pill-dock">
      <div class="drag-grip" data-tauri-drag-region title="Drag">⋮⋮</div>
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
    </div>
  `;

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

  root.querySelector('[data-act="capture-page"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerCapturePage();
  });

  root.querySelector('[data-act="export-pdf"]')?.addEventListener('click', (e) => {
    e.stopPropagation();
    void triggerExportPdf();
  });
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
