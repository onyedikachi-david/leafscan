package org.leafscan.camera;

import android.annotation.SuppressLint;
import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.ImageFormat;
import android.graphics.Matrix;
import android.graphics.SurfaceTexture;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CameraMetadata;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.TotalCaptureResult;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.media.Image;
import android.media.ImageReader;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Log;
import android.util.Size;
import android.view.Surface;
import android.view.TextureView;
import android.view.WindowManager;
import android.widget.FrameLayout;

import java.io.File;
import java.io.FileOutputStream;
import java.nio.ByteBuffer;
import java.util.Arrays;
import java.util.Collections;
import java.util.Comparator;
import java.util.function.BiConsumer;

/**
 * Native Android Camera2 live viewfinder for Leafscan.
 * Zero third-party dependencies — compiles cleanly against android.jar (API 26+).
 */
public final class LeafscanCameraView extends FrameLayout implements TextureView.SurfaceTextureListener {
    private static final String TAG = "LeafscanCamera";

    private final TextureView textureView;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final BiConsumer<String, String> emitter;

    private HandlerThread bgThread;
    private Handler bgHandler;

    private CameraDevice cameraDevice;
    private CameraCaptureSession captureSession;
    private CaptureRequest.Builder previewRequestBuilder;
    private ImageReader imageReader;

    private String cameraId;
    private int sensorOrientation = 90;
    private Size previewSize = new Size(1920, 1080);
    private Size captureSize = new Size(2048, 1536);

    private String flashMode = "off"; // "off" | "auto" | "on" | "torch"
    private boolean hdMode = true;
    private volatile boolean destroyed = false;
    private volatile boolean capturing = false;

    public LeafscanCameraView(Context context, BiConsumer<String, String> emitter) {
        super(context);
        this.emitter = emitter;
        setBackgroundColor(Color.BLACK);

        textureView = new TextureView(context);
        textureView.setLayoutParams(new LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT));
        textureView.setSurfaceTextureListener(this);
        addView(textureView);

        startBgThread();
    }

    public void setFlashMode(String mode) {
        String normalized = mode == null ? "off" : mode.toLowerCase();
        if (!normalized.equals("off") && !normalized.equals("auto") && !normalized.equals("on") && !normalized.equals("torch")) {
            normalized = "off";
        }
        this.flashMode = normalized;
        applyPreviewSettings();
    }

    public void setHdMode(boolean hd) {
        this.hdMode = hd;
    }

    public void triggerCapture() {
        if (destroyed || capturing) return;
        if (cameraDevice == null || captureSession == null || imageReader == null) {
            emitEvent("error", "{\"message\":\"Camera is still initializing\"}");
            return;
        }
        capturing = true;
        try {
            CaptureRequest.Builder builder = cameraDevice.createCaptureRequest(CameraDevice.TEMPLATE_STILL_CAPTURE);
            builder.addTarget(imageReader.getSurface());
            builder.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
            builder.set(CaptureRequest.JPEG_QUALITY, (byte) (hdMode ? 94 : 84));
            applyFlashToBuilder(builder, true);
            builder.set(CaptureRequest.JPEG_ORIENTATION, getJpegOrientation());

            captureSession.capture(builder.build(), new CameraCaptureSession.CaptureCallback() {
                @Override
                public void onCaptureCompleted(CameraCaptureSession session, CaptureRequest request, TotalCaptureResult result) {
                    // ImageReader listener delivers the JPEG bytes and clears capturing flag.
                }
            }, bgHandler);
        } catch (Exception e) {
            capturing = false;
            Log.e(TAG, "Capture failed", e);
            emitEvent("error", "{\"message\":" + jsonString("Capture failed: " + e.getMessage()) + "}");
        }
    }

    public void destroyView() {
        if (destroyed) return;
        destroyed = true;
        closeCamera();
        stopBgThread();
    }

    @Override
    protected void onDetachedFromWindow() {
        super.onDetachedFromWindow();
        closeCamera();
    }

    @Override
    public void onSurfaceTextureAvailable(SurfaceTexture surface, int width, int height) {
        if (destroyed) return;
        openCamera(width, height);
    }

    @Override
    public void onSurfaceTextureSizeChanged(SurfaceTexture surface, int width, int height) {
        configureTransform(width, height);
    }

    @Override
    public boolean onSurfaceTextureDestroyed(SurfaceTexture surface) {
        closeCamera();
        return true;
    }

    @Override
    public void onSurfaceTextureUpdated(SurfaceTexture surface) {
        // Live preview frame rendered at 60 FPS
    }

    private void startBgThread() {
        if (bgThread != null) return;
        bgThread = new HandlerThread("LeafscanCameraBg");
        bgThread.start();
        bgHandler = new Handler(bgThread.getLooper());
    }

    private void stopBgThread() {
        if (bgThread == null) return;
        bgThread.quitSafely();
        try {
            bgThread.join(500);
        } catch (InterruptedException ignored) {
            Thread.currentThread().interrupt();
        }
        bgThread = null;
        bgHandler = null;
    }

    @SuppressLint("MissingPermission")
    private void openCamera(int viewWidth, int viewHeight) {
        if (destroyed) return;
        try {
            CameraManager manager = (CameraManager) getContext().getSystemService(Context.CAMERA_SERVICE);
            if (manager == null) {
                emitEvent("error", "{\"message\":\"Camera service unavailable\"}");
                return;
            }
            chooseCamera(manager, viewWidth, viewHeight);
            if (cameraId == null) {
                emitEvent("error", "{\"message\":\"No rear camera found\"}");
                return;
            }

            if (imageReader != null) {
                imageReader.close();
            }
            imageReader = ImageReader.newInstance(captureSize.getWidth(), captureSize.getHeight(), ImageFormat.JPEG, 2);
            imageReader.setOnImageAvailableListener(this::onImageAvailable, bgHandler);

            configureTransform(viewWidth, viewHeight);

            manager.openCamera(cameraId, new CameraDevice.StateCallback() {
                @Override
                public void onOpened(CameraDevice camera) {
                    if (destroyed) {
                        camera.close();
                        return;
                    }
                    cameraDevice = camera;
                    createPreviewSession();
                }

                @Override
                public void onDisconnected(CameraDevice camera) {
                    camera.close();
                    cameraDevice = null;
                }

                @Override
                public void onError(CameraDevice camera, int error) {
                    camera.close();
                    cameraDevice = null;
                    emitEvent("error", "{\"message\":\"Camera error (" + error + ")\"}");
                }
            }, bgHandler);
        } catch (SecurityException se) {
            emitEvent("error", "{\"code\":\"EACCES\",\"message\":\"Camera permission required\"}");
        } catch (Exception e) {
            Log.e(TAG, "openCamera failed", e);
            emitEvent("error", "{\"message\":" + jsonString("Could not open camera: " + e.getMessage()) + "}");
        }
    }

    private void chooseCamera(CameraManager manager, int viewWidth, int viewHeight) throws CameraAccessException {
        String fallbackId = null;
        for (String id : manager.getCameraIdList()) {
            CameraCharacteristics chars = manager.getCameraCharacteristics(id);
            Integer facing = chars.get(CameraCharacteristics.LENS_FACING);
            if (fallbackId == null) fallbackId = id;
            if (facing != null && facing == CameraCharacteristics.LENS_FACING_BACK) {
                cameraId = id;
                break;
            }
        }
        if (cameraId == null) cameraId = fallbackId;
        if (cameraId == null) return;

        CameraCharacteristics chars = manager.getCameraCharacteristics(cameraId);
        Integer orient = chars.get(CameraCharacteristics.SENSOR_ORIENTATION);
        sensorOrientation = orient != null ? orient : 90;

        StreamConfigurationMap map = chars.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP);
        if (map == null) return;

        Size[] jpegSizes = map.getOutputSizes(ImageFormat.JPEG);
        if (jpegSizes != null && jpegSizes.length > 0) {
            captureSize = pickBestSize(jpegSizes, 2400, 1800, 4.0 / 3.0);
        }

        Size[] previewSizes = map.getOutputSizes(SurfaceTexture.class);
        if (previewSizes != null && previewSizes.length > 0) {
            double targetRatio = viewHeight > 0 && viewWidth > 0
                    ? Math.max(viewWidth, viewHeight) / (double) Math.min(viewWidth, viewHeight)
                    : 4.0 / 3.0;
            previewSize = pickBestSize(previewSizes, 1920, 1440, targetRatio);
        }
    }

    private static Size pickBestSize(Size[] sizes, int maxW, int maxH, double targetRatio) {
        Size best = null;
        double bestScore = Double.MAX_VALUE;
        for (Size s : sizes) {
            int w = Math.max(s.getWidth(), s.getHeight());
            int h = Math.min(s.getWidth(), s.getHeight());
            if (w > maxW || h > maxH) continue;
            if (w < 640 || h < 480) continue;
            double ratioDiff = Math.abs((w / (double) h) - targetRatio);
            double resBonus = 1.0 - (w * (double) h) / (maxW * (double) maxH);
            double score = ratioDiff * 4.0 + resBonus;
            if (score < bestScore) {
                bestScore = score;
                best = s;
            }
        }
        if (best != null) return best;
        return Collections.max(Arrays.asList(sizes), Comparator.comparingLong(s -> (long) s.getWidth() * s.getHeight()));
    }

    private void createPreviewSession() {
        if (destroyed || cameraDevice == null || !textureView.isAvailable()) return;
        try {
            SurfaceTexture texture = textureView.getSurfaceTexture();
            if (texture == null) return;
            texture.setDefaultBufferSize(previewSize.getWidth(), previewSize.getHeight());
            Surface previewSurface = new Surface(texture);

            previewRequestBuilder = cameraDevice.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
            previewRequestBuilder.addTarget(previewSurface);
            previewRequestBuilder.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
            applyFlashToBuilder(previewRequestBuilder, false);

            cameraDevice.createCaptureSession(
                    Arrays.asList(previewSurface, imageReader.getSurface()),
                    new CameraCaptureSession.StateCallback() {
                        @Override
                        public void onConfigured(CameraCaptureSession session) {
                            if (destroyed || cameraDevice == null) {
                                session.close();
                                return;
                            }
                            captureSession = session;
                            applyPreviewSettings();
                            emitEvent("ready", "{\"width\":" + previewSize.getWidth() + ",\"height\":" + previewSize.getHeight() + "}");
                        }

                        @Override
                        public void onConfigureFailed(CameraCaptureSession session) {
                            emitEvent("error", "{\"message\":\"Camera preview session failed\"}");
                        }
                    },
                    bgHandler
            );
        } catch (Exception e) {
            Log.e(TAG, "createPreviewSession failed", e);
            emitEvent("error", "{\"message\":" + jsonString("Preview error: " + e.getMessage()) + "}");
        }
    }

    private void applyFlashToBuilder(CaptureRequest.Builder builder, boolean forCapture) {
        if ("torch".equals(flashMode)) {
            builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON);
            builder.set(CaptureRequest.FLASH_MODE, CaptureRequest.FLASH_MODE_TORCH);
        } else if ("on".equals(flashMode)) {
            builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON_ALWAYS_FLASH);
            builder.set(CaptureRequest.FLASH_MODE, forCapture ? CaptureRequest.FLASH_MODE_SINGLE : CaptureRequest.FLASH_MODE_OFF);
        } else if ("auto".equals(flashMode)) {
            builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON_AUTO_FLASH);
            builder.set(CaptureRequest.FLASH_MODE, CaptureRequest.FLASH_MODE_OFF);
        } else {
            builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON);
            builder.set(CaptureRequest.FLASH_MODE, CaptureRequest.FLASH_MODE_OFF);
        }
    }

    private void applyPreviewSettings() {
        if (destroyed || captureSession == null || previewRequestBuilder == null) return;
        try {
            previewRequestBuilder.set(CaptureRequest.CONTROL_MODE, CameraMetadata.CONTROL_MODE_AUTO);
            previewRequestBuilder.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_PICTURE);
            applyFlashToBuilder(previewRequestBuilder, false);
            captureSession.setRepeatingRequest(previewRequestBuilder.build(), null, bgHandler);
        } catch (Exception e) {
            Log.w(TAG, "applyPreviewSettings failed", e);
        }
    }

    private int getDisplayRotationDegrees() {
        try {
            WindowManager wm = (WindowManager) getContext().getSystemService(Context.WINDOW_SERVICE);
            if (wm == null) return 0;
            int rot = wm.getDefaultDisplay().getRotation();
            switch (rot) {
                case Surface.ROTATION_90: return 90;
                case Surface.ROTATION_180: return 180;
                case Surface.ROTATION_270: return 270;
                default: return 0;
            }
        } catch (Exception e) {
            return 0;
        }
    }

    private int getJpegOrientation() {
        int deviceDegrees = getDisplayRotationDegrees();
        return (sensorOrientation - deviceDegrees + 360) % 360;
    }

    private void configureTransform(int viewWidth, int viewHeight) {
        if (viewWidth <= 0 || viewHeight <= 0 || previewSize == null) return;
        mainHandler.post(() -> {
            if (destroyed) return;
            Matrix matrix = new Matrix();
            float vw = viewWidth;
            float vh = viewHeight;
            int rotation = getDisplayRotationDegrees();
            boolean swapped = (sensorOrientation == 90 || sensorOrientation == 270);
            float bufW = swapped ? previewSize.getHeight() : previewSize.getWidth();
            float bufH = swapped ? previewSize.getWidth() : previewSize.getHeight();
            if (rotation == 90 || rotation == 270) {
                float tmp = bufW;
                bufW = bufH;
                bufH = tmp;
            }
            // Center-crop scale so preview fills the viewfinder cleanly without stretching
            float scaleX = vw / bufW;
            float scaleY = vh / bufH;
            float scale = Math.max(scaleX, scaleY);
            float scaledW = bufW * scale;
            float scaledH = bufH * scale;
            matrix.setScale(scaledW / vw, scaledH / vh, vw / 2f, vh / 2f);
            if (rotation == 90 || rotation == 270) {
                matrix.postRotate(rotation == 90 ? 270f : 90f, vw / 2f, vh / 2f);
            } else if (rotation == 180) {
                matrix.postRotate(180f, vw / 2f, vh / 2f);
            }
            textureView.setTransform(matrix);
        });
    }

    private void onImageAvailable(ImageReader reader) {
        Image image = null;
        try {
            image = reader.acquireLatestImage();
            if (image == null) {
                capturing = false;
                return;
            }
            ByteBuffer buffer = image.getPlanes()[0].getBuffer();
            byte[] bytes = new byte[buffer.remaining()];
            buffer.get(bytes);
            image.close();
            image = null;

            Bitmap decoded = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
            if (decoded == null) {
                capturing = false;
                emitEvent("error", "{\"message\":\"Could not decode captured photo\"}");
                return;
            }

            // Ensure upright orientation if camera HAL ignored JPEG_ORIENTATION
            Bitmap upright = decoded;
            if (decoded.getWidth() > decoded.getHeight() && (getDisplayRotationDegrees() == 0 || getDisplayRotationDegrees() == 180)) {
                Matrix m = new Matrix();
                m.postRotate(getJpegOrientation());
                upright = Bitmap.createBitmap(decoded, 0, 0, decoded.getWidth(), decoded.getHeight(), m, true);
                if (upright != decoded) decoded.recycle();
            }

            int maxDim = hdMode ? 2048 : 1440;
            int w = upright.getWidth();
            int h = upright.getHeight();
            Bitmap finalBmp = upright;
            if (Math.max(w, h) > maxDim) {
                float ratio = maxDim / (float) Math.max(w, h);
                int nw = Math.max(1, Math.round(w * ratio));
                int nh = Math.max(1, Math.round(h * ratio));
                finalBmp = Bitmap.createScaledBitmap(upright, nw, nh, true);
                if (finalBmp != upright) upright.recycle();
                w = nw;
                h = nh;
            }

            File outFile = new File(getContext().getCacheDir(), "leafscan_cap_" + System.currentTimeMillis() + ".jpg");
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                finalBmp.compress(Bitmap.CompressFormat.JPEG, hdMode ? 92 : 84, fos);
            }
            finalBmp.recycle();

            capturing = false;
            emitEvent(
                    "captured",
                    "{\"path\":" + jsonString(outFile.getAbsolutePath()) + ",\"width\":" + w + ",\"height\":" + h + "}"
            );
        } catch (Exception e) {
            capturing = false;
            Log.e(TAG, "Failed saving capture", e);
            emitEvent("error", "{\"message\":" + jsonString("Failed to save capture: " + e.getMessage()) + "}");
        } finally {
            if (image != null) {
                image.close();
            }
        }
    }

    private void closeCamera() {
        try {
            if (captureSession != null) {
                captureSession.close();
                captureSession = null;
            }
        } catch (Exception ignored) {}
        try {
            if (cameraDevice != null) {
                cameraDevice.close();
                cameraDevice = null;
            }
        } catch (Exception ignored) {}
        try {
            if (imageReader != null) {
                imageReader.close();
                imageReader = null;
            }
        } catch (Exception ignored) {}
        capturing = false;
    }

    private void emitEvent(String name, String jsonPayload) {
        if (destroyed || emitter == null) return;
        try {
            emitter.accept(name, jsonPayload);
        } catch (Exception e) {
            Log.w(TAG, "Event emit failed", e);
        }
    }

    private static String jsonString(String raw) {
        if (raw == null) return "\"\"";
        StringBuilder sb = new StringBuilder(raw.length() + 2);
        sb.append('"');
        for (int i = 0; i < raw.length(); i++) {
            char c = raw.charAt(i);
            if (c == '"' || c == '\\') sb.append('\\').append(c);
            else if (c == '\n') sb.append("\\n");
            else if (c == '\r') sb.append("\\r");
            else if (c < 0x20) sb.append(' ');
            else sb.append(c);
        }
        sb.append('"');
        return sb.toString();
    }
}
