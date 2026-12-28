# Regras para IA

## Estrutura

- `bafafa/` é o jogo principal: edite direto lá e teste abrindo `bafafa/index.html` no navegador.
- O jogo antigo (Imagem & Ação+) foi mesclado ao Bafafá: o desenho é o Rabisco e a mímica é o Sem um pio. Não crie outra versão de um minigame que já existe. O código dele está só no histórico do Git.
- O `index.html` da raiz é gerado de `bafafa/`: nunca edite à mão. Depois de mudar o jogo, rode `python3 tools/build_html.py`.
- `android/` tem o casco do APK em código-fonte (`java/`, `res/`, `AndroidManifest.xml`), montado por `tools/build_apk_sdk.py` no GitHub Actions. `android/base` e `tools/build_apk.py` são o casco antigo, sem câmera nem rede; não os use.
- `c/` é a página do cartão do modo cruzado (QR). Ela é estática, fica fora do build e do APK e vai direto para o GitHub Pages. O formato do link (`#1~tipo~dados`) é definido em `bafafa/js/cruzado.js` e lido em `c/index.html`: mude os dois juntos.
- Os scripts usam o escopo global: não repita nomes entre arquivos.

## Código

- Minigame novo: um arquivo em `bafafa/js/minigames/` e uma linha no `bafafa/index.html`. O formato está no topo de `base.js`. Desenho, mímica e afins partem de `doBaralho`, em `carta.js`.
- Palavras novas entram no fim das listas de `palavras.js` e `baralho.js`, porque as partidas salvas guardam a posição das cartas.
- Arquivos de código novos começam com um comentário com o nome do arquivo.
- Jogar nunca exige internet, câmera ou microfone, e tudo o que segue vem desligado por padrão. O jogo não coleta nem envia dados.
- Exceção única, só no modo "Celular do líder" (QR e ao vivo), e só com estes limites:
  - **Câmera:** apenas para ler o QR do outro celular (`js/leitor.js`). Nada de gravar, enviar imagem ou usar microfone.
  - **Rede:** apenas a conexão direta entre dois celulares da mesma rede (`js/sala.js`, WebRTC com `iceServers` vazio). Sem STUN, TURN, servidor de sinalização, analytics, fontes ou scripts externos, e sem `fetch`/WebSocket para endereço de fora.
  - **APK:** o casco (`android/java`) libera só a câmera, só para o endereço do próprio jogo, e bloqueia qualquer pedido a outro endereço. A permissão `INTERNET` existe porque o Android a exige até para a rede local; não a use para mais nada.
- A página `c/` não pode coletar dados, usar analytics, fontes ou scripts externos. O segredo vai só depois do `#` do link.
- O segredo de uma vez tem um formato só (`1~tipo~dados`: `m`/`d` palavras, `a` mapa, `t` Língua presa, `r` Vice-versa, `s` Na testa), definido em `cruzado.js`, lido por `c/index.html` (QR) e por `CONVIDADO.analisa` em `vivo.js` (ao vivo). Mude os três juntos.
- Minigame com celular do líder: inclua `OPC_CRUZADO` (QR e ao vivo) ou `OPC_VIVO` (só ao vivo) em `opcoes`. Com `cartao(carta, opc)` ele entra nos dois modos; com `vivo: true` ele trata o modo ao vivo sozinho (`j.modo == 'vivo'`, `LIDER.carta()`). Toques do líder chegam como `data-a` (veja `LIDER.PERMITIDOS`).
- Não confie em nada que chega do celular do líder além do que `LIDER.PERMITIDOS` aceita.

## Trabalho

- Responda em português e mostre o plano antes de mudar vários arquivos.
- Trabalhe só na branch `bafafa`; nunca faça push nem altere a `main`.
- Nunca leia, mostre ou versione chaves e senhas.
