import javax.swing.*;
import java.awt.*;
import java.io.File;
import java.net.DatagramSocket;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.ServerSocket;
import java.net.URI;
import java.nio.charset.StandardCharsets;

/**
 * Quiz Night for Windows: this laptop is the host. Starts the game server (RelayServer) in this process, opens the TV
 * screen full screen in Edge, and shows a small control window with the address phones use. Show the laptop on any TV
 * with HDMI or Windows+K (screen mirroring). Built into "Quiz Night.exe" by build-exe.cmd.
 */
public class QuizNightDesktop {
    static final Color BG = new Color(0x1c1030), CARD = new Color(0x2b1a47), GOLD = new Color(0xffcf5a), TEXT = new Color(0xf4ecff), DIM = new Color(0xc9b8e6);
    static int port = 8090;
    static String ip;

    public static void main(String[] args) throws Exception {
        try { UIManager.setLookAndFeel(UIManager.getSystemLookAndFeelClassName()); } catch (Exception ignored) { }
        File web = findWeb();
        if (web == null) { fail("The game files (web folder) were not found next to Quiz Night.exe."); return; }
        port = freePort(8090);
        ip = lanIp();
        Thread server = new Thread(() -> {
            try { RelayServer.main(new String[]{web.getPath(), String.valueOf(port)}); }
            catch (Exception e) { SwingUtilities.invokeLater(() -> fail("The game server could not start: " + e.getMessage())); }
        }, "server");
        server.setDaemon(true);
        server.start();
        waitForServer();
        SwingUtilities.invokeLater(QuizNightDesktop::window);
        openTvScreen();
    }

    static File findWeb() throws Exception {
        String jar = new File(QuizNightDesktop.class.getProtectionDomain().getCodeSource().getLocation().toURI()).getParent();
        for (String c : new String[]{jar + "/web", jar + "/../web", "web", "../web"}) {
            File f = new File(c).getCanonicalFile();
            if (new File(f, "tv/index.html").isFile()) return f;
        }
        return null;
    }

    static int freePort(int want) {
        for (int p = want; p < want + 20; p++) try (ServerSocket s = new ServerSocket()) { s.bind(new InetSocketAddress(p)); return p; } catch (Exception ignored) { }
        return want;
    }

    // the address of the network the laptop uses to reach the internet (Wi-Fi or cable); no packet is sent
    static String lanIp() {
        try (DatagramSocket s = new DatagramSocket()) {
            s.connect(InetAddress.getByName("8.8.8.8"), 53);
            String a = s.getLocalAddress().getHostAddress();
            if (!a.startsWith("0.") && !a.equals("127.0.0.1")) return a;
        } catch (Exception ignored) { }
        try { return InetAddress.getLocalHost().getHostAddress(); } catch (Exception e) { return "localhost"; }
    }

    static void waitForServer() {
        for (int i = 0; i < 50; i++) {
            try (java.net.Socket s = new java.net.Socket()) { s.connect(new InetSocketAddress("127.0.0.1", port), 300); return; }
            catch (Exception e) { try { Thread.sleep(200); } catch (InterruptedException ignored) { } }
        }
    }

    static String tvUrl() { return "http://" + ip + ":" + port + "/tv/?mode=local"; }
    static String phoneUrl() { return "http://" + ip + ":" + port; }

    static void openTvScreen() {
        String[] edges = { System.getenv("ProgramFiles(x86)") + "\\Microsoft\\Edge\\Application\\msedge.exe", System.getenv("ProgramFiles") + "\\Microsoft\\Edge\\Application\\msedge.exe" };
        for (String e : edges) {
            if (e != null && new File(e).isFile()) {
                try {
                    new ProcessBuilder(e, "--app=" + tvUrl(), "--start-fullscreen", "--autoplay-policy=no-user-gesture-required").start();
                    return;
                } catch (Exception ignored) { }
            }
        }
        try { Desktop.getDesktop().browse(new URI(tvUrl())); } catch (Exception ignored) { }
    }

    // Windows blocks phones on a "Public" Wi-Fi
    static boolean publicNetwork() {
        try {
            Process p = new ProcessBuilder("powershell", "-NoProfile", "-Command",
                "$r = Get-NetRoute -DestinationPrefix '0.0.0.0/0' | Sort-Object RouteMetric | Select-Object -First 1; (Get-NetConnectionProfile -InterfaceIndex $r.InterfaceIndex).NetworkCategory").start();
            String out = new String(p.getInputStream().readAllBytes(), StandardCharsets.UTF_8).trim();
            return out.equalsIgnoreCase("Public");
        } catch (Exception e) { return false; }
    }

    static JLabel label(String html, int size, Color c) {
        JLabel l = new JLabel("<html>" + html + "</html>");
        l.setFont(new Font("Segoe UI", Font.PLAIN, size));
        l.setForeground(c);
        l.setAlignmentX(Component.LEFT_ALIGNMENT);
        return l;
    }

    static JButton button(String text, boolean primary, Runnable r) {
        JButton b = new JButton(text);
        b.setFont(new Font("Segoe UI", Font.BOLD, 15));
        b.setFocusPainted(false);
        b.setBackground(primary ? GOLD : CARD);
        b.setForeground(primary ? new Color(0x2a1640) : TEXT);
        b.setBorder(BorderFactory.createEmptyBorder(10, 18, 10, 18));
        b.setOpaque(true);
        b.setContentAreaFilled(true);
        b.setCursor(Cursor.getPredefinedCursor(Cursor.HAND_CURSOR));
        b.addActionListener(e -> r.run());
        return b;
    }

    static void window() {
        JFrame f = new JFrame("Quiz Night");
        try { f.setIconImage(Toolkit.getDefaultToolkit().getImage(new File(findWeb(), "img/icon.png").getPath())); } catch (Exception ignored) { }
        JPanel p = new JPanel();
        p.setBackground(BG);
        p.setLayout(new BoxLayout(p, BoxLayout.Y_AXIS));
        p.setBorder(BorderFactory.createEmptyBorder(22, 26, 22, 26));
        p.add(label("<b>Quiz Night is running</b>", 22, GOLD));
        p.add(Box.createVerticalStrut(10));
        p.add(label("<b>1. Show this laptop on the TV</b><br>HDMI cable, or press <b>Windows + K</b> and pick the TV<br>(on a Samsung: Source &rarr; Screen Mirroring if it doesn't appear).", 14, TEXT));
        p.add(Box.createVerticalStrut(10));
        p.add(label("<b>2. Phones join</b> on the same Wi-Fi: scan the QR code on the TV, or open<br><span style='font-size:18px;color:#ffcf5a'><b>" + phoneUrl() + "</b></span>", 14, TEXT));
        p.add(Box.createVerticalStrut(10));
        JLabel warn = label("", 13, new Color(0xff8a8a));
        p.add(warn);
        p.add(Box.createVerticalStrut(14));
        JPanel row = new JPanel(new FlowLayout(FlowLayout.LEFT, 0, 0));
        row.setBackground(BG);
        row.setAlignmentX(Component.LEFT_ALIGNMENT);
        row.add(button("Open the TV screen", true, QuizNightDesktop::openTvScreen));
        row.add(Box.createHorizontalStrut(10));
        row.add(button("Wi-Fi settings", false, () -> { try { new ProcessBuilder("cmd", "/c", "start", "ms-settings:network-wifi").start(); } catch (Exception ignored) { } }));
        row.add(Box.createHorizontalStrut(10));
        row.add(button("Stop Quiz Night", false, () -> System.exit(0)));
        p.add(row);
        p.add(Box.createVerticalStrut(12));
        p.add(label("F11 leaves full screen. Closing this window stops the game.", 12, DIM));
        f.setContentPane(p);
        f.setDefaultCloseOperation(JFrame.EXIT_ON_CLOSE);
        f.pack();
        f.setLocationRelativeTo(null);
        f.setVisible(true);
        new Thread(() -> {
            if (publicNetwork()) SwingUtilities.invokeLater(() -> {
                warn.setText("<html><b>This Wi-Fi is set to Public, so Windows blocks the phones.</b><br>Click Wi-Fi settings, open this network and choose <b>Private network</b>.</html>");
                f.pack();
            });
        }).start();
    }

    static void fail(String msg) {
        JOptionPane.showMessageDialog(null, msg, "Quiz Night", JOptionPane.ERROR_MESSAGE);
        System.exit(1);
    }
}
