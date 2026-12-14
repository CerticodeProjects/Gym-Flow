import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Platform,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';

export type LatticePatternName = 'orbit' | 'dots' | 'ripple' | 'spiral';
export type LatticeStatus = 'working' | 'done' | 'error';

export interface LatticeLoaderProps {
  label?: string;
  doneLabel?: string;
  errorLabel?: string;
  status?: LatticeStatus;
  pattern?: LatticePatternName;
  grid?: 3;
  shape?: 'round' | 'square';
  color?: string;
  doneColor?: string;
  errorColor?: string;
  cellSize?: number;
  gap?: number;
  fontSize?: number;
  idleOpacity?: number;
  glow?: boolean;
  glowColor?: string;
  showTimer?: boolean;
  elapsed?: number;
  style?: StyleProp<ViewStyle>;
}

// 3x3 pattern layouts (cell unit assignments in clockwise orbit order)
// 0: top-left, 1: top-mid, 2: top-right, 7: mid-left, null: center hole, 3: mid-right, 6: bot-left, 5: bot-mid, 4: bot-right
const PATTERN_CELLS: Record<LatticePatternName, (number | null)[]> = {
  orbit:  [0, 1, 2, 7, null, 3, 6, 5, 4],
  dots:   [0, 1, 2, 0, 1,    2, 0, 1, 2],
  ripple: [2, 1, 2, 1, 0,    1, 2, 1, 2],
  spiral: [0, 1, 2, 7, 8,    3, 6, 5, 4],
};

const MARKS: Record<'done' | 'error', number[]> = {
  done:  [2, 3, 5, 7],       // subtle checkmark constellation
  error: [0, 2, 4, 6, 8],    // X constellation
};

const fmt = (ds: number): string =>
  ds < 600 ? `${(ds / 10).toFixed(1)}s` : `${Math.floor(ds / 600)}m ${((ds % 600) / 10).toFixed(1)}s`;

export const LatticeLoader: React.FC<LatticeLoaderProps> = ({
  label = 'Synthesizing routine & PR insights...',
  doneLabel = 'Synthesized in',
  errorLabel = 'Failed after',
  status = 'working',
  pattern = 'orbit',
  shape = 'round',
  color = '#FFFFFF',
  doneColor = '#30D158',
  errorColor = '#EF4444',
  cellSize = 5,
  gap = 2.5,
  fontSize = 12,
  idleOpacity = 0.15,
  glow = false,
  glowColor = '#FFFFFF',
  showTimer = true,
  elapsed,
  style,
}) => {
  // Mount entrance animation (matches web motion.div: opacity 0->1, translateY 6->0)
  const entranceAnim = useRef(new Animated.Value(0)).current;

  // Staggered animated values for up to 9 cells
  const cellAnims = useRef(
    Array.from({ length: 9 }, () => new Animated.Value(idleOpacity))
  ).current;

  // Elapsed time state in tenths of seconds
  const [elapsedDs, setElapsedDs] = useState(elapsed != null ? Math.round(elapsed * 10) : 0);

  // Smooth entrance
  useEffect(() => {
    Animated.timing(entranceAnim, {
      toValue: 1,
      duration: 220,
      easing: Easing.out(Easing.ease),
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [entranceAnim]);

  // Live tabular timer
  useEffect(() => {
    if (elapsed != null) {
      setElapsedDs(Math.round(elapsed * 10));
      return;
    }
    if (status !== 'working') return;

    const startTime = Date.now();
    setElapsedDs(0);

    const intervalId = setInterval(() => {
      const now = Date.now();
      const tenths = Math.floor((now - startTime) / 100);
      setElapsedDs(tenths);
    }, 100);

    return () => clearInterval(intervalId);
  }, [status, elapsed]);

  // Micro-matrix orbit animation loops
  useEffect(() => {
    if (status !== 'working') {
      // In done or error state, mark cells
      const activeMarkIndices = MARKS[status];
      cellAnims.forEach((anim, i) => {
        const isMarked = activeMarkIndices.includes(i);
        Animated.timing(anim, {
          toValue: isMarked ? 1.0 : idleOpacity * 0.5,
          duration: 180,
          useNativeDriver: Platform.OS !== 'web',
        }).start();
      });
      return;
    }

    const cellUnits = PATTERN_CELLS[pattern] || PATTERN_CELLS.orbit;
    const timeouts: ReturnType<typeof setTimeout>[] = [];
    const loops: Animated.CompositeAnimation[] = [];

    const CYCLE_MS = 864;
    const STEP_MS = 108; // 90ms * scale 1.2
    const FADE_IN = 155;
    const HOLD_PEAK = 208;
    const FADE_OUT = 173;
    const IDLE_TAIL = CYCLE_MS - (FADE_IN + HOLD_PEAK + FADE_OUT); // 328ms

    cellUnits.forEach((unit, cellIndex) => {
      const anim = cellAnims[cellIndex];
      if (!anim) return;

      if (unit == null) {
        // Center hole stays static at faint opacity
        anim.setValue(idleOpacity * 0.47);
        return;
      }

      // Initial opacity
      anim.setValue(idleOpacity);

      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(anim, {
            toValue: 1.0,
            duration: FADE_IN,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.delay(HOLD_PEAK),
          Animated.timing(anim, {
            toValue: idleOpacity,
            duration: FADE_OUT,
            easing: Easing.inOut(Easing.ease),
            useNativeDriver: Platform.OS !== 'web',
          }),
          Animated.delay(IDLE_TAIL),
        ])
      );

      loops.push(loop);

      // Stagger start delay per cell unit
      const timer = setTimeout(() => {
        loop.start();
      }, unit * STEP_MS);

      timeouts.push(timer);
    });

    return () => {
      timeouts.forEach(clearTimeout);
      loops.forEach((l) => l.stop());
    };
  }, [status, pattern, idleOpacity, cellAnims]);

  const cellUnits = PATTERN_CELLS[pattern] || PATTERN_CELLS.orbit;
  const isError = status === 'error';
  const isDone = status === 'done';
  const activeColor = isError ? errorColor : isDone ? doneColor : color;

  const currentLabel = isDone ? doneLabel : isError ? errorLabel : label;

  const borderRadiusVal = shape === 'round' ? cellSize / 2 : Math.max(1, cellSize * 0.25);

  return (
    <Animated.View
      style={[
        styles.wrap,
        {
          opacity: entranceAnim,
          transform: [
            {
              translateY: entranceAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [6, 0],
              }),
            },
          ],
        },
        style,
      ]}
      accessibilityRole="progressbar"
      accessibilityLabel={`${currentLabel} (${fmt(elapsedDs)})`}
    >
      {/* 3x3 Micro-Matrix Grid */}
      <View
        style={[
          styles.gridContainer,
          {
            width: cellSize * 3 + gap * 2,
            height: cellSize * 3 + gap * 2,
          },
        ]}
      >
        {[0, 1, 2].map((rowIndex) => (
          <View
            key={`row-${rowIndex}`}
            style={[
              styles.gridRow,
              {
                gap,
                marginBottom: rowIndex < 2 ? gap : 0,
              },
            ]}
          >
            {[0, 1, 2].map((colIndex) => {
              const cellIndex = rowIndex * 3 + colIndex;
              const unit = cellUnits[cellIndex];
              const isHole = unit == null && status === 'working';
              const isMarkActive = (isDone || isError) && MARKS[status].includes(cellIndex);

              return (
                <Animated.View
                  key={`cell-${cellIndex}`}
                  style={[
                    styles.cell,
                    {
                      width: cellSize,
                      height: cellSize,
                      borderRadius: borderRadiusVal,
                      backgroundColor: isMarkActive ? activeColor : color,
                      opacity: cellAnims[cellIndex],
                      ...(glow && !isHole
                        ? {
                            shadowColor: glowColor,
                            shadowOffset: { width: 0, height: 0 },
                            shadowOpacity: 0.8,
                            shadowRadius: cellSize * 0.8,
                          }
                        : {}),
                    },
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>

      {/* Thinking / Status Label */}
      <Text
        style={[
          styles.labelText,
          {
            fontSize,
            color: isError ? errorColor : '#FFFFFF',
          },
        ]}
        numberOfLines={1}
      >
        {currentLabel}
      </Text>

      {/* Live Monospace Counting Timer */}
      {showTimer && (
        <Text
          style={[
            styles.timerText,
            {
              fontSize: Math.max(10, fontSize - 1),
            },
          ]}
        >
          {fmt(elapsedDs)}
        </Text>
      )}
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrap: {
    display: 'flex',
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 18,
    elevation: 3,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          boxShadow: '0 4px 18px rgba(0, 0, 0, 0.3)',
        } as any)
      : {}),
  },
  gridContainer: {
    justifyContent: 'center',
    alignItems: 'center',
    flexShrink: 0,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cell: {
    flexShrink: 0,
  },
  labelText: {
    fontFamily: Platform.select({
      ios: '-apple-system',
      android: 'sans-serif',
      default: 'system-ui, -apple-system, sans-serif',
    }),
    fontWeight: '500',
    letterSpacing: -0.1,
    flexShrink: 1,
  },
  timerText: {
    fontFamily: Platform.select({
      ios: 'Menlo',
      android: 'monospace',
      default: 'ui-monospace, SFMono-Regular, Menlo, monospace',
    }),
    fontVariant: ['tabular-nums'],
    color: '#FFFFFF',
    letterSpacing: 0.2,
    flexShrink: 0,
    marginLeft: 2,
    opacity: 0.85,
  },
});

export default LatticeLoader;
