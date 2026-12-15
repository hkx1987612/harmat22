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
        const reader = root.querySelector(".hmb-reader");
        const prev = root.querySelector("[data-hmb-prev]");
        const next = root.querySelector("[data-hmb-next]");
        const widen = root.querySelector("[data-hmb-widen]");
        const narrow = root.querySelector("[data-hmb-narrow]");
        const currentLinks = () => [...list.querySelectorAll(".hmb-row > a")];
        const dateParts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
            timeZone:"Europe/Budapest",day:"2-digit",month:"2-digit",year:"numeric"
        }).formatToParts(new Date()).map(p => [p.type,p.value]));
        const today = [dateParts.year,dateParts.month,dateParts.day].join("-");
        const hungarian = document.body.dataset.salesLang === "hu";

        const split = list.closest("[data-hmb-split]");
        const draft = root.querySelector(":scope > form.hmb-compose.is-window");
        const desktop = matchMedia("(min-width:971px)");
        if (draft) {
            const active = draft.contains(document.activeElement) ? document.activeElement : null;
            split.append(draft);
            if (active) active.focus({preventScroll:true});
            draft.querySelector("[data-hmb-float]").onclick=()=>draft.classList.add("is-floating");
            draft.querySelector("[data-hmb-dock]").onclick=()=>draft.classList.remove("is-floating");
            new MutationObserver(updateView).observe(draft,{attributes:true,attributeFilter:["hidden","class"]});
            desktop.addEventListener("change",updateView);
        }
        const divider = document.createElement("div");
        divider.className = "hmb-divider";
        divider.tabIndex = 0;
        divider.setAttribute("role","separator");
        divider.setAttribute("aria-orientation","vertical");
        divider.title = hungarian ? "A levéllista szélessége · Dupla kattintás: alaphelyzet" : "调整邮件列表宽度，双击恢复默认";
        divider.setAttribute("aria-label",divider.title);
        list.after(divider);
        const widthKey = "harmat-mail-list-width-v1";
        const defaultShare = 43;
        let preference = defaultShare;
        try {
            const stored = Number(localStorage.getItem(widthKey));
            if (stored >= 25 && stored <= 56) preference = stored;
        } catch { /* Width remains adjustable without storage. */ }
        function setWidth(requested,commit=false) {
            const available = split.clientWidth - 10;
            if (available < 730) return;
            const min = Math.max(25,Math.ceil(31800 / available));
            const max = Math.max(min,Math.min(56,Math.floor(100 - 40800 / available)));
            const share = Math.max(min,Math.min(max,Math.round(requested)));
            split.style.setProperty("--list-share",(available*share/100)+"px");
            divider.setAttribute("aria-valuemin",String(min));
            divider.setAttribute("aria-valuemax",String(max));
            divider.setAttribute("aria-valuenow",String(share));
            divider.setAttribute("aria-valuetext",share+"%");
            if (!commit) return;
            preference = requested === defaultShare ? defaultShare : share;
            try { localStorage.setItem(widthKey,String(preference)); } catch {}
        }
        function dragDivider(e) {
            if (!divider.hasPointerCapture(e.pointerId)) return;
            const {left,width} = split.getBoundingClientRect();
            setWidth((e.clientX-left-5)*100/(width-10));
        }
        divider.onpointerdown = e=>{
            if (e.button!==0 || !e.isPrimary) return;
            e.preventDefault();
            divider.focus({preventScroll:true});
            divider.setPointerCapture(e.pointerId);
            split.classList.add("is-resizing");
        };
        split.addEventListener("dragstart",e=>{
            if(split.classList.contains("is-resizing")) e.preventDefault();
        });
        divider.onpointermove = dragDivider;
        divider.onpointerup = e=>{
            if (divider.hasPointerCapture(e.pointerId)) setWidth(Number(divider.getAttribute("aria-valuenow")),true);
        };
        divider.onlostpointercapture = ()=>{
            split.classList.remove("is-resizing");
            setWidth(preference);
        };
        divider.ondblclick = ()=>setWidth(defaultShare,true);
        divider.onkeydown = e=>{
            const now = Number(divider.getAttribute("aria-valuenow"));
            const keys={ArrowLeft:now-2,ArrowRight:now+2,Home:0,End:100,Enter:defaultShare};
            if (!Object.hasOwn(keys,e.key)) return;
            e.preventDefault();
            setWidth(keys[e.key],true);
        };
        let previousWidth=0;
        new ResizeObserver(()=>{
            if(previousWidth===split.clientWidth)return;
            previousWidth=split.clientWidth;
            setWidth(preference);
            updateView();
        }).observe(split);
        setWidth(preference);

        function styleRow(row) {
            const actor = row.querySelector("small span");
            if (!actor || actor.hasAttribute("title")) return;
            const raw = actor.textContent.trim();
            actor.title = raw;
            const display = raw.replace(/\s*<[^<>]+>$/, "").replace(/^"(.*)"$/, "$1").trim() || raw;
            actor.textContent = display;
            row.querySelector("a").title = row.querySelector("a").textContent;
            const address=raw.match(/<([^<>]+@[^<>]+)>$/)?.[1];
            if (address && address!==display) actor.dataset.address=address;
            const first = display.match(/[\p{L}\p{N}]/u)?.[0] || "?";
            row.querySelector(".hmb-avatar").textContent = first.toUpperCase();
            row.dataset.tint = String([...display].reduce((n,c)=>n+c.codePointAt(0),0)%6);
            const time = row.querySelector("time");
            const full = time.title;
            if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(full)) return;
            const day = full.slice(0,10);
            time.dateTime = full.replace(" ","T");
            time.textContent = day===today ? full.slice(-5) : day.slice(0,4)!==dateParts.year ? day :
                new Intl.DateTimeFormat(hungarian?"hu-HU":"zh-CN",{month:"short",day:"numeric"})
                    .format(new Date(day+"T12:00:00"));
        }
        function updateView() {
            const open = !!reader.querySelector("article") && !reader.hidden;
            const links = currentLinks();
            const position = links.findIndex(a=>a.hasAttribute("aria-current"));
            const bar = root.querySelector(".hmb-position");
            const roomy = desktop.matches && split.clientWidth >= 740;
            root.classList.toggle("is-compact",!roomy);
            root.classList.toggle("is-reading",open);
            if (draft) {
                const canDock = roomy && !open && !draft.hidden && !draft.matches(".is-mini,.is-max");
                const dock = canDock && !draft.classList.contains("is-floating");
                root.classList.toggle("is-docked",dock);
                draft.querySelector("[data-hmb-float]").hidden=!dock;
                draft.querySelector("[data-hmb-dock]").hidden=!canDock || dock;
            }
            bar.textContent = open && position>=0 ? (position+1)+" / "+links.length :
                (!open && links.length && result.hidden ? root.dataset.results.replace("%s",String(links.length)) : "");
            prev.hidden = next.hidden = !open || position<0;
            prev.disabled = position<=0;
            next.disabled = position<0 || position===links.length-1;
            prev.onclick = () => links[position-1]?.click();
            next.onclick = () => links[position+1]?.click();
            if (!open) root.classList.remove("is-wide");
            widen.hidden = !roomy || !open || root.classList.contains("is-wide");
            narrow.hidden = !roomy || !open || !root.classList.contains("is-wide");
        }
        widen.onclick = () => { root.classList.add("is-wide"); updateView(); narrow.focus(); };
        narrow.onclick = () => { root.classList.remove("is-wide"); updateView(); widen.focus(); };
        list.querySelectorAll(".hmb-row").forEach(styleRow);
        updateView();
        new MutationObserver(updateView).observe(list,{childList:true});
        new MutationObserver(updateView).observe(reader,{childList:true});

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
            const actor = document.createElement("span");
            actor.textContent = item.actor || "";
            const date = document.createElement("time");
            date.title = date.textContent = item.date || "";
            meta.append(actor,date);
            row.append(badge, link, meta);
            styleRow(row);
            return row;
        }

        async function search(input,requested=false) {
            if (requested && (!draft || draft.hidden) && !reader.querySelector("form.hmb-compose:not([hidden])")) {
                if (root.classList.contains("is-compact")) reader.hidden = true;
                root.classList.remove("is-wide");
                updateView();
            }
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
                    if (query && !from.includes(query) && !normalized(item.actor).includes(query) && !title.includes(query)) continue;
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
            search(input,true);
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
            search(input,true);
        });
        clearButton.addEventListener("click", () => { search(empty(),true); quick.elements.query.focus(); });
        const saved = read();
        if (Object.values(saved).some(Boolean)) search(saved);
        const selected = list.querySelector("[data-hmb-current]");
        if (selected) list.scrollTop = Math.max(0,selected.offsetTop-list.clientHeight/3);
    }
}
