import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { AiCoachScreen } from '../../src/screens/AiCoachScreen';
import { apiClient } from '../../src/api/client';
import { useAuthStore } from '../../src/store/authStore';
import { getDatabase } from '../../src/db/connection';
import * as Haptics from 'expo-haptics';

jest.setTimeout(30000);

jest.mock('../../src/components/PrismBackground', () => ({
  PrismBackground: () => null,
}));

jest.mock('../../src/components/TypewriterText', () => {
  const React = require('react');
  const { Text } = require('react-native');
  return {
    TypewriterText: ({ text, style }: any) => <Text style={style}>{text}</Text>,
  };
});

jest.mock('../../src/components/TypewriterPlaceholder', () => ({
  TypewriterPlaceholder: () => null,
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(),
  isSpeakingAsync: jest.fn().mockResolvedValue(false),
}));

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  notificationAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
}));

jest.mock('expo-crypto', () => ({
  randomUUID: () => 'mock-uuid-' + Math.random(),
}));

jest.mock('../../src/db/connection', () => ({
  getDatabase: jest.fn().mockResolvedValue({
    getFirstAsync: jest.fn().mockResolvedValue(null),
    getAllAsync: jest.fn().mockResolvedValue([]),
    runAsync: jest.fn().mockResolvedValue({}),
  }),
}));

jest.mock('@react-navigation/native', () => {
  const React = require('react');
  return {
    useNavigation: () => ({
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

describe('AiCoachScreen speech and stop button', () => {
  let mockSpeak: jest.Mock;
  let mockCancel: jest.Mock;
  let originalSpeechSynthesis: any;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    mockSpeak = jest.fn();
    mockCancel = jest.fn();

    // Mock Web SpeechSynthesis on global/window
    originalSpeechSynthesis = (global as any).speechSynthesis;
    (global as any).window = (global as any).window || {};
    (global as any).window.speechSynthesis = {
      speak: mockSpeak,
      cancel: mockCancel,
      getVoices: jest.fn().mockReturnValue([]),
      paused: false,
      resume: jest.fn(),
    };
    (global as any).speechSynthesis = (global as any).window.speechSynthesis;

    // Mock SpeechSynthesisUtterance
    (global as any).SpeechSynthesisUtterance = function (this: any, text: string) {
      this.text = text;
      this.lang = 'en-US';
      this.rate = 1;
      this.pitch = 1;
      this.volume = 1;
      this.onstart = null;
      this.onend = null;
      this.onerror = null;
    };
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
    (global as any).speechSynthesis = originalSpeechSynthesis;
    if ((global as any).window) {
      (global as any).window.speechSynthesis = originalSpeechSynthesis;
    }
  });

  it('renders initial screen with mic and inactive send button', async () => {
    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<AiCoachScreen />);
    });

    expect(renderer).toBeDefined();
    // In idle state (not speaking), Stop AI speaking button shouldn't be present
    const stopButtons = renderer.root.findAll((node: any) =>
      node.props.accessibilityLabel === 'Stop AI speaking'
    );
    expect(stopButtons.length).toBe(0);

    await act(async () => {
      renderer.unmount();
    });
  });

  it('displays stop button and calls speech synthesis cancel when user stops speaking', async () => {
    // Mock apiClient chat response
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { content: 'Stay consistent and hydrate well throughout the session.' },
    } as any);

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<AiCoachScreen />);
    });

    // Simulate typing text and submitting message
    const textInput = renderer.root.findByType('TextInput' as any);
    await act(async () => {
      textInput.props.onChangeText('How can I improve my bench press?');
    });

    // Find and press the send button
    const sendBtn = renderer.root.findByProps({ accessibilityLabel: 'Send message' });
    await act(async () => {
      sendBtn.props.onPress();
    });

    // Advance any pending setTimeout
    await act(async () => {
      jest.advanceTimersByTime(100);
    });

    // Check that speak was invoked
    expect(mockSpeak).toHaveBeenCalledTimes(1);

    // Now isSpeaking is active, so the Stop button should be rendered
    const stopButtons = renderer.root.findAll((node: any) =>
      node.props.accessibilityLabel === 'Stop AI speaking'
    );
    expect(stopButtons.length).toBeGreaterThan(0);

    // Tap the floating stop button
    await act(async () => {
      stopButtons[0].props.onPress();
    });

    // window.speechSynthesis.cancel should be called
    expect(mockCancel).toHaveBeenCalled();
    expect(Haptics.impactAsync).toHaveBeenCalled();

    await act(async () => {
      jest.runOnlyPendingTimers();
      renderer.unmount();
    });
  });

  it('renders suggested questions below the body text and allows tapping to send', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { content: 'Based on your weight, aim for 140g protein daily.' },
    } as any);

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<AiCoachScreen />);
    });

    // Verify static placeholder on TextInput
    const textInput = renderer.root.findByType('TextInput' as any);
    expect(textInput.props.placeholder).toBe('Ask GymFlow AI…');

    // Find suggested question buttons
    const suggestionBtn = renderer.root.findByProps({
      accessibilityLabel: 'How much protein do I need today?',
    });
    expect(suggestionBtn).toBeDefined();

    // Tap the suggested question
    await act(async () => {
      suggestionBtn.props.onPress();
    });

    // apiClient.post should be called with the tapped suggestion
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/chat',
      expect.objectContaining({
        messages: expect.arrayContaining([
          expect.objectContaining({
            role: 'user',
            content: 'How much protein do I need today?',
          }),
        ]),
      }),
      expect.objectContaining({ timeout: 6000 })
    );
    expect(Haptics.impactAsync).toHaveBeenCalled();

    await act(async () => {
      jest.runOnlyPendingTimers();
      renderer.unmount();
    });
  });

  it('scopes saved chat messages strictly to the logged-in user_id', async () => {
    const mockUser = {
      id: 99,
      name: 'Tester',
      role: 'member' as const,
      email: 'tester@gymflow.app',
    };
    await act(async () => {
      await useAuthStore.getState().setAuth('mock_token_99', mockUser, false);
    });

    const db = await getDatabase();
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { content: 'AI personalized answer' },
    } as any);

    let renderer: any;
    await act(async () => {
      renderer = TestRenderer.create(<AiCoachScreen />);
    });

    const textInput = renderer.root.findByType('TextInput' as any);
    await act(async () => {
      textInput.props.onChangeText('How can I optimize recovery?');
    });

    const sendBtn = renderer.root.findByProps({ accessibilityLabel: 'Send message' });
    await act(async () => {
      sendBtn.props.onPress();
    });

    expect(db.runAsync).toHaveBeenCalledWith(
      expect.stringContaining('INSERT INTO ChatMessage'),
      expect.arrayContaining(['99'])
    );

    await act(async () => {
      jest.runOnlyPendingTimers();
      renderer.unmount();
    });
  });
});


