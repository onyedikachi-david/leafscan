import type { JSX } from "nsh";
import { Scroll, Text, token, View } from "nsh";
import { Icon, type IconName } from "./Icons";

export type PillTone = "emerald" | "blue" | "coral" | "cyan" | "amber" | "violet";

function pillColors(tone: PillTone): { bg: string; fg: string } {
  switch (tone) {
    case "blue":
      return { bg: token("pill-blue"), fg: token("pill-blue-fg") };
    case "coral":
      return { bg: token("pill-coral"), fg: token("pill-coral-fg") };
    case "cyan":
      return { bg: token("pill-cyan"), fg: token("pill-cyan-fg") };
    case "amber":
      return { bg: token("pill-amber"), fg: token("pill-amber-fg") };
    case "violet":
      return { bg: token("pill-violet"), fg: token("pill-violet-fg") };
    default:
      return { bg: token("pill-emerald"), fg: token("pill-emerald-fg") };
  }
}

export function AppButton(props: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  icon?: IconName;
  disabled?: boolean;
  fullWidth?: boolean;
  testID?: string;
}) {
  const variant = () => props.variant ?? "primary";
  const size = () => props.size ?? "md";

  const bgClass = () => {
    switch (variant()) {
      case "secondary":
        return "bg-secondary active:opacity-80";
      case "outline":
        return "bg-card border border-primary/50 active:bg-accent";
      case "ghost":
        return "bg-transparent active:bg-muted";
      case "danger":
        return "bg-destructive active:opacity-85";
      default:
        return "bg-primary active:opacity-90";
    }
  };

  const textClass = () => {
    switch (variant()) {
      case "secondary":
        return "text-secondary-foreground";
      case "outline":
        return "text-primary";
      case "ghost":
        return "text-foreground";
      case "danger":
        return "text-primary-foreground";
      default:
        return "text-primary-foreground";
    }
  };

  const iconColor = () => {
    switch (variant()) {
      case "secondary":
        return token("secondary-foreground");
      case "outline":
        return token("primary");
      case "ghost":
        return token("foreground");
      default:
        return token("primary-foreground");
    }
  };

  const padClass = () => {
    if (size() === "sm") return "px-3 py-1.5 rounded-lg";
    if (size() === "lg") return "px-5 py-3.5 rounded-xl";
    return "px-4 py-2.5 rounded-xl";
  };

  return (
    <View
      testID={props.testID}
      role="button"
      onPress={() => {
        if (!props.disabled) props.onPress();
      }}
      class={`flex-row items-center justify-center gap-2 ${padClass()} ${bgClass()} ${
        props.fullWidth ? "w-full" : ""
      } ${props.disabled ? "opacity-45" : ""}`}
    >
      <If when={Boolean(props.icon)}>
        {() => <Icon name={props.icon!} size={size() === "sm" ? 15 : 18} color={iconColor()} />}
      </If>
      <Text class={`font-semibold ${size() === "sm" ? "text-xs" : "text-sm"} ${textClass()}`}>
        {props.label}
      </Text>
    </View>
  );
}

export function ToolTile(props: {
  label: string;
  icon: IconName;
  tone: PillTone;
  badge?: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <View
      testID={props.testID}
      role="button"
      onPress={props.onPress}
      class="items-center gap-2 py-2 px-1 rounded-xl active:bg-muted/70"
      style={{ flexBasis: "25%", width: "25%" }}
    >
      <View class="relative items-center justify-center">
        <View
          class="items-center justify-center rounded-full"
          style={{
            width: 48,
            height: 48,
            backgroundColor: pillColors(props.tone).bg,
          }}
        >
          <Icon name={props.icon} size={22} color={pillColors(props.tone).fg} />
        </View>
        <If when={Boolean(props.badge)}>
          {() => (
            <View
              class="absolute px-1.5 py-0.5 rounded-full bg-badge-new"
              style={{ top: -4, right: -10 }}
            >
              <Text class="text-[9px] font-bold text-badge-new-fg">{props.badge}</Text>
            </View>
          )}
        </If>
      </View>
      <Text class="text-xs text-foreground text-center leading-tight line-clamp-2">
        {props.label}
      </Text>
    </View>
  );
}

export function SectionHeader(props: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View class="flex-row items-center justify-between mb-3">
      <Text class="text-base font-bold text-foreground">{props.title}</Text>
      <If when={Boolean(props.actionLabel && props.onAction)}>
        {() => (
          <View
            role="button"
            onPress={props.onAction}
            class="flex-row items-center gap-0.5 py-1 px-1.5 rounded-lg active:bg-muted"
          >
            <Text class="text-xs font-medium text-muted-foreground">{props.actionLabel}</Text>
            <Icon name="chevron-right" size={14} color={token("muted-foreground")} />
          </View>
        )}
      </If>
    </View>
  );
}

export function BadgePill(props: { label: string; tone?: PillTone }) {
  return (
    <View
      class="px-2 py-0.5 rounded-full"
      style={{ backgroundColor: pillColors(props.tone ?? "emerald").bg }}
    >
      <Text
        class="text-[11px] font-semibold"
        style={{ color: pillColors(props.tone ?? "emerald").fg }}
      >
        {props.label}
      </Text>
    </View>
  );
}

export function ModalOverlay(props: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  maxWidth?: number;
  footer?: JSX.Element;
  children?: JSX.Element;
}) {
  return (
    <View
      class="absolute inset-0 items-center justify-center p-4"
      style={{ backgroundColor: "rgba(9, 13, 12, 0.56)", zIndex: 50 }}
    >
      <View
        class="w-full rounded-2xl bg-card border border-border overflow-hidden"
        style={{ maxWidth: props.maxWidth ?? 520, maxHeight: "90%" }}
      >
        <View class="flex-row items-center justify-between px-5 py-4 border-b border-border">
          <View class="flex-1 pr-3">
            <Text class="text-base font-bold text-foreground">{props.title}</Text>
            <If when={Boolean(props.subtitle)}>
              {() => <Text class="text-xs text-muted-foreground mt-0.5">{props.subtitle}</Text>}
            </If>
          </View>
          <View
            role="button"
            accessibilityLabel="Close dialog"
            onPress={props.onClose}
            class="w-8 h-8 rounded-full bg-muted items-center justify-center active:opacity-75"
          >
            <Icon name="close" size={16} color={token("foreground")} />
          </View>
        </View>
        <Scroll class="px-5 py-4" style={{ maxHeight: 540 }}>
          {props.children}
        </Scroll>
        <If when={Boolean(props.footer)}>
          {() => (
            <View class="px-5 py-3.5 border-t border-border bg-background/60">
              {props.footer}
            </View>
          )}
        </If>
      </View>
    </View>
  );
}
