// Leafscan Web Host Bridge for Native Shell (nsh)
// Provides browser-native camera, file picker, 4-point perspective homography dewarp,
// adaptive scan filters, signature/watermark/redaction compositing, long-image stitching,
// print preview, and real file downloads.

function createCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}

function dataUrlByteSize(dataUrl) {
  const comma = dataUrl.indexOf(",");
  if (comma < 0) return dataUrl.length;
  return Math.floor(((dataUrl.length - comma - 1) * 3) / 4);
}

// Solve 8x8 linear system Ax = b with partial pivoting (for projective homography)
function solveLinear8(A, b) {
  const n = 8;
  const M = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivot][col])) pivot = r;
    }
    const tmp = M[col];
    M[col] = M[pivot];
    M[pivot] = tmp;
    const div = M[col][col];
    if (Math.abs(div) < 1e-10) return null;
    for (let j = col; j <= n; j++) M[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= n; j++) M[r][j] -= factor * M[col][j];
    }
  }
  return M.map((row) => row[n]);
}

// Compute homography mapping destination rectangle (0..dw, 0..dh) -> source quad [tl, tr, br, bl]
function computeInverseHomography(dw, dh, srcPts) {
  const dst = [
    [0, 0],
    [dw, 0],
    [dw, dh],
    [0, dh],
  ];
  const A = [];
  const b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = dst[i];
    const [u, v] = srcPts[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]);
    b.push(v);
  }
  const h = solveLinear8(A, b);
  if (!h) return null;
  return [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1];
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

// Apply real 4-point projective homography dewarp with bilinear sampling
function dewarpImage(img, crop, maxDim = 1280) {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  const srcCanvas = createCanvas(sw, sh);
  const sctx = srcCanvas.getContext("2d", { willReadFrequently: true });
  sctx.drawImage(img, 0, 0, sw, sh);

  const tl = [crop.tl.x * sw, crop.tl.y * sh];
  const tr = [crop.tr.x * sw, crop.tr.y * sh];
  const br = [crop.br.x * sw, crop.br.y * sh];
  const bl = [crop.bl.x * sw, crop.bl.y * sh];

  const isFullRect =
    Math.abs(crop.tl.x) < 0.005 &&
    Math.abs(crop.tl.y) < 0.005 &&
    Math.abs(crop.tr.x - 1) < 0.005 &&
    Math.abs(crop.tr.y) < 0.005 &&
    Math.abs(crop.br.x - 1) < 0.005 &&
    Math.abs(crop.br.y - 1) < 0.005 &&
    Math.abs(crop.bl.x) < 0.005 &&
    Math.abs(crop.bl.y - 1) < 0.005;

  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let dw = Math.max(dist(tl, tr), dist(bl, br));
  let dh = Math.max(dist(tl, bl), dist(tr, br));
  const scale = Math.min(1, maxDim / Math.max(dw, dh, 1));
  dw = Math.max(64, Math.round(dw * scale));
  dh = Math.max(64, Math.round(dh * scale));

  const outCanvas = createCanvas(dw, dh);
  const octx = outCanvas.getContext("2d", { willReadFrequently: true });

  if (isFullRect) {
    octx.drawImage(srcCanvas, 0, 0, dw, dh);
    return outCanvas;
  }

  const H = computeInverseHomography(dw, dh, [tl, tr, br, bl]);
  if (!H) {
    octx.drawImage(srcCanvas, 0, 0, dw, dh);
    return outCanvas;
  }

  const srcData = sctx.getImageData(0, 0, sw, sh).data;
  const dstImg = octx.createImageData(dw, dh);
  const dstData = dstImg.data;
  const [h0, h1, h2, h3, h4, h5, h6, h7] = H;

  for (let y = 0; y < dh; y++) {
    const rowOff = y * dw * 4;
    for (let x = 0; x < dw; x++) {
      const denom = h6 * x + h7 * y + 1;
      const sx = (h0 * x + h1 * y + h2) / denom;
      const sy = (h3 * x + h4 * y + h5) / denom;
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const di = rowOff + x * 4;

      if (ix >= 0 && iy >= 0 && ix < sw - 1 && iy < sh - 1) {
        const fx = sx - ix;
        const fy = sy - iy;
        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const p00 = (iy * sw + ix) * 4;
        const p10 = p00 + 4;
        const p01 = p00 + sw * 4;
        const p11 = p01 + 4;

        dstData[di] = clampByte(srcData[p00] * w00 + srcData[p10] * w10 + srcData[p01] * w01 + srcData[p11] * w11);
        dstData[di + 1] = clampByte(
          srcData[p00 + 1] * w00 + srcData[p10 + 1] * w10 + srcData[p01 + 1] * w01 + srcData[p11 + 1] * w11,
        );
        dstData[di + 2] = clampByte(
          srcData[p00 + 2] * w00 + srcData[p10 + 2] * w10 + srcData[p01 + 2] * w01 + srcData[p11 + 2] * w11,
        );
        dstData[di + 3] = 255;
      } else {
        dstData[di] = 250;
        dstData[di + 1] = 250;
        dstData[di + 2] = 248;
        dstData[di + 3] = 255;
      }
    }
  }
  octx.putImageData(dstImg, 0, 0);
  return outCanvas;
}

function rotateCanvas(canvas, rotation) {
  const deg = ((rotation % 360) + 360) % 360;
  if (deg === 0) return canvas;
  const swap = deg === 90 || deg === 270;
  const out = createCanvas(swap ? canvas.height : canvas.width, swap ? canvas.width : canvas.height);
  const ctx = out.getContext("2d");
  ctx.translate(out.width / 2, out.height / 2);
  ctx.rotate((deg * Math.PI) / 180);
  ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
  return out;
}

function applyDocumentFilter(canvas, filter, brightness = 0, contrast = 0) {
  if (filter === "original" && brightness === 0 && contrast === 0) return canvas;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = imgData.data;
  const len = d.length;

  // Estimate document paper white level via 88th percentile luminance
  const hist = new Uint32Array(256);
  for (let i = 0; i < len; i += 16) {
    const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) | 0;
    hist[lum]++;
  }
  let totalSamples = 0;
  for (let i = 0; i < 256; i++) totalSamples += hist[i];
  let acc = 0;
  let whitePoint = 225;
  let blackPoint = 30;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc >= totalSamples * 0.04 && blackPoint === 30) blackPoint = Math.min(75, i);
    if (acc >= totalSamples * 0.84) {
      whitePoint = Math.max(150, i);
      break;
    }
  }
  const span = Math.max(40, whitePoint - blackPoint);
  const cFactor = (100 + contrast) / 100;
  const bShift = brightness * 1.4;

  for (let i = 0; i < len; i += 4) {
    let r = d[i];
    let g = d[i + 1];
    let b = d[i + 2];

    if (filter === "magic") {
      // Paper normalization + crisp ink saturation boost
      r = ((r - blackPoint * 0.5) / span) * 255;
      g = ((g - blackPoint * 0.5) / span) * 255;
      b = ((b - blackPoint * 0.5) / span) * 255;
      const avg = (r + g + b) / 3;
      if (avg > 195) {
        // Gently whiten paper background
        r = r * 0.35 + 255 * 0.65;
        g = g * 0.35 + 255 * 0.65;
        b = b * 0.35 + 255 * 0.65;
      } else {
        // Deepen text & boost color ink
        r = avg + (r - avg) * 1.38 - 10;
        g = avg + (g - avg) * 1.38 - 10;
        b = avg + (b - avg) * 1.38 - 10;
      }
    } else if (filter === "bw") {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const norm = ((lum - blackPoint) / span) * 255;
      const v = norm > 152 ? 255 : norm < 96 ? 16 : (norm - 96) * 4.2;
      r = g = b = v;
    } else if (filter === "grayscale") {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      const norm = ((lum - blackPoint * 0.6) / (span * 1.02)) * 255;
      r = g = b = norm;
    } else if (filter === "lighten") {
      r = r * 1.12 + 20;
      g = g * 1.12 + 20;
      b = b * 1.12 + 18;
    } else if (filter === "whiteboard") {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      if (lum > whitePoint * 0.78) {
        r = g = b = 254;
      } else {
        const avg = (r + g + b) / 3;
        r = avg + (r - avg) * 1.6 - 18;
        g = avg + (g - avg) * 1.6 - 18;
        b = avg + (b - avg) * 1.6 - 18;
      }
    }

    if (brightness !== 0 || contrast !== 0) {
      r = (r - 128) * cFactor + 128 + bShift;
      g = (g - 128) * cFactor + 128 + bShift;
      b = (b - 128) * cFactor + 128 + bShift;
    }

    d[i] = clampByte(r);
    d[i + 1] = clampByte(g);
    d[i + 2] = clampByte(b);
  }
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function applyOverlays(canvas, opts) {
  const ctx = canvas.getContext("2d");
  const w = canvas.width;
  const h = canvas.height;

  // Smart Erase / Redaction boxes (clean paper-white fill)
  if (Array.isArray(opts.eraseBoxes)) {
    ctx.save();
    ctx.fillStyle = "#fcfdfc";
    for (const box of opts.eraseBoxes) {
      ctx.fillRect(box.x * w, box.y * h, box.w * w, box.h * h);
    }
    ctx.restore();
  }

  // Watermark overlay
  if (opts.watermark && opts.watermark.enabled && opts.watermark.text) {
    ctx.save();
    const opacity = Math.max(0.06, Math.min(0.5, opts.watermark.opacity ?? 0.2));
    ctx.fillStyle = `rgba(15, 118, 90, ${opacity})`;
    ctx.font = `700 ${Math.round(w * 0.055)}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (opts.watermark.tiled) {
      const stepX = w * 0.48;
      const stepY = h * 0.26;
      for (let y = -h * 0.2; y < h * 1.2; y += stepY) {
        for (let x = -w * 0.2; x < w * 1.2; x += stepX) {
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(-Math.PI / 6);
          ctx.fillText(opts.watermark.text, 0, 0);
          ctx.restore();
        }
      }
    } else {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-Math.PI / 6);
      ctx.fillText(opts.watermark.text, 0, 0);
    }
    ctx.restore();
  }

  // Handwritten Signature overlay
  if (opts.signature && Array.isArray(opts.signature.strokes) && opts.signature.strokes.length > 0) {
    const scale = opts.signature.scale || 0.28;
    const boxW = w * scale;
    const boxH = boxW * 0.48;
    let ox = w - boxW - w * 0.08;
    let oy = h - boxH - h * 0.07;
    if (opts.signature.placement === "bottom-left") {
      ox = w * 0.08;
    } else if (opts.signature.placement === "bottom-center") {
      ox = (w - boxW) / 2;
    } else if (opts.signature.placement === "center") {
      ox = (w - boxW) / 2;
      oy = (h - boxH) / 2;
    }

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    for (const stroke of opts.signature.strokes) {
      if (!stroke.points || stroke.points.length < 2) continue;
      ctx.beginPath();
      ctx.strokeStyle = stroke.color || "#0f172a";
      ctx.lineWidth = Math.max(2, (stroke.width || 3) * (boxW / 240));
      ctx.moveTo(ox + stroke.points[0].x * boxW, oy + stroke.points[0].y * boxH);
      for (let i = 1; i < stroke.points.length; i++) {
        ctx.lineTo(ox + stroke.points[i].x * boxW, oy + stroke.points[i].y * boxH);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  // Timestamp badge
  if (opts.timestampOverlay) {
    ctx.save();
    const padX = Math.round(w * 0.025);
    const padY = Math.round(h * 0.014);
    ctx.font = `600 ${Math.round(w * 0.024)}px ui-monospace, monospace`;
    const metrics = ctx.measureText(opts.timestampOverlay);
    const bw = metrics.width + padX * 2;
    const bh = Math.round(w * 0.044) + padY;
    ctx.fillStyle = "rgba(15, 23, 20, 0.72)";
    ctx.fillRect(w - bw - w * 0.03, h - bh - h * 0.025, bw, bh);
    ctx.fillStyle = "#d1fae5";
    ctx.textBaseline = "middle";
    ctx.fillText(opts.timestampOverlay, w - bw - w * 0.03 + padX, h - bh / 2 - h * 0.025);
    ctx.restore();
  }
}

// Heuristic edge detector that finds bright paper bounds on a darker desk
async function detectDocumentQuad(dataUrl) {
  const img = await loadImage(dataUrl);
  const w = 160;
  const h = Math.max(80, Math.round((img.height / Math.max(1, img.width)) * w));
  const c = createCanvas(w, h);
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;

  // Compute border average brightness vs interior brightness
  let borderSum = 0;
  let borderCount = 0;
  for (let x = 0; x < w; x++) {
    for (const y of [2, h - 3]) {
      const i = (y * w + x) * 4;
      borderSum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      borderCount++;
    }
  }
  const borderAvg = borderSum / Math.max(1, borderCount);
  const threshold = Math.min(210, Math.max(135, borderAvg + 42));

  // Find extremal bright pixels for the 4 corners using sum/diff projections
  let bestTL = { score: Infinity, x: w * 0.08, y: h * 0.08 };
  let bestTR = { score: -Infinity, x: w * 0.92, y: h * 0.08 };
  let bestBR = { score: -Infinity, x: w * 0.92, y: h * 0.92 };
  let bestBL = { score: Infinity, x: w * 0.08, y: h * 0.92 };
  let found = 0;

  for (let y = 3; y < h - 3; y++) {
    for (let x = 3; x < w - 3; x++) {
      const i = (y * w + x) * 4;
      const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
      if (lum > threshold) {
        found++;
        const s = x + y;
        const diff = x - y;
        if (s < bestTL.score) bestTL = { score: s, x, y };
        if (diff > bestTR.score) bestTR = { score: diff, x, y };
        if (s > bestBR.score) bestBR = { score: s, x, y };
        if (diff < bestBL.score) bestBL = { score: diff, x, y };
      }
    }
  }

  if (found < w * h * 0.12) {
    return {
      tl: { x: 0.06, y: 0.06 },
      tr: { x: 0.94, y: 0.06 },
      br: { x: 0.94, y: 0.94 },
      bl: { x: 0.06, y: 0.94 },
    };
  }

  return {
    tl: { x: +(bestTL.x / w).toFixed(3), y: +(bestTL.y / h).toFixed(3) },
    tr: { x: +(bestTR.x / w).toFixed(3), y: +(bestTR.y / h).toFixed(3) },
    br: { x: +(bestBR.x / w).toFixed(3), y: +(bestBR.y / h).toFixed(3) },
    bl: { x: +(bestBL.x / w).toFixed(3), y: +(bestBL.y / h).toFixed(3) },
  };
}

// Generate realistic, tilted paper photos on a desk surface so users can immediately test
// real 4-point homography dewarp, filters, OCR, signing, and PDF export
function createSampleScan(kind = "invoice") {
  const W = 900;
  const H = 1200;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // Desk background (warm slate/wood tone)
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, "#2f3532");
  bgGrad.addColorStop(0.5, "#3b423e");
  bgGrad.addColorStop(1, "#252b28");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle desk grain
  ctx.strokeStyle = "rgba(255,255,255,0.03)";
  ctx.lineWidth = 2;
  for (let y = 0; y < H; y += 18) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y + 6);
    ctx.stroke();
  }

  // Slight realistic perspective tilt of the paper sheet
  const isId = kind === "id-front" || kind === "id-back";
  const quad = isId
    ? {
        tl: { x: 0.12, y: 0.28 },
        tr: { x: 0.89, y: 0.25 },
        br: { x: 0.91, y: 0.72 },
        bl: { x: 0.1, y: 0.74 },
      }
    : {
        tl: { x: 0.1, y: 0.08 },
        tr: { x: 0.91, y: 0.06 },
        br: { x: 0.93, y: 0.92 },
        bl: { x: 0.08, y: 0.94 },
      };

  // Render crisp flat paper content on an upright canvas first, then draw tilted onto desk
  const pw = isId ? 760 : 760;
  const ph = isId ? 480 : 1020;
  const paper = createCanvas(pw, ph);
  const p = paper.getContext("2d");

  p.fillStyle = kind === "whiteboard" ? "#f4f7f8" : "#fbfaf5";
  p.fillRect(0, 0, pw, ph);

  let title = "Acme Studio Invoice #2026-084";
  let ocrText = "";

  if (kind === "invoice") {
    title = "Invoice #LS-2026-084";
    ocrText = [
      "ACME DESIGN STUDIO LLC",
      "INVOICE #LS-2026-084   |   Date: Dec 29, 2026",
      "Bill To: Meridian Cloud Systems",
      "",
      "1. Cross-Platform NSH App Architecture   40 hrs   $4,800.00",
      "2. Document Scanner CV & PDF Engine      28 hrs   $3,360.00",
      "3. Open-Source Release & Documentation   12 hrs   $1,200.00",
      "",
      "Subtotal: $9,360.00   |   Tax (0%): $0.00",
      "TOTAL DUE: $9,360.00   (Net 15 Days)",
      "Thank you for supporting open-source software.",
    ].join("\n");

    p.fillStyle = "#0f9f77";
    p.fillRect(0, 0, pw, 16);
    p.fillStyle = "#111815";
    p.font = "800 32px system-ui, sans-serif";
    p.fillText("ACME DESIGN STUDIO", 52, 86);
    p.fillStyle = "#0f9f77";
    p.font = "700 26px system-ui, sans-serif";
    p.fillText("INVOICE", pw - 180, 86);

    p.fillStyle = "#52605a";
    p.font = "500 18px system-ui, sans-serif";
    p.fillText("Invoice No: LS-2026-084", 52, 134);
    p.fillText("Issued: December 29, 2026", 52, 162);
    p.fillText("Bill To: Meridian Cloud Systems, Lagos / SF", 52, 204);

    p.fillStyle = "#e8f5f0";
    p.fillRect(48, 252, pw - 96, 46);
    p.fillStyle = "#0d6e52";
    p.font = "700 17px system-ui, sans-serif";
    p.fillText("DESCRIPTION", 64, 281);
    p.fillText("QTY", 470, 281);
    p.fillText("AMOUNT", 590, 281);

    const items = [
      ["Cross-Platform NSH Architecture", "40h", "$4,800.00"],
      ["Scanner Homography & PDF Engine", "28h", "$3,360.00"],
      ["Open-Source Release & QA Docs", "12h", "$1,200.00"],
    ];
    p.font = "500 18px system-ui, sans-serif";
    items.forEach((row, idx) => {
      const y = 340 + idx * 66;
      p.fillStyle = "#1c2421";
      p.fillText(row[0], 64, y);
      p.fillStyle = "#4b5953";
      p.fillText(row[1], 470, y);
      p.fillStyle = "#111815";
      p.fillText(row[2], 580, y);
      p.strokeStyle = "#e2e8e5";
      p.beginPath();
      p.moveTo(48, y + 22);
      p.lineTo(pw - 48, y + 22);
      p.stroke();
    });

    p.fillStyle = "#111815";
    p.font = "700 22px system-ui, sans-serif";
    p.fillText("TOTAL DUE", 400, 590);
    p.fillStyle = "#0f9f77";
    p.font = "800 30px system-ui, sans-serif";
    p.fillText("$9,360.00", 550, 592);

    p.fillStyle = "#64746e";
    p.font = "500 16px system-ui, sans-serif";
    p.fillText("Payment Terms: Net 15 Days · Bank Transfer / Wire", 52, 720);
    p.fillText("Authorized Signature:", 52, 830);
    p.strokeStyle = "#94a39c";
    p.beginPath();
    p.moveTo(52, 890);
    p.lineTo(360, 890);
    p.stroke();
  } else if (kind === "nda") {
    title = "Mutual NDA Agreement";
    ocrText = [
      "MUTUAL NON-DISCLOSURE AGREEMENT",
      "Effective Date: December 29, 2026",
      "",
      "1. Confidential Information includes technical designs,",
      "   source architecture, and roadmap specifications.",
      "2. Obligations: Each party shall protect shared materials",
      "   using reasonable care for a period of 24 months.",
      "3. Open-Source Exception: Publicly released Apache-2.0",
      "   repositories are explicitly excluded from confidentiality.",
      "",
      "Agreed and Accepted by both parties below.",
    ].join("\n");

    p.fillStyle = "#111815";
    p.font = "800 28px Georgia, serif";
    p.fillText("MUTUAL NON-DISCLOSURE AGREEMENT", 70, 96);
    p.strokeStyle = "#0f9f77";
    p.lineWidth = 3;
    p.beginPath();
    p.moveTo(70, 114);
    p.lineTo(pw - 70, 114);
    p.stroke();

    p.fillStyle = "#2b3531";
    p.font = "400 19px Georgia, serif";
    const lines = [
      "This Mutual Non-Disclosure Agreement is entered into as of",
      "December 29, 2026 between Leafscan Contributors and Partner.",
      "",
      "1. PURPOSE. The parties wish to explore technical collaboration",
      "on open-source document scanning and local-first PDF tools.",
      "",
      "2. CONFIDENTIALITY. Recipient agrees to safeguard proprietary",
      "benchmarks and unpublished product drafts for 24 months.",
      "",
      "3. OPEN-SOURCE EXCEPTION. All code published under the",
      "Apache-2.0 License remains free and open to the community.",
    ];
    lines.forEach((line, idx) => p.fillText(line, 70, 174 + idx * 38));

    p.font = "700 18px system-ui, sans-serif";
    p.fillText("Party A Representative", 70, 790);
    p.fillText("Party B Representative", 420, 790);
    p.strokeStyle = "#52605a";
    p.lineWidth = 1.5;
    p.beginPath();
    p.moveTo(70, 865);
    p.lineTo(310, 865);
    p.moveTo(420, 865);
    p.lineTo(660, 865);
    p.stroke();
  } else if (kind === "whiteboard") {
    title = "Sprint Architecture Whiteboard";
    ocrText = [
      "LEAFSCAN ARCHITECTURE - SPRINT 1",
      "[Camera / Import] -> [4-Pt Homography Dewarp] -> [Adaptive Filter]",
      "-> [PDF 1.4 Writer] + [Local OCR] + [Offline Vault]",
      "Targets: iOS | Android | macOS | Windows | Linux | Web",
    ].join("\n");

    p.fillStyle = "#0b8762";
    p.font = "700 30px system-ui, sans-serif";
    p.fillText("LEAFSCAN ARCHITECTURE", 60, 90);

    const drawBox = (x, y, bw, bh, color, label) => {
      p.strokeStyle = color;
      p.lineWidth = 4;
      p.strokeRect(x, y, bw, bh);
      p.fillStyle = color;
      p.font = "700 20px system-ui, sans-serif";
      p.fillText(label, x + 22, y + bh / 2 + 7);
    };
    drawBox(70, 170, 260, 92, "#2563eb", "1. Camera & Import");
    drawBox(420, 170, 270, 92, "#0f9f77", "2. 4-Pt Homography");
    drawBox(70, 350, 260, 92, "#ea580c", "3. Magic / B&W Filter");
    drawBox(420, 350, 270, 92, "#7c3aed", "4. Pure PDF 1.4 Export");

    p.strokeStyle = "#1e293b";
    p.lineWidth = 4;
    p.beginPath();
    p.moveTo(330, 216);
    p.lineTo(415, 216);
    p.moveTo(555, 262);
    p.lineTo(555, 345);
    p.moveTo(330, 396);
    p.lineTo(415, 396);
    p.stroke();

    p.fillStyle = "#334155";
    p.font = "600 22px system-ui, sans-serif";
    p.fillText("• 100% Local Processing (Zero Cloud Lock-in)", 70, 560);
    p.fillText("• Apache-2.0 Open Source on Native Shell", 70, 610);
    p.fillText("• Single TSX + Rust Core across 6 Platforms", 70, 660);
  } else if (kind === "formula") {
    title = "Linear Algebra & Homography Notes";
    ocrText = [
      "Projective Homography & Dewarp Formulas",
      "x' = (h11*x + h12*y + h13) / (h31*x + h32*y + 1)",
      "y' = (h21*x + h22*y + h23) / (h31*x + h32*y + 1)",
      "Otsu Threshold: sigma_b^2(t) = w0(t) * w1(t) * (mu0(t) - mu1(t))^2",
    ].join("\n");

    // Ruled notebook lines
    p.strokeStyle = "#dbeafe";
    p.lineWidth = 1.5;
    for (let y = 110; y < ph - 40; y += 42) {
      p.beginPath();
      p.moveTo(40, y);
      p.lineTo(pw - 40, y);
      p.stroke();
    }
    p.strokeStyle = "#fca5a5";
    p.beginPath();
    p.moveTo(96, 40);
    p.lineTo(96, ph - 40);
    p.stroke();

    p.fillStyle = "#1e3a8a";
    p.font = "700 28px Georgia, serif";
    p.fillText("Projective Homography & Dewarp", 116, 98);
    p.font = "italic 24px Georgia, serif";
    p.fillText("x' = (h₁₁x + h₁₂y + h₁₃) / (h₃₁x + h₃₂y + 1)", 116, 224);
    p.fillText("y' = (h₂₁x + h₂₂y + h₂₃) / (h₃₁x + h₃₂y + 1)", 116, 308);
    p.fillStyle = "#065f46";
    p.fillText("σ²(t) = ω₀(t) · ω₁(t) · [μ₀(t) − μ₁(t)]²", 116, 434);
    p.fillStyle = "#334155";
    p.font = "500 20px Georgia, serif";
    p.fillText("8 degrees of freedom → 4 corner correspondences.", 116, 560);
    p.fillText("Solve A·h = b via Gaussian elimination.", 116, 602);
  } else if (kind === "id-front" || kind === "id-back") {
    title = kind === "id-front" ? "ID Card (Front)" : "ID Card (Back)";
    ocrText =
      kind === "id-front"
        ? "REPUBLIC CITIZEN ID\nName: ADAEZE OKAFOR\nID No: LF-9048-2219\nIssued: 2026-01-15  Expires: 2036-01-15"
        : "EMERGENCY & VERIFICATION\nBlood Group: O+\nIssuing Authority: National Civic Registry\nMRZ: IDNGA90482219<<<<<<<<<<<260115";

    const idGrad = p.createLinearGradient(0, 0, pw, ph);
    idGrad.addColorStop(0, "#ecfdf5");
    idGrad.addColorStop(1, "#dbeafe");
    p.fillStyle = idGrad;
    p.fillRect(0, 0, pw, ph);
    p.fillStyle = "#0f9f77";
    p.fillRect(0, 0, pw, 78);
    p.fillStyle = "#ffffff";
    p.font = "800 26px system-ui, sans-serif";
    p.fillText(kind === "id-front" ? "NATIONAL IDENTITY CARD" : "IDENTITY CARD — REVERSE", 36, 48);

    if (kind === "id-front") {
      p.fillStyle = "#cbd5e1";
      p.fillRect(42, 118, 170, 210);
      p.fillStyle = "#475569";
      p.beginPath();
      p.arc(127, 195, 42, 0, Math.PI * 2);
      p.fill();
      p.beginPath();
      p.arc(127, 302, 64, Math.PI, 0);
      p.fill();

      p.fillStyle = "#0f172a";
      p.font = "700 24px system-ui, sans-serif";
      p.fillText("ADAEZE OKAFOR", 248, 160);
      p.fillStyle = "#475569";
      p.font = "600 18px ui-monospace, monospace";
      p.fillText("ID NO: LF-9048-2219", 248, 212);
      p.fillText("DOB: 1996-08-14", 248, 254);
      p.fillText("VALID THRU: 2036-01", 248, 296);
    } else {
      p.fillStyle = "#1e293b";
      p.fillRect(0, 108, pw, 54);
      p.fillStyle = "#334155";
      p.font = "600 20px ui-monospace, monospace";
      p.fillText("ISSUING AUTHORITY: CIVIC REGISTRY", 42, 224);
      p.fillText("BLOOD TYPE: O+   |   DONOR: YES", 42, 270);
      p.fillStyle = "#0f172a";
      p.font = "700 20px ui-monospace, monospace";
      p.fillText("IDNGA90482219<<<<<<<<<<<<<<<", 42, 370);
      p.fillText("9608142F3601158NGA<<<<<<<<<<<4", 42, 408);
    }
  } else {
    title = "Lecture Notes — Computer Vision";
    ocrText = [
      "CS 412: Document Image Analysis",
      "1. Perspective rectification recovers planar text geometry.",
      "2. Adaptive thresholding removes uneven desk lighting.",
      "3. Local-first storage keeps sensitive scans private.",
    ].join("\n");
    p.fillStyle = "#111815";
    p.font = "700 28px Georgia, serif";
    p.fillText("CS 412: Document Image Analysis", 64, 100);
    p.font = "400 20px Georgia, serif";
    p.fillStyle = "#26312d";
    p.fillText("1. Perspective rectification recovers planar text geometry.", 64, 180);
    p.fillText("2. Adaptive thresholding removes uneven desk lighting.", 64, 240);
    p.fillText("3. Local-first storage keeps sensitive scans private.", 64, 300);
  }

  // Subtle realistic lamp shadow gradient across paper so filters noticeably shine
  const shade = p.createLinearGradient(0, 0, pw, ph);
  shade.addColorStop(0, "rgba(255,250,235,0.06)");
  shade.addColorStop(0.7, "rgba(180,170,150,0.06)");
  shade.addColorStop(1, "rgba(40,45,42,0.16)");
  p.fillStyle = shade;
  p.fillRect(0, 0, pw, ph);

  // Draw the paper with realistic slight tilt and drop shadow onto the desk
  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.45)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 8;
  ctx.shadowOffsetY = 14;
  ctx.translate(W * 0.505, H * 0.5);
  ctx.rotate(-0.022);
  const drawW = W * (quad.tr.x - quad.tl.x);
  const drawH = H * (quad.bl.y - quad.tl.y);
  ctx.drawImage(paper, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  const dataUrl = canvas.toDataURL("image/jpeg", 0.9);
  return {
    title,
    ocrText,
    dataUrl,
    width: W,
    height: H,
    byteSize: dataUrlByteSize(dataUrl),
    crop: quad,
  };
}

function pickLocalFiles(accept, multiple) {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept || "image/*";
    input.multiple = !!multiple;
    input.style.position = "fixed";
    input.style.top = "-9999px";
    document.body.appendChild(input);

    let settled = false;
    const done = (files) => {
      if (settled) return;
      settled = true;
      input.remove();
      resolve(files);
    };

    input.addEventListener("change", async () => {
      const list = Array.from(input.files || []);
      const results = [];
      for (const file of list) {
        const dataUrl = await new Promise((res, rej) => {
          const reader = new FileReader();
          reader.onload = () => res(String(reader.result || ""));
          reader.onerror = () => rej(new Error("Read failed"));
          reader.readAsDataURL(file);
        });
        let width = 900;
        let height = 1200;
        if (file.type.startsWith("image/")) {
          try {
            const img = await loadImage(dataUrl);
            width = img.naturalWidth || width;
            height = img.naturalHeight || height;
          } catch {}
        }
        results.push({
          name: file.name,
          type: file.type,
          size: file.size,
          dataUrl,
          width,
          height,
        });
      }
      done(results);
    });

    input.addEventListener("cancel", () => done([]));
    input.click();
  });
}

// Opens a sleek full-screen browser camera overlay using getUserMedia, or returns null if unavailable
function openLiveCamera() {
  return new Promise(async (resolve) => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      resolve({ available: false, reason: "Camera API unavailable in this browser environment" });
      return;
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false,
      });
    } catch (err) {
      resolve({ available: false, reason: err?.message || "No camera device found" });
      return;
    }

    const overlay = document.createElement("div");
    overlay.style.cssText =
      "position:fixed;inset:0;z-index:999999;background:#090d0c;display:flex;flex-direction:column;align-items:center;justify-content:space-between;padding:24px;font-family:system-ui,sans-serif;color:#fff;";

    const header = document.createElement("div");
    header.style.cssText = "width:100%;max-width:560px;display:flex;justify-content:space-between;align-items:center;";
    header.innerHTML = `<span style="font-weight:700;font-size:17px;">Leafscan Camera</span>`;
    const closeBtn = document.createElement("button");
    closeBtn.textContent = "Cancel";
    closeBtn.style.cssText =
      "background:#1e2925;color:#fff;border:1px solid #33463f;border-radius:10px;padding:8px 14px;cursor:pointer;font-size:14px;";
    header.appendChild(closeBtn);

    const videoWrap = document.createElement("div");
    videoWrap.style.cssText =
      "position:relative;width:100%;max-width:560px;flex:1;margin:16px 0;border-radius:18px;overflow:hidden;background:#000;display:flex;align-items:center;justify-content:center;";
    const video = document.createElement("video");
    video.srcObject = stream;
    video.autoplay = true;
    video.playsInline = true;
    video.style.cssText = "width:100%;height:100%;object-fit:cover;";
    const guide = document.createElement("div");
    guide.style.cssText =
      "position:absolute;inset:10%;border:2px dashed #16c18f;border-radius:12px;pointer-events:none;box-shadow:0 0 0 9999px rgba(0,0,0,0.28);";
    videoWrap.appendChild(video);
    videoWrap.appendChild(guide);

    const shutter = document.createElement("button");
    shutter.textContent = "Capture Document";
    shutter.style.cssText =
      "background:#0fa97c;color:#fff;border:none;border-radius:999px;padding:14px 32px;font-size:16px;font-weight:700;cursor:pointer;box-shadow:0 8px 24px rgba(15,169,124,0.35);";

    overlay.appendChild(header);
    overlay.appendChild(videoWrap);
    overlay.appendChild(shutter);
    document.body.appendChild(overlay);

    const cleanup = () => {
      stream.getTracks().forEach((t) => t.stop());
      overlay.remove();
    };

    closeBtn.onclick = () => {
      cleanup();
      resolve({ available: true, cancelled: true });
    };

    shutter.onclick = () => {
      const vw = video.videoWidth || 1280;
      const vh = video.videoHeight || 960;
      const c = createCanvas(vw, vh);
      c.getContext("2d").drawImage(video, 0, 0, vw, vh);
      const dataUrl = c.toDataURL("image/jpeg", 0.92);
      cleanup();
      resolve({
        available: true,
        cancelled: false,
        dataUrl,
        width: vw,
        height: vh,
        byteSize: dataUrlByteSize(dataUrl),
      });
    };
  });
}

async function composeIdCardSheet(frontUrl, backUrl) {
  const W = 1000;
  const H = 1414; // A4 proportion
  const c = createCanvas(W, H);
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  const cardW = 680;
  const cardH = 430;
  const cx = (W - cardW) / 2;

  const drawSlot = async (url, y, label) => {
    ctx.strokeStyle = "#d1dcd7";
    ctx.lineWidth = 2;
    ctx.strokeRect(cx - 4, y - 4, cardW + 8, cardH + 8);
    if (url) {
      const img = await loadImage(url);
      ctx.drawImage(img, cx, y, cardW, cardH);
    }
    ctx.fillStyle = "#64746e";
    ctx.font = "600 18px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, W / 2, y + cardH + 34);
  };

  await drawSlot(frontUrl, 190, "FRONT SIDE");
  await drawSlot(backUrl, 760, "BACK SIDE");

  const dataUrl = c.toDataURL("image/jpeg", 0.9);
  return { dataUrl, width: W, height: H, byteSize: dataUrlByteSize(dataUrl) };
}

async function stitchLongImage(urls) {
  const imgs = [];
  let maxW = 800;
  let totalH = 0;
  for (const url of urls) {
    const img = await loadImage(url);
    imgs.push(img);
    maxW = Math.max(maxW, img.naturalWidth || img.width);
  }
  const targetW = Math.min(1200, maxW);
  const scaledHeights = imgs.map((img) => Math.round(((img.naturalHeight || img.height) * targetW) / Math.max(1, img.naturalWidth || img.width)));
  totalH = scaledHeights.reduce((a, b) => a + b, 0) + Math.max(0, imgs.length - 1) * 16;

  const c = createCanvas(targetW, Math.max(200, totalH));
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#edf2f0";
  ctx.fillRect(0, 0, c.width, c.height);

  let y = 0;
  imgs.forEach((img, idx) => {
    ctx.drawImage(img, 0, y, targetW, scaledHeights[idx]);
    y += scaledHeights[idx] + 16;
  });

  const dataUrl = c.toDataURL("image/png");
  return { dataUrl, width: c.width, height: c.height, byteSize: dataUrlByteSize(dataUrl) };
}

function triggerDownload(filename, mimeType, base64OrText, isBase64) {
  let blob;
  if (isBase64) {
    const bin = atob(base64OrText);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    blob = new Blob([bytes], { type: mimeType || "application/octet-stream" });
  } else {
    blob = new Blob([base64OrText], { type: mimeType || "text/plain;charset=utf-8" });
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
    a.remove();
  }, 1500);
  return { ok: true, size: blob.size };
}

function printPages(title, urls) {
  const win = window.open("", "_blank", "width=900,height=700");
  if (!win) {
    window.print();
    return { ok: true, fallback: true };
  }
  const imgsHtml = urls
    .map((u) => `<div style="page-break-after:always;text-align:center;margin:0;"><img src="${u}" style="max-width:100%;max-height:98vh;object-fit:contain;"/></div>`)
    .join("");
  win.document.write(
    `<!DOCTYPE html><html><head><title>${title || "Leafscan Print"}</title><style>body{margin:0;background:#fff;}@media print{body{margin:0;}}</style></head><body>${imgsHtml}</body></html>`,
  );
  win.document.close();
  setTimeout(() => {
    win.focus();
    win.print();
  }, 350);
  return { ok: true };
}

async function scanBarcode(dataUrl) {
  if ("BarcodeDetector" in window && dataUrl) {
    try {
      const detector = new window.BarcodeDetector();
      const img = await loadImage(dataUrl);
      const codes = await detector.detect(img);
      if (codes && codes.length > 0) {
        return { detected: true, format: codes[0].format, value: codes[0].rawValue };
      }
    } catch {}
  }
  return {
    detected: false,
    format: "qr_code",
    value: "https://leafscan.org/verify/LS-2026-OPEN-SOURCE",
  };
}

let tesseractScriptPromise = null;
let cachedOcrWorker = null;

function loadTesseractScript() {
  if (window.Tesseract) return Promise.resolve(window.Tesseract);
  if (tesseractScriptPromise) return tesseractScriptPromise;
  tesseractScriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
    s.async = true;
    s.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error("Tesseract unavailable")));
    s.onerror = () => {
      tesseractScriptPromise = null;
      reject(new Error("Could not fetch lazy OCR engine (offline or blocked)"));
    };
    document.head.appendChild(s);
  });
  return tesseractScriptPromise;
}

async function runOnDeviceOcr(player, dataUrl, lang = "eng") {
  const emit = (status, progress) => {
    try {
      player?.hostEvent?.("ocr.progress", { status, progress });
    } catch {}
  };
  emit("Loading on-demand OCR engine (~2 MB cached once)...", 0.08);
  try {
    const Tesseract = await loadTesseractScript();
    if (!cachedOcrWorker) {
      emit("Initializing local WASM OCR worker...", 0.25);
      cachedOcrWorker = await Tesseract.createWorker(lang || "eng", 1, {
        logger: (m) => {
          if (m && typeof m.progress === "number") {
            const label =
              m.status === "recognizing text"
                ? `Recognizing text (${Math.round(m.progress * 100)}%)...`
                : `Preparing OCR (${m.status || "working"})...`;
            emit(label, 0.25 + m.progress * 0.72);
          }
        },
      });
    }
    emit("Recognizing document text locally...", 0.45);
    const { data } = await cachedOcrWorker.recognize(dataUrl);
    emit("Done", 1);
    return {
      ok: true,
      engine: "tesseract-wasm-lazy",
      text: (data?.text || "").trim(),
      confidence: Math.round(data?.confidence || 0),
    };
  } catch (err) {
    emit("Offline fallback", 1);
    return {
      ok: false,
      engine: "offline-fallback",
      error: err?.message || "OCR unavailable offline",
      text: "",
      confidence: 0,
    };
  }
}

export async function createHost(player) {
  const handlers = new Map([
    ["leafscan.ping", () => ({ ok: true, platform: "web" })],
    ["leafscan.pickImages", (args) => pickLocalFiles("image/*", args?.multiple !== false)],
    ["leafscan.pickFiles", (args) => pickLocalFiles("image/*,.pdf,.txt,.json", args?.multiple !== false)],
    ["leafscan.openCamera", () => openLiveCamera()],
    ["leafscan.createSampleScan", (args) => createSampleScan(args?.kind || "invoice")],
    ["leafscan.detectEdges", (args) => detectDocumentQuad(args.dataUrl)],
    [
      "leafscan.processPage",
      async (args) => {
        const img = await loadImage(args.originalUrl);
        let canvas = dewarpImage(img, args.crop, args.maxDim || 1100);
        canvas = rotateCanvas(canvas, args.rotation || 0);
        canvas = applyDocumentFilter(canvas, args.filter || "magic", args.brightness || 0, args.contrast || 0);
        applyOverlays(canvas, args);
        const quality = typeof args.quality === "number" ? args.quality : 0.85;
        const dataUrl = canvas.toDataURL("image/jpeg", quality);
        return {
          dataUrl,
          width: canvas.width,
          height: canvas.height,
          byteSize: dataUrlByteSize(dataUrl),
        };
      },
    ],
    ["leafscan.composeIdCard", (args) => composeIdCardSheet(args.frontUrl, args.backUrl)],
    ["leafscan.stitchLongImage", (args) => stitchLongImage(args.urls || [])],
    [
      "leafscan.downloadFile",
      (args) => triggerDownload(args.filename, args.mimeType, args.content, !!args.isBase64),
    ],
    ["leafscan.printPages", (args) => printPages(args.title, args.urls || [])],
    ["leafscan.scanBarcode", (args) => scanBarcode(args?.dataUrl)],
    ["leafscan.runOcr", (args) => runOnDeviceOcr(player, args.dataUrl, args.lang)],
  ]);

  return {
    async call(name, args) {
      const fn = handlers.get(name);
      if (!fn) throw new Error(`Unknown host function: ${name}`);
      return await fn(args || {});
    },
  };
}
