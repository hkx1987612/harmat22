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
    record Attachment(String title, URI uri) {}
    record Message(String subject, String header, String body, boolean truncated, List<Attachment> attachments,
                   String ticket) {}
    record Assistance(String state, String summary, String translation, String draft, boolean partial, boolean omitted) {}

    static URI assistantUri(Request request, String lang, String ticket) {
        if (request.sent || request.id.isEmpty() || !ticket.matches("[a-f0-9]{64}\\.[a-z0-9]{10}")
            || !("zh".equals(lang) || "hu".equals(lang))) throw new IllegalArgumentException("Invalid mailbox assistance request");
        return URI.create(PortalPolicy.ORIGIN + "/sales/?view=mailbox&account=" +
            (request.account == Account.SALES ? "sales" : "julia") + "&folder=inbox&mail_page=" + request.page +
            "&mail_ai=" + lang + "&" + request.account.key + "=" + request.id);
    }

    private static String ticket(Element article,Request request,String lang) {
        Elements nodes=article.select("> section.hmai[data-ai-ticket]");
        if (nodes.size()!=1 || request.sent || request.id.isEmpty()) return "";
        Element node=nodes.first();
        String box=request.account == Account.SALES ? "sales" : "julia";
        String value=node.attr("data-ai-ticket");
        return box.equals(node.attr("data-ai-box")) && lang.equals(node.attr("data-ai-lang"))
            && request.id.equals(node.attr("data-ai-id")) && Integer.toString(request.page).equals(node.attr("data-ai-page"))
            && value.matches("[a-f0-9]{64}\\.[a-z0-9]{10}") ? value : "";
    }
    record Segment(String zh, String hu) {}
    record Sample(String subject, String summary, List<Segment> parts, String draft, String meaning) {}
    record Page(List<Row> rows, Message message, boolean hasNext, boolean unavailable, List<Sample> samples) {}

    // The sample reader is optional. Never use a real message or composer as its input.
    private static List<Sample> samples(Element panel, Request request) {
        List<Sample> none = Collections.emptyList();
        if (request.sent || !request.id.isEmpty()) return none;
        boolean sales = request.account == Account.SALES;
        Elements dialogs = panel.select("> dialog#hma-lab");
        if (dialogs.size() != 1 || !(sales ? "sales" : "julia").equals(dialogs.first().attr("data-hma-box"))) return none;
        Element root = dialogs.first();
        if (!sales && root.selectFirst("textarea, [data-draft-toggle], [data-hma-draft]") != null) return none;
        Elements options = root.select("> .hma-body > select > option");
        Elements items = root.select("> .hma-body > [data-hma-case]");
        if (options.size() != items.size() || items.size() > 10) return none;
        List<Sample> result = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            Element item = items.get(i), option = options.get(i);
            Element summary = item.selectFirst("> .hma-summary > span");
            if (summary == null || option.text().isEmpty() || option.val().isEmpty()
                || !item.attr("data-hma-case").equals(option.val())) return none;
            List<Segment> parts = new ArrayList<>();
            for (Element pair : item.select("> [data-segment]")) {
                Element zh = pair.selectFirst("> span[lang=zh-CN]"), hu = pair.selectFirst("> span[lang=hu]");
                if (zh == null || hu == null || zh.text().isEmpty() || hu.text().isEmpty()) return none;
                parts.add(new Segment(zh.text(), hu.text()));
            }
            if (parts.isEmpty()) return none;
            Element draft = item.selectFirst("> [data-hma-draft] > textarea");
            Element meaning = item.selectFirst("> [data-hma-draft] > [data-meaning]");
            if (sales && (draft == null || meaning == null || draft.val().isEmpty())) return none;
            result.add(new Sample(option.text(), summary.text(), Collections.unmodifiableList(parts),
                sales ? draft.val() : "", sales ? meaning.wholeText() : ""));
        }
        return Collections.unmodifiableList(result);
    }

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
        boolean modern = panel.hasAttr("data-mail-web");
        Elements main = panel.select(modern ? "> div[data-hmb-split]" : "> div:not([class])");
        if (main.isEmpty() && panel.selectFirst("> p") != null)
            return new Page(Collections.emptyList(), null, false, true, Collections.emptyList());
        if (main.size() != 1 || main.first().childrenSize() != 2) throw new PortalPage.SchemaChanged();
        Element list = main.first().child(0);
        Element detail = main.first().child(1);
        if (modern && (!list.hasClass("hmb-list") || !detail.hasClass("hmb-reader"))) throw new PortalPage.SchemaChanged();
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
            Element original = modern ? article.selectFirst("> p[data-mail-original]") : lines.get(1);
            if (original == null) throw new PortalPage.SchemaChanged();
            List<Attachment> files = new ArrayList<>();
            for (Element link : article.select("> section[data-mail-attachments] > ul > li > a[href]")) {
                if (files.size() >= 20) break;
                Attachment a = attachment(link, request);
                if (a != null) files.add(a);
            }
            message = new Message(subject.text(), lines.get(0).text(), original.wholeText(), lines.size() == 3,
                Collections.unmodifiableList(files), ticket(article,request,body.attr("data-sales-lang")));
        }
        return new Page(Collections.unmodifiableList(rows), message, hasNext, false, samples(panel, request));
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

    private static Attachment attachment(Element link, Request request) {
        Map<String,String> p = params(link, true);
        boolean julia = request.account == Account.JULIA;
        if (p == null || request.id.isEmpty() || p.size() != (julia ? 7 : 6)
            || !(julia ? "julia" : "sales").equals(p.get("account"))
            || !(request.sent ? "sent" : "inbox").equals(p.get("folder"))
            || !request.id.equals(p.get(request.account.key))
            || (julia && !Integer.toString(request.page).equals(p.get("mail_page")))
            || !p.getOrDefault("mail_preview","").matches("[1-9][0-9]?(?:\\.[1-9][0-9]?){0,7}")
            || !p.getOrDefault("preview_token","").matches("[a-z0-9]{10}")) return null;
        URI uri = URI.create(PortalPolicy.ORIGIN + "/sales/?view=mailbox&account="+p.get("account")
            +"&folder="+p.get("folder")+"&"+request.account.key+"="+request.id
            +(julia ? "&mail_page="+request.page : "")+"&mail_preview="+p.get("mail_preview")
            +"&preview_token="+p.get("preview_token"));
        return new Attachment(link.text(),uri);
    }

    private static Map<String, String> params(Element link) { return params(link, false); }

    private static Map<String, String> params(Element link, boolean preview) {
        String href = link.attr("href");
        if (!PortalPolicy.sameOrigin(href)) return null;
        URI uri = URI.create(href);
        if (!"/sales/".equals(uri.getRawPath()) || uri.getRawFragment() != null || uri.getRawQuery() == null) return null;
        Map<String, String> args = new HashMap<>();
        for (String part : uri.getRawQuery().split("&", -1)) {
            String[] pair = part.split("=", 2);
            if (pair.length != 2 || !pair[0].matches("view|account|folder|mail_page|mail_uid|mail_ref"
                + (preview ? "|mail_preview|preview_token" : ""))
                || args.putIfAbsent(pair[0], pair[1]) != null) return null;
        }
        return "mailbox".equals(args.get("view")) ? args : null;
    }
}
