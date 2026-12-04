import {
  GOOGLE_PAY_PRODUCTS,
  amountInCents,
  centsToPrice,
  dateTimeFromNow,
  emptyGooglePayForm,
  issuesByField,
  sampleGooglePayForm,
  selectedProduct,
  toButtonStyle,
  toGooglePayConfig,
  withEnvironment,
  withPaymentType,
  withProduct,
  buttonRadiusError,
  withNormalizedCurrency,
} from '../googlePayForm';

describe('googlePayForm', () => {
  it('starts empty with the SDK defaults for cards', () => {
    const config = toGooglePayConfig(emptyGooglePayForm());

    expect(config.merchantName).toBe('Spreedly Demo');
    expect(config.environment).toBe('TEST');
    expect(config.transaction).toEqual({
      totalPrice: '',
      currencyCode: '',
      countryCode: undefined,
      totalPriceStatus: 'FINAL',
      checkoutOption: undefined,
      transactionId: undefined,
    });
    expect(config.card?.allowedAuthMethods).toEqual([
      'PAN_ONLY',
      'CRYPTOGRAM_3DS',
    ]);
    expect(config.card?.allowedCardNetworks).toEqual([
      'AMEX',
      'DISCOVER',
      'JCB',
      'MASTERCARD',
      'VISA',
    ]);
    expect(config.card?.allowPrepaidCards).toBeUndefined();
    expect(config.merchantInitiated).toBeUndefined();
    expect(config.billingAddress).toBeUndefined();
    expect(config.shippingAddress).toBeUndefined();
  });

  it('maps restrictions, extra data and metadata', () => {
    const config = toGooglePayConfig({
      ...emptyGooglePayForm(),
      prepaid: 'REFUSE',
      credit: 'ALLOW',
      issuerMode: 'BLOCK',
      issuerCountryCodes: 'GB, FR',
      metadata: [
        { key: 'order', value: '42' },
        { key: ' ', value: 'dropped' },
      ],
      requestBillingAddress: true,
      billingFormat: 'FULL',
      requestShippingAddress: true,
      requestEmail: true,
      requestAssuranceDetails: true,
    });

    expect(config.card?.allowPrepaidCards).toBe(false);
    expect(config.card?.allowCreditCards).toBe(true);
    expect(config.card?.blockedIssuerCountryCodes).toEqual(['GB', 'FR']);
    expect(config.card?.allowedIssuerCountryCodes).toBeUndefined();
    expect(config.metadata).toEqual({ order: '42' });
    expect(config.billingAddress).toEqual({ format: 'FULL' });
    expect(config.shippingAddress).toEqual({ format: 'FULL' });
    expect(config.emailRequired).toBe(true);
    expect(config.assuranceDetailsRequired).toBe(true);
  });

  it('builds a recurring plan and suggests the Subscribe button', () => {
    const form = sampleGooglePayForm(
      'RECURRING',
      new Date(Date.UTC(2030, 0, 1))
    );
    const config = toGooglePayConfig(form);

    expect(form.buttonType).toBe('SUBSCRIBE');
    expect(config.merchantInitiated?.recurrenceItems).toEqual([
      {
        label: 'Sample plan, monthly',
        price: '25.00',
        priceStatus: 'FINAL',
        recurrencePeriod: 'MONTH',
        recurrencePeriodCount: 1,
        billingInitialDateTime: '2030-01-08T00:00:00Z',
        billingFinalDateTime: undefined,
      },
    ]);
    expect(config.merchantInitiated?.introductoryPeriod).toBeUndefined();
    expect(withPaymentType(form, 'ONE_TIME').buttonType).toBe('BUY');
  });

  it('marks a blank recurring price as not known yet', () => {
    const form = withPaymentType(emptyGooglePayForm(), 'RECURRING');

    const item = toGooglePayConfig(form).merchantInitiated?.recurrenceItems[0];

    expect(item?.price).toBeUndefined();
    expect(item?.priceStatus).toBe('NOT_CURRENTLY_KNOWN');
  });

  it('drops the test card number when leaving PRODUCTION', () => {
    const production = {
      ...withEnvironment(emptyGooglePayForm(), 'PRODUCTION'),
      testCardNumber: '4111 1111 1111 1111',
    };

    expect(withEnvironment(production, 'TEST').testCardNumber).toBe('');
    expect(withEnvironment(production, 'PRODUCTION').testCardNumber).toBe(
      '4111 1111 1111 1111'
    );
  });

  it('fills the product price and highlights it until edited', () => {
    const watch = GOOGLE_PAY_PRODUCTS.find((p) => p.id === 'watch')!;
    const form = withProduct(emptyGooglePayForm(), watch);

    expect(form.totalPrice).toBe('199.00');
    expect(form.currencyCode).toBe('USD');
    expect(form.countryCode).toBe('US');
    expect(selectedProduct(form)?.id).toBe('watch');
    expect(selectedProduct({ ...form, totalPrice: '199.01' })).toBeUndefined();
  });

  it('converts prices without floating point', () => {
    expect(centsToPrice(129900)).toBe('1299.00');
    expect(centsToPrice(5)).toBe('0.05');
    expect(amountInCents('10.00')).toBe(1000);
    expect(amountInCents('10')).toBe(1000);
    expect(amountInCents('0.00')).toBe(0);
    expect(amountInCents('10.5')).toBeNull();
    expect(amountInCents('abc')).toBeNull();
  });

  it('reads the button style and ignores an invalid radius', () => {
    const form = { ...emptyGooglePayForm(), buttonTheme: 'LIGHT' as const };

    expect(toButtonStyle({ ...form, buttonRadiusDp: '12' })).toEqual({
      theme: 'LIGHT',
      type: 'BUY',
      cornerRadiusDp: 12,
    });
    expect(toButtonStyle({ ...form, buttonRadiusDp: 'x' }).cornerRadiusDp).toBe(
      undefined
    );
  });

  it('reports an invalid corner radius like the Android sample', () => {
    const form = emptyGooglePayForm();

    expect(buttonRadiusError({ ...form, buttonRadiusDp: '' })).toBeUndefined();
    expect(
      buttonRadiusError({ ...form, buttonRadiusDp: ' 8 ' })
    ).toBeUndefined();
    expect(buttonRadiusError({ ...form, buttonRadiusDp: '0' })).toBeUndefined();
    expect(buttonRadiusError({ ...form, buttonRadiusDp: '-1' })).toBe(
      'Corner radius must be 0 or more'
    );
    expect(buttonRadiusError({ ...form, buttonRadiusDp: '8dp' })).toBe(
      'Corner radius must be a whole number'
    );
    expect(
      toButtonStyle({ ...form, buttonRadiusDp: '-1' }).cornerRadiusDp
    ).toBeUndefined();
    expect(
      toButtonStyle({ ...form, buttonRadiusDp: '8dp' }).cornerRadiusDp
    ).toBeUndefined();
  });

  it('upper-cases and trims the currency', () => {
    const form = { ...emptyGooglePayForm(), currencyCode: ' usd ' };

    expect(withNormalizedCurrency(form).currencyCode).toBe('USD');
    const normalized = { ...form, currencyCode: 'USD' };
    expect(withNormalizedCurrency(normalized)).toBe(normalized);
  });

  it('keeps the first message per field', () => {
    expect(
      issuesByField([
        { field: 'totalPrice', message: 'first' },
        { field: 'totalPrice', message: 'second' },
        { field: 'currencyCode', message: 'currency' },
      ])
    ).toEqual({ totalPrice: 'first', currencyCode: 'currency' });
  });

  it('formats dates as RFC 3339 with seconds', () => {
    expect(
      dateTimeFromNow(1, new Date(Date.UTC(2030, 0, 1, 10, 30, 15, 500)))
    ).toBe('2030-01-02T10:30:15Z');
  });
});
