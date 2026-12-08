// Synthetic values only: no real Merchant ID, card, token or signed auth.
import TestRenderer, { act } from 'react-test-renderer';

const mockConfig: Record<string, string | undefined> = {};
jest.mock('react-native-config', () => ({
  __esModule: true,
  get default() {
    return mockConfig;
  },
}));

const mockCore = {
  isSdkInitialized: jest.fn(),
  paymentBottomSheet: jest.fn(),
};
const mockSheetListeners: ((result: unknown) => void)[] = [];
jest.mock('@spreedly/react-native-checkout', () => ({
  get SpreedlyCore() {
    return mockCore;
  },
  SpreedlyEventEmitter: {
    addListener: (_type: string, listener: (result: unknown) => void) => {
      mockSheetListeners.push(listener);
      return {
        remove: () => {
          const index = mockSheetListeners.indexOf(listener);
          if (index >= 0) mockSheetListeners.splice(index, 1);
        },
      };
    },
  },
  SpreedlyEventTypes: {
    PAYMENT_BOTTOM_SHEET_RESULT: 'PAYMENT_BOTTOM_SHEET_RESULT',
  },
}));

const mockApplePay = {
  clearDropInWallet: jest.fn(),
  setDropInWallet: jest.fn(),
  getAvailabilityForNetworks: jest.fn(),
};
jest.mock('@spreedly/react-native-checkout-apple-pay', () => ({
  get ApplePay() {
    return mockApplePay;
  },
}));

const mockFetchSignedAuth = jest.fn();
jest.mock('../../../network/applePaySignedAuth', () => ({
  fetchApplePaySignedAuth: () => mockFetchSignedAuth(),
}));
const mockPurchase = jest.fn();
jest.mock('../../../network/simplePurchase', () => ({
  processSimplePurchase: (params: unknown) => mockPurchase(params),
}));
const mockRefresh = jest.fn();
jest.mock('../../../utils/refreshSpreedlySignature', () => ({
  refreshSpreedlySignature: () => mockRefresh(),
}));

import type {
  ApplePayAuthorization,
  ApplePayPaymentResult,
} from '@spreedly/react-native-checkout-apple-pay';
import {
  DEMO_MERCHANT_ID,
  configuredMerchantId,
  demoPrepareForPresentation,
  demoSignedAuth,
  merchantIdConfigurationError,
  useApplePayDemoSettings,
  useCheckoutObjects,
  useClearDropInWalletOnUnmount,
  useDemoResultStatus,
} from '../useApplePayDemo';
import {
  DEFAULT_TEST_CARD_NUMBER,
  resetApplePayTestCardForTests,
  setApplePayTestCard,
} from '../../../utils/applePayTestCard';

const SYNTHETIC_MERCHANT_ID = 'merchant.com.example.synthetic';
const SYNTHETIC_TOKEN = 'SyntheticPaymentToken1234';
const SYNTHETIC_AUTH = {
  environmentKey: 'synthetic_env_key',
  certificateToken: 'synthetic_certificate_token',
  nonce: 'synthetic_nonce',
  signature: 'synthetic_signature',
  timestamp: '1700000000',
};
const authorization = {
  paymentMethodToken: SYNTHETIC_TOKEN,
  isRecurring: false,
  isMerchantToken: false,
  vaultResult: { status: 'completed', token: SYNTHETIC_TOKEN },
} as ApplePayAuthorization;

function renderHook<T>(hook: () => T) {
  const result = { current: undefined as unknown as T };
  function Harness() {
    result.current = hook();
    return null;
  }
  let tree: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    tree = TestRenderer.create(<Harness />);
  });
  return {
    result,
    rerender: () =>
      act(() => {
        tree!.update(<Harness />);
      }),
    unmount: () =>
      act(() => {
        tree!.unmount();
      }),
  };
}

const emitSheetResult = (result: unknown) =>
  act(() => {
    mockSheetListeners.forEach((listener) => listener(result));
  });

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
  mockSheetListeners.length = 0;
  resetApplePayTestCardForTests();
});

describe('Merchant ID from example/.env', () => {
  it('is read from APPLE_PAY_MERCHANT_ID and trimmed', () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = `  ${SYNTHETIC_MERCHANT_ID} `;
    expect(configuredMerchantId()).toBe(SYNTHETIC_MERCHANT_ID);
    expect(merchantIdConfigurationError()).toBeNull();
  });

  it.each([undefined, '', '   '])(
    'reports a configuration error when it is %p',
    (value) => {
      mockConfig.APPLE_PAY_MERCHANT_ID = value;
      expect(configuredMerchantId()).toBe('');
      expect(merchantIdConfigurationError()).toContain(
        'APPLE_PAY_MERCHANT_ID is not set in example/.env'
      );
    }
  );
});

describe('demoPrepareForPresentation', () => {
  it('refuses to open the sheet without a Merchant ID and touches no SDK', async () => {
    await expect(demoPrepareForPresentation()).resolves.toBe(false);
    expect(mockCore.isSdkInitialized).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it('opens the sheet when the SDK is already set up', async () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
    mockCore.isSdkInitialized.mockResolvedValue(true);
    await expect(demoPrepareForPresentation()).resolves.toBe(true);
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it.each([
    [true, true],
    [false, false],
  ])(
    'sets the SDK up first when it is not initialized (setup ok: %p)',
    async (success, expected) => {
      mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
      mockCore.isSdkInitialized.mockResolvedValue(false);
      mockRefresh.mockResolvedValue(
        success ? { success: true } : { success: false, error: 'offline' }
      );
      await expect(demoPrepareForPresentation()).resolves.toBe(expected);
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    }
  );

  it('falls back to setting the SDK up when the initialized check throws', async () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
    mockCore.isSdkInitialized.mockRejectedValue(new Error('bridge down'));
    mockRefresh.mockResolvedValue({ success: true });
    await expect(demoPrepareForPresentation()).resolves.toBe(true);
    expect(mockRefresh).toHaveBeenCalledTimes(1);
  });
});

describe('demoSignedAuth', () => {
  it('returns fresh signed auth from the backend for every attempt', async () => {
    mockFetchSignedAuth.mockResolvedValue(SYNTHETIC_AUTH);
    await expect(demoSignedAuth()).resolves.toBe(SYNTHETIC_AUTH);
    await expect(demoSignedAuth()).resolves.toBe(SYNTHETIC_AUTH);
    expect(mockFetchSignedAuth).toHaveBeenCalledTimes(2);
  });

  it('rethrows a backend failure so the SDK fails the attempt', async () => {
    mockFetchSignedAuth.mockRejectedValue(new Error('Network request failed'));
    await expect(demoSignedAuth()).rejects.toThrow('Network request failed');
  });
});

describe('useApplePayDemoSettings', () => {
  it('uses the demo Merchant ID when .env has none', () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    expect(result.current.configuration('oneTime').merchantIdentifier).toBe(
      DEMO_MERCHANT_ID
    );
  });

  it('uses the Merchant ID from .env and the hub test card', () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
    const { result } = renderHook(() => useApplePayDemoSettings());
    const configuration = result.current.configuration('oneTime');
    expect(configuration.merchantIdentifier).toBe(SYNTHETIC_MERCHANT_ID);
    expect(configuration.testCardNumber).toBe(DEFAULT_TEST_CARD_NUMBER);
    expect(configuration.countryCode).toBe('US');
    expect(configuration.currencyCode).toBe('USD');
  });

  it('sends no test card number when the hub switch is off', () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    act(() => setApplePayTestCard({ isEnabled: false }));
    expect(
      result.current.configuration('oneTime').testCardNumber
    ).toBeUndefined();
  });

  it('builds a one-time order and a recurring subscription order', () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    expect(result.current.order('oneTime')).toMatchObject({
      type: 'oneTime',
      amount: '1.00',
    });
    expect(result.current.order('recurring')).toMatchObject({
      type: 'recurring',
    });
    expect(result.current.configuration('recurring').buttonType).toBe(
      'subscribe'
    );
  });

  it('applies updates and switches a prefill off with the field it needs', () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    act(() =>
      result.current.update({
        billingPostalAddress: true,
        prefillBillingContact: true,
      })
    );
    expect(result.current.settings.prefillBillingContact).toBe(true);
    expect(
      result.current.configuration('oneTime').billingContact
    ).toBeDefined();
    act(() => result.current.update({ billingPostalAddress: false }));
    expect(result.current.settings.prefillBillingContact).toBe(false);
    expect(
      result.current.configuration('oneTime').billingContact
    ).toBeUndefined();
  });

  it('keeps one synthetic order ID for the screen', () => {
    const { result, rerender } = renderHook(() => useApplePayDemoSettings());
    const id = result.current.demoOrderId;
    expect(id).toMatch(/^synthetic-\d+$/);
    rerender();
    expect(result.current.demoOrderId).toBe(id);
  });

  it('charges the one-time amount in minor units through the backend', async () => {
    mockPurchase.mockResolvedValue({ kind: 'charged' });
    const { result } = renderHook(() => useApplePayDemoSettings());
    await expect(
      result.current.processPayment('oneTime')(authorization)
    ).resolves.toEqual({ status: 'approved' });
    expect(mockPurchase).toHaveBeenCalledWith({
      paymentMethodToken: SYNTHETIC_TOKEN,
      amount: 100,
      currencyCode: 'USD',
    });
  });

  it('answers a backend decline with its message', async () => {
    mockPurchase.mockResolvedValue({
      kind: 'declined',
      message: 'Card declined',
    });
    const { result } = renderHook(() => useApplePayDemoSettings());
    await expect(
      result.current.processPayment('oneTime')(authorization)
    ).resolves.toEqual({ status: 'declined', message: 'Card declined' });
  });

  it('rethrows a backend error so the SDK reports status unknown', async () => {
    mockPurchase.mockRejectedValue(new Error('HTTP 503'));
    const { result } = renderHook(() => useApplePayDemoSettings());
    await expect(
      result.current.processPayment('oneTime')(authorization)
    ).rejects.toThrow('HTTP 503');
  });

  it('charges with the latest settings, not the ones at creation', async () => {
    mockPurchase.mockResolvedValue({ kind: 'charged' });
    const { result } = renderHook(() => useApplePayDemoSettings());
    const processPayment = result.current.processPayment('oneTime');
    act(() => result.current.update({ oneTimeAmountText: '12.50' }));
    await processPayment(authorization);
    expect(mockPurchase).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 1250 })
    );
  });

  it('declines with a shipping-address error when that simulation is on', async () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    act(() => result.current.update({ simulateUndeliverableAddress: true }));
    const decision =
      await result.current.processPayment('oneTime')(authorization);
    expect(decision.status).toBe('declined');
    expect(decision).toMatchObject({
      errors: [{ type: 'shippingAddressUnserviceable' }],
    });
    expect(mockPurchase).not.toHaveBeenCalled();
  });

  it('approves a free-trial subscription without charging', async () => {
    const { result } = renderHook(() => useApplePayDemoSettings());
    act(() => result.current.update({ freeTrial: true }));
    await expect(
      result.current.processPayment('recurring')({
        ...authorization,
        isRecurring: true,
      })
    ).resolves.toEqual({ status: 'approved' });
    expect(mockPurchase).not.toHaveBeenCalled();
  });
});

describe('useCheckoutObjects', () => {
  it('memoizes the configuration, order and processPayment between renders', () => {
    const { result, rerender } = renderHook(() => {
      const demo = useApplePayDemoSettings();
      return { demo, objects: useCheckoutObjects(demo, 'oneTime') };
    });
    const first = result.current.objects;
    rerender();
    expect(result.current.objects.configuration).toBe(first.configuration);
    expect(result.current.objects.order).toBe(first.order);
    expect(result.current.objects.processPayment).toBe(first.processPayment);
    act(() => result.current.demo.update({ oneTimeAmountText: '5.00' }));
    expect(result.current.objects.order).not.toBe(first.order);
    expect(result.current.objects.order).toMatchObject({ amount: '5.00' });
  });
});

describe('useDemoResultStatus', () => {
  const completed = (
    extra: Partial<Extract<ApplePayPaymentResult, { status: 'completed' }>>
  ) =>
    ({
      status: 'completed',
      token: SYNTHETIC_TOKEN,
      shouldRetain: false,
      ...extra,
    }) as ApplePayPaymentResult;

  it('starts with no status', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    expect(result.current.status).toEqual({ kind: 'none' });
  });

  it('shows the pending message so the shopper does not pay again', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    act(() => result.current.onPaymentResult({ status: 'pending' }));
    expect(result.current.status).toEqual({
      kind: 'pending',
      text: "Your payment is still being processed. Please don't pay again.",
    });
  });

  it('shows the token of a completed payment, with the success detail', () => {
    const { result } = renderHook(() =>
      useDemoResultStatus(() => 'order ID synthetic-1')
    );
    act(() => result.current.onPaymentResult(completed({})));
    expect(result.current.status).toEqual({
      kind: 'token',
      token: SYNTHETIC_TOKEN,
      detail: 'order ID synthetic-1',
    });
  });

  it.each([
    [true, 'merchant token'],
    [false, 'device token'],
  ])(
    'says which token Apple issued for subscriptions (merchant token: %p)',
    (isApplePayMerchantToken, detail) => {
      const { result } = renderHook(() =>
        useDemoResultStatus(undefined, () => true)
      );
      act(() =>
        result.current.onPaymentResult(completed({ isApplePayMerchantToken }))
      );
      expect(result.current.status).toEqual({
        kind: 'token',
        token: SYNTHETIC_TOKEN,
        detail,
      });
    }
  );

  it('shows plain success when a completed result has an empty token', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    act(() => result.current.onPaymentResult(completed({ token: '' })));
    expect(result.current.status).toEqual({
      kind: 'message',
      text: 'Success',
      isError: false,
    });
  });

  it('clears the status when the shopper cancels', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    act(() => result.current.onPaymentResult({ status: 'pending' }));
    act(() => result.current.onPaymentResult({ status: 'canceled' }));
    expect(result.current.status).toEqual({ kind: 'none' });
  });

  it('shows the failure message, or a generic one', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    act(() =>
      result.current.onPaymentResult({
        status: 'failed',
        failureDetails: { errorType: 'UNKNOWN_ERROR', message: 'Declined' },
      } as ApplePayPaymentResult)
    );
    expect(result.current.status).toEqual({
      kind: 'message',
      text: 'Declined',
      isError: true,
    });
    act(() =>
      result.current.onPaymentResult({
        status: 'failed',
      } as ApplePayPaymentResult)
    );
    expect(result.current.status).toMatchObject({ text: 'Payment failed' });
  });

  it('warns not to pay again when the payment status is unknown', () => {
    const { result } = renderHook(() => useDemoResultStatus());
    act(() =>
      result.current.onPaymentResult({
        status: 'failed',
        isStatusUnknown: true,
        failureDetails: { errorType: 'UNKNOWN_ERROR', message: 'Timed out' },
      } as ApplePayPaymentResult)
    );
    expect(result.current.status).toEqual({
      kind: 'message',
      text: 'Payment not confirmed. Check the order before paying again.',
      isError: true,
    });
  });

  describe('card results from the checkout sheet', () => {
    it('shows a completed card payment token', () => {
      const { result } = renderHook(() => useDemoResultStatus());
      emitSheetResult({ status: 'completed', token: SYNTHETIC_TOKEN });
      expect(result.current.status).toEqual({
        kind: 'token',
        token: SYNTHETIC_TOKEN,
        detail: undefined,
      });
    });

    it('shows a failed card payment and clears on cancel', () => {
      const { result } = renderHook(() => useDemoResultStatus());
      emitSheetResult({
        status: 'failed',
        failureDetails: { message: 'Invalid card' },
      });
      expect(result.current.status).toEqual({
        kind: 'message',
        text: 'Invalid card',
        isError: true,
      });
      emitSheetResult({ status: 'canceled' });
      expect(result.current.status).toEqual({ kind: 'none' });
    });

    it('ignores Apple Pay results (they arrive on onPaymentResult) and unknown states', () => {
      const { result } = renderHook(() => useDemoResultStatus());
      emitSheetResult({
        status: 'completed',
        token: SYNTHETIC_TOKEN,
        isWalletPayment: true,
      });
      emitSheetResult({ status: 'initial' });
      emitSheetResult(undefined);
      expect(result.current.status).toEqual({ kind: 'none' });
    });

    it('stops listening when the screen unmounts', () => {
      const { unmount } = renderHook(() => useDemoResultStatus());
      expect(mockSheetListeners).toHaveLength(1);
      unmount();
      expect(mockSheetListeners).toHaveLength(0);
    });
  });
});

describe('useClearDropInWalletOnUnmount', () => {
  it('removes the Apple Pay row only when the screen goes away', () => {
    const { rerender, unmount } = renderHook(() =>
      useClearDropInWalletOnUnmount()
    );
    rerender();
    expect(mockApplePay.clearDropInWallet).not.toHaveBeenCalled();
    unmount();
    expect(mockApplePay.clearDropInWallet).toHaveBeenCalledTimes(1);
  });
});
