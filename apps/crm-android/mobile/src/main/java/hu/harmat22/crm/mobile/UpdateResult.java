package hu.harmat22.crm.mobile;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import java.io.IOException;
import java.lang.ref.WeakReference;

/** Only the explicit, non-exported installer callback can continue a foreground update. */
public final class UpdateResult extends BroadcastReceiver {
    private static WeakReference<MainActivity> owner = new WeakReference<>(null);

    static void commit(MainActivity activity, int id) throws IOException {
        PackageInstaller installer = activity.getPackageManager().getPackageInstaller();
        Intent callback = new Intent(activity, UpdateResult.class)
            .setAction(activity.getPackageName()+".UPDATE."+id).putExtra("operation",id);
        // PackageInstaller supplies status and the system confirmation intent at send time.
        int flags = PendingIntent.FLAG_CANCEL_CURRENT;
        if (android.os.Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
        PendingIntent result = PendingIntent.getBroadcast(activity,id,callback,flags);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            owner = new WeakReference<>(activity);
            session.commit(result.getIntentSender());
        }
    }

    static void abandon(Context context,int id) {
        try { context.getPackageManager().getPackageInstaller().abandonSession(id); }
        catch (RuntimeException ignored) { /* Already closed or removed by the system. */ }
    }

    @SuppressWarnings("deprecation")
    @Override public void onReceive(Context context, Intent intent) {
        int id = intent.getIntExtra("operation",-1);
        if (id<0 || !(context.getPackageName()+".UPDATE."+id).equals(intent.getAction())
            || intent.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,id)!=id) return;
        int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        Intent confirm = status==PackageInstaller.STATUS_PENDING_USER_ACTION
            ? intent.getParcelableExtra(Intent.EXTRA_INTENT) : null;
        MainActivity activity = owner.get();
        if (activity != null && activity.installResult(id,status,confirm)) {
            owner.clear();
        } else if (status==PackageInstaller.STATUS_PENDING_USER_ACTION) {
            // Never open a confirmation screen after the user left or locked CRM.
            abandon(context,id);
        }
    }
}
