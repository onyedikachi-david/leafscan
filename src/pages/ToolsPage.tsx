import { Scroll, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { launchTool, openModal } from "../store";
import type { ToolId } from "../types";
import type { IconName } from "../ui/Icons";
import { Icon } from "../ui/Icons";
import { type PillTone, ToolTile } from "../ui/Primitives";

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
    <View class="flex-1 bg-background">
      {/* Header matching CamScanner Tools */}
      <View class="bg-card border-b border-border px-4 pt-4">
        <View class="flex-row items-center justify-between mb-3">
          <Text class="text-xl font-bold text-foreground">Tools</Text>
          <View class="flex-row items-center gap-2">
            <View
              role="button"
              onPress={() => openModal({ type: "whats-new" })}
              class="flex-row items-center gap-1.5 px-3 py-1.5 rounded-full bg-pill-emerald active:opacity-80"
            >
              <Icon name="leaf" size={14} color={token("pill-emerald-fg")} />
              <Text class="text-xs font-semibold text-pill-emerald-fg">What's New</Text>
            </View>
            <View
              role="button"
              accessibilityLabel="Search tools"
              onPress={() => {
                showSearch.update((v) => !v);
                if (!showSearch()) query.set("");
              }}
              class="w-9 h-9 rounded-full bg-muted items-center justify-center active:opacity-75"
            >
              <Icon name="search" size={17} color={token("foreground")} />
            </View>
          </View>
        </View>

        <If when={showSearch()}>
          {() => (
            <View class="flex-row items-center gap-2 px-3.5 h-9 mb-3 rounded-full bg-input">
              <Icon name="search" size={15} color={token("muted-foreground")} />
              <Input
                value={query()}
                onChange={(e) => query.set(e.value)}
                placeholder="Filter tools (e.g. Watermark, Merge, Sign)..."
                class="flex-1 text-sm text-foreground bg-transparent"
              />
            </View>
          )}
        </If>

        {/* Category Tabs */}
        <Scroll horizontal scrollbar={false}>
          <View class="flex-row items-center gap-5">
            <Each of={CATEGORIES} key={(c) => c.id}>
              {(cat) => (
                <View
                  role="button"
                  testID={`tools-cat-${cat().id}`}
                  onPress={() => activeCat.set(cat().id)}
                  class="items-center pb-2.5"
                >
                  <Text
                    class={`text-sm font-semibold ${
                      activeCat() === cat().id ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {cat().label}
                  </Text>
                  <View
                    class="mt-1.5 rounded-full"
                    style={{
                      height: 3,
                      width: 24,
                      backgroundColor: activeCat() === cat().id ? token("primary") : "transparent",
                    }}
                  />
                </View>
              )}
            </Each>
          </View>
        </Scroll>
      </View>

      <Scroll class="flex-1 px-4 pt-4" contentStyle={{ paddingBottom: 100 }}>
        <View class="gap-5">
          <Each of={visibleSections()} key={(s) => s.id}>
            {(section) => (
              <View class="p-4 rounded-2xl bg-card border border-border">
                <Text class="text-sm font-bold text-foreground mb-2">{section().title}</Text>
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
              </View>
            )}
          </Each>
        </View>
      </Scroll>
    </View>
  );
}
