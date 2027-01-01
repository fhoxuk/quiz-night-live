import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Quiz Night Live web relay: a dependency-free HTTP + WebSocket server with ROOMS, for playing
 * in any browser over the internet (no Android TV app needed). Single file, Java 17+.
 *
 *   java RelayServer.java [webDir] [port]        (port also read from the PORT env var)
 *
 * It serves the same web/ files as the TV app and speaks the same relay protocol as the app's
 * GameServer, but every TV screen gets its own room:
 *
 *   TV     /ws?tv=1                         -> new room; first message {"t":"_room","code":"ABCD","key":"..."}
 *   TV     /ws?tv=1&room=ABCD&key=...       -> reclaims its room after a reconnect (or recreates it after a server restart)
 *   phone  /ws?room=ABCD                    -> joins the room; {"t":"noroom"} / {"t":"needroom"} if the code is bad/missing
 *   phone -> any text                      => the room's TV receives {"t":"_msg","id":"p3","m":"<text>"}
 *   phone connect / disconnect             => TV receives {"t":"_open","id":"p3"} / {"t":"_close","id":"p3"}
 *   TV -> "p3,p5\n<payload>"               => payload sent to those phones in the same room ("*" = all of them)
 *
 * A room lives while its TV is connected, and for ROOM_GRACE_MS after it disconnects (so a TV page
 * reload or a Wi-Fi blip doesn't kick everyone out).
 */
public class RelayServer {

    static final String CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ"; // no I / O (look like 1 / 0)
    static final int MAX_ROOMS = 2000;
    static final int MAX_PHONES_PER_ROOM = 16;
    static final int MAX_MESSAGE = 1_000_000;       // selfies are sent as data URLs
    static final long ROOM_GRACE_MS = 10 * 60_000L;   // keep a room this long after its TV leaves
    static final long PING_EVERY_MS = 25_000L;        // keeps hosting proxies from closing idle sockets

    final File root;
    final int port;
    final Map<String, Room> rooms = new ConcurrentHashMap<>();
    final SecureRandom rnd = new SecureRandom();

    RelayServer(File root, int port) { this.root = root; this.port = port; }

    public static void main(String[] args) throws Exception {
        // java RelayServer --manifest <webDir>: writes <webDir>/update/manifest.json for a static host (GitHub Pages) and exits
        if (args.length > 0 && args[0].equals("--manifest")) {
            File web = new File(args.length > 1 ? args[1] : "web").getCanonicalFile();
            RelayServer r = new RelayServer(web, 0);
            r.buildManifest();
            File out = new File(web, "update/manifest.json");
            //noinspection ResultOfMethodCallIgnored
            out.getParentFile().mkdirs();
            java.nio.file.Files.write(out.toPath(), r.manifest.getBytes(StandardCharsets.UTF_8));
            log("wrote " + out);
            return;
        }
        File root = new File(args.length > 0 ? args[0] : "web").getCanonicalFile();
        String envPort = System.getenv("PORT");
        int port = args.length > 1 ? Integer.parseInt(args[1]) : envPort != null && !envPort.isEmpty() ? Integer.parseInt(envPort) : 8080;
        if (!new File(root, "tv/index.html").isFile()) { System.err.println("web folder not found: " + root); System.exit(1); }
        new RelayServer(root, port).run();
    }

    static void log(String s) { System.out.println(java.time.LocalTime.now().withNano(0) + " " + s); }

    // ------------------------------------------------------------------ updates for the TV app
    // /update/manifest.json lists every game file with its SHA-256, so the Android TV app can fetch only what changed.
    // web/update-rules.json {"minApp": N} stops TV apps older than versionCode N from taking these files
    // (bump it, and the app's versionCode, when the web files need new Java code in the app).
    volatile String manifest = "{}";

    void buildManifest() {
        try {
            java.util.List<File> files = new java.util.ArrayList<>();
            collect(root, files);
            files.sort((a, b) -> a.getPath().compareTo(b.getPath()));
            StringBuilder list = new StringBuilder();
            MessageDigest all = MessageDigest.getInstance("SHA-256");
            int n = 0;
            for (File f : files) {
                String rel = root.toPath().relativize(f.toPath()).toString().replace(File.separatorChar, '/');
                if (rel.startsWith(".") || rel.contains("/.") || rel.startsWith("update/")) continue;
                byte[] data;
                try (InputStream is = new FileInputStream(f)) { data = is.readAllBytes(); }
                String h = hex(MessageDigest.getInstance("SHA-256").digest(data));
                all.update((rel + ":" + h + "\n").getBytes(StandardCharsets.UTF_8));
                if (n++ > 0) list.append(',');
                list.append("{\"p\":").append(jsonString(rel)).append(",\"h\":\"").append(h).append("\",\"s\":").append(data.length).append('}');
            }
            int minApp = 1;
            File rules = new File(root, "update-rules.json");
            if (rules.isFile()) {
                java.util.regex.Matcher m = java.util.regex.Pattern.compile("\"minApp\"\\s*:\\s*(\\d+)").matcher(new String(java.nio.file.Files.readAllBytes(rules.toPath()), StandardCharsets.UTF_8));
                if (m.find()) minApp = Integer.parseInt(m.group(1));
            }
            String version = hex(all.digest()).substring(0, 16);
            manifest = "{\"version\":\"" + version + "\",\"minApp\":" + minApp + ",\"files\":[" + list + "]}";
            log("Update manifest: version " + version + ", " + n + " files, minApp " + minApp);
        } catch (Exception e) {
            log("could not build the update manifest: " + e);
        }
    }

    static void collect(File dir, java.util.List<File> out) {
        File[] kids = dir.listFiles();
        if (kids == null) return;
        for (File k : kids) { if (k.isDirectory()) collect(k, out); else if (k.isFile()) out.add(k); }
    }

    static String hex(byte[] b) {
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x & 0xFF));
        return sb.toString();
    }

    void run() throws IOException {
        buildManifest();
        ServerSocket ss = new ServerSocket();
        ss.setReuseAddress(true);
        ss.bind(new InetSocketAddress(port));
        Thread h = new Thread(this::housekeeping, "qnl-housekeeping");
        h.setDaemon(true);
        h.start();
        log("Quiz Night web relay on port " + port + ", serving " + root + "   TV: http://localhost:" + port + "/tv/");
        log(voice.ready() ? "Natural voice: on (" + voice.region + ")" : "Natural voice: off (no AZURE_SPEECH_KEY)");
        while (true) {
            Socket s = ss.accept();
            Thread t = new Thread(() -> handle(s), "qnl-conn");
            t.setDaemon(true);
            t.start();
        }
    }

    // ------------------------------------------------------------------ rooms

    static final class Room {
        final String code, key;
        final Map<String, Conn> phones = new ConcurrentHashMap<>();
        final AtomicInteger nextId = new AtomicInteger(1);
        volatile Conn tv;
        volatile long tvGoneAt = System.currentTimeMillis();
        // set by the TV sending "_srv\npublic|open|players|max|host name"; public, open rooms are listed at /rooms.json
        volatile boolean isPublic, open;
        volatile int players, max;
        volatile String hostName = "";
        Room(String code, String key) { this.code = code; this.key = key; }
        void sendTv(String text) { Conn t = tv; if (t != null) t.send(text); }
    }

    String newCode() {
        for (int tries = 0; tries < 1000; tries++) {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < 4; i++) b.append(CODE_LETTERS.charAt(rnd.nextInt(CODE_LETTERS.length())));
            if (!rooms.containsKey(b.toString())) return b.toString();
        }
        throw new IllegalStateException("no free room codes");
    }

    String newKey() {
        byte[] b = new byte[12];
        rnd.nextBytes(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x & 0xFF));
        return sb.toString();
    }

    static boolean validCode(String c) {
        if (c == null || c.length() != 4) return false;
        for (int i = 0; i < 4; i++) if (CODE_LETTERS.indexOf(c.charAt(i)) < 0) return false;
        return true;
    }

    /** Rooms whose TV has been gone too long are closed; every socket gets a ping. */
    void housekeeping() {
        while (true) {
            try { Thread.sleep(PING_EVERY_MS); } catch (InterruptedException e) { return; }
            long now = System.currentTimeMillis();
            for (Room r : rooms.values()) {
                Conn tv = r.tv;
                if (tv == null && now - r.tvGoneAt > ROOM_GRACE_MS) {
                    rooms.remove(r.code, r);
                    for (Conn p : r.phones.values()) { p.send("{\"t\":\"noroom\"}"); p.close(); }
                    log("Room " + r.code + " closed (" + rooms.size() + " open)");
                    continue;
                }
                if (tv != null) tv.ping();
                for (Conn p : r.phones.values()) p.ping();
            }
        }
    }

    // ------------------------------------------------------------------ HTTP

    void handle(Socket s) {
        try {
            s.setTcpNoDelay(true);
            s.setSoTimeout(60_000);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream raw = s.getOutputStream();
            while (true) {
                OutputStream out = raw;
                String requestLine = readLine(in);
                if (requestLine == null || requestLine.isEmpty()) { s.close(); return; }
                Map<String, String> headers = new HashMap<>();
                String line;
                int count = 0;
                while ((line = readLine(in)) != null && !line.isEmpty()) {
                    if (++count > 100) { s.close(); return; }
                    int i = line.indexOf(':');
                    if (i > 0) headers.put(line.substring(0, i).trim().toLowerCase(Locale.ROOT), line.substring(i + 1).trim());
                }
                String[] parts = requestLine.split(" ");
                if (parts.length < 2) { s.close(); return; }
                // Nothing here takes a request body. One left unread would be glued to the next request on this connection,
                // and behind the host's proxy that is another visitor's: so refuse it and hang up.
                String len = headers.getOrDefault("content-length", "0");
                if (!(parts[0].equals("GET") || parts[0].equals("HEAD")) || !len.equals("0") || headers.containsKey("transfer-encoding")) {
                    raw.write("HTTP/1.1 405 Method Not Allowed\r\nAllow: GET, HEAD\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".getBytes(StandardCharsets.UTF_8));
                    raw.flush(); s.close(); return;
                }
                if (parts[0].equals("HEAD")) out = new HeadOnly(raw);
                String target = parts[1], path = target;
                Map<String, String> query = new HashMap<>();
                int q = target.indexOf('?');
                if (q >= 0) {
                    path = target.substring(0, q);
                    for (String kv : target.substring(q + 1).split("&")) {
                        int e = kv.indexOf('=');
                        if (e > 0) query.put(kv.substring(0, e), urlDecode(kv.substring(e + 1)));
                        else if (!kv.isEmpty()) query.put(kv, "");
                    }
                }
                if ("websocket".equalsIgnoreCase(headers.get("upgrade")) && path.equals("/ws")) {
                    webSocket(s, in, out, headers, query);
                    return;
                }
                if (path.equals("/healthz")) { writeSimple(out, 200, "OK"); continue; }
                if (path.equals("/rooms.json")) { writeJson(out, publicRooms()); continue; }
                if (path.equals("/update/manifest.json")) { writeJson(out, manifest); continue; }
                if (path.equals("/voice/ready")) { boolean on = voice.open(); writeSimple(out, on ? 200 : 503, on ? "OK" : "OFF"); continue; }
                if (path.equals("/voice")) { serveVoice(out, s, headers, query); continue; }
                if (path.equals("/app")) { writeRedirect(out, APP_URL); continue; }   // the Android TV app
                serveFile(out, path, parts[0]);
                String conn = headers.get("connection");
                if (conn != null && conn.equalsIgnoreCase("close")) { s.close(); return; }
            }
        } catch (IOException e) {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    /** Passes on a response's headers and drops its body: the answer to a HEAD request. */
    static final class HeadOnly extends OutputStream {
        private final OutputStream to;
        private int seen = 0;   // how much of the blank line that ends the headers has gone by
        HeadOnly(OutputStream to) { this.to = to; }
        @Override public void write(int b) throws IOException {
            if (seen == 4) return;
            to.write(b);
            seen = b == (seen % 2 == 0 ? '\r' : '\n') ? seen + 1 : b == '\r' ? 1 : 0;
        }
        @Override public void write(byte[] b, int off, int len) throws IOException {
            java.io.ByteArrayOutputStream keep = new java.io.ByteArrayOutputStream();
            for (int i = 0; i < len && seen < 4; i++) {
                int v = b[off + i];
                keep.write(v);
                seen = v == (seen % 2 == 0 ? '\r' : '\n') ? seen + 1 : v == '\r' ? 1 : 0;
            }
            keep.writeTo(to);
        }
        @Override public void flush() throws IOException { to.flush(); }
    }

    void serveFile(OutputStream out, String path, String method) throws IOException {
        if (path.equals("/") || path.isEmpty()) path = "/play/index.html";
        if (path.equals("/tv")) path = "/tv/index.html";
        if (path.endsWith("/")) path = path + "index.html";
        path = urlDecode(path);
        if (path.contains("..")) { writeSimple(out, 400, "Bad request"); return; }
        File f = new File(root, path.substring(1)).getCanonicalFile();
        if (!f.getPath().startsWith(root.getPath() + File.separator) || !f.isFile()) { writeSimple(out, 404, "Not found"); return; }
        byte[] body;
        try (InputStream is = new FileInputStream(f)) { body = is.readAllBytes(); }
        String head = "HTTP/1.1 200 OK\r\n" +
                "Content-Type: " + mime(f.getName()) + "\r\n" +
                "Content-Length: " + body.length + "\r\n" +
                "Cache-Control: no-cache\r\n" +
                "X-Content-Type-Options: nosniff\r\n" +
                "Connection: keep-alive\r\n\r\n";
        synchronized (out) {
            out.write(head.getBytes(StandardCharsets.UTF_8));
            if (!"HEAD".equals(method)) out.write(body);
            out.flush();
        }
    }

    /** Public rooms that are in their lobby, have a TV and have space: [{"code","host","players","max"}] */
    String publicRooms() {
        StringBuilder b = new StringBuilder("[");
        int n = 0;
        for (Room r : rooms.values()) {
            if (!r.isPublic || !r.open || r.tv == null || r.players >= r.max || n >= 50) continue;
            if (n++ > 0) b.append(',');
            b.append("{\"code\":\"").append(r.code).append("\",\"host\":").append(jsonString(r.hostName))
             .append(",\"players\":").append(r.players).append(",\"max\":").append(r.max).append('}');
        }
        return b.append(']').toString();
    }

    static void writeJson(OutputStream out, String json) throws IOException {
        byte[] b = json.getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nCache-Control: no-store\r\nContent-Length: " + b.length + "\r\n\r\n";
        synchronized (out) { out.write(head.getBytes(StandardCharsets.UTF_8)); out.write(b); out.flush(); }
    }

    static final String APP_URL = "https://github.com/fhoxuk/quiz-night-live/releases/latest/download/QuizNightLive.apk";

    static void writeRedirect(OutputStream out, String to) throws IOException {
        out.write(("HTTP/1.1 302 Found\r\nLocation: " + to + "\r\nContent-Length: 0\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
    }

    static void writeSimple(OutputStream out, int code, String text) throws IOException {
        byte[] b = text.getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 " + code + " " + text + "\r\nContent-Type: text/plain\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: " + b.length + "\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(b);
        out.flush();
    }

    static String mime(String p) {
        String l = p.toLowerCase(Locale.ROOT);
        if (l.endsWith(".html")) return "text/html; charset=utf-8";
        if (l.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (l.endsWith(".css")) return "text/css; charset=utf-8";
        if (l.endsWith(".json")) return "application/json; charset=utf-8";
        if (l.endsWith(".png")) return "image/png";
        if (l.endsWith(".webp")) return "image/webp";
        if (l.endsWith(".jpg") || l.endsWith(".jpeg")) return "image/jpeg";
        if (l.endsWith(".svg")) return "image/svg+xml";
        if (l.endsWith(".mp3")) return "audio/mpeg";
        if (l.endsWith(".ogg")) return "audio/ogg";
        if (l.endsWith(".wav")) return "audio/wav";
        if (l.endsWith(".ico")) return "image/x-icon";
        if (l.endsWith(".woff2")) return "font/woff2";
        if (l.endsWith(".webmanifest")) return "application/manifest+json";
        return "application/octet-stream";
    }

    static String urlDecode(String s) {
        try { return URLDecoder.decode(s.replace("+", "%2B"), "UTF-8"); } catch (Exception e) { return s; }
    }

    static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 8192) throw new IOException("line too long");
        }
        if (c == -1 && b.size() == 0) return null;
        return b.toString(StandardCharsets.UTF_8);
    }

    // ------------------------------------------------------------------ the host's natural voice
    // GET /voice?l=pt|en&r=1.1&t=<line>  -> audio/ogg (Opus), made by Azure AI Speech and kept in memory for the next time.
    // The key stays here, in the server's environment, and never reaches the game or the APK. Settings:
    //   AZURE_SPEECH_KEY, AZURE_SPEECH_REGION   without them /voice answers 503 and the game uses the device's own voice
    //   VOICE_PT, VOICE_EN                      voice names, e.g. pt-PT-DuarteNeural; "name|style" adds a speaking style
    //   VOICE_MONTHLY_CHARS                     stop after this many characters in a calendar month (since the last restart)
    // Lines can hold players' first names, so their text is never logged.
    static final int VOICE_MAX_CHARS = 400, VOICE_CACHE_BYTES = 30_000_000, VOICE_IP_PER_MINUTE = 30;

    static String env(String k, String def) { String v = System.getenv(k); return v == null || v.trim().isEmpty() ? def : v.trim(); }

    static class VoiceError extends Exception {
        private static final long serialVersionUID = 1;
        final int code;
        VoiceError(int code, String m) { super(m); this.code = code; }
    }

    final class VoiceService {
        final String key = env("AZURE_SPEECH_KEY", ""), region = env("AZURE_SPEECH_REGION", "westeurope");
        final String endpoint = env("AZURE_SPEECH_ENDPOINT", "https://" + region + ".tts.speech.microsoft.com/cognitiveservices/v1");
        final long monthly = Long.parseLong(env("VOICE_MONTHLY_CHARS", "450000"));
        final java.net.http.HttpClient http = java.net.http.HttpClient.newBuilder().connectTimeout(java.time.Duration.ofSeconds(5)).build();
        final java.util.LinkedHashMap<String, byte[]> cache = new java.util.LinkedHashMap<>(256, .75f, true);   // least recently used first
        final Map<String, java.util.concurrent.CompletableFuture<byte[]>> making = new ConcurrentHashMap<>();       // one request per line, however many ask
        final Map<String, int[]> perIp = new HashMap<>();
        long cacheBytes, used, minute;
        String month = "";

        private int refused; private long pausedUntil;   // the speech service keeps refusing (its free month is used up): players use their device's voice

        boolean ready() { return !key.isEmpty(); }
        /** What the game asks before it lets this voice be the host. */
        synchronized boolean open() {
            boolean spent = java.time.YearMonth.now(java.time.ZoneOffset.UTC).toString().equals(month) && used + VOICE_MAX_CHARS > monthly;
            return ready() && !spent && System.currentTimeMillis() > pausedUntil;
        }
        private synchronized void answered(boolean ok) {
            if (ok) refused = 0; else if (++refused >= 5) { refused = 0; pausedUntil = System.currentTimeMillis() + 3_600_000L; log("voice: refused again and again, resting for an hour"); }
        }

        byte[] get(String lang, String rate, String text, String ip) throws VoiceError {
            if (!ready()) throw new VoiceError(503, "No voice here");
            text = text == null ? "" : text.replaceAll("[\\p{Cntrl}\\s]+", " ").trim();
            if (text.isEmpty() || text.length() > VOICE_MAX_CHARS || !(lang.equals("pt") || lang.equals("en"))) throw new VoiceError(400, "Bad request");
            double r;
            try { r = Math.max(0.8, Math.min(1.4, Double.parseDouble(rate))); } catch (Exception e) { r = 1; }
            if (Double.isNaN(r)) r = 1;
            int percent = (int) Math.round((r - 1) * 20) * 5;   // steps of 5%, so that the same line is not made twice
            String id = lang + percent + ":" + text;
            java.util.concurrent.CompletableFuture<byte[]> f, mine = new java.util.concurrent.CompletableFuture<>();
            synchronized (this) {
                byte[] hit = cache.get(id);
                if (hit != null) return hit;
                f = making.get(id);
                if (f == null) { allow(ip, text.length() + 31); /* the prosody tag is billed too */ making.put(id, mine); }
            }
            if (f == null) {
                f = mine;
                try {
                    byte[] audio = make(lang, percent, text);
                    synchronized (this) {
                        cache.put(id, audio); cacheBytes += audio.length;
                        for (java.util.Iterator<byte[]> i = cache.values().iterator(); cacheBytes > VOICE_CACHE_BYTES && i.hasNext(); ) { cacheBytes -= i.next().length; i.remove(); }
                    }
                    mine.complete(audio);
                } catch (Throwable e) {
                    mine.completeExceptionally(e);
                } finally { making.remove(id); }
            }
            try { return f.get(20, java.util.concurrent.TimeUnit.SECONDS); }
            catch (java.util.concurrent.ExecutionException e) { if (e.getCause() instanceof VoiceError) throw (VoiceError) e.getCause(); throw new VoiceError(502, "Voice failed"); }
            catch (Exception e) { throw new VoiceError(504, "Voice too slow"); }
        }

        /** Only new lines count: at most VOICE_IP_PER_MINUTE a minute from one address, and the monthly allowance. */
        private void allow(String ip, int chars) throws VoiceError {
            String m = java.time.YearMonth.now(java.time.ZoneOffset.UTC).toString();
            if (!m.equals(month)) { month = m; used = 0; }
            if (used + chars > monthly) throw new VoiceError(429, "Monthly allowance used");
            long now = System.currentTimeMillis() / 60_000;
            if (now != minute) { minute = now; perIp.clear(); }
            if (++perIp.computeIfAbsent(ip, k -> new int[1])[0] > VOICE_IP_PER_MINUTE) throw new VoiceError(429, "Too many lines");
            used += chars;
        }

        private byte[] make(String lang, int percent, String text) throws VoiceError {
            String[] v = (lang.equals("pt") ? env("VOICE_PT", "pt-PT-DuarteNeural") : env("VOICE_EN", "en-GB-RyanNeural")).split("\\|");
            String body = "<prosody rate=\"" + (percent < 0 ? "" : "+") + percent + "%\">" + xml(text) + "</prosody>";
            if (v.length > 1) body = "<mstts:express-as style=\"" + xml(v[1]) + "\">" + body + "</mstts:express-as>";
            String ssml = "<speak version=\"1.0\" xmlns=\"http://www.w3.org/2001/10/synthesis\" xmlns:mstts=\"http://www.w3.org/2001/mstts\" xml:lang=\""
                    + (lang.equals("pt") ? "pt-PT" : "en-GB") + "\"><voice name=\"" + xml(v[0]) + "\">" + body + "</voice></speak>";
            java.net.http.HttpRequest q = java.net.http.HttpRequest.newBuilder(java.net.URI.create(endpoint)).timeout(java.time.Duration.ofSeconds(15))
                    .header("Ocp-Apim-Subscription-Key", key).header("Content-Type", "application/ssml+xml")
                    .header("X-Microsoft-OutputFormat", "ogg-24khz-16bit-mono-opus").header("User-Agent", "quiz-night")
                    .POST(java.net.http.HttpRequest.BodyPublishers.ofString(ssml)).build();
            try {
                java.net.http.HttpResponse<byte[]> a = http.send(q, java.net.http.HttpResponse.BodyHandlers.ofByteArray());
                if (a.statusCode() == 429) {   // the free plan makes 20 lines a minute: one more try in a moment
                    Thread.sleep(1200);
                    a = http.send(q, java.net.http.HttpResponse.BodyHandlers.ofByteArray());
                }
                answered(a.statusCode() != 429 && a.statusCode() != 401 && a.statusCode() != 403);
                byte[] b = a.body();
                if (a.statusCode() != 200 || b.length < 100 || b[0] != 'O' || b[1] != 'g') {
                    log("voice: the speech service answered " + a.statusCode() + " (" + b.length + " bytes)");
                    throw new VoiceError(a.statusCode() == 429 ? 429 : 502, "Voice failed");
                }
                return b;
            } catch (IOException | InterruptedException e) { log("voice: " + e.getClass().getSimpleName()); throw new VoiceError(502, "Voice failed"); }
        }
    }

    final VoiceService voice = new VoiceService();

    static String xml(String s) { return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;"); }

    /** The visitor's address: behind the hosting proxy (Render uses Cloudflare) the proxy's own header, which visitors can't fake. */
    static String clientIp(Socket s, Map<String, String> headers) {
        for (String k : new String[]{"cf-connecting-ip", "x-forwarded-for"}) { String f = headers.get(k); if (f != null && !f.isEmpty()) return f.split(",")[0].trim(); }
        return s.getInetAddress().getHostAddress();
    }

    void serveVoice(OutputStream out, Socket s, Map<String, String> headers, Map<String, String> query) throws IOException {
        int code = 200; byte[] b; String type = "audio/ogg";
        try {
            b = voice.get(query.getOrDefault("l", "en"), query.getOrDefault("r", "1"), query.get("t"), clientIp(s, headers));
        } catch (VoiceError e) { code = e.code; b = e.getMessage().getBytes(StandardCharsets.UTF_8); type = "text/plain"; }
        // any origin may read it: the TV and PC apps run the game from their own address
        String head = "HTTP/1.1 " + code + (code == 200 ? " OK" : " Error") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length
                + "\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: " + (code == 200 ? "public, max-age=604800" : "no-store") + "\r\n\r\n";
        synchronized (out) { out.write(head.getBytes(StandardCharsets.UTF_8)); out.write(b); out.flush(); }
    }

    // ------------------------------------------------------------- WebSocket

    void webSocket(Socket s, InputStream in, OutputStream out, Map<String, String> headers, Map<String, String> query) throws IOException {
        String wsKey = headers.get("sec-websocket-key");
        if (wsKey == null) { writeSimple(out, 400, "Bad request"); s.close(); return; }
        String accept;
        try {
            MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
            accept = java.util.Base64.getEncoder().encodeToString(sha1.digest((wsKey + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IOException(e); }
        out.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
        s.setSoTimeout((int) (PING_EVERY_MS * 3)); // dead sockets are dropped after ~75 s of silence

        boolean isTv = query.containsKey("tv");
        String code = query.getOrDefault("room", "").trim().toUpperCase(Locale.ROOT);
        Room room;
        Conn c;
        if (isTv) {
            String key = query.get("key");
            Room r = validCode(code) ? rooms.get(code) : null;
            if (r != null && r.key.equals(key)) {
                room = r;                                       // TV reconnecting to its own room
            } else if (r == null && validCode(code) && key != null && key.matches("[0-9a-f]{24}") && rooms.size() < MAX_ROOMS) {
                room = new Room(code, key);                     // server restarted: bring the same code back
                Room prev = rooms.putIfAbsent(code, room);
                if (prev != null) room = newRoom();
            } else {
                room = newRoom();
            }
            if (room == null) { reject(s, out, "{\"t\":\"full\"}"); return; }
            c = new Conn(s, out, "tv");
            Conn old = room.tv;
            room.tv = c;
            if (old != null) old.close();
            c.send("{\"t\":\"_room\",\"code\":\"" + room.code + "\",\"key\":\"" + room.key + "\"}");
            for (Conn p : room.phones.values()) c.send("{\"t\":\"_open\",\"id\":\"" + p.id + "\"}");
            log("TV in room " + room.code + " (" + rooms.size() + " open)");
        } else {
            if (code.isEmpty()) { reject(s, out, "{\"t\":\"needroom\"}"); return; }
            room = validCode(code) ? rooms.get(code) : null;
            if (room == null) { reject(s, out, "{\"t\":\"noroom\"}"); return; }
            if (room.phones.size() >= MAX_PHONES_PER_ROOM) { reject(s, out, "{\"t\":\"view\",\"screen\":\"full\",\"data\":{}}"); return; }
            c = new Conn(s, out, "p" + room.nextId.getAndIncrement());
            room.phones.put(c.id, c);
            room.sendTv("{\"t\":\"_open\",\"id\":\"" + c.id + "\"}");
            if (room.tv == null) c.send("{\"t\":\"notv\"}");
        }

        try {
            ByteArrayOutputStream fragments = new ByteArrayOutputStream();
            while (true) {
                int b0 = in.read(), b1 = in.read();
                if (b0 < 0 || b1 < 0) break;
                int opcode = b0 & 0x0F;
                boolean fin = (b0 & 0x80) != 0, masked = (b1 & 0x80) != 0;
                long len = b1 & 0x7F;
                if (len == 126) len = ((in.read() & 0xFF) << 8) | (in.read() & 0xFF);
                else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | (in.read() & 0xFF); }
                if (len < 0 || len > MAX_MESSAGE || fragments.size() + len > MAX_MESSAGE) break;
                byte[] mask = new byte[4];
                if (masked) readFully(in, mask);
                byte[] payload = new byte[(int) len];
                readFully(in, payload);
                if (masked) for (int i = 0; i < payload.length; i++) payload[i] ^= mask[i & 3];

                if (opcode == 0x8) { c.sendFrame(0x8, new byte[0]); break; }
                if (opcode == 0x9) { c.sendFrame(0xA, payload); continue; }
                if (opcode == 0xA) continue;
                if (opcode == 0x1 || opcode == 0x0) {
                    fragments.write(payload);
                    if (!fin) continue;
                    String text = fragments.toString(StandardCharsets.UTF_8);
                    fragments.reset();
                    if (isTv) onTvText(room, text);
                    else room.sendTv("{\"t\":\"_msg\",\"id\":\"" + c.id + "\",\"m\":" + jsonString(text) + "}");
                }
            }
        } catch (IOException ignored) {
        } finally {
            c.close();
            if (isTv) {
                if (room.tv == c) { room.tv = null; room.tvGoneAt = System.currentTimeMillis(); log("TV left room " + room.code); }
            } else if (room.phones.remove(c.id, c)) {
                room.sendTv("{\"t\":\"_close\",\"id\":\"" + c.id + "\"}");
            }
        }
    }

    Room newRoom() {
        if (rooms.size() >= MAX_ROOMS) return null;
        synchronized (rooms) {
            Room r = new Room(newCode(), newKey());
            rooms.put(r.code, r);
            return r;
        }
    }

    static void reject(Socket s, OutputStream out, String msg) {
        Conn c = new Conn(s, out, "x");
        c.send(msg);
        try { c.sendFrame(0x8, new byte[] { 0x03, (byte) 0xE8 }); } catch (IOException ignored) { }
        try { Thread.sleep(200); } catch (InterruptedException ignored) { }
        c.close();
    }

    static void onTvText(Room room, String text) {
        int nl = text.indexOf('\n');
        if (nl < 0) return;
        String targets = text.substring(0, nl), payload = text.substring(nl + 1);
        if (targets.equals("_srv")) {
            String[] f = payload.split("\\|", 5);
            if (f.length < 5) return;
            try {
                room.isPublic = f[0].equals("1");
                room.open = f[1].equals("1");
                room.players = Integer.parseInt(f[2]);
                room.max = Integer.parseInt(f[3]);
                room.hostName = f[4].length() > 24 ? f[4].substring(0, 24) : f[4];
            } catch (NumberFormatException ignored) { }
            return;
        }
        if (targets.equals("*")) {
            for (Conn p : room.phones.values()) p.send(payload);
        } else {
            for (String id : targets.split(",")) {
                Conn p = room.phones.get(id.trim());
                if (p != null) p.send(payload);
            }
        }
    }

    static void readFully(InputStream in, byte[] b) throws IOException {
        int off = 0;
        while (off < b.length) {
            int n = in.read(b, off, b.length - off);
            if (n < 0) throw new IOException("eof");
            off += n;
        }
    }

    static String jsonString(String s) {
        StringBuilder sb = new StringBuilder(s.length() + 16);
        sb.append('"');
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            switch (ch) {
                case '"': sb.append("\\\""); break;
                case '\\': sb.append("\\\\"); break;
                case '\n': sb.append("\\n"); break;
                case '\r': sb.append("\\r"); break;
                case '\t': sb.append("\\t"); break;
                default:
                    if (ch < 0x20 || ch == 0x2028 || ch == 0x2029) sb.append(String.format(Locale.ROOT, "\\u%04x", (int) ch));
                    else sb.append(ch);
            }
        }
        return sb.append('"').toString();
    }

    static final class Conn {
        final Socket socket;
        final OutputStream out;
        final String id;
        volatile boolean closed;

        Conn(Socket s, OutputStream out, String id) { this.socket = s; this.out = out; this.id = id; }

        void send(String text) {
            try { sendFrame(0x1, text.getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { close(); }
        }

        void ping() {
            try { sendFrame(0x9, new byte[0]); } catch (IOException e) { close(); }
        }

        synchronized void sendFrame(int opcode, byte[] payload) throws IOException {
            if (closed) return;
            ByteArrayOutputStream f = new ByteArrayOutputStream(payload.length + 10);
            f.write(0x80 | opcode);
            int n = payload.length;
            if (n < 126) f.write(n);
            else if (n < 65536) { f.write(126); f.write((n >> 8) & 0xFF); f.write(n & 0xFF); }
            else { f.write(127); for (int i = 7; i >= 0; i--) f.write((int) (((long) n >> (8 * i)) & 0xFF)); }
            f.write(payload);
            out.write(f.toByteArray());
            out.flush();
        }

        void close() {
            closed = true;
            try { socket.close(); } catch (IOException ignored) { }
        }
    }
}
