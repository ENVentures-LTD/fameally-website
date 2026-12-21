import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { publicPages, publicUrl } from "./site-files.mjs";
import { pageDateErrors } from "./article-dates.mjs";

const root = process.argv[2] ? resolve(process.argv[2]) : resolve(import.meta.dirname, "..");
const pages = publicPages(root).map((page) => join(root, page));
const failures = [];
const titles = new Map(),
    descriptions = new Map(),
    canonicals = new Map();
const read = (path) => readFileSync(path, "utf8");
const label = (path) => relative(root, path).replaceAll(sep, "/");
const matchAttrs = (html, tag) => [...html.matchAll(new RegExp("<" + tag + "\\b[^>]*>", "gi"))];
const attr = (tag, name) => tag.match(new RegExp("\\b" + name + '="([^"]*)"', "i"))?.[1];
const fail = (path, message) => failures.push(label(path) + ": " + message);
const pageUrl = (page) => publicUrl(label(page));
const metadata = (html, name) =>
    matchAttrs(html, "meta")
        .map((m) => m[0])
        .find((tag) => attr(tag, "name") === name || attr(tag, "property") === name);
const content = (html, name) => attr(metadata(html, name) ?? "", "content");
const updatePosts = [];
let updateItems = [];
const helpPosts = [];
let helpItems = [];
function unique(page, map, value, kind) {
    if (!value) return fail(page, "missing " + kind);
    if (map.has(value)) fail(page, `duplicate ${kind} with ${map.get(value)}`);
    map.set(value, label(page));
}

for (const page of pages) {
    const html = read(page);
    const head = html.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
    const body = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? "";
    const navigation = body.match(/<div class="nav-links"[^>]*>([\s\S]*?)<\/div>/)?.[1] ?? "";
    if (!/<a href="\/help\/"[^>]*>Help<\/a\s*>/.test(navigation))
        fail(page, "primary navigation must link to Help");
    if (!/<a href="(?:\.\.\/)?support\.html"[^>]*>Contact support<\/a\s*>/.test(body))
        fail(page, "missing Contact support link");
    if (/<(?:meta|title|link)\b/i.test(body)) fail(page, "page metadata must be in head");
    const seenMetadata = new Set();
    for (const match of matchAttrs(html, "meta")) {
        const key = attr(match[0], "name") ?? attr(match[0], "property") ??
            (attr(match[0], "charset") ? "charset" : undefined);
        if (seenMetadata.has(key)) fail(page, "duplicate metadata: " + key);
        seenMetadata.add(key);
    }
    if (matchAttrs(head, "title").length !== 1) fail(page, "expected one title in head");
    if (matchAttrs(head, "link").filter((m) => attr(m[0], "rel") === "canonical").length !== 1)
        fail(page, "expected one canonical in head");
    unique(page, titles, html.match(/<title>([^<]+)<\/title>/i)?.[1], "title");
    unique(page, descriptions, attr(metadata(html, "description") ?? "", "content"), "description");
    const canonicalTag = matchAttrs(html, "link")
        .map((m) => m[0])
        .find((tag) => attr(tag, "rel") === "canonical");
    const canonical = attr(canonicalTag ?? "", "href");
    unique(page, canonicals, canonical, "canonical");
    if (canonical !== pageUrl(page)) fail(page, "canonical does not match its public URL");
    if ([...html.matchAll(/<h1\b/gi)].length !== 1) fail(page, "expected exactly one H1");
    if (!/<html\b[^>]*lang="en-GB"/i.test(html))
        fail(page, "expected British English language declaration");
    if (!html.includes('href="#main"') || !/<main\b[^>]*id="main"/.test(html))
        fail(page, "missing skip link or main target");
    for (const key of [
        "og:title",
        "og:description",
        "og:type",
        "og:url",
        "og:image",
        "og:image:alt",
        "og:image:secure_url",
        "og:image:type",
        "og:image:width",
        "og:image:height",
        "og:site_name",
        "og:locale",
        "twitter:card",
        "twitter:title",
        "twitter:description",
        "twitter:image",
        "twitter:image:alt",
    ]) {
        if (!attr(metadata(html, key) ?? "", "content"))
            fail(page, "missing social metadata: " + key);
    }
    if (attr(metadata(html, "og:url") ?? "", "content") !== canonical)
        fail(page, "social URL does not match canonical");
    const pageTitle = html.match(/<title>([^<]+)<\/title>/i)?.[1];
    for (const key of ["og:title", "twitter:title"])
        if (content(html, key) !== pageTitle) fail(page, key + " does not match page title");
    for (const key of ["og:description", "twitter:description"])
        if (content(html, key) !== content(html, "description"))
            fail(page, key + " does not match page description");
    if (content(html, "twitter:card") !== "summary_large_image")
        fail(page, "expected large-image social card");
    if (content(html, "og:image") !== content(html, "twitter:image") ||
        content(html, "og:image") !== content(html, "og:image:secure_url"))
        fail(page, "social images must agree");
    if (content(html, "og:image:type") !== "image/jpeg" ||
        content(html, "og:image:width") !== "1200" ||
        content(html, "og:image:height") !== "630")
        fail(page, "social image dimensions or type mismatch");
    if (content(html, "og:image:alt") !== content(html, "twitter:image:alt"))
        fail(page, "social image alt text mismatch");
    try {
        const image = new URL(content(html, "og:image"));
        if (image.origin !== "https://fameally.com" ||
            !existsSync(resolve(root, "." + image.pathname)))
            fail(page, "missing or noncanonical social image");
    } catch { fail(page, "invalid social image URL"); }
    const noindex = /noindex/i.test(attr(metadata(html, "robots") ?? "", "content") ?? "");
    if (noindex !== (label(page) === "open/index.html")) fail(page, "unexpected indexing policy");
    const ids = new Set();
    for (const match of html.matchAll(/\bid="([^"]+)"/g)) {
        const id = match[1];
        if (ids.has(id)) fail(page, "duplicate id #" + id);
        ids.add(id);
    }
    for (const tag of matchAttrs(html, "img")) {
        if (attr(tag[0], "alt") === undefined) fail(page, "image missing alt: " + tag[0]);
        if (!attr(tag[0], "width") || !attr(tag[0], "height"))
            fail(page, "image missing dimensions: " + tag[0]);
    }
    for (const tag of [...matchAttrs(html, "img"), ...matchAttrs(html, "source")]) {
        for (const candidate of (attr(tag[0], "srcset") ?? "").split(",").filter(Boolean)) {
            const src = candidate.trim().split(/\s+/)[0];
            if (!existsSync(resolve(dirname(page), src)))
                fail(page, "missing responsive image: " + src);
        }
    }
    if (!/<title>[^<]+<\/title>/i.test(html)) fail(page, "missing title");
    if (!/<meta\s+name="description"/i.test(html)) fail(page, "missing description");
    if (!/<link\s+rel="canonical"/i.test(html) && !/<link[^>]+rel="canonical"/i.test(html))
        fail(page, "missing canonical");
    for (const tag of [
        ...matchAttrs(html, "a"),
        ...matchAttrs(html, "img"),
        ...matchAttrs(html, "script"),
        ...matchAttrs(html, "link"),
    ]) {
        const value = attr(tag[0], "href") ?? attr(tag[0], "src");
        if (!value || /^(https?:|mailto:|tel:|fameally:|data:)/i.test(value)) continue;
        const [pathAndQuery, fragment] = value.split("#");
        const pathname = pathAndQuery.split("?")[0];
        // Hosting serves the Cookbook through the public recipe service.
        if (pathname === "/cookbook/" && !fragment) continue;
        let target = pathname
            ? pathname.startsWith("/")
                ? resolve(root, "." + decodeURIComponent(pathname))
                : resolve(dirname(page), decodeURIComponent(pathname))
            : page;
        const relativeTarget = relative(root, target);
        if (relativeTarget.startsWith("..") || !existsSync(target)) {
            fail(page, "broken local reference: " + value);
            continue;
        }
        if (statSync(target).isDirectory()) target = join(target, "index.html");
        if (!existsSync(target)) {
            fail(page, "missing directory index: " + value);
            continue;
        }
        if (
            fragment &&
            target.endsWith(".html") &&
            !read(target).includes('id="' + decodeURIComponent(fragment) + '"')
        ) {
            fail(page, "broken fragment: " + value);
        }
    }
    const nodes = [];
    for (const block of html.matchAll(
        /<script\s+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi,
    )) {
        try {
            const json = JSON.parse(block[1]);
            nodes.push(...(json["@graph"] ?? [json]));
        } catch (error) {
            fail(page, "invalid JSON-LD: " + error.message);
        }
    }
    const organization = nodes.find((node) => node["@type"] === "Organization");
    if (
        organization?.["@id"] !== "https://enventures.co.uk/#organization" ||
        organization?.name !== "ENVentures LTD" ||
        organization?.legalName !== "ENVentures LTD" ||
        organization?.url !== "https://enventures.co.uk/"
    )
        fail(page, "missing shared publisher entity");
    if (html.includes("https://fameally.com/#organization"))
        fail(page, "obsolete publisher entity");
    if (
        !html.replace(/\s+/g, " ").includes(
            'Fameally is developed by <a href="https://enventures.co.uk/">ENVentures LTD</a>.',
        )
    )
        fail(page, "missing linked developer relationship");
    const isArticle =
        /^(articles|updates|help)\//.test(label(page)) && !label(page).endsWith("/index.html");
    const datedEntity = nodes.find((node) => ["BlogPosting", "Article"].includes(node["@type"])) ??
        nodes.find((node) => ["WebPage", "ContactPage", "CollectionPage"].includes(node["@type"]));
    for (const error of pageDateErrors(html, datedEntity, { requirePublication: isArticle }))
        fail(page, error);
    if (isArticle) {
        if (!content(html, "author") || !content(html, "article:section"))
            fail(page, "missing article author or section metadata");
        if (content(html, "og:type") !== "article") fail(page, "article social type mismatch");
        if ([...html.matchAll(/data-article-share=""/g)].length !== 1 ||
            [...html.matchAll(/data-share-controls=""/g)].length !== 1)
            fail(page, "expected exactly one reusable Share control");
        if ([...html.matchAll(/src="\.\.\/assets\/article-share\.js[^" ]*"/g)].length !== 1)
            fail(page, "missing or duplicate shared article script");
        if (!html.includes('role="status"') || !html.includes('data-share-fallback=""') ||
            !html.includes('value="' + canonical + '"'))
            fail(page, "missing accessible share status or canonical manual-copy fallback");
        const article = nodes.find((node) => ["BlogPosting", "Article"].includes(node["@type"]));
        if (article?.mainEntityOfPage?.["@id"] !== canonical)
            fail(page, "article entity URL mismatch");
        if (article?.publisher?.["@id"] !== organization?.["@id"])
            fail(page, "article publisher mismatch");
        for (const key of ["datePublished", "dateModified"]) {
            if (
                !/^\d{4}-\d{2}-\d{2}$/.test(article?.[key]) ||
                !html.includes(`datetime="${article[key]}"`)
            )
                fail(page, "missing or non-visible article date: " + key);
        }
        const breadcrumbs = nodes.find((node) => node["@type"] === "BreadcrumbList");
        if (breadcrumbs?.itemListElement?.at(-1)?.item !== canonical)
            fail(page, "missing or mismatched breadcrumbs");
        if (label(page).startsWith("help/")) {
            helpPosts.push(canonical);
            if (article?.["@type"] !== "Article") fail(page, "tutorial must use Article structured data");
            if (breadcrumbs?.itemListElement?.[1]?.item !== "https://fameally.com/help/")
                fail(page, "tutorial breadcrumb must link to Help");
        }
        for (const [key, field] of [["article:published_time", "datePublished"], ["article:modified_time", "dateModified"]])
            if (content(html, key) !== article?.[field]) fail(page, "article sharing dates mismatch");
        if (label(page).startsWith("updates/")) {
            updatePosts.push({ url: canonical, date: article?.datePublished });
            if (article?.dateModified < article?.datePublished)
                fail(page, "modification predates publication");
            if (
                attr(metadata(html, "article:published_time") ?? "", "content") !==
                    article?.datePublished ||
                attr(metadata(html, "article:modified_time") ?? "", "content") !==
                    article?.dateModified
            )
                fail(page, "update sharing dates mismatch");
        }
    }
    if (!isArticle && !nodes.some((node) => ["WebPage", "ContactPage", "CollectionPage"].includes(node["@type"])))
        fail(page, "missing page structured data");
    if (
        label(page) === "index.html" &&
        !nodes.some((node) => node["@type"] === "SoftwareApplication")
    )
        fail(page, "missing app entity");
    if (
        ["articles/index.html", "updates/index.html", "resources/index.html", "help/index.html"].includes(
            label(page),
        ) &&
        !nodes.some((node) => node["@type"] === "CollectionPage")
    )
        fail(page, "missing collection entity");
    if (["updates/index.html", "resources/index.html", "help/index.html"].includes(label(page))) {
        const collection = nodes.find((node) => node["@type"] === "CollectionPage");
        if (
            collection?.url !== canonical ||
            collection?.publisher?.["@id"] !== organization?.["@id"]
        )
            fail(page, "collection URL or publisher mismatch");
        const items = collection?.hasPart?.itemListElement ?? [];
        if (!items.length) fail(page, "empty collection");
        for (const [index, item] of items.entries()) {
            if (item.position !== index + 1) fail(page, "non-sequential collection positions");
            const { pathname: path, hash } = new URL(item.url);
            const section = label(page).split("/")[0];
            const expectedHref = path.startsWith("/" + section + "/")
                ? path.slice(section.length + 2)
                : ".." + path;
            if (!html.includes(`href="${expectedHref}${hash}"`))
                fail(page, "collection item missing visible link");
        }
        if (label(page) === "updates/index.html") updateItems = items;
        if (label(page) === "help/index.html") helpItems = items;
    }
    const app = nodes.find((node) => node["@type"] === "SoftwareApplication");
    if (
        app &&
        (app["@id"] !== "https://fameally.com/#app" ||
            app.publisher?.["@id"] !== organization?.["@id"] ||
            app.creator?.["@id"] !== organization?.["@id"] ||
            app.installUrl?.length !== 2 ||
            app.downloadUrl ||
            !app.installUrl?.some((url) => url.includes("id6761440482")) ||
            !app.installUrl?.some((url) => url.includes("id=com.edwardnickless.fameally")))
    )
        fail(page, "inconsistent application identity, publisher or installation links");
}

const helpIndex = join(root, "help/index.html");
if (helpItems.length !== helpPosts.length ||
    new Set(helpItems.map((item) => item.url)).size !== helpItems.length ||
    helpItems.some((item) => !helpPosts.includes(item.url)))
    fail(helpIndex, "help index must list every tutorial exactly once, without unpublished entries");

const updateIndex = join(root, "updates/index.html");
if (
    updateItems.length !== updatePosts.length ||
    new Set(updateItems.map((item) => item.url)).size !== updateItems.length
)
    fail(updateIndex, "update index must list every published post exactly once");
let previousDate = "9999-12-31";
for (const item of updateItems) {
    const post = updatePosts.find((post) => post.url === item.url);
    if (!post || post.date > previousDate)
        fail(updateIndex, "updates must be ordered by descending publication date");
    if (post && !read(updateIndex).includes(`datetime="${post.date}"`))
        fail(updateIndex, "missing visible post date");
    previousDate = post?.date ?? previousDate;
}

const sitemap = read(join(root, "sitemap.xml"));
for (const page of pages) {
    const url = pageUrl(page);
    if (label(page) === "open/index.html") continue;
    if (!sitemap.includes("<loc>" + url + "</loc>")) fail(page, "missing from sitemap");
}
if (sitemap.includes("/open")) fail(join(root, "sitemap.xml"), "/open should not be indexable");
const sitemapUrls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
const expectedUrls = new Set(
    pages.filter((page) => label(page) !== "open/index.html").map(pageUrl),
);
if (new Set(sitemapUrls).size !== sitemapUrls.length)
    fail(join(root, "sitemap.xml"), "duplicate URLs");
for (const url of sitemapUrls)
    if (!expectedUrls.has(url)) fail(join(root, "sitemap.xml"), "non-public URL: " + url);
if (!read(join(root, "robots.txt")).includes("Sitemap: https://fameally.com/sitemap.xml"))
    fail(join(root, "robots.txt"), "missing sitemap reference");

if (failures.length) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
} else {
    console.log(
        "Validated " +
            pages.length +
            " HTML pages: links, fragments, assets, image accessibility, metadata, JSON-LD, and sitemap.",
    );
}
