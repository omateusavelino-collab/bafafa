# Bafafá

Jogo de festa em português para jogar em times, com um aparelho só. Cada time rola o dado, anda por uma ilha 3D, junta moedas, compra troféus e disputa minigames de desenho, mímica e palavras.

Funciona offline, sem conta, sem anúncios e sem coleta de dados. Tudo fica salvo só no aparelho. Jogar com *vários celulares* é opcional: usa a câmera, só para ler o QR, e a rede, só para ligar os celulares da partida.

**Jogar no navegador:** `https://SEU-USUARIO.github.io/NOME-DO-REPO/` (depois de ativar o GitHub Pages)
**Baixar o APK (Android):** aba [Releases](../../releases)

## Minigames

| Minigame | Como é |
|---|---|
| Rabisco | O líder desenha na tela ou no papel e o time adivinha |
| Sem um pio | Mímica |
| Língua presa | Dar dicas sem falar as palavras proibidas |
| Na testa | Descobrir quem você é fazendo perguntas |
| Sintonia | Só o líder vê o alvo na escala; com uma dica, o time põe o ponteiro no lugar |
| Dica única | O time escreve dicas em segredo, as repetidas caem e o líder adivinha (só com sala) |
| Agente secreto | Dois lados disputam um quadro de 25 palavras: uma dica liga várias delas |

**Líder da rodada:** ao começar, escreva os nomes de cada time (opcional). A cada rodada o jogo escolhe um líder diferente, que rola o dado, escolhe o caminho e conduz o minigame.

**Cartinha (Sem um pio):** o ajuste *Cartinha* faz o líder ver 3 ou 5 palavras antes de começar, de categorias variadas. O time acerta na ordem que quiser, o líder marca cada acerto e a vez termina na hora se todas saírem.

## Um aparelho ou vários

Ao tocar em **Novo jogo** (e também nos minigames separados), vocês escolhem:

- **Um aparelho só:** ele passa de mão em mão. O líder olha o segredo escondido e devolve.
- **Criar sala:** o aparelho que roda o jogo vira o **host** e fica na mesa, à vista de todos. Cada jogador entra com o próprio celular.

O **host** é um aparelho. O **líder** é uma pessoa, e muda a cada rodada. O segredo (palavra, mapa, cartinha) vai só para o celular do líder da vez. O Agente secreto e a Dica única só existem com sala.

Para entrar, toque em **Entrar** no menu do Bafafá e digite o código de 5 letras da tela do host, ou leia o QR. Se o jogo estiver aberto num site, a câmera do celular também abre o QR direto. Cada pessoa escolhe o time e o nome. Quem não tem celular joga do mesmo jeito: alguém do time empresta o seu, ou o líder usa o host. Se a conexão cair, o celular volta sozinho.

| Minigame | O que o celular do líder faz |
|---|---|
| Sem um pio, Rabisco | Mostra a palavra (segurar para ver). Na cartinha, o líder toca em cada palavra que o time acerta |
| Agente secreto | Mostra aos líderes dos times o mapa do quadro e as palavras já abertas |
| Língua presa | Mostra a palavra e as proibidas; um rival fica com o host e a buzina |
| Sintonia | Mostra onde está o alvo |
| Dica única | O líder adivinha sem ver a palavra; os outros celulares servem para escrever as dicas e os bloqueios |
| Na testa | Vai na testa e mede a inclinação; o host fica com o time |

A ligação usa servidores públicos de mensagens pela internet. Sem internet, dá para ligar cada celular pelo mesmo Wi-Fi, com dois QR Codes (*Ligar um celular sem internet*).

Os minigames saem na roleta no fim de cada rodada e também podem ser jogados separados, pelo menu. Rabisco e Sem um pio reúnem o desenho e a mímica do Imagem & Ação+, o jogo anterior deste repositório, e usam o mesmo baralho de cerca de 1.580 palavras (adulto, infantil ou misto).

## Estrutura

```
bafafa/          O jogo. É aqui que se edita.
  minigames/     Uma pasta por minigame: jogo.js (regras e telas), palavras.js (a lista) e estilo.css
    desenho/     Rabisco
    mimica/      Sem um pio
    tabu/        Língua presa
    testa/       Na testa
    sintonia/    Sintonia
    dica/        Dica única
    agente/      Agente secreto
    comum/       Motor, ajustes, carta secreta e o baralho por categorias (Rabisco e Sem um pio)
  js/nucleo/     Configuração, interface, som, partidas salvas e menu
  js/tabuleiro/  Mapa, ilha 3D, casas, itens, roleta e partida
  js/aovivo/     Host e celulares: QR, leitor, conexão e telas
  js/lib/        Three.js
  css/           Visual geral e do modo com vários celulares
c/               Página do cartão por QR (estática; fora dos menus por enquanto)
android/java/    Casco Android (WebView com câmera), em código-fonte
android/res/     Tema e ícone adaptativo; android/icons tem os PNG dos ícones
android/base/    Casco antigo (sem câmera nem rede), só para consulta
.github/workflows/apk.yml  Gera o APK no GitHub
tools/           Scripts de build, assinatura e ícones
version.json     Nome, código, pacote e rótulo do app
index.html       Jogo em arquivo único (gerado; usado pelo GitHub Pages e pelo APK)
```

### Mudar as palavras

Abra o `palavras.js` do minigame e escreva uma palavra por linha, em qualquer ordem. No Língua presa, cada linha é `Palavra|cinco,proibidas,separadas,por,vírgula`. As palavras por categoria do Rabisco e do Sem um pio ficam em `minigames/comum/baralho.js`. Depois, rode `python tools/build_html.py`.

## Rodar localmente

Abra `bafafa/index.html` no navegador. Não precisa de servidor nem de instalação.

## Gerar o jogo em arquivo único

```bash
python tools/build_html.py
```

## Gerar o APK

O APK é montado a partir do código-fonte do casco (`android/java`) com as ferramentas do Android SDK. O jeito mais simples é o GitHub Actions, que já traz o SDK:

1. Em **Settings > Secrets and variables > Actions**, cadastre `IA_KEYSTORE_B64` (o arquivo `keystore/imagemeacao.p12` em base64: `base64 -w0 keystore/imagemeacao.p12`) e `IA_KS_PASS` (a senha). Sem eles o APK sai com uma chave de teste e **não atualiza** o app já instalado.
2. Em **Actions > Gerar APK > Run workflow**, ou crie uma tag (`git tag v3.2.0 && git push origin v3.2.0`). O APK sai em *Artifacts*.
   O botão *Run workflow* só aparece se o arquivo `.github/workflows/apk.yml` estiver na branch padrão do repositório. A tag funciona de qualquer branch.

Na sua máquina, com o Android SDK (`ANDROID_HOME`) e um JDK:

```bash
python tools/build_html.py
IA_KS_PASS='sua-senha' python tools/build_apk_sdk.py
```

Para lançar uma versão nova, suba `name` e `code` em `version.json` e repita.

**O que mudou no APK (3.2.0):** o app agora abre o jogo por um endereço https interno (`https://appassets.androidplatform.net`), porque o WebView só libera câmera e WebRTC em origem segura. Por isso:
- O APK pede as permissões de **câmera** (só para ler o QR) e **internet** (o Android exige para qualquer conexão, até a da rede local). O casco bloqueia pedidos a qualquer endereço que não seja o do próprio jogo.
- Os dados salvos no app antigo (partidas e ajustes) **não passam** para o novo, porque mudou a origem do armazenamento.

**Sobre a chave:** o Android só aceita uma atualização se o APK novo for assinado com a mesma chave do instalado. Se você perder `keystore/imagemeacao.p12`, terá de pedir que as pessoas desinstalem o app antes de instalar uma versão nova. A pasta `keystore/` e os arquivos `*.p12` estão no `.gitignore`. Não os publique. Para criar a chave pela primeira vez: `IA_KS_PASS='uma-senha-forte' python tools/make_keystore.py`.

Para regenerar os ícones: `python tools/mkicons.py caminho/para/Boldonse-Regular.ttf` (precisa do Pillow e do arquivo TTF da fonte, que não vai no repositório).
