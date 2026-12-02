import { render } from '@testing-library/react';
import { expect, test, vi } from 'vitest';

import App from './App';

test('sem login, o app abre na tela Entrar, com o botão de criar conta', async () => {
  localStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.reject(new TypeError('offline'))),
  );
  const { findByText, findAllByText } = render(<App />);
  expect(await findByText('Cadastre seus resgatados e acompanhe cada adoção.')).toBeDefined();
  expect((await findAllByText('Entrar')).length).toBeGreaterThan(0);
  expect(await findByText('Criar conta grátis')).toBeDefined();
  vi.unstubAllGlobals();
});
