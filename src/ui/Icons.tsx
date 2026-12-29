import { Canvas, Path2D } from "nsh";

export type IconName =
  | "leaf"
  | "home"
  | "files"
  | "tools"
  | "me"
  | "camera"
  | "scan"
  | "pdf"
  | "image"
  | "folder"
  | "folder-plus"
  | "id-card"
  | "ocr"
  | "sign"
  | "grid"
  | "search"
  | "shield"
  | "lock"
  | "compress"
  | "merge"
  | "extract"
  | "reorder"
  | "watermark"
  | "eraser"
  | "sparkles"
  | "book"
  | "slides"
  | "whiteboard"
  | "formula"
  | "clock"
  | "print"
  | "qr"
  | "word"
  | "excel"
  | "text"
  | "long-image"
  | "plus"
  | "back"
  | "close"
  | "rotate"
  | "crop"
  | "download"
  | "trash"
  | "check"
  | "sun"
  | "moon"
  | "upload"
  | "chevron-right"
  | "layers"
  | "flash"
  | "flash-off"
  | "device";

// Stroke-based crisp 24x24 icon paths
const STROKE_PATHS: Record<IconName, string[]> = {
  leaf: [
    "M19 5C11 5 6 10 5 19C14 18 19 13 19 5Z",
    "M5 19L13 11",
  ],
  home: [
    "M3 10.5L12 3.5L21 10.5",
    "M5.5 9.5V20H18.5V9.5",
    "M9.5 20V14H14.5V20",
  ],
  files: [
    "M6 3.5H14.5L19 8V20.5H6V3.5Z",
    "M14 3.5V8.5H19",
    "M9 12.5H16",
    "M9 16H14",
  ],
  tools: [
    "M4 4H10.5V10.5H4V4Z",
    "M13.5 4H20V10.5H13.5V4Z",
    "M4 13.5H10.5V20H4V13.5Z",
    "M13.5 13.5H20V20H13.5V13.5Z",
  ],
  me: [
    "M12 11.5C14.2 11.5 16 9.7 16 7.5C16 5.3 14.2 3.5 12 3.5C9.8 3.5 8 5.3 8 7.5C8 9.7 9.8 11.5 12 11.5Z",
    "M4.5 20.5C5.2 16.8 8.2 14.5 12 14.5C15.8 14.5 18.8 16.8 19.5 20.5",
  ],
  camera: [
    "M4 8H7L8.8 5.5H15.2L17 8H20V19H4V8Z",
    "M12 16C13.9 16 15.5 14.4 15.5 12.5C15.5 10.6 13.9 9 12 9C10.1 9 8.5 10.6 8.5 12.5C8.5 14.4 10.1 16 12 16Z",
  ],
  scan: [
    "M4 8V5H8",
    "M16 5H20V8",
    "M4 16V19H8",
    "M16 19H20V16",
    "M5 12H19",
  ],
  pdf: [
    "M6 3.5H14.5L19 8V20.5H6V3.5Z",
    "M14 3.5V8.5H19",
    "M8.5 15.5H15.5",
    "M8.5 12.5H12.5",
  ],
  image: [
    "M4 5.5H20V18.5H4V5.5Z",
    "M8.5 10C9.3 10 10 9.3 10 8.5C10 7.7 9.3 7 8.5 7C7.7 7 7 7.7 7 8.5C7 9.3 7.7 10 8.5 10Z",
    "M4.5 16.5L9.5 12L13 15L16 12.5L19.5 16.5",
  ],
  folder: [
    "M3.5 6.5H9.5L11.5 8.5H20.5V18.5H3.5V6.5Z",
  ],
  "folder-plus": [
    "M3.5 6.5H9.5L11.5 8.5H20.5V18.5H3.5V6.5Z",
    "M12 11.5V15.5",
    "M10 13.5H14",
  ],
  "id-card": [
    "M3.5 6H20.5V18H3.5V6Z",
    "M8 11.5C9.1 11.5 10 10.6 10 9.5C10 8.4 9.1 7.5 8 7.5C6.9 7.5 6 8.4 6 9.5C6 10.6 6.9 11.5 8 11.5Z",
    "M5.8 15.2C6.3 13.9 7.1 13.4 8 13.4C8.9 13.4 9.7 13.9 10.2 15.2",
    "M13 10H18",
    "M13 13.5H17",
  ],
  ocr: [
    "M5 6.5H19",
    "M12 6.5V18.5",
    "M9 18.5H15",
    "M5 4.5V6.5",
    "M19 4.5V6.5",
  ],
  sign: [
    "M4 18.5H20",
    "M5.5 14.5C7 11 9.5 7 11 7C12.5 7 10.5 14 12.5 14C14 14 15.5 11.5 17 11.5C18 11.5 18.5 13 19.5 13.5",
    "M14.5 4.5L18.5 8.5",
  ],
  grid: [
    "M4 4H10V10H4V4Z",
    "M14 4H20V10H14V4Z",
    "M4 14H10V20H4V14Z",
    "M14 14H20V20H14V14Z",
  ],
  search: [
    "M11 17.5C14.6 17.5 17.5 14.6 17.5 11C17.5 7.4 14.6 4.5 11 4.5C7.4 4.5 4.5 7.4 4.5 11C4.5 14.6 7.4 17.5 11 17.5Z",
    "M15.8 15.8L20 20",
  ],
  shield: [
    "M12 3.5L19 6.5V12C19 16.5 16 19.5 12 21C8 19.5 5 16.5 5 12V6.5L12 3.5Z",
    "M9 12L11 14L15.5 9.5",
  ],
  lock: [
    "M6 10.5H18V19.5H6V10.5Z",
    "M8.5 10.5V7.5C8.5 5.6 10.1 4 12 4C13.9 4 15.5 5.6 15.5 7.5V10.5",
    "M12 14V16.2",
  ],
  compress: [
    "M4 7H20",
    "M4 17H20",
    "M12 3.5V9.5",
    "M9.5 7.2L12 9.5L14.5 7.2",
    "M12 20.5V14.5",
    "M9.5 16.8L12 14.5L14.5 16.8",
  ],
  merge: [
    "M5 5H13V15H5V5Z",
    "M11 9H19V19H11V9Z",
  ],
  extract: [
    "M5 4H14V16H5V4Z",
    "M11 10H19V20H11V10Z",
    "M15 13V17",
    "M13 15H17",
  ],
  reorder: [
    "M8 5V19",
    "M5 8L8 5L11 8",
    "M16 19V5",
    "M13 16L16 19L19 16",
  ],
  watermark: [
    "M4 18H20",
    "M7 18V15H17V18",
    "M10 15V10.5C10 8.5 8.5 8 8.5 6.5C8.5 5 10 4 12 4C14 4 15.5 5 15.5 6.5C15.5 8 14 8.5 14 10.5V15",
  ],
  eraser: [
    "M5 15.5L13.5 7L19 12.5L12.5 19H7.5L5 15.5Z",
    "M11.5 19H20",
  ],
  sparkles: [
    "M12 3.5L13.8 9.2L19.5 11L13.8 12.8L12 18.5L10.2 12.8L4.5 11L10.2 9.2L12 3.5Z",
    "M18.5 4.5L19 6.5L21 7L19 7.5L18.5 9.5L18 7.5L16 7L18 6.5L18.5 4.5Z",
  ],
  book: [
    "M3.5 5.5H10C11.1 5.5 12 6.4 12 7.5V19C12 17.9 11.1 17 10 17H3.5V5.5Z",
    "M20.5 5.5H14C12.9 5.5 12 6.4 12 7.5V19C12 17.9 12.9 17 14 17H20.5V5.5Z",
  ],
  slides: [
    "M4 5H20V15H4V5Z",
    "M12 15V19.5",
    "M8.5 19.5H15.5",
    "M8.5 11.5L11 9L13 11L15.5 8.5",
  ],
  whiteboard: [
    "M4 5H20V15.5H4V5Z",
    "M7 19.5L9.5 15.5",
    "M17 19.5L14.5 15.5",
    "M7.5 11.5L11 8.5L13.5 11L16.5 8",
  ],
  formula: [
    "M4 13L7 17L10.5 7H20",
    "M13.5 12L18.5 17",
    "M18.5 12L13.5 17",
  ],
  clock: [
    "M12 20C16.4 20 20 16.4 20 12C20 7.6 16.4 4 12 4C7.6 4 4 7.6 4 12C4 16.4 7.6 20 12 20Z",
    "M12 7.5V12L15 14",
  ],
  print: [
    "M7 8V4H17V8",
    "M5 8H19V15.5H17V13H7V15.5H5V8Z",
    "M7 13H17V20H7V13Z",
  ],
  qr: [
    "M4 4H10V10H4V4Z",
    "M14 4H20V10H14V4Z",
    "M4 14H10V20H4V14Z",
    "M14 14H17V17H14V14Z",
    "M18 18H20V20H18V18Z",
  ],
  word: [
    "M5 4H19V20H5V4Z",
    "M8 9L9.8 15.5L12 10.5L14.2 15.5L16 9",
  ],
  excel: [
    "M5 4H19V20H5V4Z",
    "M9 9.5L15 15.5",
    "M15 9.5L9 15.5",
  ],
  text: [
    "M5 6H19",
    "M5 10.5H19",
    "M5 15H15",
    "M5 19H12",
  ],
  "long-image": [
    "M7 3.5H17V20.5H7V3.5Z",
    "M7 10H17",
    "M7 15.5H17",
  ],
  plus: [
    "M12 5V19",
    "M5 12H19",
  ],
  back: [
    "M15 5L8 12L15 19",
  ],
  close: [
    "M6 6L18 18",
    "M18 6L6 18",
  ],
  rotate: [
    "M19 8.5C17.8 5.8 15.1 4 12 4C7.6 4 4 7.6 4 12C4 16.4 7.6 20 12 20C15.5 20 18.5 17.7 19.6 14.5",
    "M19 4.5V8.8H14.8",
  ],
  crop: [
    "M7 3.5V17H20.5",
    "M3.5 7H17V20.5",
  ],
  download: [
    "M12 4V15",
    "M7.5 11L12 15.5L16.5 11",
    "M5 19H19",
  ],
  trash: [
    "M4.5 7H19.5",
    "M9.5 4.5H14.5",
    "M7 7L8 19.5H16L17 7",
    "M10 10.5V16",
    "M14 10.5V16",
  ],
  check: [
    "M5 12.5L10 17.5L19 7.5",
  ],
  sun: [
    "M12 15.5C13.9 15.5 15.5 13.9 15.5 12C15.5 10.1 13.9 8.5 12 8.5C10.1 8.5 8.5 10.1 8.5 12C8.5 13.9 10.1 15.5 12 15.5Z",
    "M12 3.5V5.5",
    "M12 18.5V20.5",
    "M3.5 12H5.5",
    "M18.5 12H20.5",
    "M6 6L7.4 7.4",
    "M16.6 16.6L18 18",
    "M18 6L16.6 7.4",
    "M7.4 16.6L6 18",
  ],
  moon: [
    "M19.5 14.5C18.3 15 17 15.2 15.7 15C11.7 14.4 8.9 10.7 9.5 6.8C9.7 5.6 10.1 4.5 10.8 3.6C6.9 4.2 4 7.6 4 11.7C4 16.2 7.6 19.8 12.1 19.8C15.5 19.8 18.4 17.6 19.5 14.5Z",
  ],
  upload: [
    "M12 15V4",
    "M7.5 8.5L12 4L16.5 8.5",
    "M5 19H19",
  ],
  "chevron-right": [
    "M9 5L16 12L9 19",
  ],
  layers: [
    "M12 4L20 8.5L12 13L4 8.5L12 4Z",
    "M4 13L12 17.5L20 13",
    "M4 16.8L12 20.8L20 16.8",
  ],
  flash: [
    "M13 2L4.5 13.5H11.5L10.5 22L19.5 10.5H12.5L13 2Z",
  ],
  "flash-off": [
    "M13 2L9.5 7",
    "M13.5 10.5H19.5L15.5 15.5",
    "M11.5 13.5H4.5L7.5 9.5",
    "M11.5 13.5L10.5 22L13.5 18",
    "M3 3L21 21",
  ],
  device: [
    "M7 3H17C18.1 3 19 3.9 19 5V19C19 20.1 18.1 21 17 21H7C5.9 21 5 20.1 5 19V5C5 3.9 5.9 3 7 3Z",
    "M11 18H13",
  ],
};

const pathCache = new Map<string, Path2D[]>();

function getPaths(name: IconName): Path2D[] {
  let cached = pathCache.get(name);
  if (!cached) {
    cached = (STROKE_PATHS[name] ?? STROKE_PATHS.leaf).map((d) => new Path2D(d));
    pathCache.set(name, cached);
  }
  return cached;
}

export function Icon(props: { name: IconName; size?: number; color: string; strokeWidth?: number }) {
  return (
    <Canvas
      style={{ width: props.size ?? 22, height: props.size ?? 22 }}
      draw={(cx) => {
        const size = props.size ?? 22;
        const paths = getPaths(props.name);
        cx.scale(size / 24, size / 24);
        cx.strokeStyle = props.color;
        cx.lineWidth = props.strokeWidth ?? 1.95;
        cx.lineCap = "round";
        cx.lineJoin = "round";
        for (const p of paths) {
          cx.stroke(p);
        }
      }}
    />
  );
}
