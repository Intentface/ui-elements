import { type CSSProperties, type SVGAttributes, useEffect, useId, useRef, useState } from "react";

/*
 * The Intentface UI mark: a cursor clicks, turns 90° and locks into the
 * Intentface asterisk. Copied from the Intentface site
 * (src/components/intentface-ui/intentface-ui-mark.tsx), less the coloured
 * logo variants: the playground's chrome draws it in the theme's ink.
 *
 * Everything is radial around the cursor tip, which becomes the asterisk's
 * centre. Units are the asterisk's (286 viewBox, centre at 0,0). The cursor
 * phase is the original 372 × 236 mark scaled by K, so its fan radius matches.
 */

/* ───────── easing + keyframes ───────── */

function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sx = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sy = (t: number) => ((ay * t + by) * t + cy) * t;
  const dsx = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const e = sx(t) - x;
      if (Math.abs(e) < 1e-6) return sy(t);
      const d = dsx(t);
      if (Math.abs(d) < 1e-6) break;
      t -= e / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 30; i++) {
      const v = sx(t);
      if (Math.abs(v - x) < 1e-6) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return sy(t);
  };
}

type Ease = (p: number) => number;

const E_EXPO = cubicBezier(0.16, 1, 0.3, 1);
const E_IO = cubicBezier(0.45, 0, 0.55, 1);
const E_SPRING = cubicBezier(0.34, 1.7, 0.5, 1);
const E_RAY = cubicBezier(0.2, 0.9, 0.3, 1);
const E_MORPH = cubicBezier(0.65, 0, 0.35, 1);
const E_TURN = cubicBezier(0.3, 1.3, 0.5, 1);

type Frame = [time: number, value: number, ease?: Ease];

/** Each frame's easing runs the segment that starts at it. */
function kf(t: number, [first, ...rest]: [Frame, ...Frame[]]) {
  let [t0, v0, ease] = first;
  if (t <= t0) return v0;
  for (const [t1, v1, next] of rest) {
    if (t < t1) {
      const p = (t - t0) / (t1 - t0);
      return v0 + (v1 - v0) * (ease ? ease(p) : p);
    }
    [t0, v0, ease] = [t1, v1, next];
  }
  return v0;
}

const lerp = (a: number, b: number, m: number) => a + (b - a) * m;
/** Three decimals keep the markup short. */
const n = (v: number) => +v.toFixed(3);

/* ───────── geometry ───────── */

const K = 0.86;
const W0 = 25 * K; // cursor bar width
const W1 = 17.5; // asterisk bar width
const R_OUT = 142.77; // asterisk radius
// Rays run into the hub; their overlap forms the closed centre of the asterisk.
const R_GAP = 0;

// a is the angle before the 90° turn; after it the seven bars sit at -90…90.
const ARMS = [
  { a: 180, r1: 164.51 * K, fIn: 0 }, // → top half of the stem
  { a: -150, r1: 164.02 * K, fIn: R_GAP }, // → -60°
  { a: -120, r1: 164.29 * K, fIn: R_GAP }, // → -30°
];
const RAY_LEN = 93.717 * K;
const RAYS = [
  { a: -90, r0: 71.046 * K, p: -2.269 * K, fIn: R_GAP }, // → 0°
  { a: -60, r0: 72.11 * K, p: 2.69 * K, fIn: R_GAP }, // → 30°
  { a: -30, r0: 73.61 * K, p: 2.07 * K, fIn: R_GAP }, // → 60°
  { a: 0, r0: 72.475 * K, p: 0.094 * K, fIn: 0 }, // → bottom half of the stem
];
const STEM_IN = W1 / 2;
const STEM_OUT = 142.3;
const CURSOR_OFFSET_Y = 65.6; // centres the cursor and its half-fan in the square

/* ───────── timeline (ms) ───────── */

const M0 = 1950; // the turn starts
const STEM_START = M0 + 1060;
const END = STEM_START + 720;

function frame(t: number) {
  // The cursor swings in from the left, presses, releases.
  const cursor = {
    op: kf(t, [
      [0, 0, E_EXPO],
      [620, 1],
    ]),
    x: kf(t, [
      [0, -110 * K, E_EXPO],
      [620, 0],
    ]),
    y: kf(t, [
      [0, 18 * K, E_EXPO],
      [620, 0],
    ]),
    r: kf(t, [
      [0, -55, E_EXPO],
      [620, 0],
    ]),
    s: kf(t, [
      [0, 0.55, E_EXPO],
      [620, 1, E_IO],
      [720, 0.82, E_SPRING],
      [1000, 1],
    ]),
  };

  // Wind up, turn 90° with a little overshoot, morph into the asterisk's proportions.
  const rot = kf(t, [
    [M0, 0, E_IO],
    [M0 + 200, -6, E_TURN],
    [M0 + 950, 90],
  ]);
  const m = kf(t, [
    [M0 + 200, 0, E_MORPH],
    [M0 + 950, 1],
  ]);
  const grad = kf(t, [
    [M0 + 350, 0, E_IO],
    [M0 + 900, 1],
  ]);

  // Lock in: press, release, the stem springs out to the left.
  const press = kf(t, [
    [M0 + 950, 1, E_IO],
    [M0 + 1060, 0.94, E_SPRING],
    [M0 + 1340, 1],
  ]);
  const stem = {
    op: kf(t, [
      [STEM_START, 0, E_RAY],
      [STEM_START + 418, 1],
    ]),
    tx: kf(t, [
      [STEM_START, -STEM_IN, E_RAY],
      [STEM_START + 418, 3, E_IO],
      [STEM_START + 720, 0],
    ]),
    sx: kf(t, [
      [STEM_START, 0, E_RAY],
      [STEM_START + 418, 1.07, E_IO],
      [STEM_START + 720, 1],
    ]),
  };

  const w = lerp(W0, W1, m);

  const arms = ARMS.map((b) => {
    const rIn = lerp(0, b.fIn, m);
    const rOut = lerp(b.r1, R_OUT, m);
    return { a: b.a, op: 1, x: rIn, y: -w / 2, len: rOut - rIn };
  });

  // The rays burst out on the release.
  const rays = RAYS.map((b, d) => {
    const s = 720 + d * 75;
    const op = kf(t, [
      [s, 0, E_RAY],
      [s + 418, 1],
    ]);
    const tx = kf(t, [
      [s, -56 * K, E_RAY],
      [s + 418, 4 * K, E_IO],
      [s + 720, 0],
    ]);
    const sx = kf(t, [
      [s, 0, E_RAY],
      [s + 418, 1.07, E_IO],
      [s + 720, 1],
    ]);
    const rIn = lerp(b.r0, b.fIn, m);
    const rOut = lerp(b.r0 + RAY_LEN, R_OUT, m);
    const p = lerp(b.p, 0, m);
    return { a: b.a, op, x: rIn + tx, y: p - w / 2, len: (rOut - rIn) * sx };
  });

  return { cursor, arms, rays, rot, gy: lerp(CURSOR_OFFSET_Y, 0, m), w, grad, press, stem };
}

/* ───────── component ───────── */

export interface GradientStop {
  offset: number;
  color: string;
}

export type IntentfaceUIMarkState = "still" | "draw";

export interface IntentfaceUIMarkProps
  extends Omit<SVGAttributes<SVGSVGElement>, "color" | "style"> {
  /**
   * "still" is the asterisk. "draw" plays once on mount or when the state changes
   * to it (remount with a new key to replay).
   */
  state?: IntentfaceUIMarkState;
  /** Width and height in pixels. */
  size?: number;
  /** The cursor, the stem, and the asterisk when it has no gradient. */
  color?: string;
  /** Stops for the asterisk; it fades in as the cursor turns. */
  gradient?: GradientStop[];
  /** 2 doubles the motion speed. */
  speed?: number;
  onDrawEnd?: () => void;
  /** Empty string makes the mark decorative. */
  label?: string;
  style?: CSSProperties;
}

export function IntentfaceUIMark({
  state = "still",
  size = 240,
  color = "currentColor",
  gradient,
  speed = 1,
  onDrawEnd,
  label = "Intentface UI",
  className,
  style,
  ...rest
}: IntentfaceUIMarkProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const [t, setT] = useState(() => (state === "draw" ? 0 : END));
  const speedRef = useRef(speed);
  const endRef = useRef(onDrawEnd);
  speedRef.current = speed;
  endRef.current = onDrawEnd;

  useEffect(() => {
    if (state !== "draw") {
      setT(END);
      return;
    }
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setT(END);
      endRef.current?.();
      return;
    }
    let raf = 0;
    let last: number | undefined;
    let v = 0;
    const tick = (now: number) => {
      v += (now - (last ?? now)) * speedRef.current;
      last = now;
      if (v >= END) {
        setT(END);
        endRef.current?.();
        return;
      }
      setT(v);
      raf = requestAnimationFrame(tick);
    };
    setT(0);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [state]);

  const f = frame(t);
  const hasGradient = Array.isArray(gradient) && gradient.length > 1;
  const gradId = `ifui-grad-${uid}`;
  const maskId = `ifui-mask-${uid}`;
  const fanTransform = `translate(0 ${n(f.gy)}) rotate(${n(f.rot)})`;
  const c = f.cursor;

  const bar = (b: { a: number; op: number; x: number; y: number; len: number }, key: number) => (
    <rect
      key={key}
      opacity={b.op < 1 ? n(b.op) : undefined}
      transform={b.a ? `rotate(${b.a})` : undefined}
      x={n(b.x)}
      y={n(b.y)}
      width={n(Math.max(0, b.len))}
      height={n(f.w)}
    />
  );

  const shapes = (
    <>
      <g
        opacity={c.op < 1 ? n(c.op) : undefined}
        transform={
          c.op < 1 || c.s !== 1
            ? `translate(${n(c.x)} ${n(c.y)}) rotate(${n(c.r)}) scale(${n(c.s)})`
            : undefined
        }
      >
        <circle r={n(f.w / 2)} />
        {f.arms.map(bar)}
      </g>
      {f.rays.map((b, i) => bar(b, ARMS.length + i))}
    </>
  );

  return (
    <svg
      width={size}
      height={size}
      viewBox="-143 -143 286 286"
      fill="none"
      overflow="visible"
      role={label ? "img" : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
      className={className}
      style={{ overflow: "visible", ...style }}
      {...rest}
    >
      {hasGradient && f.grad > 0 && (
        <defs>
          <linearGradient
            id={gradId}
            gradientUnits="userSpaceOnUse"
            x1={-89.3}
            y1={-142.77}
            x2={104.7}
            y2={143.23}
          >
            {gradient.map((s) => (
              <stop key={s.offset} offset={s.offset} stopColor={s.color} />
            ))}
          </linearGradient>
          <mask id={maskId} maskUnits="userSpaceOnUse" x={-400} y={-400} width={800} height={800}>
            <g fill="#fff" transform={fanTransform}>
              {shapes}
            </g>
          </mask>
        </defs>
      )}

      <g transform={f.press !== 1 ? `scale(${n(f.press)})` : undefined}>
        {f.stem.op > 0 && (
          <g transform="rotate(180)" opacity={f.stem.op < 1 ? n(f.stem.op) : undefined}>
            <rect
              x={n(STEM_IN + f.stem.tx)}
              y={-W1 / 2}
              width={n(Math.max(0, (STEM_OUT - STEM_IN) * f.stem.sx))}
              height={W1}
              fill={color}
            />
          </g>
        )}

        {(!hasGradient || f.grad < 1) && (
          <g fill={color} transform={fanTransform}>
            {shapes}
          </g>
        )}

        {hasGradient && f.grad > 0 && (
          <rect
            x={-200}
            y={-200}
            width={400}
            height={400}
            fill={`url(#${gradId})`}
            mask={`url(#${maskId})`}
            opacity={f.grad < 1 ? n(f.grad) : undefined}
          />
        )}
      </g>
    </svg>
  );
}
