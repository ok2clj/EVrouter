package tech.stejskal.evrouter;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.GeolocationPermissions;
import android.webkit.SslErrorHandler;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class MainActivity extends Activity {
    private WebView web;
    private LinearLayout root, errorBox;
    private TextView errorText;
    private SharedPreferences prefs;
    private String origin;
    private GeolocationPermissions.Callback locationCallback;
    private String locationOrigin;
    private ValueCallback<Uri[]> fileCallback;
    private static final int LOCATION = 101, FILE = 102;
    private boolean modernWebView;

    private int dp(int n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private Button button(String text, Runnable click) { Button b = new Button(this); b.setText(text); b.setMinHeight(dp(48)); b.setOnClickListener(v -> click.run()); return b; }

    @SuppressLint("SetJavaScriptEnabled")
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = getSharedPreferences("evrouter", MODE_PRIVATE);
        origin = prefs.getString("server", "https://evrouter.stejskal.tech");
        root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL);
        root.setId(R.id.app_content);
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            // Keep fields above the keyboard and controls clear of camera cutouts,
            // without reserving space for hidden or transient system bars.
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
                v.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            } else {
                int left = 0, top = 0, right = 0;
                int bottom = Math.max(0, insets.getSystemWindowInsetBottom() - insets.getStableInsetBottom());
                if (Build.VERSION.SDK_INT >= 28 && insets.getDisplayCutout() != null) {
                    android.view.DisplayCutout cutout = insets.getDisplayCutout();
                    left = cutout.getSafeInsetLeft(); top = cutout.getSafeInsetTop(); right = cutout.getSafeInsetRight();
                    bottom = Math.max(bottom, cutout.getSafeInsetBottom());
                }
                v.setPadding(left, top, right, bottom);
            }
            return insets;
        });
        errorBox = new LinearLayout(this); errorBox.setOrientation(LinearLayout.VERTICAL); errorBox.setPadding(dp(20),dp(20),dp(20),dp(20));
        errorText = new TextView(this); errorText.setTextSize(17); errorBox.addView(errorText);
        errorBox.addView(button("Zkusit znovu", this::loadServer)); errorBox.addView(button("Změnit adresu serveru", this::serverDialog)); errorBox.addView(button("Aktualizovat WebView / Chrome", () -> external("https://play.google.com/store/apps/details?id=" + (Build.VERSION.SDK_INT <= 28 ? "com.android.chrome" : "com.google.android.webview"))));
        root.addView(errorBox); errorBox.setVisibility(View.GONE);
        web = new WebView(this); web.setId(R.id.web_content); root.addView(web, new LinearLayout.LayoutParams(-1,0,1));
        WebSettings settings = web.getSettings(); settings.setJavaScriptEnabled(true); settings.setDomStorageEnabled(true); settings.setAllowFileAccess(false); settings.setAllowContentAccess(false); settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setUserAgentString(settings.getUserAgentString() + " EVrouterAndroid/0.2.1");
        settings.setGeolocationEnabled(true); CookieManager.getInstance().setAcceptThirdPartyCookies(web, false);
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(settings.getUserAgentString()); modernWebView = m.find() && Integer.parseInt(m.group(1)) >= 119;
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                String url = request.getUrl().toString();
                if (ServerAddress.sameOrigin(origin, url)) return false;
                if (request.hasGesture() && "https".equalsIgnoreCase(request.getUrl().getScheme())) external(url);
                return true;
            }
            @Override public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) { handler.cancel(); showError("Certifikát serveru nelze ověřit. Zkontrolujte HTTPS adresu, certifikát a datum telefonu."); }
            @Override public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) { if (request.isForMainFrame()) showError("Server není dostupný. Zkontrolujte připojení a adresu serveru."); }
            @Override public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse response) { if (request.isForMainFrame()) showError("Server vrátil HTTP " + response.getStatusCode() + ". Zkuste připojení později."); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public void onGeolocationPermissionsShowPrompt(String source, GeolocationPermissions.Callback callback) {
                if (!ServerAddress.sameOrigin(origin, source)) { callback.invoke(source, false, false); return; }
                locationCallback = callback; locationOrigin = source;
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED || checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED) answerLocation(true);
                else requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}, LOCATION);
            }
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null); fileCallback = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT); intent.setType("application/json"); intent.addCategory(Intent.CATEGORY_OPENABLE);
                try { startActivityForResult(intent, FILE); } catch (Exception e) { fileCallback.onReceiveValue(null); fileCallback = null; }
                return true;
            }
        });
        web.setDownloadListener((url, agent, disposition, mime, size) -> new AlertDialog.Builder(this).setTitle("Stažení souboru").setMessage("Export dat otevřete v běžném prohlížeči, kde jste přihlášení ke stejnému serveru.").setPositiveButton("Otevřít prohlížeč", (d,w) -> external(origin)).setNegativeButton("Zavřít",null).show());
        setContentView(root);
        enterFullscreen();
        if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        if (!prefs.contains("server")) serverDialog(); else loadServer();
    }
    @SuppressWarnings("deprecation")
    private void enterFullscreen() {
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams attributes = getWindow().getAttributes();
            attributes.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(attributes);
        }
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController controller = getWindow().getInsetsController();
            if (controller != null) {
                controller.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                controller.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN |
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN |
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
        }
    }
    @Override public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) enterFullscreen();
    }
    private void external(String url) { try { if ("https".equalsIgnoreCase(Uri.parse(url).getScheme())) startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { showError("V telefonu není dostupný prohlížeč."); } }
    private void loadServer() { if (!modernWebView) { showError("Tento WebView je příliš starý. Je potřeba Chrome / Android System WebView 119 nebo novější. Po aktualizaci zvolte Zkusit znovu nebo aplikaci znovu spusťte."); return; } errorBox.setVisibility(View.GONE); web.setVisibility(View.VISIBLE); web.loadUrl(origin); }
    private void showError(String message) { errorText.setText(message); errorBox.setVisibility(View.VISIBLE); web.setVisibility(View.GONE); }
    private void serverDialog() {
        EditText input = new EditText(this); input.setId(R.id.server_url); input.setSingleLine(true); input.setInputType(android.text.InputType.TYPE_CLASS_TEXT | android.text.InputType.TYPE_TEXT_VARIATION_URI); input.setText(origin);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle("Adresa serveru EVrouter").setMessage("Použijte vlastní server s účty EVrouteru. Připojení k serveru vyžaduje internet.").setView(input).setPositiveButton("Připojit",null).setNegativeButton("Zrušit", (d,w) -> { if (!prefs.contains("server")) finish(); }).create();
        dialog.setOnCancelListener(d -> { if (!prefs.contains("server")) finish(); });
        dialog.setOnShowListener(d -> dialog.getButton(AlertDialog.BUTTON_POSITIVE).setOnClickListener(v -> {
            try {
                String next = ServerAddress.normalize(input.getText().toString());
                if (!next.equals(origin)) { new AlertDialog.Builder(this).setTitle("Změnit server?").setMessage("Připojíte se k " + next + ". Přihlašovací údaje zadávejte pouze serveru, kterému důvěřujete.").setPositiveButton("Změnit", (x,y) -> { applyServer(next); dialog.dismiss(); }).setNegativeButton("Zrušit",null).show(); }
                else { applyServer(next); dialog.dismiss(); }
            } catch (IllegalArgumentException e) { input.setError(e.getMessage()); }
        })); dialog.show();
    }
    private void applyServer(String next) { answerLocation(false); web.stopLoading(); web.clearHistory(); origin = next; prefs.edit().putString("server",origin).apply(); loadServer(); }
    private void answerLocation(boolean allowed) { if (locationCallback != null) locationCallback.invoke(locationOrigin, allowed, false); locationCallback = null; locationOrigin = null; }
    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) { super.onRequestPermissionsResult(code,permissions,results); if (code == LOCATION) { boolean allowed = false; for (int result : results) allowed |= result == PackageManager.PERMISSION_GRANTED; answerLocation(allowed); } }
    @Override protected void onActivityResult(int request, int result, Intent data) { super.onActivityResult(request,result,data); if (request == FILE && fileCallback != null) { fileCallback.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null); fileCallback = null; } }
    private void goBack() { if (web.getVisibility() == View.VISIBLE && web.canGoBack()) web.goBack(); else finish(); }
    // API 33+ uses the dispatcher registered in onCreate; this override serves older Android.
    @SuppressLint("GestureBackNavigation")
    @Override public void onBackPressed() { goBack(); }
    @Override protected void onPause() { CookieManager.getInstance().flush(); web.onPause(); super.onPause(); }
    @Override protected void onResume() { super.onResume(); if (web != null) { web.onResume(); root.post(this::enterFullscreen); } }
    @Override protected void onDestroy() { answerLocation(false); if (fileCallback != null) fileCallback.onReceiveValue(null); web.destroy(); super.onDestroy(); }
}
