export type LanguageCode = 'ro' | 'ru' | 'en' | 'tr';

export type BackgroundTheme =
  | 'chalk-green'
  | 'chalk-dark'
  | 'paper-warm'
  | 'white'
  | 'transparent';

export type GridPattern = 'none' | 'grid' | 'ruled' | 'english-4line' | 'axes';

export type ActiveTool =
  | 'select'
  | 'pen'
  | 'highlighter'
  | 'eraser'
  | 'shape'
  | 'text';

export type ShapeKind = 'line' | 'arrow' | 'rect' | 'ellipse' | 'triangle';

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface StrokeElement {
  id: string;
  type: 'stroke';
  tool: 'pen' | 'highlighter';
  points: StrokePoint[];
  color: string;
  size: number;
  opacity: number;
  zoneIndex?: number;
}

export interface ShapeElement {
  id: string;
  type: 'shape';
  shape: ShapeKind;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  size: number;
  zoneIndex?: number;
}

export interface TextElement {
  id: string;
  type: 'text';
  x: number;
  y: number;
  text: string;
  color: string;
  fontSize: number;
}

export interface ImageElement {
  id: string;
  type: 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  dataUrl: string;
  locked?: boolean;
}

export type BoardElement =
  | StrokeElement
  | ShapeElement
  | TextElement
  | ImageElement;

export interface BoardPage {
  id: string;
  background: BackgroundTheme;
  pattern: GridPattern;
  elements: BoardElement[];
}

export interface BoardDocument {
  version: 1;
  title: string;
  updatedAt: string;
  activePageIndex: number;
  pages: BoardPage[];
}

export interface ViewportTransform {
  panX: number;
  panY: number;
  scale: number;
}

export interface PointerSample {
  pointerId: number;
  pointerType: string;
  clientX: number;
  clientY: number;
  width: number;
  height: number;
  pressure: number;
}

export interface RectBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}
