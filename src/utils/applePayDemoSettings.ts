import type {
  ApplePayAuthorization,
  ApplePayButtonStyle,
  ApplePayButtonType,
  ApplePayConfiguration,
  ApplePayContact,
  ApplePayContactField,
  ApplePayDecision,
  ApplePayEmptyWalletBehavior,
  ApplePayMerchantCapability,
  ApplePayNetwork,
  ApplePayOrder,
  ApplePayRecurringItem,
  ApplePayShippingType,
} from '@spreedly/react-native-checkout-apple-pay';

/**
 * Every Apple Pay option the demo screens can change, ported from the iOS SDK example app
 * (`ApplePayDemoSettings`). Each screen keeps its own copy, so its changes reset when you go back.
 * All data is SYNTHETIC: the store, contact and order values are made up.
 */

/** Which Apple Pay checkout a demo screen runs. */
export type ApplePayDemoMode = 'oneTime' | 'recurring';
export type ApplePayCardTypeRestriction = 'any' | 'debit' | 'credit';
export type ApplePayBillingInterval = 'day' | 'week' | 'month' | 'year';

export interface DemoOption<T> {
  label: string;
  value: T;
}

export interface ApplePayDemoSettings {
  // Button & theme
  buttonType: ApplePayButtonType;
  buttonStyle: ApplePayButtonStyle;
  cornerRadius: number;
  buttonHeight: number;
  emptyWalletBehavior: ApplePayEmptyWalletBehavior;
  dividerText: string;
  // Configuration
  countryCode: string;
  currencyCode: string;
  networks: ApplePayNetwork[];
  cardTypes: ApplePayCardTypeRestriction;
  /** Billing postal address (Apple adds the name with it). */
  billingPostalAddress: boolean;
  shippingContactFields: ApplePayContactField[];
  includeMetadata: boolean;
  /** Card-issuing countries (ISO codes). Empty accepts any country. */
  supportedCountries: string[];
  prefillBillingContact: boolean;
  prefillShippingContact: boolean;
  shippingType: ApplePayShippingType;
  simulateSlowServer: boolean;
  simulateUndeliverableAddress: boolean;
  /** Seconds. */
  processPaymentTimeout: number;
  // One-time
  oneTimeAmountText: string;
  // Recurring
  recurringInterval: ApplePayBillingInterval;
  recurringAmount: string;
  freeTrial: boolean;
  trialInterval: ApplePayBillingInterval;
  billingAgreement: string;
  managementURL: string;
}

/** Name on the sheet's total line ("PAY SPREEDLY DEMO"). */
export const MERCHANT_LABEL = 'Spreedly Demo';
/** The one-time demo charges this amount when no other amount is typed. */
export const ONE_TIME_AMOUNT = '1.00';
export const DEFAULT_MANAGEMENT_URL =
  'https://example.com/account/subscription';
/** Delay added to the demo purchase so Apple's ~30 s sheet timeout and the pending flow can be seen. */
export const SLOW_SERVER_DELAY_SECONDS = 40;
/** iOS SDK `ApplePayConfiguration.defaultProcessPaymentTimeout`. */
export const DEFAULT_PROCESS_PAYMENT_TIMEOUT = 120;

export const BUTTON_TYPES: DemoOption<ApplePayButtonType>[] = [
  { label: 'Plain', value: 'plain' },
  { label: 'Buy', value: 'buy' },
  { label: 'Check Out', value: 'checkout' },
  { label: 'Book', value: 'book' },
  { label: 'Subscribe', value: 'subscribe' },
  { label: 'Donate', value: 'donate' },
  { label: 'Order', value: 'order' },
  { label: 'Reload', value: 'reload' },
  { label: 'Add Money', value: 'addMoney' },
  { label: 'Top Up', value: 'topUp' },
  { label: 'Rent', value: 'rent' },
  { label: 'Support', value: 'support' },
  { label: 'Contribute', value: 'contribute' },
  { label: 'Tip', value: 'tip' },
  { label: 'Continue', value: 'continue' },
  { label: 'In Store', value: 'inStore' },
];

export const BUTTON_STYLES: DemoOption<ApplePayButtonStyle>[] = [
  { label: 'Automatic', value: 'automatic' },
  { label: 'Black', value: 'black' },
  { label: 'White', value: 'white' },
  { label: 'Outline', value: 'whiteOutline' },
];

/** Every network the SDK offers by default. Turn off networks your gateway does not accept. */
export const NETWORKS: DemoOption<ApplePayNetwork>[] = [
  { label: 'Visa', value: 'visa' },
  { label: 'Mastercard', value: 'masterCard' },
  { label: 'American Express', value: 'amex' },
  { label: 'Discover', value: 'discover' },
  { label: 'JCB (Japan)', value: 'JCB' },
  { label: 'Maestro', value: 'maestro' },
  { label: 'Cartes Bancaires (France)', value: 'cartesBancaires' },
  { label: 'Interac (Canada)', value: 'interac' },
  { label: 'mada (Saudi Arabia)', value: 'mada' },
  { label: 'Elo (Brazil)', value: 'elo' },
  { label: 'Bancontact (Belgium)', value: 'bancontact' },
  { label: 'Dankort (Denmark)', value: 'dankort' },
];

/** Card-issuing countries offered in the demo (ISO 3166-1 alpha-2). */
export const COUNTRIES: DemoOption<string>[] = [
  { label: 'United States', value: 'US' },
  { label: 'Canada', value: 'CA' },
  { label: 'United Kingdom', value: 'GB' },
  { label: 'Australia', value: 'AU' },
  { label: 'Germany', value: 'DE' },
  { label: 'France', value: 'FR' },
  { label: 'India', value: 'IN' },
  { label: 'Japan', value: 'JP' },
];

export const CONTACT_FIELDS: DemoOption<ApplePayContactField>[] = [
  { label: 'Name', value: 'name' },
  { label: 'Postal address', value: 'postalAddress' },
  { label: 'Email', value: 'emailAddress' },
  { label: 'Phone', value: 'phoneNumber' },
];

export const CARD_TYPES: DemoOption<ApplePayCardTypeRestriction>[] = [
  { label: 'Any', value: 'any' },
  { label: 'Debit only', value: 'debit' },
  { label: 'Credit only', value: 'credit' },
];

export const BILLING_INTERVALS: DemoOption<ApplePayBillingInterval>[] = [
  { label: 'Daily', value: 'day' },
  { label: 'Weekly', value: 'week' },
  { label: 'Monthly', value: 'month' },
  { label: 'Yearly', value: 'year' },
];

export const SHIPPING_TYPES: DemoOption<ApplePayShippingType>[] = [
  { label: 'Shipping', value: 'shipping' },
  { label: 'Delivery', value: 'delivery' },
  { label: 'Store pickup', value: 'storePickup' },
  { label: 'Service pickup', value: 'servicePickup' },
];

export const EMPTY_WALLET_BEHAVIORS: DemoOption<ApplePayEmptyWalletBehavior>[] =
  [
    { label: 'Pay button', value: 'showPayButton' },
    { label: 'Hide', value: 'hide' },
  ];

export function defaultApplePayDemoSettings(): ApplePayDemoSettings {
  return {
    buttonType: 'buy',
    buttonStyle: 'automatic',
    cornerRadius: 8,
    buttonHeight: 48,
    emptyWalletBehavior: 'showPayButton',
    dividerText: '',
    countryCode: 'US',
    currencyCode: 'USD',
    networks: NETWORKS.map((network) => network.value),
    cardTypes: 'any',
    billingPostalAddress: false,
    shippingContactFields: [],
    includeMetadata: false,
    supportedCountries: [],
    prefillBillingContact: false,
    prefillShippingContact: false,
    shippingType: 'shipping',
    simulateSlowServer: false,
    simulateUndeliverableAddress: false,
    processPaymentTimeout: DEFAULT_PROCESS_PAYMENT_TIMEOUT,
    oneTimeAmountText: ONE_TIME_AMOUNT,
    recurringInterval: 'month',
    recurringAmount: '1.00',
    freeTrial: false,
    trialInterval: 'week',
    billingAgreement: '',
    managementURL: DEFAULT_MANAGEMENT_URL,
  };
}

/** Apple ignores a saved billing contact unless the sheet asks for the billing postal address. */
export function canPrefillBilling(settings: ApplePayDemoSettings): boolean {
  return settings.billingPostalAddress;
}

/** A saved shipping contact needs at least one shipping field. */
export function canPrefillShipping(settings: ApplePayDemoSettings): boolean {
  return settings.shippingContactFields.length > 0;
}

/**
 * Applies a change and, like the iOS demo, switches a prefill off together with the field it
 * needs (Apple ignores a saved contact the sheet doesn't ask for, and the SDK rejects that setup).
 */
export function updateSettings(
  settings: ApplePayDemoSettings,
  change: Partial<ApplePayDemoSettings>
): ApplePayDemoSettings {
  const next = { ...settings, ...change };
  if (!canPrefillBilling(next)) next.prefillBillingContact = false;
  if (!canPrefillShipping(next)) next.prefillShippingContact = false;
  return next;
}

/** Shopper-friendly short name of an interval ("month"). */
export function intervalShortLabel(interval: ApplePayBillingInterval): string {
  return interval;
}

/** `true` for a plain decimal string such as `12.50`. */
function isDecimal(text: string): boolean {
  return /^\d+(\.\d+)?$/.test(text);
}

/** A decimal string for the SDK; anything that isn't a number becomes `0` (as in the iOS demo). */
export function decimalString(text: string): string {
  const trimmed = text.trim();
  return isDecimal(trimmed) ? trimmed : '0';
}

function isPositive(decimal: string): boolean {
  return /[1-9]/.test(decimal);
}

/** Typed one-time amount; falls back to 1.00 when empty or not positive. */
export function oneTimeAmount(settings: ApplePayDemoSettings): string {
  const value = decimalString(settings.oneTimeAmountText);
  return isPositive(value) ? value : ONE_TIME_AMOUNT;
}

/** Amount the backend charges in `processPayment`: today's charge (0 during a free trial). */
export function chargeAmount(
  settings: ApplePayDemoSettings,
  mode: ApplePayDemoMode
): string {
  if (mode === 'oneTime') return oneTimeAmount(settings);
  return settings.freeTrial ? '0' : decimalString(settings.recurringAmount);
}

/** Currencies without minor units (ISO 4217 exponent 0). */
const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF',
  'CLP',
  'DJF',
  'GNF',
  'ISK',
  'JPY',
  'KMF',
  'KRW',
  'PYG',
  'RWF',
  'UGX',
  'VND',
  'VUV',
  'XAF',
  'XOF',
  'XPF',
]);
/** Currencies with 3 minor digits. */
const THREE_DECIMAL_CURRENCIES = new Set([
  'BHD',
  'IQD',
  'JOD',
  'KWD',
  'LYD',
  'OMR',
  'TND',
]);

/** Amount in the currency's minor units (cents for USD, yen for JPY), without float rounding. */
export function minorUnits(amount: string, currencyCode: string): number {
  const code = currencyCode.trim().toUpperCase();
  const digits = ZERO_DECIMAL_CURRENCIES.has(code)
    ? 0
    : THREE_DECIMAL_CURRENCIES.has(code)
      ? 3
      : 2;
  const [whole = '0', fraction = ''] = decimalString(amount).split('.');
  const minor = fraction.padEnd(digits, '0').slice(0, digits);
  return Number(whole) * 10 ** digits + (digits > 0 ? Number(minor) : 0);
}

/** "USD 12.50": always two decimals for the demo display. */
export function displayAmount(
  settings: ApplePayDemoSettings,
  amount: string
): string {
  const [whole = '0', fraction = ''] = decimalString(amount).split('.');
  const shown = `${Number(whole)}.${fraction.padEnd(2, '0')}`;
  return `${settings.currencyCode.toUpperCase()} ${shown}`;
}

/**
 * Example subscription terms built from the current amount, interval and trial, for the sheet's
 * billing agreement.
 */
export function suggestedBillingTerms(settings: ApplePayDemoSettings): string {
  const terms = `${settings.currencyCode.toUpperCase()} ${settings.recurringAmount} every ${intervalShortLabel(settings.recurringInterval)}`;
  const start = settings.freeTrial
    ? `Free for 1 ${intervalShortLabel(settings.trialInterval)}, then you'll be charged ${terms}`
    : `You'll be charged ${terms}`;
  return `${start} until you cancel. Cancel anytime from the manage subscription link.`;
}

/** Synthetic saved contact for the prefill demo. Not a real person or address. */
export const SYNTHETIC_SAVED_CONTACT: ApplePayContact = {
  name: { givenName: 'Test', familyName: 'Shopper' },
  postalAddress: {
    street: '1 Example Street',
    city: 'Springfield',
    state: 'IL',
    postalCode: '62701',
    isoCountryCode: 'US',
    country: 'United States',
  },
  emailAddress: 'test.shopper@example.com',
  // 555-01xx numbers are reserved for fiction.
  phoneNumber: '+1 555 010 0123',
};

function merchantCapabilities(
  cardTypes: ApplePayCardTypeRestriction
): ApplePayMerchantCapability[] {
  switch (cardTypes) {
    case 'debit':
      return ['threeDSecure', 'debit'];
    case 'credit':
      return ['threeDSecure', 'credit'];
    default:
      return ['threeDSecure'];
  }
}

export interface ConfigurationContext {
  merchantIdentifier: string;
  /** The hub's Spreedly test card, or `undefined` when it is switched off. */
  testCardNumber?: string;
  /** Synthetic order ID sent as payment method metadata. */
  demoOrderId: string;
}

export function makeConfiguration(
  settings: ApplePayDemoSettings,
  mode: ApplePayDemoMode,
  context: ConfigurationContext
): ApplePayConfiguration {
  const configuration: ApplePayConfiguration = {
    merchantIdentifier: context.merchantIdentifier,
    countryCode: settings.countryCode,
    currencyCode: settings.currencyCode,
    // In the demo's order. Passed as is: with none selected the SDK fails the checkout.
    supportedNetworks: NETWORKS.map((network) => network.value).filter(
      (network) => settings.networks.includes(network)
    ),
    merchantCapabilities: merchantCapabilities(settings.cardTypes),
    requiredBillingContactFields: settings.billingPostalAddress
      ? ['postalAddress', 'name']
      : [],
    requiredShippingContactFields: CONTACT_FIELDS.map(
      (field) => field.value
    ).filter((field) => settings.shippingContactFields.includes(field)),
    shippingType: settings.shippingType,
    // Default Buy becomes Subscribe where that reads better; a picked type is kept.
    buttonType:
      mode === 'recurring' && settings.buttonType === 'buy'
        ? 'subscribe'
        : settings.buttonType,
    buttonStyle: settings.buttonStyle,
    cornerRadius: settings.cornerRadius,
    emptyWalletBehavior: settings.emptyWalletBehavior,
    processPaymentTimeout: settings.processPaymentTimeout,
  };
  // Passed as is: without the matching contact fields the SDK fails the checkout and says which to add.
  if (settings.prefillBillingContact) {
    configuration.billingContact = SYNTHETIC_SAVED_CONTACT;
  }
  if (settings.prefillShippingContact) {
    configuration.shippingContact = SYNTHETIC_SAVED_CONTACT;
  }
  if (settings.supportedCountries.length > 0) {
    configuration.supportedCountries = [...settings.supportedCountries].sort();
  }
  if (settings.includeMetadata) {
    configuration.metadata = { demo_order_id: context.demoOrderId };
  }
  if (context.testCardNumber) {
    configuration.testCardNumber = context.testCardNumber;
  }
  return configuration;
}

/** Apple Pay rejects week units, so a week is sent as 7 days. */
function intervalFields(
  interval: ApplePayBillingInterval
): Pick<ApplePayRecurringItem, 'intervalUnit' | 'intervalCount'> {
  switch (interval) {
    case 'week':
      return { intervalUnit: 'day', intervalCount: 7 };
    case 'day':
      return { intervalUnit: 'day', intervalCount: 1 };
    case 'month':
      return { intervalUnit: 'month', intervalCount: 1 };
    case 'year':
      return { intervalUnit: 'year', intervalCount: 1 };
  }
}

/** One interval after `from` (calendar arithmetic, local time). */
export function addInterval(
  from: Date,
  interval: ApplePayBillingInterval
): Date {
  const next = new Date(from.getTime());
  switch (interval) {
    case 'day':
      next.setDate(next.getDate() + 1);
      break;
    case 'week':
      next.setDate(next.getDate() + 7);
      break;
    case 'month':
      next.setMonth(next.getMonth() + 1);
      break;
    case 'year':
      next.setFullYear(next.getFullYear() + 1);
      break;
  }
  return next;
}

const INTERVAL_NAMES: Record<ApplePayBillingInterval, string> = {
  day: 'daily',
  week: 'weekly',
  month: 'monthly',
  year: 'yearly',
};

/** The management link if it is an http(s) URL; otherwise the example link. */
function managementURL(text: string): string {
  const trimmed = text.trim();
  return /^https?:\/\/\S+$/i.test(trimmed) ? trimmed : DEFAULT_MANAGEMENT_URL;
}

export function makeOrder(
  settings: ApplePayDemoSettings,
  mode: ApplePayDemoMode,
  now: Date = new Date()
): ApplePayOrder {
  if (mode === 'oneTime') {
    return {
      type: 'oneTime',
      label: MERCHANT_LABEL,
      amount: oneTimeAmount(settings),
    };
  }
  const label = `${MERCHANT_LABEL} Plan`;
  const regularBilling: ApplePayRecurringItem = {
    label,
    amount: decimalString(settings.recurringAmount),
    ...intervalFields(settings.recurringInterval),
  };
  const order: ApplePayOrder = {
    type: 'recurring',
    paymentDescription: `${label} – ${INTERVAL_NAMES[settings.recurringInterval]}`,
    regularBilling,
    managementURL: managementURL(settings.managementURL),
  };
  if (settings.freeTrial) {
    const trialEnd = addInterval(now, settings.trialInterval).toISOString();
    order.trialBilling = {
      label: 'Free trial',
      amount: '0',
      ...intervalFields(settings.trialInterval),
      endDate: trialEnd,
    };
    regularBilling.startDate = trialEnd;
  }
  if (settings.billingAgreement.length > 0) {
    order.billingAgreement = settings.billingAgreement;
  }
  return order;
}

/** Address error shown under Apple's heading on the sheet, worded to match the shipping type. */
export function unserviceableAddressMessage(
  shippingType: ApplePayShippingType
): string {
  switch (shippingType) {
    case 'delivery':
      return "We don't deliver to this address";
    case 'storePickup':
      return "Store pickup isn't available for this address";
    case 'servicePickup':
      return "Service isn't available at this address";
    default:
      return "We don't ship to this address";
  }
}

/** What the demo backend's purchase call can answer. */
export type DemoPurchaseOutcome =
  | { kind: 'charged' }
  | { kind: 'declined'; message: string };

export interface DemoChargeDependencies {
  purchase: (params: {
    paymentMethodToken: string;
    amount: number;
    currencyCode: string;
  }) => Promise<DemoPurchaseOutcome>;
  sleep: (ms: number) => Promise<void>;
}

/**
 * Demo `processPayment`: charges the token on the demo backend while the sheet is open, so
 * Apple's success check means the money moved. A production backend takes the amount from its
 * own order, sends an idempotency key, and for subscriptions sends stored-credential fields.
 * Uses the backend's purchase without Spreedly 3DS: Apple Pay already authenticated the shopper.
 * A 4xx reply means the backend answered and did not charge, so it is a decline the shopper can
 * retry with another card. A network error or 5xx throws: the charge may have gone through, so
 * the SDK reports "status unknown" instead of letting the shopper pay again.
 */
export async function charge(
  settings: ApplePayDemoSettings,
  mode: ApplePayDemoMode,
  authorization: ApplePayAuthorization,
  dependencies: DemoChargeDependencies
): Promise<ApplePayDecision> {
  if (settings.simulateSlowServer) {
    await dependencies.sleep(SLOW_SERVER_DELAY_SECONDS * 1000);
  }
  if (settings.simulateUndeliverableAddress) {
    // A real backend would check the shipping address before charging. The sheet marks the
    // address so the shopper can change it.
    const reason = unserviceableAddressMessage(settings.shippingType);
    return {
      status: 'declined',
      message: `${reason}.`,
      errors: [{ type: 'shippingAddressUnserviceable', message: reason }],
    };
  }
  const currency = settings.currencyCode.toUpperCase();
  const amount = minorUnits(chargeAmount(settings, mode), currency);
  // Free trial: nothing to charge today; the token is retained for the first renewal.
  if (amount <= 0) return { status: 'approved' };
  const outcome = await dependencies.purchase({
    paymentMethodToken: authorization.paymentMethodToken,
    amount,
    currencyCode: currency,
  });
  return outcome.kind === 'charged'
    ? { status: 'approved' }
    : { status: 'declined', message: outcome.message };
}
