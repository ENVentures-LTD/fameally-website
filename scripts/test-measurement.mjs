import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { publicPages } from "./site-files.mjs";
import { preparePage } from "./measurement.mjs";

const config = { ga4: "G-TEST123456", googlePlay: true, appleProvider: "123456" };
test("public pages use one campaign per store and keep deep links independent", () => {
    const destinations = new Set();
    for (const page of publicPages(".")) {
        const source = readFileSync(page, "utf8");
        const html = preparePage(source, page, config);
        if (page === "open/index.html") { assert.equal(html, source); continue; }
        assert.equal(html.match(/data-ga4=/g)?.length, 1);
        const disabled = preparePage(source, page, { ga4: "", googlePlay: false, appleProvider: "" });
        assert.doesNotMatch(disabled, /data-ga4=|utm_campaign=|[?&]pt=/);
        for (const [,href] of html.matchAll(/href="(https:\/\/(?:apps.apple.com|play.google.com)[^"]+)"/g)) {
            const url = new URL(href.replaceAll("&amp;", "&"));
            if (!href.includes("6761440482") && !href.includes("com.edwardnickless.fameally")) {
                assert.ok(source.includes(href));
                continue;
            }
            destinations.add(url.hostname + url.search);
            if (url.hostname === "apps.apple.com") {
                assert.equal(url.searchParams.get("ct"), "fameally_website");
                assert.equal(url.searchParams.get("pt"), "123456");
            } else {
                assert.equal(url.searchParams.get("referrer"), "utm_source=fameally&utm_medium=website&utm_campaign=fameally_website");
            }
        }
    }
    assert.equal(destinations.size, 2);
});
