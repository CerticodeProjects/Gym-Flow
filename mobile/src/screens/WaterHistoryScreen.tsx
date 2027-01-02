import React, { useState, useCallback, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Droplets, Clock } from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography, borderRadius } from '../theme';
import { getDatabase } from '../db/connection';
import { getActiveUserId, ensureUserScopedColumns } from '../db/userScope';
import { playClickSound } from '../services/soundService';

const APPLE_FONT_FAMILY = Platform.OS === 'web'
  ? "'Manrope', -apple-system, BlinkMacSystemFont, sans-serif"
  : 'Manrope-Regular';

type FilterRange = '7d' | '30d' | 'all';

interface WaterLogRow {
  id: string;
  amount_ml: number;
  logged_at: string;
  date_key: string;
}

interface DayGroup {
  dateKey: string;
  label: string;
  totalMl: number;
  entries: WaterLogRow[];
}

function formatDateHeading(dateKey: string): string {
  const parts = dateKey.split('-').map(Number);
  if (parts.length < 3 || isNaN(parts[0]!) || isNaN(parts[1]!) || isNaN(parts[2]!)) {
    return dateKey;
  }
  const d = new Date(parts[0]!, parts[1]! - 1, parts[2]!);
  const today = new Date();
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  if (dateKey === todayKey) return 'Today';

  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  if (dateKey === yesterdayKey) return 'Yesterday';

  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

function formatLogTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export const WaterHistoryScreen: React.FC = () => {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<FilterRange>('7d');
  const [rows, setRows] = useState<WaterLogRow[]>([]);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadHistory = useCallback(async () => {
    try {
      const db = await getDatabase();
      const uid = getActiveUserId();
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS WaterIntakeEntry (
          id TEXT PRIMARY KEY NOT NULL,
          user_id TEXT,
          amount_ml INTEGER NOT NULL,
          logged_at TEXT NOT NULL,
          date_key TEXT NOT NULL
        );
      `);
      await ensureUserScopedColumns(db);
      const allRows = await db.getAllAsync<WaterLogRow>(
        'SELECT id, amount_ml, logged_at, date_key FROM WaterIntakeEntry WHERE user_id = ? ORDER BY logged_at DESC',
        [uid]
      );
      setRows(allRows || []);
    } catch {
      setRows([]);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory])
  );

  const filteredRows = useMemo(() => {
    if (filter === 'all') return rows;
    const days = filter === '7d' ? 7 : 30;
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - (days - 1));
    const cutoffKey = `${cutoff.getFullYear()}-${String(cutoff.getMonth() + 1).padStart(2, '0')}-${String(cutoff.getDate()).padStart(2, '0')}`;
    return rows.filter((r) => (r.date_key || '') >= cutoffKey);
  }, [rows, filter]);

  const groupedDays = useMemo<DayGroup[]>(() => {
    const map = new Map<string, DayGroup>();
    for (const row of filteredRows) {
      const key = row.date_key || 'Unknown';
      const existing = map.get(key);
      if (existing) {
        existing.totalMl += Number(row.amount_ml) || 0;
        existing.entries.push(row);
      } else {
        map.set(key, {
          dateKey: key,
          label: formatDateHeading(key),
          totalMl: Number(row.amount_ml) || 0,
          entries: [row],
        });
      }
    }
    return Array.from(map.values()).sort((a, b) => b.dateKey.localeCompare(a.dateKey));
  }, [filteredRows]);

  const totalMl = useMemo(
    () => filteredRows.reduce((sum, r) => sum + (Number(r.amount_ml) || 0), 0),
    [filteredRows]
  );
  const avgPerDay = groupedDays.length > 0 ? Math.round(totalMl / groupedDays.length) : 0;

  const FILTER_OPTIONS: Array<{ key: FilterRange; label: string }> = useMemo(
    () => [
      { key: '7d', label: 'Last 7 Days' },
      { key: '30d', label: '30 Days' },
      { key: 'all', label: 'All' },
    ],
    []
  );

  const [segmentTrackWidth, setSegmentTrackWidth] = useState(0);
  const tabSlideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const idx = FILTER_OPTIONS.findIndex((o) => o.key === filter);
    Animated.spring(tabSlideAnim, {
      toValue: Math.max(0, idx),
      damping: 22,
      stiffness: 260,
      mass: 0.85,
      useNativeDriver: true,
    }).start();
  }, [filter, FILTER_OPTIONS, tabSlideAnim]);

  const handleSelectFilter = (next: FilterRange) => {
    playClickSound();
    try {
      Haptics.selectionAsync();
    } catch {}
    setFilter(next);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      {/* Consistent Left-Aligned Header with White Back Button */}
      <View style={styles.headerRow}>
        <BackButton
          color="#FFFFFF"
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
        />
        <Text style={styles.headerTitle}>Water History</Text>
      </View>

      {/* Filter Segmented Control with Smooth Sliding Pill (matching ProgressScreen) */}
      <View
        style={styles.segmentedTrack}
        onLayout={(e) => setSegmentTrackWidth(e.nativeEvent.layout.width)}
      >
        {segmentTrackWidth > 0 && (() => {
          const innerWidth = segmentTrackWidth - 6;
          const pillWidth = innerWidth / FILTER_OPTIONS.length;
          const translateX = tabSlideAnim.interpolate({
            inputRange: [0, 1, 2],
            outputRange: [0, pillWidth, pillWidth * 2],
          });
          return (
            <Animated.View
              pointerEvents="none"
              style={[
                styles.segmentedSlidingIndicator,
                {
                  width: pillWidth,
                  transform: [{ translateX }],
                },
              ]}
            />
          );
        })()}

        {FILTER_OPTIONS.map((opt) => {
          const active = filter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={styles.segmentedTab}
              onPress={() => handleSelectFilter(opt.key)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`Filter ${opt.label}`}
              accessibilityState={active ? { selected: true } : {}}
            >
              <Text style={[styles.segmentedTabText, active && styles.segmentedTabTextActive]}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              setIsRefreshing(true);
              void loadHistory();
            }}
            tintColor="#0FB6EB"
            colors={['#0FB6EB']}
          />
        }
      >
        {groupedDays.length === 0 ? (
          <View style={styles.emptyBox}>
            <View style={styles.emptyIconCircle}>
              <Droplets size={30} color="#0FB6EB" />
            </View>
            <Text style={styles.emptyTitle}>No Water Logs Yet</Text>
            <Text style={styles.emptySubtitle}>
              Hydration logs recorded in this timeframe will appear here.
            </Text>
          </View>
        ) : (
          groupedDays.map((day) => (
            <View key={day.dateKey} style={styles.dayCard}>
              <View style={styles.dayCardHeader}>
                <Text style={styles.dayCardDate}>{day.label}</Text>
                <View style={styles.dayTotalBadge}>
                  <Droplets size={13} color="#FFFFFF" />
                  <Text style={styles.dayTotalText}>{day.totalMl} ml</Text>
                </View>
              </View>

              {day.entries.map((entry, idx) => (
                <View
                  key={entry.id}
                  style={[
                    styles.entryRow,
                    idx > 0 && styles.entryRowBorder,
                  ]}
                >
                  <View style={styles.entryLeft}>
                    <Clock size={13} color="rgba(255, 255, 255, 0.45)" />
                    <Text style={styles.entryTime}>{formatLogTime(entry.logged_at)}</Text>
                  </View>
                  <Text style={styles.entryAmount}>+{entry.amount_ml} ml</Text>
                </View>
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  segmentedTrack: {
    flexDirection: 'row',
    position: 'relative',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    padding: 3,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.16)',
    marginHorizontal: 16,
    marginBottom: 14,
  },
  segmentedSlidingIndicator: {
    position: 'absolute',
    top: 3,
    bottom: 3,
    left: 3,
    borderRadius: 11,
    backgroundColor: '#0FB6EB',
    shadowColor: '#0FB6EB',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 3,
  },
  segmentedTab: {
    flex: 1,
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 11,
    zIndex: 1,
  },
  segmentedTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.60)',
    fontFamily: typography.fonts.headingBold,
  },
  segmentedTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
  },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121216',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingVertical: 16,
    paddingHorizontal: 10,
    marginBottom: 18,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryValue: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: typography.fonts.headingBold,
  },
  summaryLabel: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.5)',
    marginTop: 3,
  },
  summaryDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  emptyBox: {
    alignItems: 'center',
    paddingVertical: 56,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(15, 182, 235, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  emptySubtitle: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.5)',
    textAlign: 'center',
    lineHeight: 19,
  },
  dayCard: {
    backgroundColor: '#121216',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 14,
    marginBottom: 12,
  },
  dayCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  dayCardDate: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: APPLE_FONT_FAMILY,
  },
  dayTotalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0FB6EB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dayTotalText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  entryRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  entryLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  entryTime: {
    fontSize: 13,
    color: 'rgba(255, 255, 255, 0.65)',
  },
  entryAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
