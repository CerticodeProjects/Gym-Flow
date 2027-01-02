import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image, Modal, Platform } from 'react-native';
import { Trash2, Clock, ScanBarcode, Sparkles, SquarePen } from '../icons';

export interface NutritionEntryItem {
  id: string;
  food_name: string;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  serving_size: string | null;
  meal_type: string;
  source: string;
  logged_at: string;
  image_url?: string | null;
  barcode?: string | null;
}

export function formatLoggedTime(isoOrTimestamp?: string | null): string {
  if (!isoOrTimestamp) return '';
  try {
    const d = new Date(isoOrTimestamp);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

interface LoggedFoodsListProps {
  entries: NutritionEntryItem[];
  onDeleteEntry: (id: string) => void;
  onClearAll?: () => void;
}

const renderSourceIcon = (source: string) => {
  if (source === 'barcode') return <ScanBarcode size={16} color="#FFFFFF" strokeWidth={2} />;
  if (source === 'ai_scan') return <Sparkles size={16} color="#FFFFFF" strokeWidth={2} />;
  return <SquarePen size={16} color="#FFFFFF" strokeWidth={2} />;
};

const FoodThumbnail: React.FC<{ imageUrl?: string | null; source: string }> = ({ imageUrl, source }) => {
  const [hasError, setHasError] = useState(false);

  if (imageUrl && !hasError) {
    return (
      <Image
        source={{ uri: imageUrl }}
        style={styles.entryProductImage}
        resizeMode="cover"
        onError={() => setHasError(true)}
      />
    );
  }

  return (
    <View style={styles.entrySourceBadge}>
      {renderSourceIcon(source)}
    </View>
  );
};

export const LoggedFoodsList: React.FC<LoggedFoodsListProps> = ({
  entries,
  onDeleteEntry,
  onClearAll,
}) => {
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState<NutritionEntryItem | null>(null);

  if (entries.length === 0) return null;

  const handleConfirmDelete = () => {
    if (pendingDeleteEntry) {
      const id = pendingDeleteEntry.id;
      setPendingDeleteEntry(null);
      onDeleteEntry(id);
    }
  };

  return (
    <View style={styles.loggedSection}>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeaderTitle}>Today&apos;s Log</Text>
      </View>

      <View style={styles.insetGroupedCard}>
        {entries.map((entry, index) => {
          const isLast = index === entries.length - 1;
          const timeText = formatLoggedTime(entry.logged_at);

          return (
            <View key={entry.id}>
              <View style={styles.entryRow}>
                <View style={styles.entryLeading}>
                  <FoodThumbnail imageUrl={entry.image_url} source={entry.source} />
                  <View style={styles.entryTextContainer}>
                    <View style={styles.entryTitleRow}>
                      <Text style={styles.entryFoodName} numberOfLines={1}>
                        {entry.food_name}
                      </Text>
                      <View style={styles.entryBadgesWrap}>
                        <View style={styles.entryMealTag}>
                          <Text style={styles.entryMealTagText}>{entry.meal_type}</Text>
                        </View>
                        {timeText ? (
                          <View style={styles.entryTimeTag}>
                            <Clock size={10} color="#FFFFFF" style={{ marginRight: 3.5 }} />
                            <Text style={styles.entryTimeTagText}>{timeText}</Text>
                          </View>
                        ) : null}
                      </View>
                    </View>
                    <Text style={styles.entryMacroLine}>
                      {entry.calories} kcal · P {entry.protein_g?.toFixed(0) ?? 0}g · C {entry.carbs_g?.toFixed(0) ?? 0}g · F {entry.fat_g?.toFixed(0) ?? 0}g
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  onPress={() => setPendingDeleteEntry(entry)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  style={styles.entryDeleteBtn}
                  accessibilityRole="button"
                  accessibilityLabel={`Delete ${entry.food_name}`}
                >
                  <Trash2 size={16} color="rgba(255, 255, 255, 0.35)" />
                </TouchableOpacity>
              </View>
              {!isLast && <View style={styles.rowDivider} />}
            </View>
          );
        })}
      </View>

      {/* Delete Food Confirmation Modal */}
      <Modal
        visible={pendingDeleteEntry !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingDeleteEntry(null)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setPendingDeleteEntry(null)}
          />
          <View style={styles.deleteModalCard}>
            <Text style={styles.deleteModalTitle}>
              Are you sure you want to delete this?
            </Text>

            <TouchableOpacity
              style={styles.deleteConfirmBtn}
              onPress={handleConfirmDelete}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete food"
            >
              <Text style={styles.deleteConfirmBtnText}>Delete</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.deleteCancelBtn}
              onPress={() => setPendingDeleteEntry(null)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel="Cancel delete food"
            >
              <Text style={styles.deleteCancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  loggedSection: {
    marginBottom: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    marginTop: 6,
    paddingHorizontal: 4,
  },
  sectionHeaderTitle: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
    color: '#FFFFFF',
  },
  clearAllBtnText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FF453A',
  },
  insetGroupedCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    marginBottom: 22,
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  entryLeading: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 12,
  },
  entrySourceBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryProductImage: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.07)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  entrySourceEmoji: {
    fontSize: 15,
  },
  entryTextContainer: {
    flex: 1,
    paddingRight: 8,
  },
  entryTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 3,
  },
  entryFoodName: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  entryBadgesWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  entryMealTag: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  entryMealTagText: {
    fontSize: 10.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.55)',
  },
  entryTimeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  entryTimeTagText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  entryMacroLine: {
    fontSize: 12,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.5)',
  },
  entryDeleteBtn: {
    padding: 6,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginLeft: 46,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
    ...(Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
        } as any)
      : {}),
  },
  deleteModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: '#1C1C1E',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 24,
    elevation: 12,
  },
  deleteModalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 22,
    letterSpacing: -0.3,
  },
  deleteConfirmBtn: {
    width: '100%',
    height: 48,
    borderRadius: 14,
    backgroundColor: '#FF453A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  deleteConfirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deleteCancelBtn: {
    width: '100%',
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteCancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
