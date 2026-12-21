(() => {
    const search = document.getElementById("find-guide");
    const count = document.getElementById("match-count");
    const cards = [...document.querySelectorAll("#articles .article-card")];
    function filter() {
        const words = search.value.toLowerCase().trim().split(/\s+/);
        let shown = 0;
        for (const card of cards) {
            const text = card.textContent.toLowerCase();
            card.hidden = !words.every(word => text.includes(word));
            if (!card.hidden) shown++;
        }
        count.textContent = shown ? shown + " of " + cards.length + " guides" :
            "No matching guides. Try a shorter search or clear the box.";
    }
    document.getElementById("guide-filter").hidden = false;
    search.addEventListener("input", filter);
    filter();
})();
