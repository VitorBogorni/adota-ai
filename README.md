# Adota Aí

App mobile para ONGs e protetores cadastrarem pets resgatados e acompanharem as adoções. Trabalho da Unidade 3 (Desenvolvimento Multiplataforma), modalidade Mobile.

Integrantes: Dieisson Cardoso, Lucas Smaniotto, Régis Balz e Vitor Hugo

- **App:** Ionic 9 + React 19 + TypeScript, empacotado para Android com Capacitor 8 (pasta `app/`)
- **API própria:** Node + Express, dados num arquivo JSON (pasta `api/`)
- **APIs públicas:** [dog.ceo](https://dog.ceo/dog-api/) e [catfact.ninja](https://catfact.ninja/) sugerem a raça no cadastro
- **Recursos do aparelho:** câmera, armazenamento local (Preferences) e vibração
- **Sem conexão:** o cadastro fica numa fila no aparelho e é enviado quando o servidor volta

## Como rodar

Precisa do Node 20.19 ou mais novo.

```bash
npm run instalar      # instala api/ e app/ (uma vez)
npm run api           # terminal 1: API em http://localhost:3333
npm run app           # terminal 2: app em http://localhost:5173
```

No Chrome, F12 e o ícone de celular mostram o app como num telefone. `npm run api:reset` volta aos 8 pets de exemplo.

### No celular

1. Instale o `Adota-Ai.apk` (copie para o celular e abra, ou `adb install -r Adota-Ai.apk` com o cabo).
2. Deixe a API rodando no computador.
3. No app, aba **Servidor**: coloque `http://IP-DO-COMPUTADOR:3333` (a API mostra o IP ao iniciar) e toque em **Salvar e testar**. Celular e computador precisam estar no mesmo Wi-Fi; se a rede isolar os aparelhos, `npm run tunel` cria um endereço público (precisa do `cloudflared`).

### No emulador Android

Com o Android SDK instalado (emulador e um aparelho virtual criado), dê dois cliques em `abrir-emulador.bat`. Ele abre a API numa janela, liga o emulador, instala o APK e abre o app. No emulador o app já aponta para `http://10.0.2.2:3333`, que é o computador. O script ajusta a janela à altura da tela. O emulador precisa de uns 2 GB de memória livre: com pouca memória ele fica lento, então vale fechar programas pesados antes.

### Gerar o APK

```bash
cd app
npm run build && npx cap sync android
npx cap open android   # com Android Studio: Build > Build APK
```

Sem Android Studio dá para gerar pelo Docker:

```bash
docker build -t adota-ai-android -f docker/Dockerfile.android docker
MSYS_NO_PATHCONV=1 docker run --rm -v "$PWD:/projeto" -w /projeto/android -v adota-ai-gradle:/root/.gradle -v adota-ai-android-chave:/root/.android adota-ai-android sh ./gradlew assembleDebug --no-daemon
```

O APK sai em `app/android/app/build/outputs/apk/debug/app-debug.apk`.

## Testes

```bash
npm run testes   # API (12) + app (47)
npm run e2e      # ponta a ponta com Playwright (9)
```

| Tipo | O que testa | Onde |
|---|---|---|
| Unitário | validação do formulário, máscara de telefone, datas, raças | `app/src/domain/*.test.ts` |
| Integração | método, URL e corpo das requisições, tipos de erro, tempo esgotado, fila | `app/src/services/*.test.ts` |
| API | rotas, filtros, erros 400/404, foto, reenvio sem duplicar | `api/test/api.test.js` |
| Ponta a ponta | cadastro, edição, adoção, exclusão, filtros, servidor fora do ar, fila, PWA sem rede | `app/e2e/` |

## Estrutura

```
app/src/
  pages/        telas (lista, detalhe, formulário, servidor)
  components/   partes das telas
  hooks/        lógica de tela reaproveitada
  domain/       tipos e regras de validação (sem React e sem rede)
  services/     chamadas HTTP: http.ts, pets-service.ts, racas-service.ts, fila-envio.ts
  adapters/     câmera, armazenamento e vibração
app/pwa/sw.js   service worker da versão web
api/src/
  app.js         rotas
  validacao.js   validação no servidor
  repositorio.js leitura e gravação dos dados
```

## Telas

| Tela | Rota | O que faz |
|---|---|---|
| Lista | `/pets` | busca, filtro por situação e por espécie, puxar para atualizar, fila de envio |
| Detalhe | `/pets/:id` | dados do pet, ligar para o contato, marcar como adotado, editar, excluir |
| Formulário | `/novo` e `/pets/:id/editar` | cadastro e edição, foto pela câmera ou galeria, sugestão de raça |
| Servidor | `/servidor` | endereço da API e teste de conexão |

## API

| Método | Rota | Uso |
|---|---|---|
| GET | `/pets?busca=&status=&especie=` | lista com filtros |
| GET | `/pets/:id` | detalhe |
| POST | `/pets` | cadastrar (201) |
| PUT | `/pets/:id` | salvar a edição (cadastro inteiro) |
| PATCH | `/pets/:id` | marcar como adotado (só o status) |
| DELETE | `/pets/:id` | excluir (204) |
| GET | `/health` | teste de conexão |

Erros voltam em JSON: `400 { mensagem, erros: { campo: "mensagem" } }` e `404 { mensagem }`. A API espera 600 ms antes de responder, para dar para ver o carregamento na apresentação (`ATRASO_MS=0` tira).

APIs públicas (só GET): `https://dog.ceo/api/breeds/list/all` e `https://catfact.ninja/breeds?limit=200`. A TheCatAPI, do primeiro projeto, agora pede chave, por isso usamos a catfact.ninja para gatos.

## Requisitos do trabalho

| Requisito | Onde está |
|---|---|
| 3 telas com navegação | 4 telas, abas e navegação em pilha |
| 3 interações além da navegação | busca, filtros, sugestão de raça, confirmação de adoção e exclusão, puxar para atualizar, fila |
| Formulário com 5+ campos e 2+ regras | 11 campos + foto; tamanho (nome 2 a 40, descrição 10 a 300), formato (nome só letras, telefone com DDD), intervalo (idade 0 a 30, data entre 2000 e hoje) |
| 3 operações HTTP | GET, POST, PUT, PATCH e DELETE na nossa API e GET nas duas públicas |
| Carregamento, sucesso e erro | esqueleto na lista, spinner no botão, aviso verde e vermelho, vibração |
| Falha de comunicação | lista antiga continua na tela, "Tentar novamente", fila de envio, rascunho salvo |
| Interface, validação e API separadas | `pages/`, `domain/`, `services/` e `adapters/` |
| Emulador ou aparelho | APK Android e emulador |

## Decisões

- **Ionic + Capacitor:** um código só para web e Android, com acesso a câmera e armazenamento. Usamos React no lugar de Angular, que o Ionic também aceita.
- **API própria:** as APIs de cães e gatos só têm GET, e o trabalho pede escrita.
- **PUT e PATCH:** PUT troca o cadastro inteiro (edição); PATCH muda só o status (adoção).
- **Validação nos dois lados:** no app para mostrar o erro na hora, na API porque o servidor não confia no cliente.
- **Fila só para cadastro novo:** editar, adotar e excluir pedem conexão na hora, porque o pet pode ter mudado no servidor. Cada cadastro leva um `idCliente`, e a API não cria o mesmo pet duas vezes.

## Limitações

- Um cadastro recusado pelo servidor dentro da fila só pode ser descartado, não corrigido.
- A versão web só abre sem rede em `https` ou `localhost`.
