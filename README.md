# Leafscan

**Leafscan** is an open-source, privacy-first alternative to CamScanner built with [Native Shell (`nsh`)](https://nsh.dev/) and Rust.

Zero ads, zero forced watermarks, zero paywalls — 100% local document scanning, 4-point projective homography dewarp, adaptive image enhancement, handwritten signing, and pure PDF 1.4 generation from one cross-platform codebase.

## Highlights

- **Clean Neutral Liquid Glass UI**: Built with NSH's native `glassEffect`, optical `backdropFilter`, and crisp hairline specular rims over a quiet neutral studio canvas (Light & Dark modes) — zero noisy gradients.
- **No Login · Creative Interactive Onboarding**: Zero accounts, zero sign-in walls, zero tracking. First launch opens a 3-step interactive onboarding flow (drafting-grid optical scanner preview, live filter preset picker, Light/Dark & page-size selector).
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
nsh package --target linux     # Linux native bundle (.tar.gz, .deb, .rpm)
nsh package --target windows   # Windows native bundle (.zip, setup.exe, .msix)
```

## CI & Multi-Platform Releases

GitHub Actions workflows live in `.github/workflows/`:

- **CI (`.github/workflows/ci.yml`)**: Runs on every push to `main` and pull request — executes `cargo test` and `cargo clippy -- -D warnings` for `ext/leafscan-cv`, `nsh check`, and a Web bundle build.
- **Release All Platforms (`.github/workflows/release.yml`)**: Triggered by pushing a version tag (`git tag v1.0.0 && git push origin v1.0.0`) or manually via **Actions → Release All Platforms → Run workflow**. Builds all 6 targets in parallel and publishes a GitHub Release with `SHA256SUMS.txt`:
  - **Web**: `.tar.gz` and `.zip` static bundles
  - **Android**: universal `.apk` (`arm64-v8a` + `armeabi-v7a`), plus Play-ready `.aab` when keystore secrets are configured
  - **iOS**: iOS Simulator `.app.zip` + signed `.ipa` (or sideloadable `ios-unsigned.ipa` when Apple signing secrets are not set)
  - **macOS**: Universal (`arm64` + `x86_64`) `.dmg` and `.zip` (ad-hoc signed by default; Developer ID signed & notarized when Apple secrets are set)
  - **Linux (`x86_64`)**: `.deb`, `.rpm`, and `.tar.gz`
  - **Windows (`x86_64`)**: Inno Setup `-setup.exe`, portable `.zip`, and `.msix`

### Optional Signing Secrets

Releases work out of the box with zero secrets. To enable production code signing / notarization, add any of these repository secrets:

- **Android**: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`
- **iOS**: `IOS_CERT_BASE64`, `IOS_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_SIGN_IDENTITY`
- **macOS**: `MACOS_CERT_BASE64`, `MACOS_CERT_PASSWORD`, `MACOS_SIGN_IDENTITY`, plus optional notarization secrets `APPLE_NOTARY_KEY_BASE64`, `APPLE_NOTARY_KEY_ID`, `APPLE_NOTARY_ISSUER_ID`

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
