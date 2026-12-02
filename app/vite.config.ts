import legacy from '@vitejs/plugin-legacy';
import react from '@vitejs/plugin-react';
import { createReadStream, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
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

/**
 * No `vite preview` (o servidor do site), o APK sai como download: o preview manda o .apk
 * sem tipo nenhum e o Chrome do Android abre uma página em branco em vez de baixar.
 * Vale /Adota-Ai.apk em qualquer caixa (no celular é comum digitar tudo minúsculo; antes
 * isso caía no app, que mandava para "Entrar") e o atalho /baixar.
 */
function downloadDoApk(): Plugin {
  const NOME = 'Adota-Ai.apk';
  const ENDERECOS = /^\/(adota-ai\.apk|baixar)\/?$/i;
  return {
    name: 'adota-ai-download-apk',
    configurePreviewServer(server) {
      const arquivo = path.resolve(server.config.root, server.config.build.outDir, NOME);
      server.middlewares.use((req, res, next) => {
        if (!ENDERECOS.test(req.url?.split('?')[0] ?? '') || (req.method !== 'GET' && req.method !== 'HEAD'))
          return next();
        let tamanho: number;
        try {
          tamanho = statSync(arquivo).size;
        } catch {
          return next(); // sem APK no dist: segue o preview normal
        }
        res.writeHead(200, {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Disposition': `attachment; filename="${NOME}"`,
          'Content-Length': tamanho,
          'Cache-Control': 'no-cache',
        });
        if (req.method === 'HEAD') res.end();
        else createReadStream(arquivo).pipe(res);
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), legacy(), serviceWorker(), downloadDoApk()],
  // Versão do app (package.json), mostrada na aba Conta.
  define: { __VERSAO_APP__: JSON.stringify(version) },
  test: {
    environment: 'jsdom',
    setupFiles: './src/setupTests.ts',
    // Playwright e2e specs live in e2e/.
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
