import { mount, Text, token, View, windowSize } from "nsh";
import { Window } from "nsh/desktop";
import { Head } from "nsh/web";
import { DocumentViewer } from "./src/components/DocumentViewer";
import { OnboardingFlow } from "./src/components/OnboardingFlow";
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
  showOnboarding,
  showToast,
  toasts,
} from "./src/store";
import type { TabId } from "./src/types";
import { Icon, type IconName } from "./src/ui/Icons";
import { GlassPanel } from "./src/ui/LiquidGlass";

const NAV_ITEMS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "files", label: "Files", icon: "files" },
  { id: "tools", label: "Tools", icon: "tools" },
  { id: "settings", label: "Me", icon: "me" },
];

function LeafscanApp() {
  initStore();

  const isWide = () => windowSize().width >= 820;
  const showFab = () =>
    (activeTab() === "home" || activeTab() === "files") && !activeDocId() && !showOnboarding();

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
      class="flex-1 bg-background pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] relative"
    >
      <Head
        title="Leafscan — Open-Source Document Scanner"
        description="Local-first, no-login open-source document scanner built with Native Shell (nsh) and Rust."
      />

      {/* Responsive Shell: Floating Liquid Glass Sidebar Rail (Desktop) OR Floating Glass Bottom Dock (Mobile) */}
      <View class={isWide() ? "flex-1 flex-row" : "flex-1"}>
        <If when={isWide()}>
          {() => (
            <View class="p-3.5" style={{ width: 248 }}>
              <GlassPanel
                elevation="floating"
                class="flex-1 rounded-[24px] px-3.5 py-5 justify-between"
              >
                <View class="gap-5">
                  <View class="flex-row items-center gap-2.5 px-2">
                    <View class="w-9 h-9 rounded-xl bg-primary items-center justify-center">
                      <Icon name="leaf" size={20} color={token("primary-foreground")} />
                    </View>
                    <View>
                      <Text class="text-base font-bold text-foreground">Leafscan</Text>
                      <Text class="text-[11px] text-muted-foreground">Open-Source Scanner</Text>
                    </View>
                  </View>

                  <View
                    role="button"
                    testID="sidebar-scan-btn"
                    onPress={() => openCaptureFlow()}
                    activeStyle={{ opacity: 0.88, transform: [{ scale: 0.98 }] }}
                    class="flex-row items-center justify-center gap-2 py-2.5 px-4 rounded-full bg-primary"
                    style={{
                      boxShadow: "inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 12px rgba(15,20,25,0.12)",
                      glassEffect: "clear interactive",
                    }}
                  >
                    <Icon name="camera" size={17} color={token("primary-foreground")} />
                    <Text class="text-sm font-semibold text-primary-foreground">New Scan</Text>
                  </View>

                  <View class="gap-1">
                    {NAV_ITEMS.map((item) => (
                      <View
                        role="button"
                        testID={`nav-${item.id}`}
                        onPress={() => setActiveTab(item.id)}
                        activeStyle={{ opacity: 0.8 }}
                        class={`flex-row items-center gap-3 px-3.5 py-2.5 rounded-xl ${
                          activeTab() === item.id
                            ? "bg-sidebar-accent border border-glass-border"
                            : "bg-transparent"
                        }`}
                      >
                        <Icon
                          name={item.icon}
                          size={18}
                          color={
                            activeTab() === item.id
                              ? token("primary")
                              : token("muted-foreground")
                          }
                        />
                        <Text
                          class={`text-sm font-semibold ${
                            activeTab() === item.id
                              ? "text-foreground"
                              : "text-muted-foreground"
                          }`}
                        >
                          {item.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                </View>

                <View class="p-3.5 rounded-2xl bg-muted/70 border border-border gap-1">
                  <Text class="text-xs font-semibold text-foreground">Local Vault · No Login</Text>
                  <Text class="text-[11px] text-muted-foreground">
                    {documents().length} document(s) stored privately on this device.
                  </Text>
                </View>
              </GlassPanel>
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

          {/* Floating Camera Orb FAB (Mobile) */}
          <If when={showFab() && !isWide()}>
            {() => (
              <View
                role="button"
                testID="camera-fab"
                accessibilityLabel="Scan new document"
                onPress={() => openCaptureFlow()}
                activeStyle={{ opacity: 0.88, transform: [{ scale: 0.94 }] }}
                class="absolute w-14 h-14 rounded-full bg-primary items-center justify-center"
                style={{
                  right: 18,
                  bottom: 90,
                  glassEffect: "regular interactive",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.28), 0 8px 20px rgba(15, 20, 25, 0.22)",
                }}
              >
                <Icon name="camera" size={25} color={token("primary-foreground")} />
              </View>
            )}
          </If>
        </View>
      </View>

      {/* Mobile Floating Liquid Glass Pill Bottom Dock */}
      <If when={!isWide()}>
        {() => (
          <View
            class="absolute left-4 right-4"
            style={{ bottom: 14, zIndex: 20 }}
          >
            <GlassPanel
              elevation="floating"
              class="flex-row items-center rounded-full py-2 px-2.5"
            >
              {NAV_ITEMS.map((item) => (
                <View
                  role="button"
                  testID={`nav-${item.id}`}
                  onPress={() => setActiveTab(item.id)}
                  activeStyle={{ opacity: 0.82, transform: [{ scale: 0.96 }] }}
                  class={`flex-1 items-center justify-center gap-0.5 py-1.5 rounded-full ${
                    activeTab() === item.id ? "bg-accent" : "bg-transparent"
                  }`}
                >
                  <Icon
                    name={item.icon}
                    size={20}
                    color={activeTab() === item.id ? token("primary") : token("muted-foreground")}
                  />
                  <Text
                    class={`text-[11px] font-bold ${
                      activeTab() === item.id ? "text-primary" : "text-muted-foreground"
                    }`}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </GlassPanel>
          </View>
        )}
      </If>

      {/* Full-Screen Overlays, Modals & Creative First-Launch Onboarding */}
      <DocumentViewer />
      <ScanEditorModal />
      <ActiveModalHost />
      <If when={showOnboarding()}>{() => <OnboardingFlow />}</If>

      {/* Busy Processing Glass Pill */}
      <If when={Boolean(busyMessage())}>
        {() => (
          <View
            class="absolute inset-0 items-center justify-center"
            style={{ backgroundColor: "rgba(6, 14, 12, 0.36)", backdropFilter: "blur(6px)", zIndex: 70 }}
          >
            <GlassPanel elevation="floating" class="px-5 py-3.5 rounded-full flex-row items-center gap-3">
              <Icon name="sparkles" size={18} color={token("primary")} />
              <Text class="text-sm font-bold text-foreground">{busyMessage()}</Text>
            </GlassPanel>
          </View>
        )}
      </If>

      {/* Floating Liquid Glass Toast Stack */}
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
                        ? "bg-glass-strong border-glass-border"
                        : "bg-primary border-primary"
                  }`}
                  style={{
                    backdropFilter: "blur(18px)",
                    boxShadow: "inset 0 1px 0 rgba(255,255,255,0.4), 0 10px 26px rgba(8,28,22,0.18)",
                  }}
                >
                  <Text
                    class={`text-xs font-bold ${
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
