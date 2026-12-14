/**
 * @format
 */

import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders correctly', async () => {
  jest.useFakeTimers();
  let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  // Unmount and drop pending navigation animation timers so they don't fire
  // after the jest environment is torn down.
  await ReactTestRenderer.act(() => {
    renderer?.unmount();
    jest.clearAllTimers();
  });
  jest.useRealTimers();
});
