package hu.harmat22.crm.mobile;

/** Weekly inactivity is measured from the last successful authorized read. */
final class SessionIdle {
    static final long WEEK_MS = 7L * 24 * 60 * 60 * 1000;

    record Stamp(long wallTime, long elapsed, int boot) {}

    static boolean fresh(Stamp saved, Stamp now, long extraIdle) {
        if (saved.wallTime() <= 0 || saved.elapsed() < 0 || saved.boot() < 0 || now.boot() < saved.boot()
            || now.elapsed() < 0 || now.wallTime() < saved.wallTime() || extraIdle < 0 || extraIdle >= WEEK_MS) return false;
        long remaining = WEEK_MS - extraIdle;
        if (now.wallTime() - saved.wallTime() >= remaining) return false;
        return now.boot() != saved.boot() || (now.elapsed() >= saved.elapsed() && now.elapsed() - saved.elapsed() < remaining);
    }

    private SessionIdle() {}
}
