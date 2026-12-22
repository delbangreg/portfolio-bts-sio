const supportsPointerTilt = window.matchMedia(
    "(hover: hover) and (pointer: fine)"
).matches;
const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
).matches;

if (supportsPointerTilt && !prefersReducedMotion) {
    document.querySelectorAll(
        ".realisation-card[data-tilt], .cv-flip-card[data-tilt]"
    ).forEach((card) => {
        card.addEventListener("pointermove", (event) => {
            if (event.pointerType !== "mouse") {
                return;
            }

            const bounds = card.getBoundingClientRect();
            const horizontalPosition = (event.clientX - bounds.left) / bounds.width;
            const verticalPosition = (event.clientY - bounds.top) / bounds.height;

            card.style.setProperty(
                "--tilt-x",
                `${(0.5 - verticalPosition) * 8}deg`
            );
            card.style.setProperty(
                "--tilt-y",
                `${(horizontalPosition - 0.5) * 8}deg`
            );
        });

        card.addEventListener("pointerleave", () => {
            card.style.setProperty("--tilt-x", "0deg");
            card.style.setProperty("--tilt-y", "0deg");
        });
    });
}

document.querySelectorAll(".cv-flip-card").forEach((card) => {
    const front = card.querySelector(".cv-flip-front");
    const back = card.querySelector(".cv-flip-back");
    const returnButton = card.querySelector(".cv-flip-return");

    function setFlipped(flipped) {
        card.classList.toggle("is-flipped", flipped);
        front.setAttribute("aria-expanded", String(flipped));
        back.setAttribute("aria-hidden", String(!flipped));
        back.inert = !flipped;
    }

    front.addEventListener("click", () => {
        setFlipped(true);
        returnButton.focus();
    });

    returnButton.addEventListener("click", () => {
        setFlipped(false);
        front.focus();
    });
});

const realisationGrids = document.querySelectorAll(".realisation-grid");

function equalizeRealisationRows() {
    realisationGrids.forEach((grid) => {
        const cards = [...grid.querySelectorAll(".realisation-card")];
        cards.forEach((card) => {
            card.style.minHeight = "";
        });

        const rows = new Map();
        cards.forEach((card) => {
            const rowTop = card.offsetTop;
            const row = rows.get(rowTop) || [];
            row.push(card);
            rows.set(rowTop, row);
        });

        rows.forEach((row) => {
            const rowHeight = Math.max(
                ...row.map((card) =>
                    card.querySelector(".realisation-card-summary").offsetHeight
                )
            );
            row.forEach((card) => {
                card.style.minHeight = `${rowHeight}px`;
            });
        });
    });
}

equalizeRealisationRows();
window.addEventListener("resize", equalizeRealisationRows);

const newsList = document.getElementById("news-list");

if (newsList) {
    const categoryFilter = document.getElementById("news-category");
    const newsStatus = document.getElementById("news-status");
    const lastUpdated = document.getElementById("news-last-updated");
    const dateFormatter = new Intl.DateTimeFormat("fr-FR", {
        dateStyle: "long",
        timeStyle: "short"
    });
    let articles = [];

    function validateArticleUrl(value) {
        if (typeof value !== "string") {
            return null;
        }

        try {
            const url = new URL(value);
            if (
                (url.protocol === "https:" || url.protocol === "http:") &&
                !url.username &&
                !url.password
            ) {
                return url.href;
            }
        } catch {
            return null;
        }

        return null;
    }

    function createNewsCard(article) {
        const card = document.createElement("article");
        card.className = "news-card";

        const title = document.createElement("h3");
        title.className = "news-card-title";
        title.textContent = article.titre;

        const summary = document.createElement("p");
        summary.className = "news-card-summary";
        summary.textContent = article.sous_titre || "Résumé non disponible.";

        const metadata = document.createElement("div");
        metadata.className = "news-card-metadata";

        const category = document.createElement("span");
        category.className = "news-category-tag";
        category.textContent = article.categorie || "Non classée";

        const source = document.createElement("span");
        source.className = "news-source";
        source.textContent = article.source || "Source inconnue";

        const date = document.createElement("time");
        date.className = "news-date";
        if (article.parsedDate) {
            date.dateTime = article.parsedDate.toISOString();
            date.textContent = dateFormatter.format(article.parsedDate);
        } else {
            date.textContent = "Date non précisée";
        }

        const link = document.createElement("a");
        link.className = "news-link";
        link.href = article.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";

        const arrow = document.createElement("span");
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "↗ ";
        link.append(arrow, document.createTextNode("Lire la suite"));

        metadata.append(category, source, date);
        card.append(title, summary, metadata, link);
        return card;
    }

    function renderNews() {
        const selectedCategory = categoryFilter.value;
        const visibleArticles = articles.filter((article) =>
            selectedCategory === "all" ||
            article.categorie === selectedCategory
        );
        const fragment = document.createDocumentFragment();

        visibleArticles.forEach((article) => {
            fragment.append(createNewsCard(article));
        });

        newsList.replaceChildren(fragment);

        if (visibleArticles.length === 0) {
            newsStatus.textContent = articles.length
                ? "Aucune actualité ne correspond à cette catégorie."
                : "Aucune actualité disponible pour le moment.";
            return;
        }

        newsStatus.textContent =
            `${visibleArticles.length} actualité(s) affichée(s), triée(s) de la plus récente à la plus ancienne.`;
    }

    async function loadNews() {
        try {
            const response = await fetch("data/actualites.json", {
                cache: "no-cache"
            });
            if (!response.ok) {
                throw new Error(`Réponse HTTP ${response.status}`);
            }

            const data = await response.json();
            if (!data || !Array.isArray(data.actualites)) {
                throw new Error("Le format du fichier actualites.json est invalide.");
            }

            const validArticles = data.actualites
                .filter((article) =>
                    article &&
                    typeof article.titre === "string" &&
                    article.titre.trim()
                )
                .map((article) => {
                    const parsedDate = typeof article.date === "string"
                        ? new Date(article.date)
                        : null;

                    return {
                        titre: article.titre.trim(),
                        sous_titre: typeof article.sous_titre === "string"
                            ? article.sous_titre
                            : "",
                        categorie: typeof article.categorie === "string"
                            ? article.categorie.trim()
                            : "",
                        source: typeof article.source === "string"
                            ? article.source.trim()
                            : "",
                        date: article.date,
                        parsedDate: parsedDate && !Number.isNaN(parsedDate.getTime())
                            ? parsedDate
                            : null,
                        url: validateArticleUrl(article.url)
                    };
                })
                .filter((article) => article.url)
                .sort((first, second) =>
                    (second.parsedDate?.getTime() || 0) -
                    (first.parsedDate?.getTime() || 0)
                );

            const updatedDate = typeof data.derniere_mise_a_jour === "string"
                ? new Date(data.derniere_mise_a_jour)
                : null;
            lastUpdated.textContent = updatedDate && !Number.isNaN(updatedDate.getTime())
                ? dateFormatter.format(updatedDate)
                : "date non renseignée";

            articles = validArticles;
            const categories = [...new Set(
                articles.map((article) => article.categorie).filter(Boolean)
            )].sort((first, second) => first.localeCompare(second, "fr"));

            categories.forEach((category) => {
                categoryFilter.add(new Option(category, category));
            });

            renderNews();
        } catch (error) {
            console.error("Impossible de charger les actualités :", error);
            lastUpdated.textContent = "indisponible";
            newsList.replaceChildren();
            newsStatus.textContent =
                "Impossible de charger les actualités. Vérifie que le site est servi en HTTP et que data/actualites.json est accessible.";
        }
    }

    categoryFilter.addEventListener("change", renderNews);
    loadNews();
}