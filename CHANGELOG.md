# Changelog

## Próxima versão
- **Sintonia** (novo): o líder vê um alvo numa escala, como *frio* e *quente*, dá uma dica, e o time põe o ponteiro. Vale 4, 3 ou 2 pontos, conforme a distância.
- **Dica única** (novo, só com sala): o time escreve dicas no celular, as repetidas são anuladas, e o líder adivinha com o que sobrou. Cada time rival escreve uma palavra para tentar bloquear uma dica.
- **Ilha mais limpa:** casas, personagens e objetos ficaram menores em relação à ilha e aos caminhos, há menos árvores, flores e nuvens, as bandeirinhas saíram e as cores estão mais suaves. A câmera fica mais perto durante a partida. O percurso e as casas são os mesmos, e as partidas salvas continuam valendo.
- **Vice-versa** saiu do jogo. Partidas salvas continuam abrindo.
- **Jogadores e líder da rodada:** o *Novo jogo* e os minigames avulsos têm um campo com os nomes de cada time, lembrados no aparelho. A cada rodada o jogo escolhe um líder por time, em rodízio: ele rola o dado, escolhe o caminho e conduz o minigame. Os nomes são opcionais.
- **Agente secreto refeito:** agora são dois lados no mesmo quadro de 25 palavras (9, 8, 7 civis e 1 assassino), em turnos alternados. O time tem uma tentativa a mais que o número da pista, pode parar depois da primeira, e valem as pistas *0* e *ilimitado*. Palavra do rival conta para ele, o assassino encerra a partida e pista inválida passa a vez e deixa o rival cobrir uma palavra.
- Os líderes dos dois lados dividem o mesmo mapa: cada um no próprio celular. O jogo só existe com sala: num aparelho só, ficava pouco prático. Com 3 ou 4 times eles formam alianças, que mudam a cada partida.
- No tabuleiro, cada time vencedor do Agente secreto ganha 11 moedas e 3 acertos para o Gogó de Ouro. Praga e tempo extra ficam guardados para o minigame seguinte. A ampulheta é opcional.
- O Agente secreto passou de 146 para 769 palavras.
- **Um aparelho ou vários:** *Novo jogo* agora pergunta como vão jogar: *Um aparelho só* ou *Criar sala*. O host é o aparelho que roda o jogo e fica na mesa; até 16 celulares entram pelo mesmo QR ou digitando um código de 5 letras, e cada pessoa escolhe time e nome no próprio celular. O segredo vai só para o líder da rodada, e o destino troca sozinho com o rodízio. Partidas salvas guardam o modo.
- O ajuste *Celular do líder* saiu dos minigames, e o *Ao vivo* do menu virou *Entrar*, com símbolo de QR, ao lado de *Novo jogo*. O cartão por QR (página `c/`) saiu dos menus.
- No lugar de *Voltas*, os minigames avulsos têm *Acertos para vencer* (no Agente secreto, *Vitórias para vencer*), com rodada extra em caso de empate.
- **Projeto reorganizado:** uma pasta por minigame em `bafafa/minigames/`, cada uma com o jogo, a lista de palavras e o estilo. O resto do código foi separado em `js/nucleo`, `js/tabuleiro` e `js/aovivo`.
- As listas têm uma palavra por linha e podem ser reordenadas: as partidas salvas agora guardam a palavra, não a posição. Partidas antigas são convertidas ao abrir.

## 3.2.0
- **Modo ao vivo** do *Celular do líder*: dois celulares na mesma rede Wi-Fi se ligam direto (WebRTC, sem servidor) e o segredo chega ao celular do líder sem QR a cada palavra. Pareamento por dois QR Codes lidos pela câmera, no menu **Ao vivo** (*Criar sala* no celular do jogo, *Entrar numa sala* no do líder).
- O ao vivo funciona em todos os minigames: Sem um pio e Rabisco (na cartinha, o líder toca em cada palavra acertada), Agente secreto (o líder vê o mapa e as palavras já abertas), Língua presa (carta no celular do líder, buzina no do rival), Vice-versa (negações em sincronia) e Na testa (o sensor de inclinação é o do celular do líder).
- O ajuste *Líder no próprio celular* virou **Celular do líder**: Não, QR ou Ao vivo. Língua presa, Vice-versa e Na testa só têm Não e Ao vivo.
- O celular do líder recebe o relógio, e o jogo avisa se a conexão cair. Se cair no meio da vez, a palavra pode ser vista no celular do jogo; antes da vez seguinte o jogo oferece religar ou jogar sem.
- Leitor de QR próprio (`js/leitor.js`) com correção de erros, que aguenta rotação, perspectiva e desfoque; os códigos de pareamento cabem num QR de versão 5.
- **APK novo:** o casco agora é código-fonte (`android/java`) e libera a câmera para o jogo. O jogo abre por um endereço https interno, o que faz os dados salvos no app antigo não passarem para o novo. O APK pede as permissões de câmera e de internet (esta é exigida pelo Android até para a rede local); o casco bloqueia pedidos a qualquer endereço de fora.
- `tools/build_apk_sdk.py` e `.github/workflows/apk.yml` montam o APK no GitHub Actions. `tools/build_apk.py` e `android/base` ficam só como histórico.
- O endereço do cartão do modo QR não é mais sugerido dentro do APK, porque o endereço interno não tem a pasta `c/`.

## 3.1.1
- O modo cruzado do Sem um pio agora respeita o ajuste **Cartinha**: com 1 palavra, o líder lê uma palavra por QR e, a cada acerto ou troca, aparece um QR novo para a palavra seguinte. Antes o modo cruzado forçava 5 palavras.
- **Rabisco** entrou no modo cruzado: o líder lê a palavra no próprio celular e desenha na tela do jogo, no papel ou na tela. Um botão **QR do líder** mostra o QR de novo durante a vez.
- No modo cruzado com 1 palavra, a conferência do fim da vez volta ao texto normal, porque cada acerto já foi marcado na hora.

## 3.1.0
- Sem um pio ganhou o ajuste **Cartinha** (1, 3 ou 5 palavras). Com mais de uma, o líder vê todas antes do relógio, segura para ler e pode trocar a cartinha inteira. Durante a vez, cada palavra tem um botão de espiar e outro de acerto, e a vez termina quando todas são acertadas. As que sobraram aparecem na conferência.
- **Modo cruzado (QR)** no Sem um pio e no Agente secreto: o líder lê um QR com a câmera do próprio celular e vê o segredo na nova página `c/`. O jogo só desenha o QR; o QR fica escondido até tocar e some em 12 segundos. No Sem um pio a vez vira sempre uma cartinha (5 palavras, se nada for escolhido) e a conferência pede para marcar quais foram acertadas. No Agente secreto o time joga no celular do jogo, sem passá-lo, e cada quadro novo pede uma nova leitura.
- Gerador de QR próprio (`js/qr.js`), sem rede e sem biblioteca.
- Página `c/` estática, sem coleta de dados, que abre offline depois da primeira visita. Opções ganhou o campo *Endereço do cartão*, usado no APK.
- Novos ícones de cartas e de QR.

## 3.0.0
- O Bafafá passa a ser o jogo principal, e o desenho e a mímica do Imagem & Ação+ passam a ser minigames dele: Rabisco e Sem um pio, um de cada.
- Rabisco e Sem um pio seguem o jogo antigo: carta secreta de segurar para ver, lembrete do que pode e não pode, trocas contadas e contagem 3, 2, 1. O Rabisco ganhou borracha e espessura do traço, e dá para desenhar no papel.
- Vice-versa refeito: o líder só pode dizer o que a coisa não é, com 3 negações por palavra (ou 5, ou livres).
- Baralho comum com cerca de 1.580 palavras em 6 categorias, com versões adulta, infantil e mista.
- Em todos os minigames, a cor do time esvazia na tela inteira com o tempo, a tela fica acesa e o jogo pausa se você sair do app.
- No fim da vez aparecem as palavras e os desenhos. Tocar em uma palavra corrige o que foi marcado errado.
- APK: vibração e botão voltar ligados ao Bafafá.
- Saíram os modos Tabuleiro, Ilha, Pontos e Cartinha 5, o cadastro de jogadores, as palavras próprias e as equipes 5 e 6. Partidas salvas do Imagem & Ação+ não abrem; as do Bafafá continuam abrindo.

## 2.3.0
- Novo modo Ilha, em 2,5D: uma ilha com vulcão e um anel de casas, vista de cima por uma câmera em perspectiva que acompanha e orbita o peão. Mapa em canvas, sem 3D de verdade, no mesmo visual de papel e tinta.
- Cada rodada tem duas fases. No mapa, cada equipe rola o dado (um ou dois), o peão pula casa a casa com a contagem de passos e a casa onde para entra em ação. Depois, cada equipe joga uma Cartinha de 5 palavras: cada acerto vale 2 moedas e quem fizer mais acertos ganha +5.
- Casas: moedas (+3), perda (−3), surpresa (?), praga, lojinha, roubo, lava e caminho. A Largada dá 2 moedas.
- Moedas, lojinha e quatro itens: dado duplo, ampulheta (+15 s no desafio), praga (regra extra para um rival no desafio) e escudo (anula a próxima casa ruim).
- Troféu de 20 moedas: o peão compra ao passar ou parar na casa dele, e o troféu muda de lugar. Vence quem tem mais troféus; as moedas desempatam.
- Evento do vulcão em uma rodada: a lava custa 5 moedas.
- Ver o mapa: visão geral da ilha, que gira ao arrastar.
- Partida da Ilha salva a cada passo: dá para fechar o app e continuar de onde parou.
- O Tabuleiro, Pontos e Cartinha 5 continuam como estavam.

## 2.2.1
- A tela de jogo na vertical voltou a mostrar o tabuleiro: um preview do próprio mapa, centrado na equipe da vez, no lugar onde ele ficava antes. Toque no preview (ou em Ampliar) para abrir o tabuleiro em tela cheia, na horizontal.
- A trilha com as regiões e a posição de cada equipe ficou embaixo do preview. Em telas baixas ela é escondida para dar espaço ao mapa.
- Na rodada de Todos jogam em telas baixas, o preview é escondido para caber a lista de quem desenha.

## 2.2.0
- O tabuleiro abre em tela cheia, na horizontal, e ficou bem maior: o caminho corre da esquerda para a direita e as casas ocupam toda a altura da tela. O resto do jogo continua na vertical.
- Como o app é travado na vertical, a tela do tabuleiro gira 90° e a pessoa vira o celular de lado. Botão Inverter para escolher o lado. Se o aparelho girar de verdade, usa a horizontal real.
- Ver tudo: mostra o caminho inteiro de uma vez. Seguir volta a acompanhar a equipe. Arrastar move o mapa.
- A tela de jogo na vertical ganhou uma trilha com a posição de cada equipe e o botão Ver tabuleiro ampliado, que abre o mapa a qualquer momento.
- Depois de acertar, uma tela na vertical mostra a palavra e o desenho antes de abrir o tabuleiro para jogar o dado.
- Fechou o app antes de jogar o dado? Ao voltar, a partida pede o dado em vez de pular a jogada.
- A legenda abre no tabuleiro e gira junto.
- Partidas salvas na 2.1.0 continuam abrindo.

## 2.1.0
- Tabuleiro refeito como mapa de caminho sinuoso, da Largada à Chegada, em quatro regiões (Praia, Floresta, Montanha e Céu).
- Peões que pulam casa a casa, com a contagem de passos em cima da cabeça. A câmera segue quem anda e dá para rolar o mapa para ver o que vem pela frente.
- Casas especiais: bônus (avança 3), recuo (volta 3) e troca de lugar com outra equipe, sorteada. A casa de estrela (todos jogam) ganhou um selo no mapa. Dá para desligar as especiais em Mais opções.
- Legenda do tabuleiro, botão para voltar à sua equipe e botão para pular a animação do dado.
- O desenho da rodada vira uma miniatura na tela do dado (toque para ampliar).
- Correção: a etiqueta "Desafio final" ficava espremida quando a tela era estreita.
- Partidas de tabuleiro salvas na 2.0.0 continuam abrindo.

## 2.0.0
- Visual refeito do zero ("Tinta"): papel, tinta e seis cores de marcador. Ícones de traço no lugar de emoji, sem gradiente roxo e sem vidro fosco.
- O cronômetro virou a tela: a cor da equipe esvazia atrás de uma placa com os segundos.
- Equipes de 2 a 6 (eram 4). A cor da equipe não muda mais quando outra é removida.
- Tabuleiro em serpentina, com a ordem das casas clara; dado com pontos de verdade.
- Em "Todos jogam", a tela mostra quem desenha em cada equipe.
- Desenho na tela com cores do jogo; o desenho de cada rodada aparece junto da palavra e no histórico.
- Baralho infantil não sorteia mais as categorias Difícil e Expressões (antes caíam palavras fáceis sob esses nomes).
- Palavras duplicadas entre categorias removidas.
- Busca no banco de palavras sem recarregar a tela. Regras com sinais de mímica.
- Partidas salvas pela versão 1.4 continuam funcionando.
- APK: pacote `com.imagemeacao.jogo`, botão voltar e vibração integrados, tela acesa durante a rodada quando o aparelho permite.
