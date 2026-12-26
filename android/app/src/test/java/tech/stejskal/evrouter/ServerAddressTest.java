package tech.stejskal.evrouter;
import org.junit.Test;
import static org.junit.Assert.*;
public class ServerAddressTest {
    @Test public void acceptsOnlyHttpsOrigins() {
        assertEquals("https://evrouter.stejskal.tech",ServerAddress.normalize(" https://EVrouter.stejskal.tech:443/ "));
        for(String bad:new String[]{"http://server.test","https://user:pass@server.test","https://server.test/path","https://server.test?token=x","https://server.test#key","javascript:alert(1)","https://server.test:0"}) {
            try { ServerAddress.normalize(bad); fail("Accepted unsupported server address"); } catch(IllegalArgumentException expected) { }
        }
    }
    @Test public void neverTreatsAnotherHostOrPortAsTheSameOrigin() {
        String origin="https://evrouter.stejskal.tech";
        assertTrue(ServerAddress.sameOrigin(origin,origin+"/login"));
        assertFalse(ServerAddress.sameOrigin(origin,"https://evrouter.stejskal.tech.evil.test/"));
        assertFalse(ServerAddress.sameOrigin(origin,"https://evrouter.stejskal.tech:8443/"));
        assertFalse(ServerAddress.sameOrigin(origin,"http://evrouter.stejskal.tech/"));
    }
}
