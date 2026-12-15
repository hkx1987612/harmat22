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

    function warn(code) {
        error.hidden = !code;
        error.textContent = code ? limits[code] : "";
    }

    function render() {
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
            name.textContent = file.name;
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
        if (sending) return;
        for (const file of picked) {
            if (!files.some(f => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified)) {
                files.push(file);
            }
        }
        render();
    }

    // Keep selections in this form only. The native multipart form also works without JS.
    picker.addEventListener("change", () => {
        add(picker.files);
        picker.value = "";
    });
    form.addEventListener("dragover", event => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        box.classList.add("is-dragging");
    });
    form.addEventListener("dragleave", () => box.classList.remove("is-dragging"));
    form.addEventListener("drop", event => {
        box.classList.remove("is-dragging");
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        add(event.dataTransfer.files);
    });
    form.addEventListener("submit", async event => {
        if (!files.length) return;
        event.preventDefault();
        if (sending || submit.disabled) return;
        const data = new FormData(form);
        data.delete(picker.name);
        for (const file of files) data.append(picker.name, file, file.name);
        data.set("mail_file_count", String(files.length));
        data.set("mail_response", "json");
        sending = true;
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
