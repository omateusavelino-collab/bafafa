# Regras para IA

## Estrutura

- `bafafa/` é o jogo principal: edite direto lá e teste abrindo `bafafa/index.html` no navegador.
- `src/` é o jogo antigo (Imagem & Ação+), fonte de palavras: não altere.
- O `index.html` da raiz é gerado de `src/`: nunca edite à mão.
- Não carregue scripts dos dois jogos na mesma página: ambos usam o escopo global.

## Código

- Minigame novo: um arquivo em `bafafa/js/minigames/` e uma linha no `bafafa/index.html`. O formato está no topo de `base.js`.
- Palavras novas entram no fim das listas, porque as partidas salvas guardam a posição das cartas.
- Arquivos de código novos começam com um comentário com o nome do arquivo.
- Nada que exija internet, câmera ou microfone.

## Trabalho

- Responda em português e mostre o plano antes de mudar vários arquivos.
- Trabalhe só na branch `bafafa`; nunca faça push nem altere a `main`.
- Nunca leia, mostre ou versione chaves e senhas.
