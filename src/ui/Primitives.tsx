import type { JSX } from "nsh";
import { Scroll, Text, token, View } from "nsh";
import { Icon, type IconName } from "./Icons";
import { GlassPanel, glassSurfaceStyle } from "./LiquidGlass";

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
        return "bg-secondary border border-glass-border";
      case "outline":
        return "bg-glass-subtle border border-primary/50";
      case "ghost":
        return "bg-transparent";
      case "danger":
        return "bg-destructive";
      default:
        return "bg-primary";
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
    if (size() === "sm") return "px-3.5 py-1.5 rounded-full";
    if (size() === "lg") return "px-6 py-3.5 rounded-full";
    return "px-4.5 py-2.5 rounded-full";
  };

  const buttonStyle = () => {
    if (variant() === "primary") {
      return {
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.42), 0 8px 22px rgba(12, 166, 120, 0.30)",
        glassEffect: "clear interactive" as const,
      };
    }
    if (variant() === "secondary" || variant() === "outline") {
      return {
        backdropFilter: "blur(14px)",
        glassEffect: "clear interactive" as const,
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.45)",
      };
    }
    return undefined;
  };

  return (
    <View
      testID={props.testID}
      role="button"
      onPress={() => {
        if (!props.disabled) props.onPress();
      }}
      style={buttonStyle()}
      activeStyle={props.disabled ? undefined : { opacity: 0.86, transform: [{ scale: 0.97 }] }}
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
      activeStyle={{ opacity: 0.82, transform: [{ scale: 0.95 }] }}
      class="items-center gap-2 py-2.5 px-1 rounded-2xl"
      style={{ flexBasis: "25%", width: "25%" }}
    >
      <View class="relative items-center justify-center">
        <View
          class="items-center justify-center rounded-2xl"
          style={{
            width: 50,
            height: 50,
            backgroundColor: pillColors(props.tone).bg,
            borderWidth: 1,
            borderColor: token("glass-border"),
            backdropFilter: "blur(12px)",
            glassEffect: "clear interactive",
            boxShadow: "inset 0 1px 0 rgba(255,255,255,0.55), 0 4px 12px rgba(10,35,28,0.06)",
          }}
        >
          <Icon name={props.icon} size={22} color={pillColors(props.tone).fg} />
        </View>
        <If when={Boolean(props.badge)}>
          {() => (
            <View
              class="absolute px-1.5 py-0.5 rounded-full bg-badge-new"
              style={{ top: -5, right: -10 }}
            >
              <Text class="text-[9px] font-bold text-badge-new-fg">{props.badge}</Text>
            </View>
          )}
        </If>
      </View>
      <Text class="text-xs font-medium text-foreground text-center leading-tight line-clamp-2">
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
    <View class="flex-row items-center justify-between mb-3 px-0.5">
      <Text class="text-base font-bold text-foreground">{props.title}</Text>
      <If when={Boolean(props.actionLabel && props.onAction)}>
        {() => (
          <GlassPanel
            role="button"
            elevation="subtle"
            onPress={props.onAction}
            class="flex-row items-center gap-0.5 py-1 px-2.5 rounded-full"
          >
            <Text class="text-xs font-semibold text-foreground/80">{props.actionLabel}</Text>
            <Icon name="chevron-right" size={13} color={token("muted-foreground")} />
          </GlassPanel>
        )}
      </If>
    </View>
  );
}

export function BadgePill(props: { label: string; tone?: PillTone }) {
  return (
    <View
      class="px-2.5 py-0.5 rounded-full"
      style={{
        backgroundColor: pillColors(props.tone ?? "emerald").bg,
        borderWidth: 1,
        borderColor: token("glass-border"),
      }}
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
      style={{
        backgroundColor: "rgba(6, 14, 12, 0.44)",
        backdropFilter: "blur(8px)",
        zIndex: 50,
      }}
    >
      <View
        class="w-full rounded-[28px] overflow-hidden"
        style={{
          ...glassSurfaceStyle("floating", false),
          maxWidth: props.maxWidth ?? 520,
          maxHeight: "90%",
        }}
      >
        <View class="flex-row items-center justify-between px-5 py-4 border-b border-glass-border">
          <View class="flex-1 pr-3">
            <Text class="text-base font-bold text-foreground">{props.title}</Text>
            <If when={Boolean(props.subtitle)}>
              {() => <Text class="text-xs text-muted-foreground mt-0.5">{props.subtitle}</Text>}
            </If>
          </View>
          <GlassPanel
            role="button"
            elevation="subtle"
            accessibilityLabel="Close dialog"
            onPress={props.onClose}
            class="w-8 h-8 rounded-full items-center justify-center"
          >
            <Icon name="close" size={16} color={token("foreground")} />
          </GlassPanel>
        </View>
        <Scroll class="px-5 py-4" style={{ maxHeight: 540 }}>
          {props.children}
        </Scroll>
        <If when={Boolean(props.footer)}>
          {() => (
            <View class="px-5 py-3.5 border-t border-glass-border bg-glass-subtle">
              {props.footer}
            </View>
          )}
        </If>
      </View>
    </View>
  );
}
