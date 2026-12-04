import Config from 'react-native-config';

/**
 * Sample-backend settings from `example/.env` (all optional). react-native-config compiles
 * every `.env` value into the app binary, so only use them in internal builds.
 */

/** Lower-cased scheme and host, plus the effective port. */
export interface UrlOrigin {
  scheme: string;
  host: string;
  port: number;
}

const DEFAULT_PORTS: Record<string, number> = { http: 80, https: 443 };

/**
 * Origin of an absolute http(s) URL, or null (also for `user:pass@host`). Avoids the React
 * Native `URL` polyfill, which lacks several getters.
 */
export function parseOrigin(url: string | undefined | null): UrlOrigin | null {
  if (typeof url !== 'string') return null;
  const match = /^([a-z][a-z0-9+.-]*):\/\/([^/?#]*)/i.exec(url.trim());
  if (!match) return null;
  const scheme = match[1]!.toLowerCase();
  const authority = match[2]!;
  if (!(scheme in DEFAULT_PORTS) || authority.length === 0) return null;
  if (authority.includes('@')) return null;

  let host: string;
  let portText: string | undefined;
  if (authority.startsWith('[')) {
    const close = authority.indexOf(']');
    if (close < 0) return null;
    host = authority.slice(0, close + 1);
    const rest = authority.slice(close + 1);
    if (rest.length > 0) {
      if (!rest.startsWith(':')) return null;
      portText = rest.slice(1);
    }
  } else {
    const colon = authority.lastIndexOf(':');
    if (colon >= 0) {
      host = authority.slice(0, colon);
      portText = authority.slice(colon + 1);
    } else {
      host = authority;
    }
  }
  if (host.length === 0) return null;

  let port = DEFAULT_PORTS[scheme]!;
  if (portText !== undefined && portText.length > 0) {
    if (!/^\d{1,5}$/.test(portText)) return null;
    port = Number(portText);
    if (port < 1 || port > 65535) return null;
  }
  return { scheme, host: host.toLowerCase(), port };
}

export function isSameOrigin(a: string, b: string): boolean {
  const left = parseOrigin(a);
  const right = parseOrigin(b);
  return (
    !!left &&
    !!right &&
    left.scheme === right.scheme &&
    left.host === right.host &&
    left.port === right.port
  );
}

/** `true`, `yes` or `1`, any case. */
export function isTruthyFlag(raw: string | undefined | null): boolean {
  if (typeof raw !== 'string') return false;
  const value = raw.trim().toLowerCase();
  return value === 'true' || value === 'yes' || value === '1';
}

export function getBackendBaseUrl(): string {
  return (Config.API_BASE_URL ?? '').trim().replace(/\/+$/, '');
}

export function backendUrl(path: string): string {
  return `${getBackendBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}

export interface BackendBasicAuthCredentials {
  user: string;
  password: string;
}

/**
 * The Basic login from `.env`, or null if incomplete. A user with `:` can't be sent in Basic
 * auth; the password keeps its spaces.
 */
export function getBackendBasicAuthCredentials(): BackendBasicAuthCredentials | null {
  return normalizeBasicAuthCredentials(
    Config.BACKEND_BASIC_AUTH_USER,
    Config.BACKEND_BASIC_AUTH_PASSWORD
  );
}

export function normalizeBasicAuthCredentials(
  user: string | undefined | null,
  password: string | undefined | null
): BackendBasicAuthCredentials | null {
  if (typeof user !== 'string' || typeof password !== 'string') return null;
  const trimmedUser = user.trim();
  if (trimmedUser.length === 0 || trimmedUser.includes(':')) return null;
  if (password.trim().length === 0) return null;
  return { user: trimmedUser, password };
}

/** Spreedly-hosted sample backend (production and staging). */
export const SPREEDLY_HOSTED_SAMPLE_BACKEND_HOSTS: readonly string[] = [
  'checkout.spreedly-demo.app',
  'checkout.spreedly-demo.dev',
];

/** Exactly a hosted sample backend: HTTPS, default port, no path prefix. */
export function isSpreedlyHostedSampleBackendUrl(url: string): boolean {
  const origin = parseOrigin(url);
  if (!origin || origin.scheme !== 'https' || origin.port !== 443) return false;
  if (!SPREEDLY_HOSTED_SAMPLE_BACKEND_HOSTS.includes(origin.host)) return false;
  const path = url.trim().replace(/^[a-z]+:\/\/[^/?#]*/i, '');
  return path === '' || path === '/';
}

/** Undefined when unset or empty (use the default), otherwise {@link isTruthyFlag}. */
export function parseOptionalFlag(
  raw: string | undefined | null
): boolean | undefined {
  if (typeof raw !== 'string' || raw.trim().length === 0) return undefined;
  return isTruthyFlag(raw);
}

/**
 * Hosted sample-backend contract: `sample_app_owner` metadata, retain with `owner_secret`, and
 * saved cards kept on the device. `SPREEDLY_HOSTED_SAMPLE_BACKEND` overrides the URL check.
 */
export function usesHostedSampleBackend(): boolean {
  return (
    parseOptionalFlag(Config.SPREEDLY_HOSTED_SAMPLE_BACKEND) ??
    isSpreedlyHostedSampleBackendUrl(getBackendBaseUrl())
  );
}

/**
 * Leave out `redirect_url` (the hosted sample backend refuses app deep links).
 * `SPREEDLY_OMIT_REDIRECT_URL` overrides the default.
 */
export function omitsRedirectUrl(): boolean {
  return (
    parseOptionalFlag(Config.SPREEDLY_OMIT_REDIRECT_URL) ??
    usesHostedSampleBackend()
  );
}

export function redirectUrlForBackend(
  appRedirectUrl: string | undefined
): string | undefined {
  if (omitsRedirectUrl()) return undefined;
  return appRedirectUrl;
}
