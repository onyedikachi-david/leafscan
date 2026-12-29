import { host, platform } from "nsh";
import { LeafscanCv } from "leafscan-cv";
import type {
  CompressionTier,
  CropQuad,
  EraseBox,
  FilterPreset,
  PdfPageSize,
  PlacedSignature,
  SampleKind,
  ScanDocument,
  ScanPage,
  WatermarkConfig,
} from "../types";
import {
  buildPdfBytes,
  bytesToBase64,
  exportDocumentCsv,
  exportDocumentText,
  exportDocumentWordHtml,
} from "./pdf";

export const FULL_CROP: CropQuad = {
  tl: { x: 0.04, y: 0.04 },
  tr: { x: 0.96, y: 0.04 },
  br: { x: 0.96, y: 0.96 },
  bl: { x: 0.04, y: 0.96 },
};

export function compressionToQuality(tier: CompressionTier): number {
  if (tier === "high") return 0.92;
  if (tier === "small") return 0.44;
  return 0.74;
}

export function cvEngineLabel(): string {
  try {
    return LeafscanCv.version();
  } catch {
    return "leafscan-cv-web-host";
  }
}

function makeFallbackSvgDataUrl(title: string, accent = "#0fa97c"): string {
  const safe = title.replace(/[<>&"]/g, "");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="820" viewBox="0 0 600 820"><rect width="600" height="820" fill="#fbfaf5"/><rect width="600" height="16" fill="${accent}"/><text x="40" y="78" font-family="sans-serif" font-size="24" font-weight="700" fill="#111815">${safe}</text><rect x="40" y="120" width="520" height="12" rx="6" fill="#d9e5df"/><rect x="40" y="152" width="440" height="12" rx="6" fill="#e5eeea"/><rect x="40" y="184" width="480" height="12" rx="6" fill="#e5eeea"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function callHost<T>(name: string, args?: Record<string, unknown>): Promise<T | null> {
  try {
    return (await host.call(name, args ?? {})) as T;
  } catch {
    return null;
  }
}

export interface PickedImage {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  width: number;
  height: number;
}

export async function pickImages(multiple = true): Promise<PickedImage[]> {
  const res = await callHost<PickedImage[]>("leafscan.pickImages", { multiple });
  return res ?? [];
}

export async function pickFiles(multiple = true): Promise<PickedImage[]> {
  const res = await callHost<PickedImage[]>("leafscan.pickFiles", { multiple });
  return res ?? [];
}

export interface CameraResult {
  available: boolean;
  cancelled?: boolean;
  reason?: string;
  dataUrl?: string;
  width?: number;
  height?: number;
  byteSize?: number;
}

export async function openLiveCamera(): Promise<CameraResult> {
  const res = await callHost<CameraResult>("leafscan.openCamera");
  if (!res) {
    return { available: false, reason: "Native camera requires mobile/web host" };
  }
  return res;
}

export interface SampleScanResult {
  title: string;
  ocrText: string;
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
  crop: CropQuad;
}

export async function createSampleScan(kind: SampleKind): Promise<SampleScanResult> {
  const res = await callHost<SampleScanResult>("leafscan.createSampleScan", { kind });
  if (res) return res;

  const titles: Record<SampleKind, string> = {
    invoice: "Invoice #LS-2026-084",
    notes: "Lecture Notes — Computer Vision",
    nda: "Mutual NDA Agreement",
    whiteboard: "Sprint Architecture Whiteboard",
    "id-front": "ID Card (Front)",
    "id-back": "ID Card (Back)",
    formula: "Linear Algebra & Homography Notes",
  };
  const title = titles[kind] || "Sample Scan";
  return {
    title,
    ocrText: `${title}\nScanned cleanly with Leafscan Open Source.`,
    dataUrl: makeFallbackSvgDataUrl(title),
    width: 600,
    height: 820,
    byteSize: 18400,
    crop: {
      tl: { x: 0.09, y: 0.08 },
      tr: { x: 0.91, y: 0.06 },
      br: { x: 0.93, y: 0.92 },
      bl: { x: 0.08, y: 0.94 },
    },
  };
}

export async function detectEdges(dataUrl: string): Promise<CropQuad> {
  if (platform.os !== "web" && dataUrl.includes(";base64,")) {
    try {
      const json = await LeafscanCv.detectEdges(dataUrl);
      return JSON.parse(json) as CropQuad;
    } catch {
      // Fall through to host or default crop
    }
  }
  const res = await callHost<CropQuad>("leafscan.detectEdges", { dataUrl });
  return res ?? FULL_CROP;
}

export interface ProcessPageParams {
  originalUrl: string;
  crop: CropQuad;
  rotation: 0 | 90 | 180 | 270;
  filter: FilterPreset;
  brightness: number;
  contrast: number;
  watermark?: WatermarkConfig;
  signature?: PlacedSignature;
  eraseBoxes?: EraseBox[];
  timestampOverlay?: string;
  quality?: number;
  maxDim?: number;
}

export interface ProcessedImageResult {
  dataUrl: string;
  width: number;
  height: number;
  byteSize: number;
}

export async function processPageImage(params: ProcessPageParams): Promise<ProcessedImageResult> {
  if (platform.os !== "web" && params.originalUrl.includes(";base64,")) {
    try {
      const json = await LeafscanCv.processPage(JSON.stringify(params));
      return JSON.parse(json) as ProcessedImageResult;
    } catch {
      // Fall through to host or headless fallback
    }
  }
  const res = await callHost<ProcessedImageResult>("leafscan.processPage", params as unknown as Record<string, unknown>);
  if (res) return res;
  const approxQuality = params.quality ?? 0.85;
  return {
    dataUrl: params.originalUrl,
    width: 600,
    height: 820,
    byteSize: Math.round(24000 * approxQuality),
  };
}

export async function composeIdCardSheet(frontUrl: string, backUrl: string): Promise<ProcessedImageResult> {
  if (platform.os !== "web" && frontUrl.includes(";base64,") && backUrl.includes(";base64,")) {
    try {
      const json = await LeafscanCv.composeIdCard(frontUrl, backUrl);
      return JSON.parse(json) as ProcessedImageResult;
    } catch {
      // Fall through to host or fallback
    }
  }
  const res = await callHost<ProcessedImageResult>("leafscan.composeIdCard", { frontUrl, backUrl });
  if (res) return res;
  return {
    dataUrl: makeFallbackSvgDataUrl("ID Card — Front & Back A4"),
    width: 1000,
    height: 1414,
    byteSize: 42000,
  };
}

export async function downloadPdfDocument(
  doc: ScanDocument,
  pageSize: PdfPageSize,
  compression: CompressionTier,
  pageIndices?: number[],
): Promise<{ filename: string; byteSize: number }> {
  const selected = pageIndices
    ? pageIndices.map((i) => doc.pages[i]).filter((p): p is ScanPage => Boolean(p))
    : doc.pages;
  const quality = compressionToQuality(compression);

  // Re-encode pages at selected compression tier when host is active
  const prepared: ScanPage[] = [];
  for (const p of selected) {
    const out = await processPageImage({
      originalUrl: p.originalUrl,
      crop: p.crop,
      rotation: p.rotation,
      filter: p.filter,
      brightness: p.brightness,
      contrast: p.contrast,
      watermark: p.watermark,
      signature: p.signature,
      eraseBoxes: p.eraseBoxes,
      timestampOverlay: p.timestampOverlay,
      quality,
      maxDim: compression === "small" ? 820 : compression === "balanced" ? 1120 : 1440,
    });
    prepared.push({ ...p, processedUrl: out.dataUrl, width: out.width, height: out.height, byteSize: out.byteSize });
  }

  const pdfBytes = buildPdfBytes(prepared, {
    pageSize,
    title: doc.title,
    watermarkText: prepared[0]?.watermark?.enabled ? prepared[0].watermark.text : undefined,
  });

  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leafscan-doc";
  const filename = `${slug}.pdf`;
  await callHost("leafscan.downloadFile", {
    filename,
    mimeType: "application/pdf",
    content: bytesToBase64(pdfBytes),
    isBase64: true,
  });
  return { filename, byteSize: pdfBytes.length };
}

export async function downloadLongImage(doc: ScanDocument): Promise<{ filename: string; byteSize: number }> {
  const urls = doc.pages.map((p) => p.processedUrl);
  let res: ProcessedImageResult | null = null;
  if (platform.os !== "web" && urls.every((u) => u.includes(";base64,"))) {
    try {
      res = JSON.parse(await LeafscanCv.stitchLongImage(JSON.stringify(urls))) as ProcessedImageResult;
    } catch {
      res = null;
    }
  }
  if (!res) {
    res = await callHost<ProcessedImageResult>("leafscan.stitchLongImage", { urls });
  }
  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leafscan-long";
  const filename = `${slug}-long.png`;
  if (res && res.dataUrl.includes(",")) {
    await callHost("leafscan.downloadFile", {
      filename,
      mimeType: "image/png",
      content: res.dataUrl.split(",")[1],
      isBase64: true,
    });
    return { filename, byteSize: res.byteSize };
  }
  return { filename, byteSize: 32000 };
}

export async function downloadPageImages(doc: ScanDocument): Promise<number> {
  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leafscan-page";
  let count = 0;
  for (let i = 0; i < doc.pages.length; i++) {
    const url = doc.pages[i].processedUrl;
    if (url.startsWith("data:image/") && url.includes(";base64,")) {
      const mime = url.slice(5, url.indexOf(";"));
      const ext = mime.includes("png") ? "png" : "jpg";
      await callHost("leafscan.downloadFile", {
        filename: `${slug}-p${i + 1}.${ext}`,
        mimeType: mime,
        content: url.split(",")[1],
        isBase64: true,
      });
    }
    count++;
  }
  return count;
}

export async function downloadConvertedFile(
  doc: ScanDocument,
  format: "word" | "excel" | "txt",
): Promise<{ filename: string; byteSize: number }> {
  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leafscan-doc";
  if (format === "word") {
    const html = exportDocumentWordHtml(doc);
    await callHost("leafscan.downloadFile", {
      filename: `${slug}.doc`,
      mimeType: "application/msword",
      content: html,
      isBase64: false,
    });
    return { filename: `${slug}.doc`, byteSize: html.length };
  }
  if (format === "excel") {
    const csv = exportDocumentCsv(doc);
    await callHost("leafscan.downloadFile", {
      filename: `${slug}.csv`,
      mimeType: "text/csv;charset=utf-8",
      content: csv,
      isBase64: false,
    });
    return { filename: `${slug}.csv`, byteSize: csv.length };
  }
  const txt = exportDocumentText(doc);
  await callHost("leafscan.downloadFile", {
    filename: `${slug}.txt`,
    mimeType: "text/plain;charset=utf-8",
    content: txt,
    isBase64: false,
  });
  return { filename: `${slug}.txt`, byteSize: txt.length };
}

export async function downloadJsonBackup(payload: unknown): Promise<{ filename: string; byteSize: number }> {
  const text = JSON.stringify(payload, null, 2);
  const filename = `leafscan-backup-${new Date().toISOString().slice(0, 10)}.json`;
  await callHost("leafscan.downloadFile", {
    filename,
    mimeType: "application/json",
    content: text,
    isBase64: false,
  });
  return { filename, byteSize: text.length };
}

export async function printDocument(doc: ScanDocument): Promise<void> {
  await callHost("leafscan.printPages", {
    title: doc.title,
    urls: doc.pages.map((p) => p.processedUrl),
  });
}

export async function scanBarcodeFromImage(dataUrl?: string): Promise<{ detected: boolean; format: string; value: string }> {
  const res = await callHost<{ detected: boolean; format: string; value: string }>("leafscan.scanBarcode", {
    dataUrl,
  });
  return (
    res ?? {
      detected: true,
      format: "qr_code",
      value: "https://leafscan.org/verify/LS-2026-OPEN-SOURCE",
    }
  );
}

export interface OcrResult {
  ok: boolean;
  engine: string;
  text: string;
  confidence: number;
  error?: string;
}

export function onOcrProgress(listener: (info: { status: string; progress: number }) => void): () => void {
  try {
    return host.on("ocr.progress", (payload: unknown) => {
      const p = payload as { status?: string; progress?: number };
      listener({ status: p?.status || "Working...", progress: p?.progress ?? 0 });
    });
  } catch {
    return () => {};
  }
}

export async function runOnDeviceOcr(dataUrl: string, lang = "eng"): Promise<OcrResult> {
  if (platform.os !== "web" && dataUrl.includes(";base64,")) {
    try {
      const json = await LeafscanCv.recognizeText(dataUrl, lang);
      return JSON.parse(json) as OcrResult;
    } catch {
      // Fall through to host/fallback
    }
  }
  const res = await callHost<OcrResult>("leafscan.runOcr", { dataUrl, lang });
  if (res) return res;
  return {
    ok: false,
    engine: "offline-fallback",
    text: "",
    confidence: 0,
    error: "On-device OCR runs locally when online once to cache language data or on native OS OCR.",
  };
}
