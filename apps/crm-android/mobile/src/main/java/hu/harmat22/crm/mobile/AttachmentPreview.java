package hu.harmat22.crm.mobile;

import android.app.Activity;
import android.content.*;
import android.graphics.Bitmap;
import android.os.*;
import java.util.function.BiConsumer;

/** One bound renderer per visible dialog; dismissal releases the file and process. */
final class AttachmentPreview implements ServiceConnection, AutoCloseable {
    private final Activity activity;
    private final PreviewService.Input input;
    private final BiConsumer<Bitmap,Integer> result;
    private final Handler timer = new Handler(Looper.getMainLooper());
    private Messenger remote;
    private boolean closed, bound, waiting;

    AttachmentPreview(Activity activity, PreviewService.Input input, BiConsumer<Bitmap,Integer> result) {
        this.activity=activity; this.input=input; this.result=result;
    }

    void open() {
        timer.postDelayed(this::fail,15000);
        try {
            bound = activity.bindService(new Intent(activity,PreviewService.class),this,Context.BIND_AUTO_CREATE);
            if (!bound) fail();
        } catch (RuntimeException error) { fail(); }
    }

    @SuppressWarnings("deprecation")
    void page(int index) {
        if (closed || waiting || remote==null) return;
        waiting=true;
        timer.removeCallbacksAndMessages(null);
        timer.postDelayed(this::fail,15000);
        Message request = Message.obtain(null,input.pdf()?2:1,index,0);
        request.getData().putParcelable("file",input.file());
        request.replyTo = new Messenger(new Handler(Looper.getMainLooper(), response -> {
            if (closed) return true;
            waiting=false;
            timer.removeCallbacksAndMessages(null);
            Bitmap image = response.getData().getParcelable("image");
            if (response.arg1<1 || image==null) fail();
            else result.accept(image,response.arg1);
            return true;
        }));
        try { remote.send(request); } catch (RemoteException error) { fail(); }
    }

    public void onServiceConnected(ComponentName name, IBinder binder) { remote=new Messenger(binder); page(0); }
    public void onServiceDisconnected(ComponentName name) { fail(); }
    public void onNullBinding(ComponentName name) { fail(); }
    public void onBindingDied(ComponentName name) { fail(); }
    private void fail() { if (!closed) { close(); result.accept(null,0); } }
    public void close() {
        if (closed) return;
        closed=true;
        timer.removeCallbacksAndMessages(null);
        if (bound) activity.unbindService(this);
        input.close();
    }
}
