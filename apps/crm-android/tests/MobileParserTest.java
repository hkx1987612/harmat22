package hu.harmat22.crm.mobile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.charset.StandardCharsets;
import org.jsoup.Jsoup;
import org.jsoup.nodes.Document;
import org.jsoup.nodes.Element;
import org.jsoup.select.Elements;

public final class MobileParserTest {
    private static int count;
    private static void check(boolean value, String message) {
        count++; if (!value) throw new AssertionError(message);
    }
    public static void main(String[] args) throws Exception {
        Path fixtures = Path.of(args[0]);
        for (String role : new String[]{"manager", "staff"}) for (String lang : new String[]{"zh", "hu"}) {
            for (String view : PortalPolicy.VIEWS) {
                String html = Files.readString(fixtures.resolve(role + "-" + lang + "-" + view + ".html"), StandardCharsets.UTF_8);
                PortalPage page;
                try { page = PortalPage.parse(html, view); }
                catch (PortalPage.SchemaChanged changed) {
                    System.err.println(role + " " + lang + " " + view + ": " + org.jsoup.Jsoup.parse(html).select("table thead tr").text());
                    throw changed;
                }
                check(page.user.equals("DEMO"), role + " " + lang + " " + view + " authenticated user");
                if (view.equals("dashboard")) {
                    check(page.canViewMailbox == role.equals("manager"), "mailbox entry follows server manager navigation");
                    check(page.days.size() == 7, "seven daily rows");
                    check(page.days.get(0).get(0).equals("2026-11-04"), "latest day first");
                    check(page.days.get(0).get(5).equals(role.equals("manager") ? "4" : "-"), "total and manager-only scope");
                    if (role.equals("manager")) {
                        check(page.trafficSources != null && page.trafficSources.periods.size() == 3, "three shared GA4 ranges");
                        TrafficSources.Period week = page.trafficSources.periods.get(1);
                        check(week.rows.size() == 9 && week.summary.endsWith("440"), "same channel and session total as web");
                        check(week.rows.get(0).get(1).equals("144") && week.rows.get(0).get(2).equals(lang.equals("zh") ? "32.7%" : "32,7%"),
                            "Android preserves website session count and share");
                    } else check(page.trafficSources == null, "traffic sources are manager-only");
                } else {
                    check(!page.records.isEmpty(), role + " " + lang + " " + view + " has records");
                    if (!view.equals("properties")) check(page.records.size() == (role.equals("manager") ? (view.equals("inquiries") ? 4 : 2) : (view.equals("inquiries") ? 2 : 1)), "exact role-filtered record count");
                    for (PortalPage.Record record : page.records) {
                        String all = record.title + " " + record.subtitle + " " + record.status;
                        for (PortalPage.Field field : record.fields) all += " " + field.value;
                        check(!all.contains("demo-only"), "no nonces in parsed data");
                        check(!all.contains("assign_deal") && !all.contains("delete_lead"), "no action payload");
                        if (role.equals("staff")) check(!all.contains("DEMO Client 402") && !all.contains("DEMO Deal 202") && !all.contains("DEMO Inquiry 102"), "no other staff customer");
                    }
                    schemaCases(html, view, lang);
                }
                check(page.records.isEmpty() || page.records.get(0).matches("DEMO"), "native search supports names");
            }
        }
        for (String input : new String[]{"http://harmat22.hu/sales/", "https://harmat22.hu.evil.test/sales/", "https://harmat22.hu@evil.test/sales/", "file:///sales/", "javascript:alert(1)", "https://harmat22.hu:444/sales/"}) check(!PortalPolicy.sameOrigin(input), "reject origin " + input);
        check(PortalPolicy.sameOrigin("https://harmat22.hu/sales/"), "allow only official TLS origin");
        check(!PortalPolicy.loginNavigation("https://harmat22.hu/sales/?view=clients"), "login cannot navigate business views");
        check(!PortalPolicy.loginNavigation("https://harmat22.hu/sales/?sales_export=deals_table"), "export excluded");
        check(!PortalPolicy.loginNavigation("https://harmat22.hu/wp-admin/"), "WP admin excluded");
        check(PortalPolicy.loginNavigation("https://harmat22.hu/sales/?wp_lang=zh_CN"), "official login language supported");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?wp_lang=zh_CN") == PortalPolicy.LoginStep.SALES, "eligible sales redirect");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?wp_lang=hu_HU&auth_error=failed") == PortalPolicy.LoginStep.NOTICE,
            "rejected official login cannot start a native handoff");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?reset_notice=sent") == PortalPolicy.LoginStep.NOTICE, "reset is not a login");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?wp_lang=zh_CN&force_password_change=1") == PortalPolicy.LoginStep.PASSWORD_CHANGE,
            "mandatory password change waits for the official browser");
        check(PortalPolicy.loginStep("https://harmat22.hu/agent/") == PortalPolicy.LoginStep.AGENT, "agent redirect has explicit feedback");
        check(PortalPolicy.loginStep("https://harmat22.hu/wp-login.php") == PortalPolicy.LoginStep.WEB_ONLY, "web verification stays in browser");
        check(PortalPolicy.loginStep("https://external.invalid/agent/") == PortalPolicy.LoginStep.BLOCKED, "only trusted role redirects recognized");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?sales_export=deals_table") == PortalPolicy.LoginStep.BLOCKED, "export cannot hand off");
        check(PortalPolicy.loginStep("https://harmat22.hu/sales/?view=deals") == PortalPolicy.LoginStep.BLOCKED, "CRM tabs cannot open inside login");
        for (String view : PortalPolicy.VIEWS) check(PortalPolicy.readUri(view, "zh").toString().equals("https://harmat22.hu/sales/?view=" + view + "&sales_lang=zh"), "fixed read URL");
        try { PortalPolicy.readUri("payments", "zh"); throw new AssertionError("write/payment view admitted"); } catch (IllegalArgumentException expected) { count++; }
        check(PortalPolicy.authCookies("other=secret; wordpress_logged_in_abc=demo; wordpress_sec_abc=demo2").equals("wordpress_logged_in_abc=demo; wordpress_sec_abc=demo2"), "keep only auth cookies");
        check(PortalPolicy.authCookies("wordpress_logged_in_abc=x\r\nInjected: y").isEmpty(), "header injection rejected");
        check(PortalPolicy.authCookies("wordpress_sec_abc=demo").isEmpty(), "logged-in cookie mandatory");
        check(PortalPolicy.authCookies("wordpress_logged_in_abc=").isEmpty(), "empty session rejected");
        String expired = "<body class='harmat-portal-login-sales'><form><input name=harmat_portal value=sales><input name=harmat_portal_action value=login></form></body>";
        try { PortalPage.parse(expired, "dashboard"); throw new AssertionError("guest accepted"); } catch (PortalPage.AuthRequired expected) { count++; }
        try { PortalPage.parse("<html><title>Temporary challenge</title><body>Retry</body></html>", "dashboard");
            throw new AssertionError("challenge accepted"); } catch (PortalPage.SchemaChanged expected) { count++; }
        check(PortalPage.confirmsAccessDenied(expired), "recognize a real sales login page");
        check(PortalPage.confirmsAccessDenied("<title>Harmat Sales</title><body><h1>Hozzáférés szükséges</h1><a href='/wp-login.php?action=logout'>Kilépés</a></body>"), "recognize known denied-role response");
        check(!PortalPage.confirmsAccessDenied("<title>Forbidden</title><h1>Access denied</h1>"), "generic 403 must not delete vault");
        check(PortalPolicy.requiresLoginRedirect("/wp-login.php?redirect_to=/sales/"), "known login redirect");
        check(PortalPolicy.requiresLoginRedirect("?force_password_change=1"), "known change-password redirect");
        check(PortalPolicy.requiresLoginRedirect("/agent/"), "known wrong CRM role redirect");
        check(!PortalPolicy.requiresLoginRedirect("/sales/?lang=hu")
            && !PortalPolicy.requiresLoginRedirect("https://different.invalid/wp-login.php")
            && !PortalPolicy.requiresLoginRedirect("/challenge"), "unexpected redirects must not delete vault");
        try { PortalPage.parse("<body class=harmat-sales-portal-body><div class=harmat-sales-user><span>DEMO</span></div><table></table></body>", "clients"); throw new AssertionError("unknown schema silently empty"); } catch (PortalPage.SchemaChanged expected) { count++; }
        mailboxCases(fixtures, expired);
        for (String lang : new String[]{"zh","hu"}) {
            for (String role : new String[]{"manager","staff"}) {
                PortalPage page = PortalPage.parse(Files.readString(fixtures.resolve(role+"-"+lang+"-inquiries.html")),"inquiries");
                check(page.canReport == role.equals("manager"), "actual manager-only attribution link");
            }
            String inventory = Files.readString(fixtures.resolve("manager-"+lang+"-properties.html"));
            PortalPage page = PortalPage.parse(inventory, "properties");
            long now = 1800000000;
            String sample = "<div class=hm-offer-tools data-offer-end=1800000010></div>"
                +"<article data-card data-status=current data-price-hidden=0 data-query=demo-502 data-price=65000000 data-sqm-price=1010000>"
                +"<div class=hm-sale-price data-regular=80000000 data-regular-sqm=1250000></div></article>";
            check(SalesInsights.offers(sample,page.records,now).offers().get("demo-502").price()==65000000,"matching active offer");
            check(!SalesInsights.offers(sample,page.records,now+10).verified(),"expiry inclusive boundary");
            for (String broken:new String[]{sample.replace("current","sold"),sample.replace("hidden=0","hidden=1"),
                sample.replace("80000000","90000000"),sample.replace("demo-502","demo-a1-01"),sample+sample.substring(sample.indexOf("<article"))})
                check(!SalesInsights.offers(broken,page.records,now).verified(),"ambiguous or hidden prices fail closed");
            check(SalesInsights.dealStage(Jsoup.parse("<i class='harmat-sales-pill harmat-sales-deal-viewing'></i>"),"",lang.equals("hu"))
                .contains(lang.equals("hu")?"nincs igazolva":"待核实"),"viewing is not an arrival");
            if (args.length>1) {
                String html=Files.readString(Path.of(args[1],lang+"-report.html"));
                SalesInsights.Report report=SalesInsights.report(html,lang);
                check(report.buyers()==2 && report.unknown()==1 && report.total()==4,"CRM aggregates only");
                Document doc=Jsoup.parse(html);
                doc.selectFirst("#ha-count-raw").text("9");
                try { SalesInsights.report(doc.outerHtml(),lang); throw new AssertionError("incorrect totals shown"); }
                catch (PortalPage.SchemaChanged expected) { count++; }
            }
        }
        System.out.println("PASS " + count + " parser, role, total and URL/session policy checks");
    }

    private static void mailboxCases(Path fixtures, String login) throws Exception {
        for (String lang : new String[]{"zh", "hu"}) for (Mailbox.Account account : Mailbox.Account.values()) {
            boolean julia = account == Mailbox.Account.JULIA;
            for (boolean sent : new boolean[]{false, true}) for (int page = 1; page <= (julia ? 2 : 1); page++) {
                Mailbox.Request request = new Mailbox.Request(account, sent, page, "");
                String prefix = lang + "-mail-" + (julia ? "julia" : "sales") + (sent ? "-sent" : "-inbox") + (page > 1 ? "-page2" : "");
                String html = Files.readString(fixtures.resolve(prefix + ".html"));
                Mailbox.Page list = PortalPage.parseMailbox(html, request).mailbox;
                check(list.message() == null && list.rows().size() == 1, "list has no body");
                check(list.samples().size() == (sent ? 0 : julia ? 2 : 5), "inbox-only samples by account");
                if (!sent) {
                    for (Mailbox.Sample sample : list.samples()) {
                        check(!sample.summary().isBlank() && sample.parts().size() >= 2, "translated sample");
                        check(julia == sample.draft().isEmpty() && julia == sample.meaning().isEmpty(), "sales-only replies");
                        check(!sample.draft().contains("@example.invalid"), "no live list data in sample");
                    }
                    if (!julia) {
                        Mailbox.Sample sample = list.samples().get(0);
                        check(sample.parts().get(2).zh().contains("16:30") && sample.parts().get(2).hu().contains("16:30"),
                            "appointment time preserved");
                        check(sample.draft().contains("\n") && sample.draft().contains("Kedves"), "multi-line draft");
                    }
                    Document bad = Jsoup.parse(html);
                    bad.selectFirst("dialog#hma-lab").attr("data-hma-box", julia ? "sales" : "julia");
                    check(PortalPage.parseMailbox(bad.outerHtml(), request).mailbox.samples().isEmpty(), "reject other mailbox");
                    bad.selectFirst("dialog#hma-lab").remove();
                    check(PortalPage.parseMailbox(bad.outerHtml(), request).mailbox.rows().size() == 1, "older CRM still loads");
                    if (julia) {
                        bad = Jsoup.parse(html);
                        bad.selectFirst("dialog#hma-lab").appendElement("textarea");
                        check(PortalPage.parseMailbox(bad.outerHtml(), request).mailbox.samples().isEmpty(), "no Julia editor");
                    }
                }
                check(list.hasNext() == (julia && page == 1), "only Julia renders known page boundaries");
                Mailbox.Request read = request.open(list.rows().get(0).id());
                String uri = read.uri(lang).toString();
                check(PortalPolicy.sameOrigin(uri) && uri.contains((julia ? "mail_ref=" : "mail_uid=") + read.id())
                    && !uri.contains("reply") && !uri.contains("compose"), "fixed read-only URL");
                String opened = Files.readString(fixtures.resolve(prefix + "-detail.html"));
                Mailbox.Page detail=PortalPage.parseMailbox(opened,read).mailbox;
                check(detail.samples().isEmpty(), "no samples in message view");
                Mailbox.Message message=detail.message();
                check(sent==message.ticket().isEmpty(),"only received messages get assistant access");
                if (!sent) {
                    String endpoint=Mailbox.assistantUri(read,lang,message.ticket()).toString();
                    check(endpoint.startsWith("https://harmat22.hu/sales/?view=mailbox&account="+(julia?"julia":"sales"))
                        && endpoint.contains("mail_ai="+lang) && !endpoint.contains(message.ticket()),"fixed, ticket-free URI");
                    for (String invalid:new String[]{opened.replace("data-ai-box=","wrong="),
                        opened.replace("data-ai-id=","wrong="),opened.replace("demotest01","bad:ticket"),
                        opened.replace("data-ai-page=","wrong="),opened.replace("data-ai-lang=","wrong=")}) {
                        check(PortalPage.parseMailbox(invalid,read).mailbox.message().ticket().isEmpty(),"reject invalid AI scope");
                    }
                }
                check(message.attachments().size()==2,"PDF and image previews");
                for (String invalid:new String[]{opened.replace("preview_token=","other="),opened.replace("mail_preview=","mail_preview=0."),
                    opened.replace("preview_token=", "reply=1&amp;preview_token=")}) {
                    check(PortalPage.parseMailbox(invalid,read).mailbox.message().attachments().isEmpty(),"reject invalid action or token");
                }
                Document old = Jsoup.parse(opened);
                old.select("[data-mail-web]").removeAttr("data-mail-web");
                old.select("[data-hmb-split]").removeAttr("data-hmb-split");
                check(PortalPage.parseMailbox(old.outerHtml(),read).mailbox.message().body().contains("DEMO plain text"),"legacy mail reader");
                check(PortalPage.parseMailbox(opened, read).mailbox.message().body().contains("plain text.\nSecond line: <img"),
                    "message preserves plain text and newlines");
                String staff = Files.readString(fixtures.resolve("staff-" + lang + "-dashboard.html"));
                try { PortalPage.parseMailbox(staff, read); throw new AssertionError("staff mail access"); }
                catch (PortalPage.MailboxDenied expected) { count++; }
                Document unsafe = Jsoup.parse(html);
                Element link = unsafe.selectFirst("section.harmat-sales-panel p a[href]");
                check(link != null, "fixture row link");
                link.attr("href", link.attr("href") + "&compose=1");
                try { PortalPage.parseMailbox(unsafe.outerHtml(), request); throw new AssertionError("write parameter accepted"); }
                catch (PortalPage.SchemaChanged expected) { count++; }
                link.attr("href", "https://external.invalid/sales/?view=mailbox&mail_uid=1");
                try { PortalPage.parseMailbox(unsafe.outerHtml(), request); throw new AssertionError("external mailbox link accepted"); }
                catch (PortalPage.SchemaChanged expected) { count++; }
            }
        }
        Mailbox.Request first = Mailbox.Request.inbox(Mailbox.Account.JULIA);
        try { PortalPage.parseMailbox(login, first); throw new AssertionError("anonymous mailbox access"); }
        catch (PortalPage.AuthRequired expected) { count++; }
        try { first.open("../other"); throw new AssertionError("malformed reference"); }
        catch (IllegalArgumentException expected) { count++; }
        try { Mailbox.Request.inbox(Mailbox.Account.SALES).list(2); throw new AssertionError("unsupported Sales page"); }
        catch (IllegalArgumentException expected) { count++; }
    }

    private static String tableSelector(String view) {
        return switch (view) {
            case "inquiries" -> ".harmat-sales-inquiry-table";
            case "clients" -> ".harmat-sales-client-table";
            case "deals" -> ".harmat-sales-deal-table";
            default -> ".harmat-sales-property-table";
        };
    }

    private static void rejectSchema(Document document, String view, String message) throws Exception {
        try {
            PortalPage.parse(document.outerHtml(), view);
            throw new AssertionError(message);
        } catch (PortalPage.SchemaChanged expected) { count++; }
    }

    private static void headerMutations(Document original, String view) throws Exception {
        String selector = tableSelector(view);
        int columns = original.selectFirst(selector).select("> thead > tr > th").size();
        for (int i = 0; i < columns; i++) {
            Document renamed = original.clone();
            Element header = renamed.selectFirst(selector).select("> thead > tr > th").get(i);
            header.text(header.text() + " changed");
            rejectSchema(renamed, view, view + " renamed header " + i + " admitted");
        }
        for (int i = 0; i < columns - 1; i++) {
            Document reordered = original.clone();
            Element table = reordered.selectFirst(selector);
            Elements headers = table.select("> thead > tr > th");
            headers.get(i).before(headers.get(i + 1));
            for (Element row : table.select("> tbody > tr")) row.child(i).before(row.child(i + 1));
            rejectSchema(reordered, view, view + " reordered column " + i + " admitted");
        }
    }

    private static void schemaCases(String html, String view, String language) throws Exception {
        Document original = Jsoup.parse(html);
        String selector = tableSelector(view);
        headerMutations(original, view);

        Document missing = original.clone();
        missing.selectFirst(selector).remove();
        rejectSchema(missing, view, view + " missing table admitted");
        missing.body().appendElement("div").addClass("harmat-sales-empty").text("Unrelated widget empty");
        rejectSchema(missing, view, view + " unrelated empty widget admitted");

        Document renamedTable = original.clone();
        renamedTable.selectFirst(selector).removeClass(selector.substring(1)).addClass("changed-table");
        renamedTable.body().appendElement("div").addClass("harmat-sales-empty").text("Unrelated widget empty");
        rejectSchema(renamedTable, view, view + " renamed table with unrelated empty widget admitted");

        Document noLanguage = original.clone();
        noLanguage.body().removeAttr("data-sales-lang");
        rejectSchema(noLanguage, view, view + " unknown language admitted");

        Document emptyTable = original.clone();
        Element tbody = emptyTable.selectFirst(selector).selectFirst("> tbody");
        tbody.empty();
        rejectSchema(emptyTable, view, view + " unrecognized empty table admitted");
        tbody.appendElement("tr").appendElement("td").attr("colspan", "99").text("Unknown placeholder");
        rejectSchema(emptyTable, view, view + " arbitrary colspan placeholder admitted");

        for (String message : emptyMessages(view, language.equals("hu"))) {
            Document valid = original.clone();
            Element panel = valid.selectFirst(selector).closest("section.harmat-sales-panel");
            Element heading = panel.selectFirst("> .harmat-sales-panel-head").clone();
            panel.empty().appendChild(heading);
            panel.appendElement("div").addClass("harmat-sales-empty").text(message);
            PortalPage page = PortalPage.parse(valid.outerHtml(), view);
            check(page.records.isEmpty() && page.user.equals("DEMO"), language + " " + view + " authorized empty state");

            Document wrongText = valid.clone();
            wrongText.selectFirst(selectorForEmptyPanel()).text("Unrelated widget empty");
            rejectSchema(wrongText, view, view + " unrelated empty text admitted");

            Document wrongPanel = valid.clone();
            Element empty = wrongPanel.selectFirst(selectorForEmptyPanel());
            empty.closest("section.harmat-sales-panel").selectFirst("> .harmat-sales-panel-head > div > h2").text("Unrelated panel");
            rejectSchema(wrongPanel, view, view + " known empty text in wrong panel admitted");

            Document outsidePanel = valid.clone();
            Element misplaced = outsidePanel.selectFirst(selectorForEmptyPanel());
            misplaced.remove(); outsidePanel.body().appendChild(misplaced);
            rejectSchema(outsidePanel, view, view + " known empty text outside its panel admitted");
        }
        if (view.equals("deals")) commissionCases(original, language.equals("hu"));
    }

    private static String selectorForEmptyPanel() { return "section.harmat-sales-panel > div.harmat-sales-empty"; }

    private static String[] emptyMessages(String view, boolean hu) {
        return switch (view) {
            case "inquiries" -> hu ? new String[]{"A jelenlegi sz\u0171r\u00e9s mellett nincs \u00e9rdekl\u0151d\u00e9si rekord."}
                : new String[]{"\u5f53\u524d\u7b5b\u9009\u6761\u4ef6\u4e0b\u6ca1\u6709\u627e\u5230\u8be2\u4ef7\u8bb0\u5f55\u3002"};
            case "clients" -> hu ? new String[]{"M\u00e9g nincs \u00fcgyf\u00e9lakta."}
                : new String[]{"\u6682\u65e0\u5ba2\u6237\u8bb0\u5f55\u3002"};
            case "deals" -> hu ? new String[]{
                "M\u00e9g nincs \u00e9rt\u00e9kes\u00edt\u00e9si \u00fcgy. Az els\u0151 \u00fcgy weboldali \u00e9rdekl\u0151d\u00e9sb\u0151l vagy \u00fcgyf\u00e9lakt\u00e1b\u00f3l hozhat\u00f3 l\u00e9tre.",
                "A jelenlegi sz\u0171r\u00e9s mellett nincs \u00e9rt\u00e9kes\u00edt\u00e9si \u00fcgy."
            } : new String[]{
                "\u6682\u65e0\u9500\u552e\u8ddf\u5355\u3002\u53ef\u4ee5\u4ece\u7f51\u7ad9\u8be2\u4ef7\u6216\u5ba2\u6237\u8ddf\u8fdb\u751f\u6210\u7b2c\u4e00\u6761\u8ddf\u5355\u3002",
                "\u5f53\u524d\u7b5b\u9009\u6761\u4ef6\u4e0b\u6ca1\u6709\u9500\u552e\u8ddf\u5355\u3002"
            };
            default -> hu ? new String[]{"Nincs lak\u00e1sadat.", "A jelenlegi sz\u0171r\u00e9sre nincs tal\u00e1lat."}
                : new String[]{"\u6682\u65e0\u623f\u6e90\u3002", "\u5f53\u524d\u7b5b\u9009\u6761\u4ef6\u4e0b\u6ca1\u6709\u623f\u6e90\u3002"};
        };
    }

    private static void commissionCases(Document original, boolean hu) throws Exception {
        Document without = original.clone();
        String selector = tableSelector("deals");
        Element table = without.selectFirst(selector);
        if (table.select("> thead > tr > th").size() == 12) {
            table.select("> thead > tr > th").get(4).remove();
            for (Element row : table.select("> tbody > tr")) row.child(4).remove();
        }
        PortalPage baseline = PortalPage.parse(without.outerHtml(), "deals");
        check(!baseline.records.isEmpty(), "deals without commission accepted");

        Document with = without.clone();
        table = with.selectFirst(selector);
        String label = hu ? "Jutal\u00e9k" : "\u4f63\u91d1";
        table.select("> thead > tr > th").get(4).before(new Element("th").text(label));
        for (Element row : table.select("> tbody > tr")) row.child(4).before(new Element("td").text("123 HUF"));
        PortalPage expanded = PortalPage.parse(with.outerHtml(), "deals");
        check(expanded.records.size() == baseline.records.size(), "deals with commission preserve rows");
        for (int i = 0; i < baseline.records.size(); i++) {
            PortalPage.Record before = baseline.records.get(i), after = expanded.records.get(i);
            check(before.title.equals(after.title) && before.status.equals(after.status) && before.subtitle.equals(after.subtitle), "commission does not shift core deal fields");
            check(after.fields.size() == before.fields.size() + 1, "commission adds exactly one field");
            check(after.fields.stream().anyMatch(field -> field.label.equals(label) && field.value.equals("123 HUF")), "commission retains its semantic label/value");
            for (PortalPage.Field field : before.fields) {
                check(after.fields.stream().anyMatch(candidate -> candidate.label.equals(field.label) && candidate.value.equals(field.value)), "commission preserves " + field.label);
            }
        }
        headerMutations(with, "deals");
    }
}
