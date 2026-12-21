// Run after building, with the local preview open and Playwright on NODE_PATH.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const base = process.env.SITE_URL ?? "http://127.0.0.1:8766";
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
    for (const width of [375, 1440]) {
        const page = await browser.newPage({ viewport: { width, height: 830 }, reducedMotion: "reduce" });
        page.setDefaultTimeout(5000);
        await page.goto(base);
        await page.getByText("Try a sample shop").click();
        await page.getByLabel("Jacket potatoes").check();
        await page.getByText("See the list").click();
        await page.getByLabel("Baked beans").check();
        await page.getByText("See the shared list").click();
        assert.equal(await page.locator("#shopper input").count(), 3);
        assert.doesNotMatch(await page.locator("#shopper").innerText(), /beans/);
        await page.locator("#shopper").getByLabel("Cheddar").check();
        assert.match(await page.locator("#remaining").innerText(), /2 items/);
        await page.getByText("Edit list").click();
        await page.getByText("Change meal").click();
        assert.ok(await page.getByLabel("Jacket potatoes").isChecked());
        await page.getByLabel("Pasta bake").check();
        await page.getByText("See the list").click();
        await page.getByText("See the shared list").click();
        assert.match(await page.locator("#shopper").innerText(), /Pasta/);
        assert.ok(await page.locator("#shopper").getByLabel("Cheddar").isChecked());
        await page.getByText("Start again").click();
        assert.ok(await page.getByLabel("Chicken fajitas").isChecked());
        await page.getByText("Make a free planner").click();
        await page.waitForURL("**/resources/#planner");
        await page.getByText("Try a sample week").click();
        const monday = page.getByLabel("Monday");
        assert.equal(await monday.inputValue(), "Spaghetti bolognese");
        await monday.fill("A <b>test</b> dinner");
        await page.locator("#week textarea").fill("Peppers\n\nMilk");
        await page.evaluate(() => { window.print = () => document.body.dataset.print = "yes"; });
        await page.getByText("Print or save as PDF", { exact: true }).click();
        assert.equal(await page.locator("body").getAttribute("data-print"), "yes");
        assert.equal(await page.locator("#print-week dd").first().textContent(), "A <b>test</b> dinner");
        assert.equal(await page.locator("#print-week li").count(), 2);
        await page.emulateMedia({ media: "print" });
        assert.ok(await page.locator("#print-week").isVisible());
        assert.ok(await page.locator("#week").isHidden());
        const pdf = await page.pdf({ format: "A4" });
        assert.equal(pdf.toString("latin1").match(/\/Type \/Page\b/g)?.length, 1);
        await page.emulateMedia({ media: "screen" });
        await page.locator("#week textarea").fill("item\n".repeat(19));
        assert.ok(await page.locator("textarea").evaluate(e => !e.checkValidity()));
        page.once("dialog", d => d.dismiss());
        await page.getByText("Clear all").click();
        assert.ok(await monday.inputValue());
        page.once("dialog", d => d.accept());
        await page.getByText("Clear all").click();
        assert.equal(await monday.inputValue(), "");
        await page.close();
    }
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto(base + "/resources/");
    assert.ok(await plain.locator("#week").isHidden());
    assert.equal(await plain.locator('a[download][href$=".pdf"]').count(), 2);
    console.log("Sample shop, planner, A4 printing and no-script downloads passed.");
} finally {
    await browser.close();
}
