package com.imagemeacao.jogo;

import android.Manifest;
import android.app.Activity;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.PermissionRequest;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;

/**
 * Casca do Bafafá: um WebView que abre o index.html guardado no APK.
 *
 * O jogo é servido por um endereço https de mentira (HOST). Só assim o WebView o trata como origem segura,
 * e é isso que libera a câmera (getUserMedia) e o WebRTC do modo ao vivo. Nada é baixado: toda requisição é
 * interceptada aqui, o index.html sai dos assets e qualquer outro endereço é bloqueado.
 */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    static final String URL = "https://" + HOST + "/index.html";
    static final int PEDIDO_CAMERA = 7;
    // cor das barras de status e navegação; tools/build_apk_sdk.py troca pelo bar_color de version.json
    static final int COR = 0xFF0F1226;

    private WebView wv;
    private PermissionRequest pendente;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        // FLAG_SECURE: sem captura de tela (os segredos do jogo); KEEP_SCREEN_ON: a tela não apaga no meio da vez
        w.addFlags(WindowManager.LayoutParams.FLAG_SECURE | WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        w.setStatusBarColor(COR);
        w.setNavigationBarColor(COR);

        wv = new WebView(this);
        wv.setBackgroundColor(COR);
        setContentView(wv);

        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        wv.addJavascriptInterface(new Bridge(this), "Android");

        wv.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
                Uri u = req.getUrl();
                if (!HOST.equals(u.getHost())) return resposta(403, "Bloqueado");
                String p = u.getPath();
                if (p == null || p.equals("/") || p.equals("/index.html")) {
                    try {
                        InputStream in = getAssets().open("index.html");
                        return new WebResourceResponse("text/html", "utf-8", in);
                    } catch (IOException e) {
                        return resposta(500, "Sem index.html");
                    }
                }
                return resposta(404, "Nao encontrado");
            }

            // links nunca abrem o navegador: o jogo fica dentro do app
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
                return !HOST.equals(req.getUrl().getHost());
            }
        });

        wv.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onPermissionRequest(final PermissionRequest r) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        pedeCamera(r);
                    }
                });
            }

            @Override
            public void onPermissionRequestCanceled(PermissionRequest r) {
                if (pendente == r) pendente = null;
            }
        });

        wv.loadUrl(URL);
    }

    private static WebResourceResponse resposta(int codigo, String motivo) {
        return new WebResourceResponse("text/plain", "utf-8", codigo, motivo, new HashMap<String, String>(),
                new ByteArrayInputStream(new byte[0]));
    }

    /** Só a câmera, só para o endereço do próprio jogo. Microfone e o resto são negados. */
    private void pedeCamera(PermissionRequest r) {
        boolean quer = false;
        for (String x : r.getResources()) {
            if (PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(x)) quer = true;
        }
        if (!quer || !HOST.equals(r.getOrigin().getHost())) {
            r.deny();
            return;
        }
        if (Build.VERSION.SDK_INT < 23 || checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
            return;
        }
        if (pendente != null) pendente.deny();
        pendente = r;
        requestPermissions(new String[] { Manifest.permission.CAMERA }, PEDIDO_CAMERA);
    }

    @Override
    public void onRequestPermissionsResult(int codigo, String[] permissoes, int[] resultados) {
        super.onRequestPermissionsResult(codigo, permissoes, resultados);
        if (codigo != PEDIDO_CAMERA) return;
        PermissionRequest r = pendente;
        pendente = null;
        if (r == null) return;
        if (resultados.length > 0 && resultados[0] == PackageManager.PERMISSION_GRANTED) {
            r.grant(new String[] { PermissionRequest.RESOURCE_VIDEO_CAPTURE });
        } else {
            r.deny();
        }
    }

    // o botão voltar é do jogo: fecha a página aberta, pausa ou sai (window.__back em principal.js)
    @Override
    public void onBackPressed() {
        wv.evaluateJavascript("window.__back&&window.__back()", null);
    }
}
