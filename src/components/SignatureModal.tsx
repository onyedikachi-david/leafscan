import { Canvas, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { applySignatureToPage, closeModal, saveSignature, signatures } from "../store";
import type { PlacedSignature, StrokePath } from "../types";
import { AppButton, inputTextStyle, ModalOverlay } from "../ui/Primitives";

const INK_COLORS = [
  { label: "Ink Black", value: "#0f172a" },
  { label: "Navy Blue", value: "#1d4ed8" },
  { label: "Seal Red", value: "#b91c1c" },
];

const PLACEMENTS: { id: PlacedSignature["placement"]; label: string }[] = [
  { id: "bottom-right", label: "Bottom Right" },
  { id: "bottom-left", label: "Bottom Left" },
  { id: "bottom-center", label: "Bottom Center" },
  { id: "center", label: "Center" },
];

export function SignatureModal(props: { docId?: string; pageId?: string }) {
  const sigName = signal("My Signature");
  const inkColor = signal("#0f172a");
  const strokes = signal<StrokePath[]>([]);
  const activeStroke = signal<StrokePath | null>(null);
  const placement = signal<PlacedSignature["placement"]>("bottom-right");
  const padSize = signal({ width: 420, height: 180 });
  const selectedSavedId = signal<string | null>(signatures()[0]?.id ?? null);

  const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

  const handleSaveAndApply = async () => {
    const drawn = strokes();
    let chosenStrokes = drawn;
    let sigId = "drawn-sig";

    if (drawn.length > 0) {
      const saved = await saveSignature(sigName(), drawn);
      chosenStrokes = saved.strokes;
      sigId = saved.id;
    } else {
      const existing = signatures().find((s) => s.id === selectedSavedId()) ?? signatures()[0];
      if (!existing) return;
      chosenStrokes = existing.strokes;
      sigId = existing.id;
    }

    if (props.docId && props.pageId) {
      await applySignatureToPage(props.docId, props.pageId, {
        signatureId: sigId,
        strokes: chosenStrokes,
        placement: placement(),
        scale: 0.3,
      });
    } else {
      closeModal();
    }
  };

  return (
    <ModalOverlay
      title={props.docId ? "Sign Document" : "Create Handwritten Signature"}
      subtitle="Draw with your mouse or finger, or pick a saved signature"
      onClose={() => closeModal()}
      footer={
        <View class="flex-row items-center justify-between gap-2">
          <AppButton
            label="Clear Pad"
            size="sm"
            variant="ghost"
            onPress={() => strokes.set([])}
          />
          <View class="flex-row gap-2">
            <AppButton label="Cancel" size="sm" variant="secondary" onPress={() => closeModal()} />
            <AppButton
              testID="signature-apply-btn"
              label={props.docId ? "Stamp Signature" : "Save Signature"}
              size="sm"
              icon="check"
              onPress={handleSaveAndApply}
            />
          </View>
        </View>
      }
    >
      <View class="gap-4">
        {/* Saved Signatures Quick Pick */}
        <If when={signatures().length > 0 && Boolean(props.docId)}>
          {() => (
            <View class="gap-2">
              <Text class="text-xs font-semibold text-muted-foreground">Saved Signatures</Text>
              <View class="flex-row flex-wrap gap-2">
                <Each of={signatures()} key={(s) => s.id}>
                  {(sig) => (
                    <View
                      role="button"
                      onPress={() => {
                        selectedSavedId.set(sig().id);
                        strokes.set([]);
                      }}
                      class={`px-3 py-1.5 rounded-xl border ${
                        selectedSavedId() === sig().id && strokes().length === 0
                          ? "bg-accent border-primary"
                          : "bg-background border-border"
                      }`}
                    >
                      <Text class="text-xs font-semibold text-foreground">{sig().name}</Text>
                    </View>
                  )}
                </Each>
              </View>
            </View>
          )}
        </If>

        {/* Draw New Signature Pad */}
        <View class="gap-2">
          <View class="flex-row items-center justify-between">
            <Text class="text-xs font-semibold text-muted-foreground">Draw New Signature</Text>
            <View class="flex-row items-center gap-2">
              {INK_COLORS.map((c) => (
                <View
                  role="button"
                  accessibilityLabel={c.label}
                  onPress={() => inkColor.set(c.value)}
                  class="w-6 h-6 rounded-full items-center justify-center"
                  style={{
                    backgroundColor: c.value,
                    borderWidth: inkColor() === c.value ? 2 : 0,
                    borderColor: token("primary"),
                  }}
                />
              ))}
            </View>
          </View>

          <View
            class="w-full rounded-2xl border border-dashed border-primary/50 bg-background overflow-hidden"
            style={{ height: 170 }}
            onLayout={(e) => padSize.set({ width: e.bounds.size.width, height: e.bounds.size.height })}
          >
            <Canvas
              style={{ width: "100%", height: 170 }}
              onStartShouldSetResponder={() => true}
              onResponderGrant={(e) => {
                const { width, height } = padSize();
                const pt = { x: clamp01(e.locationX / Math.max(1, width)), y: clamp01(e.locationY / Math.max(1, height)) };
                activeStroke.set({ color: inkColor(), width: 3.2, points: [pt] });
              }}
              onResponderMove={(e) => {
                const cur = activeStroke();
                if (!cur) return;
                const { width, height } = padSize();
                const pt = { x: clamp01(e.locationX / Math.max(1, width)), y: clamp01(e.locationY / Math.max(1, height)) };
                activeStroke.set({ ...cur, points: [...cur.points, pt] });
              }}
              onResponderRelease={() => {
                const cur = activeStroke();
                if (cur && cur.points.length > 1) {
                  strokes.update((list) => [...list, cur]);
                }
                activeStroke.set(null);
              }}
              draw={(cx, { width, height }) => {
                // Baseline guide
                cx.strokeStyle = token("border");
                cx.lineWidth = 1;
                cx.beginPath();
                cx.moveTo(20, height - 34);
                cx.lineTo(width - 20, height - 34);
                cx.stroke();

                const all = [...strokes(), ...(activeStroke() ? [activeStroke()!] : [])];
                cx.lineCap = "round";
                cx.lineJoin = "round";
                for (const st of all) {
                  if (st.points.length < 2) continue;
                  cx.beginPath();
                  cx.strokeStyle = st.color;
                  cx.lineWidth = st.width;
                  cx.moveTo(st.points[0].x * width, st.points[0].y * height);
                  for (let i = 1; i < st.points.length; i++) {
                    cx.lineTo(st.points[i].x * width, st.points[i].y * height);
                  }
                  cx.stroke();
                }
              }}
            />
          </View>

          <Input
            value={sigName()}
            onChange={(e) => sigName.set(e.value)}
            placeholder="Signature name (e.g. Formal Signature)"
            class="h-9 px-3 rounded-xl bg-input text-sm text-foreground"
            style={inputTextStyle()}
          />
        </View>

        {/* Placement Presets */}
        <If when={Boolean(props.docId)}>
          {() => (
            <View class="gap-2">
              <Text class="text-xs font-semibold text-muted-foreground">Placement on Page</Text>
              <View class="flex-row flex-wrap gap-2">
                {PLACEMENTS.map((p) => (
                  <View
                    role="button"
                    onPress={() => placement.set(p.id)}
                    class={`px-3 py-1.5 rounded-xl border ${
                      placement() === p.id ? "bg-primary border-primary" : "bg-background border-border"
                    }`}
                  >
                    <Text
                      class={`text-xs font-semibold ${
                        placement() === p.id ? "text-primary-foreground" : "text-foreground"
                      }`}
                    >
                      {p.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}
        </If>
      </View>
    </ModalOverlay>
  );
}
