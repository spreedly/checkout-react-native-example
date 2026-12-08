import { useSyncExternalStore } from 'react';

/**
 * The hub's "Send Spreedly test card" setting, shared by every Apple Pay demo screen until the app
 * quits (in memory only, never persisted), as in the iOS SDK example app.
 *
 * Apple Pay can't produce test cards, so a Spreedly Test gateway declines every Apple Pay purchase
 * unless a Spreedly test card number is sent with the token (`testCardNumber`). The SDK refuses
 * it in App Store and enterprise builds. Only Spreedly's published test cards belong here.
 */

/** Spreedly's Visa test card that succeeds on the Test gateway. */
export const DEFAULT_TEST_CARD_NUMBER = '4111 1111 1111 1111';
/** Spreedly's test card that the Test gateway declines. */
export const DECLINED_TEST_CARD_NUMBER = '4012 8888 8888 1881';

export interface ApplePayTestCardState {
  isEnabled: boolean;
  cardNumber: string;
}

let state: ApplePayTestCardState = {
  // On by default, so every launch works against the demo backend's Test gateway.
  isEnabled: true,
  cardNumber: DEFAULT_TEST_CARD_NUMBER,
};
const listeners = new Set<() => void>();

export function getApplePayTestCard(): ApplePayTestCardState {
  return state;
}

export function setApplePayTestCard(change: Partial<ApplePayTestCardState>) {
  state = { ...state, ...change };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useApplePayTestCard(): ApplePayTestCardState {
  return useSyncExternalStore(subscribe, getApplePayTestCard);
}

/** The number to put on `testCardNumber`, or `undefined` when the switch is off. */
export function testCardNumberForCheckout(
  current: ApplePayTestCardState
): string | undefined {
  return current.isEnabled ? current.cardNumber : undefined;
}

function passesLuhn(digits: string): boolean {
  let sum = 0;
  let double = false;
  for (let index = digits.length - 1; index >= 0; index -= 1) {
    let digit = Number(digits[index]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}

/**
 * Shown under the field when the number isn't a valid card number, or `null`. The SDK checks
 * again when Apple Pay is tapped and fails the checkout before the sheet opens.
 */
export function testCardNumberProblem(cardNumber: string): string | null {
  const digits = cardNumber.replace(/\s/g, '');
  const isValid = /^\d{12,19}$/.test(digits) && passesLuhn(digits);
  return isValid
    ? null
    : `Not a valid card number. Use a Spreedly test card such as ${DEFAULT_TEST_CARD_NUMBER}.`;
}

/** For tests only. */
export function resetApplePayTestCardForTests() {
  state = { isEnabled: true, cardNumber: DEFAULT_TEST_CARD_NUMBER };
  listeners.clear();
}
