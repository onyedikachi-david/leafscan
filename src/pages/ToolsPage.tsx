import { Scroll, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { launchTool, openModal } from "../store";
import type { ToolId } from "../types";
import type { IconName } from "../ui/Icons";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { inputTextStyle, type PillTone, ToolTile } from "../ui/Primitives";

type CategoryId = "all" | "scan" | "import" | "convert" | "edit" | "utilities";

interface ToolDef {
  id: ToolId;
  label: string;
  icon: IconName;
  tone: PillTone;
  badge?: string;
}

const TOOL_SECTIONS: { id: Exclude<CategoryId, "all">; title: string; items: ToolDef[] }[] = [
  {
    id: "scan",
    title: "Scan",
    items: [
      { id: "id-cards", label: "ID Cards", icon: "id-card", tone: "emerald" },
      { id: "extract-text", label: "Extract Text", icon: "ocr", tone: "emerald" },
      { id: "id-photo", label: "ID Photo", icon: "me", tone: "blue" },
      { id: "formula", label: "Formula", icon: "formula", tone: "emerald" },
      { id: "book", label: "Book", icon: "book", tone: "cyan" },
      { id: "slides", label: "Slides", icon: "slides", tone: "coral" },
      { id: "whiteboard", label: "Whiteboard", icon: "whiteboard", tone: "cyan" },
      { id: "timestamp", label: "Timestamp", icon: "clock", tone: "blue" },
      { id: "batch-scan", label: "Batch Scan", icon: "scan", tone: "emerald", badge: "New" },
    ],
  },
  {
    id: "import",
    title: "Import",
    items: [
      { id: "import-images", label: "Import Images", icon: "image", tone: "emerald" },
      { id: "import-files", label: "Import Files", icon: "folder", tone: "blue" },
    ],
  },
  {
    id: "convert",
    title: "Convert",
    items: [
      { id: "to-word", label: "To Word", icon: "word", tone: "blue" },
      { id: "to-excel", label: "To Excel", icon: "excel", tone: "emerald" },
      { id: "to-txt", label: "To Text", icon: "text", tone: "amber" },
      { id: "pdf-to-images", label: "PDF to Images", icon: "image", tone: "emerald" },
      { id: "pdf-to-long-image", label: "PDF to Long Image", icon: "long-image", tone: "cyan" },
    ],
  },
  {
    id: "edit",
    title: "Edit",
    items: [
      { id: "sign", label: "Sign", icon: "sign", tone: "emerald" },
      { id: "watermark", label: "Add Watermark", icon: "watermark", tone: "blue" },
      { id: "smart-erase", label: "Smart Erase", icon: "eraser", tone: "emerald" },
      { id: "restore-photo", label: "Enhance & Crop", icon: "sparkles", tone: "coral" },
      { id: "merge-files", label: "Merge Files", icon: "merge", tone: "cyan" },
      { id: "extract-pages", label: "Extract PDF Pages", icon: "extract", tone: "blue" },
      { id: "reorder-pages", label: "Reorder Pages", icon: "reorder", tone: "blue" },
      { id: "lock-pdf", label: "Lock", icon: "lock", tone: "emerald" },
      { id: "compress-pdf", label: "Compress", icon: "compress", tone: "blue" },
    ],
  },
  {
    id: "utilities",
    title: "Utilities",
    items: [
      { id: "qr-scan", label: "Scan Code", icon: "qr", tone: "emerald" },
      { id: "print", label: "Print", icon: "print", tone: "cyan" },
      { id: "backup", label: "Export Backup", icon: "shield", tone: "blue" },
    ],
  },
];

const CATEGORIES: { id: CategoryId; label: string }[] = [
  { id: "all", label: "All" },
  { id: "scan", label: "Scan" },
  { id: "import", label: "Import" },
  { id: "convert", label: "Convert" },
  { id: "edit", label: "Edit" },
  { id: "utilities", label: "Utilities" },
];

export function ToolsPage() {
  const activeCat = signal<CategoryId>("all");
  const showSearch = signal(false);
  const query = signal("");

  const visibleSections = () => {
    const q = query().trim().toLowerCase();
    const cat = activeCat();
    return TOOL_SECTIONS.filter((sec) => cat === "all" || sec.id === cat)
      .map((sec) => ({
        ...sec,
        items: q ? sec.items.filter((i) => i.label.toLowerCase().includes(q)) : sec.items,
      }))
      .filter((sec) => sec.items.length > 0);
  };

  return (
    <View class="flex-1 bg-transparent">
      {/* Floating Liquid Glass Header */}
      <View class="px-4 pt-4 pb-2 gap-3">
        <View class="flex-row items-center justify-between">
          <Text class="text-2xl font-bold text-foreground">Tools</Text>
          <View class="flex-row items-center gap-2">
            <GlassPanel
              role="button"
              elevation="control"
              onPress={() => openModal({ type: "whats-new" })}
              class="flex-row items-center gap-1.5 px-3.5 py-2 rounded-xl"
            >
              <Icon name="leaf" size={14} color={token("pill-emerald-fg")} />
              <Text class="text-xs font-bold text-foreground">What's New</Text>
            </GlassPanel>
            <GlassPanel
              role="button"
              elevation="control"
              accessibilityLabel="Search tools"
              onPress={() => {
                showSearch.update((v) => !v);
                if (!showSearch()) query.set("");
              }}
              class="w-9 h-9 rounded-xl items-center justify-center"
            >
              <Icon name="search" size={17} color={token("foreground")} />
            </GlassPanel>
          </View>
        </View>

        <If when={showSearch()}>
          {() => (
            <GlassPanel elevation="control" class="flex-row items-center gap-2 px-4 h-10 rounded-xl">
              <Icon name="search" size={15} color={token("muted-foreground")} />
              <Input
                value={query()}
                onChange={(e) => query.set(e.value)}
                placeholder="Filter tools (e.g. Watermark, Merge, Sign)..."
                class="flex-1 text-sm text-foreground bg-transparent"
                style={inputTextStyle({ backgroundColor: "transparent" })}
              />
            </GlassPanel>
          )}
        </If>

        {/* Category Strip */}
        <Scroll horizontal scrollbar={false}>
          <View class="flex-row items-center gap-2 py-0.5">
            <Each of={CATEGORIES} key={(c) => c.id}>
              {(cat) => (
                <GlassPanel
                  role="button"
                  testID={`tools-cat-${cat().id}`}
                  elevation={activeCat() === cat().id ? "strong" : "control"}
                  onPress={() => activeCat.set(cat().id)}
                  class="px-4 py-1.5 rounded-full"
                  style={
                    activeCat() === cat().id
                      ? { backgroundColor: token("primary"), borderColor: token("primary") }
                      : undefined
                  }
                >
                  <Text
                    class={`text-xs font-bold ${
                      activeCat() === cat().id ? "text-primary-foreground" : "text-foreground"
                    }`}
                  >
                    {cat().label}
                  </Text>
                </GlassPanel>
              )}
            </Each>
          </View>
        </Scroll>
      </View>

      <Scroll class="flex-1 px-4 pt-2" contentStyle={{ paddingBottom: 112 }}>
        <View class="gap-4">
          <Each of={visibleSections()} key={(s) => s.id}>
            {(section) => (
              <GlassPanel elevation="regular" class="p-4 rounded-[20px]">
                <Text class="text-sm font-bold text-foreground mb-2 px-1">{section().title}</Text>
                <View class="flex-row flex-wrap">
                  <Each of={section().items} key={(item) => item.id}>
                    {(item) => (
                      <ToolTile
                        testID={`tool-${item().id}`}
                        label={item().label}
                        icon={item().icon}
                        tone={item().tone}
                        badge={item().badge}
                        onPress={() => launchTool(item().id)}
                      />
                    )}
                  </Each>
                </View>
              </GlassPanel>
            )}
          </Each>
        </View>
      </Scroll>
    </View>
  );
}
