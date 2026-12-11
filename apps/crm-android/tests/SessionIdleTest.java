package hu.harmat22.crm.mobile;

public final class SessionIdleTest {
    private static int checks;

    private static void expect(boolean expected, SessionIdle.Stamp saved, SessionIdle.Stamp now, long extra) {
        checks++;
        if (SessionIdle.fresh(saved, now, extra) != expected) throw new AssertionError("Idle case " + checks);
    }

    public static void main(String[] args) {
        long week = SessionIdle.WEEK_MS;
        long first = 1760000000000L;
        SessionIdle.Stamp saved = new SessionIdle.Stamp(first, 1000, 7);
        expect(true, saved, new SessionIdle.Stamp(first, 1000, 7), 0);
        expect(true, saved, new SessionIdle.Stamp(first + week - 1, 1000 + week - 1, 7), 0);
        expect(false, saved, new SessionIdle.Stamp(first + week, 1000 + week, 7), 0);
        expect(false, saved, new SessionIdle.Stamp(first + 1, 1000 + week, 7), 0);
        expect(false, saved, new SessionIdle.Stamp(first - 1, 1010, 7), 0);
        expect(false, saved, new SessionIdle.Stamp(first + 5, 800, 7), 0);
        expect(true, saved, new SessionIdle.Stamp(first + 60000, 13, 8), 0);
        expect(false, saved, new SessionIdle.Stamp(first + week + 60000, 13, 8), 0);
        expect(false, saved, new SessionIdle.Stamp(first + 60000, 13, 6), 0);
        expect(false, saved, new SessionIdle.Stamp(first + 5, 1005, -1), 0);
        expect(false, saved, new SessionIdle.Stamp(first + 5, 1005, 7), week + 5);
        expect(false, saved, new SessionIdle.Stamp(first + 5, 1005, 7), -1);
        SessionIdle.Stamp renewed = new SessionIdle.Stamp(first + week - 3, 1000 + week - 3, 7);
        expect(true, renewed, new SessionIdle.Stamp(first + week + 3, 1000 + week + 3, 7), 0);
        System.out.println("PASS " + checks + " threshold, renewal, monotonic and restart cases");
    }
}
