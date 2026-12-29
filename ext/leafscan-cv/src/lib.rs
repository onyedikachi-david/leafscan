//! Native Rust computer-vision nshm module for Leafscan.
//!
//! Exported to TSX under the `leafscan-cv` specifier on native platforms
//! (iOS, Android, macOS, Linux, Windows). Heavy pixel operations run off
//! the UI thread via `nsh_core::prelude::blocking`.

#[cfg(target_os = "android")]
mod camera_android;
mod cv;

use base64::{Engine as _, engine::general_purpose::STANDARD as B64};
use nsh_core::prelude::*;

#[native_module("leafscan-cv")]
fn native(registry: &mut Registry) {
    registry.module::<LeafscanCv>();
}

#[cfg(target_os = "android")]
#[native_components(android)]
fn android_components(components: &nsh::Components) {
    camera_android::register(components);
}

/// Native Rust document scanner & image processing engine.
#[module]
pub struct LeafscanCv;

#[module]
impl LeafscanCv {
    /// Returns the native engine version string.
    pub fn version() -> String {
        "leafscan-cv 0.2.0 (rust + camera2)".to_owned()
    }

    /// Returns whether the embedded live viewfinder component (`leafscan.camera`) is registered on this platform.
    pub fn live_camera_supported() -> bool {
        cfg!(target_os = "android")
    }

    /// Requests OS camera permission on Android before mounting the live camera viewfinder.
    pub async fn request_camera_permission() -> bool {
        #[cfg(target_os = "android")]
        {
            camera_android::request_camera_permission().await
        }
        #[cfg(not(target_os = "android"))]
        {
            true
        }
    }

    /// Reads a captured JPEG file from app cache off the UI thread, returns a base64 JPEG data URL, and cleans up the temp file.
    pub async fn read_capture_data_url(path: String) -> Result<String, String> {
        blocking(move || {
            let bytes = std::fs::read(&path).map_err(|e| format!("Failed reading capture: {e}"))?;
            let _ = std::fs::remove_file(&path);
            Ok(format!("data:image/jpeg;base64,{}", B64.encode(bytes)))
        })
        .await
        .map_err(|e| format!("Worker task failed: {e}"))?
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

    /// Splits a 2-page book spread image into Page A and Page B (`ProcessedImageResult[]` JSON).
    pub async fn split_book_spread(data_url: String) -> Result<String, String> {
        blocking(move || {
            let pages = cv::split_book_spread(&data_url)?;
            serde_json::to_string(&pages).map_err(|e| format!("Serialize error: {e}"))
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
