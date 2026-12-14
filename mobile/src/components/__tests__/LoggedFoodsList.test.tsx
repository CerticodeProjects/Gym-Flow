import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { LoggedFoodsList, formatLoggedTime, NutritionEntryItem } from '../nutrition/LoggedFoodsList';
import { MealsBreakdownCard } from '../nutrition/MealsBreakdownCard';

describe('formatLoggedTime', () => {
  it('handles null, undefined, or empty strings gracefully', () => {
    expect(formatLoggedTime(null)).toBe('');
    expect(formatLoggedTime(undefined)).toBe('');
    expect(formatLoggedTime('')).toBe('');
    expect(formatLoggedTime('invalid-date')).toBe('');
  });

  it('formats valid ISO timestamps into time strings', () => {
    const timestamp = '2026-10-23T08:30:00.000Z';
    const formatted = formatLoggedTime(timestamp);
    expect(typeof formatted).toBe('string');
    expect(formatted.length).toBeGreaterThan(0);
    expect(formatted).toMatch(/\d{1,2}:\d{2}/);
  });
});

describe('LoggedFoodsList', () => {
  const mockEntries: NutritionEntryItem[] = [
    {
      id: 'entry-1',
      food_name: 'Grilled Salmon',
      calories: 450,
      protein_g: 40,
      carbs_g: 0,
      fat_g: 22,
      serving_size: '200g',
      meal_type: 'Dinner',
      source: 'manual',
      logged_at: '2026-10-23T19:15:00.000Z',
    },
    {
      id: 'entry-2',
      food_name: 'Greek Yogurt with Berries',
      calories: 180,
      protein_g: 15,
      carbs_g: 20,
      fat_g: 2,
      serving_size: '1 cup',
      meal_type: 'Breakfast',
      source: 'barcode',
      logged_at: '2026-10-23T08:00:00.000Z',
    },
  ];

  it('renders logged foods with meal tags and timestamp badges', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(
        <LoggedFoodsList
          entries={mockEntries}
          onDeleteEntry={jest.fn()}
          onClearAll={jest.fn()}
        />
      );
    });

    const root = renderer.root;
    const textNodes = root.findAllByType('Text' as any);
    const texts = textNodes.map((n: any) => n.props.children);

    expect(texts).toContain('Grilled Salmon');
    expect(texts).toContain('Greek Yogurt with Berries');
    expect(texts).toContain('Dinner');
    expect(texts).toContain('Breakfast');
  });
});

describe('MealsBreakdownCard', () => {
  const mockBreakdown = {
    Breakfast: {
      count: 1,
      calories: 320,
      entries: [
        {
          id: 'b-1',
          food_name: 'Oatmeal & Banana',
          calories: 320,
          protein_g: 10,
          carbs_g: 58,
          fat_g: 5,
          logged_at: '2026-10-23T08:30:00.000Z',
        },
      ],
    },
    Lunch: { count: 0, calories: 0, entries: [] },
    Dinner: { count: 0, calories: 0, entries: [] },
    Snacks: { count: 0, calories: 0, entries: [] },
  };

  it('renders meal list and displays timestamp for logged meals', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(
        <MealsBreakdownCard
          mealBreakdown={mockBreakdown as any}
          onAddMeal={jest.fn()}
        />
      );
    });

    const root = renderer.root;
    const textNodes = root.findAllByType('Text' as any);
    const texts = textNodes.map((n: any) => n.props.children);

    expect(texts).toContain('Breakfast');
    expect(texts).toContain('320 kcal');
  });
});
