package hu.harmat22.crm.mobile;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

/** Optional aggregate display. A changed report must not break the CRM overview. */
final class TrafficSources {
    static final class Period {
        final String label, summary;
        final List<List<String>> rows;
        Period(String label, String summary, List<List<String>> rows) {
            this.label = label; this.summary = summary; this.rows = rows;
        }
    }

    final String date;
    final List<Period> periods;
    private TrafficSources(String date, List<Period> periods) { this.date = date; this.periods = periods; }

    static TrafficSources parse(Element body) {
        Element panel = body.selectFirst(".harmat-sales-source-panel[data-schema=1]");
        if (panel == null) return null;
        Element stamp = panel.selectFirst("> .harmat-sales-source-date");
        String date = stamp == null ? "" : stamp.text();
        if (!date.matches("GA4 · [0-9]{4}-[0-9]{2}-[0-9]{2} · Europe/Budapest")) return new TrafficSources("", new ArrayList<>());
        List<Period> periods = new ArrayList<>();
        for (String id : new String[]{"1", "7", "30"}) {
            Element range = panel.selectFirst("> .harmat-sales-source-range[data-days=" + id + "]");
            if (range == null) continue;
            Element caption = range.selectFirst("> summary");
            Element total = range.selectFirst("> .harmat-sales-source-total");
            if (caption == null) continue;
            List<List<String>> rows = new ArrayList<>();
            Set<String> keys = new HashSet<>();
            Element table = range.selectFirst("> .harmat-sales-source-table > table");
            boolean valid = true;
            if (table != null) for (Element row : table.select("> tbody > tr")) {
                Elements cells = row.children();
                if (!row.attr("data-channel").matches("[a-z_]{1,24}") || !keys.add(row.attr("data-channel"))
                    || keys.size() > 9 || cells.size() != 3 || !cells.get(0).tagName().equals("th")
                    || !cells.get(1).text().matches("[0-9]{1,12}") || !cells.get(2).text().matches("[0-9]{1,3}[.,][0-9]%")) {
                    valid = false; break;
                }
                rows.add(java.util.Arrays.asList(cells.get(0).text(), cells.get(1).text(), cells.get(2).text()));
            }
            if (valid) periods.add(new Period(caption.text(), total == null ? "" : total.text(), rows));
        }
        return new TrafficSources(date, periods);
    }
}
