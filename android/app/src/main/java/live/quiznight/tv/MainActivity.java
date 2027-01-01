package live.quiznight.tv;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.os.Build;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.speech.tts.Voice;
import android.util.Log;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Set;

public class MainActivity extends Activity {

    private static final String TAG = "QuizNight";
    private static final int PORT = 8080;

    private WebView web;
    private GameServer server;
    private TextToSpeech tts;
    private WebUpdater updater;
    private volatile boolean bootOk;
    private long lastCheck;
    private final android.os.Handler ui = new android.os.Handler(android.os.Looper.getMainLooper());
    private static final long CHECK_EVERY_MS = 6 * 3600 * 1000L;
    private volatile boolean ttsReady;
    private volatile List<Voice> englishVoices = new ArrayList<>();   // replaced as a whole, never edited: the page reads it from another thread

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        updater = new WebUpdater(this, msg -> Log.i(TAG, msg));
        server = new GameServer(PORT, path -> updater.open(path), true);
        server.setLogger(msg -> Log.i(TAG, msg));
        try {
            server.start();
        } catch (Exception e) {
            Log.e(TAG, "Server failed to start", e);
        }

        tts = new TextToSpeech(this, status -> {
            if (status == TextToSpeech.SUCCESS) {
                pickVoices(null);
                ttsReady = true;
            }
        });
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { notifyDone(id); }
            @Override public void onError(String id) { notifyDone(id); }
            @Override public void onStop(String id, boolean interrupted) { notifyDone(id); }
        });

        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setCacheMode(WebSettings.LOAD_NO_CACHE);
        s.setLoadWithOverviewMode(false);
        s.setUseWideViewPort(false);
        s.setSupportZoom(false);
        s.setTextZoom(100);
        WebView.setWebContentsDebuggingEnabled(true);
        web.setBackgroundColor(0xFF070B24);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i(TAG, "js: " + m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.requestFocus();
        hideSystemUi();
        web.loadUrl("http://127.0.0.1:" + PORT + "/tv/index.html");
        startWatchdog();
        checkForUpdate();
    }

    // ---------------------------------------------------------------- game updates (see WebUpdater)
    /** A freshly switched version must call Native.bootOk() soon, or we go back to the previous files. */
    private void startWatchdog() {
        if (!updater.isTrial()) return;
        ui.postDelayed(() -> {
            if (!bootOk && updater.isTrial()) { updater.rollback(); if (web != null) web.reload(); }
        }, 30000);
    }

    private void checkForUpdate() {
        lastCheck = System.currentTimeMillis();
        int code = 0;
        try { code = getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception ignored) { }
        updater.checkAsync(code, (ver, n) -> runOnUiThread(this::offerUpdate));
    }

    /** Asks the page whether this is a quiet moment (start screen / empty lobby); if so, switch and reload now. */
    private void offerUpdate() {
        if (web == null || !updater.hasPending()) return;
        web.evaluateJavascript("window.onUpdateReady ? onUpdateReady() : false", v -> {
            if ("true".equals(v) && updater.applyPending()) { bootOk = false; startWatchdog(); web.reload(); }
        });
    }

    private void hideSystemUi() {
        web.setSystemUiVisibility(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private String voiceLang = "en";   // "en" or "pt" (European Portuguese), chosen in the game's Settings

    private void pickVoices(String preferredName) {
        final boolean pt = "pt".equals(voiceLang);
        final Locale fallback = pt ? new Locale("pt", "PT") : Locale.UK;
        try {
            List<Voice> found = new ArrayList<>();
            Set<Voice> voices = tts.getVoices();
            if (voices != null) {
                for (Voice v : voices) {
                    Locale l = v.getLocale();
                    if (l != null && voiceLang.equals(l.getLanguage()) && v.getName().contains("-x-")
                            && (!pt || "PT".equals(l.getCountry()))   // Portugal, not Brazil
                            && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)) {
                        found.add(v);
                    }
                }
            }
            Collections.sort(found, (a, b) -> a.getName().compareTo(b.getName()));
            englishVoices = found;
            Voice best = null;
            int bestScore = -1;
            for (Voice v : englishVoices) {
                // Google's "-network" voices are far more natural (they fall back to the local voice offline)
                int score = v.getQuality();
                if (v.isNetworkConnectionRequired()) score += 60;
                if ("GB".equals(v.getLocale().getCountry())) score += 30;
                else if ("US".equals(v.getLocale().getCountry())) score += 20;
                if (v.getName().startsWith("en-gb-x-rjs")) score += 25; // warm British male: suits a quiz host
                if (preferredName != null && preferredName.equals(v.getName())) score += 10000;
                if (score > bestScore) { bestScore = score; best = v; }
            }
            for (Voice v : englishVoices) Log.i(TAG, "voice " + v.getName() + " q=" + v.getQuality() + " net=" + v.isNetworkConnectionRequired() + " feat=" + v.getFeatures());
            Log.i(TAG, "voice chosen: " + (best == null ? "none" : best.getName()));
            if (best != null) tts.setVoice(best);
            else tts.setLanguage(fallback);
        } catch (Exception e) {
            Log.w(TAG, "voice selection failed", e);
            tts.setLanguage(fallback);
        }
    }

    private void notifyDone(String id) {
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript("window.Voice && Voice._done(" + GameServer.jsonString(id) + ")", null);
        });
    }

    private static String localIp() {
        String fallback = null;
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                String name = ni.getName().toLowerCase(Locale.ROOT);
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress()) {
                        String ip = a.getHostAddress();
                        if (name.startsWith("wlan") || name.startsWith("eth")) return ip;
                        if (fallback == null && a.isSiteLocalAddress()) fallback = ip;
                    }
                }
            }
        } catch (Exception ignored) { }
        return fallback == null ? "" : fallback;
    }

    private class Bridge {
        @JavascriptInterface public String getIp() { return localIp(); }

        @JavascriptInterface public int getPort() { return PORT; }

        @JavascriptInterface public boolean ttsReady() { return ttsReady; }

        @JavascriptInterface public void speak(String id, String text, float rate, float pitch) {
            if (!ttsReady) { notifyDone(id); return; }
            tts.setSpeechRate(rate);
            tts.setPitch(pitch);
            Bundle params = new Bundle();
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
            int r = tts.speak(text, TextToSpeech.QUEUE_ADD, params, id);
            if (r != TextToSpeech.SUCCESS) notifyDone(id);
        }

        @JavascriptInterface public void stopSpeaking() { if (tts != null) tts.stop(); }

        @JavascriptInterface public String voices() {
            StringBuilder sb = new StringBuilder("[");
            List<Voice> list = englishVoices;
            for (int i = 0; i < list.size(); i++) {
                Voice v = list.get(i);
                if (i > 0) sb.append(',');
                sb.append("{\"name\":").append(GameServer.jsonString(v.getName()))
                  .append(",\"lang\":").append(GameServer.jsonString(v.getLocale().toString()))
                  .append(",\"quality\":").append(v.getQuality())
                  .append(",\"network\":").append(v.isNetworkConnectionRequired()).append('}');
            }
            return sb.append(']').toString();
        }

        @JavascriptInterface public void setVoice(String name) {
            runOnUiThread(() -> { if (ttsReady) pickVoices(name); });
        }

        /** Language of the host's voice: "en" or "pt". */
        @JavascriptInterface public void setLanguage(String lang) {
            runOnUiThread(() -> { voiceLang = "pt".equals(lang) ? "pt" : "en"; if (ttsReady) pickVoices(null); });
        }

        @JavascriptInterface public void exitApp() { runOnUiThread(MainActivity.this::finish); }

        @JavascriptInterface public String platform() { return "android-tv " + Build.MODEL; }

        /** The page started: keeps a newly updated version (see startWatchdog). */
        @JavascriptInterface public void bootOk() { bootOk = true; updater.confirm(); }

        /** Which game files are running: "built-in" or the downloaded version id. */
        @JavascriptInterface public String webVersion() { return updater.version(); }

        /** The page reached a quiet moment (e.g. back in an empty lobby): take a waiting update now. */
        @JavascriptInterface public void quietMoment() { runOnUiThread(MainActivity.this::offerUpdate); }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent event) {
        // Route BACK to the game (pause menu) instead of closing the app immediately.
        if (event.getKeyCode() == KeyEvent.KEYCODE_BACK) {
            if (event.getAction() == KeyEvent.ACTION_UP) {
                web.evaluateJavascript("window.onTvBack ? onTvBack() : false", v -> {
                    if (!"true".equals(v)) finish();
                });
            }
            return true;
        }
        return super.dispatchKeyEvent(event);
    }

    @Override protected void onResume() {
        super.onResume();
        if (web != null) { web.onResume(); hideSystemUi(); }
        if (updater != null) {
            if (System.currentTimeMillis() - lastCheck > CHECK_EVERY_MS) checkForUpdate();
            else offerUpdate();
        }
    }

    @Override protected void onPause() {
        if (web != null) web.onPause();
        super.onPause();
    }

    @Override protected void onDestroy() {
        if (server != null) server.stop();
        if (tts != null) tts.shutdown();
        if (web != null) web.destroy();
        super.onDestroy();
    }
}
