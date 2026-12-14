package com.tadi.mascota;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.widget.Toast;

import org.json.JSONObject;

import java.util.Calendar;
import java.util.Locale;

/** Cuando desbloqueas el celular, la mascota te dice algo cortito (como mucho cada 40 minutos). */
public class Saludo extends BroadcastReceiver {
    static final long CADA = 40 * 60000L;
    private static TextToSpeech tts;

    @Override
    public void onReceive(Context c, Intent i) {
        if (Intent.ACTION_USER_PRESENT.equals(i.getAction())) alDesbloquear(c);
    }

    static void alDesbloquear(Context c) {
        try {
            SharedPreferences p = Estado.prefs(c);
            if (!p.getBoolean("saludoOn", true)) return;
            if (MainActivity.enPrimerPlano) return;
            long ahora = System.currentTimeMillis();
            if (ahora - p.getLong("ultSaludo", 0) < CADA) return;
            String guardado = p.getString("estado", "");
            if (guardado.length() < 10) return;                 // todavia no abriste la app nunca
            JSONObject e = TadiWidget.estimar(new JSONObject(guardado));
            String txt = frase(e);
            if (txt == null) return;
            p.edit().putLong("ultSaludo", ahora)
                    .putLong("reaccionHasta", ahora + 60000).putString("reaccionTxt", txt).apply();
            String quien = e.optString("emoji", "🐾") + " " + e.optString("nombre", "Tadi");
            Toast.makeText(c.getApplicationContext(), quien + ": " + txt, Toast.LENGTH_LONG).show();
            if (p.getBoolean("saludoVoz", false)) hablar(c.getApplicationContext(), txt, (float) e.optDouble("vozTono", 1.4));
            TadiWidget.actualizar(c);
        } catch (Exception ignored) { }
    }

    static String frase(JSONObject e) {
        if (e.optBoolean("dormida")) return null;              // si duerme, no molesta
        String d = e.optString("duenio", "");
        String vos = d.isEmpty() ? "" : ", " + d;
        if (e.optBoolean("enferma")) return "Me siento mal... ¿me das el remedio? 🤒";
        if (e.optDouble("comida", 70) < 25) return "¡Tengo hambre! 🍔";
        if (e.optDouble("energia", 80) < 20) return "Tengo sueñito... 😴";
        if (e.optDouble("higiene", 100) < 30) return "Estoy sucia, ¿me bañás? 🛁";
        if (e.optDouble("atencion", 60) < 30) return "¡Te extrañaba" + vos + "! ¿Me hacés mimos? 🥺";
        int h = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (h >= 5 && h < 12) return "¡Buen día" + vos + "! ☀️";
        if (h >= 20 || h < 5) return "¡Buenas noches" + vos + "! 🌙";
        String[] l = {"¡Hola de nuevo" + vos + "!", "¿Qué hacés? 👀", "Acá estoy 💛", "¡Volviste!"};
        return l[(int) (Math.random() * l.length)];
    }

    static void hablar(Context ac, String txt, float tono) {
        final String limpio = txt.replaceAll("[^\\p{L}\\p{N}\\p{P}\\s]", "").trim();
        try {
            if (tts != null) { tts.shutdown(); tts = null; }
            tts = new TextToSpeech(ac, st -> {
                if (st != TextToSpeech.SUCCESS || tts == null) return;
                tts.setLanguage(new Locale("es", "AR"));
                tts.setPitch(tono);
                tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) { }
                    @Override public void onDone(String id) { cerrar(); }
                    @Override public void onError(String id) { cerrar(); }
                });
                tts.speak(limpio, TextToSpeech.QUEUE_FLUSH, null, "saludo");
            });
        } catch (Exception ignored) { }
    }

    private static void cerrar() {
        try { if (tts != null) { tts.shutdown(); tts = null; } } catch (Exception ignored) { }
    }
}
