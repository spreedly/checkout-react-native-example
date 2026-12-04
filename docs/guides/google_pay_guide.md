# Google Pay (Android only)

> **Google Pay is Android only. It is not available on iOS.** The `@spreedly/react-native-checkout-google-pay` package wraps the Android SDK's `com.spreedly:checkout-googlepay` module, and Google Pay has no iOS SDK. You can install the package in a cross-platform app: on iOS it links no native code, `GooglePayButton` renders nothing, and every `GooglePay` call does nothing (see [iOS behavior](#ios-behavior)). Show Google Pay only on Android, and give iOS shoppers another way to pay.

Use this guide when you add Google Pay to a React Native app. For project setup (Gradle, `initSdk`, env vars), use the [Integration guide](integration_guide.md) first.

**Packages and native dependencies:** core (`@spreedly/react-native-checkout`) holds the shared SDK. Satellite packages such as `@spreedly/react-native-checkout-google-pay` add their own native SDKs, which are linked into your app only when you install that package.

## Table of contents

- [Overview](#overview)
- [Platform support](#platform-support)
- [Prerequisites](#prerequisites)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Subscriptions](#subscriptions)
- [Handling results](#handling-results)
- [After the token: your server](#after-the-token-your-server)
- [Starting the checkout yourself](#starting-the-checkout-yourself)
- [Google Pay in Express Checkout](#google-pay-in-express-checkout)
- [API reference](#api-reference)
- [Testing](#testing)
- [Going live](#going-live)
- [Branding](#branding)
- [Data handling](#data-handling)
- [iOS behavior](#ios-behavior)
- [Limitations](#limitations)
- [Example app](#example-app)
- [Errors and troubleshooting](#errors-and-troubleshooting)

---

## Overview

Google's payment sheet collects the card. The native Android SDK sends Google's encrypted payload to Spreedly while the sheet is still open, and your app receives a Spreedly payment method token. The SDK never decrypts the payload on the device. Your server then uses the token in a transaction, as with any other payment method.

- **One-time and recurring payments.** A one-time payment is the default. Set `merchantInitiated` to show subscription terms; your server makes the later charges.
- **Tokenized in the sheet.** If tokenization fails, the sheet shows an error and the shopper can pick another card.
- **Google's own button.** `GooglePayButton` renders Google's branded Pay button and shows it only when Google says the shopper can pay.
- **Express Checkout.** The same button can appear above the card form in core's payment sheet (`SpreedlyCore.paymentBottomSheet`). See [Google Pay in Express Checkout](#google-pay-in-express-checkout).

Every config field, button option, listener and error code of the Android module is exposed with the same names.

---

## Platform support

| Platform | Supported | Behavior                                                                                                              |
| -------- | --------- | --------------------------------------------------------------------------------------------------------------------- |
| Android  | Yes       | Full Google Pay support through `com.spreedly:checkout-googlepay`.                                                    |
| iOS      | **No**    | Google Pay is not available. The package links no iOS code, the button renders nothing, and the API calls do nothing. |

---

## Prerequisites

- **Android API 26 or higher**, the SDK's minimum.
- **`SpreedlyCore.initSdk`** completed before any checkout, and called again before each new checkout: one set of signed auth parameters creates one payment method.
- **GitHub Packages credentials** (`GITHUB_USERNAME`, `GITHUB_TOKEN`) so Gradle can resolve `com.spreedly:checkout-googlepay`, as for the other Spreedly Android artifacts. See [Android setup](integration_guide.md#5-android-setup).
- **A Spreedly gateway that accepts Google Pay.** See Spreedly's [Google Pay documentation](https://developer.spreedly.com/docs/google-pay).
- **Google Play services** with Google Pay on the device. Devices without them show no button.
- **A Google account on the device** for Google's test card suite. An emulator without a signed-in account shows "Google Pay requires a Google account to be set up on this device" when the button is tapped.
- **Google Pay & Wallet Console approval** before you use `PRODUCTION`. See [Going live](#going-live).
- **Physical goods and services only.** Google Pay must not be used for digital goods, features or subscriptions inside the app; those require Google Play Billing. This applies to recurring charges too.
- **Your own risk controls**, as for any card payment.
- **Enhanced Security turned on** for the Spreedly environment, in TEST and in PRODUCTION. Until it is on, Spreedly does not check the nonce, timestamp or signature, and a reused signed set is not refused. See Spreedly's [Tokenization](https://developer.spreedly.com/docs/tokenization) documentation.

---

## Installation

```bash
yarn add @spreedly/react-native-checkout @spreedly/react-native-checkout-google-pay
```

The package lists `@spreedly/react-native-checkout` as a peer dependency, and autolinking registers it on Android only.

On Android, the package adds `com.spreedly:checkout-googlepay` (and Google's `play-services-wallet`) through its own `build.gradle`. Its manifest declares everything Google Pay needs, so you add nothing to yours: the `com.google.android.gms.wallet.api.enabled` flag, the sheet Activity, and a callback service that only Google may bind. Release builds keep these through the module's consumer ProGuard rules.

Google's Wallet library also brings its own dependencies, and their manifests merge into your app: an OpenGL ES 2.0 `uses-feature`, the `ACCESS_NETWORK_STATE` permission, a `<queries>` entry for Google Maps and a `uses-library` for `org.apache.http.legacy`. Check your merged manifest.

On iOS nothing is added: no pod, and no change to your Podfile.

---

## Quick start

Register the result listener once the SDK is initialized, then show `GooglePayButton` on Android. The button asks Google whether the shopper can pay, shows itself only when the answer is yes, and opens the sheet when tapped.

```tsx
import React, { useEffect } from 'react';
import { Platform } from 'react-native';
import {
  GooglePay,
  GooglePayButton,
  type GooglePayCheckoutConfig,
} from '@spreedly/react-native-checkout-google-pay';

const config: GooglePayCheckoutConfig = {
  merchantName: 'Your store',
  transaction: { totalPrice: '10.00', currencyCode: 'USD', countryCode: 'US' },
};

export function GooglePaySection({ sdkReady }: { sdkReady: boolean }) {
  useEffect(() => {
    if (!sdkReady) return;
    GooglePay.initialize();
    const subscription = GooglePay.addResultListener((result) => {
      switch (result.status) {
        case 'completed':
          sendToServer(result.token, result.googlePayType);
          break;
        case 'failed':
          showError(result.errorCode); // branch on the code, never on the message
          break;
        case 'canceled':
          break; // the shopper closed the sheet; keep the button
      }
    });
    return () => subscription.remove();
  }, [sdkReady]);

  // Google Pay is Android only.
  if (Platform.OS !== 'android' || !sdkReady) return null;

  return (
    <GooglePayButton
      checkoutConfig={config}
      buttonStyle={{ theme: 'DARK', type: 'BUY' }}
      style={{ width: '100%' }}
      onUnavailable={(reason) => showCardFormOnly(reason)}
    />
  );
}
```

`sendToServer`, `showError` and `showCardFormOnly` are yours.

- The button's height follows Google's button, and is `0` while the button is hidden, so it leaves no gap. Set the width through `style`.
- Build `config` from your cart so the amount in Google's sheet is the amount your server charges. Keep the object stable, for example with `useMemo`: the button asks Google again only when what Google answers changes (the environment, the allowed cards or whether the config is valid), not when only the price changes.
- Results from every Google Pay checkout arrive on `addResultListener`, so register it before the shopper can tap. A result published while nothing is listening is lost.
- After each `completed` result, or a `TOKENIZE_FAILED` or `TOKENIZE_TIMEOUT` failure, call `SpreedlyCore.initSdk` again with fresh auth parameters before the next checkout.

---

## Configuration

`GooglePayCheckoutConfig` mirrors the Android `GooglePayCheckoutConfig`. Required fields have no default, and unset optional fields keep the Android SDK's defaults. Optional features, such as the billing address, are requested only when you set them.

| Field                          | Default  | Notes                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `merchantName`                 | required | Shown in the sheet and required for SCA; must not be blank.                                                                                                                                                                                                                                                                                   |
| `transaction.totalPrice`       | required | A string with no decimals or exactly two, for example `10` or `10.00`. Above zero for a one-time payment; `0.00` only with `merchantInitiated`. Currencies with three decimals cannot be expressed.                                                                                                                                           |
| `transaction.currencyCode`     | required | ISO 4217, upper case.                                                                                                                                                                                                                                                                                                                         |
| `transaction.countryCode`      | unset    | ISO 3166-1 alpha-2 country of your **acquirer**, not the shopper. Required for EEA merchants (SCA), always with `merchantInitiated`, and `BR` for the Brazilian networks (`ELECTRON`, `MAESTRO`, `ELO`, `ELO_DEBIT`).                                                                                                                         |
| `transaction.totalPriceStatus` | `FINAL`  | `FINAL` or `ESTIMATED`.                                                                                                                                                                                                                                                                                                                       |
| `transaction.checkoutOption`   | unset    | `DEFAULT`, `CONTINUE_TO_REVIEW` or `COMPLETE_IMMEDIATE_PURCHASE` (the last needs a `FINAL` price).                                                                                                                                                                                                                                            |
| `transaction.transactionId`    | unset    | Your reference; must not be blank when set.                                                                                                                                                                                                                                                                                                   |
| `environment`                  | `TEST`   | `TEST` returns non-chargeable tokens. Use `PRODUCTION` only after Google approves your app.                                                                                                                                                                                                                                                   |
| `card`                         | below    | Accepted networks, authentication methods and restrictions.                                                                                                                                                                                                                                                                                   |
| `metadata`                     | empty    | String key/value pairs sent to Spreedly with the payment method: at most 25 entries, keys up to 50 and values up to 500 characters. It is stored with the payment method, so never put card data (number, CVV, expiry), tokens, secrets or personal data (names, emails, phone numbers, addresses) in it.                                     |
| `testCardNumber`               | unset    | Only with `PRODUCTION`, 12 to 19 digits (spaces allowed). Not needed with `TEST`: use Google's test card suite there, and setting it with `TEST` is an `INVALID_CONFIG`. It replaces the shopper's real card, so it is refused in a build that is not debuggable. Use a Spreedly test card number, never a live one. See [Testing](#testing). |
| `merchantInitiated`            | unset    | A subscription. See [Subscriptions](#subscriptions).                                                                                                                                                                                                                                                                                          |
| `billingAddress`               | unset    | `{ format?: 'MIN' \| 'FULL' \| 'FULL_ISO3166' }`, `MIN` by default (name, country and postal code). Google asks for the billing address and the SDK sends it to Spreedly, for gateways that check the address (AVS).                                                                                                                          |
| `shippingAddress`              | unset    | `{ allowedCountryCodes?: string[], format?: 'FULL' \| 'FULL_ISO3166' }`. An empty `allowedCountryCodes` allows every country. Stored on the payment method as its `shipping_*` fields; the recipient name and sorting code come back to your app only.                                                                                        |
| `emailRequired`                | `false`  | Google asks for the shopper's email and the SDK sends it to Spreedly on the payment method.                                                                                                                                                                                                                                                   |
| `assuranceDetailsRequired`     | `false`  | Google reports how it verified the card.                                                                                                                                                                                                                                                                                                      |

`card` (`GooglePayCardOptions`):

| Field                                                     | Default                                         | Notes                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `allowedAuthMethods`                                      | `PAN_ONLY`, `CRYPTOGRAM_3DS`                    | Must not be empty. Offer only what your gateway accepts.                                                                                                                                                                                                                                                     |
| `allowedCardNetworks`                                     | `AMEX`, `DISCOVER`, `JCB`, `MASTERCARD`, `VISA` | Must not be empty. `INTERAC` is Canada only. `ELECTRON`, `MAESTRO`, `ELO` and `ELO_DEBIT` are Brazilian combination cards: `countryCode` must be `BR`, and both networks of a pair must be listed (`VISA` + `ELECTRON`, `MASTERCARD` + `MAESTRO`, `ELO` + `ELO_DEBIT`).                                      |
| `allowPrepaidCards` / `allowCreditCards`                  | unset                                           | Unset keeps Google's default; `false` refuses that card kind. `allowPrepaidCards: false` hides prepaid cards only and leaves debit and credit; `allowCreditCards: false` hides credit cards and leaves debit. Google's TEST card list has no prepaid card, so `allowPrepaidCards` shows no difference there. |
| `allowedIssuerCountryCodes` / `blockedIssuerCountryCodes` | unset                                           | Upper-case ISO 3166-1 codes, not empty when set. Mutually exclusive.                                                                                                                                                                                                                                         |

`GooglePayButtonStyle`:

| Field            | Default         | Notes                                                                                                                                                              |
| ---------------- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `theme`          | `DARK`          | `DARK` on light backgrounds, `LIGHT` on dark or colorful ones.                                                                                                     |
| `type`           | `BUY`           | `BOOK`, `BUY`, `CHECKOUT`, `DONATE`, `ORDER`, `PAY`, `PLAIN` or `SUBSCRIBE`. Match the action the shopper takes.                                                   |
| `cornerRadiusDp` | Google's radius | Zero or more. A negative value is ignored and Google's radius is used (the Android SDK refuses a negative radius). Confirm a custom radius in your Console review. |

### Validating a config

`GooglePay.validate` runs the Android SDK's own rules and resolves to a list of `{ field, message }`; an empty list means the config is acceptable. Use it to show inline errors. A checkout started with an invalid config is refused with `INVALID_CONFIG`, and the button stays hidden for one.

```ts
const issues = await GooglePay.validate(config);
// for example [{ field: 'totalPrice', message: '...' }]
```

Treat `field` as a label, not a stable key. `message` never echoes a value, so it is safe to log. A value the native types cannot hold, such as an unknown enum name, is reported the same way, under its field.

---

## Subscriptions

Set `merchantInitiated` to show the terms of charges your server makes later, without the shopper present. `transaction` still supplies the currency, the acquirer country and the transaction id, and its `totalPrice` is the amount due now. It may be `0.00` for a free first period.

```ts
const config: GooglePayCheckoutConfig = {
  merchantName: 'Your store',
  transaction: { totalPrice: '0.00', currencyCode: 'USD', countryCode: 'US' },
  merchantInitiated: {
    type: 'RECURRING',
    recurrenceItems: [
      {
        label: 'Premium plan, monthly',
        price: '25.00',
        recurrencePeriod: 'MONTH',
        billingInitialDateTime: '2030-02-01T00:00:00Z', // first billing after a free period
      },
    ],
    billingAgreement: 'Billed monthly until canceled.',
    managementUrl: 'https://example.com/account/subscriptions',
  },
};
```

Use `buttonStyle={{ type: 'SUBSCRIBE' }}` for a subscription. `RECURRING` is the only merchant-initiated type in this release.

| Field                                                               | Notes                                                                                                                                                                                           |
| ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `recurrenceItems[].label`                                           | Not blank, at most 100 characters.                                                                                                                                                              |
| `recurrenceItems[].price`                                           | Same format as `totalPrice`, above zero. Omit it exactly when `priceStatus` is `NOT_CURRENTLY_KNOWN`.                                                                                           |
| `recurrenceItems[].priceStatus`                                     | `FINAL` (default), `ESTIMATED` or `NOT_CURRENTLY_KNOWN`.                                                                                                                                        |
| `recurrenceItems[].recurrencePeriod`                                | `DAY`, `WEEK`, `MONTH` or `YEAR`. Required.                                                                                                                                                     |
| `recurrenceItems[].recurrencePeriodCount`                           | Bill every this many periods; at least 1, default 1.                                                                                                                                            |
| `recurrenceItems[].billingInitialDateTime` / `billingFinalDateTime` | RFC 3339 date-times with seconds, for example `2030-02-01T00:00:00Z`. The last billing is not before the first.                                                                                 |
| `billingAgreement`                                                  | Cancellation and billing terms shown in the sheet, at most 300 characters.                                                                                                                      |
| `managementUrl`                                                     | `https`, with no trailing slash, query, fragment, user name or password. Google rejects a domain without a public suffix, such as `.example` or `localhost`.                                    |
| `introductoryPeriod`                                                | `{ label, totalPrice, endDateTime, startDateTime? }`: a first period with its own price (may be `0.00`). Every recurrence item then needs a `billingInitialDateTime` at or after `endDateTime`. |

With `merchantInitiated`, `transaction.countryCode` is required, and `checkoutOption` and a non-`FINAL` `totalPriceStatus` are not allowed. `validate` reports every broken rule.

The SDK only declares the terms. Your server makes the later charges; see [After the token: your server](#after-the-token-your-server).

---

## Handling results

`GooglePay.addResultListener` delivers one result per checkout, and only Google Pay results. No result is published after `GooglePay.cancel()`.

| `status`    | When                                      | What to do                                       |
| ----------- | ----------------------------------------- | ------------------------------------------------ |
| `completed` | A card was tokenized                      | Send `token` and `googlePayType` to your server. |
| `canceled`  | The shopper closed the sheet              | Keep the button; nothing else.                   |
| `failed`    | See [Errors](#errors-and-troubleshooting) | Branch on `errorCode` and show your own text.    |

`completed` (`GooglePayCompletedResult`):

| Field                                                 | Notes                                                                                                                                                                                    |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `token`                                               | The Spreedly payment method token.                                                                                                                                                       |
| `paymentMethodType`                                   | `google_pay`.                                                                                                                                                                            |
| `googlePayType`                                       | How Spreedly saw the card: `TOKENIZED_CARD` (device token with a cryptogram) or `NON_TOKENIZED_CARD` (card on file). A string that may be absent or hold another value.                  |
| `cardType`, `lastFourDigits`                          | What Spreedly stored, for example `visa`.                                                                                                                                                |
| `googlePayCardNetwork`, `googlePayLastFour`           | What Google reported. Do not show the network name to the shopper as it is; see [Branding](#branding).                                                                                   |
| `googlePayCardFundingSource`                          | Google's `cardFundingSource`. Treat a missing or unknown value as unknown.                                                                                                               |
| `googlePayAssuranceDetails`                           | `{ accountVerified, cardHolderAuthenticated }`, with `assuranceDetailsRequired`, when Google sent both answers. Decide with your own risk checks whether to step up.                     |
| `googlePayBillingAddress`, `googlePayShippingAddress` | `GooglePayAddress`: `name`, `address1` to `address3`, `locality`, `administrativeArea`, `postalCode`, `countryCode`, `sortingCode`, `iso3166AdministrativeArea`. Present when requested. |
| `googlePayEmail`                                      | Present with `emailRequired`.                                                                                                                                                            |

`failed` (`GooglePayFailedResult`) has `errorCode`, `message` (for your logs, never for shoppers), and, when known, `httpStatus` (the Spreedly call's HTTP status) and `statusCode` (Google's numeric status). Neither number carries request data or the token.

### Checkout notifications

To react while the sheet is still open, add a checkout listener. It is for display only; the final result still arrives on the result listener.

```ts
const subscription = GooglePay.addCheckoutListener({
  onPaymentAuthorized: (summary) => {
    // summary.cardNetwork, summary.last4: never the token
    showNote(`Approved: card ending ${summary.last4 ?? 'unknown'}`);
  },
  onAttemptFailed: (failure) => {
    // failure.code: TOKENIZE_FAILED or TOKENIZE_TIMEOUT; failure.httpStatus when Spreedly answered with one
    const startAgain = [401, 402, 406].includes(failure.httpStatus ?? 0);
    showNote(
      startAgain
        ? 'Payment failed. Close the sheet and start again.'
        : 'Payment failed. The sheet stays open for another attempt.'
    );
  },
});
```

- **HTTP 401, 402 or 406:** another card in the same sheet sends the same credentials and cannot succeed, so tell the shopper to close the sheet and start again. Google's sheet shows "close this window and start again". HTTP 401 is the status the Android SDK has seen when Enhanced Security rejects a reused signed set (Spreedly's tokenization page does not name it); 402 means the account is inactive; 406 means the request was blocked.
- **Any other failure** (for example HTTP 422, an HTTP 5xx or a timeout): the sheet stays open for another attempt. After a timeout or a 5xx, Spreedly may still have created a payment method your app never receives, so match tokens to your own order on your server.
- No new notification is queued once the checkout has ended, but one queued earlier can still arrive.

---

## After the token: your server

1. **Create the transaction on your server** with the token. Use the `totalPrice` and `currencyCode` from your own order, not values sent by the app; Google requires them to match what you authorize.
2. **3DS follows `googlePayType`.** A `TOKENIZED_CARD` already carries authentication; do not request 3DS. A `NON_TOKENIZED_CARD` may need a step-up depending on region and gateway: use Global 3DS by sending `sca_provider_key` with the purchase (see the [3DS guide](3ds_guide.md)). Spreedly refuses gateway-specific 3DS (`attempt_3dsecure`) for Google Pay. To avoid 3DS entirely, allow only `CRYPTOGRAM_3DS`; shoppers whose card is not on their device then cannot pay with Google Pay.
3. **Retain the payment method** from your server (`retain_on_success: true` or `PUT /v1/payment_methods/<token>/retain`) if you will charge it again. Without a retained token there is nothing to charge later.
4. **Subscriptions:** send Spreedly's [stored credential](https://developer.spreedly.com/docs/stored-credentials) fields on every transaction. The first charge (shopper present) uses `stored_credential_initiator: "cardholder"` and a `stored_credential_reason_type`; later charges use `"merchant"` and the same reason type.

Data Google returns may be used only for the current transaction unless the shopper gives separate consent.

---

## Starting the checkout yourself

`GooglePay.startCheckout(config)` opens the sheet without `GooglePayButton`. Google's brand rules and Console review require Google's own Pay button wherever Google Pay is offered, so call it only from a tap on Google's button, never from a custom button, menu item or other control. Prefer `GooglePayButton`, which draws Google's button for you.

It resolves `true` when the sheet is opening and `false` when a checkout is already running (including after `cancel()` until the shopper closes that sheet), the SDK is not initialized, the config was refused, or the sheet could not open. It rejects with `E_INVALID_CONFIG` for a value the native types cannot hold, with `E_NO_ACTIVITY` when there is no foreground Activity, and with `E_GOOGLE_PAY_CHECKOUT` for any other native error (the message is sanitized).

`GooglePay.cancel()` ends a running checkout without a result. What happens next depends on when you call it:

| When `cancel()` runs   | Google's sheet                                                                                     | A new `startCheckout`                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Before the sheet is up | Never opens                                                                                        | Refused for about 10 seconds (up to about 30 if the sheet host already started) |
| With the sheet up      | Stays until the shopper closes it; a card confirmed there shows "start again" and is not tokenized | Refused until the shopper closes the sheet                                      |

`GooglePay.isAvailable(config)` resolves whether Google says the shopper can pay, for example to decide whether to show a Google Pay section at all. It resolves `false` for an invalid config, a failed or slow (over 10 seconds) query to Google, or when there is no foreground Activity.

---

## Google Pay in Express Checkout

Core's Express Checkout payment sheet can show Google's Pay button in a row above the card form, followed by an "or pay with card" divider. Pass it with `googlePayWalletButton()`:

```tsx
import { Platform } from 'react-native';
import { SpreedlyCore } from '@spreedly/react-native-checkout';
import { googlePayWalletButton } from '@spreedly/react-native-checkout-google-pay';

SpreedlyCore.paymentBottomSheet({
  // Android only: iOS ignores walletButtons.
  walletButtons:
    Platform.OS === 'android'
      ? [googlePayWalletButton(config, { theme: 'DARK', type: 'BUY' })]
      : [],
  walletDividerLabel: 'or pay with card', // optional: your own, localized text
});
```

- The sheet shows the button only when Google says the shopper can pay with `config` (an invalid config counts as unavailable; a button that does not answer within 10 seconds is hidden). With nothing available, the row and divider are hidden and the sheet is the card form alone.
- Without this package, or with no `walletButtons`, the sheet is the card form alone; core does not depend on the Google Pay package.
- **Results:** a Google Pay payment closes the sheet and arrives on `SpreedlyEventTypes.PAYMENT_BOTTOM_SHEET_RESULT` like a card payment: `completed` with the token and `paymentMethodType: 'google_pay'`. `GooglePay.addResultListener` receives it too, with the Google Pay fields of [`completed`](#handling-results) (`googlePayType`, addresses, email, assurance details). Handle each payment once, for example by ignoring `google_pay` results in the sheet listener.
- A shopper who cancels Google Pay stays in the sheet with the card form open, and the sheet listener gets no `canceled` for it (`GooglePay.addResultListener` still does). A Google Pay failure also keeps the sheet open: the sheet listener gets `failed` with `errorType: 'UNKNOWN_ERROR'`, the same as a card validation error, and `GooglePay.addResultListener` gets the Google Pay `errorCode`.
- In-sheet notifications (`GooglePay.addCheckoutListener`) work as for `GooglePayButton`. Initialize the SDK again with fresh auth parameters after each completed payment, card or Google Pay.
- The button is Google's own: the [branding](#branding) and Console rules apply to every screen that shows the sheet.

---

## API reference

### `GooglePayButton` props

| Prop                   | Type                                           | Notes                                                                                                                                           |
| ---------------------- | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `checkoutConfig`       | `GooglePayCheckoutConfig`                      | Required.                                                                                                                                       |
| `buttonStyle`          | `GooglePayButtonStyle`                         | Theme, type and corner radius.                                                                                                                  |
| `style`                | `StyleProp<ViewStyle>`                         | Width and margins. The height is managed for you.                                                                                               |
| `onReady`              | `() => void`                                   | Google said the shopper can pay and the button is shown.                                                                                        |
| `onUnavailable`        | `(reason: GooglePayUnavailableReason) => void` | The button is hidden: `INVALID_CONFIG`, `NOT_READY`, `PLAY_ERROR` or `TIMEOUT`. The shopper sees no error.                                      |
| `onTapped`             | `() => void`                                   | The shopper tapped, before the checkout starts.                                                                                                 |
| `onCheckoutNotStarted` | `() => void`                                   | The tap did not open the sheet: a checkout is already running, the SDK is not initialized, the config was refused, or the sheet could not open. |
| `testID`               | `string`                                       |                                                                                                                                                 |

On iOS the component renders nothing.

### `GooglePay`

| Method                                                                    | Returns                           | Notes                                                                                                                         |
| ------------------------------------------------------------------------- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `GooglePay.initialize()`                                                  | `void`                            | Starts collecting results from the initialized SDK. The button and `startCheckout` also do this.                              |
| `GooglePay.validate(config)`                                              | `Promise<GooglePayConfigIssue[]>` | The SDK's validation issues.                                                                                                  |
| `GooglePay.isAvailable(config)`                                           | `Promise<boolean>`                | Whether Google says the shopper can pay.                                                                                      |
| `GooglePay.startCheckout(config)`                                         | `Promise<boolean>`                | Opens the sheet. Only from a tap on Google's button.                                                                          |
| `GooglePay.cancel()`                                                      | `void`                            | Releases a running checkout without a result. Google's sheet cannot be closed from the app.                                   |
| `GooglePay.addResultListener(listener)`                                   | `GooglePayEventSubscription`      | `completed`, `failed` or `canceled`.                                                                                          |
| `GooglePay.addCheckoutListener({ onPaymentAuthorized, onAttemptFailed })` | `GooglePayEventSubscription`      | In-sheet notifications.                                                                                                       |
| `GooglePay.removeAllListeners()`                                          | `void`                            | Removes every Google Pay listener.                                                                                            |
| `GooglePay.cleanup()`                                                     | `void`                            | Stops collecting results. A later button or `startCheckout` starts again.                                                     |
| `googlePayWalletButton(config, buttonStyle?)`                             | `GooglePayWalletButtonDescriptor` | Google Pay for `walletButtons` of `SpreedlyCore.paymentBottomSheet`. See [Express Checkout](#google-pay-in-express-checkout). |

On iOS, `validate` resolves `[]`, `isAvailable` and `startCheckout` resolve `false`, listeners never fire, and the other calls do nothing.

All types (`GooglePayCheckoutConfig`, `GooglePayPaymentResult`, `GooglePayErrorCode` and the rest) are exported from `@spreedly/react-native-checkout-google-pay`.

---

## Testing

1. Join Google's [test card suite](https://developers.google.com/pay/api/android/guides/resources/test-card-suite) group with your test Google account, so test cards appear in the sheet. The device needs Google Play services and that account signed in.
2. Keep `environment: 'TEST'`. Test tokens are not chargeable.
3. Test both `PAN_ONLY` and `CRYPTOGRAM_3DS` cards and handle both `googlePayType` values on your server.
4. To check a real card against a Spreedly sandbox, use `PRODUCTION` with `testCardNumber` set to a test card number Spreedly recognizes, in a debuggable build. Spreedly uses it in place of the decrypted card, so no real card data reaches the sandbox gateway. Never use it with Google's test card suite.
5. Cancel the sheet by every gesture, rotate the device with the sheet open, background the app, and test on a device without Google Pay: the button must be absent and nothing must crash.
6. Test on a physical Android device before you go live. An emulator works only with Play services and a signed-in Google account.

---

## Going live

Google approves each merchant Android app, not the SDK.

1. Test against `TEST` until the checks above pass, then run Google's [integration checklist](https://developers.google.com/pay/api/android/guides/test-and-deploy/integration-checklist).
2. In the [Google Pay & Wallet Console](https://pay.google.com/business/console), complete the business profile and accept the Google Pay API Terms of Service and Acceptable Use Policy.
3. Under your Android app (published on Google Play, any track), choose the **Gateway** integration type and upload screenshots of every screen where the Google Pay button appears, through the sheet and your confirmation screen.
4. When the status is **Active**, switch to `environment: 'PRODUCTION'`, use your Spreedly production environment key, remove any `testCardNumber`, and sign with the release key registered on Google Play. A package name or signing mismatch fails with `INVALID_CONFIG` (Google's status 10).
5. Confirm every gateway you route or fail over to accepts Google Pay, and Google Pay stored credentials for subscriptions.
6. Run a real card for a small amount against your production gateway, then void or refund it.
7. Add Google Pay to your Play Data safety disclosure: Google's encrypted payload, and the email, addresses and metadata you request, go to Spreedly over TLS. See the [Android Data Safety guide](android_data_safety_guide.md#google-pay-optional-package).

Any new screen that shows the Google Pay button needs Console approval before release.

---

## Branding

- Show Google's button through `GooglePayButton`, and only start a checkout from it. Do not draw your own Google Pay button.
- Font, colors and padding inside the button cannot be changed; only `theme`, `type` and `cornerRadiusDp`.
- Place the button next to the total, as the first way to pay, and keep a card form for shoppers who cannot use Google Pay.
- Google asks that you do not show `googlePayCardNetwork` or `summary.cardNetwork` to the shopper as it is; write your own receipt text.

---

## Data handling

- The billing and delivery addresses, the email and the card summary are personal data. The SDK never logs them; do not log them in your app either.
- `metadata` is stored with the payment method and returned in API responses. Never put card data (number, CVV, expiry), tokens, passwords or other secrets, or personal data (names, emails, phone numbers, addresses) in it. Use your own IDs, such as an order ID.
- Log `failed.message` for support, but do not show it to shoppers.

---

## iOS behavior

Google Pay is Android only and is not available on iOS. Installing the package is safe in a cross-platform app:

- Autolinking skips iOS: no pod is added and nothing changes in your Podfile.
- No Google Pay native code is generated or compiled for iOS. The package's codegen specs are Android-only files (`*.android.ts`), so iOS codegen produces only React Native's empty placeholder files for the `SpreedlyGooglePay` library, with no module or component in them.
- `GooglePayButton` renders nothing.
- `GooglePay.validate` resolves `[]`, `isAvailable` and `startCheckout` resolve `false`, listeners never fire, and `initialize`, `cancel` and `cleanup` do nothing.

Gate your Google Pay UI on `Platform.OS === 'android'`, and offer iOS shoppers another payment method such as the card form.

---

## Limitations

- Android only; see [iOS behavior](#ios-behavior).
- `RECURRING` is the only merchant-initiated type. Google's `tokenUpdateUrl` is not supported.
- The Express Checkout wallet row is Android only; on iOS `walletButtons` is ignored. The embedded `PaymentBottomSheet` component does not take wallet buttons; use `SpreedlyCore.paymentBottomSheet`.
- One checkout runs at a time. If the process is killed with the sheet open, no result is published; keep order state on your server.

---

## Example app

The **Google Pay** screen of the example app (shown on Android only) mirrors the Android SDK sample: every control maps to one config field, the SDK's validation messages show inline, and Google's branded button appears only when the config is valid and Google says the shopper can pay. A tap freezes the form, so an edit during checkout cannot change the purchase. After tokenizing, the sample makes a purchase through the demo backend, runs a 3DS challenge for a pending purchase, and retains the payment method when **Retain** is on. Under Google's button, **Express checkout (bottom sheet)** opens the payment sheet with the same Google Pay button in its wallet row.

On the **Payment Bottom Sheet** screen (Android), the **Wallet buttons** section has a **Google Pay button** switch that decides whether the sheet shows Google Pay above the card form.

---

## Errors and troubleshooting

`failed.errorCode`:

| `errorCode`           | Meaning                                                                                                                                                       |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `INVALID_CONFIG`      | The config failed validation and nothing was shown, or Google returned status 10 after the sheet opened (Console, package name or signing mismatch).          |
| `SDK_NOT_INITIALIZED` | `initSdk` had not completed. Usually not delivered: `startCheckout` resolves `false` instead.                                                                 |
| `PLAY_SERVICES`       | Google Play services is missing, disabled or too old.                                                                                                         |
| `SHEET_ERROR`         | The sheet ended with an error or returned no data.                                                                                                            |
| `TOKENIZE_FAILED`     | Spreedly could not create the payment method.                                                                                                                 |
| `TOKENIZE_TIMEOUT`    | The shopper closed the sheet after an attempt ran out of time (20 seconds). Spreedly may still have created a payment method, so a retry creates another one. |
| `UNKNOWN`             | A failure without a Google Pay code.                                                                                                                          |

A dismissed sheet arrives as `canceled`, never as a `failed` result, so `GooglePayErrorCode`'s `CANCELED` value is not delivered as a `failed.errorCode`.

| Symptom                                    | Check                                                                                                                                       |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| No button on Android                       | `onUnavailable`'s reason. `INVALID_CONFIG`: run `validate`. `NOT_READY`: Google says this device or account cannot pay with these settings. |
| No button on iOS                           | Expected: Google Pay is Android only.                                                                                                       |
| "Google Pay requires a Google account"     | Sign in to a Google account on the device or emulator.                                                                                      |
| `startCheckout` resolves `false`           | A checkout is still running (including after `cancel()` until the sheet closes), the SDK is not initialized, or the config was refused.     |
| The second checkout fails to tokenize      | Call `initSdk` again with fresh auth parameters before each checkout.                                                                       |
| `INVALID_CONFIG` only in production builds | A `testCardNumber` is set (refused when not debuggable), or the Console package name or signing certificate does not match.                 |
| Gradle cannot resolve `checkout-googlepay` | Check `GITHUB_USERNAME` / `GITHUB_TOKEN`, and that the Android SDK version in use includes the Google Pay module.                           |
