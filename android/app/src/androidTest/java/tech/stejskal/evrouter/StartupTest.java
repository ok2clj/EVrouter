package tech.stejskal.evrouter;
import androidx.test.ext.junit.rules.ActivityScenarioRule;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import org.junit.Rule;
import org.junit.Test;
import org.junit.runner.RunWith;
import static androidx.test.espresso.Espresso.onView;
import static androidx.test.espresso.action.ViewActions.*;
import static androidx.test.espresso.assertion.ViewAssertions.matches;
import static androidx.test.espresso.matcher.ViewMatchers.*;
@RunWith(AndroidJUnit4.class)
public class StartupTest {
    @Rule public ActivityScenarioRule<MainActivity> activity=new ActivityScenarioRule<>(MainActivity.class);
    @Test public void startsAndRejectsAnUnencryptedServerOnOlderAndNewerAndroid() {
        onView(withId(R.id.server_url)).check(matches(isDisplayed())).perform(replaceText("http://example.test"));
        onView(withText("Připojit")).perform(click());
        onView(withId(R.id.server_url)).check(matches(hasErrorText("Zadejte HTTPS adresu serveru bez cesty, hesla a dalších parametrů.")));
    }
}
