package app.redstonelab;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.graphics.Color;
import android.net.Uri;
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
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import org.json.JSONObject;

/** Casca nativa: um WebView com o app inteiro em assets/index.html. Sem lambdas (o dx não aceita com minSdk 24). */
public class MainActivity extends Activity {
    static final String HOME = "file:///android_asset/index.html";
    static final int SKY = 0xff7cb8ea;
    static final int SAVE = 1, OPEN = 2; // escolha de arquivo
    private static long lastCrash;

    private WebView web;
    private long backAsked;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC); // o botão de volume mexe no som do app
        paintBars(SKY, SKY, true);
        try {
            web = new WebView(this);
        } catch (RuntimeException e) { // WebView do sistema ausente, desativado ou em atualização
            TextView t = new TextView(this);
            t.setText("Ative ou atualize o Chrome e o \"Android System WebView\" na Play Store e abra o app de novo.");
            t.setTextSize(18);
            t.setTextColor(0xff2a2326);
            t.setGravity(Gravity.CENTER);
            t.setPadding(64, 64, 64, 64);
            Button b = new Button(this);
            b.setText("Abrir a Play Store");
            b.setOnClickListener(new View.OnClickListener() {
                @Override public void onClick(View v) { openStore(); }
            });
            LinearLayout box = new LinearLayout(this);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setGravity(Gravity.CENTER);
            box.addView(t);
            box.addView(b, new LinearLayout.LayoutParams(-2, -2));
            setContentView(box);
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
        web.setHapticFeedbackEnabled(false); // o toque longo do WebView vibraria sozinho; quem vibra é o Bridge
        if (Build.VERSION.SDK_INT >= 29) web.setForceDarkAllowed(false);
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
        if (web != null) {
            web.evaluateJavascript("window.onHide&&window.onHide()", null); // grava o que estava esperando antes de os timers pararem
            web.onPause();
            web.pauseTimers();
        }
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

    private SharedPreferences prefs() { return getSharedPreferences("copia", MODE_PRIVATE); }

    /** Abre a página da loja do app que desenha o WebView neste aparelho (no Android 7 a 9 costuma ser o Chrome). */
    private void openStore() {
        String pkg = Build.VERSION.SDK_INT < 29 ? "com.android.chrome" : "com.google.android.webview";
        try {
            PackageInfo p = Build.VERSION.SDK_INT >= 26 ? WebView.getCurrentWebViewPackage() : null;
            if (p != null) pkg = p.packageName;
        } catch (RuntimeException e) { /* sem WebView ativo: fica o nome padrão */ }
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + pkg))); } catch (RuntimeException e) { /* aparelho sem loja */ }
    }

    private void pick(Intent i, int code) {
        try { startActivityForResult(i.addCategory(Intent.CATEGORY_OPENABLE), code); }
        catch (RuntimeException e) { answer(""); } // sem seletor de arquivos
    }

    @Override
    protected void onActivityResult(final int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        final Uri file = data == null ? null : data.getData();
        if (result != RESULT_OK || file == null) return;
        new Thread(new Runnable() { // o arquivo pode estar no Drive: fora da UI thread
            @Override public void run() {
                String text;
                try { text = code == SAVE ? write(file) : read(file); } catch (IOException | RuntimeException e) { text = ""; }
                final String t = text;
                runOnUiThread(new Runnable() { @Override public void run() { answer(t); } });
            }
        }).start();
    }

    private String write(Uri file) throws IOException {
        OutputStream o = getContentResolver().openOutputStream(file, "wt");
        if (o == null) throw new IOException();
        try { o.write(prefs().getString("texto", "").getBytes("UTF-8")); } finally { o.close(); }
        return null;
    }

    private String read(Uri file) throws IOException {
        InputStream in = getContentResolver().openInputStream(file);
        if (in == null) throw new IOException();
        try { return readAll(in); } finally { in.close(); }
    }

    static String readAll(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] t = new byte[8192];
        for (int n; (n = in.read(t)) > 0 && b.size() < 8 << 20; ) b.write(t, 0, n);
        return b.toString("UTF-8");
    }

    /** window.onFile no JS: null = cópia salva; "" = não deu; outro texto = conteúdo do arquivo escolhido. */
    private void answer(String text) {
        if (web != null) web.evaluateJavascript("window.onFile&&window.onFile(" + (text == null ? "null" : JSONObject.quote(text)) + ")", null);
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
        /** Progresso em arquivo: já está no disco quando o JS continua. O localStorage do WebView demora 5 s ou mais. */
        @JavascriptInterface
        public boolean store(String name, String text) { return Safe.write(getFilesDir(), name, text); }

        @JavascriptInterface
        public String load(String name) { return Safe.read(getFilesDir(), name); }

        /** Cópia do progresso num arquivo escolhido pela pessoa. A resposta chega em window.onFile. */
        @JavascriptInterface
        public void exportFile(String text) {
            prefs().edit().putString("texto", text).commit(); // sobrevive se o app for morto enquanto a pessoa escolhe a pasta
            runOnUiThread(new Runnable() {
                @Override public void run() { pick(new Intent(Intent.ACTION_CREATE_DOCUMENT).setType("text/plain").putExtra(Intent.EXTRA_TITLE, "redstone-lab.txt"), SAVE); }
            });
        }

        @JavascriptInterface
        public void importFile() {
            runOnUiThread(new Runnable() {
                @Override public void run() { pick(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("*/*"), OPEN); }
            });
        }

        @JavascriptInterface
        public void openPlayStore() {
            runOnUiThread(new Runnable() { @Override public void run() { openStore(); } });
        }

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
    }

    static final class Safe {
        private static File at(File dir, String name) { return new File(dir, "safe_" + name.replaceAll("[^A-Za-z0-9]", "_")); }

        static synchronized boolean write(File dir, String name, String text) {
            File to = at(dir, name), tmp = new File(dir, to.getName() + ".tmp");
            try (FileOutputStream o = new FileOutputStream(tmp)) {
                o.write(text.getBytes("UTF-8"));
                o.getFD().sync();
            } catch (IOException e) { return false; }
            return tmp.renameTo(to); // troca de uma vez: nunca fica pela metade
        }

        static synchronized String read(File dir, String name) {
            try (FileInputStream i = new FileInputStream(at(dir, name))) { return readAll(i); } catch (IOException e) { return null; }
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
