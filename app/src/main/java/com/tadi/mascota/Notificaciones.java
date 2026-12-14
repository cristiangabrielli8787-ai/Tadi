package com.tadi.mascota;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

/** Tadi se entera de los mensajes que llegan y de la musica que suena (Spotify, YouTube Music, etc.). */
public class Notificaciones extends NotificationListenerService {
    static Notificaciones yo;
    private MediaSessionManager msm;
    private final List<MediaController> ctrls = new ArrayList<>();
    private MediaController actual;
    private String ultClave = "";
    private long ultT = 0;
    private final Handler h = new Handler(Looper.getMainLooper());
    private Saludo saludo;

    static final String[] MENSAJERIA = {
            "com.whatsapp", "com.whatsapp.w4b", "org.telegram.messenger", "org.thoughtcrime.securesms",
            "com.google.android.apps.messaging", "com.samsung.android.messaging", "com.android.mms",
            "com.facebook.orca", "com.instagram.android", "com.discord", "com.snapchat.android",
            "com.microsoft.teams", "com.Slack", "com.google.android.gm", "com.twitter.android"
    };

    private final MediaController.Callback cb = new MediaController.Callback() {
        @Override public void onPlaybackStateChanged(PlaybackState s) { elegir(); }
        @Override public void onMetadataChanged(MediaMetadata m) { elegir(); }
        @Override public void onSessionDestroyed() { refrescarTodo(); }
    };

    static boolean habilitado(Context c) {
        String s = Settings.Secure.getString(c.getContentResolver(), "enabled_notification_listeners");
        return s != null && s.contains(c.getPackageName());
    }

    private ComponentName cn() { return new ComponentName(this, Notificaciones.class); }

    @Override
    public void onListenerConnected() {
        yo = this;
        try {     // saludo al desbloquear el celular (solo se puede escuchar desde algo que esta siempre prendido)
            if (saludo == null) {
                saludo = new Saludo();
                IntentFilter f = new IntentFilter(Intent.ACTION_USER_PRESENT);
                if (Build.VERSION.SDK_INT >= 33) registerReceiver(saludo, f, Context.RECEIVER_EXPORTED);
                else registerReceiver(saludo, f);
            }
        } catch (Exception ignored) { }
        try {
            msm = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            msm.addOnActiveSessionsChangedListener(this::refrescar, cn(), h);
            refrescarTodo();
        } catch (Exception ignored) { }
    }

    @Override
    public void onListenerDisconnected() {
        yo = null;
        try { if (saludo != null) unregisterReceiver(saludo); } catch (Exception ignored) { }
        saludo = null;
        for (MediaController c : ctrls) c.unregisterCallback(cb);
        ctrls.clear();
        actual = null;
    }

    private void refrescarTodo() {
        try { if (msm != null) refrescar(msm.getActiveSessions(cn())); } catch (Exception ignored) { }
    }

    private void refrescar(List<MediaController> l) {
        for (MediaController c : ctrls) c.unregisterCallback(cb);
        ctrls.clear();
        if (l != null) for (MediaController c : l) { c.registerCallback(cb, h); ctrls.add(c); }
        elegir();
    }

    private void elegir() {
        MediaController m = null;
        for (MediaController c : ctrls) {
            PlaybackState s = c.getPlaybackState();
            if (s != null && s.getState() == PlaybackState.STATE_PLAYING) { m = c; break; }
        }
        if (m == null && !ctrls.isEmpty()) m = ctrls.get(0);
        actual = m;
        String j = musicaJson(this).toString();
        Estado.prefs(this).edit().putString("musica", j).apply();
        MainActivity.enviar("__onMusica", j);
        TadiWidget.actualizar(this);
    }

    static JSONObject musicaJson(Context ctx) {
        JSONObject o = new JSONObject();
        try {
            Notificaciones n = yo;
            MediaController a = n == null ? null : n.actual;
            if (a == null) { o.put("hay", false); return o; }
            MediaMetadata md = a.getMetadata();
            PlaybackState st = a.getPlaybackState();
            o.put("hay", md != null);
            o.put("sonando", st != null && st.getState() == PlaybackState.STATE_PLAYING);
            o.put("titulo", md == null ? "" : String.valueOf(md.getString(MediaMetadata.METADATA_KEY_TITLE)));
            o.put("artista", md == null ? "" : String.valueOf(md.getString(MediaMetadata.METADATA_KEY_ARTIST)));
            o.put("app", nombreApp(ctx, a.getPackageName()));
        } catch (Exception ignored) { }
        return o;
    }

    static boolean controlMusica(String cmd) {
        Notificaciones n = yo;
        if (n == null || n.actual == null) return false;
        MediaController.TransportControls t = n.actual.getTransportControls();
        PlaybackState st = n.actual.getPlaybackState();
        boolean sonando = st != null && st.getState() == PlaybackState.STATE_PLAYING;
        switch (cmd) {
            case "playpausa": if (sonando) t.pause(); else t.play(); break;
            case "play": t.play(); break;
            case "pausa": t.pause(); break;
            case "siguiente": t.skipToNext(); break;
            case "anterior": t.skipToPrevious(); break;
            default: return false;
        }
        return true;
    }

    static String nombreApp(Context c, String pkg) {
        switch (pkg) {
            case "com.whatsapp": case "com.whatsapp.w4b": return "WhatsApp";
            case "org.telegram.messenger": return "Telegram";
            case "com.instagram.android": return "Instagram";
            case "com.facebook.orca": return "Messenger";
            case "com.spotify.music": return "Spotify";
            case "com.google.android.apps.youtube.music": return "YouTube Music";
            case "com.google.android.youtube": return "YouTube";
            case "com.google.android.gm": return "Gmail";
        }
        try {
            PackageManager pm = c.getPackageManager();
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            return String.valueOf(pm.getApplicationLabel(ai));
        } catch (Exception e) {
            String[] p = pkg.split("\\.");
            return p[p.length - 1];
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        try {
            String pkg = sbn.getPackageName();
            if (pkg.equals(getPackageName())) return;
            Notification n = sbn.getNotification();
            if ((n.flags & Notification.FLAG_ONGOING_EVENT) != 0) return;
            if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            String cat = n.category;
            if (Notification.CATEGORY_TRANSPORT.equals(cat) || Notification.CATEGORY_PROGRESS.equals(cat)
                    || Notification.CATEGORY_SERVICE.equals(cat) || Notification.CATEGORY_SYSTEM.equals(cat)) return;
            Bundle ex = n.extras;
            CharSequence t = ex.getCharSequence(Notification.EXTRA_TITLE);
            CharSequence x = ex.getCharSequence(Notification.EXTRA_TEXT);
            if (t == null && x == null) return;
            String titulo = t == null ? "" : t.toString();
            String texto = x == null ? "" : x.toString();
            String clave = pkg + "|" + titulo + "|" + texto;
            long ahora = System.currentTimeMillis();
            if (clave.equals(ultClave) && ahora - ultT < 3000) return;
            ultClave = clave; ultT = ahora;
            boolean msg = Notification.CATEGORY_MESSAGE.equals(cat);
            for (String m : MENSAJERIA) if (m.equals(pkg)) { msg = true; break; }
            JSONObject o = new JSONObject();
            o.put("app", nombreApp(this, pkg));
            o.put("pkg", pkg);
            o.put("titulo", titulo);
            o.put("texto", texto.length() > 200 ? texto.substring(0, 200) : texto);
            o.put("msg", msg);
            o.put("t", ahora);
            String j = o.toString();
            if (msg) Estado.prefs(this).edit().putString("ultNotif", j).apply();
            MainActivity.enviar("__onNotif", j);
            if (msg) TadiWidget.actualizar(this);
        } catch (Exception ignored) { }
    }
}
