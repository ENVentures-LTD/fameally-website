(() => {
    const form = document.getElementById("week");
    const days = [...form.querySelectorAll("input")];
    const list = form.querySelector("textarea");
    const output = document.getElementById("print-week");
    const status = document.getElementById("planner-status");
    const items = () => list.value.split("\n").map(item => item.trim()).filter(Boolean);
    const filled = () => days.some(input => input.value.trim()) || items().length;
    const sample = ["Spaghetti bolognese", "Chicken fajitas", "Leftovers", "Pasta bake", "Jacket potatoes", "Dinner out", "Roast chicken"];
    // Use text nodes only. Planner content never enters storage, URLs or event data.
    function buildSheet() {
        const dinners = document.createElement("dl");
        const shopping = document.createElement("ul");
        for (const input of days) {
            const label = document.createElement("dt");
            const value = document.createElement("dd");
            label.textContent = input.labels[0].textContent.trim();
            value.textContent = input.value;
            dinners.append(label, value);
        }
        const heading = document.createElement("h3");
        heading.textContent = "Shopping list";
        for (const line of items()) {
            const item = document.createElement("li");
            item.textContent = "□  " + line;
            shopping.append(item);
        }
        output.replaceChildren(dinners, heading, shopping);
    }

    function validate() {
        const count = items().length;
        list.setCustomValidity(count > 18 ? "Please keep your list to 18 items for printing." : "");
        status.textContent = count + " of 18 shopping items";
    }
    list.addEventListener("input", validate);
    document.getElementById("example").onclick = () => {
        if (filled() && !confirm("Replace your entries with the sample week?")) return;
        days.forEach((input, i) => input.value = sample[i]);
        list.value = "Spaghetti\nMince\nChicken\nTortilla wraps\nRed peppers\nFajita seasoning\nPasta\nChopped tomatoes\nCheddar\nBaking potatoes\nBaked beans\nCarrots\nWashing-up liquid";
        validate();
        days[0].focus();
    };
    form.addEventListener("reset", event => {
        if (filled() && !confirm("Clear all dinners and shopping items?")) {
            event.preventDefault();
            return;
        }
        output.replaceChildren();
        list.setCustomValidity("");
        status.textContent = "Planner cleared.";
        days[0].focus();
    });
    window.addEventListener("beforeprint", buildSheet);
    // A browser can restore form values when it reloads a page.
    if (performance.getEntriesByType("navigation")[0]?.type === "reload") {
        for (const input of [...days, list]) input.value = "";
    }
    form.addEventListener("submit", event => {
        event.preventDefault();
        buildSheet();
        window.print();
    });
    document.getElementById("privacy-note").hidden = false;
    form.hidden = false;
})();
