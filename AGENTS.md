# Instruções para agentes (e pessoas) que mexem no Adota Aí

App Ionic + React + Capacitor em `app/` e API Express em `api/`. Leia o `README.md` antes.

## Arquitetura

Cada responsabilidade numa pasta. Uma página nunca chama `fetch` nem um plugin direto.

| Camada | Pasta | Faz | Não faz |
|---|---|---|---|
| Página | `app/src/pages/` | mostra os dados, recebe as ações, mostra carregando/sucesso/erro | validar regra, montar URL |
| Domínio | `app/src/domain/` | valida e transforma (`trim`, `length`, limites, ID da rota, rascunho) | importar React, Ionic ou rede |
| Serviço | `app/src/services/` | chamadas HTTP (`http.ts` confere `response.ok`), fila de envio | mexer na tela |
| Adaptador | `app/src/adapters/` | Preferences, câmera, vibração | regra de negócio |

Regras que não podem quebrar:
- Telas de um registro buscam pelo **ID da URL** (`/pets/:id`), nunca por objeto guardado na memória.
- O formulário só é limpo e o rascunho só é apagado **depois** da confirmação do servidor ou de um descarte explícito.
- Leitura assíncrona (Preferences, API) não passa por cima do que a pessoa digitou enquanto ela carregava.
- Toda resposta HTTP passa por `services/http.ts`: status fora de 2xx vira `ErroApi`, porque `fetch` não lança erro em 400/500.
- `pwa/sw.js`: o HTML e o JS sempre saem do mesmo cache; versão nova só assume quando a pessoa toca em "Atualizar".
- A API valida de novo tudo o que o app valida (`api/src/validacao.js`).
- Contas: toda rota de dados exige `Authorization: Bearer <token>`, menos o catálogo de adoção (`GET /adocao`, `GET /adocao/:id`), que é aberto e nunca devolve o telefone nem o `donoId`. O contato só sai no pedido de adoção (`POST /adocao/:id/interesse`, com login). Cliente só enxerga os próprios pets (pet de outra conta = 404, nunca 403); administrador vê todos. Senha só como hash `scrypt`; do token, só o SHA-256 no arquivo.
- O token vai só para a nossa API (`services/http.ts`); chamada com `servidor` (APIs públicas de raças) sai sem ele.
- O app do cliente não tem tela de configuração de servidor: o endereço vem de `VITE_API_URL` no build.
- Galeria no Android 9 e anteriores: o plugin Camera lê a foto pelo caminho do arquivo; sem `READ_EXTERNAL_STORAGE`/`WRITE_EXTERNAL_STORAGE` declaradas no AndroidManifest (com `maxSdkVersion`), ele nem pede a permissão e o app fecha ao escolher a foto.
- No `IonRouterOutlet` e no `IonTabBar`, nada de filho condicional `{x && <Route/>}`: o `false` derruba o roteador do Ionic. Use rota sempre registrada ou uma lista.

## Convenções

- TypeScript estrito (`strict: true`), sem `any` e sem `!` para calar o compilador.
- Textos da interface, mensagens de erro, nomes de funções e comentários em português.
- Comparar com `null`/`undefined` quando o vazio é um valor válido (`value !== null`, `??`); `if (valor)` trata `''` e `0` como "não tem".
- Campos com rótulo visível (`labelPlacement="stacked"`); placeholder só complementa. Erro em texto, não só em cor.
- Componentes do Ionic (`IonInput`, `IonButton`...) com `disabled` durante o envio.

## Verificação

Rodar e mostrar a saída de verdade antes de dizer que terminou:

```bash
npm run testes                 # API (node --test) + unitários e integração (Vitest)
npm --prefix app run lint      # ESLint, tipos dos testes e Prettier
npm --prefix app run build     # tsc + build de produção
npm run e2e                    # ponta a ponta (Playwright); portas: E2E_PORTA_API/APP/PWA
```

Mudou o que o Android empacota (código web, plugin, `capacitor.config.ts`)? `npm run android:sync`.
Mudou o projeto nativo? Suba o `versionCode` em `app/android/app/build.gradle`.

## Limites

- Não colocar credenciais, chaves ou endereços pessoais no código ou no git (`.env` fica fora).
- Não adicionar nem atualizar dependência sem justificar no pedido/PR.
- Não mudar o contrato da API (rotas, campos, códigos de status) sem atualizar app, testes e README juntos.
- Tarefa pequena por vez; antes de editar, dizer quais arquivos vão mudar; no fim, mostrar o diff e os comandos rodados.
