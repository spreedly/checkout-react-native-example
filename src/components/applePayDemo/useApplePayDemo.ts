import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Config from 'react-native-config';
import {
  SpreedlyCore,
  SpreedlyEventEmitter,
  SpreedlyEventTypes,
  type PaymentResultRN,
} from '@spreedly/react-native-checkout';
import {
  ApplePay,
  type ApplePayAuthorization,
  type ApplePayConfiguration,
  type ApplePayDecision,
  type ApplePayOrder,
  type ApplePayPaymentResult,
  type ApplePaySignedAuthDetails,
} from '@spreedly/react-native-checkout-apple-pay';
import { fetchApplePaySignedAuth } from '../../network/applePaySignedAuth';
import { processSimplePurchase } from '../../network/simplePurchase';
import { refreshSpreedlySignature } from '../../utils/refreshSpreedlySignature';
import {
  charge,
  defaultApplePayDemoSettings,
  makeConfiguration,
  makeOrder,
  updateSettings,
  type ApplePayDemoMode,
  type ApplePayDemoSettings,
} from '../../utils/applePayDemoSettings';
import {
  testCardNumberForCheckout,
  useApplePayTestCard,
} from '../../utils/applePayTestCard';

/**
 * Obviously fake Merchant ID used when `example/.env` has none, so the screens (and their E2E
 * test) can still render Apple's button and the drop-in row. Apple won't open the sheet for it,
 * and `prepareForPresentation` refuses it: paying needs your own Merchant ID and entitlement.
 */
export const DEMO_MERCHANT_ID = 'merchant.com.example.rn-demo';

/** The Merchant ID from the gitignored `example/.env` (`APPLE_PAY_MERCHANT_ID`), or ''. */
export function configuredMerchantId(): string {
  return (Config.APPLE_PAY_MERCHANT_ID ?? '').trim();
}

/** Shown on the hub when the Merchant ID is missing (as the iOS demo does). */
export function merchantIdConfigurationError(): string | null {
  return configuredMerchantId()
    ? null
    : "APPLE_PAY_MERCHANT_ID is not set in example/.env, so Apple Pay won't open. Set it to your Merchant ID and enable the same ID under Signing & Capabilities > Apple Pay.";
}

/**
 * Runs on tap: the sheet opens only when the Merchant ID is set and the SDK has been set up
 * (signed auth for `SpreedlyCore.initSdk`, minted by the demo backend).
 */
export async function demoPrepareForPresentation(): Promise<boolean> {
  if (merchantIdConfigurationError()) return false;
  try {
    if (await SpreedlyCore.isSdkInitialized()) return true;
  } catch {
    // Fall through to setting the SDK up.
  }
  const refreshed = await refreshSpreedlySignature();
  return refreshed.success;
}

/**
 * Fresh signed auth for each Apple Pay payment attempt. It signs that Apple Pay request only, so
 * the card form keeps its own unused auth. Never logged.
 */
export function demoSignedAuth(): Promise<ApplePaySignedAuthDetails> {
  return fetchApplePaySignedAuth();
}

const sleep = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));

/** One screen's copy of the demo settings and the SDK objects built from them. */
export function useApplePayDemoSettings() {
  const [settings, setSettings] = useState<ApplePayDemoSettings>(
    defaultApplePayDemoSettings
  );
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const testCard = useApplePayTestCard();
  // Synthetic order ID sent as payment method metadata; fixed for this screen.
  const demoOrderId = useRef(
    `synthetic-${Math.floor(Date.now() / 1000)}`
  ).current;
  const merchantIdentifier = configuredMerchantId() || DEMO_MERCHANT_ID;
  const testCardNumber = testCardNumberForCheckout(testCard);

  const update = useCallback((change: Partial<ApplePayDemoSettings>) => {
    setSettings((current) => updateSettings(current, change));
  }, []);

  const configuration = useCallback(
    (mode: ApplePayDemoMode): ApplePayConfiguration =>
      makeConfiguration(settings, mode, {
        merchantIdentifier,
        testCardNumber,
        demoOrderId,
      }),
    [settings, merchantIdentifier, testCardNumber, demoOrderId]
  );

  const order = useCallback(
    (mode: ApplePayDemoMode): ApplePayOrder => makeOrder(settings, mode),
    [settings]
  );

  /** `processPayment` for a checkout: the demo backend charges the card before the sheet shows success. */
  const processPayment = useCallback(
    (mode: ApplePayDemoMode) =>
      (authorization: ApplePayAuthorization): Promise<ApplePayDecision> =>
        charge(settingsRef.current, mode, authorization, {
          purchase: processSimplePurchase,
          sleep,
        }),
    []
  );

  return {
    settings,
    update,
    configuration,
    order,
    processPayment,
    demoOrderId,
  };
}

export type DemoResultStatus =
  | { kind: 'none' }
  | { kind: 'pending'; text: string }
  | { kind: 'message'; text: string; isError: boolean }
  | { kind: 'token'; token: string; detail?: string };

const PENDING_TEXT =
  "Your payment is still being processed. Please don't pay again.";
const STATUS_UNKNOWN_TEXT =
  'Payment not confirmed. Check the order before paying again.';

/**
 * The screen's payment status (iOS demo `ApplePayResultStatus`): Apple Pay results from the
 * button or the drop-in row, and card results from the checkout sheet.
 */
export function useDemoResultStatus(
  successDetail?: () => string | null,
  /** `true` for subscription checkouts: say which token Apple issued. */
  describeToken?: () => boolean
) {
  const [status, setStatus] = useState<DemoResultStatus>({ kind: 'none' });
  const detailRef = useRef(successDetail);
  detailRef.current = successDetail;
  const describeTokenRef = useRef(describeToken);
  describeTokenRef.current = describeToken;

  const showSuccess = useCallback(
    (token: string | undefined, tokenKind?: string) => {
      const detail =
        [detailRef.current?.(), tokenKind].filter(Boolean).join(' · ') ||
        undefined;
      if (token) {
        setStatus({ kind: 'token', token, detail });
      } else {
        setStatus({
          kind: 'message',
          text: `Success${detail ? ` · ${detail}` : ''}`,
          isError: false,
        });
      }
    },
    []
  );

  /** For `onPaymentResult` of the Apple Pay button and of `ApplePay.setDropInWallet`. */
  const onPaymentResult = useCallback(
    (result: ApplePayPaymentResult) => {
      switch (result.status) {
        case 'pending':
          setStatus({ kind: 'pending', text: PENDING_TEXT });
          return;
        case 'completed':
          // Subscriptions: which token Apple issued (renewals need a merchant token).
          showSuccess(
            result.token,
            describeTokenRef.current?.()
              ? result.isApplePayMerchantToken
                ? 'merchant token'
                : 'device token'
              : undefined
          );
          return;
        case 'canceled':
          setStatus({ kind: 'none' });
          return;
        case 'failed':
          setStatus({
            kind: 'message',
            text: result.isStatusUnknown
              ? STATUS_UNKNOWN_TEXT
              : (result.failureDetails?.message ?? 'Payment failed'),
            isError: true,
          });
          return;
      }
    },
    [showSuccess]
  );

  // Card payments from the checkout sheet. Apple Pay results from its row arrive on
  // onPaymentResult; the sheet also reports them with isWalletPayment, so skip those here.
  useEffect(() => {
    const subscription = SpreedlyEventEmitter.addListener(
      SpreedlyEventTypes.PAYMENT_BOTTOM_SHEET_RESULT,
      (result: PaymentResultRN & { isWalletPayment?: boolean }) => {
        if (result?.isWalletPayment) return;
        switch (result?.status) {
          case 'completed':
            showSuccess(result.token);
            return;
          case 'failed':
            setStatus({
              kind: 'message',
              text: result.failureDetails?.message ?? 'Payment failed',
              isError: true,
            });
            return;
          case 'canceled':
            setStatus({ kind: 'none' });
            return;
          default:
            return;
        }
      }
    );
    return () => subscription.remove();
  }, [showSuccess]);

  return { status, onPaymentResult, setStatus };
}

/** Removes the drop-in's Apple Pay row when the screen goes away. */
export function useClearDropInWalletOnUnmount() {
  useEffect(() => () => ApplePay.clearDropInWallet(), []);
}

/** Memoized configuration and order for one mode. */
export function useCheckoutObjects(
  demo: ReturnType<typeof useApplePayDemoSettings>,
  mode: ApplePayDemoMode
) {
  const { configuration: makeConfig, order: makeOrderFor } = demo;
  const makeProcessPayment = demo.processPayment;
  const configuration = useMemo(() => makeConfig(mode), [makeConfig, mode]);
  const order = useMemo(() => makeOrderFor(mode), [makeOrderFor, mode]);
  const processPayment = useMemo(
    () => makeProcessPayment(mode),
    [makeProcessPayment, mode]
  );
  return { configuration, order, processPayment };
}
