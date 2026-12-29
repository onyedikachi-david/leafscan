import { Image, Text, token, View } from "nsh";
import { docTotalBytes, exportDocAsPdf, formatBytes, formatDate, openDocument } from "../store";
import type { ScanDocument } from "../types";
import { Icon } from "../ui/Icons";
import { GlassPanel } from "../ui/LiquidGlass";
import { BadgePill } from "../ui/Primitives";

export function DocumentCard(props: {
  doc: ScanDocument;
  layout?: "list" | "grid";
  selectable?: boolean;
  selected?: boolean;
  onToggleSelect?: (id: string) => void;
}) {
  const isGrid = () => props.layout === "grid";
  const thumb = () => props.doc.pages[0]?.processedUrl ?? "";
  const pageCount = () => props.doc.pages.length;

  const handlePress = () => {
    if (props.selectable && props.onToggleSelect) {
      props.onToggleSelect(props.doc.id);
    } else {
      openDocument(props.doc.id);
    }
  };

  return (
    <If
      when={isGrid()}
      else={
        <GlassPanel
          testID={`doc-card-${props.doc.id}`}
          elevation="regular"
          class="flex-row items-center gap-3 p-3 rounded-2xl"
          style={
            props.selected
              ? { borderColor: token("primary"), borderWidth: 1.5 }
              : undefined
          }
        >
          <View
            role="button"
            onPress={handlePress}
            activeStyle={{ opacity: 0.85 }}
            class="flex-1 flex-row items-center gap-3.5"
          >
            <If when={Boolean(props.selectable)}>
              {() => (
                <View
                  class={`w-5 h-5 rounded-md border items-center justify-center ${
                    props.selected ? "bg-primary border-primary" : "border-muted-foreground/50 bg-glass-subtle"
                  }`}
                >
                  <If when={Boolean(props.selected)}>
                    {() => <Icon name="check" size={13} color={token("primary-foreground")} />}
                  </If>
                </View>
              )}
            </If>

            <View
              class="rounded-xl overflow-hidden bg-glass-strong border border-glass-border items-center justify-center"
              style={{
                width: 56,
                height: 72,
                boxShadow: "0 4px 12px rgba(8, 28, 22, 0.09)",
              }}
            >
              <If
                when={!props.doc.lockedPin && Boolean(thumb())}
                else={<Icon name="lock" size={20} color={token("primary")} />}
              >
                {() => (
                  <Image
                    src={thumb()}
                    style={{ width: 56, height: 72, objectFit: "cover" }}
                  />
                )}
              </If>
            </View>

            <View class="flex-1 gap-1">
              <View class="flex-row items-center gap-1.5">
                <Text class="text-sm font-bold text-foreground flex-1 line-clamp-1">
                  {props.doc.title}
                </Text>
                <If when={Boolean(props.doc.lockedPin)}>
                  {() => <Icon name="lock" size={13} color={token("primary")} />}
                </If>
              </View>
              <Text class="text-xs text-muted-foreground">
                {formatDate(props.doc.updatedAt)} · {pageCount()} {pageCount() === 1 ? "page" : "pages"} ·{" "}
                {formatBytes(docTotalBytes(props.doc))}
              </Text>
              <View class="flex-row items-center gap-1.5 mt-0.5 flex-wrap">
                <BadgePill
                  label={props.doc.pages[0]?.filter === "magic" ? "Magic Color" : (props.doc.pages[0]?.filter ?? "scan").toUpperCase()}
                  tone="emerald"
                />
                <If when={props.doc.docType === "signed"}>
                  {() => <BadgePill label="Signed" tone="blue" />}
                </If>
                <If when={props.doc.docType === "id-card"}>
                  {() => <BadgePill label="ID Card" tone="cyan" />}
                </If>
              </View>
            </View>
          </View>

          <If when={!props.selectable}>
            {() => (
              <GlassPanel
                role="button"
                elevation="subtle"
                accessibilityLabel={`Export ${props.doc.title} as PDF`}
                onPress={() => exportDocAsPdf(props.doc.id)}
                class="w-10 h-10 rounded-full items-center justify-center"
              >
                <Icon name="download" size={17} color={token("primary")} />
              </GlassPanel>
            )}
          </If>
        </GlassPanel>
      }
    >
      {() => (
        <GlassPanel
          role="button"
          testID={`doc-card-${props.doc.id}`}
          elevation="regular"
          onPress={handlePress}
          class="rounded-2xl overflow-hidden"
          style={{
            width: "48%",
            ...(props.selected ? { borderColor: token("primary"), borderWidth: 1.5 } : {}),
          }}
        >
          <View
            class="w-full bg-glass-subtle items-center justify-center relative"
            style={{ height: 152 }}
          >
            <If
              when={!props.doc.lockedPin && Boolean(thumb())}
              else={<Icon name="lock" size={28} color={token("primary")} />}
            >
              {() => (
                <Image
                  src={thumb()}
                  style={{ width: "100%", height: 152, objectFit: "cover" }}
                />
              )}
            </If>
            <View
              class="absolute px-2.5 py-0.5 rounded-full"
              style={{
                right: 8,
                bottom: 8,
                backgroundColor: "rgba(9, 20, 17, 0.72)",
                backdropFilter: "blur(10px)",
              }}
            >
              <Text class="text-[10px] font-semibold text-surface-dark-fg">
                {pageCount()} {pageCount() === 1 ? "pg" : "pgs"}
              </Text>
            </View>
          </View>
          <View class="p-3 gap-1">
            <Text class="text-xs font-bold text-foreground line-clamp-1">
              {props.doc.title}
            </Text>
            <Text class="text-[11px] text-muted-foreground line-clamp-1">
              {formatDate(props.doc.updatedAt)} · {formatBytes(docTotalBytes(props.doc))}
            </Text>
          </View>
        </GlassPanel>
      )}
    </If>
  );
}
