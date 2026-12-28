# Bafafá

Jogo de festa em português para jogar em times, com um aparelho só. Cada time rola o dado, anda por uma ilha 3D, junta moedas, compra troféus e disputa minigames de desenho, mímica e palavras.

Funciona offline, sem conta, sem anúncios e sem coleta de dados. Tudo fica salvo só no aparelho. O modo *Celular do líder* é opcional e usa só a câmera (para ler QR) e a rede Wi-Fi local entre os dois celulares.

**Jogar no navegador:** `https://SEU-USUARIO.github.io/NOME-DO-REPO/` (depois de ativar o GitHub Pages)
**Baixar o APK (Android):** aba [Releases](../../releases)

## Minigames

| Minigame | Como é |
|---|---|
| Rabisco | O líder desenha na tela ou no papel e o time adivinha |
| Sem um pio | Mímica |
| Língua presa | Dar dicas sem falar as palavras proibidas |
| Na testa | Descobrir quem você é fazendo perguntas |
| Vice-versa | O líder só pode dizer 3 coisas que a palavra não é |
| Agente secreto | Uma dica liga várias palavras secretas |

**Cartinha (Sem um pio):** o ajuste *Cartinha* faz o líder ver 3 ou 5 palavras antes de começar, de categorias variadas. O time acerta na ordem que quiser, o líder marca cada acerto e a vez termina na hora se todas saírem.

**Celular do líder:** o ajuste *Celular do líder* manda o segredo (palavra, mapa, cartinha) para o celular do líder, para o celular do jogo ficar à vista de todos, com o relógio e o placar.
- **QR:** o jogo desenha um QR, o líder lê com a câmera do próprio celular e abre a página `c/`. Não precisa instalar nada no celular dele. Funciona no Sem um pio, no Rabisco e no Agente secreto.
- **Ao vivo:** os dois celulares ficam ligados direto pela rede Wi-Fi (WebRTC, sem servidor), e o segredo chega sozinho, sem QR a cada palavra. Funciona em todos os minigames:

| Minigame | O que o celular do líder faz |
|---|---|
| Sem um pio, Rabisco | Mostra a palavra (segurar para ver). Na cartinha, o líder toca em cada palavra que o time acerta |
| Agente secreto | Mostra o mapa do quadro e as palavras que o time já abriu |
| Língua presa | Mostra a palavra e as proibidas; o rival fica com o celular do jogo e a buzina |
| Vice-versa | Mostra a palavra e conta as negações, em sincronia com o celular do jogo |
| Na testa | Vai na testa e mede a inclinação; o celular do jogo fica com o time |

Para ligar os celulares: no menu, **Ao vivo**. Um toca em *Criar sala* (será o do jogo) e o outro em *Entrar numa sala* (será o do líder). Eles trocam dois QR Codes pela câmera e ficam conectados. Os dois precisam estar na mesma rede Wi-Fi (ou um no ponto de acesso do outro), e a rede não pode bloquear a comunicação entre aparelhos.

Eles saem na roleta no fim de cada rodada e também podem ser jogados separados, pelo menu. Rabisco e Sem um pio reúnem o desenho e a mímica do Imagem & Ação+, o jogo anterior deste repositório, e usam o mesmo baralho de cerca de 1.580 palavras (adulto, infantil ou misto).

## Estrutura

```
bafafa/          O jogo. É aqui que se edita.
  js/minigames/  Um arquivo por minigame; base.js é o motor e carta.js tem as peças de desenho e mímica
  js/baralho.js  Palavras por categoria
  js/palavras.js Palavras dos outros minigames
c/               Página do cartão do modo QR (estática, vai direto para o GitHub Pages)
android/java/    Casco Android (WebView com câmera), em código-fonte
android/res/     Tema e ícone adaptativo; android/icons tem os PNG dos ícones
android/base/    Casco antigo (sem câmera nem rede), só para consulta
.github/workflows/apk.yml  Gera o APK no GitHub
tools/           Scripts de build, assinatura e ícones
version.json     Nome, código, pacote e rótulo do app
index.html       Jogo em arquivo único (gerado; usado pelo GitHub Pages e pelo APK)
```

## Modo QR: publicar a página do cartão

1. Ative o GitHub Pages da raiz do repositório. A pasta `c/` passa a ficar em `https://SEU-USUARIO.github.io/NOME-DO-REPO/c/`.
2. No jogo pela web, o endereço é descoberto sozinho. No APK, informe-o em **Opções > Endereço do cartão**.
3. Nos minigames, escolha *Celular do líder: QR*. O convidado só precisa de internet na primeira vez que abre a página; depois ela abre offline.

O modo **Ao vivo** não usa a página `c/` nem internet.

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
