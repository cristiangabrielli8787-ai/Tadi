package com.tadi.mascota;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** Widget de la pantalla de inicio: la carita de Tadi (parpadea y mira), su estado y botones para cuidarla. */
public class TadiWidget extends AppWidgetProvider {
    static final String COMER = "com.tadi.mascota.W_COMER";
    static final String MIMOS = "com.tadi.mascota.W_MIMOS";
    static final double OFF_RATE = 0.05;
    static final int ON = 0xFF8CEBFF, OFF = 0xFF04060F;
    static final int ESCALA = 3;

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) { actualizar(c); }

    @Override
    public void onReceive(Context c, Intent i) {
        super.onReceive(c, i);
        String a = i.getAction();
        if (COMER.equals(a) || MIMOS.equals(a)) {
            boolean comer = COMER.equals(a);
            SharedPreferences p = Estado.prefs(c);
            try {
                JSONObject e = estimar(new JSONObject(p.getString("estado", "{}")));
                String txt;
                if (e.optBoolean("dormida")) {
                    txt = "Zzz... esta durmiendo";
                } else if (comer && e.optDouble("comida", 70) > 90) {
                    txt = "Estoy llena!";
                } else {
                    if (comer) e.put("comida", Math.min(100, e.optDouble("comida", 70) + 20));
                    else { e.put("atencion", Math.min(100, e.optDouble("atencion", 60) + 6)); e.put("animo", Math.min(100, e.optDouble("animo", 70) + 3)); }
                    e.put("t", System.currentTimeMillis());
                    JSONArray pend = new JSONArray(p.getString("pend", "[]"));
                    JSONObject ac = new JSONObject();
                    ac.put("a", comer ? "comer" : "mimos");
                    ac.put("t", System.currentTimeMillis());
                    pend.put(ac);
                    p.edit().putString("pend", pend.toString()).apply();
                    txt = comer ? "Nam nam, gracias!" : "Que lindo mimo!";
                }
                p.edit().putString("estado", e.toString())
                        .putLong("reaccionHasta", System.currentTimeMillis() + 90000)
                        .putString("reaccionTxt", txt).apply();
            } catch (Exception ignored) { }
            actualizar(c);
        }
    }

    /** Baja las estadisticas segun el tiempo que paso (igual que la app cuando esta cerrada). */
    static JSONObject estimar(JSONObject e) throws Exception {
        long t = e.optLong("t", System.currentTimeMillis());
        double s = Math.max(0, (System.currentTimeMillis() - t) / 1000.0) * OFF_RATE;
        boolean dormida = e.optBoolean("dormida") || esNoche(e);
        double mH = e.optDouble("mH", 1), mA = e.optDouble("mA", 1), mE = e.optDouble("mE", 1);
        if (dormida) {
            e.put("comida", clamp(e.optDouble("comida", 70) - 0.01 * mH * s));
            e.put("energia", clamp(e.optDouble("energia", 80) + 0.3 * s));
        } else {
            e.put("comida", clamp(e.optDouble("comida", 70) - 0.035 * mH * s));
            e.put("energia", clamp(e.optDouble("energia", 80) - 0.03 * mE * s));
            e.put("atencion", clamp(e.optDouble("atencion", 60) - 0.06 * mA * s));
            e.put("animo", clamp(e.optDouble("animo", 70) - 0.02 * s));
        }
        e.put("dormida", dormida);
        e.put("t", System.currentTimeMillis());
        return e;
    }

    static boolean esNoche(JSONObject e) {
        if (!e.optBoolean("horarioOn", true)) return false;
        int d = e.optInt("dormirDesde", 23), h = e.optInt("dormirHasta", 7);
        int ahora = Calendar.getInstance().get(Calendar.HOUR_OF_DAY);
        if (d == h) return false;
        if (d < h) return ahora >= d && ahora < h;
        return ahora >= d || ahora < h;
    }

    static double clamp(double v) { return v < 0 ? 0 : (v > 100 ? 100 : v); }

    static Bitmap cara(String b64) {
        if (b64.startsWith("png:")) {             // mascota en caricatura: imagen a color
            byte[] png = Base64.decode(b64.substring(4), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(png, 0, png.length);
        }
        byte[] d = Base64.decode(b64, Base64.DEFAULT);
        int[] px = new int[128 * 64];
        for (int y = 0; y < 64; y++)
            for (int x = 0; x < 128; x++) {
                int i = x + (y >> 3) * 128;
                boolean on = i < d.length && ((d[i] >> (y & 7)) & 1) == 1;
                px[y * 128 + x] = on ? ON : OFF;
            }
        Bitmap b = Bitmap.createBitmap(px, 128, 64, Bitmap.Config.ARGB_8888);
        return Bitmap.createScaledBitmap(b, 128 * ESCALA, 64 * ESCALA, false);
    }

    static void actualizar(Context c) {
        try {
            AppWidgetManager m = AppWidgetManager.getInstance(c);
            int[] ids = m.getAppWidgetIds(new ComponentName(c, TadiWidget.class));
            if (ids == null || ids.length == 0) return;
            m.updateAppWidget(ids, armar(c));
        } catch (Exception ignored) { }
    }

    static PendingIntent accion(Context c, String a, int req) {
        Intent i = new Intent(c, TadiWidget.class);
        i.setAction(a);
        return PendingIntent.getBroadcast(c, req, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews armar(Context c) throws Exception {
        SharedPreferences p = Estado.prefs(c);
        String pkg = c.getPackageName();
        RemoteViews rv = new RemoteViews(pkg, R.layout.widget);
        JSONObject e = estimar(new JSONObject(p.getString("estado", "{}")));
        JSONObject caras = new JSONObject(p.getString("caras", "{}"));
        long ahora = System.currentTimeMillis();
        String nombre = e.optString("nombre", "Tadi");

        // que cara pone y que dice
        List<String> fr = new ArrayList<>();
        String estado, linea = "";
        JSONObject mus = new JSONObject(p.getString("musica", "{}"));
        JSONObject notif = new JSONObject(p.getString("ultNotif", "{}"));
        boolean notifReciente = ahora - notif.optLong("t", 0) < 15 * 60000;
        if (ahora < p.getLong("reaccionHasta", 0)) {
            fr.add("feliz"); estado = "Feliz"; linea = p.getString("reaccionTxt", "");
        } else if (e.optBoolean("dormida")) {
            fr.add("durmiendo"); estado = "Durmiendo";
        } else if (mus.optBoolean("sonando")) {
            fr.add("baile1"); fr.add("baile2"); estado = "Bailando";
            linea = "♪ " + mus.optString("titulo") + (mus.optString("artista").isEmpty() ? "" : " - " + mus.optString("artista"));
        } else if (notifReciente) {
            fr.add("atencion"); fr.add("sorpresa"); estado = "Te escribieron!";
            linea = "💬 " + notif.optString("titulo") + " (" + notif.optString("app") + ")";
        } else if (e.optBoolean("enferma")) { fr.add("enferma"); estado = "Enfermita";
        } else if (e.optDouble("comida", 70) < 25) { fr.add("hambre"); estado = "Tiene hambre"; linea = "Tocá 🍔 para darle de comer";
        } else if (e.optDouble("energia", 80) < 20) { fr.add("sueno"); estado = "Con sueño";
        } else if (e.optDouble("enojo", 0) > 60) { fr.add("enojada"); estado = "Enojada";
        } else if (e.optDouble("atencion", 60) < 25) { fr.add("atencion"); estado = "Quiere mimos"; linea = "Tocá 🤗 para hacerle mimos";
        } else {
            boolean feliz = e.optDouble("animo", 70) > 85;
            String base = feliz ? "feliz" : "normal";
            fr.add(base); fr.add(base); fr.add("izq"); fr.add(base); fr.add("parpadeo"); fr.add(base); fr.add("der"); fr.add("parpadeo");
            estado = feliz ? "Feliz" : "Bien";
        }
        if (linea.isEmpty()) linea = "Comida " + (int) e.optDouble("comida", 70) + "% · Ánimo " + (int) e.optDouble("animo", 70) + "%";

        rv.removeAllViews(R.id.flip);
        Bitmap ultima = null;
        String ultNom = "";
        for (String f : fr) {
            String b = caras.optString(f, caras.optString("normal", ""));
            if (b.isEmpty()) continue;
            if (!f.equals(ultNom)) { ultima = cara(b); ultNom = f; }
            RemoteViews iv = new RemoteViews(pkg, R.layout.widget_cara);
            iv.setImageViewBitmap(R.id.cara, ultima);
            rv.addView(R.id.flip, iv);
        }
        rv.setTextViewText(R.id.nombre, nombre.toUpperCase() + " · " + estado);
        rv.setTextViewText(R.id.linea, linea);

        Intent abrir = new Intent(c, MainActivity.class);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pa = PendingIntent.getActivity(c, 700, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        rv.setOnClickPendingIntent(R.id.flip, pa);
        rv.setOnClickPendingIntent(R.id.bAbrir, pa);
        rv.setOnClickPendingIntent(R.id.bComer, accion(c, COMER, 701));
        rv.setOnClickPendingIntent(R.id.bMimos, accion(c, MIMOS, 702));
        Intent voz = new Intent(c, VozActivity.class);
        voz.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        rv.setOnClickPendingIntent(R.id.bVoz, PendingIntent.getActivity(c, 703, voz, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
        return rv;
    }
}
