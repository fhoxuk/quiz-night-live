import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.file.Files;
import java.util.regex.Pattern;

/**
 * Voice studio helper (PC only, never shipped): serves dev/voice-studio/ (the page that runs the Kokoro voice in the
 * browser) and web/ (to read the question bank and host lines), and saves the generated clips into web/voice/.
 *
 *   javac -d dev/build dev/VoiceStudio.java && java -cp dev/build VoiceStudio      then open http://localhost:8095/
 */
public class VoiceStudio {
    static final Pattern CLIP = Pattern.compile("[a-z0-9]{8,24}\\.ogg|index\\.json");

    public static void main(String[] args) throws Exception {
        File project = new File(args.length > 0 ? args[0] : ".").getCanonicalFile();
        File studio = new File(project, "dev/voice-studio"), web = new File(project, "web"), out = new File(web, "voice");
        //noinspection ResultOfMethodCallIgnored
        out.mkdirs();
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", 8095), 0);
        s.createContext("/", ex -> serve(ex, studio, ex.getRequestURI().getPath().equals("/") ? "index.html" : ex.getRequestURI().getPath().substring(1)));
        s.createContext("/web/", ex -> serve(ex, web, ex.getRequestURI().getPath().substring(5)));
        s.createContext("/save", ex -> {
            String name = ex.getRequestURI().getQuery() == null ? "" : ex.getRequestURI().getQuery().replaceFirst("^name=", "");
            if (!"POST".equals(ex.getRequestMethod()) || !CLIP.matcher(name).matches()) { reply(ex, 400, "bad name"); return; }
            try (InputStream in = ex.getRequestBody()) { Files.write(new File(out, name).toPath(), in.readAllBytes()); }
            reply(ex, 200, "ok");
        });
        s.createContext("/log", ex -> {    // progress lines from the page
            try (InputStream in = ex.getRequestBody()) { System.out.println(new String(in.readAllBytes(), "UTF-8")); System.out.flush(); }
            reply(ex, 200, "ok");
        });
        s.createContext("/have", ex -> {   // which clips already exist (so a run can resume)
            StringBuilder sb = new StringBuilder();
            File[] fs = out.listFiles();
            if (fs != null) for (File f : fs) if (f.getName().endsWith(".ogg")) sb.append(f.getName(), 0, f.getName().length() - 4).append('\n');
            reply(ex, 200, sb.toString());
        });
        s.start();
        System.out.println("Voice studio: http://localhost:8095/   (clips go to " + out + ")");
    }

    static void serve(HttpExchange ex, File root, String rel) throws IOException {
        File f = new File(root, rel).getCanonicalFile();
        if (!f.getPath().startsWith(root.getPath()) || !f.isFile()) { reply(ex, 404, "not found"); return; }
        String n = f.getName();
        String type = n.endsWith(".html") ? "text/html; charset=utf-8" : n.endsWith(".js") ? "application/javascript; charset=utf-8" : n.endsWith(".json") ? "application/json" : n.endsWith(".ogg") ? "audio/ogg" : "application/octet-stream";
        byte[] b = Files.readAllBytes(f.toPath());
        ex.getResponseHeaders().set("Content-Type", type);
        ex.getResponseHeaders().set("Cache-Control", "no-cache");
        ex.sendResponseHeaders(200, b.length);
        try (OutputStream o = ex.getResponseBody()) { o.write(b); }
    }

    static void reply(HttpExchange ex, int code, String text) throws IOException {
        byte[] b = text.getBytes("UTF-8");
        ex.getResponseHeaders().set("Content-Type", "text/plain; charset=utf-8");
        ex.sendResponseHeaders(code, b.length);
        try (OutputStream o = ex.getResponseBody()) { o.write(b); }
    }
}
