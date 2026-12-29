import {
  Image,
  nativeComponent,
  type NativeComponentRef,
  Scroll,
  signal,
  Text,
  View,
} from "nsh";
import {
  composeIdCardSheet,
  detectEdges,
  FULL_CROP,
  isLiveCameraSupported,
  openLiveCamera,
  pickImagesWithStatus,
  processPageImage,
  readCapturedPhotoDataUrl,
  requestCameraPermission,
  scanBarcodeFromImage,
  splitBookSpreadImage,
} from "../engine/bridge";
import {
  closeScreen,
  convertDocumentToFormat,
  openEditorForRawImage,
  openImportFilesScreen,
  saveBatchDocument,
  settings,
  showToast,
} from "../store";
import type { ConvertFormat, FilterPreset, ScannerMode } from "../types";
import { Icon } from "../ui/Icons";

interface CameraNativeProps {
  flash?: "off" | "auto" | "on" | "torch";
  hd?: boolean;
}

interface CameraNativeEvents {
  ready: { width: number; height: number };
  captured: { path?: string; dataUrl?: string; width: number; height: number };
  error: { code?: string; message: string };
}

const NativeCameraPreview = nativeComponent<CameraNativeProps, CameraNativeEvents>("leafscan.camera", {
  props: ["flash", "hd"],
  events: ["ready", "captured", "error"],
});

const MODES: { id: ScannerMode; label: string }[] = [
  { id: "docs", label: "Docs" },
  { id: "id-card", label: "ID Card" },
  { id: "book", label: "Book" },
  { id: "whiteboard", label: "Whiteboard" },
  { id: "ocr", label: "Extract Text" },
  { id: "qr", label: "Scan Code" },
  { id: "formula", label: "Formula" },
];

export interface ScannerScreenProps {
  initialMode: ScannerMode;
  targetDocId?: string;
  addTimestamp?: boolean;
  forcedFilter?: FilterPreset;
  convertAfter?: ConvertFormat;
}

export function ScannerCameraScreen(props: ScannerScreenProps) {
  const mode = signal<ScannerMode>(props.initialMode);
  const flash = signal<"off" | "auto" | "torch">("off");
  const hd = signal(true);
  const showGrid = signal(false);

  // Mode sub-toggles (matching CamScanner's Single/Batch & Single/Double pills)
  const batchMode = signal(false);
  const bookDouble = signal(true);
  const idSide = signal<"front" | "back">("front");
  const idFrontUrl = signal<string | null>(null);

  // Live viewfinder state
  const permChecked = signal(false);
  const permGranted = signal(true);
  const liveReady = signal(false);
  const cameraError = signal<string | null>(null);
  const capturing = signal(false);
  const shutterFlash = signal(false);

  // Captured batch stack (for Batch / Book Double modes)
  const batchPages = signal<{ dataUrl: string; title: string }[]>([]);
  const qrBanner = signal<string | null>(null);

  let cameraRef: NativeComponentRef | undefined;
  const supportsLive = isLiveCameraSupported();

  // Request OS camera permission before mounting the native Camera2 TextureView
  void (async () => {
    if (!supportsLive) {
      permChecked.set(true);
      return;
    }
    const granted = await requestCameraPermission();
    permGranted.set(granted);
    permChecked.set(true);
    if (!granted) {
      cameraError.set("Camera permission denied — allow Camera access in system settings.");
    }
  })();

  const cycleFlash = () => {
    const cur = flash();
    const next = cur === "off" ? "auto" : cur === "auto" ? "torch" : "off";
    flash.set(next);
  };

  const flashLabel = () => {
    const f = flash();
    if (f === "torch") return "Torch";
    if (f === "auto") return "Auto";
    return "Off";
  };

  const resolveFilterForMode = (m: ScannerMode): FilterPreset => {
    if (props.forcedFilter) return props.forcedFilter;
    if (m === "whiteboard") return "whiteboard";
    if (m === "formula") return "bw";
    return settings().defaultFilter;
  };

  const handleCapturedDataUrl = async (rawDataUrl: string) => {
    const currentMode = mode();
    try {
      // 1. QR & Barcode Mode
      if (currentMode === "qr") {
        const res = await scanBarcodeFromImage(rawDataUrl);
        if (res.detected && res.value) {
          qrBanner.set(`${res.format.toUpperCase()}: ${res.value}`);
          showToast(`Decoded ${res.format.toUpperCase()}`);
        } else {
          qrBanner.set("No QR code or barcode detected — try holding closer.");
          showToast("No QR code found in frame", "info");
        }
        return;
      }

      // 2. ID Card Front -> Back -> Compose A4 Sheet
      if (currentMode === "id-card") {
        if (!idFrontUrl() || idSide() === "front") {
          idFrontUrl.set(rawDataUrl);
          idSide.set("back");
          showToast("Front captured — flip card to scan Back", "info");
          return;
        }
        const front = idFrontUrl()!;
        const sheet = await composeIdCardSheet(front, rawDataUrl);
        closeScreen();
        await openEditorForRawImage(sheet.dataUrl, "ID Card (Front & Back)", {
          targetDocId: props.targetDocId,
          docType: "id-card",
          forcedFilter: "original",
          convertAfter: props.convertAfter,
        });
        return;
      }

      // 3. Book Double-Page Split Mode (exact CamScanner A | B split!)
      if (currentMode === "book" && bookDouble()) {
        const halves = await splitBookSpreadImage(rawDataUrl);
        if (halves.length === 2) {
          const next = [
            ...batchPages(),
            { dataUrl: halves[0].dataUrl, title: `Book Page ${batchPages().length + 1}A` },
            { dataUrl: halves[1].dataUrl, title: `Book Page ${batchPages().length + 2}B` },
          ];
          batchPages.set(next);
          showToast(`Split spread into 2 pages (${next.length} total)`);
          return;
        }
      }

      // 4. Batch Mode (stack pages cleanly without leaving camera)
      if (currentMode === "docs" && batchMode()) {
        const next = [
          ...batchPages(),
          { dataUrl: rawDataUrl, title: `Page ${batchPages().length + 1}` },
        ];
        batchPages.set(next);
        showToast(`Captured page ${next.length}`);
        return;
      }

      // 5. Single Page Capture -> open Scan Editor (or auto-convert / auto-OCR)
      const labelMap: Record<ScannerMode, string> = {
        docs: "Document Scan",
        "id-card": "ID Card Scan",
        book: "Book Scan",
        whiteboard: "Whiteboard Scan",
        ocr: "Text Extraction",
        qr: "Code Scan",
        formula: "Formula Notes",
      };
      const title = `${labelMap[currentMode]} ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
      closeScreen();
      await openEditorForRawImage(rawDataUrl, title, {
        targetDocId: props.targetDocId,
        addTimestamp: props.addTimestamp,
        forcedFilter: resolveFilterForMode(currentMode),
        docType: currentMode === "whiteboard" ? "whiteboard" : "document",
        autoOcr: currentMode === "ocr",
        convertAfter: props.convertAfter,
      });
    } finally {
      capturing.set(false);
    }
  };

  const triggerShutter = async () => {
    if (capturing()) return;
    capturing.set(true);
    shutterFlash.set(true);
    setTimeout(() => shutterFlash.set(false), 140);

    // Primary: live embedded Camera2 / WebRTC viewfinder capture
    if (supportsLive && permGranted() && !cameraError() && cameraRef) {
      cameraRef.command("capture");
      return;
    }

    // Fallback (iOS / Desktop without live preview): native system camera via nsh-extra
    const cam = await openLiveCamera();
    if (cam.cancelled) {
      capturing.set(false);
      return;
    }
    if (cam.available && cam.dataUrl) {
      await handleCapturedDataUrl(cam.dataUrl);
      return;
    }
    capturing.set(false);
    showToast(cam.reason || "Camera unavailable — tap Gallery to pick photos", "info");
  };

  const finishBatch = async () => {
    const pages = batchPages();
    if (pages.length === 0) return;
    const currentMode = mode();
    const filter = resolveFilterForMode(currentMode);
    const title =
      currentMode === "book"
        ? `Book Scan (${pages.length} pages)`
        : `Batch Scan (${pages.length} pages)`;
    closeScreen();

    const processedPages = [];
    for (const item of pages) {
      const crop = settings().autoEdgeDetect ? await detectEdges(item.dataUrl) : FULL_CROP;
      const out = await processPageImage({
        originalUrl: item.dataUrl,
        crop,
        rotation: 0,
        filter,
        brightness: 0,
        contrast: 6,
        quality: hd() ? 0.9 : 0.78,
      });
      processedPages.push({
        originalUrl: item.dataUrl,
        processedUrl: out.dataUrl,
        width: out.width,
        height: out.height,
        byteSize: out.byteSize,
        crop,
        filter,
      });
    }
    const createdDocId = await saveBatchDocument(title, processedPages, props.targetDocId);
    if (props.convertAfter && createdDocId) {
      await convertDocumentToFormat(createdDocId, props.convertAfter);
    }
  };

  const pickFromGallery = async () => {
    const res = await pickImagesWithStatus(true);
    if (res.error) {
      showToast(`Photo picker error: ${res.error}`, "error");
      return;
    }
    if (res.items.length === 0) return;
    if (res.items.length === 1) {
      await handleCapturedDataUrl(res.items[0].dataUrl);
      return;
    }
    // Multiple images picked -> add straight to batch and finish
    batchPages.set(res.items.map((img) => ({ dataUrl: img.dataUrl, title: img.name })));
    await finishBatch();
  };

  return (
    <View
      testID="scanner-camera-screen"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: "#000000",
        zIndex: 80,
      }}
    >
      {/* Top Safe-Area Toolbar (matches CamScanner: X | Flash | HD | Grid) */}
      <View
        class="flex-row items-center justify-between px-4 pb-3"
        style={{
          paddingTop: "calc(env(safe-area-inset-top) + 10px)",
          backgroundColor: "#000000",
          zIndex: 4,
        }}
      >
        <View
          role="button"
          testID="scanner-close-btn"
          accessibilityLabel="Close scanner"
          onPress={() => closeScreen()}
          activeStyle={{ opacity: 0.65 }}
          class="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon name="close" size={22} color="#ffffff" />
        </View>

        <View class="flex-row items-center gap-3">
          {/* Flash toggle */}
          <View
            role="button"
            accessibilityLabel="Toggle flash"
            onPress={cycleFlash}
            activeStyle={{ opacity: 0.7 }}
            class="flex-row items-center gap-1 px-2.5 h-8 rounded-full"
            style={{
              backgroundColor: flash() === "off" ? "rgba(255,255,255,0.10)" : "rgba(24,196,153,0.24)",
            }}
          >
            <Icon
              name={flash() === "off" ? "flash-off" : "flash"}
              size={15}
              color={flash() === "off" ? "#e5e7eb" : "#18c499"}
            />
            <Text
              class="text-[11px] font-semibold"
              style={{ color: flash() === "off" ? "#e5e7eb" : "#18c499" }}
            >
              {flashLabel()}
            </Text>
          </View>

          {/* HD Badge (CamScanner iconic bordered HD pill) */}
          <View
            role="button"
            accessibilityLabel="Toggle HD capture"
            onPress={() => hd.set(!hd())}
            activeStyle={{ opacity: 0.7 }}
            class="px-2 h-7 rounded-[6px] items-center justify-center"
            style={{
              backgroundColor: hd() ? "#ffffff" : "transparent",
              borderWidth: 1.5,
              borderColor: hd() ? "#ffffff" : "rgba(255,255,255,0.55)",
            }}
          >
            <Text
              class="text-[11px] font-extrabold"
              style={{ color: hd() ? "#000000" : "#ffffff" }}
            >
              HD
            </Text>
          </View>

          {/* Grid Toggle */}
          <View
            role="button"
            accessibilityLabel="Toggle framing grid"
            onPress={() => showGrid.set(!showGrid())}
            activeStyle={{ opacity: 0.7 }}
            class="w-9 h-9 rounded-full items-center justify-center"
            style={{
              backgroundColor: showGrid() ? "rgba(24,196,153,0.24)" : "transparent",
            }}
          >
            <Icon name="grid" size={19} color={showGrid() ? "#18c499" : "#ffffff"} />
          </View>
        </View>
      </View>

      {/* Center Live Viewfinder Viewport */}
      <View class="flex-1 relative overflow-hidden" style={{ backgroundColor: "#0a0c0f" }}>
        {/* Real Native Camera2 (Android) / WebRTC (Web) Live Preview */}
        <If when={supportsLive && permChecked() && permGranted() && !cameraError()}>
          {() => (
            <NativeCameraPreview
              ref={(node) => {
                cameraRef = node;
              }}
              flash={flash()}
              hd={hd()}
              onReady={() => liveReady.set(true)}
              onError={(e) => {
                capturing.set(false);
                if (!liveReady()) {
                  cameraError.set(e.message || "Camera unavailable");
                } else {
                  showToast(e.message || "Camera error", "error");
                }
              }}
              onCaptured={async (ev) => {
                try {
                  const dataUrl = ev.dataUrl || (ev.path ? await readCapturedPhotoDataUrl(ev.path) : "");
                  if (!dataUrl) {
                    capturing.set(false);
                    showToast("Captured image was empty", "error");
                    return;
                  }
                  await handleCapturedDataUrl(dataUrl);
                } catch (err) {
                  capturing.set(false);
                  showToast(err instanceof Error ? err.message : "Failed to read photo", "error");
                }
              }}
              style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            />
          )}
        </If>

        {/* Compact status pill when live preview isn't available (Desktop / Simulator / Denied) */}
        <If when={!supportsLive || Boolean(cameraError())}>
          {() => (
            <View
              style={{
                position: "absolute",
                top: 26,
                left: 28,
                right: 28,
                alignItems: "center",
                zIndex: 5,
              }}
            >
              <View
                class="flex-row items-center gap-2 px-3.5 py-2 rounded-full"
                style={{
                  backgroundColor: "rgba(15,18,24,0.82)",
                  borderWidth: 1,
                  borderColor: "rgba(255,255,255,0.14)",
                }}
              >
                <Icon name="camera" size={14} color="#18c499" />
                <Text class="text-[11px] font-medium line-clamp-1" style={{ color: "rgba(255,255,255,0.88)" }}>
                  {cameraError() || "Tap shutter to capture or choose from Gallery"}
                </Text>
              </View>
            </View>
          )}
        </If>

        {/* Crisp 4-Corner Viewfinder Brackets (CamScanner HUD) */}
        <View
          style={{
            position: "absolute",
            top: 16,
            left: 16,
            right: 16,
            bottom: 58,
            pointerEvents: "none",
          }}
        >
          {/* Top-Left Bracket */}
          <View
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 24,
              height: 24,
              borderTopWidth: 2.5,
              borderLeftWidth: 2.5,
              borderColor: "rgba(255,255,255,0.92)",
            }}
          />
          {/* Top-Right Bracket */}
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              width: 24,
              height: 24,
              borderTopWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: "rgba(255,255,255,0.92)",
            }}
          />
          {/* Bottom-Left Bracket */}
          <View
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              width: 24,
              height: 24,
              borderBottomWidth: 2.5,
              borderLeftWidth: 2.5,
              borderColor: "rgba(255,255,255,0.92)",
            }}
          />
          {/* Bottom-Right Bracket */}
          <View
            style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: 24,
              height: 24,
              borderBottomWidth: 2.5,
              borderRightWidth: 2.5,
              borderColor: "rgba(255,255,255,0.92)",
            }}
          />

          {/* Optional Rule-of-Thirds Grid */}
          <If when={showGrid()}>
            {() => (
              <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
                <View style={{ position: "absolute", top: "33%", left: 0, right: 0, height: 1, backgroundColor: "rgba(255,255,255,0.22)" }} />
                <View style={{ position: "absolute", top: "66%", left: 0, right: 0, height: 1, backgroundColor: "rgba(255,255,255,0.22)" }} />
                <View style={{ position: "absolute", left: "33%", top: 0, bottom: 0, width: 1, backgroundColor: "rgba(255,255,255,0.22)" }} />
                <View style={{ position: "absolute", left: "66%", top: 0, bottom: 0, width: 1, backgroundColor: "rgba(255,255,255,0.22)" }} />
              </View>
            )}
          </If>

          {/* BOOK DOUBLE-PAGE OVERLAY (1:1 match to CamScanner A / B split line!) */}
          <If when={mode() === "book" && bookDouble()}>
            {() => (
              <View
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  right: 0,
                  bottom: 0,
                  justifyContent: "center",
                  alignItems: "center",
                }}
              >
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 58, fontWeight: "800", color: "rgba(255,255,255,0.22)" }}>A</Text>
                </View>
                <View class="w-full flex-row items-center justify-center">
                  <View style={{ flex: 1, height: 1.5, borderStyle: "dashed", borderTopWidth: 1.5, borderColor: "rgba(255,255,255,0.85)" }} />
                  <View
                    class="w-7 h-7 rounded-full items-center justify-center mx-2"
                    style={{ backgroundColor: "#18c499" }}
                  >
                    <Icon name="book" size={14} color="#ffffff" />
                  </View>
                  <View style={{ flex: 1, height: 1.5, borderStyle: "dashed", borderTopWidth: 1.5, borderColor: "rgba(255,255,255,0.85)" }} />
                </View>
                <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontSize: 58, fontWeight: "800", color: "rgba(255,255,255,0.22)" }}>B</Text>
                </View>
              </View>
            )}
          </If>

          {/* ID CARD FRAME OVERLAY */}
          <If when={mode() === "id-card"}>
            {() => (
              <View class="flex-1 items-center justify-center px-4">
                <View
                  class="w-full rounded-2xl items-center justify-center"
                  style={{
                    height: 220,
                    borderWidth: 2,
                    borderStyle: "dashed",
                    borderColor: "#18c499",
                    backgroundColor: "rgba(24,196,153,0.06)",
                  }}
                >
                  <Text class="text-sm font-bold" style={{ color: "#ffffff" }}>
                    {idSide() === "front" ? "Align ID Card — FRONT" : "Flip ID Card — BACK"}
                  </Text>
                  <Text class="text-xs mt-1" style={{ color: "rgba(255,255,255,0.75)" }}>
                    {idFrontUrl() ? "Front saved · snap back to compose A4 sheet" : "Auto-composes onto a print-ready A4 sheet"}
                  </Text>
                </View>
              </View>
            )}
          </If>

          {/* QR CODE SCAN FRAME */}
          <If when={mode() === "qr"}>
            {() => (
              <View class="flex-1 items-center justify-center">
                <View
                  class="w-56 h-56 rounded-2xl"
                  style={{
                    borderWidth: 2.5,
                    borderColor: "#18c499",
                    backgroundColor: "rgba(24,196,153,0.04)",
                  }}
                />
                <If when={Boolean(qrBanner())}>
                  {() => (
                    <View
                      class="mt-4 px-3.5 py-2 rounded-xl"
                      style={{ backgroundColor: "rgba(0,0,0,0.78)", borderWidth: 1, borderColor: "rgba(24,196,153,0.5)" }}
                    >
                      <Text class="text-xs font-semibold text-center" style={{ color: "#ffffff" }}>
                        {qrBanner()}
                      </Text>
                    </View>
                  )}
                </If>
              </View>
            )}
          </If>
        </View>

        {/* Shutter Flash Pulse */}
        <If when={shutterFlash()}>
          {() => (
            <View
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(255,255,255,0.35)",
                pointerEvents: "none",
              }}
            />
          )}
        </If>

        {/* Mode Sub-Toggle Pill right above the Mode Carousel (exact CamScanner Single | Double / Single | Batch pill!) */}
        <View
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 12,
            alignItems: "center",
          }}
        >
          <If when={mode() === "book"}>
            {() => (
              <View
                class="flex-row items-center p-0.5 rounded-full"
                style={{ backgroundColor: "rgba(0,0,0,0.58)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
              >
                <View
                  role="button"
                  onPress={() => bookDouble.set(false)}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: !bookDouble() ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: !bookDouble() ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Single
                  </Text>
                </View>
                <View
                  role="button"
                  onPress={() => bookDouble.set(true)}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: bookDouble() ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: bookDouble() ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Double
                  </Text>
                </View>
              </View>
            )}
          </If>

          <If when={mode() === "docs"}>
            {() => (
              <View
                class="flex-row items-center p-0.5 rounded-full"
                style={{ backgroundColor: "rgba(0,0,0,0.58)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
              >
                <View
                  role="button"
                  onPress={() => batchMode.set(false)}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: !batchMode() ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: !batchMode() ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Single
                  </Text>
                </View>
                <View
                  role="button"
                  onPress={() => batchMode.set(true)}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: batchMode() ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: batchMode() ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Batch
                  </Text>
                </View>
              </View>
            )}
          </If>

          <If when={mode() === "id-card"}>
            {() => (
              <View
                class="flex-row items-center p-0.5 rounded-full"
                style={{ backgroundColor: "rgba(0,0,0,0.58)", borderWidth: 1, borderColor: "rgba(255,255,255,0.14)" }}
              >
                <View
                  role="button"
                  onPress={() => idSide.set("front")}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: idSide() === "front" ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: idSide() === "front" ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Front
                  </Text>
                </View>
                <View
                  role="button"
                  onPress={() => idSide.set("back")}
                  class="px-4 py-1.5 rounded-full"
                  style={{ backgroundColor: idSide() === "back" ? "rgba(255,255,255,0.22)" : "transparent" }}
                >
                  <Text class="text-xs font-semibold" style={{ color: idSide() === "back" ? "#ffffff" : "rgba(255,255,255,0.68)" }}>
                    Back
                  </Text>
                </View>
              </View>
            )}
          </If>
        </View>
      </View>

      {/* Bottom Camera Deck: Mode Carousel + Shutter Bar (exact CamScanner layout) */}
      <View
        style={{
          backgroundColor: "#000000",
          paddingTop: 10,
          paddingBottom: "calc(env(safe-area-inset-bottom) + 14px)",
        }}
      >
        {/* Horizontal Scrollable Mode Carousel */}
        <Scroll
          horizontal
          style={{ height: 40 }}
          contentStyle={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 18,
            gap: 22,
          }}
        >
          {MODES.map((m) => {
            const active = () => mode() === m.id;
            return (
              <View
                role="button"
                testID={`scanner-mode-${m.id}`}
                onPress={() => {
                  mode.set(m.id);
                  qrBanner.set(null);
                }}
                class="items-center justify-center py-1"
              >
                <View
                  style={{
                    width: 22,
                    height: 2.5,
                    borderRadius: 99,
                    backgroundColor: active() ? "#18c499" : "transparent",
                    marginBottom: 5,
                  }}
                />
                <Text
                  class="text-xs font-semibold"
                  style={{ color: active() ? "#18c499" : "rgba(255,255,255,0.68)" }}
                >
                  {m.label}
                </Text>
              </View>
            );
          })}
        </Scroll>

        {/* Shutter Action Row: Gallery | Emerald-Ring Shutter | Batch Done or Files */}
        <View class="flex-row items-center justify-between px-8 pt-3">
          {/* Left: Gallery Picker */}
          <View
            role="button"
            testID="scanner-gallery-btn"
            accessibilityLabel="Import from gallery"
            onPress={() => pickFromGallery()}
            activeStyle={{ opacity: 0.7 }}
            class="items-center gap-1 w-16"
          >
            <View
              class="w-11 h-11 rounded-xl items-center justify-center"
              style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
            >
              <Icon name="image" size={21} color="#ffffff" />
            </View>
            <Text class="text-[10px] font-medium" style={{ color: "rgba(255,255,255,0.75)" }}>
              Gallery
            </Text>
          </View>

          {/* Center: Iconic CamScanner Shutter Button */}
          <View
            role="button"
            testID="scanner-shutter-btn"
            accessibilityLabel="Capture scan"
            onPress={() => triggerShutter()}
            activeStyle={{ opacity: 0.85, transform: [{ scale: 0.94 }] }}
            style={{
              width: 74,
              height: 74,
              borderRadius: 37,
              borderWidth: 3.5,
              borderColor: "#18c499",
              alignItems: "center",
              justifyContent: "center",
              padding: 4,
            }}
          >
            <View
              style={{
                width: 60,
                height: 60,
                borderRadius: 30,
                backgroundColor: capturing() ? "#18c499" : "#ffffff",
              }}
            />
          </View>

          {/* Right: Batch Counter Done OR Import Files */}
          <If
            when={batchPages().length > 0}
            else={
              <View
                role="button"
                accessibilityLabel="Import files"
                onPress={() => {
                  closeScreen();
                  openImportFilesScreen();
                }}
                activeStyle={{ opacity: 0.7 }}
                class="items-center gap-1 w-16"
              >
                <View
                  class="w-11 h-11 rounded-xl items-center justify-center"
                  style={{ backgroundColor: "rgba(255,255,255,0.12)" }}
                >
                  <Icon name="folder" size={21} color="#ffffff" />
                </View>
                <Text class="text-[10px] font-medium" style={{ color: "rgba(255,255,255,0.75)" }}>
                  Files
                </Text>
              </View>
            }
          >
            {() => {
              const latest = () => batchPages()[batchPages().length - 1];
              return (
                <View
                  role="button"
                  testID="scanner-batch-done-btn"
                  onPress={() => finishBatch()}
                  activeStyle={{ opacity: 0.75 }}
                  class="items-center gap-1 w-16"
                >
                  <View class="relative">
                    <Image
                      src={latest()?.dataUrl || ""}
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 10,
                        objectFit: "cover",
                        borderWidth: 2,
                        borderColor: "#18c499",
                      }}
                    />
                    <View
                      class="px-1.5 py-0.5 rounded-full items-center justify-center"
                      style={{
                        position: "absolute",
                        top: -6,
                        right: -6,
                        backgroundColor: "#18c499",
                        minWidth: 20,
                      }}
                    >
                      <Text class="text-[10px] font-extrabold" style={{ color: "#ffffff" }}>
                        {batchPages().length}
                      </Text>
                    </View>
                  </View>
                  <Text class="text-[10px] font-bold" style={{ color: "#18c499" }}>
                    Done →
                  </Text>
                </View>
              );
            }}
          </If>
        </View>
      </View>
    </View>
  );
}
