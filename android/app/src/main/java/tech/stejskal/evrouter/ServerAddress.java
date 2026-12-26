package tech.stejskal.evrouter;
import java.net.URI;
import java.util.Locale;
public final class ServerAddress {
    private ServerAddress() {}
    public static String normalize(String input) {
        try {
            URI u = new URI(input.trim());
            if (!"https".equalsIgnoreCase(u.getScheme()) || u.getHost() == null || u.getRawUserInfo() != null || u.getRawQuery() != null || u.getRawFragment() != null || (u.getPath() != null && !u.getPath().isEmpty() && !"/".equals(u.getPath())) || u.getPort() == 0 || u.getPort() > 65535) throw new IllegalArgumentException();
            return new URI("https", null, u.getHost().toLowerCase(Locale.ROOT), u.getPort() == 443 ? -1 : u.getPort(), null, null, null).toASCIIString();
        } catch (Exception e) { throw new IllegalArgumentException("Zadejte HTTPS adresu serveru bez cesty, hesla a dalších parametrů."); }
    }
    public static boolean sameOrigin(String origin, String destination) {
        try {
            URI a = new URI(normalize(origin)), b = new URI(destination);
            return "https".equalsIgnoreCase(b.getScheme()) && b.getRawUserInfo() == null && a.getHost().equalsIgnoreCase(b.getHost()) && (a.getPort() < 0 ? 443 : a.getPort()) == (b.getPort() < 0 ? 443 : b.getPort());
        } catch (Exception e) { return false; }
    }
}
