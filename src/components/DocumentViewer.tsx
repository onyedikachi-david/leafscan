import { Image, Scroll, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import {
  activeDocument,
  closeDocument,
  deleteDocument,
  deletePage,
  docTotalBytes,
  exportDocAsImages,
  exportDocAsLongImage,
  exportDocAsPdf,
  exportDocConverted,
  folders,
  formatBytes,
  moveDocumentToFolder,
  openCaptureFlow,
  openEditorForExistingPage,
  openModal,
  printDoc,
  quickRotatePage,
  renameDocument,
} from "../store";
import { Icon, type IconName } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, BadgePill, inputTextStyle } from "../ui/Primitives";

export function DocumentViewer() {
  const doc = () => activeDocument();
  const pageIdx = signal(0);
  const editingTitle = signal(false);
  const titleDraft = signal("");
  const showMoreMenu = signal(false);

  const safePageIdx = () => {
    const d = doc();
    if (!d || d.pages.length === 0) return 0;
    return Math.min(pageIdx(), d.pages.length - 1);
  };

  const currentPage = () => doc()?.pages[safePageIdx()] ?? null;

  const toolItems: { label: string; icon: IconName; onPress: () => void }[] = [
    {
      label: "Crop & Filter",
      icon: "crop",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d && p) openEditorForExistingPage(d.id, p.id);
      },
    },
    {
      label: "Rotate",
      icon: "rotate",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d && p) quickRotatePage(d.id, p.id);
      },
    },
    {
      label: "Sign",
      icon: "sign",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d && p) openModal({ type: "signature", docId: d.id, pageId: p.id });
      },
    },
    {
      label: "Watermark",
      icon: "watermark",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d) openModal({ type: "watermark", docId: d.id, pageId: p?.id });
      },
    },
    {
      label: "Smart Erase",
      icon: "eraser",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d && p) openModal({ type: "smart-erase", docId: d.id, pageId: p.id });
      },
    },
    {
      label: "OCR Text",
      icon: "ocr",
      onPress: () => {
        const d = doc();
        const p = currentPage();
        if (d && p) openModal({ type: "ocr", docId: d.id, pageId: p.id });
      },
    },
    {
      label: "Pages",
      icon: "reorder",
      onPress: () => {
        const d = doc();
        if (d) openModal({ type: "extract-reorder", docId: d.id, initialMode: "reorder" });
      },
    },
    {
      label: "Compress",
      icon: "compress",
      onPress: () => {
        const d = doc();
        if (d) openModal({ type: "compress", docId: d.id });
      },
    },
    {
      label: "Lock PIN",
      icon: "lock",
      onPress: () => {
        const d = doc();
        if (d) openModal({ type: "lock", docId: d.id });
      },
    },
  ];

  return (
    <If when={Boolean(doc())}>
      {() => (
        <View
          testID="document-viewer"
          class="absolute inset-0 bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
          style={{ zIndex: 30 }}
        >
          {/* Floating Liquid Glass Top Header */}
          <View class="px-4 pt-3 pb-1">
            <GlassPanel
              elevation="floating"
              class="flex-row items-center justify-between px-3.5 py-2.5 rounded-full gap-3"
            >
              <GlassPanel
                role="button"
                elevation="subtle"
                testID="viewer-back-btn"
                onPress={() => {
                  editingTitle.set(false);
                  showMoreMenu.set(false);
                  closeDocument();
                }}
                class="w-9 h-9 rounded-full items-center justify-center"
              >
                <Icon name="back" size={18} color={token("foreground")} />
              </GlassPanel>

              <View class="flex-1">
                <If
                  when={editingTitle()}
                  else={
                    <View
                      role="button"
                      onPress={() => {
                        titleDraft.set(doc()?.title ?? "");
                        editingTitle.set(true);
                      }}
                      class="gap-0.5"
                    >
                      <Text class="text-sm font-bold text-foreground line-clamp-1">
                        {doc()?.title}
                      </Text>
                      <Text class="text-[11px] text-muted-foreground">
                        Page {safePageIdx() + 1} of {doc()?.pages.length ?? 0} ·{" "}
                        {formatBytes(doc() ? docTotalBytes(doc()!) : 0)}
                      </Text>
                    </View>
                  }
                >
                {() => (
                  <View class="flex-row items-center gap-2">
                    <Input
                      value={titleDraft()}
                      onChange={(e) => titleDraft.set(e.value)}
                      onSubmit={() => {
                        if (doc()) renameDocument(doc()!.id, titleDraft());
                        editingTitle.set(false);
                      }}
                      class="flex-1 h-9 px-3 rounded-lg bg-input text-sm text-foreground"
                      style={inputTextStyle()}
                    />
                    <AppButton
                      label="Save"
                      size="sm"
                      onPress={() => {
                        if (doc()) renameDocument(doc()!.id, titleDraft());
                        editingTitle.set(false);
                      }}
                    />
                  </View>
                )}
              </If>
            </View>

              <AppButton
                testID="viewer-export-pdf"
                label="PDF"
                size="sm"
                icon="download"
                onPress={() => doc() && exportDocAsPdf(doc()!.id)}
              />

              <GlassPanel
                role="button"
                elevation="subtle"
                onPress={() => showMoreMenu.update((v) => !v)}
                class="px-3.5 py-2 rounded-full"
              >
                <Text class="text-xs font-bold text-foreground">Export</Text>
              </GlassPanel>
            </GlassPanel>
          </View>

          {/* Expandable Liquid Glass Export & Folder Bar */}
          <If when={showMoreMenu()}>
            {() => (
              <View class="px-4 pt-2">
                <GlassPanel elevation="strong" class="p-3.5 rounded-2xl gap-3">
                  <View class="flex-row flex-wrap gap-2">
                    <AppButton
                      label="Long PNG"
                      size="sm"
                      variant="secondary"
                      icon="long-image"
                      onPress={() => doc() && exportDocAsLongImage(doc()!.id)}
                    />
                    <AppButton
                      label="Images"
                      size="sm"
                      variant="secondary"
                      icon="image"
                      onPress={() => doc() && exportDocAsImages(doc()!.id)}
                    />
                    <AppButton
                      label="Word (.doc)"
                      size="sm"
                      variant="secondary"
                      icon="word"
                      onPress={() => doc() && exportDocConverted(doc()!.id, "word")}
                    />
                    <AppButton
                      label="CSV"
                      size="sm"
                      variant="secondary"
                      icon="excel"
                      onPress={() => doc() && exportDocConverted(doc()!.id, "excel")}
                    />
                    <AppButton
                      label="Text (.txt)"
                      size="sm"
                      variant="secondary"
                      icon="text"
                      onPress={() => doc() && exportDocConverted(doc()!.id, "txt")}
                    />
                    <AppButton
                      label="Print"
                      size="sm"
                      variant="outline"
                      icon="print"
                      onPress={() => doc() && printDoc(doc()!.id)}
                    />
                    <AppButton
                      label="Delete Doc"
                      size="sm"
                      variant="danger"
                      icon="trash"
                      onPress={() => doc() && deleteDocument(doc()!.id)}
                    />
                  </View>

                  <View class="flex-row items-center gap-2 flex-wrap">
                    <Text class="text-xs font-semibold text-muted-foreground">Folder:</Text>
                    <View
                      role="button"
                      onPress={() => doc() && moveDocumentToFolder(doc()!.id, null)}
                      class={`px-3 py-1 rounded-full border ${
                        doc()?.folderId === null ? "bg-primary border-primary" : "bg-glass-subtle border-glass-border"
                      }`}
                    >
                      <Text
                        class={`text-xs font-semibold ${
                          doc()?.folderId === null ? "text-primary-foreground" : "text-foreground"
                        }`}
                      >
                        Root
                      </Text>
                    </View>
                    <Each of={folders()} key={(f) => f.id}>
                      {(f) => (
                        <View
                          role="button"
                          onPress={() => doc() && moveDocumentToFolder(doc()!.id, f().id)}
                          class={`px-3 py-1 rounded-full border ${
                            doc()?.folderId === f().id
                              ? "bg-primary border-primary"
                              : "bg-glass-subtle border-glass-border"
                          }`}
                        >
                          <Text
                            class={`text-xs font-semibold ${
                              doc()?.folderId === f().id ? "text-primary-foreground" : "text-foreground"
                            }`}
                          >
                            {f().name}
                          </Text>
                        </View>
                      )}
                    </Each>
                  </View>
                </GlassPanel>
              </View>
            )}
          </If>

          {/* Main Page Preview Stage */}
          <Scroll class="flex-1 bg-transparent" contentStyle={{ padding: 16, alignItems: "center", gap: 14 }}>
            <View class="w-full items-center" style={{ maxWidth: 620 }}>
              <GlassPanel elevation="regular" class="w-full rounded-[26px] p-3.5 items-center gap-2.5">
                <View class="w-full flex-row items-center justify-between px-1">
                  <View class="flex-row items-center gap-2">
                    <BadgePill label={(currentPage()?.filter ?? "magic").toUpperCase()} tone="emerald" />
                    <If when={Boolean(currentPage()?.watermark?.enabled)}>
                      {() => <BadgePill label="Watermarked" tone="blue" />}
                    </If>
                    <If when={Boolean(currentPage()?.signature)}>
                      {() => <BadgePill label="Signed" tone="cyan" />}
                    </If>
                  </View>
                  <If when={(doc()?.pages.length ?? 0) > 1}>
                    {() => (
                      <View
                        role="button"
                        onPress={() => {
                          const d = doc();
                          const p = currentPage();
                          if (d && p) deletePage(d.id, p.id);
                        }}
                        class="px-2 py-1 rounded-lg active:opacity-75"
                      >
                        <Text class="text-xs font-semibold text-destructive">Remove Page</Text>
                      </View>
                    )}
                  </If>
                </View>

                <If when={Boolean(currentPage()?.processedUrl)}>
                  {() => (
                    <Image
                      src={currentPage()!.processedUrl}
                      style={{
                        width: "100%",
                        height: 360,
                        objectFit: "contain",
                        borderRadius: 14,
                        backgroundColor: token("glass-subtle"),
                      }}
                    />
                  )}
                </If>
              </GlassPanel>

              {/* Multi-Page Thumbnail Strip + Add Page */}
              <View class="w-full mt-3">
                <Scroll horizontal scrollbar={false}>
                  <View class="flex-row items-center gap-2.5 py-1">
                    <Each of={doc()?.pages ?? []} key={(p) => p.id}>
                      {(p, idx) => (
                        <GlassPanel
                          role="button"
                          elevation="regular"
                          onPress={() => pageIdx.set(idx())}
                          class="p-1.5 rounded-2xl"
                          style={
                            safePageIdx() === idx()
                              ? { borderColor: token("primary"), borderWidth: 2 }
                              : undefined
                          }
                        >
                          <Image
                            src={p().processedUrl}
                            style={{ width: 52, height: 68, borderRadius: 9, objectFit: "cover" }}
                          />
                          <Text class="text-[10px] text-center font-bold text-muted-foreground mt-1">
                            {idx() + 1}
                          </Text>
                        </GlassPanel>
                      )}
                    </Each>

                    <GlassPanel
                      role="button"
                      testID="viewer-add-page"
                      elevation="subtle"
                      onPress={() => doc() && openCaptureFlow({ targetDocId: doc()!.id })}
                      class="w-16 h-23 rounded-2xl items-center justify-center gap-1"
                      style={{ borderColor: token("primary"), borderStyle: "dashed" }}
                    >
                      <Icon name="plus" size={20} color={token("primary")} />
                      <Text class="text-[10px] font-bold text-primary">Add Page</Text>
                    </GlassPanel>
                  </View>
                </Scroll>
              </View>
            </View>
          </Scroll>

          {/* Floating Liquid Glass Bottom Action Dock */}
          <View class="px-4 pb-3 pt-1">
            <GlassPanel elevation="floating" class="rounded-[24px] px-2 py-2">
              <Scroll horizontal scrollbar={false}>
                <View class="flex-row items-center gap-1.5 px-2">
                  {toolItems.map((item) => (
                    <View
                      role="button"
                      onPress={item.onPress}
                      activeStyle={{ opacity: 0.78, transform: [{ scale: 0.95 }] }}
                      class="items-center justify-center gap-1 px-3 py-2 rounded-2xl"
                      style={{ minWidth: 74 }}
                    >
                      <Icon name={item.icon} size={19} color={token("foreground")} />
                      <Text class="text-[11px] font-semibold text-foreground">{item.label}</Text>
                    </View>
                  ))}
                </View>
              </Scroll>
            </GlassPanel>
          </View>
        </View>
      )}
    </If>
  );
}
