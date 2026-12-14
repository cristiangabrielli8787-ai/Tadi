package com.tadi.mascota;

import com.google.common.util.concurrent.FutureCallback;
import com.google.common.util.concurrent.Futures;
import com.google.common.util.concurrent.ListenableFuture;
import com.google.firebase.ai.FirebaseAI;
import com.google.firebase.ai.GenerativeModel;
import com.google.firebase.ai.java.GenerativeModelFutures;
import com.google.firebase.ai.type.Content;
import com.google.firebase.ai.type.GenerateContentResponse;
import com.google.firebase.ai.type.GenerativeBackend;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.concurrent.Executor;
import java.util.concurrent.Executors;

/** La IA de Tadi a traves de Firebase AI Logic (Gemini Developer API). El usuario no pone ninguna clave. */
public class IA {
    public interface Resp { void listo(int status, String texto); }

    private static final Executor EX = Executors.newSingleThreadExecutor();

    static void preguntar(String modelo, String sistema, String historialJson, final Resp r) {
        try {
            GenerativeModel gm = FirebaseAI.getInstance(GenerativeBackend.googleAI())
                    .generativeModel(modelo, null, null, null, null,
                            new Content.Builder().addText(sistema).build());
            GenerativeModelFutures m = GenerativeModelFutures.from(gm);
            JSONArray h = new JSONArray(historialJson);
            Content[] cs = new Content[h.length()];
            for (int i = 0; i < h.length(); i++) {
                JSONObject o = h.getJSONObject(i);
                Content.Builder b = new Content.Builder();
                b.setRole("u".equals(o.optString("r")) ? "user" : "model");
                b.addText(o.optString("x"));
                cs[i] = b.build();
            }
            if (cs.length == 0) { r.listo(400, "sin mensajes"); return; }
            ListenableFuture<GenerateContentResponse> f = m.generateContent(cs[0], java.util.Arrays.copyOfRange(cs, 1, cs.length));
            Futures.addCallback(f, new FutureCallback<GenerateContentResponse>() {
                @Override
                public void onSuccess(GenerateContentResponse res) {
                    String t = res.getText();
                    r.listo(200, t == null ? "" : t.trim());
                }

                @Override
                public void onFailure(Throwable e) {
                    r.listo(codigo(e), String.valueOf(e));
                }
            }, EX);
        } catch (Throwable e) {
            r.listo(codigo(e), String.valueOf(e));
        }
    }

    static int codigo(Throwable e) {
        String s = (e.getClass().getSimpleName() + " " + e.getMessage()).toLowerCase();
        if (s.contains("quota") || s.contains("429") || s.contains("resource_exhausted")) return 429;
        if (s.contains("not found") || s.contains("404") || s.contains("notfound")) return 404;
        if (s.contains("permission") || s.contains("403") || s.contains("api has not been") || s.contains("disabled")) return 403;
        if (s.contains("unable to resolve host") || s.contains("network") || s.contains("timeout")) return 0;
        return 500;
    }
}
