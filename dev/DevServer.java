import live.quiznight.tv.GameServer;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileNotFoundException;

/**
 * Runs the same GameServer used inside the Android TV app, but on a PC,
 * serving files from the ../web folder. Handy for testing:
 *   TV screen:  http://localhost:8080/tv/
 *   Phones:     http://<this-pc-ip>:8080/
 */
public class DevServer {
    public static void main(String[] args) throws Exception {
        File root = new File(args.length > 0 ? args[0] : "web").getCanonicalFile();
        int port = args.length > 1 ? Integer.parseInt(args[1]) : 8080;
        GameServer s = new GameServer(port, path -> {
            File f = new File(root, path).getCanonicalFile();
            if (!f.getPath().startsWith(root.getPath()) || !f.isFile()) throw new FileNotFoundException(path);
            return new FileInputStream(f);
        }, true);
        s.setLogger(System.out::println);
        s.start();
        System.out.println("Serving " + root + "  ->  TV: http://localhost:" + port + "/tv/   Phones: http://<pc-ip>:" + port + "/");
        Thread.currentThread().join();
    }
}
