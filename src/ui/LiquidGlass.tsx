import type { JSX, ViewStyle } from "nsh";
import { token, View } from "nsh";
import { settings } from "../store";

export type GlassElevation = "subtle" | "regular" | "strong" | "floating" | "control";

/**
 * Native Solid Glass material system adapted from deeplethe/solid-glass:
 * - Three thicknesses: panel (subtle) < card (regular) < popover (strong/floating)
 * - Edge-only optical finish: top specular rim, faint inner thickness line, outer hairline, directional shade
 * - Zero border double-rings (borderWidth: 0; outer hairline lives in boxShadow)
 * - Dark mode uses pure neutral blur(26px) with zero saturation boost; light mode uses blur(26px) saturate(180%)
 */
export function glassSurfaceStyle(elevation: GlassElevation = "regular", interactive = false): ViewStyle {
  const dark = settings().themeMode === "dark";

  const bg =
    elevation === "floating" || elevation === "strong"
      ? token("glass-strong")
      : elevation === "subtle"
        ? token("glass-subtle")
        : elevation === "control"
          ? token("glass-tint")
          : token("glass-surface");

  const blur =
    elevation === "control"
      ? "blur(14px)"
      : dark
        ? "blur(26px)"
        : "blur(26px) saturate(180%)";

  let shadow: string;
  if (elevation === "control") {
    shadow = dark
      ? "inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 1px rgba(255,255,255,0.07), 0 1px 2px rgba(0,0,0,0.10)"
      : "inset 0 1px 0 rgba(255,255,255,0.90), 0 0 0 1px rgba(59,66,83,0.11), 0 1px 2px rgba(32,37,49,0.06)";
  } else if (elevation === "floating" || elevation === "strong") {
    // Thickest pane: popovers, dialogs, floating docks & elevated toolbars
    shadow = dark
      ? "inset 0 1px 0 rgba(255,255,255,0.16), 0 0 0 1px rgba(255,255,255,0.08), 0 24px 60px -18px rgba(0,0,0,0.60), 0 6px 16px -6px rgba(0,0,0,0.22)"
      : "inset 0 1px 0 rgba(255,255,255,0.90), inset 0 -1px 0 rgba(59,66,83,0.16), 0 0 0 1px rgba(59,66,83,0.22), 0 24px 60px -18px rgba(31,45,76,0.28), 0 6px 16px -6px rgba(32,37,49,0.14)";
  } else {
    // Panel (subtle) & Card (regular): top rim, faint inner thickness, hairline edge, contact + downward shade
    shadow = dark
      ? "inset 0 1px 0 rgba(255,255,255,0.16), inset 0 0 0 1px rgba(255,255,255,0.04), 0 0 0 1px rgba(255,255,255,0.06), 0 1px 2px rgba(0,0,0,0.10), 0 12px 32px -14px rgba(0,0,0,0.60)"
      : "inset 0 1px 0 rgba(255,255,255,0.90), inset 0 0 0 1px rgba(255,255,255,0.35), 0 0 0 1px rgba(59,66,83,0.10), 0 1px 2px rgba(32,37,49,0.06), 0 12px 32px -14px rgba(31,45,76,0.28)";
  }

  return {
    backgroundColor: bg,
    borderWidth: 0,
    backdropFilter: blur,
    glassEffect: interactive ? "regular interactive" : "regular",
    boxShadow: shadow,
  };
}

/**
 * Solid Glass "One State": chosen/active nav items & tabs.
 * Clear glass on dark pages, smoked glass on light pages — hairline & top rim, zero drop shadow.
 */
export function glassStateStyle(): ViewStyle {
  const dark = settings().themeMode === "dark";
  return {
    backgroundColor: dark ? "rgba(255, 255, 255, 0.075)" : "rgba(41, 46, 56, 0.09)",
    borderWidth: 0,
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,0.11), 0 0 0 1px rgba(255,255,255,0.07)"
      : "inset 0 1px 0 rgba(255,255,255,0.85), 0 0 0 1px rgba(41,46,56,0.13)",
  };
}

/**
 * Solid Glass primary pane: deep obsidian (light) / solid chalk (dark) with top rim,
 * bottom bevel shade, inner highlight, and directional shadow.
 */
export function solidPrimaryButtonStyle(): ViewStyle {
  const dark = settings().themeMode === "dark";
  return {
    backgroundColor: dark ? "rgba(235, 235, 235, 0.88)" : "rgba(22, 22, 22, 0.88)",
    borderWidth: 0,
    backdropFilter: "blur(14px)",
    glassEffect: "clear interactive",
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.07), 0 0 0 1px rgba(255,255,255,0.26), 0 1px 2px rgba(0,0,0,0.10), 0 8px 18px -9px rgba(0,0,0,0.60)"
      : "inset 0 1px 0 rgba(255,255,255,0.30), inset 0 -1px 0 rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.07), 0 0 0 1px rgba(22,22,22,0.52), 0 1px 2px rgba(32,37,49,0.06), 0 8px 18px -9px rgba(31,45,76,0.28)",
  };
}

/**
 * Pressed solid primary state: sits down onto the page as the drop shadow collapses.
 */
export function solidPrimaryActiveStyle(): ViewStyle {
  const dark = settings().themeMode === "dark";
  return {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,1), inset 0 -1px 0 rgba(0,0,0,0.22), inset 0 0 0 1px rgba(0,0,0,0.07), 0 0 0 1px rgba(255,255,255,0.26), 0 1px 1px rgba(0,0,0,0.10)"
      : "inset 0 1px 0 rgba(255,255,255,0.30), inset 0 -1px 0 rgba(0,0,0,0.45), inset 0 0 0 1px rgba(255,255,255,0.07), 0 0 0 1px rgba(22,22,22,0.52), 0 1px 1px rgba(32,37,49,0.06)",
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
      ios={{
        backdropMaterial:
          props.elevation === "floating" || props.elevation === "strong" ? "thick" : "regular",
      }}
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
