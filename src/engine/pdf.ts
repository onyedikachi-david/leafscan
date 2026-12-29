import type { PdfPageSize, ScanDocument, ScanPage } from "../types";

export interface PdfBuildOptions {
  pageSize: PdfPageSize;
  title?: string;
  watermarkText?: string;
  passwordNote?: string;
}

interface JpegInfo {
  bytes: Uint8Array;
  width: number;
  height: number;
}

const enc = new TextEncoder();

function base64ToBytes(b64: string): Uint8Array {
  const clean = b64.replace(/\s+/g, "");
  if (typeof atob === "function") {
    const bin = atob(clean);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  }
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const lookup = new Uint8Array(256);
  for (let i = 0; i < alphabet.length; i++) lookup[alphabet.charCodeAt(i)] = i;
  let len = Math.floor((clean.length * 3) / 4);
  if (clean.endsWith("==")) len -= 2;
  else if (clean.endsWith("=")) len -= 1;
  const out = new Uint8Array(len);
  let p = 0;
  for (let i = 0; i < clean.length; i += 4) {
    const a = lookup[clean.charCodeAt(i)];
    const b = lookup[clean.charCodeAt(i + 1)];
    const c = lookup[clean.charCodeAt(i + 2)];
    const d = lookup[clean.charCodeAt(i + 3)];
    if (p < len) out[p++] = (a << 2) | (b >> 4);
    if (p < len) out[p++] = ((b & 15) << 4) | (c >> 2);
    if (p < len) out[p++] = ((c & 3) << 6) | d;
  }
  return out;
}

function parseJpegFromDataUrl(url: string, fallbackW: number, fallbackH: number): JpegInfo | null {
  const match = /^data:image\/jpe?g;base64,(.+)$/i.exec(url);
  if (!match) return null;
  const bytes = base64ToBytes(match[1]);
  let width = fallbackW || 800;
  let height = fallbackH || 1100;

  // Parse SOF0/SOF2 marker to read exact JPEG pixel dimensions
  let offset = 2;
  while (offset + 8 < bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1];
    if (marker === 0xd8 || marker === 0xd9 || marker === 0x01) {
      offset += 2;
      continue;
    }
    const segLen = (bytes[offset + 2] << 8) | bytes[offset + 3];
    if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
      height = (bytes[offset + 5] << 8) | bytes[offset + 6];
      width = (bytes[offset + 7] << 8) | bytes[offset + 8];
      break;
    }
    if (segLen < 2) break;
    offset += 2 + segLen;
  }

  return { bytes, width, height };
}

function escapePdfString(input: string): string {
  return input
    .replace(/\\/g, "\\\\")
    .replace(/\(/g, "\\(")
    .replace(/\)/g, "\\)")
    .replace(/[^\x20-\x7e]/g, " ");
}

function pageDimensionsPt(size: PdfPageSize, imgW: number, imgH: number): [number, number] {
  if (size === "a4") return [595.28, 841.89];
  if (size === "letter") return [612, 792];
  const maxW = 595.28;
  const ratio = imgH > 0 && imgW > 0 ? imgH / imgW : 1.414;
  return [maxW, Math.max(240, Math.min(1200, maxW * ratio))];
}

function concatChunks(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let pos = 0;
  for (const c of chunks) {
    out.set(c, pos);
    pos += c.length;
  }
  return out;
}

/**
 * Generates a standards-compliant PDF 1.4 binary document directly from scanned pages.
 * Runs cleanly on every NSH target (Web, iOS, Android, macOS, Windows, Linux, headless tests).
 */
export function buildPdfBytes(pages: ScanPage[], options: PdfBuildOptions): Uint8Array {
  const safePages = pages.length > 0 ? pages : [];
  const chunks: Uint8Array[] = [];
  const offsets: number[] = [0]; // object 0 is the free head
  let cursor = 0;

  const pushBytes = (b: Uint8Array) => {
    chunks.push(b);
    cursor += b.length;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  // Header with binary marker bytes
  pushBytes(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));

  const addObject = (body: Uint8Array | string): number => {
    const id = offsets.length;
    offsets.push(cursor);
    pushStr(`${id} 0 obj\n`);
    if (typeof body === "string") pushStr(body);
    else pushBytes(body);
    pushStr("\nendobj\n");
    return id;
  };

  // Reserve Catalog (1), Pages (2), Font (3), Info (4)
  // We'll build objects in strict numeric order:
  // 1 = Catalog, 2 = Pages, 3 = Helvetica Font, 4 = Info, then per page: Image (if jpeg), Content, Page
  // Actually let's allocate Page IDs cleanly by creating children first, then Pages, then Catalog!
  const fontId = addObject("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  const pageIds: number[] = [];

  // Placeholder pages object ID will be known after we add pages; PDF allows any object order!
  // Let's compute the pagesObjId ahead of time: each page uses 2 or 3 objects.
  const pageEntries = safePages.map((p, idx) => ({
    page: p,
    index: idx,
    jpeg: parseJpegFromDataUrl(p.processedUrl, p.width, p.height),
  }));

  const extraObjCount = pageEntries.reduce((acc, e) => acc + (e.jpeg ? 3 : 2), 0);
  const pagesObjId = 1 + extraObjCount + 1; // font(1) + page objects + pagesObjId

  for (const entry of pageEntries) {
    const { page, index, jpeg } = entry;
    const [pw, ph] = pageDimensionsPt(options.pageSize, jpeg?.width ?? page.width, jpeg?.height ?? page.height);
    let imgObjId: number | null = null;

    if (jpeg) {
      const header = enc.encode(
        `<< /Type /XObject /Subtype /Image /Width ${jpeg.width} /Height ${jpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.bytes.length} >>\nstream\n`,
      );
      const footer = enc.encode("\nendstream");
      imgObjId = addObject(concatChunks([header, jpeg.bytes, footer]));
    }

    const ops: string[] = [];
    // White page background
    ops.push(`1 1 1 rg 0 0 ${pw.toFixed(2)} ${ph.toFixed(2)} re f`);

    if (jpeg && imgObjId !== null) {
      const margin = options.pageSize === "fit" ? 0 : 18;
      const availW = pw - margin * 2;
      const availH = ph - margin * 2;
      const scale = Math.min(availW / jpeg.width, availH / jpeg.height);
      const drawW = jpeg.width * scale;
      const drawH = jpeg.height * scale;
      const dx = (pw - drawW) / 2;
      const dy = (ph - drawH) / 2;
      ops.push(`q ${drawW.toFixed(2)} 0 0 ${drawH.toFixed(2)} ${dx.toFixed(2)} ${dy.toFixed(2)} cm /Im0 Do Q`);
    } else {
      // Vector fallback page (used in headless tests or non-JPEG assets)
      const heading = escapePdfString(options.title || `Leafscan Document - Page ${index + 1}`);
      const snippet = escapePdfString((page.ocrText || "Scanned with Leafscan Open Source").slice(0, 140));
      ops.push("0.06 0.66 0.49 rg 36 780 523 32 re f");
      ops.push(`BT /F1 14 Tf 1 1 1 rg 48 791 Td (${heading}) Tj ET`);
      ops.push(`BT /F1 11 Tf 0.12 0.16 0.14 rg 48 730 Td (${snippet}) Tj ET`);
    }

    const wm = options.watermarkText || (page.watermark?.enabled ? page.watermark.text : "");
    if (wm) {
      const safeWm = escapePdfString(wm);
      ops.push("q 0.72 0.78 0.75 rg");
      ops.push(`BT /F1 34 Tf 0.707 0.707 -0.707 0.707 ${(pw * 0.24).toFixed(1)} ${(ph * 0.36).toFixed(1)} Tm (${safeWm}) Tj ET`);
      ops.push("Q");
    }

    const streamStr = ops.join("\n");
    const streamBytes = enc.encode(streamStr);
    const contentId = addObject(
      concatChunks([
        enc.encode(`<< /Length ${streamBytes.length} >>\nstream\n`),
        streamBytes,
        enc.encode("\nendstream"),
      ]),
    );

    const xobjPart = imgObjId !== null ? ` /XObject << /Im0 ${imgObjId} 0 R >>` : "";
    const pageId = addObject(
      `<< /Type /Page /Parent ${pagesObjId} 0 R /MediaBox [0 0 ${pw.toFixed(2)} ${ph.toFixed(2)}] /Resources << /Font << /F1 ${fontId} 0 R >>${xobjPart} >> /Contents ${contentId} 0 R >>`,
    );
    pageIds.push(pageId);
  }

  const actualPagesId = addObject(
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`,
  );
  const catalogId = addObject(`<< /Type /Catalog /Pages ${actualPagesId} 0 R >>`);
  const infoId = addObject(
    `<< /Title (${escapePdfString(options.title || "Leafscan Document")}) /Creator (Leafscan Open Source) /Producer (Leafscan NSH Engine 1.0) >>`,
  );

  // Cross-reference table
  const xrefOffset = cursor;
  pushStr(`xref\n0 ${offsets.length}\n`);
  pushStr("0000000000 65535 f \n");
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${offsets.length} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  );

  return concatChunks(chunks);
}

export function bytesToBase64(bytes: Uint8Array): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const b = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const n = (a << 16) | (b << 8) | c;
    out += alphabet[(n >> 18) & 63];
    out += alphabet[(n >> 12) & 63];
    out += i + 1 < bytes.length ? alphabet[(n >> 6) & 63] : "=";
    out += i + 2 < bytes.length ? alphabet[n & 63] : "=";
  }
  return out;
}

export function exportDocumentText(doc: ScanDocument): string {
  return doc.pages
    .map((p, i) => `--- Page ${i + 1} ---\n${p.ocrText || "(No extracted text yet)"}`)
    .join("\n\n");
}

export function exportDocumentWordHtml(doc: ScanDocument): string {
  const body = doc.pages
    .map(
      (p, i) =>
        `<section style="margin-bottom:24px;page-break-after:always;"><h2>${doc.title} — Page ${i + 1}</h2><pre style="font-family:Georgia,serif;white-space:pre-wrap;">${(p.ocrText || "").replace(/</g, "&lt;")}</pre></section>`,
    )
    .join("\n");
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${doc.title}</title></head><body>${body}</body></html>`;
}

export function exportDocumentCsv(doc: ScanDocument): string {
  const rows: string[] = ["Page,Line,Content"];
  doc.pages.forEach((p, pageIdx) => {
    const lines = (p.ocrText || "").split(/\r?\n/).filter((l) => l.trim().length > 0);
    lines.forEach((line, lineIdx) => {
      const escaped = `"${line.replace(/"/g, '""')}"`;
      rows.push(`${pageIdx + 1},${lineIdx + 1},${escaped}`);
    });
  });
  return rows.join("\n");
}
