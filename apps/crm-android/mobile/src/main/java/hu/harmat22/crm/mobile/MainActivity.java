package hu.harmat22.crm.mobile;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.fingerprint.FingerprintManager;
import android.net.http.SslError;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.provider.Settings;
import android.text.Editable;
import android.text.InputType;
import android.text.TextWatcher;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.view.inputmethod.EditorInfo;
import android.view.inputmethod.InputMethodManager;
import android.webkit.CookieManager;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebStorage;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.ArrayAdapter;
import android.widget.EditText;
import android.widget.ImageButton;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;

import java.io.ByteArrayInputStream;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import javax.crypto.Cipher;
import android.content.pm.PackageInstaller;

public class MainActivity extends Activity {
    private static final int INK = Color.rgb(36, 54, 49), GREEN = Color.rgb(49, 92, 77);
    private static final int MUTED = Color.rgb(82, 98, 91), BG = Color.rgb(244, 242, 235);
    private static final int SURFACE = Color.rgb(255, 253, 247), LINE = Color.rgb(209, 217, 208);
    private static final int OFFER = Color.rgb(145, 58, 34);
    private static final int SAGE = Color.rgb(224, 232, 223);
    private static final int NOTICE_PERMISSION = 28;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final ExecutorService mailWorker = Executors.newSingleThreadExecutor();
    private Future<?> pendingAssistant;
    private PortalClient assistantClient;
    private LinearLayout root, content, results;
    private PortalClient client;
    private AppUpdate updater;
    private SessionVault vault;
    private QuickSession quickSession;
    private InquiryNotices notices;
    private PortalPage page;
    private Mailbox.Request mailRequest;
    private AttachmentPreview preview;
    private final android.os.Handler expiryTimer = new android.os.Handler(android.os.Looper.getMainLooper());
    private com.google.mlkit.nl.translate.Translator translator;
    private boolean onlyOffers;
    private int priceSort;
    private WebView loginView;
    private String cookie, view = "dashboard", query = "", status = "";
    private boolean chinese = true, fixture, foreground, loginPending, biometricPending;
    private boolean promptOnResume = true;
    private boolean protectCapture, allowScreenshots;
    private long quickRenewed = -1;
    private boolean pairingNotice, pairAfterUnlock;
    private int generation, visibleLimit = 40;
    private CancellationSignal cancellation;
    private final List<AlertDialog> dialogs = new ArrayList<>();
    private final CallbackOwner<CancellationSignal> biometricOwner = new CallbackOwner<>();
    private final CallbackOwner<WebView> loginOwner = new CallbackOwner<>();
    private Future<?> pendingRead;
    private Future<?> pendingUpdate;
    private int updateOperation;
    private AlertDialog updateProgress;
    private int installing = -1;
    private final BroadcastReceiver screenLock = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) { promptOnResume = true; lock(); }
    };

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        fixture = BuildConfig.DEBUG && getIntent().getBooleanExtra("demo", false);
        protectCapture = !fixture || getIntent().getBooleanExtra("secureCaptureQa", false);
        allowScreenshots = getPreferences(MODE_PRIVATE).getBoolean("allowScreenshots", false);
        if (Build.VERSION.SDK_INT >= 33) setRecentsScreenshotEnabled(false);
        applyCapturePolicy();
        chinese = getPreferences(MODE_PRIVATE).getBoolean("chinese", true);
        client = new PortalClient(this, fixture);
        assistantClient = new PortalClient(this, fixture);
        updater = new AppUpdate(this, fixture);
        vault = new SessionVault(this, fixture);
        quickSession = new QuickSession(this, fixture);
        notices = new InquiryNotices(this);
        if (InquiryNotices.OPEN.equals(getIntent().getAction())) view = "inquiries";
        CookieManager.getInstance().removeAllCookies(null);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(screenLock, new IntentFilter(Intent.ACTION_SCREEN_OFF), Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(screenLock, new IntentFilter(Intent.ACTION_SCREEN_OFF));
        gate("");
    }

    @Override protected void onStart() { super.onStart(); foreground = true; }
    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (!InquiryNotices.OPEN.equals(intent.getAction())) return;
        if (foreground && cookie != null) navigate("inquiries"); else view = "inquiries";
    }
    @Override protected void onResume() {
        super.onResume(); foreground = true;
        if (!promptOnResume) return;
        promptOnResume = false;
        final int request = generation;
        root.post(() -> {
            if (foreground && request == generation && cookie == null && loginView == null
                && vault.exists() && fingerprintAvailable() && !resumeTrusted()) biometric(false);
        });
    }
    @Override protected void onPause() { foreground = false; lock(); super.onPause(); }
    @Override protected void onStop() { foreground = false; promptOnResume = true; lock(); super.onStop(); }
    @Override protected void onDestroy() {
        client.cancel(); assistantClient.cancel(); mailWorker.shutdownNow(); cancelUpdate(); executor.shutdownNow();
        unregisterReceiver(screenLock);
        super.onDestroy();
    }
    @Override protected void onSaveInstanceState(Bundle state) {
        // Do not serialize customer data, cookies, WebView state, or decrypted content.
        super.onSaveInstanceState(state);
    }

    private String t(String zh, String hu) { return chinese ? zh : hu; }
    private int dp(float n) { return Math.round(n * getResources().getDisplayMetrics().density); }
    private boolean captureAllowed() { return !protectCapture || (allowScreenshots && foreground && cookie != null && page != null); }
    private void applyCapturePolicy() {
        int secure = WindowManager.LayoutParams.FLAG_SECURE;
        if (captureAllowed()) getWindow().clearFlags(secure); else getWindow().addFlags(secure);
        for (AlertDialog dialog : dialogs) {
            if (dialog.getWindow() == null) continue;
            if (captureAllowed()) dialog.getWindow().clearFlags(secure); else dialog.getWindow().addFlags(secure);
        }
    }
    private LinearLayout column() { LinearLayout v = new LinearLayout(this); v.setOrientation(LinearLayout.VERTICAL); return v; }
    private LinearLayout row() { LinearLayout v = new LinearLayout(this); v.setGravity(Gravity.CENTER_VERTICAL); return v; }
    private TextView text(String value, int size, int color, boolean bold) {
        TextView v = new TextView(this); v.setText(value); v.setTextSize(Math.max(14,size)); v.setTextColor(color);
        v.setTypeface(Typeface.create("sans-serif", bold ? Typeface.BOLD : Typeface.NORMAL));
        v.setLineSpacing(dp(3), 1); v.setIncludeFontPadding(false); return v;
    }
    private GradientDrawable shape(int fill, int stroke) {
        GradientDrawable d = new GradientDrawable(); d.setColor(fill); d.setCornerRadius(dp(6));
        if (stroke != 0) d.setStroke(dp(1), stroke); return d;
    }
    private void space(LinearLayout parent, int value) { parent.addView(new View(this), new LinearLayout.LayoutParams(1, dp(value))); }
    private void line(LinearLayout parent) { View v = new View(this); v.setBackgroundColor(LINE); parent.addView(v, new LinearLayout.LayoutParams(-1, dp(1))); }
    private TextView command(String title, Runnable action, boolean primary) {
        TextView v = text(title, 16, primary ? Color.WHITE : GREEN, true);
        v.setGravity(Gravity.CENTER); v.setMinHeight(dp(52)); v.setPadding(dp(14), dp(12), dp(14), dp(12));
        v.setBackground(shape(primary ? GREEN : SURFACE, primary ? 0 : LINE));
        v.setFocusable(true); v.setOnClickListener(ignored -> action.run()); return v;
    }
    private void icon(LinearLayout parent, int resource, String label, Runnable action) {
        ImageButton b = new ImageButton(this); b.setImageResource(resource); b.setColorFilter(GREEN);
        b.setPadding(dp(12), dp(12), dp(12), dp(12));
        b.setContentDescription(label); b.setTooltipText(label); b.setBackground(shape(SURFACE, 0));
        b.setOnClickListener(v -> action.run()); parent.addView(b, new LinearLayout.LayoutParams(dp(48), dp(48)));
    }

    private void shell(boolean navigation) { shell(navigation, true); }
    private void shell(boolean navigation, boolean scrollable) {
        applyCapturePolicy();
        root = column(); root.setBackgroundColor(BG);
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
        if (Build.VERSION.SDK_INT >= 30) root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars());
            android.graphics.Insets ime = insets.getInsets(WindowInsets.Type.ime());
            v.setPadding(bars.left, bars.top, bars.right, Math.max(bars.bottom, ime.bottom)); return insets;
        }); else root.setFitsSystemWindows(true);
        setContentView(root);
        LinearLayout top = row(); top.setBackgroundColor(SURFACE); top.setPadding(dp(12), dp(5), dp(6), dp(5));
        ImageView logo = new ImageView(this); logo.setImageResource(getApplicationInfo().icon);
        logo.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO);
        top.addView(logo, new LinearLayout.LayoutParams(dp(36), dp(36)));
        TextView brand = text("Harmat CRM", 19, INK, true); brand.setPadding(dp(9), 0, 0, 0);
        top.addView(brand, new LinearLayout.LayoutParams(0, -2, 1));
        if (navigation) {
            icon(top, android.R.drawable.ic_popup_sync, t("刷新", "Frissítés"), this::load);
            icon(top, android.R.drawable.ic_lock_lock, t("锁定", "Zárolás"), this::lockManually);
        }
        icon(top, android.R.drawable.ic_menu_preferences, t("设置", "Beállítások"), this::settings);
        root.addView(top); line(root);
        if (fixture) {
            TextView badge = text(t("测试数据 · 不连接正式CRM", "Mintaadatok · Nincs éles kapcsolat"), 13, GREEN, true);
            badge.setPadding(dp(16), dp(8), dp(16), dp(8)); badge.setBackgroundColor(SAGE); root.addView(badge);
        }
        content = column(); content.setPadding(dp(18), dp(22), dp(18), dp(24));
        if (scrollable) {
            ScrollView scroll = new ScrollView(this); scroll.setFillViewport(true); scroll.addView(content);
            root.addView(scroll, new LinearLayout.LayoutParams(-1, 0, 1));
        } else root.addView(content, new LinearLayout.LayoutParams(-1, 0, 1));
        if (navigation) {
            line(root); LinearLayout nav = row(); nav.setBackgroundColor(SURFACE); nav.setBaselineAligned(false);
            nav.setMinimumHeight(dp(66));
            String[] views = {"dashboard", "inquiries", "deals", "properties"};
            String[] labels = {t("概览", "Áttekintés"), t("客户", "Ügyfelek"), t("跟单", "Ügyek"), t("房源", "Lakások")};
            int[] icons = {android.R.drawable.ic_menu_today, android.R.drawable.ic_menu_myplaces, android.R.drawable.ic_menu_recent_history, android.R.drawable.ic_menu_mapmode};
            for (int i = 0; i < views.length; i++) {
                final String target = views[i]; boolean selected = view.equals(target) || (target.equals("inquiries") && view.equals("clients"));
                LinearLayout tab = column(); tab.setGravity(Gravity.CENTER); tab.setPadding(dp(2), dp(9), dp(2), dp(9));
                tab.setMinimumHeight(dp(66));
                tab.setBackgroundColor(selected ? SAGE : SURFACE); tab.setContentDescription(labels[i]); tab.setFocusable(true);
                ImageView image = new ImageView(this); image.setImageResource(icons[i]); image.setColorFilter(selected ? GREEN : MUTED);
                image.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO); tab.addView(image, new LinearLayout.LayoutParams(dp(23), dp(23)));
                TextView title = text(labels[i], 12, selected ? GREEN : MUTED, selected); title.setGravity(Gravity.CENTER);
                title.setMaxLines(2); tab.addView(title);
                tab.setOnClickListener(v -> navigate(target)); nav.addView(tab, new LinearLayout.LayoutParams(0, -1, 1));
            }
            root.addView(nav);
        }
    }

    private void gate(String message) {
        shell(false); space(content, 30);
        content.addView(text(t("公司销售后台", "Értékesítési központ"), 26, INK, true));
        space(content, 12);
        content.addView(text(t("Harmat Lakópark · 安全登录", "Harmat Lakópark · Biztonságos belépés"), 15, MUTED, false));
        space(content, 30);
        if (!message.isEmpty()) { content.addView(text(message, 16, MUTED, false)); space(content, 20); }
        if (vault.exists()) {
            content.addView(command(t("指纹解锁", "Ujjlenyomatos feloldás"), () -> biometric(false), true)); space(content, 12);
        }
        content.addView(command(t("账号登录", "Belépés fiókkal"), this::login, !vault.exists()));
        if (fixture) { space(content, 16); content.addView(command(t("查看测试数据", "Mintaadatok megnyitása"), () -> {
            cookie = "wordpress_logged_in_demo=" + (getIntent().getBooleanExtra("staff", false) ? "staff-fixture" : "synthetic-session");
            load();
        }, false)); }
    }

    private void navigate(String target) {
        onlyOffers=false; priceSort=0;
        mailRequest = null; view = target; query = ""; status = ""; visibleLimit = 40; load();
    }

    private void openMailbox(Mailbox.Request target) {
        if (!foreground || cookie == null || page == null || (!page.canViewMailbox && page.mailbox == null)) return;
        mailRequest = target; view = "mailbox"; load();
    }
    private String title() {
        return switch (view) {
            case "inquiries" -> t("询价汇总", "Érdeklődések");
            case "clients" -> t("客户档案", "Ügyféladatok");
            case "deals" -> t("销售跟单", "Értékesítési ügyek");
            case "properties" -> t("房源库存", "Lakáskészlet");
            case "mailbox" -> t("邮箱", "Levelezés");
            default -> t("销售概览", "Értékesítési áttekintés");
        };
    }

    private void load() { fetch(false); }
    private void fetch(boolean offerBiometric) {
        if (cookie == null || !foreground) { gate(""); return; }
        final int request = ++generation;
        releaseReader();
        final String requestedView = view, language = chinese ? "zh" : "hu", session = cookie;
        final Mailbox.Request requestedMail = mailRequest;
        page = null; shell(true); content.addView(text(title(), 25, INK, true)); space(content, 24);
        content.addView(new ProgressBar(this));
        if (pendingRead != null) { pendingRead.cancel(true); client.cancel(); }
        pendingRead = executor.submit(() -> {
            try {
                PortalPage loaded = requestedMail == null ? client.read(requestedView, language, session)
                    : client.readMailbox(requestedMail, language, session);
                runOnUiThread(() -> {
                    if (!foreground || request != generation || cookie == null) return;
                    renewTrustedSession(session);
                    page = loaded; render();
                    if (pairAfterUnlock) { pairAfterUnlock = false; pairNotice(); }
                    else if (offerBiometric && !vault.exists()) offerBiometric();
                });
            } catch (PortalPage.MailboxDenied unauthorized) {
                runOnUiThread(() -> {
                    if (!foreground || request != generation || cookie == null) return;
                    navigate("dashboard");
                    showMessage(t("此账号无权查看邮箱。", "Ennek a fióknak nincs hozzáférése a postafiókokhoz."));
                });
            } catch (PortalPage.AuthRequired unauthorized) {
                runOnUiThread(() -> {
                    if (!foreground || request != generation) return;
                    forget(); gate(t("服务器登录已失效，或账号权限已变更。请重新登录。", "A szerveres belépés lejárt, vagy megváltozott a hozzáférés. Jelentkezzen be újra."));
                });
            } catch (Exception failed) {
                runOnUiThread(() -> {
                    if (!foreground || request != generation || cookie == null) return;
                    shell(true); content.addView(text(title(), 25, INK, true)); space(content, 18);
                    content.addView(text(failed instanceof PortalPage.SchemaChanged
                        ? t("页面结构有变化，暂时无法读取。未显示旧数据。", "Az oldal szerkezete megváltozott. Régi adatokat nem jelenítünk meg.")
                        : t("暂时无法连接CRM，请检查网络后重试。", "A CRM nem érhető el. Ellenőrizze a hálózatot, majd próbálja újra."), 16, MUTED, false));
                    space(content, 22); content.addView(command(t("重试", "Újra"), () -> fetch(offerBiometric), true));
                });
            }
        });
    }

    private void render() {
        shell(true); content.addView(text(title(), 24, INK, true)); space(content, 6);
        content.addView(text(page.user + " · " + page.role + "  ·  " + new java.text.SimpleDateFormat("HH:mm", java.util.Locale.ROOT).format(new Date(page.fetchedAt)), 14, MUTED, false));
        space(content, 16);
        if (view.equals("dashboard")) { overview(); return; }
        if (view.equals("mailbox")) { renderMailbox(); return; }
        if (view.equals("inquiries") || view.equals("clients")) {
            LinearLayout tabs = row();
            for (String target : new String[]{"inquiries", "clients"}) {
                TextView tab = command(target.equals("inquiries") ? t("询价汇总", "Érdeklődések") : t("客户档案", "Ügyfelek"), () -> navigate(target), view.equals(target));
                tabs.addView(tab, new LinearLayout.LayoutParams(0, -2, 1));
            }
            content.addView(tabs); space(content, 10);
            if (page.canReport) {
                content.addView(command(t("广告来源与有效客户", "Hirdetési források és érdeklődők"), this::openReport, false));
                space(content,10);
            }
        }
        if (view.equals("properties")) offerControls();
        if (view.equals("deals")) {
            content.addView(text(t("最近更新在前 · 看房安排不代表已到访",
                "Legutóbb frissített ügyek elöl · Az időpont nem igazol részvételt."),15,MUTED,false));
            space(content,10);
        }
        EditText search = new EditText(this); search.setSingleLine(true); search.setTextSize(16); search.setTextColor(INK);
        search.setImeOptions(EditorInfo.IME_ACTION_SEARCH);
        search.setOnEditorActionListener((field, action, event) -> {
            if (action != EditorInfo.IME_ACTION_SEARCH && (event == null || event.getKeyCode() != KeyEvent.KEYCODE_ENTER)) return false;
            InputMethodManager keyboard = getSystemService(InputMethodManager.class);
            if (keyboard != null) keyboard.hideSoftInputFromWindow(search.getWindowToken(), 0);
            content.setFocusableInTouchMode(true); content.requestFocus();
            return true;
        });
        search.setHintTextColor(MUTED); search.setHint(view.equals("properties") ? t("房号、楼栋或楼层","Lakás, épület vagy emelet") : t("姓名、电话、邮箱或房号", "Név, telefon, e-mail vagy lakás"));
        search.setContentDescription(t("搜索记录", "Rekordok keresése")); search.setBackground(shape(SURFACE, LINE));
        search.setPadding(dp(12), dp(10), dp(12), dp(10)); search.setMinHeight(dp(52)); search.setText(query); content.addView(search, new LinearLayout.LayoutParams(-1, -2));
        space(content, 12);
        LinkedHashSet<String> options = new LinkedHashSet<>(); options.add(t("全部状态", "Minden állapot"));
        for (PortalPage.Record record : page.records) if (!record.status.isEmpty()) options.add(record.status);
        List<String> labels = new ArrayList<>(options);
        Spinner spinner = new Spinner(this); spinner.setContentDescription(t("状态筛选", "Állapotszűrő"));
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, labels);
        spinner.setAdapter(adapter); spinner.setSelection(status.isEmpty() ? 0 : Math.max(0, labels.indexOf(status)));
        spinner.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
            public void onNothingSelected(android.widget.AdapterView<?> parent) {}
            public void onItemSelected(android.widget.AdapterView<?> parent, View selected, int position, long id) {
                status = position == 0 ? "" : labels.get(position); visibleLimit = 40; updateRecords();
            }
        });
        spinner.setMinimumHeight(dp(48)); content.addView(spinner, new LinearLayout.LayoutParams(-1, -2)); space(content, 8);
        results = column(); content.addView(results); updateRecords();
        search.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) { query = s.toString(); visibleLimit = 40; updateRecords(); }
            public void afterTextChanged(Editable editable) {}
        });
    }

    private void overview() {
        if (page.canViewMailbox) {
            content.addView(command(t("邮箱", "Levelezés"), () -> openMailbox(Mailbox.Request.inbox(Mailbox.Account.SALES)), false));
            space(content, 14);
        }
        for (int i = 0; i < page.metrics.size(); i += 2) {
            LinearLayout metrics = row();
            for (int j = i; j < Math.min(i + 2, page.metrics.size()); j++) {
                PortalPage.Field metric = page.metrics.get(j); LinearLayout cell = column(); cell.setPadding(0, dp(8), dp(10), dp(15));
                TextView label = text(metric.label, 14, MUTED, false); label.setMinLines(2); cell.addView(label);
                cell.addView(text(metric.value, 30, GREEN, true)); metrics.addView(cell, new LinearLayout.LayoutParams(0, -2, 1));
            }
            content.addView(metrics);
        }
        space(content, 12); content.addView(text(t("每日访问", "Napi forgalom"), 20, INK, true)); space(content, 14);
        if (page.days.isEmpty()) content.addView(text(t("暂无可查看的访问数据", "Nincs megjeleníthető forgalmi adat"), 15, MUTED, false));
        int website = 0, walkin = 0, pageviews = 0; boolean totalsKnown = !page.days.isEmpty();
        for (List<String> day : page.days) {
            LinearLayout entry = column(); entry.setPadding(0, dp(13), 0, dp(13));
            entry.addView(text(day.get(0), 15, INK, true)); space(entry, 7);
            entry.addView(text(t("访客 ", "Látogató ") + day.get(1) + "   ·   " + t("浏览 ", "Megtekintés ") + day.get(2), 15, INK, false));
            space(entry, 5); entry.addView(text(t("网站 ", "Web ") + day.get(3) + "   ·   " + t("自来 ", "Saját ") + day.get(4) + "   ·   " + t("总计 ", "Összes ") + day.get(5), 14, GREEN, false));
            content.addView(entry); line(content);
            try { website += Integer.parseInt(day.get(3)); walkin += Integer.parseInt(day.get(4)); pageviews += Integer.parseInt(day.get(2)); }
            catch (NumberFormatException missing) { totalsKnown = false; }
        }
        if (totalsKnown) {
            space(content, 14); content.addView(text(t("7天合计：浏览 ", "7 nap összesen: megtekintés ") + pageviews
                + " · " + t("网站 ", "web ") + website + " · " + t("自来 ", "saját ") + walkin
                + " · " + t("询价 ", "érdeklődés ") + (website + walkin), 14, GREEN, true));
        }
        space(content, 12); content.addView(text(t("仅含同意统计Cookie的访问。询价总计不含经纪人；访客数不跨日相加。", "Csak statisztikai hozzájárulással mért forgalom. A közvetítői érdeklődés nincs az összegben; a napi látogatók nem összegezhetők."), 12, MUTED, false));
        if (page.trafficSources != null) {
            space(content, 16);
            content.addView(command(t("访客来源", "Forgalmi források"), () -> showTrafficSources(page.trafficSources), false));
        }
        space(content, 26); content.addView(text(t("最近询价", "Legújabb érdeklődések"), 20, INK, true)); space(content, 14);
        for (PortalPage.Record record : page.records) addRecord(content, record);
        space(content, 8); content.addView(command(t("全部询价", "Összes érdeklődés"), () -> navigate("inquiries"), false));
    }

    private void renderMailbox() {
        Mailbox.Request current = mailRequest;
        Mailbox.Page mail = page.mailbox;
        LinearLayout accounts = row();
        mailTab(accounts, t("销售邮箱", "Értékesítési"), current.account() == Mailbox.Account.SALES,
            () -> openMailbox(Mailbox.Request.inbox(Mailbox.Account.SALES)));
        mailTab(accounts, "Júlia", current.account() == Mailbox.Account.JULIA,
            () -> openMailbox(Mailbox.Request.inbox(Mailbox.Account.JULIA)));
        content.addView(accounts); space(content, 10);
        content.addView(text(current.account().address + (current.account() == Mailbox.Account.JULIA
            ? t(" · 只读", " · Csak olvasás") : ""), 14, MUTED, false));
        space(content, 13);
        LinearLayout folders = row();
        mailTab(folders, t("收件箱", "Beérkezett"), !current.sent(),
            () -> openMailbox(new Mailbox.Request(current.account(), false, 1, "")));
        mailTab(folders, t("已发送", "Elküldött"), current.sent(),
            () -> openMailbox(new Mailbox.Request(current.account(), true, 1, "")));
        content.addView(folders); space(content, 16);
        if (mail.unavailable()) {
            content.addView(text(t("暂时无法读取这个邮箱。", "Ez a postafiók jelenleg nem olvasható."), 16, MUTED, false));
            return;
        }
        if (!current.id().isEmpty()) {
            content.addView(command(t("返回邮件列表", "Vissza a levelekhez"), () -> openMailbox(current.list(current.page())), false));
            space(content, 18);
            Mailbox.Message message = mail.message();
            if (message == null) {
                content.addView(text(t("这封邮件目前无法打开。", "Ez a levél jelenleg nem nyitható meg."), 16, MUTED, false));
                return;
            }
            content.addView(text(message.subject().isEmpty() ? t("无主题", "Nincs tárgy") : message.subject(), 20, INK, true));
            space(content, 8); content.addView(text(message.header(), 14, MUTED, false));
            space(content, 12);
            if (!current.sent() && !message.ticket().isEmpty()) {
                LinearLayout panel = column();
                content.addView(panel); space(content,14);
                assistMail(panel,current,message);
            }
            for (Mailbox.Attachment file : message.attachments()) {
                content.addView(command(t("预览：","Előnézet: ")+file.title(),()->openFile(file),false));
                space(content,6);
            }
            TextView original = text(message.body(),18,INK,false);
            original.setLineSpacing(dp(5),1);
            TextView translated = text("",18,GREEN,false);
            TextView toggle = command(t("匈牙利语译成中文","Kínairól magyarra"),()->{},false);
            toggle.setOnClickListener(v->{
                if (translated.getVisibility()==View.VISIBLE) {
                    translated.setVisibility(View.GONE); original.setVisibility(View.VISIBLE);
                    toggle.setText(t("查看译文","Fordítás mutatása"));
                } else if (translated.length()>0) showTranslation(toggle,original,translated);
                else showDialog(new AlertDialog.Builder(this).setTitle(t("本机翻译","Fordítás az eszközön"))
                    .setMessage(t("首次使用需联网下载语言包。邮件正文在手机上翻译，不发送给在线翻译服务。译文仅供参考。",
                        "Az első használathoz nyelvi csomagokat kell letölteni. A levél fordítása helyben történik. A fordítás tájékoztató jellegű."))
                    .setNegativeButton(t("取消","Mégse"),null)
                    .setPositiveButton(t("继续","Tovább"),guarded((d,i)->translate(toggle,original,translated))));
            });
            translated.setVisibility(View.GONE);
            if (!message.body().trim().isEmpty()) content.addView(toggle);
            space(content,14); content.addView(translated); content.addView(original);
            if (message.truncated()) {
                space(content, 14);
                content.addView(text(t("正文过长，仅显示部分。", "Csak a levél eleje látható."), 14, MUTED, false));
            }
            return;
        }
        if (!mail.samples().isEmpty()) {
            content.addView(command(t("AI 模拟来信", "AI-mintalevelek"), () -> showSamples(current, mail), false));
            space(content, 12);
        }
        if (current.page() > 1 || mail.hasNext()) {
            LinearLayout paging = row();
            if (current.page() > 1) mailTab(paging, t("上一页", "Előző"), false, () -> openMailbox(current.list(current.page() - 1)));
            if (mail.hasNext()) mailTab(paging, t("下一页", "Következő"), false, () -> openMailbox(current.list(current.page() + 1)));
            content.addView(paging); space(content, 10);
        }
        if (mail.rows().isEmpty()) content.addView(text(t("没有邮件。", "Nincs levél."), 16, MUTED, false));
        for (Mailbox.Row item : mail.rows()) {
            LinearLayout row = column(); row.setPadding(0, dp(12), 0, dp(12)); row.setMinimumHeight(dp(52));
            row.addView(text(item.subject(), 17, INK, true)); space(row, 5);
            row.addView(text(item.summary(), 15, MUTED, false));
            row.setFocusable(true); row.setOnClickListener(v -> openMailbox(current.open(item.id())));
            content.addView(row); line(content);
        }
    }

    private boolean reading(Mailbox.Request request,Mailbox.Message message) {
        return foreground && cookie!=null && page!=null && request==mailRequest && page.mailbox!=null
            && page.mailbox.message()==message && !request.sent() && !request.id().isEmpty();
    }

    private void assistMail(LinearLayout panel,Mailbox.Request request,Mailbox.Message message) {
        if (!reading(request,message)) return;
        int operation=generation;
        String session=cookie, lang=chinese?"zh":"hu";
        panel.removeAllViews();
        panel.addView(text(t("正在翻译并提取要点…","Fordítás és összefoglalás…")+" · OpenAI",15,GREEN,false));
        pendingAssistant=mailWorker.submit(()->{
            Mailbox.Assistance answer;
            try { answer=assistantClient.assist(request,lang,message.ticket(),session); }
            catch (Exception e) { answer=new Mailbox.Assistance("unavailable","","","",false,false); }
            Mailbox.Assistance result=answer;
            runOnUiThread(()->{
                if (operation!=generation || !reading(request,message)) return;
                panel.removeAllViews();
                if (!result.state().equals("ok")) {
                    String reason=switch(result.state()){
                        case "private" -> t("涉及登录凭据，已跳过在线翻译。","Belépési adatok miatt az online fordítás kimaradt.");
                        case "limit" -> t("已达邮件翻译调用上限。","Elérte a fordítási keretet.");
                        case "empty" -> t("没有可翻译的独立正文。","Nincs külön fordítható levélszöveg.");
                        case "changed" -> t("邮件已变化，请重新打开。","Az üzenet megváltozott. Nyissa meg újra.");
                        case "numbers" -> t("数字未通过校验，请查看原文。","Ellenőrizze a számadatokat az eredetiben.");
                        default -> t("在线翻译暂不可用，可使用本机翻译。","Az online fordítás nem érhető el. Használhatja a helyi fordítást.");
                    };
                    panel.addView(text(reason,15,MUTED,false));
                    if (!result.state().matches("private|empty|changed|limit")) {
                        space(panel,8); panel.addView(command(t("重试","Újra"),()->assistMail(panel,request,message),false));
                    }
                    return;
                }
                TextView summary=text(t("摘要：","Összefoglaló: ")+result.summary(),17,GREEN,true);
                summary.setPadding(dp(13),dp(13),dp(13),dp(13)); summary.setBackground(shape(SURFACE,LINE));
                panel.addView(summary); space(panel,10);
                panel.addView(text(t("中文译文","Magyar fordítás")+" · OpenAI",15,GREEN,true));
                space(panel,6); panel.addView(text(result.translation(),18,INK,false)); space(panel,8);
                String note=result.partial()?t("仅翻译了正文前段，请对照原文。","Csak a levél eleje készült el."):
                    result.omitted()?t("已略去部分联系信息或引文。","Egyes adatok vagy idézetek kimaradtak."):
                    t("重要信息请核对原文。","A fontos részleteket ellenőrizze az eredetiben.");
                panel.addView(text(note,14,MUTED,false));
                if (request.account()==Mailbox.Account.SALES && !result.draft().isEmpty() && !result.partial()) {
                    space(panel,10);
                    panel.addView(command(t("智能回复草稿","Választervezet"),()->{
                        if (reading(request,message)) draftEditor(result.draft(),null);
                    },true));
                }
                space(panel,14); line(panel); space(panel,12);
                panel.addView(text(t("原文","Eredeti"),16,GREEN,true));
            });
        });
    }

    private boolean viewingInbox(Mailbox.Request current, Mailbox.Page mail) {
        return foreground && cookie != null && page != null && page.mailbox == mail
            && current == mailRequest && !current.sent() && current.id().isEmpty();
    }

    private void showSamples(Mailbox.Request current, Mailbox.Page mail) {
        if (!viewingInbox(current, mail)) return;
        LinearLayout paper = column();
        paper.setPadding(dp(20), dp(12), dp(20), dp(18));
        paper.addView(text(current.account() == Mailbox.Account.SALES
            ? t("销售邮箱 · 预生成示例，不会发送", "Értékesítés · Előre elkészített minták, küldés nélkül")
            : t("Júlia 邮箱 · 预生成示例，只读", "Júlia · Előre elkészített minták, csak olvasás"), 14, MUTED, false));
        List<String> subjects = new ArrayList<>();
        for (Mailbox.Sample sample : mail.samples()) subjects.add(sample.subject());
        Spinner selector = new Spinner(this);
        selector.setContentDescription(t("选择模拟邮件", "Mintalevél kiválasztása"));
        selector.setAdapter(new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, subjects));
        selector.setMinimumHeight(dp(52));
        paper.addView(selector);
        LinearLayout body = column();
        paper.addView(body);
        ScrollView scroll = new ScrollView(this);
        scroll.addView(paper);
        selector.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
            public void onNothingSelected(android.widget.AdapterView<?> parent) {}
            public void onItemSelected(android.widget.AdapterView<?> parent, View v, int pos, long id) {
                if (!viewingInbox(current, mail) || pos < 0 || pos >= mail.samples().size()) return;
                Mailbox.Sample sample = mail.samples().get(pos);
                body.removeAllViews();
                TextView summary = text(t("摘要：", "Összefoglaló: ") + sample.summary(), 17, GREEN, true);
                summary.setPadding(dp(12), dp(12), dp(12), dp(12));
                summary.setBackground(shape(SURFACE, LINE));
                body.addView(summary);
                for (Mailbox.Segment pair : sample.parts()) {
                    space(body, 12); body.addView(text(pair.zh(), 18, INK, false));
                    space(body, 5); body.addView(text(pair.hu(), 16, MUTED, false));
                    space(body, 12); line(body);
                }
                if (current.account() == Mailbox.Account.SALES && !sample.draft().isEmpty()) {
                    space(body, 14);
                    body.addView(command(t("智能回复草稿", "Választervezet"),
                        () -> showSampleDraft(current, mail, sample), true));
                }
                scroll.scrollTo(0, 0);
            }
        });
        showDialog(new AlertDialog.Builder(this).setTitle(t("AI 模拟来信", "AI-mintalevelek"))
            .setView(scroll).setNegativeButton(t("关闭", "Bezárás"), null));
    }

    private void showSampleDraft(Mailbox.Request current, Mailbox.Page mail, Mailbox.Sample sample) {
        if (!viewingInbox(current, mail) || current.account() != Mailbox.Account.SALES) return;
        draftEditor(sample.draft(),sample.meaning());
    }

    private void draftEditor(String draft,String gloss) {
        boolean demo=gloss!=null;
        ScrollView scroll = new ScrollView(this);
        LinearLayout paper = column();
        paper.setPadding(dp(20), dp(12), dp(20), dp(18));
        scroll.addView(paper);
        paper.addView(text(demo?t("仅供练习，关闭后不保留修改。", "Gyakorlásra. A módosítások bezáráskor elvesznek."):
            t("可编辑、选中复制。关闭不保存，也不会发送。","Szerkeszthető, másolható. Bezáráskor nem mentjük és nem küldjük el."), 15, MUTED, false));
        EditText edit = new EditText(this);
        edit.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS);
        edit.setImeOptions(android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING);
        edit.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_NO);
        edit.setSaveEnabled(false);
        edit.setTextSize(17);
        edit.setText(draft);
        paper.addView(edit);
        TextView meaning = text(demo?gloss:"", 16, MUTED, false);
        paper.addView(meaning);
        TextView restore = command(demo?t("还原示例草稿", "Minta visszaállítása"):t("还原草稿","Tervezet visszaállítása"), () -> edit.setText(draft), false);
        restore.setVisibility(View.GONE);
        paper.addView(restore);
        edit.addTextChangedListener(new TextWatcher() {
            public void beforeTextChanged(CharSequence s, int start, int count, int after) {}
            public void onTextChanged(CharSequence s, int start, int before, int count) {}
            public void afterTextChanged(Editable s) {
                boolean original = draft.contentEquals(s);
                meaning.setVisibility(original ? View.VISIBLE : View.GONE);
                restore.setVisibility(original ? View.GONE : View.VISIBLE);
            }
        });
        showDialog(new AlertDialog.Builder(this).setTitle(demo?t("模拟回复草稿", "Mintaválasz"):t("智能回复草稿","Választervezet"))
            .setView(scroll).setNegativeButton(t("关闭", "Bezárás"), null));
    }

    private void releaseReader() {
        if (pendingAssistant!=null) {
            pendingAssistant.cancel(true);
            assistantClient.cancel();
            pendingAssistant=null;
        }
        expiryTimer.removeCallbacksAndMessages(null);
        if (preview!=null) { preview.close(); preview=null; }
        if (translator!=null) { translator.close(); translator=null; }
    }

    private void showTranslation(TextView toggle,TextView original,TextView translated) {
        original.setVisibility(View.GONE); translated.setVisibility(View.VISIBLE);
        toggle.setText(t("查看原文","Eredeti megtekintése"));
    }

    private void translate(TextView toggle,TextView original,TextView translated) {
        if (!foreground || mailRequest==null || page==null || page.mailbox==null) return;
        int operation=generation;
        toggle.setEnabled(false); toggle.setText(t("准备本机语言包…","Nyelvi csomagok előkészítése…"));
        Runnable failed=()->{
            if (operation!=generation || !foreground) return;
            if (translator!=null) { translator.close(); translator=null; }
            toggle.setEnabled(true);
            toggle.setText(t("本机翻译不可用 · 重试","Helyi fordítás nem érhető el · Újra"));
        };
        try {
            translator=com.google.mlkit.nl.translate.Translation.getClient(
                new com.google.mlkit.nl.translate.TranslatorOptions.Builder()
                    .setSourceLanguage(chinese?"hu":"zh").setTargetLanguage(chinese?"zh":"hu").build());
            translator.downloadModelIfNeeded().addOnSuccessListener(this,ignored->{
                if (operation!=generation || !foreground || translator==null) return;
                toggle.setText(t("正在本机翻译…","Fordítás folyamatban…"));
                translator.translate(original.getText().toString()).addOnSuccessListener(this,result->{
                    if (operation!=generation || !foreground || translator==null) return;
                    if (result.trim().isEmpty()) { failed.run(); return; }
                    translator.close(); translator=null;
                    translated.setText(result); toggle.setEnabled(true);
                    showTranslation(toggle,original,translated);
                }).addOnFailureListener(this,e->failed.run());
            }).addOnFailureListener(this,e->failed.run());
        } catch (RuntimeException error) { failed.run(); }
    }

    private void openFile(Mailbox.Attachment file) {
        if (!foreground || page==null || page.mailbox==null || mailRequest==null || cookie==null
            || page.mailbox.message()==null || !page.mailbox.message().attachments().contains(file)) return;
        int operation=generation;
        String session=cookie;
        LinearLayout container=column();
        TextView state=text(t("打开中…","Megnyitás…"),15,MUTED,false);
        state.setGravity(Gravity.CENTER); container.addView(state);
        ScrollView vertical=new ScrollView(this);
        android.widget.HorizontalScrollView horizontal=new android.widget.HorizontalScrollView(this);
        // HorizontalScrollView measures its child with an unspecified width.
        // Set both dimensions explicitly, including for very small attachments.
        android.widget.FrameLayout canvas = new android.widget.FrameLayout(this);
        ImageView picture=new ImageView(this);
        picture.setContentDescription(file.title());
        canvas.addView(picture); horizontal.addView(canvas); vertical.addView(horizontal);
        container.addView(vertical,new LinearLayout.LayoutParams(-1,0,1));
        LinearLayout controls=row(); container.addView(controls);
        AlertDialog dialog = new AlertDialog.Builder(this).setTitle(file.title()).setView(container)
            .setPositiveButton(t("关闭","Bezárás"),null).create();
        dialogs.add(dialog); applyCapturePolicy();
        dialog.setOnDismissListener(ignored->{
            dialogs.remove(dialog);
            if (operation!=generation) return;
            if (preview!=null) { preview.close(); preview=null; }
            picture.setImageDrawable(null);
        });
        dialog.show();
        dialog.getWindow().setLayout(-1,-1);
        String error=t("暂时无法预览，请重新打开邮件。","Az előnézet nem érhető el. Nyissa meg újra a levelet.");
        pendingRead=executor.submit(()->{
            try {
                PreviewService.Input fileData=client.preview(file,session);
                runOnUiThread(()->{
                    if (operation!=generation || !dialog.isShowing() || !foreground) { fileData.close(); return; }
                    int[] index={0};
                    preview=new AttachmentPreview(this,fileData,(bitmap,count)->{
                        if (operation!=generation || !dialog.isShowing()) return;
                        controls.removeAllViews();
                        if (bitmap==null) { state.setText(error); picture.setImageDrawable(null); return; }
                        picture.setImageBitmap(bitmap);
                        java.util.function.IntConsumer resize = zoom -> {
                            int width=container.getWidth()*zoom;
                            int height=Math.round(width*((float)bitmap.getHeight()/bitmap.getWidth()));
                            picture.setLayoutParams(new android.widget.FrameLayout.LayoutParams(
                                Math.max(1,width),Math.max(1,Math.min(16384,height))));
                        };
                        resize.accept(1);
                        horizontal.scrollTo(0,0); vertical.scrollTo(0,0);
                        state.setText(String.format(java.util.Locale.ROOT,"%d / %d",index[0]+1,count));
                        if (index[0]>0) mailTab(controls,t("上一页","Előző"),false,()->{
                            controls.removeAllViews(); preview.page(--index[0]);
                        });
                        mailTab(controls,t("缩放","Nagyítás"),false,()->{
                            resize.accept(picture.getWidth()==container.getWidth()?2:1);
                        });
                        if (index[0]+1<count) mailTab(controls,t("下一页","Tovább"),false,()->{
                            controls.removeAllViews(); preview.page(++index[0]);
                        });
                    });
                    preview.open();
                });
            } catch (Exception e) {
                runOnUiThread(()->{ if (generation==operation && dialog.isShowing()) state.setText(error); });
            }
        });
    }

    private void mailTab(LinearLayout tabs, String label, boolean selected, Runnable action) {
        TextView tab = command(label, action, selected);
        tab.setSelected(selected);
        LinearLayout.LayoutParams slot = new LinearLayout.LayoutParams(0, -2, 1);
        slot.setMarginEnd(dp(6));
        tabs.addView(tab, slot);
    }

    private void showTrafficSources(TrafficSources report) {
        LinearLayout panel = column();
        panel.setPadding(dp(20), dp(12), dp(20), dp(12));
        ScrollView scroll = new ScrollView(this);
        scroll.addView(panel);
        if (report.periods.isEmpty()) {
            panel.addView(text(t("暂无当天更新的 GA4 数据。", "Nincs friss GA4-adat."), 15, MUTED, false));
        } else {
            panel.addView(text(report.date, 13, MUTED, false));
            Spinner ranges = new Spinner(this);
            ranges.setContentDescription(t("统计期间", "Időszak"));
            List<String> options = new ArrayList<>();
            for (TrafficSources.Period period : report.periods) options.add(period.label);
            ArrayAdapter<String> adapter = new ArrayAdapter<>(this, android.R.layout.simple_spinner_dropdown_item, options);
            ranges.setAdapter(adapter);
            panel.addView(ranges, new LinearLayout.LayoutParams(-1, dp(48)));
            LinearLayout rows = column(); panel.addView(rows);
            ranges.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
                public void onNothingSelected(android.widget.AdapterView<?> parent) {}
                public void onItemSelected(android.widget.AdapterView<?> parent, View child, int index, long id) {
                    TrafficSources.Period period = report.periods.get(index);
                    rows.removeAllViews();
                    rows.addView(text(period.summary.isEmpty() ? t("暂无可核实数据。", "Nincs ellenőrizhető adat.") : period.summary, 15, GREEN, true));
                    for (List<String> data : period.rows) {
                        line(rows);
                        LinearLayout entry = row(); entry.setPadding(0, dp(8), 0, dp(8));
                        entry.addView(text(data.get(0), 15, INK, false), new LinearLayout.LayoutParams(0, -2, 1));
                        TextView counts = text(data.get(1) + " · " + data.get(2), 14, INK, true);
                        counts.setGravity(Gravity.END); counts.setPadding(dp(8), 0, 0, 0);
                        entry.addView(counts, new LinearLayout.LayoutParams(dp(104), -2));
                        rows.addView(entry);
                    }
                }
            });
            ranges.setSelection(Math.min(1, options.size() - 1));
        }
        showDialog(new AlertDialog.Builder(this).setTitle(t("访客来源", "Forgalmi források"))
            .setView(scroll).setPositiveButton(t("关闭", "Bezárás"), null));
    }

    private SalesInsights.Offer offer(PortalPage.Record record) {
        if (page == null || page.snapshot == null || !page.snapshot.current()) return null;
        return page.snapshot.offers().get(record.title.toLowerCase(java.util.Locale.ROOT));
    }

    private long priceOrder(PortalPage.Record record) {
        SalesInsights.Offer promo = offer(record);
        long value = promo == null ? record.inventory.base() : promo.price();
        return value <= 0 ? Long.MAX_VALUE : priceSort == 1 ? value : -value;
    }

    private void priceBlock(LinearLayout parent, PortalPage.Record record) {
        SalesInsights.Offer promo = offer(record);
        space(parent,8);
        if (promo == null) {
            if (record.inventory.base()>0) parent.addView(text(t("库存价  ","Nyilvántartott ár: ")
                + SalesInsights.money(record.inventory.base()),16,INK,true));
            else parent.addView(text(t("价格待议","Ár egyeztetés alapján"),15,MUTED,false));
            return;
        }
        parent.addView(text(t("特惠价  ","Akciós ár: ")+SalesInsights.money(promo.price()),19,OFFER,true));
        parent.addView(text(SalesInsights.money(promo.perMeter())+"/m²",16,OFFER,false));
        space(parent,6);
        parent.addView(text(t("原价  ","Eredeti ár: ")+SalesInsights.money(promo.regular())
            +"  ·  "+SalesInsights.money(promo.regularPerMeter())+"/m²",15,MUTED,false));
    }

    private void offerControls() {
        SalesInsights.Snapshot snapshot = page.snapshot;
        if (snapshot==null || !snapshot.current()) {
            onlyOffers=false; priceSort=0;
            content.addView(text(t("官网特惠待核实，以下仅列库存价。","Az akció nem ellenőrizhető. Csak a nyilvántartott árak láthatók."),15,OFFER,true));
            space(content,12);
            return;
        }
        if (!snapshot.offers().isEmpty()) {
            String lastDay = java.time.Instant.ofEpochSecond(snapshot.until()-1).atZone(SalesInsights.BUDAPEST).toLocalDate().toString();
            android.widget.CheckBox sale = new android.widget.CheckBox(this);
            sale.setText(t("只看圣诞特惠","Csak karácsonyi ajánlatok")+" ("+snapshot.offers().size()+")");
            sale.setChecked(onlyOffers); sale.setTextColor(GREEN); sale.setTextSize(17); sale.setMinHeight(dp(48));
            sale.setOnCheckedChangeListener((v,checked)->{ onlyOffers=checked; visibleLimit=40; updateRecords(); });
            content.addView(sale);
            content.addView(text(t("认购截止：","Foglalási határidő: ")+lastDay,15,MUTED,false));
            int operation = generation;
            expiryTimer.postDelayed(()->{
                if (operation==generation && foreground && page!=null && !snapshot.current()) {
                    dismissDialogs(); onlyOffers=false; render();
                }
            },Math.max(1,snapshot.until()*1000L-System.currentTimeMillis()+100));
        } else onlyOffers=false;
        Spinner order = new Spinner(this);
        order.setContentDescription(t("总价排序","Rendezés ár szerint"));
        order.setAdapter(new ArrayAdapter<>(this,android.R.layout.simple_spinner_dropdown_item,
            new String[]{t("默认顺序","Alapértelmezett sorrend"),t("总价从低到高","Ár szerint növekvő"),t("总价从高到低","Ár szerint csökkenő")}));
        order.setSelection(priceSort);
        order.setOnItemSelectedListener(new android.widget.AdapterView.OnItemSelectedListener() {
            public void onNothingSelected(android.widget.AdapterView<?> a) {}
            public void onItemSelected(android.widget.AdapterView<?> a,View v,int pos,long id) {
                if (priceSort!=pos) { priceSort=pos; visibleLimit=40; updateRecords(); }
            }
        });
        order.setMinimumHeight(dp(48)); content.addView(order); space(content,6);
    }

    private void openReport() {
        if (!foreground || page==null || !page.canReport || cookie==null) return;
        int operation=generation;
        String session=cookie, lang=chinese?"zh":"hu";
        LinearLayout body=column(); body.setPadding(dp(20),dp(12),dp(20),dp(16));
        body.addView(new ProgressBar(this));
        ScrollView scroll=new ScrollView(this); scroll.addView(body);
        showDialog(new AlertDialog.Builder(this).setTitle(t("广告来源","Hirdetési források")).setView(scroll)
            .setPositiveButton(t("关闭","Bezárás"),null));
        pendingRead=executor.submit(()->{
            try {
                SalesInsights.Report report=client.report(lang,session);
                runOnUiThread(()->{
                    if (operation!=generation || !foreground || !body.isAttachedToWindow()) return;
                    body.removeAllViews();
                    body.addView(text(report.start()+"  /  "+report.end(),15,MUTED,false));
                    space(body,12);
                    body.addView(text(t("询价记录 ","Érdeklődések: ")+report.total()+t("   有效客户 ","   Minősített ügyfelek: ")+report.buyers(),18,GREEN,true));
                    space(body,6);
                    body.addView(text(t("其中来源待核实：","Azonosítatlan forrású rekordok: ")+report.unknown(),15,OFFER,false));
                    for (SalesInsights.Channel source:report.channels()) {
                        space(body,12); line(body); space(body,10);
                        body.addView(text(source.name(),17,INK,true));
                        body.addView(text(t("询价 ","Rekord: ")+source.records()+t("   ·   去重有效客户 ","   ·   Egyedi minősített ügyfél: ")+source.buyers(),15,GREEN,false));
                    }
                    space(body,12);
                    body.addView(text(t("按 CRM 已确认的购房意向去重。未确认的询价不计入有效客户。",
                        "A CRM szerint igazolt vételi szándékú ügyfelek, ismétlés nélkül."),14,MUTED,false));
                });
            } catch (PortalPage.AuthRequired expired) {
                runOnUiThread(()->{ if (generation==operation) lock(); });
            } catch (Exception error) {
                runOnUiThread(()->{
                    if (generation!=operation || !body.isAttachedToWindow()) return;
                    body.removeAllViews();
                    body.addView(text(t("无法核实来源统计，请稍后重试。","A kimutatás nem ellenőrizhető. Próbálja újra később."),16,OFFER,false));
                });
            }
        });
    }

    private void updateRecords() {
        if (results == null || page == null) return;
        results.removeAllViews(); int count = 0;
        List<PortalPage.Record> ordered = page.records;
        if (view.equals("properties") && priceSort!=0) {
            ordered = new ArrayList<>(page.records);
            ordered.sort(java.util.Comparator.comparingLong(this::priceOrder));
        }
        for (PortalPage.Record record : ordered) {
            if (onlyOffers && view.equals("properties") && offer(record)==null) continue;
            if (!record.matches(query) || (!status.isEmpty() && !status.equals(record.status))) continue;
            count++; if (count <= visibleLimit) addRecord(results, record);
        }
        if (count == 0) results.addView(text(t("没有匹配的记录", "Nincs találat"), 18, MUTED, true));
        else {
            TextView found = text(count + t(" 条记录", " rekord"),14,MUTED,false);
            found.setPadding(0,0,0,dp(9)); results.addView(found,0);
            if (count > visibleLimit) { space(results, 12); results.addView(command(t("加载更多", "Továbbiak"), () -> { visibleLimit += 40; updateRecords(); }, false)); }
        }
    }
    private void addRecord(LinearLayout parent, PortalPage.Record record) {
        LinearLayout item = column(); item.setPadding(dp(15), dp(16), dp(15), dp(16)); item.setBackground(shape(SURFACE, LINE));
        item.addView(text(record.title, 18, INK, true)); space(item, 8);
        if (!record.status.isEmpty()) { item.addView(text(record.status, 15, GREEN, true)); space(item, 7); }
        TextView subtitle = text(record.subtitle, 16, MUTED, false); subtitle.setMaxLines(3); item.addView(subtitle);
        if (!record.updated.isEmpty()) item.addView(text((view.equals("inquiries") ? t("登记于 ","Rögzítve: ")
            : t("更新于 ","Frissítve: "))+record.updated,14,MUTED,false));
        if (record.inventory!=null) priceBlock(item,record);
        item.setContentDescription(record.title + t(" 详情", " adatlap")); item.setFocusable(true);
        item.setOnClickListener(v -> details(record)); LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.bottomMargin = dp(12); parent.addView(item, lp);
    }
    private void details(PortalPage.Record record) {
        if (!foreground || cookie == null || page == null) return;
        LinearLayout body = column(); body.setPadding(dp(22), dp(14), dp(22), dp(22));
        if (record.inventory!=null) { priceBlock(body,record); space(body,14); }
        for (PortalPage.Field field : record.fields) {
            if (offer(record)!=null && field.label.matches("前端价格|Nyilvános ár|总价 HUF|Teljes ár HUF")) continue;
            body.addView(text(field.label, 13, MUTED, true)); space(body, 6);
            body.addView(text(field.value, 16, INK, false)); space(body, 20);
        }
        ScrollView scroll = new ScrollView(this); scroll.addView(body);
        showDialog(new AlertDialog.Builder(this).setTitle(record.title).setView(scroll)
            .setPositiveButton(t("关闭", "Bezárás"), null));
    }

    private void showDialog(AlertDialog.Builder builder) {
        if (!foreground || isFinishing()) return;
        AlertDialog dialog = builder.create();
        dialogs.add(dialog);
        applyCapturePolicy();
        dialog.setOnDismissListener(ignored -> dialogs.remove(dialog));
        dialog.show();
    }

    private DialogInterface.OnClickListener guarded(DialogInterface.OnClickListener action) {
        final int request = generation;
        return (dialog, which) -> { if (foreground && request == generation) action.onClick(dialog, which); };
    }

    private void dismissDialogs() {
        List<AlertDialog> previous = new ArrayList<>(dialogs); dialogs.clear();
        for (AlertDialog dialog : previous) { dialog.setOnDismissListener(null); dialog.dismiss(); }
    }

    private void settings() {
        String[] actions = cookie == null
            ? new String[]{"中文 / Magyar", t("手机指纹设置", "Ujjlenyomat beállítása"), t("清除此设备登录", "Belépés törlése erről az eszközről")}
            : new String[]{"中文 / Magyar", t("启用指纹解锁", "Ujjlenyomatos feloldás"), t("退出此设备", "Kilépés ezen az eszközön"),
                notices.enabled() ? t("关闭官网询价提醒", "Webes értesítések kikapcsolása")
                    : t("开启官网询价提醒", "Webes értesítések bekapcsolása"), t("截图设置", "Képernyőkép beállítása"),
                t("检查更新", "Frissítések keresése")};
        showDialog(new AlertDialog.Builder(this).setTitle(t("设置", "Beállítások")).setItems(actions, guarded((dialog, which) -> {
            if (which == 0) {
                chinese = !chinese; getPreferences(MODE_PRIVATE).edit().putBoolean("chinese", chinese).apply();
                if (cookie == null) { closeLogin(); gate(""); } else load();
            } else if (which == 1) {
                if (cookie == null) startActivity(new Intent(Settings.ACTION_SECURITY_SETTINGS)); else biometric(true);
            } else if (which == 3) toggleNotices();
            else if (which == 4) screenshotSettings();
            else if (which == 5) checkUpdate();
            else {
                showDialog(new AlertDialog.Builder(this).setTitle(t("清除此设备登录？", "Törli az eszköz belépését?"))
                    .setMessage(t("此设备保存的登录会话将被移除，其他设备不受影响。", "A helyi belépési adatok törlődnek. Más eszközök belépése változatlan."))
                    .setNegativeButton(t("取消", "Mégse"), null).setPositiveButton(t("清除", "Törlés"), guarded((d, w) -> { forget(); gate(""); })));
            }
        })));
    }

    private void checkUpdate() {
        if (!foreground || page == null || cookie == null || pendingUpdate != null) return;
        String session = cookie;
        int request = generation;
        int operation = ++updateOperation;
        showMessage(t("正在检查更新…", "Frissítések keresése…"));
        pendingUpdate = executor.submit(() -> {
            try {
                AppUpdate.Release release = updater.check(session);
                boolean newer = release.code() > updater.installedVersion();
                runOnUiThread(() -> {
                    if (!finishUpdate(operation, request)) return;
                    if (!newer) {
                        showDialog(new AlertDialog.Builder(this).setTitle(t("检查更新", "Frissítések keresése"))
                            .setMessage(t("当前已是最新版本。", "Ez a legújabb verzió."))
                            .setPositiveButton(t("关闭", "Bezárás"), null));
                    } else if (release.minSdk() > Build.VERSION.SDK_INT) {
                        showMessage(t("新版本暂不支持这台手机的 Android 版本。", "Az új verzió nem támogatja a telefon Android-verzióját."));
                    } else {
                        showDialog(new AlertDialog.Builder(this).setTitle(t("可更新到 ", "Új verzió: ") + release.name())
                            .setMessage(t(release.zh(), release.hu()) + "\n\n" +
                                t("校验通过后将覆盖安装，系统可能要求确认。更新时 App 会关闭。",
                                    "Ellenőrzés után a telepítés elindul. A rendszer jóváhagyást kérhet. Az app frissítéskor bezárul."))
                            .setNegativeButton(t("取消", "Mégse"), null)
                            .setPositiveButton(t("立即更新", "Frissítés"), guarded((d,w) -> downloadUpdate(release))));
                    }
                });
            } catch (Exception failed) { runOnUiThread(() -> updateError(operation, request, failed)); }
        });
    }

    private void downloadUpdate(AppUpdate.Release release) {
        if (!foreground || page == null || cookie == null || pendingUpdate != null) return;
        if (!updater.canInstall()) {
            showDialog(new AlertDialog.Builder(this).setTitle(t("需要系统安装许可", "Telepítési engedély szükséges"))
                .setMessage(t("首次更新，请在安卓设置里允许 Harmat CRM 发起安装。返回后重新检查更新，点「立即更新」。", "Az első frissítéshez engedélyezze a telepítést a Harmat CRM számára az Android beállításaiban. Ezután keressen újra frissítést, és válassza a Frissítés gombot."))
                .setNegativeButton(t("取消", "Mégse"), null)
                .setPositiveButton(t("打开系统设置", "Beállítások megnyitása"), guarded((d,w) -> {
                    try {
                        startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName())));
                    } catch (android.content.ActivityNotFoundException unavailable) {
                        showMessage(t("此设备无法打开安装设置。", "A telepítési beállítások nem nyithatók meg."));
                    }
                })));
            return;
        }
        final String session = cookie;
        final int request = generation;
        final int operation = ++updateOperation;
        LinearLayout panel = column();
        panel.setPadding(dp(24),dp(18),dp(24),dp(6));
        TextView phase = text(t("正在下载…","Letöltés…"),17,GREEN,true);
        ProgressBar bar = new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        bar.setMax(release.size());
        bar.setProgressTintList(android.content.res.ColorStateList.valueOf(GREEN));
        TextView amount = text("",15,MUTED,false);
        panel.addView(phase); space(panel,10);
        panel.addView(bar,new LinearLayout.LayoutParams(-1,dp(14)));
        space(panel,6); panel.addView(amount);
        AlertDialog progress = new AlertDialog.Builder(this)
            .setTitle(t("更新至 ","Frissítés: ")+release.name()).setView(panel)
            .setNegativeButton(t("取消","Mégse"),(d,w)->cancelUpdate()).create();
        updateProgress = progress;
        dialogs.add(progress);
        progress.setOnDismissListener(d->dialogs.remove(progress));
        progress.setCanceledOnTouchOutside(false);
        progress.setOnCancelListener(d->cancelUpdate());
        applyCapturePolicy();
        progress.show();
        boolean forcePrompt = fixture && getIntent().getBooleanExtra("qaConfirmUpdate",false);
        AppUpdate.Progress display = new AppUpdate.Progress() {
            private void ui(Runnable change) {
                runOnUiThread(()->{
                    if (operation==updateOperation && request==generation && foreground && progress.isShowing()) change.run();
                });
            }
            public void download(int bytes) {
                ui(()->{
                    bar.setProgress(bytes);
                    amount.setText(String.format(chinese ? java.util.Locale.CHINA : java.util.Locale.forLanguageTag("hu-HU"),
                        "%d%%    %.1f / %.1f MB",100L*bytes/release.size(),bytes/1000000.0,release.size()/1000000.0));
                });
            }
            public void verifying() { ui(()->phase.setText(t("正在校验签名和文件…","Aláírás és fájl ellenőrzése…"))); }
            public void preparing() { ui(()->phase.setText(t("准备覆盖安装…","Telepítés előkészítése…"))); }
        };
        pendingUpdate = executor.submit(() -> {
            try {
                int id = updater.prepare(release, session, display, forcePrompt);
                runOnUiThread(() -> {
                    if (operation!=updateOperation || request!=generation || !foreground || cookie==null
                        || page==null || !progress.isShowing()) {
                        UpdateResult.abandon(this,id);
                        if (operation==updateOperation) cancelUpdate();
                        return;
                    }
                    try {
                        if (!updater.canInstall()) throw new SecurityException();
                        progress.setCancelable(false);
                        progress.getButton(AlertDialog.BUTTON_NEGATIVE).setVisibility(View.GONE);
                        phase.setText(t("正在覆盖安装…","Frissítés telepítése…"));
                        amount.setText(t("安装后请重新打开 App。","Telepítés után nyissa meg újra az appot."));
                        installing = id;
                        UpdateResult.commit(this,id);
                    } catch (Exception failed) {
                        UpdateResult.abandon(this,id);
                        updateError(operation,request,failed);
                    }
                });
            } catch (Exception failed) { runOnUiThread(() -> updateError(operation, request, failed)); }
        });
    }

    boolean installResult(int id, int status, Intent confirm) {
        if (id!=installing || !foreground || isFinishing() || cookie==null || page==null) return false;
        finishUpdate(updateOperation,generation);
        if (status==PackageInstaller.STATUS_PENDING_USER_ACTION) {
            try {
                if (confirm==null) throw new IllegalStateException();
                startActivity(confirm);
            } catch (RuntimeException failed) {
                UpdateResult.abandon(this,id);
                showMessage(t("无法打开系统确认，更新已取消。","A rendszer jóváhagyása nem indítható. A frissítés megszakadt."));
            }
        } else if (status!=PackageInstaller.STATUS_SUCCESS) {
            showMessage(t("未完成安装，原版本仍可用。请检查安装权限和存储空间。",
                "A telepítés sikertelen, az előző verzió használható. Ellenőrizze az engedélyt és a tárhelyet."));
        }
        return true;
    }

    private void closeProgress() {
        installing = -1;
        if (updateProgress!=null) { updateProgress.dismiss(); updateProgress=null; }
    }

    private boolean finishUpdate(int operation, int request) {
        if (operation != updateOperation) return false;
        pendingUpdate = null;
        closeProgress();
        return foreground && request == generation && cookie != null && page != null;
    }

    private void updateError(int operation, int request, Exception error) {
        if (!finishUpdate(operation, request)) return;
        showMessage(error instanceof AppUpdate.LoginNeeded
            ? t("公司更新入口需要有效的 CRM 登录，请重新登录后检查。", "A frissítéshez érvényes CRM-belépés szükséges. Jelentkezzen be újra.")
            : t("更新下载或校验未完成，现有版本未改动。", "A frissítés letöltése vagy ellenőrzése nem sikerült. A jelenlegi verzió nem változott."));
    }

    private void cancelUpdate() {
        updateOperation++;
        if (pendingUpdate != null) pendingUpdate.cancel(true);
        pendingUpdate = null;
        updater.cancel();
        closeProgress();
    }

    private void screenshotSettings() {
        if (cookie == null || page == null) return;
        LinearLayout panel = column();
        panel.setPadding(dp(22), dp(8), dp(22), 0);
        android.widget.Switch toggle = new android.widget.Switch(this);
        toggle.setText(t("允许截图", "Képernyőkép engedélyezése"));
        toggle.setChecked(allowScreenshots);
        toggle.setMinimumHeight(dp(48));
        panel.addView(toggle);
        showDialog(new AlertDialog.Builder(this).setTitle(t("截图设置", "Képernyőkép beállítása"))
            .setMessage(t("开启后，截图或录屏可能包含客户资料。请在需要时开启。", "Bekapcsolva a képernyőkép vagy a felvétel ügyféladatokat tartalmazhat. Csak szükség esetén engedélyezze."))
            .setView(panel).setNegativeButton(t("取消", "Mégse"), null)
            .setPositiveButton(t("保存", "Mentés"), guarded((d,w) -> {
                allowScreenshots = toggle.isChecked();
                getPreferences(MODE_PRIVATE).edit().putBoolean("allowScreenshots", allowScreenshots).apply();
                applyCapturePolicy();
            })));
    }

    private void toggleNotices() {
        if (notices.enabled()) { notices.disable(); return; }
        if (pairingNotice || cookie == null) return;
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
            != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, NOTICE_PERMISSION);
            return;
        }
        pairNotice();
    }

    @Override public void onRequestPermissionsResult(int code, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(code, permissions, results);
        if (code != NOTICE_PERMISSION || results.length != 1 || results[0] != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
        if (foreground && cookie != null && page != null) pairNotice();
        else {
            pairAfterUnlock = true;
            showMessage(t("登录后启用询价提醒。", "Belépés után bekapcsoljuk az értesítéseket."));
        }
    }

    private void pairNotice() {
        if (pairingNotice || cookie == null || page == null || !foreground) return;
        if (!notices.permitted()) {
            showMessage(t("手机未允许 Harmat CRM 通知。", "A Harmat CRM értesítései nincsenek engedélyezve.")); return;
        }
        pairingNotice = true;
        final String session = cookie;
        executor.submit(() -> {
            InquiryNotices.Pairing pairing;
            try { pairing = notices.pair(session, fixture); }
            catch (Exception unavailable) { pairing = null; }
            final InquiryNotices.Pairing result = pairing;
            runOnUiThread(() -> {
                pairingNotice = false;
                if (!foreground || isFinishing() || cookie != session) return;
                if (result != null) {
                    try {
                        notices.enable(result, chinese, fixture);
                        showMessage(t("官网询价提醒已开启。", "A webes értesítések be vannak kapcsolva.")); return;
                    } catch (Exception unavailable) { notices.disable(); }
                }
                showMessage(t("询价提醒暂不可用。需要销售管理员账号和已启用的后台提醒服务。",
                    "Az értesítés nem elérhető. Értékesítési adminisztrátori fiók és aktív értesítési szolgáltatás szükséges."));
            });
        });
    }

    private void showMessage(String value) {
        android.widget.Toast.makeText(this, value, android.widget.Toast.LENGTH_LONG).show();
    }
    private boolean fingerprintAvailable() {
        if (Build.VERSION.SDK_INT >= 30) {
            android.hardware.biometrics.BiometricManager manager = getSystemService(android.hardware.biometrics.BiometricManager.class);
            return manager != null && manager.canAuthenticate(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG)
                == android.hardware.biometrics.BiometricManager.BIOMETRIC_SUCCESS;
        }
        FingerprintManager manager = getSystemService(FingerprintManager.class);
        return manager != null && manager.isHardwareDetected() && manager.hasEnrolledFingerprints();
    }
    private boolean resumeTrusted() {
        long testIdle = fixture ? getIntent().getLongExtra("qaIdleElapsedMs", 0) : 0;
        String restored = quickSession.restore(vault.binding(), testIdle);
        if (restored == null) return false;
        try {
            // Initializing the existing biometric key detects enrollment invalidation without a prompt.
            vault.decryptionCipher();
        } catch (Exception invalidBiometric) {
            quickSession.clear();
            return false;
        }
        cookie = restored;
        load(); // The server still checks the account and permissions on every return.
        return true;
    }

    private void renewTrustedSession(String session) {
        if (!vault.exists()) return;
        long time = SystemClock.elapsedRealtime();
        if (quickRenewed < 0 || time - quickRenewed >= 60000) {
            quickSession.remember(session, vault.binding());
            quickRenewed = time;
        }
    }

    private void offerBiometric() {
        if (!fingerprintAvailable()) return;
        showDialog(new AlertDialog.Builder(this).setTitle(t("启用指纹解锁？", "Bekapcsolja az ujjlenyomatos feloldást?"))
            .setMessage(t("已解锁的手机上，7天内使用无需重复按指纹。登录会话仅加密保存在这台手机。", "A feloldott telefonon 7 napon belül nem kell ismét ujjlenyomat. A belépés titkosítva, csak ezen a telefonon marad."))
            .setNegativeButton(t("暂不", "Most nem"), null).setPositiveButton(t("启用", "Bekapcsolás"), guarded((d, w) -> biometric(true))));
    }
    private void biometric(boolean save) {
        if (!foreground || biometricPending || (save && (cookie == null || page == null))) return;
        if (save && vault.exists()) {
            showDialog(new AlertDialog.Builder(this).setMessage(t("此设备已启用指纹解锁。", "Az ujjlenyomatos feloldás már be van kapcsolva."))
                .setPositiveButton(t("知道了", "Rendben"), null)); return;
        }
        if (!fingerprintAvailable()) {
            showDialog(new AlertDialog.Builder(this).setMessage(t("请先在手机安全设置中录入指纹，也可以使用CRM账号登录。", "Előbb állítson be ujjlenyomatot a telefonon, vagy lépjen be CRM-fiókjával."))
                .setPositiveButton(t("知道了", "Rendben"), null)); return;
        }
        final int request = generation;
        final String sessionToSave = cookie;
        final CancellationSignal signal = new CancellationSignal();
        final long operation = biometricOwner.begin(signal);
        cancellation = signal; biometricPending = true;
        try {
            Cipher cipher = save ? vault.encryptionCipher() : vault.decryptionCipher();
            BiometricPrompt.Builder builder = new BiometricPrompt.Builder(this)
                .setTitle(t("Harmat CRM 指纹验证", "Harmat CRM ujjlenyomat"))
                .setSubtitle(save ? t("加密保存此设备登录", "Belépés titkosított mentése") : t("解锁销售后台", "Értékesítési központ feloldása"))
                .setNegativeButton(t("取消", "Mégse"), getMainExecutor(), (d, w) -> finishBiometric(operation, signal, request));
            if (Build.VERSION.SDK_INT >= 30) builder.setAllowedAuthenticators(android.hardware.biometrics.BiometricManager.Authenticators.BIOMETRIC_STRONG);
            builder.build().authenticate(new BiometricPrompt.CryptoObject(cipher), signal, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                @Override public void onAuthenticationError(int error, CharSequence description) { finishBiometric(operation, signal, request); }
                @Override public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                    if (!finishBiometric(operation, signal, request)) return;
                    try {
                        Cipher authenticated = result.getCryptoObject().getCipher();
                        if (save) {
                            vault.save(authenticated, sessionToSave);
                            quickRenewed = -1;
                            renewTrustedSession(sessionToSave);
                            android.widget.Toast.makeText(MainActivity.this, t("指纹解锁已启用", "Ujjlenyomatos feloldás bekapcsolva"), android.widget.Toast.LENGTH_SHORT).show();
                        }
                        else { cookie = vault.unlock(authenticated); load(); }
                    } catch (Exception invalidKey) { forget(); gate(t("安全验证已变化，请重新登录。", "A biztonsági adatok megváltoztak. Lépjen be újra.")); }
                }
            });
        } catch (Exception invalidKey) {
            if (finishBiometric(operation, signal, request)) {
                forget(); gate(t("指纹登录不可用，请用账号重新登录。", "Az ujjlenyomatos belépés nem használható. Lépjen be fiókjával."));
            }
        }
    }

    private boolean finishBiometric(long operation, CancellationSignal signal, int request) {
        if (!foreground || request != generation || !biometricOwner.finish(operation, signal)) return false;
        biometricPending = false; cancellation = null;
        return true;
    }

    private void login() {
        if (vault.exists()) {
            showDialog(new AlertDialog.Builder(this).setTitle(t("使用账号重新登录？", "Új belépés fiókkal?"))
                .setMessage(t("将清除此设备的旧指纹会话，登录后可重新启用。", "A korábbi helyi ujjlenyomatos belépés törlődik. Belépés után újra bekapcsolható."))
                .setNegativeButton(t("取消", "Mégse"), null)
                .setPositiveButton(t("继续", "Folytatás"), guarded((d, w) -> { forget(); startLogin(); })));
        } else startLogin();
    }
    private static final class LoginEntry {
        PortalLoginForm form;
        boolean ready, submitted;
        String message = "";
        final java.util.concurrent.atomic.AtomicReference<PortalLoginForm> entryDocument = new java.util.concurrent.atomic.AtomicReference<>();
        final java.util.concurrent.atomic.AtomicBoolean authorizedPost = new java.util.concurrent.atomic.AtomicBoolean();
    }

    private void startLogin() {
        if (fixture) { cookie = "wordpress_logged_in_demo=synthetic-session"; fetch(true); return; }
        lock(); shell(false, false); loginPending = false;
        content.addView(text(t("登录Harmat销售后台", "Belépés a Harmat értékesítésbe"), 20, INK, true)); space(content, 5);
        content.addView(text("https://harmat22.hu/sales/", 12, MUTED, false)); space(content, 7);
        TextView loginStatus = text(t("正在打开登录页…", "A belépési oldal betöltése…"), 13, INK, false);
        content.addView(loginStatus);
        loginView = new WebView(this);
        loginView.setImportantForAutofill(View.IMPORTANT_FOR_AUTOFILL_YES);
        WebView.setWebContentsDebuggingEnabled(false);
        final WebView target = loginView;
        final long operation = loginOwner.begin(target);
        final LoginEntry entry = new LoginEntry();
        WebSettings settings = loginView.getSettings(); settings.setJavaScriptEnabled(false);
        settings.setDomStorageEnabled(false); settings.setAllowFileAccess(false); settings.setAllowContentAccess(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW); settings.setSafeBrowsingEnabled(true);
        settings.setSaveFormData(false); settings.setCacheMode(WebSettings.LOAD_NO_CACHE);
        CookieManager cookies = CookieManager.getInstance(); cookies.setAcceptCookie(true); cookies.setAcceptThirdPartyCookies(loginView, false);
        loginView.setWebViewClient(new WebViewClient() {
            private long navigation;
            private boolean finished, failed;

            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest request) {
                if (!ownsLogin(v, operation)) return true;
                if (!entry.submitted) return true;
                PortalPolicy.LoginStep step = PortalPolicy.loginStep(request.getUrl().toString());
                if (step == PortalPolicy.LoginStep.SALES || step == PortalPolicy.LoginStep.NOTICE) return false;
                if (request.isForMainFrame()) {
                    if (request.isRedirect() || step != PortalPolicy.LoginStep.BLOCKED) {
                        failed = true; finished = true; navigation++;
                    }
                    loginStatus.setText(loginStepMessage(step));
                }
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest request) {
                String url = request.getUrl().toString();
                PortalLoginForm fieldPage = entry.entryDocument.get();
                if (request.isForMainFrame() && "GET".equals(request.getMethod()) && fieldPage != null
                    && url.equals(fieldPage.url) && entry.entryDocument.compareAndSet(fieldPage, null)) {
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK",
                        java.util.Collections.singletonMap("Cache-Control", "no-store"),
                        new ByteArrayInputStream(fieldPage.entryHtml().getBytes(java.nio.charset.StandardCharsets.UTF_8)));
                }
                if (!PortalPolicy.sameOrigin(url) || ("POST".equals(request.getMethod())
                    && !(request.isForMainFrame() && PortalPolicy.loginStep(url) == PortalPolicy.LoginStep.SALES
                        && entry.authorizedPost.compareAndSet(true, false)))) {
                    return new WebResourceResponse("text/plain", "UTF-8", 403, "Blocked",
                        java.util.Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
                }
                return null;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap favicon) {
                if (!ownsLogin(v, operation)) return;
                long page = ++navigation;
                finished = false; failed = false;
                loginStatus.setText(t("正在连接销售后台…", "Kapcsolódás az értékesítési felülethez…"));
                v.postDelayed(() -> {
                    if (!ownsLogin(v, operation) || page != navigation || finished) return;
                    failed = true; finished = true;
                    v.stopLoading();
                    loginStatus.setText(t("页面响应超时。可在浏览器打开官网登录页。",
                        "A betöltés túllépte az időkorlátot. Nyissa meg a hivatalos oldalt böngészőben."));
                }, 18000);
            }
            @Override public void onPageFinished(WebView v, String url) {
                if (!ownsLogin(v, operation) || failed || finished) return;
                long page = navigation;
                v.post(() -> {
                    if (!ownsLogin(v, operation) || page != navigation || failed || finished || !url.equals(v.getUrl())) return;
                    finished = true;
                    if (!entry.submitted) {
                        if (entry.form != null && url.equals(entry.form.url)) {
                            entry.ready = true;
                            loginStatus.setText(entry.message.isEmpty()
                                ? t("填写后请点「登录」。", "Kitöltés után koppintson a „Belépés” gombra.") : entry.message);
                        }
                        return;
                    }
                    PortalPolicy.LoginStep step = PortalPolicy.loginStep(url);
                    if (step == PortalPolicy.LoginStep.NOTICE) {
                        showLoginEntry(v, entry, t("登录未通过，请核对账号和密码。", "Sikertelen belépés. Ellenőrizze a fióknevét és jelszavát."));
                        return;
                    }
                    if (step != PortalPolicy.LoginStep.SALES) { loginStatus.setText(loginStepMessage(step)); return; }
                    readSettledLogin(v, page, url, 0);
                });
            }
            private void readSettledLogin(WebView v, long page, String url, int attempt) {
                if (!ownsLogin(v, operation) || page != navigation || failed || !url.equals(v.getUrl())) return;
                if (captureLogin(v, operation)) return;
                if (attempt < 2) {
                    v.postDelayed(() -> readSettledLogin(v, page, url, attempt + 1), attempt == 0 ? 240 : 560);
                } else {
                    showLoginEntry(v, entry, t("没有收到登录会话。可重试或用浏览器登录。",
                        "A belépési munkamenet nem érkezett meg. Próbálja újra, vagy használjon böngészőt."));
                }
            }
            @Override public void onReceivedHttpError(WebView v, WebResourceRequest r, WebResourceResponse response) {
                if (!r.isForMainFrame() || !ownsLogin(v, operation)) return;
                failed = true; finished = true; navigation++;
                loginStatus.setText(t("登录页返回错误（", "A belépési oldal hibát jelzett (") + response.getStatusCode()
                    + t("）。可在浏览器打开官网登录页。", "). Nyissa meg a hivatalos oldalt böngészőben."));
            }
            @Override public void onReceivedSslError(WebView v, SslErrorHandler handler, SslError error) {
                handler.cancel();
                if (ownsLogin(v, operation)) { closeLogin(); gate(t("安全连接失败，已停止连接。", "A biztonságos kapcsolat sikertelen. A kapcsolat leállt.")); }
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, android.webkit.WebResourceError e) {
                if (r.isForMainFrame() && ownsLogin(v, operation)) { closeLogin(); gate(t("登录页暂时无法打开，请稍后重试。", "A belépési oldal nem érhető el. Próbálja újra később.")); }
            }
        });
        // The WebView owns scrolling; a parent ScrollView steals its login-form gestures.
        content.addView(loginView, new LinearLayout.LayoutParams(-1, 0, 1));
        content.addView(command(t("登录", "Belépés"), () -> submitLogin(target, operation, entry, loginStatus), true));
        LinearLayout loginActions = row();
        loginActions.addView(command(t("浏览器打开", "Megnyitás böngészőben"), this::openOfficialLogin, false),
            new LinearLayout.LayoutParams(0, -2, 1));
        loginActions.addView(command(t("取消登录", "Belépés megszakítása"), () -> { closeLogin(); gate(""); }, false),
            new LinearLayout.LayoutParams(0, -2, 1));
        content.addView(loginActions);
        final boolean zh = chinese;
        cookies.removeAllCookies(ignored -> {
            if (!ownsLogin(target, operation)) return;
            executor.submit(() -> {
                PortalLoginForm loaded;
                try { loaded = PortalLoginForm.load(zh); } catch (Exception unavailable) { loaded = null; }
                final PortalLoginForm form = loaded;
                runOnUiThread(() -> {
                    if (!ownsLogin(target, operation)) return;
                    if (form == null) {
                        loginStatus.setText(t("无法读取官网登录表单。请使用浏览器打开。", "A hivatalos belépési űrlap nem érhető el. Nyissa meg böngészőben."));
                        return;
                    }
                    for (String cookie : form.cookies) cookies.setCookie(form.url, cookie);
                    entry.form = form;
                    showLoginEntry(target, entry, "");
                });
            });
        });
    }

    private void showLoginEntry(WebView target, LoginEntry entry, String message) {
        entry.ready = false; entry.submitted = false; entry.message = message;
        entry.authorizedPost.set(false);
        target.setVisibility(View.VISIBLE);
        entry.entryDocument.set(entry.form);
        target.loadUrl(entry.form.url);
    }

    private void submitLogin(WebView target, long operation, LoginEntry entry, TextView loginStatus) {
        if (!ownsLogin(target, operation) || !entry.ready || !entry.form.url.equals(target.getUrl())) return;
        entry.ready = false; // Reject repeated taps before the form is serialized.
        // Only the app-created entry document gets script access, and only for this read.
        target.getSettings().setJavaScriptEnabled(true);
        target.evaluateJavascript("[document.getElementById('log').value,document.getElementById('pwd').value,document.getElementById('remember').checked]", result -> {
            if (!ownsLogin(target, operation)) return;
            target.getSettings().setJavaScriptEnabled(false);
            byte[] body = null;
            try {
                if (result != null && result.length() <= 30000) {
                    org.json.JSONArray fields = new org.json.JSONArray(result);
                    if (fields.length() == 3) body = entry.form.encode(fields.getString(0), fields.getString(1), fields.getBoolean(2));
                }
            } catch (org.json.JSONException invalid) { /* Treat an unreadable form as empty. */ }
            if (body == null) {
                entry.ready = true;
                loginStatus.setText(t("请确认账号和密码都已填写。", "Adja meg a fióknevet és a jelszót."));
                return;
            }
            InputMethodManager keyboard = getSystemService(InputMethodManager.class);
            if (keyboard != null) keyboard.hideSoftInputFromWindow(target.getWindowToken(), 0);
            target.setVisibility(View.INVISIBLE);
            entry.submitted = true;
            entry.entryDocument.set(null);
            entry.authorizedPost.set(true);
            target.postUrl(entry.form.url, body);
        });
    }
    private boolean ownsLogin(WebView target, long operation) {
        return foreground && loginView == target && loginOwner.matches(operation, target);
    }
    private String loginStepMessage(PortalPolicy.LoginStep step) {
        return switch (step) {
            case PASSWORD_CHANGE -> t("需先在官网浏览器完成首次密码更改，再回 App 登录。",
                "Az első jelszócserét a böngészőben végezze el, majd jelentkezzen be újra.");
            case AGENT -> t("官网把此账号转到代理入口。App 需要销售后台账号。",
                "Ez a fiók a közvetítői felületre került. Az apphoz értékesítési fiók kell.");
            case WEB_ONLY -> t("官网要求在浏览器继续验证。完成后再回 App 登录。",
                "A webhely böngészős ellenőrzést kér. Utána próbálja újra az appban.");
            case NOTICE -> t("请查看下方官网提示，再继续登录。", "A folytatáshoz olvassa el az oldal alábbi üzenetét.");
            default -> t("App 只打开官方销售登录页。其他页面请在浏览器查看。",
                "Az app csak a hivatalos értékesítési belépést nyitja meg.");
        };
    }
    private void openOfficialLogin() {
        Intent browser = new Intent(Intent.ACTION_VIEW, android.net.Uri.parse(
            PortalPolicy.ORIGIN + "/sales/?wp_lang=" + (chinese ? "zh_CN" : "hu_HU")));
        try { startActivity(browser); }
        catch (android.content.ActivityNotFoundException missing) {
            showMessage(t("找不到可打开官网的浏览器。", "Nincs böngésző a hivatalos oldal megnyitásához."));
        }
    }
    private boolean captureLogin(WebView target, long operation) {
        if (!ownsLogin(target, operation) || loginPending) return false;
        String captured = PortalPolicy.authCookies(CookieManager.getInstance().getCookie(PortalPolicy.ORIGIN + "/sales/"));
        if (captured.isEmpty()) return false;
        loginPending = true; closeLogin(); cookie = captured; view = "dashboard"; fetch(true);
        return true;
    }
    private void closeLogin() {
        loginOwner.invalidate();
        WebView previous = loginView; loginView = null; loginPending = false;
        if (previous != null) {
            previous.stopLoading(); previous.clearHistory(); previous.clearCache(true);
            if (previous.getParent() instanceof android.view.ViewGroup) ((android.view.ViewGroup) previous.getParent()).removeView(previous);
            previous.destroy();
        }
        CookieManager.getInstance().removeAllCookies(null); WebStorage.getInstance().deleteAllData();
    }
    private void lock() {
        releaseReader(); onlyOffers=false; priceSort=0;
        generation++; if (pendingRead != null) pendingRead.cancel(true); client.cancel();
        cancelUpdate();
        biometricOwner.invalidate();
        CancellationSignal previous = cancellation; cancellation = null;
        if (previous != null) previous.cancel();
        biometricPending = false; cookie = null; page = null; results = null;
        quickRenewed = -1;
        applyCapturePolicy();
        if (mailRequest != null) { mailRequest = null; view = "dashboard"; }
        query = ""; status = ""; closeLogin();
        dismissDialogs();
        gate("");
    }
    private void lockManually() { quickSession.clear(); lock(); }
    private void forget() {
        pairAfterUnlock = false;
        notices.disable();
        allowScreenshots = false;
        getPreferences(MODE_PRIVATE).edit().remove("allowScreenshots").apply();
        quickSession.clear();
        vault.clear();
        lock();
    }
    @Override public void onBackPressed() {
        if (loginView != null) { closeLogin(); gate(""); }
        else if (cookie != null && page != null && mailRequest != null && !mailRequest.id().isEmpty()) {
            openMailbox(mailRequest.list(mailRequest.page()));
        } else if (cookie != null && !view.equals("dashboard")) navigate("dashboard");
        else { lock(); super.onBackPressed(); }
    }
}
