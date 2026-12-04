import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
  useColorScheme,
} from 'react-native';
import {
  SpreedlyCore,
  SpreedlyEventEmitter,
  SpreedlyEventTypes,
  type FinalPaymentResult,
  type ThreeDSChallengeResult,
} from '@spreedly/react-native-checkout';
import {
  GooglePay,
  GooglePayButton,
  googlePayWalletButton,
  type GooglePayAddress,
  type GooglePayAttemptFailure,
  type GooglePayConfigIssue,
  type GooglePayPaymentResult,
  type GooglePayPaymentSummary,
  type GooglePayUnavailableReason,
} from '@spreedly/react-native-checkout-google-pay';
import ErrorView from '../../components/errorView/ErrorView';
import { useSpreedlyInit } from '../../hooks/useSpreedlyInit';
import {
  getManagedOrderToken,
  processPurchase,
  type PurchaseResponse,
} from '../../network/purchase';
import { retainCVV } from '../../network/retainCvv';
import {
  bottomSheetOwnerMetadataOption,
  withSampleAppOwner,
} from '../../network/sampleBackend/sampleAppOwner';
import {
  amountInCents,
  buttonRadiusError,
  emptyGooglePayForm,
  issuesByField,
  sampleGooglePayForm,
  toButtonStyle,
  toGooglePayConfig,
  type GooglePayForm,
} from '../../utils/googlePayForm';
import { refreshSpreedlySignature } from '../../utils/refreshSpreedlySignature';
import { OutlinedButton, SwitchRow } from './GooglePayControls';
import GooglePaySections, { type FormChange } from './GooglePaySections';
import { createStyles, type GooglePayStyles } from './Styles';

/** Where the optional server-side purchase for the payment method stands. */
type PurchaseState =
  | { kind: 'inProgress' }
  | { kind: 'nothingDue' }
  | { kind: 'succeeded'; transactionToken: string; state?: string }
  | { kind: 'pending'; transactionToken: string; state?: string }
  | { kind: 'failed'; message: string; transactionToken?: string };

// Another card in the same sheet sends the same credentials, so these cannot succeed.
const RESTART_HTTP_STATUSES = [401, 402, 406];

// A checkout that failed after trying to tokenize has used its auth parameters too.
const TOKENIZE_ERROR_CODES = ['TOKENIZE_FAILED', 'TOKENIZE_TIMEOUT'];

// The payment sheet closes itself on these card failures; others leave it open.
const SHEET_CLOSING_ERROR_TYPES = ['API_ERROR', 'NETWORK_ERROR'];

const EXPRESS_SHEET_BUTTON_LABEL = 'Express checkout (bottom sheet)';

const LATER_CHARGES_NOTE =
  'This sample\'s first purchase sends no stored-credential fields. In your own integration the first server charge sends stored_credential_initiator "cardholder" and a stored_credential_reason_type, and later charges (your server, with the retained token) send "merchant" and the same reason type.';

function interpretPurchase(response: PurchaseResponse): PurchaseState {
  const errors = (response.errors ?? [])
    .map((error) => error.message)
    .filter((message) => !!message);
  if (errors.length > 0) {
    return { kind: 'failed', message: errors.join(', ') };
  }
  const transaction = response.transaction;
  if (!transaction?.token) {
    return { kind: 'failed', message: 'Purchase response had no transaction' };
  }
  if (transaction.succeeded) {
    return {
      kind: 'succeeded',
      transactionToken: transaction.token,
      state: transaction.state,
    };
  }
  if (transaction.state === 'pending') {
    return {
      kind: 'pending',
      transactionToken: transaction.token,
      state: transaction.state,
    };
  }
  return {
    kind: 'failed',
    message: transaction.message ?? 'Purchase did not succeed',
    transactionToken: transaction.token,
  };
}

const addressSummary = (address: GooglePayAddress) =>
  [
    address.locality,
    address.administrativeArea,
    address.postalCode,
    address.countryCode,
  ]
    .filter(Boolean)
    .join(' ');

function resultText(result: GooglePayPaymentResult): string {
  switch (result.status) {
    case 'completed': {
      const lines = [
        'Payment method tokenized (no charge yet).',
        'Spreedly payment method token:',
        result.token,
        `googlePayType: ${result.googlePayType ?? 'not sent'}`,
        `cardType: ${result.cardType ?? '-'}, last four: ${result.lastFourDigits ?? '-'}`,
      ];
      if (result.googlePayAssuranceDetails) {
        const a = result.googlePayAssuranceDetails;
        lines.push(
          `assurance: accountVerified=${a.accountVerified}, cardHolderAuthenticated=${a.cardHolderAuthenticated}`
        );
      }
      if (result.googlePayEmail) lines.push(`email: ${result.googlePayEmail}`);
      if (result.googlePayBillingAddress) {
        lines.push(
          `billing: ${addressSummary(result.googlePayBillingAddress)}`
        );
      }
      if (result.googlePayShippingAddress) {
        lines.push(
          `ship to: ${addressSummary(result.googlePayShippingAddress)}`
        );
      }
      return lines.join('\n');
    }
    case 'failed':
      return `Failed\ncode: ${result.errorCode}\nmessage: ${result.message ?? '-'}`;
    case 'canceled':
      return 'Canceled';
  }
}

function purchaseText(purchase: PurchaseState | null): string {
  if (!purchase) return 'Purchase API token: purchase not run';
  switch (purchase.kind) {
    case 'inProgress':
      return 'Purchase API token: purchase in progress...';
    case 'nothingDue':
      return 'Purchase API token: nothing is due now, so no purchase was made';
    case 'succeeded':
      return `Purchase API token (transaction):\n${purchase.transactionToken}\nstate: ${purchase.state ?? '-'}`;
    case 'pending':
      return `Purchase API token (transaction):\n${purchase.transactionToken}\nstate: ${purchase.state ?? '-'}; the gateway needs a 3DS step-up, shown on this screen`;
    case 'failed':
      return (
        `Purchase failed: ${purchase.message}` +
        (purchase.transactionToken
          ? `\nTransaction token: ${purchase.transactionToken}`
          : '')
      );
  }
}

/** How the purchase line is drawn: a token alone, a pending or skipped purchase is not a success. */
type PurchaseCardKind = 'success' | 'error' | 'neutral';

function purchaseCardFor(purchase: PurchaseState | null): PurchaseCardKind {
  if (purchase?.kind === 'succeeded') return 'success';
  if (purchase?.kind === 'failed') return 'error';
  return 'neutral';
}

const authorizedNote = (summary: GooglePayPaymentSummary) =>
  `Approved in the sheet: ${summary.cardNetwork ?? 'card'}` +
  (summary.last4 ? ` ending ${summary.last4}` : '') +
  '. Creating the payment method...';

function attemptFailedNote(failure: GooglePayAttemptFailure): string {
  const status = failure.httpStatus ? `, HTTP ${failure.httpStatus}` : '';
  const next =
    failure.httpStatus && RESTART_HTTP_STATUSES.includes(failure.httpStatus)
      ? 'Close the sheet and start again.'
      : 'The sheet stays open: pick another card.';
  return `Attempt failed (${failure.code}${status}). ${next}`;
}

const unavailableNote = (reason: GooglePayUnavailableReason | null) =>
  `Google Pay is not available${reason ? ` (${reason})` : ''}: Google reports this device or account cannot pay with these settings, or Play services did not answer. Change a setting to check again.`;

/**
 * Google Pay config playground, matching the Android SDK sample: every control
 * maps to one field of the SDK's config, required fields start empty with the
 * SDK's own validation messages, and Google's branded button appears only once
 * the config is valid and Google says the shopper can pay.
 */
const GooglePayScreen: React.FC = () => {
  const { isLoading, initError, initSpreedly } = useSpreedlyInit();
  const isDark = useColorScheme() === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [form, setForm] = useState<GooglePayForm>(emptyGooglePayForm);
  const [issues, setIssues] = useState<GooglePayConfigIssue[]>([]);
  const [validated, setValidated] = useState(false);
  const [unavailableReason, setUnavailableReason] =
    useState<GooglePayUnavailableReason | null>(null);
  const [checkoutNote, setCheckoutNote] = useState<string | null>(null);
  const [result, setResult] = useState<GooglePayPaymentResult | null>(null);
  const [purchase, setPurchase] = useState<PurchaseState | null>(null);
  const [purchaseForm, setPurchaseForm] = useState<GooglePayForm | null>(null);
  const [retain, setRetain] = useState(false);
  const [retainMessage, setRetainMessage] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const formRef = useRef(form);
  formRef.current = form;
  const retainRef = useRef(retain);
  retainRef.current = retain;
  // The form behind the visible button. A tap on Google's button (or opening
  // the payment sheet) freezes it, so an edit during checkout cannot change
  // what is purchased against what Google showed.
  const launchedFormRef = useRef<GooglePayForm | null>(null);
  const launchedFormLockedRef = useRef(false);
  // True between a tap and the sheet opening, so a refused tap releases only its own freeze.
  const awaitingLaunchRef = useRef(false);
  // True while the freeze was taken by opening the payment sheet, so a sheet that
  // closes without a result can release it.
  const frozenBySheetRef = useRef(false);
  const sheetOpenRef = useRef(false);
  // Bumped whenever the purchase is cleared: a purchase or retain still running
  // for an earlier checkout must not write to the screen.
  const purchaseRunRef = useRef(0);
  const paymentMethodToRetainRef = useRef<string | null>(null);
  const pendingTransactionRef = useRef<string | null>(null);

  // The hosted sample backend retains only payment methods tagged with this app's owner key.
  const config = useMemo(() => {
    const base = toGooglePayConfig(form);
    return { ...base, metadata: withSampleAppOwner(base.metadata ?? {}) };
  }, [form]);
  const buttonStyle = useMemo(() => toButtonStyle(form), [form]);
  const issueMap = useMemo(() => issuesByField(issues), [issues]);

  const onChange: FormChange = useCallback((change) => {
    setForm((current) => change(current));
  }, []);

  // The SDK's own validation drives every field error and whether the button shows.
  useEffect(() => {
    let active = true;
    setValidated(false);
    GooglePay.validate(config)
      .then((found) => {
        if (!active) return;
        setIssues(found);
        setValidated(true);
      })
      .catch(() => {
        if (active) setValidated(true);
      });
    return () => {
      active = false;
    };
  }, [config]);

  const radiusError = buttonRadiusError(form);
  const buttonShown =
    !isLoading && validated && issues.length === 0 && !radiusError;

  useEffect(() => {
    if (buttonShown && !launchedFormLockedRef.current) {
      launchedFormRef.current = form;
    }
  }, [buttonShown, form]);

  const releaseLaunchedForm = useCallback(() => {
    frozenBySheetRef.current = false;
    awaitingLaunchRef.current = false;
    launchedFormLockedRef.current = false;
    launchedFormRef.current = formRef.current;
  }, []);

  /**
   * The shopper tapped the button built from [tapped]. A tap while a checkout
   * already holds the form does not replace it: that tap opens no other sheet.
   */
  const onCheckoutTapped = useCallback((tapped: GooglePayForm) => {
    if (launchedFormLockedRef.current) {
      awaitingLaunchRef.current = false;
      return;
    }
    launchedFormRef.current = tapped;
    launchedFormLockedRef.current = true;
    awaitingLaunchRef.current = true;
  }, []);

  /** The tap did not open the sheet. Release the freeze only when this tap took it. */
  const onCheckoutNotStarted = useCallback(() => {
    setCheckoutNote(
      'The sheet did not open: a checkout may still be closing, or the SDK refused the config. Try again.'
    );
    if (awaitingLaunchRef.current) releaseLaunchedForm();
  }, [releaseLaunchedForm]);

  const retainIfWanted = useCallback(async (run: number) => {
    const token = paymentMethodToRetainRef.current;
    if (!token || !retainRef.current) return;
    let message: string;
    try {
      await retainCVV(token);
      message = 'Payment method retained';
    } catch (error) {
      message = (error as Error).message || 'Retain failed';
    }
    if (run === purchaseRunRef.current) setRetainMessage(message);
  }, []);

  /** Creates the transaction; the token from the sheet moves no money by itself. */
  const startPurchase = useCallback(
    async (paymentMethodToken: string, approvedForm: GooglePayForm) => {
      const run = purchaseRunRef.current;
      const amount = amountInCents(approvedForm.totalPrice);
      if (amount === null) {
        setPurchase({
          kind: 'failed',
          message: 'The total price is not a valid amount',
        });
        return;
      }
      if (amount === 0) {
        setPurchase({ kind: 'nothingDue' });
        await retainIfWanted(run);
        return;
      }
      setPurchase({ kind: 'inProgress' });
      let state: PurchaseState;
      let managedOrderToken: string | null = null;
      try {
        const response = await processPurchase({
          paymentMethodToken,
          amount,
          currencyCode: approvedForm.currencyCode,
        });
        state = interpretPurchase(response);
        managedOrderToken = getManagedOrderToken(response);
      } catch (error) {
        state = {
          kind: 'failed',
          message: (error as Error).message || 'Purchase failed',
        };
      }
      // A newer checkout or a reset cleared this purchase while it was running.
      if (run !== purchaseRunRef.current) return;
      setPurchase(state);
      if (state.kind === 'succeeded') {
        await retainIfWanted(run);
      } else if (state.kind === 'pending') {
        if (managedOrderToken) {
          pendingTransactionRef.current = state.transactionToken;
          SpreedlyCore.showThreeDSChallenge(
            managedOrderToken,
            state.transactionToken
          );
        } else {
          setPurchase({
            kind: 'failed',
            message: 'The purchase is pending but has no 3DS order token',
            transactionToken: state.transactionToken,
          });
        }
      }
    },
    [retainIfWanted]
  );

  const clearPurchase = useCallback(() => {
    purchaseRunRef.current += 1;
    setPurchase(null);
    setRetainMessage(null);
    pendingTransactionRef.current = null;
  }, []);

  /** A payment method was created, by Google Pay or by a card in the payment sheet. */
  const handleCompleted = useCallback(
    (next: GooglePayPaymentResult & { status: 'completed' }) => {
      setCheckoutNote(null);
      // A signed set of auth parameters creates one payment method; get a fresh set.
      refreshSpreedlySignature();
      clearPurchase();
      paymentMethodToRetainRef.current = next.token;
      const approvedForm = launchedFormRef.current ?? formRef.current;
      setPurchaseForm(approvedForm);
      releaseLaunchedForm();
      startPurchase(next.token, approvedForm);
      setResult(next);
    },
    [clearPurchase, releaseLaunchedForm, startPurchase]
  );

  const handleResult = useCallback(
    (next: GooglePayPaymentResult) => {
      if (next.status === 'completed') {
        handleCompleted(next);
        return;
      }
      setCheckoutNote(null);
      if (
        next.status === 'failed' &&
        TOKENIZE_ERROR_CODES.includes(next.errorCode)
      ) {
        refreshSpreedlySignature();
      }
      releaseLaunchedForm();
      clearPurchase();
      setResult(next);
    },
    [clearPurchase, handleCompleted, releaseLaunchedForm]
  );

  /** The payment sheet closed. Release the freeze only when opening the sheet took it. */
  const onSheetClosed = useCallback(() => {
    sheetOpenRef.current = false;
    setSheetOpen(false);
    if (frozenBySheetRef.current) releaseLaunchedForm();
  }, [releaseLaunchedForm]);

  /**
   * Opens the payment sheet with Google Pay in its wallet row, built from the
   * same form as the button above. The form is frozen like a Google Pay tap.
   */
  const openSheet = useCallback(() => {
    if (sheetOpenRef.current || launchedFormLockedRef.current) return;
    onCheckoutTapped(formRef.current);
    // The sheet opens right away, so a refused tap inside it must not release this form.
    awaitingLaunchRef.current = false;
    frozenBySheetRef.current = true;
    sheetOpenRef.current = true;
    setSheetOpen(true);
    SpreedlyCore.paymentBottomSheet({
      walletButtons: [googlePayWalletButton(config, buttonStyle)],
      // Retain-ownership tag for the hosted sample backend (card form).
      ...bottomSheetOwnerMetadataOption(),
    });
  }, [buttonStyle, config, onCheckoutTapped]);

  // Results of the payment sheet this screen opened. Google Pay results from its
  // wallet row arrive on GooglePay.addResultListener; this handles the card form
  // and the sheet closing.
  useEffect(() => {
    const subscription = SpreedlyEventEmitter.addListener(
      SpreedlyEventTypes.PAYMENT_BOTTOM_SHEET_RESULT,
      (sheetResult: FinalPaymentResult) => {
        if (!sheetOpenRef.current) return;
        switch (sheetResult.status) {
          case 'completed':
            if (sheetResult.paymentMethodType !== 'google_pay') {
              const details =
                sheetResult.paymentMethodResponse?.transaction?.payment_method;
              handleCompleted({
                status: 'completed',
                token: sheetResult.token,
                paymentMethodType: sheetResult.paymentMethodType,
                state: sheetResult.state,
                cardType: details?.card_type ?? undefined,
                lastFourDigits: details?.last_four_digits ?? undefined,
              });
              onSheetClosed();
            } else {
              // The sheet hid after Google Pay. GooglePay.addResultListener owns this
              // result and releases the frozen form, whichever event arrives first.
              sheetOpenRef.current = false;
              setSheetOpen(false);
            }
            break;
          case 'canceled':
            setCheckoutNote(null);
            clearPurchase();
            setResult({ status: 'canceled' });
            onSheetClosed();
            break;
          case 'failed':
            // Validation errors and Google Pay failures keep the sheet open.
            if (
              !SHEET_CLOSING_ERROR_TYPES.includes(
                sheetResult.failureDetails.errorType
              )
            ) {
              break;
            }
            setCheckoutNote(null);
            clearPurchase();
            setResult({
              status: 'failed',
              errorCode: 'UNKNOWN',
              message: sheetResult.failureDetails.message ?? undefined,
            });
            onSheetClosed();
            break;
        }
      }
    );
    return () => subscription.remove();
  }, [clearPurchase, handleCompleted, onSheetClosed]);

  useEffect(() => {
    if (isLoading || initError) return;
    GooglePay.initialize();
    const results = GooglePay.addResultListener(handleResult);
    const checkout = GooglePay.addCheckoutListener({
      onPaymentAuthorized: (summary) =>
        setCheckoutNote(authorizedNote(summary)),
      onAttemptFailed: (failure) => setCheckoutNote(attemptFailedNote(failure)),
    });
    return () => {
      results.remove();
      checkout.remove();
    };
  }, [isLoading, initError, handleResult]);

  // Runs the 3DS step-up for a pending purchase.
  useEffect(() => {
    const subscription = SpreedlyEventEmitter.addListener(
      SpreedlyEventTypes.THREE_DS_CHALLENGE_RESULT,
      (challenge: ThreeDSChallengeResult) => {
        const transactionToken = pendingTransactionRef.current;
        if (!transactionToken) return;
        pendingTransactionRef.current = null;
        if (challenge.status === 'success') {
          setPurchase({
            kind: 'succeeded',
            transactionToken,
            state: 'authenticated with 3DS',
          });
          retainIfWanted(purchaseRunRef.current);
        } else {
          setPurchase({
            kind: 'failed',
            message:
              challenge.status === 'failed'
                ? challenge.message || 'The 3DS challenge failed'
                : 'The 3DS challenge was canceled',
            transactionToken,
          });
        }
      }
    );
    return () => subscription.remove();
  }, [retainIfWanted]);

  const fillSampleValues = () =>
    setForm((current) => sampleGooglePayForm(current.paymentType));

  const reset = () => {
    // A reset while a checkout holds the form would drop what the tap froze, and
    // the purchase would then use whatever is on screen when the result arrives.
    if (launchedFormLockedRef.current) return;
    const empty = emptyGooglePayForm();
    formRef.current = empty;
    setForm(empty);
    releaseLaunchedForm();
    paymentMethodToRetainRef.current = null;
    setPurchaseForm(null);
    setResult(null);
    setCheckoutNote(null);
    clearPurchase();
  };

  if (isLoading) {
    return <ActivityIndicator style={styles.loadingContainer} />;
  }

  if (initError) {
    return <ErrorView message={initError} onAction={initSpreedly} />;
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoidingView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={90}
    >
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        testID="google-pay-scroll-view"
      >
        {Platform.OS !== 'android' && (
          <Text style={styles.note}>
            Google Pay is available on Android only. This screen shows the
            configuration but no button on iOS.
          </Text>
        )}
        <GooglePaySections
          styles={styles}
          form={form}
          issues={issueMap}
          onChange={onChange}
        />
        <View style={styles.rowCentered}>
          <OutlinedButton
            styles={styles}
            title="Fill sample values"
            onPress={fillSampleValues}
            testID="gpay-fill-sample"
          />
          <OutlinedButton
            styles={styles}
            title="Reset"
            onPress={reset}
            testID="gpay-reset"
          />
        </View>

        {buttonShown ? (
          <View>
            <GooglePayButton
              checkoutConfig={config}
              buttonStyle={buttonStyle}
              style={styles.googlePayButton}
              onReady={() => setUnavailableReason(null)}
              onUnavailable={(reason) => setUnavailableReason(reason)}
              onTapped={() => onCheckoutTapped(formRef.current)}
              onCheckoutNotStarted={onCheckoutNotStarted}
              testID="gpay-button"
            />
            {unavailableReason ? (
              <Text style={styles.note} testID="gpay-unavailable-note">
                {unavailableNote(unavailableReason)}
              </Text>
            ) : null}
            {Platform.OS === 'android' ? (
              <OutlinedButton
                styles={styles}
                title={EXPRESS_SHEET_BUTTON_LABEL}
                onPress={openSheet}
                disabled={sheetOpen}
                style={styles.expressSheetButton}
                testID="gpay-express-sheet"
              />
            ) : null}
          </View>
        ) : (
          <Text
            style={styles.note}
            accessibilityLiveRegion="polite"
            testID="gpay-status"
          >
            {validated
              ? 'Fix the fields above to show the button.'
              : 'Checking the config...'}
          </Text>
        )}
        {checkoutNote ? (
          <Text
            style={styles.note}
            accessibilityLiveRegion="polite"
            testID="gpay-checkout-note"
          >
            {checkoutNote}
          </Text>
        ) : null}

        <SwitchRow
          styles={styles}
          label="Retain the payment method for later charges"
          description="After a successful purchase the sample asks the backend to keep the payment method, so a later charge (a subscription) can use it. Without it the payment method stays cached and is not meant for later charges. The SDK itself never retains."
          value={retain}
          onValueChange={setRetain}
          testID="gpay-retain-switch"
        />

        {result ? (
          <ResultCard
            styles={styles}
            result={result}
            purchase={purchase}
            retainMessage={retainMessage}
            form={purchaseForm ?? form}
          />
        ) : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

function ResultCard({
  styles,
  result,
  purchase,
  retainMessage,
  form,
}: {
  styles: GooglePayStyles;
  result: GooglePayPaymentResult;
  purchase: PurchaseState | null;
  retainMessage: string | null;
  form: GooglePayForm;
}) {
  return (
    <View style={styles.stack} testID="gpay-result">
      <Text style={styles.resultTitle}>Result</Text>
      {result.status === 'completed' ? (
        <>
          <View style={styles.successCard}>
            <Text
              style={styles.successText}
              selectable
              testID="gpay-result-status"
            >
              {resultText(result)}
            </Text>
          </View>
          {purchaseCardFor(purchase) === 'neutral' ? (
            <Text style={styles.note} selectable testID="gpay-purchase">
              {purchaseText(purchase)}
            </Text>
          ) : (
            <View
              style={
                purchaseCardFor(purchase) === 'error'
                  ? styles.errorCard
                  : styles.successCard
              }
              testID="gpay-purchase"
            >
              <Text
                style={
                  purchaseCardFor(purchase) === 'error'
                    ? styles.errorCardText
                    : styles.successText
                }
                selectable
              >
                {purchaseText(purchase)}
              </Text>
            </View>
          )}
          {retainMessage ? (
            <Text style={styles.note}>{retainMessage}</Text>
          ) : null}
          {form.paymentType !== 'ONE_TIME' ? (
            <Text style={styles.hint}>{LATER_CHARGES_NOTE}</Text>
          ) : null}
          <Text style={styles.hint}>
            The purchase sends totalPrice {form.totalPrice} and currencyCode{' '}
            {form.currencyCode} as they were when the sheet was approved; Google
            requires them to match what you authorize.
          </Text>
        </>
      ) : result.status === 'failed' ? (
        <View style={styles.errorCard}>
          <Text style={styles.errorCardText} testID="gpay-result-status">
            {resultText(result)}
          </Text>
        </View>
      ) : (
        <Text style={styles.note} testID="gpay-result-status">
          {resultText(result)}
        </Text>
      )}
    </View>
  );
}

export default GooglePayScreen;
