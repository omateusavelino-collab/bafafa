# Regras para IA

## Estrutura

- `bafafa/` é o jogo principal: edite direto lá e teste abrindo `bafafa/index.html` no navegador.
- O jogo antigo (Imagem & Ação+) foi mesclado ao Bafafá: o desenho é o Rabisco e a mímica é o Sem um pio. Não crie outra versão de um minigame que já existe. O código dele está só no histórico do Git.
- O `index.html` da raiz é gerado de `bafafa/`: nunca edite à mão. Depois de mudar o jogo, rode `python3 tools/build_html.py`.
- `c/` é a página do cartão do modo cruzado (QR). Ela é estática, fica fora do build e do APK e vai direto para o GitHub Pages. O formato do link (`#1~tipo~dados`) é definido em `bafafa/js/cruzado.js` e lido em `c/index.html`: mude os dois juntos.
- Os scripts usam o escopo global: não repita nomes entre arquivos.

## Código

- Minigame novo: um arquivo em `bafafa/js/minigames/` e uma linha no `bafafa/index.html`. O formato está no topo de `base.js`. Desenho, mímica e afins partem de `doBaralho`, em `carta.js`.
- Palavras novas entram no fim das listas de `palavras.js` e `baralho.js`, porque as partidas salvas guardam a posição das cartas.
- Arquivos de código novos começam com um comentário com o nome do arquivo.
- O app nunca exige internet, câmera ou microfone. O modo cruzado é opcional e vem desligado: o jogo só desenha um QR (`js/qr.js`, gerado no aparelho) e o líder o lê com a câmera nativa do próprio celular, fora do app. Não leia câmera, microfone nem rede dentro do jogo.
- A página `c/` não pode coletar dados, usar analytics, fontes ou scripts externos. O segredo vai só depois do `#` do link.
- Minigame com modo cruzado: inclua `OPC_CRUZADO` em `opcoes` e `cartao(carta, opc)`, que devolve o link do QR. Quem recebe várias palavras de uma vez (cartinha) ou um quadro inteiro funciona melhor: o QR é lido uma vez por rodada.

## Trabalho

- Responda em português e mostre o plano antes de mudar vários arquivos.
- Trabalhe só na branch `bafafa`; nunca faça push nem altere a `main`.
- Nunca leia, mostre ou versione chaves e senhas.
