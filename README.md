# Adota Aí

App mobile de adoção: qualquer pessoa vê os pets disponíveis e pede para adotar; ONGs e protetores cadastram os resgatados e acompanham os pedidos e as adoções. Trabalho da Unidade 3 (Desenvolvimento Multiplataforma), modalidade Mobile.

Integrantes: Dieisson Cardoso, Lucas Smaniotto, Régis Balz e Vitor Hugo

- **App:** Ionic 9 + React 19 + TypeScript, empacotado para Android com Capacitor 8 (pasta `app/`)
- **API própria:** Node + Express, dados num arquivo JSON (pasta `api/`)
- **APIs públicas:** [dog.ceo](https://dog.ceo/dog-api/) e [catfact.ninja](https://catfact.ninja/) sugerem a raça no cadastro
- **Recursos do aparelho:** câmera, armazenamento local (Preferences) e vibração
- **Sem conexão:** o cadastro fica numa fila no aparelho e é enviado quando o servidor volta
- **Catálogo aberto:** sem login o app já mostra os pets disponíveis de todas as contas (sem o telefone); para adotar, a pessoa entra ou cria a conta e toca em **Quero adotar**: o pedido chega para quem cuida do pet e ela recebe o contato
- **Contas:** quem quer adotar, a ONG ou o protetor cria a conta pelo app (botão **Criar conta**); cada conta vê e mexe só nos próprios pets e nos pedidos que eles receberam; o administrador vê os pets de todas as contas e a lista de clientes

## Como rodar

Precisa do Node 20.19 ou mais novo.

```bash
npm run instalar      # instala api/ e app/ (uma vez)
npm run api           # terminal 1: API em http://localhost:3333
npm run app           # terminal 2: app em http://localhost:5173
```

No Chrome, F12 e o ícone de celular mostram o app como num telefone. `npm run api:reset` volta aos 8 pets de exemplo (e apaga as contas de clientes).

### Contas e administrador

Na primeira vez, a API cria o administrador `admin@adotaai.com.br` com uma senha sorteada e mostra onde ela ficou: `api/dados/acesso-admin.txt` (fora do git). Para escolher a senha, suba a API com `ADMIN_SENHA=...` (e `ADMIN_EMAIL=...` para outro e-mail). Troque a senha na aba **Conta** do app. Os 8 pets de exemplo são do administrador.

Clientes (ONGs e protetores) criam a conta na tela de login, em **Criar conta grátis**. Senha com pelo menos 8 caracteres, letras e números; 5 senhas erradas seguidas bloqueiam o login daquele e-mail por 5 minutos.

### No celular

1. Instale o `Adota-Ai.apk` (copie para o celular e abra, ou `adb install -r Adota-Ai.apk` com o cabo).
2. Entre com a sua conta ou crie uma. O APK publicado já aponta para a API no ar (`VITE_API_URL` do build); o cliente não configura servidor nenhum.

Para usar o APK com a API do seu computador, gere o APK com `VITE_API_URL=http://IP-DO-COMPUTADOR:3333` (celular e computador no mesmo Wi-Fi) ou exponha a API com `npm run tunel` (precisa do `cloudflared`) e use o endereço público.

### No emulador Android

Com o Android SDK instalado (emulador e um aparelho virtual criado), dê dois cliques em `abrir-emulador.bat`. Ele abre a API numa janela, liga o emulador, instala o APK e abre o app. No emulador o app já aponta para `http://10.0.2.2:3333`, que é o computador. O script ajusta a janela à altura da tela. O emulador precisa de uns 2 GB de memória livre: com pouca memória ele fica lento, então vale fechar programas pesados antes.

Sem `VITE_API_URL` no build, o app escolhe o endereço da API sozinho:

| Onde o app roda | Endereço da API | Por quê |
|---|---|---|
| Navegador no computador | `http://localhost:3333` | mesmo computador |
| Emulador Android | `http://10.0.2.2:3333` | `10.0.2.2` é o computador visto de dentro do emulador |
| Celular de verdade | `http://IP-DO-COMPUTADOR:3333` (ex.: `192.168.1.50`) | `localhost` no celular é o próprio celular |

### Abrir uma tela direto (deep link)

Um link `adotaai://pets/3` (por exemplo, numa notificação) abre o detalhe do pet 3. A tela busca o pet pelo ID na API, sem depender da lista que estava na memória; na versão web, abrir `/pets/3` direto faz o mesmo. Para testar com o app instalado:

```bash
adb shell am start -a android.intent.action.VIEW -d "adotaai://pets/3"
```

### Gerar o APK

A ordem é instalar, compilar, sincronizar e abrir:

```bash
# 1. npm install @capacitor/android -> já feito: está no package.json e vem com o npm run instalar
npm run android:sync    # 2. ionic build (= npm run build) e 3. npx cap sync android
npm run android:abrir   # 4. npx cap open android (no Android Studio: Build > Build APK)
```

| Comando | O que faz |
|---|---|
| `ionic build` / `npm run build` | gera o app web (HTML, CSS, JS) em `app/dist` |
| `npx cap copy android` | copia o `dist` para dentro do projeto Android (`npm --prefix app run android:copiar`) |
| `npx cap sync android` | faz o `copy` e também atualiza plugins e configurações nativas; use depois de instalar um plugin |
| `npx cap open android` | abre o projeto Android no Android Studio |

O APK leva o app web **empacotado** dentro dele: mudou o código, precisa compilar, sincronizar e instalar um APK novo. Já a versão web, **acessada por URL**, atualiza assim que o servidor publica o build novo. Para o APK novo substituir o instalado (`adb install -r` ou loja), o `versionCode` em `app/android/app/build.gradle` precisa ser maior que o do instalado e a assinatura precisa ser a mesma (no Docker, a chave fica no volume `adota-ai-android-chave`).

Sem Android Studio dá para gerar pelo Docker:

```bash
docker build -t adota-ai-android -f docker/Dockerfile.android docker
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD:/projeto" -w /projeto/android -v adota-ai-gradle:/root/.gradle -v adota-ai-android-chave:/root/.android adota-ai-android sh ./gradlew assembleDebug --no-daemon
```

O APK sai em `app/android/app/build/outputs/apk/debug/app-debug.apk`.

## Testes

```bash
npm run testes   # API (32) + app (88)
npm run e2e      # ponta a ponta com Playwright (20)
```

Se as portas dos testes (3334, 5174 e 5175) já estiverem em uso: `E2E_PORTA_API=3391 E2E_PORTA_APP=5191 E2E_PORTA_PWA=5192 npm run e2e`.

| Tipo | O que testa | Onde |
|---|---|---|
| Unitário | validação do formulário (limites com `trim` e `length`), máscara de telefone, datas, raças, ID da rota, deep link, rascunho que chega depois da digitação | `app/src/domain/*.test.ts` |
| Integração | método, URL e corpo das requisições, `response.ok` em 400/404/500, tempo esgotado, fila; Preferences (`''` ≠ `null`) e câmera (cancelar × permissão negada) | `app/src/services/*.test.ts`, `app/src/adapters/*.test.ts` |
| API | rotas, filtros, erros 400/404, foto, reenvio sem duplicar; login, 401 sem token, cada conta só com os seus pets, `/contas` só do administrador, troca de senha, sair, freio de tentativas, banco antigo migrado | `api/test/api.test.js` |
| Interface e ponta a ponta | login (erros em texto, senha errada), criar conta pelo botão, conta nova sem pets, administrador com a aba Contas, trocar senha, sair, link sem login que volta para a tela pedida; cadastro, edição, adoção, exclusão, filtros, foco no primeiro erro, botão e campos bloqueados durante o envio, link direto por ID, pilha de cada aba, queda de conexão antes, durante e depois do envio, PWA sem rede e atualização de versão | `app/e2e/` |

**No aparelho** (manual, no emulador ou no celular): tirar foto e negar a permissão da câmera (o cadastro segue sem foto), preencher com o teclado virtual aberto (o botão Cadastrar continua alcançável rolando a tela), usar com fonte grande (Configurações > Tela > Tamanho da fonte), sair do app no meio do cadastro e voltar (o rascunho continua), e o deep link acima.

## Estrutura

```
app/src/
  pages/        telas (adotar, pet do catálogo, entrar, criar conta, lista, detalhe, formulário, conta, contas)
  components/   partes das telas (AbrirPorLink.tsx: deep links; SessaoProvider.tsx: login)
  hooks/        lógica de tela reaproveitada
  domain/       tipos e regras: validação, ID da rota e deep link (rotas.ts), rascunho (sem React e sem rede)
  services/     chamadas HTTP: http.ts, pets-service.ts, conta-service.ts, racas-service.ts, fila-envio.ts; sessao.ts (token no aparelho)
  adapters/     câmera, armazenamento e vibração
app/pwa/sw.js   service worker da versão web
AGENTS.md       arquitetura, convenções, verificação e limites para quem (pessoa ou agente de IA) mexer no código
api/src/
  app.js         rotas e permissões (login, dono do pet, administrador)
  validacao.js   validação no servidor
  repositorio.js leitura e gravação dos dados (contas, sessões, pets)
  seguranca.js   senhas (scrypt), tokens e freio de tentativas de login
```

## Telas

| Tela | Rota | O que faz |
|---|---|---|
| Adotar | `/adotar` | catálogo aberto (sem login): pets disponíveis de todas as contas, busca e filtro por espécie |
| Pet do catálogo | `/adotar/:id` | dados do pet e **Quero adotar**: sem login, vai para o Entrar e volta; com login, envia o pedido e mostra o contato (ligar ou WhatsApp) |
| Entrar | `/entrar` | login por e-mail e senha; botão **Criar conta grátis** |
| Criar conta | `/criar-conta` | cadastro do cliente (nome da ONG ou do protetor, e-mail, telefone, senha) |
| Lista | `/pets` | "Meus pets" (cliente) ou "Todos os pets" (administrador); busca, filtros, puxar para atualizar, fila de envio |
| Detalhe | `/pets/:id` | dados do pet, pedidos de adoção recebidos, marcar como adotado, editar, excluir |
| Formulário | `/novo` e `/pets/:id/editar` | cadastro e edição, foto pela câmera ou galeria, sugestão de raça |
| Conta | `/conta` | dados da conta, trocar senha, sair |
| Contas | `/contas` | só administrador: clientes, quantos pets e adoções cada um tem |

Sem login, o app abre no catálogo (`/adotar`); qualquer outra tela leva ao Entrar e, depois do login, o app volta para a tela pedida (ex.: um link para `/pets/3` ou o pet em que a pessoa tocou em **Quero adotar**).

## API

| Método | Rota | Uso |
|---|---|---|
| POST | `/auth/cadastro` | cliente cria a conta (201) e recebe `{ token, usuario }` |
| POST | `/auth/entrar` | login: `{ email, senha }` → `{ token, usuario }`; senha errada 401, muitas tentativas 429 |
| GET | `/auth/eu` | conta do token |
| POST | `/auth/sair` | encerra a sessão (204) |
| PUT | `/auth/senha` | troca a senha (204); as outras sessões da conta caem |
| GET | `/contas` | só administrador: contas e número de pets |
| GET | `/pets?busca=&status=&especie=` | lista com filtros (cliente: só os dele) |
| GET | `/pets/:id` | detalhe |
| POST | `/pets` | cadastrar (201) |
| PUT | `/pets/:id` | salvar a edição (cadastro inteiro) |
| PATCH | `/pets/:id` | marcar como adotado (só o status) |
| DELETE | `/pets/:id` | excluir (204) |
| GET | `/adocao?busca=&especie=` | catálogo aberto: só os disponíveis, de todas as contas, sem telefone |
| GET | `/adocao/:id` | pet do catálogo; com token, diz se é seu (`meu`) e traz o seu pedido |
| POST | `/adocao/:id/interesse` | **Quero adotar** (201; repetido devolve o mesmo pedido, 200); responde com o contato. Próprio pet: 409 |
| GET | `/pets/:id/interesses` | quem pediu para adotar (só o dono e o administrador) |
| GET | `/health` | teste de conexão |

O catálogo (`GET /adocao` e `GET /adocao/:id`) é aberto. Tudo em `/pets`, `/adocao/:id/interesse`, `/auth/eu`, `/auth/sair`, `/auth/senha` e `/contas` pede o cabeçalho `Authorization: Bearer <token>`; sem ele, `401`. Pet de outra conta responde `404`. A senha fica guardada como hash `scrypt` e, do token, só o SHA-256.

Erros voltam em JSON: `400 { mensagem, erros: { campo: "mensagem" } }` e `404 { mensagem }`. A API espera 600 ms antes de responder, para dar para ver o carregamento na apresentação (`ATRASO_MS=0` tira).

APIs públicas (só GET): `https://dog.ceo/api/breeds/list/all` e `https://catfact.ninja/breeds?limit=200`. A TheCatAPI, do primeiro projeto, agora pede chave, por isso usamos a catfact.ninja para gatos.

## Requisitos do trabalho

| Requisito | Onde está |
|---|---|
| 3 telas com navegação | 9 telas, abas e navegação em pilha, área pública (catálogo e login) e área logada |
| 3 interações além da navegação | busca, filtros, sugestão de raça, confirmação de adoção e exclusão, puxar para atualizar, fila |
| Formulário com 5+ campos e 2+ regras | 11 campos + foto; tamanho (nome 2 a 40, descrição 10 a 300), formato (nome só letras, telefone com DDD), intervalo (idade 0 a 30, data entre 2000 e hoje) |
| 3 operações HTTP | GET, POST, PUT, PATCH e DELETE na nossa API e GET nas duas públicas |
| Carregamento, sucesso e erro | esqueleto na lista, spinner no botão, aviso verde e vermelho, vibração |
| Falha de comunicação | lista antiga continua na tela, "Tentar novamente", fila de envio, rascunho salvo |
| Interface, validação e API separadas | `pages/`, `domain/`, `services/` e `adapters/` |
| Emulador ou aparelho | APK Android e emulador |

## Conteúdo da disciplina no app

O que a aula 4 e a prova de PIU cobraram, e onde cada coisa aparece no código.

| Assunto | Como o app faz | Onde |
|---|---|---|
| Nativo × híbrido × WebApp | Híbrido: a interface web (Ionic + React) roda numa WebView dentro do APK; o Capacitor liga o código web aos recursos nativos (câmera, Preferences, vibração). A mesma base vira também uma PWA acessada por URL | `app/`, `capacitor.config.ts` |
| Build, copy, sync, open e atualização do APK | Scripts na ordem da aula; `versionCode` sobe a cada APK novo | [Gerar o APK](#gerar-o-apk) |
| Navegação em pilha e por abas | Abas Pets, Cadastrar, Conta (e Contas para o administrador); cada aba guarda a própria pilha (abrir o pet 3, ir para Conta e voltar mostra o pet 3) | `App.tsx` |
| Login e estado | A sessão (token) fica no Preferences; ao abrir, o app lê a sessão (assíncrono) antes de decidir entre o login e as abas; 401 da API leva de volta ao login | `services/sessao.ts`, `components/SessaoProvider.tsx` |
| Parâmetro de rota e deep link | `/pets/:id` lê o ID da URL e busca na API; `adotaai://pets/3` abre direto; ID inválido não chama a API | `domain/rotas.ts`, `components/AbrirPorLink.tsx` |
| Ciclo de vida | Efeito com limpeza descarta resposta que chega depois de a tela mudar; `useIonViewWillEnter` recarrega ao voltar para a tela | `pages/*`, `hooks/use-ao-voltar-para-tela.ts` |
| Preferences, async/await e concorrência | Rascunho salvo enquanto digita; se a leitura do rascunho termina depois de a pessoa começar a digitar, ele não passa por cima (oferece "Recuperar"); a fila grava uma alteração por vez | `domain/rascunho.ts`, `pages/FormPetPage.tsx`, `services/fila-envio.ts` |
| Não perder dados | Rascunho apagado só depois da confirmação do servidor ou de "Limpar"; sem conexão, o cadastro vai para a fila e é reenviado sem duplicar | `FormPetPage.tsx`, `fila-envio.ts` |
| Formulário e validação | `IonInput` com rótulo fixo, `trim()` e `length` nos limites, `disabled` durante o envio, um envio por vez, `try/catch/finally` | `domain/validacao-pet.ts`, `FormPetPage.tsx` |
| `if (v)` × `if (v !== null)` | O Preferences devolve `null` quando não há nada; `''` é um valor guardado. O app compara com `null`/`??` | `adapters/armazenamento.ts` |
| API REST e `response.ok` | `fetch` não lança erro em 400/500: `http.ts` confere `response.ok` e transforma em erro com mensagem | `services/http.ts`, `pets-service.test.ts` |
| Câmera e permissões | `takePhoto` com qualidade 80; permissão negada mostra como liberar; sem foto o cadastro continua | `adapters/camera.ts` |
| Emulador × celular | `10.0.2.2` no emulador, IP do computador no celular (endereço escolhido no build) | `services/config-servidor.ts`, [tabela acima](#no-emulador-android) |
| PWA e cache | O service worker guarda todos os arquivos de uma versão de uma vez; HTML e JS sempre da mesma versão; versão nova espera e só assume no "Atualizar" | `pwa/sw.js`, `src/pwa.ts` |
| Acessibilidade | Rótulos persistentes, erro em texto (não só cor) com `aria-invalid`, foco no primeiro campo com erro, foco na tela nova ao navegar, `role="status"` nos avisos, área de toque de 44 px, fonte em `rem` | `FormPetPage.tsx`, `App.tsx`, `theme/app.css` |
| Página, Domínio, Serviço, Adaptador | Uma pasta para cada responsabilidade | `pages/`, `domain/`, `services/`, `adapters/` |
| Nielsen e Norman | Estado da operação (esqueleto, "Enviando…", "Rascunho salvo neste aparelho, ainda não enviado"), erro que diz como corrigir, botões que dizem o que fazem | todas as telas |
| Testes | Unitário, integração, interface e ponta a ponta, mais o roteiro no aparelho | [Testes](#testes) |
| Agentes de IA | `AGENTS.md` com arquitetura, convenções, verificação e limites | `AGENTS.md` |

## Decisões

- **Ionic + Capacitor:** um código só para web e Android, com acesso a câmera e armazenamento. Usamos React no lugar de Angular, que o Ionic também aceita.
- **API própria:** as APIs de cães e gatos só têm GET, e o trabalho pede escrita.
- **PUT e PATCH:** PUT troca o cadastro inteiro (edição); PATCH muda só o status (adoção).
- **Validação nos dois lados:** no app para mostrar o erro na hora, na API porque o servidor não confia no cliente.
- **Fila só para cadastro novo:** editar, adotar e excluir pedem conexão na hora, porque o pet pode ter mudado no servidor. Cada cadastro leva um `idCliente`, e a API não cria o mesmo pet duas vezes.
- **Contas sem dependência nova:** senha com `scrypt` e token aleatório, tudo do módulo `crypto` do Node. Sair apaga do aparelho a sessão, a fila e o rascunho daquela conta (com aviso se houver cadastro não enviado).
- **Sem tela de servidor no app:** o cliente final não deve ver configuração técnica; o endereço da API vem do build.

## Limitações

- Um cadastro recusado pelo servidor dentro da fila só pode ser descartado, não corrigido.
- A versão web só abre sem rede em `https` ou `localhost`.
- Não há "esqueci minha senha" (precisaria de envio de e-mail); o administrador pode recriar a conta.
