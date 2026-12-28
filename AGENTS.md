# Regras para IA

## Estrutura

- `bafafa/` é o jogo principal: edite direto lá e teste abrindo `bafafa/index.html` no navegador.
- O jogo antigo (Imagem & Ação+) foi mesclado ao Bafafá: o desenho é o Rabisco e a mímica é o Sem um pio. Não crie outra versão de um minigame que já existe. O código dele está só no histórico do Git.
- O `index.html` da raiz é gerado de `bafafa/`: nunca edite à mão. Depois de mudar o jogo, rode `python3 tools/build_html.py`.
- Os scripts usam o escopo global: não repita nomes entre arquivos.

## Código

- Minigame novo: um arquivo em `bafafa/js/minigames/` e uma linha no `bafafa/index.html`. O formato está no topo de `base.js`. Desenho, mímica e afins partem de `doBaralho`, em `carta.js`.
- Palavras novas entram no fim das listas de `palavras.js` e `baralho.js`, porque as partidas salvas guardam a posição das cartas.
- Arquivos de código novos começam com um comentário com o nome do arquivo.
- Nada que exija internet, câmera ou microfone.

## Trabalho

- Responda em português e mostre o plano antes de mudar vários arquivos.
- Trabalhe só na branch `bafafa`; nunca faça push nem altere a `main`.
- Nunca leia, mostre ou versione chaves e senhas.
