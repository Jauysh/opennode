import './styles/main.css';
import { t } from './i18n/translations';
import { isTauriRuntime } from './storage/autosave';
import { ICONS } from './ui/icons';
import type { LanguageCode } from './engine/types';

type OverlayMode = 'board' | 'cursor' | 'pen' | 'eraser' | 'crop';

let activeMode: OverlayMode = 'cursor';

function getLang(): LanguageCode {
  return ((localStorage.getItem('opennode_lang') as LanguageCode) || 'ro');
}

async function sendMode(mode: OverlayMode): Promise<void> {
  if (!isTauriRuntime()) return;
  const { invoke } = await import('@tauri-apps/api/core');
  if (mode === 'eraser' && activeMode === 'eraser') {
    const { emit } = await import('@tauri-apps/api/event');
    await emit('clear-overlay-ink', {});
    return;
  }
  activeMode = mode;
  renderDock();
  await invoke('set_desktop_overlay_mode', { mode });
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
        <span class="dock-label">${t(L, 'pen')}</span>
      </button>
      <button class="dock-btn ${activeMode === 'eraser' ? 'active' : ''}" data-mode="eraser">
        ${ICONS.eraser}
        <span class="dock-label">${t(L, 'eraser')}</span>
      </button>
      <button class="dock-btn ${activeMode === 'crop' ? 'active' : ''}" data-mode="crop">
        ${ICONS.crop}
        <span class="dock-label">${t(L, 'cropToBoard')}</span>
      </button>
      <div class="dock-divider"></div>
      <button class="dock-btn classroom-highlight" data-mode="board">
        ${ICONS.board}
        <span class="dock-label">${t(L, 'boardMode')}</span>
      </button>
    </div>
  `;

  root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.mode as OverlayMode;
      void sendMode(m);
    });
  });
}

async function initDockEvents(): Promise<void> {
  renderDock();
  window.addEventListener('storage', () => renderDock());
  if (isTauriRuntime()) {
    const { listen } = await import('@tauri-apps/api/event');
    await listen<{ mode: OverlayMode }>('overlay-mode-changed', (ev) => {
      activeMode = ev.payload.mode;
      renderDock();
    });
  }
}

void initDockEvents();
