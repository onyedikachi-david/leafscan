import { mount, Text, token, View, windowSize } from "nsh";
import { Window } from "nsh/desktop";
import { Head } from "nsh/web";
import { DocumentViewer } from "./src/components/DocumentViewer";
import { ScanEditorModal } from "./src/components/ScanEditorModal";
import { ActiveModalHost } from "./src/components/ToolModals";
import { FilesPage } from "./src/pages/FilesPage";
import { HomePage } from "./src/pages/HomePage";
import { SettingsPage } from "./src/pages/SettingsPage";
import { ToolsPage } from "./src/pages/ToolsPage";
import {
  activeDocId,
  activeTab,
  busyMessage,
  documents,
  initStore,
  openCaptureFlow,
  openEditorForRawImage,
  setActiveTab,
  showToast,
  toasts,
} from "./src/store";
import type { TabId } from "./src/types";
import { Icon, type IconName } from "./src/ui/Icons";

const NAV_ITEMS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "files", label: "Files", icon: "files" },
  { id: "tools", label: "Tools", icon: "tools" },
  { id: "settings", label: "Me", icon: "me" },
];

function LeafscanApp() {
  initStore();

  const isWide = () => windowSize().width >= 820;
  const showFab = () => (activeTab() === "home" || activeTab() === "files") && !activeDocId();

  const handleFileDrop = async (e: {
    files: { file: File | null; name: string; type: string; size: number; status: "read" | "tooLarge" }[];
  }) => {
    const imgFile = e.files.find((f) => f.file && f.type.startsWith("image/"));
    if (!imgFile?.file) return;
    try {
      const buf = await imgFile.file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let bin = "";
      for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
      const dataUrl = `data:${imgFile.type};base64,${btoa(bin)}`;
      await openEditorForRawImage(dataUrl, imgFile.name.replace(/\.[^.]+$/, "") || "Dropped Scan");
    } catch {
      showToast("Could not read dropped image", "error");
    }
  };

  return (
    <View
      onFileDrop={handleFileDrop}
      class="flex-1 bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
    >
      <Head
        title="Leafscan — Open-Source Document Scanner"
        description="Local-first, open-source CamScanner alternative built with Native Shell (nsh)."
      />

      {/* Responsive Shell: Desktop Sidebar Rail OR Mobile Full-Width + Bottom Tabs */}
      <View class={isWide() ? "flex-1 flex-row" : "flex-1"}>
        <If when={isWide()}>
          {() => (
            <View
              class="bg-sidebar border-r border-sidebar-border px-3.5 py-5 justify-between"
              style={{ width: 236 }}
            >
              <View class="gap-5">
                <View class="flex-row items-center gap-2.5 px-2">
                  <View class="w-9 h-9 rounded-xl bg-primary items-center justify-center">
                    <Icon name="leaf" size={20} color={token("primary-foreground")} />
                  </View>
                  <View>
                    <Text class="text-base font-bold text-sidebar-foreground">Leafscan</Text>
                    <Text class="text-[11px] text-muted-foreground">Open-Source Scanner</Text>
                  </View>
                </View>

                <View
                  role="button"
                  testID="sidebar-scan-btn"
                  onPress={() => openCaptureFlow()}
                  class="flex-row items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary active:opacity-90"
                >
                  <Icon name="camera" size={18} color={token("primary-foreground")} />
                  <Text class="text-sm font-bold text-primary-foreground">New Scan</Text>
                </View>

                <View class="gap-1">
                  {NAV_ITEMS.map((item) => (
                    <View
                      role="button"
                      testID={`nav-${item.id}`}
                      onPress={() => setActiveTab(item.id)}
                      class={`flex-row items-center gap-3 px-3 py-2.5 rounded-xl ${
                        activeTab() === item.id
                          ? "bg-sidebar-accent"
                          : "bg-transparent active:bg-muted/60"
                      }`}
                    >
                      <Icon
                        name={item.icon}
                        size={19}
                        color={
                          activeTab() === item.id
                            ? token("sidebar-accent-foreground")
                            : token("muted-foreground")
                        }
                      />
                      <Text
                        class={`text-sm font-semibold ${
                          activeTab() === item.id
                            ? "text-sidebar-accent-foreground"
                            : "text-sidebar-foreground"
                        }`}
                      >
                        {item.label}
                      </Text>
                    </View>
                  ))}
                </View>
              </View>

              <View class="p-3 rounded-xl bg-background border border-border gap-1">
                <Text class="text-xs font-bold text-primary">Local Vault Active</Text>
                <Text class="text-[11px] text-muted-foreground">
                  {documents().length} document(s) stored privately on this device.
                </Text>
              </View>
            </View>
          )}
        </If>

        {/* Main Content Viewport */}
        <View class="flex-1 relative">
          <View class="flex-1 w-full self-center" style={{ maxWidth: isWide() ? 920 : undefined }}>
            <If when={activeTab() === "home"}>{() => <HomePage />}</If>
            <If when={activeTab() === "files"}>{() => <FilesPage />}</If>
            <If when={activeTab() === "tools"}>{() => <ToolsPage />}</If>
            <If when={activeTab() === "settings"}>{() => <SettingsPage />}</If>
          </View>

          {/* Floating Emerald Camera FAB (matches CamScanner Home & Files) */}
          <If when={showFab() && !isWide()}>
            {() => (
              <View
                role="button"
                testID="camera-fab"
                accessibilityLabel="Scan new document"
                onPress={() => openCaptureFlow()}
                class="absolute w-14 h-14 rounded-full bg-primary items-center justify-center active:opacity-85"
                style={{
                  right: 18,
                  bottom: 18,
                  boxShadow: "0 8px 20px rgba(15, 169, 124, 0.38)",
                }}
              >
                <Icon name="camera" size={26} color={token("primary-foreground")} />
              </View>
            )}
          </If>
        </View>
      </View>

      {/* Mobile Bottom 4-Tab Navigation Bar */}
      <If when={!isWide()}>
        {() => (
          <View class="flex-row items-center bg-card border-t border-border py-2 px-2">
            {NAV_ITEMS.map((item) => (
              <View
                role="button"
                testID={`nav-${item.id}`}
                onPress={() => setActiveTab(item.id)}
                class="flex-1 items-center justify-center gap-1 py-1 rounded-xl active:bg-muted/50"
              >
                <Icon
                  name={item.icon}
                  size={21}
                  color={activeTab() === item.id ? token("primary") : token("muted-foreground")}
                />
                <Text
                  class={`text-[11px] font-semibold ${
                    activeTab() === item.id ? "text-primary" : "text-muted-foreground"
                  }`}
                >
                  {item.label}
                </Text>
              </View>
            ))}
          </View>
        )}
      </If>

      {/* Full-Screen Overlays & Modals */}
      <DocumentViewer />
      <ScanEditorModal />
      <ActiveModalHost />

      {/* Busy Processing Indicator */}
      <If when={Boolean(busyMessage())}>
        {() => (
          <View
            class="absolute inset-0 items-center justify-center"
            style={{ backgroundColor: "rgba(9, 13, 12, 0.45)", zIndex: 70 }}
          >
            <View class="px-5 py-3.5 rounded-2xl bg-card border border-border flex-row items-center gap-3">
              <Icon name="sparkles" size={18} color={token("primary")} />
              <Text class="text-sm font-semibold text-foreground">{busyMessage()}</Text>
            </View>
          </View>
        )}
      </If>

      {/* Floating Toast Stack */}
      <If when={toasts().length > 0}>
        {() => (
          <View
            class="absolute left-4 right-4 items-center gap-2"
            style={{ top: 18, zIndex: 80, pointerEvents: "none" }}
          >
            <Each of={toasts()} key={(t) => t.id}>
              {(toast) => (
                <View
                  class={`px-4 py-2.5 rounded-full border ${
                    toast().tone === "error"
                      ? "bg-destructive border-destructive"
                      : toast().tone === "info"
                        ? "bg-card border-border"
                        : "bg-primary border-primary"
                  }`}
                >
                  <Text
                    class={`text-xs font-semibold ${
                      toast().tone === "info" ? "text-foreground" : "text-primary-foreground"
                    }`}
                  >
                    {toast().text}
                  </Text>
                </View>
              )}
            </Each>
          </View>
        )}
      </If>
    </View>
  );
}

mount(() => (
  <Window id="main">
    <LeafscanApp />
  </Window>
));
