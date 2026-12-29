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
import { AppButton } from "../ui/Primitives";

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
    <Scroll class="flex-1 bg-background" contentStyle={{ paddingBottom: 104 }}>
      {/* Top Bar */}
      <View class="px-4 pt-4 pb-3 bg-card border-b border-border gap-3">
        <View class="flex-row items-center gap-2.5">
          <View class="flex-row items-center gap-2">
            <View class="w-8 h-8 rounded-full bg-pill-emerald items-center justify-center">
              <Icon name="shield" size={16} color={token("pill-emerald-fg")} />
            </View>
            <Text class="text-sm font-bold text-foreground">Local Vault</Text>
          </View>
          <View class="flex-1 flex-row items-center gap-2 px-3.5 h-9 rounded-full bg-input">
            <Icon name="search" size={15} color={token("muted-foreground")} />
            <Input
              value={searchQuery()}
              onChange={(e) => setSearchQuery(e.value)}
              placeholder="Search"
              class="flex-1 text-sm text-foreground bg-transparent"
            />
          </View>
        </View>

        {/* 3 Quick Cards matching CamScanner Files */}
        <View class="flex-row gap-2.5">
          <View
            role="button"
            onPress={() => launchTool("import-files")}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-background border border-border active:bg-muted"
          >
            <Icon name="folder" size={24} color={token("pill-blue-fg")} />
            <Text class="text-xs font-medium text-foreground">Import Files</Text>
          </View>
          <View
            role="button"
            onPress={() => launchTool("import-images")}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-background border border-border active:bg-muted"
          >
            <Icon name="image" size={24} color={token("pill-emerald-fg")} />
            <Text class="text-xs font-medium text-foreground">Import Images</Text>
          </View>
          <View
            role="button"
            testID="files-create-folder"
            onPress={() => openModal({ type: "create-folder" })}
            class="flex-1 items-center justify-center gap-2 py-3.5 px-2 rounded-2xl bg-background border border-border active:bg-muted"
          >
            <Icon name="folder-plus" size={24} color={token("pill-blue-fg")} />
            <Text class="text-xs font-medium text-foreground">Create Folder</Text>
          </View>
        </View>
      </View>

      {/* Folder Breadcrumb if inside folder */}
      <If when={Boolean(currentFolder())}>
        {() => (
          <View class="px-4 pt-3 flex-row items-center justify-between">
            <View
              role="button"
              onPress={() => setActiveFolderId(null)}
              class="flex-row items-center gap-1.5 py-1.5 px-3 rounded-xl bg-card border border-border active:bg-muted"
            >
              <Icon name="back" size={16} color={token("foreground")} />
              <Text class="text-xs font-semibold text-foreground">
                All Files / {currentFolder()?.name}
              </Text>
            </View>
            <If when={!currentFolder()?.system}>
              {() => (
                <View
                  role="button"
                  onPress={() => currentFolder() && deleteFolder(currentFolder()!.id)}
                  class="px-2.5 py-1.5 rounded-xl bg-muted active:opacity-75"
                >
                  <Text class="text-xs font-medium text-destructive">Delete Folder</Text>
                </View>
              )}
            </If>
          </View>
        )}
      </If>

      {/* Filter / Sort / Grid / Multi-select Toolbar */}
      <View class="px-4 pt-4 pb-2 flex-row items-center justify-between">
        <View
          role="button"
          onPress={cycleFilter}
          class="flex-row items-center gap-1.5 py-1 px-2.5 rounded-lg bg-card border border-border active:bg-muted"
        >
          <Text class="text-sm font-bold text-foreground">{filterLabel()}</Text>
        </View>

        <View class="flex-row items-center gap-1.5">
          <View
            role="button"
            onPress={cycleSort}
            class="px-2.5 py-1.5 rounded-lg bg-card border border-border active:bg-muted"
          >
            <Text class="text-xs font-medium text-muted-foreground">
              Sort: {sortMode() === "date" ? "Date" : sortMode() === "name" ? "Name" : "Size"}
            </Text>
          </View>

          <View
            role="button"
            accessibilityLabel="Toggle grid view"
            onPress={() => viewMode.set(viewMode() === "list" ? "grid" : "list")}
            class="w-8 h-8 rounded-lg bg-card border border-border items-center justify-center active:bg-muted"
          >
            <Icon name={viewMode() === "list" ? "grid" : "layers"} size={16} color={token("foreground")} />
          </View>

          <View
            role="button"
            accessibilityLabel="Toggle multi-select"
            onPress={() => {
              const next = !selectMode();
              selectMode.set(next);
              if (!next) selectedIds.set([]);
            }}
            class={`w-8 h-8 rounded-lg border items-center justify-center ${
              selectMode() ? "bg-primary border-primary" : "bg-card border-border"
            }`}
          >
            <Icon
              name="check"
              size={16}
              color={selectMode() ? token("primary-foreground") : token("foreground")}
            />
          </View>
        </View>
      </View>

      {/* Batch Action Bar when multi-selecting */}
      <If when={selectMode()}>
        {() => (
          <View class="mx-4 mb-3 p-3 rounded-2xl bg-secondary border border-primary/30 flex-row items-center justify-between gap-2 flex-wrap">
            <Text class="text-xs font-semibold text-secondary-foreground">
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
          </View>
        )}
      </If>

      {/* Folders List (when at root level) */}
      <If when={!activeFolderId()}>
        {() => (
          <View class="px-4 pt-1 pb-3 gap-2">
            <Each of={folders()} key={(f) => f.id}>
              {(folder) => (
                <View
                  role="button"
                  testID={`folder-row-${folder().id}`}
                  onPress={() => setActiveFolderId(folder().id)}
                  class="flex-row items-center justify-between px-4 py-3.5 rounded-2xl bg-card border border-border active:bg-muted/60"
                >
                  <View class="flex-row items-center gap-3">
                    <View class="w-10 h-10 rounded-xl bg-pill-emerald items-center justify-center">
                      <Icon
                        name={folder().icon === "signed" ? "sign" : "folder"}
                        size={20}
                        color={token("pill-emerald-fg")}
                      />
                    </View>
                    <View>
                      <Text class="text-sm font-semibold text-foreground">{folder().name}</Text>
                      <Text class="text-xs text-muted-foreground">
                        {folderDocCount(folder().id)}{" "}
                        {folderDocCount(folder().id) === 1 ? "document" : "documents"}
                      </Text>
                    </View>
                  </View>
                  <Icon name="chevron-right" size={18} color={token("muted-foreground")} />
                </View>
              )}
            </Each>
          </View>
        )}
      </If>

      {/* Documents List / Grid */}
      <View class="px-4 pt-1">
        <If
          when={visibleDocs().length > 0}
          else={
            <View class="items-center justify-center py-12 px-6 rounded-2xl bg-card border border-border">
              <Text class="text-sm text-muted-foreground mb-3">
                {activeFolderId() ? "This folder is empty" : "No documents yet"}
              </Text>
              <AppButton label="Scan new docs" variant="outline" icon="camera" onPress={() => openCaptureFlow()} />
            </View>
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
