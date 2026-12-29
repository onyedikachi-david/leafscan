import { Canvas, Clipboard, Image, signal, Text, token, View } from "nsh";
import { Input, Switch } from "nsh/base";
import { createSampleScan, onOcrProgress, pickImages, runOnDeviceOcr, scanBarcodeFromImage } from "../engine/bridge";
import {
  activeModal,
  applyEraseBoxesToPage,
  applyWatermarkToDoc,
  closeModal,
  createFolder,
  createIdCardDocument,
  documents,
  docTotalBytes,
  exportDocAsPdf,
  exportDocConverted,
  extractPagesIntoNewDoc,
  formatBytes,
  importFilesFromDevice,
  importImagesFromDevice,
  launchTool,
  mergeDocuments,
  reorderDocumentPages,
  setDocumentLockPin,
  showToast,
  startCameraCapture,
  startScanFromSample,
  unlockDocument,
  updatePageOcrText,
} from "../store";
import type { CompressionTier, EraseBox, SampleKind, ScanPage } from "../types";
import { Icon } from "../ui/Icons";
import { AppButton, BadgePill, ModalOverlay } from "../ui/Primitives";
import { SignatureModal } from "./SignatureModal";

function CaptureSheetModal(props: { targetDocId?: string; addTimestamp?: boolean }) {
  const samples: { kind: SampleKind; title: string; desc: string }[] = [
    { kind: "invoice", title: "Consulting Invoice", desc: "Tilted invoice on desk for 4-pt dewarp" },
    { kind: "nda", title: "NDA Contract", desc: "Legal page ideal for B&W + Signing" },
    { kind: "whiteboard", title: "Sprint Whiteboard", desc: "Architecture diagram + glare cleanup" },
    { kind: "formula", title: "Math & Formulas", desc: "Ruled notebook page + OCR extract" },
    { kind: "notes", title: "Lecture Notes", desc: "Clean text page for PDF & Word export" },
  ];

  return (
    <ModalOverlay
      title={props.targetDocId ? "Add Page to Document" : "New Document Scan"}
      subtitle="Capture with camera, import from device, or test with realistic sample scans"
      onClose={() => closeModal()}
    >
      <View class="gap-4">
        <View class="flex-row gap-2.5">
          <View class="flex-1">
            <AppButton
              testID="capture-camera-btn"
              label="Live Camera"
              icon="camera"
              fullWidth
              onPress={() =>
                startCameraCapture({ targetDocId: props.targetDocId, addTimestamp: props.addTimestamp })
              }
            />
          </View>
          <View class="flex-1">
            <AppButton
              testID="capture-import-img-btn"
              label="Import Image"
              variant="secondary"
              icon="image"
              fullWidth
              onPress={() => {
                closeModal();
                importImagesFromDevice(props.targetDocId);
              }}
            />
          </View>
        </View>

        <View class="gap-2">
          <Text class="text-xs font-bold text-muted-foreground">
            INSTANT SAMPLE SCANS (TEST HOMOGRAPHY & FILTERS)
          </Text>
          <View class="gap-2">
            {samples.map((item) => (
              <View
                role="button"
                testID={`sample-scan-${item.kind}`}
                onPress={() =>
                  startScanFromSample(item.kind, {
                    targetDocId: props.targetDocId,
                    addTimestamp: props.addTimestamp,
                  })
                }
                class="flex-row items-center justify-between p-3 rounded-xl bg-background border border-border active:bg-muted"
              >
                <View class="flex-1 pr-2">
                  <Text class="text-sm font-semibold text-foreground">{item.title}</Text>
                  <Text class="text-xs text-muted-foreground">{item.desc}</Text>
                </View>
                <Icon name="chevron-right" size={16} color={token("primary")} />
              </View>
            ))}
          </View>
        </View>
      </View>
    </ModalOverlay>
  );
}

function CreateFolderModal() {
  const name = signal("");
  return (
    <ModalOverlay
      title="Create Folder"
      subtitle="Organize receipts, IDs, contracts, and study notes locally"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-end gap-2">
          <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
          <AppButton
            testID="confirm-create-folder"
            label="Create Folder"
            size="sm"
            icon="folder-plus"
            disabled={name().trim().length === 0}
            onPress={() => createFolder(name())}
          />
        </View>
      }
    >
      <Input
        value={name()}
        onChange={(e) => name.set(e.value)}
        placeholder="e.g. Tax Receipts 2026"
        class="h-11 px-3.5 rounded-xl bg-input text-sm text-foreground"
      />
    </ModalOverlay>
  );
}

function WatermarkModal(props: { docId: string }) {
  const doc = () => documents().find((d) => d.id === props.docId);
  const existing = doc()?.pages[0]?.watermark;
  const text = signal(existing?.text || "CONFIDENTIAL");
  const tiled = signal(existing?.tiled ?? true);
  const opacity = signal(existing?.opacity ?? 0.22);

  return (
    <ModalOverlay
      title="Add Watermark"
      subtitle={`Apply across all pages of "${doc()?.title ?? ""}"`}
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-between gap-2">
          <AppButton
            label="Remove"
            size="sm"
            variant="ghost"
            onPress={() => applyWatermarkToDoc(props.docId, { enabled: false, text: "", opacity: 0.2, tiled: true })}
          />
          <View class="flex-row gap-2">
            <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
            <AppButton
              testID="apply-watermark-btn"
              label="Apply Watermark"
              size="sm"
              icon="check"
              onPress={() =>
                applyWatermarkToDoc(props.docId, {
                  enabled: text().trim().length > 0,
                  text: text().trim(),
                  opacity: opacity(),
                  tiled: tiled(),
                })
              }
            />
          </View>
        </View>
      }
    >
      <View class="gap-4">
        <View class="gap-1.5">
          <Text class="text-xs font-semibold text-muted-foreground">Watermark Text</Text>
          <Input
            value={text()}
            onChange={(e) => text.set(e.value)}
            placeholder="e.g. FOR VERIFICATION ONLY"
            class="h-10 px-3.5 rounded-xl bg-input text-sm text-foreground"
          />
        </View>

        <View class="flex-row items-center justify-between">
          <Text class="text-sm font-medium text-foreground">Tile diagonally across page</Text>
          <Switch
            checked={tiled()}
            onChange={(e) => tiled.set(e.checked)}
            trackClass="w-11 h-6 rounded-full bg-muted checked:bg-primary p-0.5 justify-center"
            thumbClass="w-5 h-5 rounded-full bg-card checked:translate-x-5 transition-transform"
          />
        </View>

        <View class="gap-1.5">
          <Text class="text-xs font-semibold text-muted-foreground">Opacity</Text>
          <View class="flex-row gap-2">
            {[
              { label: "Subtle", val: 0.14 },
              { label: "Medium", val: 0.24 },
              { label: "Strong", val: 0.38 },
            ].map((o) => (
              <View
                role="button"
                onPress={() => opacity.set(o.val)}
                class={`flex-1 py-2 rounded-xl border items-center ${
                  Math.abs(opacity() - o.val) < 0.03 ? "bg-primary border-primary" : "bg-background border-border"
                }`}
              >
                <Text
                  class={`text-xs font-semibold ${
                    Math.abs(opacity() - o.val) < 0.03 ? "text-primary-foreground" : "text-foreground"
                  }`}
                >
                  {o.label}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>
    </ModalOverlay>
  );
}

function SmartEraseModal(props: { docId: string; pageId: string }) {
  const page = () => documents().find((d) => d.id === props.docId)?.pages.find((p) => p.id === props.pageId);
  const boxes = signal<EraseBox[]>(page()?.eraseBoxes ?? []);
  const dragStart = signal<{ x: number; y: number } | null>(null);
  const draftBox = signal<EraseBox | null>(null);
  const stage = signal({ width: 320, height: 400 });

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  return (
    <ModalOverlay
      title="Smart Erase & Redact"
      subtitle="Drag across marks, stray ink, or sensitive lines to cleanly white-out"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-between gap-2">
          <View class="flex-row gap-2">
            <AppButton
              label="Undo"
              size="sm"
              variant="ghost"
              disabled={boxes().length === 0}
              onPress={() => boxes.update((b) => b.slice(0, -1))}
            />
            <AppButton
              label="Reset"
              size="sm"
              variant="ghost"
              onPress={() => boxes.set([])}
            />
          </View>
          <AppButton
            label="Apply Erase"
            size="sm"
            icon="check"
            onPress={() => applyEraseBoxesToPage(props.docId, props.pageId, boxes())}
          />
        </View>
      }
    >
      <View class="items-center gap-2">
        <View
          class="relative rounded-xl overflow-hidden border border-border bg-muted"
          style={{ width: 290, height: 370 }}
          onLayout={(e) => stage.set({ width: e.bounds.size.width, height: e.bounds.size.height })}
        >
          <If when={Boolean(page()?.processedUrl)}>
            {() => <Image src={page()!.processedUrl} style={{ width: 290, height: 370, objectFit: "fill" }} />}
          </If>
          <Canvas
            style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              const { width, height } = stage();
              dragStart.set({ x: clamp01(e.locationX / width), y: clamp01(e.locationY / height) });
            }}
            onResponderMove={(e) => {
              const start = dragStart();
              if (!start) return;
              const { width, height } = stage();
              const cx = clamp01(e.locationX / width);
              const cy = clamp01(e.locationY / height);
              draftBox.set({
                x: Math.min(start.x, cx),
                y: Math.min(start.y, cy),
                w: Math.abs(cx - start.x),
                h: Math.abs(cy - start.y),
              });
            }}
            onResponderRelease={() => {
              const d = draftBox();
              if (d && d.w > 0.015 && d.h > 0.01) {
                boxes.update((list) => [...list, d]);
              }
              dragStart.set(null);
              draftBox.set(null);
            }}
            draw={(cx, { width, height }) => {
              const list = [...boxes(), ...(draftBox() ? [draftBox()!] : [])];
              for (const b of list) {
                cx.fillStyle = "rgba(255, 255, 255, 0.92)";
                cx.fillRect(b.x * width, b.y * height, b.w * width, b.h * height);
                cx.strokeStyle = "#0fa97c";
                cx.lineWidth = 1.5;
                cx.strokeRect(b.x * width, b.y * height, b.w * width, b.h * height);
              }
            }}
          />
        </View>
        <Text class="text-xs text-muted-foreground">{boxes().length} erase region(s) queued</Text>
      </View>
    </ModalOverlay>
  );
}

function OcrModal(props: { docId: string; pageId: string }) {
  const doc = () => documents().find((d) => d.id === props.docId);
  const page = () => doc()?.pages.find((p) => p.id === props.pageId);
  const text = signal(page()?.ocrText || "Tap 'Run On-Device OCR' to extract text from this scan locally.");
  const running = signal(false);
  const progressLabel = signal("");
  const progressPct = signal(0);
  const engineTag = signal("Zero-Bloat Hybrid OCR");

  const triggerRealOcr = async () => {
    const p = page();
    if (!p || running()) return;
    running.set(true);
    progressPct.set(10);
    progressLabel.set("Starting on-device OCR...");
    const off = onOcrProgress((info) => {
      progressLabel.set(info.status);
      progressPct.set(Math.round(Math.max(5, Math.min(100, info.progress * 100))));
    });
    try {
      const res = await runOnDeviceOcr(p.processedUrl, "eng");
      if (res.ok && res.text) {
        text.set(res.text);
        engineTag.set(`${res.engine} · ${res.confidence}% conf`);
        await updatePageOcrText(props.docId, props.pageId, res.text);
        showToast("On-device OCR complete");
      } else {
        engineTag.set("Cached / Manual OCR");
        showToast(res.error || "Using existing page text (offline)", "info");
      }
    } finally {
      off();
      running.set(false);
    }
  };

  return (
    <ModalOverlay
      title="Extract Text (On-Device OCR)"
      subtitle={`Runs locally with 0 KB initial app bloat · "${doc()?.title ?? ""}"`}
      onClose={() => closeModal()}
      footer={
        <View class="flex-row flex-wrap justify-between gap-2">
          <View class="flex-row flex-wrap gap-2">
            <AppButton
              testID="run-ocr-btn"
              label={running() ? "Recognizing..." : "Run On-Device OCR"}
              size="sm"
              icon="sparkles"
              disabled={running()}
              onPress={triggerRealOcr}
            />
            <AppButton
              label="Copy"
              size="sm"
              variant="secondary"
              onPress={async () => {
                try {
                  await Clipboard.writeText(text());
                  showToast("Copied text to clipboard");
                } catch {
                  showToast("Ready to copy", "info");
                }
              }}
            />
            <AppButton
              label=".txt"
              size="sm"
              variant="outline"
              onPress={() => doc() && exportDocConverted(doc()!.id, "txt")}
            />
            <AppButton
              label=".doc"
              size="sm"
              variant="outline"
              onPress={() => doc() && exportDocConverted(doc()!.id, "word")}
            />
          </View>
          <AppButton
            label="Save"
            size="sm"
            icon="check"
            onPress={async () => {
              await updatePageOcrText(props.docId, props.pageId, text());
              closeModal();
            }}
          />
        </View>
      }
    >
      <View class="gap-3">
        <View class="flex-row items-center justify-between flex-wrap gap-2">
          <BadgePill label={engineTag()} tone="emerald" />
          <Text class="text-xs text-muted-foreground">{text().split(/\s+/).filter(Boolean).length} words</Text>
        </View>

        <If when={running()}>
          {() => (
            <View class="p-3 rounded-2xl bg-glass-subtle border border-glass-border gap-2">
              <View class="flex-row items-center justify-between">
                <Text class="text-xs font-semibold text-foreground">{progressLabel()}</Text>
                <Text class="text-xs font-bold text-primary">{progressPct()}%</Text>
              </View>
              <View class="w-full h-2 rounded-full bg-muted overflow-hidden">
                <View
                  class="h-full rounded-full bg-primary"
                  style={{ width: `${progressPct()}%` }}
                />
              </View>
            </View>
          )}
        </If>

        <Input
          multiline
          value={text()}
          onChange={(e) => text.set(e.value)}
          class="p-3.5 rounded-2xl bg-input border border-glass-border text-sm text-foreground"
          style={{ minHeight: 210 }}
        />
      </View>
    </ModalOverlay>
  );
}

function MergePdfModal() {
  const selected = signal<string[]>(documents().slice(0, 2).map((d) => d.id));
  const mergedTitle = signal("Combined PDF Document");

  const toggle = (id: string) => {
    selected.update((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  return (
    <ModalOverlay
      title="Merge Files into PDF"
      subtitle="Select 2 or more documents to combine into a single multi-page PDF"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-end gap-2">
          <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
          <AppButton
            testID="confirm-merge-btn"
            label={`Merge (${selected().length})`}
            size="sm"
            icon="merge"
            disabled={selected().length < 2}
            onPress={() => mergeDocuments(selected(), mergedTitle())}
          />
        </View>
      }
    >
      <View class="gap-3">
        <Input
          value={mergedTitle()}
          onChange={(e) => mergedTitle.set(e.value)}
          placeholder="Merged document name"
          class="h-10 px-3.5 rounded-xl bg-input text-sm text-foreground"
        />
        <View class="gap-2">
          <Each of={documents()} key={(d) => d.id}>
            {(doc) => (
              <View
                role="button"
                onPress={() => toggle(doc().id)}
                class={`flex-row items-center justify-between p-3 rounded-xl border ${
                  selected().includes(doc().id) ? "bg-accent border-primary" : "bg-background border-border"
                }`}
              >
                <View class="flex-1">
                  <Text class="text-sm font-semibold text-foreground">{doc().title}</Text>
                  <Text class="text-xs text-muted-foreground">{doc().pages.length} page(s)</Text>
                </View>
                <View
                  class={`w-6 h-6 rounded-full items-center justify-center ${
                    selected().includes(doc().id) ? "bg-primary" : "bg-muted"
                  }`}
                >
                  <If when={selected().includes(doc().id)}>
                    {() => (
                      <Text class="text-xs font-bold text-primary-foreground">
                        {selected().indexOf(doc().id) + 1}
                      </Text>
                    )}
                  </If>
                </View>
              </View>
            )}
          </Each>
        </View>
      </View>
    </ModalOverlay>
  );
}

function ExtractReorderModal(props: { docId: string; initialMode: "extract" | "reorder" }) {
  const doc = () => documents().find((d) => d.id === props.docId);
  const mode = signal<"extract" | "reorder">(props.initialMode);
  const order = signal<ScanPage[]>([...(doc()?.pages ?? [])]);
  const picked = signal<number[]>([0]);
  const extractTitle = signal(`${doc()?.title ?? "Document"} — Extracted`);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    const arr = [...order()];
    if (target < 0 || target >= arr.length) return;
    const tmp = arr[idx];
    arr[idx] = arr[target];
    arr[target] = tmp;
    order.set(arr);
  };

  const togglePick = (idx: number) => {
    picked.update((l) => (l.includes(idx) ? l.filter((x) => x !== idx) : [...l, idx].sort((a, b) => a - b)));
  };

  return (
    <ModalOverlay
      title={mode() === "extract" ? "Extract PDF Pages" : "Reorder Pages"}
      subtitle={doc()?.title}
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-between gap-2">
          <View class="flex-row gap-1.5">
            <AppButton
              label="Reorder"
              size="sm"
              variant={mode() === "reorder" ? "primary" : "secondary"}
              onPress={() => mode.set("reorder")}
            />
            <AppButton
              label="Extract"
              size="sm"
              variant={mode() === "extract" ? "primary" : "secondary"}
              onPress={() => mode.set("extract")}
            />
          </View>
          <If
            when={mode() === "reorder"}
            else={
              <AppButton
                label={`Extract (${picked().length})`}
                size="sm"
                icon="extract"
                disabled={picked().length === 0}
                onPress={() => extractPagesIntoNewDoc(props.docId, picked(), extractTitle())}
              />
            }
          >
            {() => (
              <AppButton
                label="Save Order"
                size="sm"
                icon="check"
                onPress={async () => {
                  await reorderDocumentPages(props.docId, order());
                  closeModal();
                }}
              />
            )}
          </If>
        </View>
      }
    >
      <View class="gap-3">
        <If when={mode() === "extract"}>
          {() => (
            <Input
              value={extractTitle()}
              onChange={(e) => extractTitle.set(e.value)}
              placeholder="New document title"
              class="h-10 px-3 rounded-xl bg-input text-sm text-foreground"
            />
          )}
        </If>
        <View class="gap-2">
          <Each of={order()} key={(p) => p.id}>
            {(page, idx) => (
              <View
                role="button"
                onPress={() => {
                  if (mode() === "extract") togglePick(idx());
                }}
                class={`flex-row items-center justify-between p-2.5 rounded-xl border ${
                  mode() === "extract" && picked().includes(idx())
                    ? "bg-accent border-primary"
                    : "bg-background border-border"
                }`}
              >
                <View class="flex-row items-center gap-3">
                  <Image
                    src={page().processedUrl}
                    style={{ width: 42, height: 54, borderRadius: 6, objectFit: "cover" }}
                  />
                  <View>
                    <Text class="text-sm font-semibold text-foreground">Page {idx() + 1}</Text>
                    <Text class="text-xs text-muted-foreground">{formatBytes(page().byteSize)}</Text>
                  </View>
                </View>

                <If when={mode() === "reorder"}>
                  {() => (
                    <View class="flex-row gap-1.5">
                      <AppButton label="Up" size="sm" variant="secondary" onPress={() => move(idx(), -1)} />
                      <AppButton label="Down" size="sm" variant="secondary" onPress={() => move(idx(), 1)} />
                    </View>
                  )}
                </If>
              </View>
            )}
          </Each>
        </View>
      </View>
    </ModalOverlay>
  );
}

function CompressPdfModal(props: { docId: string }) {
  const doc = () => documents().find((d) => d.id === props.docId);
  const tier = signal<CompressionTier>("balanced");
  const baseBytes = () => (doc() ? docTotalBytes(doc()!) : 0);

  const estimate = (t: CompressionTier) => {
    const b = baseBytes();
    if (t === "high") return Math.round(b * 1.05);
    if (t === "small") return Math.round(b * 0.36);
    return Math.round(b * 0.68);
  };

  return (
    <ModalOverlay
      title="Compress PDF"
      subtitle={`Optimize "${doc()?.title ?? ""}" before exporting`}
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-end gap-2">
          <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
          <AppButton
            label="Export Compressed PDF"
            size="sm"
            icon="download"
            onPress={async () => {
              await exportDocAsPdf(props.docId, tier());
              closeModal();
            }}
          />
        </View>
      }
    >
      <View class="gap-2.5">
        {(
          [
            { id: "high", label: "High Quality (92%)", desc: "Best for print & archiving" },
            { id: "balanced", label: "Balanced (74%)", desc: "Crisp text with ~32% smaller size" },
            { id: "small", label: "Small Email Size (44%)", desc: "Maximum savings (~64% smaller)" },
          ] as { id: CompressionTier; label: string; desc: string }[]
        ).map((opt) => (
          <View
            role="button"
            onPress={() => tier.set(opt.id)}
            class={`flex-row items-center justify-between p-3.5 rounded-xl border ${
              tier() === opt.id ? "bg-accent border-primary" : "bg-background border-border"
            }`}
          >
            <View class="flex-1">
              <Text class="text-sm font-semibold text-foreground">{opt.label}</Text>
              <Text class="text-xs text-muted-foreground">{opt.desc}</Text>
            </View>
            <BadgePill label={`~${formatBytes(estimate(opt.id))}`} tone="emerald" />
          </View>
        ))}
      </View>
    </ModalOverlay>
  );
}

function LockPinModal(props: { docId: string; unlockMode?: boolean }) {
  const doc = () => documents().find((d) => d.id === props.docId);
  const pin = signal("");
  const err = signal("");

  const submit = () => {
    if (props.unlockMode) {
      const ok = unlockDocument(props.docId, pin());
      if (!ok) err.set("Incorrect PIN. Please try again.");
      return;
    }
    if (pin().length < 4) {
      err.set("Enter at least 4 digits.");
      return;
    }
    setDocumentLockPin(props.docId, pin());
  };

  return (
    <ModalOverlay
      title={props.unlockMode ? "Unlock Protected Document" : "Protect Document with PIN"}
      subtitle={doc()?.title}
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-between gap-2">
          <If when={!props.unlockMode && Boolean(doc()?.lockedPin)}>
            {() => (
              <AppButton
                label="Remove Lock"
                size="sm"
                variant="ghost"
                onPress={() => setDocumentLockPin(props.docId, undefined)}
              />
            )}
          </If>
          <View class="flex-row gap-2">
            <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
            <AppButton
              label={props.unlockMode ? "Unlock" : "Set PIN"}
              size="sm"
              icon="lock"
              onPress={submit}
            />
          </View>
        </View>
      }
    >
      <View class="gap-2.5">
        <Input
          masked
          value={pin()}
          onChange={(e) => {
            err.set("");
            pin.set(e.value);
          }}
          onSubmit={submit}
          placeholder="Enter 4-digit PIN (e.g. 1234)"
          class="h-11 px-3.5 rounded-xl bg-input text-sm text-foreground"
        />
        <If when={err().length > 0}>
          {() => <Text class="text-xs font-medium text-destructive">{err()}</Text>}
        </If>
      </View>
    </ModalOverlay>
  );
}

function IdCardModal() {
  const title = signal("National ID Card (A4)");
  const frontUrl = signal<string>("");
  const backUrl = signal<string>("");

  const loadSample = async (side: "front" | "back") => {
    const s = await createSampleScan(side === "front" ? "id-front" : "id-back");
    if (side === "front") frontUrl.set(s.dataUrl);
    else backUrl.set(s.dataUrl);
  };

  const uploadSide = async (side: "front" | "back") => {
    const picked = await pickImages(false);
    if (picked[0]) {
      if (side === "front") frontUrl.set(picked[0].dataUrl);
      else backUrl.set(picked[0].dataUrl);
    }
  };

  return (
    <ModalOverlay
      title="ID Card 2-in-1 Scanner"
      subtitle="Scan or import Front and Back to compose one print-ready A4 sheet"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-end gap-2">
          <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
          <AppButton
            testID="compose-id-btn"
            label="Create A4 Sheet"
            size="sm"
            icon="check"
            disabled={!frontUrl() || !backUrl()}
            onPress={() => createIdCardDocument(frontUrl(), backUrl(), title())}
          />
        </View>
      }
    >
      <View class="gap-3.5">
        <Input
          value={title()}
          onChange={(e) => title.set(e.value)}
          placeholder="Document title"
          class="h-10 px-3.5 rounded-xl bg-input text-sm text-foreground"
        />

        <View class="flex-row gap-3">
          <View class="flex-1 p-3 rounded-xl bg-background border border-border items-center gap-2">
            <Text class="text-xs font-bold text-foreground">FRONT SIDE</Text>
            <If
              when={Boolean(frontUrl())}
              else={
                <View class="w-full h-24 rounded-lg bg-muted items-center justify-center">
                  <Icon name="id-card" size={26} color={token("muted-foreground")} />
                </View>
              }
            >
              {() => <Image src={frontUrl()} style={{ width: "100%", height: 96, borderRadius: 8, objectFit: "cover" }} />}
            </If>
            <View class="flex-row gap-1.5">
              <AppButton label="Upload" size="sm" variant="secondary" onPress={() => uploadSide("front")} />
              <AppButton label="Sample" size="sm" variant="outline" onPress={() => loadSample("front")} />
            </View>
          </View>

          <View class="flex-1 p-3 rounded-xl bg-background border border-border items-center gap-2">
            <Text class="text-xs font-bold text-foreground">BACK SIDE</Text>
            <If
              when={Boolean(backUrl())}
              else={
                <View class="w-full h-24 rounded-lg bg-muted items-center justify-center">
                  <Icon name="id-card" size={26} color={token("muted-foreground")} />
                </View>
              }
            >
              {() => <Image src={backUrl()} style={{ width: "100%", height: 96, borderRadius: 8, objectFit: "cover" }} />}
            </If>
            <View class="flex-row gap-1.5">
              <AppButton label="Upload" size="sm" variant="secondary" onPress={() => uploadSide("back")} />
              <AppButton label="Sample" size="sm" variant="outline" onPress={() => loadSample("back")} />
            </View>
          </View>
        </View>
      </View>
    </ModalOverlay>
  );
}

function QrScanModal() {
  const result = signal<string | null>(null);
  const format = signal("qr_code");

  const runScan = async (useUpload: boolean) => {
    let dataUrl: string | undefined;
    if (useUpload) {
      const picked = await pickImages(false);
      if (!picked[0]) return;
      dataUrl = picked[0].dataUrl;
    }
    const res = await scanBarcodeFromImage(dataUrl);
    format.set(res.format);
    result.set(res.value);
  };

  return (
    <ModalOverlay
      title="QR & Barcode Scanner"
      subtitle="Decode QR codes and document barcodes offline"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row justify-end gap-2">
          <AppButton label="Upload QR Image" size="sm" variant="secondary" onPress={() => runScan(true)} />
          <AppButton label="Test Sample QR" size="sm" icon="qr" onPress={() => runScan(false)} />
        </View>
      }
    >
      <View class="items-center gap-3 py-4">
        <View class="w-20 h-20 rounded-2xl bg-pill-emerald items-center justify-center">
          <Icon name="qr" size={40} color={token("pill-emerald-fg")} />
        </View>
        <If
          when={Boolean(result())}
          else={
            <Text class="text-xs text-muted-foreground text-center">
              Upload a photo containing a QR code or tap Test Sample QR to inspect decoding.
            </Text>
          }
        >
          {() => (
            <View class="w-full p-3.5 rounded-xl bg-background border border-primary/40 gap-1.5">
              <BadgePill label={format().toUpperCase()} tone="emerald" />
              <Text class="text-sm font-semibold text-foreground">{result()}</Text>
              <AppButton
                label="Copy Result"
                size="sm"
                variant="secondary"
                onPress={async () => {
                  try {
                    await Clipboard.writeText(result() || "");
                  } catch {}
                  showToast("Copied QR payload");
                }}
              />
            </View>
          )}
        </If>
      </View>
    </ModalOverlay>
  );
}

function WhatsNewModal() {
  return (
    <ModalOverlay
      title="Leafscan v1.0 — Open Source"
      subtitle="Built with Native Shell (nsh) · Apache-2.0 License"
      onClose={() => closeModal()}
      footer={<AppButton label="Start Scanning" fullWidth onPress={() => closeModal()} />}
    >
      <View class="gap-3">
        {[
          ["4-Point Homography Dewarp", "Real projective warp & automatic corner detection straightens angled paper photos."],
          ["Adaptive Scan Filters", "Magic Color, B&W Document, Grayscale, Lighten, and Whiteboard glare removal."],
          ["Pure PDF 1.4 Engine", "Generate multi-page A4/Letter PDFs, merge documents, reorder/extract pages, and compress."],
          ["Handwritten Signatures & Privacy", "Draw reusable ink signatures, add custom watermarks, Smart Erase, and PIN-lock local docs."],
          ["Zero Ads · Zero Watermarks", "Your scans never leave your device unless you export them."],
        ].map(([heading, desc]) => (
          <View class="p-3 rounded-xl bg-background border border-border gap-0.5">
            <Text class="text-sm font-bold text-foreground">{heading}</Text>
            <Text class="text-xs text-muted-foreground">{desc}</Text>
          </View>
        ))}
      </View>
    </ModalOverlay>
  );
}

export function ActiveModalHost() {
  const modal = () => activeModal();
  const isType = <T extends NonNullable<ReturnType<typeof activeModal>>["type"]>(
    t: T,
  ): Extract<NonNullable<ReturnType<typeof activeModal>>, { type: T }> | null => {
    const m = modal();
    return m && m.type === t ? (m as Extract<NonNullable<ReturnType<typeof activeModal>>, { type: T }>) : null;
  };

  return (
    <View style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, pointerEvents: modal() ? "auto" : "none", zIndex: 50 }}>
      <If when={Boolean(isType("capture-sheet"))}>
        {() => {
          const m = isType("capture-sheet")!;
          return <CaptureSheetModal targetDocId={m.targetDocId} addTimestamp={m.addTimestamp} />;
        }}
      </If>
      <If when={Boolean(isType("create-folder"))}>{() => <CreateFolderModal />}</If>
      <If when={Boolean(isType("signature"))}>
        {() => {
          const m = isType("signature")!;
          return <SignatureModal docId={m.docId} pageId={m.pageId} />;
        }}
      </If>
      <If when={Boolean(isType("watermark"))}>
        {() => {
          const m = isType("watermark")!;
          return <WatermarkModal docId={m.docId} />;
        }}
      </If>
      <If when={Boolean(isType("smart-erase"))}>
        {() => {
          const m = isType("smart-erase")!;
          return <SmartEraseModal docId={m.docId} pageId={m.pageId} />;
        }}
      </If>
      <If when={Boolean(isType("ocr"))}>
        {() => {
          const m = isType("ocr")!;
          return <OcrModal docId={m.docId} pageId={m.pageId} />;
        }}
      </If>
      <If when={Boolean(isType("merge"))}>{() => <MergePdfModal />}</If>
      <If when={Boolean(isType("extract-reorder"))}>
        {() => {
          const m = isType("extract-reorder")!;
          return <ExtractReorderModal docId={m.docId} initialMode={m.initialMode} />;
        }}
      </If>
      <If when={Boolean(isType("compress"))}>
        {() => {
          const m = isType("compress")!;
          return <CompressPdfModal docId={m.docId} />;
        }}
      </If>
      <If when={Boolean(isType("lock"))}>
        {() => {
          const m = isType("lock")!;
          return <LockPinModal docId={m.docId} />;
        }}
      </If>
      <If when={Boolean(isType("unlock"))}>
        {() => {
          const m = isType("unlock")!;
          return <LockPinModal docId={m.docId} unlockMode />;
        }}
      </If>
      <If when={Boolean(isType("id-card"))}>{() => <IdCardModal />}</If>
      <If when={Boolean(isType("qr-scan"))}>{() => <QrScanModal />}</If>
      <If when={Boolean(isType("whats-new"))}>{() => <WhatsNewModal />}</If>
      <If when={Boolean(isType("pick-doc"))}>
        {() => {
          const m = isType("pick-doc")!;
          return (
            <ModalOverlay title={m.title} subtitle={m.subtitle} onClose={() => closeModal()}>
              <View class="gap-2">
                <Each of={documents()} key={(d) => d.id}>
                  {(doc) => (
                    <View
                      role="button"
                      onPress={() => {
                        const tool = m.tool;
                        const targetId = doc().id;
                        closeModal();
                        launchTool(tool, targetId);
                      }}
                      class="flex-row items-center justify-between p-3.5 rounded-2xl bg-glass-subtle border border-glass-border active:opacity-80"
                    >
                      <View class="flex-1">
                        <Text class="text-sm font-bold text-foreground">{doc().title}</Text>
                        <Text class="text-xs text-muted-foreground">
                          {doc().pages.length} page(s) · {formatBytes(docTotalBytes(doc()))}
                        </Text>
                      </View>
                      <Icon name="chevron-right" size={16} color={token("primary")} />
                    </View>
                  )}
                </Each>
              </View>
            </ModalOverlay>
          );
        }}
      </If>
    </View>
  );
}
