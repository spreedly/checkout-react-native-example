import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SpreedlyCore } from '@spreedly/react-native-checkout';
import {
  ApplePay,
  ApplePayButton,
  type ApplePayAuthorization,
  type ApplePayConfiguration,
  type ApplePayDecision,
  type ApplePayOrder,
  type ApplePayPaymentResult,
} from '@spreedly/react-native-checkout-apple-pay';
import { bottomSheetOwnerMetadataOption } from '../../network/sampleBackend/sampleAppOwner';
import { refreshSpreedlySignature } from '../../utils/refreshSpreedlySignature';
import { maskedToken } from '../../utils/maskedToken';
import {
  BILLING_INTERVALS,
  intervalShortLabel,
  suggestedBillingTerms,
  type ApplePayDemoSettings,
} from '../../utils/applePayDemoSettings';
import { DemoRow, KEYBOARD_DONE_ID } from './DemoList';
import { SegmentedControl } from './DemoControls';
import { useApplePayDemoTheme } from './theme';
import {
  demoPrepareForPresentation,
  demoSignedAuth,
  type DemoResultStatus,
} from './useApplePayDemo';

type ProcessPayment = (
  authorization: ApplePayAuthorization
) => Promise<ApplePayDecision>;

/**
 * Apple's official Apple Pay button, drawn by the Spreedly iOS SDK (`ApplePayButton`), wired to
 * the demo's `prepareForPresentation`, `signedAuth` and `processPayment`.
 */
export function DemoApplePayButton({
  configuration,
  order,
  processPayment,
  onPaymentResult,
  height,
  testID,
}: {
  configuration: ApplePayConfiguration;
  order: ApplePayOrder;
  processPayment: ProcessPayment;
  onPaymentResult: (result: ApplePayPaymentResult) => void;
  height: number;
  testID?: string;
}) {
  return (
    <DemoRow>
      <ApplePayButton
        testID={testID}
        style={{ height }}
        configuration={configuration}
        order={order}
        prepareForPresentation={demoPrepareForPresentation}
        signedAuth={demoSignedAuth}
        processPayment={processPayment}
        onPaymentResult={onPaymentResult}
      />
    </DemoRow>
  );
}

/** A preview never pays: tapping is disabled, and this answer is only a safety net. */
const previewProcessPayment: ProcessPayment = async () => ({
  status: 'statusUnknown',
});

/**
 * A preview of Apple's button, still drawn by the SDK (never a look-alike), but not tappable and
 * hidden from VoiceOver, like the iOS demo's `PKPaymentButton` previews.
 */
export function PreviewApplePayButton({
  configuration,
  order,
  height,
  testID,
}: {
  configuration: ApplePayConfiguration;
  order: ApplePayOrder;
  height: number;
  testID?: string;
}) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <ApplePayButton
        testID={testID}
        style={{ height }}
        configuration={configuration}
        order={order}
        signedAuth={demoSignedAuth}
        processPayment={previewProcessPayment}
      />
    </View>
  );
}

/** The screen's payment status row (iOS demo `ApplePayResultStatus`). */
export function ResultStatusRow({
  status,
  testID,
}: {
  status: DemoResultStatus;
  testID: string;
}) {
  const { styles } = useApplePayDemoTheme();
  const [tokenVisible, setTokenVisible] = useState(false);
  let content: ReactNode = null;
  if (status.kind === 'token') {
    const shown = tokenVisible ? status.token : maskedToken(status.token);
    content = (
      <View>
        <Text
          style={[styles.footnote, styles.success]}
          testID={testID}
          selectable
        >
          {`Success. Token ${shown}${status.detail ? ` · ${status.detail}` : ''}`}
        </Text>
        <TouchableOpacity
          onPress={() => setTokenVisible((visible) => !visible)}
          accessibilityRole="button"
          accessibilityHint={
            tokenVisible
              ? 'Masks the payment method token'
              : 'Shows the full payment method token'
          }
          testID={`${testID}ToggleToken`}
          style={styles.mt8}
        >
          <Text style={styles.linkSmall}>
            {tokenVisible ? 'Hide token' : 'Show token'}
          </Text>
        </TouchableOpacity>
      </View>
    );
  } else if (status.kind === 'pending') {
    content = (
      <View style={styles.horizontal} testID={testID}>
        <ActivityIndicator size="small" style={styles.spinner} />
        <Text style={[styles.footnote, styles.flex1]}>{status.text}</Text>
      </View>
    );
  } else if (status.kind === 'message') {
    content = (
      <Text
        testID={testID}
        style={[
          styles.footnote,
          status.isError ? styles.failure : styles.success,
        ]}
      >
        {status.text}
      </Text>
    );
  }
  return <DemoRow>{content}</DemoRow>;
}

/**
 * "Open Checkout Sheet" (iOS demo `ApplePayDropInLauncher`): mints card auth for the card fields
 * (Apple Pay gets its own for every attempt), registers the Apple Pay row with these settings and
 * opens Spreedly's card checkout sheet with Apple Pay above the card fields.
 */
export function DropInLauncher({
  configuration,
  order,
  processPayment,
  onPaymentResult,
  dividerText,
  testID,
  onIssues,
}: {
  configuration: ApplePayConfiguration;
  order: ApplePayOrder;
  processPayment: ProcessPayment;
  onPaymentResult: (result: ApplePayPaymentResult) => void;
  dividerText: string;
  testID: string;
  onIssues?: (message: string) => void;
}) {
  const { styles } = useApplePayDemoTheme();
  const [busy, setBusy] = useState(false);

  const open = async () => {
    if (busy) return;
    setBusy(true);
    try {
      // Signed auth for the card fields; Apple Pay gets its own for every attempt.
      await refreshSpreedlySignature();
      const issues = await ApplePay.setDropInWallet({
        configuration,
        order,
        prepareForPresentation: demoPrepareForPresentation,
        signedAuth: demoSignedAuth,
        processPayment,
        onPaymentResult,
      });
      if (issues.length > 0) {
        onIssues?.(
          issues.map((issue) => `${issue.field}: ${issue.message}`).join('\n')
        );
      }
      SpreedlyCore.paymentBottomSheet({
        walletDividerLabel: dividerText.trim() || undefined,
        // Retain-ownership tag for the hosted sample backend.
        ...bottomSheetOwnerMetadataOption(),
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <DemoRow>
      <TouchableOpacity
        onPress={open}
        disabled={busy}
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel="Open Checkout Sheet"
        accessibilityHint="Opens the card checkout sheet with Apple Pay above the card fields"
        style={[styles.launcher, busy && styles.launcherBusy]}
      >
        <View style={styles.cardIcon}>
          <View style={styles.cardIconStripe} />
          <View style={styles.cardIconChip} />
        </View>
        <Text style={styles.launcherText}>Open Checkout Sheet</Text>
      </TouchableOpacity>
    </DemoRow>
  );
}

/** Subscription options (iOS demo `ApplePayRecurringOptionsCard`). */
export function RecurringOptionsCard({
  settings,
  update,
}: {
  settings: ApplePayDemoSettings;
  update: (change: Partial<ApplePayDemoSettings>) => void;
}) {
  const { styles, colors } = useApplePayDemoTheme();
  const amountTitle = `Amount per ${intervalShortLabel(settings.recurringInterval)}`;
  return (
    <DemoRow>
      <View
        testID="basicCheckoutApplePayRecurringCard"
        style={styles.innerCard}
      >
        <Text style={styles.headline} accessibilityRole="header">
          Subscription
        </Text>
        <View style={styles.mt10}>
          <SegmentedControl
            options={BILLING_INTERVALS}
            value={settings.recurringInterval}
            onChange={(recurringInterval) => update({ recurringInterval })}
            testID="applePayRecurringIntervalPicker"
          />
        </View>
        <View style={[styles.rowInline, styles.mt10]}>
          <Text style={styles.subLabel}>{amountTitle}</Text>
          <TextInput
            testID="applePayRecurringAmountField"
            accessibilityLabel={amountTitle}
            style={[styles.textInput, styles.textInputSmall]}
            value={settings.recurringAmount}
            onChangeText={(recurringAmount) => update({ recurringAmount })}
            placeholder={amountTitle}
            placeholderTextColor={colors.tertiaryLabel}
            keyboardType="decimal-pad"
            autoCorrect={false}
            inputAccessoryViewID={KEYBOARD_DONE_ID}
          />
        </View>
        <View style={[styles.rowInline, styles.mt6]}>
          <Text style={styles.subLabel}>Free trial first</Text>
          <Switch
            value={settings.freeTrial}
            onValueChange={(freeTrial) => update({ freeTrial })}
            testID="applePayRecurringTrialToggle"
            accessibilityLabel="Free trial first"
          />
        </View>
        {settings.freeTrial ? (
          <View style={styles.mt8}>
            <SegmentedControl
              options={BILLING_INTERVALS.map((interval) => ({
                label: `1 ${intervalShortLabel(interval.value)}`,
                value: interval.value,
              }))}
              value={settings.trialInterval}
              onChange={(trialInterval) => update({ trialInterval })}
              testID="applePayRecurringTrialPicker"
            />
          </View>
        ) : null}

        <View style={styles.innerSeparator} />

        <OptionHeader
          title="Subscription terms"
          detail="Shown on Apple's subscription sheet before the shopper pays. Optional."
        />
        <TextInput
          testID="applePayRecurringAgreementField"
          accessibilityLabel="Subscription terms"
          style={[styles.roundedInput, styles.multilineInput]}
          multiline
          placeholder="e.g. You'll be charged USD 9.99 every month until you cancel."
          placeholderTextColor={colors.tertiaryLabel}
          value={settings.billingAgreement}
          onChangeText={(billingAgreement) => update({ billingAgreement })}
        />
        <View style={[styles.horizontal, styles.mt8]}>
          <TouchableOpacity
            testID="applePayRecurringAgreementSuggest"
            accessibilityRole="button"
            accessibilityHint="Fills in terms from the amount, interval and trial above"
            onPress={() =>
              update({ billingAgreement: suggestedBillingTerms(settings) })
            }
          >
            <Text style={styles.linkSmall}>Use suggested terms</Text>
          </TouchableOpacity>
          {settings.billingAgreement.length > 0 ? (
            <TouchableOpacity
              testID="applePayRecurringAgreementClear"
              accessibilityRole="button"
              onPress={() => update({ billingAgreement: '' })}
              style={styles.ml16}
            >
              <Text style={styles.destructiveLinkSmall}>Clear</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.mt12}>
          <OptionHeader
            title="Manage subscription link"
            detail="Required. A page on your site where the shopper manages the subscription: view it, change the plan or payment method, or cancel. Apple links to it from the sheet and from Wallet."
          />
        </View>
        <TextInput
          testID="applePayRecurringManagementURLField"
          accessibilityLabel="Manage subscription link"
          style={styles.roundedInput}
          placeholder="https://example.com/account/subscription"
          placeholderTextColor={colors.tertiaryLabel}
          keyboardType="url"
          autoCapitalize="none"
          autoCorrect={false}
          value={settings.managementURL}
          onChangeText={(managementURL) => update({ managementURL })}
        />
        <Text style={[styles.caption, styles.mt10]}>
          Renewals need a merchant token. The result screen shows which token
          Apple issued; Apple&apos;s sandbox may only issue device tokens.
        </Text>
      </View>
    </DemoRow>
  );
}

function OptionHeader({ title, detail }: { title: string; detail: string }) {
  const { styles } = useApplePayDemoTheme();
  return (
    <View accessible>
      <Text style={styles.optionTitle}>{title}</Text>
      <Text style={[styles.caption, styles.mt4]}>{detail}</Text>
    </View>
  );
}
