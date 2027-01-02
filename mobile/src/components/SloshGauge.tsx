/**
 * SloshGauge — Native React Native port of the liquid sloshing glass gauge.
 * Uses react-native-svg + PanResponder + spring-damped wave physics so it runs
 * identically on Android APK, iOS, and web without WebGL2 or extra native packages.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  PanResponder,
  Platform,
} from 'react-native';
import Svg, {
  Defs,
  ClipPath,
  Path,
  Line,
  Rect,
  G,
} from 'react-native-svg';
import * as Haptics from 'expo-haptics';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const H = 1 / 120;
const DT_MAX = 0.05;
const REST_POS = 0.05;
const REST_VEL = 2;
const BAND = 14;
const SAMPLE_STEPS = 24;

function rgb(hex: string): [number, number, number] {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function onColor(hex: string): string {
  const [r, g, b] = rgb(hex);
  return (r * 299 + g * 587 + b * 114) / 1000 >= 150 ? '#111111' : '#FFFFFF';
}

function buildWavePath(
  width: number,
  height: number,
  levelFrac: number,
  lean: number,
  kick: number,
  swell: number,
  time: number,
  isBackLayer: boolean
): string {
  if (levelFrac <= 0) return '';
  if (levelFrac >= 1) return `M0 0 H${width} V${height} H0 Z`;

  const baseY = height * (1 - levelFrac);
  let d = '';
  for (let i = 0; i <= SAMPLE_STEPS; i++) {
    const u = i / SAMPLE_STEPS;
    const px = u * width;
    const x = u * Math.PI;
    const primary = Math.cos(x);
    const second = Math.cos(2 * x);
    const third = Math.cos(3 * x);
    const roll =
      Math.sin(time * 1.7 + 1.1) * primary +
      0.57 * Math.sin(time * 2.43) * second;
    const drift = 0.27 * Math.cos(time * 3.11 + 0.4) * third;

    const waveOffset = isBackLayer
      ? 0.52 * lean * primary - kick * third - swell * (roll - drift)
      : lean * primary + kick * second + swell * (roll + drift) + 0.16 * lean * third;

    // Match shader aspect scaling: y = (uv.y - level) * height / width
    const py = baseY - waveOffset * width;
    d += i === 0 ? `M${px.toFixed(1)} ${py.toFixed(1)}` : ` L${px.toFixed(1)} ${py.toFixed(1)}`;
  }
  return `${d} L${width} ${height} L0 ${height} Z`;
}

export interface SloshGaugeProps {
  value: number; // 0 to 100
  onChange?: (nextValue: number) => void;
  onChangeEnd?: (finalValue: number) => void;
  interactive?: boolean;
  showValue?: boolean;
  disabled?: boolean;
  liquidColor?: string;
  glassColor?: string;
  width?: number;
  height?: number;
  radius?: number;
  ticks?: number;
  viscosity?: number;
  tilt?: number;
  splash?: number;
  unit?: string;
  ariaLabel?: string;
}

export const SloshGauge: React.FC<SloshGaugeProps> = ({
  value,
  onChange,
  onChangeEnd,
  interactive = true,
  showValue = true,
  disabled = false,
  liquidColor = '#566d89',
  glassColor = '#1d1d20',
  width = 148,
  height = 260,
  radius = 28,
  ticks = 5,
  viscosity = 0.35,
  tilt = 0.3,
  splash = 0.2,
  unit = '%',
  ariaLabel = 'Volume level',
}) => {
  const start = clamp(value, 0, 100);
  const [, setFrame] = useState(0);

  const sim = useRef({
    pull: 0.84,
    curl: 0,
    curlRate: 0,
    seconds: 0,
    x: start,
    v: 0,
    slope: 0,
    rate: 0,
    L: start,
    raf: 0,
    last: 0,
  });

  const isDraggingRef = useRef(false);
  const gripRef = useRef<{
    band: boolean;
    grab: number;
    startLevel: number;
    lastSent: number;
  } | null>(null);
  const lastHapticStepRef = useRef(Math.round(start / 5));

  const liveRef = useRef({
    width,
    height,
    viscosity,
    tilt,
    splash,
    interactive,
    disabled,
    onChange,
    onChangeEnd,
  });
  liveRef.current = {
    width,
    height,
    viscosity,
    tilt,
    splash,
    interactive,
    disabled,
    onChange,
    onChangeEnd,
  };

  const mountedRef = useRef(true);
  const clipId = useRef(`sg-clip-${Math.random().toString(36).slice(2, 9)}`).current;

  const tickFnRef = useRef<(now: number) => void>(() => {});
  tickFnRef.current = (now: number) => {
    if (!mountedRef.current) return;
    const s = sim.current;
    const { viscosity: vis, splash: give, tilt: tlt, disabled: dis } = liveRef.current;
    const dt = s.last ? Math.min((now - s.last) / 1000, DT_MAX) : H;
    s.last = now;

    if (vis <= 0) {
      s.x = s.L;
      s.v = s.slope = s.rate = s.curl = s.curlRate = 0;
    } else {
      s.seconds += dt;
      const frequency = (isDraggingRef.current ? 44 : 23) - 13 * clamp(vis, 0, 1);
      const k = frequency * frequency;
      const c = 2 * (isDraggingRef.current ? 0.84 : 0.68) * frequency;
      const rest = give * 0.55;

      for (let n = Math.ceil(dt / H), h = dt / n; n > 0; n -= 1) {
        s.v += (k * (s.L - s.x) - c * s.v) * h;
        const force = Math.tanh(s.v / 190) * tlt;
        const tiltTarget = force * 3.2 * s.pull;
        const curlTarget = force * (2 * s.pull * s.pull - 1) * (0.9 + give);
        s.curlRate += (390 * (curlTarget - s.curl) - (10 + 8 * vis) * s.curlRate) * h;
        s.curl += s.curlRate * h;
        s.rate += (192 * (tiltTarget - s.slope) - (6 + 8 * vis) * s.rate) * h;
        s.slope += s.rate * h;
        s.x += s.v * h;
        if (s.x > 100) {
          s.x = 100;
          s.v = -s.v * rest;
        } else if (s.x < 0) {
          s.x = 0;
          s.v = -s.v * rest;
        }
      }

      if (
        Math.abs(s.L - s.x) < REST_POS &&
        Math.abs(s.v) < REST_VEL &&
        Math.abs(s.curlRate) < 0.05 &&
        Math.abs(s.curl) < 0.004 &&
        Math.abs(s.rate) < 0.05 &&
        Math.abs(s.slope) < 0.005
      ) {
        s.rate = s.slope = s.curl = s.curlRate = 0;
        s.x = s.L;
        s.v = 0;
      }
    }

    setFrame((f) => (f + 1) % 1000000);

    const hasIdleSwell = !dis && vis > 0 && tlt > 0 && s.L > 0 && s.L < 100;
    const parked =
      s.x === s.L &&
      s.v === 0 &&
      s.rate === 0 &&
      s.slope === 0 &&
      s.curl === 0 &&
      s.curlRate === 0;

    if (parked && !hasIdleSwell) {
      s.raf = 0;
      s.last = 0;
    } else {
      s.raf = requestAnimationFrame((ts) => tickFnRef.current(ts));
    }
  };

  const wake = () => {
    if (!mountedRef.current) return;
    if (!sim.current.raf) {
      sim.current.raf = requestAnimationFrame((ts) => tickFnRef.current(ts));
    }
  };

  const setLevel = (nextL: number) => {
    const s = sim.current;
    s.L = clamp(nextL, 0, 100);
    if (!isDraggingRef.current) s.pull = 0.84;
    if (liveRef.current.viscosity <= 0) {
      s.x = s.L;
      s.v = 0;
    }
    wake();
  };

  // Sync external controlled value
  useEffect(() => {
    if (!isDraggingRef.current && Math.round(sim.current.L) !== Math.round(value)) {
      setLevel(value);
    }
  }, [value]);

  useEffect(() => {
    mountedRef.current = true;
    wake();
    return () => {
      mountedRef.current = false;
      if (sim.current.raf) {
        cancelAnimationFrame(sim.current.raf);
        sim.current.raf = 0;
      }
    };
  }, []);

  const reportLevel = (levelVal: number) => {
    const rounded = Math.round(levelVal);
    const step = Math.round(rounded / 5);
    if (step !== lastHapticStepRef.current) {
      lastHapticStepRef.current = step;
      try {
        Haptics.selectionAsync();
      } catch {}
    }
    if (gripRef.current && rounded !== gripRef.current.lastSent) {
      gripRef.current.lastSent = rounded;
      liveRef.current.onChange?.(rounded);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () =>
        liveRef.current.interactive && !liveRef.current.disabled,
      onMoveShouldSetPanResponder: () =>
        liveRef.current.interactive && !liveRef.current.disabled,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (evt) => {
        if (!liveRef.current.interactive || liveRef.current.disabled) return;
        const { locationX, locationY } = evt.nativeEvent;
        const { width: w, height: h } = liveRef.current;
        isDraggingRef.current = true;

        const markerY = ((100 - sim.current.L) / 100) * h;
        const isInBand = Math.abs(locationY - markerY) <= BAND;
        const grab = ((locationY - markerY) / h) * 100;

        gripRef.current = {
          band: isInBand,
          grab,
          startLevel: sim.current.L,
          lastSent: NaN,
        };
        sim.current.pull = Math.cos(Math.PI * clamp(locationX / w, 0, 1));

        if (!isInBand) {
          const next = clamp(((h - locationY) / h) * 100, 0, 100);
          setLevel(next);
          reportLevel(next);
        }
      },
      onPanResponderMove: (evt) => {
        const g = gripRef.current;
        if (!g) return;
        const { locationX, locationY } = evt.nativeEvent;
        const { width: w, height: h } = liveRef.current;
        sim.current.pull = Math.cos(Math.PI * clamp(locationX / w, 0, 1));
        const at = clamp(((h - locationY) / h) * 100, 0, 100);
        const next = clamp(at + (g.band && at > 0 && at < 100 ? g.grab : 0), 0, 100);
        setLevel(next);
        reportLevel(next);
      },
      onPanResponderRelease: () => {
        const g = gripRef.current;
        gripRef.current = null;
        isDraggingRef.current = false;
        if (g) {
          liveRef.current.onChangeEnd?.(Math.round(sim.current.L));
        }
        wake();
      },
      onPanResponderTerminate: () => {
        gripRef.current = null;
        isDraggingRef.current = false;
        wake();
      },
    })
  ).current;

  const s = sim.current;
  const r = Math.min(radius, width / 2, height / 2);
  const yPx = height * (1 - s.x / 100);
  const edge = clamp(Math.min(yPx, height - yPx) / (0.22 * width), 0, 1);
  const moving = viscosity > 0 && tilt > 0;
  const lean = moving ? edge * clamp(s.slope * 0.15, -0.22, 0.22) : 0;
  const kick = moving ? edge * clamp(s.curl * 0.24, -0.1, 0.1) : 0;
  const swell = moving && !disabled ? edge * Math.min(0.055, tilt * 0.12) : 0;

  const levelFrac = clamp(s.x / 100, 0, 1);
  const frontPath = buildWavePath(width, height, levelFrac, lean, kick, swell, s.seconds, false);
  const backPath = buildWavePath(width, height, levelFrac, lean, kick, swell, s.seconds, true);

  const glassInk = onColor(glassColor);
  const liquidInk = onColor(liquidColor);
  const readoutColor = height - yPx > Math.min(34, width * 0.26) ? liquidInk : glassInk;
  const displayNum = Math.round(s.L);
  const inset = Math.min(18, width * 0.13);
  const fontSize = clamp(Math.round(width * 0.23), 14, 34);

  const tickElements = useMemo(() => {
    if (ticks <= 0) return [];
    return Array.from({ length: ticks * 5 - 1 }, (_, i) => {
      const major = (i + 1) % 5 === 0;
      const y = ((i + 1) * height) / (ticks * 5);
      return {
        key: i,
        x1: width - Math.min(width * 0.21, major ? 22 : 14),
        x2: width - Math.min(10, width * 0.1),
        y,
        strokeWidth: major ? 1.5 : 1,
        opacity: major ? 0.58 : 0.25,
      };
    });
  }, [ticks, width, height]);

  return (
    <View
      style={[
        styles.container,
        {
          width,
          height,
          borderRadius: r,
          backgroundColor: glassColor,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
      accessibilityRole="adjustable"
      accessibilityLabel={ariaLabel}
      accessibilityValue={{ min: 0, max: 100, now: displayNum, text: `${displayNum}${unit}` }}
      {...panResponder.panHandlers}
    >
      <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
        <Defs>
          <ClipPath id={`${clipId}-box`}>
            <Rect x={0} y={0} width={width} height={height} rx={r} ry={r} />
          </ClipPath>
          <ClipPath id={`${clipId}-liquid`}>
            <Rect
              x={0}
              y={Math.max(0, yPx)}
              width={width}
              height={Math.max(0, height - yPx)}
            />
          </ClipPath>
        </Defs>

        <G clipPath={`url(#${clipId}-box)`}>
          {/* Back translucent ripple wave */}
          {backPath ? (
            <Path d={backPath} fill={liquidColor} fillOpacity={0.42} />
          ) : null}

          {/* Front solid liquid body */}
          {frontPath ? (
            <Path d={frontPath} fill={liquidColor} />
          ) : null}

          {/* Base tick marks (on glass) */}
          {tickElements.map((t) => (
            <Line
              key={`glass-tick-${t.key}`}
              x1={t.x1}
              y1={t.y}
              x2={t.x2}
              y2={t.y}
              stroke={glassInk}
              strokeLinecap="round"
              strokeWidth={t.strokeWidth}
              opacity={t.opacity}
            />
          ))}

          {/* Inverted tick marks inside liquid */}
          {liquidInk !== glassInk && (
            <G clipPath={`url(#${clipId}-liquid)`}>
              {tickElements.map((t) => (
                <Line
                  key={`liq-tick-${t.key}`}
                  x1={t.x1}
                  y1={t.y}
                  x2={t.x2}
                  y2={t.y}
                  stroke={liquidInk}
                  strokeLinecap="round"
                  strokeWidth={t.strokeWidth}
                  opacity={t.opacity}
                />
              ))}
            </G>
          )}
        </G>
      </Svg>

      {showValue && (
        <View
          pointerEvents="none"
          style={[
            styles.valueWrap,
            {
              bottom: inset,
              left: inset,
            },
          ]}
        >
          <Text
            style={[
              styles.valueNum,
              {
                fontSize,
                color: readoutColor,
              },
            ]}
          >
            {displayNum}
          </Text>
          <Text
            style={[
              styles.valueUnit,
              {
                fontSize: fontSize * 0.58,
                color: readoutColor,
              },
            ]}
          >
            {unit}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  valueWrap: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  valueNum: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Manrope-Bold',
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1.2,
    lineHeight: 36,
  },
  valueUnit: {
    fontFamily: Platform.OS === 'ios' ? 'System' : 'Manrope-Medium',
    fontWeight: '500',
    opacity: 0.78,
    marginLeft: 2,
  },
});
