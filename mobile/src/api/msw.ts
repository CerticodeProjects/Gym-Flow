import { useDevMockStore } from '../store/devMockStore';

/**
 * Initializes the MSW mock API layer in React Native runtime only when explicitly enabled in dev.
 * Lazy-requires @handlers/server so production APKs avoid MSW startup overhead.
 */
export async function initMocks(): Promise<void> {
  const isMockEnabled = useDevMockStore.getState().isMockEnabled;
  if (!isMockEnabled) {
    return;
  }

  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { server } = require('@handlers/server');
    server.listen({
      onUnhandledRequest: 'bypass',
    });
  } catch (error) {
    if (__DEV__) {
      console.warn('[MSW] Mock layer unavailable:', error);
    }
  }
}
