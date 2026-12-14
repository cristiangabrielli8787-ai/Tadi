package com.tadi.mascota;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.Calendar;

/** Recordatorios diarios y avisos de "Tadi te necesita", aunque la app este cerrada. */
public class Recordatorios extends BroadcastReceiver {
    static final String CANAL = "tadi_avisos";
    static final int MAX = 12;
    static final int ID_NECESIDAD = 99;

    static void crearCanal(Context c) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel ch = new NotificationChannel(CANAL, "Avisos de Tadi", NotificationManager.IMPORTANCE_HIGH);
            ch.setDescription("Recordatorios y cuando Tadi te necesita");
            c.getSystemService(NotificationManager.class).createNotificationChannel(ch);
        }
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("recordatorios", Context.MODE_PRIVATE);
    }

    static PendingIntent pi(Context c, int id, String titulo, String texto, int h, int m) {
        Intent i = new Intent(c, Recordatorios.class);
        i.setAction("com.tadi.mascota.AVISO." + id);
        i.putExtra("id", id);
        i.putExtra("titulo", titulo);
        i.putExtra("texto", texto);
        i.putExtra("h", h);
        i.putExtra("m", m);
        return PendingIntent.getBroadcast(c, id, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void alarma(Context c, long cuando, PendingIntent p) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        try {
            if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, p);
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, p);
            }
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, cuando, p);
        }
    }

    static long proxima(int h, int m) {
        Calendar k = Calendar.getInstance();
        k.set(Calendar.HOUR_OF_DAY, h);
        k.set(Calendar.MINUTE, m);
        k.set(Calendar.SECOND, 0);
        k.set(Calendar.MILLISECOND, 0);
        if (k.getTimeInMillis() <= System.currentTimeMillis() + 1000) k.add(Calendar.DAY_OF_MONTH, 1);
        return k.getTimeInMillis();
    }

    static void guardarYProgramar(Context c, JSONArray lista, String nombre) {
        prefs(c).edit().putString("lista", lista.toString()).putString("nombre", nombre).apply();
        programarTodos(c);
    }

    static void programarTodos(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        String nombre = prefs(c).getString("nombre", "Tadi");
        JSONArray l;
        try { l = new JSONArray(prefs(c).getString("lista", "[]")); } catch (Exception e) { l = new JSONArray(); }
        for (int i = 0; i < MAX; i++) {
            if (i < l.length()) {
                JSONObject o = l.optJSONObject(i);
                if (o == null) continue;
                int h = o.optInt("h"), m = o.optInt("m");
                alarma(c, proxima(h, m), pi(c, i, nombre, o.optString("t", "Recordatorio"), h, m));
            } else if (am != null) {
                am.cancel(pi(c, i, "", "", 0, 0));
            }
        }
    }

    static void programarNecesidad(Context c, int segundos, String titulo, String texto) {
        alarma(c, System.currentTimeMillis() + segundos * 1000L, pi(c, ID_NECESIDAD, titulo, texto, -1, -1));
    }

    static void cancelarNecesidad(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am != null) am.cancel(pi(c, ID_NECESIDAD, "", "", -1, -1));
    }

    @Override
    public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (Intent.ACTION_BOOT_COMPLETED.equals(a) || "android.intent.action.MY_PACKAGE_REPLACED".equals(a)) {
            programarTodos(c);
            return;
        }
        crearCanal(c);
        int id = i.getIntExtra("id", 0);
        String titulo = i.getStringExtra("titulo");
        String texto = i.getStringExtra("texto");
        Intent abrir = new Intent(c, MainActivity.class);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pa = PendingIntent.getActivity(c, 500 + id, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder nb = Build.VERSION.SDK_INT >= 26 ? new Notification.Builder(c, CANAL) : new Notification.Builder(c);
        nb.setSmallIcon(R.drawable.ic_notif)
                .setContentTitle(titulo == null ? "Tadi" : titulo)
                .setContentText(texto == null ? "" : texto)
                .setAutoCancel(true)
                .setContentIntent(pa);
        if (Build.VERSION.SDK_INT < 26) nb.setPriority(Notification.PRIORITY_HIGH).setDefaults(Notification.DEFAULT_ALL);
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try { if (nm != null) nm.notify(id, nb.build()); } catch (SecurityException ignored) { }
        int h = i.getIntExtra("h", -1), m = i.getIntExtra("m", -1);
        if (h >= 0 && id != ID_NECESIDAD) alarma(c, proxima(h, m), pi(c, id, titulo, texto, h, m));   // manana a la misma hora
    }
}
