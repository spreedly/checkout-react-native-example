import { createHash } from 'crypto';

const mockConfig: Record<string, string | undefined> = {};
// Getter: the factory runs before `mockConfig` is initialised (jest.mock is hoisted).
jest.mock('react-native-config', () => ({
  __esModule: true,
  get default() {
    return mockConfig;
  },
}));

import {
  isSameOrigin,
  isSpreedlyHostedSampleBackendUrl,
  isTruthyFlag,
  omitsRedirectUrl,
  parseOptionalFlag,
  usesHostedSampleBackend,
  normalizeBasicAuthCredentials,
  parseOrigin,
  redirectUrlForBackend,
} from '../sampleBackend/config';
import {
  BackendRedirectError,
  assertSameOriginResponse,
  basicAuthHeader,
  shouldSendBasicAuth,
  withBackendBasicAuth,
} from '../sampleBackend/backendFetch';
import {
  SAMPLE_APP_OWNER_METADATA_KEY,
  bottomSheetOwnerMetadataOption,
  generateUuidV4,
  getSampleAppOwnerSecret,
  resetSampleAppOwnerSecretForTests,
  sampleAppOwnerMetadata,
  sha256Hex,
  withSampleAppOwner,
} from '../sampleBackend/sampleAppOwner';
import {
  MAX_SAVED_CARDS,
  clearSavedPaymentMethodsForTests,
  getSavedPaymentMethods,
  saveRetainedPaymentMethod,
  toStoredPaymentMethod,
} from '../sampleBackend/savedPaymentMethodsStore';

// Synthetic placeholders only; not real credentials.
const BACKEND = 'https://backend.example.test';
const CREDS = { user: 'qa-user', password: 'synthetic-pass' };

beforeEach(() => {
  for (const key of Object.keys(mockConfig)) delete mockConfig[key];
  resetSampleAppOwnerSecretForTests();
  clearSavedPaymentMethodsForTests();
});

describe('parseOrigin / isSameOrigin', () => {
  it('parses scheme, host and default ports', () => {
    expect(parseOrigin('https://Backend.Example.test/api')).toEqual({
      scheme: 'https',
      host: 'backend.example.test',
      port: 443,
    });
    expect(parseOrigin('http://10.0.2.2:3000')).toEqual({
      scheme: 'http',
      host: '10.0.2.2',
      port: 3000,
    });
    expect(parseOrigin('https://[::1]:8443/x')?.host).toBe('[::1]');
  });

  it('rejects non-http(s), relative, user-info and bad ports', () => {
    expect(parseOrigin('ftp://example.test')).toBeNull();
    expect(parseOrigin('/api/v1')).toBeNull();
    expect(parseOrigin('https://user:pw@example.test')).toBeNull();
    expect(parseOrigin('https://example.test:99999')).toBeNull();
    expect(parseOrigin('https://example.test:abc')).toBeNull();
    expect(parseOrigin(undefined)).toBeNull();
  });

  it('treats an explicit default port as the same origin', () => {
    expect(
      isSameOrigin(`${BACKEND}/a`, 'https://backend.example.test:443/b')
    ).toBe(true);
    expect(isSameOrigin(BACKEND, 'http://backend.example.test')).toBe(false);
    expect(isSameOrigin(BACKEND, 'https://backend.example.test:8443')).toBe(
      false
    );
    expect(isSameOrigin(BACKEND, 'https://evil.example.test')).toBe(false);
  });
});

describe('isTruthyFlag', () => {
  it.each(['true', 'TRUE', ' yes ', '1'])('accepts %p', (v) => {
    expect(isTruthyFlag(v)).toBe(true);
  });
  it.each(['false', '0', '', 'no', undefined, 'on'])('rejects %p', (v) => {
    expect(isTruthyFlag(v)).toBe(false);
  });
});

describe('normalizeBasicAuthCredentials', () => {
  it('needs both values, keeps the password exactly', () => {
    expect(normalizeBasicAuthCredentials(' qa-user ', ' p w ')).toEqual({
      user: 'qa-user',
      password: ' p w ',
    });
    expect(normalizeBasicAuthCredentials('qa-user', '')).toBeNull();
    expect(normalizeBasicAuthCredentials('', 'pw')).toBeNull();
    expect(normalizeBasicAuthCredentials('a:b', 'pw')).toBeNull();
    expect(normalizeBasicAuthCredentials(undefined, 'pw')).toBeNull();
  });
});

describe('Basic auth header', () => {
  it('matches the RFC 7617 examples (ASCII and UTF-8)', () => {
    expect(basicAuthHeader({ user: 'Aladdin', password: 'open sesame' })).toBe(
      'Basic QWxhZGRpbjpvcGVuIHNlc2FtZQ=='
    );
    expect(basicAuthHeader({ user: 'test', password: '123£' })).toBe(
      'Basic dGVzdDoxMjPCow=='
    );
  });

  it('is sent only over HTTPS to the configured origin', () => {
    expect(shouldSendBasicAuth(`${BACKEND}/api/v1/auth/params`, BACKEND)).toBe(
      true
    );
    expect(shouldSendBasicAuth('http://backend.example.test/x', BACKEND)).toBe(
      false
    );
    expect(shouldSendBasicAuth('https://other.example.test/x', BACKEND)).toBe(
      false
    );
    expect(
      shouldSendBasicAuth('https://backend.example.test:8443/x', BACKEND)
    ).toBe(false);
    expect(
      shouldSendBasicAuth('http://10.0.2.2:3000/x', 'http://10.0.2.2:3000')
    ).toBe(false);
    expect(shouldSendBasicAuth(`${BACKEND}/x`, '')).toBe(false);
  });

  it('replaces any existing Authorization header and keeps the others', () => {
    const headers = withBackendBasicAuth(
      `${BACKEND}/x`,
      { Accept: 'application/json', authorization: 'Bearer old' },
      BACKEND,
      CREDS
    );
    expect(headers.Accept).toBe('application/json');
    expect(headers.authorization).toBeUndefined();
    expect(headers.Authorization).toBe(basicAuthHeader(CREDS));
  });

  it('leaves headers unchanged without a login or for another origin', () => {
    const base = { Accept: 'application/json' };
    expect(withBackendBasicAuth(`${BACKEND}/x`, base, BACKEND, null)).toEqual(
      base
    );
    expect(
      withBackendBasicAuth('https://other.example.test/x', base, BACKEND, CREDS)
    ).toEqual(base);
  });
});

describe('assertSameOriginResponse', () => {
  it('accepts same-origin and missing response URLs', () => {
    expect(() =>
      assertSameOriginResponse(`${BACKEND}/a`, { url: `${BACKEND}/b` })
    ).not.toThrow();
    expect(() =>
      assertSameOriginResponse(`${BACKEND}/a`, { url: '' })
    ).not.toThrow();
  });

  it('rejects a response redirected to another origin', () => {
    expect(() =>
      assertSameOriginResponse(`${BACKEND}/a`, {
        url: 'https://evil.example.test/a',
      })
    ).toThrow(BackendRedirectError);
    expect(() =>
      assertSameOriginResponse(`${BACKEND}/a`, {
        url: 'http://backend.example.test/a',
      })
    ).toThrow(BackendRedirectError);
  });
});

describe('redirectUrlForBackend', () => {
  it('drops the redirect URL only when SPREEDLY_OMIT_REDIRECT_URL is on', () => {
    expect(redirectUrlForBackend('app://cb')).toBe('app://cb');
    mockConfig.SPREEDLY_OMIT_REDIRECT_URL = 'YES';
    expect(redirectUrlForBackend('app://cb')).toBeUndefined();
  });
});

describe('hosted sample backend detection', () => {
  it.each([
    ['https://checkout.spreedly-demo.app', true],
    ['https://checkout.spreedly-demo.dev/', true],
    ['https://CHECKOUT.spreedly-demo.dev', true],
    ['https://checkout.spreedly-demo.dev:443', true],
    ['http://checkout.spreedly-demo.dev', false],
    ['https://checkout.spreedly-demo.dev:8443', false],
    ['https://checkout.spreedly-demo.dev/prefix', false],
    ['https://evil-checkout.spreedly-demo.dev', false],
    ['https://backend.example.test', false],
    ['', false],
  ])('%p -> %p', (url, expected) => {
    expect(isSpreedlyHostedSampleBackendUrl(url)).toBe(expected);
  });

  it('parseOptionalFlag leaves unset and empty values to the default', () => {
    expect(parseOptionalFlag(undefined)).toBeUndefined();
    expect(parseOptionalFlag('  ')).toBeUndefined();
    expect(parseOptionalFlag('true')).toBe(true);
    expect(parseOptionalFlag('false')).toBe(false);
    expect(parseOptionalFlag('maybe')).toBe(false);
  });

  it('turns both behaviours on for the hosted backend when the flags are unset', () => {
    mockConfig.API_BASE_URL = 'https://checkout.spreedly-demo.dev';
    expect(usesHostedSampleBackend()).toBe(true);
    expect(omitsRedirectUrl()).toBe(true);
  });

  it('keeps both off for another backend when the flags are unset', () => {
    mockConfig.API_BASE_URL = BACKEND;
    expect(usesHostedSampleBackend()).toBe(false);
    expect(omitsRedirectUrl()).toBe(false);
  });

  it('lets explicit flags override the host rule', () => {
    mockConfig.API_BASE_URL = 'https://checkout.spreedly-demo.app';
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'false';
    expect(usesHostedSampleBackend()).toBe(false);
    expect(omitsRedirectUrl()).toBe(false);

    mockConfig.SPREEDLY_OMIT_REDIRECT_URL = 'true';
    expect(omitsRedirectUrl()).toBe(true);

    mockConfig.API_BASE_URL = BACKEND;
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'yes';
    mockConfig.SPREEDLY_OMIT_REDIRECT_URL = '0';
    expect(usesHostedSampleBackend()).toBe(true);
    expect(omitsRedirectUrl()).toBe(false);
  });
});

describe('sha256Hex', () => {
  it.each([
    ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
    ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
    [
      'abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq',
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    ],
  ])('matches the NIST vector for %p', (input, expected) => {
    expect(sha256Hex(input)).toBe(expected);
  });

  it('matches Node crypto for multi-block and non-ASCII input', () => {
    for (const input of [
      'a'.repeat(1000),
      'café \u{1F600}',
      generateUuidV4(),
    ]) {
      expect(sha256Hex(input)).toBe(
        createHash('sha256').update(input, 'utf8').digest('hex')
      );
    }
  });
});

describe('generateUuidV4', () => {
  const UUID_V4 =
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

  it('formats a version 4 UUID with crypto.getRandomValues', () => {
    const getRandomValues = jest.fn((a: Uint8Array) => a.fill(0xff));
    expect(generateUuidV4({ getRandomValues })).toBe(
      'ffffffff-ffff-4fff-bfff-ffffffffffff'
    );
    expect(getRandomValues).toHaveBeenCalledTimes(1);
  });

  it('falls back to Math.random when no crypto is available', () => {
    const ids = new Set(
      Array.from({ length: 50 }, () => generateUuidV4(undefined))
    );
    expect(ids.size).toBe(50);
    for (const id of ids) expect(id).toMatch(UUID_V4);
  });
});

describe('sample app owner', () => {
  it('keeps one secret per launch', () => {
    const first = getSampleAppOwnerSecret();
    expect(getSampleAppOwnerSecret()).toBe(first);
    resetSampleAppOwnerSecretForTests();
    expect(getSampleAppOwnerSecret()).not.toBe(first);
  });

  it('adds metadata only on the hosted sample backend', () => {
    expect(sampleAppOwnerMetadata()).toEqual({});
    expect(withSampleAppOwner({ orderId: '1' })).toEqual({ orderId: '1' });

    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'true';
    const tagged = withSampleAppOwner({
      orderId: '1',
      [SAMPLE_APP_OWNER_METADATA_KEY]: 'x',
    });
    expect(tagged.orderId).toBe('1');
    expect(tagged[SAMPLE_APP_OWNER_METADATA_KEY]).toBe(
      sha256Hex(getSampleAppOwnerSecret())
    );
    expect(JSON.stringify(tagged)).not.toContain(getSampleAppOwnerSecret());
  });
});

describe('bottomSheetOwnerMetadataOption', () => {
  it('adds the owner tag for the hosted backend', () => {
    mockConfig.SPREEDLY_HOSTED_SAMPLE_BACKEND = 'true';
    expect(bottomSheetOwnerMetadataOption()).toEqual({
      metadata: {
        [SAMPLE_APP_OWNER_METADATA_KEY]: sha256Hex(getSampleAppOwnerSecret()),
      },
    });
  });

  it('adds nothing for a custom backend', () => {
    mockConfig.API_BASE_URL = BACKEND;
    expect(bottomSheetOwnerMetadataOption()).toEqual({});
  });
});

describe('saved payment methods store', () => {
  const pm = (overrides: Record<string, unknown> = {}) => ({
    token: 'tok_1',
    payment_method_type: 'credit_card',
    card_type: 'visa',
    last_four_digits: '1111',
    first_six_digits: '411111',
    full_name: 'Test Person',
    month: 12,
    year: 2030,
    ...overrides,
  });
  const NOW = new Date(2026, 10, 25);

  it('keeps only display fields', () => {
    expect(toStoredPaymentMethod(pm())).toEqual({
      token: 'tok_1',
      cardType: 'visa',
      lastFourDigits: '1111',
      month: 12,
      year: 2030,
    });
  });

  it.each([
    ['no token', { token: '' }],
    ['not a card', { payment_method_type: 'bank_account' }],
    ['missing payment_method_type', { payment_method_type: undefined }],
    ['bad last four', { last_four_digits: '11a1' }],
    ['numeric last four', { last_four_digits: 1111 }],
    ['bad month', { month: 13 }],
    ['bad year', { year: 'soon' }],
  ])('rejects %s', (_label, overrides) => {
    expect(toStoredPaymentMethod(pm(overrides))).toBeNull();
  });

  it('rejects non-objects', () => {
    expect(toStoredPaymentMethod(null)).toBeNull();
    expect(toStoredPaymentMethod('tok')).toBeNull();
  });

  it('saves newest first, replaces the same token and caps the list', () => {
    for (let i = 0; i < MAX_SAVED_CARDS + 5; i++) {
      saveRetainedPaymentMethod(
        toStoredPaymentMethod(pm({ token: `tok_${i}` }))!,
        NOW
      );
    }
    saveRetainedPaymentMethod(
      toStoredPaymentMethod(pm({ token: 'tok_10', last_four_digits: '4242' }))!,
      NOW
    );
    const cards = getSavedPaymentMethods(NOW);
    expect(cards).toHaveLength(MAX_SAVED_CARDS);
    expect(cards[0]).toMatchObject({ token: 'tok_10', lastFourDigits: '4242' });
    expect(cards.filter((c) => c.token === 'tok_10')).toHaveLength(1);
  });

  it('drops cards whose expiry month has passed', () => {
    saveRetainedPaymentMethod(
      toStoredPaymentMethod(pm({ token: 'old', month: 10, year: 2026 }))!,
      NOW
    );
    saveRetainedPaymentMethod(
      toStoredPaymentMethod(
        pm({ token: 'this-month', month: 11, year: 2026 })
      )!,
      NOW
    );
    expect(getSavedPaymentMethods(NOW).map((c) => c.token)).toEqual([
      'this-month',
    ]);
  });

  it('keeps a separate list per backend URL and environment key', () => {
    mockConfig.API_BASE_URL = BACKEND;
    mockConfig.SPREEDLY_ENVIRONMENT_KEY = 'env-a';
    saveRetainedPaymentMethod(toStoredPaymentMethod(pm())!, NOW);
    mockConfig.SPREEDLY_ENVIRONMENT_KEY = 'env-b';
    expect(getSavedPaymentMethods(NOW)).toEqual([]);
    mockConfig.SPREEDLY_ENVIRONMENT_KEY = 'env-a';
    expect(getSavedPaymentMethods(NOW)).toHaveLength(1);
  });
});
