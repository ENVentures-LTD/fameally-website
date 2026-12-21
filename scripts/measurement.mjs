// Public settings only. Enable each store after reviewing its data flow.
// Apple supplies the numeric provider token in App Store Connect.
export const settings = { ga4: "G-MN33QPW5ZC", googlePlay: true, appleProvider: "128723004" };

export function preparePage(html, page, config = settings) {
    if (page === "open/index.html") return html;
    const { ga4, googlePlay, appleProvider } = config;
    if (ga4 && !/^G-[A-Z0-9]{6,20}$/.test(ga4)) throw Error("Invalid GA4 measurement ID");
    if (appleProvider && !/^\d+$/.test(appleProvider)) throw Error("Invalid Apple provider");
    const campaign = "fameally_website";
    // Only change anchor destinations. Keep schema URLs and deep links intact.
    html = html.replace(/(<a\b[^>]*?\bhref=")(https:\/\/(?:play\.google\.com|apps\.apple\.com)\/[^"]+)"/gi,
        (match, prefix, href) => {
            const url = new URL(href.replaceAll("&amp;", "&"));
            if (url.hostname === "play.google.com" && url.searchParams.get("id") === "com.edwardnickless.fameally") {
                url.search = "?id=com.edwardnickless.fameally";
                if (googlePlay) {
                    const tags = "utm_source=fameally&utm_medium=website&utm_campaign=" + campaign;
                    url.search += "&" + tags;
                    url.searchParams.set("referrer", tags);
                }
            } else if (url.hostname === "apps.apple.com" && url.pathname.endsWith("/id6761440482")) {
                if (appleProvider) url.pathname = "/app/apple-store/id6761440482";
                url.search = appleProvider ? "?pt=" + appleProvider + "&ct=" + campaign + "&mt=8" : "";
            } else return match;
            return prefix + url.href.replaceAll("&", "&amp;") + '"';
        });
    if (!ga4) return html;
    // Insert the choice before the header is parsed, so it cannot push the
    // first screen down after paint. Keep the skip link first in the tab order.
    const script = '<script src="/assets/measurement.js" data-ga4="' + ga4 + '"></script>';
    return html.replace("</head>", '<link rel="stylesheet" href="/assets/measurement.css" />\n    </head>')
        .replace(/<a class="skip-link"[^>]*>[^<]*<\/a>/i, skip => skip + "\n        " + script);
}
