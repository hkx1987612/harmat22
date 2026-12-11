package hu.harmat22.crm.mobile;

import android.app.KeyguardManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;
import android.provider.Settings;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Practical access while the phone is unlocked; the biometric vault remains the recovery path. */
final class QuickSession {
    private static final int CLOCK_BYTES = Long.BYTES * 2 + Integer.BYTES;
    private final Context app;
    private final SharedPreferences prefs;
    private final String alias;

    QuickSession(Context context, boolean fixture) {
        app = context.getApplicationContext();
        String suffix = BuildConfig.DEBUG && fixture ? "_fixture" : "";
        prefs = app.getSharedPreferences("quick_session_v1" + suffix, Context.MODE_PRIVATE);
        alias = "harmat_crm_device_unlocked_v1" + suffix;
    }

    private SessionIdle.Stamp now() {
        int boot = Settings.Global.getInt(app.getContentResolver(), Settings.Global.BOOT_COUNT, -1);
        return new SessionIdle.Stamp(System.currentTimeMillis(), SystemClock.elapsedRealtime(), boot);
    }

    private boolean deviceUsable() {
        KeyguardManager keyguard = app.getSystemService(KeyguardManager.class);
        return keyguard != null && keyguard.isDeviceSecure() && !keyguard.isDeviceLocked();
    }

    private static KeyStore keyStore() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    private SecretKey key(boolean create) throws Exception {
        SecretKey existing = (SecretKey) keyStore().getKey(alias, null);
        if (existing != null || !create) return existing;
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).setUnlockedDeviceRequired(true).build());
        return generator.generateKey();
    }

    void remember(String cookie, String binding) {
        String session = PortalPolicy.authCookies(cookie);
        if (binding.isEmpty() || session.isEmpty() || !deviceUsable()) return;
        byte[] raw = session.getBytes(StandardCharsets.UTF_8);
        byte[] payload = null;
        try {
            SessionIdle.Stamp now = now();
            if (now.boot() < 0) return;
            payload = ByteBuffer.allocate(CLOCK_BYTES + raw.length).putLong(now.wallTime())
                .putLong(now.elapsed()).putInt(now.boot()).put(raw).array();
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE, key(true));
            cipher.updateAAD(binding.getBytes(StandardCharsets.US_ASCII));
            byte[] encrypted = cipher.doFinal(payload);
            prefs.edit().putString("ciphertext", Base64.encodeToString(encrypted, Base64.NO_WRAP))
                .putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP)).apply();
        } catch (Exception ignored) {
            // Some Android versions require a stronger device unlock before the key can be used.
        } finally {
            Arrays.fill(raw, (byte)0);
            if (payload != null) Arrays.fill(payload, (byte)0);
        }
    }

    String restore(String binding, long extraIdle) {
        if (binding.isEmpty() || !deviceUsable() || !prefs.contains("ciphertext") || !prefs.contains("iv")) return null;
        byte[] payload = null;
        try {
            byte[] iv = Base64.decode(prefs.getString("iv", ""), Base64.NO_WRAP);
            byte[] encrypted = Base64.decode(prefs.getString("ciphertext", ""), Base64.NO_WRAP);
            if (iv.length != 12 || encrypted.length <= CLOCK_BYTES || encrypted.length > 17000) return null;
            SecretKey key = key(false);
            if (key == null) return null;
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, key, new GCMParameterSpec(128, iv));
            cipher.updateAAD(binding.getBytes(StandardCharsets.US_ASCII));
            payload = cipher.doFinal(encrypted);
            ByteBuffer data = ByteBuffer.wrap(payload);
            SessionIdle.Stamp saved = new SessionIdle.Stamp(data.getLong(), data.getLong(), data.getInt());
            if (!SessionIdle.fresh(saved, now(), extraIdle)) {
                clear();
                return null;
            }
            String session = PortalPolicy.authCookies(new String(payload, data.position(), data.remaining(), StandardCharsets.UTF_8));
            return session.isEmpty() ? null : session;
        } catch (Exception ignored) {
            return null;
        } finally {
            if (payload != null) Arrays.fill(payload, (byte)0);
        }
    }

    @android.annotation.SuppressLint("ApplySharedPref")
    void clear() {
        // A manual lock or sign-out must survive immediate process termination.
        prefs.edit().clear().commit();
        try { keyStore().deleteEntry(alias); }
        catch (Exception ignored) { /* A missing record cannot unlock the session. */ }
    }
}
