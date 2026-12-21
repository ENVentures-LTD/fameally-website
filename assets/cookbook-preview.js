(() => {
    const list = document.querySelector("[data-cookbook-preview]");
    const status = document.querySelector("[data-cookbook-status]");

    function card(meal) {
        const item = document.createElement("li");
        const heading = document.createElement("h3");
        const link = document.createElement("a");
        const details = document.createElement("p");
        const recipePath = "/cookbook/recipes/" + meal.id + "/";
        item.className = "card cookbook-card";
        link.href = recipePath;
        link.textContent = meal.name;
        heading.append(link);
        if (meal.hasPhoto) {
            const image = document.createElement("img");
            image.src = recipePath + "thumbnail.jpg";
            image.alt = "";
            image.width = 240;
            image.height = 160;
            image.loading = "lazy";
            image.addEventListener("error", () => image.remove(), { once: true });
            item.append(image);
        }
        const servings = meal.servings === 1 ? "serving" : "servings";
        details.textContent = meal.totalTime + " min · " + meal.servings + " " + servings;
        item.append(heading, details);
        if (meal.aiDisclosure) {
            const disclosure = document.createElement("p");
            disclosure.textContent = meal.aiDisclosure;
            item.append(disclosure);
        }
        return item;
    }

    fetch("/cookbook/api/recent", { cache: "no-store", signal: AbortSignal.timeout(7000) })
        .then((response) => {
            if (!response.ok) throw new Error("Cookbook unavailable");
            return response.json();
        })
        .then(({ meals }) => {
            const cards = meals.slice(0, 3).filter((meal) => /^[a-f0-9]{64}$/.test(meal.id)).map(card);
            list.replaceChildren(...cards);
            list.hidden = cards.length === 0;
            if (cards.length === 0) {
                status.hidden = false;
                status.textContent = "There are no public recipes yet.";
            }
        })
        .catch(() => {
            status.hidden = false;
            status.textContent = "Recipes are temporarily unavailable.";
        });
})();
