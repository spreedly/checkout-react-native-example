import { logInfo } from '@spreedly/react-native-checkout';
import { backendFetch } from './sampleBackend/backendFetch';
import { backendUrl } from './sampleBackend/config';
import type { PurchaseResponse } from './purchase';

export interface SimplePurchaseParams {
  paymentMethodToken: string;
  /** Minor units (cents for USD, yen for JPY). */
  amount: number;
  currencyCode: string;
}

/**
 * - `charged`: the backend answered and the transaction succeeded.
 * - `declined`: the backend answered and did not charge (a 4xx, or an unsuccessful transaction).
 * - throws: network error, timeout or 5xx: the charge may or may not have gone through.
 */
export type SimplePurchaseOutcome =
  | { kind: 'charged' }
  | { kind: 'declined'; message: string };

const DECLINED_FALLBACK = 'Payment was declined';

function reasonFrom(data: PurchaseResponse | undefined): string {
  const reasons = (data?.errors ?? [])
    .map((error) => error?.message)
    .filter((message): message is string => typeof message === 'string');
  if (reasons.length > 0) return reasons.join(', ');
  return data?.transaction?.message || DECLINED_FALLBACK;
}

/**
 * Purchase without Spreedly 3DS (`POST /api/v1/simple-purchase`). For payment methods a wallet
 * already authenticated, such as Apple Pay: Spreedly 3DS accepts credit cards only, so the
 * backend's `/purchase` (SCA) can't charge them. Same call the iOS SDK example app makes.
 */
export async function processSimplePurchase(
  params: SimplePurchaseParams
): Promise<SimplePurchaseOutcome> {
  logInfo('SimplePurchase', 'Initiating simple purchase', {
    amount: params.amount,
    currencyCode: params.currencyCode,
  });
  const response = await backendFetch(backendUrl('/api/v1/simple-purchase'), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amount,
      currency_code: params.currencyCode,
      payment_method_token: params.paymentMethodToken,
    }),
  });

  let data: PurchaseResponse | undefined;
  try {
    data = (await response.json()) as PurchaseResponse;
  } catch {
    data = undefined;
  }

  if (response.status >= 500) {
    throw new Error(`Purchase server error (${response.status})`);
  }
  if (response.status >= 400) {
    return { kind: 'declined', message: reasonFrom(data) };
  }
  if (data?.transaction?.succeeded) {
    return { kind: 'charged' };
  }
  return { kind: 'declined', message: reasonFrom(data) };
}
