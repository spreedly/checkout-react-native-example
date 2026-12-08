import { useRef, useState } from 'react';
import {
  DemoList,
  DemoSection,
  TextFieldRow,
} from '../../components/applePayDemo/DemoList';
import {
  MenuPickerRow,
  SegmentedRow,
} from '../../components/applePayDemo/DemoControls';
import {
  DemoApplePayButton,
  ResultStatusRow,
} from '../../components/applePayDemo/ApplePayDemoComponents';
import {
  useApplePayDemoSettings,
  useCheckoutObjects,
  useDemoResultStatus,
} from '../../components/applePayDemo/useApplePayDemo';
import {
  BILLING_INTERVALS,
  intervalShortLabel,
  type ApplePayDemoMode,
} from '../../utils/applePayDemoSettings';

const MODES: { label: string; value: ApplePayDemoMode }[] = [
  { label: 'One-time', value: 'oneTime' },
  { label: 'Recurring', value: 'recurring' },
];

/** Just the Apple Pay button on your own screen (iOS demo `ApplePayButtonOnlyView`). */
export default function ApplePayButtonOnlyScreen() {
  const demo = useApplePayDemoSettings();
  const [mode, setMode] = useState<ApplePayDemoMode>('oneTime');
  const { configuration, order, processPayment } = useCheckoutObjects(
    demo,
    mode
  );
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const { status, onPaymentResult } = useDemoResultStatus(
    undefined,
    () => modeRef.current === 'recurring'
  );
  const { settings, update } = demo;

  return (
    <DemoList testID="applePayButtonOnlyList">
      <DemoSection header="Payment">
        <SegmentedRow
          options={MODES}
          value={mode}
          onChange={setMode}
          testID="applePayButtonOnlyMode"
        />
        {mode === 'recurring' ? (
          <MenuPickerRow
            title="Every"
            options={BILLING_INTERVALS}
            value={settings.recurringInterval}
            onChange={(recurringInterval) => update({ recurringInterval })}
            testID="applePayButtonOnlyInterval"
          />
        ) : null}
        <TextFieldRow
          title={
            mode === 'recurring'
              ? `Amount per ${intervalShortLabel(settings.recurringInterval)}`
              : 'Amount'
          }
          value={
            mode === 'recurring'
              ? settings.recurringAmount
              : settings.oneTimeAmountText
          }
          onChangeText={(text) =>
            update(
              mode === 'recurring'
                ? { recurringAmount: text }
                : { oneTimeAmountText: text }
            )
          }
          testID="applePayButtonOnlyAmount"
          keyboardType="decimal-pad"
        />
      </DemoSection>

      <DemoSection footer="Place ApplePayButton anywhere in your layout. Results arrive on its onPaymentResult.">
        <DemoApplePayButton
          testID="applePayButtonOnlyButton"
          configuration={configuration}
          order={order}
          processPayment={processPayment}
          onPaymentResult={onPaymentResult}
          height={settings.buttonHeight}
        />
        <ResultStatusRow status={status} testID="applePayButtonOnlyStatus" />
      </DemoSection>
    </DemoList>
  );
}
