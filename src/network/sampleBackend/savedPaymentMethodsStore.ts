import Config from 'react-native-config';
import { getBackendBaseUrl } from './config';

/**
 * Cards retained on the hosted sample backend, which has no saved-card list. In memory only
 * (matches the per-launch owner secret), display fields only: never PAN, CVV or names.
 * One list per backend URL + environment key.
 */
export interface StoredPaymentMethod {
  token: string;
  /** Spreedly `card_type`. */
  cardType: string;
  lastFourDigits: string;
  month: number;
  year: number;
}

export const MAX_SAVED_CARDS = 20;

const lists = new Map<string, StoredPaymentMethod[]>();

function currentScope(): string {
  return `${getBackendBaseUrl()}|${(Config.SPREEDLY_ENVIRONMENT_KEY ?? '').trim()}`;
}

/** Null unless it is a credit card with a token, last four and a valid expiry. */
export function toStoredPaymentMethod(
  paymentMethod: unknown
): StoredPaymentMethod | null {
  if (!paymentMethod || typeof paymentMethod !== 'object') return null;
  const pm = paymentMethod as Record<string, unknown>;
  const token = pm.token;
  const type = pm.payment_method_type;
  const lastFour = pm.last_four_digits;
  const cardType = pm.card_type;
  const month = toInteger(pm.month);
  const year = toInteger(pm.year);

  if (typeof token !== 'string' || token.trim().length === 0) return null;
  if (type !== 'credit_card') return null;
  if (typeof lastFour !== 'string' || !/^[0-9]{4}$/.test(lastFour)) return null;
  if (month === null || month < 1 || month > 12) return null;
  if (year === null || year < 2000 || year > 2999) return null;

  return {
    token,
    cardType: typeof cardType === 'string' ? cardType : '',
    lastFourDigits: lastFour,
    month,
    year,
  };
}

/** Newest first; a repeated token replaces the old entry; expired cards are dropped. */
export function saveRetainedPaymentMethod(
  entry: StoredPaymentMethod,
  now: Date = new Date()
): void {
  const scope = currentScope();
  const existing = (lists.get(scope) ?? []).filter(
    (card) => card.token !== entry.token
  );
  lists.set(
    scope,
    pruneExpired([entry, ...existing], now).slice(0, MAX_SAVED_CARDS)
  );
}

export function getSavedPaymentMethods(
  now: Date = new Date()
): StoredPaymentMethod[] {
  const scope = currentScope();
  const current = lists.get(scope);
  if (!current) return [];
  const valid = pruneExpired(current, now);
  if (valid.length !== current.length) lists.set(scope, valid);
  return valid.map((card) => ({ ...card }));
}

export function clearSavedPaymentMethodsForTests(): void {
  lists.clear();
}

function pruneExpired(
  cards: StoredPaymentMethod[],
  now: Date
): StoredPaymentMethod[] {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  return cards.filter(
    (card) =>
      card.year > currentYear ||
      (card.year === currentYear && card.month >= currentMonth)
  );
}

function toInteger(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value)) return value;
  if (typeof value === 'string' && /^[0-9]{1,4}$/.test(value.trim())) {
    return Number(value.trim());
  }
  return null;
}
