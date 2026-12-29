import type { JSX } from "nsh";
import { Scroll, Text, token, View } from "nsh";
import { settings } from "../store";
import { Icon, type IconName } from "./Icons";
import {
  GlassPanel,
  glassSurfaceStyle,
  solidPrimaryActiveStyle,
  solidPrimaryButtonStyle,
} from "./LiquidGlass";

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
        return "bg-secondary";
      case "outline":
        return "bg-transparent";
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
        return "text-foreground";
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
        return token("foreground");
      case "ghost":
        return token("foreground");
      default:
        return token("primary-foreground");
    }
  };

  const padClass = () => {
    if (size() === "sm") return "px-3.5 py-1.5 rounded-xl";
    if (size() === "lg") return "px-6 py-3.5 rounded-xl";
    return "px-4.5 py-2.5 rounded-xl";
  };

  const buttonStyle = () => {
    if (variant() === "primary") {
      return solidPrimaryButtonStyle();
    }
    if (variant() === "secondary" || variant() === "outline") {
      return glassSurfaceStyle("control", true);
    }
    return undefined;
  };

  const activeState = () => {
    if (props.disabled) return undefined;
    if (variant() === "primary") return solidPrimaryActiveStyle();
    return { opacity: 0.82, transform: [{ scale: 0.98 }] };
  };

  return (
    <View
      testID={props.testID}
      role="button"
      onPress={() => {
        if (!props.disabled) props.onPress();
      }}
      style={buttonStyle()}
      activeStyle={activeState()}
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

/**
 * Tactile native segmented control modeled on NSH's gallery UI:
 * Recessed groove track + raised continuous-curve active thumb with crisp hairline,
 * zero heavy black outlines and zero blur overhead inside scroll views.
 */
export function SegmentedControl<T extends string>(props: {
  options: readonly { id: T; label: string; sub?: string; icon?: IconName; testID?: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const dark = () => settings().themeMode === "dark";

  return (
    <View
      class="flex-row p-1 rounded-[14px] gap-1"
      style={{
        backgroundColor: dark() ? "#111317" : "#e7eaef",
        borderWidth: 1,
        borderColor: dark() ? "rgba(255,255,255,0.06)" : "rgba(17,20,28,0.06)",
        borderCurve: "continuous",
      }}
    >
      {props.options.map((opt) => {
        const selected = () => props.value === opt.id;
        return (
          <View
            role="button"
            testID={opt.testID}
            onPress={() => props.onChange(opt.id)}
            activeStyle={{ opacity: 0.84 }}
            class="flex-1 py-2 px-2 rounded-[10px] items-center justify-center gap-0.5"
            style={
              selected()
                ? {
                    backgroundColor: dark() ? "#252932" : "#ffffff",
                    borderWidth: 1,
                    borderColor: dark() ? "rgba(255,255,255,0.12)" : "rgba(17,20,28,0.08)",
                    borderCurve: "continuous",
                    boxShadow: dark()
                      ? "inset 0 1px 0 rgba(255,255,255,0.14), 0 1px 3px rgba(0,0,0,0.42)"
                      : "0 1px 3px rgba(17,20,28,0.10)",
                  }
                : {
                    backgroundColor: "transparent",
                    borderWidth: 1,
                    borderColor: "transparent",
                    borderCurve: "continuous",
                  }
            }
          >
            <View class="flex-row items-center justify-center gap-1.5">
              <If when={Boolean(opt.icon)}>
                {() => (
                  <Icon
                    name={opt.icon!}
                    size={15}
                    color={selected() ? token("foreground") : token("muted-foreground")}
                  />
                )}
              </If>
              <Text
                class={`text-xs ${
                  selected() ? "font-bold text-foreground" : "font-medium text-muted-foreground"
                }`}
              >
                {opt.label}
              </Text>
            </View>
            <If when={Boolean(opt.sub)}>
              {() => (
                <Text
                  class="text-[10px]"
                  style={{ color: selected() ? token("muted-foreground") : token("muted-foreground") }}
                >
                  {opt.sub}
                </Text>
              )}
            </If>
          </View>
        );
      })}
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
  const dark = () => settings().themeMode === "dark";

  return (
    <View
      testID={props.testID}
      role="button"
      onPress={props.onPress}
      activeStyle={{ opacity: 0.8, transform: [{ scale: 0.95 }] }}
      class="items-center gap-2 py-2.5 px-1 rounded-2xl"
      style={{ flexBasis: "25%", width: "25%" }}
    >
      <View class="relative items-center justify-center">
        <View
          class="items-center justify-center rounded-[16px]"
          style={{
            width: 50,
            height: 50,
            backgroundColor: pillColors(props.tone).bg,
            borderWidth: 1,
            borderColor: dark() ? "rgba(255,255,255,0.08)" : "rgba(17,20,28,0.06)",
            borderCurve: "continuous",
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
            elevation="control"
            onPress={props.onAction}
            class="flex-row items-center gap-0.5 py-1 px-2.5 rounded-full"
          >
            <Text class="text-xs font-semibold text-foreground">{props.actionLabel}</Text>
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
      class="absolute inset-0 items-center justify-center p-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]"
      style={{
        backgroundColor: "rgba(8, 10, 14, 0.56)",
        zIndex: 50,
      }}
    >
      <View
        class="w-full rounded-[24px] overflow-hidden"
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
            elevation="control"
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

/**
 * Explicit high-contrast text, placeholder, and caret colors for native Android/iOS/Desktop/Web
 * `<Input>` fields so text and hints stay crisp in both Dark and Light mode.
 */
export function inputTextStyle(extra?: Record<string, unknown>) {
  const dark = settings().themeMode === "dark";
  return {
    color: dark ? "#f5f6f8" : "#111318",
    placeholderColor: dark ? "#9ca3af" : "#646c7a",
    caretColor: dark ? "#18c499" : "#0e9f76",
    ...extra,
  };
}
