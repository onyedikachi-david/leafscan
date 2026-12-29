import type { JSX, ViewStyle } from "nsh";
import { platform, token, View } from "nsh";
import { settings } from "../store";

export type GlassElevation = "subtle" | "regular" | "strong" | "floating" | "control";

const IS_APPLE_NATIVE = platform.os === "ios" || platform.os === "macos";

/**
 * Native NSH + Solid Glass surface system (following nsh-gallery-ui/finishes.json
 * and NSH's Visual Language guide):
 *
 * - Scrollable cards ("regular" / "strong"), recessed grooves ("subtle"), and inline
 *   controls ("control") use solid machined surfaces with continuous corner curves,
 *   crisp 1px hairlines, and subtle top-edge specular highlights — ZERO backdropFilter
 *   or glassEffect inside <Scroll> views so Android/iOS/Desktop scroll at a locked 60 FPS
 *   with guaranteed WCAG AAA dark/light text contrast.
 *
 * - Floating chrome ONLY ("floating": bottom tab dock, desktop floating sidebar,
 *   modals, busy pills, toasts) uses real optical Liquid Glass: `backdropFilter`
 *   cross-platform + native `glassEffect` on Apple iOS/macOS, framed by a refined
 *   top specular rim and directional elevation shadow.
 */
export function glassSurfaceStyle(elevation: GlassElevation = "regular", interactive = false): ViewStyle {
  const dark = settings().themeMode === "dark";

  if (elevation === "floating") {
    // True floating Liquid Glass chrome over scrolling content
    const style: ViewStyle = {
      backgroundColor: token("glass-strong"),
      borderWidth: 1,
      borderColor: dark ? "rgba(255, 255, 255, 0.12)" : "rgba(17, 20, 28, 0.10)",
      borderCurve: "continuous",
      backdropFilter: dark ? "blur(22px)" : "blur(22px) saturate(165%)",
      boxShadow: dark
        ? "inset 0 1px 0 rgba(255,255,255,0.16), 0 18px 42px -14px rgba(0,0,0,0.72), 0 4px 12px -4px rgba(0,0,0,0.36)"
        : "inset 0 1px 0 rgba(255,255,255,0.95), 0 14px 36px -12px rgba(17,20,28,0.18), 0 4px 10px -4px rgba(17,20,28,0.08)",
    };
    if (IS_APPLE_NATIVE) {
      style.glassEffect = interactive ? "regular interactive" : "regular";
    }
    return style;
  }

  if (elevation === "subtle") {
    // Recessed inset/groove surface (stat wells, segmented tracks, nested rows) — zero shadow, zero blur
    return {
      backgroundColor: token("glass-subtle"),
      borderWidth: 1,
      borderColor: dark ? "rgba(255, 255, 255, 0.06)" : "rgba(17, 20, 28, 0.06)",
      borderCurve: "continuous",
    };
  }

  if (elevation === "control") {
    // Compact raised control / input field — crisp hairline & tight contact shadow, zero blur
    return {
      backgroundColor: token("glass-tint"),
      borderWidth: 1,
      borderColor: dark ? "rgba(255, 255, 255, 0.11)" : "rgba(17, 20, 28, 0.10)",
      borderCurve: "continuous",
      boxShadow: dark
        ? "inset 0 1px 0 rgba(255,255,255,0.09), 0 1px 2px rgba(0,0,0,0.28)"
        : "inset 0 1px 0 rgba(255,255,255,0.95), 0 1px 2px rgba(17,20,28,0.05)",
    };
  }

  if (elevation === "strong") {
    // Emphasized hero / top card — crisp opaque surface, zero blur, clean depth
    return {
      backgroundColor: token("card"),
      borderWidth: 1,
      borderColor: dark ? "rgba(255, 255, 255, 0.11)" : "rgba(17, 20, 28, 0.09)",
      borderCurve: "continuous",
      boxShadow: dark
        ? "inset 0 1px 0 rgba(255,255,255,0.10), 0 6px 20px -8px rgba(0,0,0,0.52)"
        : "inset 0 1px 0 rgba(255,255,255,0.95), 0 4px 16px -6px rgba(17,20,28,0.08)",
    };
  }

  // "regular": primary grouped card inside scroll views — ultra-fast 60fps solid machined card
  return {
    backgroundColor: token("card"),
    borderWidth: 1,
    borderColor: dark ? "rgba(255, 255, 255, 0.08)" : "rgba(17, 20, 28, 0.075)",
    borderCurve: "continuous",
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,0.07), 0 1px 3px rgba(0,0,0,0.26)"
      : "0 1px 2px rgba(17,20,28,0.04)",
  };
}

/**
 * Active/selected nav tab pill inside floating dock or sidebar ("One State").
 * Clean high-contrast pill with subtle top highlight and zero heavy drop shadow.
 */
export function glassStateStyle(): ViewStyle {
  const dark = settings().themeMode === "dark";
  return {
    backgroundColor: dark ? "rgba(255, 255, 255, 0.12)" : "rgba(17, 20, 28, 0.08)",
    borderWidth: 1,
    borderColor: dark ? "rgba(255, 255, 255, 0.10)" : "rgba(17, 20, 28, 0.06)",
    borderCurve: "continuous",
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,0.12)"
      : "inset 0 1px 0 rgba(255,255,255,0.75)",
  };
}

/**
 * Solid Glass primary pane: deep obsidian (light) / solid chalk (dark) with top rim,
 * subtle bottom bevel shade, and crisp tactile elevation.
 */
export function solidPrimaryButtonStyle(): ViewStyle {
  const dark = settings().themeMode === "dark";
  const style: ViewStyle = {
    backgroundColor: token("primary"),
    borderWidth: 1,
    borderColor: dark ? "rgba(255, 255, 255, 0.24)" : "rgba(0, 0, 0, 0.35)",
    borderCurve: "continuous",
    boxShadow: dark
      ? "inset 0 1px 0 rgba(255,255,255,0.95), inset 0 -1px 0 rgba(0,0,0,0.18), 0 4px 12px -4px rgba(0,0,0,0.55)"
      : "inset 0 1px 0 rgba(255,255,255,0.24), inset 0 -1px 0 rgba(0,0,0,0.40), 0 4px 12px -4px rgba(17,20,28,0.26)",
  };
  return style;
}

/**
 * Pressed solid primary state: sits down onto the page as elevation relaxes.
 */
export function solidPrimaryActiveStyle(): ViewStyle {
  return {
    opacity: 0.88,
    transform: [{ scale: 0.98 }],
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
  const elev = () => props.elevation ?? "regular";
  return (
    <View
      testID={props.testID}
      role={props.role}
      accessibilityLabel={props.accessibilityLabel}
      onPress={props.onPress}
      ios={elev() === "floating" ? { backdropMaterial: "regular" } : undefined}
      class={props.class ?? "rounded-2xl"}
      style={{
        ...glassSurfaceStyle(elev(), Boolean(props.interactive || props.onPress)),
        ...(props.style ?? {}),
      }}
      activeStyle={props.onPress ? { opacity: 0.84, transform: [{ scale: 0.985 }] } : undefined}
    >
      {props.children}
    </View>
  );
}
