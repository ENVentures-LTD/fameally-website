import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Pin the visible date, version, wording and links. Layout and consent tooling
// outside the policy may change. Archive published copies before the next revision.
function snapshot(name, digest) {
    const file = name + "-v3.html";
    return {
        file,
        write(directory) {
            const html = readFileSync(join(directory, name + ".html"), "utf8");
            const policy = html.replaceAll("\r\n", "\n").match(/<div class="hero">[\s\S]*?<\/main>/)?.[0];
            if (!policy || createHash("sha256").update(policy).digest("hex") !== digest)
                throw new Error(file + " differs from the pinned text. Check the policy version before publication.");
            const copy = html.replace("<head>", '<head>\n        <meta name="robots" content="noindex" />')
                .replaceAll('href="/terms.html"', 'href="/terms-v3.html"')
                .replaceAll('href="/community-guidelines.html"', 'href="/community-guidelines-v3.html"');
            writeFileSync(join(directory, file), copy);
        },
    };
}

export const policySnapshots = [
    snapshot("terms", "fadd35f6305df5c22253abc7d458e24cdb3fc3f6e7b5f9233f0b82c13ca91447"),
    snapshot("community-guidelines", "fd976059834c0c7d81e92f65f6541d44420bfab3298e56251191485ca7eab737"),
];
