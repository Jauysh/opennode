import { BoardStore } from '../engine/store';
import type { BoardDocument } from '../engine/types';

const AUTOSAVE_KEY = 'opennote_autosave_v1';
const LEGACY_AUTOSAVE_KEY = 'opennode_autosave_v1';
const ASSET_PREFIX = 'onote-asset:';

interface BinaryAssetRecord {
  assetId: string;
  mime: string;
  bytes: Uint8Array;
}

const blobUrlToAsset = new Map<string, BinaryAssetRecord>();
const assetIdToBlobUrl = new Map<string, string>();
const persistedDiskAssets = new Set<string>();

function fnv1aHex(bytes: Uint8Array): string {
  let hash = 0x811c9dc5;
  const step = Math.max(1, Math.floor(bytes.length / 4096));
  for (let i = 0; i < bytes.length; i += step) {
    hash ^= bytes[i];
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function decodeDataUrlBytes(
  dataUrl: string,
): { mime: string; bytes: Uint8Array } | null {
  const comma = dataUrl.indexOf(',');
  if (comma < 0) return null;
  const header = dataUrl.slice(0, comma);
  const b64 = dataUrl.slice(comma + 1);
  const mimeMatch = header.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  try {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return { mime, bytes };
  } catch {
    return null;
  }
}

function encodeBytesToDataUrl(mime: string, bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return `data:${mime};base64,${btoa(binary)}`;
}

/**
 * Converts a heavy Base64 dataUrl into a compact binary Uint8Array + lightweight blob: URL
 * so V8 heap stays 4x smaller and PDF export skips Base64 decoding completely.
 */
export function registerBinaryImageAsset(src: string): string {
  if (!src.startsWith('data:image/')) return src;
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return src;
  }
  const parsed = decodeDataUrlBytes(src);
  if (!parsed || parsed.bytes.length < 256) return src;

  const assetId = `img-${parsed.bytes.length}-${fnv1aHex(parsed.bytes)}`;
  const existingBlob = assetIdToBlobUrl.get(assetId);
  if (existingBlob) return existingBlob;

  const blob = new Blob([new Uint8Array(parsed.bytes)], { type: parsed.mime });
  const blobUrl = URL.createObjectURL(blob);
  const rec: BinaryAssetRecord = { assetId, mime: parsed.mime, bytes: parsed.bytes };
  blobUrlToAsset.set(blobUrl, rec);
  assetIdToBlobUrl.set(assetId, blobUrl);
  return blobUrl;
}

export function resolveImageBytesFast(
  src: string,
): { mime: string; bytes: Uint8Array } | null {
  const fromBlob = blobUrlToAsset.get(src);
  if (fromBlob) {
    return { mime: fromBlob.mime, bytes: fromBlob.bytes };
  }
  return decodeDataUrlBytes(src);
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function saveCrashSafeAutosave(doc: BoardDocument): Promise<void> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      // Replace heavy images with lightweight disk asset references ("onote-asset:<id>:<mime>")
      const compactPages = await Promise.all(
        doc.pages.map(async (p) => {
          let mutated = false;
          const mappedEls = await Promise.all(
            p.elements.map(async (el) => {
              if (el.type !== 'image') return el;
              let rec = blobUrlToAsset.get(el.dataUrl);
              if (!rec && el.dataUrl.startsWith('data:image/')) {
                const blobUrl = registerBinaryImageAsset(el.dataUrl);
                el.dataUrl = blobUrl;
                rec = blobUrlToAsset.get(blobUrl);
              }
              if (!rec) return el;

              if (!persistedDiskAssets.has(rec.assetId)) {
                await invoke('store_binary_asset', {
                  assetId: rec.assetId,
                  bytes: Array.from(rec.bytes),
                });
                persistedDiskAssets.add(rec.assetId);
              }
              mutated = true;
              return { ...el, dataUrl: `${ASSET_PREFIX}${rec.assetId}:${rec.mime}` };
            }),
          );
          return mutated ? { ...p, elements: mappedEls } : p;
        }),
      );

      const compactDoc: BoardDocument = { ...doc, pages: compactPages };
      await invoke('save_autosave', { payload: JSON.stringify(compactDoc) });
      return;
    } catch {
      // Fall back to localStorage below
    }
  }
  try {
    localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(doc));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadCrashSafeAutosave(): Promise<BoardDocument | null> {
  if (isTauriRuntime()) {
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const raw = await invoke<string | null>('load_autosave');
      if (raw) {
        const doc = BoardStore.deserialize(raw).doc;
        for (const page of doc.pages) {
          for (const el of page.elements) {
            if (el.type === 'image' && el.dataUrl.startsWith(ASSET_PREFIX)) {
              const rest = el.dataUrl.slice(ASSET_PREFIX.length);
              const colonIdx = rest.indexOf(':');
              const assetId = colonIdx >= 0 ? rest.slice(0, colonIdx) : rest;
              const mime = colonIdx >= 0 ? rest.slice(colonIdx + 1) : 'image/jpeg';

              const cachedBlob = assetIdToBlobUrl.get(assetId);
              if (cachedBlob) {
                el.dataUrl = cachedBlob;
                continue;
              }

              const rawBytes = await invoke<number[] | null>('load_binary_asset', { assetId });
              if (rawBytes && rawBytes.length > 0) {
                const bytes = new Uint8Array(rawBytes);
                persistedDiskAssets.add(assetId);
                if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
                  const blobUrl = URL.createObjectURL(
                    new Blob([new Uint8Array(bytes)], { type: mime }),
                  );
                  blobUrlToAsset.set(blobUrl, { assetId, mime, bytes });
                  assetIdToBlobUrl.set(assetId, blobUrl);
                  el.dataUrl = blobUrl;
                } else {
                  el.dataUrl = encodeBytesToDataUrl(mime, bytes);
                }
              }
            } else if (el.type === 'image' && el.dataUrl.startsWith('data:image/')) {
              el.dataUrl = registerBinaryImageAsset(el.dataUrl);
            }
          }
        }
        return doc;
      }
    } catch {
      // Fall back to localStorage
    }
  }
  try {
    const raw =
      localStorage.getItem(AUTOSAVE_KEY) || localStorage.getItem(LEGACY_AUTOSAVE_KEY);
    if (raw) return BoardStore.deserialize(raw).doc;
  } catch {
    // Ignore invalid JSON
  }
  return null;
}

/**
 * Serializes a BoardDocument into a 100% self-contained portable `.onote` JSON string
 * (inlining any RAM blob: image assets back into standard data: URLs for USB sharing).
 */
export function serializePortableDocument(doc: BoardDocument): string {
  const portablePages = doc.pages.map((p) => ({
    ...p,
    elements: p.elements.map((el) => {
      if (el.type === 'image') {
        const rec = blobUrlToAsset.get(el.dataUrl);
        if (rec) {
          return { ...el, dataUrl: encodeBytesToDataUrl(rec.mime, rec.bytes) };
        }
      }
      return el;
    }),
  }));
  return JSON.stringify({ ...doc, pages: portablePages });
}

export function triggerBrowserDownload(
  bytes: Uint8Array | string,
  fileName: string,
  mime: string,
): void {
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
