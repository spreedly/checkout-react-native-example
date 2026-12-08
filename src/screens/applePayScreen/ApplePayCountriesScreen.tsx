import { useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import {
  CommonActions,
  useNavigation,
  useRoute,
  type RouteProp,
} from '@react-navigation/native';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import {
  DemoList,
  DemoRow,
  DemoSection,
} from '../../components/applePayDemo/DemoList';
import { useApplePayDemoTheme } from '../../components/applePayDemo/theme';
import { COUNTRIES } from '../../utils/applePayDemoSettings';

/** "Card-issuing countries" picker for Configure & Try (iOS demo `countryPicker`). */
export default function ApplePayCountriesScreen() {
  const { styles } = useApplePayDemoTheme();
  const navigation = useNavigation();
  const route = useRoute<RouteProp<RootStackParamList, 'ApplePayCountries'>>();
  const [selected, setSelected] = useState<string[]>(
    route.params?.selected ?? []
  );

  const toggle = (country: string) => {
    const next = selected.includes(country)
      ? selected.filter((value) => value !== country)
      : [...selected, country];
    setSelected(next);
    // Hand the selection back to Configure & Try as it changes.
    navigation.dispatch({
      ...CommonActions.setParams({ supportedCountries: next }),
      source: route.params?.sourceKey,
    });
  };

  return (
    <DemoList testID="applePayCountriesList">
      <DemoSection>
        {COUNTRIES.map((country) => {
          const isSelected = selected.includes(country.value);
          return (
            <TouchableOpacity
              key={country.value}
              onPress={() => toggle(country.value)}
              testID={`applePayConfigCountry-${country.value}`}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={country.label}
            >
              <DemoRow inline>
                <Text style={styles.label}>{country.label}</Text>
                <View>
                  {isSelected ? <Text style={styles.check}>✓</Text> : null}
                </View>
              </DemoRow>
            </TouchableOpacity>
          );
        })}
      </DemoSection>
    </DemoList>
  );
}
