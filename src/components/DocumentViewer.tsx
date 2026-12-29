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
import { AppButton, BadgePill } from "../ui/Primitives";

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
          class="absolute inset-0 bg-background"
          style={{ zIndex: 30 }}
        >
          {/* Top Header */}
          <View class="flex-row items-center justify-between px-4 py-3 bg-card border-b border-border gap-3">
            <View
              role="button"
              testID="viewer-back-btn"
              onPress={() => {
                editingTitle.set(false);
                showMoreMenu.set(false);
                closeDocument();
              }}
              class="w-9 h-9 rounded-xl bg-muted items-center justify-center active:opacity-75"
            >
              <Icon name="back" size={18} color={token("foreground")} />
            </View>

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

            <View
              role="button"
              onPress={() => showMoreMenu.update((v) => !v)}
              class="px-3 py-2 rounded-xl bg-muted active:opacity-75"
            >
              <Text class="text-xs font-bold text-foreground">Export</Text>
            </View>
          </View>

          {/* Expandable Export & Folder Bar */}
          <If when={showMoreMenu()}>
            {() => (
              <View class="px-4 py-3 bg-card border-b border-border gap-3">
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
                  <Text class="text-xs font-medium text-muted-foreground">Folder:</Text>
                  <View
                    role="button"
                    onPress={() => doc() && moveDocumentToFolder(doc()!.id, null)}
                    class={`px-2.5 py-1 rounded-full border ${
                      doc()?.folderId === null ? "bg-primary border-primary" : "bg-background border-border"
                    }`}
                  >
                    <Text
                      class={`text-xs font-medium ${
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
                        class={`px-2.5 py-1 rounded-full border ${
                          doc()?.folderId === f().id
                            ? "bg-primary border-primary"
                            : "bg-background border-border"
                        }`}
                      >
                        <Text
                          class={`text-xs font-medium ${
                            doc()?.folderId === f().id ? "text-primary-foreground" : "text-foreground"
                          }`}
                        >
                          {f().name}
                        </Text>
                      </View>
                    )}
                  </Each>
                </View>
              </View>
            )}
          </If>

          {/* Main Page Preview Stage */}
          <Scroll class="flex-1" contentStyle={{ padding: 16, alignItems: "center", gap: 16 }}>
            <View class="w-full items-center" style={{ maxWidth: 620 }}>
              <View class="w-full rounded-2xl overflow-hidden bg-card border border-border p-3 items-center gap-2">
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
                        class="px-2 py-1 rounded-lg active:bg-muted"
                      >
                        <Text class="text-xs font-medium text-destructive">Remove Page</Text>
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
                        borderRadius: 10,
                        backgroundColor: token("muted"),
                      }}
                    />
                  )}
                </If>
              </View>

              {/* Multi-Page Thumbnail Strip + Add Page */}
              <View class="w-full mt-3">
                <Scroll horizontal scrollbar={false}>
                  <View class="flex-row items-center gap-2.5 py-1">
                    <Each of={doc()?.pages ?? []} key={(p) => p.id}>
                      {(p, idx) => (
                        <View
                          role="button"
                          onPress={() => pageIdx.set(idx())}
                          class={`p-1 rounded-xl border-2 bg-card ${
                            safePageIdx() === idx() ? "border-primary" : "border-border"
                          }`}
                        >
                          <Image
                            src={p().processedUrl}
                            style={{ width: 52, height: 68, borderRadius: 7, objectFit: "cover" }}
                          />
                          <Text class="text-[10px] text-center font-semibold text-muted-foreground mt-1">
                            {idx() + 1}
                          </Text>
                        </View>
                      )}
                    </Each>

                    <View
                      role="button"
                      testID="viewer-add-page"
                      onPress={() => doc() && openCaptureFlow({ targetDocId: doc()!.id })}
                      class="w-16 h-22 rounded-xl border border-dashed border-primary bg-accent/50 items-center justify-center gap-1 active:opacity-80"
                    >
                      <Icon name="plus" size={20} color={token("primary")} />
                      <Text class="text-[10px] font-bold text-primary">Add Page</Text>
                    </View>
                  </View>
                </Scroll>
              </View>
            </View>
          </Scroll>

          {/* Bottom Action Dock */}
          <View class="bg-card border-t border-border px-2 py-2.5">
            <Scroll horizontal scrollbar={false}>
              <View class="flex-row items-center gap-1.5 px-2">
                {toolItems.map((item) => (
                  <View
                    role="button"
                    onPress={item.onPress}
                    class="items-center justify-center gap-1 px-3 py-2 rounded-xl active:bg-muted"
                    style={{ minWidth: 72 }}
                  >
                    <Icon name={item.icon} size={19} color={token("foreground")} />
                    <Text class="text-[11px] font-medium text-foreground">{item.label}</Text>
                  </View>
                ))}
              </View>
            </Scroll>
          </View>
        </View>
      )}
    </If>
  );
}
