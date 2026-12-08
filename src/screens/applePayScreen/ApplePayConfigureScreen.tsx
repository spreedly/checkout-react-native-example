import { useEffect } from 'react';
import { Text, View } from 'react-native';
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import {
  DemoList,
  DemoRow,
  DemoSection,
  DetailText,
  NavRow,
  TextFieldRow,
  ToggleRow,
  ValueRow,
} from '../../components/applePayDemo/DemoList';
import {
  DemoSlider,
  MenuPickerRow,
  SegmentedRow,
} from '../../components/applePayDemo/DemoControls';
import {
  DemoApplePayButton,
  DropInLauncher,
  ResultStatusRow,
} from '../../components/applePayDemo/ApplePayDemoComponents';
import { useApplePayDemoTheme } from '../../components/applePayDemo/theme';
import {
  configuredMerchantId,
  useApplePayDemoSettings,
  useCheckoutObjects,
  useClearDropInWalletOnUnmount,
  useDemoResultStatus,
} from '../../components/applePayDemo/useApplePayDemo';
import {
  CARD_TYPES,
  CONTACT_FIELDS,
  EMPTY_WALLET_BEHAVIORS,
  NETWORKS,
  SHIPPING_TYPES,
  SLOW_SERVER_DELAY_SECONDS,
  canPrefillBilling,
  canPrefillShipping,
} from '../../utils/applePayDemoSettings';

function toggled<T>(list: T[], value: T, isOn: boolean): T[] {
  return isOn
    ? list.includes(value)
      ? list
      : [...list, value]
    : list.filter((item) => item !== value);
}

/**
 * Every configuration option, then a live button and checkout sheet with them (iOS demo
 * `ApplePayConfigurationView`).
 */
export default function ApplePayConfigureScreen() {
  const { styles } = useApplePayDemoTheme();
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, 'ApplePayConfigure'>>();
  const demo = useApplePayDemoSettings();
  const { settings, update, demoOrderId } = demo;
  const { configuration, order, processPayment } = useCheckoutObjects(
    demo,
    'oneTime'
  );
  const { status, onPaymentResult, setStatus } = useDemoResultStatus(() =>
    settings.includeMetadata ? `order ID ${demoOrderId}` : null
  );
  useClearDropInWalletOnUnmount();

  // Countries picked on the "Card-issuing countries" screen.
  const pickedCountries = route.params?.supportedCountries;
  useEffect(() => {
    if (pickedCountries) update({ supportedCountries: pickedCountries });
  }, [pickedCountries, update]);

  const merchantId = configuredMerchantId();
  const countriesSummary =
    settings.supportedCountries.length === 0
      ? 'Any'
      : [...settings.supportedCountries].sort().join(', ');

  return (
    <DemoList testID="applePayConfigList">
      <DemoSection
        header="Order"
        footer="Amount for this one-time payment, in the currency below. Your server should charge the same amount."
      >
        <TextFieldRow
          title={`Amount (${settings.currencyCode.toUpperCase()})`}
          value={settings.oneTimeAmountText}
          onChangeText={(oneTimeAmountText) => update({ oneTimeAmountText })}
          testID="applePayConfigAmount"
          keyboardType="decimal-pad"
        />
      </DemoSection>

      <DemoSection
        header="Merchant"
        footer="Merchant ID comes from APPLE_PAY_MERCHANT_ID in example/.env and must match the app's Apple Pay entitlement."
      >
        <ValueRow
          label="Merchant ID"
          value={merchantId || 'Not set'}
          testID="applePayConfigMerchantId"
        />
        <TextFieldRow
          title="Country (ISO 3166)"
          value={settings.countryCode}
          onChangeText={(countryCode) => update({ countryCode })}
          testID="applePayConfigCountry"
        />
        <TextFieldRow
          title="Currency (ISO 4217)"
          value={settings.currencyCode}
          onChangeText={(currencyCode) => update({ currencyCode })}
          testID="applePayConfigCurrency"
        />
      </DemoSection>

      <DemoSection
        header="Card networks"
        footer="Only the selected networks can pay. Default: every network Spreedly accepts; turn off the ones your gateway doesn't support. At least one is required."
      >
        {settings.networks.length === 0 ? (
          <DemoRow>
            <Text style={styles.error} testID="applePayConfigNoNetworkWarning">
              No network selected. Apple Pay won&apos;t open: the checkout fails
              with &quot;needs at least one supported network&quot;.
            </Text>
          </DemoRow>
        ) : null}
        {NETWORKS.map((network) => (
          <ToggleRow
            key={network.value}
            label={network.label}
            value={settings.networks.includes(network.value)}
            onValueChange={(isOn) =>
              update({
                networks: toggled(settings.networks, network.value, isOn),
              })
            }
            testID={`applePayConfigNetwork-${network.value}`}
          />
        ))}
      </DemoSection>

      <DemoSection
        header="Card types"
        footer="Other card types are greyed out in the Apple Pay sheet. The SDK always keeps 'threeDSecure' (Apple Pay's payment format, not a 3-D Secure challenge)."
      >
        <SegmentedRow
          options={CARD_TYPES}
          value={settings.cardTypes}
          onChange={(cardTypes) => update({ cardTypes })}
          testID="applePayConfigCardTypes"
        />
      </DemoSection>

      <DemoSection
        header="Billing contact"
        footer="For billing, Apple only collects the postal address and the name with it. Ask for phone or email under Shipping contact fields."
      >
        <ToggleRow
          label="Postal address (includes name)"
          value={settings.billingPostalAddress}
          onValueChange={(billingPostalAddress) =>
            update({ billingPostalAddress })
          }
          testID="applePayConfigBilling-PostalAddress"
        />
        <ToggleRow
          label="Prefill a saved billing address"
          value={settings.prefillBillingContact}
          onValueChange={(prefillBillingContact) =>
            update({ prefillBillingContact })
          }
          disabled={!canPrefillBilling(settings)}
          testID="applePayConfigPrefillBilling"
        />
        <DetailText text="Passes a synthetic saved address as billingContact; the sheet shows it as the default. Turn on Postal address above to use it: Apple only shows a saved billing address when the sheet asks for one." />
      </DemoSection>

      <DemoSection header="Shipping contact fields">
        {CONTACT_FIELDS.map((field) => (
          <ToggleRow
            key={field.value}
            label={field.label}
            value={settings.shippingContactFields.includes(field.value)}
            onValueChange={(isOn) =>
              update({
                shippingContactFields: toggled(
                  settings.shippingContactFields,
                  field.value,
                  isOn
                ),
              })
            }
            testID={`applePayConfigShipping-${field.label}`}
          />
        ))}
        <ToggleRow
          label="Prefill a saved shipping contact"
          value={settings.prefillShippingContact}
          onValueChange={(prefillShippingContact) =>
            update({ prefillShippingContact })
          }
          disabled={!canPrefillShipping(settings)}
          testID="applePayConfigPrefillShipping"
        />
        <DetailText text="Passes a synthetic saved contact as shippingContact. Turn on at least one shipping field above to use it: Apple only shows the saved details the sheet asks for." />
        <MenuPickerRow
          title="Shipping type"
          options={SHIPPING_TYPES}
          value={settings.shippingType}
          onChange={(shippingType) => update({ shippingType })}
          testID="applePayConfigShippingType"
        />
        <DetailText
          text={
            'Changes only how the sheet labels the address, e.g. "Delivery Address". Turn on Postal address to see it.'
          }
        />
      </DemoSection>

      <DemoSection
        header="Card-issuing countries"
        footer="Only cards issued in the selected countries can pay. None selected means any country (no restriction)."
      >
        <NavRow
          title="Countries"
          value={countriesSummary}
          onPress={() =>
            navigation.navigate('ApplePayCountries', {
              sourceKey: route.key,
              selected: settings.supportedCountries,
            })
          }
          testID="applePayConfigSupportedCountries"
        />
      </DemoSection>

      <DemoSection
        header="Payment method metadata"
        footer="Stored on the Spreedly payment method, not shown on the sheet. The ID appears in the status below after payment."
      >
        <ToggleRow
          label="Attach demo order ID"
          value={settings.includeMetadata}
          onValueChange={(includeMetadata) => update({ includeMetadata })}
          testID="applePayConfigMetadata"
          accessibilityHint="Stores a synthetic order ID on the Spreedly payment method"
        />
      </DemoSection>

      <DemoSection
        header="When Wallet has no card"
        footer="Pay button: Apple's sheet helps the shopper add a card. Hide: no Apple Pay button until a card is added."
      >
        <SegmentedRow
          options={EMPTY_WALLET_BEHAVIORS}
          value={settings.emptyWalletBehavior}
          onChange={(emptyWalletBehavior) => update({ emptyWalletBehavior })}
          testID="applePayConfigEmptyWalletPicker"
        />
      </DemoSection>

      <DemoSection
        header="Server timing"
        footer="After Face ID, Apple's sheet waits while the demo backend charges the card, and shows success only if the charge works. Apple closes the sheet after about 30 s; the SDK keeps waiting for the backend's answer."
      >
        <ToggleRow
          label={`Simulate slow server (${SLOW_SERVER_DELAY_SECONDS} s)`}
          value={settings.simulateSlowServer}
          onValueChange={(simulateSlowServer) => update({ simulateSlowServer })}
          testID="applePayConfigSlowServerToggle"
        />
        <DetailText
          text={
            "Makes the demo charge take 40 s, longer than Apple's ~30 s. You'll see the sheet close, then \"Your payment is still being processed. Please don't pay again.\", then the real result."
          }
        />
        <ToggleRow
          label="Decline: address not deliverable"
          value={settings.simulateUndeliverableAddress}
          onValueChange={(simulateUndeliverableAddress) =>
            update({ simulateUndeliverableAddress })
          }
          testID="applePayConfigUndeliverableToggle"
        />
        <DetailText text="The demo backend answers { status: 'declined', message, errors } with a shipping-address error instead of charging. Turn on the shipping Postal address: the sheet marks the address. Every attempt is declined while this is on; turn it off to pay." />
        <DemoRow>
          <Text style={styles.label} testID="applePayConfigTimeoutLabel">
            processPaymentTimeout: {settings.processPaymentTimeout} s
          </Text>
          <DemoSlider
            value={settings.processPaymentTimeout}
            minimum={30}
            maximum={300}
            step={10}
            onChange={(processPaymentTimeout) =>
              update({ processPaymentTimeout })
            }
            testID="applePayConfigTimeoutSlider"
            accessibilityLabel="processPaymentTimeout"
          />
          <View style={styles.mt8}>
            <Text style={styles.caption}>
              {
                'How long the SDK waits for your server\'s answer (at least 30 s). No answer by then gives "status unknown": the charge may still go through, so check the order on your server before the shopper pays again.\n\nTry it:\n• Slow server off: normal success or failure on Apple\'s sheet.\n• Slow server on, timeout above 40 s (e.g. 120): the sheet closes, then "Your payment is still being processed. Please don\'t pay again.", then success.\n• Slow server on, timeout below 40 s (e.g. 30): "status unknown" failure, while the charge may still go through.'
              }
            </Text>
          </View>
        </DemoRow>
      </DemoSection>

      <DemoSection
        header="Try this configuration"
        footer="The amount and settings above: networks, card types, contact fields, metadata and server timing. The same configuration goes to the ApplePayButton on your screen and to ApplePay.setDropInWallet for the checkout sheet."
      >
        <DemoApplePayButton
          testID="applePayConfigTryButton"
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          height={settings.buttonHeight}
        />
        <DropInLauncher
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          dividerText={settings.dividerText}
          testID="applePayConfigOpenDropIn"
          onIssues={(text) =>
            setStatus({ kind: 'message', text, isError: true })
          }
        />
        <ResultStatusRow status={status} testID="applePayConfigStatus" />
      </DemoSection>
    </DemoList>
  );
}
