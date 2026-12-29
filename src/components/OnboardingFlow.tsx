import { Canvas, signal, Text, token, View } from "nsh";
import {
  completeOnboarding,
  settings,
  updateSettings,
} from "../store";
import type { FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
import { LiquidBackdrop } from "../ui/LiquidBackdrop";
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
    tagline: "Crisp white paper with vivid colored ink",
    paperBg: "#ffffff",
    inkColor: "#142620",
    accentBar: "#0ca678",
  },
  {
    id: "bw",
    name: "B&W Doc",
    tagline: "Razor-sharp monochrome flatbed contrast",
    paperBg: "#ffffff",
    inkColor: "#0a0d0c",
    accentBar: "#111815",
  },
  {
    id: "whiteboard",
    name: "Whiteboard",
    tagline: "Flattens glare & pops diagram markers",
    paperBg: "#f6fbff",
    inkColor: "#1d4ed8",
    accentBar: "#0891b2",
  },
];

const PAGE_SIZES: { id: PdfPageSize; label: string; sub: string }[] = [
  { id: "a4", label: "A4", sub: "International" },
  { id: "letter", label: "Letter", sub: "US / Canada" },
  { id: "fit", label: "Auto Fit", sub: "Exact Crop" },
];

export function OnboardingFlow() {
  const step = signal<0 | 1 | 2>(0);
  const beamPhase = signal(0.32);

  // Subtle periodic scan-beam sweep on step 0
  const tickBeam = () => {
    beamPhase.update((v) => (v >= 0.84 ? 0.16 : +(v + 0.04).toFixed(2)));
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
      class="absolute inset-0 items-center justify-center p-4"
      style={{ zIndex: 60 }}
    >
      <LiquidBackdrop vibrant />

      {/* Top Skip Pill */}
      <View
        class="absolute flex-row items-center justify-between px-5"
        style={{ top: 18, left: 0, right: 0, zIndex: 62 }}
      >
        <View class="flex-row items-center gap-2">
          <View class="w-8 h-8 rounded-xl bg-primary items-center justify-center">
            <Icon name="leaf" size={18} color={token("primary-foreground")} />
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
          <Text class="text-xs font-semibold text-foreground">Skip</Text>
        </GlassPanel>
      </View>

      {/* Main Floating Liquid Glass Onboarding Card */}
      <GlassPanel
        elevation="floating"
        class="w-full rounded-[30px] p-6 gap-5"
        style={{ maxWidth: 460 }}
      >
        {/* Step Progress Pills */}
        <View class="flex-row items-center justify-center gap-2">
          {[0, 1, 2].map((idx) => (
            <View
              role="button"
              onPress={() => step.set(idx as 0 | 1 | 2)}
              class="rounded-full"
              style={{
                height: 6,
                width: step() === idx ? 32 : 10,
                backgroundColor: step() === idx ? token("primary") : token("muted-foreground"),
                opacity: step() === idx ? 1 : 0.3,
                transitionProperty: "width, opacity",
                transitionDuration: "220ms",
              }}
            />
          ))}
        </View>

        {/* STEP 0: Meet Leafscan — Animated Optical Glass Scanner Emblem */}
        <If when={step() === 0}>
          {() => (
            <View class="items-center gap-4">
              <GlassPanel
                role="button"
                elevation="subtle"
                onPress={tickBeam}
                class="w-full rounded-3xl items-center justify-center py-5"
                style={{ height: 200 }}
              >
                <Canvas
                  style={{ width: 220, height: 168 }}
                  draw={(cx, { width, height }) => {
                    const p = beamPhase();
                    // Glowing emerald halo behind document card
                    const glow = cx.createRadialGradient(width / 2, height / 2, 10, width / 2, height / 2, 92);
                    glow.addColorStop(0, "rgba(16, 200, 146, 0.36)");
                    glow.addColorStop(1, "rgba(16, 200, 146, 0)");
                    cx.fillStyle = glow;
                    cx.fillRect(0, 0, width, height);

                    // Frosted stylized paper sheet
                    const px = width * 0.24;
                    const py = height * 0.12;
                    const pw = width * 0.52;
                    const ph = height * 0.76;
                    cx.fillStyle = "rgba(255, 255, 255, 0.92)";
                    cx.beginPath();
                    cx.roundRect(px, py, pw, ph, 14);
                    cx.fill();
                    cx.strokeStyle = "rgba(12, 166, 120, 0.45)";
                    cx.lineWidth = 1.5;
                    cx.stroke();

                    // Document lines inside paper
                    cx.fillStyle = "#0ca678";
                    cx.beginPath();
                    cx.roundRect(px + 14, py + 16, pw * 0.44, 7, 3.5);
                    cx.fill();
                    cx.fillStyle = "rgba(15, 23, 20, 0.22)";
                    for (let i = 0; i < 4; i++) {
                      cx.beginPath();
                      cx.roundRect(px + 14, py + 38 + i * 18, pw * (i === 3 ? 0.52 : 0.72), 6, 3);
                      cx.fill();
                    }

                    // Viewfinder corner brackets
                    cx.strokeStyle = token("primary");
                    cx.lineWidth = 3;
                    cx.lineCap = "round";
                    const m = 12;
                    const cLen = 16;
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

                    // Optical emerald laser scan beam
                    const beamY = py + ph * p;
                    const grad = cx.createLinearGradient(0, beamY - 22, 0, beamY + 4);
                    grad.addColorStop(0, "rgba(22, 211, 155, 0)");
                    grad.addColorStop(1, "rgba(22, 211, 155, 0.42)");
                    cx.fillStyle = grad;
                    cx.fillRect(px - 6, beamY - 22, pw + 12, 24);
                    cx.fillStyle = "#16d39b";
                    cx.beginPath();
                    cx.roundRect(px - 8, beamY, pw + 16, 3.5, 2);
                    cx.fill();
                  }}
                />
              </GlassPanel>

              <View class="items-center gap-2 px-2">
                <Text class="text-2xl font-bold text-foreground text-center">
                  Paper, turned into light.
                </Text>
                <Text class="text-sm text-muted-foreground text-center leading-relaxed">
                  Scan, dewarp, sign, OCR, and export crisp PDFs in a sculpted Liquid Glass workspace.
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

              {/* Live Stylized Document Preview */}
              <GlassPanel elevation="subtle" class="p-4 rounded-2xl items-center">
                <View
                  class="w-full rounded-xl p-4 gap-2 border border-border"
                  style={{
                    backgroundColor: selectedFilterMeta().paperBg,
                    maxWidth: 270,
                    boxShadow: "0 10px 26px rgba(0,0,0,0.12)",
                  }}
                >
                  <View
                    class="rounded-full"
                    style={{ width: 68, height: 6, backgroundColor: selectedFilterMeta().accentBar }}
                  />
                  <Text
                    class="text-xs font-bold"
                    style={{ color: selectedFilterMeta().inkColor }}
                  >
                    LEAFSCAN OPTICAL PREVIEW
                  </Text>
                  <View class="gap-1.5 mt-1">
                    <View
                      class="rounded-full"
                      style={{ width: "92%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.25 }}
                    />
                    <View
                      class="rounded-full"
                      style={{ width: "78%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.2 }}
                    />
                    <View
                      class="rounded-full"
                      style={{ width: "64%", height: 5, backgroundColor: selectedFilterMeta().inkColor, opacity: 0.2 }}
                    />
                  </View>
                  <Text class="text-[10px] font-semibold mt-1" style={{ color: selectedFilterMeta().accentBar }}>
                    {selectedFilterMeta().name} · {selectedFilterMeta().tagline}
                  </Text>
                </View>
              </GlassPanel>

              <View class="flex-row gap-2">
                {FILTER_PREVIEWS.map((f) => (
                  <GlassPanel
                    role="button"
                    testID={`onboard-filter-${f.id}`}
                    elevation={settings().defaultFilter === f.id ? "strong" : "subtle"}
                    onPress={() => updateSettings({ defaultFilter: f.id })}
                    class="flex-1 py-2.5 px-2 rounded-2xl items-center"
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

        {/* STEP 2: Glass Atmosphere & Page Format */}
        <If when={step() === 2}>
          {() => (
            <View class="gap-4">
              <View class="items-center gap-1.5">
                <Text class="text-xl font-bold text-foreground text-center">
                  Choose your Liquid Glass
                </Text>
                <Text class="text-xs text-muted-foreground text-center">
                  Zero sign-in required. Everything stays privately on your device.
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
                  <View class="w-10 h-10 rounded-full bg-pill-emerald items-center justify-center">
                    <Icon name="sun" size={20} color={token("pill-emerald-fg")} />
                  </View>
                  <Text class="text-xs font-bold text-foreground">Daylight Pearl</Text>
                  <Text class="text-[10px] text-muted-foreground text-center">Airy frosted glass</Text>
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
                  <View class="w-10 h-10 rounded-full bg-pill-cyan items-center justify-center">
                    <Icon name="moon" size={20} color={token("pill-cyan-fg")} />
                  </View>
                  <Text class="text-xs font-bold text-foreground">Obsidian Jade</Text>
                  <Text class="text-[10px] text-muted-foreground text-center">Deep luminous glass</Text>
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
                      class="flex-1 py-2.5 px-2 rounded-2xl items-center"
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

        {/* Bottom Action Row */}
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
