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
    assert.match(page, /id="share-help" hidden>\s+If a shared recipe or plan won’t open, update Fameally/);
    const script = read("../assets/cookbook-open.js");
    for (const [search, expected] of [
        ["?communityId=" + id, "fameally://open?communityId=" + id],
        ["?from=website&communityId=" + id, "fameally://open?communityId=" + id],
        ["?shareId=abc_12345-6", "fameally://open?shareId=abc_12345-6"],
        ["?shareId=abc_12345-6&extra=private", "fameally://open?shareId=abc_12345-6"],
        ["?shareId=abc_12345&shareId=duplicate", fallback],
        ["?shareId=abc_12345&communityId=" + id, fallback],
        ["?shareId=abc_12345%26admin", fallback],
        ["?shareId=short", fallback],
        ["?communityId=" + id + "&section=comments", "fameally://open?communityId=" + id + "&section=comments"],
        ["", fallback],
        ["?communityId=" + id + "&communityId=", fallback],
        ["?communityId=&communityId=" + id, fallback],
        ["?communityId=" + id + "&communityId=" + id, fallback],
        ["?communityId=" + id.toUpperCase(), fallback],
        ["?communityId=" + id.slice(1), fallback],
    ]) {
        const button = { href: fallback };
        const help = { hidden: true };
        runInNewContext(script, {
            URLSearchParams, document: { querySelector: (selector) =>
                selector === "#open-fameally" ? button : selector === "#share-help" ? help : null },
            window: { location: { search } },
        });
        assert.equal(button.href, expected, search);
        assert.equal(help.hidden, !expected.includes("?shareId="), search);
    }
});
