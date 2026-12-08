import Config from 'react-native-config';
import type { ApplePaySignedAuthDetails } from '@spreedly/react-native-checkout-apple-pay';
import { fetchAuthParams } from './auth';

/**
 * Fresh signed auth for one Apple Pay attempt (`signedAuth`). Same backend call as the auth for
 * `SpreedlyCore.initSdk`, but it is returned to the Apple Pay SDK instead of re-initializing:
 * it signs only that Apple Pay request, so the card form keeps its own unused auth.
 * Signing material: never logged.
 */
export async function fetchApplePaySignedAuth(): Promise<ApplePaySignedAuthDetails> {
  const environmentKey = (Config.SPREEDLY_ENVIRONMENT_KEY ?? '').trim();
  if (!environmentKey) {
    throw new Error('SPREEDLY_ENVIRONMENT_KEY is not set');
  }
  const params = await fetchAuthParams();
  const forterSiteId = (Config.SANDBOX_FORTER_SITEID ?? '').trim();
  return {
    environmentKey,
    certificateToken: params.certificateToken,
    nonce: params.nonce,
    signature: params.signature,
    timestamp: String(params.timestamp),
    ...(forterSiteId ? { forterSiteId } : {}),
  };
}
