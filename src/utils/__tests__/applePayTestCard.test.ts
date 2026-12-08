import {
  DECLINED_TEST_CARD_NUMBER,
  DEFAULT_TEST_CARD_NUMBER,
  getApplePayTestCard,
  resetApplePayTestCardForTests,
  setApplePayTestCard,
  testCardNumberForCheckout,
  testCardNumberProblem,
} from '../applePayTestCard';

// Spreedly's published test cards only.
describe('applePayTestCard', () => {
  beforeEach(() => resetApplePayTestCardForTests());

  it('is on by default with the approving test card', () => {
    expect(getApplePayTestCard()).toEqual({
      isEnabled: true,
      cardNumber: DEFAULT_TEST_CARD_NUMBER,
    });
    expect(testCardNumberForCheckout(getApplePayTestCard())).toBe(
      DEFAULT_TEST_CARD_NUMBER
    );
  });

  it('sends nothing when switched off', () => {
    setApplePayTestCard({ isEnabled: false });
    expect(testCardNumberForCheckout(getApplePayTestCard())).toBeUndefined();
  });

  it('accepts Spreedly test cards and refuses invalid numbers', () => {
    expect(testCardNumberProblem(DEFAULT_TEST_CARD_NUMBER)).toBeNull();
    expect(testCardNumberProblem(DECLINED_TEST_CARD_NUMBER)).toBeNull();
    expect(testCardNumberProblem('4111 1111 1111 1112')).toMatch(
      /^Not a valid card number/
    );
    expect(testCardNumberProblem('4111')).not.toBeNull();
    expect(testCardNumberProblem('abcd efgh ijkl mnop')).not.toBeNull();
  });
});
