use std::io::Cursor;

use base64::Engine;
use base64::engine::general_purpose::STANDARD as BASE64;
use image::codecs::jpeg::JpegEncoder;
use image::codecs::png::PngEncoder;
use image::{DynamicImage, ImageEncoder, Rgb, RgbImage};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct Point2D {
    pub x: f64,
    pub y: f64,
}

#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
pub struct CropQuad {
    pub tl: Point2D,
    pub tr: Point2D,
    pub br: Point2D,
    pub bl: Point2D,
}

impl Default for CropQuad {
    fn default() -> Self {
        Self {
            tl: Point2D { x: 0.04, y: 0.04 },
            tr: Point2D { x: 0.96, y: 0.04 },
            br: Point2D { x: 0.96, y: 0.96 },
            bl: Point2D { x: 0.04, y: 0.96 },
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EraseBox {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct StrokePath {
    pub color: String,
    pub width: f64,
    pub points: Vec<Point2D>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PlacedSignature {
    pub strokes: Vec<StrokePath>,
    pub placement: String,
    pub scale: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessPageRequest {
    pub original_url: String,
    #[serde(default)]
    pub crop: CropQuad,
    #[serde(default)]
    pub rotation: u16,
    #[serde(default = "default_filter")]
    pub filter: String,
    #[serde(default)]
    pub brightness: f64,
    #[serde(default)]
    pub contrast: f64,
    #[serde(default)]
    pub erase_boxes: Vec<EraseBox>,
    pub signature: Option<PlacedSignature>,
    #[serde(default = "default_quality")]
    pub quality: f64,
    #[serde(default = "default_max_dim")]
    pub max_dim: u32,
}

fn default_filter() -> String {
    "magic".to_owned()
}

fn default_quality() -> f64 {
    0.85
}

fn default_max_dim() -> u32 {
    1200
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProcessedImageResult {
    pub data_url: String,
    pub width: u32,
    pub height: u32,
    pub byte_size: usize,
}

pub fn decode_data_url(data_url: &str) -> Result<RgbImage, String> {
    let comma = data_url
        .find(',')
        .ok_or_else(|| "Invalid data URL: missing comma separator".to_owned())?;
    let meta = &data_url[..comma];
    let payload = &data_url[comma + 1..];
    if !meta.contains(";base64") {
        return Err("Only base64-encoded raster images are supported by leafscan-cv".to_owned());
    }
    let bytes = BASE64
        .decode(payload.trim())
        .map_err(|e| format!("Base64 decode failed: {e}"))?;
    let img = image::load_from_memory(&bytes).map_err(|e| format!("Image decode failed: {e}"))?;
    Ok(img.to_rgb8())
}

pub fn encode_jpeg_data_url(img: &RgbImage, quality: u8) -> Result<ProcessedImageResult, String> {
    let mut buf = Vec::new();
    let mut encoder = JpegEncoder::new_with_quality(&mut buf, quality.clamp(25, 98));
    encoder
        .encode_image(img)
        .map_err(|e| format!("JPEG encode failed: {e}"))?;
    let byte_size = buf.len();
    let b64 = BASE64.encode(&buf);
    Ok(ProcessedImageResult {
        data_url: format!("data:image/jpeg;base64,{b64}"),
        width: img.width(),
        height: img.height(),
        byte_size,
    })
}

pub fn encode_png_data_url(img: &RgbImage) -> Result<ProcessedImageResult, String> {
    let mut buf = Vec::new();
    let encoder = PngEncoder::new(Cursor::new(&mut buf));
    encoder
        .write_image(img.as_raw(), img.width(), img.height(), image::ExtendedColorType::Rgb8)
        .map_err(|e| format!("PNG encode failed: {e}"))?;
    let byte_size = buf.len();
    let b64 = BASE64.encode(&buf);
    Ok(ProcessedImageResult {
        data_url: format!("data:image/png;base64,{b64}"),
        width: img.width(),
        height: img.height(),
        byte_size,
    })
}

/// Solves an 8x8 linear system Ax = b via Gaussian elimination with partial pivoting.
pub fn solve_linear_8(a: &[[f64; 8]; 8], b: &[f64; 8]) -> Option<[f64; 8]> {
    let mut m = [[0.0_f64; 9]; 8];
    for r in 0..8 {
        for c in 0..8 {
            m[r][c] = a[r][c];
        }
        m[r][8] = b[r];
    }

    for col in 0..8 {
        let mut pivot = col;
        for r in (col + 1)..8 {
            if m[r][col].abs() > m[pivot][col].abs() {
                pivot = r;
            }
        }
        m.swap(col, pivot);
        let div = m[col][col];
        if div.abs() < 1e-10 {
            return None;
        }
        for v in &mut m[col][col..=8] {
            *v /= div;
        }
        for r in 0..8 {
            if r == col {
                continue;
            }
            let factor = m[r][col];
            for j in col..=8 {
                m[r][j] -= factor * m[col][j];
            }
        }
    }

    let mut out = [0.0_f64; 8];
    for r in 0..8 {
        out[r] = m[r][8];
    }
    Some(out)
}

/// Computes inverse homography mapping destination (0..dw, 0..dh) -> source quad [tl, tr, br, bl].
pub fn compute_inverse_homography(dw: f64, dh: f64, src: [(f64, f64); 4]) -> Option<[f64; 8]> {
    let dst = [(0.0, 0.0), (dw, 0.0), (dw, dh), (0.0, dh)];
    let mut a = [[0.0_f64; 8]; 8];
    let mut b = [0.0_f64; 8];
    for i in 0..4 {
        let (x, y) = dst[i];
        let (u, v) = src[i];
        a[i * 2] = [x, y, 1.0, 0.0, 0.0, 0.0, -u * x, -u * y];
        b[i * 2] = u;
        a[i * 2 + 1] = [0.0, 0.0, 0.0, x, y, 1.0, -v * x, -v * y];
        b[i * 2 + 1] = v;
    }
    solve_linear_8(&a, &b)
}

#[inline]
fn clamp_u8(v: f64) -> u8 {
    v.clamp(0.0, 255.0) as u8
}

/// Rectifies a tilted document using exact 4-point projective homography with bilinear sampling.
pub fn dewarp_image(src: &RgbImage, crop: CropQuad, max_dim: u32) -> RgbImage {
    let sw = src.width() as f64;
    let sh = src.height() as f64;

    let tl = (crop.tl.x * sw, crop.tl.y * sh);
    let tr = (crop.tr.x * sw, crop.tr.y * sh);
    let br = (crop.br.x * sw, crop.br.y * sh);
    let bl = (crop.bl.x * sw, crop.bl.y * sh);

    let dist = |p: (f64, f64), q: (f64, f64)| ((p.0 - q.0).powi(2) + (p.1 - q.1).powi(2)).sqrt();
    let raw_w = dist(tl, tr).max(dist(bl, br)).max(64.0);
    let raw_h = dist(tl, bl).max(dist(tr, br)).max(64.0);
    let scale = (max_dim.max(128) as f64 / raw_w.max(raw_h)).min(1.0);
    let dw = (raw_w * scale).round().max(64.0) as u32;
    let dh = (raw_h * scale).round().max(64.0) as u32;

    let Some(h) = compute_inverse_homography(dw as f64, dh as f64, [tl, tr, br, bl]) else {
        return image::imageops::resize(src, dw, dh, image::imageops::FilterType::Triangle);
    };

    let mut out = RgbImage::new(dw, dh);
    let sw_i = src.width() as i32;
    let sh_i = src.height() as i32;

    for y in 0..dh {
        let yf = y as f64;
        for x in 0..dw {
            let xf = x as f64;
            let denom = h[6] * xf + h[7] * yf + 1.0;
            let sx = (h[0] * xf + h[1] * yf + h[2]) / denom;
            let sy = (h[3] * xf + h[4] * yf + h[5]) / denom;
            let ix = sx.floor() as i32;
            let iy = sy.floor() as i32;

            if ix >= 0 && iy >= 0 && ix < sw_i - 1 && iy < sh_i - 1 {
                let fx = sx - ix as f64;
                let fy = sy - iy as f64;
                let w00 = (1.0 - fx) * (1.0 - fy);
                let w10 = fx * (1.0 - fy);
                let w01 = (1.0 - fx) * fy;
                let w11 = fx * fy;

                let p00 = src.get_pixel(ix as u32, iy as u32).0;
                let p10 = src.get_pixel((ix + 1) as u32, iy as u32).0;
                let p01 = src.get_pixel(ix as u32, (iy + 1) as u32).0;
                let p11 = src.get_pixel((ix + 1) as u32, (iy + 1) as u32).0;

                let r = clamp_u8(
                    p00[0] as f64 * w00 + p10[0] as f64 * w10 + p01[0] as f64 * w01 + p11[0] as f64 * w11,
                );
                let g = clamp_u8(
                    p00[1] as f64 * w00 + p10[1] as f64 * w10 + p01[1] as f64 * w01 + p11[1] as f64 * w11,
                );
                let b = clamp_u8(
                    p00[2] as f64 * w00 + p10[2] as f64 * w10 + p01[2] as f64 * w01 + p11[2] as f64 * w11,
                );
                out.put_pixel(x, y, Rgb([r, g, b]));
            } else {
                out.put_pixel(x, y, Rgb([250, 250, 248]));
            }
        }
    }

    out
}

pub fn rotate_image(img: RgbImage, rotation: u16) -> RgbImage {
    match rotation % 360 {
        90 => DynamicImage::ImageRgb8(img).rotate90().to_rgb8(),
        180 => DynamicImage::ImageRgb8(img).rotate180().to_rgb8(),
        270 => DynamicImage::ImageRgb8(img).rotate270().to_rgb8(),
        _ => img,
    }
}

/// Estimates document paper corners against a darker desk surface.
pub fn detect_document_edges(src: &RgbImage) -> CropQuad {
    let w = 160_u32;
    let h = ((src.height() as f64 / src.width().max(1) as f64) * w as f64)
        .round()
        .max(80.0) as u32;
    let small = image::imageops::resize(src, w, h, image::imageops::FilterType::Triangle);

    let mut border_sum = 0.0_f64;
    let mut border_count = 0_u32;
    for x in 0..w {
        for y in [2.min(h - 1), h.saturating_sub(3)] {
            let p = small.get_pixel(x, y).0;
            border_sum += 0.299 * p[0] as f64 + 0.587 * p[1] as f64 + 0.114 * p[2] as f64;
            border_count += 1;
        }
    }
    let border_avg = border_sum / border_count.max(1) as f64;
    let threshold = (border_avg + 42.0).clamp(135.0, 210.0);

    let mut best_tl = (f64::INFINITY, w as f64 * 0.08, h as f64 * 0.08);
    let mut best_tr = (f64::NEG_INFINITY, w as f64 * 0.92, h as f64 * 0.08);
    let mut best_br = (f64::NEG_INFINITY, w as f64 * 0.92, h as f64 * 0.92);
    let mut best_bl = (f64::INFINITY, w as f64 * 0.08, h as f64 * 0.92);
    let mut found = 0_u32;

    for y in 3..h.saturating_sub(3) {
        for x in 3..w.saturating_sub(3) {
            let p = small.get_pixel(x, y).0;
            let lum = 0.299 * p[0] as f64 + 0.587 * p[1] as f64 + 0.114 * p[2] as f64;
            if lum > threshold {
                found += 1;
                let xf = x as f64;
                let yf = y as f64;
                let s = xf + yf;
                let diff = xf - yf;
                if s < best_tl.0 {
                    best_tl = (s, xf, yf);
                }
                if diff > best_tr.0 {
                    best_tr = (diff, xf, yf);
                }
                if s > best_br.0 {
                    best_br = (s, xf, yf);
                }
                if diff < best_bl.0 {
                    best_bl = (diff, xf, yf);
                }
            }
        }
    }

    if (found as f64) < (w * h) as f64 * 0.12 {
        return CropQuad {
            tl: Point2D { x: 0.06, y: 0.06 },
            tr: Point2D { x: 0.94, y: 0.06 },
            br: Point2D { x: 0.94, y: 0.94 },
            bl: Point2D { x: 0.06, y: 0.94 },
        };
    }

    let wf = w as f64;
    let hf = h as f64;
    CropQuad {
        tl: Point2D { x: best_tl.1 / wf, y: best_tl.2 / hf },
        tr: Point2D { x: best_tr.1 / wf, y: best_tr.2 / hf },
        br: Point2D { x: best_br.1 / wf, y: best_br.2 / hf },
        bl: Point2D { x: best_bl.1 / wf, y: best_bl.2 / hf },
    }
}

/// Applies Leafscan adaptive document enhancement filters in place.
pub fn apply_filter(img: &mut RgbImage, filter: &str, brightness: f64, contrast: f64) {
    if filter == "original" && brightness.abs() < 0.01 && contrast.abs() < 0.01 {
        return;
    }

    let mut hist = [0_u32; 256];
    let mut total_samples = 0_u32;
    for (idx, p) in img.pixels().enumerate() {
        if idx % 4 != 0 {
            continue;
        }
        let lum = (0.299 * p[0] as f64 + 0.587 * p[1] as f64 + 0.114 * p[2] as f64) as usize;
        hist[lum.min(255)] += 1;
        total_samples += 1;
    }

    let mut acc = 0_u32;
    let mut black_point = 30.0_f64;
    let mut black_set = false;
    let mut white_point = 225.0_f64;
    for (i, &count) in hist.iter().enumerate() {
        acc += count;
        if !black_set && (acc as f64) >= total_samples as f64 * 0.04 {
            black_point = (i as f64).min(75.0);
            black_set = true;
        }
        if (acc as f64) >= total_samples as f64 * 0.84 {
            white_point = (i as f64).max(150.0);
            break;
        }
    }

    let span = (white_point - black_point).max(40.0);
    let c_factor = (100.0 + contrast) / 100.0;
    let b_shift = brightness * 1.4;

    for p in img.pixels_mut() {
        let mut r = p[0] as f64;
        let mut g = p[1] as f64;
        let mut b = p[2] as f64;

        match filter {
            "magic" => {
                r = ((r - black_point * 0.5) / span) * 255.0;
                g = ((g - black_point * 0.5) / span) * 255.0;
                b = ((b - black_point * 0.5) / span) * 255.0;
                let avg = (r + g + b) / 3.0;
                if avg > 195.0 {
                    r = r * 0.35 + 255.0 * 0.65;
                    g = g * 0.35 + 255.0 * 0.65;
                    b = b * 0.35 + 255.0 * 0.65;
                } else {
                    r = avg + (r - avg) * 1.38 - 10.0;
                    g = avg + (g - avg) * 1.38 - 10.0;
                    b = avg + (b - avg) * 1.38 - 10.0;
                }
            }
            "bw" => {
                let lum = 0.299 * r + 0.587 * g + 0.114 * b;
                let norm = ((lum - black_point) / span) * 255.0;
                let v = if norm > 152.0 {
                    255.0
                } else if norm < 96.0 {
                    16.0
                } else {
                    (norm - 96.0) * 4.2
                };
                r = v;
                g = v;
                b = v;
            }
            "grayscale" => {
                let lum = 0.299 * r + 0.587 * g + 0.114 * b;
                let norm = ((lum - black_point * 0.6) / (span * 1.02)) * 255.0;
                r = norm;
                g = norm;
                b = norm;
            }
            "lighten" => {
                r = r * 1.12 + 20.0;
                g = g * 1.12 + 20.0;
                b = b * 1.12 + 18.0;
            }
            "whiteboard" => {
                let lum = 0.299 * r + 0.587 * g + 0.114 * b;
                if lum > white_point * 0.78 {
                    r = 254.0;
                    g = 254.0;
                    b = 254.0;
                } else {
                    let avg = (r + g + b) / 3.0;
                    r = avg + (r - avg) * 1.6 - 18.0;
                    g = avg + (g - avg) * 1.6 - 18.0;
                    b = avg + (b - avg) * 1.6 - 18.0;
                }
            }
            _ => {}
        }

        if brightness.abs() > 0.01 || contrast.abs() > 0.01 {
            r = (r - 128.0) * c_factor + 128.0 + b_shift;
            g = (g - 128.0) * c_factor + 128.0 + b_shift;
            b = (b - 128.0) * c_factor + 128.0 + b_shift;
        }

        *p = Rgb([clamp_u8(r), clamp_u8(g), clamp_u8(b)]);
    }
}

fn parse_hex_color(hex: &str) -> Rgb<u8> {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() != 6 {
        return Rgb([15, 23, 42]);
    }
    if let (Ok(r), Ok(g), Ok(b)) = (
        u8::from_str_radix(&clean[0..2], 16),
        u8::from_str_radix(&clean[2..4], 16),
        u8::from_str_radix(&clean[4..6], 16),
    ) {
        return Rgb([r, g, b]);
    }
    Rgb([15, 23, 42])
}

fn draw_disc(img: &mut RgbImage, cx: f64, cy: f64, radius: f64, color: Rgb<u8>) {
    let w = img.width() as i32;
    let h = img.height() as i32;
    let r = radius.ceil() as i32;
    let r2 = radius * radius;
    let ix = cx.round() as i32;
    let iy = cy.round() as i32;
    for dy in -r..=r {
        for dx in -r..=r {
            if (dx * dx + dy * dy) as f64 <= r2 {
                let px = ix + dx;
                let py = iy + dy;
                if px >= 0 && py >= 0 && px < w && py < h {
                    img.put_pixel(px as u32, py as u32, color);
                }
            }
        }
    }
}

fn draw_segment(img: &mut RgbImage, x0: f64, y0: f64, x1: f64, y1: f64, radius: f64, color: Rgb<u8>) {
    let steps = ((x1 - x0).hypot(y1 - y0) * 1.5).ceil().max(1.0) as i32;
    for i in 0..=steps {
        let t = i as f64 / steps as f64;
        draw_disc(img, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, radius, color);
    }
}

pub fn apply_overlays(img: &mut RgbImage, erase_boxes: &[EraseBox], signature: Option<&PlacedSignature>) {
    let w = img.width();
    let h = img.height();

    // Smart Erase / Redaction boxes
    for b in erase_boxes {
        let x0 = ((b.x * w as f64).floor() as i32).clamp(0, w as i32) as u32;
        let y0 = ((b.y * h as f64).floor() as i32).clamp(0, h as i32) as u32;
        let x1 = (((b.x + b.w) * w as f64).ceil() as i32).clamp(0, w as i32) as u32;
        let y1 = (((b.y + b.h) * h as f64).ceil() as i32).clamp(0, h as i32) as u32;
        for y in y0..y1 {
            for x in x0..x1 {
                img.put_pixel(x, y, Rgb([252, 253, 252]));
            }
        }
    }

    // Handwritten signature vector ink compositing
    if let Some(sig) = signature {
        let scale = if sig.scale > 0.05 { sig.scale } else { 0.28 };
        let box_w = w as f64 * scale;
        let box_h = box_w * 0.48;
        let (ox, oy) = match sig.placement.as_str() {
            "bottom-left" => (w as f64 * 0.08, h as f64 - box_h - h as f64 * 0.07),
            "bottom-center" => ((w as f64 - box_w) * 0.5, h as f64 - box_h - h as f64 * 0.07),
            "center" => ((w as f64 - box_w) * 0.5, (h as f64 - box_h) * 0.5),
            _ => (w as f64 - box_w - w as f64 * 0.08, h as f64 - box_h - h as f64 * 0.07),
        };

        for stroke in &sig.strokes {
            if stroke.points.len() < 2 {
                continue;
            }
            let color = parse_hex_color(&stroke.color);
            let radius = ((stroke.width.max(1.5) * (box_w / 240.0)) * 0.5).max(1.2);
            for pair in stroke.points.windows(2) {
                let x0 = ox + pair[0].x * box_w;
                let y0 = oy + pair[0].y * box_h;
                let x1 = ox + pair[1].x * box_w;
                let y1 = oy + pair[1].y * box_h;
                draw_segment(img, x0, y0, x1, y1, radius, color);
            }
        }
    }
}

pub fn process_page(req: ProcessPageRequest) -> Result<ProcessedImageResult, String> {
    let raw = decode_data_url(&req.original_url)?;
    let mut canvas = dewarp_image(&raw, req.crop, req.max_dim);
    canvas = rotate_image(canvas, req.rotation);
    apply_filter(&mut canvas, &req.filter, req.brightness, req.contrast);
    apply_overlays(&mut canvas, &req.erase_boxes, req.signature.as_ref());
    let quality = (req.quality.clamp(0.3, 0.98) * 100.0).round() as u8;
    encode_jpeg_data_url(&canvas, quality)
}

pub fn compose_id_card(front_url: &str, back_url: &str) -> Result<ProcessedImageResult, String> {
    let w = 1000_u32;
    let h = 1414_u32;
    let mut sheet = RgbImage::from_pixel(w, h, Rgb([255, 255, 255]));
    let card_w = 680_u32;
    let card_h = 430_u32;
    let cx = (w - card_w) / 2;

    let front = decode_data_url(front_url)?;
    let back = decode_data_url(back_url)?;
    let f_resized = image::imageops::resize(&front, card_w, card_h, image::imageops::FilterType::Triangle);
    let b_resized = image::imageops::resize(&back, card_w, card_h, image::imageops::FilterType::Triangle);

    image::imageops::overlay(&mut sheet, &f_resized, cx as i64, 190);
    image::imageops::overlay(&mut sheet, &b_resized, cx as i64, 760);

    encode_jpeg_data_url(&sheet, 90)
}

pub fn stitch_long_image(urls: &[String]) -> Result<ProcessedImageResult, String> {
    if urls.is_empty() {
        return Err("No pages provided to stitch".to_owned());
    }
    let mut decoded = Vec::with_capacity(urls.len());
    let mut max_w = 800_u32;
    for url in urls {
        let img = decode_data_url(url)?;
        max_w = max_w.max(img.width());
        decoded.push(img);
    }
    let target_w = max_w.min(1200);
    let gap = 16_u32;
    let mut resized = Vec::with_capacity(decoded.len());
    let mut total_h = 0_u32;
    for img in &decoded {
        let th = ((img.height() as f64 * target_w as f64) / img.width().max(1) as f64)
            .round()
            .max(64.0) as u32;
        resized.push(image::imageops::resize(img, target_w, th, image::imageops::FilterType::Triangle));
        total_h += th;
    }
    total_h += gap * decoded.len().saturating_sub(1) as u32;

    let mut out = RgbImage::from_pixel(target_w, total_h.max(64), Rgb([237, 242, 240]));
    let mut y = 0_i64;
    for img in &resized {
        image::imageops::overlay(&mut out, img, 0, y);
        y += img.height() as i64 + gap as i64;
    }
    encode_png_data_url(&out)
}

/// Splits a 2-page book spread image along its long axis into Page A and Page B.
pub fn split_book_spread(data_url: &str) -> Result<Vec<ProcessedImageResult>, String> {
    let img = decode_data_url(data_url)?;
    let w = img.width();
    let h = img.height();
    if w < 16 || h < 16 {
        return Err("Image too small to split".to_owned());
    }
    let (a, b) = if h >= w {
        // Portrait book capture (CamScanner horizontal split line: Page A top, Page B bottom)
        let mid = h / 2;
        (
            image::imageops::crop_imm(&img, 0, 0, w, mid).to_image(),
            image::imageops::crop_imm(&img, 0, mid, w, h - mid).to_image(),
        )
    } else {
        // Landscape book capture (Page A left, Page B right)
        let mid = w / 2;
        (
            image::imageops::crop_imm(&img, 0, 0, mid, h).to_image(),
            image::imageops::crop_imm(&img, mid, 0, w - mid, h).to_image(),
        )
    };
    Ok(vec![
        encode_jpeg_data_url(&a, 90)?,
        encode_jpeg_data_url(&b, 90)?,
    ])
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_synthetic_desk_and_paper() -> RgbImage {
        let mut img = RgbImage::from_pixel(320, 400, Rgb([42, 48, 45]));
        for y in 40..360 {
            for x in 36..284 {
                img.put_pixel(x, y, Rgb([246, 244, 236]));
            }
        }
        // Dark ink stripe inside paper
        for y in 90..115 {
            for x in 60..240 {
                img.put_pixel(x, y, Rgb([20, 26, 24]));
            }
        }
        img
    }

    #[test]
    fn detects_paper_quad_on_dark_desk() {
        let img = make_synthetic_desk_and_paper();
        let quad = detect_document_edges(&img);
        assert!(quad.tl.x > 0.08 && quad.tl.x < 0.16);
        assert!(quad.tr.x > 0.84 && quad.tr.x < 0.94);
        assert!(quad.bl.y > 0.85 && quad.br.y > 0.85);
    }

    #[test]
    fn dewarps_and_applies_bw_filter_with_signature() {
        let img = make_synthetic_desk_and_paper();
        let encoded = encode_jpeg_data_url(&img, 90).unwrap();
        let req = ProcessPageRequest {
            original_url: encoded.data_url,
            crop: CropQuad {
                tl: Point2D { x: 0.12, y: 0.10 },
                tr: Point2D { x: 0.88, y: 0.10 },
                br: Point2D { x: 0.88, y: 0.90 },
                bl: Point2D { x: 0.12, y: 0.90 },
            },
            rotation: 90,
            filter: "bw".to_owned(),
            brightness: 0.0,
            contrast: 8.0,
            erase_boxes: vec![EraseBox { x: 0.1, y: 0.1, w: 0.2, h: 0.1 }],
            signature: Some(PlacedSignature {
                strokes: vec![StrokePath {
                    color: "#0f172a".to_owned(),
                    width: 3.0,
                    points: vec![Point2D { x: 0.1, y: 0.5 }, Point2D { x: 0.9, y: 0.5 }],
                }],
                placement: "bottom-right".to_owned(),
                scale: 0.3,
            }),
            quality: 0.84,
            max_dim: 600,
        };
        let out = process_page(req).unwrap();
        assert!(out.data_url.starts_with("data:image/jpeg;base64,"));
        assert!(out.width > out.height, "90-degree rotation should swap aspect ratio");
        assert!(out.byte_size > 1000);
    }

    #[test]
    fn composes_a4_id_card_and_stitches_long_image() {
        let img = make_synthetic_desk_and_paper();
        let encoded = encode_jpeg_data_url(&img, 88).unwrap();
        let sheet = compose_id_card(&encoded.data_url, &encoded.data_url).unwrap();
        assert_eq!(sheet.width, 1000);
        assert_eq!(sheet.height, 1414);

        let stitched = stitch_long_image(&[encoded.data_url.clone(), encoded.data_url]).unwrap();
        assert!(stitched.data_url.starts_with("data:image/png;base64,"));
        assert!(stitched.height > stitched.width * 2);
    }
}
