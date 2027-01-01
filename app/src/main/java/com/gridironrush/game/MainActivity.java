package com.gridironrush.game;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.util.Log;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;

/** Shows the game, which lives in assets/game, full screen. */
public class MainActivity extends Activity {
    private static final int PICK_PICTURE = 1;
    private static final int LARGEST_PICTURE = 30_000_000;

    private WebView web;
    private ValueCallback<Uri[]> picked;
    private boolean loaded;

    // These outlive a restart of the screen.
    private static MainActivity current;
    private static String waiting; // the chosen picture, until the page has saved it

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        current = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.setBackgroundColor(0xFF10131C);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true); // saved progress
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        web.addJavascriptInterface(new Object() {
            @JavascriptInterface
            public void pictureDone() {
                runOnUiThread(() -> waiting = null);
            }
        }, "gridironApp");
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onConsoleMessage(ConsoleMessage m) {
                boolean error = m.messageLevel() == ConsoleMessage.MessageLevel.ERROR;
                Log.println(error ? Log.ERROR : Log.INFO, "GridironRush", m.message());
                return true;
            }

            // Lets the player choose a helmet picture. Needs no permission: the
            // app only ever sees the one file that was chosen.
            @Override
            @SuppressWarnings("deprecation")
            public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (picked != null) picked.onReceiveValue(null);
                picked = callback;
                try {
                    startActivityForResult(params.createIntent(), PICK_PICTURE);
                    return true;
                } catch (ActivityNotFoundException e) {
                    picked = null;
                    return false;
                }
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageFinished(WebView view, String url) {
                loaded = true;
                handOver();
            }
        });
        setContentView(web);
        web.loadUrl("file:///android_asset/game/index.html");
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) {
            web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                    | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                    | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                    | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("gridironBack()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_PICTURE) return;
        // The page gets the picture from handOver, which also works when Android
        // restarts this screen before, during or after the choice.
        if (picked != null) picked.onReceiveValue(null);
        picked = null;
        if (result == RESULT_OK && data != null && data.getData() != null) bring(data.getData());
    }

    /** Reads the chosen picture and gives it to whichever screen is open by then. */
    private void bring(Uri uri) {
        new Thread(() -> {
            try (InputStream in = getContentResolver().openInputStream(uri)) {
                if (in == null) return;
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] part = new byte[65536];
                for (int n; (n = in.read(part)) > 0; ) {
                    out.write(part, 0, n);
                    if (out.size() > LARGEST_PICTURE) return;
                }
                String picture = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP);
                runOnUiThread(() -> {
                    waiting = picture;
                    if (current != null) current.handOver();
                });
            } catch (IOException | SecurityException e) {
                Log.w("GridironRush", "Could not read the picture", e);
            }
        }).start();
    }

    private void handOver() {
        if (!loaded || waiting == null) return;
        // The page may still be starting, so it also looks for this when it is ready.
        web.evaluateJavascript("globalThis.pickedPicture = '" + waiting + "';"
                + "globalThis.gridironPicture && gridironPicture()", null);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        loaded = false;
        if (current == this) current = null;
        web.destroy();
        super.onDestroy();
    }
}
