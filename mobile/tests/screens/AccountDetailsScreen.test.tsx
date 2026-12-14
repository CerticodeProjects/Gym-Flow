import React, { act } from 'react';
import TestRenderer from 'react-test-renderer';
import { AccountDetailsScreen } from '../../src/screens/AccountDetailsScreen';
import { useAuthStore } from '../../src/store/authStore';

jest.setTimeout(30000);

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();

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

const mockUpdateProfile = jest.fn().mockImplementation((payload) => Promise.resolve({
  id: 1,
  name: payload.name || 'John Doe',
  email: 'john@gymflow.com',
  phone: payload.phone || '+1 555 123 4567',
  photo_url: payload.photo_url || null,
}));

jest.mock('../../src/sync/SyncRepository', () => ({
  getSyncRepository: () => ({
    getProfile: jest.fn().mockResolvedValue({
      id: 1,
      name: 'John Doe',
      email: 'john@gymflow.com',
      phone: '+1 555 123 4567',
      photo_url: null,
      membership: {
        tier: 'all_access',
        status: 'active',
        expires_at: '2026-12-31T00:00:00Z',
      },
    }),
    updateProfile: mockUpdateProfile,
  }),
}));

describe('AccountDetailsScreen', () => {
  let activeRenderer: any = null;

  beforeEach(async () => {
    jest.clearAllMocks();
    await act(async () => {
      await useAuthStore.getState().setAuth('test_token_account', {
        id: 1,
        name: 'John Doe',
        email: 'john@gymflow.com',
        phone: '+1 555 123 4567',
        role: 'member',
        is_profile_completed: true,
      });
    });
  });

  afterEach(async () => {
    if (activeRenderer) {
      await act(async () => {
        activeRenderer.unmount();
      });
      activeRenderer = null;
    }
  });

  it('renders the standalone Account Details screen with header and back button', async () => {
    let testRenderer: any;
    await act(async () => {
      testRenderer = TestRenderer.create(<AccountDetailsScreen />);
    });
    activeRenderer = testRenderer;

    expect(testRenderer).toBeDefined();

    // Verify title
    const textNodes = testRenderer.root.findAllByType('Text' as any);
    const flatTexts = textNodes.map((n: any) =>
      Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children
    );
    expect(flatTexts).toContain('Account Details');
    expect(flatTexts).toContain('Full Name');
    expect(flatTexts).toContain('Email Address');
    expect(flatTexts).toContain('Phone Number');
    expect(flatTexts).toContain('Save Changes');

    // Verify Back Button is present
    const backBtn = testRenderer.root.findByProps({ testID: 'account-details-back-button' });
    expect(backBtn).toBeDefined();
  });

  it('renders the email address as non-editable (read-only)', async () => {
    let testRenderer: any;
    await act(async () => {
      testRenderer = TestRenderer.create(<AccountDetailsScreen />);
    });
    activeRenderer = testRenderer;

    const emailInput = testRenderer.root.findByProps({ testID: 'account-details-email-input' });
    expect(emailInput).toBeDefined();
    expect(emailInput.props.value).toBe('john@gymflow.com');
    // STRICT REQUIREMENT: editable must be false
    expect(emailInput.props.editable).toBe(false);
    expect(emailInput.props.selectTextOnFocus).toBe(false);

    // Verify helper text explaining email immutability
    const textNodes = testRenderer.root.findAllByType('Text' as any);
    const flatTexts = textNodes.map((n: any) =>
      Array.isArray(n.props.children) ? n.props.children.join('') : n.props.children
    );
    expect(
      flatTexts.some((t: string) =>
        typeof t === 'string' && t.includes('Email address is permanently linked')
      )
    ).toBe(true);
  });

  it('allows updating full name and saves changes', async () => {
    let testRenderer: any;
    await act(async () => {
      testRenderer = TestRenderer.create(<AccountDetailsScreen />);
    });
    activeRenderer = testRenderer;

    const nameInput = testRenderer.root.findByProps({ testID: 'account-details-name-input' });
    expect(nameInput).toBeDefined();

    await act(async () => {
      nameInput.props.onChangeText('Jane Doe');
    });

    const saveBtn = testRenderer.root.findByProps({ testID: 'account-details-save-button' });
    await act(async () => {
      saveBtn.props.onPress();
      await new Promise((resolve) => setTimeout(resolve, 100));
    });

    expect(mockUpdateProfile).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Jane Doe',
      })
    );
  });
});
