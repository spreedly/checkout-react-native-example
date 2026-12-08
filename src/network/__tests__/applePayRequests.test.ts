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

import { fetchApplePaySignedAuth } from '../applePaySignedAuth';
import { processSimplePurchase } from '../simplePurchase';

// Synthetic placeholders only; not real credentials, keys or cards.
const BACKEND = 'https://backend.example.test';

function jsonResponse(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    url: '',
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response;
}

const fetchMock = jest.fn<Promise<Response>, [string, RequestInit]>();

beforeEach(() => {
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
  mockConfig.API_BASE_URL = BACKEND;
  mockConfig.SPREEDLY_ENVIRONMENT_KEY = 'env-synthetic';
  fetchMock.mockReset();
  (global as any).fetch = fetchMock;
});

describe('fetchApplePaySignedAuth', () => {
  it('returns fresh auth with the configured environment key, without initializing', async () => {
    mockConfig.SANDBOX_FORTER_SITEID = 'forter-synthetic';
    fetchMock.mockResolvedValue(
      jsonResponse({
        nonce: 'nonce-2',
        signature: 'sig',
        certificateToken: 'cert',
        timestamp: 1700000000,
      })
    );
    await expect(fetchApplePaySignedAuth()).resolves.toEqual({
      environmentKey: 'env-synthetic',
      certificateToken: 'cert',
      nonce: 'nonce-2',
      signature: 'sig',
      timestamp: '1700000000',
      forterSiteId: 'forter-synthetic',
    });
    expect(fetchMock.mock.calls[0]![0]).toBe(`${BACKEND}/api/v1/auth/params`);
  });

  it('leaves out an empty Forter site id', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        nonce: 'n',
        signature: 's',
        certificateToken: 'c',
        timestamp: 1,
      })
    );
    const auth = await fetchApplePaySignedAuth();
    expect(auth).not.toHaveProperty('forterSiteId');
  });

  it('throws without an environment key, before calling the backend', async () => {
    delete mockConfig.SPREEDLY_ENVIRONMENT_KEY;
    await expect(fetchApplePaySignedAuth()).rejects.toThrow(
      'SPREEDLY_ENVIRONMENT_KEY'
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('processSimplePurchase', () => {
  const params = {
    paymentMethodToken: 'pm_synthetic',
    amount: 2550,
    currencyCode: 'USD',
  };

  it('posts to /simple-purchase (no Spreedly 3DS) and reports a charge', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ transaction: { succeeded: true, token: 't' } })
    );
    await expect(processSimplePurchase(params)).resolves.toEqual({
      kind: 'charged',
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(`${BACKEND}/api/v1/simple-purchase`);
    expect(JSON.parse(init.body as string)).toEqual({
      amount: 2550,
      currency_code: 'USD',
      payment_method_token: 'pm_synthetic',
    });
  });

  it('treats a 4xx or an unsuccessful transaction as a decline', async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ errors: [{ key: 'k', message: 'Card declined' }] }, 422)
    );
    await expect(processSimplePurchase(params)).resolves.toEqual({
      kind: 'declined',
      message: 'Card declined',
    });
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ transaction: { succeeded: false } })
    );
    await expect(processSimplePurchase(params)).resolves.toEqual({
      kind: 'declined',
      message: 'Payment was declined',
    });
  });

  it('throws on a 5xx or network error (outcome unknown)', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse({}, 502));
    await expect(processSimplePurchase(params)).rejects.toThrow('502');
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(processSimplePurchase(params)).rejects.toThrow();
  });
});
