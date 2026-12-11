package hu.harmat22.crm.mobile;

import java.net.URI;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

/** Rebuilds fixed GET requests from typed selectors, never from arbitrary links. */
final class Mailbox {
    enum Account {
        SALES("ertekesites@harmat22.hu", "mail_uid", "[1-9][0-9]{0,9}"),
        JULIA("julia@harmat22.hu", "mail_ref", "[a-f0-9]{64}");

        final String address, key, pattern;
        Account(String address, String key, String pattern) {
            this.address = address;
            this.key = key;
            this.pattern = pattern;
        }
    }

    record Request(Account account, boolean sent, int page, String id) {
        Request {
            if (account == null || page < 1 || page > 400 || (account == Account.SALES && page != 1)
                || id == null || (!id.isEmpty() && !id.matches(account.pattern))) {
                throw new IllegalArgumentException("Invalid mailbox request");
            }
        }

        static Request inbox(Account account) { return new Request(account, false, 1, ""); }
        Request list(int number) { return new Request(account, sent, number, ""); }
        Request open(String id) { return new Request(account, sent, page, id); }
        URI uri(String language) {
            if (!"zh".equals(language) && !"hu".equals(language)) throw new IllegalArgumentException("Invalid language");
            String url = PortalPolicy.ORIGIN + "/sales/?view=mailbox&sales_lang=" + language;
            if (account == Account.JULIA) url += "&account=julia";
            if (sent) url += "&folder=sent";
            if (page > 1) url += "&mail_page=" + page;
            if (!id.isEmpty()) url += "&" + account.key + "=" + id;
            return URI.create(url);
        }
    }

    record Row(String id, String subject, String summary) {}
    record Message(String subject, String header, String body, boolean truncated) {}
    record Page(List<Row> rows, Message message, boolean hasNext, boolean unavailable) {}

    static boolean managerEntry(Element body) {
        for (Element link : body.select("> main.harmat-sales-portal-shell > nav.harmat-sales-nav > a[href]")) {
            Map<String, String> args = params(link);
            if (args != null && args.size() == 1) return true;
        }
        return false;
    }

    static boolean denied(String text) {
        return text.equals("\u65e0\u6743\u8bbf\u95ee\u9500\u552e\u90ae\u7bb1\u3002")
            || text.equals("A postafi\u00f3khoz nincs hozz\u00e1f\u00e9r\u00e9se.");
    }

    static Page parse(Element body, Request request) throws PortalPage.SchemaChanged {
        Element panel = null;
        for (Element candidate : body.select("> main.harmat-sales-portal-shell > section.harmat-sales-panel")) {
            Element address = candidate.selectFirst("> .harmat-sales-panel-head > span");
            if (address != null && request.account.address.equals(address.text())) {
                if (panel != null) throw new PortalPage.SchemaChanged();
                panel = candidate;
            }
        }
        if (panel == null) throw new PortalPage.SchemaChanged();
        Elements main = panel.select("> div:not([class])");
        if (main.isEmpty() && panel.selectFirst("> p") != null) return new Page(Collections.emptyList(), null, false, true);
        if (main.size() != 1 || main.first().childrenSize() != 2) throw new PortalPage.SchemaChanged();
        Element list = main.first().child(0);
        Element detail = main.first().child(1);
        List<Row> rows = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (Element link : list.select("> p > a[href]")) {
            Map<String, String> args = readParams(link, request);
            String id = args.getOrDefault(request.account.key, "");
            if (pageNumber(args) != request.page || !id.matches(request.account.pattern)
                || args.containsKey(request.account == Account.JULIA ? "mail_uid" : "mail_ref")
                || !seen.add(id) || rows.size() >= 30) throw new PortalPage.SchemaChanged();
            Element summary = link.parent().selectFirst("> small");
            if (summary == null) throw new PortalPage.SchemaChanged();
            rows.add(new Row(id, link.text(), summary.text()));
        }
        boolean hasNext = false;
        if (request.account == Account.JULIA) {
            for (Element link : list.select("> div.harmat-sales-nav > a[href]")) {
                Map<String, String> args = readParams(link, request);
                if (args.containsKey("mail_uid") || args.containsKey("mail_ref")) throw new PortalPage.SchemaChanged();
                if (pageNumber(args) == request.page + 1) hasNext = true;
            }
        }
        Element article = detail.selectFirst("> article");
        Message message = null;
        if (article != null) {
            Element subject = article.selectFirst("> h3");
            Elements lines = article.select("> p");
            if (request.id.isEmpty() || subject == null || lines.size() < 2) throw new PortalPage.SchemaChanged();
            message = new Message(subject.text(), lines.get(0).text(), lines.get(1).wholeText(), lines.size() == 3);
        }
        return new Page(Collections.unmodifiableList(rows), message, hasNext, false);
    }

    private static Map<String, String> readParams(Element link, Request request) throws PortalPage.SchemaChanged {
        Map<String, String> args = params(link);
        if (args == null || !(request.account == Account.JULIA ? "julia" : "sales").equals(args.getOrDefault("account", "sales"))
            || !(request.sent ? "sent" : "inbox").equals(args.getOrDefault("folder", "inbox"))) {
            throw new PortalPage.SchemaChanged();
        }
        return args;
    }

    private static int pageNumber(Map<String, String> args) throws PortalPage.SchemaChanged {
        String page = args.getOrDefault("mail_page", "1");
        if (!page.matches("[1-9][0-9]{0,2}")) throw new PortalPage.SchemaChanged();
        int value = Integer.parseInt(page);
        if (value > 400) throw new PortalPage.SchemaChanged();
        return value;
    }

    private static Map<String, String> params(Element link) {
        String href = link.attr("href");
        if (!PortalPolicy.sameOrigin(href)) return null;
        URI uri = URI.create(href);
        if (!"/sales/".equals(uri.getRawPath()) || uri.getRawFragment() != null || uri.getRawQuery() == null) return null;
        Map<String, String> args = new HashMap<>();
        for (String part : uri.getRawQuery().split("&", -1)) {
            String[] pair = part.split("=", 2);
            if (pair.length != 2 || !pair[0].matches("view|account|folder|mail_page|mail_uid|mail_ref")
                || args.putIfAbsent(pair[0], pair[1]) != null) return null;
        }
        return "mailbox".equals(args.get("view")) ? args : null;
    }
}
