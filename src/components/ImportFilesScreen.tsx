import { Scroll, Text, token, View } from "nsh";
import {
  closeScreen,
  importFilesFromDevice,
  importImagesFromDevice,
} from "../store";
import { Icon, type IconName } from "../ui/Icons";

interface ImportSourceItem {
  id: string;
  label: string;
  subtitle: string;
  icon: IconName;
  iconBg: string;
  iconColor: string;
  action: () => void;
}

/**
 * Full-screen Import Files experience matching CamScanner's clean source list
 * (File manager, Photo Gallery, Cloud/Device Files, JSON Vault Backup).
 */
export function ImportFilesScreen() {
  const sources: ImportSourceItem[] = [
    {
      id: "file-manager",
      label: "File manager",
      subtitle: "Browse device storage for images, PDFs, or text files",
      icon: "device",
      iconBg: "#12b886",
      iconColor: "#ffffff",
      action: () => {
        closeScreen();
        void importFilesFromDevice();
      },
    },
    {
      id: "gallery",
      label: "Photo Gallery",
      subtitle: "Select one or multiple photos from your photo library",
      icon: "image",
      iconBg: "#2563eb",
      iconColor: "#ffffff",
      action: () => {
        closeScreen();
        void importImagesFromDevice();
      },
    },
    {
      id: "files",
      label: "Files & Cloud Drives",
      subtitle: "Open system Files chooser (Downloads, Google Drive, SD card)",
      icon: "folder",
      iconBg: "#3b82f6",
      iconColor: "#ffffff",
      action: () => {
        closeScreen();
        void importFilesFromDevice();
      },
    },
    {
      id: "backup",
      label: "Restore Vault Backup (.json)",
      subtitle: "Import a previously exported Leafscan JSON archive",
      icon: "upload",
      iconBg: "#64748b",
      iconColor: "#ffffff",
      action: () => {
        closeScreen();
        void importFilesFromDevice();
      },
    },
  ];

  return (
    <View
      testID="import-files-screen"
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
      {/* Clean CamScanner-style Top Navigation Bar */}
      <View
        class="flex-row items-center gap-3 px-4 pb-3 border-b border-border bg-card"
        style={{ paddingTop: "calc(env(safe-area-inset-top) + 12px)" }}
      >
        <View
          role="button"
          testID="import-files-back-btn"
          accessibilityLabel="Back"
          onPress={() => closeScreen()}
          activeStyle={{ opacity: 0.65 }}
          class="w-10 h-10 rounded-full items-center justify-center"
        >
          <Icon name="back" size={22} color={token("foreground")} />
        </View>
        <Text class="text-lg font-bold text-foreground">Import Files</Text>
      </View>

      {/* Source Rows */}
      <Scroll class="flex-1" contentStyle={{ padding: 16, gap: 10, paddingBottom: 48 }}>
        {sources.map((src) => (
          <View
            role="button"
            testID={`import-source-${src.id}`}
            onPress={src.action}
            activeStyle={{ opacity: 0.82, transform: [{ scale: 0.99 }] }}
            class="flex-row items-center gap-4 px-4 py-3.5 rounded-[16px] bg-card"
            style={{
              borderWidth: 1,
              borderColor: token("border"),
              borderCurve: "continuous",
            }}
          >
            <View
              class="w-11 h-11 rounded-[12px] items-center justify-center"
              style={{ backgroundColor: src.iconBg, borderCurve: "continuous" }}
            >
              <Icon name={src.icon} size={22} color={src.iconColor} />
            </View>
            <View class="flex-1 gap-0.5">
              <Text class="text-sm font-bold text-foreground">{src.label}</Text>
              <Text class="text-xs text-muted-foreground">{src.subtitle}</Text>
            </View>
            <Icon name="chevron-right" size={18} color={token("muted-foreground")} />
          </View>
        ))}
      </Scroll>
    </View>
  );
}
