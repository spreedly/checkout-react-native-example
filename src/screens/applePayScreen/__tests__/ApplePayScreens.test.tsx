// Synthetic values only: no real Merchant ID, card, token or signed auth.
import { AppState, Platform } from 'react-native';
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
jest.mock('@spreedly/react-native-checkout-apple-pay', () => {
  const ReactLib = require('react');
  const { View } = require('react-native');
  const stub = (props: Record<string, unknown>) =>
    ReactLib.createElement(View, { ...props, testID: props.testID });
  return {
    get ApplePay() {
      return mockApplePay;
    },
    ApplePayButton: stub,
    ApplePaySetUpButton: stub,
  };
});

const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
let mockRoute: { key: string; params?: Record<string, unknown> } = {
  key: 'route-key',
};
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate, dispatch: mockDispatch }),
  useRoute: () => mockRoute,
  CommonActions: {
    setParams: (params: Record<string, unknown>) => ({
      type: 'SET_PARAMS',
      payload: { params },
    }),
  },
}));

jest.mock('../../../network/applePaySignedAuth', () => ({
  fetchApplePaySignedAuth: jest.fn(),
}));
jest.mock('../../../network/simplePurchase', () => ({
  processSimplePurchase: jest.fn(),
}));
const mockRefresh = jest.fn();
jest.mock('../../../utils/refreshSpreedlySignature', () => ({
  refreshSpreedlySignature: () => mockRefresh(),
}));
jest.mock('../../../network/sampleBackend/sampleAppOwner', () => ({
  bottomSheetOwnerMetadataOption: () => ({}),
}));

import ApplePayHubScreen from '../ApplePayHubScreen';
import ApplePayButtonOnlyScreen from '../ApplePayButtonOnlyScreen';
import ApplePayButtonThemeScreen from '../ApplePayButtonThemeScreen';
import ApplePayConfigureScreen from '../ApplePayConfigureScreen';
import ApplePayCountriesScreen from '../ApplePayCountriesScreen';
import {
  ApplePayOneTimeScreen,
  ApplePayRecurringScreen,
} from '../ApplePayDropInCheckoutScreen';
import { DEMO_MERCHANT_ID } from '../../../components/applePayDemo/useApplePayDemo';
import {
  DEFAULT_TEST_CARD_NUMBER,
  getApplePayTestCard,
  resetApplePayTestCardForTests,
} from '../../../utils/applePayTestCard';
import { COUNTRIES, NETWORKS } from '../../../utils/applePayDemoSettings';

const SYNTHETIC_MERCHANT_ID = 'merchant.com.example.synthetic';
const SYNTHETIC_TOKEN = 'SyntheticPaymentToken1234';

type Tree = TestRenderer.ReactTestRenderer;

function render(element: React.ReactElement): Tree {
  let tree: Tree | undefined;
  act(() => {
    tree = TestRenderer.create(element);
  });
  return tree!;
}

const allById = (tree: Tree, testID: string) =>
  tree.root.findAll(
    (node) => node !== tree.root && node.props.testID === testID
  );
/** The outermost element with this testID (its props hold the handlers). */
const byId = (tree: Tree, testID: string) => {
  const found = allById(tree, testID);
  if (found.length === 0) throw new Error(`No element with testID ${testID}`);
  return found[0]!;
};
const exists = (tree: Tree, testID: string) => allById(tree, testID).length > 0;

function textOf(node: TestRenderer.ReactTestInstance): string {
  return node.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}
/** The first element with this testID that has `prop` (wrappers pass testIDs down). */
const withProp = (tree: Tree, testID: string, prop: string) => {
  const found = allById(tree, testID).find(
    (node) => node.props[prop] !== undefined
  );
  if (!found) throw new Error(`No element with testID ${testID} and ${prop}`);
  return found;
};
const isText = (node: TestRenderer.ReactTestInstance) =>
  (node.type as { displayName?: string }).displayName === 'Text';
/** Text of the Text element with this testID (not of a wrapper row). */
const textById = (tree: Tree, testID: string) => {
  const nodes = allById(tree, testID);
  if (nodes.length === 0) throw new Error(`No element with testID ${testID}`);
  return textOf(nodes.find(isText) ?? nodes[0]!);
};
const hasText = (tree: Tree, text: string) =>
  tree.root.findAll(
    (node) =>
      (node.type as { displayName?: string }).displayName === 'Text' &&
      textOf(node) === text
  ).length > 0;

const press = (tree: Tree, testID: string) =>
  act(() => {
    withProp(tree, testID, 'onPress').props.onPress();
  });
const toggle = (tree: Tree, testID: string, value: boolean) =>
  act(() => {
    withProp(tree, testID, 'onValueChange').props.onValueChange(value);
  });
const type = (tree: Tree, testID: string, text: string) =>
  act(() => {
    withProp(tree, testID, 'onChangeText').props.onChangeText(text);
  });
const flush = () => act(async () => {});

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
  mockSheetListeners.length = 0;
  mockRoute = { key: 'route-key' };
  resetApplePayTestCardForTests();
  mockApplePay.getAvailabilityForNetworks.mockResolvedValue('ready');
  mockApplePay.setDropInWallet.mockResolvedValue([]);
  mockRefresh.mockResolvedValue({ success: true });
});

describe('ApplePayHubScreen', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS });
  });

  it('shows Checking… until the SDK reports availability', async () => {
    const tree = render(<ApplePayHubScreen />);
    expect(textById(tree, 'applePayHubAvailability')).toBe('Checking…');
    await flush();
    expect(textById(tree, 'applePayHubAvailability')).toBe('Ready');
    expect(mockApplePay.getAvailabilityForNetworks).toHaveBeenCalledWith();
  });

  it.each([
    ['ready', 'Ready', false],
    ['needsSetup', 'No card in Wallet', true],
    ['unsupported', 'Not supported', false],
  ])(
    'availability %s reads "%s" (Set Up button: %p)',
    async (availability, text, setUpShown) => {
      mockApplePay.getAvailabilityForNetworks.mockResolvedValue(availability);
      const tree = render(<ApplePayHubScreen />);
      await flush();
      expect(textById(tree, 'applePayHubAvailability')).toBe(text);
      expect(exists(tree, 'applePayHubSetUpButton')).toBe(setUpShown);
    }
  );

  it('checks availability again when the app comes back to the foreground', async () => {
    let onChange: (state: string) => void = () => {};
    const remove = jest.fn();
    const spy = jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_type, listener) => {
        onChange = listener as (state: string) => void;
        return { remove } as unknown as ReturnType<
          typeof AppState.addEventListener
        >;
      });
    const tree = render(<ApplePayHubScreen />);
    await flush();
    expect(mockApplePay.getAvailabilityForNetworks).toHaveBeenCalledTimes(1);
    mockApplePay.getAvailabilityForNetworks.mockResolvedValue('needsSetup');
    await act(async () => onChange('background'));
    expect(mockApplePay.getAvailabilityForNetworks).toHaveBeenCalledTimes(1);
    await act(async () => onChange('active'));
    expect(mockApplePay.getAvailabilityForNetworks).toHaveBeenCalledTimes(2);
    expect(textById(tree, 'applePayHubAvailability')).toBe('No card in Wallet');
    act(() => tree.unmount());
    expect(remove).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('explains a missing Merchant ID', async () => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    expect(textById(tree, 'applePayHubMerchantIdError')).toContain(
      'APPLE_PAY_MERCHANT_ID is not set in example/.env'
    );
  });

  it('hides the Merchant ID error when .env sets it', async () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
    const tree = render(<ApplePayHubScreen />);
    await flush();
    expect(exists(tree, 'applePayHubMerchantIdError')).toBe(false);
  });

  it('sends the Spreedly test card by default', async () => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    expect(byId(tree, 'applePayHubTestCardToggle').props.value).toBe(true);
    expect(byId(tree, 'applePayHubTestCardNumber').props.value).toBe(
      DEFAULT_TEST_CARD_NUMBER
    );
    expect(exists(tree, 'applePayHubTestCardProblem')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardReset')).toBe(false);
  });

  it('flags an invalid number after editing and resets to the default card', async () => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    act(() =>
      withProp(tree, 'applePayHubTestCardNumber', 'onFocus').props.onFocus()
    );
    type(tree, 'applePayHubTestCardNumber', '4111');
    // Not while the number is still being typed.
    expect(exists(tree, 'applePayHubTestCardProblem')).toBe(false);
    act(() =>
      withProp(tree, 'applePayHubTestCardNumber', 'onBlur').props.onBlur()
    );
    expect(textById(tree, 'applePayHubTestCardProblem')).toContain(
      'Not a valid card number'
    );
    expect(getApplePayTestCard().cardNumber).toBe('4111');
    press(tree, 'applePayHubTestCardReset');
    expect(byId(tree, 'applePayHubTestCardNumber').props.value).toBe(
      DEFAULT_TEST_CARD_NUMBER
    );
    expect(exists(tree, 'applePayHubTestCardProblem')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardReset')).toBe(false);
  });

  it('accepts another Spreedly test card and offers reset', async () => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    type(tree, 'applePayHubTestCardNumber', '4012 8888 8888 1881');
    expect(exists(tree, 'applePayHubTestCardProblem')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardReset')).toBe(true);
  });

  it('switching the test card off hides the number and stops sending it', async () => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    type(tree, 'applePayHubTestCardNumber', '4111');
    toggle(tree, 'applePayHubTestCardToggle', false);
    expect(exists(tree, 'applePayHubTestCardNumber')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardProblem')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardReset')).toBe(false);
    expect(getApplePayTestCard().isEnabled).toBe(false);
    toggle(tree, 'applePayHubTestCardToggle', true);
    expect(exists(tree, 'applePayHubTestCardNumber')).toBe(true);
  });

  it.each([
    ['applePayHubOneTimeLink', 'ApplePayOneTime'],
    ['applePayHubButtonOnlyLink', 'ApplePayButtonOnly'],
    ['applePayHubRecurringLink', 'ApplePayRecurring'],
    ['applePayHubButtonLink', 'ApplePayButtonTheme'],
    ['applePayHubConfigurationLink', 'ApplePayConfigure'],
  ])('%s opens %s', async (linkId, route) => {
    const tree = render(<ApplePayHubScreen />);
    await flush();
    press(tree, linkId);
    expect(mockNavigate).toHaveBeenCalledWith(route);
  });

  it('shows only an iOS-only note on Android', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    const tree = render(<ApplePayHubScreen />);
    await flush();
    expect(textById(tree, 'apple-pay-ios-only')).toBe(
      'Apple Pay is available on iOS only.'
    );
    expect(exists(tree, 'applePayHubAvailability')).toBe(false);
    expect(exists(tree, 'applePayHubTestCardToggle')).toBe(false);
    expect(exists(tree, 'applePayHubOneTimeLink')).toBe(false);
  });
});

describe('ApplePayButtonOnlyScreen', () => {
  const button = (tree: Tree) =>
    withProp(tree, 'applePayButtonOnlyButton', 'style');

  it('starts as a USD 1.00 one-time payment with the Buy button', () => {
    const tree = render(<ApplePayButtonOnlyScreen />);
    expect(
      withProp(tree, 'applePayButtonOnlyMode-oneTime', 'accessibilityState')
        .props.accessibilityState
    ).toEqual({ selected: true });
    expect(exists(tree, 'applePayButtonOnlyInterval')).toBe(false);
    expect(byId(tree, 'applePayButtonOnlyAmount').props.value).toBe('1.00');
    expect(
      withProp(tree, 'applePayButtonOnlyAmount', 'accessibilityLabel').props
        .accessibilityLabel
    ).toBe('Amount');
    expect(button(tree).props.order).toMatchObject({
      type: 'oneTime',
      amount: '1.00',
    });
    expect(button(tree).props.configuration).toMatchObject({
      merchantIdentifier: DEMO_MERCHANT_ID,
      buttonType: 'buy',
      testCardNumber: DEFAULT_TEST_CARD_NUMBER,
    });
    expect(button(tree).props.style).toEqual({ height: 48 });
  });

  it('charges the typed one-time amount', () => {
    const tree = render(<ApplePayButtonOnlyScreen />);
    type(tree, 'applePayButtonOnlyAmount', '12.50');
    expect(button(tree).props.order).toMatchObject({ amount: '12.50' });
  });

  it('switches to a recurring payment with an interval picker', () => {
    const tree = render(<ApplePayButtonOnlyScreen />);
    press(tree, 'applePayButtonOnlyMode-recurring');
    expect(textById(tree, 'applePayButtonOnlyInterval-value')).toBe('Monthly');
    expect(
      withProp(tree, 'applePayButtonOnlyAmount', 'accessibilityLabel').props
        .accessibilityLabel
    ).toBe('Amount per month');
    expect(button(tree).props.order).toMatchObject({
      type: 'recurring',
      regularBilling: { amount: '1.00', intervalUnit: 'month' },
    });
    expect(button(tree).props.configuration.buttonType).toBe('subscribe');

    press(tree, 'applePayButtonOnlyInterval');
    press(tree, 'applePayButtonOnlyInterval-week');
    expect(textById(tree, 'applePayButtonOnlyInterval-value')).toBe('Weekly');
    // Apple Pay has no week unit: a week is sent as 7 days.
    expect(button(tree).props.order).toMatchObject({
      regularBilling: { intervalUnit: 'day', intervalCount: 7 },
    });
    type(tree, 'applePayButtonOnlyAmount', '9.99');
    expect(button(tree).props.order).toMatchObject({
      regularBilling: { amount: '9.99' },
    });

    press(tree, 'applePayButtonOnlyMode-oneTime');
    expect(exists(tree, 'applePayButtonOnlyInterval')).toBe(false);
    expect(byId(tree, 'applePayButtonOnlyAmount').props.value).toBe('1.00');
  });

  it('shows the result and which token a subscription got', () => {
    const tree = render(<ApplePayButtonOnlyScreen />);
    act(() =>
      button(tree).props.onPaymentResult({
        status: 'completed',
        token: SYNTHETIC_TOKEN,
        shouldRetain: false,
      })
    );
    expect(textById(tree, 'applePayButtonOnlyStatus')).toBe(
      'Success. Token Synt****1234'
    );
    press(tree, 'applePayButtonOnlyMode-recurring');
    act(() =>
      button(tree).props.onPaymentResult({
        status: 'completed',
        token: SYNTHETIC_TOKEN,
        shouldRetain: true,
        isApplePayMerchantToken: true,
      })
    );
    expect(textById(tree, 'applePayButtonOnlyStatus')).toBe(
      'Success. Token Synt****1234 · merchant token'
    );
  });

  it('does not touch the checkout sheet wallet row', () => {
    const tree = render(<ApplePayButtonOnlyScreen />);
    act(() => tree.unmount());
    expect(mockApplePay.setDropInWallet).not.toHaveBeenCalled();
    expect(mockApplePay.clearDropInWallet).not.toHaveBeenCalled();
  });
});

describe('ApplePayDropInCheckoutScreen', () => {
  const openSheet = (tree: Tree) =>
    act(async () => {
      await withProp(tree, 'applePayDropInOpen', 'onPress').props.onPress();
    });

  it('One-time Payment: USD 1.00 in the checkout sheet with the Apple Pay row', async () => {
    const tree = render(<ApplePayOneTimeScreen />);
    expect(exists(tree, 'applePayOneTimeList')).toBe(true);
    expect(textById(tree, 'applePayOneTimeAmount')).toBe('USD 1.00');
    expect(exists(tree, 'basicCheckoutApplePayRecurringCard')).toBe(false);
    await openSheet(tree);
    expect(mockApplePay.setDropInWallet).toHaveBeenCalledWith(
      expect.objectContaining({
        order: expect.objectContaining({ type: 'oneTime', amount: '1.00' }),
        configuration: expect.objectContaining({ buttonType: 'buy' }),
      })
    );
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledWith({
      walletDividerLabel: undefined,
    });
  });

  it('Recurring Payment: subscription options drive the order', async () => {
    const tree = render(<ApplePayRecurringScreen />);
    expect(exists(tree, 'applePayRecurringList')).toBe(true);
    expect(exists(tree, 'applePayOneTimeAmount')).toBe(false);
    press(tree, 'applePayRecurringIntervalPicker-year');
    toggle(tree, 'applePayRecurringTrialToggle', true);
    await openSheet(tree);
    const { order, configuration } =
      mockApplePay.setDropInWallet.mock.calls[0][0];
    expect(configuration.buttonType).toBe('subscribe');
    expect(order).toMatchObject({
      type: 'recurring',
      regularBilling: { intervalUnit: 'year' },
    });
    expect(order.trialBilling).toBeDefined();
  });

  it('shows configuration issues from the SDK as an error', async () => {
    mockApplePay.setDropInWallet.mockResolvedValue([
      { field: 'merchantIdentifier', message: 'invalid' },
    ]);
    const tree = render(<ApplePayOneTimeScreen />);
    await openSheet(tree);
    expect(textById(tree, 'applePayDropInStatus')).toBe(
      'merchantIdentifier: invalid'
    );
  });

  it('shows card and Apple Pay results', async () => {
    const tree = render(<ApplePayOneTimeScreen />);
    act(() =>
      mockSheetListeners.forEach((listener) =>
        listener({ status: 'failed', failureDetails: { message: 'Invalid' } })
      )
    );
    expect(textById(tree, 'applePayDropInStatus')).toBe('Invalid');
    await openSheet(tree);
    const { onPaymentResult } = mockApplePay.setDropInWallet.mock.calls[0][0];
    act(() => onPaymentResult({ status: 'pending' }));
    expect(textById(tree, 'applePayDropInStatus')).toBe(
      "Your payment is still being processed. Please don't pay again."
    );
  });

  it('removes the Apple Pay row from the sheet when the screen goes away', () => {
    const tree = render(<ApplePayRecurringScreen />);
    expect(mockApplePay.clearDropInWallet).not.toHaveBeenCalled();
    act(() => tree.unmount());
    expect(mockApplePay.clearDropInWallet).toHaveBeenCalledTimes(1);
  });
});

describe('ApplePayButtonThemeScreen', () => {
  const preview = (tree: Tree) =>
    withProp(tree, 'applePayDesignerPreview', 'style');

  it('starts with the iOS demo defaults', () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    expect(textById(tree, 'applePayDesignerTypePicker-value')).toBe('Buy');
    expect(textById(tree, 'applePayDesignerRadiusLabel')).toBe(
      'Corner radius: 8 pt'
    );
    expect(textById(tree, 'applePayDesignerHeightLabel')).toBe('Height: 48 pt');
    expect(textById(tree, 'applePayDesignerDividerPreview')).toBe(
      'or pay with card'
    );
    expect(preview(tree).props.configuration).toMatchObject({
      buttonType: 'buy',
      buttonStyle: 'automatic',
      cornerRadius: 8,
    });
  });

  it('applies type, style, corner radius and height to the live button', () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    press(tree, 'applePayDesignerTypePicker');
    press(tree, 'applePayDesignerTypePicker-checkout');
    expect(textById(tree, 'applePayDesignerTypePicker-value')).toBe(
      'Check Out'
    );
    press(tree, 'applePayDesignerStylePicker-whiteOutline');
    act(() =>
      withProp(
        tree,
        'applePayDesignerRadiusSlider',
        'onAccessibilityAction'
      ).props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      })
    );
    act(() =>
      withProp(
        tree,
        'applePayDesignerHeightSlider',
        'onAccessibilityAction'
      ).props.onAccessibilityAction({
        nativeEvent: { actionName: 'decrement' },
      })
    );
    expect(textById(tree, 'applePayDesignerRadiusLabel')).toBe(
      'Corner radius: 9 pt'
    );
    expect(textById(tree, 'applePayDesignerHeightLabel')).toBe('Height: 47 pt');
    expect(preview(tree).props.configuration).toMatchObject({
      buttonType: 'checkout',
      buttonStyle: 'whiteOutline',
      cornerRadius: 9,
    });
    expect(preview(tree).props.style).toEqual({ height: 47 });
  });

  it('keeps the height at the 44 pt tap-target minimum', () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    for (let index = 0; index < 10; index += 1) {
      act(() =>
        withProp(
          tree,
          'applePayDesignerHeightSlider',
          'onAccessibilityAction'
        ).props.onAccessibilityAction({
          nativeEvent: { actionName: 'decrement' },
        })
      );
    }
    expect(textById(tree, 'applePayDesignerHeightLabel')).toBe('Height: 44 pt');
  });

  it('shows the divider text in the preview and the real checkout sheet', async () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    type(tree, 'applePayDesignerDividerField', 'or pay by card');
    expect(textById(tree, 'applePayDesignerDividerPreview')).toBe(
      'or pay by card'
    );
    await act(async () => {
      await withProp(
        tree,
        'applePayDesignerOpenDropIn',
        'onPress'
      ).props.onPress();
    });
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledWith({
      walletDividerLabel: 'or pay by card',
    });
  });

  it('previews are drawn by the SDK and never pay; Set Up uses the setUp type', async () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    for (const id of [
      'applePayDesignerSheetPreview',
      'applePayDesignerSetUpPreview',
    ]) {
      const node = withProp(tree, id, 'processPayment');
      expect(node.parent!.props.pointerEvents).toBe('none');
      await expect(node.props.processPayment()).resolves.toEqual({
        status: 'statusUnknown',
      });
    }
    expect(
      byId(tree, 'applePayDesignerSetUpPreview').props.configuration.buttonType
    ).toBe('setUp');
  });

  it('removes the Apple Pay row from the sheet when the screen goes away', () => {
    const tree = render(<ApplePayButtonThemeScreen />);
    act(() => tree.unmount());
    expect(mockApplePay.clearDropInWallet).toHaveBeenCalledTimes(1);
  });
});

describe('ApplePayConfigureScreen', () => {
  const tryButton = (tree: Tree) => byId(tree, 'applePayConfigTryButton');
  const configuration = (tree: Tree) => tryButton(tree).props.configuration;

  it('starts with the defaults and says when the Merchant ID is missing', () => {
    const tree = render(<ApplePayConfigureScreen />);
    expect(byId(tree, 'applePayConfigAmount').props.value).toBe('1.00');
    expect(byId(tree, 'applePayConfigCountry').props.value).toBe('US');
    expect(byId(tree, 'applePayConfigCurrency').props.value).toBe('USD');
    expect(textById(tree, 'applePayConfigMerchantId')).toBe('Not set');
    expect(exists(tree, 'applePayConfigNoNetworkWarning')).toBe(false);
    expect(configuration(tree).supportedNetworks).toEqual(
      NETWORKS.map((network) => network.value)
    );
  });

  it('shows the Merchant ID from .env', () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = SYNTHETIC_MERCHANT_ID;
    const tree = render(<ApplePayConfigureScreen />);
    expect(textById(tree, 'applePayConfigMerchantId')).toBe(
      SYNTHETIC_MERCHANT_ID
    );
    expect(configuration(tree).merchantIdentifier).toBe(SYNTHETIC_MERCHANT_ID);
  });

  it('applies amount, country and currency', () => {
    const tree = render(<ApplePayConfigureScreen />);
    type(tree, 'applePayConfigAmount', '25.00');
    type(tree, 'applePayConfigCountry', 'GB');
    type(tree, 'applePayConfigCurrency', 'GBP');
    expect(tryButton(tree).props.order).toMatchObject({ amount: '25.00' });
    expect(configuration(tree)).toMatchObject({
      countryCode: 'GB',
      currencyCode: 'GBP',
    });
  });

  it('warns when every network is off', () => {
    const tree = render(<ApplePayConfigureScreen />);
    toggle(tree, 'applePayConfigNetwork-amex', false);
    expect(configuration(tree).supportedNetworks).not.toContain('amex');
    for (const network of NETWORKS) {
      toggle(tree, `applePayConfigNetwork-${network.value}`, false);
    }
    expect(exists(tree, 'applePayConfigNoNetworkWarning')).toBe(true);
    expect(configuration(tree).supportedNetworks).toEqual([]);
    toggle(tree, 'applePayConfigNetwork-visa', true);
    expect(exists(tree, 'applePayConfigNoNetworkWarning')).toBe(false);
    expect(configuration(tree).supportedNetworks).toEqual(['visa']);
  });

  it('restricts card types', () => {
    const tree = render(<ApplePayConfigureScreen />);
    press(tree, 'applePayConfigCardTypes-debit');
    expect(configuration(tree).merchantCapabilities).toEqual(
      expect.arrayContaining(['debit'])
    );
    press(tree, 'applePayConfigCardTypes-any');
    expect(configuration(tree).merchantCapabilities).not.toContain('debit');
  });

  it('allows a saved billing address only with the billing postal address', () => {
    const tree = render(<ApplePayConfigureScreen />);
    expect(byId(tree, 'applePayConfigPrefillBilling').props.disabled).toBe(
      true
    );
    toggle(tree, 'applePayConfigBilling-PostalAddress', true);
    toggle(tree, 'applePayConfigPrefillBilling', true);
    expect(configuration(tree).requiredBillingContactFields).toEqual([
      'postalAddress',
      'name',
    ]);
    expect(configuration(tree).billingContact).toBeDefined();
    toggle(tree, 'applePayConfigBilling-PostalAddress', false);
    expect(byId(tree, 'applePayConfigPrefillBilling').props.value).toBe(false);
    expect(byId(tree, 'applePayConfigPrefillBilling').props.disabled).toBe(
      true
    );
    expect(configuration(tree).billingContact).toBeUndefined();
  });

  it('allows a saved shipping contact only with a shipping field', () => {
    const tree = render(<ApplePayConfigureScreen />);
    expect(byId(tree, 'applePayConfigPrefillShipping').props.disabled).toBe(
      true
    );
    toggle(tree, 'applePayConfigShipping-Name', true);
    toggle(tree, 'applePayConfigShipping-Email', true);
    toggle(tree, 'applePayConfigPrefillShipping', true);
    expect(configuration(tree).requiredShippingContactFields).toEqual([
      'name',
      'emailAddress',
    ]);
    expect(configuration(tree).shippingContact).toBeDefined();
    toggle(tree, 'applePayConfigShipping-Name', false);
    expect(byId(tree, 'applePayConfigPrefillShipping').props.value).toBe(true);
    toggle(tree, 'applePayConfigShipping-Email', false);
    expect(byId(tree, 'applePayConfigPrefillShipping').props.value).toBe(false);
    expect(configuration(tree).shippingContact).toBeUndefined();
  });

  it('sets the shipping type', () => {
    const tree = render(<ApplePayConfigureScreen />);
    press(tree, 'applePayConfigShippingType');
    press(tree, 'applePayConfigShippingType-storePickup');
    expect(textById(tree, 'applePayConfigShippingType-value')).toBe(
      'Store pickup'
    );
    expect(configuration(tree).shippingType).toBe('storePickup');
  });

  it('opens the countries picker and applies the countries it hands back', () => {
    mockRoute = { key: 'configure-key' };
    const tree = render(<ApplePayConfigureScreen />);
    expect(hasText(tree, 'Any')).toBe(true);
    press(tree, 'applePayConfigSupportedCountries');
    expect(mockNavigate).toHaveBeenCalledWith('ApplePayCountries', {
      sourceKey: 'configure-key',
      selected: [],
    });

    mockRoute = {
      key: 'configure-key',
      params: { supportedCountries: ['US', 'GB'] },
    };
    act(() => tree.update(<ApplePayConfigureScreen />));
    expect(hasText(tree, 'GB, US')).toBe(true);
    expect(configuration(tree).supportedCountries).toEqual(['GB', 'US']);
    press(tree, 'applePayConfigSupportedCountries');
    expect(mockNavigate).toHaveBeenLastCalledWith('ApplePayCountries', {
      sourceKey: 'configure-key',
      selected: ['US', 'GB'],
    });
  });

  it('attaches the synthetic order ID as metadata and shows it after payment', () => {
    const tree = render(<ApplePayConfigureScreen />);
    expect(configuration(tree).metadata).toBeUndefined();
    toggle(tree, 'applePayConfigMetadata', true);
    const orderId = configuration(tree).metadata.demo_order_id;
    expect(orderId).toMatch(/^synthetic-\d+$/);
    act(() =>
      tryButton(tree).props.onPaymentResult({
        status: 'completed',
        token: SYNTHETIC_TOKEN,
        shouldRetain: false,
      })
    );
    expect(textById(tree, 'applePayConfigStatus')).toBe(
      `Success. Token Synt****1234 · order ID ${orderId}`
    );
  });

  it('sets the empty-Wallet behavior and processPaymentTimeout', () => {
    const tree = render(<ApplePayConfigureScreen />);
    press(tree, 'applePayConfigEmptyWalletPicker-hide');
    expect(configuration(tree).emptyWalletBehavior).toBe('hide');
    expect(textById(tree, 'applePayConfigTimeoutLabel')).toBe(
      'processPaymentTimeout: 120 s'
    );
    act(() =>
      withProp(
        tree,
        'applePayConfigTimeoutSlider',
        'onAccessibilityAction'
      ).props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      })
    );
    expect(textById(tree, 'applePayConfigTimeoutLabel')).toBe(
      'processPaymentTimeout: 130 s'
    );
    expect(configuration(tree).processPaymentTimeout).toBe(130);
  });

  it('simulates a declined shipping address in processPayment', async () => {
    const tree = render(<ApplePayConfigureScreen />);
    toggle(tree, 'applePayConfigUndeliverableToggle', true);
    const decision = await tryButton(tree).props.processPayment({
      paymentMethodToken: SYNTHETIC_TOKEN,
      isRecurring: false,
      isMerchantToken: false,
      vaultResult: { status: 'completed', token: SYNTHETIC_TOKEN },
    });
    expect(decision).toMatchObject({
      status: 'declined',
      errors: [{ type: 'shippingAddressUnserviceable' }],
    });
  });

  it('sends the same configuration to the button and the checkout sheet', async () => {
    const tree = render(<ApplePayConfigureScreen />);
    toggle(tree, 'applePayConfigNetwork-amex', false);
    await act(async () => {
      await withProp(
        tree,
        'applePayConfigOpenDropIn',
        'onPress'
      ).props.onPress();
    });
    const sent = mockApplePay.setDropInWallet.mock.calls[0][0];
    expect(sent.configuration).toBe(configuration(tree));
    expect(sent.order).toBe(tryButton(tree).props.order);
    expect(sent.processPayment).toBe(tryButton(tree).props.processPayment);
  });

  it('shows configuration issues from the SDK as an error', async () => {
    mockApplePay.setDropInWallet.mockResolvedValue([
      { field: 'supportedNetworks', message: 'needs at least one network' },
    ]);
    const tree = render(<ApplePayConfigureScreen />);
    await act(async () => {
      await withProp(
        tree,
        'applePayConfigOpenDropIn',
        'onPress'
      ).props.onPress();
    });
    expect(textById(tree, 'applePayConfigStatus')).toBe(
      'supportedNetworks: needs at least one network'
    );
  });

  it('removes the Apple Pay row from the sheet when the screen goes away', () => {
    const tree = render(<ApplePayConfigureScreen />);
    act(() => tree.unmount());
    expect(mockApplePay.clearDropInWallet).toHaveBeenCalledTimes(1);
  });
});

describe('ApplePayCountriesScreen', () => {
  it('lists every demo country and marks the ones already selected', () => {
    mockRoute = {
      key: 'countries-key',
      params: { sourceKey: 'configure-key', selected: ['GB'] },
    };
    const tree = render(<ApplePayCountriesScreen />);
    for (const country of COUNTRIES) {
      const row = byId(tree, `applePayConfigCountry-${country.value}`);
      expect(row.props.accessibilityLabel).toBe(country.label);
      expect(row.props.accessibilityState).toEqual({
        selected: country.value === 'GB',
      });
    }
  });

  it('hands every change back to Configure & Try', () => {
    mockRoute = {
      key: 'countries-key',
      params: { sourceKey: 'configure-key', selected: [] },
    };
    const tree = render(<ApplePayCountriesScreen />);
    press(tree, 'applePayConfigCountry-US');
    expect(mockDispatch).toHaveBeenLastCalledWith({
      type: 'SET_PARAMS',
      payload: { params: { supportedCountries: ['US'] } },
      source: 'configure-key',
    });
    press(tree, 'applePayConfigCountry-GB');
    expect(mockDispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        payload: { params: { supportedCountries: ['US', 'GB'] } },
      })
    );
    expect(
      withProp(tree, 'applePayConfigCountry-US', 'accessibilityState').props
        .accessibilityState
    ).toEqual({ selected: true });
    press(tree, 'applePayConfigCountry-US');
    expect(mockDispatch).toHaveBeenLastCalledWith(
      expect.objectContaining({
        payload: { params: { supportedCountries: ['GB'] } },
      })
    );
    expect(
      withProp(tree, 'applePayConfigCountry-US', 'accessibilityState').props
        .accessibilityState
    ).toEqual({ selected: false });
  });

  it('starts with nothing selected without route params', () => {
    mockRoute = { key: 'countries-key' };
    const tree = render(<ApplePayCountriesScreen />);
    expect(
      withProp(tree, 'applePayConfigCountry-US', 'accessibilityState').props
        .accessibilityState
    ).toEqual({ selected: false });
  });
});
