package com.tadi.mascota;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import androidx.activity.ComponentActivity;

import org.json.JSONArray;
import org.json.JSONObject;

import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.Locale;

public class MainActivity extends ComponentActivity {
    private static final int REQ_VOZ = 7;
    private static final int REQ_NOTIF = 8;
    private static final int REQ_CAMARA = 9;
    private static final int REQ_CONTACTOS = 10;
    private static WeakReference<MainActivity> activa = new WeakReference<>(null);
    private WebView web;
    private TextToSpeech tts;
    private boolean ttsOk = false;
    private Camara camara;
    static boolean enPrimerPlano = false;

    /** Manda un evento a la pantalla de Tadi (si la app esta abierta). */
    static void enviar(String fn, String json) {
        MainActivity a = activa.get();
        if (a != null) a.js("window." + fn + " && window." + fn + "(" + json + ")");
    }

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        activa = new WeakReference<>(this);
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
        camara = new Camara(this);
        Recordatorios.crearCanal(this);
    }

    void js(final String code) {
        web.post(() -> web.evaluateJavascript(code, null));
    }

    @Override
    protected void onPause() {
        enPrimerPlano = false;
        js("window.__onPause && window.__onPause()");
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        enPrimerPlano = true;
        activa = new WeakReference<>(this);
        web.onResume();
        js("window.__onResume && window.__onResume()");
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        if (activa.get() == this) activa = new WeakReference<>(null);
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

    @SuppressWarnings("deprecation")
    @Override
    public void onRequestPermissionsResult(int req, String[] perms, int[] res) {
        super.onRequestPermissionsResult(req, perms, res);
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (req == REQ_CAMARA) js("window.__onPermiso && window.__onPermiso('camara'," + ok + ")");
        if (req == REQ_CONTACTOS) js("window.__onPermiso && window.__onPermiso('contactos'," + ok + ")");
    }

    private boolean tienePermiso(String p) {
        return checkSelfPermission(p) == PackageManager.PERMISSION_GRANTED;
    }

    class Puente {
        // ---------- voz ----------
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
                    i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Decile algo a Tadi...");
                    startActivityForResult(i, REQ_VOZ);
                } catch (Exception e) {
                    js("window.__onListen && window.__onListen('')");
                }
            });
        }

        // ---------- permisos ----------
        @JavascriptInterface
        public void pedirPermisos() {
            if (Build.VERSION.SDK_INT >= 33 && !tienePermiso(Manifest.permission.POST_NOTIFICATIONS)) {
                runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF));
            }
        }

        @JavascriptInterface
        public boolean notifHabilitado() { return Notificaciones.habilitado(MainActivity.this); }

        @JavascriptInterface
        public void abrirPermisoNotif() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS)); }
                catch (Exception e) { abrirInfoApp(); }
            });
        }

        @JavascriptInterface
        public void abrirInfoApp() {
            runOnUiThread(() -> {
                Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName()));
                startActivity(i);
            });
        }

        // ---------- musica ----------
        @JavascriptInterface
        public boolean musica(String cmd) {
            final boolean[] r = {false};
            runOnUiThread(() -> r[0] = Notificaciones.controlMusica(cmd));
            return Notificaciones.yo != null;
        }

        @JavascriptInterface
        public String novedades() {
            SharedPreferences p = Estado.prefs(MainActivity.this);
            JSONObject o = new JSONObject();
            try {
                o.put("pend", new JSONArray(p.getString("pend", "[]")));
                o.put("ultNotif", new JSONObject(p.getString("ultNotif", "{}")));
                o.put("musica", Notificaciones.yo != null ? Notificaciones.musicaJson(MainActivity.this) : new JSONObject(p.getString("musica", "{}")));
                o.put("notif", Notificaciones.habilitado(MainActivity.this));
            } catch (Exception ignored) { }
            p.edit().putString("pend", "[]").apply();
            return o.toString();
        }

        @JavascriptInterface
        public String ordenPendiente() {
            SharedPreferences p = Estado.prefs(MainActivity.this);
            String o = p.getString("orden", "");
            p.edit().remove("orden").apply();
            return o;
        }

        // ---------- camara ----------
        @JavascriptInterface
        public boolean camaraPermiso() { return tienePermiso(Manifest.permission.CAMERA); }

        @JavascriptInterface
        public void pedirCamara() {
            if (tienePermiso(Manifest.permission.CAMERA)) { js("window.__onPermiso && window.__onPermiso('camara',true)"); return; }
            runOnUiThread(() -> requestPermissions(new String[]{Manifest.permission.CAMERA}, REQ_CAMARA));
        }

        @JavascriptInterface
        public void mirar(boolean si) {
            if (!tienePermiso(Manifest.permission.CAMERA)) return;
            runOnUiThread(() -> { if (si) camara.mirar(true); else camara.apagar(); });
        }

        @JavascriptInterface
        public void prepararFoto(boolean trasera) {
            if (!tienePermiso(Manifest.permission.CAMERA)) return;
            runOnUiThread(() -> camara.prepararFoto(trasera, () -> js("window.__onCamaraLista && window.__onCamaraLista()")));
        }

        @JavascriptInterface
        public void sacarFoto() {
            runOnUiThread(() -> camara.sacarFoto((ok, dato) ->
                    js("window.__onFoto && window.__onFoto(" + ok + "," + JSONObject.quote(dato) + ")")));
        }

        @JavascriptInterface
        public void verFoto(String uri) {
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(Intent.ACTION_VIEW);
                    i.setDataAndType(Uri.parse(uri), "image/*");
                    i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                    startActivity(i);
                } catch (Exception ignored) { }
            });
        }

        // ---------- ordenes para manejar el telefono (abrir apps, WhatsApp, llamar, Spotify, alarmas...) ----------
        @JavascriptInterface
        public String ordenTelefono(String dicho) {
            try {
                String r = OrdenesTel.ejecutar(MainActivity.this, dicho, () -> runOnUiThread(() ->
                        requestPermissions(new String[]{Manifest.permission.READ_CONTACTS}, REQ_CONTACTOS)));
                return r == null ? "" : r;
            } catch (Exception e) { return ""; }
        }

        // ---------- version, saludo y clima ----------
        @JavascriptInterface
        public String version() { return BuildConfig.FLAVOR; }

        @JavascriptInterface
        public void ajustesSaludo(boolean on, boolean voz) {
            Estado.prefs(MainActivity.this).edit().putBoolean("saludoOn", on).putBoolean("saludoVoz", voz).apply();
        }

        /** Pide datos del clima (solo a open-meteo.com, que es gratis y sin claves). Responde en __onHttp. */
        @JavascriptInterface
        public void httpGet(final String id, final String url) {
            if (url == null || !url.matches("^https://[a-z0-9-]+\\.open-meteo\\.com/.*")) return;
            new Thread(() -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("id", id);
                    java.net.HttpURLConnection con = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                    con.setConnectTimeout(8000); con.setReadTimeout(8000);
                    int code = con.getResponseCode();
                    java.io.InputStream in = code < 400 ? con.getInputStream() : con.getErrorStream();
                    java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[8192]; int n;
                    while (in != null && (n = in.read(buf)) > 0 && b.size() < 200000) b.write(buf, 0, n);
                    o.put("ok", code < 400);
                    o.put("txt", b.toString("UTF-8"));
                } catch (Exception ex) {
                    try { o.put("ok", false); o.put("txt", ""); } catch (Exception ignored) { }
                }
                enviar("__onHttp", o.toString());
            }).start();
        }

        // ---------- enlace con el Tadi del ESP32 (por el WiFi de casa) ----------
        /** Recorre la red de casa (x.x.x.1 a x.x.x.254) buscando un ESP32 que conteste /e (su estado). Responde en __onEspBusqueda. */
        @JavascriptInterface
        public void espBuscar() {
            new Thread(() -> {
                String base = null;
                try {
                    android.net.ConnectivityManager cm = (android.net.ConnectivityManager) getSystemService(CONNECTIVITY_SERVICE);
                    android.net.LinkProperties lp = cm.getLinkProperties(cm.getActiveNetwork());
                    if (lp != null) for (android.net.LinkAddress la : lp.getLinkAddresses()) {
                        String h = la.getAddress().getHostAddress();
                        if (h != null && h.matches("^\\d+\\.\\d+\\.\\d+\\.\\d+$")) { base = h.substring(0, h.lastIndexOf('.') + 1); break; }
                    }
                } catch (Exception ignored) { }
                if (base == null) { enviar("__onEspBusqueda", "{\"ok\":false}"); return; }
                final String b = base;
                final java.util.concurrent.atomic.AtomicBoolean hallado = new java.util.concurrent.atomic.AtomicBoolean(false);
                java.util.concurrent.ExecutorService ex = java.util.concurrent.Executors.newFixedThreadPool(32);
                for (int i = 1; i < 255; i++) {
                    final String ip = b + i;
                    ex.submit(() -> {
                        if (hallado.get()) return;
                        try {
                            java.net.HttpURLConnection con = (java.net.HttpURLConnection) new java.net.URL("http://" + ip + "/e").openConnection();
                            con.setConnectTimeout(800); con.setReadTimeout(1500);
                            if (con.getResponseCode() != 200) return;
                            java.io.InputStream in = con.getInputStream();
                            byte[] buf = new byte[64]; int n = in.read(buf); in.close();
                            if (n > 0 && new String(buf, 0, n, "UTF-8").matches("(?s)^-?\\d+,-?\\d+,-?\\d+,-?\\d+,.*") && hallado.compareAndSet(false, true))
                                enviar("__onEspBusqueda", new JSONObject().put("ok", true).put("ip", ip).toString());
                        } catch (Exception ignored) { }
                    });
                }
                ex.shutdown();
                try { ex.awaitTermination(25, java.util.concurrent.TimeUnit.SECONDS); } catch (Exception ignored) { }
                if (!hallado.get()) enviar("__onEspBusqueda", "{\"fin\":true}");
            }).start();
        }

        /** Le pide algo al ESP32 (solo a direcciones de la red de casa). Responde en __onEsp. */
        @JavascriptInterface
        public void espGet(final String id, final String ip, final String ruta) {
            if (ip == null || !ip.matches("^(10\\.\\d{1,3}|192\\.168|172\\.(1[6-9]|2\\d|3[01]))\\.\\d{1,3}\\.\\d{1,3}$")) return;
            if (ruta == null || !ruta.matches("^[a-z]{1,8}(\\?[a-z0-9=&]{0,40})?$")) return;
            new Thread(() -> {
                JSONObject o = new JSONObject();
                try {
                    o.put("id", id);
                    java.net.HttpURLConnection con = (java.net.HttpURLConnection) new java.net.URL("http://" + ip + "/" + ruta).openConnection();
                    con.setConnectTimeout(3000); con.setReadTimeout(4000);
                    int code = con.getResponseCode();
                    java.io.InputStream in = con.getInputStream();
                    java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                    byte[] buf = new byte[2048]; int n;
                    while ((n = in.read(buf)) > 0 && b.size() < 20000) b.write(buf, 0, n);
                    in.close();
                    o.put("ok", code == 200);
                    if (ruta.startsWith("p")) o.put("b64", android.util.Base64.encodeToString(b.toByteArray(), android.util.Base64.NO_WRAP));
                    else o.put("txt", b.toString("UTF-8"));
                } catch (Exception ex) {
                    try { o.put("ok", false); } catch (Exception ignored) { }
                }
                enviar("__onEsp", o.toString());
            }).start();
        }

        // ---------- widget ----------
        @JavascriptInterface
        public void widget(String estado, String caras) {
            SharedPreferences.Editor e = Estado.prefs(MainActivity.this).edit().putString("estado", estado);
            if (caras != null && caras.length() > 10) e.putString("caras", caras);
            e.apply();
            TadiWidget.actualizar(MainActivity.this);
        }

        // ---------- recordatorios ----------
        @JavascriptInterface
        public void setReminders(String json, String nombre) {
            try { Recordatorios.guardarYProgramar(MainActivity.this, new JSONArray(json), nombre); } catch (Exception ignored) { }
        }

        @JavascriptInterface
        public void scheduleNeed(int segundos, String titulo, String texto) {
            Recordatorios.programarNecesidad(MainActivity.this, segundos, titulo, texto);
        }

        @JavascriptInterface
        public void cancelNeed() { Recordatorios.cancelarNecesidad(MainActivity.this); }
    }
}
