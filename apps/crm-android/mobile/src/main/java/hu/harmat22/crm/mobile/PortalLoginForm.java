package hu.harmat22.crm.mobile;

import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;

/** Reuse the official nonce, but render an entry form that cannot submit itself. */
final class PortalLoginForm {
    final String url, lang, nonce;
    final List<String> cookies;

    private PortalLoginForm(String url, String lang, String nonce, List<String> cookies) {
        this.url = url; this.lang = lang; this.nonce = nonce; this.cookies = cookies;
    }

    static PortalLoginForm load(boolean chinese) throws IOException {
        String lang = chinese ? "zh" : "hu";
        String url = PortalPolicy.ORIGIN + "/sales/?wp_lang=" + (chinese ? "zh_CN" : "hu_HU");
        HttpURLConnection conn = (HttpURLConnection) URI.create(url).toURL().openConnection();
        try {
            conn.setInstanceFollowRedirects(false);
            conn.setConnectTimeout(10000); conn.setReadTimeout(10000); conn.setUseCaches(false);
            conn.setRequestProperty("Cache-Control", "no-store");
            if (conn.getResponseCode() != 200) throw new IOException("Login page unavailable");
            String html;
            try (InputStream input = conn.getInputStream()) { html = PortalClient.readBody(input, 256 * 1024); }
            String nonce = nonce(html, url, lang);
            List<String> cookies = new ArrayList<>();
            conn.getHeaderFields().forEach((header, values) -> {
                if (!"Set-Cookie".equalsIgnoreCase(header)) return;
                for (String value : values) {
                    if (value.startsWith("epl_wp_session=") || value.startsWith("wordpress_test_cookie=")) cookies.add(value);
                }
            });
            return new PortalLoginForm(url, lang, nonce, cookies);
        } finally { conn.disconnect(); }
    }

    static String nonce(String html, String url, String lang) throws IOException {
        Element form = Jsoup.parse(html, url)
            .selectFirst("body.harmat-portal-login-sales form[method=post]:has(input[name=harmat_portal_action][value=login])");
        if (form == null || !url.equals(form.absUrl("action"))
            || form.selectFirst("input[name=harmat_portal][value=sales]") == null
            || form.selectFirst("input[name=harmat_portal_lang][value=" + lang + "]") == null
            || form.selectFirst("input[name=log]") == null || form.selectFirst("input[name=pwd][type=password]") == null) {
            throw new IOException("Unexpected sales login form");
        }
        Element field = form.selectFirst("input[name=_wpnonce][type=hidden]");
        String nonce = field == null ? "" : field.val();
        if (!nonce.matches("[A-Za-z0-9]{6,32}")) throw new IOException("Login nonce unavailable");
        return nonce;
    }

    String entryHtml() {
        boolean zh = lang.equals("zh");
        return "<!doctype html><html lang='" + lang + "'><meta charset='utf-8'>"
            + "<meta name='viewport' content='width=device-width, initial-scale=1'>"
            + "<meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'\">"
            + "<style>body{margin:0;padding:12px 3px;color:#21332d;background:#efefea;font:16px sans-serif}"
            + "label{display:block;margin:10px 0 16px}input:not([type=checkbox]){box-sizing:border-box;display:block;width:100%;margin-top:5px;"
            + "padding:10px;border:1px solid #aeb9af;border-radius:6px;color:#21332d;background:#fafaf6;font-size:16px}"
            + "input[type=checkbox]{margin:0 6px 0 0}</style>"
            + "<form method='post'><label>" + (zh ? "用户名或邮箱" : "Felhasználónév vagy e-mail")
            + "<input id='log' name='log' autocomplete='username' maxlength='320'></label><label>" + (zh ? "密码" : "Jelszó")
            + "<input id='pwd' name='pwd' type='password' autocomplete='current-password' maxlength='4096'></label>"
            + "<label><input id='remember' type='checkbox' name='rememberme'>" + (zh ? "记住我" : "Emlékezzen rám") + "</label></form></html>";
    }

    byte[] encode(String user, String password, boolean remember) {
        if (user.trim().isEmpty() || user.length() > 320 || password.isEmpty() || password.length() > 4096) return null;
        try {
            String body = "harmat_portal_action=login&harmat_portal=sales&harmat_portal_lang=" + lang + "&_wpnonce=" + nonce
                + "&log=" + URLEncoder.encode(user, "UTF-8") + "&pwd=" + URLEncoder.encode(password, "UTF-8")
                + (remember ? "&rememberme=forever" : "");
            return body.getBytes(StandardCharsets.US_ASCII);
        } catch (java.io.UnsupportedEncodingException impossible) { throw new AssertionError(impossible); }
    }
}
