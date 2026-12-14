package com.tadi.mascota;

import android.annotation.SuppressLint;
import android.content.ContentValues;
import android.graphics.Rect;
import android.media.Image;
import android.os.Build;
import android.provider.MediaStore;

import androidx.camera.core.CameraSelector;
import androidx.camera.core.ImageAnalysis;
import androidx.camera.core.ImageCapture;
import androidx.camera.core.ImageCaptureException;
import androidx.camera.core.ImageProxy;
import androidx.camera.core.UseCase;
import androidx.camera.lifecycle.ProcessCameraProvider;

import com.google.common.util.concurrent.ListenableFuture;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.face.Face;
import com.google.mlkit.vision.face.FaceDetection;
import com.google.mlkit.vision.face.FaceDetector;
import com.google.mlkit.vision.face.FaceDetectorOptions;

import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** La camara de Tadi: te mira (reconoce tu cara sin internet) y saca fotos que se guardan en la galeria. */
public class Camara {
    public interface Listo { void ok(boolean bien, String dato); }

    private final MainActivity act;
    private ProcessCameraProvider prov;
    private ImageCapture cap;
    private ImageAnalysis ana;
    private FaceDetector det;
    private final ExecutorService hilo = Executors.newSingleThreadExecutor();
    private boolean mirar = false, trasera = false;
    private long ultDet = 0;
    private volatile boolean ocupado = false;

    Camara(MainActivity a) { act = a; }

    private void conProveedor(Runnable r) {
        if (prov != null) { r.run(); return; }
        final ListenableFuture<ProcessCameraProvider> f = ProcessCameraProvider.getInstance(act);
        f.addListener(() -> {
            try { prov = f.get(); r.run(); } catch (Exception e) { MainActivity.enviar("__onCamaraError", JSONObject.quote(String.valueOf(e.getMessage()))); }
        }, androidx.core.content.ContextCompat.getMainExecutor(act));
    }

    /** Prende o apaga el modo "te miro". */
    void mirar(boolean si) {
        mirar = si;
        if (si) trasera = false;
        conProveedor(this::enlazar);
    }

    /** Prepara la camara para una foto (frontal o trasera). */
    void prepararFoto(boolean deAtras, Runnable listo) {
        trasera = deAtras;
        conProveedor(() -> { enlazar(); if (listo != null) listo.run(); });
    }

    private void enlazar() {
        try {
            prov.unbindAll();
            List<UseCase> uc = new ArrayList<>();
            cap = new ImageCapture.Builder().setCaptureMode(ImageCapture.CAPTURE_MODE_MINIMIZE_LATENCY).build();
            uc.add(cap);
            if (mirar && !trasera) {
                if (det == null) {
                    det = FaceDetection.getClient(new FaceDetectorOptions.Builder()
                            .setPerformanceMode(FaceDetectorOptions.PERFORMANCE_MODE_FAST)
                            .setClassificationMode(FaceDetectorOptions.CLASSIFICATION_MODE_ALL)
                            .setMinFaceSize(0.12f)
                            .build());
                }
                ana = new ImageAnalysis.Builder().setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST).build();
                ana.setAnalyzer(hilo, this::analizar);
                uc.add(ana);
            }
            CameraSelector sel = trasera ? CameraSelector.DEFAULT_BACK_CAMERA : CameraSelector.DEFAULT_FRONT_CAMERA;
            prov.bindToLifecycle(act, sel, uc.toArray(new UseCase[0]));
        } catch (Exception e) {
            MainActivity.enviar("__onCamaraError", JSONObject.quote(String.valueOf(e.getMessage())));
        }
    }

    @SuppressLint("UnsafeOptInUsageError")
    private void analizar(ImageProxy img) {
        long ahora = System.currentTimeMillis();
        Image media = img.getImage();
        if (media == null || ocupado || ahora - ultDet < 160) { img.close(); return; }
        ultDet = ahora;
        ocupado = true;
        final int rot = img.getImageInfo().getRotationDegrees();
        final int w = rot % 180 == 0 ? img.getWidth() : img.getHeight();
        final int h = rot % 180 == 0 ? img.getHeight() : img.getWidth();
        det.process(InputImage.fromMediaImage(media, rot))
                .addOnSuccessListener(caras -> {
                    JSONObject o = new JSONObject();
                    try {
                        Face mejor = null;
                        for (Face f : caras) if (mejor == null || f.getBoundingBox().width() > mejor.getBoundingBox().width()) mejor = f;
                        o.put("hay", mejor != null);
                        if (mejor != null) {
                            Rect r = mejor.getBoundingBox();
                            o.put("x", r.centerX() / (double) w);
                            o.put("y", r.centerY() / (double) h);
                            o.put("tam", r.width() / (double) w);
                            Float s = mejor.getSmilingProbability();
                            o.put("sonrisa", s == null ? -1 : s);
                            Float oi = mejor.getLeftEyeOpenProbability(), od = mejor.getRightEyeOpenProbability();
                            o.put("ojos", (oi == null || od == null) ? -1 : (oi + od) / 2);
                            o.put("n", caras.size());
                        }
                    } catch (Exception ignored) { }
                    MainActivity.enviar("__onCara", o.toString());
                })
                .addOnCompleteListener(t -> { ocupado = false; img.close(); });
    }

    void sacarFoto(Listo l) {
        if (cap == null) { l.ok(false, "camara apagada"); return; }
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Images.Media.DISPLAY_NAME, "Tadi_" + System.currentTimeMillis());
        cv.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
        if (Build.VERSION.SDK_INT >= 29) cv.put(MediaStore.Images.Media.RELATIVE_PATH, "Pictures/Tadi");
        ImageCapture.Metadata md = new ImageCapture.Metadata();
        md.setReversedHorizontal(!trasera);           // selfie como en un espejo
        ImageCapture.OutputFileOptions op = new ImageCapture.OutputFileOptions.Builder(
                act.getContentResolver(), MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv).setMetadata(md).build();
        cap.takePicture(op, androidx.core.content.ContextCompat.getMainExecutor(act), new ImageCapture.OnImageSavedCallback() {
            @Override
            public void onImageSaved(ImageCapture.OutputFileResults res) {
                l.ok(true, String.valueOf(res.getSavedUri()));
                terminarFoto();
            }

            @Override
            public void onError(ImageCaptureException e) {
                l.ok(false, String.valueOf(e.getMessage()));
                terminarFoto();
            }
        });
    }

    private void terminarFoto() {
        if (trasera || !mirar) {                      // vuelve a como estaba
            trasera = false;
            if (mirar) enlazar(); else apagar();
        }
    }

    void apagar() {
        mirar = false;
        if (prov != null) prov.unbindAll();
        cap = null;
    }
}
