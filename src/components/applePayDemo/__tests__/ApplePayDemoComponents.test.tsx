// Synthetic values only: no real Merchant ID, card, token or signed auth.
import { Platform, StyleSheet } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';

// React Native's TouchableOpacity starts a native opacity animation and pressability work whenever
// `disabled` changes. That work is timing-dependent in Jest and made the busy-state test flaky on
// CI, so these tests use a plain View that keeps every prop (onPress, disabled, accessibility).
jest.mock(
  'react-native/Libraries/Components/Touchable/TouchableOpacity',
  () => {
    const ReactLib = require('react');
    const { View } = require('react-native');
    return {
      __esModule: true,
      default: ReactLib.forwardRef(
        (props: Record<string, unknown>, ref: unknown) =>
          ReactLib.createElement(View, { ...props, ref })
      ),
    };
  }
);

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
jest.mock('@spreedly/react-native-checkout', () => ({
  get SpreedlyCore() {
    return mockCore;
  },
  SpreedlyEventEmitter: {
    addListener: () => ({ remove: () => {} }),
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
  return {
    get ApplePay() {
      return mockApplePay;
    },
    ApplePayButton: (props: Record<string, unknown>) =>
      ReactLib.createElement(View, { ...props, testID: props.testID }),
  };
});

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
  bottomSheetOwnerMetadataOption: () => ({
    metadata: { sample_app_owner: 'synthetic_owner_hash' },
  }),
}));

import type {
  ApplePayConfiguration,
  ApplePayOrder,
} from '@spreedly/react-native-checkout-apple-pay';
import {
  DemoApplePayButton,
  DropInLauncher,
  PreviewApplePayButton,
  RecurringOptionsCard,
  ResultStatusRow,
} from '../ApplePayDemoComponents';
import { DemoSlider, MenuPickerRow, SegmentedControl } from '../DemoControls';
import {
  DemoList,
  DemoRow,
  DemoSection,
  KEYBOARD_DONE_ID,
  NavRow,
  ToggleRow,
} from '../DemoList';
import { demoPrepareForPresentation, demoSignedAuth } from '../useApplePayDemo';
import {
  BILLING_INTERVALS,
  defaultApplePayDemoSettings,
  suggestedBillingTerms,
  updateSettings,
  type ApplePayDemoSettings,
} from '../../../utils/applePayDemoSettings';

const SYNTHETIC_TOKEN = 'SyntheticPaymentToken1234';
const configuration: ApplePayConfiguration = {
  merchantIdentifier: 'merchant.com.example.synthetic',
  countryCode: 'US',
  currencyCode: 'USD',
};
const order: ApplePayOrder = {
  type: 'oneTime',
  label: 'Spreedly Demo',
  amount: '1.00',
};

type Tree = TestRenderer.ReactTestRenderer;

/** Trees rendered by the current test, unmounted after it so no work leaks into the next test. */
const mountedTrees: Tree[] = [];

function render(element: React.ReactElement): Tree {
  let tree: Tree | undefined;
  act(() => {
    tree = TestRenderer.create(element);
  });
  mountedTrees.push(tree!);
  return tree!;
}

afterEach(() => {
  act(() => {
    mountedTrees.splice(0).forEach((tree) => tree.unmount());
  });
});

/**
 * The outermost element with this testID below the rendered component (which may get the same
 * testID as a prop). Its props hold the handlers.
 */
const allById = (tree: Tree, testID: string) =>
  tree.root.findAll(
    (node) => node !== tree.root && node.props.testID === testID
  );
const byId = (tree: Tree, testID: string) => {
  const found = allById(tree, testID);
  if (found.length === 0) throw new Error(`No element with testID ${testID}`);
  return found[0]!;
};
const exists = (tree: Tree, testID: string) => allById(tree, testID).length > 0;

/** All text rendered under a node. */
function textOf(node: TestRenderer.ReactTestInstance): string {
  return node.children
    .map((child) => (typeof child === 'string' ? child : textOf(child)))
    .join('');
}

beforeEach(() => {
  jest.clearAllMocks();
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
});

describe('DemoApplePayButton', () => {
  it('renders the SDK button with the demo callbacks and height', () => {
    const processPayment = jest.fn();
    const onPaymentResult = jest.fn();
    const tree = render(
      <DemoApplePayButton
        testID="demoButton"
        configuration={configuration}
        order={order}
        processPayment={processPayment}
        onPaymentResult={onPaymentResult}
        height={52}
      />
    );
    const button = byId(tree, 'demoButton');
    expect(button.props.configuration).toBe(configuration);
    expect(button.props.order).toBe(order);
    expect(button.props.processPayment).toBe(processPayment);
    expect(button.props.onPaymentResult).toBe(onPaymentResult);
    expect(button.props.signedAuth).toBe(demoSignedAuth);
    expect(StyleSheet.flatten(button.props.style)).toEqual({ height: 52 });
  });

  it('runs the demo prepareForPresentation on tap (no Merchant ID: sheet stays closed)', async () => {
    const tree = render(
      <DemoApplePayButton
        testID="demoButton"
        configuration={configuration}
        order={order}
        processPayment={jest.fn()}
        onPaymentResult={jest.fn()}
        height={48}
      />
    );
    await expect(
      byId(tree, 'demoButton').props.prepareForPresentation()
    ).resolves.toBe(false);
    expect(mockCore.isSdkInitialized).not.toHaveBeenCalled();
  });

  it('opens the sheet on tap when the Merchant ID is set and the SDK is ready', async () => {
    mockConfig.APPLE_PAY_MERCHANT_ID = 'merchant.com.example.synthetic';
    mockCore.isSdkInitialized.mockResolvedValue(true);
    const tree = render(
      <DemoApplePayButton
        testID="demoButton"
        configuration={configuration}
        order={order}
        processPayment={jest.fn()}
        onPaymentResult={jest.fn()}
        height={48}
      />
    );
    await expect(
      byId(tree, 'demoButton').props.prepareForPresentation()
    ).resolves.toBe(true);
  });
});

describe('PreviewApplePayButton', () => {
  it('is drawn by the SDK but not tappable and hidden from VoiceOver', () => {
    const tree = render(
      <PreviewApplePayButton
        testID="preview"
        configuration={configuration}
        order={order}
        height={44}
      />
    );
    const button = byId(tree, 'preview');
    const wrapper = button.parent!;
    expect(wrapper.props.pointerEvents).toBe('none');
    expect(wrapper.props.accessibilityElementsHidden).toBe(true);
    expect(wrapper.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(button.props.prepareForPresentation).toBeUndefined();
  });

  it('never approves a payment (safety net answer is statusUnknown)', async () => {
    const tree = render(
      <PreviewApplePayButton
        testID="preview"
        configuration={configuration}
        order={order}
        height={44}
      />
    );
    await expect(byId(tree, 'preview').props.processPayment()).resolves.toEqual(
      { status: 'statusUnknown' }
    );
  });
});

describe('ResultStatusRow', () => {
  it('renders nothing for no status', () => {
    const tree = render(
      <ResultStatusRow status={{ kind: 'none' }} testID="status" />
    );
    expect(exists(tree, 'status')).toBe(false);
  });

  it('masks the token until Show token is tapped', () => {
    const tree = render(
      <ResultStatusRow
        status={{ kind: 'token', token: SYNTHETIC_TOKEN, detail: 'order 1' }}
        testID="status"
      />
    );
    expect(textOf(byId(tree, 'status'))).toBe(
      'Success. Token Synt****1234 · order 1'
    );
    expect(textOf(byId(tree, 'statusToggleToken'))).toBe('Show token');
    act(() => byId(tree, 'statusToggleToken').props.onPress());
    expect(textOf(byId(tree, 'status'))).toBe(
      `Success. Token ${SYNTHETIC_TOKEN} · order 1`
    );
    expect(textOf(byId(tree, 'statusToggleToken'))).toBe('Hide token');
    act(() => byId(tree, 'statusToggleToken').props.onPress());
    expect(textOf(byId(tree, 'status'))).toContain('Synt****1234');
  });

  it('shows the pending text with a spinner', () => {
    const tree = render(
      <ResultStatusRow
        status={{ kind: 'pending', text: 'Still processing' }}
        testID="status"
      />
    );
    expect(textOf(byId(tree, 'status'))).toBe('Still processing');
    expect(
      tree.root.findAll(
        (node) =>
          (node.type as { displayName?: string }).displayName ===
          'ActivityIndicator'
      ).length
    ).toBeGreaterThan(0);
  });

  it('shows messages', () => {
    const tree = render(
      <ResultStatusRow
        status={{ kind: 'message', text: 'Declined', isError: true }}
        testID="status"
      />
    );
    expect(textOf(byId(tree, 'status'))).toBe('Declined');
  });
});

describe('DropInLauncher', () => {
  const renderLauncher = (
    props: Partial<React.ComponentProps<typeof DropInLauncher>> = {}
  ) => {
    const processPayment = jest.fn();
    const onPaymentResult = jest.fn();
    const onIssues = jest.fn();
    const tree = render(
      <DropInLauncher
        configuration={configuration}
        order={order}
        processPayment={processPayment}
        onPaymentResult={onPaymentResult}
        dividerText=""
        testID="launcher"
        onIssues={onIssues}
        {...props}
      />
    );
    return { tree, processPayment, onPaymentResult, onIssues };
  };

  beforeEach(() => {
    mockRefresh.mockResolvedValue({ success: true });
    mockApplePay.setDropInWallet.mockResolvedValue([]);
  });

  it('is a labelled button', () => {
    const { tree } = renderLauncher();
    const launcher = byId(tree, 'launcher');
    expect(launcher.props.accessibilityRole).toBe('button');
    expect(launcher.props.accessibilityLabel).toBe('Open Checkout Sheet');
    expect(textOf(launcher)).toBe('Open Checkout Sheet');
  });

  it('refreshes card auth, registers the Apple Pay row and opens the sheet', async () => {
    const { tree, processPayment, onPaymentResult, onIssues } = renderLauncher({
      dividerText: '  or pay by card ',
    });
    await act(async () => {
      await byId(tree, 'launcher').props.onPress();
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockApplePay.setDropInWallet).toHaveBeenCalledWith({
      configuration,
      order,
      prepareForPresentation: demoPrepareForPresentation,
      signedAuth: demoSignedAuth,
      processPayment,
      onPaymentResult,
    });
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledWith({
      walletDividerLabel: 'or pay by card',
      metadata: { sample_app_owner: 'synthetic_owner_hash' },
    });
    expect(onIssues).not.toHaveBeenCalled();
    // The refresh happens before the row is registered, which happens before the sheet opens.
    expect(mockRefresh.mock.invocationCallOrder[0]).toBeLessThan(
      mockApplePay.setDropInWallet.mock.invocationCallOrder[0]!
    );
    expect(
      mockApplePay.setDropInWallet.mock.invocationCallOrder[0]
    ).toBeLessThan(mockCore.paymentBottomSheet.mock.invocationCallOrder[0]!);
  });

  it('uses the default divider text when the field is empty', async () => {
    const { tree } = renderLauncher({ dividerText: '   ' });
    await act(async () => {
      await byId(tree, 'launcher').props.onPress();
    });
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledWith(
      expect.objectContaining({ walletDividerLabel: undefined })
    );
  });

  it('still opens the sheet when the card auth refresh fails', async () => {
    mockRefresh.mockResolvedValue({ success: false, error: 'offline' });
    const { tree } = renderLauncher();
    await act(async () => {
      await byId(tree, 'launcher').props.onPress();
    });
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledTimes(1);
  });

  it('reports configuration issues from the SDK and still opens the sheet', async () => {
    mockApplePay.setDropInWallet.mockResolvedValue([
      { field: 'supportedNetworks', message: 'needs at least one network' },
      { field: 'currencyCode', message: 'invalid' },
    ]);
    const { tree, onIssues } = renderLauncher();
    await act(async () => {
      await byId(tree, 'launcher').props.onPress();
    });
    expect(onIssues).toHaveBeenCalledWith(
      'supportedNetworks: needs at least one network\ncurrencyCode: invalid'
    );
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledTimes(1);
  });

  it('ignores taps while it is opening the sheet', async () => {
    let finishRefresh: (value: { success: boolean }) => void = () => {};
    mockRefresh.mockReturnValue(
      new Promise((resolve) => {
        finishRefresh = resolve;
      })
    );
    const { tree } = renderLauncher();
    let first: Promise<void> | undefined;
    await act(async () => {
      first = byId(tree, 'launcher').props.onPress();
    });
    expect(byId(tree, 'launcher').props.disabled).toBe(true);
    await act(async () => {
      await byId(tree, 'launcher').props.onPress();
    });
    await act(async () => {
      finishRefresh({ success: true });
      await first;
    });
    expect(mockRefresh).toHaveBeenCalledTimes(1);
    expect(mockCore.paymentBottomSheet).toHaveBeenCalledTimes(1);
    expect(byId(tree, 'launcher').props.disabled).toBe(false);
  });

  it('rethrows a failure and becomes tappable again', async () => {
    mockApplePay.setDropInWallet.mockRejectedValue(new Error('bridge down'));
    const { tree } = renderLauncher();
    await act(async () => {
      await expect(byId(tree, 'launcher').props.onPress()).rejects.toThrow(
        'bridge down'
      );
    });
    expect(mockCore.paymentBottomSheet).not.toHaveBeenCalled();
    expect(byId(tree, 'launcher').props.disabled).toBe(false);
  });
});

describe('RecurringOptionsCard', () => {
  const renderCard = (change: Partial<ApplePayDemoSettings> = {}) => {
    const settings = updateSettings(defaultApplePayDemoSettings(), change);
    const update = jest.fn();
    const tree = render(
      <RecurringOptionsCard settings={settings} update={update} />
    );
    return { tree, update, settings };
  };

  it('shows the billing interval and amount', () => {
    const { tree } = renderCard();
    for (const interval of BILLING_INTERVALS) {
      expect(
        exists(tree, `applePayRecurringIntervalPicker-${interval.value}`)
      ).toBe(true);
    }
    expect(byId(tree, 'applePayRecurringAmountField').props.value).toBe('1.00');
    expect(
      byId(tree, 'applePayRecurringAmountField').props.accessibilityLabel
    ).toBe('Amount per month');
  });

  it('updates interval, amount, terms and management link', () => {
    const { tree, update } = renderCard();
    act(() =>
      byId(tree, 'applePayRecurringIntervalPicker-year').props.onPress()
    );
    expect(update).toHaveBeenLastCalledWith({ recurringInterval: 'year' });
    act(() =>
      byId(tree, 'applePayRecurringAmountField').props.onChangeText('9.99')
    );
    expect(update).toHaveBeenLastCalledWith({ recurringAmount: '9.99' });
    act(() =>
      byId(tree, 'applePayRecurringAgreementField').props.onChangeText('Terms')
    );
    expect(update).toHaveBeenLastCalledWith({ billingAgreement: 'Terms' });
    act(() =>
      byId(tree, 'applePayRecurringManagementURLField').props.onChangeText(
        'https://example.com/manage'
      )
    );
    expect(update).toHaveBeenLastCalledWith({
      managementURL: 'https://example.com/manage',
    });
  });

  it('shows the trial picker only with a free trial', () => {
    const off = renderCard();
    expect(exists(off.tree, 'applePayRecurringTrialPicker')).toBe(false);
    act(() =>
      byId(off.tree, 'applePayRecurringTrialToggle').props.onValueChange(true)
    );
    expect(off.update).toHaveBeenLastCalledWith({ freeTrial: true });

    const on = renderCard({ freeTrial: true });
    expect(exists(on.tree, 'applePayRecurringTrialPicker')).toBe(true);
    act(() =>
      byId(on.tree, 'applePayRecurringTrialPicker-day').props.onPress()
    );
    expect(on.update).toHaveBeenLastCalledWith({ trialInterval: 'day' });
  });

  it('suggests terms and offers Clear only when there are terms', () => {
    const empty = renderCard();
    expect(exists(empty.tree, 'applePayRecurringAgreementClear')).toBe(false);
    act(() =>
      byId(empty.tree, 'applePayRecurringAgreementSuggest').props.onPress()
    );
    expect(empty.update).toHaveBeenLastCalledWith({
      billingAgreement: suggestedBillingTerms(empty.settings),
    });

    const filled = renderCard({ billingAgreement: 'Synthetic terms' });
    act(() =>
      byId(filled.tree, 'applePayRecurringAgreementClear').props.onPress()
    );
    expect(filled.update).toHaveBeenLastCalledWith({ billingAgreement: '' });
  });
});

describe('Demo controls', () => {
  const options = [
    { label: 'One', value: 'one' },
    { label: 'Two', value: 'two' },
  ];

  it('SegmentedControl marks the selected segment and reports taps', () => {
    const onChange = jest.fn();
    const tree = render(
      <SegmentedControl
        options={options}
        value="two"
        onChange={onChange}
        testID="segments"
      />
    );
    expect(byId(tree, 'segments-one').props.accessibilityState).toEqual({
      selected: false,
    });
    expect(byId(tree, 'segments-two').props.accessibilityState).toEqual({
      selected: true,
    });
    act(() => byId(tree, 'segments-one').props.onPress());
    expect(onChange).toHaveBeenCalledWith('one');
  });

  it('MenuPickerRow shows the value, lists options and closes on pick or dismiss', () => {
    const onChange = jest.fn();
    const tree = render(
      <MenuPickerRow
        title="Type"
        options={options}
        value="one"
        onChange={onChange}
        testID="menu"
      />
    );
    expect(textOf(byId(tree, 'menu-value'))).toBe('One');
    const modal = () =>
      tree.root.find(
        (node) => node.props.animationType === 'fade' && 'visible' in node.props
      );
    expect(modal().props.visible).toBe(false);
    act(() => byId(tree, 'menu').props.onPress());
    expect(modal().props.visible).toBe(true);
    act(() => byId(tree, 'menu-two').props.onPress());
    expect(onChange).toHaveBeenCalledWith('two');
    expect(modal().props.visible).toBe(false);
    act(() => byId(tree, 'menu').props.onPress());
    act(() => byId(tree, 'menu-dismiss').props.onPress());
    expect(modal().props.visible).toBe(false);
  });

  it('DemoSlider steps with VoiceOver and stays in range', () => {
    const onChange = jest.fn();
    const renderSlider = (value: number) =>
      render(
        <DemoSlider
          value={value}
          minimum={30}
          maximum={300}
          step={10}
          onChange={onChange}
          testID="slider"
          accessibilityLabel="Timeout"
        />
      );
    const slider = byId(renderSlider(120), 'slider');
    expect(slider.props.accessibilityValue).toEqual({
      min: 30,
      max: 300,
      now: 120,
    });
    act(() =>
      slider.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      })
    );
    expect(onChange).toHaveBeenLastCalledWith(130);
    act(() =>
      slider.props.onAccessibilityAction({
        nativeEvent: { actionName: 'decrement' },
      })
    );
    expect(onChange).toHaveBeenLastCalledWith(110);

    onChange.mockClear();
    const atMax = byId(renderSlider(300), 'slider');
    act(() =>
      atMax.props.onAccessibilityAction({
        nativeEvent: { actionName: 'increment' },
      })
    );
    const atMin = byId(renderSlider(30), 'slider');
    act(() =>
      atMin.props.onAccessibilityAction({
        nativeEvent: { actionName: 'decrement' },
      })
    );
    expect(onChange).not.toHaveBeenCalled();
  });

  it('DemoSlider maps a tap on the track to a stepped value', () => {
    const onChange = jest.fn();
    const tree = render(
      <DemoSlider
        value={8}
        minimum={0}
        maximum={24}
        step={1}
        onChange={onChange}
        testID="slider"
        accessibilityLabel="Corner radius"
      />
    );
    const slider = byId(tree, 'slider');
    act(() =>
      slider.props.onLayout({ nativeEvent: { layout: { width: 300 } } })
    );
    const touch = (locationX: number) => {
      const now = Date.now();
      const record = {
        touchActive: true,
        startPageX: locationX,
        startPageY: 0,
        startTimeStamp: now,
        currentPageX: locationX,
        currentPageY: 0,
        currentTimeStamp: now,
        previousPageX: locationX,
        previousPageY: 0,
        previousTimeStamp: now,
      };
      return {
        nativeEvent: {
          locationX,
          changedTouches: [],
          identifier: 0,
          touches: [],
          pageX: locationX,
          pageY: 0,
          timestamp: now,
        },
        touchHistory: {
          numberActiveTouches: 1,
          indexOfSingleActiveTouch: 0,
          mostRecentTimeStamp: now,
          touchBank: [record],
        },
      };
    };
    act(() => slider.props.onResponderGrant(touch(10_000)));
    expect(onChange).toHaveBeenLastCalledWith(24);
    act(() => slider.props.onResponderGrant(touch(0)));
    expect(onChange).toHaveBeenLastCalledWith(0);
  });
});

describe('Demo list rows', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS });
  });

  it('DemoList adds the keyboard Done bar on iOS only', () => {
    const ios = render(
      <DemoList testID="list">
        <DemoRow>{null}</DemoRow>
      </DemoList>
    );
    expect(exists(ios, KEYBOARD_DONE_ID)).toBe(true);
    Object.defineProperty(Platform, 'OS', { value: 'android' });
    const android = render(
      <DemoList testID="list">
        <DemoRow>{null}</DemoRow>
      </DemoList>
    );
    expect(exists(android, KEYBOARD_DONE_ID)).toBe(false);
  });

  it('DemoSection shows its header and footer', () => {
    const tree = render(
      <DemoSection header="Header" footer="Footer" testID="section">
        <DemoRow>{null}</DemoRow>
        <DemoRow>{null}</DemoRow>
      </DemoSection>
    );
    expect(textOf(byId(tree, 'section'))).toBe('HeaderFooter');
  });

  it('ToggleRow passes its value, disabled state and label', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <ToggleRow
        label="Attach demo order ID"
        value
        disabled
        onValueChange={onValueChange}
        testID="toggle"
      />
    );
    const toggle = byId(tree, 'toggle');
    expect(toggle.props.value).toBe(true);
    expect(toggle.props.disabled).toBe(true);
    expect(toggle.props.accessibilityLabel).toBe('Attach demo order ID');
    act(() => toggle.props.onValueChange(false));
    expect(onValueChange).toHaveBeenCalledWith(false);
  });

  it('NavRow reads title and detail to VoiceOver and shows a value', () => {
    const onPress = jest.fn();
    const tree = render(
      <NavRow
        title="Countries"
        detail="Card-issuing countries"
        value="GB, US"
        onPress={onPress}
        testID="nav"
      />
    );
    const row = byId(tree, 'nav');
    expect(row.props.accessibilityLabel).toBe(
      'Countries. Card-issuing countries'
    );
    expect(textOf(row)).toContain('GB, US');
    act(() => row.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
