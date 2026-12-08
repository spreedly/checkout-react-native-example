import { Text } from 'react-native';
import {
  DemoList,
  DemoRow,
  DemoSection,
} from '../../components/applePayDemo/DemoList';
import {
  DropInLauncher,
  RecurringOptionsCard,
  ResultStatusRow,
} from '../../components/applePayDemo/ApplePayDemoComponents';
import { useApplePayDemoTheme } from '../../components/applePayDemo/theme';
import {
  useApplePayDemoSettings,
  useCheckoutObjects,
  useClearDropInWalletOnUnmount,
  useDemoResultStatus,
} from '../../components/applePayDemo/useApplePayDemo';
import {
  MERCHANT_LABEL,
  displayAmount,
  oneTimeAmount,
  type ApplePayDemoMode,
} from '../../utils/applePayDemoSettings';

/**
 * Apple Pay above the card fields of Spreedly's checkout sheet (iOS demo
 * `ApplePayDropInCheckoutView`): one-time USD 1.00, or a subscription.
 */
function ApplePayDropInCheckoutScreen({ mode }: { mode: ApplePayDemoMode }) {
  const { styles } = useApplePayDemoTheme();
  const demo = useApplePayDemoSettings();
  const { configuration, order, processPayment } = useCheckoutObjects(
    demo,
    mode
  );
  const { status, onPaymentResult, setStatus } = useDemoResultStatus(
    undefined,
    () => mode === 'recurring'
  );
  useClearDropInWalletOnUnmount();

  return (
    <DemoList
      testID={
        mode === 'recurring' ? 'applePayRecurringList' : 'applePayOneTimeList'
      }
    >
      <DemoSection header="Your order">
        {mode === 'recurring' ? (
          <RecurringOptionsCard settings={demo.settings} update={demo.update} />
        ) : (
          <DemoRow inline>
            <Text style={styles.label}>{MERCHANT_LABEL}</Text>
            <Text style={styles.valueStrong} testID="applePayOneTimeAmount">
              {displayAmount(demo.settings, oneTimeAmount(demo.settings))}
            </Text>
          </DemoRow>
        )}
      </DemoSection>

      <DemoSection
        header="Checkout sheet"
        footer={
          'Pass the Apple Pay row with ApplePay.setDropInWallet, then open SpreedlyCore.paymentBottomSheet. ' +
          'Apple Pay and the "or pay with card" divider appear above the card fields; both hide when Apple Pay is unavailable. ' +
          'To try what shoppers see when Wallet has no card, use Customize → Configure & Try.'
        }
      >
        <DropInLauncher
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          dividerText={demo.settings.dividerText}
          testID="applePayDropInOpen"
          onIssues={(text) =>
            setStatus({ kind: 'message', text, isError: true })
          }
        />
        <ResultStatusRow status={status} testID="applePayDropInStatus" />
      </DemoSection>
    </DemoList>
  );
}

export function ApplePayOneTimeScreen() {
  return <ApplePayDropInCheckoutScreen mode="oneTime" />;
}

export function ApplePayRecurringScreen() {
  return <ApplePayDropInCheckoutScreen mode="recurring" />;
}
