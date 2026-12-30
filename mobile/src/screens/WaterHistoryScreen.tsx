import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import { Droplets, Clock } from '../components/icons';
import { BackButton } from '../components/BackButton';
import { colors, typography, borderRadius } from '../theme';
import { getDatabase } from '../db/connection';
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
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS WaterIntakeEntry (
          id TEXT PRIMARY KEY NOT NULL,
          amount_ml INTEGER NOT NULL,
          logged_at TEXT NOT NULL,
          date_key TEXT NOT NULL
        );
      `);
      const allRows = await db.getAllAsync<WaterLogRow>(
        'SELECT id, amount_ml, logged_at, date_key FROM WaterIntakeEntry ORDER BY logged_at DESC'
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

      {/* Filter Pills: Last 7 Days / 30 Days / All */}
      <View style={styles.filterRow}>
        {(
          [
            { key: '7d', label: 'Last 7 Days' },
            { key: '30d', label: '30 Days' },
            { key: 'all', label: 'All' },
          ] as Array<{ key: FilterRange; label: string }>
        ).map((opt) => {
          const active = filter === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              style={[styles.filterPill, active && styles.filterPillActive]}
              onPress={() => handleSelectFilter(opt.key)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Filter ${opt.label}`}
            >
              <Text style={[styles.filterPillText, active && styles.filterPillTextActive]}>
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
        {/* Summary Banner */}
        <View style={styles.summaryBanner}>
          <View style={styles.summaryCol}>
            <Text style={styles.summaryValue}>{(totalMl / 1000).toFixed(1)} L</Text>
            <Text style={styles.summaryLabel}>Total Logged</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryValue}>{avgPerDay} ml</Text>
            <Text style={styles.summaryLabel}>Daily Avg</Text>
          </View>
          <View style={styles.summaryDivider} />
          <View style={styles.summaryCol}>
            <Text style={styles.summaryValue}>{groupedDays.length}</Text>
            <Text style={styles.summaryLabel}>Active Days</Text>
          </View>
        </View>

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
                  <Droplets size={13} color="#0FB6EB" />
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
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  filterPill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: borderRadius.md,
    backgroundColor: '#141416',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  filterPillActive: {
    backgroundColor: '#0FB6EB',
    borderColor: '#0FB6EB',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.65)',
    fontFamily: APPLE_FONT_FAMILY,
  },
  filterPillTextActive: {
    color: '#000000',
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
    backgroundColor: 'rgba(15, 182, 235, 0.14)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  dayTotalText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0FB6EB',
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
