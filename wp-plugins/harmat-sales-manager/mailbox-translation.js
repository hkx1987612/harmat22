{
    const tools = document.currentScript.previousElementSibling;
    const article = tools.closest("article");
    // The original paragraph follows this script in the streamed CRM markup.
    document.addEventListener("DOMContentLoaded", () => {
        const original = article.querySelector("[data-mail-original]");
        if (!original || !original.textContent.trim()) return;
        const source = tools.querySelector("[data-mail-source]");
        const target = tools.querySelector("[data-mail-target]");
        const start = tools.querySelector("[data-mail-translate]");
        const toggle = tools.querySelector("[data-mail-toggle]");
        const status = tools.querySelector("[data-mail-status]");
        const translated = document.createElement("div");
        translated.setAttribute("data-mail-result", "");
        translated.style.whiteSpace = "pre-wrap";
        translated.style.overflowWrap = "anywhere";
        translated.hidden = true;
        original.after(translated);
        tools.hidden = false;
        if (!globalThis.Translator || typeof globalThis.Translator.create !== "function") {
            start.disabled = source.disabled = target.disabled = true;
            status.textContent = tools.dataset.unavailable;
            return;
        }

        let run = null;
        function show(translation) {
            original.hidden = translation;
            translated.hidden = !translation;
            toggle.textContent = translation ? tools.dataset.original : tools.dataset.translation;
        }

        function reset() {
            if (run) run.abort();
            run = null;
            show(false);
            toggle.hidden = true;
            translated.textContent = "";
            status.textContent = "";
            start.disabled = false;
        }

        function split(text) {
            // Preserve blank lines and split long paragraphs at a word boundary near the cap.
            const result = [];
            for (const part of text.split(/(\n+)/)) {
                let offset = 0;
                while (offset < part.length) {
                    let end = Math.min(part.length, offset + 1200);
                    if (end < part.length) {
                        const space = part.lastIndexOf(" ", end);
                        if (space > offset + 700) end = space + 1;
                        if (/^[\uDC00-\uDFFF]$/.test(part[end])) end--;
                    }
                    result.push(part.slice(offset, end));
                    offset = end;
                }
            }
            return result;
        }

        start.addEventListener("click", async () => {
            reset();
            if (source.value === target.value) {
                status.textContent = tools.dataset.same;
                return;
            }
            const allowed = ["hu", "zh", "en"];
            if (!allowed.includes(source.value) || !allowed.includes(target.value)) return;
            const operation = new AbortController();
            run = operation;
            start.disabled = true;
            status.textContent = tools.dataset.preparing;
            let translator;
            try {
                // Invoke immediately in the click handler: first model download requires user activation.
                translator = await Translator.create({
                    sourceLanguage: source.value,
                    targetLanguage: target.value,
                    signal: operation.signal,
                    monitor(model) {
                        model.addEventListener("downloadprogress", event => {
                            if (run === operation) status.textContent = tools.dataset.preparing + " " + Math.round(100 * event.loaded) + "%";
                        });
                    }
                });
                if (run !== operation) return;
                status.textContent = tools.dataset.translating;
                const text = Array.from(original.textContent);
                const max = 30000;
                const output = [];
                for (const part of split(text.slice(0, max).join(""))) {
                    if (run !== operation) return;
                    const content = part.trim();
                    if (!content) {
                        output.push(part);
                    } else {
                        const first = part.indexOf(content);
                        const translatedPart = await translator.translate(content, {signal: operation.signal});
                        output.push(part.slice(0, first), translatedPart, part.slice(first + content.length));
                    }
                }
                if (run !== operation) return;
                translated.lang = target.value;
                translated.textContent = output.join("");
                show(true);
                toggle.hidden = false;
                status.textContent = text.length > max ? tools.dataset.partial : tools.dataset.ready;
            } catch (error) {
                if (run !== operation) return;
                status.textContent = error.name === "NotSupportedError" ? tools.dataset.unavailable : tools.dataset.error;
            } finally {
                if (translator) translator.destroy();
                if (run === operation) { run = null; start.disabled = false; }
            }
        });
        toggle.addEventListener("click", () => show(translated.hidden));
        source.addEventListener("change", reset);
        target.addEventListener("change", reset);
        window.addEventListener("pagehide", reset);
    }, {once: true});
}
