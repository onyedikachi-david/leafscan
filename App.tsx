import { mount, safeArea, Text, token, View, windowSize } from "nsh";
import { Window } from "nsh/desktop";
import { BackHandler } from "nsh/mobile";
import { Head } from "nsh/web";
import { ConvertScreen, SelectDocumentScreen } from "./src/components/ConvertScreen";
import { DocumentViewer } from "./src/components/DocumentViewer";
import { ImportFilesScreen } from "./src/components/ImportFilesScreen";
import { OnboardingFlow } from "./src/components/OnboardingFlow";
import { ScanEditorModal } from "./src/components/ScanEditorModal";
import { ScannerCameraScreen } from "./src/components/ScannerCameraScreen";
import { ActiveModalHost } from "./src/components/ToolModals";
import { FilesPage } from "./src/pages/FilesPage";
import { HomePage } from "./src/pages/HomePage";
import { SettingsPage } from "./src/pages/SettingsPage";
import { ToolsPage } from "./src/pages/ToolsPage";
import {
  activeDocId,
  activeFolderId,
  activeModal,
  activeScreen,
  activeTab,
  busyMessage,
  closeDocument,
  closeModal,
  closeScanEditor,
  closeScreen,
  documents,
  initStore,
  openCaptureFlow,
  openEditorForRawImage,
  scanEditor,
  setActiveFolderId,
  setActiveTab,
  showOnboarding,
  showToast,
  toasts,
} from "./src/store";
import type { TabId } from "./src/types";
import { Icon, type IconName } from "./src/ui/Icons";
import {
  GlassPanel,
  glassStateStyle,
  solidPrimaryActiveStyle,
  solidPrimaryButtonStyle,
} from "./src/ui/LiquidGlass";

const NAV_ITEMS: { id: TabId; label: string; icon: IconName }[] = [
  { id: "home", label: "Home", icon: "home" },
  { id: "files", label: "Files", icon: "files" },
  { id: "tools", label: "Tools", icon: "tools" },
  { id: "settings", label: "Me", icon: "me" },
];

function LeafscanApp() {
  initStore();

  // Intercept Android system Back gesture / button so swiping back navigates
  // cleanly through overlays, screens, documents, folders, and tabs instead of minimizing.
  BackHandler.on("press", () => {
    if (activeModal()) {
      closeModal();
      return true;
    }
    if (scanEditor()) {
      closeScanEditor();
      return true;
    }
    if (activeScreen()) {
      closeScreen();
      return true;
    }
    if (activeDocId()) {
      closeDocument();
      return true;
    }
    if (showOnboarding()) {
      return true;
    }
    if (activeFolderId()) {
      setActiveFolderId(null);
      return true;
    }
    if (activeTab() !== "home") {
      setActiveTab("home");
      return true;
    }
    return false;
  });

  const isWide = () => windowSize().width >= 820;
  const showFab = () =>
    (activeTab() === "home" || activeTab() === "files") && !activeDocId() && !activeScreen() && !showOnboarding();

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
        description="Local-first open-source document scanner built with Native Shell (nsh) and Rust."
      />

      {/* Responsive Shell: Floating Liquid Glass Sidebar Rail (Desktop) OR Floating Glass Bottom Dock (Mobile) */}
      <View class={isWide() ? "flex-1 flex-row" : "flex-1"}>
        <If when={isWide()}>
          {() => (
            <View class="p-3.5" style={{ width: 248 }}>
              <GlassPanel
                elevation="floating"
                class="flex-1 rounded-[22px] px-3.5 py-5 justify-between"
              >
                <View class="gap-5">
                  <View class="flex-row items-center gap-2.5 px-2">
                    <View
                      class="w-9 h-9 rounded-xl bg-primary items-center justify-center"
                      style={solidPrimaryButtonStyle()}
                    >
                      <Icon name="leaf" size={20} color={token("primary-foreground")} />
                    </View>
                    <View>
                      <Text class="text-base font-bold text-foreground">Leafscan</Text>
                      <Text class="text-[11px] text-muted-foreground">Document Scanner</Text>
                    </View>
                  </View>

                  <View
                    role="button"
                    testID="sidebar-scan-btn"
                    onPress={() => openCaptureFlow()}
                    activeStyle={solidPrimaryActiveStyle()}
                    class="flex-row items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-primary"
                    style={solidPrimaryButtonStyle()}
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
                        class="flex-row items-center gap-3 px-3.5 py-2.5 rounded-xl"
                        style={activeTab() === item.id ? glassStateStyle() : undefined}
                      >
                        <Icon
                          name={item.icon}
                          size={18}
                          color={
                            activeTab() === item.id
                              ? token("foreground")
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

                <GlassPanel elevation="subtle" class="p-3.5 rounded-[14px] gap-1">
                  <Text class="text-xs font-semibold text-foreground">On-Device Vault</Text>
                  <Text class="text-[11px] text-muted-foreground">
                    {documents().length} {documents().length === 1 ? "document" : "documents"} stored locally.
                  </Text>
                </GlassPanel>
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
                activeStyle={solidPrimaryActiveStyle()}
                class="absolute w-14 h-14 rounded-full bg-primary items-center justify-center"
                style={{
                  ...solidPrimaryButtonStyle(),
                  right: 18,
                  bottom: toasts().length > 0 ? 150 : 92,
                }}
              >
                <Icon name="camera" size={24} color={token("primary-foreground")} />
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
              class="flex-row items-center rounded-[28px] p-1.5 gap-1"
            >
              {NAV_ITEMS.map((item) => (
                <View
                  role="button"
                  testID={`nav-${item.id}`}
                  onPress={() => setActiveTab(item.id)}
                  activeStyle={{ opacity: 0.82, transform: [{ scale: 0.96 }] }}
                  class="flex-1 items-center justify-center gap-0.5 py-2 rounded-[22px]"
                  style={activeTab() === item.id ? glassStateStyle() : undefined}
                >
                  <Icon
                    name={item.icon}
                    size={19}
                    color={activeTab() === item.id ? token("foreground") : token("muted-foreground")}
                  />
                  <Text
                    class={`text-[11px] ${
                      activeTab() === item.id ? "font-bold text-foreground" : "font-medium text-muted-foreground"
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

      {/* Full-Screen Overlays, CamScanner Screens, Modals & Onboarding */}
      <DocumentViewer />
      <ScanEditorModal />
      <If when={activeScreen()?.type === "scanner"}>
        {() => {
          const s = activeScreen() as Extract<NonNullable<ReturnType<typeof activeScreen>>, { type: "scanner" }>;
          return (
            <ScannerCameraScreen
              initialMode={s.mode}
              targetDocId={s.targetDocId}
              addTimestamp={s.addTimestamp}
              forcedFilter={s.forcedFilter}
              convertAfter={s.convertAfter}
            />
          );
        }}
      </If>
      <If when={activeScreen()?.type === "import-files"}>{() => <ImportFilesScreen />}</If>
      <If when={activeScreen()?.type === "convert"}>
        {() => {
          const s = activeScreen() as Extract<NonNullable<ReturnType<typeof activeScreen>>, { type: "convert" }>;
          return <ConvertScreen initialFormat={s.format} />;
        }}
      </If>
      <If when={activeScreen()?.type === "select-doc"}>
        {() => {
          const s = activeScreen() as Extract<NonNullable<ReturnType<typeof activeScreen>>, { type: "select-doc" }>;
          return <SelectDocumentScreen tool={s.tool} title={s.title} subtitle={s.subtitle} />;
        }}
      </If>
      <ActiveModalHost />
      <If when={showOnboarding()}>{() => <OnboardingFlow />}</If>

      {/* Busy Processing Pill */}
      <If when={Boolean(busyMessage())}>
        {() => (
          <View
            class="absolute inset-0 items-center justify-center"
            style={{ backgroundColor: "rgba(10, 11, 14, 0.44)", backdropFilter: "blur(6px)", zIndex: 110 }}
          >
            <GlassPanel elevation="floating" class="px-5 py-3.5 rounded-full flex-row items-center gap-3">
              <Icon name="sparkles" size={18} color={token("foreground")} />
              <Text class="text-sm font-bold text-foreground">{busyMessage()}</Text>
            </GlassPanel>
          </View>
        )}
      </If>

      {/* Bottom Floating Toast Stack (cleanly above mobile bottom dock & safe-area) */}
      <If when={toasts().length > 0}>
        {() => (
          <View
            testID="toast-stack"
            class="absolute left-4 right-4 items-center gap-2"
            style={{
              bottom: activeScreen()
                ? safeArea().bottom + 28
                : isWide()
                  ? 26
                  : safeArea().bottom + 90,
              zIndex: 120,
              pointerEvents: "none",
            }}
          >
            <Each of={toasts()} key={(t) => t.id}>
              {(toast) => {
                const isErr = () => toast().tone === "error";
                const isSuccess = () => toast().tone === "success";
                return (
                  <View
                    class="flex-row items-center gap-2.5 px-4 py-2.5 rounded-full"
                    style={{
                      maxWidth: 360,
                      backgroundColor: isErr()
                        ? "#dc2626"
                        : isSuccess()
                          ? "#11161b"
                          : "#181b21",
                      borderWidth: 1,
                      borderColor: isErr()
                        ? "rgba(255,255,255,0.22)"
                        : isSuccess()
                          ? "rgba(24,196,153,0.42)"
                          : "rgba(255,255,255,0.14)",
                      boxShadow: "0 12px 28px -8px rgba(0, 0, 0, 0.42)",
                    }}
                  >
                    <View
                      class="w-5 h-5 rounded-full items-center justify-center"
                      style={{
                        backgroundColor: isErr()
                          ? "rgba(255,255,255,0.22)"
                          : isSuccess()
                            ? "rgba(24,196,153,0.2)"
                            : "rgba(255,255,255,0.14)",
                      }}
                    >
                      <Icon
                        name={isErr() ? "close" : isSuccess() ? "check" : "sparkles"}
                        size={12}
                        color={isErr() ? "#ffffff" : isSuccess() ? "#18c499" : "#e5e7eb"}
                      />
                    </View>
                    <Text
                      class="text-xs font-semibold line-clamp-2"
                      style={{ color: "#f8fafc", flexShrink: 1 }}
                    >
                      {toast().text}
                    </Text>
                  </View>
                );
              }}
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
