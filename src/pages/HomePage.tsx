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
  startScanFromSample,
} from "../store";
import { Icon } from "../ui/Icons";
import { AppButton, SectionHeader, ToolTile } from "../ui/Primitives";

export function HomePage() {
  const recents = () => filteredDocuments().slice(0, 8);

  return (
    <Scroll class="flex-1 bg-background" contentStyle={{ paddingBottom: 104 }}>
      {/* Top Bar: Search + Local-First Shield + Open Source Badge */}
      <View class="px-4 pt-4 pb-3 bg-card border-b border-border">
        <View class="flex-row items-center gap-2.5">
          <View class="flex-1 flex-row items-center gap-2 px-3.5 h-10 rounded-full bg-input">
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
          </View>

          <View
            role="button"
            accessibilityLabel="Export local backup"
            onPress={() => exportLocalBackup()}
            class="w-10 h-10 rounded-full bg-pill-blue items-center justify-center active:opacity-80"
          >
            <Icon name="shield" size={19} color={token("pill-blue-fg")} />
          </View>

          <View
            role="button"
            accessibilityLabel="What is new in Leafscan"
            onPress={() => openModal({ type: "whats-new" })}
            class="px-3 h-10 rounded-full bg-pill-emerald flex-row items-center gap-1.5 active:opacity-80"
          >
            <Icon name="leaf" size={16} color={token("pill-emerald-fg")} />
            <Text class="text-xs font-bold text-pill-emerald-fg">OSS</Text>
          </View>
        </View>

        {/* 2x4 Quick Action Grid matching CamScanner Home */}
        <View class="flex-row flex-wrap mt-3">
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
      </View>

      {/* Recents Section */}
      <View class="px-4 pt-5">
        <SectionHeader
          title="Recents"
          actionLabel="View All"
          onAction={() => setActiveTab("files")}
        />

        <If
          when={recents().length > 0}
          else={
            <View class="items-center justify-center py-14 px-6 rounded-2xl bg-card border border-border">
              <View class="w-20 h-24 rounded-xl border border-dashed border-border bg-background items-center justify-center mb-4">
                <Icon name="files" size={32} color={token("primary")} />
              </View>
              <Text class="text-sm font-medium text-muted-foreground mb-4">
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
            </View>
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

        {/* Privacy-first Open Source Strip */}
        <View class="mt-6 p-4 rounded-2xl bg-card border border-border flex-row items-center justify-between gap-3">
          <View class="flex-1 gap-0.5">
            <Text class="text-xs font-bold text-primary">100% LOCAL & OPEN SOURCE</Text>
            <Text class="text-xs text-muted-foreground">
              Zero watermarks, zero ads, and offline perspective dewarp + PDF 1.4 export.
            </Text>
          </View>
          <AppButton
            label="Sample Scan"
            size="sm"
            variant="secondary"
            icon="sparkles"
            onPress={() => openCaptureFlow()}
          />
        </View>
      </View>
    </Scroll>
  );
}
