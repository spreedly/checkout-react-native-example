import { useCallback, useEffect, useState } from 'react';
import {
  AppState,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { StackNavigationProp } from '@react-navigation/stack';
import {
  ApplePay,
  ApplePaySetUpButton,
  type ApplePayAvailability,
} from '@spreedly/react-native-checkout-apple-pay';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import {
  DemoList,
  DemoRow,
  DemoSection,
  NavRow,
  TextFieldRow,
  ToggleRow,
} from '../../components/applePayDemo/DemoList';
import { useApplePayDemoTheme } from '../../components/applePayDemo/theme';
import { merchantIdConfigurationError } from '../../components/applePayDemo/useApplePayDemo';
import {
  DEFAULT_TEST_CARD_NUMBER,
  setApplePayTestCard,
  testCardNumberProblem,
  useApplePayTestCard,
} from '../../utils/applePayTestCard';

/**
 * Apple Pay entry point (iOS only), modelled on the iOS SDK example app's `ApplePayHubView`:
 * device status, the Spreedly test card, the checkout flows and the customization screens.
 * Every Apple Pay button in these screens is drawn by the Spreedly iOS SDK. All data is synthetic.
 */

function availabilityText(
  availability: ApplePayAvailability | 'checking'
): string {
  switch (availability) {
    case 'ready':
      return 'Ready';
    case 'needsSetup':
      return 'No card in Wallet';
    case 'unsupported':
      return 'Not supported';
    default:
      return 'Checking…';
  }
}

export default function ApplePayHubScreen() {
  const navigation = useNavigation<StackNavigationProp<RootStackParamList>>();
  const { styles } = useApplePayDemoTheme();
  const [availability, setAvailability] = useState<
    ApplePayAvailability | 'checking'
  >('checking');
  const testCard = useApplePayTestCard();
  // Hidden while the number is being typed, so a half-entered number doesn't show an error.
  const [isEditingTestCard, setEditingTestCard] = useState(false);
  const merchantIdError = merchantIdConfigurationError();

  const refreshAvailability = useCallback(() => {
    ApplePay.getAvailabilityForNetworks().then(setAvailability);
  }, []);

  useEffect(() => {
    refreshAvailability();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshAvailability();
    });
    return () => subscription.remove();
  }, [refreshAvailability]);

  if (Platform.OS !== 'ios') {
    return (
      <DemoList testID="applePayHubList">
        <DemoSection>
          <DemoRow>
            <Text style={styles.label} testID="apple-pay-ios-only">
              Apple Pay is available on iOS only.
            </Text>
          </DemoRow>
        </DemoSection>
      </DemoList>
    );
  }

  const problem = testCardNumberProblem(testCard.cardNumber);

  return (
    <DemoList testID="applePayHubList">
      <DemoSection header="This device">
        <DemoRow inline>
          <Text style={styles.label}>Apple Pay</Text>
          <Text style={styles.value} testID="applePayHubAvailability">
            {availabilityText(availability)}
          </Text>
        </DemoRow>
        {merchantIdError ? (
          <DemoRow>
            <Text style={styles.error} testID="applePayHubMerchantIdError">
              {merchantIdError}
            </Text>
          </DemoRow>
        ) : null}
        {availability === 'needsSetup' ? (
          <DemoRow>
            <ApplePaySetUpButton
              testID="applePayHubSetUpButton"
              style={hubStyles.setUpButton}
            />
          </DemoRow>
        ) : null}
      </DemoSection>

      <DemoSection
        header="Spreedly Test gateway"
        footer="Apple Pay can't produce test cards, so a Spreedly Test gateway declines every Apple Pay purchase unless a Spreedly test card number is sent with the token. Applies to every Apple Pay demo until the app quits. Turn it off to pay with the real card against a real gateway. Works in Xcode and TestFlight builds only."
      >
        <ToggleRow
          label="Send Spreedly test card"
          value={testCard.isEnabled}
          onValueChange={(isEnabled) => setApplePayTestCard({ isEnabled })}
          testID="applePayHubTestCardToggle"
          accessibilityHint="Sends a Spreedly test card number with the Apple Pay token in every demo"
        />
        {testCard.isEnabled ? (
          <TextFieldRow
            title="Test card number"
            value={testCard.cardNumber}
            onChangeText={(cardNumber) => setApplePayTestCard({ cardNumber })}
            testID="applePayHubTestCardNumber"
            keyboardType="number-pad"
            onFocus={() => setEditingTestCard(true)}
            onBlur={() => setEditingTestCard(false)}
          />
        ) : null}
        {testCard.isEnabled && !isEditingTestCard && problem ? (
          <DemoRow>
            <Text style={styles.error} testID="applePayHubTestCardProblem">
              ⚠︎ {problem}
            </Text>
          </DemoRow>
        ) : null}
        {testCard.isEnabled ? (
          <DemoRow>
            <Text style={styles.footnote}>
              4111 1111 1111 1111 succeeds; 4012 8888 8888 1881 is declined. Any
              number on Spreedly&apos;s test card list works.
            </Text>
            {testCard.cardNumber !== DEFAULT_TEST_CARD_NUMBER ? (
              <TouchableOpacity
                testID="applePayHubTestCardReset"
                accessibilityRole="button"
                onPress={() =>
                  setApplePayTestCard({ cardNumber: DEFAULT_TEST_CARD_NUMBER })
                }
                style={styles.mt10}
              >
                <Text style={styles.link}>
                  Reset to {DEFAULT_TEST_CARD_NUMBER}
                </Text>
              </TouchableOpacity>
            ) : null}
          </DemoRow>
        ) : null}
      </DemoSection>

      <DemoSection header="Checkout">
        <NavRow
          title="One-time Payment"
          detail="Pay USD 1.00 from the checkout sheet, with Apple Pay above the card fields."
          onPress={() => navigation.navigate('ApplePayOneTime')}
          testID="applePayHubOneTimeLink"
        />
        <NavRow
          title="Button Only"
          detail="Just the Apple Pay button on your own screen. No card form."
          onPress={() => navigation.navigate('ApplePayButtonOnly')}
          testID="applePayHubButtonOnlyLink"
        />
        <NavRow
          title="Recurring Payment"
          detail="Subscription sheet with billing interval, free trial and merchant token."
          onPress={() => navigation.navigate('ApplePayRecurring')}
          testID="applePayHubRecurringLink"
        />
      </DemoSection>

      <DemoSection
        header="Customize"
        footer="Try options here; they reset when you go back and do not change the checkouts above."
      >
        <NavRow
          title="Button & Theme"
          detail="Button type, style, corner radius, height, empty-Wallet behavior, divider text."
          onPress={() => navigation.navigate('ApplePayButtonTheme')}
          testID="applePayHubButtonLink"
        />
        <NavRow
          title="Configure & Try"
          detail="Networks, card types, contact fields, metadata, charge-first, timeout."
          onPress={() => navigation.navigate('ApplePayConfigure')}
          testID="applePayHubConfigurationLink"
        />
      </DemoSection>
      <View style={styles.bottomSpacer} />
    </DemoList>
  );
}

const hubStyles = StyleSheet.create({
  setUpButton: { height: 44 },
});
