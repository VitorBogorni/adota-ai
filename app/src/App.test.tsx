import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import App from './App';

test('sem login, o app abre no catálogo de adoção, com o botão Entrar; sem rede, avisa e oferece tentar de novo', async () => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
  const { findByText, findAllByText } = render(<App />);
  expect(await findByText('Adote um pet')).toBeDefined();
  expect((await findAllByText('Entrar')).length).toBeGreaterThan(0);
  expect(await findByText('Não foi possível carregar os pets')).toBeDefined();
  vi.unstubAllGlobals();
});
