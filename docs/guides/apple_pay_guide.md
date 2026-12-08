# Apple Pay Integration Guide (iOS only)

Accept Apple Pay with `@spreedly/react-native-checkout-apple-pay`. The package wraps the `SpreedlyApplePay` module of the Spreedly iOS SDK. The SDK draws Apple's official button and presents Apple's sheet. It vaults the authorized payment with Spreedly while the sheet is open, waits for **your server** to charge it, and only then completes the sheet. The shopper sees success only once the money has moved.

> **iOS only.** Apple Pay uses Apple's PassKit framework and ships only in the Spreedly iOS SDK. On Android the package is a safe no-op: availability is `unsupported` and the components render nothing. For Android wallets, see the Google Pay package.

Complete core setup first: [Integration guide](integration_guide.md) (`initSdk`, Podfile).

## Table of contents

- [How it works](#how-it-works)
- [Prerequisites](#prerequisites)
- [Install](#install)
- [Configure your app](#configure-your-app)
- [Quick start](#quick-start)
- [Charge in processPayment](#charge-in-processpayment)
- [Signed auth for each attempt](#signed-auth-for-each-attempt)
- [Optional: prepareForPresentation](#optional-prepareforpresentation)
- [Handling results](#handling-results)
- [Apple Pay in the card drop-in](#apple-pay-in-the-card-drop-in)
- [Subscriptions](#subscriptions)
- [Availability and the Set Up button](#availability-and-the-set-up-button)
- [Configuration reference](#configuration-reference)
- [API reference](#api-reference)
- [Testing](#testing)
- [Production checklist](#production-checklist)
- [Privacy and data handling](#privacy-and-data-handling)
- [Android behavior](#android-behavior)
- [Limitations](#limitations)
- [Troubleshooting](#troubleshooting)
- [Example app](#example-app)

---

## How it works

You build four parts, two on your server and two in your app:

| Part                              | Where           | Job                                                                                                                  |
| --------------------------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| Signed auth endpoint              | **Your server** | Mints Spreedly signed auth: once for `SpreedlyCore.initSdk`, and again for every Apple Pay attempt                   |
| Charge endpoint                   | **Your server** | Runs purchase (or authorize) on the Spreedly payment method token and answers charged, declined or unknown           |
| Apple Pay button or drop-in row   | **Your app**    | `<ApplePayButton>` (or `ApplePay.setDropInWallet`) with a configuration, an order, `signedAuth` and `processPayment` |
| `signedAuth` and `processPayment` | **Your app**    | Call your two endpoints. Both are required; Apple's sheet waits for `processPayment`'s answer                        |

One successful payment goes like this:

1. Your app gets signed auth from your server and calls `SpreedlyCore.initSdk`, the same as for cards.
2. The button checks Wallet and shows Apple's button, or nothing.
3. The shopper taps. Your optional `prepareForPresentation` runs once. Apple's sheet opens and the shopper authorizes with Face ID, Touch ID or passcode.
4. Your `signedAuth` returns fresh signed auth for this attempt, and the SDK vaults the payment with Spreedly **while the sheet is open**.
5. Your `processPayment` receives the Spreedly token, and your server charges it.
6. The sheet shows success or failure. `onPaymentResult` receives the result.

---

## Prerequisites

| You need                                                                                                                                                                                                            | Where                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| An **Apple Pay Merchant ID** (e.g. `merchant.com.example.store`)                                                                                                                                                    | Apple Developer → Identifiers → Merchant IDs                                |
| An **Apple Pay Payment Processing Certificate** created from a Spreedly CSR and uploaded to the **same Spreedly environment** as the `environmentKey` your app uses (your production environment for live payments) | [Spreedly's Apple Pay guide](https://developer.spreedly.com/docs/apple-pay) |
| The **Apple Pay capability** on your app target, with that Merchant ID ticked                                                                                                                                       | Xcode → target → Signing & Capabilities                                     |
| A server endpoint that mints signed auth (for `initSdk` and for each Apple Pay attempt), and one that charges a Spreedly token                                                                                      | [Integration guide](integration_guide.md)                                   |
| iOS **16.0+**, **Xcode 27.0+** and React Native **0.79+**. Core pins the Spreedly iOS SDK release that includes `SpreedlyApplePay`                                                                                  | —                                                                           |
| A **physical device** with an Apple sandbox tester for end-to-end tests. The Simulator can show the sheet but never returns a payment token                                                                         | App Store Connect → Sandbox                                                 |

Track the processing certificate's expiry date. Renew it from a fresh Spreedly CSR before it expires, or Apple Pay payments stop vaulting.

---

## Install

```bash
yarn add @spreedly/react-native-checkout @spreedly/react-native-checkout-apple-pay
cd ios && pod install
```

Keep the Apple Pay package on the same version as core (lock-step). Your Podfile needs the core setup from the [Integration guide](integration_guide.md) (`platform :ios, '16.0'`, `init_spreedly_checkout_pods()` and `spreedly_post_install(installer)`), with access to the Spreedly iOS SDK repository like the other Spreedly pods. `pod install` then adds the `SpreedlyApplePay` pod automatically: `init_spreedly_checkout_pods()` detects the installed package. Nothing is added on Android.

You don't need Swift Package Manager: core installs `SpreedlyApplePay` through CocoaPods from the same Spreedly iOS SDK release as the other Spreedly pods. The package works with both the New Architecture (the default in React Native 0.79) and the legacy architecture.

---

## Configure your app

No `Info.plist` keys are needed. Turn on the capability:

1. In Xcode, select your app target → **Signing & Capabilities** → **+ Capability** → **Apple Pay**.
2. Tick your Merchant ID.

Xcode adds this entitlement. Its value must contain the Merchant ID you pass as `merchantIdentifier`:

```xml
<key>com.apple.developer.in-app-payments</key>
<array>
    <string>merchant.com.example.store</string>
</array>
```

If you sign manually, regenerate your provisioning profiles after enabling the capability, or the sheet won't open.

---

## Quick start

```tsx
import {
  ApplePayButton,
  type ApplePayConfiguration,
  type ApplePayOrder,
} from '@spreedly/react-native-checkout-apple-pay';

const configuration: ApplePayConfiguration = {
  merchantIdentifier: 'merchant.com.example.store',
  countryCode: 'US',
  currencyCode: 'USD',
  supportedNetworks: ['visa', 'masterCard', 'amex', 'discover'], // what your gateway accepts
  requiredBillingContactFields: ['postalAddress', 'name'],
  buttonType: 'checkout',
};

const order: ApplePayOrder = {
  type: 'oneTime',
  label: 'Your Store',
  amount: '19.99',
};

export function Checkout() {
  return (
    <ApplePayButton
      style={{ height: 48 }}
      configuration={configuration}
      order={order}
      signedAuth={async () => {
        // Fresh signed auth from your server for this attempt (a new nonce every time).
        const auth = await yourServer.spreedlySignedAuth();
        return {
          environmentKey: auth.environmentKey, // same key as SpreedlyCore.initSdk
          certificateToken: auth.certificateToken,
          nonce: auth.nonce,
          signature: auth.signature,
          timestamp: auth.timestamp,
        };
      }}
      processPayment={async (authorization) => {
        // Your server runs purchase with the token and the amount from its own order.
        const charged = await yourServer.charge(
          authorization.paymentMethodToken
        );
        return charged
          ? { status: 'approved' }
          : { status: 'declined', message: 'Your card was declined.' };
      }}
      onPaymentResult={(result) => {
        // Also handle 'pending' and 'failed': see "Handling results".
        if (result.status === 'completed') showReceipt();
      }}
    />
  );
}
```

Amounts are **decimal strings** (`'19.99'`), never numbers, so no precision is lost. Your server should charge the same total.

The button takes the width its parent gives it. Inside a parent with `alignItems: 'center'`, it has width 0 and you see nothing, so give it a width, for example `style={{ height: 48, alignSelf: 'stretch' }}`.

---

## Charge in processPayment

`processPayment` is required. The SDK never charges the card: purchase needs your Spreedly server credentials, which must never be in the app.

| You return                                           | Apple's sheet                                                                  | Result                                                |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- |
| `{ status: 'approved' }`                             | Success                                                                        | `completed`, with the token                           |
| `{ status: 'declined', message }`                    | Failure; the shopper can try another card                                      | `failed`; your message is in `failureDetails.message` |
| `{ status: 'declined', message, errors }`            | Failure; the sheet marks the field and the shopper can change it and pay again | `failed`                                              |
| `{ status: 'statusUnknown' }`, or you throw / reject | Closes, so the shopper can't pay twice                                         | `failed` with `isStatusUnknown: true`                 |

Return `declined` only when your server **knows** the charge failed. If you can't tell (for example, the connection dropped), return `statusUnknown` or throw.

**Mark the field to fix.** For example, when you don't deliver to an address:

```ts
return {
  status: 'declined',
  message: "We don't deliver to this address.",
  errors: [
    { type: 'shippingAddressUnserviceable', message: "We don't deliver here" },
  ],
};
```

Other field errors:

| Error                                                   | Use it when                         |
| ------------------------------------------------------- | ----------------------------------- |
| `{ type: 'shippingAddressInvalid', key: 'postalCode' }` | One shipping address field is wrong |
| `{ type: 'billingAddressInvalid', key: 'postalCode' }`  | One billing address field is wrong  |
| `{ type: 'contactInvalid', field: 'emailAddress' }`     | A contact field is wrong            |

A field error only helps when the sheet collects that field, so also add it to `requiredBillingContactFields` or `requiredShippingContactFields`.

**Saving the card without charging** (free trial, card on file): retain the payment method on your server and return `approved`.

**Charge without Spreedly 3DS.** Apple Pay already authenticated the shopper (Face ID, Touch ID or passcode), and Spreedly 3DS works with credit cards only. Run a plain purchase (or authorize) on the token, not a Spreedly 3DS (`sca_provider_key`) purchase.

**Two timers.**

| Timer                                   | Set by | When it runs out                                                                                                             |
| --------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| Apple's sheet, about 30 s after Face ID | Apple  | Apple closes the sheet ("Payment Not Completed"). Your charge may still be running: you get `pending`, then the final result |
| `processPaymentTimeout`, default 120 s  | You    | The SDK stops waiting and reports `failed` + `isStatusUnknown`                                                               |

Keep your server's charge well under 20 seconds, and make it idempotent (for example, keyed by order ID).

---

## Signed auth for each attempt

`signedAuth` is required. Spreedly's signed auth works for one request only, so the SDK asks for fresh auth **for every Apple Pay attempt**:

- It runs after the shopper authorizes and before the payment is vaulted, **once per attempt**, including a retry in the same sheet (for example after a decline).
- Return the same fields your server mints for `SpreedlyCore.initSdk`: `environmentKey` (the **same** key as `initSdk`), `certificateToken`, `nonce`, `signature`, `timestamp`, and optionally `forterSiteId`. Use a **new nonce** every time; the `initSdk` nonce is refused.
- It signs only this Apple Pay request. It doesn't replace the `initSdk` auth, so the card form in the drop-in keeps its own unused auth.
- If it throws, rejects, returns a missing field or another environment key, or doesn't answer within **30 seconds**, that attempt fails **without being sent**, and Apple's sheet stays open so the shopper can try again.

```ts
signedAuth: async () => {
  // A new call to your server every time: new nonce, same environment key. Never log these values.
  const auth = await yourServer.spreedlySignedAuth();
  return {
    environmentKey: auth.environmentKey,
    certificateToken: auth.certificateToken,
    nonce: auth.nonce,
    signature: auth.signature,
    timestamp: auth.timestamp,
    forterSiteId: auth.forterSiteId, // optional
  };
},
```

---

## Optional: prepareForPresentation

`prepareForPresentation` runs **once per tap**, before Apple's sheet opens. Use it to finish setup first, for example to call `SpreedlyCore.initSdk` if you haven't yet:

```tsx
prepareForPresentation={async () => {
  if (await SpreedlyCore.isSdkInitialized()) return true;
  return initSpreedlyWithFreshAuth(); // your initSdk call; resolve false if it fails
}}
```

Resolve `true` to open the sheet. If it resolves `false` or rejects, the sheet doesn't open and the result is `canceled`. If it doesn't answer within 30 seconds, the result is `failed`. `ApplePay.setDropInWallet` accepts the same option.

---

## Handling results

`onPaymentResult` receives `ApplePayPaymentResult`. It has the same shape as core's `FinalPaymentResult`:

| `status`    | Meaning                                                                   | What to do                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `pending`   | Apple's sheet closed while your charge was still running. **Not final**   | Cover the checkout with a blocking overlay and the text "Your payment is still being processed. Please don't pay again." until the final result |
| `completed` | Your `processPayment` approved                                            | Show the receipt. `token` is the Spreedly payment method token                                                                                  |
| `failed`    | Declined, or failed before the charge (`failureDetails.message` says why) | If `isStatusUnknown`, check the order on your server and **don't ask the shopper to pay again**. Otherwise let them retry                       |
| `canceled`  | The shopper closed the sheet before authorizing                           | Nothing was sent anywhere                                                                                                                       |

Keep `<ApplePayButton>` mounted until the final result. If it unmounts or its configuration changes mid-payment, the running payment still completes with your `processPayment` answer, but results after unmount have nowhere to go. Configuration changes are applied after the final result.

When the sheet closes after authorization but before your `processPayment` started, the result is `failed` with "The Apple Pay sheet closed before the payment was sent. Nothing was charged; the shopper can try again." Your `processPayment` is never called in that case.

Core's `mapPaymentResult` understands these results too. It maps `pending` to `{ kind: 'pending' }`, and a status-unknown failure to `{ kind: 'failed', statusUnknown: true }`.

---

## Apple Pay in the card drop-in

Show Apple Pay at the top of Spreedly's card drop-in, above an "or pay with card" divider. This works for both the modal `SpreedlyCore.paymentBottomSheet()` and the embedded `<PaymentBottomSheet>`:

```ts
import { ApplePay } from '@spreedly/react-native-checkout-apple-pay';
import { SpreedlyCore } from '@spreedly/react-native-checkout';

// Register the row before you open the sheet.
const issues = await ApplePay.setDropInWallet({
  configuration,
  order,
  signedAuth: fetchSignedAuthFromYourServer, // required, fresh for every attempt
  processPayment: chargeOnYourServer, // required
  prepareForPresentation, // optional
  onPaymentResult: (result) => handleApplePayResult(result),
});
if (issues.length > 0) {
  // No Apple Pay row was added; the sheet shows the card form only.
  console.warn(issues.map((issue) => `${issue.field}: ${issue.message}`));
}

SpreedlyCore.paymentBottomSheet({
  walletDividerLabel: 'or pay with card', // optional; defaults to the SDK's text
  dismissOnWalletButtonSuccess: true, // default
});
```

- The Apple Pay row is hidden when Apple Pay is unavailable or the device is blocked.
- **Apple Pay results always arrive on `onPaymentResult`** of `setDropInWallet` (modal and embedded drop-in), including `pending`, `canceled` and `failed`.
- In the modal sheet, Apple Pay behaves like the native drop-in:
  - `pending`: the sheet stays open, shows "still processing" and can't be swiped away. `onPaymentBottomSheetResult` receives `pending`.
  - `completed`: `onPaymentBottomSheetResult` receives it with **`isWalletPayment: true`** (also on `mapPaymentResult`'s `success` outcome), and the sheet closes (unless `dismissOnWalletButtonSuccess: false`). Your `processPayment` already charged it: if your sheet listener charges `success` card tokens, **skip results with `isWalletPayment`**, or you'll charge twice:

    ```ts
    const mapped = mapPaymentResult(result);
    if (mapped.kind === 'success' && !mapped.isWalletPayment) {
      await chargeCardOnYourServer(mapped.token); // card payments only
    }
    ```

  - `canceled` (the shopper closed Apple's sheet) or `failed`: the drop-in **stays open**, so the shopper can try again or pay by card below. These are not sent to `onPaymentBottomSheetResult`, so a listener there never mistakes them for the sheet closing.

- Card results in the drop-in behave exactly as before.
- On the embedded `<PaymentBottomSheet>`, set the divider text with the `walletDividerLabel` prop. Apple Pay results from its row arrive only on `setDropInWallet`'s `onPaymentResult`.
- `ApplePay.updateDropInWalletOrder(order)` updates the total, for example after the cart changes.
- Call `ApplePay.clearDropInWallet()` to remove the row, for example when the checkout screen unmounts.
- `setDropInWallet` resolves a list of shape issues. When the list is not empty, no row is registered. While an Apple Pay payment from the row is running, `setDropInWallet` returns an issue instead of replacing the row, and `clearDropInWallet` removes it after the final result.

---

## Subscriptions

```ts
const order: ApplePayOrder = {
  type: 'recurring',
  paymentDescription: 'Pro Plan subscription',
  regularBilling: { label: 'Pro Plan', amount: '9.99', intervalUnit: 'month' },
  trialBilling: {
    label: 'Free trial',
    amount: '0',
    intervalUnit: 'day',
    intervalCount: 7,
  },
  managementURL: 'https://yourstore.example/account/subscription',
  tokenNotificationURL: 'https://yourstore.example/apple-pay/token-updates', // optional
  billingAgreement: "You'll be charged USD 9.99 every month until you cancel.", // optional
};
const configuration = {
  ...baseConfiguration,
  buttonType: 'subscribe' as const,
};
```

- `intervalUnit` is `'minute'`, `'hour'`, `'day'`, `'month'` (default) or `'year'`, and `intervalCount` defaults to `1`.
- **Use days, not weeks.** Apple Pay refuses week units. Express a week as `intervalUnit: 'day'` with `intervalCount: 7`.
- `managementURL` is required: a page on your site where the shopper can view, change or cancel the subscription. Apple links to it from the sheet and from Wallet.
- Dates (`startDate`, `endDate`) are ISO-8601 strings.
- Inside `processPayment`, `authorization.isMerchantToken` tells you whether Apple issued a **merchant token**, which can be charged for renewals. A **device token** may be declined for merchant-initiated renewals, so you might decline it: `{ status: 'declined', message: "This card can't be used for subscriptions." }`.
- Completed results also carry `isApplePayMerchantToken` and `applePayMerchantTokenIdentifier`.

On your server, charge renewals with stored-credential fields:

- the first charge: `stored_credential_initiator: cardholder`, `stored_credential_reason_type: recurring`
- each renewal: `merchant` / `recurring`

Retain the payment method, and do **not** send `attempt_3dsecure` for Apple Pay. See Spreedly's [Stored Credentials guide](https://developer.spreedly.com/docs/stored-credentials).

---

## Availability and the Set Up button

```ts
const availability = await ApplePay.getAvailability(configuration); // 'ready' | 'needsSetup' | 'unsupported'
const anyCard = await ApplePay.getAvailabilityForNetworks(); // SDK default networks
ApplePay.openWalletSetup(); // opens Wallet's add-card flow
ApplePay.refreshAvailability(); // re-check every mounted Apple Pay button now
```

On a payment-settings screen, use the standalone **Set Up Apple Pay** button. It shows only when Apple Pay works but Wallet has no eligible card:

```tsx
<ApplePaySetUpButton
  supportedNetworks={['visa', 'masterCard']}
  style={{ height: 44 }}
/>
```

The buttons collapse to height 0 while hidden, and they re-check Wallet when the app becomes active. `emptyWalletBehavior: 'hide'` hides the Pay button when Wallet has no eligible card. Apple's guidelines recommend the default (`showPayButton`).

---

## Configuration reference

| Property                                                         | Default                                       | Notes                                                                                                                                                                                         |
| ---------------------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `merchantIdentifier`                                             | —                                             | Required. Your Apple Pay Merchant ID                                                                                                                                                          |
| `countryCode`                                                    | —                                             | Required. 2-letter ISO 3166-1                                                                                                                                                                 |
| `currencyCode`                                                   | —                                             | Required. 3-letter ISO 4217                                                                                                                                                                   |
| `supportedNetworks`                                              | `ApplePay.constants.defaultSupportedNetworks` | Must contain at least one network. Trim it to what your gateway accepts. `chinaUnionPay` needs the `emv` capability. `verve` needs iOS 27+ and is ignored on older iOS                        |
| `merchantCapabilities`                                           | `['threeDSecure']`                            | `credit` / `debit` restrict card types. `threeDSecure` is Apple Pay's standard cryptogram format and does **not** trigger a 3-D Secure challenge                                              |
| `requiredBillingContactFields` / `requiredShippingContactFields` | none                                          | `postalAddress`, `emailAddress`, `phoneNumber`, `name`, `phoneticName`. Collected contacts are sent to Spreedly with the token                                                                |
| `billingContact` / `shippingContact`                             | none                                          | A saved address shown as the sheet's default. `billingContact` needs `postalAddress` in `requiredBillingContactFields`, and `shippingContact` needs non-empty `requiredShippingContactFields` |
| `shippingType`                                                   | `shipping`                                    | `shipping`, `delivery`, `storePickup`, `servicePickup`. This changes the wording only                                                                                                         |
| `buttonType` / `buttonStyle` / `cornerRadius`                    | `buy` / `automatic` / `8`                     | Apple's official button. The height must be at least 44 pt                                                                                                                                    |
| `emptyWalletBehavior`                                            | `showPayButton`                               | `showPayButton` or `hide`                                                                                                                                                                     |
| `metadata`                                                       | none                                          | String values, stored on the payment method                                                                                                                                                   |
| `supportedCountries`                                             | any                                           | Issuer countries, e.g. `['US', 'CA']`. Empty or omitted means any country                                                                                                                     |
| `merchantCategoryCode`                                           | unset                                         | ISO 18245 code; sent on iOS 18+                                                                                                                                                               |
| `processPaymentTimeout`                                          | 120 s                                         | Values below 30 s are raised to 30                                                                                                                                                            |
| `testCardNumber`                                                 | none                                          | **Testing only.** See [Testing](#testing)                                                                                                                                                     |

Shape problems (wrong types, unknown values) hide the button and call `onConfigError`. Check them up front with `ApplePay.validate(configuration, order)`. Business rules are reported by the SDK as a `failed` result before the sheet opens. These include empty networks, negative totals, week intervals and saved contacts without their fields.

---

## API reference

### `<ApplePayButton>`

| Prop                     | Required | Description                                                      |
| ------------------------ | -------- | ---------------------------------------------------------------- |
| `configuration`          | Yes      | `ApplePayConfiguration`. A new object rebuilds the native button |
| `order`                  | Yes      | `ApplePayOrder`. Updated in place                                |
| `signedAuth`             | Yes      | `() => Promise<ApplePaySignedAuthDetails>`, once per attempt     |
| `processPayment`         | Yes      | `(authorization) => Promise<ApplePayDecision>`                   |
| `prepareForPresentation` | No       | `() => Promise<boolean>`, once per tap before the sheet opens    |
| `onPaymentResult`        | No       | `(result: ApplePayPaymentResult) => void`                        |
| `onAvailabilityChange`   | No       | `(availability, visible) => void`                                |
| `onConfigError`          | No       | `(issues: ApplePayConfigIssue[]) => void`                        |
| `style`, `testID`        | No       | The height defaults to 44 pt                                     |

Ref: `refreshAvailability()`.

### `<ApplePaySetUpButton>`

Props: `supportedNetworks`, `buttonStyle`, `onAvailabilityChange`, `style`, `testID`. Ref: `refreshAvailability()`.

### `ApplePay`

| Member                                                 | Description                                                                                                       |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `constants`                                            | `defaultSupportedNetworks`, `defaultProcessPaymentTimeout`, `minimumProcessPaymentTimeout`, read from the iOS SDK |
| `validate(configuration, order)`                       | Shape issues, or `[]`                                                                                             |
| `getAvailability(configuration)`                       | `'ready' \| 'needsSetup' \| 'unsupported'`                                                                        |
| `getAvailabilityForNetworks(networks?, capabilities?)` | The same, for networks and card types                                                                             |
| `openWalletSetup()`                                    | Opens Wallet's add-card flow                                                                                      |
| `refreshAvailability()`                                | Re-checks every mounted Apple Pay button                                                                          |
| `setDropInWallet(options)`                             | Adds the Apple Pay row to the card drop-in. Resolves the shape issues                                             |
| `updateDropInWalletOrder(order)`                       | Updates the drop-in row's order                                                                                   |
| `clearDropInWallet()`                                  | Removes the drop-in row                                                                                           |

### Mapping to the iOS SDK

| iOS SDK                                                                                                    | React Native                                                                            |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `SpreedlyApplePayButtonView` / `SpreedlyApplePayButton`                                                    | `<ApplePayButton>`                                                                      |
| `SpreedlyApplePaySetUpButtonView` / `SpreedlyApplePaySetUpButton`                                          | `<ApplePaySetUpButton>`                                                                 |
| `SpreedlyApplePayWallet` in `CardFormDropIn(walletButtons:)`                                               | `ApplePay.setDropInWallet` + `SpreedlyCore.paymentBottomSheet` / `<PaymentBottomSheet>` |
| `SpreedlyApplePayWallet.availability(for:)` / `availability(networks:capabilities:)` / `openWalletSetup()` | `ApplePay.getAvailability` / `getAvailabilityForNetworks` / `openWalletSetup`           |
| `ApplePayConfiguration`, `ApplePayOrder`, `ApplePayPaymentDecision`, `ApplePayPaymentAuthorization`        | `ApplePayConfiguration`, `ApplePayOrder`, `ApplePayDecision`, `ApplePayAuthorization`   |
| `signedAuth` (`ApplePaySignedAuth`, returns `SpreedlyConfig`)                                              | `signedAuth` (returns `ApplePaySignedAuthDetails`)                                      |
| `prepareForPresentation` / `processPayment`                                                                | `prepareForPresentation` / `processPayment`                                             |
| `PaymentResult.isPending` / `isStatusUnknown` / `isApplePayMerchantToken`                                  | `status: 'pending'` / `isStatusUnknown` / `isApplePayMerchantToken`                     |

---

## Testing

- **Simulator:** the button renders, availability works, and the sheet opens and can be canceled. No payment token is ever returned.
- **Device:** sign in with an Apple sandbox tester and add a sandbox card.
- **Spreedly Test gateway:** Apple Pay can't produce Spreedly test cards, so a Test gateway declines every real Apple Pay token. Set `testCardNumber` to a Spreedly test card: `'4111 1111 1111 1111'` succeeds and `'4012 8888 8888 1881'` is declined. Spreedly then stores that card instead of the Wallet card. The SDK refuses `testCardNumber` in App Store and enterprise installs. Drive it from your test configuration only, and never ship it.

---

## Production checklist

- [ ] The Apple Pay capability is enabled, and the Merchant ID matches `merchantIdentifier`
- [ ] The processing certificate is uploaded to your **production** Spreedly environment (the one your production `environmentKey` belongs to), and its expiry is tracked
- [ ] You sell physical goods or services. Digital content or features used inside the app must use In-App Purchase, per Apple's App Store Review Guidelines
- [ ] `supportedNetworks` is trimmed to what your gateway accepts
- [ ] `processPayment` charges on **your server**, idempotently, in well under 20 s
- [ ] `signedAuth` mints fresh signed auth (new nonce, same environment key as `initSdk`) on every call, and never logs it
- [ ] Your server charges Apple Pay tokens without Spreedly 3DS
- [ ] `pending` shows a blocking "still processing" state, and `isStatusUnknown` never invites a second payment
- [ ] `testCardNumber` is not set in production builds
- [ ] Tested on a device, with both the one-time and recurring flows you use

---

## Privacy and data handling

- **Saved contacts** (`billingContact`, `shippingContact`) go to Apple only. The SDK doesn't log them, add them to telemetry or send them to Spreedly.
- **Contact fields the shopper approves** in the sheet are sent to Spreedly with the token and stored on the payment method.
- **Bridge logs** carry no tokens, contacts, amounts, decline messages or Merchant IDs.
- **Telemetry:** the iOS SDK records Apple Pay telemetry events (`apple_pay_*`: availability, checkout started, completed, canceled or failed with an error code). They carry no payment data and follow the same opt-out as all SDK telemetry: `SpreedlyCore.setDatadogLogLevel(LogLevel.NONE)` before `initSdk`. See [Telemetry and logging](integration_guide.md#telemetry-and-logging) and [iOS privacy](ios_privacy_guide.md).
- The `SpreedlyApplePay` framework ships its own privacy manifest.

---

## Android behavior

Every API is a no-op on Android:

- the components render `null`
- `getAvailability` resolves `'unsupported'`
- `validate` and `setDropInWallet` resolve `[]`
- no native code is linked (`react-native.config.js` sets `android: null`)

Guard any Apple Pay UI with `Platform.OS === 'ios'` or the availability check.

---

## Limitations

- **No headless vault.** Apple Pay is button and drop-in only, matching the Spreedly web SDK. Bringing your own PassKit sheet is not supported.
- **Not supported yet:** delivery options in the sheet, price changes based on the address, promo codes, card fees, automatic top-up, deferred payments and Wallet order tracking. These follow the Spreedly iOS SDK's current Apple Pay support.
- `pending` and `isStatusUnknown` come from iOS wallet checkouts only.

---

## Troubleshooting

| Symptom                                           | Fix                                                                                                                                                                                                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The button never appears                          | `onAvailabilityChange` reports `unsupported` (device, region or restrictions), or `needsSetup` with `emptyWalletBehavior: 'hide'`. Check `onConfigError`, too. If it reports `visible: true`, give the button a width (see [Quick start](#quick-start)) |
| The sheet doesn't open                            | The capability or Merchant ID is missing, or the provisioning profile is stale                                                                                                                                                                          |
| `failed` before the sheet opens                   | A configuration rule failed: empty networks, a negative total, week intervals, a saved contact without its fields, or `testCardNumber` in a store build. `failureDetails.message` names it                                                              |
| An attempt fails before it is sent                | `signedAuth` threw, timed out (30 s), reused a nonce or returned another environment key. It must mint **new** signed auth on every call                                                                                                                |
| Vaulting fails after the shopper authorizes       | The processing certificate is missing, expired, or uploaded to a different Spreedly environment than your `environmentKey`                                                                                                                              |
| No Apple Pay row in the card drop-in              | `setDropInWallet` returned issues, wasn't called before the sheet opened, or Apple Pay is unavailable on the device                                                                                                                                     |
| The charge fails with a 3DS / SCA error           | Charge Apple Pay tokens with a plain purchase, not a Spreedly 3DS purchase                                                                                                                                                                              |
| Purchases are declined on a Spreedly Test gateway | Set `testCardNumber` (testing builds only)                                                                                                                                                                                                              |
| `pending` followed by `isStatusUnknown`           | Your server took longer than `processPaymentTimeout`. Check the order status on your server                                                                                                                                                             |

---

## Example app

The example app's **Apple Pay** screens (iOS) mirror the iOS SDK example app's Apple Pay demo:

- **Apple Pay** (hub): this device's availability, with the Set Up button when Wallet has no card, and a **Spreedly Test gateway** test card switch (`4111…` succeeds, `4012…` is declined) that applies to every Apple Pay screen until the app quits
- **One-time Payment**: USD 1.00 from the card checkout sheet, with Apple Pay above the card fields
- **Button Only**: just `ApplePayButton`, one-time or recurring
- **Recurring Payment**: a subscription (daily, weekly as 7 days, monthly, yearly), free trial, subscription terms and management link, from the checkout sheet
- **Button & Theme**: button type, style, corner radius, height and divider text, with a checkout sheet preview and the Set Up button
- **Configure & Try**: amount, country and currency, networks, card types, billing and shipping contact fields with a synthetic saved contact, shipping type, card-issuing countries, a demo order ID as metadata, the empty-wallet behavior, a 40-second slow server (shows `pending`), an address decline and the `processPayment` timeout, then a live button and checkout sheet

Every Apple Pay attempt fetches fresh signed auth from the sample backend (`signedAuth`), and charges go through its `/api/v1/simple-purchase` (no Spreedly 3DS). Each screen's options reset when you go back.

To run it:

1. Set `APPLE_PAY_MERCHANT_ID` in `example/.env` (see `.env.example`). Your App ID needs **Apple Pay Payment Processing** with the same Merchant ID.
2. Build. The example's build step reads the Merchant ID from `.env` and adds the Apple Pay entitlement for you.
3. Run on a device.
