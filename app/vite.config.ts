import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const { version } = JSON.parse(readFileSync(path.resolve(import.meta.dirname, 'package.json'), 'utf8')) as {
  version: string;
};

/** Todos os arquivos de uma pasta, com caminho relativo e barra normal. */
function listarArquivos(pasta: string, base = pasta): string[] {
  return readdirSync(pasta).flatMap((nome) => {
    const caminho = path.join(pasta, nome);
    return statSync(caminho).isDirectory()
      ? listarArquivos(caminho, base)
      : [path.relative(base, caminho).split(path.sep).join('/')];
  });
}

/** No fim do build, gera dist/sw.js com a lista de arquivos do app (sem os "-legacy"). */
function serviceWorker(): Plugin {
  let pastaSaida = '';
  let raiz = '';
  return {
    name: 'adota-ai-service-worker',
    apply: 'build',
    configResolved(config) {
      raiz = config.root;
      pastaSaida = path.resolve(raiz, config.build.outDir);
    },
    closeBundle() {
      const arquivos = listarArquivos(pastaSaida).filter(
        (a) => a !== 'sw.js' && !a.endsWith('.map') && !a.includes('-legacy'),
      );
      let codigo = readFileSync(path.resolve(raiz, 'pwa/sw.js'), 'utf8');
      const valores = { __VERSAO__: Date.now().toString(36), __ARQUIVOS__: JSON.stringify(arquivos) };
      for (const [marca, valor] of Object.entries(valores)) {
        if (codigo.split(marca).length !== 2) throw new Error(`pwa/sw.js deve ter ${marca} uma única vez.`);
        codigo = codigo.replace(marca, valor);
      }
      writeFileSync(path.join(pastaSaida, 'sw.js'), codigo);
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), legacy(), serviceWorker()],
  // Versão do app (package.json), mostrada na aba Conta.
  define: { __VERSAO_APP__: JSON.stringify(version) },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // Playwright e2e specs live in e2e/.
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
