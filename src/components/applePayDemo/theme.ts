import { useMemo } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';

/**
 * iOS system colors and styles for the Apple Pay demo's inset grouped lists (light and dark), so
 * the screens look like the iOS SDK example app's Apple Pay demo.
 */
export interface ApplePayDemoColors {
  background: string;
  cell: string;
  innerCard: string;
  label: string;
  secondaryLabel: string;
  tertiaryLabel: string;
  separator: string;
  tint: string;
  red: string;
  green: string;
  fill: string;
  segmentSelected: string;
  inputBorder: string;
  backdrop: string;
}

const LIGHT: ApplePayDemoColors = {
  background: '#F2F2F7',
  cell: '#FFFFFF',
  innerCard: '#F2F2F7',
  label: '#000000',
  secondaryLabel: '#8A8A8E',
  tertiaryLabel: '#C4C4C7',
  separator: '#E0E0E3',
  tint: '#007AFF',
  red: '#FF3B30',
  green: '#34C759',
  fill: 'rgba(118,118,128,0.12)',
  segmentSelected: '#FFFFFF',
  inputBorder: '#D1D1D6',
  backdrop: 'rgba(0,0,0,0.25)',
};

const DARK: ApplePayDemoColors = {
  background: '#000000',
  cell: '#1C1C1E',
  innerCard: '#2C2C2E',
  label: '#FFFFFF',
  secondaryLabel: '#8D8D93',
  tertiaryLabel: '#48484A',
  separator: '#38383A',
  tint: '#0A84FF',
  red: '#FF453A',
  green: '#30D158',
  fill: 'rgba(118,118,128,0.24)',
  segmentSelected: '#636366',
  inputBorder: '#48484A',
  backdrop: 'rgba(0,0,0,0.45)',
};

/** Slider thumb size (iOS 26 pill thumb). */
export const SLIDER_THUMB_WIDTH = 38;
export const SLIDER_THUMB_HEIGHT = 24;

export function useApplePayDemoTheme() {
  const isDark = useColorScheme() === 'dark';
  return useMemo(() => {
    const colors = isDark ? DARK : LIGHT;
    return { colors, isDark, styles: createStyles(colors) };
  }, [isDark]);
}

export type ApplePayDemoStyles = ReturnType<typeof createStyles>;

function createStyles(colors: ApplePayDemoColors) {
  return StyleSheet.create({
    // Layout
    screen: { flex: 1, backgroundColor: colors.background },
    content: { paddingTop: 8, paddingBottom: 40 },
    flex1: { flex: 1 },
    rowInline: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    horizontal: { flexDirection: 'row', alignItems: 'center' },
    bottomSpacer: { height: 24 },
    mt4: { marginTop: 4 },
    mt6: { marginTop: 6 },
    mt8: { marginTop: 8 },
    mt10: { marginTop: 10 },
    mt12: { marginTop: 12 },
    ml16: { marginLeft: 16 },

    // Sections and rows
    sectionHeader: {
      marginTop: 18,
      marginBottom: 8,
      marginHorizontal: 32,
      fontSize: 17,
      fontWeight: '600',
      color: colors.secondaryLabel,
    },
    sectionSpacer: { height: 18 },
    card: {
      marginHorizontal: 16,
      backgroundColor: colors.cell,
      borderRadius: 26,
      overflow: 'hidden',
    },
    row: {
      minHeight: 52,
      paddingHorizontal: 20,
      paddingVertical: 12,
      justifyContent: 'center',
    },
    rowCompact: { minHeight: 0 },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginHorizontal: 20,
    },
    footer: {
      marginTop: 8,
      marginHorizontal: 32,
      fontSize: 13,
      lineHeight: 18,
      color: colors.secondaryLabel,
    },

    // Text
    label: { fontSize: 17, color: colors.label, flexShrink: 1 },
    labelDisabled: { color: colors.tertiaryLabel },
    subLabel: { fontSize: 15, color: colors.label, flexShrink: 1 },
    value: {
      fontSize: 17,
      color: colors.secondaryLabel,
      flexShrink: 1,
      textAlign: 'right',
      marginLeft: 12,
    },
    valueStrong: {
      fontSize: 17,
      fontWeight: '600',
      color: colors.label,
      marginLeft: 12,
    },
    headline: { fontSize: 17, fontWeight: '600', color: colors.label },
    optionTitle: { fontSize: 15, fontWeight: '600', color: colors.label },
    footnote: { fontSize: 13, lineHeight: 18, color: colors.secondaryLabel },
    // No explicit lineHeight: with one, iOS can measure a paragraph at one height and draw it at
    // another, clipping the last line of long help texts.
    caption: { fontSize: 12, color: colors.secondaryLabel },
    error: { fontSize: 13, lineHeight: 18, color: colors.red },
    success: { color: colors.green },
    failure: { color: colors.red },
    link: { fontSize: 17, color: colors.tint },
    linkSmall: { fontSize: 13, color: colors.tint },
    destructiveLinkSmall: { fontSize: 13, color: colors.red },
    chevron: { fontSize: 22, color: colors.tertiaryLabel, marginLeft: 12 },
    check: { fontSize: 17, color: colors.tint },

    // Inputs
    textInput: {
      fontSize: 17,
      color: colors.label,
      textAlign: 'right',
      minWidth: 80,
      maxWidth: 200,
      paddingVertical: 4,
      marginLeft: 12,
    },
    textInputSmall: { fontSize: 15 },
    plainInput: { fontSize: 17, color: colors.label, paddingVertical: 4 },
    roundedInput: {
      marginTop: 8,
      fontSize: 15,
      color: colors.label,
      backgroundColor: colors.cell,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.inputBorder,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    multilineInput: { minHeight: 48 },

    // Keyboard bar
    keyboardBar: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
      backgroundColor: colors.background,
      paddingHorizontal: 16,
      paddingVertical: 8,
    },
    keyboardDone: { fontSize: 17, fontWeight: '600', color: colors.tint },

    // Segmented control
    segmented: {
      flexDirection: 'row',
      backgroundColor: colors.fill,
      borderRadius: 999,
      padding: 3,
    },
    segment: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: 999,
      alignItems: 'center',
    },
    segmentSelected: {
      backgroundColor: colors.segmentSelected,
      shadowColor: '#000000',
      shadowOpacity: 0.12,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 1 },
    },
    segmentText: { fontSize: 14, color: colors.label },
    segmentTextSelected: { fontWeight: '600' },

    // Menu picker
    menuChevron: { color: colors.secondaryLabel, fontSize: 12, marginLeft: 4 },
    menuBackdrop: {
      flex: 1,
      backgroundColor: colors.backdrop,
      justifyContent: 'center',
      padding: 32,
    },
    menuCard: {
      backgroundColor: colors.cell,
      borderRadius: 18,
      maxHeight: '70%',
      overflow: 'hidden',
    },
    menuItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    menuItemDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
    },
    menuCheck: { width: 24, color: colors.label, fontSize: 17 },
    menuItemText: { color: colors.label, fontSize: 17 },

    // Slider
    slider: { height: 36, justifyContent: 'center', marginTop: 8 },
    sliderTrack: {
      height: 6,
      borderRadius: 3,
      marginHorizontal: SLIDER_THUMB_WIDTH / 2,
      backgroundColor: colors.fill,
      overflow: 'hidden',
    },
    sliderFill: { height: 6, backgroundColor: colors.tint },
    sliderThumb: {
      position: 'absolute',
      top: (36 - SLIDER_THUMB_HEIGHT) / 2,
      width: SLIDER_THUMB_WIDTH,
      height: SLIDER_THUMB_HEIGHT,
      borderRadius: SLIDER_THUMB_HEIGHT / 2,
      backgroundColor: '#FFFFFF',
      shadowColor: '#000000',
      shadowOpacity: 0.18,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'rgba(0,0,0,0.04)',
    },

    // Result status
    spinner: { marginRight: 8 },

    // "Open Checkout Sheet"
    launcher: {
      height: 52,
      borderRadius: 999,
      backgroundColor: colors.fill,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
    },
    launcherBusy: { opacity: 0.6 },
    launcherText: {
      marginLeft: 10,
      fontSize: 17,
      fontWeight: '600',
      color: colors.tint,
    },
    cardIcon: {
      width: 24,
      height: 18,
      borderRadius: 4,
      borderWidth: 2,
      borderColor: colors.tint,
      paddingTop: 4,
    },
    cardIconStripe: { height: 2, backgroundColor: colors.tint },
    cardIconChip: {
      width: 6,
      height: 2,
      backgroundColor: colors.tint,
      marginTop: 4,
      marginLeft: 3,
    },

    // Recurring options card
    innerCard: {
      backgroundColor: colors.innerCard,
      borderRadius: 16,
      padding: 16,
    },
    innerSeparator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginVertical: 10,
    },

    // Checkout sheet preview (Button & Theme)
    sheetPreview: { paddingVertical: 6 },
    dividerRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
    dividerLine: { flex: 1, height: 1, backgroundColor: colors.separator },
    dividerText: { marginHorizontal: 8 },
    placeholderField: {
      minHeight: 40,
      marginTop: 10,
      paddingHorizontal: 10,
      justifyContent: 'center',
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.separator,
    },
    placeholderText: { color: colors.secondaryLabel, fontSize: 17 },
  });
}
