import { Children, Fragment, isValidElement, type ReactNode } from 'react';
import {
  InputAccessoryView,
  Keyboard,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type KeyboardTypeOptions,
} from 'react-native';
import { useApplePayDemoTheme } from './theme';

/**
 * Inset grouped list building blocks for the Apple Pay demo screens (iOS `List` /
 * `InsetGroupedListStyle` look-alikes). Plain React Native views: none of them draws an Apple Pay
 * button; Apple Pay buttons always come from `@spreedly/react-native-checkout-apple-pay`.
 */

/** Keyboard "Done" bar for number pads, which have no return key (as in the iOS demo). */
export const KEYBOARD_DONE_ID = 'applePayKeyboardDone';

export function DemoList({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <View style={styles.screen}>
      <ScrollView
        testID={testID}
        contentContainerStyle={styles.content}
        keyboardDismissMode="interactive"
        keyboardShouldPersistTaps="handled"
      >
        {children}
      </ScrollView>
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={KEYBOARD_DONE_ID}>
          <View style={styles.keyboardBar}>
            <TouchableOpacity
              onPress={() => Keyboard.dismiss()}
              accessibilityRole="button"
              accessibilityHint="Hides the keyboard"
              testID={KEYBOARD_DONE_ID}
            >
              <Text style={styles.keyboardDone}>Done</Text>
            </TouchableOpacity>
          </View>
        </InputAccessoryView>
      ) : null}
    </View>
  );
}

/** A section: optional header, a rounded card whose rows get separators, optional footer. */
export function DemoSection({
  header,
  footer,
  children,
  testID,
}: {
  header?: string;
  footer?: string;
  children: ReactNode;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View testID={testID}>
      {header ? (
        <Text style={styles.sectionHeader} accessibilityRole="header">
          {header}
        </Text>
      ) : (
        <View style={styles.sectionSpacer} />
      )}
      <View style={styles.card}>
        {rows.map((row, index) => (
          <Fragment key={row.key ?? index}>
            {index > 0 ? <View style={styles.separator} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

/** A plain row container. */
export function DemoRow({
  children,
  inline = false,
  compact = false,
  testID,
}: {
  children: ReactNode;
  inline?: boolean;
  /** No minimum height (explanatory text rows). */
  compact?: boolean;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <View
      testID={testID}
      style={[
        styles.row,
        inline && styles.rowInline,
        compact && styles.rowCompact,
      ]}
    >
      {children}
    </View>
  );
}

/** "Label ........ value" row. */
export function ValueRow({
  label,
  value,
  strong = false,
  testID,
}: {
  label: string;
  value: string;
  strong?: boolean;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <DemoRow inline>
      <Text style={styles.label}>{label}</Text>
      <Text
        style={strong ? styles.valueStrong : styles.value}
        numberOfLines={1}
        ellipsizeMode="middle"
        testID={testID}
      >
        {value}
      </Text>
    </DemoRow>
  );
}

/** "Label ........ (switch)" row; a disabled row greys out its label. */
export function ToggleRow({
  label,
  value,
  onValueChange,
  disabled = false,
  testID,
  accessibilityHint,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  testID?: string;
  accessibilityHint?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <DemoRow inline>
      <Text style={[styles.label, disabled && styles.labelDisabled]}>
        {label}
      </Text>
      <Switch
        testID={testID}
        value={value}
        disabled={disabled}
        onValueChange={onValueChange}
        accessibilityLabel={label}
        accessibilityHint={accessibilityHint}
      />
    </DemoRow>
  );
}

/** "Title ........ [text field]" row (iOS demo `LabeledTextField`). */
export function TextFieldRow({
  title,
  value,
  onChangeText,
  testID,
  keyboardType = 'default',
  onFocus,
  onBlur,
}: {
  title: string;
  value: string;
  onChangeText: (text: string) => void;
  testID?: string;
  keyboardType?: KeyboardTypeOptions;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  const { styles, colors } = useApplePayDemoTheme();
  return (
    <DemoRow inline>
      <Text style={styles.label}>{title}</Text>
      <TextInput
        testID={testID}
        style={styles.textInput}
        value={value}
        onChangeText={onChangeText}
        placeholder={title}
        placeholderTextColor={colors.tertiaryLabel}
        keyboardType={keyboardType}
        autoCapitalize="characters"
        autoCorrect={false}
        accessibilityLabel={title}
        inputAccessoryViewID={KEYBOARD_DONE_ID}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    </DemoRow>
  );
}

/** A small explanatory text inside a section (iOS demo `optionDetail`). */
export function DetailText({ text }: { text: string }) {
  const { styles } = useApplePayDemoTheme();
  return (
    <DemoRow compact>
      <Text style={styles.caption}>{text}</Text>
    </DemoRow>
  );
}

/** A navigation row: title, detail and a chevron (iOS demo `ApplePayHubRow`). */
export function NavRow({
  title,
  detail,
  value,
  onPress,
  testID,
}: {
  title: string;
  detail?: string;
  value?: string;
  onPress: () => void;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <TouchableOpacity
      onPress={onPress}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={detail ? `${title}. ${detail}` : title}
    >
      <DemoRow inline>
        <View style={styles.flex1}>
          <Text style={detail ? styles.headline : styles.label}>{title}</Text>
          {detail ? (
            <Text style={[styles.footnote, styles.mt4]}>{detail}</Text>
          ) : null}
        </View>
        {value ? <Text style={styles.value}>{value}</Text> : null}
        <Text style={styles.chevron}>›</Text>
      </DemoRow>
    </TouchableOpacity>
  );
}
