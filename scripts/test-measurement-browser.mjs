import { createRequire } from "node:module";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { preparePage } from "./measurement.mjs";
const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
    for (const [width, file] of [[360,"index.html"],[1440,"articles/a-7-day-family-meal-plan-template-for-a-practical-uk-week.html"]]) {
        for (const javaScriptEnabled of [true,false]) {
            const page = await browser.newPage({ viewport: { width, height: 820 }, javaScriptEnabled });
            const config = { ga4: "G-TEST123456", googlePlay: true, appleProvider: "123456" };
            const html = preparePage(readFileSync(file, "utf8"), file, config);
            let loads = 0;
            await page.route("**/*", route => {
                const url = new URL(route.request().url());
                if (url.hostname === "www.googletagmanager.com") {
                    loads++;
                    return route.fulfill({ contentType: "text/javascript", body: "" });
                }
                if (url.hostname !== "fameally.com") return route.abort();
                if (url.pathname === "/" + file) return route.fulfill({ contentType: "text/html", body: html });
                const path = "_site" + url.pathname;
                return existsSync(path) ? route.fulfill({ path }) : route.abort();
            });
            await page.goto("https://fameally.com/" + file + "?private=test#secret");
            assert.equal(loads, 0);
            assert.match(await page.locator('a[href*="play.google.com"]').first().getAttribute("href"), /referrer=/);
            assert.match(await page.locator('a[href*="apps.apple.com"]').first().getAttribute("href"), /ct=fameally_website/);
            if (!javaScriptEnabled) { await page.close(); continue; }
            assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
            await page.getByRole("button",{name:"Decline",exact:true}).click();
            await page.reload();
            assert.equal(loads,0);
            await page.locator(".analytics-settings").click();
            await Promise.all([page.waitForRequest(/googletagmanager/),page.locator(".analytics-choice button").first().click()]);
            assert.equal(new URL(page.url()).search, "");
            assert.equal(new URL(page.url()).hash, "#secret");
            await page.evaluate(()=>document.addEventListener("click", e=>e.preventDefault()));
            for (const host of ["apps.apple.com","play.google.com"])
                await page.locator('a[href*="'+host+'"]').first().click();
            const events = await page.evaluate(()=>window.dataLayer.map(entry=>Array.from(entry)));
            assert.doesNotMatch(JSON.stringify(events),/private|secret/);
            assert.deepEqual(events.filter(e=>e[1]==="store_click").map(e=>e[2].store),["ios","android"]);
            await page.locator(".analytics-settings").click();
            await Promise.all([page.waitForEvent("load"),page.locator(".analytics-choice button").last().click()]);
            assert.equal(loads,1);
            assert.equal(await page.evaluate(()=>!!window.dataLayer),false);
            await page.close();
        }
    }
    console.log("Consent, withdrawal, store events and no-JS destinations passed.");
} finally { await browser.close(); }
