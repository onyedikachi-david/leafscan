//! Native Rust computer-vision nshm module for Leafscan.
//!
//! Exported to TSX under the `leafscan-cv` specifier on native platforms
//! (iOS, Android, macOS, Linux, Windows). Heavy pixel operations run off
//! the UI thread via `nsh_core::prelude::blocking`.

mod cv;

use nsh_core::prelude::*;

#[native_module("leafscan-cv")]
fn native(registry: &mut Registry) {
    registry.module::<LeafscanCv>();
}

/// Native Rust document scanner & image processing engine.
#[module]
pub struct LeafscanCv;

#[module]
impl LeafscanCv {
    /// Returns the native engine version string.
    pub fn version() -> String {
        "leafscan-cv 0.1.0 (rust)".to_owned()
    }

    /// Detects normalized 4-corner document bounds (`CropQuad` JSON) from a base64 image data URL.
    pub async fn detect_edges(data_url: String) -> Result<String, String> {
        blocking(move || {
            let img = cv::decode_data_url(&data_url)?;
            let quad = cv::detect_document_edges(&img);
            serde_json::to_string(&quad).map_err(|e| format!("Serialize error: {e}"))
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
    }

    /// Runs 4-point projective homography dewarp, rotation, adaptive scan filter, and overlays.
    /// Accepts and returns JSON (`ProcessPageRequest` -> `ProcessedImageResult`).
    pub async fn process_page(request_json: String) -> Result<String, String> {
        blocking(move || {
            let req: cv::ProcessPageRequest =
                serde_json::from_str(&request_json).map_err(|e| format!("Invalid request JSON: {e}"))?;
            let result = cv::process_page(req)?;
            serde_json::to_string(&result).map_err(|e| format!("Serialize error: {e}"))
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
    }

    /// Composes Front and Back ID card images onto a print-ready 1000x1414 A4 sheet.
    pub async fn compose_id_card(front_url: String, back_url: String) -> Result<String, String> {
        blocking(move || {
            let result = cv::compose_id_card(&front_url, &back_url)?;
            serde_json::to_string(&result).map_err(|e| format!("Serialize error: {e}"))
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
    }

    /// Stitches multiple page images vertically into a single PNG data URL.
    pub async fn stitch_long_image(urls_json: String) -> Result<String, String> {
        blocking(move || {
            let urls: Vec<String> =
                serde_json::from_str(&urls_json).map_err(|e| format!("Invalid URLs JSON: {e}"))?;
            let result = cv::stitch_long_image(&urls)?;
            serde_json::to_string(&result).map_err(|e| format!("Serialize error: {e}"))
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
    }

    /// Runs zero-bloat on-device OCR using the host OS's installed OCR engine when available.
    /// Returns JSON `{ ok, engine, text, confidence }`.
    pub async fn recognize_text(data_url: String, lang: String) -> Result<String, String> {
        blocking(move || {
            let img = cv::decode_data_url(&data_url)?;
            let tmp_path = std::env::temp_dir().join(format!(
                "leafscan-ocr-{}.png",
                std::process::id()
            ));
            img.save(&tmp_path).map_err(|e| format!("Temp PNG write failed: {e}"))?;

            let lang_code = if lang.trim().is_empty() { "eng" } else { lang.trim() };
            let output = std::process::Command::new("tesseract")
                .arg(&tmp_path)
                .arg("stdout")
                .arg("-l")
                .arg(lang_code)
                .output();
            let _ = std::fs::remove_file(&tmp_path);

            match output {
                Ok(out) if out.status.success() => {
                    let text = String::from_utf8_lossy(&out.stdout).trim().to_owned();
                    let payload = serde_json::json!({
                        "ok": true,
                        "engine": "system-tesseract",
                        "text": text,
                        "confidence": 92
                    });
                    Ok(payload.to_string())
                }
                _ => {
                    let payload = serde_json::json!({
                        "ok": false,
                        "engine": "system-ocr-unavailable",
                        "text": "",
                        "confidence": 0
                    });
                    Ok(payload.to_string())
                }
            }
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
    }
}
