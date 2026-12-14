package com.tadi.mascota;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognizerIntent;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Locale;

/** El microfono del widget: escucha, hace la orden y Tadi contesta en voz alta, sin abrir la app. */
public class VozActivity extends Activity {
    private static final int REQ = 11;
    private TextToSpeech tts;
    private boolean ttsOk = false;
    private String pendienteDecir = null;
    private final Handler h = new Handler(Looper.getMainLooper());

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        tts = new TextToSpeech(this, st -> {
            if (st == TextToSpeech.SUCCESS) {
                int r = tts.setLanguage(new Locale("es", "AR"));
                if (r < 0) tts.setLanguage(new Locale("es"));
                tts.setPitch(1.4f);
                ttsOk = true;
                if (pendienteDecir != null) decir(pendienteDecir);
            }
        });
        try {
            Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, "es-AR");
            i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Decile algo a " + nombre() + "...");
            startActivityForResult(i, REQ);
        } catch (Exception e) {
            finish();
        }
    }

    private String nombre() {
        try { return new JSONObject(Estado.prefs(this).getString("estado", "{}")).optString("nombre", "Tadi"); }
        catch (Exception e) { return "Tadi"; }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        String t = "";
        if (res == RESULT_OK && data != null) {
            ArrayList<String> l = data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
            if (l != null && !l.isEmpty()) t = l.get(0);
        }
        if (t.isEmpty()) { finish(); return; }
        String resp = procesar(t);
        if (resp == null) { finish(); return; }      // se abrio la app para hacerlo ahi
        reaccion(resp);
        TadiWidget.actualizar(this);
        if (ttsOk) decir(resp); else pendienteDecir = resp;
        h.postDelayed(this::finish, 7000);
    }

    private void decir(String txt) {
        pendienteDecir = null;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { h.postDelayed(VozActivity.this::finish, 200); }
            @Override public void onError(String id) { h.post(VozActivity.this::finish); }
        });
        tts.speak(txt, TextToSpeech.QUEUE_FLUSH, null, "widget");
    }

    private void reaccion(String txt) {
        Estado.prefs(this).edit().putLong("reaccionHasta", System.currentTimeMillis() + 60000).putString("reaccionTxt", txt).apply();
    }

    private void pendiente(String accion) {
        SharedPreferences p = Estado.prefs(this);
        try {
            JSONArray pend = new JSONArray(p.getString("pend", "[]"));
            JSONObject a = new JSONObject();
            a.put("a", accion);
            a.put("t", System.currentTimeMillis());
            pend.put(a);
            p.edit().putString("pend", pend.toString()).apply();
        } catch (Exception ignored) { }
    }

    private void abrirApp(String orden) {
        Intent i = new Intent(this, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        Estado.prefs(this).edit().putString("orden", orden).apply();
        startActivity(i);
        finish();
    }

    private static boolean tiene(String q, String... w) { for (String x : w) if (q.contains(x)) return true; return false; }

    /** Devuelve lo que contesta Tadi, o null si abrio la app para hacerlo ahi. */
    private String procesar(String dicho) {
        String q = " " + Normalizer.normalize(dicho.toLowerCase(), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replaceAll("[.,!¡?¿;:]", " ") + " ";
        SharedPreferences p = Estado.prefs(this);
        JSONObject e;
        try { e = TadiWidget.estimar(new JSONObject(p.getString("estado", "{}"))); } catch (Exception ex) { e = new JSONObject(); }
        boolean dormida = e.optBoolean("dormida");
        // manejar el telefono: abrir apps, WhatsApp, llamar, Spotify, alarmas, linterna...
        try { String tel = OrdenesTel.ejecutar(this, dicho, null); if (tel != null) return tel; } catch (Exception ignored) { }
        // cosas que se ven mejor en la app
        if (tiene(q, "foto", "selfie", "baila", "bailá", "canta", "jug", "dino", "mate", "mirame", "bana", "bano", "ducha", "limpi", "regalo", "chiste", "remedio", "medicina")) { abrirApp(dicho); return null; }
        // musica
        if (tiene(q, "pausa", "para la musica", "apaga la musica")) return Notificaciones.controlMusica("pausa") ? "Listo, pausa" : sinMusica();
        if (tiene(q, "siguiente", "otra cancion", "saltea", "proxima")) return Notificaciones.controlMusica("siguiente") ? "Va la que sigue!" : sinMusica();
        if (tiene(q, "anterior")) return Notificaciones.controlMusica("anterior") ? "Volvemos a la anterior" : sinMusica();
        if (tiene(q, "pone musica", "play", "reproduci", "segui la musica")) return Notificaciones.controlMusica("play") ? "A sonar!" : sinMusica();
        if (tiene(q, "que suena", "que cancion", "que tema")) {
            try {
                JSONObject m = new JSONObject(p.getString("musica", "{}"));
                if (m.optBoolean("hay")) return "Suena " + m.optString("titulo") + (m.optString("artista").isEmpty() ? "" : " de " + m.optString("artista"));
            } catch (Exception ignored) { }
            return "No suena nada ahora";
        }
        if (tiene(q, "mensaje", "me escribio", "me escribieron")) {
            try {
                JSONObject n = new JSONObject(p.getString("ultNotif", "{}"));
                if (n.has("titulo")) return "Te escribio " + n.optString("titulo") + " por " + n.optString("app");
            } catch (Exception ignored) { }
            return "No te escribio nadie";
        }
        // cuidados
        if (tiene(q, "desperta", "levanta")) { if (!dormida) return "Ya estoy despierta!"; pendiente("despertar"); guardarCampo(e, "dormida", false); return "Uaaah! Buen dia!"; }
        if (tiene(q, "dormi", "duerm", "buenas noches", "a la cama")) { if (dormida) return "Zzz..."; pendiente("dormir"); guardarCampo(e, "dormida", true); return "Buenas noches... zzz"; }
        if (tiene(q, " come", "comida", "comer", "hambre", "fruta", "hamburguesa", "helado", "sopa", "alimenta")) {
            if (dormida) return "Zzz... estoy durmiendo";
            if (e.optDouble("comida", 70) > 90) return "Estoy llena, no quiero mas!";
            pendiente("comer"); guardarCampo(e, "comida", Math.min(100, e.optDouble("comida", 70) + 20));
            return "Nam nam, que rico! Gracias!";
        }
        if (tiene(q, "mimo", "abraz", "te quiero", "te amo", "acarici", "linda", "lindo")) {
            pendiente("mimos"); guardarCampo(e, "atencion", Math.min(100, e.optDouble("atencion", 60) + 6));
            return "Yo tambien te quiero!";
        }
        if (tiene(q, "como estas", "que tal", "todo bien", "como andas")) {
            if (dormida) return "Zzz... durmiendo";
            if (e.optDouble("comida", 70) < 25) return "Tengo hambre... me das algo?";
            if (e.optDouble("atencion", 60) < 25) return "Me siento solita, haceme mimos";
            if (e.optDouble("energia", 80) < 20) return "Tengo mucho sueno";
            if (e.optBoolean("enferma")) return "Me siento mal, necesito un remedio";
            return e.optDouble("animo", 70) > 70 ? "Re bien! Feliz de escucharte" : "Bien, tranqui";
        }
        if (tiene(q, "hola", "buen dia", "buenas")) return "Hola! Que lindo que me hables!";
        return "Mmm, no te entendi. Probá de nuevo!";
    }

    private String sinMusica() { return "No encuentro musica sonando. Dame el permiso de notificaciones en la app."; }

    private void guardarCampo(JSONObject e, String k, Object v) {
        try { e.put(k, v); e.put("t", System.currentTimeMillis()); Estado.prefs(this).edit().putString("estado", e.toString()).apply(); } catch (Exception ignored) { }
    }

    @Override
    protected void onDestroy() {
        if (tts != null) tts.shutdown();
        super.onDestroy();
    }
}
