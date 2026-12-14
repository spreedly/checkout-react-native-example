/* eslint-env jest */
// Native modules are unavailable under jest; stub them.
jest.mock('react-native-config', () => ({
  __esModule: true,
  default: {},
  Config: {},
}));
