package live.quiznight.tv;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Tiny dependency-free HTTP + WebSocket server.
 *
 * - Serves the web game files (phones load "/", the TV loads "/tv/").
 * - Relays WebSocket messages between the single TV screen connection (role=tv, loopback only)
 *   and up to many phone connections. All game logic lives in the TV page's JavaScript.
 *
 * Protocol:
 *   phone -> server : any text            => TV receives {"t":"_msg","id":"p3","m":"<text>"}
 *   phone connect / disconnect            => TV receives {"t":"_open","id":"p3"} / {"t":"_close","id":"p3"}
 *   TV -> server    : "p3,p5\n<payload>"  => payload sent to listed phones ("*" = every phone)
 */
public class GameServer {

    public interface AssetSource {
        InputStream open(String path) throws IOException;
    }

    public interface Logger {
        void log(String msg);
    }

    private final int port;
    private final AssetSource assets;
    private final boolean tvLoopbackOnly;
    private Logger logger = msg -> { };
    private volatile ServerSocket serverSocket;
    private volatile boolean running;
    private final Map<String, Conn> phones = new ConcurrentHashMap<>();
    private volatile Conn tv;
    private final AtomicInteger nextId = new AtomicInteger(1);

    public GameServer(int port, AssetSource assets, boolean tvLoopbackOnly) {
        this.port = port;
        this.assets = assets;
        this.tvLoopbackOnly = tvLoopbackOnly;
    }

    public void setLogger(Logger l) { this.logger = l; }

    public int getPort() { return port; }

    public void start() throws IOException {
        serverSocket = new ServerSocket();
        serverSocket.setReuseAddress(true);
        serverSocket.bind(new InetSocketAddress(port));
        running = true;
        Thread t = new Thread(() -> {
            while (running) {
                try {
                    Socket s = serverSocket.accept();
                    Thread h = new Thread(() -> handle(s), "qnl-conn");
                    h.setDaemon(true);
                    h.start();
                } catch (IOException e) {
                    if (running) logger.log("accept failed: " + e);
                }
            }
        }, "qnl-accept");
        t.setDaemon(true);
        t.start();
        logger.log("Server listening on port " + port);
    }

    public void stop() {
        running = false;
        try { if (serverSocket != null) serverSocket.close(); } catch (IOException ignored) { }
        for (Conn c : phones.values()) c.close();
        if (tv != null) tv.close();
    }

    // ------------------------------------------------------------------ HTTP

    private void handle(Socket s) {
        try {
            s.setTcpNoDelay(true);
            InputStream in = new BufferedInputStream(s.getInputStream());
            OutputStream out = s.getOutputStream();
            while (true) {
                String requestLine = readLine(in);
                if (requestLine == null || requestLine.isEmpty()) { s.close(); return; }
                Map<String, String> headers = new HashMap<>();
                String line;
                while ((line = readLine(in)) != null && !line.isEmpty()) {
                    int i = line.indexOf(':');
                    if (i > 0) headers.put(line.substring(0, i).trim().toLowerCase(Locale.ROOT), line.substring(i + 1).trim());
                }
                String[] parts = requestLine.split(" ");
                if (parts.length < 2) { s.close(); return; }
                String target = parts[1];
                String path = target;
                String query = "";
                int q = target.indexOf('?');
                if (q >= 0) { path = target.substring(0, q); query = target.substring(q + 1); }

                if ("websocket".equalsIgnoreCase(headers.get("upgrade")) && path.equals("/ws")) {
                    boolean wantsTv = query.contains("tv=1");
                    if (wantsTv && tvLoopbackOnly && !s.getInetAddress().isLoopbackAddress()) {
                        writeSimple(out, 403, "Forbidden");
                        s.close();
                        return;
                    }
                    upgrade(s, in, out, headers, wantsTv);
                    return;
                }
                serveFile(out, path, parts[0]);
                String conn = headers.get("connection");
                if (conn != null && conn.equalsIgnoreCase("close")) { s.close(); return; }
            }
        } catch (IOException e) {
            try { s.close(); } catch (IOException ignored) { }
        }
    }

    private void serveFile(OutputStream out, String path, String method) throws IOException {
        if (path.equals("/") || path.isEmpty()) path = "/play/index.html";
        if (path.equals("/tv") || path.equals("/tv/")) path = "/tv/index.html";
        if (path.endsWith("/")) path = path + "index.html";
        path = urlDecode(path);
        if (path.contains("..")) { writeSimple(out, 400, "Bad request"); return; }
        String rel = path.substring(1);
        byte[] body;
        try (InputStream is = assets.open(rel)) {
            body = readAll(is);
        } catch (IOException e) {
            writeSimple(out, 404, "Not found");
            return;
        }
        String head = "HTTP/1.1 200 OK\r\n" +
                "Content-Type: " + mime(rel) + "\r\n" +
                "Content-Length: " + body.length + "\r\n" +
                "Cache-Control: no-cache\r\n" +
                "Access-Control-Allow-Origin: *\r\n" +
                "Connection: keep-alive\r\n\r\n";
        synchronized (out) {
            out.write(head.getBytes(StandardCharsets.UTF_8));
            if (!"HEAD".equals(method)) out.write(body);
            out.flush();
        }
    }

    private static void writeSimple(OutputStream out, int code, String text) throws IOException {
        byte[] b = text.getBytes(StandardCharsets.UTF_8);
        String head = "HTTP/1.1 " + code + " " + text + "\r\nContent-Type: text/plain\r\nContent-Length: " + b.length + "\r\n\r\n";
        out.write(head.getBytes(StandardCharsets.UTF_8));
        out.write(b);
        out.flush();
    }

    private static String mime(String p) {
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

    private static String urlDecode(String s) {
        try { return java.net.URLDecoder.decode(s.replace("+", "%2B"), "UTF-8"); }
        catch (Exception e) { return s; }
    }

    private static String readLine(InputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '\n') break;
            if (c != '\r') b.write(c);
            if (b.size() > 8192) throw new IOException("line too long");
        }
        if (c == -1 && b.size() == 0) return null;
        return b.toString("UTF-8");
    }

    private static byte[] readAll(InputStream is) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = is.read(buf)) > 0) b.write(buf, 0, n);
        return b.toByteArray();
    }

    // ------------------------------------------------------------- WebSocket

    private void upgrade(Socket s, InputStream in, OutputStream out, Map<String, String> headers, boolean isTv) throws IOException {
        String key = headers.get("sec-websocket-key");
        if (key == null) { writeSimple(out, 400, "Bad request"); s.close(); return; }
        String accept;
        try {
            MessageDigest sha1 = MessageDigest.getInstance("SHA-1");
            accept = base64(sha1.digest((key + "258EAFA5-E914-47DA-95CA-C5AB0DC85B11").getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) { throw new IOException(e); }
        String resp = "HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: " + accept + "\r\n\r\n";
        out.write(resp.getBytes(StandardCharsets.UTF_8));
        out.flush();
        s.setSoTimeout(0);

        Conn c = new Conn(s, out, isTv ? "tv" : "p" + nextId.getAndIncrement());
        if (isTv) {
            Conn old = tv;
            tv = c;
            if (old != null) old.close();
            logger.log("TV screen connected");
            for (Conn p : phones.values()) c.send("{\"t\":\"_open\",\"id\":\"" + p.id + "\"}");
        } else {
            phones.put(c.id, c);
            logger.log("Phone connected " + c.id + " from " + s.getInetAddress().getHostAddress());
            sendTv("{\"t\":\"_open\",\"id\":\"" + c.id + "\"}");
            if (tv == null) c.send("{\"t\":\"notv\"}");
        }

        try {
            ByteArrayOutputStream fragments = new ByteArrayOutputStream();
            while (true) {
                int b0 = in.read();
                int b1 = in.read();
                if (b0 < 0 || b1 < 0) break;
                int opcode = b0 & 0x0F;
                boolean fin = (b0 & 0x80) != 0;
                boolean masked = (b1 & 0x80) != 0;
                long len = b1 & 0x7F;
                if (len == 126) len = ((in.read() & 0xFF) << 8) | (in.read() & 0xFF);
                else if (len == 127) { len = 0; for (int i = 0; i < 8; i++) len = (len << 8) | (in.read() & 0xFF); }
                if (len > 1_000_000) break;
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
                    String text = fragments.toString("UTF-8");
                    fragments.reset();
                    if (isTv) onTvText(text); else onPhoneText(c, text);
                }
            }
        } catch (IOException ignored) {
        } finally {
            c.close();
            if (isTv) {
                if (tv == c) tv = null;
                logger.log("TV screen disconnected");
            } else {
                phones.remove(c.id);
                sendTv("{\"t\":\"_close\",\"id\":\"" + c.id + "\"}");
                logger.log("Phone disconnected " + c.id);
            }
        }
    }

    private void onPhoneText(Conn c, String text) {
        sendTv("{\"t\":\"_msg\",\"id\":\"" + c.id + "\",\"m\":" + jsonString(text) + "}");
    }

    private void onTvText(String text) {
        int nl = text.indexOf('\n');
        if (nl < 0) return;
        String targets = text.substring(0, nl);
        String payload = text.substring(nl + 1);
        if (targets.equals("*")) {
            for (Conn p : phones.values()) p.send(payload);
        } else {
            for (String id : targets.split(",")) {
                Conn p = phones.get(id.trim());
                if (p != null) p.send(payload);
            }
        }
    }

    private void sendTv(String text) {
        Conn t = tv;
        if (t != null) t.send(text);
    }

    private static void readFully(InputStream in, byte[] b) throws IOException {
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
        sb.append('"');
        return sb.toString();
    }

    private static final char[] B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/".toCharArray();

    static String base64(byte[] d) {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < d.length; i += 3) {
            int b = (d[i] & 0xFF) << 16;
            if (i + 1 < d.length) b |= (d[i + 1] & 0xFF) << 8;
            if (i + 2 < d.length) b |= (d[i + 2] & 0xFF);
            sb.append(B64[(b >> 18) & 63]).append(B64[(b >> 12) & 63]);
            sb.append(i + 1 < d.length ? B64[(b >> 6) & 63] : '=');
            sb.append(i + 2 < d.length ? B64[b & 63] : '=');
        }
        return sb.toString();
    }

    private static final class Conn {
        final Socket socket;
        final OutputStream out;
        final String id;
        volatile boolean closed;

        Conn(Socket s, OutputStream out, String id) { this.socket = s; this.out = out; this.id = id; }

        void send(String text) {
            try { sendFrame(0x1, text.getBytes(StandardCharsets.UTF_8)); }
            catch (IOException e) { close(); }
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
