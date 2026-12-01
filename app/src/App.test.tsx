import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import App from './App';

test('abre o app sem quebrar, com as três abas', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
  const { findByText } = render(<App />);
  expect(await findByText('Pets')).toBeDefined();
  expect(await findByText('Cadastrar')).toBeDefined();
  expect(await findByText('Servidor')).toBeDefined();
  vi.unstubAllGlobals();
});
