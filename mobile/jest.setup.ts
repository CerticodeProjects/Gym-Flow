/* eslint-disable @typescript-eslint/no-require-imports */
/**
 * Global test harness setup for GymFlow Mobile.
 */
import type { ReactNode } from 'react';
import { server } from './handlers/server';

// MSW Server lifecycle for Jest
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
});

afterAll(() => {
  server.close();
});

// NetInfo official mock
jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock.js'),
);

// Gesture Handler mock
jest.mock('react-native-gesture-handler', () => {
  const gesture: Record<string, unknown> = {};
  const chain = () => gesture;
  Object.assign(gesture, {
    activeOffsetX: chain,
    failOffsetY: chain,
    onUpdate: chain,
    onEnd: chain,
    onBegin: chain,
  });
  const passThrough = ({ children }: { children: ReactNode }) => children;
  return {
    __esModule: true,
    Gesture: { Pan: () => gesture },
    GestureDetector: passThrough,
    GestureHandlerRootView: passThrough,
  };
});

// Expo Haptics mock
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  selectionAsync: jest.fn(),
  NotificationFeedbackType: {
    Success: 'success',
    Warning: 'warning',
    Error: 'error',
  },
  ImpactFeedbackStyle: {
    Light: 'light',
    Medium: 'medium',
    Heavy: 'heavy',
  },
}));

// Expo Secure Store mock
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn((key: string) => Promise.resolve(store.get(key) ?? null)),
    setItemAsync: jest.fn((key: string, value: string) => {
      store.set(key, value);
      return Promise.resolve();
    }),
    deleteItemAsync: jest.fn((key: string) => {
      store.delete(key);
      return Promise.resolve();
    }),
  };
});

// Expo SQLite mock (backed by native node:sqlite DatabaseSync)
jest.mock('expo-sqlite', () => {
  const { getMockDatabase, resetMockDatabases } = require('./tests/mocks/mockExpoSqlite');
  return {
    __esModule: true,
    openDatabaseAsync: jest.fn(async (name: string) => getMockDatabase(name)),
    deleteDatabaseAsync: jest.fn(async () => resetMockDatabases()),
  };
});

// React Native Safe Area Context mock
jest.mock('react-native-safe-area-context', () => {
  const React = require('react');
  const MockSafeAreaView = ({ children, style, ...props }: any) =>
    React.createElement('SafeAreaView', { style, ...props }, children);
  MockSafeAreaView.displayName = 'SafeAreaView';
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: MockSafeAreaView,
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

// React Native SVG mock
jest.mock('react-native-svg', () => {
  const React = require('react');
  const createComponent = (name: string) => {
    const Comp = (props: any) => React.createElement(name, props, props.children);
    Comp.displayName = name;
    return Comp;
  };
  return {
    __esModule: true,
    default: createComponent('Svg'),
    Svg: createComponent('Svg'),
    Circle: createComponent('Circle'),
    Path: createComponent('Path'),
    Rect: createComponent('Rect'),
    Defs: createComponent('Defs'),
    ClipPath: createComponent('ClipPath'),
    G: createComponent('G'),
    Line: createComponent('Line'),
    Polygon: createComponent('Polygon'),
    Polyline: createComponent('Polyline'),
    Text: createComponent('Text'),
    TSpan: createComponent('TSpan'),
  };
});

// Expo Constants mock
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: {
    expoConfig: {
      extra: {
        apiBaseUrl: 'https://api.gymflow.app',
      },
    },
  },
}));

// Expo Asset mock
jest.mock('expo-asset', () => ({
  Asset: {
    fromModule: () => ({ downloadAsync: jest.fn(), uri: 'mock-uri' }),
    loadAsync: jest.fn(),
  },
}));

// Expo Camera mock
jest.mock('expo-camera', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MockCameraView = React.forwardRef((props: any, ref: any) =>
    React.createElement(View, { testID: 'mock-camera-view', ...props, ref })
  );
  MockCameraView.displayName = 'CameraView';
  return {
    CameraView: MockCameraView,
    useCameraPermissions: () => [
      { granted: true, canAskAgain: true, status: 'granted', expires: 'never' },
      jest.fn().mockResolvedValue({ granted: true, canAskAgain: true, status: 'granted' }),
    ],
  };
});

// Expo Image Picker mock
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  launchCameraAsync: jest.fn().mockResolvedValue({ canceled: true, assets: [] }),
  requestMediaLibraryPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted', granted: true }),
}));

// Expo WebBrowser & AuthSession mocks
jest.mock('expo-web-browser', () => ({
  maybeCompleteAuthSession: jest.fn(),
  openAuthSessionAsync: jest.fn().mockResolvedValue({ type: 'dismiss' }),
  openBrowserAsync: jest.fn().mockResolvedValue({ type: 'dismiss' }),
  dismissBrowser: jest.fn(),
}));

jest.mock('expo-auth-session/providers/google', () => ({
  useAuthRequest: jest.fn().mockReturnValue([null, null, jest.fn()]),
}));

// Expo Notifications mock
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted', granted: true }),
  requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted', granted: true }),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  deleteNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('mock-notif-id'),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
  SchedulableTriggerInputTypes: { DAILY: 'daily', TIME_INTERVAL: 'timeInterval' },
}));

// Expo Audio mock
jest.mock('expo-audio', () => ({
  createAudioPlayer: jest.fn(() => ({
    play: jest.fn(),
    pause: jest.fn(),
    seekTo: jest.fn().mockResolvedValue(undefined),
    remove: jest.fn(),
    volume: 1,
  })),
  setAudioModeAsync: jest.fn().mockResolvedValue(undefined),
}));

// Expo Speech Recognition mock
jest.mock('expo-speech-recognition', () => ({
  ExpoSpeechRecognitionModule: {
    requestPermissionsAsync: jest.fn().mockResolvedValue({ granted: true, status: 'granted' }),
    getPermissionsAsync: jest.fn().mockResolvedValue({ granted: true, status: 'granted' }),
    start: jest.fn(),
    stop: jest.fn(),
    abort: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
  },
  useSpeechRecognitionEvent: jest.fn(),
}));

