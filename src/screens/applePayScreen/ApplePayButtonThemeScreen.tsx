import { useMemo } from 'react';
import { Text, TextInput, View } from 'react-native';
import {
  DemoList,
  DemoRow,
  DemoSection,
} from '../../components/applePayDemo/DemoList';
import {
  DemoSlider,
  MenuPickerRow,
  SegmentedRow,
} from '../../components/applePayDemo/DemoControls';
import {
  DemoApplePayButton,
  DropInLauncher,
  PreviewApplePayButton,
} from '../../components/applePayDemo/ApplePayDemoComponents';
import { useApplePayDemoTheme } from '../../components/applePayDemo/theme';
import {
  useApplePayDemoSettings,
  useCheckoutObjects,
  useClearDropInWalletOnUnmount,
  useDemoResultStatus,
} from '../../components/applePayDemo/useApplePayDemo';
import { BUTTON_STYLES, BUTTON_TYPES } from '../../utils/applePayDemoSettings';

/** Button type, style, corner radius, height and divider text (iOS demo `ApplePayButtonDesignerView`). */
export default function ApplePayButtonThemeScreen() {
  const { styles, colors } = useApplePayDemoTheme();
  const demo = useApplePayDemoSettings();
  const { settings, update } = demo;
  const { configuration, order, processPayment } = useCheckoutObjects(
    demo,
    'oneTime'
  );
  const { onPaymentResult } = useDemoResultStatus();
  useClearDropInWalletOnUnmount();

  // The Set Up preview is Apple's own "Set up Apple Pay" button, drawn by the SDK.
  const setUpConfiguration = useMemo(
    () => ({ ...configuration, buttonType: 'setUp' as const }),
    [configuration]
  );
  const dividerLabel = settings.dividerText || 'or pay with card';

  return (
    <DemoList testID="applePayDesignerList">
      <DemoSection
        header="Preview"
        footer="The SDK hides the button when Apple Pay is unavailable on this device."
      >
        <DemoApplePayButton
          testID="applePayDesignerPreview"
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          height={settings.buttonHeight}
        />
      </DemoSection>

      <DemoSection header="Button">
        <MenuPickerRow
          title="Type"
          options={BUTTON_TYPES}
          value={settings.buttonType}
          onChange={(buttonType) => update({ buttonType })}
          testID="applePayDesignerTypePicker"
        />
        <SegmentedRow
          options={BUTTON_STYLES}
          value={settings.buttonStyle}
          onChange={(buttonStyle) => update({ buttonStyle })}
          testID="applePayDesignerStylePicker"
        />
        <DemoRow>
          <Text style={styles.label} testID="applePayDesignerRadiusLabel">
            Corner radius: {settings.cornerRadius} pt
          </Text>
          <DemoSlider
            value={settings.cornerRadius}
            minimum={0}
            maximum={24}
            step={1}
            onChange={(cornerRadius) => update({ cornerRadius })}
            testID="applePayDesignerRadiusSlider"
            accessibilityLabel="Corner radius"
          />
        </DemoRow>
        <DemoRow>
          <Text style={styles.label} testID="applePayDesignerHeightLabel">
            Height: {settings.buttonHeight} pt
          </Text>
          {/* 44 pt tap-target minimum */}
          <DemoSlider
            value={settings.buttonHeight}
            minimum={44}
            maximum={64}
            step={1}
            onChange={(buttonHeight) => update({ buttonHeight })}
            testID="applePayDesignerHeightSlider"
            accessibilityLabel="Height"
          />
        </DemoRow>
      </DemoSection>

      <DemoSection
        header="Checkout sheet"
        footer="Apple Pay sits above the card fields with this divider text. Empty uses the localized default."
      >
        <DemoRow>
          <TextInput
            testID="applePayDesignerDividerField"
            accessibilityLabel="Divider text"
            style={styles.plainInput}
            placeholder="or pay with card"
            placeholderTextColor={colors.tertiaryLabel}
            value={settings.dividerText}
            onChangeText={(dividerText) => update({ dividerText })}
            autoCorrect={false}
          />
        </DemoRow>
        <DemoRow>
          <View
            accessible
            accessibilityLabel="Checkout sheet preview"
            style={styles.sheetPreview}
          >
            <PreviewApplePayButton
              testID="applePayDesignerSheetPreview"
              configuration={configuration}
              order={order}
              height={settings.buttonHeight}
            />
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text
                style={[styles.caption, styles.dividerText]}
                testID="applePayDesignerDividerPreview"
              >
                {dividerLabel}
              </Text>
              <View style={styles.dividerLine} />
            </View>
            {['Card number', 'MM/YY   ·   CVC'].map((placeholder) => (
              <View key={placeholder} style={styles.placeholderField}>
                <Text style={styles.placeholderText}>{placeholder}</Text>
              </View>
            ))}
          </View>
        </DemoRow>
        <DropInLauncher
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          dividerText={settings.dividerText}
          testID="applePayDesignerOpenDropIn"
          onIssues={() => {}}
        />
      </DemoSection>

      <DemoSection
        header="Set Up Apple Pay button"
        footer="Preview only. In checkout, ApplePaySetUpButton shows this when the device supports Apple Pay but Wallet has no eligible card; tapping it opens Wallet setup."
      >
        <DemoRow>
          <PreviewApplePayButton
            testID="applePayDesignerSetUpPreview"
            configuration={setUpConfiguration}
            order={order}
            height={settings.buttonHeight}
          />
        </DemoRow>
      </DemoSection>
    </DemoList>
  );
}
