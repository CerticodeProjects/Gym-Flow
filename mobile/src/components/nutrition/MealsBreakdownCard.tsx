import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Flame, Salad, HeartPulse, Leaf, Plus, Clock, ChevronDown, ChevronRight } from '../icons';
import { formatLoggedTime } from './LoggedFoodsList';

export const MEAL_TYPES = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
export type MealType = (typeof MEAL_TYPES)[number];

interface MealBreakdownData {
  count: number;
  calories: number;
  entries: any[];
}

interface MealsBreakdownCardProps {
  mealBreakdown: Record<MealType, MealBreakdownData>;
  onAddMeal: (meal: MealType) => void;
}

export const MealsBreakdownCard: React.FC<MealsBreakdownCardProps> = ({
  mealBreakdown,
  onAddMeal,
}) => {
  const [expandedMeals, setExpandedMeals] = useState<Record<string, boolean>>({});

  const toggleMealExpand = (meal: MealType) => {
    setExpandedMeals((prev) => ({ ...prev, [meal]: !prev[meal] }));
  };

  const loggedMeals = MEAL_TYPES.filter((meal) => mealBreakdown[meal]?.count > 0);

  if (loggedMeals.length === 0) {
    return null;
  }

  return (
    <View>
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionHeaderTitle}>Meals Today</Text>
      </View>
      <View style={styles.insetGroupedCard}>
        {loggedMeals.map((meal, index) => {
          const data = mealBreakdown[meal];
          const isLast = index === loggedMeals.length - 1;
          const isExpanded = Boolean(expandedMeals[meal]);
          const latestTime =
            data.entries && data.entries.length > 0
              ? formatLoggedTime(data.entries[0]?.logged_at)
              : '';

          const renderMealIcon = () => {
            switch (meal) {
              case 'Breakfast':
                return <Flame size={18} color="#8E8E93" strokeWidth={2} />;
              case 'Lunch':
                return <Salad size={18} color="#8E8E93" strokeWidth={2} />;
              case 'Dinner':
                return <HeartPulse size={18} color="#8E8E93" strokeWidth={2} />;
              case 'Snacks':
                return <Leaf size={18} color="#8E8E93" strokeWidth={2} />;
            }
          };

          return (
            <View key={meal}>
              <TouchableOpacity
                style={styles.mealRow}
                onPress={() => data.count > 0 && toggleMealExpand(meal)}
                activeOpacity={data.count > 0 ? 0.7 : 1}
              >
                <View style={styles.mealLeft}>
                  {renderMealIcon()}
                  <View>
                    <View style={styles.mealNameRow}>
                      <Text style={styles.mealName}>{meal}</Text>
                      {data.count > 0 && (
                        <View style={{ marginLeft: 4 }}>
                          {isExpanded ? (
                            <ChevronDown size={12} color="rgba(255, 255, 255, 0.45)" />
                          ) : (
                            <ChevronRight size={12} color="rgba(255, 255, 255, 0.45)" />
                          )}
                        </View>
                      )}
                    </View>
                    <Text style={styles.mealMeta}>
                      {data.count > 0
                        ? `${data.count} ${data.count === 1 ? 'item' : 'items'}${latestTime ? ` · ${latestTime}` : ''}`
                        : 'Not logged'}
                    </Text>
                  </View>
                </View>

                <View style={styles.mealRight}>
                  <Text style={[styles.mealCaloriesText, data.calories > 0 && styles.mealCaloriesActive]}>
                    {data.calories > 0 ? `${data.calories} kcal` : '—'}
                  </Text>
                  <TouchableOpacity
                    style={styles.mealAddBtn}
                    onPress={(e) => {
                      e.stopPropagation();
                      onAddMeal(meal);
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    accessibilityRole="button"
                    accessibilityLabel={`Add food to ${meal}`}
                  >
                    <Plus size={16} color="#FFFFFF" strokeWidth={2.4} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>

              {/* Expandable sub-items logged with timestamp */}
              {isExpanded && data.entries && data.entries.length > 0 && (
                <View style={styles.expandedItemList}>
                  {data.entries.map((item: any, itemIdx: number) => {
                    const itemTime = formatLoggedTime(item.logged_at);
                    return (
                      <View key={item.id || itemIdx} style={styles.subItemRow}>
                        <View style={styles.subItemInfo}>
                          <Text style={styles.subItemName} numberOfLines={1}>
                            {item.food_name}
                          </Text>
                          <Text style={styles.subItemMacros}>
                            {item.calories} kcal · P {item.protein_g?.toFixed(0) ?? 0}g · C {item.carbs_g?.toFixed(0) ?? 0}g · F {item.fat_g?.toFixed(0) ?? 0}g
                          </Text>
                        </View>
                        {itemTime ? (
                          <View style={styles.subItemTimeTag}>
                            <Clock size={10} color="#FFFFFF" style={{ marginRight: 3.5 }} />
                            <Text style={styles.subItemTimeText}>{itemTime}</Text>
                          </View>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              )}

              {!isLast && <View style={styles.rowDivider} />}
            </View>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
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
  insetGroupedCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    overflow: 'hidden',
    marginBottom: 22,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    paddingHorizontal: 16,
    minHeight: 56,
  },
  mealLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  mealNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mealName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  mealMeta: {
    fontSize: 12,
    fontWeight: '400',
    color: 'rgba(255, 255, 255, 0.45)',
    marginTop: 1,
  },
  mealRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mealCaloriesText: {
    fontSize: 13.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.4)',
  },
  mealCaloriesActive: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mealAddBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  expandedItemList: {
    backgroundColor: 'rgba(0, 0, 0, 0.28)',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    paddingVertical: 4,
  },
  subItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: 16,
    paddingLeft: 46,
  },
  subItemInfo: {
    flex: 1,
    paddingRight: 10,
  },
  subItemName: {
    fontSize: 13.5,
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.9)',
    letterSpacing: -0.1,
  },
  subItemMacros: {
    fontSize: 11.5,
    color: 'rgba(255, 255, 255, 0.45)',
    marginTop: 2,
  },
  subItemTimeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  subItemTimeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  rowDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    marginLeft: 46,
  },
});
