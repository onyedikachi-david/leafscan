import { Scroll, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { DocumentCard } from "../components/DocumentCard";
import {
  exportLocalBackup,
  filteredDocuments,
  launchTool,
  openCaptureFlow,
  openModal,
  searchQuery,
  setActiveTab,
  setSearchQuery,
  settings,
  startScanFromSample,
  updateSettings,
} from "../store";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, SectionHeader, ToolTile } from "../ui/Primitives";

export function HomePage() {
  const recents = () => filteredDocuments().slice(0, 8);

  return (
    <Scroll class="flex-1 bg-transparent" contentStyle={{ paddingBottom: 112 }}>
      <View class="px-4 pt-4 gap-4">
        {/* Floating Liquid Glass Search Bar & Quick Controls */}
        <View class="flex-row items-center gap-2.5">
          <GlassPanel
            elevation="strong"
            class="flex-1 flex-row items-center gap-2.5 px-4 h-11 rounded-full"
          >
            <Icon name="search" size={17} color={token("muted-foreground")} />
            <Input
              value={searchQuery()}
              onChange={(e) => setSearchQuery(e.value)}
              placeholder="Search docs, tags, or OCR text..."
              class="flex-1 text-sm text-foreground bg-transparent"
            />
            <If when={searchQuery().length > 0}>
              {() => (
                <View role="button" onPress={() => setSearchQuery("")} class="p-1">
                  <Icon name="close" size={14} color={token("muted-foreground")} />
                </View>
              )}
            </If>
          </GlassPanel>

          <GlassPanel
            role="button"
            elevation="regular"
            accessibilityLabel="Switch Liquid Glass theme"
            onPress={() =>
              updateSettings({ themeMode: settings().themeMode === "dark" ? "light" : "dark" })
            }
            class="w-11 h-11 rounded-full items-center justify-center"
          >
            <Icon
              name={settings().themeMode === "dark" ? "sun" : "moon"}
              size={18}
              color={token("primary")}
            />
          </GlassPanel>

          <GlassPanel
            role="button"
            elevation="regular"
            accessibilityLabel="Export local backup"
            onPress={() => exportLocalBackup()}
            class="w-11 h-11 rounded-full items-center justify-center"
          >
            <Icon name="shield" size={18} color={token("pill-blue-fg")} />
          </GlassPanel>

          <GlassPanel
            role="button"
            elevation="regular"
            accessibilityLabel="What is new in Leafscan"
            onPress={() => openModal({ type: "whats-new" })}
            class="px-3.5 h-11 rounded-full flex-row items-center gap-1.5"
          >
            <Icon name="leaf" size={16} color={token("primary")} />
            <Text class="text-xs font-bold text-primary">OSS</Text>
          </GlassPanel>
        </View>

        {/* Sculpted Liquid Glass Quick-Action Bento */}
        <GlassPanel elevation="regular" class="p-3 rounded-[26px]">
          <View class="flex-row flex-wrap">
            <ToolTile
              testID="home-smart-scan"
              label="Smart Scan"
              icon="scan"
              tone="emerald"
              onPress={() => launchTool("smart-scan")}
            />
            <ToolTile
              testID="home-pdf-tools"
              label="PDF Tools"
              icon="pdf"
              tone="coral"
              onPress={() => launchTool("merge-files")}
            />
            <ToolTile
              testID="home-import-images"
              label="Import Images"
              icon="image"
              tone="emerald"
              onPress={() => launchTool("import-images")}
            />
            <ToolTile
              testID="home-import-files"
              label="Import Files"
              icon="folder"
              tone="blue"
              onPress={() => launchTool("import-files")}
            />
            <ToolTile
              testID="home-id-cards"
              label="ID Cards"
              icon="id-card"
              tone="emerald"
              onPress={() => launchTool("id-cards")}
            />
            <ToolTile
              testID="home-extract-text"
              label="Extract Text"
              icon="ocr"
              tone="emerald"
              onPress={() => launchTool("extract-text")}
            />
            <ToolTile
              testID="home-sign-doc"
              label="Sign Doc"
              icon="sign"
              tone="cyan"
              onPress={() => launchTool("sign")}
            />
            <ToolTile
              testID="home-all-tools"
              label="All"
              icon="grid"
              tone="blue"
              onPress={() => setActiveTab("tools")}
            />
          </View>
        </GlassPanel>

        {/* Recents Section */}
        <View class="pt-1">
          <SectionHeader
            title="Recents"
            actionLabel="View All"
            onAction={() => setActiveTab("files")}
          />

          <If
            when={recents().length > 0}
            else={
              <GlassPanel elevation="regular" class="items-center justify-center py-14 px-6 rounded-[26px]">
                <View class="w-20 h-24 rounded-2xl border border-dashed border-primary/40 bg-glass-subtle items-center justify-center mb-4">
                  <Icon name="files" size={32} color={token("primary")} />
                </View>
                <Text class="text-sm font-semibold text-muted-foreground mb-4">
                  {searchQuery() ? "No matching documents found" : "No Recent File"}
                </Text>
                <View class="flex-row items-center gap-3 flex-wrap justify-center">
                  <AppButton
                    testID="empty-scan-btn"
                    label="Scan new docs"
                    variant="outline"
                    icon="camera"
                    onPress={() => openCaptureFlow()}
                  />
                  <AppButton
                    label="Try Sample Scan"
                    variant="secondary"
                    icon="sparkles"
                    onPress={() => startScanFromSample("invoice")}
                  />
                </View>
              </GlassPanel>
            }
          >
            {() => (
              <View class="gap-2.5">
                <Each of={recents()} key={(d) => d.id}>
                  {(doc) => <DocumentCard doc={doc()} layout="list" />}
                </Each>
              </View>
            )}
          </If>

          {/* Local-First Zero-Login Glass Banner */}
          <GlassPanel
            elevation="subtle"
            class="mt-5 p-4 rounded-2xl flex-row items-center justify-between gap-3"
          >
            <View class="flex-1 gap-0.5">
              <Text class="text-xs font-bold text-primary">NO LOGIN · 100% LOCAL VAULT</Text>
              <Text class="text-xs text-muted-foreground">
                Zero accounts, zero watermarks, zero ads — offline homography dewarp, OCR & PDF 1.4 export.
              </Text>
            </View>
            <AppButton
              label="Sample Scan"
              size="sm"
              variant="secondary"
              icon="sparkles"
              onPress={() => openCaptureFlow()}
            />
          </GlassPanel>
        </View>
      </View>
    </Scroll>
  );
}
