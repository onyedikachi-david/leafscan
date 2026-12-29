import { Canvas, Image, Scroll, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { FULL_CROP } from "../engine/bridge";
import {
  autoDetectInScanEditor,
  closeScanEditor,
  commitScanEditor,
  formatBytes,
  scanEditor,
  updateScanEditorPreview,
} from "../store";
import type { CropQuad, FilterPreset } from "../types";
import { Icon } from "../ui/Icons";
import { AppButton, inputTextStyle } from "../ui/Primitives";

const FILTERS: { id: FilterPreset; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "magic", label: "Magic Color" },
  { id: "bw", label: "B&W Doc" },
  { id: "grayscale", label: "Grayscale" },
  { id: "lighten", label: "Lighten" },
  { id: "whiteboard", label: "Whiteboard" },
];

type CornerKey = keyof CropQuad;

export function ScanEditorModal() {
  const session = () => scanEditor();
  const mode = signal<"crop" | "enhance">("enhance");
  const activeCorner = signal<CornerKey | null>(null);
  const stageSize = signal({ width: 320, height: 420 });

  const pickNearestCorner = (nx: number, ny: number, crop: CropQuad): CornerKey => {
    const keys: CornerKey[] = ["tl", "tr", "br", "bl"];
    let best: CornerKey = "tl";
    let bestDist = Infinity;
    for (const k of keys) {
      const dx = crop[k].x - nx;
      const dy = crop[k].y - ny;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        best = k;
      }
    }
    return best;
  };

  const clamp01 = (v: number) => Math.max(0.01, Math.min(0.99, v));

  const moveCorner = (locX: number, locY: number, commit: boolean) => {
    const s = session();
    const corner = activeCorner();
    if (!s || !corner) return;
    const { width, height } = stageSize();
    const nx = clamp01(locX / Math.max(1, width));
    const ny = clamp01(locY / Math.max(1, height));
    const nextCrop: CropQuad = { ...s.crop, [corner]: { x: nx, y: ny } };
    if (commit) {
      updateScanEditorPreview({ crop: nextCrop });
    } else {
      // Live smooth drag update without blocking pixel homography on every move
      updateScanEditorPreview({ crop: nextCrop });
    }
  };

  return (
    <If when={Boolean(session())}>
      {() => (
        <View
          testID="scan-editor-modal"
          class="absolute inset-0 bg-surface-dark pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          style={{ zIndex: 45 }}
        >
          {/* Top Bar */}
          <View class="flex-row items-center justify-between px-4 py-3 border-b border-border/30 gap-3">
            <View
              role="button"
              onPress={() => closeScanEditor()}
              class="px-3 py-1.5 rounded-xl bg-card/15 active:opacity-75"
            >
              <Text class="text-xs font-semibold text-surface-dark-fg">Cancel</Text>
            </View>

            <View class="flex-1">
              <Input
                value={session()?.title ?? ""}
                onChange={(e) => updateScanEditorPreview({ title: e.value })}
                placeholder="Document title"
                class="h-9 px-3 rounded-xl bg-card text-sm font-semibold text-foreground"
                style={inputTextStyle()}
              />
            </View>

            <AppButton
              testID="scan-editor-save"
              label="Save"
              size="sm"
              icon="check"
              onPress={() => commitScanEditor()}
            />
          </View>

          {/* Mode Switcher: Crop Quad vs Enhance Filters */}
          <View class="flex-row items-center justify-center gap-2 px-4 py-2.5">
            <View
              role="button"
              testID="editor-mode-crop"
              onPress={() => mode.set("crop")}
              class={`flex-row items-center gap-1.5 px-4 py-1.5 rounded-full ${
                mode() === "crop" ? "bg-primary" : "bg-card/15"
              }`}
            >
              <Icon
                name="crop"
                size={15}
                color={mode() === "crop" ? token("primary-foreground") : token("surface-dark-fg")}
              />
              <Text
                class={`text-xs font-semibold ${
                  mode() === "crop" ? "text-primary-foreground" : "text-surface-dark-fg"
                }`}
              >
                4-Point Crop
              </Text>
            </View>

            <View
              role="button"
              testID="editor-mode-enhance"
              onPress={() => mode.set("enhance")}
              class={`flex-row items-center gap-1.5 px-4 py-1.5 rounded-full ${
                mode() === "enhance" ? "bg-primary" : "bg-card/15"
              }`}
            >
              <Icon
                name="sparkles"
                size={15}
                color={mode() === "enhance" ? token("primary-foreground") : token("surface-dark-fg")}
              />
              <Text
                class={`text-xs font-semibold ${
                  mode() === "enhance" ? "text-primary-foreground" : "text-surface-dark-fg"
                }`}
              >
                Enhance & Filter
              </Text>
            </View>
          </View>

          {/* Center Preview Stage */}
          <View class="flex-1 items-center justify-center px-4 py-2">
            <If
              when={mode() === "crop"}
              else={
                <View class="w-full flex-1 items-center justify-center" style={{ maxWidth: 460 }}>
                  <Image
                    src={session()?.processedUrl ?? ""}
                    style={{
                      width: "100%",
                      height: "100%",
                      maxHeight: 440,
                      objectFit: "contain",
                      borderRadius: 12,
                    }}
                  />
                  <Text class="text-[11px] text-surface-dark-fg/75 mt-2">
                    Dewarped {session()?.width}×{session()?.height}px ·{" "}
                    {formatBytes(session()?.byteSize ?? 0)}
                  </Text>
                </View>
              }
            >
              {() => (
                <View class="items-center gap-2">
                  <View
                    class="relative rounded-xl overflow-hidden bg-surface-dark"
                    style={{ width: 310, height: 410 }}
                    onLayout={(e) => stageSize.set({ width: e.bounds.size.width, height: e.bounds.size.height })}
                  >
                    <Image
                      src={session()?.originalUrl ?? ""}
                      style={{ width: 310, height: 410, objectFit: "fill" }}
                    />
                    <Canvas
                      style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0 }}
                      onStartShouldSetResponder={() => true}
                      onResponderGrant={(e) => {
                        const s = session();
                        if (!s) return;
                        const { width, height } = stageSize();
                        const k = pickNearestCorner(e.locationX / Math.max(1, width), e.locationY / Math.max(1, height), s.crop);
                        activeCorner.set(k);
                        moveCorner(e.locationX, e.locationY, false);
                      }}
                      onResponderMove={(e) => moveCorner(e.locationX, e.locationY, false)}
                      onResponderRelease={(e) => {
                        moveCorner(e.locationX, e.locationY, true);
                        activeCorner.set(null);
                      }}
                      draw={(cx, { width, height }) => {
                        const s = session();
                        if (!s) return;
                        const c = s.crop;
                        const pts = [
                          [c.tl.x * width, c.tl.y * height],
                          [c.tr.x * width, c.tr.y * height],
                          [c.br.x * width, c.br.y * height],
                          [c.bl.x * width, c.bl.y * height],
                        ];

                        // Dim exterior gently
                        cx.fillStyle = "rgba(9, 13, 12, 0.38)";
                        cx.fillRect(0, 0, width, height);

                        // Highlight selected document quad
                        cx.beginPath();
                        cx.moveTo(pts[0][0], pts[0][1]);
                        cx.lineTo(pts[1][0], pts[1][1]);
                        cx.lineTo(pts[2][0], pts[2][1]);
                        cx.lineTo(pts[3][0], pts[3][1]);
                        cx.closePath();
                        cx.fillStyle = "rgba(22, 193, 143, 0.14)";
                        cx.fill();
                        cx.strokeStyle = "#16c18f";
                        cx.lineWidth = 2.5;
                        cx.stroke();

                        // Draggable corner handles
                        for (const [x, y] of pts) {
                          cx.beginPath();
                          cx.arc(x, y, 11, 0, Math.PI * 2);
                          cx.fillStyle = "#16c18f";
                          cx.fill();
                          cx.lineWidth = 3;
                          cx.strokeStyle = "#ffffff";
                          cx.stroke();
                        }
                      }}
                    />
                  </View>
                  <Text class="text-[11px] text-surface-dark-fg/75">
                    Drag any emerald corner handle to adjust perspective dewarp
                  </Text>
                </View>
              )}
            </If>
          </View>

          {/* Bottom Controls Panel */}
          <View class="bg-card border-t border-border px-4 py-3.5 gap-3">
            <If
              when={mode() === "crop"}
              else={
                <View class="gap-3">
                  {/* Filter Strip */}
                  <Scroll horizontal scrollbar={false}>
                    <View class="flex-row gap-2">
                      <Each of={FILTERS} key={(f) => f.id}>
                        {(f) => (
                          <View
                            role="button"
                            testID={`filter-${f().id}`}
                            onPress={() => updateScanEditorPreview({ filter: f().id })}
                            class={`px-3.5 py-2 rounded-xl border ${
                              session()?.filter === f().id
                                ? "bg-primary border-primary"
                                : "bg-background border-border"
                            }`}
                          >
                            <Text
                              class={`text-xs font-semibold ${
                                session()?.filter === f().id
                                  ? "text-primary-foreground"
                                  : "text-foreground"
                              }`}
                            >
                              {f().label}
                            </Text>
                          </View>
                        )}
                      </Each>
                    </View>
                  </Scroll>

                  {/* Brightness / Contrast / Rotate / Timestamp Controls */}
                  <View class="flex-row items-center justify-between gap-2 flex-wrap">
                    <View class="flex-row items-center gap-1.5">
                      <Text class="text-xs font-medium text-muted-foreground">Brightness</Text>
                      <AppButton
                        label="-"
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                          updateScanEditorPreview({
                            brightness: Math.max(-40, (session()?.brightness ?? 0) - 10),
                          })
                        }
                      />
                      <Text class="text-xs font-bold text-foreground w-8 text-center">
                        {session()?.brightness ?? 0}
                      </Text>
                      <AppButton
                        label="+"
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                          updateScanEditorPreview({
                            brightness: Math.min(40, (session()?.brightness ?? 0) + 10),
                          })
                        }
                      />
                    </View>

                    <View class="flex-row items-center gap-1.5">
                      <Text class="text-xs font-medium text-muted-foreground">Contrast</Text>
                      <AppButton
                        label="-"
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                          updateScanEditorPreview({
                            contrast: Math.max(-40, (session()?.contrast ?? 0) - 10),
                          })
                        }
                      />
                      <Text class="text-xs font-bold text-foreground w-8 text-center">
                        {session()?.contrast ?? 0}
                      </Text>
                      <AppButton
                        label="+"
                        size="sm"
                        variant="secondary"
                        onPress={() =>
                          updateScanEditorPreview({
                            contrast: Math.min(40, (session()?.contrast ?? 0) + 10),
                          })
                        }
                      />
                    </View>

                    <View class="flex-row items-center gap-2">
                      <AppButton
                        label="Rotate 90°"
                        size="sm"
                        variant="outline"
                        icon="rotate"
                        onPress={() =>
                          updateScanEditorPreview({
                            rotation: (((session()?.rotation ?? 0) + 90) % 360) as 0 | 90 | 180 | 270,
                          })
                        }
                      />
                      <AppButton
                        label={session()?.timestampOverlay ? "Remove Stamp" : "Timestamp"}
                        size="sm"
                        variant="secondary"
                        icon="clock"
                        onPress={() =>
                          updateScanEditorPreview({
                            timestampOverlay: session()?.timestampOverlay
                              ? undefined
                              : new Date().toISOString().slice(0, 16).replace("T", " "),
                          })
                        }
                      />
                    </View>
                  </View>
                </View>
              }
            >
              {() => (
                <View class="flex-row items-center justify-between gap-2 flex-wrap">
                  <View class="flex-row gap-2">
                    <AppButton
                      label="Auto Detect"
                      size="sm"
                      icon="sparkles"
                      onPress={() => autoDetectInScanEditor()}
                    />
                    <AppButton
                      label="Full Frame"
                      size="sm"
                      variant="secondary"
                      onPress={() => updateScanEditorPreview({ crop: FULL_CROP })}
                    />
                    <AppButton
                      label="Rotate"
                      size="sm"
                      variant="outline"
                      icon="rotate"
                      onPress={() =>
                        updateScanEditorPreview({
                          rotation: (((session()?.rotation ?? 0) + 90) % 360) as 0 | 90 | 180 | 270,
                        })
                      }
                    />
                  </View>
                  <AppButton
                    label="Next: Enhance →"
                    size="sm"
                    onPress={() => mode.set("enhance")}
                  />
                </View>
              )}
            </If>
          </View>
        </View>
      )}
    </If>
  );
}
