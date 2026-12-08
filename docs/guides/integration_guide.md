# Spreedly React Native SDK — Integration Guide

Integrate the Spreedly React Native Checkout SDK and process your first payment. For feature-specific flows (Express Checkout, Hosted Fields, 3DS, APM), follow the linked guides after this walkthrough.

---

## Security notice

Payment apps must never hardcode signing secrets, store payment tokens in AsyncStorage/UserDefaults/SharedPreferences, or collect card data outside `SPLTextField`. See [Security](security.md) for reporting vulnerabilities and PCI-aligned practices.

**Quick checklist:**

- [ ] Environment key and GitHub token in `.env` (in `.gitignore`)
- [ ] Auth params (`nonce`, `signature`, `certificateToken`, `timestamp`) from your backend per session
- [ ] Card number, CVV, and expiry use `SPLTextField` only
- [ ] Payment tokens sent to your backend immediately (never logged)

---

## Prerequisites

| Requirement    | Version                                                      |
| -------------- | ------------------------------------------------------------ |
| React Native   | **0.79.0+** ([RN 0.79+ requirements](rn_079_requirement.md)) |
| React          | 18.2+                                                        |
| Node.js        | 18+                                                          |
| Android minSdk | **26** (target 34, compile 36)                               |
| iOS            | 16.0+, Xcode 27+                                             |

**Spreedly credentials:**

- **Environment key** — from your Spreedly representative
- **Backend auth endpoint** — mints signed init params (see [Authentication parameters](#authentication-parameters))

**GitHub Packages (npm install):**

- GitHub username and a [Personal Access Token](https://github.com/settings/tokens) with **`read:packages`**
- Set `GITHUB_USERNAME` and `GITHUB_TOKEN` before `yarn`/`npm` install and Android Gradle sync. See [Build credentials](#build-credentials).

Native Android/iOS artifacts resolve via `spreedly_github_setup.gradle` and `init_spreedly_checkout_pods()` — you do not need separate access requests for `checkout-ios-package` or `checkout-android-maven`.

---

## 1. Configure GitHub Packages

**Yarn v2+ (Berry)** — `.yarnrc.yml`:

```yaml
npmScopes:
  spreedly:
    npmRegistryServer: 'https://npm.pkg.github.com'
    npmAuthToken: '${GITHUB_TOKEN}'
npmRegistryServer: 'https://registry.npmjs.org'
```

**Yarn v1** — `.yarnrc`:

```
"@spreedly:registry" "https://npm.pkg.github.com"
"//npm.pkg.github.com/:_authToken" "${GITHUB_TOKEN}"
registry "https://registry.npmjs.org"
```

**npm** — `.npmrc`:

```bash
@spreedly:registry=https://npm.pkg.github.com
//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}
```

Templates ship in `node_modules/@spreedly/react-native-checkout/templates/` after install.

---

## 2. Environment variables

### Build credentials

`GITHUB_USERNAME` and `GITHUB_TOKEN` (a token with `read:packages`) are needed only while installing and building, to download Spreedly packages. Where you keep them is up to your team. The SDK reads them from any of these:

| Where                               | Read by                    | Notes                                                                                                                                                                                                                        |
| ----------------------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Shell environment** (recommended) | npm / yarn install, Gradle | Works for every setup, including CI (set them as secret environment variables on the build step).                                                                                                                            |
| `~/.gradle/gradle.properties`       | Gradle only                | Useful when Android Studio is opened from the Dock or Finder, because it doesn't read your shell profile. npm / yarn still need the shell variable.                                                                          |
| Project-root `.env`                 | Gradle only                | **Only if nothing bundles that file into your app.** react-native-config and similar tools compile every `.env` value into the APK and IPA, where anyone with the app can read it. npm / yarn still need the shell variable. |

**Set them in your shell (macOS, zsh):**

1. Create a [classic token](https://github.com/settings/tokens) with only **`read:packages`**. If your GitHub organization uses SSO, click **Configure SSO → Authorize** for it.
2. Open your shell profile: `open -e ~/.zshrc` (bash: `~/.bash_profile`).
3. Add these lines and save:

   ```bash
   export GITHUB_USERNAME=your_github_username
   export GITHUB_TOKEN=your_github_token
   ```

4. Reload it with `source ~/.zshrc`, or open a new terminal.
5. Check it's set without printing the token: `echo ${GITHUB_TOKEN:0:4}`
6. Run `yarn install`, `pod install` and your Android or iOS build from that terminal. To use Android Studio, start it from the same terminal (`open -a "Android Studio"`) or also add the two values to `~/.gradle/gradle.properties`.

On Windows, set them as user environment variables instead. To change the token later, edit the same lines and reload.

### App configuration

Values your app passes to the SDK can live wherever your app keeps its config, for example a project-root `.env` (add to `.gitignore`):

```bash
SPREEDLY_ENVIRONMENT_KEY=your_environment_key
FORTER_SITE_ID=   # optional; leave empty if not using Forter
```

> **Installing `@spreedly/react-native-checkout-threeds`?** Android also needs `FORTER_USERNAME` and `FORTER_PASSWORD` as build credentials. See [Android 3DS Maven credentials](#android-3ds-maven-credentials) below. Without them, the Android Gradle build fails resolving the `forter3ds` dependency.

---

## 3. Install the package

```bash
yarn add @spreedly/react-native-checkout
# or: npm install @spreedly/react-native-checkout
```

**Optional satellite packages.** Each one adds its own native SDKs, which are linked into your app only when you install that package:

```bash
yarn add @spreedly/react-native-checkout-stripe-apm
# or: @spreedly/react-native-checkout-braintree-apm
# or: @spreedly/react-native-checkout-stripe-radar

# Android 3DS only (Global Forter + Gateway-Specific). Not required on iOS.
yarn add @spreedly/react-native-checkout-threeds

# Google Pay: Android only, not available on iOS (safe to install; it does nothing on iOS).
yarn add @spreedly/react-native-checkout-google-pay

# iOS Apple Pay only (no-op on Android). See the Apple Pay guide.
yarn add @spreedly/react-native-checkout-apple-pay
```

> **Android:** `checkout-threeds` pulls in Forter's `forter3ds` native SDK. You must set `FORTER_USERNAME` and `FORTER_PASSWORD` before running Gradle sync/build — see [Android 3DS Maven credentials](#android-3ds-maven-credentials).

**Core imports:**

```typescript
import {
  SpreedlyCore,
  SPLTextField,
  PaymentBottomSheet,
  FormFieldTypes,
  AdditionalFields,
  addValidation,
  removeValidation,
  runCustomValidationBeforeSubmit,
  CustomValidatableFields,
  SpreedlyEventEmitter,
  SpreedlyEventTypes,
  mapPaymentResult,
  GatewaySpecific3DS,
  OffsitePayment,
} from '@spreedly/react-native-checkout';
```

**Satellite package imports** (optional — install only the APM packages you use):

```typescript
import { StripeAPM } from '@spreedly/react-native-checkout-stripe-apm';
import type {
  StripeAPMConfig,
  StripeAPMResult,
} from '@spreedly/react-native-checkout-stripe-apm';

import { BraintreeAPM } from '@spreedly/react-native-checkout-braintree-apm';
import type {
  BraintreeAPMCheckoutConfig,
  BraintreeAPMResult,
} from '@spreedly/react-native-checkout-braintree-apm';

// Android only: Google Pay is not available on iOS.
import {
  GooglePay,
  GooglePayButton,
} from '@spreedly/react-native-checkout-google-pay';
import type {
  GooglePayCheckoutConfig,
  GooglePayPaymentResult,
} from '@spreedly/react-native-checkout-google-pay';
```

---

## 4. iOS setup

The Spreedly iOS frameworks (1.8.0) require **iOS 16.0** and **Xcode 27+**. React Native's default Podfile platform is 15.1, so set the platform at the top of `ios/Podfile`, or `pod install` fails with "required a higher minimum deployment target":

```ruby
platform :ios, '16.0'
```

Add to `ios/Podfile` (do not replace your existing file):

```ruby
require Pod::Executable.execute_command('node', ['-p',
  'require.resolve(
    "@spreedly/react-native-checkout/scripts/spreedly_pods_setup.rb",
    {paths: [process.argv[1]]},
  )', __dir__]).strip

target 'YourAppName' do
  # ... existing use_react_native! etc.
  init_spreedly_checkout_pods()
end
```

Then:

```bash
cd ios && bundle install && bundle exec pod install && cd ..
```

**Recommended:** Call `spreedly_post_install(installer)` inside `post_install` after `react_native_post_install`. It applies every known Xcode/Swift toolchain workaround required by Spreedly's prebuilt XCFrameworks in one call — none of these can be expressed in a podspec alone since they must apply project-wide (including third-party pods Spreedly doesn't own, like React-Core and Stripe's trunk pods):

- `CLANG_ALLOW_NON_MODULAR_INCLUDES_IN_FRAMEWORK_MODULES` (fixes non-modular include errors)
- Disables Xcode 17+ explicit modules (`SWIFT_ENABLE_EXPLICIT_MODULES` / `CLANG_ENABLE_EXPLICIT_MODULES`), which otherwise causes "file not found" errors on clean builds against Spreedly's XCFrameworks
- Pins `-Onone` / `wholemodule` for all Stripe pods, working around a Swift 6.2.1+ compiler crash in StripeCore (only relevant if Stripe APM is installed)
- Strips prebuilt Spreedly `.swiftmodule` / `.swiftdoc` / `.abi.json` artifacts (keeps `.swiftinterface`) so a newer Xcode 27.x patch release can consume the XCFrameworks via library evolution

After upgrading Xcode, run `pod install`, then clean DerivedData if you still see `this SDK is not supported by the compiler`.

**Secure pod install (optional):** To avoid credentials in `Podfile.lock`, run from project root:

```bash
./node_modules/@spreedly/react-native-checkout/scripts/setup_local_dev_ios.sh
cd ios && bundle exec pod install
```

---

## 5. Android setup

Apply at the top of root **`android/build.gradle`**:

```gradle
apply from: "../node_modules/@spreedly/react-native-checkout/scripts/spreedly_github_setup.gradle"

buildscript {
    ext {
        buildToolsVersion = "35.0.0"
        minSdkVersion = 26
        compileSdkVersion = 36
        targetSdkVersion = 34
        ndkVersion = "27.1.12297006"
        kotlinVersion = "2.1.20" // minimum supported version
    }
    repositories {
        google()
        mavenCentral()
    }
    dependencies {
        classpath("com.android.tools.build:gradle")
        classpath("com.facebook.react:react-native-gradle-plugin")
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${kotlinVersion}")
        classpath("org.jetbrains.kotlin:kotlin-serialization:${kotlinVersion}")
        classpath("org.jetbrains.kotlin:compose-compiler-gradle-plugin:${kotlinVersion}")
    }
}

apply plugin: "com.facebook.react.rootproject"
```

Set **Gradle 8.11.1+** in `android/gradle/wrapper/gradle-wrapper.properties`. Version rationale and compatibility matrix: [RN 0.79+ requirements](rn_079_requirement.md).

**If Gradle reports that the Android Gradle Plugin is too old**, add an explicit version to the root `android/build.gradle`:

```gradle
buildscript {
    ext {
        androidGradlePluginVersion = "8.12.0"
    }
    dependencies {
        classpath("com.android.tools.build:gradle:${androidGradlePluginVersion}")
    }
}
```

**Optional workaround for Kotlin metadata-version errors:** If you still see errors from precompiled dependencies, add this to the root `android/build.gradle`:

```gradle
subprojects { subproject ->
    subproject.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompile).configureEach {
        compilerOptions {
            freeCompilerArgs.add("-Xskip-metadata-version-check")
        }
    }
}
```

**3DS on Android:** Core no longer depends on `checkout-threeds`. Card-only apps need only `GITHUB_USERNAME` / `GITHUB_TOKEN`. To use Global or Gateway-Specific 3DS on Android, install `@spreedly/react-native-checkout-threeds`. iOS 3DS stays in core — do not add the threeds npm package for iOS.

### Android 3DS Maven credentials

`@spreedly/react-native-checkout-threeds` depends on `com.spreedly:checkout-threeds`, which pulls in Forter's native `forter3ds` artifact from Forter's private Maven repository (`https://mobile-sdks.forter.com/android`). Gradle needs credentials to resolve it — **without them the Android build fails at dependency resolution.**

Set them the same way as `GITHUB_USERNAME`/`GITHUB_TOKEN`: as shell environment variables or in `~/.gradle/gradle.properties`, not in a `.env` your app compiles in.

```bash
export FORTER_USERNAME=<forter-maven-username>
export FORTER_PASSWORD=<forter-maven-password>
```

- Get these from your Spreedly representative — they're separate from `FORTER_SITE_ID` (the runtime fraud-signal ID passed to `initSdk`).
- Required only when `@spreedly/react-native-checkout-threeds` is installed. Card-only Android apps that skip the threeds package don't need them.
- `spreedly_github_setup.gradle` (in `@spreedly/react-native-checkout/scripts/`) reads `FORTER_USERNAME`/`FORTER_PASSWORD` from the environment or `~/.gradle/gradle.properties` (a project `.env` also still works) and registers the Forter Maven repository only when both are present and the threeds package is installed — no manual `build.gradle` edits needed.
- Treat these as secrets: never commit them, never log them, and never put them in a `.env` that is compiled into the app.

**Verify:**

```bash
cd android && ./gradlew :app:dependencies --configuration implementation | grep -i spreedly
```

---

## 6. Metro (monorepos only)

```javascript
const { getDefaultConfig } = require('@react-native/metro-config');
const defaultConfig = getDefaultConfig(__dirname);
module.exports = { ...defaultConfig };
```

---

## Production integration checklist

| Item                 | What to verify                                                 | Reference                               |
| -------------------- | -------------------------------------------------------------- | --------------------------------------- |
| GitHub Packages auth | PAT with `read:packages`; `@spreedly` registry configured      | [§ 1](#1-configure-github-packages)     |
| Backend signing      | New signed init params per payment session                     | [§ Initialize](#initialize-the-sdk)     |
| SDK init timing      | Init completes before `SPLTextField` / payment UI              | [§ Initialize](#initialize-the-sdk)     |
| PCI fields           | Card, CVV, expiry use `SPLTextField` only                      | [Hosted Fields](hosted_fields_guide.md) |
| Token handling       | Send token to backend over HTTPS; never log or persist locally | [Security](security.md)                 |
| Platform versions    | RN 0.79+, Android/iOS minimums                                 | [Prerequisites](#prerequisites)         |
| Privacy              | Data safety / privacy manifests reviewed                       | [Unified Privacy](unified_privacy.md)   |

---

## Initialize the SDK

**Important:** Finish `SpreedlyCore.initSdk()` before rendering `SPLTextField` or opening Express Checkout.

Auth params must come from your backend — never hardcode `nonce`, `signature`, or `certificateToken`.

```typescript
import React, { useEffect, useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { SpreedlyCore, type SpreedlySDKInitOptions } from '@spreedly/react-native-checkout';

async function fetchAuthParams() {
  const response = await fetch('https://your-backend.com/api/v1/auth/params');
  if (!response.ok) throw new Error('Failed to fetch auth params');
  return response.json();
}

export function PaymentRoot() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      const authParams = await fetchAuthParams();
      const options: SpreedlySDKInitOptions = {
        token: authParams.certificateToken,
        nonce: authParams.nonce,
        signature: authParams.signature,
        certificateToken: authParams.certificateToken,
        timestamp: String(authParams.timestamp),
        environmentKey: process.env.SPREEDLY_ENVIRONMENT_KEY!, // use react-native-config in production
        forterSiteId: process.env.FORTER_SITE_ID || '',
      };
      await SpreedlyCore.initSdk(options);
      setReady(true);
    })().catch(console.error);
  }, []);

  if (!ready) return <ActivityIndicator />;
  return <YourPaymentScreen />;
}
```

---

## Show a payment UI

Complete [Initialize the SDK](#initialize-the-sdk) first, then choose one of the flows below.

### Express Checkout (pre-built bottom sheet)

Register a result listener, then present the sheet when the user taps Pay:

```typescript
import { useEffect } from 'react';
import { Button } from 'react-native';
import {
  SpreedlyCore,
  SpreedlyEventEmitter,
  SpreedlyEventTypes,
  mapPaymentResult,
} from '@spreedly/react-native-checkout';

export function PayWithExpressCheckout() {
  useEffect(() => {
    const sub = SpreedlyEventEmitter.addListener(
      SpreedlyEventTypes.PAYMENT_BOTTOM_SHEET_RESULT,
      (result) => {
        const mapped = mapPaymentResult(result);
        if (mapped.kind === 'success') {
          // Send mapped.token to your backend over HTTPS
        }
      }
    );
    return () => sub.remove();
  }, []);

  return (
    <Button
      title="Pay"
      onPress={() =>
        SpreedlyCore.paymentBottomSheet({ allowBlankName: false, yearFormat: '4' })
      }
    />
  );
}
```

On **iOS**, you may also embed the `PaymentBottomSheet` component declaratively. See [Express Checkout — Platform embedding](express_checkout_guide.md#platform-embedding).

Full options and theming: [Express Checkout Guide](express_checkout_guide.md).

### Hosted Fields (custom form)

Render secure fields after init, then tokenize when the form is valid:

```typescript
import {
  SPLTextField,
  FormFieldTypes,
  SpreedlyCore,
} from '@spreedly/react-native-checkout';

export function PayWithHostedFields() {
  const fieldTypes = [
    FormFieldTypes.CARD,
    FormFieldTypes.EXPIRY_DATE,
    FormFieldTypes.CVV,
  ];

  const submit = async () => {
    const result = await SpreedlyCore.createCreditCard({ formFieldTypes: fieldTypes });
    // Handle result with mapPaymentResult — send token to your backend on success
  };

  return (
    <>
      <SPLTextField formFieldType={FormFieldTypes.CARD} label="Card number" />
      <SPLTextField formFieldType={FormFieldTypes.EXPIRY_DATE} label="MM/YY" />
      <SPLTextField formFieldType={FormFieldTypes.CVV} label="CVV" />
      {/* Wire submit to your button */}
    </>
  );
}
```

Full API, validation, and security rules: [Hosted Fields Guide](hosted_fields_guide.md).

---

## Authentication parameters

Your backend should expose an endpoint (e.g. `/api/v1/auth/params`) that returns:

| Field              | Description                                                                                                                |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| `nonce`            | Unique value per request, for example a UUID                                                                               |
| `signature`        | Base64-encoded RSA-SHA256 signature of `nonce + timestamp + certificateToken`, created with your certificate's private key |
| `certificateToken` | The token Spreedly returns when you upload your certificate                                                                |
| `timestamp`        | Unix time in seconds, the same value that was signed                                                                       |

Example response (synthetic values):

```json
{
  "nonce": "5b0c9d3e-7f42-4a1b-9c6d-2e8f0a1b3c4d",
  "signature": "BASE64_RSA_SHA256_SIGNATURE",
  "certificateToken": "YOUR_CERTIFICATE_TOKEN",
  "timestamp": "1640995200"
}
```

**Do:** fetch fresh params per init; use HTTPS; rate-limit the endpoint.  
**Don't:** hardcode or cache auth params in the app.

Environment key example (`.env`, not committed):

```bash
SPREEDLY_ENVIRONMENT_KEY=test_your_key_here
```

---

## Payment result handling

```typescript
import {
  mapPaymentResult,
  type PaymentResultRN,
} from '@spreedly/react-native-checkout';

function handlePaymentResult(result: PaymentResultRN) {
  const mapped = mapPaymentResult(result);
  switch (mapped.kind) {
    case 'success':
      sendTokenToBackend(mapped.token); // never log the token
      break;
    case 'validation':
      // show mapped.message / mapped.invalidFields
      break;
    case 'failed':
      // show mapped.message
      break;
    case 'canceled':
      break;
    case 'initial':
      break;
  }
}
```

---

## Error handling

For typed errors, inspect `result.failureDetails` or handle `mapped.kind` branches:

```typescript
import { type PaymentResultRN } from '@spreedly/react-native-checkout';

function handleError(result: PaymentResultRN) {
  switch (result.status) {
    case 'failed':
      const errorType = result.failureDetails?.errorType;
      const message = result.failureDetails?.message;

      switch (errorType) {
        case 'API_ERROR':
          showRetryableError(message);
          break;
        case 'NETWORK_ERROR':
          showNetworkError();
          break;
        case 'VALIDATION_ERROR':
          showValidationError(message);
          break;
        default:
          showGenericError();
      }
      break;

    case 'validation_failed':
      if (result.invalidFields) {
        highlightInvalidFields(result.invalidFields);
      }
      break;
  }
}
```

See [Express Checkout — Error handling](express_checkout_guide.md#error-handling) for user-facing copy patterns.

---

## Telemetry and logging

The SDK sends operational telemetry to Datadog **by default**, so Spreedly can monitor SDK health and failures. You don't need to configure anything for it to run. Card numbers, CVV and expiry dates are never sent. For the full list of what is sent, see [Unified Privacy — Diagnostic telemetry](unified_privacy.md#diagnostic-telemetry).

### Versions sent with telemetry

`initSdk` adds two attributes to every Datadog event, on Android and iOS, so Spreedly can match an issue to your setup:

| Attribute        | Value                                                 |
| ---------------- | ----------------------------------------------------- |
| `rn_version`     | Your app's React Native version, for example `0.79.2` |
| `rn_sdk_version` | Your `@spreedly/react-native-checkout` version        |

You set nothing: core reads both values and passes them to the native SDK (Android SDK 1.6.0+, iOS SDK 1.8.0+). They go to Datadog only, never to Spreedly Core, and stop with the rest of the telemetry when you use `LogLevel.NONE`.

On Android, the native SDK sends your **complete** environment key with telemetry (earlier versions sent the first 4 characters). The environment key is a public identifier, not a secret.

### Reduce or turn off telemetry

Use `SpreedlyCore.setDatadogLogLevel`:

| Call                                              | Telemetry sent to Datadog                                           |
| ------------------------------------------------- | ------------------------------------------------------------------- |
| Default (no call)                                 | All events and logs (debug level and up on iOS, verbose on Android) |
| `SpreedlyCore.setDatadogLogLevel(LogLevel.ERROR)` | Errors only                                                         |
| `SpreedlyCore.setDatadogLogLevel(LogLevel.NONE)`  | None                                                                |

Call it **before** `initSdk` and **again after `initSdk` resolves**:

```typescript
import { SpreedlyCore, LogLevel } from '@spreedly/react-native-checkout';

SpreedlyCore.setDatadogLogLevel(LogLevel.NONE); // iOS: applies before the first event
await SpreedlyCore.initSdk(options);
SpreedlyCore.setDatadogLogLevel(LogLevel.NONE); // Android: applies once the SDK is initialized
```

- **iOS** applies the level immediately, so calling it before `initSdk` stops every event, including the initialization event.
- **Android** applies the level only after the SDK is initialized. The events sent during the first `initSdk` (initialization and configuration) go out before the level can change. The level then stays in effect for later `initSdk` calls.
- The level applies to the whole app. End users have no separate in-SDK opt-out; you control telemetry through this call.

### Console logs and log helpers

- `SpreedlyCore.setLogLevel(level)` controls SDK logs in the device console (Xcode / Logcat) only. It does not change telemetry. Use `LogLevel.DEBUG` while testing.
- `logError`, `logDebug`, `logInfo`, `logWarn` and `logVerbose` send your own messages to Spreedly's telemetry, at the level you set with `setDatadogLogLevel`.
- `setupGlobalErrorHandler()` is opt-in. Once called, it also sends unhandled JavaScript errors (message and stack).
- Log text is sanitized before it is sent, but sanitizing is pattern-based: never pass card data, tokens or shopper personal data to these helpers.

---

## Global configuration (optional)

### Validation parameters

```typescript
SpreedlyCore.setParam('ALLOW_BLANK_NAME', false); // require cardholder name (default false)
SpreedlyCore.setParam('ALLOW_EXPIRED_DATE', false); // reject expired cards (default false)
SpreedlyCore.setParam('ALLOW_BLANK_DATE', false); // require expiry date (default false)
SpreedlyCore.setParam('ALLOW_INTERNATIONAL_ZIP_CODES', true); // accept non-US postal codes
```

These affect both Express Checkout and Hosted Fields. You can also pass `allowBlankName`, `allowExpiredDate`, `allowBlankDate` per-call on `createCreditCard` and `paymentBottomSheet`.

### Theme

```typescript
SpreedlyCore.setGlobalTheme({
  theme: {
    primaryColor: '#0077C8',
    secondaryColor: '#AFB4B5',
    formBorderColor: '#D1D5DB',
    formBackgroundColor: '#FFFFFF',
    fieldBackgroundColor: '#FFFFFF',
    fieldLabelColor: '#6B7280',
    borderRadius: 8,
    fieldShape: 'rounded',
  },
  darkTheme: {
    primaryColor: '#60A5FA',
    secondaryColor: '#9CA3AF',
    formBorderColor: '#374151',
    formBackgroundColor: '#1F2937',
    fieldBackgroundColor: '#111827',
    fieldLabelColor: '#9CA3AF',
    borderRadius: 8,
    fieldShape: 'rounded',
  },
});
```

Full theming: [Theme Guide](theme_guide.md). Capability map: [Hosted Fields and Express capabilities](hosted_and_express_capabilities.md).

---

## API reference

### `SpreedlyCore.initSdk(options: SpreedlySDKInitOptions): Promise<void>`

| Field              | Required | Notes                                                 |
| ------------------ | -------- | ----------------------------------------------------- |
| `token`            | Yes      | Certificate token from backend                        |
| `nonce`            | Yes      | From backend                                          |
| `signature`        | Yes      | From backend                                          |
| `certificateToken` | Yes      | Same as `token` (compat)                              |
| `timestamp`        | Yes      | String                                                |
| `environmentKey`   | Yes      | Spreedly environment key                              |
| `forterSiteId`     | No       | Forter site ID; omit or pass `''` if not using Forter |

### `SpreedlyCore.createCreditCard(options): Promise<CreateCreditCardResult>`

| Field                    | Required | Notes                                                                                                                                                                                                                                               |
| ------------------------ | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `formFieldTypes`         | Yes      | Array of field type strings matching mounted `SPLTextField` instances                                                                                                                                                                               |
| `metadata`               | No       | `{ [key: string]: string }` — additional key-value pairs, stored with the payment method and returned in API responses: never put card data (number, CVV, expiry), tokens, secrets or personal data (names, emails, phone numbers, addresses) in it |
| `mandate`                | No       | Opaque mandate object — see [Mandates](#mandates)                                                                                                                                                                                                   |
| `additionalFields`       | No       | `{ [key: string]: string }` — e.g. `first_name`, `last_name`                                                                                                                                                                                        |
| `fields`                 | No       | `Array<{ type: string; required?: boolean }>` — field config overrides                                                                                                                                                                              |
| `allowBlankName`         | No       | Allow blank cardholder name                                                                                                                                                                                                                         |
| `allowExpiredDate`       | No       | Allow expired expiry dates                                                                                                                                                                                                                          |
| `allowBlankDate`         | No       | Allow blank expiry date                                                                                                                                                                                                                             |
| `eligibleForCardUpdater` | No       | Opt in for Account Updater at tokenization                                                                                                                                                                                                          |

See [Hosted Fields Guide](hosted_fields_guide.md) for full usage.

### Mandates

Agentic flows can attach a **mandate** at tokenization — the record of what a
consumer authorized an agent to spend on their behalf. Pass it as `mandate` on
either `createCreditCard` or `createBankAccount`; it is forwarded verbatim to
Spreedly at `payment_method.mandate`.

The mandate is **opaque to this SDK**. Spreedly owns the schema and validates it
server-side, versioned by `source_version`, so mandate changes never require an
SDK upgrade. The reference wire semantics are ECMA-262 `JSON.stringify`: the
mandate is forwarded exactly as `JSON.stringify` would encode it, and the SDK
omits the field entirely when it is absent or an empty object.

```ts
import { SpreedlyCore, type Mandate } from '@spreedly/react-native-checkout';

const mandate: Mandate = {
  source: 'acp',
  source_version: '1.0',
  raw_mandate: {
    reason: 'one_time',
    max_amount: 5000,
    currency: 'usd',
    checkout_session_id: 'cs_123',
    merchant_id: 'mer_123',
    expires_at: '2026-08-21T00:00:00Z',
  },
  valid_from: '2026-07-21T00:00:00Z',
  valid_until: '2026-08-21T00:00:00Z',
  metadata: { order_id: 'ord_123' },
};

const result = await SpreedlyCore.createCreditCard({
  formFieldTypes: ['CARD', 'CVV', 'EXPIRY_DATE'],
  mandate,
});
```

Things worth knowing:

- **Never put cardholder data in a mandate.** Card numbers, CVVs and bank
  account numbers belong only in the secure fields.
- **`source_version` is the literal `'1.0'`.** A date value is rejected.
- **Do not send a `rules` array.** Spreedly generates rules server-side from
  `raw_mandate`; a supplied one is ignored at best.
- **Numbers stay numbers.** `max_amount: 5000` reaches the wire as `5000`, not
  `"5000"` — the SDK preserves types across the native bridge.
- **The full `raw_mandate` field set above is valid only for `source: 'acp'`.**
- **`NaN` and `Infinity` encode as `null`**, matching `JSON.stringify`. Nothing
  else about a mandate value is silently changed.
- **A mandate that cannot be represented fails the call.** If any value in the
  mandate has no JSON representation at all, tokenization fails with an error
  naming the offending key — the SDK never silently drops or alters a mandate.
  Absent or empty mandates are the only case that's simply omitted.
- **There is no client-side size or content limit.** A client-side cap would be
  bypassable, so enforcement is server-side.

### `SpreedlyCore.paymentBottomSheet(options?): void`

| Field              | Required | Notes                                                                                                                                                                                                                                                             |
| ------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `allowBlankName`   | No       | Allow empty name field                                                                                                                                                                                                                                            |
| `allowExpiredDate` | No       | Allow expired dates                                                                                                                                                                                                                                               |
| `allowBlankDate`   | No       | Allow empty expiry                                                                                                                                                                                                                                                |
| `yearFormat`       | No       | `'2'` or `'4'` — year display                                                                                                                                                                                                                                     |
| `nameDisplayMode`  | No       | `'singleField'` or `'separateFields'`                                                                                                                                                                                                                             |
| `cardNumberFormat` | No       | `'PRETTY'`, `'PLAIN'`, or `'MASKED'`                                                                                                                                                                                                                              |
| `enableAutofill`   | No       | OS autofill on sheet fields (default `true`)                                                                                                                                                                                                                      |
| `otherFields`      | No       | `FieldDescriptor[]` — additional form fields (`type`, optional `required`)                                                                                                                                                                                        |
| `metadata`         | No       | `{ [key: string]: string }` — added to the tokenized card's `payment_method.metadata`, which is stored and returned in API responses: never put card data (number, CVV, expiry), tokens, secrets or personal data (names, emails, phone numbers, addresses) in it |
| `theme`            | No       | `BaseThemeConfig` — light mode colors                                                                                                                                                                                                                             |
| `darkTheme`        | No       | `BaseThemeConfig` — dark mode colors                                                                                                                                                                                                                              |

See [Express Checkout Guide](express_checkout_guide.md#configuration-options) for full options and theming.

### `SpreedlyCore.showThreeDSChallenge(managedOrderToken, transactionToken): void`

Display the 3DS challenge UI to authenticate a transaction. See [3DS Guide](3ds_guide.md).

### `SpreedlyCore.hideThreeDSChallenge(): void`

Programmatically dismiss the 3DS challenge UI. Use for edge cases like session timeouts.

### `SpreedlyCore.recachePaymentMethod(options): void`

CVV recache for saved cards. See [CVV Recaching Guide](cvv_recaching_guide.md).

### `SpreedlyCore.setGlobalTheme(options): void`

Set theme for all SDK components. See [Theme Guide](theme_guide.md).

### `SpreedlyCore.setParam(parameter, value): void`

Set global validation parameters. See [Global configuration](#global-configuration-optional).

### `SpreedlyCore.isSdkInitialized(): Promise<boolean>`

Check whether `initSdk` has completed.

### `SpreedlyCore.areAllFieldsValid(fieldTypes): Promise<boolean>`

Pre-submit validation across mounted `SPLTextField` instances.

### Merchant custom field validators

Register allowlisted catalogue validators. Your callback owns the rule; native Spreedly owns blur / Pay / tokenize timing. Do not put CHD or ACH fields in this API.

```typescript
import {
  addValidation,
  removeValidation,
  runCustomValidationBeforeSubmit,
  CustomValidatableFields,
} from '@spreedly/react-native-checkout';

addValidation(CustomValidatableFields.ZIP, (value, fields) => {
  if (value.trim().length < 5) {
    return { isValid: false, errorMessage: 'ZIP too short' };
  }
  return { isValid: true };
});

const ok = await runCustomValidationBeforeSubmit();
if (!ok) return;

removeValidation(CustomValidatableFields.ZIP);
```

| Export                                               | Notes                                                                                                                                                                                 |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `addValidation(field, validator)`                    | Forwards to native `Spreedly.addValidation`. `field` is a `CustomValidatableFields` wire key (`zip`, `email`, `shipping_city`, …).                                                    |
| `removeValidation(field)`                            | Forwards to native `Spreedly.removeValidation`.                                                                                                                                       |
| `removeAllValidations()`                             | JS helper that calls `removeValidation` for every registered field.                                                                                                                   |
| `runCustomValidationBeforeSubmit(additionalFields?)` | Returns `true` when every registered validator passed. Call on the **headless** path before `createCreditCard`. Express (`paymentBottomSheet`) already runs custom validators on Pay. |
| `CustomValidatableFields`                            | 29 allowlisted wire keys matching native iOS / Android.                                                                                                                               |

**Platform notes:** Android hosted fields run a registered validator on blur automatically. iOS hosted fields need `enableCustomValidationOnBlur` on `SPLTextField`. ACH (`createBankAccount`) does not invoke merchant custom validators.

Full snippet and blur prop: [Hosted Fields — Merchant custom field validators](hosted_fields_guide.md#merchant-custom-field-validators).

### `SpreedlyCore.resetPaymentState(): void`

Clear hosted state, validation, and display. See [Hosted Fields — `resetPaymentState`](hosted_fields_guide.md#resetpaymentstate).

### `SpreedlyCore.setNumberFormat(format): void`

Set PAN display format: `'PRETTY'`, `'PLAIN'`, or `'MASKED'`.

### `SpreedlyCore.toggleMask(): void`

Toggle global PAN/CVV mask state.

### `<SPLTextField>`

Secure hosted field component. Required props: `formFieldType`, `label`.

```typescript
<SPLTextField
  formFieldType={FormFieldTypes.CARD}
  label="Card Number"
  errorMessage={cardError}
  theme={lightTheme}
  darkTheme={darkTheme}
  isRequired={true}
  enableAutofill={true}
  forceMaskOnLifecycleStop={true}
  style={{ marginBottom: 16 }}
  onValidationChange={(isValid) => setCardValid(isValid)}
  onFieldStateChange={(state) => setCardScheme(state.cardScheme)}
  onFocusChanged={(focused) => setCardFocused(focused)}
/>
```

| Prop                           | Required | Notes                                                                                                              |
| ------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `formFieldType`                | Yes      | Field id — e.g. `FormFieldTypes.CARD`                                                                              |
| `label`                        | Yes      | In-field placeholder/caption (not `placeholder`)                                                                   |
| `title`                        | No       | Text above the field — **iOS only**                                                                                |
| `errorMessage`                 | No       | Merchant-controlled error banner below the field                                                                   |
| `theme` / `darkTheme`          | No       | `CustomThemeConfig` color overrides                                                                                |
| `isRequired`                   | No       | Native required validation (default `true`)                                                                        |
| `yearFormat`                   | No       | `'2'` or `'4'` for expiry fields                                                                                   |
| `enableAutofill`               | No       | OS autofill (default `true`)                                                                                       |
| `forceMaskOnLifecycleStop`     | No       | Mask PAN on app background (default `true`)                                                                        |
| `shouldFocus`                  | No       | Request focus on mount                                                                                             |
| `imeAction` / `onImeAction`    | No       | IME Next/Done + keyboard submit                                                                                    |
| `onFieldStateChange`           | No       | `HostedFieldStatePayload` — scheme, lengths, validity, mask flags                                                  |
| `onValidationChange`           | No       | `(isValid: boolean) => void`                                                                                       |
| `onFocusChanged`               | No       | `(focused: boolean) => void`                                                                                       |
| `onContentSizeChange`          | No       | Layout callback                                                                                                    |
| `cardPanTrailingIcons`         | No       | Custom brand icons — see [Hosted Fields — custom card brand icons](hosted_fields_guide.md#custom-card-brand-icons) |
| `enableCustomValidationOnBlur` | No       | iOS: run registered custom validators on blur. Android: no-op — blur runs when a validator is registered.          |

Full props and platform behavior: [Hosted Fields — SPLTextField props reference](hosted_fields_guide.md#spltextfield-props-reference).

### `FormFieldTypes`

**Sensitive fields** (must use `SPLTextField`):

| Constant      | Field                   |
| ------------- | ----------------------- |
| `CARD`        | Credit card number      |
| `CVV`         | Security code           |
| `EXPIRY_DATE` | Expiration date (MM/YY) |

**Other fields** (can use `SPLTextField` or standard `TextInput` with `additionalFields`):

| Constant                             | Field                         |
| ------------------------------------ | ----------------------------- |
| `MONTH`                              | Expiration month              |
| `YEAR`                               | Expiration year               |
| `YEAR_SECONDARY`                     | Secondary year field          |
| `NAME`                               | Cardholder name               |
| `ADDRESS_LINE_1`                     | Address line 1                |
| `ADDRESS_LINE_2`                     | Address line 2                |
| `CITY`                               | City                          |
| `STATE`                              | State / Province              |
| `ZIP`                                | Postal code                   |
| `EMAIL`                              | Email address                 |
| `COMPANY`                            | Company                       |
| `COUNTRY`                            | Country                       |
| `PHONE_NUMBER`                       | Phone number                  |
| `HOUSE_NUMBER_OR_NAME`               | House number or name          |
| `STREET`                             | Street                        |
| `STREET_LINE_2`                      | Street line 2                 |
| `PHONE_NUMBER_COUNTRY_CODE`          | Phone country code            |
| `PHONE_NUMBER_AREA_CODE`             | Phone area code               |
| `SHIPPING_ADDRESS_1`                 | Shipping address line 1       |
| `SHIPPING_ADDRESS_2`                 | Shipping address line 2       |
| `SHIPPING_CITY`                      | Shipping city                 |
| `SHIPPING_STATE`                     | Shipping state                |
| `SHIPPING_ZIP`                       | Shipping postal code          |
| `SHIPPING_COUNTRY`                   | Shipping country              |
| `SHIPPING_PHONE_NUMBER`              | Shipping phone                |
| `SHIPPING_HOUSE_NUMBER_OR_NAME`      | Shipping house number or name |
| `SHIPPING_STREET`                    | Shipping street               |
| `SHIPPING_STREET_LINE_2`             | Shipping street line 2        |
| `SHIPPING_PHONE_NUMBER_COUNTRY_CODE` | Shipping phone country code   |
| `SHIPPING_PHONE_NUMBER_AREA_CODE`    | Shipping phone area code      |

`FormFieldTypes` also includes `FIRST_NAME`, `LAST_NAME`, and `FULL_NAME` for hosted name layouts.

### `AdditionalFields`

Includes hosted catalogue fields used with Express `otherFields` / hosted additional fields (same string constants as `FormFieldTypes` for overlapping keys), including contact, street-split, phone codes, and shipping twins:

| Constant                             | Field                         |
| ------------------------------------ | ----------------------------- |
| `COUNTRY`                            | Country                       |
| `PHONE_NUMBER`                       | Phone number                  |
| `EMAIL`                              | Email address                 |
| `COMPANY`                            | Company                       |
| `HOUSE_NUMBER_OR_NAME`               | House number or name          |
| `STREET`                             | Street                        |
| `STREET_LINE_2`                      | Street line 2                 |
| `PHONE_NUMBER_COUNTRY_CODE`          | Phone country code            |
| `PHONE_NUMBER_AREA_CODE`             | Phone area code               |
| `SHIPPING_ADDRESS_1`                 | Shipping address line 1       |
| `SHIPPING_ADDRESS_2`                 | Shipping address line 2       |
| `SHIPPING_CITY`                      | Shipping city                 |
| `SHIPPING_STATE`                     | Shipping state                |
| `SHIPPING_ZIP`                       | Shipping postal code          |
| `SHIPPING_COUNTRY`                   | Shipping country              |
| `SHIPPING_PHONE_NUMBER`              | Shipping phone                |
| `SHIPPING_HOUSE_NUMBER_OR_NAME`      | Shipping house number or name |
| `SHIPPING_STREET`                    | Shipping street               |
| `SHIPPING_STREET_LINE_2`             | Shipping street line 2        |
| `SHIPPING_PHONE_NUMBER_COUNTRY_CODE` | Shipping phone country code   |
| `SHIPPING_PHONE_NUMBER_AREA_CODE`    | Shipping phone area code      |

### Events (`SpreedlyEventTypes`)

Subscribe via `SpreedlyEventEmitter.addListener(eventType, callback)`. Clean up in `useEffect` return.

```typescript
const SpreedlyEventTypes = {
  PAYMENT_BOTTOM_SHEET_RESULT: 'onPaymentBottomSheetResult',
  RECACHE_RESULT: 'onRecacheResult',
  THREE_DS_CHALLENGE_RESULT: 'onThreeDSChallengeResult',
  GATEWAY_SPECIFIC_3DS_TRIGGER_COMPLETION:
    'onGatewaySpecific3DSTriggerCompletion',
  GATEWAY_SPECIFIC_3DS_CHALLENGE_READY: 'onGatewaySpecific3DSChallengeReady',
  GATEWAY_SPECIFIC_3DS_RESULT: 'onGatewaySpecific3DSResult',
  OFFSITE_PAYMENT_RESULT: 'onOffsitePaymentResult',
  CUSTOM_FIELD_VALIDATION: 'onCustomFieldValidation',
} as const;
```

**Event payload types:**

| Event                         | Payload type                                                                                                                          | Guide                                                                    |
| ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `PAYMENT_BOTTOM_SHEET_RESULT` | `PaymentResultRN` — use `mapPaymentResult()`                                                                                          | [Express Checkout](express_checkout_guide.md)                            |
| `RECACHE_RESULT`              | `RecacheResult` (`status: 'completed' \| 'failed' \| 'canceled' \| ...`)                                                              | [CVV Recaching](cvv_recaching_guide.md)                                  |
| `THREE_DS_CHALLENGE_RESULT`   | `ThreeDSChallengeResult` (see below)                                                                                                  | [3DS Guide](3ds_guide.md)                                                |
| `GATEWAY_SPECIFIC_3DS_*`      | Gateway-specific typed events                                                                                                         | [3DS Gateway Guide](3ds_gateway_guide.md)                                |
| `OFFSITE_PAYMENT_RESULT`      | `OffsitePaymentResult` (`status`, `transactionToken`)                                                                                 | [Offsite Payments](offsite_payments_guide.md)                            |
| `CUSTOM_FIELD_VALIDATION`     | Internal bridge payload (`requestId`, `field`, `value`, `fields`). Prefer `addValidation` — the JS bridge already handles this event. | [Hosted Fields](hosted_fields_guide.md#merchant-custom-field-validators) |

**3DS challenge result type:**

```typescript
type ThreeDSChallengeResult =
  | { status: 'success'; transactionId?: string }
  | { status: 'failed'; message?: string };
```

**Payment result types (used by `createCreditCard` and bottom sheet events):**

```typescript
type PaymentResultRN =
  | { status: 'initial' }
  | { status: 'canceled' }
  | {
      status: 'completed';
      token?: string;
      shouldRetain?: boolean;
      state?: string;
      paymentMethodUpdatedAt?: string;
      paymentMethodResponse?: PaymentMethodResponse;
    }
  | { status: 'failed'; failureDetails?: FailureDetails }
  | { status: 'validation_failed'; invalidFields?: string[] };

type FailureDetails = {
  errorType?: 'API_ERROR' | 'NETWORK_ERROR' | 'UNKNOWN_ERROR';
  message?: string;
  apiError?: string;
  statusCode?: number;
  validationErrors?: Array<{
    fieldName: string;
    errorKey?: string;
    errorMessage?: string;
  }>;
  state?: string;
};

type MappedOutcome =
  | { kind: 'success'; token: string; shouldRetain: boolean }
  | { kind: 'validation'; invalidFields: string[]; message: string }
  | { kind: 'failed'; message: string; errorType?: PaymentErrorType }
  | { kind: 'canceled' }
  | { kind: 'initial' };
```

`mapPaymentResult()` normalizes status into `MappedOutcome` for UI handling. The raw `PaymentResultRN` (including `paymentMethodResponse` on success) remains available on the promise/event payload before mapping.

### Theme types

```typescript
interface BaseThemeConfig {
  primaryColor: string;
  secondaryColor: string;
  formBorderColor: string;
  formBackgroundColor: string;
  fieldBackgroundColor: string;
  fieldLabelColor: string;
  borderRadius: number;
  fieldShape: string;
  placeholderColor?: string;
  textColor?: string;
  disabledTextColor?: string;
  iconColor?: string;
}

interface GlobalThemeOptions {
  theme?: BaseThemeConfig;
  darkTheme?: BaseThemeConfig;
}
```

### Enums and constants

```typescript
enum LogLevel {
  VERBOSE = 'VERBOSE',
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
  NONE = 'NONE', // no output; see Telemetry and logging
}
enum YearFormat {
  TwoDigit = '2',
  FourDigit = '4',
}
enum NameDisplayMode {
  SeparateFields = 'separateFields',
  SingleField = 'singleField',
}

const ImeActions = {
  Unspecified: 'Unspecified',
  None: 'None',
  Default: 'Default',
  Go: 'Go',
  Search: 'Search',
  Send: 'Send',
  Previous: 'Previous',
  Next: 'Next',
  Done: 'Done',
} as const;
```

---

## SDK capabilities overview

Complete list of merchant-facing features in the React Native Checkout SDK. Use this to confirm your integration covers every flow you need.

| Capability                                    | API / Component                                                                                                            | Guide                                                                                                |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Express Checkout** (pre-built bottom sheet) | `SpreedlyCore.paymentBottomSheet()` or `<PaymentBottomSheet />`                                                            | [Express Checkout](express_checkout_guide.md)                                                        |
| **Hosted Fields** (custom card form)          | `<SPLTextField>` + `SpreedlyCore.createCreditCard()`                                                                       | [Hosted Fields](hosted_fields_guide.md)                                                              |
| **PAN masking / format toggle**               | `setNumberFormat()`, `toggleMask()`, `getHostedCardDisplayState()`                                                         | [Hosted Fields — PAN display](hosted_fields_guide.md#pan-display-masking-and-hosted-field-snapshots) |
| **Field state observation**                   | `onFieldStateChange` → `HostedFieldStatePayload` (scheme, IIN, lengths, validity)                                          | [Hosted Fields — props](hosted_fields_guide.md#spltextfield-props-reference)                         |
| **Pre-submit validation**                     | `areAllFieldsValid(fieldTypes)`, `onValidationChange` per field                                                            | [Hosted Fields — validation](hosted_fields_guide.md#pre-submit-native-validation-areallfieldsvalid)  |
| **Validation parameters**                     | `setParam(ValidationParameter, value)`                                                                                     | [Global configuration](#global-configuration-optional)                                               |
| **Form reset**                                | `resetPaymentState()`                                                                                                      | [Hosted Fields — reset](hosted_fields_guide.md#resetpaymentstate)                                    |
| **Custom card brand icons**                   | `cardPanTrailingIcons` prop on `SPLTextField`                                                                              | [Hosted Fields — icons](hosted_fields_guide.md#custom-card-brand-icons)                              |
| **Theming / dark mode**                       | `setGlobalTheme()`, per-component `theme` / `darkTheme`                                                                    | [Theme Guide](theme_guide.md)                                                                        |
| **3D Secure (Forter global)**                 | `showThreeDSChallenge()`, `hideThreeDSChallenge()`                                                                         | [3DS Guide](3ds_guide.md)                                                                            |
| **3D Secure (gateway-specific)**              | `GatewaySpecific3DS` class                                                                                                 | [3DS Gateway Guide](3ds_gateway_guide.md)                                                            |
| **ACH bank account (drop-in sheet)**          | `achBankAccountBottomSheet()`                                                                                              | [ACH Bank Account](ach_bank_account_guide.md)                                                        |
| **ACH bank account (custom form)**            | `<SPLTextField>` + `createBankAccount()`                                                                                   | [ACH Bank Account](ach_bank_account_guide.md)                                                        |
| **CVV recaching**                             | `recachePaymentMethod()`                                                                                                   | [CVV Recaching](cvv_recaching_guide.md)                                                              |
| **Stripe APM** (iDEAL, Bancontact, etc.)      | `StripeAPM.presentCheckout()` from `@spreedly/react-native-checkout-stripe-apm`                                            | [Stripe APM](stripe_apm_guide.md)                                                                    |
| **Braintree APM** (PayPal, Venmo)             | `BraintreeAPM.presentCheckout()` from `@spreedly/react-native-checkout-braintree-apm`                                      | [Braintree Payments](braintree_payment_guide.md)                                                     |
| **Google Pay** (Android only, not on iOS)     | `<GooglePayButton>` + `GooglePay` from `@spreedly/react-native-checkout-google-pay`                                        | [Google Pay](google_pay_guide.md)                                                                    |
| **Offsite payments** (PIX, Boleto, etc.)      | `OffsitePayment` object                                                                                                    | [Offsite Payments](offsite_payments_guide.md)                                                        |
| **Screen capture protection**                 | `ScreenSecurity.activateProtection()` / `.deactivateProtection()`                                                          | [Security](security.md)                                                                              |
| **Screenshot / recording detection**          | `ScreenSecurity.addScreenshotListener()`, `addScreenRecordingListener()`                                                   | [Security](security.md)                                                                              |
| **Logging / telemetry**                       | `setDatadogLogLevel()`, `setLogLevel()`, `logError()`, `logDebug()`, `logInfo()`, `logWarn()`, `setupGlobalErrorHandler()` | [Telemetry and logging](#telemetry-and-logging)                                                      |
| **Form-level validation helper**              | `ValidationManager.isFormValid(fields, fieldValidation)`                                                                   | [Hosted Fields](hosted_fields_guide.md)                                                              |
| **Payment result mapping**                    | `mapPaymentResult()` → `MappedOutcome`                                                                                     | [Payment result handling](#payment-result-handling)                                                  |

---

## Best practices

- Initialize once at app start (after auth params load); gate payment UI until ready.
- Use `mapPaymentResult()` for Express Checkout outcomes.
- Enable screenshot protection on payment screens: `ScreenSecurity.activateProtection()`.
- Debounce validation callbacks if building large hosted forms.
- Use `React.memo()` on `SPLTextField` wrappers to avoid unnecessary re-renders.
- Clear listeners on unmount — all `SpreedlyEventEmitter` subscriptions must call `.remove()`.

---

## Security integration checklist

### Credentials and secrets

- [ ] Environment keys stored in `.env` file (never hardcoded)
- [ ] `.env` file added to `.gitignore`
- [ ] GitHub tokens have minimal required permissions (`read:packages`)
- [ ] No credentials in version control history
- [ ] No credentials in log files or error messages

### Mobile app security

- [ ] Screenshot prevention enabled on payment screens (`ScreenSecurity.activateProtection()`)
- [ ] Payment screens timeout after inactivity
- [ ] Sensitive data cleared when app backgrounds (`forceMaskOnLifecycleStop` on `SPLTextField`)

### Token handling

- [ ] Tokens sent to backend immediately after receipt over HTTPS
- [ ] No tokens stored in AsyncStorage, UserDefaults, or SharedPreferences
- [ ] No tokens in Redux persist or similar state persistence
- [ ] Token cleared from memory after processing
- [ ] Only transaction IDs and status stored locally

### Payment fields

- [ ] Card number uses `SPLTextField` with `FormFieldTypes.CARD` (never custom `TextInput`)
- [ ] CVV uses `SPLTextField` with `FormFieldTypes.CVV` (never custom `TextInput`)
- [ ] Expiry uses `SPLTextField` with `FormFieldTypes.EXPIRY_DATE` (never custom `TextInput`)
- [ ] Routing number uses `SPLTextField` with `FormFieldTypes.ROUTING_NUMBER` (never custom `TextInput`)
- [ ] Account number uses `SPLTextField` with `FormFieldTypes.ACCOUNT_NUMBER` (never custom `TextInput`)
- [ ] No sensitive fields sent via `additionalFields`

### Validation and error handling

- [ ] Fresh auth params fetched per checkout session
- [ ] Error messages do not expose sensitive data or internal details
- [ ] Failed attempts logged without sensitive data (`logError`)

### Development and deployment

- [ ] Separate test and production environment keys
- [ ] CI/CD pipelines use secure credential management
- [ ] Production builds use release signing
- [ ] Security audit performed before production release

See [Security](security.md) for vulnerability reporting and PCI-aligned practices.

---

## Troubleshooting

### GitHub Packages / `401 Unauthorized`

**Problem:** Build fails with authentication errors during `yarn install` or `npm install`.

```bash
# Confirm PAT has read:packages scope
npm whoami --registry=https://npm.pkg.github.com

# Verify registry and token in .npmrc / .yarnrc.yml
cat .npmrc | grep spreedly
cat .yarnrc.yml | grep spreedly

# Check environment variables (prints only the first characters of the token)
echo $GITHUB_USERNAME
echo ${GITHUB_TOKEN:0:4}
```

- Confirm PAT has **`read:packages`**
- Verify `@spreedly:registry` and `GITHUB_TOKEN` in `.npmrc` / `.yarnrc.yml`
- Ensure `GITHUB_USERNAME` / `GITHUB_TOKEN` are set in the terminal you install and build from. See [Build credentials](#build-credentials).

### Pod setup script not found

**Problem:** `cannot load such file -- ./scripts/spreedly_pods_setup.rb`

```bash
# Verify the script exists
ls node_modules/@spreedly/react-native-checkout/scripts/
node -p "require.resolve('@spreedly/react-native-checkout/scripts/spreedly_pods_setup.rb')"
```

Update `Podfile` `require` path per [§ 4](#4-ios-setup). Alternative `require` if the above fails:

```ruby
require Pod::Executable.execute_command('node', ['-p',
  'require("path").join(
    require("path").dirname(require.resolve("@spreedly/react-native-checkout/package.json")),
    "scripts/spreedly_pods_setup.rb"
  )', __dir__]).strip
```

### GitHub credentials not set (iOS setup script)

**Problem:** `Error: GITHUB_USERNAME and GITHUB_TOKEN are not set` when running `setup_local_dev_ios.sh`.

The script reads them from the shell environment first, then from a project-root `.env`. Set them in your shell (see [Build credentials](#build-credentials)) and run it again from the same terminal:

```bash
echo ${GITHUB_TOKEN:0:4}   # prints the first characters only; empty means not set
```

### SDK init fails

**Problem:** `SpreedlyCore.initSdk()` throws or the SDK does not initialize.

```typescript
// Validate all fields before init
const options = {
  token: authParams.certificateToken, // must not be empty
  nonce: authParams.nonce, // must not be empty
  signature: authParams.signature, // must not be empty
  certificateToken: authParams.certificateToken,
  timestamp: String(authParams.timestamp), // must be a string
  environmentKey: 'your_environment_key', // must not be empty
  forterSiteId: '', // optional
};
```

Do not render `SPLTextField` or call `paymentBottomSheet` before `initSdk` resolves. Doing so can cause `windowRecomposer` errors on Android.

### Android `Cannot locate windowRecomposer` during navigation (1.0.9)

**Problem:** App crashes when navigating to a screen that mounts `SPLTextField` (especially with react-native-screens / Fabric), with:

```
IllegalStateException: Cannot locate windowRecomposer; View ... ComposeView ... is not attached to a window
  at SPLTextFieldView.onMeasure
  at SurfaceMountingManager.updateLayout
```

A follow-on react-native-screens error (`DecorView is required for applying inset correction, but was null`) can appear after Fabric aborts mid-mount. That is a downstream symptom of the same failure.

**Cause (1.0.9):** The Android hosted-field view measured its Compose child before the view was attached to a window. Fabric can run that measure pass during screen pre-mount. This is an SDK bug, not a merchant navigation or integration mistake.

**Fix:** Upgrade `@spreedly/react-native-checkout` to **1.0.10 or later**. No merchant code change is required.

**Not the same as:** rendering fields before `initSdk` completes (see above). If you still see `windowRecomposer` after upgrading, confirm `initSdk` has resolved before mounting `SPLTextField`.

### Fields not validating

**Problem:** `onValidationChange` not firing or fields show no errors.

```typescript
<SPLTextField
  formFieldType={FormFieldTypes.CARD}
  label="Card Number"
  onValidationChange={(isValid) => {
    console.log('Card valid:', isValid);
    setCardValid(isValid);
  }}
/>
```

Confirm SDK init completed before mounting fields. If using Express Checkout, validation is handled internally.

### Metro cannot resolve package

```bash
npx react-native start --reset-cache
```

For monorepos, ensure Metro resolves `@spreedly` correctly:

```bash
rm -rf node_modules
yarn install
cd ios && bundle exec pod install && cd ..
```

### iOS build errors

**Problem:** CocoaPods or Xcode build failures.

```bash
# Clean and reinstall pods
cd ios
rm -rf Pods/ Podfile.lock
bundle install
bundle exec pod install --repo-update

# Clean Xcode build
rm -rf ios/build
```

If Xcode reports non-modular include errors, "file not found" errors on a clean build, or a Swift compiler crash while building Stripe pods, add `spreedly_post_install(installer)` inside `post_install` after `react_native_post_install` in your Podfile — it covers all three.

### `this SDK is not supported by the compiler` (Swift version mismatch)

Prebuilt Spreedly XCFrameworks (tag from `spreedly_native_sdk_versions.json`, currently **1.8.0**) are built with Xcode 27.1 (Swift 6.4). Xcode 26.x and older cannot build against them (`failed to build module`): use Xcode 27 or newer. A newer Xcode 27.x patch release can reject the binary `.swiftmodule` and cascade into errors like `no type named 'ClickToPayBillingFields' in module 'SpreedlyCore'`; the steps below fix that.

1. Ensure `spreedly_post_install(installer)` runs in your Podfile (it strips binary module artifacts and keeps `.swiftinterface`).
2. Re-pack / reinstall core so you pick up the updated `spreedly_pods_setup.rb`, then:

```bash
cd ios
bundle exec pod install
rm -rf ~/Library/Developer/Xcode/DerivedData/*
cd ..
yarn ios
```

3. Optional immediate strip without waiting for a new tarball (run from the app `ios/` folder):

```bash
find Pods -path '*/Spreedly*.xcframework/*' -path '*.swiftmodule/*' -type f ! -name '*.swiftinterface' -delete
```

Permanent fix on the native side is a new `checkout-ios-package` tag rebuilt with the current Xcode.

### Android build errors

**Problem:** Gradle sync or build failures.

```bash
cd android
./gradlew clean
./gradlew :app:dependencies --configuration implementation | grep -i spreedly
```

Ensure `android/gradle/wrapper/gradle-wrapper.properties` has Gradle **8.11.1+**.

### Kotlin / Compose build errors

**Problem:** Version mismatch errors like `Could not find compose-compiler-plugin-embeddable`, `sourceInformation` duplicates, or `KotlinTopLevelExtension` class/interface mismatch.

**Root cause:** The SDK uses Jetpack Compose and kotlinx-serialization, which require their Gradle plugins on the host app's `buildscript` classpath at versions matching KGP.

**Solution:** Pin all three plugins to `${kotlinVersion}` in root `android/build.gradle` per [§ 5](#5-android-setup):

```gradle
buildscript {
    ext { kotlinVersion = "2.1.20" } // minimum supported version
    dependencies {
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${kotlinVersion}")
        classpath("org.jetbrains.kotlin:kotlin-serialization:${kotlinVersion}")
        classpath("org.jetbrains.kotlin:compose-compiler-gradle-plugin:${kotlinVersion}")
    }
}
```

Use `compilerOptions { freeCompilerArgs.add(...) }` — not the deprecated `kotlinOptions { freeCompilerArgs += ... }` which causes `sourceInformation` duplicates.

If you still see Kotlin metadata-version errors from precompiled dependencies, try this in the root `android/build.gradle`:

```gradle
subprojects { subproject ->
    subproject.tasks.withType(org.jetbrains.kotlin.gradle.tasks.KotlinCompile).configureEach {
        compilerOptions {
            freeCompilerArgs.add("-Xskip-metadata-version-check")
        }
    }
}
```

Details: [RN 0.79+ requirements](rn_079_requirement.md).

### `checkDebugAarMetadata` / `androidx.browser` failures

**Problem:** Build fails during `:app:checkDebugAarMetadata` requiring higher `compileSdkVersion`.

**Solution:** Set `compileSdkVersion = 36` and use AGP **8.12.0+** with Gradle **8.11.1+** in your root `android/build.gradle`. See [§ 5](#5-android-setup).

### Android Lint failures with Kotlin 2.1

**Problem:** `Unexpected failure during lint analysis` or `KaCallableMemberCall` class/interface errors.

**Solution:** The SDK's published `android/build.gradle` includes lint configuration to handle this. Verify your `kotlinVersion = "2.1.20"` or newer is set correctly, then:

```bash
cd android
./gradlew lintDebug   # test lint
./gradlew build       # full build
```

More symptom-based fixes: [Express Checkout — Troubleshooting](express_checkout_guide.md#troubleshooting), [Hosted Fields Guide](hosted_fields_guide.md).

---

## Next steps

- [Express Checkout](express_checkout_guide.md) — bottom sheet, `otherFields`, theming
- [Hosted Fields](hosted_fields_guide.md) — custom forms, `createCreditCard`
- [3DS Guide](3ds_guide.md) — Forter 3DS
- [Testing Guide](testing_guide.md) — test cards and flows
- [From legacy iFrame / WebView](migration/from-legacy.md)
- [Example app](https://github.com/spreedly/checkout-react-native-example)

---

## Support

- [Spreedly Documentation](https://docs.spreedly.com/)
- [Releases & changelog](https://github.com/spreedly/checkout-react-native-packages/releases)
- [Support Portal](https://spreedly.com/support/)
