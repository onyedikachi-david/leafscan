// Web stand-in for `leafscan-cv` when `nsh package --target web` leaves out the native Rust nshm.
// On Web, `src/engine/bridge.ts` routes pixel processing to `host.js` (browser Canvas 2D).
export const LeafscanCv = {
  version(): string {
    return "leafscan-cv-web-host";
  },
  async detectEdges(_dataUrl: string): Promise<string> {
    throw new Error("WEB_HOST_FALLBACK");
  },
  async processPage(_requestJson: string): Promise<string> {
    throw new Error("WEB_HOST_FALLBACK");
  },
  async composeIdCard(_frontUrl: string, _backUrl: string): Promise<string> {
    throw new Error("WEB_HOST_FALLBACK");
  },
  async stitchLongImage(_urlsJson: string): Promise<string> {
    throw new Error("WEB_HOST_FALLBACK");
  },
  async recognizeText(_dataUrl: string, _lang: string): Promise<string> {
    throw new Error("WEB_HOST_FALLBACK");
  },
};
