import type { JSX, ViewStyle } from "nsh";
import { token, View } from "nsh";
import { settings } from "../store";

export type GlassElevation = "subtle" | "regular" | "strong" | "floating";

/**
 * Clean, neutral optical Liquid Glass styling (zero colored washes or neon blooms).
 * Real optical refraction comes from native `glassEffect` + `backdropFilter` over
 * scrolled documents and UI layers, paired with crisp hairline borders.
 */
export function glassSurfaceStyle(elevation: GlassElevation = "regular", interactive = false): ViewStyle {
  const dark = settings().themeMode === "dark";

  const bg =
    elevation === "floating" || elevation === "strong"
      ? token("glass-strong")
      : elevation === "subtle"
        ? token("glass-subtle")
        : token("glass-surface");

  const blur =
    elevation === "floating"
      ? "blur(28px) saturate(160%)"
      : elevation === "strong"
        ? "blur(22px) saturate(150%)"
        : elevation === "subtle"
          ? "blur(12px) saturate(130%)"
          : "blur(18px) saturate(145%)";

  const shadow = dark
    ? elevation === "floating"
      ? "inset 0 1px 0 rgba(255,255,255,0.12), 0 12px 32px rgba(0,0,0,0.45)"
      : "inset 0 1px 0 rgba(255,255,255,0.08), 0 2px 10px rgba(0,0,0,0.25)"
    : elevation === "floating"
      ? "inset 0 1px 0 rgba(255,255,255,0.95), 0 10px 30px rgba(15,20,25,0.08)"
      : "inset 0 1px 0 rgba(255,255,255,0.90), 0 2px 8px rgba(15,20,25,0.04)";

  return {
    backgroundColor: bg,
    borderWidth: 1,
    borderColor: token("glass-border"),
    backdropFilter: blur,
    glassEffect: interactive ? "regular interactive" : "regular",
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
      ios={{ backdropMaterial: props.elevation === "floating" ? "regular" : "thin" }}
      class={props.class ?? "rounded-2xl"}
      style={{
        ...glassSurfaceStyle(props.elevation ?? "regular", Boolean(props.interactive || props.onPress)),
        ...(props.style ?? {}),
      }}
      activeStyle={props.onPress ? { opacity: 0.88, transform: [{ scale: 0.988 }] } : undefined}
    >
      {props.children}
    </View>
  );
}
