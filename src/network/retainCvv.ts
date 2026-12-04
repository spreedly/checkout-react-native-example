import { logError, logInfo } from '@spreedly/react-native-checkout';
import { backendFetch } from './sampleBackend/backendFetch';
import { backendUrl, usesHostedSampleBackend } from './sampleBackend/config';
import { getSampleAppOwnerSecret } from './sampleBackend/sampleAppOwner';
import {
  saveRetainedPaymentMethod,
  toStoredPaymentMethod,
} from './sampleBackend/savedPaymentMethodsStore';

const RETAIN_FAILED = 'Failed to retain CVV';

/**
 * Retains a payment method for the 3DS and Recaching screens. On the hosted sample backend it
 * sends `owner_secret` and saves the card on the device only when `transaction.succeeded`.
 * Errors report the HTTP status only, never the response body.
 * @throws Error if the retain operation fails
 */
export async function retainCVV(paymentMethodToken: string): Promise<void> {
  const url = backendUrl(
    `/api/v1/payment_methods/${encodeURIComponent(paymentMethodToken)}/retain`
  );
  const hosted = usesHostedSampleBackend();

  try {
    const response = await backendFetch(url, {
      method: 'PUT',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      ...(hosted
        ? { body: JSON.stringify({ owner_secret: getSampleAppOwnerSecret() }) }
        : {}),
    });

    if (!response.ok) {
      const error = new Error(`${RETAIN_FAILED} (HTTP ${response.status})`);
      logError(error, { statusCode: response.status });
      throw error;
    }

    if (hosted) {
      await saveFromHostedRetainResponse(response);
    }

    logInfo('CVVRetention', 'CVV retained successfully');
  } catch (error) {
    if (error instanceof Error && !error.message.startsWith(RETAIN_FAILED)) {
      const enhancedError = new Error(
        `Network error while retaining CVV: ${error.message}`
      );
      logError(enhancedError, {
        originalError: error.name,
      });
      throw enhancedError;
    }
    throw error;
  }
}

async function saveFromHostedRetainResponse(response: Response): Promise<void> {
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    const error = new Error(`${RETAIN_FAILED} (unreadable response)`);
    logError(error, { statusCode: response.status });
    throw error;
  }

  const transaction =
    data && typeof data === 'object'
      ? (data as { transaction?: unknown }).transaction
      : undefined;
  const succeeded =
    !!transaction &&
    typeof transaction === 'object' &&
    (transaction as { succeeded?: unknown }).succeeded === true;
  if (!succeeded) {
    const error = new Error(`${RETAIN_FAILED} (not successful)`);
    logError(error, { statusCode: response.status });
    throw error;
  }

  const stored = toStoredPaymentMethod(
    (transaction as { payment_method?: unknown }).payment_method
  );
  if (stored) {
    saveRetainedPaymentMethod(stored);
  } else {
    logInfo(
      'CVVRetention',
      'Retain succeeded but the card could not be saved on the device'
    );
  }
}
