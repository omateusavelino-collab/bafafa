package com.imagemeacao.jogo;

import android.app.Activity;
import android.content.Context;
import android.os.Vibrator;
import android.webkit.JavascriptInterface;

/** Ponte do jogo (window.Android): sair do app e vibrar. */
public class Bridge {
    private final Activity act;

    Bridge(Activity act) {
        this.act = act;
    }

    @JavascriptInterface
    public void exit() {
        act.finish();
    }

    @JavascriptInterface
    @SuppressWarnings("deprecation")
    public void vibrate(long ms) {
        Vibrator v = (Vibrator) act.getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null) v.vibrate(ms);
    }
}
