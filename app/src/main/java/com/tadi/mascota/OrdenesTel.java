package com.tadi.mascota;

import android.Manifest;
import android.app.Activity;
import android.app.SearchManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.Uri;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.telephony.PhoneNumberUtils;
import android.telephony.TelephonyManager;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Ordenes por voz para manejar el telefono: abrir apps, dejar listo un WhatsApp o un SMS,
 * llamar, poner musica en Spotify, buscar, alarmas, temporizador y linterna.
 * Devuelve lo que contesta Tadi, o null si no era una orden de estas.
 * Nunca manda nada sola: los mensajes quedan escritos y vos tocas "enviar".
 */
public class OrdenesTel {
    static boolean linterna = false;

    static String sinTildes(String s) {
        return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
    }

    private static Matcher m(String re, String q) {
        return Pattern.compile(re, Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE).matcher(q);
    }

    static boolean tienePermisoContactos(Context c) {
        return c.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
    }

    /** pedirContactos: si hace falta el permiso de contactos y no esta, se llama para pedirlo. */
    static String ejecutar(Activity a, String dicho, Runnable pedirContactos) {
        if (dicho == null) return null;
        // trabajamos sin tildes ni signos, pero guardamos el texto original para el mensaje
        String orig = dicho.trim().replaceAll("[¡!¿?]", "").replaceAll("\\s+", " ");
        String q = sinTildes(orig.toLowerCase(Locale.ROOT)).replaceAll("[.,;:]", " ").replaceAll("\\s+", " ").trim();
        q = q.replaceFirst("^(?:(?:che|tadi|oye|oi|dale|bueno|por favor) )+", "").replaceFirst(" por favor$", "");
        Matcher x;

        // ---- WhatsApp o SMS: "mandale un whatsapp a Juan diciendo que llego tarde" / "decile a Juan por whatsapp que..." ----
        x = m("^(?:che |tadi )?(?:manda|envia|escribi|mandame|enviame|escribe|manda)(?:le|les|me)? (?:un |una )?(whatsapp|wasap|guasap|wpp|whats|mensaje de whatsapp|mensaje de texto|mensaje|mensajito|sms)(?: de whatsapp)? (?:a|para) (.+?)(?: (?:diciendo|diciendole|que diga|que dice|que le diga|que)(?: que)? (.+))?$", q);
        String app = null, quien = null, texto = null;
        if (x.find()) { app = x.group(1); quien = x.group(2); texto = x.group(3); }
        else {
            x = m("^(?:decile|deci|dile|avisale) a (.+?) (?:por|en) (whatsapp|wasap|guasap|wpp|mensaje|sms) (?:que )?(.+)$", q);
            if (x.find()) { quien = x.group(1); app = x.group(2); texto = x.group(3); }
        }
        if (quien != null) {
            quien = quien.replaceFirst("^mi ", "");
            boolean sms = app.startsWith("sms") || app.contains("texto");      // "mensaje" a secas va por WhatsApp
            texto = texto == null ? "" : textoOriginal(orig, texto);
            String num = null;
            if (tienePermisoContactos(a)) num = buscarNumero(a, quien);
            else if (pedirContactos != null) pedirContactos.run();
            String nombre = capital(quien);
            if (sms) {
                if (num == null) return tienePermisoContactos(a) ? "No encontre a " + nombre + " en tus contactos" : "Necesito permiso para ver tus contactos. Daselo desde la app y repetimelo";
                Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + num));
                i.putExtra("sms_body", texto);
                return abrir(a, i) ? "Te deje el mensaje para " + nombre + ", toca enviar" : "No pude abrir los mensajes";
            }
            String pkg = instalada(a, "com.whatsapp") ? "com.whatsapp" : (instalada(a, "com.whatsapp.w4b") ? "com.whatsapp.w4b" : "com.whatsapp");
            if (num != null) {
                String e164 = internacional(a, num);
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://api.whatsapp.com/send?phone=" + e164 + "&text=" + Uri.encode(texto)));
                i.setPackage(pkg);
                if (abrir(a, i)) return "Te deje el WhatsApp listo para " + nombre + ", toca enviar";
            }
            Intent i = new Intent(Intent.ACTION_SEND);           // sin el numero: elegis el chat en WhatsApp
            i.setType("text/plain");
            i.putExtra(Intent.EXTRA_TEXT, texto.isEmpty() ? " " : texto);
            i.setPackage(pkg);
            if (abrir(a, i)) return num == null && !tienePermisoContactos(a) ? "Elegi a " + nombre + " en WhatsApp. Si me das permiso a los contactos, la proxima lo busco yo" : "Elegi a " + nombre + " en WhatsApp y toca enviar";
            return "No encontre WhatsApp en el celular";
        }

        // ---- llamar: abre el telefono con el numero, vos tocas llamar ----
        x = m("^(?:che )?(?:llama|llamale|llamar|llamame|marca|marcale) (?:a |al )?(.+)$", q);
        if (x.find()) {
            String quienL = x.group(1).replaceFirst("^mi ", "");
            String num = null;
            if (quienL.matches("[0-9 ]{6,}")) num = quienL.replace(" ", "");
            else if (tienePermisoContactos(a)) num = buscarNumero(a, quienL);
            else { if (pedirContactos != null) pedirContactos.run(); return "Necesito permiso para ver tus contactos. Daselo desde la app y repetimelo"; }
            if (num == null) return "No encontre a " + capital(quienL) + " en tus contactos";
            return abrir(a, new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(num)))) ? "Listo, toca llamar para hablar con " + capital(quienL) : "No pude abrir el telefono";
        }

        // ---- musica en Spotify: "pone Coldplay en spotify" / "pone la cancion Flowers" ----
        x = m("^(?:che )?(?:pone|poneme|pon|reproduci|reproduce|escuchar|quiero escuchar|toca|tocame) (.+?) en spotify$", q);
        String tema = x.find() ? x.group(1) : null;
        if (tema == null) { x = m("^(?:che )?(?:pone|poneme|pon|reproduci|reproduce|quiero escuchar) (?:la cancion|el tema|musica de|algo de|canciones de|la musica de) (.+)$", q); if (x.find()) tema = x.group(1); }
        if (tema != null) {
            tema = textoOriginal(orig, tema);
            Intent i = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH);
            i.putExtra(SearchManager.QUERY, tema);
            i.setPackage("com.spotify.music");
            if (abrir(a, i)) return "Pongo " + tema + " en Spotify";
            Intent j = new Intent(Intent.ACTION_VIEW, Uri.parse("spotify:search:" + Uri.encode(tema)));
            if (abrir(a, j)) return "Busco " + tema + " en Spotify";
            Intent k = new Intent(MediaStore.INTENT_ACTION_MEDIA_PLAY_FROM_SEARCH);
            k.putExtra(SearchManager.QUERY, tema);
            return abrir(a, k) ? "Pongo " + tema : "No encontre Spotify";
        }

        // ---- buscar en Google o YouTube ----
        x = m("^(?:che )?(?:busca|buscame|buscar|googlea) (.+?)(?: en (google|youtube|internet))?$", q);
        if (x.find()) {
            String que = textoOriginal(orig, x.group(1));
            if ("youtube".equals(x.group(2))) {
                Intent i = new Intent(Intent.ACTION_SEARCH); i.setPackage("com.google.android.youtube"); i.putExtra("query", que);
                if (abrir(a, i) || abrir(a, new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.youtube.com/results?search_query=" + Uri.encode(que))))) return "Busco " + que + " en YouTube";
            }
            Intent i = new Intent(Intent.ACTION_WEB_SEARCH); i.putExtra(SearchManager.QUERY, que);
            if (abrir(a, i) || abrir(a, new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(que))))) return "Busco " + que;
            return "No pude buscar";
        }

        // ---- alarma: "poneme una alarma a las 7 y media" ----
        x = m("alarma (?:para |a )?(?:las |la )?(\\d{1,2})(?:(?::| )(\\d{2})| y (media|cuarto))?(?: (?:de la |a la )?(manana|tarde|noche))?", q);
        if (q.contains("alarma") && x.find()) {
            int h = Integer.parseInt(x.group(1)), mi = 0;
            if (x.group(2) != null) mi = Integer.parseInt(x.group(2));
            else if ("media".equals(x.group(3))) mi = 30;
            else if ("cuarto".equals(x.group(3))) mi = 15;
            String parte = x.group(4);
            if (("tarde".equals(parte) || "noche".equals(parte)) && h < 12) h += 12;
            if (h > 23 || mi > 59) return "Esa hora no existe";
            Intent i = new Intent(AlarmClock.ACTION_SET_ALARM);
            i.putExtra(AlarmClock.EXTRA_HOUR, h); i.putExtra(AlarmClock.EXTRA_MINUTES, mi);
            i.putExtra(AlarmClock.EXTRA_MESSAGE, "Tadi"); i.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            return abrir(a, i) ? String.format(Locale.ROOT, "Alarma a las %d:%02d", h, mi) : "No pude poner la alarma";
        }

        // ---- temporizador: "temporizador de 5 minutos" ----
        x = m("(?:temporizador|timer|cuenta regresiva|avisame en) (?:de )?(\\d+) (segundo|minuto|hora)", q);
        if (x.find()) {
            int n = Integer.parseInt(x.group(1));
            int seg = n * ("hora".equals(x.group(2)) ? 3600 : ("minuto".equals(x.group(2)) ? 60 : 1));
            Intent i = new Intent(AlarmClock.ACTION_SET_TIMER);
            i.putExtra(AlarmClock.EXTRA_LENGTH, seg); i.putExtra(AlarmClock.EXTRA_MESSAGE, "Tadi"); i.putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            return abrir(a, i) ? "Temporizador de " + n + " " + x.group(2) + (n == 1 ? "" : "s") : "No pude poner el temporizador";
        }

        // ---- linterna ----
        if (q.contains("linterna")) {
            boolean prender = !(q.contains("apaga") || q.contains("apagar")) && (q.contains("prend") || q.contains("encend") || q.contains("pone") || !linterna);
            return linterna(a, prender) ? (prender ? "Linterna prendida" : "Linterna apagada") : "No pude usar la linterna";
        }

        // ---- abrir apps: "abri Spotify", "abri la camara" ----
        x = m("^(?:che |tadi )?(?:abri|abrime|abre|abrir|abrila|entra a|entra en|anda a) (?:el |la |los |las |a |al |en )?(.+)$", q);
        if (x.find()) {
            String nom = x.group(1).trim();
            if (nom.startsWith("camara")) return abrir(a, new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA)) ? "Abro la camara" : "No pude abrir la camara";
            String r = abrirAppPorNombre(a, nom);
            return r != null ? "Abro " + r : "No encontre " + nom + " en el celular";
        }
        return null;
    }

    // el texto del mensaje con las mayusculas como lo dijiste
    private static String textoOriginal(String orig, String normal) {
        String o = sinTildes(orig.toLowerCase(Locale.ROOT));
        int i = o.lastIndexOf(normal);
        if (i >= 0 && i + normal.length() <= orig.length()) return orig.substring(i, i + normal.length()).trim();
        return normal;
    }

    private static String capital(String s) {
        StringBuilder b = new StringBuilder();
        for (String p : s.trim().split(" ")) if (!p.isEmpty()) b.append(b.length() > 0 ? " " : "").append(Character.toUpperCase(p.charAt(0))).append(p.substring(1));
        return b.toString();
    }

    static boolean abrir(Activity a, Intent i) {
        try { a.startActivity(i); return true; } catch (Exception e) { return false; }
    }

    static boolean instalada(Context c, String pkg) {
        try { c.getPackageManager().getPackageInfo(pkg, 0); return true; } catch (Exception e) { return false; }
    }

    private static final String[][] ALIAS = {
            {"wasap", "whatsapp"}, {"guasap", "whatsapp"}, {"whats", "whatsapp"}, {"wpp", "whatsapp"}, {"insta", "instagram"},
            {"face", "facebook"}, {"yutub", "youtube"}, {"you tube", "youtube"}, {"mail", "gmail"}, {"correo", "gmail"},
            {"mapas", "maps"}, {"mapa", "maps"}, {"google maps", "maps"}, {"calculadora", "calculator"}, {"configuracion", "settings"},
            {"ajustes", "settings"}, {"galeria", "photos"}, {"fotos", "photos"}, {"tik tok", "tiktok"}, {"mercado libre", "mercado libre"},
    };

    private static String plano(String s) { return sinTildes(s.toLowerCase(Locale.ROOT)).replaceAll("[^a-z0-9]", ""); }

    /** Busca una app instalada por su nombre (o un apodo) y la abre. Devuelve su nombre o null. */
    static String abrirAppPorNombre(Activity a, String nombre) {
        PackageManager pm = a.getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN); main.addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
        String buscado = plano(nombre), alias = null;
        for (String[] al : ALIAS) if (buscado.equals(plano(al[0]))) alias = plano(al[1]);
        ResolveInfo mejor = null; int puntos = 0;
        for (ResolveInfo r : apps) {
            String et = plano(String.valueOf(r.loadLabel(pm))), pk = r.activityInfo.packageName.toLowerCase(Locale.ROOT);
            int p = 0;
            if (et.equals(buscado) || (alias != null && et.equals(alias))) p = 100;
            else if (et.startsWith(buscado) || (alias != null && et.startsWith(alias))) p = 80;
            else if (buscado.length() >= 3 && et.contains(buscado)) p = 60;
            else if (alias != null && (et.contains(alias) || pk.contains(alias))) p = 55;
            else if (buscado.length() >= 4 && pk.contains(buscado)) p = 40;
            if (pk.equals(a.getPackageName())) p = 0;
            if (p > puntos) { puntos = p; mejor = r; }
        }
        if (mejor == null) return null;
        Intent i = pm.getLaunchIntentForPackage(mejor.activityInfo.packageName);
        if (i == null) return null;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return abrir(a, i) ? String.valueOf(mejor.loadLabel(pm)) : null;
    }

    /** Numero del contacto que mas se parece al nombre (necesita permiso de contactos). */
    static String buscarNumero(Context c, String nombre) {
        String buscado = plano(nombre);
        String mejor = null; int puntos = 0;
        try (Cursor cur = c.getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) {
            if (cur == null) return null;
            while (cur.moveToNext()) {
                String nom = cur.getString(0), num = cur.getString(1);
                if (nom == null || num == null) continue;
                String n = plano(nom);
                String primero = plano(nom.trim().split(" ")[0]);
                int p = 0;
                if (n.equals(buscado)) p = 100;
                else if (primero.equals(buscado)) p = 90;
                else if (n.startsWith(buscado)) p = 70;
                else if (buscado.length() >= 3 && n.contains(buscado)) p = 50;
                if (p > puntos) { puntos = p; mejor = num; }
            }
        } catch (Exception ignored) { }
        return mejor;
    }

    /** Numero en formato internacional sin el "+" (lo que pide WhatsApp). */
    static String internacional(Context c, String num) {
        String pais = "ar";
        try {
            TelephonyManager tm = (TelephonyManager) c.getSystemService(Context.TELEPHONY_SERVICE);
            String iso = tm.getSimCountryIso();
            if (iso == null || iso.isEmpty()) iso = tm.getNetworkCountryIso();
            if (iso != null && !iso.isEmpty()) pais = iso;
        } catch (Exception ignored) { }
        String e = null;
        try { e = PhoneNumberUtils.formatNumberToE164(num, pais.toUpperCase(Locale.ROOT)); } catch (Exception ignored) { }
        String d = (e != null ? e : num).replaceAll("[^0-9]", "");
        // Argentina: los celulares en WhatsApp van con 549 + codigo de area + numero (sin el 15)
        if (d.startsWith("54") && !d.startsWith("549") && d.length() == 12) d = "549" + d.substring(2);
        return d;
    }

    static boolean linterna(Context c, boolean prender) {
        try {
            CameraManager cm = (CameraManager) c.getSystemService(Context.CAMERA_SERVICE);
            for (String id : cm.getCameraIdList()) {
                Boolean f = cm.getCameraCharacteristics(id).get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                if (f != null && f) { cm.setTorchMode(id, prender); linterna = prender; return true; }
            }
        } catch (Exception ignored) { }
        return false;
    }
}
