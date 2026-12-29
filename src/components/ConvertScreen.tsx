import { Image, Scroll, signal, Text, token, View } from "nsh";
import {
  closeScreen,
  convertDocumentToFormat,
  documents,
  formatDate,
  importAndConvertFromDevice,
  importAndConvertFromGallery,
  importImagesFromDevice,
  openScannerScreen,
  runDocumentTool,
} from "../store";
import type { ConvertFormat, ToolId } from "../types";
import { Icon, type IconName } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";

interface FormatMeta {
  id: ConvertFormat;
  shortBadge: string;
  label: string;
  title: string;
  subtitle: string;
  accent: string;
  icon: IconName;
}

const FORMATS: FormatMeta[] = [
  {
    id: "word",
    shortBadge: "W",
    label: "To Word",
    title: "To Word",
    subtitle: "Convert scanned documents and images into editable Word (.doc) files.",
    accent: "#2563eb",
    icon: "word",
  },
  {
    id: "excel",
    shortBadge: "X",
    label: "To Excel",
    title: "To Excel",
    subtitle: "Convert tables, receipts, and scans into editable Excel (.csv) spreadsheets.",
    accent: "#16a34a",
    icon: "excel",
  },
  {
    id: "pdf",
    shortBadge: "PDF",
    label: "To PDF",
    title: "To PDF",
    subtitle: "Compile single or multi-page scans into crisp, share-ready PDF 1.4 documents.",
    accent: "#dc2626",
    icon: "pdf",
  },
  {
    id: "jpg",
    shortBadge: "JPG",
    label: "To JPG",
    title: "To JPG",
    subtitle: "Export every scanned page as high-resolution JPEG images to share or save.",
    accent: "#d97706",
    icon: "image",
  },
  {
    id: "long-image",
    shortBadge: "IMG",
    label: "Long Image",
    title: "Long Image",
    subtitle: "Stitch all document pages seamlessly into one vertical scroll-friendly PNG.",
    accent: "#0d9488",
    icon: "long-image",
  },
  {
    id: "txt",
    shortBadge: "TXT",
    label: "To TXT",
    title: "To TXT",
    subtitle: "Extract clean plain text from your scans for notes, emails, or archiving.",
    accent: "#475569",
    icon: "text",
  },
];

/**
 * Full-screen Format Converter matching CamScanner's "To Excel / To Word / To PDF" screen:
 * - Top-right floating format switcher card
 * - "Create or Import" 2-column action grid (Scan, Gallery, Device)
 * - Vault document selector below (never silently picking documents()[0])
 */
export function ConvertScreen(props: { initialFormat: ConvertFormat }) {
  const format = signal<ConvertFormat>(props.initialFormat);
  const meta = () => FORMATS.find((f) => f.id === format()) ?? FORMATS[0];

  return (
    <View
      testID="convert-screen"
      class="bg-background"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 75,
      }}
    >
      {/* Top Bar */}
      <View
        class="flex-row items-center justify-between px-4 pb-2 bg-card border-b border-border"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 10px)" }}
      >
        <View
          role="button"
          testID="convert-back-btn"
          accessibilityLabel="Back"
          onPress={() => closeScreen()}
          activeStyle={{ opacity: 0.65 }}
          class="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon name="back" size={22} color={token("foreground")} />
        </View>
        <Text class="text-sm font-bold text-foreground">Format Converter</Text>
        <View style={{ width: 40 }} />
      </View>

      <Scroll class="flex-1" contentStyle={{ paddingBottom: 48 }}>
        {/* CamScanner Hero Header + Floating Format Switcher Card */}
        <View class="px-4 pt-5 pb-4 bg-card border-b border-border flex-row items-start justify-between gap-3">
          <View class="flex-1 gap-2 pt-1">
            <View class="flex-row items-center gap-2">
              <View
                class="w-9 h-9 rounded-[10px] items-center justify-center"
                style={{ backgroundColor: meta().accent, borderCurve: "continuous" }}
              >
                <Text class="text-xs font-extrabold" style={{ color: "#ffffff" }}>
                  {meta().shortBadge}
                </Text>
              </View>
              <Text class="text-2xl font-extrabold text-foreground">{meta().title}</Text>
            </View>
            <Text class="text-xs text-muted-foreground leading-5">
              {meta().subtitle}
            </Text>
          </View>

          {/* Compact Format Switcher Card (exact CamScanner top-right card!) */}
          <View
            class="rounded-[14px] p-1.5 gap-0.5"
            style={{
              width: 126,
              backgroundColor: token("muted"),
              borderWidth: 1,
              borderColor: token("border"),
              borderCurve: "continuous",
            }}
          >
            {FORMATS.map((f, idx) => {
              const active = () => format() === f.id;
              return (
                <View
                  role="button"
                  testID={`convert-fmt-${f.id}`}
                  onPress={() => format.set(f.id)}
                  activeStyle={{ opacity: 0.75 }}
                  class="flex-row items-center gap-2 px-2 py-1.5 rounded-[9px]"
                  style={{
                    backgroundColor: active() ? token("card") : "transparent",
                    borderCurve: "continuous",
                  }}
                >
                  <Text
                    class="text-[10px] font-bold"
                    style={{ color: active() ? f.accent : token("muted-foreground"), width: 12 }}
                  >
                    {idx + 1}
                  </Text>
                  <Text
                    class={`text-[11px] line-clamp-1 ${active() ? "font-bold text-foreground" : "font-medium text-muted-foreground"}`}
                  >
                    {f.label}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Create or Import Section (exact CamScanner 3-card layout: Scan | Gallery | Device) */}
        <View class="px-4 pt-5 gap-3">
          <Text class="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Create or Import
          </Text>

          <View class="flex-row flex-wrap gap-2.5">
            <View
              role="button"
              testID="convert-source-scan"
              onPress={() => {
                const targetFmt = format();
                openScannerScreen({ mode: "docs", convertAfter: targetFmt });
              }}
              activeStyle={{ opacity: 0.8, transform: [{ scale: 0.98 }] }}
              class="flex-row items-center gap-3 px-4 py-3.5 rounded-[14px] bg-card"
              style={{
                width: "48%",
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <View
                class="w-9 h-9 rounded-[10px] items-center justify-center"
                style={{ backgroundColor: "rgba(18,184,134,0.14)", borderCurve: "continuous" }}
              >
                <Icon name="camera" size={19} color="#12b886" />
              </View>
              <Text class="text-sm font-bold text-foreground">Scan</Text>
            </View>

            <View
              role="button"
              testID="convert-source-gallery"
              onPress={() => {
                const targetFmt = format();
                closeScreen();
                void importAndConvertFromGallery(targetFmt);
              }}
              activeStyle={{ opacity: 0.8, transform: [{ scale: 0.98 }] }}
              class="flex-row items-center gap-3 px-4 py-3.5 rounded-[14px] bg-card"
              style={{
                width: "48%",
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <View
                class="w-9 h-9 rounded-[10px] items-center justify-center"
                style={{ backgroundColor: "rgba(37,99,235,0.14)", borderCurve: "continuous" }}
              >
                <Icon name="image" size={19} color="#2563eb" />
              </View>
              <Text class="text-sm font-bold text-foreground">Gallery</Text>
            </View>

            <View
              role="button"
              testID="convert-source-device"
              onPress={() => {
                const targetFmt = format();
                closeScreen();
                void importAndConvertFromDevice(targetFmt);
              }}
              activeStyle={{ opacity: 0.8, transform: [{ scale: 0.98 }] }}
              class="flex-row items-center gap-3 px-4 py-3.5 rounded-[14px] bg-card"
              style={{
                width: "48%",
                borderWidth: 1,
                borderColor: token("border"),
                borderCurve: "continuous",
              }}
            >
              <View
                class="w-9 h-9 rounded-[10px] items-center justify-center"
                style={{ backgroundColor: "rgba(59,130,246,0.14)", borderCurve: "continuous" }}
              >
                <Icon name="device" size={19} color="#3b82f6" />
              </View>
              <Text class="text-sm font-bold text-foreground">Device</Text>
            </View>
          </View>
        </View>

        {/* Choose from Leafscan Vault */}
        <View class="px-4 pt-6 gap-3">
          <Text class="text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Select from Leafscan Vault ({documents().length})
          </Text>

          <If
            when={documents().length > 0}
            else={
              <GlassPanel elevation="regular" class="p-6 rounded-[18px] items-center gap-1.5">
                <Text class="text-sm font-semibold text-foreground">No saved documents yet</Text>
                <Text class="text-xs text-muted-foreground text-center">
                  Tap Scan, Gallery, or Device above to capture or import a document and convert it to {meta().label}.
                </Text>
              </GlassPanel>
            }
          >
            {() => (
              <View class="gap-2">
                <Each of={documents()} key={(d) => d.id}>
                  {(doc) => (
                    <View
                      role="button"
                      onPress={() => {
                        const targetFmt = format();
                        const docId = doc().id;
                        closeScreen();
                        void convertDocumentToFormat(docId, targetFmt);
                      }}
                      activeStyle={{ opacity: 0.8 }}
                      class="flex-row items-center gap-3.5 p-3 rounded-[16px] bg-card"
                      style={{
                        borderWidth: 1,
                        borderColor: token("border"),
                        borderCurve: "continuous",
                      }}
                    >
                      <Image
                        src={doc().pages[0]?.processedUrl || ""}
                        style={{
                          width: 44,
                          height: 56,
                          borderRadius: 8,
                          objectFit: "cover",
                          backgroundColor: token("muted"),
                        }}
                      />
                      <View class="flex-1 gap-0.5">
                        <Text class="text-sm font-bold text-foreground line-clamp-1">
                          {doc().title}
                        </Text>
                        <Text class="text-xs text-muted-foreground">
                          {doc().pages.length} {doc().pages.length === 1 ? "page" : "pages"} · {formatDate(doc().updatedAt)}
                        </Text>
                      </View>
                      <View
                        class="px-2.5 py-1 rounded-lg"
                        style={{ backgroundColor: meta().accent }}
                      >
                        <Text class="text-[11px] font-bold" style={{ color: "#ffffff" }}>
                          {meta().label}
                        </Text>
                      </View>
                    </View>
                  )}
                </Each>
              </View>
            )}
          </If>
        </View>
      </Scroll>
    </View>
  );
}

/**
 * Clean full-screen document chooser for tools that operate on an existing document
 * (Sign, Watermark, Extract Text, Compress PDF, Split PDF, Protect PDF, Print, etc.).
 */
export function SelectDocumentScreen(props: { tool: ToolId; title: string; subtitle: string }) {
  return (
    <View
      testID="select-doc-screen"
      class="bg-background"
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 75,
      }}
    >
      <View
        class="flex-row items-center gap-3 px-4 pb-3 border-b border-border bg-card"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}
      >
        <View
          role="button"
          accessibilityLabel="Back"
          onPress={() => closeScreen()}
          activeStyle={{ opacity: 0.65 }}
          class="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon name="back" size={22} color={token("foreground")} />
        </View>
        <View class="flex-1">
          <Text class="text-base font-bold text-foreground">{props.title}</Text>
          <Text class="text-xs text-muted-foreground">{props.subtitle}</Text>
        </View>
      </View>

      <Scroll class="flex-1" contentStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
        {/* Quick Create Options */}
        <View class="flex-row gap-2.5">
          <View
            role="button"
            onPress={() => openScannerScreen({ mode: props.tool === "extract-text" ? "ocr" : "docs" })}
            activeStyle={{ opacity: 0.8 }}
            class="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-[14px] bg-card"
            style={{ borderWidth: 1, borderColor: token("border"), borderCurve: "continuous" }}
          >
            <Icon name="camera" size={18} color="#12b886" />
            <Text class="text-xs font-bold text-foreground">Scan New</Text>
          </View>
          <View
            role="button"
            onPress={() => {
              closeScreen();
              void importImagesFromDevice();
            }}
            activeStyle={{ opacity: 0.8 }}
            class="flex-1 flex-row items-center justify-center gap-2 py-3 rounded-[14px] bg-card"
            style={{ borderWidth: 1, borderColor: token("border"), borderCurve: "continuous" }}
          >
            <Icon name="image" size={18} color="#2563eb" />
            <Text class="text-xs font-bold text-foreground">From Gallery</Text>
          </View>
        </View>

        <Text class="text-xs font-bold text-muted-foreground uppercase tracking-wider pt-2">
          Choose a Document ({documents().length})
        </Text>

        <If
          when={documents().length > 0}
          else={
            <GlassPanel elevation="regular" class="p-6 rounded-[18px] items-center gap-1.5">
              <Text class="text-sm font-semibold text-foreground">Your vault is empty</Text>
              <Text class="text-xs text-muted-foreground text-center">
                Scan a new page or import photos from your gallery first.
              </Text>
            </GlassPanel>
          }
        >
          {() => (
            <View class="gap-2">
              <Each of={documents()} key={(d) => d.id}>
                {(doc) => (
                  <View
                    role="button"
                    onPress={() => {
                      const docId = doc().id;
                      closeScreen();
                      void runDocumentTool(props.tool, docId);
                    }}
                    activeStyle={{ opacity: 0.8 }}
                    class="flex-row items-center gap-3.5 p-3 rounded-[16px] bg-card"
                    style={{ borderWidth: 1, borderColor: token("border"), borderCurve: "continuous" }}
                  >
                    <Image
                      src={doc().pages[0]?.processedUrl || ""}
                      style={{
                        width: 44,
                        height: 56,
                        borderRadius: 8,
                        objectFit: "cover",
                        backgroundColor: token("muted"),
                      }}
                    />
                    <View class="flex-1 gap-0.5">
                      <Text class="text-sm font-bold text-foreground line-clamp-1">
                        {doc().title}
                      </Text>
                      <Text class="text-xs text-muted-foreground">
                        {doc().pages.length} {doc().pages.length === 1 ? "page" : "pages"} · {formatDate(doc().updatedAt)}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={18} color={token("muted-foreground")} />
                  </View>
                )}
              </Each>
            </View>
          )}
        </If>
      </Scroll>
    </View>
  );
}
