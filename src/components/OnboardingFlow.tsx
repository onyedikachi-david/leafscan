import { Canvas, signal, Text, token, View } from "nsh";
import {
  completeOnboarding,
  settings,
  updateSettings,
} from "../store";
import type { FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, BadgePill } from "../ui/Primitives";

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
  { id: "a4", label: "A4", sub: "International" },
  { id: "letter", label: "Letter", sub: "US / Canada" },
  { id: "fit", label: "Auto Fit", sub: "Exact Crop" },
];

export function OnboardingFlow() {
  const step = signal<0 | 1 | 2>(0);
  const beamPhase = signal(0.36);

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
      class="absolute inset-0 bg-background items-center justify-center p-4"
      style={{ zIndex: 60 }}
    >
      {/* Top Bar: Brand + Skip */}
      <View
        class="absolute flex-row items-center justify-between px-6"
        style={{ top: 20, left: 0, right: 0, zIndex: 62 }}
      >
        <View class="flex-row items-center gap-2.5">
          <View class="w-8 h-8 rounded-xl bg-primary items-center justify-center">
            <Icon name="leaf" size={17} color={token("primary-foreground")} />
          </View>
          <Text class="text-sm font-bold text-foreground">Leafscan</Text>
        </View>

        <GlassPanel
          testID="onboarding-skip"
          role="button"
          elevation="subtle"
          onPress={() => completeOnboarding()}
          class="px-3.5 py-1.5 rounded-full"
        >
          <Text class="text-xs font-semibold text-muted-foreground">Skip</Text>
        </GlassPanel>
      </View>

      {/* Crisp Architectural Liquid Glass Card */}
      <GlassPanel
        elevation="floating"
        class="w-full rounded-[28px] p-7 gap-6"
        style={{ maxWidth: 448 }}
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
                opacity: step() === idx ? 1 : 0.28,
                transitionProperty: "width, opacity",
                transitionDuration: "200ms",
              }}
            />
          ))}
        </View>

        {/* STEP 0: Precision Paper Scanner Illustration (zero gradients, crisp drafting aesthetic) */}
        <If when={step() === 0}>
          {() => (
            <View class="items-center gap-5">
              <View
                role="button"
                onPress={tickBeam}
                class="w-full rounded-2xl bg-muted/60 border border-border items-center justify-center py-4"
                style={{ height: 196 }}
              >
                <Canvas
                  style={{ width: 220, height: 164 }}
                  draw={(cx, { width, height }) => {
                    const p = beamPhase();
                    const isDark = settings().themeMode === "dark";

                    // Subtle drafting grid dots
                    cx.fillStyle = isDark ? "rgba(255,255,255,0.08)" : "rgba(17,19,21,0.08)";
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
                    cx.fillStyle = isDark ? "#1a1d21" : "#ffffff";
                    cx.beginPath();
                    cx.roundRect(px, py, pw, ph, 10);
                    cx.fill();
                    cx.strokeStyle = isDark ? "rgba(255,255,255,0.16)" : "rgba(17,19,21,0.14)";
                    cx.lineWidth = 1.25;
                    cx.stroke();

                    // Document typography lines
                    cx.fillStyle = token("primary");
                    cx.beginPath();
                    cx.roundRect(px + 14, py + 16, pw * 0.42, 6, 3);
                    cx.fill();

                    cx.fillStyle = isDark ? "rgba(255,255,255,0.22)" : "rgba(17,19,21,0.16)";
                    for (let i = 0; i < 4; i++) {
                      cx.beginPath();
                      cx.roundRect(px + 14, py + 36 + i * 17, pw * (i === 3 ? 0.48 : 0.72), 5, 2.5);
                      cx.fill();
                    }

                    // Corner crop handles
                    cx.strokeStyle = token("primary");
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

                    // Crisp solid optical scan hairline (tap card to step)
                    const beamY = py + ph * p;
                    cx.fillStyle = token("primary");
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
                  Scan, perspective-dewarp, sign, OCR, and export crisp PDFs locally — without accounts, ads, or watermarks.
                </Text>
              </View>

              <View class="flex-row flex-wrap items-center justify-center gap-2">
                <BadgePill label="No Login Ever" tone="emerald" />
                <BadgePill label="Zero Watermarks" tone="cyan" />
                <BadgePill label="100% On-Device" tone="blue" />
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
                  Pick your signature scan look
                </Text>
                <Text class="text-xs text-muted-foreground text-center">
                  Tap a preset below — you can switch anytime per page.
                </Text>
              </View>

              <View class="p-4 rounded-2xl bg-muted/60 border border-border items-center">
                <View
                  class="w-full rounded-xl p-4 gap-2 border border-border"
                  style={{
                    backgroundColor: selectedFilterMeta().paperBg,
                    maxWidth: 270,
                    boxShadow: "0 4px 14px rgba(15,20,25,0.08)",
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
                      style={{ width: "92%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.22 }}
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

              <View class="flex-row gap-2">
                {FILTER_PREVIEWS.map((f) => (
                  <GlassPanel
                    role="button"
                    testID={`onboard-filter-${f.id}`}
                    elevation={settings().defaultFilter === f.id ? "strong" : "subtle"}
                    onPress={() => updateSettings({ defaultFilter: f.id })}
                    class="flex-1 py-2.5 px-2 rounded-xl items-center"
                    style={
                      settings().defaultFilter === f.id
                        ? { borderColor: token("primary"), borderWidth: 1.5 }
                        : undefined
                    }
                  >
                    <Text
                      class={`text-xs font-bold ${
                        settings().defaultFilter === f.id ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {f.name}
                    </Text>
                  </GlassPanel>
                ))}
              </View>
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
                  No account required. Your scans stay strictly on this device.
                </Text>
              </View>

              <View class="flex-row gap-3">
                <GlassPanel
                  role="button"
                  testID="onboard-theme-light"
                  elevation={settings().themeMode === "light" ? "strong" : "subtle"}
                  onPress={() => updateSettings({ themeMode: "light" })}
                  class="flex-1 p-3.5 rounded-2xl items-center gap-2"
                  style={
                    settings().themeMode === "light"
                      ? { borderColor: token("primary"), borderWidth: 1.5 }
                      : undefined
                  }
                >
                  <View class="w-9 h-9 rounded-full bg-muted items-center justify-center">
                    <Icon name="sun" size={18} color={token("foreground")} />
                  </View>
                  <Text class="text-xs font-bold text-foreground">Light</Text>
                  <Text class="text-[10px] text-muted-foreground text-center">Clean frosted glass</Text>
                </GlassPanel>

                <GlassPanel
                  role="button"
                  testID="onboard-theme-dark"
                  elevation={settings().themeMode === "dark" ? "strong" : "subtle"}
                  onPress={() => updateSettings({ themeMode: "dark" })}
                  class="flex-1 p-3.5 rounded-2xl items-center gap-2"
                  style={
                    settings().themeMode === "dark"
                      ? { borderColor: token("primary"), borderWidth: 1.5 }
                      : undefined
                  }
                >
                  <View class="w-9 h-9 rounded-full bg-muted items-center justify-center">
                    <Icon name="moon" size={18} color={token("foreground")} />
                  </View>
                  <Text class="text-xs font-bold text-foreground">Dark</Text>
                  <Text class="text-[10px] text-muted-foreground text-center">Deep carbon glass</Text>
                </GlassPanel>
              </View>

              <View class="gap-1.5">
                <Text class="text-xs font-semibold text-muted-foreground">Default PDF Page Size</Text>
                <View class="flex-row gap-2">
                  {PAGE_SIZES.map((p) => (
                    <GlassPanel
                      role="button"
                      elevation={settings().defaultPageSize === p.id ? "strong" : "subtle"}
                      onPress={() => updateSettings({ defaultPageSize: p.id })}
                      class="flex-1 py-2.5 px-2 rounded-xl items-center"
                      style={
                        settings().defaultPageSize === p.id
                          ? { borderColor: token("primary"), borderWidth: 1.5 }
                          : undefined
                      }
                    >
                      <Text
                        class={`text-xs font-bold ${
                          settings().defaultPageSize === p.id ? "text-primary" : "text-foreground"
                        }`}
                      >
                        {p.label}
                      </Text>
                      <Text class="text-[10px] text-muted-foreground">{p.sub}</Text>
                    </GlassPanel>
                  ))}
                </View>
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
  );
}
