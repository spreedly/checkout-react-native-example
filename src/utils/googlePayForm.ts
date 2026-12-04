import type {
  GooglePayAuthMethod,
  GooglePayBillingAddressFormat,
  GooglePayButtonStyle,
  GooglePayButtonTheme,
  GooglePayButtonType,
  GooglePayCardNetwork,
  GooglePayCheckoutConfig,
  GooglePayCheckoutOption,
  GooglePayConfigIssue,
  GooglePayEnvironment,
  GooglePayMerchantInitiated,
  GooglePayPriceStatus,
  GooglePayRecurrencePeriod,
  GooglePayShippingAddressFormat,
} from '@spreedly/react-native-checkout-google-pay';

/**
 * What the Google Pay screen's controls hold, as the strings a person types.
 * Mirrors the Android sample's `GooglePayForm`: the required price and
 * currency start empty, card options start at the SDK's defaults, and
 * `toConfig` turns blank optional text into an unset field.
 */

export type GooglePayPaymentType = 'ONE_TIME' | 'RECURRING';

/** A card-type restriction: leave Google's default, accept, or refuse. */
export type GooglePayTriState = 'DEFAULT' | 'ALLOW' | 'REFUSE';

export type GooglePayIssuerMode = 'NONE' | 'ALLOW' | 'BLOCK';

export interface GooglePayMetadataRow {
  key: string;
  value: string;
}

/** Terms for the recurring type; a blank item price means it is not known yet. */
export interface GooglePayMitForm {
  itemLabel: string;
  itemPrice: string;
  period: GooglePayRecurrencePeriod;
  periodCount: string;
  startDateTime: string;
  endDateTime: string;
  billingAgreement: string;
  managementUrl: string;
  introLabel: string;
  introPrice: string;
  introEnd: string;
}

export interface GooglePayForm {
  environment: GooglePayEnvironment;
  totalPrice: string;
  currencyCode: string;
  countryCode: string;
  priceStatus: GooglePayPriceStatus;
  checkoutOption: GooglePayCheckoutOption | null;
  transactionId: string;
  authMethods: GooglePayAuthMethod[];
  networks: GooglePayCardNetwork[];
  prepaid: GooglePayTriState;
  credit: GooglePayTriState;
  issuerMode: GooglePayIssuerMode;
  issuerCountryCodes: string;
  metadata: GooglePayMetadataRow[];
  testCardNumber: string;
  buttonTheme: GooglePayButtonTheme;
  buttonType: GooglePayButtonType;
  buttonRadiusDp: string;
  paymentType: GooglePayPaymentType;
  mit: GooglePayMitForm;
  requestBillingAddress: boolean;
  billingFormat: GooglePayBillingAddressFormat;
  requestAssuranceDetails: boolean;
  requestEmail: boolean;
  requestShippingAddress: boolean;
  shippingFormat: GooglePayShippingAddressFormat;
}

export interface GooglePayProduct {
  id: string;
  name: string;
  /** Price in cents. */
  price: number;
  icon: string;
}

/** The sample app is the merchant, so its name is fixed. */
export const MERCHANT_NAME = 'Spreedly Demo';
export const PRODUCT_CURRENCY = 'USD';
export const PRODUCT_COUNTRY = 'US';

export const PAYMENT_TYPES: Array<[GooglePayPaymentType, string]> = [
  ['ONE_TIME', 'One-time'],
  ['RECURRING', 'Recurring'],
];
export const ENVIRONMENTS: GooglePayEnvironment[] = ['TEST', 'PRODUCTION'];
export const PRICE_STATUSES: GooglePayPriceStatus[] = ['FINAL', 'ESTIMATED'];
export const CHECKOUT_OPTIONS: GooglePayCheckoutOption[] = [
  'DEFAULT',
  'COMPLETE_IMMEDIATE_PURCHASE',
  'CONTINUE_TO_REVIEW',
];
export const AUTH_METHODS: GooglePayAuthMethod[] = [
  'PAN_ONLY',
  'CRYPTOGRAM_3DS',
];
export const CARD_NETWORKS: GooglePayCardNetwork[] = [
  'AMEX',
  'DISCOVER',
  'JCB',
  'MASTERCARD',
  'VISA',
  'INTERAC',
  'ELECTRON',
  'MAESTRO',
  'ELO',
  'ELO_DEBIT',
];
export const TRI_STATES: Array<[GooglePayTriState, string]> = [
  ['DEFAULT', 'Default'],
  ['ALLOW', 'Allow'],
  ['REFUSE', 'Refuse'],
];
export const ISSUER_MODES: Array<[GooglePayIssuerMode, string]> = [
  ['NONE', 'None'],
  ['ALLOW', 'Allow only'],
  ['BLOCK', 'Block'],
];
export const RECURRENCE_PERIODS: GooglePayRecurrencePeriod[] = [
  'DAY',
  'WEEK',
  'MONTH',
  'YEAR',
];
export const BILLING_FORMATS: GooglePayBillingAddressFormat[] = [
  'MIN',
  'FULL',
  'FULL_ISO3166',
];
export const SHIPPING_FORMATS: GooglePayShippingAddressFormat[] = [
  'FULL',
  'FULL_ISO3166',
];
export const BUTTON_THEMES: GooglePayButtonTheme[] = ['DARK', 'LIGHT'];
export const BUTTON_TYPES: GooglePayButtonType[] = [
  'BOOK',
  'BUY',
  'CHECKOUT',
  'DONATE',
  'ORDER',
  'PAY',
  'PLAIN',
  'SUBSCRIBE',
];

/** The SDK's default networks and methods. */
const DEFAULT_NETWORKS: GooglePayCardNetwork[] = [
  'AMEX',
  'DISCOVER',
  'JCB',
  'MASTERCARD',
  'VISA',
];

export const GOOGLE_PAY_PRODUCTS: GooglePayProduct[] = [
  { id: 'sunglasses', name: 'Sunglasses', price: 4400, icon: '🕶️' },
  { id: 'watch', name: 'Watch', price: 19900, icon: '⌚' },
  { id: 'headphones', name: 'Headphones', price: 29900, icon: '🎧' },
  { id: 'camera', name: 'Camera', price: 89900, icon: '📷' },
  { id: 'laptop', name: 'Laptop', price: 129900, icon: '💻' },
  { id: 'phone', name: 'Phone', price: 99900, icon: '📱' },
];

export const emptyMitForm = (): GooglePayMitForm => ({
  itemLabel: '',
  itemPrice: '',
  period: 'MONTH',
  periodCount: '1',
  startDateTime: '',
  endDateTime: '',
  billingAgreement: '',
  managementUrl: '',
  introLabel: '',
  introPrice: '',
  introEnd: '',
});

export const emptyGooglePayForm = (): GooglePayForm => ({
  environment: 'TEST',
  totalPrice: '',
  currencyCode: '',
  countryCode: '',
  priceStatus: 'FINAL',
  checkoutOption: null,
  transactionId: '',
  authMethods: [...AUTH_METHODS],
  networks: [...DEFAULT_NETWORKS],
  prepaid: 'DEFAULT',
  credit: 'DEFAULT',
  issuerMode: 'NONE',
  issuerCountryCodes: '',
  metadata: [],
  testCardNumber: '',
  buttonTheme: 'DARK',
  buttonType: 'BUY',
  buttonRadiusDp: '',
  paymentType: 'ONE_TIME',
  mit: emptyMitForm(),
  requestBillingAddress: false,
  billingFormat: 'MIN',
  requestAssuranceDetails: false,
  requestEmail: false,
  requestShippingAddress: false,
  shippingFormat: 'FULL',
});

const blankToUndefined = (value: string): string | undefined =>
  value.trim().length > 0 ? value : undefined;

const triStateValue = (state: GooglePayTriState): boolean | undefined =>
  state === 'DEFAULT' ? undefined : state === 'ALLOW';

const PRICE_FORMAT = /^[0-9]+(\.[0-9][0-9])?$/;

/** Cents as Google's price format, two decimals, without floating point. */
export function centsToPrice(cents: number): string {
  const whole = Math.floor(cents / 100);
  const rest = String(cents % 100).padStart(2, '0');
  return `${whole}.${rest}`;
}

/** The total in cents for the purchase call, or `null` when it is not a valid amount. */
export function amountInCents(price: string): number | null {
  if (!PRICE_FORMAT.test(price)) return null;
  const [whole = '0', fraction = '00'] = price.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

function toMerchantInitiated(
  mit: GooglePayMitForm,
  type: GooglePayPaymentType
): GooglePayMerchantInitiated | undefined {
  if (type === 'ONE_TIME') return undefined;
  const hasIntro =
    mit.introLabel.trim() || mit.introPrice.trim() || mit.introEnd.trim();
  const count = Number.parseInt(mit.periodCount.trim(), 10);
  return {
    type: 'RECURRING',
    recurrenceItems: [
      {
        label: mit.itemLabel,
        price: blankToUndefined(mit.itemPrice),
        priceStatus: mit.itemPrice.trim() ? 'FINAL' : 'NOT_CURRENTLY_KNOWN',
        recurrencePeriod: mit.period,
        // An unparsable count goes to the SDK as 0 so its validation names the field.
        recurrencePeriodCount: Number.isNaN(count) ? 0 : count,
        billingInitialDateTime: blankToUndefined(mit.startDateTime),
        billingFinalDateTime: blankToUndefined(mit.endDateTime),
      },
    ],
    billingAgreement: blankToUndefined(mit.billingAgreement),
    managementUrl: blankToUndefined(mit.managementUrl),
    // Set when any intro field is filled, so a half-filled one shows its error.
    introductoryPeriod: hasIntro
      ? {
          label: mit.introLabel,
          totalPrice: mit.introPrice,
          endDateTime: mit.introEnd,
        }
      : undefined,
  };
}

/** The config the SDK receives. */
export function toGooglePayConfig(
  form: GooglePayForm
): GooglePayCheckoutConfig {
  const issuerCodes = form.issuerCountryCodes
    .split(/[\s,]+/)
    .map((code) => code.trim())
    .filter((code) => code.length > 0);
  const metadata: Record<string, string> = {};
  form.metadata
    .filter((row) => row.key.trim().length > 0)
    .forEach((row) => {
      metadata[row.key] = row.value;
    });
  return {
    merchantName: MERCHANT_NAME,
    environment: form.environment,
    transaction: {
      totalPrice: form.totalPrice,
      currencyCode: form.currencyCode,
      countryCode: blankToUndefined(form.countryCode),
      totalPriceStatus: form.priceStatus,
      checkoutOption: form.checkoutOption ?? undefined,
      transactionId: blankToUndefined(form.transactionId),
    },
    card: {
      allowedAuthMethods: AUTH_METHODS.filter((m) =>
        form.authMethods.includes(m)
      ),
      allowedCardNetworks: CARD_NETWORKS.filter((n) =>
        form.networks.includes(n)
      ),
      allowPrepaidCards: triStateValue(form.prepaid),
      allowCreditCards: triStateValue(form.credit),
      allowedIssuerCountryCodes:
        form.issuerMode === 'ALLOW' ? issuerCodes : undefined,
      blockedIssuerCountryCodes:
        form.issuerMode === 'BLOCK' ? issuerCodes : undefined,
    },
    metadata,
    testCardNumber: blankToUndefined(form.testCardNumber),
    merchantInitiated: toMerchantInitiated(form.mit, form.paymentType),
    billingAddress: form.requestBillingAddress
      ? { format: form.billingFormat }
      : undefined,
    assuranceDetailsRequired: form.requestAssuranceDetails,
    emailRequired: form.requestEmail,
    shippingAddress: form.requestShippingAddress
      ? { format: form.shippingFormat }
      : undefined,
  };
}

/** The corner radius as a whole number, or `null` when blank or not a whole number. */
function parsedRadius(form: GooglePayForm): number | null {
  const text = form.buttonRadiusDp.trim();
  return /^-?\d+$/.test(text) ? Number(text) : null;
}

/**
 * Shown under the corner-radius field, as in the Android SDK sample. Blank is
 * the only unset value: text that is not a whole number, or a negative number,
 * is an error and hides the button (the SDK refuses a negative radius).
 */
export function buttonRadiusError(form: GooglePayForm): string | undefined {
  if (form.buttonRadiusDp.trim() === '') return undefined;
  const radius = parsedRadius(form);
  if (radius === null) return 'Corner radius must be a whole number';
  return radius < 0 ? 'Corner radius must be 0 or more' : undefined;
}

/** The button look the controls describe; an invalid radius is left unset. */
export function toButtonStyle(form: GooglePayForm): GooglePayButtonStyle {
  const radius = parsedRadius(form);
  return {
    theme: form.buttonTheme,
    type: form.buttonType,
    cornerRadiusDp: radius !== null && radius >= 0 ? radius : undefined,
  };
}

/**
 * Trims and upper-cases the currency when its field loses focus. The SDK
 * accepts only upper-case ISO 4217 codes, so `usd` would read as invalid.
 */
export function withNormalizedCurrency(form: GooglePayForm): GooglePayForm {
  const currencyCode = form.currencyCode.trim().toUpperCase();
  return currencyCode === form.currencyCode ? form : { ...form, currencyCode };
}

/**
 * Switches the environment. A test card number is allowed only in
 * PRODUCTION, so leaving it drops the number instead of hiding an invalid value.
 */
export function withEnvironment(
  form: GooglePayForm,
  environment: GooglePayEnvironment
): GooglePayForm {
  return {
    ...form,
    environment,
    testCardNumber: environment === 'PRODUCTION' ? form.testCardNumber : '',
  };
}

/** Switches the payment type; recurring suggests Google's Subscribe button. */
export function withPaymentType(
  form: GooglePayForm,
  paymentType: GooglePayPaymentType
): GooglePayForm {
  let buttonType = form.buttonType;
  if (paymentType === 'RECURRING') {
    buttonType = 'SUBSCRIBE';
  } else if (buttonType === 'SUBSCRIBE') {
    buttonType = 'BUY';
  }
  return { ...form, paymentType, buttonType };
}

/** The form with the product's price, the sample currency and acquirer country. */
export function withProduct(
  form: GooglePayForm,
  product: GooglePayProduct
): GooglePayForm {
  const price = centsToPrice(product.price);
  return {
    ...form,
    totalPrice: price,
    currencyCode: PRODUCT_CURRENCY,
    countryCode: PRODUCT_COUNTRY,
    mit: { ...form.mit, itemPrice: price },
  };
}

/** The product whose values the form holds, so a manual edit clears the highlight. */
export function selectedProduct(
  form: GooglePayForm,
  products: GooglePayProduct[] = GOOGLE_PAY_PRODUCTS
): GooglePayProduct | undefined {
  return products.find(
    (product) =>
      centsToPrice(product.price) === form.totalPrice &&
      form.currencyCode === PRODUCT_CURRENCY &&
      form.countryCode === PRODUCT_COUNTRY
  );
}

/** An RFC 3339 UTC date-time with seconds, `days` from `now`. */
export function dateTimeFromNow(days: number, now: Date = new Date()): string {
  const date = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  date.setUTCMilliseconds(0);
  return date.toISOString().replace('.000Z', 'Z');
}

/** Fake values for "Fill sample values"; no control starts with them. */
export function sampleGooglePayForm(
  paymentType: GooglePayPaymentType,
  now: Date = new Date()
): GooglePayForm {
  const base: GooglePayForm = {
    ...emptyGooglePayForm(),
    totalPrice: paymentType === 'ONE_TIME' ? '10.00' : '25.00',
    currencyCode: PRODUCT_CURRENCY,
    countryCode: PRODUCT_COUNTRY,
    mit:
      paymentType === 'ONE_TIME'
        ? emptyMitForm()
        : {
            ...emptyMitForm(),
            itemLabel: 'Sample plan, monthly',
            itemPrice: '25.00',
            startDateTime: dateTimeFromNow(7, now),
            billingAgreement: 'Sample terms: billed until canceled.',
            // Google rejects a domain without a public suffix, so not .example.
            managementUrl: 'https://example.com/account',
          },
  };
  return withPaymentType(base, paymentType);
}

/** The SDK's validation messages, first message per field. */
export function issuesByField(
  issues: GooglePayConfigIssue[]
): Record<string, string> {
  const byField: Record<string, string> = {};
  issues.forEach((issue) => {
    if (!(issue.field in byField)) {
      byField[issue.field] = issue.message;
    }
  });
  return byField;
}

/** A merchant reference for the Generate button. */
export function newTransactionId(): string {
  const hex = (length: number) =>
    Array.from({ length }, () =>
      Math.floor(Math.random() * 16).toString(16)
    ).join('');
  return `${hex(8)}-${hex(4)}-4${hex(3)}-${hex(4)}-${hex(12)}`;
}
