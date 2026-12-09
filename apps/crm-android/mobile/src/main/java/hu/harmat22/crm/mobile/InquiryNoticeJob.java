package hu.harmat22.crm.mobile;

import android.app.job.JobParameters;
import android.app.job.JobService;
import android.os.Handler;
import android.os.Looper;

public final class InquiryNoticeJob extends JobService {
    private Thread worker;
    private JobParameters current;

    @Override public boolean onStartJob(JobParameters params) {
        current = params;
        worker = new Thread(() -> {
            boolean retry = new InquiryNotices(this).poll();
            new Handler(Looper.getMainLooper()).post(() -> {
                if (current != params) return;
                worker = null; current = null;
                jobFinished(params, retry);
            });
        }, "harmat-inquiry-notice");
        worker.start();
        return true;
    }

    @Override public boolean onStopJob(JobParameters params) {
        if (current == params) {
            current = null;
            if (worker != null) worker.interrupt();
            worker = null;
        }
        return true;
    }
}
