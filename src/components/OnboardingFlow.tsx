import { Canvas, signal, Text, token, View } from "nsh";
import {
  completeOnboarding,
  settings,
  updateSettings,
} from "../store";
import type { FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
import { GlassPanel, solidPrimaryButtonStyle } from "../ui/LiquidGlass";
import { AppButton, BadgePill, SegmentedControl } from "../ui/Primitives";

const FILTER_PREVIEWS: {
  id: FilterPreset;
  name: string;
  tagline: string;
  paperBg: string;
  inkColor: string;
  accentBar: string;
}[] = [
  {
    id: "magic",
    name: "Magic Color",
    tagline: "Clean paper white with preserved ink color",
    paperBg: "#ffffff",
    inkColor: "#14181c",
    accentBar: "#0d9468",
  },
  {
    id: "bw",
    name: "B&W Doc",
    tagline: "High-contrast monochrome flatbed finish",
    paperBg: "#ffffff",
    inkColor: "#0a0c0e",
    accentBar: "#111315",
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    tagline: "Removes glare & sharpens marker lines",
    paperBg: "#fafbfc",
    inkColor: "#1d4ed8",
    accentBar: "#2563eb",
  },
];

const PAGE_SIZES: { id: PdfPageSize; label: string; sub: string }[] = [
  { id: "a4", label: "A4", sub: "210 × 297" },
  { id: "letter", label: "Letter", sub: "8.5 × 11 in" },
  { id: "fit", label: "Auto Fit", sub: "Exact Crop" },
];

export function OnboardingFlow() {
  const step = signal<0 | 1 | 2>(0);
  const beamPhase = signal(0.36);

  const dark = () => settings().themeMode === "dark";

  const tickBeam = () => {
    beamPhase.update((v) => (v >= 0.82 ? 0.18 : +(v + 0.16).toFixed(2)));
  };

  const selectedFilterMeta = () =>
    FILTER_PREVIEWS.find((f) => f.id === settings().defaultFilter) ?? FILTER_PREVIEWS[0];

  const handleNext = () => {
    const s = step();
    if (s < 2) {
      step.set((s + 1) as 0 | 1 | 2);
    } else {
      completeOnboarding();
    }
  };

  return (
    <View
      testID="onboarding-flow"
      class="absolute inset-0 bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      style={{ zIndex: 60 }}
    >
      {/* Safe-Area Top Header: Brand + Skip */}
      <View class="flex-row items-center justify-between px-5 pt-3 pb-2">
        <View class="flex-row items-center gap-2.5">
          <View
            class="w-8 h-8 rounded-[10px] bg-primary items-center justify-center"
            style={solidPrimaryButtonStyle()}
          >
            <Icon name="leaf" size={17} color={token("primary-foreground")} />
          </View>
          <Text class="text-sm font-bold text-foreground">Leafscan</Text>
        </View>

        <GlassPanel
          testID="onboarding-skip"
          role="button"
          elevation="control"
          onPress={() => completeOnboarding()}
          class="px-3.5 py-1.5 rounded-full"
        >
          <Text class="text-xs font-semibold text-foreground">Skip</Text>
        </GlassPanel>
      </View>

      {/* Centered Card Container */}
      <View class="flex-1 items-center justify-center px-4 pb-6">
        <GlassPanel
          elevation="strong"
          class="w-full rounded-[24px] p-6 gap-5"
          style={{ maxWidth: 440 }}
        >
          {/* Minimal Step Progress Indicator */}
          <View class="flex-row items-center justify-center gap-1.5">
            {[0, 1, 2].map((idx) => (
              <View
                role="button"
                onPress={() => step.set(idx as 0 | 1 | 2)}
                class="rounded-full"
                style={{
                  height: 4,
                  width: step() === idx ? 28 : 8,
                  backgroundColor: step() === idx ? token("primary") : token("muted-foreground"),
                  opacity: step() === idx ? 1 : 0.3,
                }}
              />
            ))}
          </View>

          {/* STEP 0: Precision Paper Scanner Illustration */}
          <If when={step() === 0}>
            {() => (
              <View class="items-center gap-5">
                <View
                  role="button"
                  onPress={tickBeam}
                  class="w-full rounded-[16px] items-center justify-center py-4"
                  style={{
                    height: 192,
                    backgroundColor: token("muted"),
                    borderWidth: 1,
                    borderColor: token("border"),
                    borderCurve: "continuous",
                  }}
                >
                  <Canvas
                    style={{ width: 220, height: 160 }}
                    draw={(cx, { width, height }) => {
                      const p = beamPhase();
                      const isDark = dark();

                      // Subtle drafting grid dots
                      cx.fillStyle = isDark ? "rgba(255,255,255,0.10)" : "rgba(17,20,28,0.09)";
                      for (let gx = 16; gx < width; gx += 16) {
                        for (let gy = 16; gy < height; gy += 16) {
                          cx.fillRect(gx, gy, 1.5, 1.5);
                        }
                      }

                      // Crisp architectural paper sheet
                      const px = width * 0.26;
                      const py = height * 0.13;
                      const pw = width * 0.48;
                      const ph = height * 0.74;
                      cx.fillStyle = isDark ? "#20232b" : "#ffffff";
                      cx.beginPath();
                      cx.roundRect(px, py, pw, ph, 10);
                      cx.fill();
                      cx.strokeStyle = isDark ? "rgba(255,255,255,0.18)" : "rgba(17,20,28,0.14)";
                      cx.lineWidth = 1.25;
                      cx.stroke();

                      // Document typography lines
                      cx.fillStyle = isDark ? "#5ae0ae" : "#0f7a56";
                      cx.beginPath();
                      cx.roundRect(px + 14, py + 16, pw * 0.42, 6, 3);
                      cx.fill();

                      cx.fillStyle = isDark ? "rgba(255,255,255,0.26)" : "rgba(17,20,28,0.18)";
                      for (let i = 0; i < 4; i++) {
                        cx.beginPath();
                        cx.roundRect(px + 14, py + 36 + i * 17, pw * (i === 3 ? 0.48 : 0.72), 5, 2.5);
                        cx.fill();
                      }

                      // Corner crop handles
                      cx.strokeStyle = isDark ? "#f2f4f7" : "#14161a";
                      cx.lineWidth = 2.4;
                      cx.lineCap = "round";
                      const m = 10;
                      const cLen = 14;
                      const bx0 = px - m;
                      const by0 = py - m;
                      const bx1 = px + pw + m;
                      const by1 = py + ph + m;
                      cx.beginPath();
                      cx.moveTo(bx0, by0 + cLen);
                      cx.lineTo(bx0, by0);
                      cx.lineTo(bx0 + cLen, by0);
                      cx.moveTo(bx1 - cLen, by0);
                      cx.lineTo(bx1, by0);
                      cx.lineTo(bx1, by0 + cLen);
                      cx.moveTo(bx0, by1 - cLen);
                      cx.lineTo(bx0, by1);
                      cx.lineTo(bx0 + cLen, by1);
                      cx.moveTo(bx1 - cLen, by1);
                      cx.lineTo(bx1, by1);
                      cx.lineTo(bx1, by1 - cLen);
                      cx.stroke();

                      // Crisp optical scan hairline (tap to step)
                      const beamY = py + ph * p;
                      cx.fillStyle = isDark ? "#5ae0ae" : "#0f7a56";
                      cx.beginPath();
                      cx.roundRect(px - 6, beamY, pw + 12, 2.5, 1.25);
                      cx.fill();
                    }}
                  />
                </View>

                <View class="items-center gap-2 px-1">
                  <Text class="text-2xl font-bold text-foreground text-center">
                    Paper, distilled.
                  </Text>
                  <Text class="text-sm text-muted-foreground text-center leading-relaxed">
                    Scan, perspective-dewarp, sign, OCR, and export crisp PDFs right on your device.
                  </Text>
                </View>

                <View class="flex-row flex-wrap items-center justify-center gap-2">
                  <BadgePill label="On-Device OCR" tone="emerald" />
                  <BadgePill label="Zero Watermarks" tone="cyan" />
                  <BadgePill label="Pure PDF 1.4" tone="blue" />
                </View>
              </View>
            )}
          </If>

          {/* STEP 1: Interactive Filter Taste Picker */}
          <If when={step() === 1}>
            {() => (
              <View class="gap-4">
                <View class="items-center gap-1.5">
                  <Text class="text-xl font-bold text-foreground text-center">
                    Pick your default scan look
                  </Text>
                  <Text class="text-xs text-muted-foreground text-center">
                    Choose a starting preset — you can adjust every page individually.
                  </Text>
                </View>

                <View
                  class="p-4 rounded-[16px] items-center"
                  style={{
                    backgroundColor: token("muted"),
                    borderWidth: 1,
                    borderColor: token("border"),
                    borderCurve: "continuous",
                  }}
                >
                  <View
                    class="w-full rounded-[12px] p-4 gap-2"
                    style={{
                      backgroundColor: selectedFilterMeta().paperBg,
                      maxWidth: 270,
                      borderWidth: 1,
                      borderColor: "rgba(17,20,28,0.12)",
                      boxShadow: "0 4px 14px rgba(15,20,25,0.12)",
                    }}
                  >
                    <View
                      class="rounded-full"
                      style={{ width: 64, height: 5, backgroundColor: selectedFilterMeta().accentBar }}
                    />
                    <Text class="text-xs font-bold" style={{ color: selectedFilterMeta().inkColor }}>
                      LEAFSCAN OPTICAL PREVIEW
                    </Text>
                    <View class="gap-1.5 mt-1">
                      <View
                        class="rounded-full"
                        style={{ width: "92%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.24 }}
                      />
                      <View
                        class="rounded-full"
                        style={{ width: "78%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.18 }}
                      />
                      <View
                        class="rounded-full"
                        style={{ width: "64%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.18 }}
                      />
                    </View>
                    <Text class="text-[10px] font-semibold mt-1" style={{ color: selectedFilterMeta().accentBar }}>
                      {selectedFilterMeta().name} · {selectedFilterMeta().tagline}
                    </Text>
                  </View>
                </View>

                <SegmentedControl
                  options={FILTER_PREVIEWS.map((f) => ({
                    id: f.id,
                    label: f.name,
                    testID: `onboard-filter-${f.id}`,
                  }))}
                  value={settings().defaultFilter}
                  onChange={(val) => updateSettings({ defaultFilter: val })}
                />
              </View>
            )}
          </If>

          {/* STEP 2: Theme & PDF Page Format */}
          <If when={step() === 2}>
            {() => (
              <View class="gap-4">
                <View class="items-center gap-1.5">
                  <Text class="text-xl font-bold text-foreground text-center">
                    Tailor your workspace
                  </Text>
                  <Text class="text-xs text-muted-foreground text-center">
                    Pick your appearance and default paper format.
                  </Text>
                </View>

                {/* High-contrast Theme Cards */}
                <View class="flex-row gap-3">
                  <View
                    role="button"
                    testID="onboard-theme-light"
                    onPress={() => updateSettings({ themeMode: "light" })}
                    activeStyle={{ opacity: 0.85 }}
                    class="flex-1 p-3.5 rounded-[16px] items-center gap-2"
                    style={{
                      backgroundColor: settings().themeMode === "light"
                        ? dark() ? "#252932" : "#ffffff"
                        : token("muted"),
                      borderWidth: settings().themeMode === "light" ? 1.5 : 1,
                      borderColor: settings().themeMode === "light"
                        ? token("foreground")
                        : token("border"),
                      borderCurve: "continuous",
                    }}
                  >
                    <View
                      class="w-9 h-9 rounded-full items-center justify-center"
                      style={{ backgroundColor: dark() ? "#2a2e38" : "#e7eaef" }}
                    >
                      <Icon name="sun" size={18} color={token("foreground")} />
                    </View>
                    <Text class="text-xs font-bold text-foreground">Light</Text>
                    <Text class="text-[11px] text-muted-foreground text-center">Daylight studio</Text>
                  </View>

                  <View
                    role="button"
                    testID="onboard-theme-dark"
                    onPress={() => updateSettings({ themeMode: "dark" })}
                    activeStyle={{ opacity: 0.85 }}
                    class="flex-1 p-3.5 rounded-[16px] items-center gap-2"
                    style={{
                      backgroundColor: settings().themeMode === "dark"
                        ? dark() ? "#252932" : "#ffffff"
                        : token("muted"),
                      borderWidth: settings().themeMode === "dark" ? 1.5 : 1,
                      borderColor: settings().themeMode === "dark"
                        ? token("foreground")
                        : token("border"),
                      borderCurve: "continuous",
                    }}
                  >
                    <View
                      class="w-9 h-9 rounded-full items-center justify-center"
                      style={{ backgroundColor: dark() ? "#2a2e38" : "#e7eaef" }}
                    >
                      <Icon name="moon" size={18} color={token("foreground")} />
                    </View>
                    <Text class="text-xs font-bold text-foreground">Dark</Text>
                    <Text class="text-[11px] text-muted-foreground text-center">Obsidian studio</Text>
                  </View>
                </View>

                <View class="gap-1.5">
                  <Text class="text-xs font-semibold text-muted-foreground">Default PDF Page Size</Text>
                  <SegmentedControl
                    options={PAGE_SIZES}
                    value={settings().defaultPageSize}
                    onChange={(val) => updateSettings({ defaultPageSize: val })}
                  />
                </View>
              </View>
            )}
          </If>

          {/* Footer Action Row */}
          <View class="flex-row items-center justify-between gap-3 pt-1">
            <If
              when={step() > 0}
              else={<Text class="text-xs text-muted-foreground">Apache-2.0 Open Source</Text>}
            >
              {() => (
                <AppButton
                  label="Back"
                  size="sm"
                  variant="ghost"
                  onPress={() => step.update((s) => Math.max(0, s - 1) as 0 | 1 | 2)}
                />
              )}
            </If>

            <AppButton
              testID="onboarding-next"
              label={step() === 2 ? "Start Scanning" : "Continue"}
              icon={step() === 2 ? "scan" : "chevron-right"}
              onPress={handleNext}
            />
          </View>
        </GlassPanel>
      </View>
    </View>
  );
}
