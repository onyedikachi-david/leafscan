<div align="center">

# Leafscan

**Open-source, local-first document scanner & PDF studio built with [Native Shell (`nsh`)](https://nsh.dev/) and Rust.**

Zero ads · Zero forced watermarks · Zero paywalls · 100% on-device computer vision.

[Website](https://onyedikachi-david.github.io/leafscan/) · [Download v1.0.0](https://github.com/onyedikachi-david/leafscan/releases/tag/v1.0.0) · [Sponsor](https://github.com/sponsors/onyedikachi-david) · [Quick Start](#quick-start) · [Architecture](#project-structure)

</div>

---

## Screenshots

### Core Workspace (Mobile — Light & Dark)

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/01-onboarding.png" alt="Leafscan Onboarding" width="240" /><br />
      <sub><b>Onboarding</b> — Drafting-grid intro</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/02-home-light.png" alt="Leafscan Home Light" width="240" /><br />
      <sub><b>Home (Light Paper)</b> — Quick tools &amp; Recents</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/03-home-dark.png" alt="Leafscan Home Dark" width="240" /><br />
      <sub><b>Home (Dark Studio)</b> — Liquid Glass dock</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/10-files-dark.png" alt="Leafscan Files Vault Dark" width="240" /><br />
      <sub><b>Files Vault</b> — Folders, grid/list &amp; batch merge</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/11-tools-light.png" alt="Leafscan Tools Hub" width="240" /><br />
      <sub><b>Tools Hub</b> — Scan, Import, Convert &amp; Edit</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/12-settings-dark.png" alt="Leafscan Settings Dark" width="240" /><br />
      <sub><b>Me &amp; Preferences</b> — Filters, PDF defaults &amp; backup</sub>
    </td>
  </tr>
</table>

### Live Scanner, Perspective Dewarp & Document Studio

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/04-scanner-docs.png" alt="CamScanner Viewfinder Docs Mode" width="240" /><br />
      <sub><b>Live Viewfinder (Docs)</b> — Single &amp; Batch modes</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/05-scanner-book.png" alt="CamScanner Viewfinder Book Split" width="240" /><br />
      <sub><b>Book Mode (A / B Split)</b> — Automatic spread splitter</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/06b-crop-editor.png" alt="4-Point Perspective Crop Editor" width="240" /><br />
      <sub><b>4-Point Perspective Crop</b> — Rust homography handles</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/06-scan-editor.png" alt="Enhance and Filter Studio" width="240" /><br />
      <sub><b>Enhance &amp; Filter</b> — Magic Color, B&amp;W, Grayscale</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/07-document-viewer.png" alt="Document Viewer" width="240" /><br />
      <sub><b>Document Viewer</b> — Sign, Watermark, OCR &amp; PDF</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/screenshots/08-import-files.png" alt="Import Files Screen" width="240" /><br />
      <sub><b>Import Files</b> — File manager, Gallery, Drives &amp; Vault</sub>
    </td>
  </tr>
</table>

### Format Converter & Desktop Workspace

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/screenshots/09-convert-excel.png" alt="Format Converter To Excel" width="240" /><br />
      <sub><b>Format Converter</b> — Word, Excel, PDF, JPG, Long Image, TXT</sub>
    </td>
    <td align="center" width="67%">
      <img src="docs/screenshots/13-desktop-light.png" alt="Leafscan Desktop Light" width="480" /><br />
      <sub><b>Desktop (Light Paper)</b> — Floating Liquid Glass sidebar rail</sub><br /><br />
      <img src="docs/screenshots/14-desktop-dark.png" alt="Leafscan Desktop Dark" width="480" /><br />
      <sub><b>Desktop (Dark Studio)</b> — Adaptive macOS / Windows / Linux layout</sub>
    </td>
  </tr>
</table>

---

## Downloads (All 6 Platforms)

Prebuilt release binaries for every platform are published automatically with `SHA256SUMS.txt` on [GitHub Releases](https://github.com/onyedikachi-david/leafscan/releases/tag/v1.0.0):

| Platform | Package | Direct Link |
| :--- | :--- | :--- |
| **Android** | `arm64-v8a` APK (~12.4 MB) | [leafscan-1.0.0-android-arm64.apk](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-android-arm64.apk) |
| **iOS** | Unsigned IPA / Simulator `.app.zip` | [leafscan-1.0.0-ios-unsigned.ipa](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-ios-unsigned.ipa) · [Simulator](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-ios-simulator.app.zip) |
| **macOS** | Universal (`arm64` + `x86_64`) DMG / ZIP | [leafscan-1.0.0-macos-universal.dmg](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-macos-universal.dmg) · [ZIP](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-macos-universal.zip) |
| **Windows** | Installer (`x86_64`) / MSIX / Portable ZIP | [setup.exe](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-windows-x86_64-setup.exe) · [MSIX](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-windows-x86_64.msix) · [ZIP](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-windows-x86_64.zip) |
| **Linux** | `x86_64` `.deb` / `.rpm` / `.tar.gz` | [.deb](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-linux-amd64.deb) · [.rpm](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-linux-amd64.rpm) · [.tar.gz](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-linux-amd64.tar.gz) |
| **Web** | Self-hostable static bundle | [.tar.gz](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-web.tar.gz) · [.zip](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/leafscan-1.0.0-web.zip) |
| **Checksums** | SHA-256 verification manifest | [SHA256SUMS.txt](https://github.com/onyedikachi-david/leafscan/releases/download/v1.0.0/SHA256SUMS.txt) |

---

## Highlights

- **Clean Neutral Liquid Glass UI**: Built with NSH's native `glassEffect`, optical `backdropFilter`, and crisp hairline specular rims over a quiet neutral studio canvas (Light Paper & Dark Studio).
- **Native Live Camera & Multi-Mode Viewfinder**: Android Camera2 `TextureView` native component (`ext/leafscan-cv/android/`) + WebRTC live preview with `Docs` (Single/Batch), `Book` (A/B spread auto-split), `ID Card` (Front/Back A4 composer), `Whiteboard`, `Extract Text`, `Scan Code`, and `Formula` modes.
- **Native Rust Computer Vision (`ext/leafscan-cv/`)**: Pure-Rust `nshm` crate linked natively on iOS, Android, macOS, Linux, and Windows (`nsh-core` + `image`), running off the UI thread via `blocking(...)`:
  - Exact 8×8 projective homography solver & bilinear perspective dewarp
  - Automatic paper-corner edge detection & book spread A/B splitting
  - Adaptive document filters (`Original`, `Magic Color`, `B&W Doc`, `Grayscale`, `Lighten`, `Whiteboard`) + brightness/contrast/rotation
  - Vector ink signature compositing, Smart Erase white-out boxes, A4 ID Card 2-in-1 composer, and vertical long-image stitching
- **Zero-Bloat Hybrid On-Device OCR**: Adds **0 KB** to initial app size — lazy-loads `tesseract.js` WASM + language data on first OCR tap (cached locally) on Web, and invokes OS-native OCR (`LeafscanCv.recognizeText`) on native targets.
- **Pure PDF 1.4 Binary Engine (`src/engine/pdf.ts`)**: Generates multi-page A4/Letter/Fit PDFs natively with zero third-party dependencies, plus **Merge PDFs**, **Extract Pages**, **Reorder Pages**, **Compress PDF**, **PIN Lock**, and dedicated **Format Converter** (`To Word`, `To Excel`, `To PDF`, `To JPG`, `Long Image`, `To TXT`).

---

## Quick Start

Install [Native Shell (`nsh`)](https://nsh.dev/docs/installation):

```sh
curl -fsSL https://nsh.dev/install.sh | sh
```

Clone, run, and test Leafscan:

```sh
git clone https://github.com/onyedikachi-david/leafscan.git
cd leafscan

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
- **Release All Platforms (`.github/workflows/release.yml`)**: Triggered by pushing a version tag (`git tag v1.0.0 && git push origin v1.0.0`) or manually via **Actions → Release All Platforms → Run workflow**. Uses a dual-pool Apple builder (primary `macos-15-intel` with automatic `macos-14` ARM64 fallback) so all 6 targets publish cleanly alongside `SHA256SUMS.txt`.
- **Website (`.github/workflows/pages.yml`)**: Automatically deploys `website/` to GitHub Pages on every push to `main`.

### Optional Signing Secrets

Releases work out of the box with zero secrets. To enable production code signing / notarization, add any of these repository secrets:

- **Android**: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`
- **iOS**: `IOS_CERT_BASE64`, `IOS_CERT_PASSWORD`, `IOS_PROVISIONING_PROFILE_BASE64`, `IOS_SIGN_IDENTITY`
- **macOS**: `MACOS_CERT_BASE64`, `MACOS_CERT_PASSWORD`, `MACOS_SIGN_IDENTITY`, plus optional notarization secrets `APPLE_NOTARY_KEY_BASE64`, `APPLE_NOTARY_KEY_ID`, `APPLE_NOTARY_ISSUER_ID`

## Project Structure

- `App.tsx` — Responsive root shell (mobile bottom tabs + camera FAB, desktop sidebar rail, hardware Back handler, bottom toast, modal host)
- `nsh.json` & `theme.json` — App manifest, `leafscan-cv` nshm wiring, and Light Paper / Dark Studio semantic design tokens
- `ext/leafscan-cv/` — Native Rust `nshm` computer-vision crate (`cv.rs`, `camera_android.rs`, `android/` Camera2 `TextureView` Java plugin)
- `host.js` — Web host computer-vision, WebRTC camera & file-picker bridge
- `src/engine/pdf.ts` — Pure TypeScript PDF 1.4 binary writer and Word/CSV/Text exporters
- `src/engine/bridge.ts` — Unified CV/PDF bridge routing native targets to Rust `leafscan-cv` and Web to `host.js`
- `src/store.ts` — Reactive signal store with multi-level back stack & persistent `Storage`
- `src/pages/` — `HomePage.tsx`, `FilesPage.tsx`, `ToolsPage.tsx`, `SettingsPage.tsx`
- `src/components/` — `ScannerCameraScreen.tsx`, `ImportFilesScreen.tsx`, `ConvertScreen.tsx`, `DocumentViewer.tsx`, `ScanEditorModal.tsx`, `SignatureModal.tsx`, `ToolModals.tsx`, `DocumentCard.tsx`
- `src/ui/` — `Icons.tsx` (native `Canvas`/`Path2D` icons) and `Primitives.tsx`
- `website/` — Static marketing website inspired by [ui.nsh.dev](https://ui.nsh.dev/), deployed to GitHub Pages

## Sponsor Leafscan

Leafscan is completely free, open-source, and has zero ads or watermarks. If Leafscan saves you time or replaces a paid scanner subscription, consider sponsoring development on GitHub:

<p>
  <a href="https://github.com/sponsors/onyedikachi-david">
    <img src="https://img.shields.io/static/v1?label=Sponsor&message=%E2%9D%A4&logo=GitHub&color=%23fe8e86&style=for-the-badge" alt="Sponsor David Anyatonwu on GitHub" />
  </a>
</p>

Sponsorships help fund Apple & Google code-signing certificates, multi-platform CI builds, and ongoing improvements to offline scanning and OCR.

## License

[Apache-2.0](LICENSE)
