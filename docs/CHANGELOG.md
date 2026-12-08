# CHANGELOG

## [1.6.0] - 2026-12-07

### Added

- **Apple Pay (iOS only)** — new optional package `@spreedly/react-native-checkout-apple-pay`, wrapping the iOS SDK's `SpreedlyApplePay` module (iOS SDK 1.8.0): `ApplePayButton` (Apple's official button + sheet with the required `signedAuth` (fresh signed auth for every attempt) and `processPayment` (server charge), optional `prepareForPresentation`, field errors on decline, pending / status-unknown handling), `ApplePaySetUpButton`, availability checks, `openWalletSetup`, subscriptions (merchant tokens), and an Apple Pay row in the card drop-in (`ApplePay.setDropInWallet`). No-op on Android. See the [Apple Pay guide](guides/apple_pay_guide.md).
- Core ships `scripts/SpreedlyApplePay.podspec`, which installs the prebuilt `SpreedlyApplePay.xcframework` from the same `checkout-ios-package` release as the other Spreedly pods (the iOS SDK publishes Apple Pay for Swift Package Manager only). `init_spreedly_checkout_pods()` uses it automatically when the Apple Pay package is installed.
- On iOS, `paymentBottomSheet` `walletDividerLabel` (Android-only in 1.5.0) now also sets the divider text above the Apple Pay row, and the new iOS option `dismissOnWalletButtonSuccess` controls whether the sheet closes after an Apple Pay success. The embedded `PaymentBottomSheet` gets a `walletDividerLabel` prop (iOS).
- `onPaymentBottomSheetResult` results from the drop-in's Apple Pay row carry `isWalletPayment: true`, kept on `mapPaymentResult`'s `success` outcome (already charged by `processPayment`: don't charge again); payment results carry `isApplePayMerchantToken` / `applePayMerchantTokenIdentifier` (completed) and `isStatusUnknown` (failed); payment method responses carry `mpan_metadata` (iOS Apple Pay).

### Changed

- `FinalPaymentResult` / `PaymentResultRN` gain a `pending` status, and `mapPaymentResult` a `{ kind: 'pending' }` outcome (iOS wallet checkouts only). If you `switch` exhaustively on `status` or `kind` in TypeScript, add a `pending` case. The modal payment sheet stays open while a wallet payment is pending.

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.6.0   |
| iOS      | checkout-ios-package   | 1.8.0   |

---

## [1.5.0] - 2026-12-01

### Fixed

- Dependabot/audit security patches for dependencies (via Yarn resolutions) and the example app's Ruby gems.
- Recache `theme` / `darkTheme` passed at the root of `recachePaymentMethod` options are no longer dropped on iOS and Android. `RecacheConfig` now types `theme`, `darkTheme`, `allowBlankName`, `allowExpiredDate` and `allowBlankDate`. Root-level `theme` / `darkTheme` are **deprecated**: pass them inside `config` (`config` wins when both are set).
- iOS recache, payment and ACH sheets now open over an existing modal or `formSheet` instead of failing silently. If a sheet can't be presented (or one is already open), its result event now reports `failed` with `errorType: 'UNKNOWN_ERROR'` instead of sending nothing.
- iOS recache now emits `onRecacheResult` with `{ status: 'canceled' }` when the user closes the CVV sheet, matching Android.
  - **Cancel button**: the `canceled` event comes from the native iOS SDK.
  - **Swipe down** (bottom sheet): emitted by the bridge through a presentation delegate.
  - Each recache session emits at most one final event (`completed`, `failed` or `canceled`). A late dismiss after a result no longer produces a duplicate or false event, and session state is released when the session ends.

### Added

- **Google Pay (Android only, not available on iOS)**: new satellite package `@spreedly/react-native-checkout-google-pay` wrapping `com.spreedly:checkout-googlepay`.
  - Google Pay in Express Checkout: `googlePayWalletButton(config, style)` for the new Android-only `walletButtons` / `walletDividerLabel` options of `SpreedlyCore.paymentBottomSheet`. Core never depends on the Google Pay package (wallet packages register their button natively).
  - Example app: **Express checkout (bottom sheet)** on the Google Pay screen, a **Wallet buttons → Google Pay button** switch on the Payment Bottom Sheet screen, and the Android sample's fixes (form frozen on tap, success card only for a succeeded purchase, stale purchases ignored after a reset or a newer checkout, corner radius and price status errors, currency upper-cased on blur).
- `metadata` option on `SpreedlyCore.paymentBottomSheet()` to attach key-value pairs to the tokenized card (`payment_method.metadata`), on both iOS and Android.
- Datadog telemetry (diagnostics only; never sent to Spreedly Core):
  - `initSdk` sends the app's React Native version (`rn_version`) and the `@spreedly/react-native-checkout` version (`rn_sdk_version`) with every Datadog event, on Android and iOS. Merchants set nothing.
  - `LogLevel.NONE` for `SpreedlyCore.setDatadogLogLevel()` to turn off SDK telemetry (and for `setLogLevel()` to silence console logs).
  - Changed: the iOS privacy manifest now declares the data the SDK collects, including this telemetry.
- Optional `formBorderFocusedColor` theme key for the border of the focused field, for example the recache CVV field (iOS only; defaults to `primaryColor`, so nothing changes if you don't set it).

### Breaking Changes

- **Xcode 27.0 or newer is now required** for iOS builds; the native iOS SDK 1.8.0 frameworks are built with Xcode 27.1 and Xcode 26.x fails to import them (`failed to build module`). Minimum iOS deployment target is 16.0: set `platform :ios, '16.0'` in your Podfile.

### Changed

- `GITHUB_USERNAME` / `GITHUB_TOKEN` are now recommended as shell environment variables rather than in a project `.env`, which some tools (such as react-native-config) compile into the app. `~/.gradle/gradle.properties` is also supported; existing setups keep working. See [Build credentials](guides/integration_guide.md#build-credentials).
- Example app: `GITHUB_TOKEN` is no longer in `.env.example`, Android release builds refuse it in `example/.env`.
- Docs: the privacy policy covers the optional packages and 3DS, and the `metadata` docs say not to put card or personal data in it.
- Docs: auth `signature` is now described as RSA-SHA256, not HMAC.
- Docs: fixed broken links and updated the example app setup steps.
- Example app: optional HTTP Basic login for the merchant backend, `owner_secret` retain with `sample_app_owner` card metadata and saved cards kept in memory for the Spreedly-hosted sample backend, and an option to leave `redirect_url` out of offsite / APM purchases; both sample-backend behaviours switch on automatically for the Spreedly-hosted sample backend. New optional `.env` keys are listed in `.env.example`; the unused `SPREEDLY_AUTH_TOKEN` and `SPREEDLY_API_BASE_URL` keys were removed.

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.6.0   |
| iOS      | checkout-ios-package   | 1.8.0   |

---

## [1.4.0] - 2026-10-28

### Fixed

- Yarn resolutions for Dependabot/audit: axios 1.20.0, basic-ftp 6.2.x, brace-expansion 1.1.21/2.1.7/5.0.12, fast-uri 3.1.8, http-cache-semantics 4.3.0, image-size → image-size-next@1.2.2 (Metro-compatible CVE fix), ip-address 10.7.1, moment 2.31.0

### Added

- **Catalogue fields + custom validators (thin RN consume layer)**:
  - Expanded `FormFieldTypes` / `AdditionalFields` with contact, street-split, and shipping twins (`EMAIL`, `COMPANY`, `HOUSE_NUMBER_OR_NAME`, `STREET`, phone country/area codes, matching `SHIPPING_*`).
  - Exported `CustomValidatableFields` (29 wire keys) plus `addValidation` / `removeValidation` / `removeAllValidations` / `runCustomValidationBeforeSubmit` that forward to native Spreedly (no recipe logic in the SDK).
  - `SPLTextField` prop `enableCustomValidationOnBlur` (iOS opt-in; Android runs blur validators when registered).
  - Example app catalogue matches native SDK demos via `Platform`: Android single **Field configuration** card (`DemoOptionalFieldConfigCard` groups, Req, Custom validation); iOS two-card Optional address groups + Additional Fields Configuration.
  - [Integration Guide](guides/integration_guide.md) documents catalogue field constants, merchant custom validators, and `CUSTOM_FIELD_VALIDATION`.

### Changed

- Chore: missing phase-1 custom validation option added
- Fix: XCode 27 simulator configurations and security alerts
- Fix: App distribution workflow fix and ios min deployment target set to 15

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.5.0   |
| iOS      | checkout-ios-package   | 1.7.0   |

---

## [1.3.0] - 2026-09-29

### Fixed

- joi, fast-uri, js-yaml version updated, smol-toml added in resolutions and other vulnerabilities fixes

### Changed

- Chore: Android Kotlin support now uses Kotlin 2.1.20 as the minimum supported version.

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.4.0   |
| iOS      | checkout-ios-package   | 1.6.1   |

---

## [1.2.1] - 2026-08-17

### Added

- **Mandate at tokenization**: optional `mandate` on `SpreedlyCore.createCreditCard()` and `SpreedlyCore.createBankAccount()`, forwarded verbatim to Spreedly at `payment_method.mandate`. Opaque to the SDK — Spreedly owns the schema and validates server-side, versioned by `source_version`, so mandate changes never require an SDK upgrade. Reference wire semantics are ECMA-262 `JSON.stringify`: `NaN`/`Infinity` encode as `null`, and the field is omitted only when absent or empty. A mandate value with no JSON representation fails the call with an error naming the key — the SDK never silently drops or alters a mandate. Exports a `Mandate` type for typing your own mandate values. Never put cardholder data in a mandate. See [Integration Guide](guides/integration_guide.md#mandates).
- **Full payment method response passthrough**: completed results from `createCreditCard`, `createBankAccount`, payment/ACH bottom sheets, and recache now include the native Spreedly `paymentMethodResponse` (transaction + payment_method fields), plus `shouldRetain`, `state`, and `paymentMethodUpdatedAt` when present. `mapPaymentResult()` is unchanged for UI outcomes; read the full payload from the raw promise/event result. See [Integration Guide](guides/integration_guide.md#api-reference).

### Changed

- AC-65: Add mandate passthrough to headless tokenization

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.3.0   |
| iOS      | checkout-ios-package   | 1.6.1   |

---

## [1.2.0] - 2026-08-04

### Added

- **Click to Pay package** (`@spreedly/react-native-checkout-click-to-pay`): Mastercard Click to Pay with branded button, prepare flow, and custom themes. See [Click to Pay Guide](guides/click_to_pay_guide.md).

### Changed

- `spreedly_post_install(installer)` now also disables Xcode 17+ explicit modules (`SWIFT_ENABLE_EXPLICIT_MODULES` / `CLANG_ENABLE_EXPLICIT_MODULES`) and pins `-Onone`/`wholemodule` Swift optimization for Stripe pods, working around a Swift 6.2.1+ compiler crash. These were previously boilerplate merchants had to copy into their own Podfile's `post_install`; they're now applied automatically by the one-line SDK call. See [Integration Guide](guides/integration_guide.md) and [Stripe APM Guide](guides/stripe_apm_guide.md).
- Threeds documentations updated for developer & merchants

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.3.0   |
| iOS      | checkout-ios-package   | 1.6.0   |

---

## [1.1.0] - 2026-07-28

### Fixed

- ACH Payments seperate name submission fixed

### Added

- **Threeds package** (`@spreedly/react-native-checkout-threeds`): Android-only optional satellite that pulls `com.spreedly:checkout-threeds` (Global Forter + Gateway-Specific 3DS). Card-only Android apps no longer need Forter Maven credentials. iOS 3DS remains in core. See [Integration Guide](guides/integration_guide.md) and [3DS Guide](guides/3ds_guide.md).
- **Stripe Radar package** (`@spreedly/react-native-checkout-stripe-radar`): headless `StripeRadar.createRadarSession()` wrapping native `checkout-stripe-radar` / `SpreedlyStripeRadar`. See [Stripe Radar Guide](guides/stripe-radar.md).
- **ACH bank account**: `SpreedlyCore.achBankAccountBottomSheet()`, `SpreedlyCore.createBankAccount()`, ACH `FormFieldTypes`, and `BankAccountType` / `BankAccountHolderType` enums. See [ACH Bank Account Guide](guides/ach_bank_account_guide.md).

### Breaking

- **Android 3DS**: `checkout-threeds` is no longer a transitive dependency of core. Apps that use Global or Gateway-Specific 3DS on Android must install `@spreedly/react-native-checkout-threeds`. iOS is unchanged.

### Changed

- Documentations refactoring
- Extract Android checkout threeds into optional package
- Stripe radar integration for android & iOS added
- Harden CI: move GPG passphrase off the command line in release signing
- Example app sync workflow

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.2.0   |
| iOS      | checkout-ios-package   | 1.5.0   |

---

## [1.0.10] - 2026-07-13

### Fixed

- **Android** `SPLTextField`: do not measure the embedded `ComposeView` before window attach (fixes Fabric + react-native-screens crash: `Cannot locate windowRecomposer`).
- **iOS** `ScreenSecurity`: App Switcher / multitasking card no longer exposes payment UI when protection is active.
- Dependabot vulnerability fixes.

### Added

- `HostedFieldStatePayload.iin`: merchant-safe IIN prefix on CARD field snapshots (iframe parity).
- **Braintree APM**: Optional `clientToken`, Success/cancel payloads may include `paymentMethodType`, `venmoUsername` (Android), and cancel `message`.
- `SavedCardInfo.cardholderName`: Optional display name on recache UI (Android).
- iFrame → React Native migration for merchants and relevant docs updated.
- Hosted fields and Express: field-state callbacks, PAN display controls, autofill toggle, international ZIP validation, card brand icons, and related Express/recache options.
- Stripe APM: optional PaymentSheet `appearance` for both platforms.

### Breaking

- `showsAutofillToggle`: removed from `paymentBottomSheet()` and `PaymentBottomSheet`. Use `enableAutofill` for PAN/CVC autofill.
- `SPLTextField`: removed `observeHostedCardDisplayState`, `cvvDisplayMasked`, and `cardNumberFormat`. CARD/CVV display always follows `SpreedlyCore.setNumberFormat` / `toggleMask`. Use `getHostedCardDisplayState` or `onFieldStateChange` for mask UI.
- `SPLTextField`: no `keyboardType` / `textContentType`; use `formFieldType` and `enableAutofill`.
- Stripe APM (iOS): dismissed sheet returns `status: 'canceled'` (not `failed`).

### Changed

- Default hosted display state: `PRETTY` with unmasked PAN/CVV. `setNumberFormat('PRETTY')` unmasks PAN only; CVV mask preserved. Full mask uses `*`.
- **Hosted fields**: `enableAutofill: false` no longer clears PAN/CVV; autofill suppression applies to expiry, name, and address fields; expiry Wallet autofill and global theme refresh are handled by the SDK.
- Fix: package release setup to distribution repo.
- Stable release approval gating for production publishes.

### Documentation

- Merchant docs updated for hosted fields, recache, 3DS gateway timing, and Stripe APM; iFrame API mapping consolidated into the migration guide.

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.1.0   |
| iOS      | checkout-ios-package   | 1.4.1   |

---

## [1.0.9] - 2026-05-13

### Changed

- Feat: React Native 0.79 baseline and Dependabot Gradle ignores
- Chore: Consolidate Dependabot Android bumps and follow-redirects

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 1.0.1   |
| iOS      | checkout-ios-package   | 1.3.8   |

---

## [1.0.8] - 2026-05-07

### Changed

- Fix: prepare release cleanup

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.14.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.7] - 2026-05-07

### Changed

- Fix: updated prepare release workflow
- Fix: Tag release workflow stable checksums and GPG identity

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.14.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.6]

### Changed

- Feat: Tag-driven release system with RC and stable pipelines
- Feat: Dev channel auto-publish on merge to main and release branches
- Feat: Release governance workflows (readiness, health, cleanup, EOL)
- Feat: Prepare-release workflow for automated version bump PRs
- Feat: Maintenance branch CI for release/N.x branches

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.14.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.5] - 2026-05-04

### Changed

- Fix: Distribution changelog sync via PR
- Fix: gpg signed and verified commit

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.14.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.3] - 2026-04-30

### Changed

- Fix: Release pipeline hardening and pre-commit reliability
- Fix: CHANGELOG.md copy path in release pipeline
- Chore: Add dependency-review workflow for PR vulnerability gating

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.14.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.2] - 2026-04-29

### Changed

- Fix: dependabot config updates and security vulnerablity fix
- Fix: Scope Dependabot to SDK and fix example keyboard layout
- Chore: Dependabot ignore for react-native-screens and example Gemfile.lock refresh
- Fix: Patch basic-ftp and follow-redirects vulnerabilities
- Fix: CodeQL SDK paths and Gradle Maven repos
- Chore: Consolidate Dependabot Gemfile and CI action bumps
- Fix: Firebase android auto version bump
- Fix: Patch transitive deps, addressable, and Stripe APM install docs
- Fix: Align iOS CocoaPods CI with nightly workflow
- Feat: App distribution workflows and Xcode Cloud integration
- Chore: Bump Kotlin 2.3.10 and Spreedly Android SDK 0.13.0

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.13.0  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [1.0.0] - 2026-04-06

### Changed

- Feat: Added go-live docs and ci runbooks
- Feat: Monorepo setup for dependency seperation

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.12.1  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [0.3.1-beta.1] - 2026-04-02

### Fixed

- Update codegenconfig for spreedly core package

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.12.1  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [0.3.1-beta.0] - 2026-04-02

### Added

- Workflow and integration config refactoring
- Documentation updates
- Modular dependency approch added

### Fixed

- Update app distribution workflow to match mono repo architecture
- Release docs updated
- Dependabot workflow fix
- Packages export fix

### Changed

- Feat: Added gitleaks config to CI Workflow
- Fix: 3ds gateway race condition fix

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.12.1  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [0.3.0] - 2026-03-19

### Fixed

- Dependabot codeql vulnerablities fix
- DataDog sdkPlatform logging added
- Workflows optimized
- PCI Compliant audit and related fixes

### Changed

- latest react native version support added
- documentations refactoring
- braintree payment integration
- stripe apm
- ebanx payments
- Offsite payments

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.12.1  |
| iOS      | checkout-ios-package   | 1.2.2   |

---

## [0.2.5] - 2026-02-09

### Fixed

- Dependabot fix

### Changed

- Feat/hc 1030 3ds gateway
- Fix/documents review

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.9.1   |
| iOS      | checkout-ios-package   | 1.0.15  |

---

## [0.2.1] - 2026-01-28

### Added

- Empty expiry date switch

### Fixed

- Test coverage improved
- Dependabot alerts fixed
- Integration workflow detox dependency fix
- Archieve xcode fix
- Console and debugger restriction to production
- Dark theme android fixed and testcases updated

### Changed

- 3DS Implementation

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.8.3   |
| iOS      | checkout-ios-package   | 1.0.11  |

---

## [0.2.0] - 2025-12-31

### Added

- Recaching CVV
- Retaining CVV

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.4.8   |
| iOS      | checkout-ios-package   | 0.0.67  |

---

## [0.0.6] - 2025-12-30

### Fixed

- Bug fixes and improvements

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.4.8   |
| iOS      | checkout-ios-package   | 0.0.67  |

---

## [0.0.5] - 2025-11-13

### Added

- Central Logging to Datadog
- DAST scan workflow
- Security documentation

### Fixed

- Runners updated, CodeQL issue fix
- OSS dependency reviewed and turbo library removed

### Changed

- Dark theme support
- Screenshot/Screen recording prevention
- Security checklist fixes

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.3.8   |
| iOS      | checkout-ios-package   | 0.0.51  |

---

## [0.0.4] - 2025-11-04

### Fixed

- Artifact inspection logs added
- Sourcemap not distributed
- Documentation updated to data safety section format

### Changed

- Changelog and versioning improvements
- Using committed lock files in CI

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.3.8   |
| iOS      | checkout-ios-package   | 0.0.51  |

---

## [0.0.3] - 2025-11-03

### Added

- Changelog to release process
- SDK release setup
- Font size accessibility handling
- Keyboard next button functionality for both platforms
- Integration tests

### Fixed

- Bug fixes and stability improvements
- Theme colors fix
- Integration documentation updates

### Changed

- Version bump for both platforms
- Theming fixes and improvements

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.3.8   |
| iOS      | checkout-ios-package   | 0.0.38  |

---

## [0.0.2] - 2025-10-01

### Added

- Initial React Native SDK setup
- Android SDK initialization with TextField and Checkout button
- iOS SDK initialization with TextField
- Checkout functionality on SDK and example app
- Payment bottom sheet with additional fields
- Form validations and onValidationChange exposure
- Custom textfield support
- Allow blank name and allow expired support
- Year format handling for both platforms
- Unit test setup for Android, iOS, and src modules
- E2E setup with Detox for both platforms
- Theme selection on payment bottom sheet
- Navigation setup
- App distribution workflow using Fastlane, Firebase, and TestFlight
- Nightly build workflow added
- CI/CD for lint checks
- CodeQL workflow added

### Fixed

- Year format fix for Android
- Android and iOS logs fix
- Payment sheet crash support for missing props

### Changed

- Package name to com.spreedly.rn
- Setup documentation improvements

### Native SDK Versions

| Platform | SDK                    | Version |
| -------- | ---------------------- | ------- |
| Android  | checkout-android-maven | 0.3.2   |
| iOS      | checkout-ios-package   | 0.0.20  |

---

## [0.0.1] - 2025-09-01

### Added

- Initial project setup
- React Native SDK foundation

---

## Version History Guidelines

### Semantic Versioning

This project follows [Semantic Versioning](https://semver.org/):

- **MAJOR** version for incompatible API changes
- **MINOR** version for backwards-compatible functionality additions
- **PATCH** version for backwards-compatible bug fixes
- **Beta/Alpha** versions for pre-release testing

### Change Categories

- **Added** - New features and capabilities
- **Changed** - Changes in existing functionality
- **Deprecated** - Soon-to-be removed features
- **Removed** - Removed features
- **Fixed** - Bug fixes
- **Security** - Vulnerability fixes

### PCI DSS Compliance

Each release must document:

- Change request identifier
- Description of changes
- Security impact assessment (if applicable)
- Date of release

### Example Entry Format

```markdown
## [1.0.0] - YYYY-MM-DD

### Added

- New payment method support
- Enhanced validation for card numbers

### Fixed

- Memory leak in payment form component

### Security

- Updated dependencies to address CVE-XXXX-XXXXX
```
