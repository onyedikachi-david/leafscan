// Web stand-in for the native `leafscan-cv` Rust nshm module.
// On Web, `src/engine/bridge.ts` delegates CV work to `host.js` (HTML5 Canvas + Tesseract WASM)
// and live camera preview to the `"leafscan.camera"` web native component in `host.js`.
export const LeafscanCv = {
  version(): string {
    return "leafscan-cv-web-host";
  },
  liveCameraSupported(): boolean {
    return true;
  },
  async requestCameraPermission(): Promise<boolean> {
    return true;
  },
  async readCaptureDataUrl(_path: string): Promise<string> {
    throw new Error("readCaptureDataUrl is native-only");
  },
  async detectEdges(_dataUrl: string): Promise<string> {
    throw new Error("Web uses host.js CV backend");
  },
  async processPage(_requestJson: string): Promise<string> {
    throw new Error("Web uses host.js CV backend");
  },
  async composeIdCard(_frontUrl: string, _backUrl: string): Promise<string> {
    throw new Error("Web uses host.js CV backend");
  },
  async splitBookSpread(_dataUrl: string): Promise<string> {
    throw new Error("Web uses host.js CV backend");
  },
  async stitchLongImage(_urlsJson: string): Promise<string> {
    throw new Error("Web uses host.js CV backend");
  },
  async recognizeText(_dataUrl: string, _lang: string): Promise<string> {
    throw new Error("Web uses host.js OCR backend");
  },
};
