import { Scroll, signal, Text, token, View } from "nsh";
import { Input } from "nsh/base";
import { DocumentCard } from "../components/DocumentCard";
import {
  activeFolderId,
  deleteDocument,
  deleteFolder,
  documents,
  docTotalBytes,
  filteredDocuments,
  folders,
  launchTool,
  mergeDocuments,
  openCaptureFlow,
  openModal,
  searchQuery,
  setActiveFolderId,
  setSearchQuery,
} from "../store";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { AppButton, inputTextStyle } from "../ui/Primitives";

export function FilesPage() {
  const viewMode = signal<"list" | "grid">("list");
  const sortMode = signal<"date" | "name" | "size">("date");
  const filterType = signal<"all" | "signed" | "locked" | "id-card">("all");
  const selectMode = signal(false);
  const selectedIds = signal<string[]>([]);

  const currentFolder = () => folders().find((f) => f.id === activeFolderId()) ?? null;

  const visibleDocs = () => {
    let list = filteredDocuments();
    const fid = activeFolderId();
    if (fid) {
      list = list.filter((d) => d.folderId === fid);
    }
    const ft = filterType();
    if (ft === "signed") list = list.filter((d) => d.docType === "signed" || d.folderId === "folder-signed");
    if (ft === "locked") list = list.filter((d) => Boolean(d.lockedPin));
    if (ft === "id-card") list = list.filter((d) => d.docType === "id-card");

    const sm = sortMode();
    if (sm === "name") return [...list].sort((a, b) => a.title.localeCompare(b.title));
    if (sm === "size") return [...list].sort((a, b) => docTotalBytes(b) - docTotalBytes(a));
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  };

  const toggleSelect = (id: string) => {
    selectedIds.update((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const cycleSort = () => {
    const cur = sortMode();
    sortMode.set(cur === "date" ? "name" : cur === "name" ? "size" : "date");
  };

  const cycleFilter = () => {
    const cur = filterType();
    filterType.set(cur === "all" ? "signed" : cur === "signed" ? "locked" : cur === "locked" ? "id-card" : "all");
  };

  const filterLabel = () => {
    const ft = filterType();
    const count = visibleDocs().length;
    if (ft === "signed") return `Signed (${count})`;
    if (ft === "locked") return `Locked (${count})`;
    if (ft === "id-card") return `ID Cards (${count})`;
    return `All (${count})`;
  };

  const folderDocCount = (folderId: string) => documents().filter((d) => d.folderId === folderId).length;

  return (
    <Scroll class="flex-1 bg-transparent" contentStyle={{ paddingBottom: 112 }}>
      <View class="px-4 pt-4 gap-3.5">
        {/* Header & Search */}
        <View class="flex-row items-center gap-2.5">
          <GlassPanel elevation="control" class="flex-row items-center gap-2 px-3.5 h-10 rounded-xl">
            <Icon name="shield" size={16} color={token("pill-emerald-fg")} />
            <Text class="text-sm font-bold text-foreground">Vault</Text>
          </GlassPanel>
          <GlassPanel
            elevation="control"
            class="flex-1 flex-row items-center gap-2 px-3.5 h-10 rounded-xl"
          >
            <Icon name="search" size={15} color={token("muted-foreground")} />
            <Input
              value={searchQuery()}
              onChange={(e) => setSearchQuery(e.value)}
              placeholder="Search files"
              class="flex-1 text-sm text-foreground bg-transparent"
              style={inputTextStyle({ backgroundColor: "transparent" })}
            />
          </GlassPanel>
        </View>

        {/* 3 Quick Action Cards */}
        <View class="flex-row gap-2.5">
          <GlassPanel
            role="button"
            elevation="regular"
            onPress={() => launchTool("import-files")}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-[16px]"
          >
            <Icon name="folder" size={22} color={token("pill-blue-fg")} />
            <Text class="text-xs font-semibold text-foreground">Import Files</Text>
          </GlassPanel>
          <GlassPanel
            role="button"
            elevation="regular"
            onPress={() => launchTool("import-images")}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-[16px]"
          >
            <Icon name="image" size={22} color={token("pill-emerald-fg")} />
            <Text class="text-xs font-semibold text-foreground">Import Images</Text>
          </GlassPanel>
          <GlassPanel
            role="button"
            testID="files-create-folder"
            elevation="regular"
            onPress={() => openModal({ type: "create-folder" })}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-[16px]"
          >
            <Icon name="folder-plus" size={22} color={token("pill-cyan-fg")} />
            <Text class="text-xs font-semibold text-foreground">Create Folder</Text>
          </GlassPanel>
        </View>

        {/* Folder Breadcrumb if inside folder */}
        <If when={Boolean(currentFolder())}>
          {() => (
            <View class="flex-row items-center justify-between">
              <GlassPanel
                role="button"
                elevation="control"
                onPress={() => setActiveFolderId(null)}
                class="flex-row items-center gap-1.5 py-1.5 px-3.5 rounded-full"
              >
                <Icon name="back" size={15} color={token("foreground")} />
                <Text class="text-xs font-semibold text-foreground">
                  All Files / {currentFolder()?.name}
                </Text>
              </GlassPanel>
              <If when={!currentFolder()?.system}>
                {() => (
                  <GlassPanel
                    role="button"
                    elevation="control"
                    onPress={() => currentFolder() && deleteFolder(currentFolder()!.id)}
                    class="px-3 py-1.5 rounded-full"
                  >
                    <Text class="text-xs font-semibold text-destructive">Delete Folder</Text>
                  </GlassPanel>
                )}
              </If>
            </View>
          )}
        </If>

        {/* Filter / Sort / Grid / Multi-select Control Bar */}
        <View class="flex-row items-center justify-between pt-1">
          <GlassPanel
            role="button"
            elevation="control"
            onPress={cycleFilter}
            class="py-1.5 px-3.5 rounded-full"
          >
            <Text class="text-xs font-bold text-foreground">{filterLabel()}</Text>
          </GlassPanel>

          <View class="flex-row items-center gap-2">
            <GlassPanel
              role="button"
              elevation="control"
              onPress={cycleSort}
              class="px-3 py-1.5 rounded-full"
            >
              <Text class="text-xs font-semibold text-foreground">
                Sort: {sortMode() === "date" ? "Date" : sortMode() === "name" ? "Name" : "Size"}
              </Text>
            </GlassPanel>

            <GlassPanel
              role="button"
              elevation="control"
              accessibilityLabel="Toggle grid view"
              onPress={() => viewMode.set(viewMode() === "list" ? "grid" : "list")}
              class="w-9 h-9 rounded-full items-center justify-center"
            >
              <Icon name={viewMode() === "list" ? "grid" : "layers"} size={16} color={token("foreground")} />
            </GlassPanel>

            <GlassPanel
              role="button"
              elevation={selectMode() ? "strong" : "control"}
              accessibilityLabel="Toggle multi-select"
              onPress={() => {
                const next = !selectMode();
                selectMode.set(next);
                if (!next) selectedIds.set([]);
              }}
              class="w-9 h-9 rounded-full items-center justify-center"
              style={selectMode() ? { backgroundColor: token("primary") } : undefined}
            >
              <Icon
                name="check"
                size={16}
                color={selectMode() ? token("primary-foreground") : token("foreground")}
              />
            </GlassPanel>
          </View>
        </View>

        {/* Batch Action Bar */}
        <If when={selectMode()}>
          {() => (
            <GlassPanel
              elevation="strong"
              class="p-3 rounded-2xl flex-row items-center justify-between gap-2 flex-wrap"
              style={{ borderColor: token("primary") }}
            >
              <Text class="text-xs font-bold text-primary">
                {selectedIds().length} selected
              </Text>
              <View class="flex-row items-center gap-2">
                <AppButton
                  label="Merge PDF"
                  size="sm"
                  icon="merge"
                  disabled={selectedIds().length < 2}
                  onPress={async () => {
                    await mergeDocuments(selectedIds(), `Merged (${selectedIds().length} docs)`);
                    selectMode.set(false);
                    selectedIds.set([]);
                  }}
                />
                <AppButton
                  label="Delete"
                  size="sm"
                  variant="danger"
                  icon="trash"
                  disabled={selectedIds().length === 0}
                  onPress={async () => {
                    for (const id of selectedIds()) await deleteDocument(id);
                    selectMode.set(false);
                    selectedIds.set([]);
                  }}
                />
              </View>
            </GlassPanel>
          )}
        </If>

        {/* Folders List */}
        <If when={!activeFolderId()}>
          {() => (
            <View class="gap-2">
              <Each of={folders()} key={(f) => f.id}>
                {(folder) => (
                  <GlassPanel
                    role="button"
                    testID={`folder-row-${folder().id}`}
                    elevation="regular"
                    onPress={() => setActiveFolderId(folder().id)}
                    class="flex-row items-center justify-between px-4 py-3.5 rounded-2xl"
                  >
                    <View class="flex-row items-center gap-3">
                      <View class="w-10 h-10 rounded-xl bg-pill-emerald items-center justify-center border border-glass-border">
                        <Icon
                          name={folder().icon === "signed" ? "sign" : "folder"}
                          size={20}
                          color={token("pill-emerald-fg")}
                        />
                      </View>
                      <View>
                        <Text class="text-sm font-bold text-foreground">{folder().name}</Text>
                        <Text class="text-xs text-muted-foreground">
                          {folderDocCount(folder().id)}{" "}
                          {folderDocCount(folder().id) === 1 ? "document" : "documents"}
                        </Text>
                      </View>
                    </View>
                    <Icon name="chevron-right" size={18} color={token("muted-foreground")} />
                  </GlassPanel>
                )}
              </Each>
            </View>
          )}
        </If>

        {/* Documents List / Grid */}
        <If
          when={visibleDocs().length > 0}
          else={
            <GlassPanel elevation="regular" class="items-center justify-center py-12 px-6 rounded-[26px]">
              <Text class="text-sm text-muted-foreground mb-3">
                {activeFolderId() ? "This folder is empty" : "No documents yet"}
              </Text>
              <AppButton label="Scan new docs" variant="outline" icon="camera" onPress={() => openCaptureFlow()} />
            </GlassPanel>
          }
        >
          {() => (
            <View
              class={viewMode() === "grid" ? "flex-row flex-wrap gap-3 justify-between" : "gap-2.5"}
            >
              <Each of={visibleDocs()} key={(d) => d.id}>
                {(doc) => (
                  <DocumentCard
                    doc={doc()}
                    layout={viewMode()}
                    selectable={selectMode()}
                    selected={selectedIds().includes(doc().id)}
                    onToggleSelect={toggleSelect}
                  />
                )}
              </Each>
            </View>
          )}
        </If>
      </View>
    </Scroll>
  );
}
