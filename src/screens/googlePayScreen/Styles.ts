import { StyleSheet } from 'react-native';
import { scaledFont } from '../../styles/typography';
import { Green, Red } from '../../styles/AppColors';

/** Material 3 tones matching the Android sample's Google Pay screen. */
export const googlePayPalette = (isDark: boolean) => ({
  background: isDark ? '#121318' : '#FBF8FF',
  surface: isDark ? '#1B1B21' : '#FBF8FF',
  outline: isDark ? '#8F909A' : '#C5C6D0',
  outlineStrong: isDark ? '#8F909A' : '#757680',
  primary: isDark ? '#B4C5FF' : '#4A5C92',
  onPrimary: isDark ? '#1A2D60' : '#FFFFFF',
  text: isDark ? '#E3E1E9' : '#1B1B21',
  textMuted: isDark ? '#C5C6D0' : '#45464F',
  error: isDark ? '#FFB4AB' : '#BA1A1A',
  successBg: isDark ? '#1C3B2B' : Green.green50,
  successText: isDark ? '#C8E6C9' : Green.green800,
  errorBg: isDark ? '#4A1C1C' : Red.red50,
  errorText: isDark ? '#FDE8E8' : Red.red900,
});

export const createStyles = (isDark: boolean) => {
  const c = googlePayPalette(isDark);
  return StyleSheet.create({
    keyboardAvoidingView: {
      flex: 1,
      backgroundColor: c.background,
    },
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    scrollContent: {
      padding: 16,
      paddingBottom: 48,
      gap: 16,
    },
    loadingContainer: {
      flex: 1,
      backgroundColor: c.background,
    },
    sectionCard: {
      borderWidth: 1,
      borderColor: c.outline,
      borderRadius: 12,
      backgroundColor: c.surface,
      paddingHorizontal: 16,
      paddingVertical: 16,
      gap: 12,
    },
    sectionCardError: {
      borderColor: c.error,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sectionTitle: {
      fontSize: scaledFont(15),
      fontWeight: '600',
      color: c.text,
    },
    chevron: {
      fontSize: scaledFont(12),
      color: c.text,
      paddingHorizontal: 4,
    },
    hint: {
      fontSize: scaledFont(13),
      lineHeight: scaledFont(19),
      color: c.textMuted,
    },
    fieldLabel: {
      fontSize: scaledFont(13),
      fontWeight: '500',
      color: c.textMuted,
      marginBottom: 8,
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      borderWidth: 1,
      borderColor: c.outlineStrong,
      borderRadius: 8,
      paddingHorizontal: 16,
      paddingVertical: 8,
      backgroundColor: 'transparent',
    },
    chipSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    chipText: {
      fontSize: scaledFont(14),
      fontWeight: '500',
      color: c.textMuted,
    },
    chipTextSelected: {
      color: c.onPrimary,
    },
    switchRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    switchTextColumn: {
      flex: 1,
      gap: 4,
    },
    switchLabel: {
      fontSize: scaledFont(16),
      color: c.text,
    },
    textFieldContainer: {
      flex: 1,
    },
    textFieldBox: {
      borderWidth: 1,
      borderColor: c.outlineStrong,
      borderRadius: 4,
      minHeight: 56,
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    textFieldBoxFocused: {
      borderWidth: 2,
      borderColor: c.primary,
    },
    textFieldBoxError: {
      borderColor: c.error,
    },
    floatingLabel: {
      position: 'absolute',
      top: -9,
      left: 12,
      paddingHorizontal: 4,
      backgroundColor: c.surface,
      fontSize: scaledFont(12),
      color: c.textMuted,
    },
    floatingLabelFocused: {
      color: c.primary,
    },
    floatingLabelError: {
      color: c.error,
    },
    textInput: {
      fontSize: scaledFont(16),
      color: c.text,
      paddingVertical: 12,
    },
    supportingText: {
      fontSize: scaledFont(12),
      color: c.textMuted,
      marginTop: 4,
      marginHorizontal: 16,
    },
    errorText: {
      fontSize: scaledFont(12),
      color: c.error,
      marginTop: 4,
      marginHorizontal: 16,
    },
    row: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'flex-start',
    },
    rowCentered: {
      flexDirection: 'row',
      gap: 8,
      alignItems: 'center',
    },
    dropdownValue: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 16,
    },
    dropdownText: {
      fontSize: scaledFont(16),
      color: c.text,
    },
    dropdownArrow: {
      fontSize: scaledFont(12),
      color: c.textMuted,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.4)',
      justifyContent: 'center',
      padding: 32,
    },
    modalSheet: {
      backgroundColor: c.surface,
      borderRadius: 16,
      paddingVertical: 8,
    },
    modalOption: {
      paddingHorizontal: 24,
      paddingVertical: 14,
    },
    modalOptionText: {
      fontSize: scaledFont(16),
      color: c.text,
    },
    modalOptionSelected: {
      color: c.primary,
      fontWeight: '600',
    },
    outlinedButton: {
      borderWidth: 1,
      borderColor: c.outlineStrong,
      borderRadius: 24,
      paddingHorizontal: 20,
      paddingVertical: 12,
      alignItems: 'center',
      justifyContent: 'center',
    },
    outlinedButtonText: {
      fontSize: scaledFont(14),
      fontWeight: '500',
      color: c.textMuted,
    },
    disabled: {
      opacity: 0.4,
    },
    textButton: {
      alignSelf: 'flex-start',
      paddingVertical: 6,
    },
    textButtonText: {
      fontSize: scaledFont(14),
      fontWeight: '500',
      color: c.primary,
    },
    divider: {
      height: 1,
      backgroundColor: c.outline,
    },
    productGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      rowGap: 12,
    },
    productCard: {
      width: '48.5%',
      borderWidth: 1,
      borderColor: c.outline,
      borderRadius: 12,
      padding: 16,
      gap: 4,
    },
    productCardSelected: {
      borderColor: c.primary,
      borderWidth: 2,
      backgroundColor: isDark ? '#2A3045' : '#EEF0FF',
    },
    productIcon: {
      fontSize: scaledFont(28),
      marginBottom: 12,
    },
    productName: {
      fontSize: scaledFont(16),
      fontWeight: '600',
      color: c.text,
    },
    productPrice: {
      fontSize: scaledFont(14),
      color: c.primary,
    },
    note: {
      fontSize: scaledFont(14),
      lineHeight: scaledFont(20),
      color: c.textMuted,
    },
    resultTitle: {
      fontSize: scaledFont(15),
      fontWeight: '600',
      color: c.text,
    },
    successCard: {
      backgroundColor: c.successBg,
      borderRadius: 12,
      padding: 16,
    },
    successText: {
      fontSize: scaledFont(14),
      lineHeight: scaledFont(20),
      color: c.successText,
    },
    errorCard: {
      backgroundColor: c.errorBg,
      borderRadius: 12,
      padding: 16,
    },
    errorCardText: {
      fontSize: scaledFont(14),
      lineHeight: scaledFont(20),
      color: c.errorText,
    },
    googlePayButton: {
      width: '100%',
    },
    expressSheetButton: {
      marginTop: 12,
    },
    stack: {
      gap: 8,
    },
  });
};

export type GooglePayStyles = ReturnType<typeof createStyles>;
