package com.tadi.mascota;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.WindowInsets;
import android.widget.FrameLayout;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.Locale;

public class MainActivity extends Activity {
    private static final int REQ_VOZ = 7;
    private static final int REQ_NOTIF = 8;
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsOk = false;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        Window w = getWindow();
        w.setStatusBarColor(Color.parseColor("#1b1464"));
        w.setNavigationBarColor(Color.parseColor("#16124d"));
        web = new WebView(this);
        web.setBackgroundColor(Color.parseColor("#1b1464"));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setTextZoom(100);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Puente(), "Android");
        // la app ocupa la pantalla entera: dejamos lugar para la barra de arriba, la de abajo y el teclado
        FrameLayout raiz = new FrameLayout(this);
        raiz.setBackgroundColor(Color.parseColor("#1b1464"));
        raiz.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        if (Build.VERSION.SDK_INT >= 30) {
            raiz.setOnApplyWindowInsetsListener((v, ins) -> {
                android.graphics.Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        setContentView(raiz);
        web.loadUrl("file:///android_asset/www/index.html");
        tts = new TextToSpeech(this, st -> {
            if (st == TextToSpeech.SUCCESS) {
                int r = tts.setLanguage(new Locale("es", "AR"));
                if (r < 0) r = tts.setLanguage(new Locale("es", "ES"));
                if (r < 0) tts.setLanguage(new Locale("es"));
                ttsOk = true;
            }
        });
        Recordatorios.crearCanal(this);
    }

    private void js(final String code) {
        web.post(() -> web.evaluateJavascript(code, null));
    }

    @Override
    protected void onPause() {
        js("window.__onPause && window.__onPause()");
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        js("window.__onResume && window.__onResume()");
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        web.destroy();
        super.onDestroy();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(window.__onBack && window.__onBack()) ? 'si' : 'no'", v -> {
            if (v == null || !v.contains("si")) finish();
        });
    }

    @SuppressWarnings("deprecation")
    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req != REQ_VOZ) return;
        String t = "";
        if (res == RESULT_OK && data != null) {
            ArrayList<String> l = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (l != null && !l.isEmpty()) t = l.get(0);
        }
        js("window.__onListen && window.__onListen(" + JSONObject.quote(t) + ")");
    }

    class Puente {
        @JavascriptInterface
        public void httpPost(final String id, final String url, final String headers, final String body) {
            new Thread(() -> {
                int status = 0;
                String resp;
                HttpURLConnection c = null;
                try {
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setRequestMethod("POST");
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(40000);
                    c.setDoOutput(true);
                    JSONObject h = new JSONObject(headers);
                    Iterator<String> it = h.keys();
                    while (it.hasNext()) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
                    byte[] data = body.getBytes("UTF-8");
                    c.setFixedLengthStreamingMode(data.length);
                    OutputStream os = c.getOutputStream();
                    os.write(data);
                    os.close();
                    status = c.getResponseCode();
                    InputStream in = status >= 400 ? c.getErrorStream() : c.getInputStream();
                    ByteArrayOutputStream bo = new ByteArrayOutputStream();
                    if (in != null) {
                        byte[] buf = new byte[8192];
                        int n;
                        while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                        in.close();
                    }
                    resp = bo.toString("UTF-8");
                } catch (Exception e) {
                    resp = String.valueOf(e.getMessage());
                } finally {
                    if (c != null) c.disconnect();
                }
                js("window.__httpCb(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(resp) + ")");
            }).start();
        }

        @JavascriptInterface
        public void iaFirebase(final String id, String modelo, String sistema, String historial) {
            IA.preguntar(modelo, sistema, historial, (st, txt) ->
                    js("window.__httpCb(" + JSONObject.quote(id) + "," + st + "," + JSONObject.quote(txt) + ")"));
        }

        @JavascriptInterface
        public void speak(String txt, double tono) {
            if (!ttsOk) return;
            tts.setPitch((float) tono);
            tts.setSpeechRate(1.05f);
            tts.speak(txt, TextToSpeech.QUEUE_FLUSH, null, "tadi");
        }

        @JavascriptInterface
        public void listen() {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                    i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR");
                    i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Hablale a Tadi...");
                    startActivityForResult(i, REQ_VOZ);
                } catch (Exception e) {
                    js("window.__onListen && window.__onListen('')");
                }
            });
        }

        @JavascriptInterface
        public void pedirPermisos() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF));
            }
        }

        @JavascriptInterface
        public void setReminders(String json, String nombre) {
            try {
                Recordatorios.guardarYProgramar(MainActivity.this, new JSONArray(json), nombre);
            } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void scheduleNeed(int segundos, String titulo, String texto) {
            Recordatorios.programarNecesidad(MainActivity.this, segundos, titulo, texto);
        }

        @JavascriptInterface
        public void cancelNeed() {
            Recordatorios.cancelarNecesidad(MainActivity.this);
        }
    }
}
