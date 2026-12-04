/* eslint-disable no-bitwise -- byte-level UTF-8 / Base64 / SHA-256 encoding needs bitwise operators */
import {
  type BackendBasicAuthCredentials,
  getBackendBaseUrl,
  getBackendBasicAuthCredentials,
  isSameOrigin,
  parseOrigin,
} from './config';
import { utf8Bytes } from './utf8';

/**
 * fetch() for the sample backend. Basic auth goes only over HTTPS to the `API_BASE_URL` origin.
 * Cross-origin redirects are refused natively (iOS: `patches/react-native+0.79.2.patch`,
 * Android: `SameOriginRedirectInterceptor`) so a 307/308 can't re-send the `owner_secret` body;
 * this also rejects any response whose final URL is on another origin.
 */
export async function backendFetch(
  url: string,
  init: RequestInit = {}
): Promise<Response> {
  const headers = withBackendBasicAuth(
    url,
    init.headers,
    getBackendBaseUrl(),
    getBackendBasicAuthCredentials()
  );
  const response = await fetch(url, { ...init, headers });
  assertSameOriginResponse(url, response);
  return response;
}

export class BackendRedirectError extends Error {
  constructor() {
    super(
      'The checkout server redirected the request to another site, so the response was ignored. Please check the app configuration.'
    );
    this.name = 'BackendRedirectError';
  }
}

/** An empty `response.url` is accepted: some runtimes and test doubles leave it unset. */
export function assertSameOriginResponse(
  requestUrl: string,
  response: Pick<Response, 'url'>
): void {
  const finalUrl = response?.url;
  if (typeof finalUrl !== 'string' || finalUrl.length === 0) return;
  if (!isSameOrigin(requestUrl, finalUrl)) {
    throw new BackendRedirectError();
  }
}

/** Adds the Basic login when {@link shouldSendBasicAuth} allows it, replacing any `Authorization`. */
export function withBackendBasicAuth(
  requestUrl: string,
  headers: RequestInit['headers'],
  configuredBaseUrl: string,
  credentials: BackendBasicAuthCredentials | null
): Record<string, string> {
  const result = toHeaderRecord(headers);
  if (!credentials || !shouldSendBasicAuth(requestUrl, configuredBaseUrl)) {
    return result;
  }
  for (const key of Object.keys(result)) {
    if (key.toLowerCase() === 'authorization') delete result[key];
  }
  result.Authorization = basicAuthHeader(credentials);
  return result;
}

/** HTTPS only, and only to the origin of the configured backend URL. */
export function shouldSendBasicAuth(
  requestUrl: string,
  configuredBaseUrl: string
): boolean {
  const request = parseOrigin(requestUrl);
  const configured = parseOrigin(configuredBaseUrl);
  if (!request || !configured) return false;
  if (request.scheme !== 'https' || configured.scheme !== 'https') return false;
  return isSameOrigin(requestUrl, configuredBaseUrl);
}

/** RFC 7617 header value, `user:password` encoded as UTF-8 then Base64. */
export function basicAuthHeader({
  user,
  password,
}: BackendBasicAuthCredentials): string {
  return `Basic ${base64Encode(utf8Bytes(`${user}:${password}`))}`;
}

function toHeaderRecord(
  headers: RequestInit['headers']
): Record<string, string> {
  const result: Record<string, string> = {};
  if (!headers) return result;
  if (
    typeof (headers as Headers).forEach === 'function' &&
    !Array.isArray(headers)
  ) {
    (headers as Headers).forEach((value, key) => {
      result[key] = value;
    });
    return result;
  }
  if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      if (key !== undefined && value !== undefined) result[key] = value;
    }
    return result;
  }
  Object.assign(result, headers as Record<string, string>);
  return result;
}

const BASE64_ALPHABET =
  'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function base64Encode(bytes: number[]): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i]!;
    const b1 = bytes[i + 1];
    const b2 = bytes[i + 2];
    const triple = (b0 << 16) | ((b1 ?? 0) << 8) | (b2 ?? 0);
    out += BASE64_ALPHABET[(triple >> 18) & 0x3f];
    out += BASE64_ALPHABET[(triple >> 12) & 0x3f];
    out += b1 === undefined ? '=' : BASE64_ALPHABET[(triple >> 6) & 0x3f];
    out += b2 === undefined ? '=' : BASE64_ALPHABET[triple & 0x3f];
  }
  return out;
}
