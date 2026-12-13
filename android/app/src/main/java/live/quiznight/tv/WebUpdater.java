package live.quiznight.tv;

import android.content.Context;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Map;

/**
 * Keeps the game's web files up to date without reinstalling the app.
 *
 * The files built into the APK are always the fallback. A newer version from the web server is downloaded
 * into filesDir/web/<version>/ (only the files that differ from the APK), every file is checked against its
 * SHA-256 from the manifest, and the version is switched on only when complete. A switched version must
 * report that it started (bootOk) within a time limit, or the app rolls back to the previous version and
 * never tries that one again.
 *
 * Layout under filesDir/web: <version>/... files, "active" (version in use), "pending" (ready for next start),
 * "previous" (to roll back to), "bad" (versions that failed to start).
 */
final class WebUpdater {

    interface Log { void log(String msg); }
    interface Ready { void ready(String version, int downloaded); }

    // The game files are published to GitHub Pages by .github/workflows/pages.yml on every push.
    static final String BASE = "https://fhoxuk.github.io/quiz-night-live/";

    private final Context ctx;
    private final Log log;
    private final File root;
    private volatile File activeDir;            // null = the files inside the APK
    private volatile String activeVersion = "built-in";
    private volatile boolean trial;             // just switched: waiting for the page to confirm it started
    private volatile boolean checking;
    private final Map<String, String> builtInHashes = new HashMap<>();

    WebUpdater(Context ctx, Log log) {
        this.ctx = ctx;
        this.log = log;
        root = new File(ctx.getFilesDir(), "web");
        //noinspection ResultOfMethodCallIgnored
        root.mkdirs();
        String a = read("active");
        if (a != null && complete(a) && !isBad(a)) { activeDir = new File(root, a); activeVersion = a; }
        // a version that never confirmed a good start (e.g. the app crashed) stays on trial: the watchdog checks it again
        if (activeDir != null && activeVersion.equals(read("trial"))) {
            trial = true;
            int starts = 1; try { starts = Integer.parseInt(read("trialStarts")) + 1; } catch (Exception ignored) { }
            write("trialStarts", String.valueOf(starts));
            if (starts >= 3) rollback();   // it keeps crashing before the watchdog fires: give up on it now
        }
        applyPending();   // a version downloaded last time goes live now, on a fresh start
        log.log("web files: " + activeVersion + (trial ? " (trial)" : ""));
    }

    String version() { return activeVersion; }
    boolean isTrial() { return trial; }
    boolean hasPending() { String p = read("pending"); return p != null && complete(p); }

    /** Serves a game file: the updated copy when there is one, else the one inside the APK. */
    InputStream open(String path) throws IOException {
        File d = activeDir;
        if (d != null) {
            File f = new File(d, path);
            if (f.isFile() && f.getCanonicalPath().startsWith(d.getCanonicalPath() + File.separator)) return new FileInputStream(f);
        }
        return ctx.getAssets().open(path);
    }

    /** Switches to a downloaded version (call at a safe moment; the page should then reload). */
    synchronized boolean applyPending() {
        String p = read("pending");
        if (p == null) return false;
        delete(new File(root, "pending"));
        if (!complete(p) || isBad(p) || p.equals(activeVersion)) return false;
        write("previous", activeDir == null ? "" : activeVersion);
        write("active", p);
        activeDir = new File(root, p);
        activeVersion = p;
        trial = true;
        write("trial", p);
        write("trialStarts", "0");
        log.log("switched to web files " + p);
        return true;
    }

    /** The page started fine on this version. */
    void confirm() {
        if (!trial) return;
        trial = false;
        delete(new File(root, "trial"));
        log.log("web files " + activeVersion + " confirmed");
        cleanup();
    }

    /** The page did not start on this version: never use it again, go back to the previous one. */
    synchronized void rollback() {
        String bad = activeVersion;
        write("bad", (read("bad") == null ? "" : read("bad") + "\n") + bad);
        String prev = read("previous");
        if (prev != null && !prev.isEmpty() && complete(prev) && !isBad(prev)) { activeDir = new File(root, prev); activeVersion = prev; write("active", prev); }
        else { activeDir = null; activeVersion = "built-in"; delete(new File(root, "active")); }
        trial = false;
        delete(new File(root, "trial"));
        log.log("web files " + bad + " failed to start: back to " + activeVersion);
    }

    /** Looks for a newer version in the background; calls back when one is fully downloaded. */
    void checkAsync(int appVersionCode, Ready onReady) {
        if (checking) return;
        checking = true;
        Thread t = new Thread(() -> {
            try { check(appVersionCode, onReady); }
            catch (Exception e) { log.log("update check failed: " + e); }
            finally { checking = false; }
        }, "qnl-update");
        t.setDaemon(true);
        t.setPriority(Thread.MIN_PRIORITY);
        t.start();
    }

    private void check(int appVersionCode, Ready onReady) throws Exception {
        JSONObject m = new JSONObject(new String(get(BASE + "update/manifest.json"), StandardCharsets.UTF_8));
        String ver = m.getString("version");
        int minApp = m.optInt("minApp", 1);
        if (appVersionCode < minApp) { log.log("update " + ver + " needs app version " + minApp + "; this app is " + appVersionCode); return; }
        if (ver.equals(activeVersion) || isBad(ver)) return;
        String pend = read("pending");
        if (ver.equals(pend) && complete(ver)) { onReady.ready(ver, 0); return; }
        File stage = new File(root, "stage-" + ver);
        delete(stage);
        int downloaded = 0, same = 0;
        JSONArray files = m.getJSONArray("files");
        for (int i = 0; i < files.length(); i++) {
            JSONObject f = files.getJSONObject(i);
            String p = f.getString("p"), h = f.getString("h");
            if (p.startsWith("/") || p.contains("..") || p.contains("\\")) continue;
            if (h.equals(builtInHash(p))) { same++; continue; }          // the APK already has this exact file
            File dst = new File(stage, p);
            //noinspection ResultOfMethodCallIgnored
            dst.getParentFile().mkdirs();
            File cur = activeDir == null ? null : new File(activeDir, p);
            if (cur != null && cur.isFile() && h.equals(sha(new FileInputStream(cur)))) { copy(new FileInputStream(cur), dst); continue; }
            StringBuilder enc = new StringBuilder();
            for (String part : p.split("/")) { if (enc.length() > 0) enc.append('/'); enc.append(URLEncoder.encode(part, "UTF-8").replace("+", "%20")); }
            try (OutputStream o = new FileOutputStream(dst)) { o.write(get(BASE + enc)); }
            if (!h.equals(sha(new FileInputStream(dst)))) throw new IOException("checksum mismatch for " + p);
            downloaded++;
        }
        write(new File(stage, ".complete"), ver);
        File fin = new File(root, ver);
        delete(fin);
        if (!stage.renameTo(fin)) throw new IOException("could not move " + stage + " into place");
        write("pending", ver);
        log.log("web files " + ver + " ready: " + downloaded + " downloaded, " + same + " already in the app");
        onReady.ready(ver, downloaded);
    }

    private String builtInHash(String path) {
        synchronized (builtInHashes) {
            if (builtInHashes.containsKey(path)) return builtInHashes.get(path);
            String h;
            try { h = sha(ctx.getAssets().open(path)); } catch (IOException e) { h = ""; }
            builtInHashes.put(path, h);
            return h;
        }
    }

    /** Removes downloaded versions that are neither in use, pending, nor the one to roll back to. */
    private void cleanup() {
        File[] kids = root.listFiles();
        if (kids == null) return;
        String keepA = activeVersion, keepP = read("pending"), keepPrev = read("previous");
        for (File k : kids) {
            if (!k.isDirectory()) continue;
            String n = k.getName();
            if (n.equals(keepA) || n.equals(keepP) || n.equals(keepPrev)) continue;
            delete(k);
        }
    }

    // ---------------------------------------------------------------- helpers
    private boolean complete(String v) { return v != null && !v.isEmpty() && new File(root, v + "/.complete").isFile(); }
    private boolean isBad(String v) { String b = read("bad"); return b != null && ("\n" + b + "\n").contains("\n" + v + "\n"); }
    private String read(String name) { return read(new File(root, name)); }
    private void write(String name, String text) { write(new File(root, name), text); }

    private static String read(File f) {
        if (!f.isFile()) return null;
        try (InputStream is = new FileInputStream(f)) { return new String(readAll(is), StandardCharsets.UTF_8).trim(); }
        catch (IOException e) { return null; }
    }

    private static void write(File f, String text) {
        //noinspection ResultOfMethodCallIgnored
        f.getParentFile().mkdirs();
        try (OutputStream o = new FileOutputStream(f)) { o.write(text.getBytes(StandardCharsets.UTF_8)); }
        catch (IOException ignored) { }
    }

    private static void delete(File f) {
        if (f.isDirectory()) { File[] k = f.listFiles(); if (k != null) for (File x : k) delete(x); }
        //noinspection ResultOfMethodCallIgnored
        f.delete();
    }

    private static byte[] get(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(8000);
        c.setReadTimeout(20000);
        c.setRequestProperty("Cache-Control", "no-cache");
        try {
            if (c.getResponseCode() != 200) throw new IOException("HTTP " + c.getResponseCode() + " for " + url);
            try (InputStream is = c.getInputStream()) { return readAll(is); }
        } finally { c.disconnect(); }
    }

    private static void copy(InputStream in, File dst) throws IOException {
        try (InputStream is = in; OutputStream o = new FileOutputStream(dst)) { o.write(readAll(is)); }
    }

    private static String sha(InputStream in) throws IOException {
        try (InputStream is = in) {
            MessageDigest d = MessageDigest.getInstance("SHA-256");
            byte[] buf = new byte[16384];
            int n;
            while ((n = is.read(buf)) > 0) d.update(buf, 0, n);
            StringBuilder sb = new StringBuilder();
            for (byte x : d.digest()) sb.append(String.format("%02x", x & 0xFF));
            return sb.toString();
        } catch (java.security.NoSuchAlgorithmException e) { throw new IOException(e); }
    }

    private static byte[] readAll(InputStream is) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = is.read(buf)) > 0) b.write(buf, 0, n);
        return b.toByteArray();
    }
}
