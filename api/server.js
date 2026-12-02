// Sobe a API.  npm start            (mantém os dados)
//              npm run reset        (volta aos pets de exemplo e sai)
// Variáveis: PORTA (padrão 3333), ATRASO_MS (padrão 600; 0 desliga o atraso),
//            DADOS_DIR (pasta dos dados; padrão api/dados),
//            ADMIN_EMAIL e ADMIN_SENHA (conta de administrador criada no primeiro uso; sem
//            ADMIN_SENHA, uma senha é sorteada e gravada em <dados>/acesso-admin.txt).
// --reset volta aos pets de exemplo antes de subir (usado pelos testes ponta a ponta).

import os from 'node:os';
import path from 'node:path';

import { criarApp } from './src/app.js';

const porta = Number(process.env.PORTA ?? 3333);
const atrasoMs = Number(process.env.ATRASO_MS ?? 600);
const pastaDados = process.env.DADOS_DIR ? path.resolve(process.env.DADOS_DIR) : undefined;

const admin = { email: process.env.ADMIN_EMAIL, senha: process.env.ADMIN_SENHA };
const { app, repo } = criarApp({ atrasoMs, pastaDados, admin });

function avisarAdmin() {
  const criado = repo.adminCriado();
  if (!criado) return;
  console.log(`\nConta de administrador criada: ${criado.email}`);
  console.log(criado.arquivo ? `  A senha está em ${criado.arquivo} (troque na aba Conta do app).` : '  Senha: a de ADMIN_SENHA.');
}

if (process.argv.includes('--reset-only')) {
  repo.resetar();
  console.log(`Dados restaurados: ${repo.total()} pets de exemplo; contas de clientes apagadas.`);
  avisarAdmin();
  process.exit(0);
}
if (process.argv.includes('--reset')) repo.resetar();
avisarAdmin();

function enderecosNaRede() {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((i) => i && i.family === 'IPv4' && !i.internal)
    .map((i) => i.address);
}

app.listen(porta, '0.0.0.0', () => {
  console.log(`\nAPI do Adota Aí no ar (atraso artificial: ${atrasoMs} ms). ${repo.total()} pets cadastrados.`);
  console.log(`  Neste computador ........ http://localhost:${porta}`);
  console.log(`  Emulador Android ........ http://10.0.2.2:${porta}`);
  for (const ip of enderecosNaRede()) console.log(`  Celular na mesma rede ... http://${ip}:${porta}`);
  console.log('\nCtrl+C derruba o servidor (é assim que a falha de comunicação é demonstrada).\n');
});
