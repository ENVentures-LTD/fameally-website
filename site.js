(() => {
    // Loaded immediately after the navigation, before the hero is parsed, so
    // collapsing the progressively enhanced mobile links cannot shift content.
    // Keep space for the share button while the deferred sharing script loads.
    // If it fails, reveal the manual copy field when parsing finishes.
    document.documentElement.classList.add("share-pending");
    document.addEventListener("DOMContentLoaded", () => {
        document.documentElement.classList.remove("share-pending");
    }, { once: true });
    const nav = document.querySelector(".topbar");
    const toggle = nav?.querySelector(".menu-toggle");
    const links = nav?.querySelector(".nav-links");
    if (!toggle || !links) return;
    // Keep the primary action available when mobile navigation is closed.
    const download = links.querySelector('a.button-primary[href$="#download"]');
    if (download) {
        const shortcut = download.cloneNode(true);
        shortcut.classList.add("mobile-download");
        toggle.before(shortcut);
    }
    function closeMenu(returnFocus = false) {
        nav.removeAttribute("data-open");
        toggle.setAttribute("aria-expanded", "false");
        if (returnFocus) toggle.focus();
    }
    toggle.addEventListener("click", () => {
        const open = toggle.getAttribute("aria-expanded") !== "true";
        toggle.setAttribute("aria-expanded", String(open));
        nav.toggleAttribute("data-open", open);
    });
    nav.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && toggle.getAttribute("aria-expanded") === "true")
            closeMenu(true);
    });
    links.addEventListener("click", (event) => {
        if (event.target.closest("a")) closeMenu();
    });
    document.addEventListener("click", (event) => {
        if (!nav.contains(event.target)) closeMenu();
    });
    window.matchMedia("(min-width: 901px)").addEventListener("change", () => closeMenu());
    // Enhance only after handlers are ready: links remain visible without JS.
    nav.setAttribute("data-enhanced", "");
    toggle.hidden = false;
})();
