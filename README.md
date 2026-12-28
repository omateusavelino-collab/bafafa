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
| Cartinha | Cinco palavras de uma vez, em qualquer ordem |
| Carta surpresa | Sorteia a categoria e se é desenho ou mímica. As difíceis valem 2 |
| Língua presa | Dar dicas sem falar as palavras proibidas |
| Na testa | Descobrir quem você é fazendo perguntas |
| Vice-versa | O time descreve e só o líder adivinha |
| Agente secreto | Uma dica liga várias palavras secretas |

Eles saem na roleta no fim de cada rodada e também podem ser jogados separados, pelo menu. Rabisco, Sem um pio, Cartinha e Carta surpresa vieram do Imagem & Ação+, o jogo anterior deste repositório, e usam o mesmo baralho de cerca de 1.580 palavras (adulto, infantil ou misto).

## Estrutura

```
bafafa/          O jogo. É aqui que se edita.
  js/minigames/  Um arquivo por minigame; base.js é o motor e carta.js tem as peças de desenho e mímica
  js/baralho.js  Palavras por categoria
  js/palavras.js Palavras dos outros minigames
android/base/    Manifesto, classes.dex e resources.arsc do casco Android (WebView)
android/icons/   Ícones do app (gerados por tools/mkicons.py)
tools/           Scripts de build, assinatura e ícones
version.json     Nome, código, pacote e rótulo do app
index.html       Jogo em arquivo único (gerado; usado pelo GitHub Pages e pelo APK)
```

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
