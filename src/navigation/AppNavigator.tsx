import React from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { NavigationContainer } from '@react-navigation/native';
import { Text, TouchableOpacity, StyleSheet } from 'react-native';
import { scaledFont } from '../styles/typography';
import CustomHeader from '../components/customHeader/CustomHeader';

// Import screens
import HomeScreen from '../screens/homeScreen/HomeScreen';
import BasicCheckoutScreen from '../screens/basicCheckoutScreen/BasicCheckoutScreen';
import CustomThemeCheckoutForm from '../screens/customThemeCheckoutForm/CustomThemeCheckoutForm';
import PaymentBottomSheet from '../screens/paymentBottomSheet/PaymentBottomSheet';
import PaymentBottomSheetAdditionalFields from '../screens/paymentBottomSheetAdditionalFields/PaymentBottomSheetAdditionalFields';
import AdditionalFieldsCheckoutScreen from '../screens/additionalFieldsCheckoutScreen/AdditionalFieldsCheckoutScreen';
import Recaching from '../screens/recaching/Recaching';
import ThreeDsScreen from '../screens/threeDsScreen/ThreeDsScreen';
import ThreeDsGatewayScreen from '../screens/threeDsGateway/ThreeDsGatewayScreen';
import OffsitePaymentScreen from '../screens/offsitePaymentScreen/OffsitePaymentScreen';
import EbanxPaymentScreen from '../screens/ebanxPaymentScreen/EbanxPaymentScreen';
import StripePaymentScreen from '../screens/stripePaymentScreen/StripePaymentScreen';
import BraintreePaymentScreen from '../screens/braintreePaymentScreen/BraintreePaymentScreen';
import AchBankAccountScreen from '../screens/achBankAccountScreen/AchBankAccountScreen';
import AchBankAccountCustomFormScreen from '../screens/achBankAccountCustomFormScreen/AchBankAccountCustomFormScreen';
import ClickToPayScreen from '../screens/clickToPayScreen/ClickToPayScreen';
import GooglePayScreen from '../screens/googlePayScreen/GooglePayScreen';
import ApplePayHubScreen from '../screens/applePayScreen/ApplePayHubScreen';
import {
  ApplePayOneTimeScreen,
  ApplePayRecurringScreen,
} from '../screens/applePayScreen/ApplePayDropInCheckoutScreen';
import ApplePayButtonOnlyScreen from '../screens/applePayScreen/ApplePayButtonOnlyScreen';
import ApplePayButtonThemeScreen from '../screens/applePayScreen/ApplePayButtonThemeScreen';
import ApplePayConfigureScreen from '../screens/applePayScreen/ApplePayConfigureScreen';
import ApplePayCountriesScreen from '../screens/applePayScreen/ApplePayCountriesScreen';

// Define navigation param types
export type RootStackParamList = {
  Home: undefined;
  HeadlessCheckout: undefined;
  CustomThemeCheckout: undefined;
  PaymentBottomSheet: undefined;
  PaymentBottomSheetAdditionalFields: undefined;
  AchBankAccountScreen: undefined;
  AchBankAccountCustomFormScreen: undefined;
  AdditionalFieldsCheckout: undefined;
  Recaching: undefined;
  ShoppingCart: undefined;
  ThreeDsGateway: undefined;
  OffsitePayment: undefined;
  EbanxPayment: undefined;
  StripePayment: undefined;
  BraintreePayment: undefined;
  ClickToPayPayment: undefined;
  GooglePayPayment: undefined;
  ApplePayPayment: undefined;
  ApplePayOneTime: undefined;
  ApplePayButtonOnly: undefined;
  ApplePayRecurring: undefined;
  ApplePayButtonTheme: undefined;
  ApplePayConfigure: { supportedCountries?: string[] } | undefined;
  ApplePayCountries: { sourceKey: string; selected: string[] };
};

const Stack = createStackNavigator<RootStackParamList>();

const renderHeaderTitle = (props: { children: React.ReactNode }) => (
  <Text testID="header-title" style={styles.headerTitle}>
    {props.children}
  </Text>
);

const createHeaderLeft = (navigation: any) => (_props: any) => (
  <TouchableOpacity
    onPress={() => navigation.goBack()}
    testID="back-button"
    style={styles.backButton}
    accessibilityRole="button"
    accessibilityLabel="back-button"
  >
    <Text style={styles.backButtonText}>‹</Text>
  </TouchableOpacity>
);

const renderCustomHeader = (props: any) => <CustomHeader {...props} />;

const AppNavigator: React.FC = () => {
  return (
    <NavigationContainer>
      <Stack.Navigator
        initialRouteName="Home"
        screenOptions={({ navigation, route }) => ({
          header: renderCustomHeader,
          headerTitleAlign: 'left',
          headerBackButtonDisplayMode: 'minimal',
          headerTitle: renderHeaderTitle,
          headerLeft:
            route.name !== 'Home' ? createHeaderLeft(navigation) : undefined,
        })}
      >
        <Stack.Screen
          name="Home"
          component={HomeScreen}
          options={{
            headerShown: false,
            title: 'Payment SDK Examples',
          }}
        />
        <Stack.Screen
          name="HeadlessCheckout"
          component={BasicCheckoutScreen}
          options={{
            title: 'Headless Checkout',
          }}
        />
        <Stack.Screen
          name="CustomThemeCheckout"
          component={CustomThemeCheckoutForm}
          options={{
            title: 'Custom Theme Checkout',
          }}
        />
        <Stack.Screen
          name="PaymentBottomSheet"
          component={PaymentBottomSheet}
          options={{
            title: 'Payment Bottom Sheet',
          }}
        />
        <Stack.Screen
          name="PaymentBottomSheetAdditionalFields"
          component={PaymentBottomSheetAdditionalFields}
          options={{
            title: 'Additional Payment Bottom Sheet',
          }}
        />
        <Stack.Screen
          name="AchBankAccountScreen"
          component={AchBankAccountScreen}
          options={{
            title: 'ACH Bank Account',
          }}
        />
        <Stack.Screen
          name="AchBankAccountCustomFormScreen"
          component={AchBankAccountCustomFormScreen}
          options={{
            title: 'ACH Bank Account – Custom Form',
          }}
        />
        <Stack.Screen
          name="AdditionalFieldsCheckout"
          component={AdditionalFieldsCheckoutScreen}
          options={{
            title: 'Headless Checkout Additional Fields',
          }}
        />
        <Stack.Screen
          name="Recaching"
          component={Recaching}
          options={{
            title: 'Recaching',
          }}
        />
        <Stack.Screen
          name="ShoppingCart"
          component={ThreeDsScreen}
          options={{
            title: 'Shopping Cart',
          }}
        />
        <Stack.Screen
          name="ThreeDsGateway"
          component={ThreeDsGatewayScreen}
          options={{
            title: '3DS Gateway',
          }}
        />
        <Stack.Screen
          name="OffsitePayment"
          component={OffsitePaymentScreen}
          options={{
            title: 'Offsite Payment',
          }}
        />
        <Stack.Screen
          name="EbanxPayment"
          component={EbanxPaymentScreen}
          options={{
            title: 'EBANX Payment',
          }}
        />
        <Stack.Screen
          name="StripePayment"
          component={StripePaymentScreen}
          options={{
            title: 'Stripe APM Payment',
          }}
        />
        <Stack.Screen
          name="BraintreePayment"
          component={BraintreePaymentScreen}
          options={{
            title: 'Braintree Payment',
          }}
        />
        <Stack.Screen
          name="ClickToPayPayment"
          component={ClickToPayScreen}
          options={{
            title: 'Click to Pay',
          }}
        />
        <Stack.Screen
          name="GooglePayPayment"
          component={GooglePayScreen}
          options={{
            title: 'Google Pay',
          }}
        />
        <Stack.Screen
          name="ApplePayPayment"
          component={ApplePayHubScreen}
          options={{
            title: 'Apple Pay',
          }}
        />
        <Stack.Screen
          name="ApplePayOneTime"
          component={ApplePayOneTimeScreen}
          options={{
            title: 'One-time Payment',
          }}
        />
        <Stack.Screen
          name="ApplePayButtonOnly"
          component={ApplePayButtonOnlyScreen}
          options={{
            title: 'Button Only',
          }}
        />
        <Stack.Screen
          name="ApplePayRecurring"
          component={ApplePayRecurringScreen}
          options={{
            title: 'Recurring Payment',
          }}
        />
        <Stack.Screen
          name="ApplePayButtonTheme"
          component={ApplePayButtonThemeScreen}
          options={{
            title: 'Button & Theme',
          }}
        />
        <Stack.Screen
          name="ApplePayConfigure"
          component={ApplePayConfigureScreen}
          options={{
            title: 'Configure & Try',
          }}
        />
        <Stack.Screen
          name="ApplePayCountries"
          component={ApplePayCountriesScreen}
          options={{
            title: 'Card-issuing countries',
          }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  headerTitle: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: scaledFont(17),
  },
  backButton: {
    paddingHorizontal: 12,
  },
  backButtonText: {
    color: '#fff',
    fontSize: scaledFont(24),
    fontWeight: 'bold',
    marginTop: -5, // To align the back button with the title
  },
});

export default AppNavigator;
