# Bafafá

Jogo de festa em português para jogar em times, com um aparelho só. Cada time rola o dado, anda por uma ilha 3D, junta moedas, compra troféus e disputa minigames de desenho, mímica e palavras.

Funciona 100% offline, sem conta, sem anúncios e sem coleta de dados. Tudo fica salvo só no aparelho.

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

**Modo cruzado (QR):** no Sem um pio e no Agente secreto, o ajuste *Líder no próprio celular* troca a carta secreta por um QR. O líder lê com a câmera do próprio celular, abre a página `c/` e vê o segredo lá; o celular do jogo fica só com o relógio, o placar e o time. O segredo vai depois do `#` do link e nunca é enviado a servidor. O jogo continua offline e não usa câmera.

Eles saem na roleta no fim de cada rodada e também podem ser jogados separados, pelo menu. Rabisco e Sem um pio reúnem o desenho e a mímica do Imagem & Ação+, o jogo anterior deste repositório, e usam o mesmo baralho de cerca de 1.580 palavras (adulto, infantil ou misto).

## Estrutura

```
bafafa/          O jogo. É aqui que se edita.
  js/minigames/  Um arquivo por minigame; base.js é o motor e carta.js tem as peças de desenho e mímica
  js/baralho.js  Palavras por categoria
  js/palavras.js Palavras dos outros minigames
c/               Página do cartão do modo cruzado (estática, vai direto para o GitHub Pages)
android/base/    Manifesto, classes.dex e resources.arsc do casco Android (WebView)
android/icons/   Ícones do app (gerados por tools/mkicons.py)
tools/           Scripts de build, assinatura e ícones
version.json     Nome, código, pacote e rótulo do app
index.html       Jogo em arquivo único (gerado; usado pelo GitHub Pages e pelo APK)
```

## Modo cruzado: publicar a página do cartão

1. Ative o GitHub Pages da raiz do repositório. A pasta `c/` passa a ficar em `https://SEU-USUARIO.github.io/NOME-DO-REPO/c/`.
2. No jogo pela web, o endereço é descoberto sozinho. No APK, informe-o em **Opções > Endereço do cartão**.
3. Nos minigames, ligue *Líder no próprio celular*. O convidado só precisa de internet na primeira vez que abre a página; depois ela abre offline.

## Rodar localmente

Abra `bafafa/index.html` no navegador. Não precisa de servidor nem de instalação.

## Gerar o jogo em arquivo único

```bash
python tools/build_html.py
```

## Gerar o APK

Requisitos: Python 3 com o pacote `cryptography`, e um JDK (para o `jarsigner`). Não precisa do Android SDK.

```bash
pip install cryptography pillow

# 1. gere o index.html
python tools/build_html.py

# 2. crie a chave uma única vez (e guarde o arquivo e a senha em lugar privado)
IA_KS_PASS='uma-senha-forte' python tools/make_keystore.py

# 3. gere o APK assinado em dist/
IA_KS_PASS='uma-senha-forte' python tools/build_apk.py
```

Para lançar uma versão nova, edite `version.json` (o nome precisa ter 5 caracteres, como `2.1.0`, e o `code` deve subir a cada versão) e repita os passos 1 e 3.

**Sobre a chave:** o Android só aceita uma atualização se o APK novo for assinado com a mesma chave do instalado. Se você perder `keystore/imagemeacao.p12`, terá de pedir que as pessoas desinstalem o app antes de instalar uma versão nova. A pasta `keystore/` e os arquivos `*.p12` estão no `.gitignore`. Não os publique.

Para regenerar os ícones: `python tools/mkicons.py caminho/para/Boldonse-Regular.ttf` (precisa do Pillow e do arquivo TTF da fonte, que não vai no repositório).

## Como o APK funciona

É uma casca Android mínima que abre `assets/index.html` dentro de uma WebView, vibra pelo aparelho e trata o botão voltar. O `build_apk.py` troca o jogo, os ícones, o nome, o pacote e a versão, e assina o resultado nos esquemas v1 e v2.

## Licença

Código: [MIT](LICENSE).
