# iOS Privacy Requirements Guide

**Version:** 2.1  
**Last Updated:** November 2026

Complete guide for iOS privacy compliance when using the Spreedly SDK.

## Overview

Two required components:

1. **Privacy Manifest** (`PrivacyInfo.xcprivacy`) - Technical file in SDK
2. **App Store Privacy Labels** - User-facing disclosure in App Store Connect

---

## Part 1: Privacy Manifest

The SDK ships a privacy manifest (`PrivacyInfo.xcprivacy`) in its `SpreedlyCheckout` resource bundle.

### What It Declares

**API Usage:**

- UserDefaults API (CA92.1) - Non-user-facing functionality
- File Timestamp API (C617.1) - Non-user-facing functionality
- System Boot Time API (35F9.1) - Non-user-facing functionality

**Data Collection** (`NSPrivacyCollectedDataTypes`, all with Tracking: No):

| Data type             | Linked to user | Purpose           | What it covers                                                                         |
| --------------------- | -------------- | ----------------- | -------------------------------------------------------------------------------------- |
| Payment Info          | Yes            | App Functionality | Card or bank account details sent to Spreedly for tokenization                         |
| Name                  | Yes            | App Functionality | Cardholder or account holder name your app passes to the SDK                           |
| Email Address         | Yes            | App Functionality | Email your app passes to the SDK, if any                                               |
| Phone Number          | Yes            | App Functionality | Phone number your app passes to the SDK, if any                                        |
| Physical Address      | Yes            | App Functionality | Billing or shipping address your app passes to the SDK, if any                         |
| Other Diagnostic Data | No             | App Functionality | [Diagnostic telemetry](unified_privacy.md#diagnostic-telemetry): flow and error events |
| Performance Data      | No             | App Functionality | Diagnostic telemetry: request and flow durations                                       |
| Product Interaction   | No             | Analytics         | Diagnostic telemetry: payment form field focus and blur (field type only)              |

Xcode combines these declarations into your app's privacy report.

The diagnostic telemetry is not linked to the user's identity and is used only for SDK reliability monitoring. It is declared because Datadog retains the events: flow and error events as other diagnostic data, durations as performance data, and field focus and blur events as product interaction. Other diagnostic data also covers the versions `initSdk` adds to each event: your app's React Native version (`rn_version`) and the `@spreedly/react-native-checkout` version (`rn_sdk_version`). These need no extra declaration.

**Tracking:**

- False (no tracking)

### Integration

- The privacy manifest is bundled with the SDK through CocoaPods; you don't add it to your app
- The native Spreedly iOS frameworks the SDK depends on (1.8.0+) ship their own `PrivacyInfo.xcprivacy` too; Xcode merges every manifest in your app into one privacy report, so overlapping declarations are expected
- Your app may need its own manifest for app-specific APIs
- The optional payment packages bring native frameworks with their own manifests and extra data types. In 1.8.0: Braintree (`@spreedly/react-native-checkout-braintree-apm`) also declares precise and coarse location and device ID; Stripe APM and Stripe Radar declare payment info and product interaction linked to the user. If you install one of them, include its declarations in your App Store labels; to see everything your app ships, archive it and choose Generate Privacy Report on the archive in Xcode's Organizer

---

## Part 2: App Store Connect Privacy Labels

App Store privacy labels cover data collected by the third-party SDKs an app includes. The Spreedly SDK collects payment data for tokenization and sends [diagnostic telemetry](unified_privacy.md#diagnostic-telemetry), which is on by default. The sections below map this data to App Store Connect privacy labels.

### Quick Reference

| Category            | Answer                                                                       |
| ------------------- | ---------------------------------------------------------------------------- |
| **Data Collection** | Yes (Payment info; contact info your app passes; diagnostics and usage data) |
| **Tracking**        | No                                                                           |
| **Purpose**         | App Functionality; Analytics (Product Interaction only)                      |

### Section 1: Data Collection

**Answer:** **YES**

**Financial Information → Payment Info:**

- Card number, CVV, expiration date, and bank account details
- Linked to User: Yes
- Used for Tracking: No
- Purpose: App Functionality

**Contact Info → Name, Email Address, Phone Number, Physical Address** (only the ones your app passes to the SDK, such as cardholder name or billing address):

- Linked to User: Yes
- Used for Tracking: No
- Purpose: App Functionality

**Diagnostics → Other Diagnostic Data, Performance Data** (SDK telemetry):

- Linked to User: No
- Used for Tracking: No
- Purpose: App Functionality

**Usage Data → Product Interaction** (SDK telemetry: payment form field focus and blur, field type only, never the field contents):

- Linked to User: No
- Used for Tracking: No
- Purpose: Analytics

Telemetry is on by default. If you turn it off with `SpreedlyCore.setDatadogLogLevel(LogLevel.NONE)` before `initSdk` (see [Telemetry and logging](integration_guide.md#telemetry-and-logging)), the SDK no longer collects the Diagnostics and Usage Data types above. Datadog may record the IP address of the upload.

**Apple Pay (optional `@spreedly/react-native-checkout-apple-pay`).** If your Apple Pay configuration asks the sheet for contact fields (`requiredBillingContactFields` / `requiredShippingContactFields`: name, postal address, email, phone), the contact details the shopper approves are sent to Spreedly with the payment token and stored on the payment method. Declare them as **Contact Info** (Name, Email Address, Phone Number, Physical Address) for App Functionality. Saved contacts you pass as `billingContact` / `shippingContact` go to Apple only; the SDK doesn't log them or send them to Spreedly. The `SpreedlyApplePay` framework ships its own privacy manifest. See the [Apple Pay guide](apple_pay_guide.md#privacy-and-data-handling).

### Section 2: Third Parties

Data the SDK sends to Spreedly is declared as collected data in Section 1. Payment data goes to Spreedly for tokenization ([Spreedly Privacy Policy](https://www.spreedly.com/privacy)); diagnostic telemetry goes to Datadog, which processes it on Spreedly's behalf.

### Section 3: Tracking

**Answer:** **NO**

- No cross-app/website tracking
- No advertising identifiers
- No user profiling

### Section 4: Purpose & Requirements

**Purpose:**

- App Functionality: payment info, contact info, other diagnostic data and performance data
- Analytics: product interaction only (SDK telemetry)
- Payment info is not used for Analytics, Advertising, or Personalization

**Optional disclosure:** Not applicable. This data is collected automatically as part of your app's payment functionality, so it does not meet Apple's criteria for optional disclosure.

### Verification Checklist

- [ ] Financial information marked as "Yes"
- [ ] Payment Info subcategory selected
- [ ] Tracking marked as "No"
- [ ] Purpose listed as "App Functionality" for Payment Info
- [ ] Linked to user marked as "Yes" for Payment Info
- [ ] Contact Info types your app passes to the SDK declared (Linked: Yes)
- [ ] Other Diagnostic Data and Performance Data declared (Linked: No, App Functionality), unless you turned telemetry off
- [ ] Product Interaction declared (Linked: No, Analytics), unless you turned telemetry off

**Note:** App Store privacy disclosures are the responsibility of the app developer; review them with your compliance team.

---

## Developer Responsibilities

### Token Storage

If storing payment tokens:

- Report in privacy labels
- Implement user deletion
- Use iOS Keychain for storage

---

## Resources

- [Unified Privacy Policy](unified_privacy.md) - Complete practices
- [Apple Privacy Labels](https://developer.apple.com/app-store/app-privacy-details/)
- [Privacy Manifests](https://developer.apple.com/documentation/bundleresources/privacy-manifest-files)

---

Privacy manifest implemented and bundled  
App Store labels guidelines provided  
Both requirements documented
