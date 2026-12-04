import React, { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import type { KeyboardTypeOptions, StyleProp, ViewStyle } from 'react-native';
import CustomSwitch from '../../components/customSwitch/CustomSwitch';
import type { GooglePayStyles } from './Styles';

/**
 * Material-style building blocks for the Google Pay playground, matching the
 * Android sample's controls: collapsible section cards, single-choice rows,
 * multi-select chips, switch rows, outlined text fields and a dropdown.
 */

interface WithStyles {
  styles: GooglePayStyles;
}

export function SectionCard({
  styles,
  title,
  hint,
  initiallyOpen = true,
  collapsible = true,
  hasError = false,
  children,
  testID,
}: WithStyles & {
  title: string;
  hint?: string;
  initiallyOpen?: boolean;
  collapsible?: boolean;
  hasError?: boolean;
  children?: React.ReactNode;
  testID?: string;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const expanded = !collapsible || open;
  return (
    <View
      style={[styles.sectionCard, hasError && styles.sectionCardError]}
      testID={testID}
    >
      <Pressable
        style={styles.sectionHeader}
        onPress={collapsible ? () => setOpen(!open) : undefined}
        accessibilityRole={collapsible ? 'button' : 'header'}
        accessibilityState={collapsible ? { expanded } : undefined}
        testID={testID ? `${testID}-header` : undefined}
      >
        <Text style={styles.sectionTitle}>{title}</Text>
        {collapsible && (
          <Text style={styles.chevron}>{expanded ? '▲' : '▼'}</Text>
        )}
      </Pressable>
      {expanded && hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {expanded ? children : null}
    </View>
  );
}

function Chip({
  styles,
  label,
  selected,
  onPress,
  testID,
}: WithStyles & {
  label: string;
  selected: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.chip, selected && styles.chipSelected]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      testID={testID}
    >
      <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** One choice among a few, drawn as chips. */
export function ChoiceRow<T extends string>({
  styles,
  label,
  options,
  selected,
  onSelect,
  testID,
}: WithStyles & {
  label?: string;
  options: Array<T | [T, string]>;
  selected: T;
  onSelect: (value: T) => void;
  testID?: string;
}) {
  return (
    <View>
      {label ? <Text style={styles.fieldLabel}>{label}</Text> : null}
      <View style={styles.chipRow}>
        {options.map((option) => {
          const [value, text] = Array.isArray(option)
            ? option
            : [option, option];
          return (
            <Chip
              key={value}
              styles={styles}
              label={text}
              selected={value === selected}
              onPress={() => onSelect(value)}
              testID={testID ? `${testID}-${value}` : undefined}
            />
          );
        })}
      </View>
    </View>
  );
}

/** Several choices, drawn as toggling chips. */
export function ChipGroup<T extends string>({
  styles,
  label,
  options,
  selected,
  onToggle,
  error,
  testID,
}: WithStyles & {
  label: string;
  options: T[];
  selected: T[];
  onToggle: (value: T, checked: boolean) => void;
  error?: string;
  testID?: string;
}) {
  return (
    <View>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.chipRow}>
        {options.map((value) => {
          const checked = selected.includes(value);
          return (
            <Chip
              key={value}
              styles={styles}
              label={value}
              selected={checked}
              onPress={() => onToggle(value, !checked)}
              testID={testID ? `${testID}-${value}` : undefined}
            />
          );
        })}
      </View>
      <FieldError
        styles={styles}
        message={error}
        testID={testID ? `${testID}-error` : undefined}
      />
    </View>
  );
}

export function FieldError({
  styles,
  message,
  testID,
}: WithStyles & { message?: string; testID?: string }) {
  return message ? (
    <Text style={styles.errorText} testID={testID}>
      {message}
    </Text>
  ) : null;
}

/** The whole row toggles, so a screen reader reads the label with the state. */
export function SwitchRow({
  styles,
  label,
  description,
  value,
  onValueChange,
  testID,
}: WithStyles & {
  label: string;
  description?: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  testID?: string;
}) {
  return (
    <Pressable
      style={styles.switchRow}
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
    >
      <View style={styles.switchTextColumn}>
        <Text style={styles.switchLabel}>{label}</Text>
        {description ? <Text style={styles.hint}>{description}</Text> : null}
      </View>
      <CustomSwitch
        value={value}
        onValueChange={onValueChange}
        testID={testID}
      />
    </Pressable>
  );
}

/** An outlined text field with a floating label, like Material's OutlinedTextField. */
export function GooglePayTextField({
  styles,
  label,
  value,
  onChangeText,
  error,
  hint,
  keyboardType,
  autoCapitalize = 'none',
  secureTextEntry,
  containerStyle,
  onBlur,
  testID,
}: WithStyles & {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  /** Runs when the field loses focus, for example to normalize the value. */
  onBlur?: () => void;
  error?: string;
  hint?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'characters' | 'sentences' | 'words';
  secureTextEntry?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}) {
  const [focused, setFocused] = useState(false);
  const floating = focused || value.length > 0;
  return (
    <View style={[styles.textFieldContainer, containerStyle]}>
      <View
        style={[
          styles.textFieldBox,
          focused && styles.textFieldBoxFocused,
          !!error && styles.textFieldBoxError,
        ]}
      >
        {floating ? (
          <Text
            style={[
              styles.floatingLabel,
              focused && styles.floatingLabelFocused,
              !!error && styles.floatingLabelError,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={floating ? undefined : label}
          placeholderTextColor={styles.supportingText.color}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            onBlur?.();
          }}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
          secureTextEntry={secureTextEntry}
          accessibilityLabel={label}
          testID={testID}
        />
      </View>
      {error ? (
        <Text
          style={styles.errorText}
          testID={testID ? `${testID}-error` : undefined}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.supportingText}>{hint}</Text>
      ) : null}
    </View>
  );
}

/** An outlined field that opens a list of options. */
export function GooglePayDropdown<T extends string>({
  styles,
  label,
  options,
  selected,
  onSelect,
  testID,
}: WithStyles & {
  label: string;
  options: Array<[T, string]>;
  selected: T;
  onSelect: (value: T) => void;
  testID?: string;
}) {
  const [open, setOpen] = useState(false);
  const selectedText =
    options.find(([value]) => value === selected)?.[1] ?? selected;
  return (
    <View>
      <Pressable
        style={styles.textFieldBox}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selectedText}`}
        testID={testID}
      >
        <Text style={styles.floatingLabel}>{label}</Text>
        <View style={styles.dropdownValue}>
          <Text style={styles.dropdownText}>{selectedText}</Text>
          <Text style={styles.dropdownArrow}>▼</Text>
        </View>
      </Pressable>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOpen(false)}>
          <View style={styles.modalSheet}>
            <FlatList
              data={options}
              keyExtractor={([value]) => value}
              renderItem={({ item: [value, text] }) => (
                <TouchableOpacity
                  style={styles.modalOption}
                  onPress={() => {
                    onSelect(value);
                    setOpen(false);
                  }}
                  testID={testID ? `${testID}-option-${value}` : undefined}
                >
                  <Text
                    style={[
                      styles.modalOptionText,
                      value === selected && styles.modalOptionSelected,
                    ]}
                  >
                    {text}
                  </Text>
                </TouchableOpacity>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

export function OutlinedButton({
  styles,
  title,
  onPress,
  style,
  disabled = false,
  testID,
}: WithStyles & {
  title: string;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <TouchableOpacity
      style={[styles.outlinedButton, disabled && styles.disabled, style]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text style={styles.outlinedButtonText}>{title}</Text>
    </TouchableOpacity>
  );
}

export function TextButton({
  styles,
  title,
  onPress,
  testID,
}: WithStyles & { title: string; onPress: () => void; testID?: string }) {
  return (
    <TouchableOpacity
      style={styles.textButton}
      onPress={onPress}
      accessibilityRole="button"
      testID={testID}
    >
      <Text style={styles.textButtonText}>{title}</Text>
    </TouchableOpacity>
  );
}
