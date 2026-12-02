import { BoardStore } from '../engine/store';
import type { BoardDocument } from '../engine/types';

const AUTOSAVE_KEY = 'opennote_autosave_v1';
const LEGACY_AUTOSAVE_KEY = 'opennode_autosave_v1';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function saveCrashSafeAutosave(doc: BoardDocument): Promise<void> {
  const payload = JSON.stringify(doc);
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      await invoke('save_autosave', { payload });
      return;
    } catch {
      // Fall back to localStorage below
    }
  }
  try {
    localStorage.setItem(AUTOSAVE_KEY, payload);
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadCrashSafeAutosave(): Promise<BoardDocument | null> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const raw = await invoke<string | null>('load_autosave');
      if (raw) return BoardStore.deserialize(raw).doc;
    } catch {
      // Fall back to localStorage
    }
  }
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY) || localStorage.getItem(LEGACY_AUTOSAVE_KEY);
    if (raw) return BoardStore.deserialize(raw).doc;
  } catch {
    // Ignore invalid JSON
  }
  return null;
}

export function triggerBrowserDownload(bytes: Uint8Array | string, fileName: string, mime: string): void {
  const blob =
    typeof bytes === 'string'
      ? new Blob([bytes], { type: mime })
      : new Blob([new Uint8Array(bytes)], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
