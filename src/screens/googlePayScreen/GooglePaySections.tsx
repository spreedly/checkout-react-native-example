import { Text, TouchableOpacity, View } from 'react-native';
import {
  AUTH_METHODS,
  BILLING_FORMATS,
  BUTTON_THEMES,
  BUTTON_TYPES,
  CARD_NETWORKS,
  CHECKOUT_OPTIONS,
  ENVIRONMENTS,
  GOOGLE_PAY_PRODUCTS,
  ISSUER_MODES,
  PAYMENT_TYPES,
  PRICE_STATUSES,
  RECURRENCE_PERIODS,
  SHIPPING_FORMATS,
  TRI_STATES,
  centsToPrice,
  dateTimeFromNow,
  newTransactionId,
  selectedProduct,
  withEnvironment,
  withPaymentType,
  withProduct,
  type GooglePayForm,
  type GooglePayMitForm,
  buttonRadiusError,
  withNormalizedCurrency,
} from '../../utils/googlePayForm';
import {
  ChipGroup,
  ChoiceRow,
  FieldError,
  GooglePayDropdown,
  GooglePayTextField,
  OutlinedButton,
  SectionCard,
  SwitchRow,
  TextButton,
} from './GooglePayControls';
import type { GooglePayStyles } from './Styles';

export type FormChange = (
  change: (form: GooglePayForm) => GooglePayForm
) => void;

interface SectionProps {
  styles: GooglePayStyles;
  form: GooglePayForm;
  issues: Record<string, string>;
  onChange: FormChange;
}

const NOT_SET = 'NOT_SET';

const BILLING_AGREEMENT = 'merchantInitiated.billingAgreement';
const MANAGEMENT_URL = 'merchantInitiated.managementUrl';
const MIT_LABEL = 'merchantInitiated.label';
const MIT_PRICE = 'merchantInitiated.price';
const MIT_DATE = 'merchantInitiated.dateTime';
const MIT_INTRO = 'merchantInitiated.introductoryPeriod';
const PERIOD_COUNT = 'merchantInitiated.recurrencePeriodCount';
const RECURRENCE_ITEMS = 'merchantInitiated.recurrenceItems';

const dateHint = (meaning: string) =>
  `${meaning} Format: year-month-day, T, time, Z for UTC. Example: ${dateTimeFromNow(30)}`;

/** Every control group of the playground, top to bottom. */
export default function GooglePaySections(props: SectionProps) {
  return (
    <>
      <ProductSection {...props} />
      <PaymentTypeSection {...props} />
      <EnvironmentSection {...props} />
      <TransactionSection {...props} />
      <CardsSection {...props} />
      <ExtraDataSection {...props} />
      <MetadataSection {...props} />
      {props.form.environment === 'PRODUCTION' && (
        <TestCardSection {...props} />
      )}
      <ButtonSection {...props} />
    </>
  );
}

function ProductSection({ styles, form, onChange }: SectionProps) {
  const selected = selectedProduct(form);
  return (
    <SectionCard
      styles={styles}
      title="Select product"
      hint="Sets the total price, the currency (USD) and the acquirer country (US). You can still edit them below."
      testID="gpay-section-product"
    >
      <View style={styles.productGrid}>
        {GOOGLE_PAY_PRODUCTS.map((product) => {
          const isSelected = selected?.id === product.id;
          return (
            <TouchableOpacity
              key={product.id}
              style={[
                styles.productCard,
                isSelected && styles.productCardSelected,
              ]}
              onPress={() => onChange((f) => withProduct(f, product))}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              testID={`gpay-product-${product.id}`}
            >
              <Text style={styles.productIcon}>{product.icon}</Text>
              <Text style={styles.productName}>{product.name}</Text>
              <Text style={styles.productPrice}>
                $
                {Number(centsToPrice(product.price)).toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                })}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </SectionCard>
  );
}

function PaymentTypeSection({ styles, form, issues, onChange }: SectionProps) {
  const updateMit = (change: Partial<GooglePayMitForm>) =>
    onChange((f) => ({ ...f, mit: { ...f.mit, ...change } }));
  return (
    <SectionCard
      styles={styles}
      title="Payment type"
      collapsible={false}
      hint="Recurring shows its terms in the Google Pay sheet. This is a merchant-billed card setup, not a Google Play Billing subscription: Google Pay must not sell digital goods or subscriptions inside an Android app."
      testID="gpay-section-payment-type"
    >
      <ChoiceRow
        styles={styles}
        label="How the shopper pays"
        options={PAYMENT_TYPES}
        selected={form.paymentType}
        onSelect={(value) => onChange((f) => withPaymentType(f, value))}
        testID="gpay-payment-type"
      />
      {form.paymentType === 'RECURRING' && (
        <>
          <RecurringFields
            styles={styles}
            mit={form.mit}
            issues={issues}
            update={updateMit}
          />
          <GooglePayTextField
            styles={styles}
            label="Billing agreement (optional, 300 characters)"
            value={form.mit.billingAgreement}
            error={issues[BILLING_AGREEMENT]}
            onChangeText={(value) => updateMit({ billingAgreement: value })}
            testID="gpay-mit-billing-agreement"
          />
          <GooglePayTextField
            styles={styles}
            label="Management URL (optional, https)"
            value={form.mit.managementUrl}
            error={issues[MANAGEMENT_URL]}
            keyboardType="url"
            onChangeText={(value) => updateMit({ managementUrl: value })}
            testID="gpay-mit-management-url"
          />
          <Text style={styles.hint}>
            The total price below is the amount due now; use 0.00 for a free
            trial. After the first charge your server makes the later charges
            with Spreedly's stored-credential fields.
          </Text>
        </>
      )}
    </SectionCard>
  );
}

function RecurringFields({
  styles,
  mit,
  issues,
  update,
}: {
  styles: GooglePayStyles;
  mit: GooglePayMitForm;
  issues: Record<string, string>;
  update: (change: Partial<GooglePayMitForm>) => void;
}) {
  return (
    <>
      <GooglePayTextField
        styles={styles}
        label="Plan label"
        value={mit.itemLabel}
        error={issues[MIT_LABEL]}
        onChangeText={(value) => update({ itemLabel: value })}
        testID="gpay-mit-label"
      />
      <View style={styles.row}>
        <GooglePayTextField
          styles={styles}
          label="Price per period (blank = unknown)"
          value={mit.itemPrice}
          error={issues[MIT_PRICE]}
          keyboardType="decimal-pad"
          onChangeText={(value) => update({ itemPrice: value })}
          testID="gpay-mit-price"
        />
        <GooglePayTextField
          styles={styles}
          label="Every N periods"
          value={mit.periodCount}
          error={issues[PERIOD_COUNT]}
          keyboardType="number-pad"
          onChangeText={(value) => update({ periodCount: value })}
          testID="gpay-mit-period-count"
        />
      </View>
      <GooglePayDropdown
        styles={styles}
        label="Period"
        options={RECURRENCE_PERIODS.map((p) => [p, p])}
        selected={mit.period}
        onSelect={(value) => update({ period: value })}
        testID="gpay-mit-period"
      />
      <GooglePayTextField
        styles={styles}
        label="First billing (optional)"
        value={mit.startDateTime}
        error={issues[MIT_DATE]}
        hint={dateHint('Leave empty to bill from the first charge.')}
        onChangeText={(value) => update({ startDateTime: value })}
        testID="gpay-mit-start"
      />
      <GooglePayTextField
        styles={styles}
        label="Last billing (optional)"
        value={mit.endDateTime}
        error={issues[RECURRENCE_ITEMS]}
        hint={dateHint('Leave empty for no end date.')}
        onChangeText={(value) => update({ endDateTime: value })}
        testID="gpay-mit-end"
      />
      <GooglePayTextField
        styles={styles}
        label="Introductory period label (optional)"
        value={mit.introLabel}
        error={issues[MIT_INTRO]}
        onChangeText={(value) => update({ introLabel: value })}
        testID="gpay-mit-intro-label"
      />
      <GooglePayTextField
        styles={styles}
        label="Introductory price"
        value={mit.introPrice}
        error={issues[MIT_INTRO]}
        keyboardType="decimal-pad"
        onChangeText={(value) => update({ introPrice: value })}
        testID="gpay-mit-intro-price"
      />
      <GooglePayTextField
        styles={styles}
        label="Introductory period ends"
        value={mit.introEnd}
        error={issues[MIT_INTRO]}
        hint={dateHint(
          'With an introductory period, the first billing above must be at or after this.'
        )}
        onChangeText={(value) => update({ introEnd: value })}
        testID="gpay-mit-intro-end"
      />
    </>
  );
}

function EnvironmentSection({ styles, form, onChange }: SectionProps) {
  return (
    <SectionCard
      styles={styles}
      title="Environment"
      testID="gpay-section-environment"
    >
      <ChoiceRow
        styles={styles}
        label="Google Pay environment"
        options={ENVIRONMENTS}
        selected={form.environment}
        onSelect={(value) => onChange((f) => withEnvironment(f, value))}
        testID="gpay-environment"
      />
    </SectionCard>
  );
}

function TransactionSection({ styles, form, issues, onChange }: SectionProps) {
  return (
    <SectionCard
      styles={styles}
      title="Transaction"
      collapsible={false}
      testID="gpay-section-transaction"
    >
      <GooglePayTextField
        styles={styles}
        label="Total price (for example 10.00)"
        value={form.totalPrice}
        error={issues.totalPrice}
        keyboardType="decimal-pad"
        onChangeText={(value) => onChange((f) => ({ ...f, totalPrice: value }))}
        testID="gpay-total-price"
      />
      <View style={styles.row}>
        <GooglePayTextField
          styles={styles}
          label="Currency"
          value={form.currencyCode}
          error={issues.currencyCode}
          autoCapitalize="characters"
          onChangeText={(value) =>
            onChange((f) => ({ ...f, currencyCode: value }))
          }
          onBlur={() => onChange(withNormalizedCurrency)}
          testID="gpay-currency"
        />
        <GooglePayTextField
          styles={styles}
          label="Country"
          value={form.countryCode}
          error={issues.countryCode}
          autoCapitalize="characters"
          onChangeText={(value) =>
            onChange((f) => ({ ...f, countryCode: value }))
          }
          testID="gpay-country"
        />
      </View>
      <Text style={styles.hint}>
        Currency is an ISO 4217 code. Country is the acquirer's. It is optional
        for a one-time payment, but required for a recurring plan and for EEA
        acquirers, and it must be BR for the Brazilian networks (Electron,
        Maestro, Elo, Elo debit).
      </Text>
      <ChoiceRow
        styles={styles}
        label="Price status"
        options={PRICE_STATUSES}
        selected={form.priceStatus}
        onSelect={(value) => onChange((f) => ({ ...f, priceStatus: value }))}
        testID="gpay-price-status"
      />
      <FieldError
        styles={styles}
        message={issues.totalPriceStatus}
        testID="gpay-price-status-error"
      />
      <View>
        <GooglePayDropdown
          styles={styles}
          label="Checkout option"
          options={[
            [NOT_SET, 'Not set'],
            ...CHECKOUT_OPTIONS.map((o): [string, string] => [o, o]),
          ]}
          selected={form.checkoutOption ?? NOT_SET}
          onSelect={(value) =>
            onChange((f) => ({
              ...f,
              checkoutOption:
                value === NOT_SET
                  ? null
                  : (value as GooglePayForm['checkoutOption']),
            }))
          }
          testID="gpay-checkout-option"
        />
        <FieldError
          styles={styles}
          message={issues.checkoutOption}
          testID="gpay-checkout-option-error"
        />
      </View>
      <View style={styles.rowCentered}>
        <GooglePayTextField
          styles={styles}
          label="Transaction id (optional)"
          value={form.transactionId}
          error={issues.transactionId}
          onChangeText={(value) =>
            onChange((f) => ({ ...f, transactionId: value }))
          }
          testID="gpay-transaction-id"
        />
        <OutlinedButton
          styles={styles}
          title="Generate"
          onPress={() => {
            const id = newTransactionId();
            onChange((f) => ({ ...f, transactionId: id }));
          }}
          testID="gpay-generate-transaction-id"
        />
      </View>
    </SectionCard>
  );
}

function CardsSection({ styles, form, issues, onChange }: SectionProps) {
  const toggle = <T extends string>(list: T[], value: T, checked: boolean) =>
    checked ? [...list, value] : list.filter((item) => item !== value);
  return (
    <SectionCard
      styles={styles}
      title="Cards"
      initiallyOpen={false}
      hasError={
        !!(
          issues.allowedAuthMethods ||
          issues.allowedCardNetworks ||
          issues.issuerCountryCodes
        )
      }
      testID="gpay-section-cards"
    >
      <ChipGroup
        styles={styles}
        label="Authentication methods"
        options={AUTH_METHODS}
        selected={form.authMethods}
        error={issues.allowedAuthMethods}
        onToggle={(value, checked) =>
          onChange((f) => ({
            ...f,
            authMethods: toggle(f.authMethods, value, checked),
          }))
        }
        testID="gpay-auth-methods"
      />
      <ChipGroup
        styles={styles}
        label="Card networks"
        options={CARD_NETWORKS}
        selected={form.networks}
        error={issues.allowedCardNetworks}
        onToggle={(value, checked) =>
          onChange((f) => ({
            ...f,
            networks: toggle(f.networks, value, checked),
          }))
        }
        testID="gpay-networks"
      />
      <ChoiceRow
        styles={styles}
        label="Prepaid cards"
        options={TRI_STATES}
        selected={form.prepaid}
        onSelect={(value) => onChange((f) => ({ ...f, prepaid: value }))}
        testID="gpay-prepaid"
      />
      <ChoiceRow
        styles={styles}
        label="Credit cards"
        options={TRI_STATES}
        selected={form.credit}
        onSelect={(value) => onChange((f) => ({ ...f, credit: value }))}
        testID="gpay-credit"
      />
      <ChoiceRow
        styles={styles}
        label="Issuer countries"
        options={ISSUER_MODES}
        selected={form.issuerMode}
        onSelect={(value) => onChange((f) => ({ ...f, issuerMode: value }))}
        testID="gpay-issuer-mode"
      />
      {form.issuerMode !== 'NONE' && (
        <GooglePayTextField
          styles={styles}
          label="Country codes, comma separated (ISO 3166-1)"
          value={form.issuerCountryCodes}
          error={issues.issuerCountryCodes}
          autoCapitalize="characters"
          onChangeText={(value) =>
            onChange((f) => ({ ...f, issuerCountryCodes: value }))
          }
          testID="gpay-issuer-codes"
        />
      )}
    </SectionCard>
  );
}

function ExtraDataSection({ styles, form, onChange }: SectionProps) {
  return (
    <SectionCard
      styles={styles}
      title="Extra data from Google"
      initiallyOpen={false}
      hint="All are off by default. None is logged."
      testID="gpay-section-extra"
    >
      <SwitchRow
        styles={styles}
        label="Request the billing address"
        description="Google asks the shopper for a billing address and the SDK sends it to Spreedly with the payment method. Turn it on when your gateway checks the address (AVS). The result then shows it."
        value={form.requestBillingAddress}
        onValueChange={(value) =>
          onChange((f) => ({ ...f, requestBillingAddress: value }))
        }
        testID="gpay-billing-address-switch"
      />
      {form.requestBillingAddress && (
        <ChoiceRow
          styles={styles}
          label="Address format"
          options={BILLING_FORMATS}
          selected={form.billingFormat}
          onSelect={(value) =>
            onChange((f) => ({ ...f, billingFormat: value }))
          }
          testID="gpay-billing-format"
        />
      )}
      <SwitchRow
        styles={styles}
        label="Request assurance details"
        description="Google reports how it verified the card. The result then shows accountVerified and cardHolderAuthenticated, which are Google's answers; your own risk checks decide whether to step up."
        value={form.requestAssuranceDetails}
        onValueChange={(value) =>
          onChange((f) => ({ ...f, requestAssuranceDetails: value }))
        }
        testID="gpay-assurance-switch"
      />
      <SwitchRow
        styles={styles}
        label="Request the email"
        description="Google asks the shopper for an email and the SDK sends it to Spreedly on the payment method. The result then shows it."
        value={form.requestEmail}
        onValueChange={(value) =>
          onChange((f) => ({ ...f, requestEmail: value }))
        }
        testID="gpay-email-switch"
      />
      <SwitchRow
        styles={styles}
        label="Request the delivery address"
        description="Google asks the shopper for a delivery address and the SDK sends it to Spreedly with the payment method. The result then shows it."
        value={form.requestShippingAddress}
        onValueChange={(value) =>
          onChange((f) => ({ ...f, requestShippingAddress: value }))
        }
        testID="gpay-shipping-address-switch"
      />
      {form.requestShippingAddress && (
        <ChoiceRow
          styles={styles}
          label="Delivery address format"
          options={SHIPPING_FORMATS}
          selected={form.shippingFormat}
          onSelect={(value) =>
            onChange((f) => ({ ...f, shippingFormat: value }))
          }
          testID="gpay-shipping-format"
        />
      )}
    </SectionCard>
  );
}

function MetadataSection({ styles, form, issues, onChange }: SectionProps) {
  const updateRow = (index: number, key: 'key' | 'value', value: string) =>
    onChange((f) => ({
      ...f,
      metadata: f.metadata.map((row, i) =>
        i === index ? { ...row, [key]: value } : row
      ),
    }));
  return (
    <SectionCard
      styles={styles}
      title="Metadata"
      initiallyOpen={false}
      hasError={!!issues.metadata}
      hint="Key/value pairs sent with the payment method."
      testID="gpay-section-metadata"
    >
      {form.metadata.map((row, index) => (
        <View key={index} style={styles.stack}>
          {index > 0 && <View style={styles.divider} />}
          <View style={styles.row}>
            <GooglePayTextField
              styles={styles}
              label="Key"
              value={row.key}
              onChangeText={(value) => updateRow(index, 'key', value)}
              testID={`gpay-metadata-key-${index}`}
            />
            <GooglePayTextField
              styles={styles}
              label="Value"
              value={row.value}
              onChangeText={(value) => updateRow(index, 'value', value)}
              testID={`gpay-metadata-value-${index}`}
            />
          </View>
          <TextButton
            styles={styles}
            title="Remove row"
            onPress={() =>
              onChange((f) => ({
                ...f,
                metadata: f.metadata.filter((_, i) => i !== index),
              }))
            }
            testID={`gpay-metadata-remove-${index}`}
          />
        </View>
      ))}
      <FieldError
        styles={styles}
        message={issues.metadata}
        testID="gpay-metadata-error"
      />
      <OutlinedButton
        styles={styles}
        title="Add metadata"
        onPress={() =>
          onChange((f) => ({
            ...f,
            metadata: [...f.metadata, { key: '', value: '' }],
          }))
        }
        testID="gpay-add-metadata"
      />
    </SectionCard>
  );
}

function TestCardSection({ styles, form, issues, onChange }: SectionProps) {
  return (
    <SectionCard
      styles={styles}
      title="Test card number"
      initiallyOpen={false}
      hasError={!!issues.testCardNumber}
      hint="Only with PRODUCTION, and only in a debuggable build: replaces a real Google Pay card's payload so no real card reaches a sandbox gateway. Never use it with Google's test card suite."
      testID="gpay-section-test-card"
    >
      <GooglePayTextField
        styles={styles}
        label="Test card number"
        value={form.testCardNumber}
        error={issues.testCardNumber}
        keyboardType="number-pad"
        secureTextEntry
        onChangeText={(value) =>
          onChange((f) => ({ ...f, testCardNumber: value }))
        }
        testID="gpay-test-card-number"
      />
    </SectionCard>
  );
}

function ButtonSection({ styles, form, onChange }: SectionProps) {
  const radiusError = buttonRadiusError(form);
  return (
    <SectionCard
      styles={styles}
      title="Button"
      initiallyOpen={false}
      hasError={!!radiusError}
      testID="gpay-section-button"
    >
      <ChoiceRow
        styles={styles}
        label="Theme"
        options={BUTTON_THEMES}
        selected={form.buttonTheme}
        onSelect={(value) => onChange((f) => ({ ...f, buttonTheme: value }))}
        testID="gpay-button-theme"
      />
      <GooglePayDropdown
        styles={styles}
        label="Type"
        options={BUTTON_TYPES.map((t) => [t, t])}
        selected={form.buttonType}
        onSelect={(value) => onChange((f) => ({ ...f, buttonType: value }))}
        testID="gpay-button-type"
      />
      <GooglePayTextField
        styles={styles}
        label="Corner radius (dp, blank = Google default)"
        value={form.buttonRadiusDp}
        error={radiusError}
        keyboardType="number-pad"
        onChangeText={(value) =>
          onChange((f) => ({ ...f, buttonRadiusDp: value }))
        }
        testID="gpay-button-radius"
      />
    </SectionCard>
  );
}
