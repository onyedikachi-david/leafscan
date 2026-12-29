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
  seedDemoDocuments,
  settings,
  signatures,
  totalPageCount,
  totalStorageBytes,
  updateSettings,
} from "../store";
import type { CompressionTier, FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, BadgePill } from "../ui/Primitives";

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

export function SettingsPage() {
  return (
    <Scroll class="flex-1 bg-transparent" contentStyle={{ paddingBottom: 112 }}>
      <View class="px-4 pt-5 gap-4">
        {/* Hero Card: Zero-Login Open-Source Identity */}
        <GlassPanel elevation="strong" class="p-5 rounded-[28px] gap-4">
          <View class="flex-row items-center gap-3.5">
            <View
              class="w-14 h-14 rounded-2xl bg-primary items-center justify-center"
              style={{ boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45), 0 8px 22px rgba(12,166,120,0.32)" }}
            >
              <Icon name="leaf" size={28} color={token("primary-foreground")} />
            </View>
            <View class="flex-1 gap-1">
              <View class="flex-row items-center gap-2 flex-wrap">
                <Text class="text-lg font-bold text-foreground">Leafscan</Text>
                <BadgePill label="Apache-2.0" tone="emerald" />
                <BadgePill label="No Login" tone="cyan" />
              </View>
              <Text class="text-xs text-muted-foreground">
                100% local-first document scanner in Liquid Glass. Zero accounts, zero ads, zero watermarks.
              </Text>
            </View>
          </View>

          {/* 3-stat glass strip */}
          <View class="flex-row gap-2.5">
            <GlassPanel elevation="subtle" class="flex-1 p-3 rounded-2xl items-center">
              <Text class="text-lg font-bold text-foreground">{documents().length}</Text>
              <Text class="text-[11px] text-muted-foreground">Documents</Text>
            </GlassPanel>
            <GlassPanel elevation="subtle" class="flex-1 p-3 rounded-2xl items-center">
              <Text class="text-lg font-bold text-foreground">{totalPageCount()}</Text>
              <Text class="text-[11px] text-muted-foreground">Scanned Pages</Text>
            </GlassPanel>
            <GlassPanel elevation="subtle" class="flex-1 p-3 rounded-2xl items-center">
              <Text class="text-lg font-bold text-primary">{formatBytes(totalStorageBytes())}</Text>
              <Text class="text-[11px] text-muted-foreground">Local Vault</Text>
            </GlassPanel>
          </View>
        </GlassPanel>

        {/* Liquid Glass Atmosphere */}
        <GlassPanel elevation="regular" class="p-4 rounded-[24px] gap-3">
          <View class="flex-row items-center justify-between">
            <Text class="text-sm font-bold text-foreground">Liquid Glass Atmosphere</Text>
            <AppButton
              testID="replay-onboarding-btn"
              label="Replay Intro"
              size="sm"
              variant="secondary"
              icon="sparkles"
              onPress={() => replayOnboarding()}
            />
          </View>
          <View class="flex-row gap-2.5">
            <GlassPanel
              role="button"
              testID="theme-light-btn"
              elevation={settings().themeMode === "light" ? "strong" : "subtle"}
              onPress={() => updateSettings({ themeMode: "light" })}
              class="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-2xl"
              style={
                settings().themeMode === "light"
                  ? { borderColor: token("primary"), borderWidth: 1.5 }
                  : undefined
              }
            >
              <Icon name="sun" size={17} color={token("primary")} />
              <Text class="text-xs font-bold text-foreground">Daylight Pearl</Text>
            </GlassPanel>
            <GlassPanel
              role="button"
              testID="theme-dark-btn"
              elevation={settings().themeMode === "dark" ? "strong" : "subtle"}
              onPress={() => updateSettings({ themeMode: "dark" })}
              class="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-2xl"
              style={
                settings().themeMode === "dark"
                  ? { borderColor: token("primary"), borderWidth: 1.5 }
                  : undefined
              }
            >
              <Icon name="moon" size={17} color={token("primary")} />
              <Text class="text-xs font-bold text-foreground">Obsidian Jade</Text>
            </GlassPanel>
          </View>
        </GlassPanel>

        {/* Scan & PDF Defaults */}
        <GlassPanel elevation="regular" class="p-4 rounded-[24px] gap-4">
          <Text class="text-sm font-bold text-foreground">Scan & PDF Preferences</Text>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default Enhancement Filter</Text>
            <View class="flex-row flex-wrap gap-2">
              <Each of={FILTER_OPTIONS} key={(o) => o.id}>
                {(opt) => (
                  <GlassPanel
                    role="button"
                    elevation={settings().defaultFilter === opt().id ? "strong" : "subtle"}
                    onPress={() => updateSettings({ defaultFilter: opt().id })}
                    class="px-3.5 py-1.5 rounded-full"
                    style={
                      settings().defaultFilter === opt().id
                        ? { backgroundColor: token("primary"), borderColor: token("primary") }
                        : undefined
                    }
                  >
                    <Text
                      class={`text-xs font-bold ${
                        settings().defaultFilter === opt().id
                          ? "text-primary-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {opt().label}
                    </Text>
                  </GlassPanel>
                )}
              </Each>
            </View>
          </View>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default PDF Page Size</Text>
            <View class="flex-row gap-2">
              <Each of={PAGE_SIZES} key={(o) => o.id}>
                {(opt) => (
                  <GlassPanel
                    role="button"
                    elevation={settings().defaultPageSize === opt().id ? "strong" : "subtle"}
                    onPress={() => updateSettings({ defaultPageSize: opt().id })}
                    class="flex-1 py-2.5 rounded-2xl items-center"
                    style={
                      settings().defaultPageSize === opt().id
                        ? { borderColor: token("primary"), borderWidth: 1.5 }
                        : undefined
                    }
                  >
                    <Text class="text-xs font-bold text-foreground">{opt().label}</Text>
                  </GlassPanel>
                )}
              </Each>
            </View>
          </View>

          <View class="gap-2">
            <Text class="text-xs font-semibold text-muted-foreground">Default PDF Compression</Text>
            <View class="flex-row gap-2">
              <Each of={COMPRESSION_TIERS} key={(o) => o.id}>
                {(opt) => (
                  <GlassPanel
                    role="button"
                    elevation={settings().defaultCompression === opt().id ? "strong" : "subtle"}
                    onPress={() => updateSettings({ defaultCompression: opt().id })}
                    class="flex-1 py-2.5 rounded-2xl items-center"
                    style={
                      settings().defaultCompression === opt().id
                        ? { borderColor: token("primary"), borderWidth: 1.5 }
                        : undefined
                    }
                  >
                    <Text class="text-xs font-bold text-foreground">{opt().label}</Text>
                  </GlassPanel>
                )}
              </Each>
            </View>
          </View>

          <View class="flex-row items-center justify-between pt-2.5 border-t border-glass-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-semibold text-foreground">Auto-Detect Document Edges</Text>
              <Text class="text-xs text-muted-foreground">
                Automatically locate 4 corners on new imports
              </Text>
            </View>
            <Switch
              checked={settings().autoEdgeDetect}
              onChange={(e) => updateSettings({ autoEdgeDetect: e.checked })}
              trackClass="w-11 h-6 rounded-full bg-muted checked:bg-primary p-0.5 justify-center"
              thumbClass="w-5 h-5 rounded-full bg-card checked:translate-x-5 transition-transform"
            />
          </View>

          <View class="flex-row items-center justify-between pt-2.5 border-t border-glass-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-semibold text-foreground">Stamp Date & Time by Default</Text>
              <Text class="text-xs text-muted-foreground">
                Useful for field receipts and compliance logs
              </Text>
            </View>
            <Switch
              checked={settings().addTimestampByDefault}
              onChange={(e) => updateSettings({ addTimestampByDefault: e.checked })}
              trackClass="w-11 h-6 rounded-full bg-muted checked:bg-primary p-0.5 justify-center"
              thumbClass="w-5 h-5 rounded-full bg-card checked:translate-x-5 transition-transform"
            />
          </View>
        </GlassPanel>

        {/* Saved Signatures */}
        <GlassPanel elevation="regular" class="p-4 rounded-[24px] gap-3">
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
          <View class="gap-2">
            <Each of={signatures()} key={(s) => s.id}>
              {(sig) => (
                <GlassPanel
                  elevation="subtle"
                  class="flex-row items-center justify-between px-3.5 py-2.5 rounded-2xl"
                >
                  <View class="flex-row items-center gap-2.5">
                    <Icon name="sign" size={18} color={token("primary")} />
                    <Text class="text-xs font-semibold text-foreground">{sig().name}</Text>
                  </View>
                  <View
                    role="button"
                    onPress={() => deleteSignature(sig().id)}
                    class="p-1.5 rounded-lg active:opacity-70"
                  >
                    <Icon name="trash" size={15} color={token("destructive")} />
                  </View>
                </GlassPanel>
              )}
            </Each>
          </View>
        </GlassPanel>

        {/* Local Vault & Backup */}
        <GlassPanel elevation="regular" class="p-4 rounded-[24px] gap-3">
          <Text class="text-sm font-bold text-foreground">Local Vault & Backup</Text>
          <Text class="text-xs text-muted-foreground">
            No login or cloud account needed. Your scans stay strictly on this device; export or restore a JSON vault anytime.
          </Text>
          <View class="flex-row flex-wrap gap-2">
            <AppButton label="Export Backup" size="sm" icon="download" onPress={() => exportLocalBackup()} />
            <AppButton label="Import Backup" size="sm" variant="secondary" icon="upload" onPress={() => importFilesFromDevice()} />
            <AppButton label="Load Sample Docs" size="sm" variant="outline" icon="sparkles" onPress={() => seedDemoDocuments()} />
            <AppButton label="Clear Vault" size="sm" variant="ghost" icon="trash" onPress={() => clearAllDocuments()} />
          </View>
        </GlassPanel>

        {/* Platform & Engine Info */}
        <GlassPanel elevation="subtle" class="p-4 rounded-2xl gap-1.5">
          <Text class="text-xs font-bold text-foreground">Built with Native Shell (nsh) + Rust</Text>
          <Text class="text-xs text-muted-foreground">
            Single Liquid Glass TSX codebase targeting Web, iOS, Android, macOS, Windows, and Linux with native Rust CV (leafscan-cv) and zero-bloat on-demand OCR.
          </Text>
        </GlassPanel>
      </View>
    </Scroll>
  );
}
