package id.sch.mandualotim.app;

import android.Manifest;
import android.app.DownloadManager;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Typeface;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.Window;
import android.webkit.CookieManager;
import android.webkit.DownloadListener;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.URLUtil;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import id.sch.mandualotim.app.presensi.PresensiSecurityPlugin;

import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsClient;
import androidx.browser.customtabs.CustomTabsIntent;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import androidx.core.content.pm.PackageInfoCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class MainActivity extends BridgeActivity {
    private static final String APP_ORIGIN = "https://app.mandualotim.sch.id";
    private static final String OFFLINE_ASSET_URL = "file:///android_asset/public/offline.html";
    private static final int REQ_POST_NOTIFICATIONS = 1001;
    private static final String PREFS_NAME = "mandalotim_native_prefs";
    private static final String KEY_ASKED_NOTIF = "asked_post_notifications_v1";
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private long lastBackPressTime = 0L;
    private long splashStartTimeMs = 0L;
    private boolean hasLoadedAppOnce = false;
    private boolean isConstructing = false;
    private View splashOverlay = null;
    private volatile String pendingNotifFileName = null;
    private volatile Uri pendingNotifUri = null;
    private volatile String pendingNotifMime = null;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        isConstructing = true;
        registerPlugin(PresensiSecurityPlugin.class);
        super.onCreate(savedInstanceState);

        setupEdgeToEdgeInsets();
        setupSplashOverlay();

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            configureWebView(webView);
            configureWebViewClient(webView);
            setupDownloadListener(webView);
            webView.addJavascriptInterface(new AndroidNativeBridge(webView), "AndroidNativeBridge");
        }

        setupBackNavigation(webView);
        requestNotificationPermissionOnce();
        handleAuthDeepLink(getIntent(), webView, true);
        handleAppLinkIntent(getIntent(), webView, true);
        handleNotificationRouteIntent(getIntent(), webView, true);
        isConstructing = false;
    }

    @Override
    public void onDestroy() {
        downloadExecutor.shutdown();
        super.onDestroy();
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, @NonNull String[] permissions, @NonNull int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode == REQ_POST_NOTIFICATIONS
            && grantResults.length > 0
            && grantResults[0] == PackageManager.PERMISSION_GRANTED
            && pendingNotifUri != null
            && pendingNotifFileName != null) {
            String fName = pendingNotifFileName;
            Uri fUri = pendingNotifUri;
            String fMime = pendingNotifMime;
            pendingNotifFileName = null;
            pendingNotifUri = null;
            pendingNotifMime = null;
            showDownloadCompletedNotification(fName, fUri, fMime);
        }
    }

    private void requestNotificationPermissionOnce() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) {
            return;
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
            == PackageManager.PERMISSION_GRANTED) {
            return;
        }
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_ASKED_NOTIF, false)) {
            return;
        }
        prefs.edit().putBoolean(KEY_ASKED_NOTIF, true).apply();
        ActivityCompat.requestPermissions(
            this,
            new String[]{Manifest.permission.POST_NOTIFICATIONS},
            REQ_POST_NOTIFICATIONS
        );
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        if (isConstructing) {
            return;
        }
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        handleAuthDeepLink(intent, webView, false);
        handleAppLinkIntent(intent, webView, false);
        handleNotificationRouteIntent(intent, webView, false);
    }

    private String extractAppLinkRoute(Intent intent) {
        if (intent == null || !Intent.ACTION_VIEW.equals(intent.getAction())) {
            return null;
        }
        Uri data = intent.getData();
        if (data == null) {
            return null;
        }
        String scheme = data.getScheme();
        String host = data.getHost();
        if (!"https".equalsIgnoreCase(scheme) || !"app.mandualotim.sch.id".equalsIgnoreCase(host)) {
            return null;
        }
        String rawPath = data.getEncodedPath();
        String path = (rawPath == null || rawPath.isEmpty()) ? "/" : rawPath;
        if (path.startsWith("/api/") || "/api".equals(path) || path.startsWith("/.well-known/")) {
            return null;
        }
        StringBuilder route = new StringBuilder(path);
        String query = data.getEncodedQuery();
        if (query != null && !query.isEmpty()) {
            route.append('?').append(query);
        }
        String fragment = data.getEncodedFragment();
        if (fragment != null && !fragment.isEmpty()) {
            route.append('#').append(fragment);
        }
        return route.toString();
    }

    private void handleAppLinkIntent(Intent intent, WebView webView, boolean isColdStart) {
        String cleanRoute = extractAppLinkRoute(intent);
        if (cleanRoute == null || webView == null) {
            return;
        }
        intent.setData(null);
        navigateToAppRoute(webView, cleanRoute, isColdStart);
    }

    private void handleNotificationRouteIntent(Intent intent, WebView webView, boolean isColdStart) {
        if (intent == null || webView == null) {
            return;
        }
        String route = intent.getStringExtra("mandaapp_route");
        if (route == null || route.trim().isEmpty()) {
            return;
        }
        intent.removeExtra("mandaapp_route");
        final String cleanRoute = route.startsWith("/") ? route : ("/" + route);
        navigateToAppRoute(webView, cleanRoute, isColdStart);
    }

    private void navigateToAppRoute(WebView webView, String cleanRoute, boolean isColdStart) {
        final String normalizedRoute = (cleanRoute == null || cleanRoute.isEmpty())
            ? "/"
            : (cleanRoute.startsWith("/") ? cleanRoute : ("/" + cleanRoute));
        final String fullUrl = APP_ORIGIN + normalizedRoute;

        if (isColdStart || !hasLoadedAppOnce) {
            if ("/".equals(normalizedRoute)) {
                return;
            }
            webView.stopLoading();
            webView.loadUrl(fullUrl);
            return;
        }

        String jsCall = "(function(){try{if(window.__mandaNavigate){window.__mandaNavigate(" + JSONObject.quote(normalizedRoute) + ");return 'handled';}}catch(e){}return 'missing';})()";
        webView.post(() -> webView.evaluateJavascript(jsCall, result -> {
            if (!"\"handled\"".equals(result)) {
                webView.loadUrl(fullUrl);
            }
        }));
    }

    @Override
    public void onPause() {
        super.onPause();
        CookieManager.getInstance().flush();
    }

    private int dpToPx(int dp) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            dp,
            getResources().getDisplayMetrics()
        ));
    }

    private void setupSplashOverlay() {
        ViewGroup contentRoot = findViewById(android.R.id.content);
        if (contentRoot == null) {
            return;
        }
        splashStartTimeMs = System.currentTimeMillis();

        LinearLayout container = new LinearLayout(this);
        container.setOrientation(LinearLayout.VERTICAL);
        container.setGravity(Gravity.CENTER);
        container.setBackgroundColor(Color.parseColor("#0a241d"));
        container.setClickable(true);
        container.setFocusable(true);

        ImageView logo = new ImageView(this);
        logo.setImageResource(R.mipmap.ic_launcher);
        logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
        int logoPx = dpToPx(136);
        LinearLayout.LayoutParams logoParams = new LinearLayout.LayoutParams(logoPx, logoPx);
        container.addView(logo, logoParams);

        TextView versionText = new TextView(this);
        versionText.setText(getAppVersionLabel());
        versionText.setTextColor(Color.parseColor("#bbf7d0"));
        versionText.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        versionText.setTypeface(Typeface.MONOSPACE, Typeface.BOLD);
        versionText.setGravity(Gravity.CENTER);
        LinearLayout.LayoutParams verParams = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        verParams.topMargin = dpToPx(14);
        container.addView(versionText, verParams);

        FrameLayout.LayoutParams overlayParams = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        );
        contentRoot.addView(container, overlayParams);
        splashOverlay = container;

        // Safety timeout so splash never blocks slow networks
        mainHandler.postDelayed(this::dismissSplashOverlay, 2800L);
    }

    private String getAppVersionLabel() {
        try {
            PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
            if (pInfo != null && pInfo.versionName != null && !pInfo.versionName.trim().isEmpty()) {
                return "v" + pInfo.versionName.trim();
            }
        } catch (Exception ignored) {
            // Fallback below
        }
        return "v1.0.7";
    }

    private void dismissSplashOverlay() {
        if (splashOverlay == null) {
            return;
        }
        long elapsed = System.currentTimeMillis() - splashStartTimeMs;
        long waitMs = Math.max(0L, 1100L - elapsed);

        mainHandler.postDelayed(() -> {
            if (splashOverlay == null) {
                return;
            }
            final View target = splashOverlay;
            splashOverlay = null;
            target.animate()
                .alpha(0f)
                .setDuration(250L)
                .withEndAction(() -> {
                    ViewGroup parent = (ViewGroup) target.getParent();
                    if (parent != null) {
                        parent.removeView(target);
                    }
                    WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                    if (wv != null) {
                        wv.evaluateJavascript("try{window.__mandaSplashDismissed=true;window.dispatchEvent(new CustomEvent('mandaapp:splash-dismissed'));}catch(e){}", null);
                    }
                })
                .start();
        }, waitMs);
    }

    private boolean isNetworkConnected() {
        ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
        if (cm == null) {
            return false;
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && (
                caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
                || caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
            );
        }
        android.net.NetworkInfo info = cm.getActiveNetworkInfo();
        return info != null && info.isConnected();
    }

    private void configureWebViewClient(WebView webView) {
        if (getBridge() == null) {
            return;
        }
        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request != null ? request.getUrl() : null;
                if (url != null) {
                    String scheme = url.getScheme();
                    String host = url.getHost();
                    String path = url.getPath();
                    if ("market".equalsIgnoreCase(scheme)
                        || (host != null && "play.google.com".equalsIgnoreCase(host) && path != null && path.startsWith("/store/apps"))) {
                        launchPlayStoreListing(url.toString());
                        return true;
                    }
                    if ("accounts.google.com".equalsIgnoreCase(host)
                        || (APP_ORIGIN.equalsIgnoreCase(scheme + "://" + host)
                            && "/api/native-auth/google".equals(path))) {
                        launchAuthCustomTab(APP_ORIGIN + "/api/native-auth/google");
                        return true;
                    }
                }
                return super.shouldOverrideUrlLoading(view, request);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                if (url != null && url.startsWith(APP_ORIGIN)) {
                    hasLoadedAppOnce = true;
                    dismissSplashOverlay();
                } else if (url != null && url.equals(OFFLINE_ASSET_URL)) {
                    dismissSplashOverlay();
                }
            }

            @Override
            public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
                super.onReceivedHttpError(view, request, errorResponse);
                // Do not replace the active SPA screen on sub-resource or transient HTTP errors
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
                super.onReceivedError(view, request, error);
                if (request != null && request.isForMainFrame() && !hasLoadedAppOnce && !isNetworkConnected()) {
                    dismissSplashOverlay();
                    view.loadUrl(OFFLINE_ASSET_URL);
                }
            }
        });
    }

    private void handleAuthDeepLink(Intent intent, WebView webView, boolean isColdStart) {
        if (intent == null || webView == null) {
            return;
        }
        Uri data = intent.getData();
        if (data == null) {
            return;
        }
        if (!getString(R.string.custom_url_scheme).equals(data.getScheme()) || !"auth-callback".equals(data.getHost())) {
            return;
        }

        String code = data.getQueryParameter("code");
        String error = data.getQueryParameter("error");

        StringBuilder targetUrl = new StringBuilder(APP_ORIGIN).append("/auth/native-complete");
        if (error != null && !error.isEmpty()) {
            targetUrl.append("?error=").append(Uri.encode(error));
        } else if (code != null && !code.isEmpty()) {
            targetUrl.append("?code=").append(Uri.encode(code));
        } else {
            targetUrl.append("?error=no_code");
        }

        final String fallbackLoadUrl = targetUrl.toString();
        intent.setData(null);

        if (isColdStart) {
            webView.post(() -> webView.loadUrl(fallbackLoadUrl));
            return;
        }

        String jsCall = "(function(){try{"
            + "if(typeof window.__onNativeAuthCallback==='function'){"
            + "window.__onNativeAuthCallback(" + JSONObject.quote(code) + "," + JSONObject.quote(error) + ");"
            + "return 'handled';"
            + "}"
            + "}catch(e){}return 'missing';})()";

        webView.post(() -> webView.evaluateJavascript(jsCall, result -> {
            if (!"\"handled\"".equals(result)) {
                webView.loadUrl(fallbackLoadUrl);
            }
        }));
    }

    private void launchAuthCustomTab(String url) {
        if (url == null || !url.startsWith("https://")) {
            return;
        }
        runOnUiThread(() -> {
            Uri uri = Uri.parse(url);
            try {
                CustomTabColorSchemeParams colorParams = new CustomTabColorSchemeParams.Builder()
                    .setToolbarColor(Color.parseColor("#0a241d"))
                    .build();
                CustomTabsIntent customTabsIntent = new CustomTabsIntent.Builder()
                    .setDefaultColorSchemeParams(colorParams)
                    .setShowTitle(true)
                    .setUrlBarHidingEnabled(true)
                    .build();
                String customTabsPkg = CustomTabsClient.getPackageName(MainActivity.this, null);
                if (customTabsPkg != null && !customTabsPkg.isEmpty()) {
                    customTabsIntent.intent.setPackage(customTabsPkg);
                }
                customTabsIntent.launchUrl(MainActivity.this, uri);
            } catch (Exception e) {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (Exception ignored) {
                    Toast.makeText(MainActivity.this, "Tidak ada browser untuk membuka login Google", Toast.LENGTH_SHORT).show();
                }
            }
        });
    }

    private void setupEdgeToEdgeInsets() {
        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);

        View decorView = window.getDecorView();
        WindowInsetsControllerCompat controller = new WindowInsetsControllerCompat(window, decorView);
        controller.setAppearanceLightStatusBars(false);
        controller.setAppearanceLightNavigationBars(false);

        View contentView = findViewById(android.R.id.content);
        if (contentView != null) {
            contentView.setBackgroundColor(Color.parseColor("#0a241d"));
            ViewCompat.setOnApplyWindowInsetsListener(contentView, (v, windowInsets) -> {
                Insets insets = windowInsets.getInsets(
                    WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.ime()
                );
                v.setPadding(insets.left, insets.top, insets.right, insets.bottom);
                return WindowInsetsCompat.CONSUMED;
            });
            ViewCompat.requestApplyInsets(contentView);
        }
    }

    private void configureWebView(WebView webView) {
        WebSettings settings = webView.getSettings();
        settings.setBuiltInZoomControls(true);
        settings.setDisplayZoomControls(false); // Hide +/- buttons, keep pinch gesture
        settings.setSupportZoom(true);
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setAcceptCookie(true);
        cookieManager.setAcceptThirdPartyCookies(webView, true);
    }

    private void setupBackNavigation(WebView webView) {
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                if (webView == null) {
                    handleExitPrompt();
                    return;
                }
                webView.evaluateJavascript(
                    "(function(){try{return typeof window.__onAndroidBackPressed==='function'?Boolean(window.__onAndroidBackPressed()):false;}catch(e){return false;}})()",
                    result -> {
                        if ("true".equals(result)) {
                            return;
                        }
                        if (webView.canGoBack()) {
                            webView.goBack();
                        } else {
                            handleExitPrompt();
                        }
                    }
                );
            }
        });
    }

    private void handleExitPrompt() {
        long now = System.currentTimeMillis();
        if (now - lastBackPressTime < 2000L) {
            finish();
        } else {
            lastBackPressTime = now;
            Toast.makeText(this, "Tekan kembali sekali lagi untuk keluar", Toast.LENGTH_SHORT).show();
        }
    }

    private void setupDownloadListener(WebView webView) {
        webView.setDownloadListener(new DownloadListener() {
            @Override
            public void onDownloadStart(String url, String userAgent, String contentDisposition, String mimetype, long contentLength) {
                if (url == null || url.isEmpty()) {
                    return;
                }
                String resolvedMime = (mimetype != null && !mimetype.isEmpty()) ? mimetype : "application/octet-stream";
                String fileName = ensureFileExtension(
                    sanitizeFileName(URLUtil.guessFileName(url, contentDisposition, resolvedMime)),
                    resolvedMime
                );

                if (url.startsWith("http://") || url.startsWith("https://")) {
                    downloadHttpFile(url, userAgent, fileName, resolvedMime);
                } else if (url.startsWith("data:")) {
                    downloadExecutor.execute(() -> saveBase64ToDownloads(url, fileName, resolvedMime));
                } else if (url.startsWith("blob:")) {
                    String js = "(function(){"
                        + "fetch(" + JSONObject.quote(url) + ")"
                        + ".then(function(r){return r.blob();})"
                        + ".then(function(b){"
                        + "var reader=new FileReader();"
                        + "reader.onloadend=function(){"
                        + "if(window.AndroidNativeBridge&&reader.result){"
                        + "window.AndroidNativeBridge.saveBase64File(reader.result," + JSONObject.quote(fileName) + "," + JSONObject.quote(resolvedMime) + ");"
                        + "}"
                        + "};"
                        + "reader.readAsDataURL(b);"
                        + "})"
                        + ".catch(function(){});"
                        + "})();";
                    webView.post(() -> webView.evaluateJavascript(js, null));
                }
            }
        });
    }

    private void downloadHttpFile(String url, String userAgent, String fileName, String mimeType) {
        try {
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setMimeType(mimeType);
            String cookies = CookieManager.getInstance().getCookie(url);
            if (cookies != null && !cookies.isEmpty()) {
                request.addRequestHeader("Cookie", cookies);
            }
            if (userAgent != null && !userAgent.isEmpty()) {
                request.addRequestHeader("User-Agent", userAgent);
            }
            request.setTitle(fileName);
            request.setDescription("Mengunduh file dari MANDALOTIM App...");
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                request.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName);
            } else {
                request.setDestinationInExternalFilesDir(this, Environment.DIRECTORY_DOWNLOADS, fileName);
            }

            DownloadManager dm = (DownloadManager) getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm != null) {
                dm.enqueue(request);
                Toast.makeText(this, "Mengunduh " + fileName + "...", Toast.LENGTH_SHORT).show();
            }
        } catch (Exception e) {
            Toast.makeText(this, "Gagal mengunduh file", Toast.LENGTH_SHORT).show();
        }
    }

    private void saveBase64ToDownloads(String base64OrDataUrl, String filename, String mimeType) {
        try {
            String data = base64OrDataUrl;
            String resolvedMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "application/octet-stream";

            if (data.startsWith("data:")) {
                int commaIdx = data.indexOf(',');
                if (commaIdx > 0) {
                    String header = data.substring(5, commaIdx);
                    int semiIdx = header.indexOf(';');
                    if (semiIdx > 0) {
                        resolvedMime = header.substring(0, semiIdx);
                    }
                    data = data.substring(commaIdx + 1);
                }
            }

            byte[] fileBytes = Base64.decode(data, Base64.DEFAULT);
            String safeName = ensureFileExtension(sanitizeFileName(filename), resolvedMime);

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                ContentValues values = new ContentValues();
                values.put(MediaStore.Downloads.DISPLAY_NAME, safeName);
                values.put(MediaStore.Downloads.MIME_TYPE, resolvedMime);
                values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
                values.put(MediaStore.Downloads.IS_PENDING, 1);

                ContentResolver resolver = getContentResolver();
                Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                if (uri != null) {
                    try (OutputStream out = resolver.openOutputStream(uri)) {
                        if (out != null) {
                            out.write(fileBytes);
                        }
                    }
                    values.clear();
                    values.put(MediaStore.Downloads.IS_PENDING, 0);
                    resolver.update(uri, values, null, null);
                    showDownloadCompletedNotification(safeName, uri, resolvedMime);
                    runOnUiThread(() -> Toast.makeText(this, "Tersimpan di Download: " + safeName, Toast.LENGTH_LONG).show());
                }
            } else {
                File dir = getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                if (dir != null && (dir.exists() || dir.mkdirs())) {
                    File outFile = new File(dir, safeName);
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(fileBytes);
                    }
                    Uri contentUri = FileProvider.getUriForFile(this, getPackageName() + ".fileprovider", outFile);
                    showDownloadCompletedNotification(safeName, contentUri, resolvedMime);
                    Intent viewIntent = new Intent(Intent.ACTION_VIEW);
                    viewIntent.setDataAndType(contentUri, resolvedMime);
                    viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    runOnUiThread(() -> {
                        Toast.makeText(this, "File siap dibuka: " + safeName, Toast.LENGTH_LONG).show();
                        try {
                            startActivity(Intent.createChooser(viewIntent, "Buka " + safeName));
                        } catch (Exception ignored) {
                            // No handler app available for this mime type
                        }
                    });
                }
            }
        } catch (Exception e) {
            runOnUiThread(() -> Toast.makeText(this, "Gagal menyimpan file", Toast.LENGTH_SHORT).show());
        }
    }

    private void showDownloadCompletedNotification(String fileName, Uri fileUri, String mimeType) {
        if (fileUri == null) {
            return;
        }
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                    SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
                    boolean alreadyAsked = prefs.getBoolean(KEY_ASKED_NOTIF, false);
                    boolean canAskAgain = !alreadyAsked
                        || ActivityCompat.shouldShowRequestPermissionRationale(this, Manifest.permission.POST_NOTIFICATIONS);
                    if (canAskAgain) {
                        pendingNotifFileName = fileName;
                        pendingNotifUri = fileUri;
                        pendingNotifMime = mimeType;
                        prefs.edit().putBoolean(KEY_ASKED_NOTIF, true).apply();
                        runOnUiThread(() -> ActivityCompat.requestPermissions(
                            MainActivity.this,
                            new String[]{Manifest.permission.POST_NOTIFICATIONS},
                            REQ_POST_NOTIFICATIONS
                        ));
                    }
                    return;
                }
            }

            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) {
                return;
            }

            String channelId = "mandaapp_downloads";
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                NotificationChannel channel = new NotificationChannel(
                    channelId,
                    "Unduhan Dokumen",
                    NotificationManager.IMPORTANCE_HIGH
                );
                channel.setDescription("Notifikasi file laporan dan dokumen yang berhasil diunduh");
                nm.createNotificationChannel(channel);
            }

            String safeMime = (mimeType != null && !mimeType.isEmpty()) ? mimeType : "*/*";
            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
            viewIntent.setDataAndType(fileUri, safeMime);
            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);

            int notifId = (int) (System.currentTimeMillis() & 0x7FFFFFFF);
            int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                piFlags |= PendingIntent.FLAG_IMMUTABLE;
            }
            PendingIntent pendingIntent = PendingIntent.getActivity(this, notifId, viewIntent, piFlags);

            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, channelId)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle(fileName)
                .setContentText("Unduhan selesai • Ketuk untuk membuka file")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .setContentIntent(pendingIntent);

            nm.notify(notifId, builder.build());
        } catch (Exception ignored) {
            // Do not interrupt user download flow if notification permission/manager is unavailable
        }
    }

    private String sanitizeFileName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "mandalotim-download-" + System.currentTimeMillis();
        }
        return raw.replaceAll("[\\\\/:*?\"<>|]", "_").trim();
    }

    private String ensureFileExtension(String safeName, String mimeType) {
        if (mimeType == null || mimeType.trim().isEmpty()) {
            return safeName;
        }
        String lowerMime = mimeType.toLowerCase(Locale.ROOT).split(";")[0].trim();
        String expectedExt = null;
        if ("application/pdf".equals(lowerMime)) {
            expectedExt = "pdf";
        } else if ("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".equals(lowerMime)) {
            expectedExt = "xlsx";
        } else if ("application/vnd.ms-excel".equals(lowerMime)) {
            expectedExt = "xls";
        } else if ("text/csv".equals(lowerMime)) {
            expectedExt = "csv";
        } else if ("image/png".equals(lowerMime)) {
            expectedExt = "png";
        } else if ("image/jpeg".equals(lowerMime)) {
            expectedExt = "jpg";
        } else {
            expectedExt = MimeTypeMap.getSingleton().getExtensionFromMimeType(lowerMime);
        }

        if (expectedExt == null || expectedExt.isEmpty()) {
            return safeName;
        }

        String lowerName = safeName.toLowerCase(Locale.ROOT);
        if (lowerName.endsWith(".bin") && safeName.length() > 4) {
            return safeName.substring(0, safeName.length() - 4) + "." + expectedExt;
        }
        if (!safeName.contains(".")) {
            return safeName + "." + expectedExt;
        }
        return safeName;
    }

    public class AndroidNativeBridge {
        private final WebView webView;

        AndroidNativeBridge(WebView webView) {
            this.webView = webView;
        }

        @JavascriptInterface
        public void openAuthUrl(String url) {
            launchAuthCustomTab(url);
        }

        @JavascriptInterface
        public void printCurrentPage() {
            runOnUiThread(() -> {
                try {
                    PrintManager printManager = (PrintManager) getSystemService(Context.PRINT_SERVICE);
                    if (printManager == null) {
                        Toast.makeText(MainActivity.this, "Layanan cetak tidak tersedia", Toast.LENGTH_SHORT).show();
                        return;
                    }
                    String pageTitle = webView.getTitle();
                    String jobName = (pageTitle != null && !pageTitle.trim().isEmpty())
                        ? pageTitle.trim()
                        : "MANDALOTIM App - Dokumen";
                    PrintDocumentAdapter printAdapter = webView.createPrintDocumentAdapter(jobName);
                    printManager.print(jobName, printAdapter, new PrintAttributes.Builder().build());
                } catch (Exception e) {
                    Toast.makeText(MainActivity.this, "Gagal membuka dialog cetak", Toast.LENGTH_SHORT).show();
                }
            });
        }

        @JavascriptInterface
        public void saveBase64File(String base64OrDataUrl, String filename, String mimeType) {
            saveBase64ToDownloads(base64OrDataUrl, filename, mimeType);
        }

        @JavascriptInterface
        public String getAppVersionInfo() {
            try {
                PackageInfo pInfo = getPackageManager().getPackageInfo(getPackageName(), 0);
                JSONObject json = new JSONObject();
                json.put("versionCode", PackageInfoCompat.getLongVersionCode(pInfo));
                json.put("versionName", pInfo.versionName != null ? pInfo.versionName : "1.0.0");
                json.put("packageName", getPackageName());
                return json.toString();
            } catch (Exception e) {
                return "{\"versionCode\":0,\"versionName\":\"0.0.0\",\"packageName\":\"" + getPackageName() + "\"}";
            }
        }

        @JavascriptInterface
        public void openPlayStore(String targetUrl) {
            launchPlayStoreListing(targetUrl);
        }
    }

    private void launchPlayStoreListing(String rawUrl) {
        runOnUiThread(() -> {
            String pkgId = getPackageName();
            if (rawUrl != null && !rawUrl.trim().isEmpty()) {
                try {
                    Uri parsed = Uri.parse(rawUrl.trim());
                    String idParam = parsed.getQueryParameter("id");
                    if (idParam != null && !idParam.trim().isEmpty()) {
                        pkgId = idParam.trim();
                    }
                } catch (Exception ignored) {
                    // Fallback to package name
                }
            }

            Uri marketUri = Uri.parse("market://details?id=" + Uri.encode(pkgId));
            String webUrl = (rawUrl != null && rawUrl.startsWith("https://"))
                ? rawUrl.trim()
                : ("https://play.google.com/store/apps/details?id=" + Uri.encode(pkgId));

            try {
                Intent playIntent = new Intent(Intent.ACTION_VIEW, marketUri);
                playIntent.setPackage("com.android.vending");
                playIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(playIntent);
                return;
            } catch (ActivityNotFoundException ignored) {
                // Fall back to any store or browser
            }

            try {
                Intent storeIntent = new Intent(Intent.ACTION_VIEW, marketUri);
                storeIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(storeIntent);
                return;
            } catch (ActivityNotFoundException ignored) {
                // Fall back to HTTPS Play Store listing in browser
            }

            try {
                Intent browserIntent = new Intent(Intent.ACTION_VIEW, Uri.parse(webUrl));
                browserIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(browserIntent);
            } catch (Exception e) {
                Toast.makeText(MainActivity.this, "Tidak dapat membuka Google Play Store", Toast.LENGTH_SHORT).show();
            }
        });
    }
}
