import { NOTEBOOK_PRESETS } from './notebooks';
import type {
  BackgroundTheme,
  BoardDocument,
  BoardElement,
  BoardPage,
  GridPattern,
} from './types';

const MAX_HISTORY_PER_PAGE = 60;

interface PageHistory {
  past: BoardElement[][];
  future: BoardElement[][];
}

let idCounter = 0;
export function createId(prefix = 'el'): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter.toString(36)}`;
}

export function createBlankPage(
  background: BackgroundTheme = 'chalk-green',
  pattern: GridPattern = 'none',
  showMargin = false,
  boldLines = false,
): BoardPage {
  return {
    id: createId('page'),
    background,
    pattern,
    showMargin,
    boldLines,
    elements: [],
  };
}

export class BoardStore {
  public doc: BoardDocument;
  private histories = new Map<string, PageHistory>();
  private transactionSnapshot: BoardElement[] | null = null;
  private listeners = new Set<() => void>();

  constructor(initialDoc?: BoardDocument) {
    if (initialDoc && initialDoc.pages.length > 0) {
      this.doc = initialDoc;
    } else {
      const firstPage = createBlankPage('chalk-green', 'none');
      this.doc = {
        version: 1,
        title: `OpenNote_${new Date().toISOString().slice(0, 10)}`,
        updatedAt: new Date().toISOString(),
        activePageIndex: 0,
        pages: [firstPage],
      };
    }
  }

  get activePage(): BoardPage {
    const idx = Math.max(0, Math.min(this.doc.pages.length - 1, this.doc.activePageIndex));
    this.doc.activePageIndex = idx;
    return this.doc.pages[idx];
  }

  private getHistory(pageId: string): PageHistory {
    let h = this.histories.get(pageId);
    if (!h) {
      h = { past: [], future: [] };
      this.histories.set(pageId, h);
    }
    return h;
  }

  private pushSnapshot(pageId: string, prevElements: BoardElement[]): void {
    const h = this.getHistory(pageId);
    h.past.push(prevElements);
    if (h.past.length > MAX_HISTORY_PER_PAGE) {
      h.past.shift();
    }
    h.future = [];
  }

  get canUndo(): boolean {
    return this.getHistory(this.activePage.id).past.length > 0;
  }

  get canRedo(): boolean {
    return this.getHistory(this.activePage.id).future.length > 0;
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    this.doc.updatedAt = new Date().toISOString();
    for (const fn of this.listeners) fn();
  }

  addElement(el: BoardElement): void {
    const page = this.activePage;
    this.pushSnapshot(page.id, page.elements);
    page.elements = [...page.elements, el];
    this.emit();
  }

  beginTransaction(): void {
    if (!this.transactionSnapshot) {
      this.transactionSnapshot = this.activePage.elements;
    }
  }

  updateElementsLive(nextElements: BoardElement[]): void {
    if (nextElements === this.activePage.elements) return;
    this.activePage.elements = nextElements;
    this.emit();
  }

  commitTransaction(): void {
    if (this.transactionSnapshot !== null) {
      if (this.transactionSnapshot !== this.activePage.elements) {
        this.pushSnapshot(this.activePage.id, this.transactionSnapshot);
      }
      this.transactionSnapshot = null;
      this.emit();
    }
  }

  clearActivePageInk(): void {
    const page = this.activePage;
    const lockedOnly = page.elements.filter((el) => el.type === 'image' && el.locked);
    if (lockedOnly.length === page.elements.length) return;
    this.pushSnapshot(page.id, page.elements);
    page.elements = lockedOnly;
    this.emit();
  }

  clearAllPageContent(): void {
    const page = this.activePage;
    if (page.elements.length === 0) return;
    this.pushSnapshot(page.id, page.elements);
    page.elements = [];
    this.emit();
  }

  undo(): boolean {
    const page = this.activePage;
    const h = this.getHistory(page.id);
    const prev = h.past.pop();
    if (!prev) return false;
    h.future.push(page.elements);
    page.elements = prev;
    this.emit();
    return true;
  }

  redo(): boolean {
    const page = this.activePage;
    const h = this.getHistory(page.id);
    const next = h.future.pop();
    if (!next) return false;
    h.past.push(page.elements);
    page.elements = next;
    this.emit();
    return true;
  }

  setBackground(background: BackgroundTheme, pattern?: GridPattern): void {
    const page = this.activePage;
    page.background = background;
    if (pattern !== undefined) {
      page.pattern = pattern;
      const meta = NOTEBOOK_PRESETS.find((p) => p.pattern === pattern);
      if (meta && page.showMargin === undefined) {
        page.showMargin = meta.defaultMargin;
      }
    }
    this.emit();
  }

  setPattern(pattern: GridPattern): void {
    const page = this.activePage;
    page.pattern = pattern;
    const meta = NOTEBOOK_PRESETS.find((p) => p.pattern === pattern);
    if (meta) {
      page.showMargin = meta.defaultMargin;
    }
    this.emit();
  }

  setNotebookOptions(showMargin: boolean, boldLines: boolean): void {
    const page = this.activePage;
    page.showMargin = showMargin;
    page.boldLines = boldLines;
    this.emit();
  }

  addPage(afterCurrent = true): number {
    const ref = this.activePage;
    const bg: BackgroundTheme =
      ref.background === 'transparent' ? 'chalk-green' : ref.background;
    const newPage = createBlankPage(
      bg,
      ref.pattern,
      Boolean(ref.showMargin),
      Boolean(ref.boldLines),
    );
    const insertIdx = afterCurrent ? this.doc.activePageIndex + 1 : this.doc.pages.length;
    this.doc.pages.splice(insertIdx, 0, newPage);
    this.doc.activePageIndex = insertIdx;
    this.emit();
    return insertIdx;
  }

  insertPageWithElements(
    elements: BoardElement[],
    background: BackgroundTheme = 'chalk-green',
  ): number {
    const ref = this.activePage;
    const page = createBlankPage(
      background,
      ref.pattern,
      Boolean(ref.showMargin),
      Boolean(ref.boldLines),
    );
    page.elements = elements;
    const insertIdx = this.doc.activePageIndex + 1;
    this.doc.pages.splice(insertIdx, 0, page);
    this.doc.activePageIndex = insertIdx;
    this.emit();
    return insertIdx;
  }

  deletePage(index = this.doc.activePageIndex): void {
    if (this.doc.pages.length <= 1) {
      this.activePage.elements = [];
      this.histories.delete(this.activePage.id);
      this.emit();
      return;
    }
    const [removed] = this.doc.pages.splice(index, 1);
    if (removed) this.histories.delete(removed.id);
    this.doc.activePageIndex = Math.max(
      0,
      Math.min(this.doc.pages.length - 1, this.doc.activePageIndex),
    );
    this.emit();
  }

  goToPage(index: number): void {
    if (index < 0 || index >= this.doc.pages.length) return;
    if (index === this.doc.activePageIndex) return;
    this.doc.activePageIndex = index;
    this.emit();
  }

  loadDocument(doc: BoardDocument): void {
    this.doc = doc;
    this.histories.clear();
    this.transactionSnapshot = null;
    this.emit();
  }

  resetNewLesson(background: BackgroundTheme = 'chalk-green'): void {
    const firstPage = createBlankPage(background, 'none');
    this.doc = {
      version: 1,
      title: `OpenNote_${new Date().toISOString().slice(0, 10)}`,
      updatedAt: new Date().toISOString(),
      activePageIndex: 0,
      pages: [firstPage],
    };
    this.histories.clear();
    this.transactionSnapshot = null;
    this.emit();
  }

  serialize(): string {
    return JSON.stringify(this.doc);
  }

  static deserialize(json: string): BoardStore {
    const parsed = JSON.parse(json) as BoardDocument;
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.pages)) {
      throw new Error('Invalid OpenNote document');
    }
    return new BoardStore(parsed);
  }
}
