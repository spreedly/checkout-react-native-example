import type { ApplePayAuthorization } from '@spreedly/react-native-checkout-apple-pay';
import {
  NETWORKS,
  SLOW_SERVER_DELAY_SECONDS,
  SYNTHETIC_SAVED_CONTACT,
  addInterval,
  canPrefillBilling,
  canPrefillShipping,
  charge,
  chargeAmount,
  decimalString,
  defaultApplePayDemoSettings,
  displayAmount,
  makeConfiguration,
  makeOrder,
  minorUnits,
  oneTimeAmount,
  suggestedBillingTerms,
  unserviceableAddressMessage,
  updateSettings,
  type ApplePayDemoSettings,
} from '../applePayDemoSettings';

// Synthetic values only: no real Merchant ID, card or token.
const context = {
  merchantIdentifier: 'merchant.com.example.synthetic',
  demoOrderId: 'synthetic-1700000000',
};
const authorization: ApplePayAuthorization = {
  paymentMethodToken: 'pm_synthetic',
  isRecurring: false,
  isMerchantToken: false,
  vaultResult: { status: 'completed', token: 'pm_synthetic' },
} as ApplePayAuthorization;

const settingsWith = (change: Partial<ApplePayDemoSettings>) =>
  updateSettings(defaultApplePayDemoSettings(), change);

describe('applePayDemoSettings', () => {
  it('starts with the iOS demo defaults', () => {
    const settings = defaultApplePayDemoSettings();
    expect(settings).toMatchObject({
      buttonType: 'buy',
      buttonStyle: 'automatic',
      cornerRadius: 8,
      buttonHeight: 48,
      emptyWalletBehavior: 'showPayButton',
      countryCode: 'US',
      currencyCode: 'USD',
      cardTypes: 'any',
      billingPostalAddress: false,
      shippingContactFields: [],
      processPaymentTimeout: 120,
      oneTimeAmountText: '1.00',
      recurringInterval: 'month',
      recurringAmount: '1.00',
      trialInterval: 'week',
      managementURL: 'https://example.com/account/subscription',
    });
    expect(settings.networks).toEqual(NETWORKS.map((n) => n.value));
  });

  it('builds the default one-time configuration', () => {
    expect(
      makeConfiguration(defaultApplePayDemoSettings(), 'oneTime', context)
    ).toEqual({
      merchantIdentifier: context.merchantIdentifier,
      countryCode: 'US',
      currencyCode: 'USD',
      supportedNetworks: NETWORKS.map((n) => n.value),
      merchantCapabilities: ['threeDSecure'],
      requiredBillingContactFields: [],
      requiredShippingContactFields: [],
      shippingType: 'shipping',
      buttonType: 'buy',
      buttonStyle: 'automatic',
      cornerRadius: 8,
      emptyWalletBehavior: 'showPayButton',
      processPaymentTimeout: 120,
    });
  });

  it('maps every option', () => {
    const settings = settingsWith({
      buttonType: 'checkout',
      buttonStyle: 'whiteOutline',
      cornerRadius: 20,
      emptyWalletBehavior: 'hide',
      networks: ['amex', 'visa'],
      cardTypes: 'debit',
      billingPostalAddress: true,
      prefillBillingContact: true,
      shippingContactFields: ['emailAddress', 'name'],
      prefillShippingContact: true,
      shippingType: 'storePickup',
      supportedCountries: ['US', 'GB'],
      includeMetadata: true,
      processPaymentTimeout: 300,
    });
    expect(
      makeConfiguration(settings, 'oneTime', {
        ...context,
        testCardNumber: '4111 1111 1111 1111',
      })
    ).toMatchObject({
      buttonType: 'checkout',
      buttonStyle: 'whiteOutline',
      cornerRadius: 20,
      emptyWalletBehavior: 'hide',
      // In the demo's order, not the selection order.
      supportedNetworks: ['visa', 'amex'],
      merchantCapabilities: ['threeDSecure', 'debit'],
      requiredBillingContactFields: ['postalAddress', 'name'],
      billingContact: SYNTHETIC_SAVED_CONTACT,
      requiredShippingContactFields: ['name', 'emailAddress'],
      shippingContact: SYNTHETIC_SAVED_CONTACT,
      shippingType: 'storePickup',
      supportedCountries: ['GB', 'US'],
      metadata: { demo_order_id: context.demoOrderId },
      processPaymentTimeout: 300,
      testCardNumber: '4111 1111 1111 1111',
    });
    expect(
      makeConfiguration(
        settingsWith({ cardTypes: 'credit' }),
        'oneTime',
        context
      ).merchantCapabilities
    ).toEqual(['threeDSecure', 'credit']);
  });

  it('passes an empty network list as is (the SDK reports it)', () => {
    expect(
      makeConfiguration(settingsWith({ networks: [] }), 'oneTime', context)
        .supportedNetworks
    ).toEqual([]);
  });

  it('switches a prefill off with the field it needs', () => {
    let settings = settingsWith({
      billingPostalAddress: true,
      prefillBillingContact: true,
      shippingContactFields: ['name'],
      prefillShippingContact: true,
    });
    expect(canPrefillBilling(settings)).toBe(true);
    expect(canPrefillShipping(settings)).toBe(true);
    settings = updateSettings(settings, {
      billingPostalAddress: false,
      shippingContactFields: [],
    });
    expect(settings.prefillBillingContact).toBe(false);
    expect(settings.prefillShippingContact).toBe(false);
    // A prefill can't be switched on without its field.
    expect(
      updateSettings(defaultApplePayDemoSettings(), {
        prefillBillingContact: true,
      }).prefillBillingContact
    ).toBe(false);
  });

  it('turns Buy into Subscribe for subscriptions only', () => {
    const settings = defaultApplePayDemoSettings();
    expect(makeConfiguration(settings, 'recurring', context).buttonType).toBe(
      'subscribe'
    );
    expect(
      makeConfiguration(
        settingsWith({ buttonType: 'support' }),
        'recurring',
        context
      ).buttonType
    ).toBe('support');
  });

  it('builds the one-time order, falling back to 1.00', () => {
    expect(makeOrder(defaultApplePayDemoSettings(), 'oneTime')).toEqual({
      type: 'oneTime',
      label: 'Spreedly Demo',
      amount: '1.00',
    });
    expect(oneTimeAmount(settingsWith({ oneTimeAmountText: '12.50' }))).toBe(
      '12.50'
    );
    for (const text of ['', 'abc', '0', '0.00', '-5']) {
      expect(oneTimeAmount(settingsWith({ oneTimeAmountText: text }))).toBe(
        '1.00'
      );
    }
  });

  it('builds subscriptions; a week is sent as 7 days', () => {
    expect(makeOrder(defaultApplePayDemoSettings(), 'recurring')).toEqual({
      type: 'recurring',
      paymentDescription: 'Spreedly Demo Plan – monthly',
      regularBilling: {
        label: 'Spreedly Demo Plan',
        amount: '1.00',
        intervalUnit: 'month',
        intervalCount: 1,
      },
      managementURL: 'https://example.com/account/subscription',
    });
    expect(
      makeOrder(settingsWith({ recurringInterval: 'week' }), 'recurring')
    ).toMatchObject({
      paymentDescription: 'Spreedly Demo Plan – weekly',
      regularBilling: { intervalUnit: 'day', intervalCount: 7 },
    });
  });

  it('adds a free trial that ends when regular billing starts', () => {
    const now = new Date('2026-11-30T10:00:00Z');
    const order = makeOrder(
      settingsWith({
        freeTrial: true,
        trialInterval: 'month',
        billingAgreement: 'Synthetic terms',
        managementURL: 'not a url',
      }),
      'recurring',
      now
    );
    if (order.type !== 'recurring') throw new Error('expected recurring');
    const trialEnd = addInterval(now, 'month').toISOString();
    expect(order.trialBilling).toEqual({
      label: 'Free trial',
      amount: '0',
      intervalUnit: 'month',
      intervalCount: 1,
      endDate: trialEnd,
    });
    expect(order.regularBilling.startDate).toBe(trialEnd);
    expect(order.billingAgreement).toBe('Synthetic terms');
    expect(order.managementURL).toBe(
      'https://example.com/account/subscription'
    );
  });

  it('charges nothing today during a free trial', () => {
    expect(chargeAmount(defaultApplePayDemoSettings(), 'recurring')).toBe(
      '1.00'
    );
    expect(chargeAmount(settingsWith({ freeTrial: true }), 'recurring')).toBe(
      '0'
    );
    expect(chargeAmount(defaultApplePayDemoSettings(), 'oneTime')).toBe('1.00');
  });

  it('converts to minor units per currency without float rounding', () => {
    expect(minorUnits('19.99', 'USD')).toBe(1999);
    expect(minorUnits('0.1', 'usd')).toBe(10);
    expect(minorUnits('500', 'JPY')).toBe(500);
    expect(minorUnits('1.234', 'KWD')).toBe(1234);
    expect(minorUnits('abc', 'USD')).toBe(0);
  });

  it('formats amounts and decimal strings', () => {
    const settings = defaultApplePayDemoSettings();
    expect(displayAmount(settings, '1')).toBe('USD 1.00');
    expect(displayAmount(settings, '12.5')).toBe('USD 12.50');
    expect(decimalString(' 3.10 ')).toBe('3.10');
    expect(decimalString('1,00')).toBe('0');
  });

  it('suggests billing terms', () => {
    expect(suggestedBillingTerms(defaultApplePayDemoSettings())).toBe(
      "You'll be charged USD 1.00 every month until you cancel. Cancel anytime from the manage subscription link."
    );
    expect(suggestedBillingTerms(settingsWith({ freeTrial: true }))).toMatch(
      /^Free for 1 week, then you'll be charged USD 1.00 every month/
    );
  });

  it('words the address error for the shipping type', () => {
    expect(unserviceableAddressMessage('shipping')).toBe(
      "We don't ship to this address"
    );
    expect(unserviceableAddressMessage('delivery')).toBe(
      "We don't deliver to this address"
    );
  });

  describe('charge (processPayment)', () => {
    const dependencies = () => ({
      purchase: jest.fn(async () => ({ kind: 'charged' as const })),
      sleep: jest.fn(async () => {}),
    });

    it('charges the order amount in minor units and approves', async () => {
      const deps = dependencies();
      await expect(
        charge(
          settingsWith({ oneTimeAmountText: '25.50' }),
          'oneTime',
          authorization,
          deps
        )
      ).resolves.toEqual({ status: 'approved' });
      expect(deps.purchase).toHaveBeenCalledWith({
        paymentMethodToken: 'pm_synthetic',
        amount: 2550,
        currencyCode: 'USD',
      });
      expect(deps.sleep).not.toHaveBeenCalled();
    });

    it('declines with the backend message', async () => {
      const deps = dependencies();
      deps.purchase.mockResolvedValueOnce({
        kind: 'declined',
        message: 'Card declined',
      } as never);
      await expect(
        charge(defaultApplePayDemoSettings(), 'oneTime', authorization, deps)
      ).resolves.toEqual({ status: 'declined', message: 'Card declined' });
    });

    it('lets a network error throw (status unknown)', async () => {
      const deps = dependencies();
      deps.purchase.mockRejectedValueOnce(new Error('offline'));
      await expect(
        charge(defaultApplePayDemoSettings(), 'oneTime', authorization, deps)
      ).rejects.toThrow('offline');
    });

    it('approves a free trial without charging', async () => {
      const deps = dependencies();
      await expect(
        charge(
          settingsWith({ freeTrial: true }),
          'recurring',
          authorization,
          deps
        )
      ).resolves.toEqual({ status: 'approved' });
      expect(deps.purchase).not.toHaveBeenCalled();
    });

    it('declines an undeliverable address with a field error, without charging', async () => {
      const deps = dependencies();
      await expect(
        charge(
          settingsWith({
            simulateUndeliverableAddress: true,
            shippingType: 'delivery',
          }),
          'oneTime',
          authorization,
          deps
        )
      ).resolves.toEqual({
        status: 'declined',
        message: "We don't deliver to this address.",
        errors: [
          {
            type: 'shippingAddressUnserviceable',
            message: "We don't deliver to this address",
          },
        ],
      });
      expect(deps.purchase).not.toHaveBeenCalled();
    });

    it('waits 40 s first when the server is slow', async () => {
      const deps = dependencies();
      await charge(
        settingsWith({ simulateSlowServer: true }),
        'oneTime',
        authorization,
        deps
      );
      expect(deps.sleep).toHaveBeenCalledWith(SLOW_SERVER_DELAY_SECONDS * 1000);
    });
  });
});
