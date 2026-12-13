package hu.harmat22.crm.mobile;

import org.jsoup.Jsoup;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Supplement authorized CRM rows, never substitute published rows for inventory. */
final class SalesInsights {
    static final ZoneId BUDAPEST = ZoneId.of("Europe/Budapest");
    record Offer(long price, long regular, long perMeter, long regularPerMeter) {}
    record Channel(String name, int records, int buyers) {}
    record Report(LocalDate start, LocalDate end, List<Channel> channels, int total, int buyers, int unknown) {}
    record Inventory(boolean eligible, long base) {}
    record Snapshot(Map<String, Offer> offers, long until, boolean verified) {
        boolean current() { return verified && Instant.now().getEpochSecond() < until; }
    }

    static String money(long value) {
        return String.format(Locale.ROOT, "%,d Ft", value).replace(',', ' ');
    }

    static Inventory inventory(Elements cells, String status) {
        Element selected = cells.get(8).selectFirst("select[name=price_visibility] option[selected]");
        Element display = cells.get(8).selectFirst("small,span");
        String raw = display == null ? "" : display.text().replaceAll("[\\s\\u00a0\\u202f]", "");
        long base = raw.matches("[1-9][0-9]{0,11}Ft") ? Long.parseLong(raw.substring(0, raw.length()-2)) : 0;
        return new Inventory((status.equals("在售") || status.equals("Elérhető")) && base > 0
            && (selected == null || selected.val().equals("show")), base);
    }

    static Snapshot offers(String html, List<PortalPage.Record> inventory, long now) {
        Element doc = Jsoup.parse(html);
        Elements tools = doc.select(".hm-offer-tools[data-offer-end]");
        Map<String,Offer> offers = new HashMap<>();
        if (tools.isEmpty() && doc.selectFirst("article[data-card][data-query]") != null
                && doc.selectFirst(".hm-sale-price") == null) return new Snapshot(offers, Long.MAX_VALUE, true);
        if (tools.size() != 1) return new Snapshot(offers, 0, false);
        long until = positive(tools.first().attr("data-offer-end"));
        if (until <= now || until > now+366L*86400) return new Snapshot(offers, 0, false);
        Map<String, Inventory> rows = new HashMap<>();
        HashSet<String> seen = new HashSet<>();
        for (PortalPage.Record row : inventory) {
            String id = row.title.toLowerCase(Locale.ROOT);
            if (rows.put(id, row.inventory) != null) return new Snapshot(offers,0,false);
        }
        boolean ok = true;
        for (Element card : doc.select("article[data-card][data-query]")) {
            String id = card.attr("data-query");
            Inventory row = rows.get(id);
            if (row == null) continue;
            if (!seen.add(id)) return new Snapshot(new HashMap<>(),0,false);
            Element sale = card.selectFirst(".hm-sale-price");
            if (sale == null) continue;
            long price = positive(card.attr("data-price")), rate = positive(card.attr("data-sqm-price"));
            long regular = positive(sale.attr("data-regular")), oldRate = positive(sale.attr("data-regular-sqm"));
            if (row.eligible && card.attr("data-status").equals("current")
                && card.attr("data-price-hidden").equals("0") && (row.base == regular || row.base == price)
                && price > 0 && regular > price && rate > 0 && oldRate > rate) {
                offers.put(id, new Offer(price, regular, rate, oldRate));
            } else ok = false;
        }
        return new Snapshot(offers, until, ok && !offers.isEmpty());
    }

    private static long positive(String value) {
        return value.matches("[1-9][0-9]{0,11}") ? Long.parseLong(value) : 0;
    }

    static String dealStage(Element cell, String original, boolean hu) {
        Element badge = cell.selectFirst(".harmat-sales-pill");
        if (badge == null) return original;
        if (badge.hasClass("harmat-sales-deal-viewing"))
            return hu ? "Megtekintés · részvétel nincs igazolva" : "看房安排 · 到访待核实";
        if (badge.hasClass("harmat-sales-deal-negotiation")) return hu ? "Egyeztetés" : "意向洽谈";
        if (badge.hasClass("harmat-sales-deal-closed")) return hu ? "Sikeres értékesítés" : "已成交";
        return original;
    }

    static boolean hasReport(Element body, String lang) {
        String href = PortalPolicy.ORIGIN + "/sales/?view=inquiries&report=attribution&sales_lang=" + lang;
        for (Element link : body.select("a.harmat-sales-secondary-action[href]"))
            if (href.equals(link.attr("href"))) return true;
        return false;
    }

    private static int number(Element e) throws PortalPage.SchemaChanged {
        if (e == null || !e.text().matches("0|[1-9][0-9]{0,5}")) throw new PortalPage.SchemaChanged();
        return Integer.parseInt(e.text());
    }

    // Only the aggregate table is kept, never the CRM's individual attribution rows.
    static Report report(String html, String lang) throws PortalPage.SchemaChanged {
        Element body = Jsoup.parse(html).selectFirst("body.harmat-sales-portal-body");
        if (body == null || !lang.equals(body.attr("data-sales-lang")) || !Mailbox.managerEntry(body))
            throw new PortalPage.SchemaChanged();
        Element section = body.selectFirst("section.ha-report");
        if (section == null || section.selectFirst(".ha-message") != null) throw new PortalPage.SchemaChanged();
        LocalDate start = LocalDate.parse(section.select("input[name=attribution_from]").val());
        LocalDate end = LocalDate.parse(section.select("input[name=attribution_to]").val());
        if (end.isBefore(start)) throw new PortalPage.SchemaChanged();
        int raw = 0, qualified = 0, unknown = -1;
        HashSet<String> keys = new HashSet<>();
        List<Channel> channels = new ArrayList<>();
        for (Element row : section.select("table.ha-table[aria-labelledby=ha-title] > tbody > tr")) {
            String key = row.attr("data-channel");
            Elements cells = row.select("> td.ha-num");
            String name = row.select("> th").text();
            if (cells.size()!=2 || name.isEmpty() || !key.matches("[a-z0-9_-]+") || !keys.add(key))
                throw new PortalPage.SchemaChanged();
            int records = number(cells.get(0)), buyers = number(cells.get(1));
            if ("unknown".equals(key)) unknown = records;
            raw += records;
            qualified += buyers;
            channels.add(new Channel(name, records, buyers));
        }
        if (keys.size()<2 || raw != number(section.selectFirst("#ha-count-raw"))
            || qualified != number(section.selectFirst("#ha-count-effective")) || qualified > raw
            || unknown != number(section.selectFirst("#ha-count-unknown"))) throw new PortalPage.SchemaChanged();
        return new Report(start,end,channels,raw,qualified,unknown);
    }
}
