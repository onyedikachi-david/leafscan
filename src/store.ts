import { computed, setColorScheme, setTheme, signal, Storage } from "nsh";
import themeJson from "../theme.json";
import {
  composeIdCardSheet,
  detectEdges,
  downloadConvertedFile,
  downloadJsonBackup,
  downloadLongImage,
  downloadPageImages,
  downloadPdfDocument,
  FULL_CROP,
  openLiveCamera,
  pickFilesWithStatus,
  pickImagesWithStatus,
  printDocument,
  processPageImage,
} from "./engine/bridge";
import type {
  ActiveScreen,
  AppSettings,
  CompressionTier,
  ConvertFormat,
  CropQuad,
  EraseBox,
  FilterPreset,
  Folder,
  PlacedSignature,
  ScanDocument,
  ScanPage,
  ScannerMode,
  SignatureItem,
  StrokePath,
  TabId,
  ToastMessage,
  ToolId,
  WatermarkConfig,
} from "./types";

const STORAGE_KEY_DOCS = "leafscan.docs.v1";
const STORAGE_KEY_FOLDERS = "leafscan.folders.v1";
const STORAGE_KEY_SIGS = "leafscan.sigs.v1";
const STORAGE_KEY_SETTINGS = "leafscan.settings.v1";
const STORAGE_KEY_ONBOARDED = "leafscan.onboarded.v1";

let idCounter = 1;
export function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${idCounter}`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDate(ts: number): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return new Date(ts).toISOString().slice(0, 16).replace("T", " ");
  }
}

export function docTotalBytes(doc: ScanDocument): number {
  return doc.pages.reduce((sum, p) => sum + (p.byteSize || 0), 0);
}

// --- Core Reactive Signals ---
const _activeTab = signal<TabId>("home");
const _searchQuery = signal("");
const _documents = signal<ScanDocument[]>([]);
const _folders = signal<Folder[]>([
  {
    id: "folder-signed",
    name: "Signed Documents",
    icon: "signed",
    createdAt: Date.now() - 86400_000,
    system: true,
  },
]);
const _signatures = signal<SignatureItem[]>([]);

const _settings = signal<AppSettings>({
  themeMode: "light",
  defaultFilter: "magic",
  defaultPageSize: "a4",
  defaultCompression: "balanced",
  autoEdgeDetect: true,
  addTimestampByDefault: false,
});

const _activeDocId = signal<string | null>(null);
const _unlockedDocIds = signal<string[]>([]);
const _activeFolderId = signal<string | null>(null);
const _busyMessage = signal<string | null>(null);
const _toasts = signal<ToastMessage[]>([]);

export interface ScanEditorSession {
  mode: "new-doc" | "add-page" | "edit-page";
  docId?: string;
  pageId?: string;
  title: string;
  docType: ScanDocument["docType"];
  originalUrl: string;
  processedUrl: string;
  width: number;
  height: number;
  byteSize: number;
  crop: CropQuad;
  rotation: 0 | 90 | 180 | 270;
  filter: FilterPreset;
  brightness: number;
  contrast: number;
  ocrText?: string;
  timestampOverlay?: string;
  autoOcr?: boolean;
  convertAfter?: ConvertFormat;
}

const _scanEditor = signal<ScanEditorSession | null>(null);

export type ActiveModal =
  | null
  | {
      type: "capture-sheet";
      targetDocId?: string;
      presetMode?: ScanDocument["docType"];
      addTimestamp?: boolean;
      forcedFilter?: FilterPreset;
    }
  | { type: "create-folder" }
  | { type: "signature"; docId?: string; pageId?: string }
  | { type: "watermark"; docId: string; pageId?: string }
  | { type: "smart-erase"; docId: string; pageId: string }
  | { type: "ocr"; docId: string; pageId: string }
  | { type: "merge" }
  | { type: "extract-reorder"; docId: string; initialMode: "extract" | "reorder" }
  | { type: "compress"; docId: string }
  | { type: "lock"; docId: string }
  | { type: "unlock"; docId: string }
  | { type: "id-card" }
  | { type: "qr-scan" }
  | { type: "whats-new" }
  | { type: "pick-doc"; tool: ToolId; title: string; subtitle: string };

const _activeModal = signal<ActiveModal>(null);
const _screenStack = signal<NonNullable<ActiveScreen>[]>([]);
const _showOnboarding = signal<boolean>(true);

// --- Public Read Accessors ---
export const activeTab = () => _activeTab();
export const searchQuery = () => _searchQuery();
export const documents = () => _documents();
export const folders = () => _folders();
export const signatures = () => _signatures();
export const settings = () => _settings();
export const activeDocId = () => _activeDocId();
export const activeFolderId = () => _activeFolderId();
export const busyMessage = () => _busyMessage();
export const toasts = () => _toasts();
export const scanEditor = () => _scanEditor();
export const activeModal = () => _activeModal();
export const activeScreen = (): ActiveScreen => {
  const stack = _screenStack();
  return stack.length > 0 ? stack[stack.length - 1] : null;
};
export const showOnboarding = () => _showOnboarding();

export function pushScreen(screen: NonNullable<ActiveScreen>) {
  _activeModal.set(null);
  _screenStack.update((stack) => [...stack, screen]);
}

export function openScannerScreen(opts?: {
  mode?: ScannerMode;
  targetDocId?: string;
  addTimestamp?: boolean;
  forcedFilter?: FilterPreset;
  convertAfter?: ConvertFormat;
}) {
  pushScreen({
    type: "scanner",
    mode: opts?.mode ?? "docs",
    targetDocId: opts?.targetDocId,
    addTimestamp: opts?.addTimestamp ?? _settings().addTimestampByDefault,
    forcedFilter: opts?.forcedFilter,
    convertAfter: opts?.convertAfter,
  });
}

export function openImportFilesScreen() {
  pushScreen({ type: "import-files" });
}

export function openConvertScreen(format: ConvertFormat) {
  pushScreen({ type: "convert", format });
}

export function closeScreen() {
  _screenStack.update((stack) => (stack.length > 0 ? stack.slice(0, -1) : stack));
}

export function clearScreens() {
  _screenStack.set([]);
}

export async function completeOnboarding() {
  _showOnboarding.set(false);
  try {
    await Storage.setItem(STORAGE_KEY_ONBOARDED, "1");
  } catch {}
}

export function replayOnboarding() {
  _activeDocId.set(null);
  _activeModal.set(null);
  _showOnboarding.set(true);
}

export const activeDocument = computed(() => {
  const id = _activeDocId();
  if (!id) return null;
  return _documents().find((d) => d.id === id) ?? null;
});

export const filteredDocuments = computed(() => {
  const q = _searchQuery().trim().toLowerCase();
  const list = [..._documents()].sort((a, b) => b.updatedAt - a.updatedAt);
  if (!q) return list;
  return list.filter((doc) => {
    if (doc.title.toLowerCase().includes(q)) return true;
    if (doc.tags.some((t) => t.toLowerCase().includes(q))) return true;
    if (doc.pages.some((p) => (p.ocrText || "").toLowerCase().includes(q))) return true;
    return false;
  });
});

export const totalPageCount = computed(() => _documents().reduce((acc, d) => acc + d.pages.length, 0));
export const totalStorageBytes = computed(() => _documents().reduce((acc, d) => acc + docTotalBytes(d), 0));

// --- Notifications ---
let toastSeq = 0;
export function showToast(text: string, tone: ToastMessage["tone"] = "success") {
  const id = ++toastSeq;
  _toasts.update((list) => [...list.slice(-2), { id, text, tone }]);
  setTimeout(() => {
    _toasts.update((list) => list.filter((t) => t.id !== id));
  }, 3200);
}

// --- Persistence ---
async function persistAll() {
  try {
    await Storage.setItem(STORAGE_KEY_FOLDERS, JSON.stringify(_folders()));
    await Storage.setItem(STORAGE_KEY_SIGS, JSON.stringify(_signatures()));
    await Storage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(_settings()));
    // Store docs metadata + previews (staying safely under 5MB Storage quota)
    const serialized = JSON.stringify(_documents());
    if (serialized.length < 4_200_000) {
      await Storage.setItem(STORAGE_KEY_DOCS, serialized);
    }
  } catch {
    // Storage quota or headless environment — keep in memory
  }
}

export function applyThemeMode(mode: "light" | "dark") {
  setColorScheme(mode);
  const vars = mode === "dark" ? themeJson.cssVars.dark : themeJson.cssVars.light;
  setTheme({
    cssVars: {
      theme: themeJson.cssVars.theme,
      light: vars,
      dark: vars,
    },
  });
}

let initialized = false;
export async function initStore() {
  if (initialized) return;
  initialized = true;

  applyThemeMode(_settings().themeMode);

  try {
    const onboarded = await Storage.getItem(STORAGE_KEY_ONBOARDED);
    if (onboarded === "1") {
      _showOnboarding.set(false);
    }
    const savedSettings = await Storage.getItem(STORAGE_KEY_SETTINGS);
    if (savedSettings) {
      const parsed = JSON.parse(savedSettings) as Partial<AppSettings>;
      _settings.update((cur) => ({ ...cur, ...parsed }));
      applyThemeMode(_settings().themeMode);
    }
    const savedFolders = await Storage.getItem(STORAGE_KEY_FOLDERS);
    if (savedFolders) {
      const parsed = JSON.parse(savedFolders) as Folder[];
      if (Array.isArray(parsed) && parsed.length > 0) _folders.set(parsed);
    }
    const savedSigs = await Storage.getItem(STORAGE_KEY_SIGS);
    if (savedSigs) {
      const parsed = JSON.parse(savedSigs) as SignatureItem[];
      if (Array.isArray(parsed) && parsed.length > 0) _signatures.set(parsed);
    }
    const savedDocs = await Storage.getItem(STORAGE_KEY_DOCS);
    if (savedDocs) {
      const parsed = JSON.parse(savedDocs) as ScanDocument[];
      if (Array.isArray(parsed)) {
        _documents.set(parsed);
      }
    }
  } catch {
    // Keep clean local vault in memory
  }
}

// --- Navigation & Modals ---
export function setActiveTab(tab: TabId) {
  _activeTab.set(tab);
}

export function setSearchQuery(q: string) {
  _searchQuery.set(q);
}

export function setActiveFolderId(id: string | null) {
  _activeFolderId.set(id);
}

export function openDocument(docId: string) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  if (doc.lockedPin && !_unlockedDocIds().includes(docId)) {
    _activeModal.set({ type: "unlock", docId });
    return;
  }
  _activeDocId.set(docId);
}

export function unlockDocument(docId: string, pin: string): boolean {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc || doc.lockedPin !== pin) return false;
  _unlockedDocIds.update((list) => (list.includes(docId) ? list : [...list, docId]));
  _activeModal.set(null);
  _activeDocId.set(docId);
  showToast("Document unlocked");
  return true;
}

export function closeDocument() {
  _activeDocId.set(null);
}

export function openModal(modal: ActiveModal) {
  _activeModal.set(modal);
}

export function closeModal() {
  _activeModal.set(null);
}

export function closeScanEditor() {
  _scanEditor.set(null);
}

// --- Settings ---
export async function updateSettings(patch: Partial<AppSettings>) {
  _settings.update((cur) => ({ ...cur, ...patch }));
  if (patch.themeMode) applyThemeMode(patch.themeMode);
  await persistAll();
}

// --- Capture & Scan Editor Flows ---
export async function openCaptureFlow(opts?: {
  targetDocId?: string;
  presetMode?: ScanDocument["docType"];
  scannerMode?: ScannerMode;
  addTimestamp?: boolean;
  forcedFilter?: FilterPreset;
  convertAfter?: ConvertFormat;
}) {
  const mode: ScannerMode =
    opts?.scannerMode ??
    (opts?.presetMode === "whiteboard"
      ? "whiteboard"
      : opts?.presetMode === "id-card"
        ? "id-card"
        : "docs");

  openScannerScreen({
    mode,
    targetDocId: opts?.targetDocId,
    addTimestamp: opts?.addTimestamp ?? _settings().addTimestampByDefault,
    forcedFilter: opts?.forcedFilter,
    convertAfter: opts?.convertAfter,
  });
}

export async function startCameraCapture(opts?: {
  targetDocId?: string;
  addTimestamp?: boolean;
  forcedFilter?: FilterPreset;
}) {
  _activeModal.set(null);
  const res = await openLiveCamera();
  if (!res.available) {
    showToast(res.reason || "Camera unavailable — choose a photo from gallery instead", "info");
    await importImagesFromDevice(opts?.targetDocId);
    return;
  }
  if (res.cancelled || !res.dataUrl) return;
  await openEditorForRawImage(
    res.dataUrl,
    `Scan ${new Date().toISOString().slice(5, 16).replace("T", " ")}`,
    opts,
  );
}

export async function openEditorForRawImage(
  dataUrl: string,
  title: string,
  opts?: {
    targetDocId?: string;
    addTimestamp?: boolean;
    forcedFilter?: FilterPreset;
    ocrText?: string;
    docType?: ScanDocument["docType"];
    autoOcr?: boolean;
    convertAfter?: ConvertFormat;
  },
) {
  _busyMessage.set("Detecting document edges...");
  try {
    const crop = _settings().autoEdgeDetect ? await detectEdges(dataUrl) : FULL_CROP;
    const filter = opts?.forcedFilter ?? _settings().defaultFilter;
    const ts = opts?.addTimestamp ? new Date().toISOString().slice(0, 16).replace("T", " ") : undefined;
    const processed = await processPageImage({
      originalUrl: dataUrl,
      crop,
      rotation: 0,
      filter,
      brightness: 0,
      contrast: 4,
      timestampOverlay: ts,
      quality: 0.85,
    });
    _scanEditor.set({
      mode: opts?.targetDocId ? "add-page" : "new-doc",
      docId: opts?.targetDocId,
      title,
      docType: opts?.docType ?? "document",
      originalUrl: dataUrl,
      processedUrl: processed.dataUrl,
      width: processed.width,
      height: processed.height,
      byteSize: processed.byteSize,
      crop,
      rotation: 0,
      filter,
      brightness: 0,
      contrast: 4,
      ocrText: opts?.ocrText || `${title}\nImported into Leafscan.`,
      timestampOverlay: ts,
      autoOcr: opts?.autoOcr,
      convertAfter: opts?.convertAfter,
    });
  } finally {
    _busyMessage.set(null);
  }
}

export function openEditorForExistingPage(docId: string, pageId: string) {
  const doc = _documents().find((d) => d.id === docId);
  const page = doc?.pages.find((p) => p.id === pageId);
  if (!doc || !page) return;
  _scanEditor.set({
    mode: "edit-page",
    docId: doc.id,
    pageId: page.id,
    title: doc.title,
    docType: doc.docType,
    originalUrl: page.originalUrl,
    processedUrl: page.processedUrl,
    width: page.width,
    height: page.height,
    byteSize: page.byteSize,
    crop: page.crop,
    rotation: page.rotation,
    filter: page.filter,
    brightness: page.brightness,
    contrast: page.contrast,
    ocrText: page.ocrText,
    timestampOverlay: page.timestampOverlay,
  });
}

export async function updateScanEditorPreview(patch: Partial<ScanEditorSession>) {
  const cur = _scanEditor();
  if (!cur) return;
  const next: ScanEditorSession = { ...cur, ...patch };
  _scanEditor.set(next);

  const existingDoc = next.docId ? _documents().find((d) => d.id === next.docId) : undefined;
  const existingPage = existingDoc?.pages.find((p) => p.id === next.pageId);

  const processed = await processPageImage({
    originalUrl: next.originalUrl,
    crop: next.crop,
    rotation: next.rotation,
    filter: next.filter,
    brightness: next.brightness,
    contrast: next.contrast,
    watermark: existingPage?.watermark,
    signature: existingPage?.signature,
    eraseBoxes: existingPage?.eraseBoxes,
    timestampOverlay: next.timestampOverlay,
    quality: 0.85,
  });

  // Guard against stale async updates if user already closed editor
  if (!_scanEditor()) return;
  _scanEditor.update((s) =>
    s
      ? {
          ...s,
          processedUrl: processed.dataUrl,
          width: processed.width,
          height: processed.height,
          byteSize: processed.byteSize,
        }
      : null,
  );
}

export async function autoDetectInScanEditor() {
  const cur = _scanEditor();
  if (!cur) return;
  const quad = await detectEdges(cur.originalUrl);
  await updateScanEditorPreview({ crop: quad });
  showToast("Document corners detected", "info");
}

export async function commitScanEditor() {
  const s = _scanEditor();
  if (!s) return;

  const now = Date.now();
  if (s.mode === "edit-page" && s.docId && s.pageId) {
    _documents.update((list) =>
      list.map((doc) => {
        if (doc.id !== s.docId) return doc;
        return {
          ...doc,
          title: s.title.trim() || doc.title,
          updatedAt: now,
          pages: doc.pages.map((p) =>
            p.id === s.pageId
              ? {
                  ...p,
                  processedUrl: s.processedUrl,
                  width: s.width,
                  height: s.height,
                  byteSize: s.byteSize,
                  crop: s.crop,
                  rotation: s.rotation,
                  filter: s.filter,
                  brightness: s.brightness,
                  contrast: s.contrast,
                  timestampOverlay: s.timestampOverlay,
                }
              : p,
          ),
        };
      }),
    );
    _scanEditor.set(null);
    await persistAll();
    showToast("Page edits saved");
    return;
  }

  const newPage: ScanPage = {
    id: nextId("page"),
    originalUrl: s.originalUrl,
    processedUrl: s.processedUrl,
    width: s.width,
    height: s.height,
    byteSize: s.byteSize,
    crop: s.crop,
    rotation: s.rotation,
    filter: s.filter,
    brightness: s.brightness,
    contrast: s.contrast,
    eraseBoxes: [],
    ocrText: s.ocrText,
    timestampOverlay: s.timestampOverlay,
  };

  if (s.mode === "add-page" && s.docId) {
    _documents.update((list) =>
      list.map((doc) =>
        doc.id === s.docId ? { ...doc, updatedAt: now, pages: [...doc.pages, newPage] } : doc,
      ),
    );
    _scanEditor.set(null);
    await persistAll();
    showToast("Added page to document");
    return;
  }

  const newDoc: ScanDocument = {
    id: nextId("doc"),
    title: s.title.trim() || `Scan ${new Date().toISOString().slice(0, 10)}`,
    folderId: _activeFolderId(),
    pages: [newPage],
    createdAt: now,
    updatedAt: now,
    tags: [s.filter === "magic" ? "Magic Color" : s.filter.toUpperCase()],
    docType: s.docType,
  };

  _documents.update((list) => [newDoc, ...list]);
  _scanEditor.set(null);
  _activeDocId.set(newDoc.id);
  await persistAll();
  showToast(`Saved "${newDoc.title}"`);

  if (s.autoOcr && newDoc.pages[0]) {
    _activeModal.set({ type: "ocr", docId: newDoc.id, pageId: newDoc.pages[0].id });
  } else if (s.convertAfter) {
    await convertDocumentToFormat(newDoc.id, s.convertAfter);
  }
}

export async function saveBatchDocument(
  title: string,
  entries: {
    originalUrl: string;
    processedUrl: string;
    width: number;
    height: number;
    byteSize: number;
    crop: CropQuad;
    filter: FilterPreset;
  }[],
  targetDocId?: string,
): Promise<string | null> {
  if (entries.length === 0) return null;
  const now = Date.now();
  const pages: ScanPage[] = entries.map((e, i) => ({
    id: nextId("page"),
    originalUrl: e.originalUrl,
    processedUrl: e.processedUrl,
    width: e.width,
    height: e.height,
    byteSize: e.byteSize,
    crop: e.crop,
    rotation: 0,
    filter: e.filter,
    brightness: 0,
    contrast: 6,
    eraseBoxes: [],
    ocrText: `${title} — Page ${i + 1}`,
  }));

  if (targetDocId) {
    _documents.update((list) =>
      list.map((d) => (d.id === targetDocId ? { ...d, updatedAt: now, pages: [...d.pages, ...pages] } : d)),
    );
    await persistAll();
    showToast(`Added ${pages.length} pages`);
    return targetDocId;
  }

  const doc: ScanDocument = {
    id: nextId("doc"),
    title,
    folderId: _activeFolderId(),
    pages,
    createdAt: now,
    updatedAt: now,
    tags: ["Batch", entries[0].filter.toUpperCase()],
    docType: "document",
  };
  _documents.update((list) => [doc, ...list]);
  _activeDocId.set(doc.id);
  await persistAll();
  showToast(`Saved ${pages.length} pages`);
  return doc.id;
}

export async function convertDocumentToFormat(docId: string, format: ConvertFormat) {
  switch (format) {
    case "word":
      await exportDocConverted(docId, "word");
      break;
    case "excel":
      await exportDocConverted(docId, "excel");
      break;
    case "txt":
      await exportDocConverted(docId, "txt");
      break;
    case "pdf":
      await exportDocAsPdf(docId);
      break;
    case "jpg":
      await exportDocAsImages(docId);
      break;
    case "long-image":
      await exportDocAsLongImage(docId);
      break;
  }
}

export async function importAndConvertFromGallery(format: ConvertFormat) {
  const res = await pickImagesWithStatus(true);
  if (res.error) {
    showToast(`Photo picker failed: ${res.error}`, "error");
    return;
  }
  if (res.items.length === 0) return;

  if (res.items.length === 1) {
    const item = res.items[0];
    const cleanName = item.name.replace(/\.[^.]+$/, "") || "Imported Scan";
    await openEditorForRawImage(item.dataUrl, cleanName, { convertAfter: format });
    return;
  }

  const createdDocId = await importPickedImagesAsBatch(res.items);
  if (createdDocId) {
    await convertDocumentToFormat(createdDocId, format);
  }
}

export async function importAndConvertFromDevice(format: ConvertFormat) {
  const res = await pickFilesWithStatus(true);
  if (res.error) {
    showToast(`File picker failed: ${res.error}`, "error");
    return;
  }
  if (res.items.length === 0) return;

  const images = res.items.filter((f) => f.type.startsWith("image/"));
  if (images.length === 1) {
    const item = images[0];
    await openEditorForRawImage(item.dataUrl, item.name.replace(/\.[^.]+$/, "") || "Imported File", {
      convertAfter: format,
    });
    return;
  }
  if (images.length > 1) {
    const createdDocId = await importPickedImagesAsBatch(images);
    if (createdDocId) {
      await convertDocumentToFormat(createdDocId, format);
    }
    return;
  }
  showToast(`Select an image or saved document to convert to ${format.toUpperCase()}`, "info");
}

async function importPickedImagesAsBatch(
  picked: { name: string; dataUrl: string }[],
  targetDocId?: string,
): Promise<string | null> {
  _busyMessage.set(`Importing ${picked.length} pages...`);
  try {
    const pages: ScanPage[] = [];
    for (const item of picked) {
      const crop = _settings().autoEdgeDetect ? await detectEdges(item.dataUrl) : FULL_CROP;
      const processed = await processPageImage({
        originalUrl: item.dataUrl,
        crop,
        rotation: 0,
        filter: _settings().defaultFilter,
        brightness: 0,
        contrast: 4,
        quality: 0.84,
      });
      pages.push({
        id: nextId("page"),
        originalUrl: item.dataUrl,
        processedUrl: processed.dataUrl,
        width: processed.width,
        height: processed.height,
        byteSize: processed.byteSize,
        crop,
        rotation: 0,
        filter: _settings().defaultFilter,
        brightness: 0,
        contrast: 4,
        eraseBoxes: [],
        ocrText: `Imported page: ${item.name}`,
      });
    }
    const now = Date.now();
    if (targetDocId) {
      _documents.update((list) =>
        list.map((d) => (d.id === targetDocId ? { ...d, updatedAt: now, pages: [...d.pages, ...pages] } : d)),
      );
      await persistAll();
      showToast(`Added ${pages.length} pages`);
      return targetDocId;
    }
    const doc: ScanDocument = {
      id: nextId("doc"),
      title: `Batch Import (${pages.length} pages)`,
      folderId: _activeFolderId(),
      pages,
      createdAt: now,
      updatedAt: now,
      tags: ["Batch", "Imported"],
      docType: "document",
    };
    _documents.update((list) => [doc, ...list]);
    _activeDocId.set(doc.id);
    await persistAll();
    showToast(`Imported ${pages.length} pages`);
    return doc.id;
  } finally {
    _busyMessage.set(null);
  }
}

// --- Direct Imports ---
export async function importImagesFromDevice(targetDocId?: string) {
  const res = await pickImagesWithStatus(true);
  if (res.error) {
    showToast(`Photo picker failed: ${res.error}`, "error");
    return;
  }
  if (res.items.length === 0) return;

  if (res.items.length === 1) {
    const item = res.items[0];
    const cleanName = item.name.replace(/\.[^.]+$/, "") || "Imported Scan";
    await openEditorForRawImage(item.dataUrl, cleanName, { targetDocId });
    return;
  }

  await importPickedImagesAsBatch(res.items, targetDocId);
}

export async function importFilesFromDevice() {
  const res = await pickFilesWithStatus(true);
  if (res.error) {
    showToast(`File picker failed: ${res.error}`, "error");
    return;
  }
  if (res.items.length === 0) return;

  // Handle JSON backup restore if user picks a Leafscan backup
  const jsonFile = res.items.find((f) => f.name.toLowerCase().endsWith(".json"));
  if (jsonFile && jsonFile.dataUrl.includes(",")) {
    try {
      const decoded = atob(jsonFile.dataUrl.split(",")[1]);
      const data = JSON.parse(decoded);
      if (Array.isArray(data.documents)) {
        _documents.set(data.documents);
        if (Array.isArray(data.folders)) _folders.set(data.folders);
        if (Array.isArray(data.signatures)) _signatures.set(data.signatures);
        await persistAll();
        showToast(`Restored ${data.documents.length} documents from backup`);
        return;
      }
    } catch {
      // Fall through to normal import
    }
  }

  const images = res.items.filter((f) => f.type.startsWith("image/"));
  if (images.length === 1) {
    const item = images[0];
    await openEditorForRawImage(item.dataUrl, item.name.replace(/\.[^.]+$/, "") || "Imported File");
    return;
  }
  if (images.length > 1) {
    await importPickedImagesAsBatch(images);
    return;
  }

  showToast(`Selected "${res.items[0].name}" — pick an image or Leafscan .json backup to import`, "info");
}

// --- Document & Page Mutations ---
export async function renameDocument(docId: string, newTitle: string) {
  const trimmed = newTitle.trim();
  if (!trimmed) return;
  _documents.update((list) =>
    list.map((d) => (d.id === docId ? { ...d, title: trimmed, updatedAt: Date.now() } : d)),
  );
  await persistAll();
  showToast("Renamed document");
}

export async function deleteDocument(docId: string) {
  _documents.update((list) => list.filter((d) => d.id !== docId));
  if (_activeDocId() === docId) _activeDocId.set(null);
  await persistAll();
  showToast("Document deleted", "info");
}

export async function moveDocumentToFolder(docId: string, folderId: string | null) {
  _documents.update((list) =>
    list.map((d) => (d.id === docId ? { ...d, folderId, updatedAt: Date.now() } : d)),
  );
  await persistAll();
  showToast("Moved document");
}

export async function deletePage(docId: string, pageId: string) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  if (doc.pages.length <= 1) {
    await deleteDocument(docId);
    return;
  }
  _documents.update((list) =>
    list.map((d) =>
      d.id === docId
        ? { ...d, updatedAt: Date.now(), pages: d.pages.filter((p) => p.id !== pageId) }
        : d,
    ),
  );
  await persistAll();
  showToast("Page removed", "info");
}

export async function reorderDocumentPages(docId: string, newOrder: ScanPage[]) {
  _documents.update((list) =>
    list.map((d) => (d.id === docId ? { ...d, updatedAt: Date.now(), pages: newOrder } : d)),
  );
  await persistAll();
  showToast("Page order updated");
}

export async function quickRotatePage(docId: string, pageId: string) {
  const doc = _documents().find((d) => d.id === docId);
  const page = doc?.pages.find((p) => p.id === pageId);
  if (!doc || !page) return;
  const nextRot = ((page.rotation + 90) % 360) as 0 | 90 | 180 | 270;
  const out = await processPageImage({
    originalUrl: page.originalUrl,
    crop: page.crop,
    rotation: nextRot,
    filter: page.filter,
    brightness: page.brightness,
    contrast: page.contrast,
    watermark: page.watermark,
    signature: page.signature,
    eraseBoxes: page.eraseBoxes,
    timestampOverlay: page.timestampOverlay,
    quality: 0.85,
  });
  _documents.update((list) =>
    list.map((d) =>
      d.id === docId
        ? {
            ...d,
            updatedAt: Date.now(),
            pages: d.pages.map((p) =>
              p.id === pageId
                ? {
                    ...p,
                    rotation: nextRot,
                    processedUrl: out.dataUrl,
                    width: out.width,
                    height: out.height,
                    byteSize: out.byteSize,
                  }
                : p,
            ),
          }
        : d,
    ),
  );
  await persistAll();
}

// --- Folders ---
export async function createFolder(name: string) {
  const trimmed = name.trim();
  if (!trimmed) return;
  const folder: Folder = {
    id: nextId("folder"),
    name: trimmed,
    icon: "folder",
    createdAt: Date.now(),
  };
  _folders.update((list) => [...list, folder]);
  _activeModal.set(null);
  await persistAll();
  showToast(`Created folder "${trimmed}"`);
}

export async function deleteFolder(folderId: string) {
  _folders.update((list) => list.filter((f) => f.id !== folderId || f.system));
  _documents.update((list) => list.map((d) => (d.folderId === folderId ? { ...d, folderId: null } : d)));
  if (_activeFolderId() === folderId) _activeFolderId.set(null);
  await persistAll();
  showToast("Folder removed", "info");
}

// --- Signatures, Watermark, Smart Erase, OCR, Lock ---
export async function saveSignature(name: string, strokes: StrokePath[]): Promise<SignatureItem> {
  const item: SignatureItem = {
    id: nextId("sig"),
    name: name.trim() || `Signature ${_signatures().length + 1}`,
    createdAt: Date.now(),
    strokes,
  };
  _signatures.update((list) => [item, ...list]);
  await persistAll();
  showToast(`Saved signature "${item.name}"`);
  return item;
}

export async function deleteSignature(sigId: string) {
  _signatures.update((list) => list.filter((s) => s.id !== sigId));
  await persistAll();
}

export async function applySignatureToPage(
  docId: string,
  pageId: string,
  placed: PlacedSignature,
) {
  const doc = _documents().find((d) => d.id === docId);
  const page = doc?.pages.find((p) => p.id === pageId);
  if (!doc || !page) return;

  const out = await processPageImage({
    originalUrl: page.originalUrl,
    crop: page.crop,
    rotation: page.rotation,
    filter: page.filter,
    brightness: page.brightness,
    contrast: page.contrast,
    watermark: page.watermark,
    signature: placed,
    eraseBoxes: page.eraseBoxes,
    timestampOverlay: page.timestampOverlay,
    quality: 0.85,
  });

  _documents.update((list) =>
    list.map((d) =>
      d.id === docId
        ? {
            ...d,
            folderId: d.folderId ?? "folder-signed",
            docType: "signed",
            tags: d.tags.includes("Signed") ? d.tags : [...d.tags, "Signed"],
            updatedAt: Date.now(),
            pages: d.pages.map((p) =>
              p.id === pageId
                ? {
                    ...p,
                    signature: placed,
                    processedUrl: out.dataUrl,
                    width: out.width,
                    height: out.height,
                    byteSize: out.byteSize,
                  }
                : p,
            ),
          }
        : d,
    ),
  );
  _activeModal.set(null);
  await persistAll();
  showToast("Signature stamped onto document");
}

export async function applyWatermarkToDoc(docId: string, wm: WatermarkConfig) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  _busyMessage.set("Applying watermark...");
  try {
    const nextPages: ScanPage[] = [];
    for (const p of doc.pages) {
      const out = await processPageImage({
        originalUrl: p.originalUrl,
        crop: p.crop,
        rotation: p.rotation,
        filter: p.filter,
        brightness: p.brightness,
        contrast: p.contrast,
        watermark: wm,
        signature: p.signature,
        eraseBoxes: p.eraseBoxes,
        timestampOverlay: p.timestampOverlay,
        quality: 0.85,
      });
      nextPages.push({
        ...p,
        watermark: wm,
        processedUrl: out.dataUrl,
        width: out.width,
        height: out.height,
        byteSize: out.byteSize,
      });
    }
    _documents.update((list) =>
      list.map((d) => (d.id === docId ? { ...d, updatedAt: Date.now(), pages: nextPages } : d)),
    );
    _activeModal.set(null);
    await persistAll();
    showToast(wm.enabled ? `Watermark "${wm.text}" applied` : "Watermark removed");
  } finally {
    _busyMessage.set(null);
  }
}

export async function applyEraseBoxesToPage(docId: string, pageId: string, boxes: EraseBox[]) {
  const doc = _documents().find((d) => d.id === docId);
  const page = doc?.pages.find((p) => p.id === pageId);
  if (!doc || !page) return;
  const out = await processPageImage({
    originalUrl: page.originalUrl,
    crop: page.crop,
    rotation: page.rotation,
    filter: page.filter,
    brightness: page.brightness,
    contrast: page.contrast,
    watermark: page.watermark,
    signature: page.signature,
    eraseBoxes: boxes,
    timestampOverlay: page.timestampOverlay,
    quality: 0.85,
  });
  _documents.update((list) =>
    list.map((d) =>
      d.id === docId
        ? {
            ...d,
            updatedAt: Date.now(),
            pages: d.pages.map((p) =>
              p.id === pageId
                ? {
                    ...p,
                    eraseBoxes: boxes,
                    processedUrl: out.dataUrl,
                    width: out.width,
                    height: out.height,
                    byteSize: out.byteSize,
                  }
                : p,
            ),
          }
        : d,
    ),
  );
  _activeModal.set(null);
  await persistAll();
  showToast("Smart Erase applied");
}

export async function updatePageOcrText(docId: string, pageId: string, text: string) {
  _documents.update((list) =>
    list.map((d) =>
      d.id === docId
        ? {
            ...d,
            updatedAt: Date.now(),
            pages: d.pages.map((p) => (p.id === pageId ? { ...p, ocrText: text } : p)),
          }
        : d,
    ),
  );
  await persistAll();
  showToast("Extracted text updated");
}

export async function setDocumentLockPin(docId: string, pin: string | undefined) {
  _documents.update((list) =>
    list.map((d) => (d.id === docId ? { ...d, lockedPin: pin || undefined, updatedAt: Date.now() } : d)),
  );
  _activeModal.set(null);
  await persistAll();
  showToast(pin ? "Document protected with PIN" : "PIN lock removed");
}

// --- Multi-Document & PDF Operations ---
export async function mergeDocuments(docIds: string[], mergedTitle: string) {
  const chosen = docIds
    .map((id) => _documents().find((d) => d.id === id))
    .filter((d): d is ScanDocument => Boolean(d));
  if (chosen.length < 2) return;

  const combinedPages: ScanPage[] = [];
  for (const d of chosen) {
    for (const p of d.pages) {
      combinedPages.push({ ...p, id: nextId("page") });
    }
  }
  const now = Date.now();
  const merged: ScanDocument = {
    id: nextId("doc"),
    title: mergedTitle.trim() || `Merged PDF (${combinedPages.length} pages)`,
    folderId: null,
    pages: combinedPages,
    createdAt: now,
    updatedAt: now,
    tags: ["Merged", "PDF"],
    docType: "document",
  };
  _documents.update((list) => [merged, ...list]);
  _activeModal.set(null);
  _activeDocId.set(merged.id);
  await persistAll();
  showToast(`Merged ${chosen.length} documents (${combinedPages.length} pages)`);
}

export async function extractPagesIntoNewDoc(docId: string, indices: number[], title: string) {
  const src = _documents().find((d) => d.id === docId);
  if (!src || indices.length === 0) return;
  const pages = indices
    .map((idx) => src.pages[idx])
    .filter((p): p is ScanPage => Boolean(p))
    .map((p) => ({ ...p, id: nextId("page") }));
  const now = Date.now();
  const created: ScanDocument = {
    id: nextId("doc"),
    title: title.trim() || `${src.title} (Extracted)`,
    folderId: src.folderId,
    pages,
    createdAt: now,
    updatedAt: now,
    tags: ["Extracted"],
    docType: src.docType,
  };
  _documents.update((list) => [created, ...list]);
  _activeModal.set(null);
  _activeDocId.set(created.id);
  await persistAll();
  showToast(`Extracted ${pages.length} page(s) into new document`);
}

export async function createIdCardDocument(frontUrl: string, backUrl: string, title: string) {
  _busyMessage.set("Composing A4 ID Card sheet...");
  try {
    const composed = await composeIdCardSheet(frontUrl, backUrl);
    const now = Date.now();
    const doc: ScanDocument = {
      id: nextId("doc"),
      title: title.trim() || "ID Card (Front & Back)",
      folderId: null,
      createdAt: now,
      updatedAt: now,
      tags: ["ID Card", "A4 Ready"],
      docType: "id-card",
      pages: [
        {
          id: nextId("page"),
          originalUrl: composed.dataUrl,
          processedUrl: composed.dataUrl,
          width: composed.width,
          height: composed.height,
          byteSize: composed.byteSize,
          crop: FULL_CROP,
          rotation: 0,
          filter: "original",
          brightness: 0,
          contrast: 0,
          eraseBoxes: [],
          ocrText: "ID Card — Front & Back composite formatted to A4 sheet.",
        },
      ],
    };
    _documents.update((list) => [doc, ...list]);
    _activeModal.set(null);
    _activeDocId.set(doc.id);
    await persistAll();
    showToast("Created print-ready A4 ID Card sheet");
  } finally {
    _busyMessage.set(null);
  }
}

export async function exportDocAsPdf(docId: string, compression?: CompressionTier) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  _busyMessage.set("Building PDF 1.4 binary...");
  try {
    const res = await downloadPdfDocument(
      doc,
      _settings().defaultPageSize,
      compression ?? _settings().defaultCompression,
    );
    showToast(`Exported ${res.filename} (${formatBytes(res.byteSize)})`);
  } finally {
    _busyMessage.set(null);
  }
}

export async function exportDocAsLongImage(docId: string) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  _busyMessage.set("Stitching long image...");
  try {
    const res = await downloadLongImage(doc);
    showToast(`Saved ${res.filename} (${formatBytes(res.byteSize)})`);
  } finally {
    _busyMessage.set(null);
  }
}

export async function exportDocAsImages(docId: string) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  const count = await downloadPageImages(doc);
  showToast(`Exported ${count} page image(s)`);
}

export async function exportDocConverted(docId: string, fmt: "word" | "excel" | "txt") {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  const res = await downloadConvertedFile(doc, fmt);
  showToast(`Exported ${res.filename}`);
}

export async function exportLocalBackup() {
  const res = await downloadJsonBackup({
    app: "Leafscan",
    version: "1.0.0",
    exportedAt: new Date().toISOString(),
    folders: _folders(),
    signatures: _signatures(),
    documents: _documents(),
  });
  showToast(`Backup saved: ${res.filename}`);
}

export async function printDoc(docId: string) {
  const doc = _documents().find((d) => d.id === docId);
  if (!doc) return;
  await printDocument(doc);
  showToast("Opened print preview", "info");
}

export async function clearAllDocuments() {
  _documents.set([]);
  _activeDocId.set(null);
  await persistAll();
  showToast("Cleared all documents", "info");
}

// --- Unified Tool Launcher ---
export async function launchTool(tool: ToolId, docId?: string) {
  switch (tool) {
    case "smart-scan":
    case "batch-scan":
      openScannerScreen({ mode: "docs" });
      return;
    case "timestamp":
      openScannerScreen({ mode: "docs", addTimestamp: true });
      return;
    case "whiteboard":
      openScannerScreen({ mode: "whiteboard", forcedFilter: "whiteboard" });
      return;
    case "formula":
      openScannerScreen({ mode: "formula", forcedFilter: "bw" });
      return;
    case "book":
    case "slides":
      openScannerScreen({ mode: "book", forcedFilter: "magic" });
      return;
    case "id-cards":
    case "id-photo":
      openScannerScreen({ mode: "id-card" });
      return;
    case "import-images":
      await importImagesFromDevice();
      return;
    case "import-files":
      openImportFilesScreen();
      return;
    case "qr-scan":
      openScannerScreen({ mode: "qr" });
      return;
    case "backup":
      await exportLocalBackup();
      return;
    case "merge-files":
      _activeModal.set({ type: "merge" });
      return;
    default:
      break;
  }

  // Format conversion tools launched without an explicit docId open the full CamScanner ConvertScreen
  const explicitTargetId = docId ?? activeDocument()?.id;
  if (!explicitTargetId) {
    const convertMap: Partial<Record<ToolId, ConvertFormat>> = {
      "to-word": "word",
      "to-excel": "excel",
      "to-txt": "txt",
      "pdf-to-images": "jpg",
      "pdf-to-long-image": "long-image",
    };
    const fmt = convertMap[tool];
    if (fmt) {
      openConvertScreen(fmt);
      return;
    }

    // Document-action tools ALWAYS open SelectDocumentScreen (Scan New / Gallery / Choose Doc)
    const labels: Partial<Record<ToolId, [string, string]>> = {
      "extract-text": ["Extract Text (OCR)", "Scan a page or pick a document to extract text"],
      sign: ["Sign Document", "Choose a document to place your signature on"],
      watermark: ["Add Watermark", "Choose a document to stamp a custom watermark on"],
      "smart-erase": ["Smart Erase", "Choose a document to clean or redact areas"],
      "restore-photo": ["Restore & Enhance", "Choose a document to open in the enhancement studio"],
      "extract-pages": ["Extract PDF Pages", "Choose a document to extract pages from"],
      "reorder-pages": ["Reorder Pages", "Choose a document to rearrange its pages"],
      "lock-pdf": ["Lock Document", "Choose a document to protect with a PIN"],
      "compress-pdf": ["Compress PDF", "Choose a document to reduce PDF file size"],
      print: ["Print Document", "Choose a document to print"],
    };
    const [title, subtitle] = labels[tool] ?? ["Choose Document", "Select a document to continue"];
    pushScreen({ type: "select-doc", tool, title, subtitle });
    return;
  }

  await runDocumentTool(tool, explicitTargetId);
}

export async function runDocumentTool(tool: ToolId, docId: string) {
  const target = _documents().find((d) => d.id === docId);
  if (!target) return;
  const firstPage = target.pages[0];
  if (!firstPage) return;

  switch (tool) {
    case "extract-text":
      _activeModal.set({ type: "ocr", docId: target.id, pageId: firstPage.id });
      break;
    case "to-word":
      await exportDocConverted(target.id, "word");
      break;
    case "to-excel":
      await exportDocConverted(target.id, "excel");
      break;
    case "to-txt":
      await exportDocConverted(target.id, "txt");
      break;
    case "pdf-to-images":
      await exportDocAsImages(target.id);
      break;
    case "pdf-to-long-image":
      await exportDocAsLongImage(target.id);
      break;
    case "sign":
      _activeModal.set({ type: "signature", docId: target.id, pageId: firstPage.id });
      break;
    case "watermark":
      _activeModal.set({ type: "watermark", docId: target.id, pageId: firstPage.id });
      break;
    case "smart-erase":
      _activeModal.set({ type: "smart-erase", docId: target.id, pageId: firstPage.id });
      break;
    case "restore-photo":
      openEditorForExistingPage(target.id, firstPage.id);
      break;
    case "extract-pages":
      _activeModal.set({ type: "extract-reorder", docId: target.id, initialMode: "extract" });
      break;
    case "reorder-pages":
      _activeModal.set({ type: "extract-reorder", docId: target.id, initialMode: "reorder" });
      break;
    case "lock-pdf":
      _activeModal.set({ type: "lock", docId: target.id });
      break;
    case "compress-pdf":
      _activeModal.set({ type: "compress", docId: target.id });
      break;
    case "print":
      await printDoc(target.id);
      break;
    default:
      break;
  }
}
