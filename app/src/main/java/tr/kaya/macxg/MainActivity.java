package tr.kaya.macxg;

import android.app.Activity;
import android.os.Bundle;
import android.content.*;
import android.webkit.*;
import android.util.Base64;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private WebView view;
    private final ExecutorService pool = Executors.newFixedThreadPool(5);
    private static final String PAGE = "file:///android_asset/index.html";

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xffedf8ff);
        getWindow().getDecorView().setSystemUiVisibility(android.view.View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
        view = new WebView(this);
        setContentView(view);
        WebSettings s = view.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBlockNetworkLoads(true);
        view.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return true;
            }
        });
        view.addJavascriptInterface(new Bridge(), "Native");
        view.loadUrl(PAGE);
    }

    public final class Bridge {
        @JavascriptInterface public void copy(String value) {
            runOnUiThread(() -> ((ClipboardManager)getSystemService(CLIPBOARD_SERVICE))
                .setPrimaryClip(ClipData.newPlainText("Maç xG Tanı", value)));
        }
        @JavascriptInterface public void get(String url, String id) {
            if (id != null && id.matches("[0-9]{1,12}") && !pool.isShutdown())
                pool.execute(() -> download(url, id));
        }
    }

    private void download(String url, String id) {
        HttpURLConnection c = null;
        int code = 0;
        byte[] body;
        try {
            URL u = new URL(url);
            String host = u.getHost();
            boolean ok = (host.equals("www.sofascore.com") &&
                (u.getPath().startsWith("/api/v1/") || u.getPath().equals("/tr")))
                || (host.equals("site.api.espn.com") && u.getPath().startsWith("/apis/"))
                || (host.equals("sports.core.api.espn.com") && u.getPath().matches(
                    "/v2/sports/soccer/leagues/[a-z0-9.]+/events/[0-9]+/competitions/[0-9]+/competitors/[0-9]+/statistics"))
                || (host.equals("webws.365scores.com") &&
                    (u.getPath().equals("/web/games/allscores/") || u.getPath().equals("/web/game/stats/")))
                || (host.equals("raw.githubusercontent.com") && u.getPath().matches(
                    "/kaya8403-droid/MacXG-Android/macxg-data/snapshots/[0-9]{4}-[0-9]{2}-[0-9]{2}[.]json"))
                || (host.equals("api.github.com") && u.getPath().matches(
                    "/repos/kaya8403-droid/MacXG-Android/contents/snapshots/[0-9]{4}-[0-9]{2}-[0-9]{2}[.]json"))
                || host.equals("a.espncdn.com");
            if (!ok || !"https".equals(u.getProtocol()) || u.getUserInfo()!=null || u.getPort()!=-1)
                throw new IOException("Adres kapsam dışında");
            c = (HttpURLConnection)u.openConnection();
            if (host.equals("api.github.com")) {
                c.setRequestProperty("Accept", "application/vnd.github.raw+json");
                c.setRequestProperty("User-Agent", "MacXG-Android");
            }
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(7500);
            c.setReadTimeout(10000);
            c.setUseCaches(false);
            code = c.getResponseCode();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            try (InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream()) {
                byte[] part = new byte[8192];
                int n;
                while (in != null && (n = in.read(part)) != -1) {
                    if (out.size()+n > 4194304) throw new IOException("4 MB sınırı");
                    out.write(part,0,n);
                }
            }
            body = out.toByteArray();
        } catch (Exception ex) {
            code = 0;
            body = ex.toString().getBytes(StandardCharsets.UTF_8);
        } finally {
            if (c!=null) c.disconnect();
        }
        String js = "window.__nativeCb(" + JSONObject.quote(id) + "," + code + ",'"
            + Base64.encodeToString(body, Base64.NO_WRAP) + "')";
        runOnUiThread(() -> {
            if (view!=null && PAGE.equals(view.getUrl())) view.evaluateJavascript(js,null);
        });
    }

    @Override protected void onDestroy() {
        pool.shutdownNow();
        view.removeJavascriptInterface("Native");
        view.destroy();
        view = null;
        super.onDestroy();
    }
}