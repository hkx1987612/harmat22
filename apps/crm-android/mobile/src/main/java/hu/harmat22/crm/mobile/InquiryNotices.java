package hu.harmat22.crm.mobile;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Locale;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** A device token can read one aggregate cursor; it cannot open any CRM view. */
final class InquiryNotices {
    private static final String CHANNEL = "website_inquiries_v1", ALIAS = "harmat_notice_token_v1";
    private static final URI ENDPOINT = URI.create(PortalPolicy.ORIGIN + "/sales/?harmat_mobile_notice=1");
    private static final int JOB = 2209, NOTICE = 2209;
    private static final Object STORE = new Object();
    static final String OPEN = "hu.harmat22.crm.mobile.OPEN_INQUIRIES";

    private final Context context;
    private final SharedPreferences preferences;

    InquiryNotices(Context context) {
        this.context = context.getApplicationContext();
        this.preferences = this.context.getSharedPreferences("inquiry_notices_v1", Context.MODE_PRIVATE);
    }

    static final class Unavailable extends IOException {}
    static final class Unpaired extends IOException {}

    boolean enabled() { return preferences.contains("sealed_token"); }

    boolean permitted() {
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        return manager != null && manager.areNotificationsEnabled() && (Build.VERSION.SDK_INT < 33
            || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED);
    }

    static final class Pairing {
        final String token;
        final long cursor, expires;
        Pairing(String token, long cursor, long expires) {
            this.token = token; this.cursor = cursor; this.expires = expires;
        }
    }

    Pairing pair(String cookie, boolean fixture) throws Exception {
        if (BuildConfig.DEBUG && fixture) {
            return new Pairing("1.aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", 100, seconds() + 3600);
        }
        String header = PortalPolicy.authCookies(cookie);
        if (header.isEmpty()) throw new Unpaired();
        JSONObject data = request("POST", "Cookie", header);
        String token = data.getString("token");
        long cursor = data.getLong("cursor"), expiry = data.getLong("expires");
        if (!token.matches("[1-9][0-9]{0,9}\\.[0-9a-f]{64}") || cursor < 0 || expiry <= seconds()) throw new Unavailable();
        return new Pairing(token, cursor, expiry);
    }

    void enable(Pairing pairing, boolean chinese, boolean fixture) throws Exception {
        synchronized (STORE) {
            if (!permitted()) throw new Unavailable();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            String encoded = encode(cipher.doFinal(pairing.token.getBytes(StandardCharsets.UTF_8)));
            if (!preferences.edit().putString("sealed_token", encoded).putString("iv", encode(cipher.getIV()))
                .putLong("cursor", pairing.cursor).putLong("expires", pairing.expires).putBoolean("chinese", chinese)
                .putBoolean("fixture", BuildConfig.DEBUG && fixture).commit()) throw new Unavailable();
            JobScheduler scheduler = context.getSystemService(JobScheduler.class);
            JobInfo job = new JobInfo.Builder(JOB, new ComponentName(context, InquiryNoticeJob.class))
                .setPeriodic(15 * 60 * 1000L).setPersisted(true).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build();
            if (scheduler == null || scheduler.schedule(job) != JobScheduler.RESULT_SUCCESS) {
                disable(); throw new Unavailable();
            }
        }
    }

    @android.annotation.SuppressLint("ApplySharedPref")
    void disable() {
        synchronized (STORE) {
            JobScheduler scheduler = context.getSystemService(JobScheduler.class);
            if (scheduler != null) scheduler.cancel(JOB);
            NotificationManager manager = context.getSystemService(NotificationManager.class);
            if (manager != null) manager.cancel(NOTICE);
            preferences.edit().clear().commit();
        }
    }

    boolean poll() {
        try {
            final String binding, token;
            final boolean fixture;
            synchronized (STORE) {
                binding = preferences.getString("sealed_token", null);
                if (binding == null) return false;
                if (preferences.getLong("expires", 0) <= seconds()) { disable(); return false; }
                if (!permitted()) return false;
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.DECRYPT_MODE, key(false), new GCMParameterSpec(128, decode(preferences.getString("iv", ""))));
                token = new String(cipher.doFinal(decode(binding)), StandardCharsets.UTF_8);
                fixture = BuildConfig.DEBUG && preferences.getBoolean("fixture", false);
            }
            long cursor;
            try {
                cursor = fixture ? (context.getFileStreamPath("fixture-new-inquiry").exists() ? 101 : 100)
                    : request("GET", "X-Harmat-Notice-Token", token).getLong("cursor");
            }
            catch (Unpaired revoked) {
                synchronized (STORE) { if (binding.equals(preferences.getString("sealed_token", null))) disable(); }
                return false;
            }
            synchronized (STORE) {
                if (Thread.currentThread().isInterrupted() || !binding.equals(preferences.getString("sealed_token", null))
                    || preferences.getLong("expires", 0) <= seconds() || cursor <= preferences.getLong("cursor", 0)) return false;
                if (post()) preferences.edit().putLong("cursor", cursor).commit();
            }
            return false;
        } catch (Exception unavailable) { return !Thread.currentThread().isInterrupted(); }
    }

    @android.annotation.SuppressLint("MissingPermission") // permitted() checks app and API 33 runtime permission.
    private boolean post() {
        if (!permitted()) return false;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        boolean zh = preferences.getBoolean("chinese", true);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,
            zh ? "官网询价" : "Webes érdeklődések", NotificationManager.IMPORTANCE_DEFAULT));
        if (manager.getNotificationChannel(CHANNEL).getImportance() == NotificationManager.IMPORTANCE_NONE) return false;
        Intent launch = new Intent(context, MainActivity.class).setAction(OPEN)
            .addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        if (BuildConfig.DEBUG && preferences.getBoolean("fixture", false)) launch.putExtra("demo", true);
        PendingIntent open = PendingIntent.getActivity(context, NOTICE, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        manager.notify(NOTICE, new Notification.Builder(context, CHANNEL).setSmallIcon(android.R.drawable.ic_dialog_email)
            .setContentTitle("Harmat CRM").setContentText(zh ? "有新的官网询价" : "Új érdeklődés érkezett a weboldalról")
            .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(open).setAutoCancel(true).build());
        return true;
    }

    private static JSONObject request(String method, String header, String value) throws Exception {
        HttpURLConnection connection = (HttpURLConnection) ENDPOINT.toURL().openConnection();
        try {
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000); connection.setReadTimeout(10000); connection.setUseCaches(false);
            connection.setRequestMethod(method); connection.setRequestProperty("X-Harmat-App-Notice", "v1");
            connection.setRequestProperty(header, value);
            connection.setRequestProperty("Cache-Control", "no-store");
            if ("POST".equals(method)) {
                connection.setDoOutput(true); connection.setFixedLengthStreamingMode(2);
                connection.setRequestProperty("Content-Type", "application/json");
                try (java.io.OutputStream out = connection.getOutputStream()) { out.write(new byte[]{'{', '}'}); }
            }
            int status = connection.getResponseCode();
            String type = connection.getContentType();
            if (type == null || !type.toLowerCase(Locale.ROOT).startsWith("application/json")) throw new Unavailable();
            boolean possiblyRevoked = "GET".equals(method) && status == 401;
            if (status != 200 && !possiblyRevoked) throw new Unavailable();
            try (InputStream input = possiblyRevoked ? connection.getErrorStream() : connection.getInputStream();
                 ByteArrayOutputStream body = new ByteArrayOutputStream()) {
                if (input == null) throw new Unavailable();
                byte[] buffer = new byte[512];
                for (int n; (n = input.read(buffer)) != -1;) {
                    if (body.size() + n > 2048) throw new Unavailable();
                    body.write(buffer, 0, n);
                }
                JSONObject data = new JSONObject(new String(body.toByteArray(), StandardCharsets.UTF_8));
                if (possiblyRevoked) {
                    if ("unpaired".equals(data.optString("error"))) throw new Unpaired();
                    throw new Unavailable();
                }
                return data;
            }
        } finally { connection.disconnect(); }
    }

    private static long seconds() { return System.currentTimeMillis() / 1000; }
    private static String encode(byte[] bytes) { return Base64.encodeToString(bytes, Base64.NO_WRAP); }
    private static byte[] decode(String value) { return Base64.decode(value, Base64.NO_WRAP); }
    private static SecretKey key(boolean create) throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        SecretKey existing = (SecretKey) store.getKey(ALIAS, null);
        if (existing != null || !create) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return generator.generateKey();
    }
}
