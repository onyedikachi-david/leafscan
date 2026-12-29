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
  seedDemoDocuments,
  settings,
  signatures,
  totalPageCount,
  totalStorageBytes,
  updateSettings,
} from "../store";
import type { CompressionTier, FilterPreset, PdfPageSize } from "../types";
import { Icon } from "../ui/Icons";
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
    <Scroll class="flex-1 bg-background" contentStyle={{ paddingBottom: 100 }}>
      <View class="px-4 pt-5 gap-4">
        {/* Hero Card: Open Source & Privacy-First (replacing CamScanner ads/paywall!) */}
        <View class="p-5 rounded-2xl bg-card border border-border gap-4">
          <View class="flex-row items-center gap-3.5">
            <View class="w-13 h-13 rounded-2xl bg-primary items-center justify-center">
              <Icon name="leaf" size={28} color={token("primary-foreground")} />
            </View>
            <View class="flex-1 gap-0.5">
              <View class="flex-row items-center gap-2">
                <Text class="text-lg font-bold text-foreground">Leafscan</Text>
                <BadgePill label="Apache-2.0" tone="emerald" />
              </View>
              <Text class="text-xs text-muted-foreground">
                Open-source document scanner built with Native Shell (nsh). 100% local, zero watermarks, zero ads.
              </Text>
            </View>
          </View>

          {/* 3-stat strip (replaces Cloud / Tasks / C-points) */}
          <View class="flex-row gap-2.5">
            <View class="flex-1 p-3 rounded-xl bg-background border border-border items-center">
              <Text class="text-lg font-bold text-foreground">{documents().length}</Text>
              <Text class="text-[11px] text-muted-foreground">Documents</Text>
            </View>
            <View class="flex-1 p-3 rounded-xl bg-background border border-border items-center">
              <Text class="text-lg font-bold text-foreground">{totalPageCount()}</Text>
              <Text class="text-[11px] text-muted-foreground">Scanned Pages</Text>
            </View>
            <View class="flex-1 p-3 rounded-xl bg-background border border-border items-center">
              <Text class="text-lg font-bold text-primary">{formatBytes(totalStorageBytes())}</Text>
              <Text class="text-[11px] text-muted-foreground">Local Vault</Text>
            </View>
          </View>
        </View>

        {/* Appearance */}
        <View class="p-4 rounded-2xl bg-card border border-border gap-3">
          <Text class="text-sm font-bold text-foreground">Appearance</Text>
          <View class="flex-row gap-2.5">
            <View
              role="button"
              testID="theme-light-btn"
              onPress={() => updateSettings({ themeMode: "light" })}
              class={`flex-1 flex-row items-center justify-center gap-2 py-2.5 rounded-xl border ${
                settings().themeMode === "light"
                  ? "bg-accent border-primary"
                  : "bg-background border-border"
              }`}
            >
              <Icon name="sun" size={17} color={token("primary")} />
              <Text class="text-xs font-semibold text-foreground">Light Paper</Text>
            </View>
            <View
              role="button"
              testID="theme-dark-btn"
              onPress={() => updateSettings({ themeMode: "dark" })}
              class={`flex-1 flex-row items-center justify-center gap-2 py-2.5 rounded-xl border ${
                settings().themeMode === "dark"
                  ? "bg-accent border-primary"
                  : "bg-background border-border"
              }`}
            >
              <Icon name="moon" size={17} color={token("primary")} />
              <Text class="text-xs font-semibold text-foreground">Dark Studio</Text>
            </View>
          </View>
        </View>

        {/* Scan & PDF Defaults */}
        <View class="p-4 rounded-2xl bg-card border border-border gap-4">
          <Text class="text-sm font-bold text-foreground">Scan & PDF Preferences</Text>

          <View class="gap-2">
            <Text class="text-xs font-medium text-muted-foreground">Default Enhancement Filter</Text>
            <View class="flex-row flex-wrap gap-2">
              <Each of={FILTER_OPTIONS} key={(o) => o.id}>
                {(opt) => (
                  <View
                    role="button"
                    onPress={() => updateSettings({ defaultFilter: opt().id })}
                    class={`px-3 py-1.5 rounded-full border ${
                      settings().defaultFilter === opt().id
                        ? "bg-primary border-primary"
                        : "bg-background border-border"
                    }`}
                  >
                    <Text
                      class={`text-xs font-semibold ${
                        settings().defaultFilter === opt().id
                          ? "text-primary-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {opt().label}
                    </Text>
                  </View>
                )}
              </Each>
            </View>
          </View>

          <View class="gap-2">
            <Text class="text-xs font-medium text-muted-foreground">Default PDF Page Size</Text>
            <View class="flex-row gap-2">
              <Each of={PAGE_SIZES} key={(o) => o.id}>
                {(opt) => (
                  <View
                    role="button"
                    onPress={() => updateSettings({ defaultPageSize: opt().id })}
                    class={`flex-1 py-2 rounded-xl border items-center ${
                      settings().defaultPageSize === opt().id
                        ? "bg-accent border-primary"
                        : "bg-background border-border"
                    }`}
                  >
                    <Text class="text-xs font-semibold text-foreground">{opt().label}</Text>
                  </View>
                )}
              </Each>
            </View>
          </View>

          <View class="gap-2">
            <Text class="text-xs font-medium text-muted-foreground">Default PDF Compression</Text>
            <View class="flex-row gap-2">
              <Each of={COMPRESSION_TIERS} key={(o) => o.id}>
                {(opt) => (
                  <View
                    role="button"
                    onPress={() => updateSettings({ defaultCompression: opt().id })}
                    class={`flex-1 py-2 rounded-xl border items-center ${
                      settings().defaultCompression === opt().id
                        ? "bg-accent border-primary"
                        : "bg-background border-border"
                    }`}
                  >
                    <Text class="text-xs font-semibold text-foreground">{opt().label}</Text>
                  </View>
                )}
              </Each>
            </View>
          </View>

          <View class="flex-row items-center justify-between pt-2 border-t border-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-medium text-foreground">Auto-Detect Document Edges</Text>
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

          <View class="flex-row items-center justify-between pt-2 border-t border-border">
            <View class="flex-1 pr-3">
              <Text class="text-sm font-medium text-foreground">Stamp Date & Time by Default</Text>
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
        </View>

        {/* Saved Signatures */}
        <View class="p-4 rounded-2xl bg-card border border-border gap-3">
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
                <View class="flex-row items-center justify-between px-3.5 py-2.5 rounded-xl bg-background border border-border">
                  <View class="flex-row items-center gap-2.5">
                    <Icon name="sign" size={18} color={token("primary")} />
                    <Text class="text-xs font-semibold text-foreground">{sig().name}</Text>
                  </View>
                  <View
                    role="button"
                    onPress={() => deleteSignature(sig().id)}
                    class="p-1.5 rounded-lg active:bg-muted"
                  >
                    <Icon name="trash" size={15} color={token("destructive")} />
                  </View>
                </View>
              )}
            </Each>
          </View>
        </View>

        {/* Local Vault & Backup */}
        <View class="p-4 rounded-2xl bg-card border border-border gap-3">
          <Text class="text-sm font-bold text-foreground">Local Vault & Backup</Text>
          <Text class="text-xs text-muted-foreground">
            Your scans stay strictly on your device. Export an encrypted-ready JSON snapshot or restore anytime.
          </Text>
          <View class="flex-row flex-wrap gap-2">
            <AppButton label="Export Backup" size="sm" icon="download" onPress={() => exportLocalBackup()} />
            <AppButton label="Import Backup" size="sm" variant="secondary" icon="upload" onPress={() => importFilesFromDevice()} />
            <AppButton label="Load Sample Docs" size="sm" variant="outline" icon="sparkles" onPress={() => seedDemoDocuments()} />
            <AppButton label="Clear Vault" size="sm" variant="ghost" icon="trash" onPress={() => clearAllDocuments()} />
          </View>
        </View>

        {/* Platform & Build Info */}
        <View class="p-4 rounded-2xl bg-card border border-border gap-1.5">
          <Text class="text-xs font-bold text-foreground">Built with Native Shell (nsh)</Text>
          <Text class="text-xs text-muted-foreground">
            Single TSX codebase targeting Web, iOS, Android, macOS, Windows, and Linux. Licensed under Apache-2.0.
          </Text>
        </View>
      </View>
    </Scroll>
  );
}
