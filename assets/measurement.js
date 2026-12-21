(() => {
    const id = document.currentScript.dataset.ga4;
    if (!/^G-[A-Z0-9]{6,20}$/.test(id) || location.hostname !== "fameally.com") return;
    const key = "fameally.analytics.v1";
    const lifetime = 180 * 86400000;
    const read = () => {
        try {
            const saved = JSON.parse(localStorage.getItem(key));
            if (saved?.until > Date.now() && typeof saved.allow === "boolean") return saved;
        } catch { /* Storage may be disabled. */ }
        return null;
    };
    const panel = document.createElement("section");
    panel.className = "analytics-choice";
    panel.setAttribute("aria-label", "Website analytics");
    panel.innerHTML = '<div><strong>Help improve Fameally?</strong> We use optional Google Analytics cookies to see which pages people visit and when they click an app store link. <a href="/privacy-policy.html#website-analytics">Privacy details</a></div><div><button type="button">Accept</button><button type="button">Decline</button></div>';
    const [accept, decline] = panel.querySelectorAll("button");
    const manage = document.createElement("button");
    manage.type = "button";
    manage.className = "analytics-settings";
    manage.textContent = "Analytics settings";
    // The build loads this script at the start of the body.
    document.body.append(panel);
    document.addEventListener("DOMContentLoaded", () => {
        const footer = document.querySelector("footer .footer-bottom") || document.querySelector("footer") || document.body;
        footer.append(manage);
    }, { once: true });
    manage.onclick = () => { panel.hidden = false; accept.focus(); };
    let active = false;
    let timer;
    const disabled = "ga-disable-" + id;
    function stop() {
        window[disabled] = true;
        active = false;
        for (const cookie of document.cookie.split(";")) {
            const name = cookie.trim().split("=")[0];
            if (name !== "_ga" && name !== "_ga_" + id.slice(2)) continue;
            for (const domain of ["", "; Domain=fameally.com"])
                document.cookie = name + "=; Max-Age=0; Path=/" + domain;
        }
    }
    const canonical = document.querySelector('link[rel="canonical"]')?.href;
    function tag() { window.dataLayer.push(arguments); }
    function start() {
        if (active || !canonical?.startsWith("https://fameally.com/")) return;
        // The Google tag can read location.search independently of page_location.
        // These static pages use anchor links only. /open is excluded at build time.
        if (location.search) {
            try {
                const clean = new URL(location.href);
                clean.search = "";
                history.replaceState(history.state, "", clean.href);
            } catch { return; }
            if (location.search) return;
        }
        active = true;
        window[disabled] = false;
        window.dataLayer ||= [];
        tag("consent", "default", {
            analytics_storage: "granted", ad_storage: "denied",
            ad_user_data: "denied", ad_personalization: "denied"
        });
        const referrer = /^https?:\/\//.test(document.referrer) ? new URL(document.referrer).origin : "";
        tag("js", new Date());
        tag("set", { page_location: canonical, page_referrer: referrer });
        tag("config", id, {
            page_location: canonical,
            page_referrer: referrer,
            cookie_expires: 15552000, cookie_update: false,
            allow_google_signals: false, allow_ad_personalization_signals: false
        });
        const script = document.createElement("script");
        script.async = true;
        script.referrerPolicy = "origin";
        script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
        document.head.append(script);
    }
    function sync() {
        clearTimeout(timer);
        const saved = read();
        panel.hidden = !!saved;
        if (saved?.allow) start();
        else if (active) { stop(); location.reload(); return; }
        if (saved) timer = setTimeout(sync, Math.min(saved.until - Date.now(), 2147483647));
    }
    function choose(allow) {
        try { localStorage.setItem(key, JSON.stringify({ allow, until: Date.now() + lifetime })); }
        catch {
            stop();
            try { localStorage.removeItem(key); } catch { /* No accessible storage. */ }
            panel.hidden = true;
            return;
        }
        sync();
    }
    accept.onclick = () => choose(true);
    decline.onclick = () => choose(false);
    window.addEventListener("storage", e => { if (!e.key || e.key === key) sync(); });
    window.addEventListener("pageshow", e => { if (e.persisted) sync(); });
    document.addEventListener("click", e => {
        if (!active || !read()?.allow) return;
        const link = e.target.closest("a[href]");
        if (!link) return;
        const store = link.hostname === "apps.apple.com" && link.pathname.endsWith("/id6761440482") ? "ios" :
            link.hostname === "play.google.com" && new URL(link.href).searchParams.get("id") === "com.edwardnickless.fameally" ? "android" : null;
        if (!store) return;
        const placement = link.closest("header,footer,article,main")?.localName || "body";
        const number = [...document.links].filter(a => a.hostname === link.hostname).indexOf(link) + 1;
        tag("event", "store_click", { store, placement: placement + "_" + number, page_location: canonical });
    }, true);
    sync();
})();
