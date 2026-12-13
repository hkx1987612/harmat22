package hu.harmat22.crm.mobile;

import android.content.Context;
import android.content.pm.PackageInfo;
import android.content.pm.PackageInstaller;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.os.Build;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URI;
import java.security.MessageDigest;
import javax.net.ssl.HttpsURLConnection;

final class AppUpdate {
    private static final String APK_MIME = "application/vnd.android.package-archive";
    private static final String CHANNEL = PortalPolicy.ORIGIN + "/sales/?crm_app_update=";
    private static final int MAX_APK = 16 * 1024 * 1024;
    private final Context app;
    private final boolean fixture;
    private volatile HttpsURLConnection active;

    record Release(long code, String name, int minSdk, int size, String sha, String zh, String hu) {}
    static final class LoginNeeded extends IOException {}

    AppUpdate(Context context, boolean fixture) {
        app = context.getApplicationContext();
        this.fixture = BuildConfig.DEBUG && fixture;
    }

    boolean canInstall() { return app.getPackageManager().canRequestPackageInstalls(); }
    long installedVersion() throws PackageManager.NameNotFoundException {
        return app.getPackageManager().getPackageInfo(app.getPackageName(), 0).getLongVersionCode();
    }

    Release check(String cookie) throws Exception {
        if (Thread.currentThread().isInterrupted()) throw new IOException("Cancelled");
        if (fixture) {
            try (InputStream input = app.getAssets().open("crm-fixtures/update.json")) {
                return parse(PortalClient.readBody(input, 16384));
            }
        }
        HttpsURLConnection conn = connect("manifest", cookie);
        try {
            expect(conn, "application/json");
            try (InputStream input = conn.getInputStream()) {
                return parse(PortalClient.readBody(input, 16384));
            }
        } finally { close(conn); }
    }

    private Release parse(String json) throws Exception {
        JSONObject data = new JSONObject(json);
        long schema = number(data, "schema", 1, 1);
        if (schema != 1 || !app.getPackageName().equals(data.opt("package"))) throw new IOException("Unrecognized package");
        long code = number(data, "version_code", 1, 2100000000);
        int size = (int) number(data, "size", 1, MAX_APK);
        int sdk = (int) number(data, "min_sdk", 28, 100);
        String version = text(data, "version_name", 32);
        String sha = text(data, "sha256", 64);
        String zh = text(data, "notes_zh", 2000);
        String hu = text(data, "notes_hu", 2000);
        if (!version.matches("[0-9]{1,4}\\.[0-9]{1,4}\\.[0-9]{1,4}(?:-test(?:-qa)?)?")
            || !sha.matches("[a-f0-9]{64}")) throw new IOException("Invalid release metadata");
        return new Release(code, version, sdk, size, sha, zh, hu);
    }

    private static long number(JSONObject doc, String key, long min, long max) throws Exception {
        Object raw = doc.get(key);
        if (!(raw instanceof Integer) && !(raw instanceof Long)) throw new IOException("Invalid release metadata");
        long value = ((Number)raw).longValue();
        if (value < min || value > max) throw new IOException("Invalid release metadata");
        return value;
    }

    private static String text(JSONObject doc, String key, int max) throws Exception {
        Object raw = doc.get(key);
        if (!(raw instanceof String)) throw new IOException("Invalid release metadata");
        String value = (String)raw;
        if (value.length() > max || value.matches("(?s).*[\\p{C}&&[^\\n\\r\\t]].*")) throw new IOException("Invalid release metadata");
        return value;
    }

    interface Progress {
        void download(int bytes);
        void verifying();
        void preparing();
    }

    int prepare(Release release, String cookie, Progress progress, boolean requirePrompt) throws Exception {
        if (release.code() <= installedVersion() || release.minSdk() > android.os.Build.VERSION.SDK_INT) {
            throw new IOException("Not an applicable update");
        }
        File directory = new File(app.getCacheDir(), "crm-update");
        if (!directory.isDirectory() && !directory.mkdir()) throw new IOException("Private cache unavailable");
        // A killed process may leave a temporary package in the private cache.
        File[] stale = directory.listFiles((d, name) -> name.matches("update-[0-9]+\\.apk"));
        if (stale != null) {
            for (File file : stale) if (file.lastModified() < System.currentTimeMillis() - 86400000L) discard(file);
        }
        File file = File.createTempFile("update-", ".apk", directory);
        HttpsURLConnection conn = null;
        try {
            if (!fixture) {
                conn = connect("apk&v=" + release.code() + "&sha=" + release.sha(), cookie);
                expect(conn, APK_MIME);
                if (conn.getContentLengthLong() != release.size()) throw new IOException("APK length mismatch");
            }
            MessageDigest sha = MessageDigest.getInstance("SHA-256");
            try (InputStream input = fixture ? app.getAssets().open("crm-fixtures/update.apk") : conn.getInputStream();
                 FileOutputStream output = new FileOutputStream(file)) {
                byte[] buffer = new byte[16384];
                int total = 0, percent = -1;
                for (int count; (count = input.read(buffer)) != -1;) {
                    if (Thread.currentThread().isInterrupted() || (total += count) > release.size()) throw new IOException("APK interrupted or oversized");
                    output.write(buffer, 0, count);
                    sha.update(buffer, 0, count);
                    int next = (int)(100L * total / release.size());
                    if (next != percent) {
                        percent = next;
                        progress.download(total);
                        if (BuildConfig.DEBUG && fixture) Thread.sleep(60);
                    }
                }
                if (total != release.size()) throw new IOException("APK incomplete");
            }
            progress.verifying();
            StringBuilder digest = new StringBuilder(64);
            for (byte b : sha.digest()) digest.append(Character.forDigit((b & 255) >>> 4, 16)).append(Character.forDigit(b & 15, 16));
            if (!release.sha().contentEquals(digest)) throw new IOException("APK digest mismatch");
            verifyPackage(file, release);
            if (Thread.currentThread().isInterrupted() || !canInstall()) throw new IOException("Cancelled");
            progress.preparing();
            return stage(file,release,requirePrompt);
        } finally {
            if (conn != null) close(conn);
            discard(file);
        }
    }

    private void verifyPackage(File file, Release release) throws Exception {
        PackageManager manager = app.getPackageManager();
        int flag = PackageManager.GET_SIGNING_CERTIFICATES;
        PackageInfo installed = manager.getPackageInfo(app.getPackageName(), flag);
        PackageInfo candidate = manager.getPackageArchiveInfo(file.getAbsolutePath(), flag);
        if (candidate == null || !installed.packageName.equals(candidate.packageName)
            || candidate.getLongVersionCode() != release.code() || candidate.getLongVersionCode() <= installed.getLongVersionCode()
            || !release.name().equals(candidate.versionName) || candidate.applicationInfo.minSdkVersion != release.minSdk()
            || candidate.signingInfo == null || installed.signingInfo == null) throw new IOException("APK identity mismatch");
        Signature[] before = installed.signingInfo.getApkContentsSigners();
        Signature[] after = candidate.signingInfo.getApkContentsSigners();
        if (before == null || after == null || before.length != 1 || after.length != 1
            || !MessageDigest.isEqual(before[0].toByteArray(), after[0].toByteArray())) throw new IOException("APK signing certificate mismatch");
    }

    // The UI can cancel right up to commit. A session is only for our own verified APK.
    private int stage(File file, Release release, boolean requirePrompt) throws Exception {
        PackageInstaller installer = app.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(app.getPackageName());
        params.setSize(release.size());
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            params.setRequireUserAction(requirePrompt ? PackageInstaller.SessionParams.USER_ACTION_REQUIRED
                : PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id);
             InputStream in = new FileInputStream(file);
             OutputStream out = session.openWrite("base.apk",0,release.size())) {
            byte[] buffer = new byte[65536];
            int total = 0;
            for (int n; (n=in.read(buffer)) != -1;) {
                if (Thread.currentThread().isInterrupted() || (total+=n)>release.size()) throw new IOException("Interrupted");
                out.write(buffer,0,n);
            }
            if (total!=release.size()) throw new IOException("Changed file length");
            session.fsync(out);
            return id;
        } catch (Exception failed) {
            UpdateResult.abandon(app,id);
            throw failed;
        }
    }

    private void discard(File file) {
        if (file != null && new File(app.getCacheDir(), "crm-update").equals(file.getParentFile())
            && file.getName().matches("update-[0-9]+\\.apk")) file.delete();
    }

    void cancel() {
        HttpsURLConnection connection = active;
        if (connection != null) connection.disconnect();
    }

    private HttpsURLConnection connect(String path, String cookie) throws Exception {
        if (Thread.currentThread().isInterrupted()) throw new IOException("Cancelled");
        if (!path.equals("manifest") && !path.matches("apk&v=[1-9][0-9]{0,9}&sha=[a-f0-9]{64}")) throw new IOException("Unsupported update route");
        String header = PortalPolicy.authCookies(cookie);
        if (header.isEmpty()) throw new LoginNeeded();
        HttpsURLConnection conn = (HttpsURLConnection) URI.create(CHANNEL + path).toURL().openConnection();
        active = conn;
        conn.setRequestMethod("GET");
        conn.setInstanceFollowRedirects(false);
        conn.setUseCaches(false);
        conn.setConnectTimeout(12000);
        conn.setReadTimeout(20000);
        conn.setRequestProperty("Cookie", header);
        conn.setRequestProperty("Accept-Encoding", "identity");
        conn.setRequestProperty("Cache-Control", "no-store");
        return conn;
    }

    private static void expect(HttpsURLConnection conn, String type) throws IOException {
        int status = conn.getResponseCode();
        String actual = conn.getContentType();
        String mime = actual == null ? "" : actual.split(";", 2)[0].trim();
        if (status == 401 || status == 403 || (status == 200 && "text/html".equalsIgnoreCase(mime))
            || (status >= 300 && status < 400 && PortalPolicy.requiresLoginRedirect(conn.getHeaderField("Location")))) throw new LoginNeeded();
        if (status != 200 || !type.equalsIgnoreCase(mime)) throw new IOException("Company update channel unavailable");
    }

    private void close(HttpsURLConnection conn) {
        conn.disconnect();
        if (active == conn) active = null;
    }
}
