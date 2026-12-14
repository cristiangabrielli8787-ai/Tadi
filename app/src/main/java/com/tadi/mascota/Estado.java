package com.tadi.mascota;

import android.content.Context;
import android.content.SharedPreferences;

/** Lo que comparten la app, el widget y el servicio de notificaciones. */
public class Estado {
    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("tadi_widget", Context.MODE_PRIVATE);
    }
}
