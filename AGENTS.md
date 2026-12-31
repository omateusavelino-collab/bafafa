# Regras para IA

## Estrutura

- `bafafa/` é o jogo principal: edite direto lá e teste abrindo `bafafa/index.html` no navegador.
- O jogo antigo (Imagem & Ação+) foi mesclado ao Bafafá: o desenho é o Rabisco e a mímica é o Sem um pio. Não crie outra versão de um minigame que já existe. O código dele está só no histórico do Git.
- O `index.html` da raiz é gerado de `bafafa/`: nunca edite à mão. Depois de mudar o jogo, rode `python3 tools/build_html.py`.
- `android/` tem o casco do APK em código-fonte (`java/`, `res/`, `AndroidManifest.xml`), montado por `tools/build_apk_sdk.py` no GitHub Actions. `android/base` e `tools/build_apk.py` são o casco antigo, sem câmera nem rede; não os use.
- `c/` é a página do cartão por QR: o líder lê um QR e vê o segredo no navegador, sem entrar na partida. Está fora dos menus por enquanto; o código continua (modo `'qr'` em `cruzado.js`). Ela é estática, fica fora do build e do APK. O formato do link (`#1~tipo~dados`) é definido em `bafafa/js/aovivo/cruzado.js` e lido em `c/index.html`: mude os dois juntos.
- Dentro de `bafafa/`:
  - `minigames/<id>/`: uma pasta por minigame, com `jogo.js` (regras e telas), `palavras.js` (a lista dele) e, se precisar, `estilo.css`. O que é só de um minigame fica na pasta dele.
  - `minigames/comum/`: o motor (`base.js`), os ajustes, a carta secreta, o baralho por categorias (`baralho.js`, usado por Rabisco e Sem um pio) e `listas.js`.
  - `js/nucleo/`: configuração, interface, som, sensor, partidas salvas, menu e início. `js/tabuleiro/`: mapa, cenário 3D, casas, itens, roleta e partida. `js/aovivo/`: host e celulares (QR, leitor, sala, telas). `js/lib/`: bibliotecas de terceiros.
  - `css/estilo.css` é o visual geral; `css/aovivo.css`, o do modo com vários celulares.
- Os scripts usam o escopo global e a ordem no `index.html` importa: não repita nomes entre arquivos.

## Código

- Minigame novo: uma pasta em `bafafa/minigames/` e uma linha por arquivo no `bafafa/index.html` (`palavras.js` antes de `jogo.js`). O formato está no topo de `minigames/comum/base.js`. Desenho, mímica e afins partem de `doBaralho`, em `minigames/comum/carta.js`.
- Palavras: uma por linha no `palavras.js` do minigame, em qualquer ordem e sem repetir. As partidas salvas guardam a própria palavra, não a posição. No Agente secreto, só palavras de até 12 letras e sem espaço, para caberem no quadro.
- Arquivos de código novos começam com um comentário com o nome do arquivo.
- Jogar nunca exige internet, câmera ou microfone, e tudo o que segue vem desligado por padrão. O jogo não coleta nem envia dados.
- **Host e líder são coisas diferentes.** Host é o aparelho que roda o jogo: fica na mesa e não é de nenhum time. Líder é a pessoa da rodada, e muda. Convidado é o celular de um jogador. Não troque os termos em textos nem em código.
- O modo é escolhido ao criar a partida (`MODOS_DE_JOGO`): `um` aparelho só, ou `varios` (host e celulares). Fica em `G.modo` e chega aos minigames como `opc.cruzado == 'vivo'`. Não crie ajuste de conexão por minigame. Os minigames funcionam nos dois modos, menos os marcados com `soSala: true` (hoje, o Agente secreto e a Dica única), que só existem com sala.
- Exceção única, só no modo host e vários celulares (no código, modo ao vivo), e só com estes limites:
  - **Câmera:** apenas para ler o QR do host ou, sem internet, o de resposta (`js/aovivo/leitor.js`). Nada de gravar, enviar imagem ou usar microfone.
  - **Rede:** `js/aovivo/sala.js`. O host aceita até 16 celulares. Caminho principal por relé MQTT sobre WebSocket seguro (`wss`, 4 servidores em paralelo, o mesmo QR para todos) e caminho manual offline por WebRTC direto (`iceServers` vazio, 2 QRs por celular).
  - **APK:** o casco (`android/java`) libera só a câmera, só para o endereço do próprio jogo, e bloqueia pedidos HTTP externos. A permissão `INTERNET` libera o relé `wss` e a rede local.
- A página `c/` não pode coletar dados, usar analytics, fontes ou scripts externos. O segredo vai só depois do `#` do link.
- O segredo de uma vez tem um formato só (`1~tipo~dados`: `m`/`d` palavras, `e` mapa do Agente secreto, `t` Língua presa, `g` alvo do Sintonia, `s` Na testa), definido em `cruzado.js`, lido por `c/index.html` (QR) e por `CONVIDADO.analisa` em `js/aovivo/vivo.js` (ao vivo). Mude os três juntos.
- Minigame com vários celulares: com `cartao(carta, opc)` o segredo vai sozinho ao líder; com `vivo: true` o minigame trata o modo por conta própria (`j.modo == 'vivo'`, `LIDER.carta()`). `host` é o texto que diz o que fazer com o host durante a vez. O segredo só sai por `LIDER`, que envia apenas ao celular do líder da rodada; nunca mande segredo com `SALA.envia` para todos. Toques do líder chegam como `data-a` (veja `LIDER.PERMITIDOS`).
- Líder da rodada: use `liderDe(time)` e `comLider(texto, time)`, de `js/nucleo/ui.js`. Os nomes são opcionais, então todo texto precisa funcionar sem eles.
- Minigame com vez própria (como Sintonia e Dica única): declare `turno(time, opc, usadas, times)` no lugar de `monta`. Se todos os celulares participam, `HOST.tela = (cid) => mensagem` diz o que cada um vê; quem cai e volta recebe a tela certa.
- Minigame de dois lados (como o Agente secreto): declare `duelo(times, opc, usadas, inicio)` no lugar de `monta`. Os times do mapa são posições em `BICHOS`; se a lista mudar, mude `TIMES` em `c/index.html`.
- Não confie em nada que chega dos celulares: toques, só de quem está em `LIDER.alvos` e só os de `LIDER.PERMITIDOS`; time e nome, só pelo filtro de `HOST.identifica`; textos da Dica única, só depois de `DICA.problema` e sempre com `esc()`.

## Trabalho

- Responda em português e mostre o plano antes de mudar vários arquivos.
- Trabalhe só na branch `bafafa`; nunca faça push nem altere a `main`.
- Nunca leia, mostre ou versione chaves e senhas.
