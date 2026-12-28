#!/usr/bin/env python3
"""Monta e assina o APK com as ferramentas do Android SDK (aapt2, javac, d8, zipalign, apksigner).

Serve para o GitHub Actions (.github/workflows/apk.yml) e para a sua máquina, se ela tiver o SDK.
A partir da 3.2.0 o casco é código-fonte (android/java) e não mais o .dex pronto de android/base:
o modo ao vivo precisa de câmera e conexão de rede, que o casco antigo não tratava.

Antes:  python tools/build_html.py          (gera o index.html da raiz)
Uso:    IA_KS_PASS='senha' python tools/build_apk_sdk.py
Variáveis:
  ANDROID_HOME / ANDROID_SDK_ROOT   pasta do SDK (já definida nos runners do GitHub)
  IA_KEYSTORE   caminho do .p12 da chave do app (padrão: keystore/imagemeacao.p12)
  IA_KS_PASS    senha da chave (a senha do .p12 e da chave são a mesma)
  IA_KS_ALIAS   apelido da chave (padrão: imagemeacao)
Sem chave, gera uma de teste: o APK instala, mas NÃO atualiza o app já instalado com a chave verdadeira.
"""
import glob, json, os, re, shutil, subprocess, sys, tempfile, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ANDROID = os.path.join(ROOT, 'android')
ver = json.load(open(os.path.join(ROOT, 'version.json'), encoding='utf-8'))


def sai(msg):
    sys.exit('ERRO: ' + msg)


def roda(cmd, **kw):
    print('  $', ' '.join(cmd) if isinstance(cmd, list) else cmd)
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        sai('falhou (%d): %s\n%s%s' % (r.returncode, ' '.join(cmd), r.stdout, r.stderr))
    return r.stdout


def versao_chave(nome):
    return tuple(int(x) if x.isdigit() else 0 for x in re.split(r'[.\-rc]+', nome))


# ---------- ferramentas ----------
sdk = os.environ.get('ANDROID_HOME') or os.environ.get('ANDROID_SDK_ROOT')
if not sdk or not os.path.isdir(sdk):
    sai('defina ANDROID_HOME com a pasta do Android SDK.')
bts = sorted(glob.glob(os.path.join(sdk, 'build-tools', '*')), key=lambda p: versao_chave(os.path.basename(p)))
if not bts:
    sai('o SDK não tem build-tools. Instale com: sdkmanager "build-tools;34.0.0"')
BT = bts[-1]
plats = sorted(glob.glob(os.path.join(sdk, 'platforms', 'android-*', 'android.jar')),
               key=lambda p: versao_chave(os.path.basename(os.path.dirname(p)).split('-')[1]))
plats = [p for p in plats if versao_chave(os.path.basename(os.path.dirname(p)).split('-')[1])[0] >= 29]
if not plats:
    sai('o SDK não tem plataforma (android-29 ou mais nova). Instale com: sdkmanager "platforms;android-34"')
JAR = plats[-1]


def ferr(nome):
    for n in (nome, nome + '.bat', nome + '.exe'):
        p = os.path.join(BT, n)
        if os.path.exists(p):
            return p
    sai('%s não encontrado em %s' % (nome, BT))


AAPT2, D8, ZIPALIGN, APKSIGNER = ferr('aapt2'), ferr('d8'), ferr('zipalign'), ferr('apksigner')
print('SDK:', sdk, '| build-tools:', os.path.basename(BT), '| plataforma:', os.path.basename(os.path.dirname(JAR)))

if len(ver['name']) < 5 or not re.fullmatch(r'\d+\.\d+\.\d+', ver['name']):
    sai('o nome da versão precisa ser no formato 3.2.0.')
if not os.path.exists(os.path.join(ROOT, 'index.html')):
    sai('rode antes: python tools/build_html.py')
cor = ver['bar_color'].lstrip('#').upper()
if not re.fullmatch(r'[0-9A-F]{6}', cor):
    sai('bar_color precisa ter 6 dígitos hexadecimais (ex.: 17324A).')

tmp = tempfile.mkdtemp(prefix='bafafa-apk-')
try:
    # ---------- recursos gerados a partir de version.json ----------
    gen = os.path.join(tmp, 'gen', 'values')
    os.makedirs(gen)
    esc = lambda s: s.replace('&', '&amp;').replace('<', '&lt;').replace("'", "\\'")
    open(os.path.join(gen, 'strings.xml'), 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <string name="app_name">%s</string>\n</resources>\n' % esc(ver['label']))
    open(os.path.join(gen, 'colors.xml'), 'w', encoding='utf-8').write(
        '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="fundo">#%s</color>\n</resources>\n' % cor)

    manifesto = open(os.path.join(ANDROID, 'AndroidManifest.xml'), encoding='utf-8').read().replace('@PACOTE@', ver['package'])
    open(os.path.join(tmp, 'AndroidManifest.xml'), 'w', encoding='utf-8').write(manifesto)

    # ---------- recursos ----------
    print('1/6 recursos')
    zips = []
    for i, pasta in enumerate([os.path.join(ANDROID, 'icons'), os.path.join(ANDROID, 'res'), os.path.join(tmp, 'gen')]):
        z = os.path.join(tmp, 'res%d.zip' % i)
        roda([AAPT2, 'compile', '--dir', pasta, '-o', z])
        zips.append(z)
    base = os.path.join(tmp, 'base.apk')
    roda([AAPT2, 'link', '-o', base, '-I', JAR, '--manifest', os.path.join(tmp, 'AndroidManifest.xml'),
          '--min-sdk-version', '21', '--target-sdk-version', '29',
          '--version-code', str(ver['code']), '--version-name', ver['name'], '--auto-add-overlay'] + zips)

    # ---------- código ----------
    print('2/6 Java')
    fonte = os.path.join(tmp, 'src')
    shutil.copytree(os.path.join(ANDROID, 'java'), fonte)
    achou = 0
    for arq in glob.glob(os.path.join(fonte, '**', '*.java'), recursive=True):
        t = open(arq, encoding='utf-8').read()
        # o pacote das classes acompanha version.json, e a cor das barras também
        t2 = re.sub(r'\bcom\.imagemeacao\.jogo\b', ver['package'], t).replace('0xFF0F1226', '0xFF' + cor)
        achou += t2 != t
        open(arq, 'w', encoding='utf-8').write(t2)
    if ver['package'] != 'com.imagemeacao.jogo':
        # a pasta precisa acompanhar o pacote
        novo = os.path.join(fonte, *ver['package'].split('.'))
        os.makedirs(os.path.dirname(novo), exist_ok=True)
        shutil.move(os.path.join(fonte, 'com', 'imagemeacao', 'jogo'), novo)
    classes = os.path.join(tmp, 'classes')
    os.makedirs(classes)
    javas = glob.glob(os.path.join(fonte, '**', '*.java'), recursive=True)
    roda(['javac', '-encoding', 'UTF-8', '-source', '8', '-target', '8', '-Xlint:-options', '-classpath', JAR, '-d', classes] + javas)

    print('3/6 dex')
    dexdir = os.path.join(tmp, 'dex')
    os.makedirs(dexdir)
    cls = glob.glob(os.path.join(classes, '**', '*.class'), recursive=True)
    roda([D8, '--release', '--min-api', '21', '--lib', JAR, '--output', dexdir] + cls)

    # ---------- junta tudo ----------
    print('4/6 APK')
    ordem = os.path.join(tmp, 'sem-alinhar.apk')
    with zipfile.ZipFile(base) as zin, zipfile.ZipFile(ordem, 'w', zipfile.ZIP_DEFLATED) as zout:
        for it in zin.infolist():
            dados = zin.read(it.filename)
            # resources.arsc e imagens ficam sem compressão (o Android 11 em diante exige para o arsc)
            tipo = zipfile.ZIP_STORED if it.filename == 'resources.arsc' or it.filename.endswith('.png') else zipfile.ZIP_DEFLATED
            zout.writestr(zipfile.ZipInfo(it.filename, date_time=(2020, 1, 1, 0, 0, 0)), dados, compress_type=tipo)
        zout.write(os.path.join(dexdir, 'classes.dex'), 'classes.dex')
        zout.write(os.path.join(ROOT, 'index.html'), 'assets/index.html')
    alinhado = os.path.join(tmp, 'alinhado.apk')
    roda([ZIPALIGN, '-f', '-p', '4', ordem, alinhado])

    # ---------- assinatura ----------
    print('5/6 assinatura')
    ks = os.environ.get('IA_KEYSTORE', os.path.join(ROOT, 'keystore', 'imagemeacao.p12'))
    senha = os.environ.get('IA_KS_PASS')
    alias = os.environ.get('IA_KS_ALIAS', 'imagemeacao')
    if not (senha and os.path.exists(ks)):
        print('  AVISO: sem chave (IA_KEYSTORE/IA_KS_PASS). Usando uma chave de teste: este APK não atualiza o app instalado.')
        ks, senha, alias = os.path.join(tmp, 'teste.jks'), 'bafafa-teste', 'teste'
        roda(['keytool', '-genkeypair', '-keystore', ks, '-storepass', senha, '-keypass', senha, '-alias', alias,
              '-keyalg', 'RSA', '-keysize', '2048', '-validity', '10000', '-dname', 'CN=Bafafa teste'])
    dist = os.path.join(ROOT, 'dist')
    os.makedirs(dist, exist_ok=True)
    saida = os.path.join(dist, 'Bafafa-v%s.apk' % ver['name'])
    tipo_ks = 'pkcs12' if ks.lower().endswith(('.p12', '.pfx')) else 'jks'
    roda([APKSIGNER, 'sign', '--ks', ks, '--ks-type', tipo_ks, '--ks-key-alias', alias,
          '--ks-pass', 'pass:' + senha, '--key-pass', 'pass:' + senha, '--min-sdk-version', '21', '--out', saida, alinhado])

    print('6/6 conferência')
    print(roda([APKSIGNER, 'verify', '--print-certs', saida]).strip())
    print(roda([AAPT2, 'dump', 'badging', saida]).split('\n')[0])
    print('APK gerado:', saida, os.path.getsize(saida), 'bytes')
finally:
    shutil.rmtree(tmp, ignore_errors=True)
