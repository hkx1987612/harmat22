{
    const form = document.currentScript.previousElementSibling;
    const box = form.querySelector(".hmb-uploads");
    const picker = box.querySelector('input[type="file"]');
    const list = box.querySelector(".hmb-files");
    const status = box.querySelector("[data-file-size]");
    const error = box.querySelector('[role="alert"]');
    const submit = box.querySelector('[type="submit"]');
    const limits = box.dataset;
    const allowed = picker.accept.split(",");
    const size = n => n < 1048576 ? Math.ceil(n / 1024) + " KB" : (n / 1048576).toFixed(2) + " MB";
    const files = [];
    let sending = false;
    const root = form.closest(".hmb-panel");
    const windowBar = form.querySelector(".hmb-window");
    const minimize = form.querySelector("[data-hmb-min]");
    const maximize = form.querySelector("[data-hmb-max]");
    const restore = form.querySelector("[data-hmb-restore]");
    const write = root.querySelector(".hmb-compose-button");
    const photo = box.querySelector(".hmb-photo input");
    const help = box.querySelector("details");
    const overlay = box.querySelector(".hmb-drop");
    const feedback = box.querySelector(".hmb-feedback");
    let feedbackTimer, leaveTimer;
    const composer = window.HarmatComposer?.(form,add);
    const changed = () => files.length || ["mail_to","mail_subject","mail_body"].some(key =>
        form.elements[key].value !== form.elements[key].defaultValue);
    const confirmLeave = () => !changed() || confirm(form.dataset.discard);
    const focusEditor = () => {
        const field = ["mail_to","mail_subject","mail_body"].find(key=>!form.elements[key].value) || "mail_body";
        if (field==="mail_body" && composer) composer.focus();
        else form.elements[field].focus();
    };
    function resize(mode) {
        clearDrag();
        form.classList.toggle("is-mini", mode === "mini");
        form.classList.toggle("is-max", mode === "max");
        minimize.hidden = mode === "mini";
        maximize.hidden = mode === "max";
        restore.hidden = mode === "normal";
        help.open = false;
        if (mode === "mini") restore.focus();
        else focusEditor();
    }
    minimize.onclick = () => resize("mini");
    maximize.onclick = () => resize("max");
    restore.onclick = () => resize("normal");
    windowBar.onclick = e => {
        if (form.classList.contains("is-mini") && !e.target.closest("button")) resize("normal");
    };
    form.querySelector("[data-hmb-discard]").onclick = () => {
        if (sending || !confirmLeave()) return;
        form.reset();
        files.length=0;
        render();
        form.hidden=true;
        write.focus();
    };
    write.addEventListener("click", event => {
        if (form.elements.mail_reply.value !== "0" || event.ctrlKey || event.metaKey || event.shiftKey) return;
        event.preventDefault();
        form.hidden=false;
        resize("normal");
    });
    form.addEventListener("keydown", event => {
        if (event.key!=="Escape" || sending) return;
        if (help.open) help.open=false;
        else resize(form.classList.contains("is-mini")?"normal":"mini");
    });
    document.addEventListener("click", e=>{ if (!help.contains(e.target)) help.open=false; });
    window.addEventListener("beforeunload", event => {
        if (!form.hidden && !sending && changed()) { event.preventDefault(); event.returnValue=true; }
    });
    form.classList.add("is-window");
    windowBar.querySelector("div").hidden=false;
    photo.parentElement.hidden=false;
    if (!form.hidden) focusEditor();

    function warn(code) {
        error.hidden = !code;
        error.textContent = code ? limits[code] : "";
    }

    function render() {
        feedback.hidden=true;
        list.querySelectorAll("img").forEach(img => URL.revokeObjectURL(img.src));
        list.replaceChildren();
        let total = 0, problem = "";
        for (const [index, file] of files.entries()) {
            const ext = file.name.match(/\.[a-z0-9]+$/i)?.[0].toLowerCase();
            total += file.size;
            const issue = !allowed.includes(ext) ? "upload_type" : !file.size ? "upload_error"
                : file.size > +limits.bytes || total > +limits.total || index >= +limits.max ? "upload_limit" : "";
            const row = document.createElement("li");
            if (issue) {
                row.setAttribute("aria-invalid", "true");
                problem ||= issue;
            }
            const picture = !issue && [".jpg",".jpeg",".png",".gif",".webp"].includes(ext)
                && /^image\/(jpeg|png|gif|webp)$/.test(file.type);
            const preview = document.createElement(picture ? "img" : "b");
            if (picture) {
                preview.alt = "";
                preview.src = URL.createObjectURL(file);
            } else preview.textContent = ext && allowed.includes(ext) ? ext.slice(1).toUpperCase() : "!";
            const name = document.createElement("span");
            name.title = name.textContent = file.name;
            row.dataset.ext = ext || "";
            const bytes = document.createElement("span");
            bytes.dataset.size = "";
            bytes.textContent = size(file.size);
            const remove = box.querySelector("template").content.firstElementChild.cloneNode(true);
            remove.title = limits.remove;
            remove.setAttribute("aria-label", limits.remove + ": " + file.name);
            remove.addEventListener("click", () => {
                if (sending) return;
                files.splice(index, 1);
                render();
                (list.children[index]?.querySelector("button") || picker).focus();
            });
            row.append(preview, name, bytes, remove);
            list.append(row);
        }
        list.hidden = !files.length;
        status.textContent = files.length ? files.length + "/" + limits.max + " · " + size(total) : "";
        submit.disabled = Boolean(problem);
        warn(problem);
    }

    function add(picked) {
        if (sending || !picked.length) return;
        const previous = files.length;
        for (const file of picked) {
            if (!files.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) {
                files.push(file);
            }
        }
        render();
        list.scrollTop=list.scrollHeight;
        if (files.length-previous < picked.length) {
            feedback.textContent = limits.duplicate;
            feedback.hidden = false;
            clearTimeout(feedbackTimer);
            feedbackTimer = setTimeout(()=>{feedback.hidden=true;},3000);
        }
    }

    // Keep selections in this form only. The native multipart form also works without JS.
    for (const input of [picker,photo]) input.addEventListener("change",()=>{
        add(input.files);
        input.value="";
    });
    form.elements.mail_body.addEventListener("paste", event=>{
        const pictures = [...(event.clipboardData?.files || [])].filter(file=>file.type.startsWith("image/"));
        if (pictures.length && !event.clipboardData.getData("text/plain")) {
            event.preventDefault();
            add(pictures);
        }
    });
    const hasFiles = e => e.dataTransfer?.types.includes("Files") || e.dataTransfer?.files.length;
    const acceptsDrop = e => !sending && !form.hidden && !form.classList.contains("is-mini") && form.contains(e.target);
    function clearDrag() {
        clearTimeout(leaveTimer);
        overlay.hidden=true;
    }
    // Cancel accidental navigation outside the editor without blocking regular text drops.
    function drag(e) {
        if (form.hidden || !hasFiles(e)) return;
        e.preventDefault();
        if (!acceptsDrop(e)) {
            e.dataTransfer.dropEffect="none";
            clearDrag();
            return;
        }
        e.dataTransfer.dropEffect="copy";
        clearTimeout(leaveTimer);
        help.open=false;
        overlay.hidden=false;
    }
    document.addEventListener("dragenter",drag,true);
    document.addEventListener("dragover",drag,true);
    form.addEventListener("dragleave",e=>{
        if (form.contains(e.relatedTarget)) return;
        clearTimeout(leaveTimer);
        leaveTimer=setTimeout(clearDrag,55);
    });
    window.addEventListener("dragend",clearDrag);
    window.addEventListener("blur",clearDrag);
    document.addEventListener("drop", e=>{
        clearDrag();
        if (form.hidden || !hasFiles(e)) return;
        e.preventDefault();
        if (acceptsDrop(e)) {
            e.stopPropagation();
            add(e.dataTransfer.files);
        }
    },true);
    form.addEventListener("submit", async event => {
        if (!files.length) { sending = !event.defaultPrevented; return; }
        event.preventDefault();
        if (sending || submit.disabled) return;
        const data = new FormData(form);
        data.delete(picker.name);
        for (const file of files) data.append(picker.name, file, file.name);
        data.set("mail_file_count", String(files.length));
        data.set("mail_response", "json");
        sending = true;
        composer?.enable(false);
        form.setAttribute("aria-busy","true");
        for (const control of form.elements) control.disabled = true;
        status.textContent = limits.sending;
        warn("");
        try {
            const response = await fetch(form.action, {method:"POST", body:data, credentials:"same-origin",
                mode:"same-origin", redirect:"error", cache:"no-store"});
            const result = await response.json();
            if (!response.ok || !result || typeof result.status !== "string") throw new Error();
            if (["upload_limit","upload_type","upload_error"].includes(result.status)) {
                sending = false;
                composer?.enable(true);
                for (const control of form.elements) control.disabled = false;
                render();
                warn(result.status);
            } else {
                const url = new URL(result.url, location.href);
                if (url.origin !== location.origin || url.searchParams.get("mail_result") !== result.status) throw new Error();
                location.assign(url.href);
            }
        } catch {
            // A lost response after SMTP acceptance must never trigger an automatic retry.
            status.textContent = "";
            warn("unknown");
        } finally {
            form.removeAttribute("aria-busy");
        }
    });
    box.classList.add("is-ready");
}
