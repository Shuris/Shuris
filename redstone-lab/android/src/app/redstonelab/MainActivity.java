package app.redstonelab;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;

/** Casca nativa: um WebView com o app inteiro em assets/index.html. Sem lambdas (o dx não aceita com minSdk 24). */
public class MainActivity extends Activity {
    static final String HOME = "file:///android_asset/index.html";
    static final int SKY = 0xff7cb8ea;
    private static long lastCrash;

    private WebView web;
    private long backAsked;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        paintBars(SKY, SKY, true);
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // WebView do sistema ausente, desativado ou em atualização
            TextView t = new TextView(this);
            t.setText("Ative ou atualize o \"Android System WebView\" na Play Store e abra o app de novo.");
            t.setTextSize(18);
            t.setTextColor(0xff2a2326);
            t.setGravity(Gravity.CENTER);
            t.setPadding(64, 64, 64, 64);
            setContentView(t);
            return;
        }
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setBuiltInZoomControls(false);
        s.setTextZoom(100);
        s.setAllowFileAccess(false); // file:///android_asset continua liberado
        s.setAllowContentAccess(false);
        web.setBackgroundColor(SKY);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Client());
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl(HOME);
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); web.resumeTimers(); }
    }

    @Override
    protected void onPause() {
        if (web != null) { web.onPause(); web.pauseTimers(); }
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        dropWeb();
        super.onDestroy();
    }

    private void dropWeb() {
        if (web == null) return;
        WebView w = web;
        web = null;
        setContentView(new View(this));
        w.resumeTimers(); // os timers são globais ao processo
        w.destroy();
    }

    @Override
    public void onBackPressed() {
        long now = SystemClock.uptimeMillis();
        // Sem resposta do JS à tentativa anterior: a página travou, então sai
        if (web == null || (backAsked != 0 && now - backAsked > 1000)) { leave(); return; }
        if (backAsked != 0) return;
        backAsked = now;
        web.evaluateJavascript("(function(){try{return !!(window.onBack&&window.onBack())}catch(e){return false}})()",
            new ValueCallback<String>() {
                @Override
                public void onReceiveValue(String handled) {
                    backAsked = 0;
                    if (!"true".equals(handled)) leave();
                }
            });
    }

    private void leave() {
        backAsked = 0;
        if (!isFinishing()) super.onBackPressed();
    }

    @SuppressWarnings("deprecation")
    private void paintBars(int top, int bottom, boolean darkTop) {
        Window w = getWindow();
        boolean darkBottom = isLight(bottom);
        if (Build.VERSION.SDK_INT < 26 && darkBottom) { bottom = Color.BLACK; darkBottom = false; } // sem ícones escuros embaixo
        w.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        w.setStatusBarColor(top);
        w.setNavigationBarColor(bottom);
        if (Build.VERSION.SDK_INT >= 29) w.setNavigationBarContrastEnforced(false);
        int ui = w.getDecorView().getSystemUiVisibility();
        ui = darkTop ? ui | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR : ui & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
        if (Build.VERSION.SDK_INT >= 26)
            ui = darkBottom ? ui | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR : ui & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
        w.getDecorView().setSystemUiVisibility(ui);
    }

    static boolean isLight(int c) {
        return Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114 > 150000;
    }

    static int hapticFor(String type) {
        boolean r = Build.VERSION.SDK_INT >= 30;
        if ("ok".equals(type)) return r ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.VIRTUAL_KEY;
        if ("error".equals(type)) return r ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS;
        if ("hold".equals(type)) return HapticFeedbackConstants.LONG_PRESS;
        if ("tick".equals(type)) return HapticFeedbackConstants.CLOCK_TICK;
        return HapticFeedbackConstants.KEYBOARD_TAP;
    }

    /** window.Android no JS. Chamado fora da UI thread. */
    final class Bridge {
        /** Cores "#rrggbb". O último valor vale para o topo; embaixo os ícones seguem o brilho da cor. */
        @JavascriptInterface
        public void bars(String top, String bottom, final boolean darkIcons) {
            final int a, b;
            try { a = Color.parseColor(top); b = Color.parseColor(bottom); } catch (RuntimeException e) { return; }
            runOnUiThread(new Runnable() {
                @Override public void run() { paintBars(a, b, darkIcons); }
            });
        }

        /** "tap" (padrão), "tick", "ok", "error", "hold". Respeita a vibração configurada no aparelho. */
        @JavascriptInterface
        public void haptic(String type) {
            final int kind = hapticFor(type);
            runOnUiThread(new Runnable() {
                @Override public void run() { getWindow().getDecorView().performHapticFeedback(kind); }
            });
        }

        @JavascriptInterface
        public void keepAwake(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (on) getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    else getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                }
            });
        }

        @JavascriptInterface
        public void share(final String text) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Intent i = new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT, text);
                    try { startActivity(Intent.createChooser(i, null)); } catch (RuntimeException e) { /* sem app para receber */ }
                }
            });
        }
    }

    final class Client extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            return !r.getUrl().toString().startsWith(HOME); // o app nunca sai da própria página
        }

        @Override
        public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
            if (v != web) return true;
            web = null;
            setContentView(new View(MainActivity.this));
            v.destroy();
            long now = SystemClock.elapsedRealtime();
            boolean loop = lastCrash != 0 && now - lastCrash < 10000;
            lastCrash = now;
            if (loop) finish(); else recreate();
            return true;
        }
    }
}
