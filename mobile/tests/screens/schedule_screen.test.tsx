import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { ScheduleScreen } from '../../src/screens/ScheduleScreen';
import { Alert } from 'react-native';

const mockNavigate = jest.fn();
const mockGoBack = jest.fn();

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => ({
      canGoBack: jest.fn().mockReturnValue(true),
      goBack: mockGoBack,
      navigate: mockNavigate,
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

const todayIso = new Date().toISOString().split('T')[0];

const mockSessions = [
  {
    id: 'sess-1',
    workout_id: 'w1',
    title: 'Bench Press Power Hour',
    trainer: { id: 't1', name: 'Marco D.' },
    location: 'Main Floor',
    starts_at: `${todayIso}T09:30:00Z`,
    ends_at: `${todayIso}T10:15:00Z`,
    status: 'scheduled',
    can_cancel: true,
    is_booked: true,
    checked_in: false,
    capacity: 20,
    booked_count: 5,
  },
  {
    id: 'sess-2',
    workout_id: 'w6',
    title: 'Morning HIIT Surge',
    trainer: { id: 't2', name: 'Sarah L.' },
    location: 'Cardio Studio',
    starts_at: `${todayIso}T07:00:00Z`,
    ends_at: `${todayIso}T07:45:00Z`,
    status: 'scheduled',
    can_cancel: false,
    is_booked: false,
    checked_in: false,
    capacity: 20,
    booked_count: 12,
  },
];

const mockProfile = {
  id: 11,
  name: 'Christian Roldan',
  email: 'col.2023010024@lsb.edu.ph',
  membership: {
    id: 'mem_1',
    status: 'active',
    tier: 'All Access',
  },
};

const mockBookSession = jest.fn().mockResolvedValue({
  success: true,
  message: 'Session booked successfully.',
});

const mockCancelSession = jest.fn().mockResolvedValue({
  success: true,
  status: 'cancelled_by_member',
});

const mockGetSessions = jest.fn().mockResolvedValue(mockSessions);
const mockGetProfile = jest.fn().mockResolvedValue(mockProfile);

jest.mock('../../src/sync/SyncRepository', () => ({
  getSyncRepository: () => ({
    getSessions: (...args: any[]) => mockGetSessions(...args),
    getProfile: (...args: any[]) => mockGetProfile(...args),
    bookSession: (...args: any[]) => mockBookSession(...args),
    cancelSession: (...args: any[]) => mockCancelSession(...args),
  }),
}));

describe('ScheduleScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  });

  it('renders weekly schedule screen with title and routine plan', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const textNodes = root.findAllByType('Text' as any);
    const texts = textNodes.map((n) => n.props.children).flat().filter(Boolean);

    expect(texts).toContain('Weekly Schedule');
    expect(mockGetSessions).toHaveBeenCalled();
  });

  it('displays session items loaded from the repository', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const textNodes = root.findAllByType('Text' as any);
    const texts = textNodes.map((n) => n.props.children).flat().filter(Boolean);

    expect(texts).toContain('Bench Press Power Hour');
    expect(texts).toContain('Morning HIIT Surge');
  });

  it('allows user to book an available class', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const bookButtons = root.findAll((node) => {
      return (
        node.props?.accessibilityRole === 'button' &&
        node.props?.accessibilityLabel === 'Book Morning HIIT Surge'
      );
    });

    expect(bookButtons.length).toBeGreaterThan(0);

    await act(async () => {
      bookButtons[0]!.props.onPress();
    });

    expect(mockBookSession).toHaveBeenCalledWith('sess-2');
    expect(Alert.alert).toHaveBeenCalledWith(
      expect.stringContaining('Class Confirmed!'),
      expect.stringContaining('Morning HIIT Surge'),
      expect.any(Array)
    );
  });

  it('prompts confirmation when opting out of a booked session', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const optOutButtons = root.findAll((node) => {
      return (
        node.props?.accessibilityRole === 'button' &&
        node.props?.accessibilityLabel === 'Opt out of Bench Press Power Hour'
      );
    });

    expect(optOutButtons.length).toBeGreaterThan(0);

    await act(async () => {
      optOutButtons[0]!.props.onPress();
    });

    expect(Alert.alert).toHaveBeenCalledWith(
      'Cancel Reservation',
      expect.stringContaining('Bench Press Power Hour'),
      expect.any(Array)
    );
  });

  it('allows filtering by tabs (My Bookings)', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const filterPill = root.find((node) => {
      return (
        node.props?.accessibilityRole === 'button' &&
        node.props?.accessibilityLabel === 'Filter My Bookings'
      );
    });

    expect(filterPill).toBeDefined();

    await act(async () => {
      filterPill.props.onPress();
    });

    const textNodes = root.findAllByType('Text' as any);
    const texts = textNodes.map((n) => n.props.children).flat().filter(Boolean);

    // Booked session should be visible
    expect(texts).toContain('Bench Press Power Hour');
  });

  it('navigates to workout when Start Workout is pressed', async () => {
    let renderer: TestRenderer.ReactTestRenderer;
    await act(async () => {
      renderer = TestRenderer.create(<ScheduleScreen />);
    });

    const root = renderer!.root;
    const startButton = root.find((node) => {
      return (
        node.props?.accessibilityRole === 'button' &&
        typeof node.props?.accessibilityLabel === 'string' &&
        node.props?.accessibilityLabel.startsWith('Start workout')
      );
    });

    expect(startButton).toBeDefined();

    await act(async () => {
      startButton.props.onPress();
    });

    expect(mockNavigate).toHaveBeenCalled();
  });
});

