import { Scroll, Text, token, View } from "nsh";
import { Switch } from "nsh/base";
import {
  clearAllDocuments,
  deleteSignature,
  documents,
  exportLocalBackup,
  formatBytes,
  importFilesFromDevice,
  openModal,
  replayOnboarding,
  settings,
  signatures,
  totalPageCount,
  totalStorageBytes,
  updateSettings,
} from "../store";
import type { CompressionTier, FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
import { GlassPanel, solidPrimaryButtonStyle } from "../ui/LiquidGlass";
import { AppButton, BadgePill, SegmentedControl } from "../ui/Primitives";

const FILTER_OPTIONS: { id: FilterPreset; label: string }[] = [
  { id: "magic", label: "Magic Color" },
  { id: "bw", label: "B&W Doc" },
  { id: "grayscale", label: "Grayscale" },
  { id: "original", label: "Original" },
];

const PAGE_SIZES: { id: PdfPageSize; label: string }[] = [
  { id: "a4", label: "A4" },
  { id: "letter", label: "Letter" },
  { id: "fit", label: "Auto Fit" },
];

const COMPRESSION_TIERS: { id: CompressionTier; label: string }[] = [
  { id: "high", label: "High" },
  { id: "balanced", label: "Balanced" },
  { id: "small", label: "Small" },
];

const THEME_OPTIONS = [
  { id: "light" as const, label: "Light", icon: "sun" as const, testID: "theme-light-btn" },
  { id: "dark" as const, label: "Dark", icon: "moon" as const, testID: "theme-dark-btn" },
];

export function SettingsPage() {
  const dark = () => settings().themeMode === "dark";

  return (
    <Scroll class="flex-1 bg-transparent" contentStyle={{ paddingBottom: 112 }}>
      <View class="px-4 pt-4 gap-3.5">
        {/* Identity & Storage Summary */}
        <GlassPanel elevation="strong" class="p-4 rounded-[20px] gap-4">
          <View class="flex-row items-center gap-3.5">
            <View
              class="w-12 h-12 rounded-[14px] bg-primary items-center justify-center"
              style={solidPrimaryButtonStyle()}
            >
              <Icon name="leaf" size={24} color={token("primary-foreground")} />
            </View>
            <View class="flex-1 gap-1">
              <View class="flex-row items-center gap-2 flex-wrap">
                <Text class="text-lg font-bold text-foreground">Leafscan</Text>
                <BadgePill label="Apache-2.0" tone="emerald" />
              </View>
              <Text class="text-xs text-muted-foreground">
                Open-source document scanner, PDF studio, and on-device OCR.
              </Text>
            </View>
          </View>

          {/* 3-Stat Concentric Recessed Strip */}
          <View class="flex-row gap-2">
            <View
              class="flex-1 py-2.5 px-2 rounded-[12px] items-center"
              style={{
                backgroundColor: token("muted"),
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <Text class="text-base font-bold text-foreground">{documents().length}</Text>
              <Text class="text-[11px] text-muted-foreground">Documents</Text>
            </View>
            <View
              class="flex-1 py-2.5 px-2 rounded-[12px] items-center"
              style={{
                backgroundColor: token("muted"),
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <Text class="text-base font-bold text-foreground">{totalPageCount()}</Text>
              <Text class="text-[11px] text-muted-foreground">Pages</Text>
            </View>
            <View
              class="flex-1 py-2.5 px-2 rounded-[12px] items-center"
              style={{
                backgroundColor: token("muted"),
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <Text class="text-base font-bold text-foreground">{formatBytes(totalStorageBytes())}</Text>
              <Text class="text-[11px] text-muted-foreground">Storage</Text>
            </View>
          </View>
        </GlassPanel>

        {/* Appearance */}
        <GlassPanel elevation="regular" class="p-4 rounded-[20px] gap-3">
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-bold text-foreground">Appearance</Text>
            <AppButton
              testID="replay-onboarding-btn"
              label="Replay Intro"
              size="sm"
              variant="secondary"
              icon="sparkles"
              onPress={() => replayOnboarding()}
            />
          </View>
          <SegmentedControl
            options={THEME_OPTIONS}
            value={settings().themeMode}
            onChange={(mode) => updateSettings({ themeMode: mode })}
          />
        </GlassPanel>

        {/* Scan & PDF Preferences */}
        <GlassPanel elevation="regular" class="p-4 rounded-[20px] gap-4">
          <Text class="text-sm font-bold text-foreground">Scan & PDF Preferences</Text>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default Enhancement Filter</Text>
            <View class="flex-row flex-wrap gap-2">
              <Each of={FILTER_OPTIONS} key={(o) => o.id}>
                {(opt) => {
                  const selected = () => settings().defaultFilter === opt().id;
                  return (
                    <View
                      role="button"
                      onPress={() => updateSettings({ defaultFilter: opt().id })}
                      activeStyle={{ opacity: 0.82 }}
                      class="px-3.5 py-2 rounded-[10px]"
                      style={
                        selected()
                          ? solidPrimaryButtonStyle()
                          : {
                              backgroundColor: token("muted"),
                              borderWidth: 1,
                              borderColor: token("border"),
                              borderCurve: "continuous",
                            }
                      }
                    >
                      <Text
                        class={`text-xs ${
                          selected()
                            ? "font-bold text-primary-foreground"
                            : "font-medium text-foreground"
                        }`}
                      >
                        {opt().label}
                      </Text>
                    </View>
                  );
                }}
              </Each>
            </View>
          </View>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default PDF Page Size</Text>
            <SegmentedControl
              options={PAGE_SIZES}
              value={settings().defaultPageSize}
              onChange={(val) => updateSettings({ defaultPageSize: val })}
            />
          </View>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default PDF Compression</Text>
            <SegmentedControl
              options={COMPRESSION_TIERS}
              value={settings().defaultCompression}
              onChange={(val) => updateSettings({ defaultCompression: val })}
            />
          </View>

          <View class="flex-row items-center justify-between pt-3 border-t border-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-semibold text-foreground">Auto-Detect Document Edges</Text>
              <Text class="text-xs text-muted-foreground mt-0.5">
                Automatically locate 4 corners on new imports
              </Text>
            </View>
            <Switch
              checked={settings().autoEdgeDetect}
              onChange={(e) => updateSettings({ autoEdgeDetect: e.checked })}
              trackClass="w-11 h-6 rounded-full p-0.5 justify-center"
              trackStyle={{
                backgroundColor: settings().autoEdgeDetect
                  ? dark()
                    ? "#25b884"
                    : "#119366"
                  : dark()
                    ? "#2a2e38"
                    : "#cfd4de",
                borderWidth: 1,
                borderColor: dark() ? "rgba(255,255,255,0.10)" : "rgba(17,20,28,0.10)",
              }}
              thumbClass="w-5 h-5 rounded-full checked:translate-x-5 transition-transform"
              thumbStyle={{
                backgroundColor: "#ffffff",
                boxShadow: "0 1px 2px rgba(0,0,0,0.28)",
              }}
            />
          </View>

          <View class="flex-row items-center justify-between pt-3 border-t border-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-semibold text-foreground">Stamp Date & Time by Default</Text>
              <Text class="text-xs text-muted-foreground mt-0.5">
                Useful for field receipts and compliance logs
              </Text>
            </View>
            <Switch
              checked={settings().addTimestampByDefault}
              onChange={(e) => updateSettings({ addTimestampByDefault: e.checked })}
              trackClass="w-11 h-6 rounded-full p-0.5 justify-center"
              trackStyle={{
                backgroundColor: settings().addTimestampByDefault
                  ? dark()
                    ? "#25b884"
                    : "#119366"
                  : dark()
                    ? "#2a2e38"
                    : "#cfd4de",
                borderWidth: 1,
                borderColor: dark() ? "rgba(255,255,255,0.10)" : "rgba(17,20,28,0.10)",
              }}
              thumbClass="w-5 h-5 rounded-full checked:translate-x-5 transition-transform"
              thumbStyle={{
                backgroundColor: "#ffffff",
                boxShadow: "0 1px 2px rgba(0,0,0,0.28)",
              }}
            />
          </View>
        </GlassPanel>

        {/* Saved Signatures */}
        <GlassPanel elevation="regular" class="p-4 rounded-[20px] gap-3">
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-bold text-foreground">Saved Signatures ({signatures().length})</Text>
            <AppButton
              label="New Signature"
              size="sm"
              variant="secondary"
              icon="sign"
              onPress={() => openModal({ type: "signature" })}
            />
          </View>
          <If
            when={signatures().length > 0}
            else={
              <Text class="text-xs text-muted-foreground">
                No saved signatures yet. Tap New Signature to draw one.
              </Text>
            }
          >
            {() => (
              <View class="gap-2">
                <Each of={signatures()} key={(s) => s.id}>
                  {(sig) => (
                    <View
                      class="flex-row items-center justify-between px-3.5 py-2.5 rounded-[12px]"
                      style={{
                        backgroundColor: token("muted"),
                        borderWidth: 1,
                        borderColor: token("border"),
                        borderCurve: "continuous",
                      }}
                    >
                      <View class="flex-row items-center gap-2.5">
                        <Icon name="sign" size={17} color={token("foreground")} />
                        <Text class="text-xs font-semibold text-foreground">{sig().name}</Text>
                      </View>
                      <View
                        role="button"
                        onPress={() => deleteSignature(sig().id)}
                        class="p-1.5 rounded-lg active:opacity-70"
                      >
                        <Icon name="trash" size={15} color={token("destructive")} />
                      </View>
                    </View>
                  )}
                </Each>
              </View>
            )}
          </If>
        </GlassPanel>

        {/* Local Vault & Backup */}
        <GlassPanel elevation="regular" class="p-4 rounded-[20px] gap-3">
          <Text class="text-sm font-bold text-foreground">Vault & Backup</Text>
          <Text class="text-xs text-muted-foreground">
            Your scans stay stored privately on this device. Export or restore a JSON vault anytime.
          </Text>
          <View class="flex-row flex-wrap gap-2">
            <AppButton label="Export Backup" size="sm" icon="download" onPress={() => exportLocalBackup()} />
            <AppButton label="Import Backup" size="sm" variant="secondary" icon="upload" onPress={() => importFilesFromDevice()} />
            <AppButton label="Clear Vault" size="sm" variant="ghost" icon="trash" onPress={() => clearAllDocuments()} />
          </View>
        </GlassPanel>

        {/* Engine Info */}
        <View
          class="p-4 rounded-[18px] gap-1"
          style={{
            backgroundColor: token("muted"),
            borderWidth: 1,
            borderColor: token("border"),
            borderCurve: "continuous",
          }}
        >
          <Text class="text-xs font-bold text-foreground">Native Shell (nsh) + Rust CV</Text>
          <Text class="text-xs text-muted-foreground">
            Native Rust homography dewarp, pure PDF 1.4 export, and on-demand local OCR.
          </Text>
        </View>
      </View>
    </Scroll>
  );
}
