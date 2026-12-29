import type { JSX, ViewStyle } from "nsh";
import { token, View } from "nsh";
import { settings } from "../store";

export type GlassElevation = "subtle" | "regular" | "strong" | "floating";

/**
 * Computes native Liquid Glass + CSS optical specular styling that adapts seamlessly
 * between Daylight Pearl Glass (light) and Obsidian Jade Glass (dark).
 */
export function glassSurfaceStyle(elevation: GlassElevation = "regular", interactive = false): ViewStyle {
  const dark = settings().themeMode === "dark";

  const bg =
    elevation === "strong" || elevation === "floating"
      ? token("glass-strong")
      : elevation === "subtle"
        ? token("glass-subtle")
        : token("glass-surface");

  const blur =
    elevation === "floating"
      ? "blur(28px) saturate(190%)"
      : elevation === "strong"
        ? "blur(24px) saturate(180%)"
        : elevation === "subtle"
          ? "blur(14px) saturate(150%)"
          : "blur(20px) saturate(175%)";

  const shadow = dark
    ? elevation === "floating"
      ? "inset 0 1px 0 rgba(255,255,255,0.20), inset 0 -1px 0 rgba(32,211,157,0.12), 0 18px 44px rgba(0,0,0,0.48)"
      : "inset 0 1px 0 rgba(255,255,255,0.14), 0 8px 24px rgba(0,0,0,0.30)"
    : elevation === "floating"
      ? "inset 0 1px 0 rgba(255,255,255,0.92), inset 0 -1px 0 rgba(12,166,120,0.10), 0 16px 40px rgba(9,45,35,0.12)"
      : "inset 0 1px 0 rgba(255,255,255,0.86), 0 6px 22px rgba(9,45,35,0.065)";

  return {
    backgroundColor: bg,
    borderWidth: 1,
    borderColor: token("glass-border"),
    backdropFilter: blur,
    glassEffect: interactive ? "regular interactive" : "regular",
    glassTintColor: token("glass-tint"),
    boxShadow: shadow,
  };
}

export function GlassPanel(props: {
  elevation?: GlassElevation;
  interactive?: boolean;
  class?: string;
  style?: ViewStyle;
  onPress?: () => void;
  role?: "button" | "none";
  testID?: string;
  accessibilityLabel?: string;
  children?: JSX.Element;
}) {
  return (
    <View
      testID={props.testID}
      role={props.role}
      accessibilityLabel={props.accessibilityLabel}
      onPress={props.onPress}
      ios={{ backdropMaterial: props.elevation === "strong" ? "thick" : "regular" }}
      class={props.class ?? "rounded-2xl"}
      style={{
        ...glassSurfaceStyle(props.elevation ?? "regular", Boolean(props.interactive || props.onPress)),
        ...(props.style ?? {}),
      }}
      activeStyle={props.onPress ? { opacity: 0.88, transform: [{ scale: 0.985 }] } : undefined}
    >
      {props.children}
    </View>
  );
}
