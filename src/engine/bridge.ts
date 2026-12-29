import fs from "fs/promises";
import { host, Picker, platform } from "nsh";
import { Camera, Share } from "nsh-extra";
import { LeafscanCv } from "leafscan-cv";
import type {
  CompressionTier,
  CropQuad,
  EraseBox,
  FilterPreset,
  PdfPageSize,
  PlacedSignature,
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

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function fileToDataUrl(file: File, fallbackMime = "image/jpeg"): Promise<string> {
  const buf = await file.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const mime = file.type || fallbackMime;
  const g = globalThis as unknown as { Buffer?: { from(data: Uint8Array): { toString(enc: string): string } } };
  const b64 = g.Buffer ? g.Buffer.from(bytes).toString("base64") : bytesToBase64(bytes);
  return `data:${mime};base64,${b64}`;
}

async function saveOrShareExport(
  filename: string,
  data: Uint8Array | string,
  mimeType: string,
): Promise<{ savedPath?: string; shared?: boolean }> {
  if (platform.os === "web") {
    const isBinary = data instanceof Uint8Array;
    await callHost("leafscan.downloadFile", {
      filename,
      mimeType,
      content: isBinary ? bytesToBase64(data) : data,
      isBase64: isBinary,
    });
    return { shared: true };
  }

  const exportDir = "${dataDir}/exports";
  const filePath = `${exportDir}/${filename}`;
  await fs.mkdir(exportDir, { recursive: true });
  await fs.writeFile(filePath, data);

  try {
    if (await Share.available()) {
      const res = await Share.show({
        title: filename,
        files: [filePath],
      });
      return { savedPath: filePath, shared: res.action === "shared" };
    }
  } catch {
    // Saved cleanly to local app storage even if share sheet is dismissed/unavailable
  }
  return { savedPath: filePath, shared: false };
}

export interface PickedImage {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface PickResult {
  items: PickedImage[];
  error?: string;
}

export async function pickImagesWithStatus(multiple = true): Promise<PickResult> {
  if (platform.os !== "web") {
    try {
      const picked = await Picker.pickImages(
        multiple
          ? { multiple: true, limit: 20, maxDimension: 2048, quality: 0.9, format: "compatible" }
          : { multiple: false, maxDimension: 2048, quality: 0.9, format: "compatible" },
      );
      const out: PickedImage[] = [];
      for (const item of picked) {
        const dataUrl = await fileToDataUrl(item.file, "image/jpeg");
        out.push({
          name: item.file.name || "Photo.jpg",
          type: item.file.type || "image/jpeg",
          size: item.file.size,
          dataUrl,
          width: item.size.width || 1200,
          height: item.size.height || 1600,
        });
      }
      return { items: out };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { items: [], error: msg };
    }
  }

  const res = await callHost<PickedImage[]>("leafscan.pickImages", { multiple });
  return { items: res ?? [] };
}

export async function pickImages(multiple = true): Promise<PickedImage[]> {
  const res = await pickImagesWithStatus(multiple);
  return res.items;
}

export async function pickFilesWithStatus(multiple = true): Promise<PickResult> {
  if (platform.os !== "web") {
    try {
      // Omit restrictive filters on native so Android ACTION_OPEN_DOCUMENT uses "*/*"
      // and surfaces File Manager, Google Drive, Downloads, PDFs, images, and backups reliably.
      const picked = await Picker.pickFiles(
        multiple ? { multiple: true, limit: 20 } : { multiple: false },
      );
      const out: PickedImage[] = [];
      for (const entry of picked) {
        if (!entry.file || entry.status !== "read") continue;
        const lower = (entry.name || entry.file.name || "").toLowerCase();
        const mime =
          entry.type ||
          (lower.endsWith(".json")
            ? "application/json"
            : lower.endsWith(".pdf")
              ? "application/pdf"
              : lower.endsWith(".png")
                ? "image/png"
                : lower.endsWith(".webp")
                  ? "image/webp"
                  : lower.endsWith(".txt")
                    ? "text/plain"
                    : "image/jpeg");
        const dataUrl = await fileToDataUrl(entry.file, mime);
        out.push({
          name: entry.name || entry.file.name || "File",
          type: mime,
          size: entry.size || entry.file.size,
          dataUrl,
          width: 1200,
          height: 1600,
        });
      }
      return { items: out };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { items: [], error: msg };
    }
  }

  const res = await callHost<PickedImage[]>("leafscan.pickFiles", { multiple });
  return { items: res ?? [] };
}

export async function pickFiles(multiple = true): Promise<PickedImage[]> {
  const res = await pickFilesWithStatus(multiple);
  return res.items;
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

export function isLiveCameraSupported(): boolean {
  if (platform.os === "web") return true;
  try {
    return LeafscanCv.liveCameraSupported();
  } catch {
    return false;
  }
}

export async function requestCameraPermission(): Promise<boolean> {
  if (platform.os === "web") return true;
  try {
    return await LeafscanCv.requestCameraPermission();
  } catch {
    return true;
  }
}

export async function readCapturedPhotoDataUrl(path: string): Promise<string> {
  return await LeafscanCv.readCaptureDataUrl(path);
}

export async function splitBookSpreadImage(dataUrl: string): Promise<ProcessedImageResult[]> {
  if (platform.os !== "web" && dataUrl.includes(";base64,")) {
    try {
      const json = await LeafscanCv.splitBookSpread(dataUrl);
      return JSON.parse(json) as ProcessedImageResult[];
    } catch {
      // Fallback below
    }
  }
  const res = await callHost<ProcessedImageResult[]>("leafscan.splitBookSpread", { dataUrl });
  if (res && res.length === 2) return res;
  return [{ dataUrl, width: 1000, height: 1400, byteSize: Math.round(dataUrl.length * 0.75) }];
}

export async function isNativeCameraAvailable(): Promise<boolean> {
  if (platform.os === "web") return false;
  try {
    return await Camera.available();
  } catch {
    return false;
  }
}

export async function openLiveCamera(): Promise<CameraResult> {
  if (platform.os !== "web") {
    try {
      const avail = await Camera.available();
      if (!avail) {
        return { available: false, reason: "No camera available on this device" };
      }
      const photo = await Camera.takePhoto({ maxDimension: 2048, quality: 0.92 });
      if (!photo) {
        return { available: true, cancelled: true };
      }
      const dataUrl = await fileToDataUrl(photo.file, "image/jpeg");
      return {
        available: true,
        dataUrl,
        width: photo.size.width || 1200,
        height: photo.size.height || 1600,
        byteSize: photo.file.size,
      };
    } catch (err) {
      const code = (err as { code?: string } | null)?.code;
      if (code === "EACCES") {
        return {
          available: false,
          reason: "Camera permission denied — enable Camera access in device settings",
        };
      }
      return {
        available: false,
        reason: err instanceof Error ? err.message : "Could not open device camera",
      };
    }
  }

  const res = await callHost<CameraResult>("leafscan.openCamera");
  if (!res) {
    return { available: false, reason: "Camera unavailable in this browser" };
  }
  return res;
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
  await saveOrShareExport(filename, pdfBytes, "application/pdf");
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
    const bytes = base64ToBytes(res.dataUrl.split(",")[1]);
    await saveOrShareExport(filename, bytes, "image/png");
    return { filename, byteSize: bytes.length };
  }
  return { filename, byteSize: 0 };
}

export async function downloadPageImages(doc: ScanDocument): Promise<number> {
  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "leafscan-page";
  const exportedPaths: string[] = [];

  if (platform.os !== "web") {
    await fs.mkdir("${dataDir}/exports", { recursive: true });
  }

  let count = 0;
  for (let i = 0; i < doc.pages.length; i++) {
    const url = doc.pages[i].processedUrl;
    if (url.startsWith("data:image/") && url.includes(";base64,")) {
      const mime = url.slice(5, url.indexOf(";"));
      const ext = mime.includes("png") ? "png" : "jpg";
      const filename = `${slug}-p${i + 1}.${ext}`;
      const b64 = url.split(",")[1];
      if (platform.os === "web") {
        await callHost("leafscan.downloadFile", {
          filename,
          mimeType: mime,
          content: b64,
          isBase64: true,
        });
      } else {
        const filePath = `\${dataDir}/exports/${filename}`;
        await fs.writeFile(filePath, base64ToBytes(b64));
        exportedPaths.push(filePath);
      }
      count++;
    }
  }

  if (platform.os !== "web" && exportedPaths.length > 0) {
    try {
      if (await Share.available()) {
        await Share.show({ title: `${doc.title} (${count} images)`, files: exportedPaths });
      }
    } catch {
      // Saved locally even if share sheet dismissed
    }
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
    await saveOrShareExport(`${slug}.doc`, html, "application/msword");
    return { filename: `${slug}.doc`, byteSize: html.length };
  }
  if (format === "excel") {
    const csv = exportDocumentCsv(doc);
    await saveOrShareExport(`${slug}.csv`, csv, "text/csv;charset=utf-8");
    return { filename: `${slug}.csv`, byteSize: csv.length };
  }
  const txt = exportDocumentText(doc);
  await saveOrShareExport(`${slug}.txt`, txt, "text/plain;charset=utf-8");
  return { filename: `${slug}.txt`, byteSize: txt.length };
}

export async function downloadJsonBackup(payload: unknown): Promise<{ filename: string; byteSize: number }> {
  const text = JSON.stringify(payload, null, 2);
  const filename = `leafscan-backup-${new Date().toISOString().slice(0, 10)}.json`;
  await saveOrShareExport(filename, text, "application/json");
  return { filename, byteSize: text.length };
}

export async function printDocument(doc: ScanDocument): Promise<void> {
  if (platform.os !== "web") {
    await downloadPdfDocument(doc, "a4", "high");
    return;
  }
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
      detected: false,
      format: "none",
      value: "Barcode decoding requires a browser BarcodeDetector or image upload.",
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
    error: "On-device OCR runs locally via Tesseract (install tesseract on desktop or run on Web).",
  };
}
