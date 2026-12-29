import { Image, Text, token, View } from "nsh";
import { docTotalBytes, exportDocAsPdf, formatBytes, formatDate, openDocument } from "../store";
import type { ScanDocument } from "../types";
import { Icon } from "../ui/Icons";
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
        <View
          testID={`doc-card-${props.doc.id}`}
          class={`flex-row items-center gap-3 p-3 rounded-2xl bg-card border ${
            props.selected ? "border-primary bg-accent/40" : "border-border"
          }`}
        >
          <View
            role="button"
            onPress={handlePress}
            class="flex-1 flex-row items-center gap-3.5 active:opacity-80"
          >
            <If when={Boolean(props.selectable)}>
              {() => (
                <View
                  class={`w-5 h-5 rounded-md border items-center justify-center ${
                    props.selected ? "bg-primary border-primary" : "border-muted-foreground/50 bg-background"
                  }`}
                >
                  <If when={Boolean(props.selected)}>
                    {() => <Icon name="check" size={13} color={token("primary-foreground")} />}
                  </If>
                </View>
              )}
            </If>

            <View
              class="rounded-xl overflow-hidden bg-muted border border-border items-center justify-center"
              style={{ width: 54, height: 70 }}
            >
              <If
                when={!props.doc.lockedPin && Boolean(thumb())}
                else={<Icon name="lock" size={20} color={token("primary")} />}
              >
                {() => (
                  <Image
                    src={thumb()}
                    style={{ width: 54, height: 70, objectFit: "cover" }}
                  />
                )}
              </If>
            </View>

            <View class="flex-1 gap-1">
              <View class="flex-row items-center gap-1.5">
                <Text class="text-sm font-semibold text-foreground flex-1 line-clamp-1">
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
              <View
                role="button"
                accessibilityLabel={`Export ${props.doc.title} as PDF`}
                onPress={() => exportDocAsPdf(props.doc.id)}
                class="px-2.5 py-2 rounded-xl bg-secondary items-center justify-center active:opacity-80"
              >
                <Icon name="download" size={16} color={token("secondary-foreground")} />
              </View>
            )}
          </If>
        </View>
      }
    >
      {() => (
        <View
          role="button"
          testID={`doc-card-${props.doc.id}`}
          onPress={handlePress}
          class={`rounded-2xl bg-card border overflow-hidden active:opacity-90 ${
            props.selected ? "border-primary" : "border-border"
          }`}
          style={{ width: "48%" }}
        >
          <View
            class="w-full bg-muted items-center justify-center relative"
            style={{ height: 150 }}
          >
            <If
              when={!props.doc.lockedPin && Boolean(thumb())}
              else={<Icon name="lock" size={28} color={token("primary")} />}
            >
              {() => (
                <Image
                  src={thumb()}
                  style={{ width: "100%", height: 150, objectFit: "cover" }}
                />
              )}
            </If>
            <View
              class="absolute px-2 py-0.5 rounded-full"
              style={{ right: 8, bottom: 8, backgroundColor: "rgba(15, 23, 20, 0.72)" }}
            >
              <Text class="text-[10px] font-semibold text-surface-dark-fg">
                {pageCount()} {pageCount() === 1 ? "pg" : "pgs"}
              </Text>
            </View>
          </View>
          <View class="p-3 gap-1">
            <Text class="text-xs font-semibold text-foreground line-clamp-1">
              {props.doc.title}
            </Text>
            <Text class="text-[11px] text-muted-foreground line-clamp-1">
              {formatDate(props.doc.updatedAt)} · {formatBytes(docTotalBytes(props.doc))}
            </Text>
          </View>
        </View>
      )}
    </If>
  );
}
