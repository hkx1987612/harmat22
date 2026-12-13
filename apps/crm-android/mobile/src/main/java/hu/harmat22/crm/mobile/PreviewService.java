package hu.harmat22.crm.mobile;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.pdf.PdfRenderer;
import android.os.*;
import java.io.*;

/** Isolated, unprivileged process. Receives only a file descriptor, never a CRM session. */
public final class PreviewService extends Service {
    record Input(ParcelFileDescriptor file, boolean pdf) implements Closeable {
        public void close() { try { file.close(); } catch (IOException ignored) {} }
    }

    static Input input(Context context, InputStream stream, boolean pdf) throws IOException {
        File temp = File.createTempFile("view", ".tmp", context.getCacheDir());
        try (FileOutputStream out = new FileOutputStream(temp);
             FileInputStream in = new FileInputStream(temp)) {
            // Unlink while still empty. Only the two open descriptors can access the content.
            if (!temp.delete()) throw new IOException("Cannot isolate attachment");
            byte[] buf = new byte[16384];
            int total = 0;
            for (int n; (n=stream.read(buf))!=-1;) {
                total += n;
                if (total>8*1024*1024 || Thread.currentThread().isInterrupted()) throw new IOException("Size or interruption");
                out.write(buf,0,n);
            }
            if (total==0) throw new IOException("Empty attachment");
            return new Input(ParcelFileDescriptor.dup(in.getFD()),pdf);
        }
    }

    static Input sample(Context context, boolean pdf) throws IOException {
        if (!BuildConfig.DEBUG) throw new IOException();
        try (InputStream in = context.getAssets().open(pdf ? "demo.pdf" : "demo.png")) {
            return input(context,in,pdf);
        }
    }

    private HandlerThread worker;
    private Messenger messenger;
    @Override public void onCreate() {
        super.onCreate();
        worker = new HandlerThread("preview");
        worker.start();
        messenger = new Messenger(new Handler(worker.getLooper(), this::render));
    }
    @Override public IBinder onBind(Intent intent) { return messenger.getBinder(); }
    @Override public void onDestroy() { worker.quitSafely(); super.onDestroy(); }

    @SuppressWarnings("deprecation")
    private boolean render(Message request) {
        Message response = Message.obtain(null,1);
        try (ParcelFileDescriptor file = request.getData().getParcelable("file")) {
            Bitmap bitmap;
            if (request.what==2) {
                try (PdfRenderer renderer = new PdfRenderer(file);
                     PdfRenderer.Page page = renderer.openPage(request.arg1)) {
                    response.arg1 = renderer.getPageCount();
                    float scale = 2000f / Math.max(page.getWidth(), page.getHeight());
                    bitmap = Bitmap.createBitmap(Math.max(1,Math.round(page.getWidth()*scale)),
                        Math.max(1,Math.round(page.getHeight()*scale)),Bitmap.Config.ARGB_8888);
                    bitmap.eraseColor(Color.WHITE);
                    Matrix m = new Matrix(); m.setScale(scale,scale);
                    page.render(bitmap,null,m,PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                }
            } else {
                BitmapFactory.Options opts = new BitmapFactory.Options();
                opts.inJustDecodeBounds = true;
                BitmapFactory.decodeFileDescriptor(file.getFileDescriptor(),null,opts);
                if (opts.outWidth<1 || opts.outHeight<1 || opts.outWidth>50000 || opts.outHeight>50000)
                    throw new IOException("Bad dimensions");
                opts.inSampleSize = 1;
                while (Math.max(opts.outHeight,opts.outWidth)/opts.inSampleSize>2200) opts.inSampleSize*=2;
                opts.inJustDecodeBounds = false;
                bitmap = BitmapFactory.decodeFileDescriptor(file.getFileDescriptor(), null, opts);
                response.arg1 = 1;
            }
            response.getData().putParcelable("image",bitmap);
        } catch (Exception | OutOfMemoryError badFile) { response.arg1=0; }
        try { request.replyTo.send(response); } catch (RemoteException ignored) {}
        return true;
    }
}
