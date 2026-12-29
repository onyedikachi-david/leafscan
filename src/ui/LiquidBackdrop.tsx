import { reduceMotion, Shader } from "nsh";
import { settings } from "../store";

// Living Botanical Liquid Glass Aurora shader (WGSL)
// Flows softly behind translucent Liquid Glass surfaces so backdrop-filter refracts organic light.
const AURORA_WGSL = /* wgsl */ `
struct Uniforms {
  c0: vec4f,
  c1: vec4f,
  c2: vec4f,
  c3: vec4f,
  intensity: f32,
}

fn orb(uv: vec2f, center: vec2f, radius: f32) -> f32 {
  let d = distance(uv, center);
  return smoothstep(radius, 0.0, d);
}

fn shade(uv: vec2f) -> vec4f {
  let t = nsh.time * 0.22;

  let p1 = vec2f(0.18 + 0.14 * sin(t * 1.1), 0.16 + 0.12 * cos(t * 0.9));
  let p2 = vec2f(0.84 + 0.12 * cos(t * 0.8), 0.24 + 0.14 * sin(t * 1.05));
  let p3 = vec2f(0.76 + 0.15 * sin(t * 0.7 + 1.4), 0.82 + 0.10 * cos(t * 0.85));
  let p4 = vec2f(0.20 + 0.12 * cos(t * 0.95 + 2.1), 0.78 + 0.12 * sin(t * 0.75));

  var col = uniforms.c0.rgb;
  let w1 = orb(uv, p1, 0.72) * uniforms.intensity;
  let w2 = orb(uv, p2, 0.68) * uniforms.intensity * 0.88;
  let w3 = orb(uv, p3, 0.76) * uniforms.intensity * 0.80;
  let w4 = orb(uv, p4, 0.64) * uniforms.intensity * 0.72;

  col = mix(col, uniforms.c1.rgb, clamp(w1, 0.0, 0.78));
  col = mix(col, uniforms.c2.rgb, clamp(w2, 0.0, 0.72));
  col = mix(col, uniforms.c3.rgb, clamp(w3, 0.0, 0.65));
  col = mix(col, uniforms.c1.rgb, clamp(w4 * 0.55, 0.0, 0.48));

  // Subtle crystalline diagonal sheen
  let diag = 0.5 + 0.5 * sin((uv.x * 2.4 + uv.y * 1.8) - t * 0.7);
  col = col + (uniforms.c2.rgb - uniforms.c0.rgb) * diag * 0.045;

  return vec4f(col, 1.0);
}
`;

export function LiquidBackdrop(props: { vibrant?: boolean }) {
  const isDark = () => settings().themeMode === "dark";

  const uniforms = () => {
    const boost = props.vibrant ? 1.15 : 0.88;
    if (isDark()) {
      return {
        c0: "#070f0d",
        c1: "#0e5a44",
        c2: "#0c3c56",
        c3: "#1c2b59",
        intensity: boost,
      };
    }
    return {
      c0: "#eef6f3",
      c1: "#7be8c6",
      c2: "#93daf8",
      c3: "#d4c8ff",
      intensity: boost * 0.78,
    };
  };

  return (
    <Shader
      source={AURORA_WGSL}
      uniforms={uniforms()}
      paused={reduceMotion()}
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        right: 0,
        bottom: 0,
        pointerEvents: "none",
      }}
    />
  );
}
