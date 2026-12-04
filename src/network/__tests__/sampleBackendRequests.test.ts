const mockConfig: Record<string, string | undefined> = {};
// Getter: the factory runs before `mockConfig` is initialised (jest.mock is hoisted).
jest.mock('react-native-config', () => ({
  __esModule: true,
  get default() {
    return mockConfig;
  },
}));
jest.mock('@spreedly/react-native-checkout', () => ({
  logError: jest.fn(),
  logInfo: jest.fn(),
}));

import { logError } from '@spreedly/react-native-checkout';
import { fetchAuthParams } from '../auth';
import { fetchPaymentMethods } from '../paymentMethods';
import { retainCVV } from '../retainCvv';
import { offsitePurchase } from '../offsitePurchase';
import { purchaseStripeAPM } from '../purchaseStripe';
import { purchaseBraintreeAPM } from '../purchaseBraintree';
import { basicAuthHeader } from '../sampleBackend/backendFetch';
import {
  getSampleAppOwnerSecret,
  resetSampleAppOwnerSecretForTests,
} from '../sampleBackend/sampleAppOwner';
import { clearSavedPaymentMethodsForTests } from '../sampleBackend/savedPaymentMethodsStore';

// Synthetic placeholders only; not real credentials or cards.
const BACKEND = 'https://backend.example.test';
const USER = 'qa-user';
const PASSWORD = 'synthetic-pass';

type FetchCall = [string, RequestInit];

function jsonResponse(body: unknown, status = 200, url = ''): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    url,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response;
}

const fetchMock = jest.fn<Promise<Response>, FetchCall>();

function lastCall(): {
  url: string;
  init: RequestInit;
  headers: Record<string, string>;
  body: any;
} {
  const [url, init] = fetchMock.mock.calls[fetchMock.mock.calls.length - 1]!;
  return {
    url,
    init,
    headers: (init.headers ?? {}) as Record<string, string>,
    body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
  };
}

const retainedCard = {
  token: 'pm_synthetic_1',
  payment_method_type: 'credit_card',
  card_type: 'visa',
  last_four_digits: '1111',
  first_six_digits: '411111',
  month: 12,
  year: 2099,
};

beforeEach(() => {
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
  mockConfig.API_BASE_URL = `${BACKEND}/`;
  mockConfig.SPREEDLY_ENVIRONMENT_KEY = 'env-synthetic';
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
  (logError as jest.Mock).mockClear();
  resetSampleAppOwnerSecretForTests();
  clearSavedPaymentMethodsForTests();
});

describe('Basic auth on backend calls', () => {
  const authBody = {
    nonce: 'n',
    signature: 's',
    certificateToken: 'c',
    timestamp: 1,
  };

  it('adds the login to backend requests when both values are set', async () => {
    mockConfig.BACKEND_BASIC_AUTH_USER = USER;
    mockConfig.BACKEND_BASIC_AUTH_PASSWORD = PASSWORD;
    fetchMock.mockResolvedValue(jsonResponse(authBody));

    await fetchAuthParams();

    const { url, headers } = lastCall();
    expect(url).toBe(`${BACKEND}/api/v1/auth/params`);
    expect(headers.Authorization).toBe(
      basicAuthHeader({ user: USER, password: PASSWORD })
    );
    expect(headers.Accept).toBe('application/json');
  });

  it('sends no Authorization header when only one value is set', async () => {
    mockConfig.BACKEND_BASIC_AUTH_USER = USER;
    fetchMock.mockResolvedValue(jsonResponse(authBody));

    await fetchAuthParams();

    expect(lastCall().headers.Authorization).toBeUndefined();
  });

  it('never sends the login over plain HTTP', async () => {
    mockConfig.API_BASE_URL = 'http://10.0.2.2:3000';
    mockConfig.BACKEND_BASIC_AUTH_USER = USER;
    mockConfig.BACKEND_BASIC_AUTH_PASSWORD = PASSWORD;
    fetchMock.mockResolvedValue(jsonResponse(authBody));

    await fetchAuthParams();

    expect(lastCall().headers.Authorization).toBeUndefined();
  });

  it('logs a hint, without the keys, when the backend signs for another environment key', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ ...authBody, environmentKey: 'env-other' })
    );
    await fetchAuthParams();
    const logged = JSON.stringify(
      (logError as jest.Mock).mock.calls.map(([e, c]) => [e.message, c])
    );
    expect(logged).toContain('does not match the environment key');
    expect(logged).not.toContain('env-other');
    expect(logged).not.toContain('env-synthetic');

    (logError as jest.Mock).mockClear();
    fetchMock.mockResolvedValue(
      jsonResponse({ ...authBody, environmentKey: 'env-synthetic' })
    );
    await fetchAuthParams();
    expect(logError).not.toHaveBeenCalled();
  });

  it('rejects a response that was redirected to another origin', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(authBody, 200, 'https://evil.example.test/x')
    );

    await expect(fetchAuthParams()).rejects.toThrow(
      /redirected the request to another site/
    );
  });
});

describe('retainCVV', () => {
  it('hosted backend: sends owner_secret and saves the card only after success', async () => {
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'true';
    fetchMock.mockResolvedValue(
      jsonResponse({
        transaction: { succeeded: true, payment_method: retainedCard },
      })
    );

    await retainCVV('pm_synthetic_1');

    const { url, init, body } = lastCall();
    expect(url).toBe(`${BACKEND}/api/v1/payment_methods/pm_synthetic_1/retain`);
    expect(init.method).toBe('PUT');
    expect(body).toEqual({ owner_secret: getSampleAppOwnerSecret() });

    const cards = await fetchPaymentMethods();
    expect(fetchMock).toHaveBeenCalledTimes(1); // list comes from the device, not GET
    expect(cards).toEqual([
      {
        id: 'pm_synthetic_1',
        paymentMethodToken: 'pm_synthetic_1',
        lastFourDigits: '1111',
        cardType: 'Visa',
        cardBrand: 'visa',
        expiryMonth: '12',
        expiryYear: '2099',
      },
    ]);
  });

  it('hosted backend: an unsuccessful retain saves nothing', async () => {
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'true';
    fetchMock.mockResolvedValue(
      jsonResponse({
        transaction: { succeeded: false, payment_method: retainedCard },
      })
    );

    await expect(retainCVV('pm_synthetic_1')).rejects.toThrow(
      'Failed to retain CVV (not successful)'
    );
    expect(await fetchPaymentMethods()).toEqual([]);
  });

  it('a refused retain reports the status only, never the body', async () => {
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'true';
    fetchMock.mockResolvedValue(
      jsonResponse({ error: 'owner mismatch for pm_secret_detail' }, 403)
    );

    await expect(retainCVV('pm_synthetic_1')).rejects.toThrow(
      'Failed to retain CVV (HTTP 403)'
    );
    expect(JSON.stringify((logError as jest.Mock).mock.calls)).not.toContain(
      'owner mismatch'
    );
    expect(await fetchPaymentMethods()).toEqual([]);
  });

  it('custom backend: keeps the legacy body-less retain and GET list', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({ success: true }));
    await retainCVV('pm_synthetic_1');
    expect(lastCall().init.body).toBeUndefined();

    fetchMock.mockResolvedValueOnce(
      jsonResponse({ payment_methods: [retainedCard] })
    );
    const cards = await fetchPaymentMethods();
    expect(lastCall().url).toBe(`${BACKEND}/api/v1/payment_methods`);
    expect(cards).toHaveLength(1);
  });
});

describe('redirect_url', () => {
  const offsite = {
    gateway: 'gw',
    payment_method_token: 'pm_synthetic_1',
    amount: 100,
    currency_code: 'USD',
    redirect_url: 'app://redirect',
    callback_url: 'https://callback.example.test',
  };
  const stripe = {
    gateway: 'stripe',
    amount: 100,
    currency_code: 'EUR',
    apm_types: ['ideal'],
    redirect_url: 'app://redirect',
    callback_url: 'https://callback.example.test',
  };
  const braintree = {
    amount: 100,
    currency_code: 'USD',
    payment_method_type: 'paypal' as const,
    redirect_url: 'app://redirect',
    callback_url: 'https://callback.example.test',
  };
  const stripeOk = {
    transaction: {
      token: 't',
      gateway_specific_response_fields: {
        stripe_payment_intents: { client_secret: 'cs' },
      },
    },
  };

  it('is sent by default', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ transaction: { token: 't' } }));
    await offsitePurchase(offsite);
    expect(lastCall().body.redirect_url).toBe('app://redirect');

    fetchMock.mockResolvedValue(jsonResponse(stripeOk));
    await purchaseStripeAPM(stripe);
    expect(lastCall().body.transaction.redirect_url).toBe('app://redirect');

    fetchMock.mockResolvedValue(jsonResponse({ transaction: { token: 't' } }));
    await purchaseBraintreeAPM(braintree);
    expect(lastCall().body.transaction.redirect_url).toBe('app://redirect');
  });

  it('is left out (not sent as "") when SPREEDLY_OMIT_REDIRECT_URL is on', async () => {
    mockConfig.SPREEDLY_OMIT_REDIRECT_URL = 'true';

    fetchMock.mockResolvedValue(jsonResponse({ transaction: { token: 't' } }));
    await offsitePurchase(offsite);
    expect('redirect_url' in lastCall().body).toBe(false);

    fetchMock.mockResolvedValue(jsonResponse(stripeOk));
    await purchaseStripeAPM({ ...stripe, redirect_url: '' });
    expect('redirect_url' in lastCall().body.transaction).toBe(false);

    fetchMock.mockResolvedValue(jsonResponse({ transaction: { token: 't' } }));
    await purchaseBraintreeAPM(braintree);
    expect('redirect_url' in lastCall().body.transaction).toBe(false);
  });

  it('Stripe still requires it when it is not left out', async () => {
    await expect(
      purchaseStripeAPM({
        ...stripe,
        redirect_url: undefined as unknown as string,
      })
    ).rejects.toThrow('Redirect URL is required');
    await expect(
      purchaseStripeAPM({ ...stripe, redirect_url: '' })
    ).rejects.toThrow('Redirect URL is required');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Stripe still requires a redirect URL when it is not omitted', async () => {
    await expect(
      purchaseStripeAPM({ ...stripe, redirect_url: '' })
    ).rejects.toThrow('Redirect URL is required');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
