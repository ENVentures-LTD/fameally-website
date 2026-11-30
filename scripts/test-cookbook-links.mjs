import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { runInNewContext } from "node:vm";

const read = (file) => readFileSync(new URL(file, import.meta.url), "utf8");
const id = "a1".repeat(32);

test("the app launch control keeps the default action unless there is exactly one recipe ID", () => {
    const page = read("../open/index.html");
    const fallback = page.match(/<a[^>]+id="open-fameally"[^>]+href="([^"]+)"/)[1];
    assert.equal(fallback, "fameally://");
    assert.match(page, /src="\/assets\/cookbook-open\.js"/);
    const script = read("../assets/cookbook-open.js");
    for (const [search, expected] of [
        ["?communityId=" + id, "fameally://open?communityId=" + id],
        ["?from=website&communityId=" + id, "fameally://open?communityId=" + id],
        ["", fallback],
        ["?communityId=" + id + "&communityId=", fallback],
        ["?communityId=&communityId=" + id, fallback],
        ["?communityId=" + id + "&communityId=" + id, fallback],
        ["?communityId=" + id.toUpperCase(), fallback],
        ["?communityId=" + id.slice(1), fallback],
    ]) {
        const button = { href: fallback };
        runInNewContext(script, {
            URLSearchParams, document: { querySelector: (selector) => selector === "#open-fameally" ? button : null },
            window: { location: { search } },
        });
        assert.equal(button.href, expected, search);
    }
});
