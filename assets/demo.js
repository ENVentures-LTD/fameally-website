(() => {
    const demo = document.getElementById("sample");
    const panels = [...demo.querySelectorAll("[data-step]")];
    const progress = demo.querySelectorAll(".demo-progress li");
    const meals = {
        fajitas: ["Tortilla wraps", "Chicken", "Red peppers", "Fajita seasoning"],
        potatoes: ["Baking potatoes", "Baked beans", "Cheddar"],
        pasta: ["Pasta", "Chopped tomatoes", "Red peppers", "Cheddar"],
    };
    const cupboard = document.getElementById("cupboard");
    const shopper = document.getElementById("shopper");
    const extra = document.getElementById("extra");
    const stocked = new Set();
    const bought = new Set();
    let step = 0;

    function checklist(container, items, checked) {
        container.replaceChildren();
        for (const item of items) {
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.checked = checked.has(item);
            input.addEventListener("change", () => {
                if (input.checked) checked.add(item);
                else checked.delete(item);
            });
            label.append(input, item);
            container.append(label);
        }
    }

    function remaining() {
        const count = shopper.querySelectorAll("input:not(:checked)").length;
        document.getElementById("remaining").textContent = count
            ? count + (count === 1 ? " item left." : " items left.")
            : shopper.childElementCount ? "All done. Both shoppers see a finished list." : "You have everything you need.";
    }

    function show(next) {
        const ingredients = meals[demo.querySelector("input[name=dinner]:checked").value];
        if (next === 1) checklist(cupboard, ingredients, stocked);
        if (next === 2) {
            const needed = ingredients.filter(item => !stocked.has(item));
            if (extra.checked) needed.push("Washing-up liquid");
            checklist(shopper, needed, bought);
            remaining();
        }
        panels[step].hidden = true;
        progress[step].removeAttribute("aria-current");
        step = next;
        panels[step].hidden = false;
        progress[step].setAttribute("aria-current", "step");
        const target = panels[step].querySelector("h3, input:checked");
        if (target.tagName === "H3") target.tabIndex = -1;
        target.focus();
    }

    shopper.addEventListener("change", remaining);
    demo.querySelectorAll("[data-next]").forEach(button => button.onclick = () => show(step + 1));
    demo.querySelectorAll("[data-back]").forEach(button => button.onclick = () => show(step - 1));
    document.getElementById("restart").onclick = () => {
        stocked.clear();
        bought.clear();
        extra.checked = true;
        demo.querySelector("input[name=dinner]").checked = true;
        show(0);
    };
    demo.hidden = false;
})();
