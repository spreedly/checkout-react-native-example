import { useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import type { DemoOption } from '../../utils/applePayDemoSettings';
import { DemoRow } from './DemoList';
import { SLIDER_THUMB_WIDTH, useApplePayDemoTheme } from './theme';

/**
 * iOS-style controls for the Apple Pay demo: a segmented picker, a menu picker and a slider,
 * written in plain React Native so the example app needs no extra native dependency.
 */

/** iOS `SegmentedPickerStyle` look-alike. Each segment's testID is `${testID}-${value}`. */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  testID,
}: {
  options: DemoOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  return (
    <View testID={testID} accessibilityRole="tablist" style={styles.segmented}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <TouchableOpacity
            key={option.value}
            testID={testID ? `${testID}-${option.value}` : undefined}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={option.label}
            onPress={() => onChange(option.value)}
            style={[styles.segment, selected && styles.segmentSelected]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.segmentText,
                selected && styles.segmentTextSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** A segmented control in its own row. */
export function SegmentedRow<T extends string>(props: {
  options: DemoOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  return (
    <DemoRow>
      <SegmentedControl {...props} />
    </DemoRow>
  );
}

/**
 * iOS menu `Picker` look-alike: "Title ...... Value ⌃⌄"; tapping lists the options with a check
 * mark on the selected one. Each option's testID is `${testID}-${value}`.
 */
export function MenuPickerRow<T extends string>({
  title,
  options,
  value,
  onChange,
  testID,
}: {
  title: string;
  options: DemoOption<T>[];
  value: T;
  onChange: (value: T) => void;
  testID?: string;
}) {
  const { styles } = useApplePayDemoTheme();
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return (
    <>
      <TouchableOpacity
        testID={testID}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`${title}, ${selected?.label ?? ''}`}
      >
        <DemoRow inline>
          <Text style={styles.label}>{title}</Text>
          <View style={styles.horizontal}>
            <Text
              style={styles.value}
              testID={testID ? `${testID}-value` : undefined}
            >
              {selected?.label ?? ''}
            </Text>
            <Text style={styles.menuChevron}>⌃⌄</Text>
          </View>
        </DemoRow>
      </TouchableOpacity>
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          style={styles.menuBackdrop}
          onPress={() => setOpen(false)}
          testID={testID ? `${testID}-dismiss` : undefined}
        >
          <View style={styles.menuCard}>
            <ScrollView>
              {options.map((option, index) => (
                <TouchableOpacity
                  key={option.value}
                  testID={testID ? `${testID}-${option.value}` : undefined}
                  accessibilityRole="menuitem"
                  accessibilityState={{ selected: option.value === value }}
                  onPress={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  style={[styles.menuItem, index > 0 && styles.menuItemDivider]}
                >
                  <Text style={styles.menuCheck}>
                    {option.value === value ? '✓' : ''}
                  </Text>
                  <Text style={styles.menuItemText}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

/**
 * iOS `Slider` look-alike with a step. Drag the thumb or tap the track; VoiceOver can
 * increment / decrement it. Keeps the gesture from the scroll view while dragging.
 */
export function DemoSlider({
  value,
  minimum,
  maximum,
  step,
  onChange,
  testID,
  accessibilityLabel,
}: {
  value: number;
  minimum: number;
  maximum: number;
  step: number;
  onChange: (value: number) => void;
  testID?: string;
  accessibilityLabel: string;
}) {
  const { styles } = useApplePayDemoTheme();
  const [width, setWidth] = useState(0);
  const latest = useRef({ width: 0, value, onChange, minimum, maximum, step });
  latest.current = {
    ...latest.current,
    value,
    onChange,
    minimum,
    maximum,
    step,
  };

  const responder = useMemo(() => {
    const clamp = (raw: number) => {
      const current = latest.current;
      const stepped =
        Math.round((raw - current.minimum) / current.step) * current.step +
        current.minimum;
      return Math.min(current.maximum, Math.max(current.minimum, stepped));
    };
    const report = (x: number) => {
      const current = latest.current;
      const travel = Math.max(1, current.width - SLIDER_THUMB_WIDTH);
      const ratio = Math.min(
        1,
        Math.max(0, (x - SLIDER_THUMB_WIDTH / 2) / travel)
      );
      const next = clamp(
        current.minimum + ratio * (current.maximum - current.minimum)
      );
      if (next !== current.value) current.onChange(next);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (event) => report(event.nativeEvent.locationX),
      onPanResponderMove: (event) => report(event.nativeEvent.locationX),
    });
  }, []);

  const ratio = maximum > minimum ? (value - minimum) / (maximum - minimum) : 0;
  const thumbLeft = ratio * Math.max(0, width - SLIDER_THUMB_WIDTH);

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: minimum, max: maximum, now: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(event) => {
        const delta =
          event.nativeEvent.actionName === 'increment' ? step : -step;
        const next = Math.min(maximum, Math.max(minimum, value + delta));
        if (next !== value) onChange(next);
      }}
      onLayout={(event: LayoutChangeEvent) => {
        latest.current.width = event.nativeEvent.layout.width;
        setWidth(event.nativeEvent.layout.width);
      }}
      style={styles.slider}
      {...responder.panHandlers}
    >
      <View pointerEvents="none" style={styles.sliderTrack}>
        <View style={[styles.sliderFill, { width: thumbLeft }]} />
      </View>
      <View
        pointerEvents="none"
        style={[styles.sliderThumb, { left: thumbLeft }]}
      />
    </View>
  );
}
