{
    const root = document.currentScript.previousElementSibling;
    const list = root?.querySelector(".hmb-list");
    if (list) {
        const area = root.querySelector(".hmb-search-area");
        const quick = area.querySelector(".hmb-search");
        const form = area.querySelector(".hmb-filters");
        const open = area.querySelector("[data-hmb-open]");
        const result = area.querySelector(".hmb-filter-result");
        const resultText = area.querySelector("[data-hmb-filter-text]");
        const clearButton = area.querySelector("[data-hmb-clear]");
        const dateError = form.querySelector("[data-hmb-date-error]");
        const original = [...list.childNodes];
        const endpoint = new URL(root.dataset.index, location.href);
        const token = endpoint.searchParams.get("mail_index_token");
        const storageKey = "harmat-mail-search:" + (token || "session");
        const names = ["query", "sender", "subject", "start", "end"];
        const empty = () => Object.fromEntries(names.map(name => [name, ""]));
        const normalized = value => value.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
        let snapshot = null;
        let loading = null;
        let serial = 0;
        area.hidden = false;

        function putFields(input) {
            for (const name of names) {
                (name === "query" ? quick : form).elements[name].value = input[name];
            }
        }

        function save(input) {
            // Same-tab, manager-session-keyed filter preferences only; never store mail or results.
            try {
                if (Object.values(input).some(Boolean)) {
                    sessionStorage.setItem(storageKey, JSON.stringify({until: Date.now() + 15 * 60 * 1000, input}));
                } else sessionStorage.removeItem(storageKey);
            } catch (_) { /* Navigation still works with storage disabled. */ }
        }

        function read() {
            try {
                const record = JSON.parse(sessionStorage.getItem(storageKey) || "null");
                if (record && record.until > Date.now()) {
                    return Object.fromEntries(names.map(name =>
                        [name, typeof record.input[name] === "string" ? record.input[name].slice(0,160) : ""]));
                }
                sessionStorage.removeItem(storageKey);
            } catch (_) { /* Ignore missing or malformed preferences. */ }
            return empty();
        }

        function toggle(visible, restoreFocus = false) {
            form.hidden = !visible;
            open.setAttribute("aria-expanded", String(visible));
            dateError.hidden = true;
            form.elements.end.removeAttribute("aria-invalid");
            if (visible) form.elements.sender.focus();
            else if (restoreFocus) open.focus();
        }

        function status(message, canClear = true) {
            resultText.textContent = message;
            resultText.setAttribute("role", "status");
            clearButton.hidden = !canClear;
            result.hidden = !message;
        }

        async function index() {
            if (snapshot) return snapshot;
            if (!loading) {
                loading = (async () => {
                    if (endpoint.origin !== location.origin) throw new Error("origin");
                    const response = await fetch(endpoint.href, {credentials:"same-origin", cache:"no-store",
                        redirect:"error", headers:{"Accept":"application/json"}});
                    if (!response.ok || !(response.headers.get("content-type") || "").includes("application/json")) {
                        throw new Error("response");
                    }
                    const data = await response.json();
                    if (!Array.isArray(data?.rows) || data.rows.length > 300) throw new Error("rows");
                    return data;
                })();
            }
            try { snapshot = await loading; return snapshot; }
            finally { loading = null; }
        }

        function makeRow(item) {
            const href = new URL(item.link, location.href);
            const scope = path => ["view","account","folder"].every(key =>
                (path.searchParams.get(key) || "") === (endpoint.searchParams.get(key) || ""));
            if (href.origin !== location.origin || href.pathname !== endpoint.pathname || !scope(href)) return null;
            const row = document.createElement("p");
            row.className = "hmb-row";
            const badge = document.createElement("span");
            badge.className = "hmb-avatar";
            badge.setAttribute("aria-hidden", "true");
            badge.textContent = (item.actor.match(/[\p{L}\p{N}]/u)?.[0] || "?").toUpperCase();
            const link = document.createElement("a");
            link.href = href.href;
            link.textContent = item.subject || root.dataset.subjectEmpty;
            const selected = root.querySelector(".hmb-reader article") && ["mail_uid","mail_ref"].some(key =>
                href.searchParams.get(key) && href.searchParams.get(key) === new URL(location.href).searchParams.get(key));
            if (selected) {
                row.setAttribute("data-hmb-current", "");
                link.setAttribute("aria-current", "page");
            }
            const meta = document.createElement("small");
            meta.textContent = [item.actor, item.date].filter(Boolean).join(" · ");
            row.append(badge, link, meta);
            return row;
        }

        async function search(input) {
            const run = ++serial;
            putFields(input);
            save(input);
            if (!Object.values(input).some(Boolean)) {
                list.replaceChildren(...original);
                status("");
                return;
            }
            status(root.dataset.loading);
            try {
                const data = await index();
                if (run !== serial) return;
                const [query, sender, subject] = [input.query, input.sender, input.subject].map(normalized);
                const rows = [];
                for (const item of data.rows) {
                    if (!["link","from","subject","actor","date"].every(key => typeof item[key] === "string")) continue;
                    const from = normalized(item.from);
                    const title = normalized(item.subject);
                    const day = item.date.slice(0,10);
                    if (query && !from.includes(query) && !title.includes(query)) continue;
                    if (sender && !from.includes(sender) || subject && !title.includes(subject)) continue;
                    if (input.start && (!day || day < input.start) || input.end && (!day || day > input.end)) continue;
                    const row = makeRow(item);
                    if (row) rows.push(row);
                }
                if (rows.length === 0) {
                    const message = document.createElement("p");
                    message.textContent = root.dataset.empty;
                    list.replaceChildren(message);
                } else list.replaceChildren(...rows);
                list.scrollTop = 0;
                status(root.dataset.results.replace("%s", String(rows.length)) + (data.limited ? " · " + root.dataset.limited : ""));
            } catch (_) {
                if (run !== serial) return;
                list.replaceChildren(...original);
                status(root.dataset.error);
            }
        }

        open.addEventListener("click", () => toggle(form.hidden));
        area.querySelector("[data-hmb-close]").addEventListener("click", () => toggle(false, true));
        document.addEventListener("keydown", event => {
            if (!form.hidden && event.key === "Escape") { event.preventDefault(); toggle(false, true); }
        });
        document.addEventListener("click", event => {
            if (!form.hidden && !area.contains(event.target)) toggle(false);
        });
        quick.addEventListener("submit", event => {
            event.preventDefault();
            const input = {...empty(), query:quick.elements.query.value.trim()};
            toggle(false);
            search(input);
        });
        form.addEventListener("input", () => {
            dateError.hidden = true;
            form.elements.end.removeAttribute("aria-invalid");
        });
        form.addEventListener("submit", event => {
            event.preventDefault();
            const input = {...empty(), ...Object.fromEntries(new FormData(form))};
            for (const name of names) input[name] = input[name].trim();
            if (input.start && input.end && input.end < input.start) {
                dateError.textContent = root.dataset.dateError;
                dateError.hidden = false;
                form.elements.end.setAttribute("aria-invalid","true");
                form.elements.end.focus();
                return;
            }
            toggle(false, true);
            search(input);
        });
        clearButton.addEventListener("click", () => { search(empty()); quick.elements.query.focus(); });
        const saved = read();
        if (Object.values(saved).some(Boolean)) search(saved);
        if (matchMedia("(max-width:680px)").matches && root.querySelector(".hmb-reader article")) {
            requestAnimationFrame(() => root.querySelector(".hmb-reader").scrollIntoView({block:"start"}));
        }
    }
}
