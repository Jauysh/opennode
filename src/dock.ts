// Dock window entry point (wired in Step 5 for Dual-Window Desktop Overlay)
import './styles/main.css';
import { ICONS } from './ui/icons';

const root = document.getElementById('dock-app');
if (root) {
  root.innerHTML = `<div class="floating-pill-dock"><div class="drag-grip" data-tauri-drag-region>⋮⋮</div><button class="dock-btn active">${ICONS.board}</button></div>`;
}
