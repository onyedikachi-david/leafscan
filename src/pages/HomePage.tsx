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
  updateSettings,
} from "../store";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, inputTextStyle, SectionHeader, ToolTile } from "../ui/Primitives";

export function HomePage() {
  const recents = () => filteredDocuments().slice(0, 8);

  return (
    <Scroll class="flex-1 bg-transparent" contentStyle={{ paddingBottom: 112 }}>
      <View class="px-4 pt-4 gap-4">
        {/* Solid Glass Search Field & Quick Controls */}
        <View class="flex-row items-center gap-2.5">
          <GlassPanel
            elevation="control"
            class="flex-1 flex-row items-center gap-2.5 px-4 h-11 rounded-xl"
          >
            <Icon name="search" size={17} color={token("muted-foreground")} />
            <Input
              value={searchQuery()}
              onChange={(e) => setSearchQuery(e.value)}
              placeholder="Search docs, tags, or OCR text..."
              class="flex-1 text-sm text-foreground bg-transparent"
              style={inputTextStyle({ backgroundColor: "transparent" })}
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
            elevation="control"
            accessibilityLabel="Switch Solid Glass theme"
            onPress={() =>
              updateSettings({ themeMode: settings().themeMode === "dark" ? "light" : "dark" })
            }
            class="w-11 h-11 rounded-xl items-center justify-center"
          >
            <Icon
              name={settings().themeMode === "dark" ? "sun" : "moon"}
              size={18}
              color={token("foreground")}
            />
          </GlassPanel>

          <GlassPanel
            role="button"
            elevation="control"
            accessibilityLabel="Export local backup"
            onPress={() => exportLocalBackup()}
            class="w-11 h-11 rounded-xl items-center justify-center"
          >
            <Icon name="shield" size={18} color={token("foreground")} />
          </GlassPanel>

          <GlassPanel
            role="button"
            elevation="control"
            accessibilityLabel="What is new in Leafscan"
            onPress={() => openModal({ type: "whats-new" })}
            class="px-3.5 h-11 rounded-xl flex-row items-center gap-1.5"
          >
            <Icon name="leaf" size={16} color={token("pill-emerald-fg")} />
            <Text class="text-xs font-bold text-foreground">OSS</Text>
          </GlassPanel>
        </View>

        {/* Quick-Action Bento Card */}
        <GlassPanel elevation="regular" class="p-3 rounded-[20px]">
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
              <GlassPanel elevation="regular" class="items-center justify-center py-14 px-6 rounded-[20px]">
                <View
                  class="w-18 h-22 rounded-[14px] border border-dashed border-border items-center justify-center mb-4"
                  style={{ backgroundColor: token("muted") }}
                >
                  <Icon name="files" size={30} color={token("muted-foreground")} />
                </View>
                <Text class="text-sm font-semibold text-muted-foreground mb-4">
                  {searchQuery() ? "No matching documents found" : "No scanned documents yet"}
                </Text>
                <View class="flex-row items-center gap-3 flex-wrap justify-center">
                  <AppButton
                    testID="empty-scan-btn"
                    label="Scan Document"
                    variant="primary"
                    icon="camera"
                    onPress={() => openCaptureFlow()}
                  />
                  <AppButton
                    label="Import Photos"
                    variant="secondary"
                    icon="image"
                    onPress={() => launchTool("import-images")}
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
        </View>
      </View>
    </Scroll>
  );
}
