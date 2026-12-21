import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { publicPages } from "./site-files.mjs";

const root = new URL("../", import.meta.url);
const read = file => readFileSync(new URL(file, root), "utf8");

test("the same subscription has monthly and annual UK billing", () => {
    const home = read("index.html");
    const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
    const { offers } = graph.find(item => item["@type"] === "SoftwareApplication");
    assert.equal(offers.length, 2);
    for (const [period, amount, unit] of [["P1M", "3.99", "month"], ["P1Y", "39.99", "year"]]) {
        const offer = offers.find(item => item.priceSpecification.billingDuration === period);
        for (const value of [offer, offer.priceSpecification]) {
            assert.equal(value.priceCurrency, "GBP");
            assert.equal(value.price, amount);
        }
        assert.ok(home.includes("£" + amount + "/" + unit));
    }
    assert.match(home, /one subscription for up to six people/i);
    assert.match(home, /invite up to five family members/i);
});

test("public subscription copy no longer advertises old Fameally tiers", () => {
    for (const file of publicPages(fileURLToPath(root))) {
        const copy = read(file).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
        assert.doesNotMatch(copy, /\b(?:Fameally Family|Family plan|Individual plan|Core plan|Fameally Core)\b|£(?:4|44)\.99\b/, file);
    }
});

test("the annual saving and comparison pages agree with the UK offer", () => {
    const home = read("index.html");
    const graph = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/)[1])["@graph"];
    const { offers } = graph.find(item => item["@type"] === "SoftwareApplication");
    const price = unit => Number(offers.find(o => o.priceSpecification.unitText === unit).price);
    const annualSaving = Math.round(100 * (1 - price("year") / (12 * price("month"))));
    assert.ok(home.includes(`Save ${annualSaving}% with annual billing.`));
    for (const file of publicPages(fileURLToPath(root))) {
        if (!/^articles\/(anylist-alternatives-|best-shopping-list-apps-|best-meal-planning-apps-|cozi-vs-|mealime-vs-|paprika-vs-|printable-weekly-meal-planner-vs-|how-to-share-a-shopping-list-)/.test(file)) continue;
        for (const offer of offers) assert.ok(read(file).includes("£" + offer.price), file);
    }
});
