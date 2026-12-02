# Roteiro da apresentação: Adota Aí

Apresentação ao vivo em 02/12/2026, **máximo de 10 minutos**. O roteiro dá cerca de **9 minutos** e deixa folga para imprevistos na demonstração.

Escrito para os **4 integrantes**, nesta ordem: Dieisson (1), Lucas (2), Régis (3) e Vitor Hugo (4). Se alguém faltar, o Régis faz a demonstração inteira e os outros dividem as falas que sobrarem.

A apresentação tem 8 slides (`Apresentacao-Adota-Ai.pdf`) e serve às falas do Dieisson, do Lucas e do Vitor Hugo; a demonstração é no celular. "(Slide N)" é o slide da nossa apresentação.

## Divisão

| Quem | Tempo | Assunto | Slides | Critério que cobre |
|---|---|---|---|---|
| Dieisson | 0:00–1:30 | O problema, a escolha por mobile e por Ionic + Capacitor | 1 a 3 | Conceito |
| Lucas | 1:30–3:30 | Arquitetura: camadas, API REST, PUT × PATCH, APIs públicas | 4 e 5 | Conceito |
| Régis | 3:30–6:30 | Demonstração: lista, formulário com erros, raça, câmera, cadastro, adoção, edição | celular | Habilidade |
| Vitor Hugo | 6:30–9:00 | Demonstração da queda do servidor e da fila; testes; fechamento | celular, 6 a 8 | Habilidade |

Todos devem saber responder às perguntas do fim deste arquivo: o critério "domínio da solução" vale para o grupo.

## Antes de apresentar: teste no aparelho

Nada disso foi testado num celular ainda. Leva uns 20 minutos e evita surpresa na hora. A demonstração deve ser no celular; o emulador (`abrir-emulador.bat`) fica de reserva, porque precisa de uns 2 GB de memória livre no computador. A câmera dele mostra uma sala virtual.

1. Instalar o `Adota-Ai.apk` no celular que vai para a apresentação. Na aba **Servidor**, apontar para o computador e tocar em **Salvar e testar** até dar "Conectado!".
2. **Câmera:** "Tirar foto". O Android pede permissão; aceitar e fotografar. Repetir **negando** a permissão: tem que aparecer "Foto não anexada. Você pode continuar sem foto." e o formulário seguir. Testar também "Galeria" e cancelar a câmera no meio.
3. **Teclado:** em cada campo, conferir que o campo não fica escondido atrás do teclado; Idade abre o teclado numérico; Telefone abre o de telefone e formata `(51) 99999-1234`.
4. **Segundo plano:** começar um cadastro, ir para a tela inicial do Android, voltar: os dados continuam. Fechar o app de vez e abrir: aparece "Rascunho restaurado".
5. **Modo avião:** com a lista aberta, ligar o modo avião e puxar para atualizar (aviso amarelo, lista continua). Cadastrar um pet: ele vai para a fila, e a aba Pets mostra "1". Desligar o modo avião: em até 10 s aparece "… foi enviado ao servidor".
6. **Raça:** com internet, Cachorro → digitar "gol" → aparece "Golden Retriever". Em modo avião, aparece "Sem sugestões" e o campo continua aceitando texto.
7. Anotar o que falhou e avisar o grupo.

## Antes de apresentar (checklist)

1. Na véspera: `npm run instalar`, `npm run testes` e `npm run e2e` no computador que vai para a sala. Tudo verde.
2. Na sala, **antes de chamarem o grupo**:
   - `npm run api:reset` e depois `npm run api` (terminal visível, fonte grande: Ctrl + +). O log da API mostra cada GET/POST/PUT/PATCH/DELETE e ajuda a provar o consumo da API.
   - Celular com o APK instalado, na aba **Servidor**, com o endereço certo e o teste dando "Conectado!". O celular precisa de internet para as sugestões de raça.
   - Se o Wi-Fi da sala não deixar o celular ver o computador: `npm run tunel` e usar o endereço `https://….trycloudflare.com`.
   - Espelhar a tela do celular no projetor (scrcpy, Vysor ou a câmera do notebook). Plano B: `npm run app` e mostrar no Chrome em modo celular (F12, ícone de celular).
   - Slides abertos em tela cheia, numa aba do navegador.
3. Deixar aberto no editor: `app/src/domain/validacao-pet.ts`, `app/src/services/http.ts`, `app/src/services/fila-envio.ts` e `app/src/pages/ListaPetsPage.tsx`.
4. Um pet "de verdade" para fotografar ajuda muito (ou a foto de um pet no celular de alguém).

## Falas

### Dieisson: o problema e a escolha (0:00–1:30) · slides 1 a 3

Bom dia! Nós somos Dieisson, Lucas, Régis e Vitor Hugo e fizemos o **Adota Aí**, um app para ONGs e protetores de animais cadastrarem os pets resgatados e acompanharem as adoções.

(Slide 2.) Escolhemos a modalidade **mobile** por dois motivos. Primeiro, quem resgata está na rua, com o celular na mão: tira a foto do bicho ali mesmo e já cadastra. Segundo, os dados da aula: **65% dos brasileiros que usam internet acessam só pelo celular** (TIC Domicílios 2025). E no celular a conexão cai, então o app precisa lidar bem com isso, que é justamente um dos pontos do trabalho. Começamos pelo **Android**, que tem **79% dos acessos móveis no Brasil**.

(Slide 3.) Usamos a abordagem **híbrida**, com **Ionic, React e TypeScript**, empacotada para Android com o **Capacitor**. Uma base de código serve para web, Android e iPhone; é a stack que vimos em aula; e o Capacitor dá acesso ao que precisamos do aparelho: câmera, armazenamento local e vibração. O custo é a interface rodar num WebView. Para um app de cadastro isso não faz diferença para o usuário. Se fosse um jogo ou algo com muito processamento gráfico, iríamos de nativo.

### Lucas: arquitetura (1:30–3:30) · slides 4 e 5

(Slide 4. Se der tempo, mostrar a árvore de pastas no editor.)

O código está separado em camadas, como vimos em aula:

- **pages** são as telas: mostram o estado e recebem as ações.
- **domain** tem os tipos e as regras de validação. Não importa nada de React nem de rede, então dá para testar sozinho.
- **services** concentra a comunicação. Nenhuma tela chama `fetch` direto.
- **adapters** isola os recursos do aparelho: câmera, armazenamento e vibração. Se trocarmos o plugin, muda um arquivo só.

(Slide 5.) A **API é nossa**, em Node com Express, porque o trabalho pede escrita e as APIs públicas de cães e gatos só têm GET. Ela tem GET com filtros, POST para cadastrar, **PUT** para salvar a edição, que troca o cadastro inteiro, **PATCH** para marcar como adotado, que muda só o status, e DELETE. A API valida tudo de novo, porque o servidor não pode confiar no cliente.

E as **APIs públicas** do primeiro projeto entram onde fazem sentido: o campo Raça sugere raças da **dog.ceo** para cachorros e da **catfact.ninja** para gatos.

(Abrir `services/http.ts`.) Toda requisição passa por esta função: tempo limite de 10 segundos, e qualquer falha vira um erro com tipo, como "sem conexão", "tempo esgotado" ou "validação", e uma mensagem em português. A tela só decide como mostrar.

### Régis: demonstração (3:30–6:30) · celular

(Celular no projetor. Terminal da API visível, se der.)

1. **Lista.** Abrindo o app, aparece um esqueleto enquanto carrega; é o GET. Busca: digito "pa" e aparece a Paçoca. Filtro "Adotados": Frajola e Mel. Chip "Gatos". Cada filtro é um GET com parâmetros, dá para ver no log da API.
2. **Detalhe.** Toco no Caramelo: foto, dados, botão de ligar para o contato.
3. **Formulário.** Aba Cadastrar. Toco em "Cadastrar pet" vazio: cada campo obrigatório mostra o erro **em texto, embaixo do campo**, e a tela rola até o primeiro. Regras extras: idade **31** dá "entre 0 e 30" (intervalo); telefone incompleto dá "telefone inválido" (formato); descrição curta dá "de 10 a 300 caracteres" (tamanho).
4. **Raça.** Escolho Cachorro e digito "gol" no campo Raça: a sugestão "Golden Retriever" vem da dog.ceo, uma API pública. Toco e preenche. Se a dog.ceo estiver fora, o campo avisa e aceita texto livre.
5. **Câmera.** "Tirar foto": abre a câmera nativa pelo Capacitor. A foto é reduzida no próprio celular antes de enviar.
6. **Cadastro.** Preencho o resto e envio: o botão mostra "Enviando…" e fica bloqueado, aparece o aviso verde, o celular vibra, e o app abre o pet novo. Foi um POST.
7. **Adoção.** "Marcar como adotado": o app pede confirmação, e é um PATCH. O selo muda para "Adotado".
8. **Edição.** "Editar cadastro", mudo a descrição, "Salvar alterações": PUT.

### Vitor Hugo: queda do servidor, testes e fechamento (6:30–9:00) · celular, slides 6 a 8

1. **Queda do servidor.** (No terminal da API: **Ctrl + C**.) A API caiu. Puxo a lista para atualizar: o app avisa "Não foi possível atualizar", diz de que horas é a lista e **continua mostrando os dados**.
2. **Cadastro durante a queda.** Preencho um pet e envio: "Sem conexão. Ele ficou na **fila deste aparelho** e será enviado sozinho quando a conexão voltar." A aba Pets mostra **1**. Em "Ver fila" aparece o cartão "Aguardando envio", com o motivo. É uma fila local: cada cadastro fica guardado até o servidor confirmar.
3. **O servidor volta.** (No terminal: `npm run api`.) Em até 10 segundos, sem tocar em nada, aparece o aviso verde: "… foi enviado ao servidor", e o pet entra na lista. (Se tiver pressa, "Enviar agora".)
4. (Slide 6.) **E se o servidor recebeu, mas a resposta se perdeu?** O app reenviaria e duplicaria o pet. Para isso, cada cadastro leva um identificador gerado no celular, o `idCliente`: se chegar de novo, a API devolve o mesmo pet. Testamos a queda antes, durante e depois do envio. E a versão web abre até sem rede, com cache de service worker.
5. (Slide 7.) **Testes.** (Mostrar o terminal com `npm run testes` e `npm run e2e` já rodados.) São **68 testes**: regras de validação, as chamadas HTTP com a rede simulada, a fila, as rotas da API e nove fluxos ponta a ponta, incluindo essa queda. Nas funções mais novas, raças e fila, escrevemos o teste antes, vimos falhar e depois implementamos.

**Fechamento** (slide 8): o Adota Aí cumpre os requisitos com quatro telas, cinco operações HTTP na nossa API e duas APIs públicas, e um formulário de onze campos validado nos dois lados. Mas o que mais cuidamos foi a falha: o usuário sempre sabe o que está acontecendo e não perde o que cadastrou. Obrigado!

## Se algo der errado na hora

| Problema | Saída |
|---|---|
| Celular não conecta na API | `npm run tunel` e trocar o endereço na aba Servidor; ou mostrar no Chrome em modo celular |
| Câmera não abre | Usar "Galeria"; se falhar, o app avisa "Foto não anexada. Você pode continuar" (é tratamento de erro também) |
| Sem sugestões de raça (sala sem internet) | Mostrar o aviso "Sem sugestões" como tratamento de falha de API pública e seguir |
| A fila não enviou sozinha depois de religar a API | Tocar em "Enviar agora" no cartão da fila |
| Dados bagunçados de um ensaio | `npm run api:reset` |
| Passou do tempo | Pular a edição (passo 8 do Régis) e o passo 4 do Vitor Hugo |

## Perguntas prováveis

**Por que Ionic e não React Native ou Flutter?** React Native usa componentes nativos e Flutter desenha tudo com motor próprio; os dois rendem mais em animação. O Ionic roda no WebView, mas reaproveita HTML, CSS e React, o mesmo código roda no navegador, e foi a stack da disciplina. Para um app de formulários e listas é suficiente.

**Os exemplos da aula são em Angular. Por que React?** O Ionic aceita Angular, React ou Vue, e a própria aula criou o projeto com `ionic start --type react` e mostrou o formulário em JSX. Os conceitos são os mesmos: o `signal` do Angular vira `useState`, e o `firstValueFrom(this.api.criar(...))` vira `await criarPet(...)` no nosso serviço.

**Qual a diferença entre PUT e PATCH?** PUT substitui o recurso inteiro: mandamos todos os campos do cadastro. PATCH altera parte dele: mandamos só `{ "status": "adotado" }`.

**Onde fica a validação?** Em `app/src/domain/validacao-pet.ts`, função pura testada sem tela. A API repete as regras em `api/src/validacao.js` e, se recusar, o erro volta para o campo certo do formulário.

**Como o app sabe que a conexão caiu?** O `fetch` rejeita quando não chega no servidor; se demorar mais de 10 segundos, um `AbortController` cancela. Em `services/http.ts` as duas situações viram `ErroApi` do tipo "sem-conexao" ou "tempo-esgotado", que o app trata como temporário.

**Quando a fila tenta enviar?** Ao abrir o app, a cada 10 segundos, quando a internet do celular volta, quando o app volta do segundo plano e no botão "Enviar agora". Envia na ordem em que os cadastros entraram e, se o servidor não responde, para e tenta depois.

**Por que só o cadastro vai para a fila, e não a edição ou a exclusão?** Cadastro novo não conflita com nada no servidor. Editar, adotar ou excluir mexe num pet que outra pessoa pode ter mudado enquanto estávamos sem conexão; nesses casos o app pede conexão na hora e oferece "Tentar novamente". Essa é a nossa política de sincronização.

**O que acontece se o servidor recusar um cadastro da fila?** Ele fica marcado como recusado, com o motivo, e não é reenviado sozinho. Na prática é raro, porque o app valida com as mesmas regras antes.

**Por que não a TheCatAPI, do primeiro projeto?** Ela passou a exigir chave, e não colocamos credenciais no app. A catfact.ninja tem a lista de raças de gato sem chave.

**E se a dog.ceo cair?** O campo avisa "Sem sugestões", aceita qualquer texto e tem "Tentar de novo". A lista de raças é buscada uma vez e fica na memória.

**A PWA funciona sem internet?** A versão web, sim, depois do primeiro acesso: um service worker guarda os arquivos do app, e um build novo troca o cache. Os dados vêm sempre da API. No APK isso nem é preciso, porque os arquivos já estão dentro do app.

**Por que a resposta demora meio segundo?** De propósito: a API espera 600 ms para dar tempo de ver os indicadores de carregamento. Em produção esse atraso sai (`ATRASO_MS=0`).

**Onde ficam as fotos?** O app reduz a foto para até 1024 px, manda em base64 dentro do JSON, e a API grava o arquivo e devolve a URL `/fotos/...`.

**Como vocês testaram?** Vitest para as regras, para o serviço HTTP (com o `fetch` simulado) e para a fila; o test runner do Node para a API; e Playwright para os fluxos completos no Chrome emulando um celular. No celular de verdade, com o roteiro de teste no aparelho deste arquivo.

**Vocês fizeram TDD?** Em parte. Na maior parte do app os testes foram escritos junto com o código. Na sugestão de raça, na fila de envio e na regra que evita duplicar, o teste veio antes: rodamos, vimos falhar e só então implementamos.

**Vocês usaram IA?** Sim, como apoio para escrever código e testes. O que garante que funciona são os testes, que dá para rodar na hora, e a revisão do grupo: cada um sabe explicar a parte que apresenta.

## Slides

PDF para o computador da sala: `Apresentacao-Adota-Ai.pdf`, na pasta do projeto.
