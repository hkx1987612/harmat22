{
    const section = document.currentScript.previousElementSibling;
    const dialog = section.querySelector("[data-mail-image-dialog]");
    if (typeof dialog.showModal === "function") {
        const image = dialog.querySelector("[data-mail-image]");
        const name = dialog.querySelector("[data-mail-image-name]");
        const error = dialog.querySelector("[data-mail-image-error]");
        for (const link of section.querySelectorAll("[data-mail-preview-image]")) {
            link.addEventListener("click", event => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || link.origin !== location.origin) return;
                event.preventDefault();
                if (dialog.open) return;
                error.hidden = true;
                name.textContent = link.textContent;
                image.alt = link.textContent;
                dialog.showModal();
                image.src = link.href;
            });
        }
        image.addEventListener("error", () => { if (dialog.open) error.hidden = false; });
        dialog.querySelector("[data-mail-close]").addEventListener("click", () => dialog.close());
        dialog.addEventListener("close", () => {
            image.removeAttribute("src");
            image.alt = "";
            name.textContent = "";
        });
        window.addEventListener("pagehide", () => { if (dialog.open) dialog.close(); });
    }
}
