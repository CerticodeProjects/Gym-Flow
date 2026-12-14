import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { StreakScreen } from '../../src/screens/StreakScreen';
import * as streakService from '../../src/services/streakService';

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => ({
      canGoBack: jest.fn().mockReturnValue(true),
      goBack: jest.fn(),
      navigate: jest.fn(),
    }),
    useFocusEffect: (callback: () => any) => {
      React.useEffect(() => {
        const cleanup = callback();
        return () => {
          if (typeof cleanup === 'function') cleanup();
        };
      }, []);
    },
  };
});

const mockDefaultStreak = {
  streakCount: 3,
  maxStreak: 5,
  startDateFormatted: 'Oct 30, 2026',
  athleteRank: 'Top 25%',
  workedOutToday: true,
  headline: 'Days Streak!',
  subtitle: 'You’re on fire! Keep working out every day to keep your flame burning strong.',
  weekDays: [
    { day: 'Su', full: 'Sunday', dateKey: '2026-11-01', isToday: false, active: true },
    { day: 'Mo', full: 'Monday', dateKey: '2026-11-02', isToday: true, active: true },
    { day: 'Tu', full: 'Tuesday', dateKey: '2026-11-03', isToday: false, active: false },
    { day: 'We', full: 'Wednesday', dateKey: '2026-11-04', isToday: false, active: false },
    { day: 'Th', full: 'Thursday', dateKey: '2026-11-05', isToday: false, active: false },
    { day: 'Fr', full: 'Friday', dateKey: '2026-11-06', isToday: false, active: false },
    { day: 'Sa', full: 'Saturday', dateKey: '2026-11-07', isToday: false, active: false },
  ],
};

jest.mock('../../src/services/streakService', () => ({
  getStreakData: jest.fn().mockImplementation(() => Promise.resolve(mockDefaultStreak)),
}));

jest.mock('../../src/sync/SyncRepository', () => ({
  getSyncRepository: () => ({
    getProgressHistory: jest.fn().mockResolvedValue({ history: [] }),
  }),
}));

describe('StreakScreen', () => {
  const mockNavigation = {
    goBack: jest.fn(),
    navigate: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (streakService.getStreakData as jest.Mock).mockImplementation(() => Promise.resolve(mockDefaultStreak));
  });

  it('renders the streak count, rank, and metrics banner', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<StreakScreen navigation={mockNavigation} />);
    });

    const root = renderer.root;
    const allText = root.findAllByType('Text').map((t: any) => t.props.children).flat().join(' ');

    expect(allText).toContain('3');
    expect(allText).toContain('Top 25%');
    expect(allText).toContain('Oct 30, 2026');
    expect(allText).toContain('5');
  });

  it('navigates back when clicking the back button', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<StreakScreen navigation={mockNavigation} />);
    });

    const backBtn = renderer.root.findByProps({ accessibilityLabel: 'Go back' });
    await act(async () => {
      backBtn.props.onPress();
    });

    expect(mockNavigation.goBack).toHaveBeenCalledTimes(1);
  });

  it('navigates to WorkoutHistoryScreen when clicking the history button in nav bar', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<StreakScreen navigation={mockNavigation} />);
    });

    const historyBtn = renderer.root.findByProps({ accessibilityLabel: 'View workout history' });
    await act(async () => {
      historyBtn.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith('WorkoutHistoryScreen');
  });

  it('shows streak secured badge when worked out today', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<StreakScreen navigation={mockNavigation} />);
    });

    const allText = renderer.root.findAllByType('Text').map((t: any) => t.props.children).flat().join(' ');
    expect(allText).toContain("Today's workout completed! Streak secured.");
  });

  it('navigates to CatalogTab when user has not worked out today and clicks CTA', async () => {
    (streakService.getStreakData as jest.Mock).mockImplementation(() => Promise.resolve({
      streakCount: 0,
      maxStreak: 0,
      startDateFormatted: 'Not started',
      athleteRank: 'Bronze',
      workedOutToday: false,
      headline: 'Days Streak!',
      subtitle: 'Complete a workout today to ignite your daily flame!',
      weekDays: [
        { day: 'Su', full: 'Sunday', dateKey: '2026-11-01', isToday: false, active: false },
        { day: 'Mo', full: 'Monday', dateKey: '2026-11-02', isToday: true, active: false },
      ],
    }));

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<StreakScreen navigation={mockNavigation} />);
    });

    const allText = renderer.root.findAllByType('Text').map((t: any) => t.props.children).flat().join(' ');
    expect(allText).toContain("Start Today's Workout");

    const cta = renderer.root.findByProps({ testID: 'start-workout-cta' });
    expect(cta).toBeDefined();
    await act(async () => {
      cta.props.onPress();
    });

    expect(mockNavigation.navigate).toHaveBeenCalledWith('MainTabs', { screen: 'CatalogTab' });
  });
});
