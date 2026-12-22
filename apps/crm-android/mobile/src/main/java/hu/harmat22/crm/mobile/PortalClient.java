package hu.harmat22.crm.mobile;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;

public final class PortalClient {
    private static final int MAX_BYTES = 8 * 1024 * 1024;
    private final Context context;
    private final boolean fixture;
    private volatile HttpURLConnection active;

    public PortalClient(Context context, boolean fixture) {
        this.context = context.getApplicationContext();
        this.fixture = BuildConfig.DEBUG && fixture;
    }

    public PortalPage read(String view, String language, String cookies) throws Exception {
        java.net.URI uri = PortalPolicy.readUri(view, language);
        PortalPage page = PortalPage.parse(readHtml(uri, cookies, language + "-" + view + ".html", false), view);
        if (view.equals("properties") && !page.records.isEmpty()) {
            try {
                String html = readHtml(java.net.URI.create(PortalPolicy.ORIGIN + "/lakaskereso/"), null, "offers.html", false);
                page.snapshot = SalesInsights.offers(html, page.records, java.time.Instant.now().getEpochSecond());
            } catch (IOException | PortalPage.SchemaChanged | RuntimeException ignored) {
                // Public offers are optional. Never block CRM inventory on a public-site failure.
            }
        }
        return page;
    }

    SalesInsights.Report report(String language, String cookies) throws Exception {
        java.net.URI uri = java.net.URI.create(PortalPolicy.readUri("inquiries",language) + "&report=attribution");
        return SalesInsights.report(readHtml(uri,cookies,language+"-report.html",false), language);
    }

    PortalPage readMailbox(Mailbox.Request request, String language, String cookies) throws Exception {
        String fixtureName = language + "-mail-" + (request.account() == Mailbox.Account.SALES ? "sales" : "julia")
            + (request.sent() ? "-sent" : "-inbox") + (request.page() > 1 ? "-page2" : "")
            + (request.id().isEmpty() ? "" : "-detail") + ".html";
        return PortalPage.parseMailbox(readHtml(request.uri(language), cookies, fixtureName, true), request);
    }

    Mailbox.Assistance assist(Mailbox.Request request, String lang, String ticket, String cookies) throws Exception {
        java.net.URI uri=Mailbox.assistantUri(request,lang,ticket);
        String header=PortalPolicy.authCookies(cookies);
        if (header.isEmpty() || Thread.currentThread().isInterrupted()) throw new IOException("Session unavailable");
        String raw;
        if (fixture) {
            if (cookies.equals("wordpress_logged_in_demo=staff-fixture")) throw new IOException("Denied");
            String box=request.account()==Mailbox.Account.SALES?"sales":"julia";
            try (InputStream in=context.getAssets().open("crm-fixtures/"+lang+"-"+box+"-ai.json")) {
                raw=readBody(in,192000);
            }
        } else {
            HttpURLConnection connection=(HttpURLConnection)uri.toURL().openConnection();
            active=connection;
            try {
                connection.setConnectTimeout(12000);
                connection.setReadTimeout(55000);
                connection.setUseCaches(false);
                connection.setInstanceFollowRedirects(false);
                connection.setRequestProperty("Cookie",header);
                connection.setRequestProperty("X-Harmat-Mail-AI",ticket);
                connection.setRequestProperty("Accept","application/json");
                connection.setRequestProperty("Cache-Control","no-store");
                int status=connection.getResponseCode();
                String type=connection.getContentType();
                if (status!=200 || type==null || !type.split(";",2)[0].equalsIgnoreCase("application/json"))
                    throw new IOException("Assistant unavailable");
                try (InputStream in=connection.getInputStream()) { raw=readBody(in,192000); }
            } finally { connection.disconnect(); active=null; }
        }
        org.json.JSONObject data=new org.json.JSONObject(raw);
        String state=data.getString("state");
        if (!"ok".equals(state)) return new Mailbox.Assistance(state,"","","",false,false);
        boolean partial=data.getBoolean("partial");
        String summary=data.getString("summary"),translation=data.getString("translation");
        String draft=request.account()==Mailbox.Account.SALES && !partial ? data.optString("draft","") : "";
        if (summary.trim().isEmpty() || translation.trim().isEmpty() || draft.length()>5000)
            throw new IOException("Incomplete translation");
        return new Mailbox.Assistance(state,summary,translation,draft,partial,data.getBoolean("omitted"));
    }

    private String readHtml(java.net.URI uri, String cookies, String fixtureName, boolean mailbox) throws Exception {
        if (Thread.currentThread().isInterrupted()) throw new IOException("Cancelled");
        if (fixture) {
            if ("wordpress_logged_in_demo=staff-fixture".equals(cookies)) fixtureName = "staff-" + fixtureName;
            try (InputStream input = context.getAssets().open("crm-fixtures/" + fixtureName)) {
                return readBody(input);
            }
        }
        boolean catalog = uri.toString().equals(PortalPolicy.ORIGIN + "/lakaskereso/");
        String header = catalog ? "" : PortalPolicy.authCookies(cookies);
        if (!catalog && header.isEmpty()) throw new PortalPage.AuthRequired();
        HttpURLConnection connection = (HttpURLConnection) uri.toURL().openConnection();
        active = connection;
        try {
            connection.setRequestMethod("GET");
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(catalog ? 3500 : 12000);
            connection.setReadTimeout(catalog ? 5000 : 20000);
            connection.setUseCaches(false);
            if (!catalog) connection.setRequestProperty("Cookie", header);
            connection.setRequestProperty("Cache-Control", "no-store");
            connection.setRequestProperty("User-Agent", "HarmatCRM/1.0 Android ReadOnly");
            int status = connection.getResponseCode();
            if (catalog && status != 200) throw new IOException("Public prices unavailable");
            if (status >= 300 && status < 400 && PortalPolicy.requiresLoginRedirect(connection.getHeaderField("Location"))) {
                throw new PortalPage.AuthRequired();
            }
            if (status == 401 || status == 403) {
                try (InputStream input = connection.getErrorStream()) {
                    if (input != null && isHtml(connection.getContentType())) {
                        String html = readBody(input, 128 * 1024);
                        if (PortalPage.confirmsAccessDenied(html)) throw new PortalPage.AuthRequired();
                        if (mailbox && Mailbox.denied(org.jsoup.Jsoup.parse(html).body().text())) throw new PortalPage.MailboxDenied();
                    }
                }
            }
            if (status != 200) throw new IOException("Server unavailable");
            if (!isHtml(connection.getContentType())) throw new PortalPage.SchemaChanged();
            try (InputStream input = connection.getInputStream()) {
                return readBody(input);
            }
        } finally { connection.disconnect(); active = null; }
    }

    PreviewService.Input preview(Mailbox.Attachment attachment, String cookies) throws Exception {
        if (Thread.currentThread().isInterrupted()) throw new IOException("Cancelled");
        if (fixture) return PreviewService.sample(context, attachment.title().endsWith(".pdf"));
        java.net.URI uri = attachment.uri();
        String header = PortalPolicy.authCookies(cookies);
        if (header.isEmpty() || !PortalPolicy.sameOrigin(uri.toString()) || !"/sales/".equals(uri.getPath())
            || !uri.getRawQuery().startsWith("view=mailbox&account=")) throw new IOException("Invalid preview");
        HttpURLConnection connection = (HttpURLConnection)uri.toURL().openConnection();
        active = connection;
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(12000);
            connection.setReadTimeout(20000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Cookie", header);
            connection.setRequestProperty("Cache-Control", "no-store");
            if (connection.getResponseCode()!=200 || connection.getContentLengthLong()>MAX_BYTES)
                throw new IOException("Unavailable attachment");
            String type = connection.getContentType();
            if (type == null || !type.matches("application/pdf|image/(jpeg|png|gif|webp)"))
                throw new IOException("Unsupported preview");
            try (InputStream input = connection.getInputStream()) {
                return PreviewService.input(context, input, type.equals("application/pdf"));
            }
        } finally { connection.disconnect(); active = null; }
    }

    public void cancel() {
        HttpURLConnection connection = active;
        if (connection != null) connection.disconnect();
    }

    private static String readBody(InputStream input) throws IOException {
        return readBody(input, MAX_BYTES);
    }

    private static boolean isHtml(String type) {
        return type != null && type.toLowerCase(java.util.Locale.ROOT).contains("text/html");
    }

    static String readBody(InputStream input, int limit) throws IOException {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int count; (count = input.read(buffer)) != -1;) {
            if (output.size() + count > limit) throw new IOException("Response exceeds safe limit");
            output.write(buffer, 0, count);
        }
        return new String(output.toByteArray(), StandardCharsets.UTF_8);
    }
}
