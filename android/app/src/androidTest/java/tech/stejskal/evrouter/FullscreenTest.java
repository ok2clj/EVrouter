package tech.stejskal.evrouter;

import android.content.Context;
import android.os.Build;
import android.os.SystemClock;
import android.view.View;
import android.view.WindowInsets;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import androidx.test.core.app.ActivityScenario;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.Test;
import org.junit.runner.RunWith;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.assertion.ViewAssertions.doesNotExist;
import static androidx.test.espresso.matcher.ViewMatchers.withText;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class FullscreenTest {
    @Test public void contentFillsScreenWithoutToolbarAndRemainsFullscreenAfterResume() {
        Context context = InstrumentationRegistry.getInstrumentation().getTargetContext();
        context.getSharedPreferences("evrouter", Context.MODE_PRIVATE).edit().putString("server", "https://127.0.0.1:1").commit();
        try (ActivityScenario<MainActivity> scenario = ActivityScenario.launch(MainActivity.class)) {
            // Render a local page: this UI test must not depend on the public server
            // or on the emulator's installed Chrome version.
            scenario.onActivity(activity -> {
                WebView web = activity.findViewById(R.id.web_content);
                web.stopLoading(); web.setWebViewClient(new WebViewClient());
                View content = activity.findViewById(R.id.app_content);
                ((android.view.ViewGroup) content).getChildAt(0).setVisibility(View.GONE);
                web.setVisibility(View.VISIBLE);
                web.loadData("<html><body>EVrouter fullscreen test</body></html>", "text/html", "UTF-8");
            });
            for (String label : new String[]{"Zpět", "Obnovit", "Server", "Prohlížeč"}) onView(withText(label)).check(doesNotExist());
            assertFullscreen(scenario);
            scenario.moveToState(androidx.lifecycle.Lifecycle.State.CREATED);
            scenario.moveToState(androidx.lifecycle.Lifecycle.State.RESUMED);
            assertFullscreen(scenario);
        } finally {
            context.getSharedPreferences("evrouter", Context.MODE_PRIVATE).edit().clear().commit();
        }
    }
    private void assertFullscreen(ActivityScenario<MainActivity> scenario) {
        AtomicBoolean fullscreen = new AtomicBoolean(false);
        long deadline = SystemClock.uptimeMillis() + 5000;
        do {
            InstrumentationRegistry.getInstrumentation().waitForIdleSync();
            scenario.onActivity(activity -> {
                View content = activity.findViewById(R.id.app_content);
                View web = activity.findViewById(R.id.web_content);
                boolean fillsContent = web.getHeight() > 0 && web.getTop() == content.getPaddingTop()
                    && web.getBottom() == content.getHeight() - content.getPaddingBottom();
                if (Build.VERSION.SDK_INT >= 30) {
                    WindowInsets insets = content.getRootWindowInsets();
                    fullscreen.set(fillsContent && insets != null
                        && !insets.isVisible(WindowInsets.Type.statusBars())
                        && !insets.isVisible(WindowInsets.Type.navigationBars()));
                } else {
                    int flags = activity.getWindow().getDecorView().getSystemUiVisibility();
                    fullscreen.set(fillsContent && (flags & View.SYSTEM_UI_FLAG_FULLSCREEN) != 0
                        && (flags & View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) != 0
                        && (flags & View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY) != 0);
                }
            });
            if (!fullscreen.get()) SystemClock.sleep(100);
        } while (!fullscreen.get() && SystemClock.uptimeMillis() < deadline);
        assertTrue("Web content should fill its container with status and navigation bars hidden", fullscreen.get());
    }
}
