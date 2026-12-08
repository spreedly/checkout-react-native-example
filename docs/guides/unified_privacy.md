# Privacy Policy - Spreedly React Native SDK

**Version:** 1.2  
**Last Updated:** December 2, 2026

## Overview

The Spreedly Checkout React Native SDK processes payment card information without storing it or tracking users. It sends operational telemetry to Spreedly by default; see [Diagnostic telemetry](#diagnostic-telemetry).

This page covers the core package (`@spreedly/react-native-checkout`). Optional packages add a payment provider's own SDK to your app, and that provider receives data as well; see [Optional packages](#optional-packages).

## Privacy Principles

- **Data Minimization**: Collect only necessary payment data
- **Security by Design**: All data encrypted in transit
- **No Tracking**: No cross-app tracking, advertising or user profiling
- **Transparency**: Clear documentation of data handling

## Data Handling

### Payment Card Data

**Processing:**

- Card data (number, CVV, expiration) processed **in memory only**
- No persistent storage (disk, cache, keychain)
- Cleared immediately after tokenization

**Transmission:**

- Sent to Spreedly via **TLS encryption**
- Card form data goes directly to Spreedly endpoints, with no intermediary servers
- Flows run by a provider's SDK (3DS challenges and the optional packages) also exchange data with that provider; see [Optional packages](#optional-packages)

### Data Collection

- **Payment data**: processed in memory for tokenization only (see above)
- **Diagnostic telemetry**: sent by default for SDK reliability monitoring; see [Diagnostic telemetry](#diagnostic-telemetry)
- No advertising identifiers and no cross-app tracking

### Diagnostic telemetry

The SDK sends operational telemetry to **Datadog**, which processes it on behalf of Spreedly, so Spreedly can monitor SDK health, detect failures and measure latency. It is **on by default**.

**What is sent:** SDK version, platform and integration surface (`checkout-react-native`), your app's React Native version and the `@spreedly/react-native-checkout` version, OS version, a coarse region (continent), a random session ID created on each `initSdk`, and your environment key. On Android, also the mobile carrier name. Events and log lines add initialization and flow outcomes, error types and messages, API request paths (with tokens removed), HTTP methods, status codes and durations, payment method types, validation failures (field names only) and, for SDK form fields, focus and blur. The Datadog library also adds standard device and app details, such as device model, OS and your app's version.

**What is never sent:** card numbers, CVV, expiry dates or payment method tokens. Log text is sanitized before it is sent; sanitizing is pattern-based, so don't pass shopper personal data to the SDK's log helpers. Datadog may record the IP address of the upload.

**Turning it off:** reduce telemetry to errors only with `SpreedlyCore.setDatadogLogLevel(LogLevel.ERROR)`, or stop it with `LogLevel.NONE`. See [Integration Guide — Telemetry and logging](integration_guide.md#telemetry-and-logging) for when to call it on each platform.

For App Store and Google Play privacy disclosures, see the [iOS Privacy Guide](ios_privacy_guide.md#part-2-app-store-connect-privacy-labels) and the [Android Data Safety Guide](android_data_safety_guide.md#2-sdk-diagnostic-telemetry).

### Apple Pay (iOS, optional package)

- The Wallet card never reaches your app or JavaScript: the Spreedly iOS SDK vaults Apple's payment token with Spreedly and your app receives only the Spreedly payment method token
- Contact fields the shopper approves in Apple's sheet (only those your configuration asks for) are sent to Spreedly with the token and stored on the payment method
- Saved contacts you pass to prefill the sheet go to Apple only
- See [Apple Pay Guide — Privacy and data handling](apple_pay_guide.md#privacy-and-data-handling)

### Third-Party Sharing

**Recipients:**

- Card data entered in the SDK's card forms is shared only with Spreedly, for tokenization
- Diagnostic telemetry (no card data) processed by Datadog on behalf of Spreedly, unless you turn it off
- Spreedly is PCI DSS Level 1 certified
- See [Spreedly Privacy Policy](https://www.spreedly.com/privacy)
- Payment providers whose SDKs you add through optional packages, or that run 3DS challenges, as listed below

### Optional packages

Each optional package links a provider's own SDK into your app. That SDK runs its part of the flow and sends data to the provider under the provider's terms and privacy policy, in addition to what the Spreedly SDK sends to Spreedly. Nothing below applies unless you install the package (or, for 3DS, run a challenge).

| Package / feature                                                                  | Provider SDK in your app              | Data the provider receives                                                                                                                                                                                                  |
| ---------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@spreedly/react-native-checkout-google-pay` (Android only)                        | Google Pay API (Google Play services) | Google's payment sheet collects the card and any billing address, delivery address or email you request, under the shopper's Google account. The SDK forwards Google's encrypted payload to Spreedly without decrypting it. |
| `@spreedly/react-native-checkout-stripe-apm`                                       | Stripe PaymentSheet                   | The payment details the shopper enters in Stripe's sheet (for example bank or SEPA account details, name and email), plus device and usage data Stripe's SDK collects for fraud prevention.                                 |
| `@spreedly/react-native-checkout-stripe-radar`                                     | Stripe SDK (Radar)                    | Device and usage data Stripe's SDK collects to create a Radar fraud session. No payment data.                                                                                                                               |
| `@spreedly/react-native-checkout-braintree-apm`                                    | Braintree SDK with PayPal and Venmo   | The shopper's PayPal or Venmo sign-in and payment approval happen with PayPal or Venmo; Braintree's SDK also collects device data for fraud prevention.                                                                     |
| `@spreedly/react-native-checkout-click-to-pay`                                     | Mastercard Click to Pay (SRC)         | The shopper's email or phone number, one-time passcode, and any card they add or select, entered in Mastercard's UI. The selected card is then tokenized with Spreedly.                                                     |
| 3DS challenges (core on iOS; `@spreedly/react-native-checkout-threeds` on Android) | Forter 3DS SDK                        | The device and transaction data the 3DS protocol requires, sent through Forter's SDK to the card network and issuer, and whatever the shopper enters on the issuer's challenge screen.                                      |

Each provider's SDK has its own privacy disclosures (Apple privacy manifest, Google Play data safety). Include them when you complete your App Store and Google Play declarations, and list these providers in your own privacy policy if you use the packages. For what the Google Pay package sends to Spreedly, see the [Android Data Safety Guide](android_data_safety_guide.md#google-pay-optional-package).

## SDK Permissions

### iOS

- No special permissions required
- Privacy manifest included (`PrivacyInfo.xcprivacy`)
- See [iOS Privacy Guide](ios_privacy_guide.md) for App Store requirements

### Android

- No special permissions required
- See [Android Data Safety Guide](android_data_safety_guide.md) for Play Store requirements

## Developer Responsibilities

Developers must:

1. Implement their own privacy policy
2. Secure token storage (if storing tokens)
3. Comply with PCI DSS requirements
4. Obtain user consent for payment processing
5. Comply with data protection laws (GDPR, CCPA)

## Compliance

### PCI DSS

- Card data never touches persistent storage
- Direct transmission to PCI-certified processor
- Minimal card data exposure

### GDPR

- SDK processes data as processor on behalf of integrating app
- No personal data stored on the device; no user tracking
- Data minimization principles followed

## Security Measures

- TLS encryption for all transmissions
- No persistent storage of sensitive data
- Memory cleared after processing
- Certificate pinning for MITM prevention
- Regular security audits

## Updates

Policy updates will be:

- Included in SDK release notes
- Clearly communicated to developers
- Reflected in version number

## Contact

**Support:** https://www.spreedly.com/support  
**Documentation:** https://docs.spreedly.com

## Summary

Processes card data in memory only  
Transmits data securely via TLS  
No card data stored; diagnostic telemetry on by default (can be turned off)  
No user tracking  
Core shares card form data only with Spreedly; optional packages and 3DS also share data with their provider (see [Optional packages](#optional-packages))

---

**Note:** Applications must maintain their own privacy policies covering specific use cases.
