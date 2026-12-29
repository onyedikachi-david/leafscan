# Leafscan

**Leafscan** is an open-source, privacy-first alternative to CamScanner built with [Native Shell (`nsh`)](https://nsh.dev/) and Rust.

Zero ads, zero forced watermarks, zero paywalls — 100% local document scanning, 4-point projective homography dewarp, adaptive image enhancement, handwritten signing, and pure PDF 1.4 generation from one cross-platform codebase.

## Highlights

- **Sculpted Liquid Glass UI + WGSL Aurora Shader**: Built with NSH's native `glassEffect`, optical `backdropFilter`, specular rims, and a GPU WGSL botanical aurora backdrop supporting **Daylight Pearl** (light) and **Obsidian Jade** (dark) modes.
- **No Login · Creative Interactive Onboarding**: Zero accounts, zero sign-in walls, zero tracking. First launch opens a 3-step interactive Liquid Glass onboarding flow (animated optical scan prism, live filter taste picker, live Daylight/Obsidian glass switcher).
- **Zero-Bloat Hybrid On-Device OCR**: Adds **0 KB** to initial app size — lazy-loads `tesseract.js` WASM + language data on first OCR tap (cached locally) on Web, and invokes OS-native OCR (`LeafscanCv.recognizeText`) on native targets.
- **4-Tab Mobile & Desktop Workspace**: `Home`, `Files` (folders, filters, grid/list view, multi-select batch Merge/Delete), `Tools` (Scan, Import, Convert, Edit, Utilities), and `Me` (atmosphere switcher, Replay Intro, scan defaults, signature manager, local JSON backup).
- **Native Rust Computer Vision (`ext/leafscan-cv/`)**: Pure-Rust `nshm` crate linked natively on iOS, Android, macOS, Linux, and Windows (`nsh-core` + `image`), running off the UI thread via `blocking(...)`:
  - Exact 8×8 projective homography solver & bilinear perspective dewarp
  - Automatic paper-corner edge detection
  - Adaptive document filters (`Original`, `Magic Color`, `B&W Doc`, `Grayscale`, `Lighten`, `Whiteboard`) + brightness/contrast/rotation
  - Vector ink signature compositing, Smart Erase white-out boxes, A4 ID Card 2-in-1 composer, and vertical long-image stitching
- **Pure PDF 1.4 Binary Engine (`src/engine/pdf.ts`)**: Generates multi-page A4/Letter/Fit PDFs natively with zero third-party dependencies, plus **Merge PDFs**, **Extract Pages**, **Reorder Pages**, **Compress PDF**, and **PIN Lock**.

## Quick Start

Install [Native Shell (`nsh`)](https://nsh.dev/docs/installation):

```sh
curl -fsSL https://nsh.dev/install.sh | sh
```

Run and test Leafscan:

```sh
# Run in browser (Web target)
nsh run --target web

# Run natively on macOS / Linux / Windows (links ext/leafscan-cv Rust crate)
nsh run

# Run on iOS Simulator or Android Emulator
nsh run --target ios
nsh run --target android

# Type-check and run headless UI + PDF tests
nsh check
nsh test

# Run native Rust computer-vision unit tests
cargo test --manifest-path ext/leafscan-cv/Cargo.toml
```

## Packaging for Release

```sh
nsh package --target web       # Static site in .nsh/out/Leafscan/
nsh package --target ios       # iOS .app / .ipa (with native Rust leafscan-cv)
nsh package --target android   # Android .apk / .aab (with native Rust leafscan-cv)
nsh package --target macos     # macOS .app
nsh package --target linux     # Linux native bundle
nsh package --target windows   # Windows native bundle
```

## Project Structure

- `App.tsx` — Responsive root shell (mobile bottom tabs + camera FAB, desktop sidebar rail, file-drop import, modal host)
- `nsh.json` & `theme.json` — App manifest, `leafscan-cv` nshm wiring, and Light Paper / Dark Studio semantic design tokens
- `ext/leafscan-cv/` — Native Rust `nshm` computer-vision crate (`cv.rs` + `lib.rs` `#[native_module("leafscan-cv")]`)
- `host.js` — Web host computer-vision & file-picker bridge
- `src/engine/pdf.ts` — Pure TypeScript PDF 1.4 binary writer and Word/CSV/Text exporters
- `src/engine/bridge.ts` — Unified CV/PDF bridge routing native targets to Rust `leafscan-cv` and Web to `host.js`
- `src/store.ts` — Reactive signal store with persistent `Storage`
- `src/pages/` — `HomePage.tsx`, `FilesPage.tsx`, `ToolsPage.tsx`, `SettingsPage.tsx`
- `src/components/` — `DocumentViewer.tsx`, `ScanEditorModal.tsx`, `SignatureModal.tsx`, `ToolModals.tsx`, `DocumentCard.tsx`
- `src/ui/` — `Icons.tsx` (native `Canvas`/`Path2D` icons) and `Primitives.tsx`

## License

[Apache-2.0](LICENSE)
