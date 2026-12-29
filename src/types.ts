export type TabId = "home" | "files" | "tools" | "settings";

export type FilterPreset =
  | "original"
  | "magic"
  | "bw"
  | "grayscale"
  | "lighten"
  | "whiteboard";

export type PdfPageSize = "a4" | "letter" | "fit";
export type CompressionTier = "high" | "balanced" | "small";

export interface Point2D {
  x: number; // normalized 0..1
  y: number; // normalized 0..1
}

export interface CropQuad {
  tl: Point2D;
  tr: Point2D;
  br: Point2D;
  bl: Point2D;
}

export interface StrokePath {
  color: string;
  width: number;
  points: Point2D[]; // normalized 0..1 within signature pad
}

export interface SignatureItem {
  id: string;
  name: string;
  createdAt: number;
  strokes: StrokePath[];
}

export interface PlacedSignature {
  signatureId: string;
  strokes: StrokePath[];
  placement: "bottom-right" | "bottom-left" | "bottom-center" | "center";
  scale: number; // 0.18 .. 0.45
}

export interface WatermarkConfig {
  enabled: boolean;
  text: string;
  opacity: number; // 0.08 .. 0.45
  tiled: boolean;
}

export interface EraseBox {
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
}

export interface ScanPage {
  id: string;
  /** Original uncropped captured/imported image data URL */
  originalUrl: string;
  /** Processed (dewarped + filtered + annotated) JPEG/PNG data URL */
  processedUrl: string;
  width: number;
  height: number;
  byteSize: number;
  crop: CropQuad;
  rotation: 0 | 90 | 180 | 270;
  filter: FilterPreset;
  brightness: number; // -40..40
  contrast: number; // -40..40
  watermark?: WatermarkConfig;
  signature?: PlacedSignature;
  eraseBoxes: EraseBox[];
  ocrText?: string;
  timestampOverlay?: string;
}

export interface ScanDocument {
  id: string;
  title: string;
  folderId: string | null;
  pages: ScanPage[];
  createdAt: number;
  updatedAt: number;
  tags: string[];
  lockedPin?: string;
  docType: "document" | "id-card" | "whiteboard" | "book" | "receipt" | "signed";
}

export interface Folder {
  id: string;
  name: string;
  icon: "signed" | "folder" | "id" | "work";
  createdAt: number;
  system?: boolean;
}

export interface AppSettings {
  themeMode: "light" | "dark";
  defaultFilter: FilterPreset;
  defaultPageSize: PdfPageSize;
  defaultCompression: CompressionTier;
  autoEdgeDetect: boolean;
  addTimestampByDefault: boolean;
}

export type ToolId =
  | "smart-scan"
  | "id-cards"
  | "extract-text"
  | "id-photo"
  | "formula"
  | "book"
  | "slides"
  | "whiteboard"
  | "timestamp"
  | "batch-scan"
  | "import-images"
  | "import-files"
  | "to-word"
  | "to-excel"
  | "to-txt"
  | "pdf-to-images"
  | "pdf-to-long-image"
  | "sign"
  | "watermark"
  | "smart-erase"
  | "restore-photo"
  | "merge-files"
  | "extract-pages"
  | "reorder-pages"
  | "lock-pdf"
  | "compress-pdf"
  | "qr-scan"
  | "print"
  | "backup";

export type ScannerMode =
  | "docs"
  | "id-card"
  | "book"
  | "whiteboard"
  | "ocr"
  | "qr"
  | "formula";

export type ConvertFormat = "word" | "excel" | "pdf" | "jpg" | "long-image" | "txt";

export type ActiveScreen =
  | null
  | {
      type: "scanner";
      mode: ScannerMode;
      targetDocId?: string;
      addTimestamp?: boolean;
      forcedFilter?: FilterPreset;
      convertAfter?: ConvertFormat;
    }
  | { type: "import-files" }
  | { type: "convert"; format: ConvertFormat }
  | { type: "select-doc"; tool: ToolId; title: string; subtitle: string };

export interface ToastMessage {
  id: number;
  text: string;
  tone: "success" | "info" | "error";
}
