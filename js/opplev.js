(function () {
  "use strict";

  // ==================================================
  // INNSTILLINGER
  // ==================================================

  const DATA_URL = "data/opplevelsestips.json";

  const CATEGORIES = [
    "Fjellturer",
    "Natur & fjord",
    "Mat & drikke",
    "Aktiviteter",
    "Dagsturer"
  ];

  const TRANSLATIONS = {
    "Fjellturer": "Fjellturar",
    "Aktiviteter": "Aktivitetar",
    "Dagsturer": "Dagsturar",
    "Mer info": "Meir info",
    "Barnevennlig": "Barnevenleg"
  };

  // ==================================================
  // ELEMENTER
  // ==================================================

  const filters = document.getElementById("areaFilters");
  const list = document.getElementById("areaList");
  const empty = document.getElementById("areaEmpty");

  const moreBtn = document.getElementById("moreBtn");
  const morePanel = document.getElementById("morePanel");
  const langBtn = document.getElementById("langBtn");

  let tips = [];
  let activeCategory = "Alle";
  let nynorsk = false;
  let loadFailed = false;

  try {
    nynorsk = localStorage.getItem("lang") === "nn";
  } catch (error) {}

  // ==================================================
  // HJELPEFUNKSJONER
  // ==================================================

  function translate(text) {
    if (!nynorsk) return text;
    return TRANSLATIONS[text] || text;
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined && text !== null) {
      element.textContent = String(text);
    }

    return element;
  }

  function addMeta(container, value) {
    if (!value) return;

    const span = createElement("span", "", value);
    container.appendChild(span);
  }

  function safeUrl(value) {
    if (typeof value !== "string" || !value.trim()) {
      return null;
    }

    try {
      const url = new URL(value);

      if (url.protocol !== "https:") {
        return null;
      }

      return url.href;
    } catch (error) {
      return null;
    }
  }

  function prefersReducedMotion() {
    return window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
  }

  // ==================================================
  // KATEGORIFANER
  // ==================================================

  function centerActiveTab() {
    const activeTab = filters.querySelector(
      '.tab[aria-selected="true"]'
    );

    if (!activeTab) return;

    const targetLeft =
      activeTab.offsetLeft -
      filters.offsetLeft -
      (filters.clientWidth - activeTab.offsetWidth) / 2;

    filters.scrollTo({
      left: targetLeft,
      behavior: prefersReducedMotion() ? "instant" : "smooth"
    });
  }

  function renderFilters() {
    filters.replaceChildren();

    const categories = ["Alle", ...CATEGORIES];

    categories.forEach(category => {
      const button = createElement(
        "button",
        "tab",
        translate(category)
      );

      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute(
        "aria-selected",
        String(category === activeCategory)
      );

      button.addEventListener("click", () => {
        activeCategory = category;

        renderFilters();
        renderTips();
      });

      filters.appendChild(button);
    });

    centerActiveTab();
  }

  // ==================================================
  // OPPLEVELSESKORT
  // ==================================================

  function createCard(tip) {
    const card = createElement("div", "card");

    // ==================================================
    // BILDE
    // ==================================================

    // Bildet vises bare hvis "image" er angitt i JSON.
    if (typeof tip.image === "string" && tip.image.trim()) {
      const image = createElement("img", "tip-image");

      image.src = tip.image.trim();
      image.alt = tip.name;
      image.loading = "lazy";
      image.decoding = "async";

      // Fjern bildet dersom filen ikke finnes
      // eller ikke kan lastes.
      image.addEventListener("error", () => {
        image.remove();
      });

      card.appendChild(image);
    }

    // ==================================================
    // KATEGORI, TITTEL OG BESKRIVELSE
    // ==================================================

    const category = createElement(
      "span",
      "chip",
      translate(tip.category)
    );

    const title = createElement(
      "h3",
      "",
      tip.name
    );

    const description = createElement(
      "p",
      "",
      tip.description || ""
    );

    // ==================================================
    // INFORMASJON OM OPPLEVELSEN
    // ==================================================

    const meta = createElement("div", "meta");

    addMeta(meta, tip.location);
    addMeta(meta, tip.duration);
    addMeta(meta, tip.difficulty);

    if (tip.familyFriendly) {
      addMeta(
        meta,
        translate("Barnevennlig") + ": " + tip.familyFriendly
      );
    }

    addMeta(meta, tip.weather);

    // Vis grønn kategorietikett kun i "Alle"-fanen.
    if (activeCategory === "Alle") {
      card.appendChild(category);
    }

    card.appendChild(title);
    card.appendChild(description);
    card.appendChild(meta);

    // ==================================================
    // LENKE
    // ==================================================

    const url = safeUrl(tip.url);

    if (url) {
      const wrapper = createElement("div");
      wrapper.style.marginTop = "12px";

      const link = createElement(
        "a",
        "btn light",
        translate("Mer info")
      );

      link.href = url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      wrapper.appendChild(link);
      card.appendChild(wrapper);
    }

    return card;
  }

  // ==================================================
  // VIS OPPLEVELSER
  // ==================================================

  function renderTips() {
    list.replaceChildren();

    const visibleTips = tips.filter(tip => {
      return (
        activeCategory === "Alle" ||
        tip.category === activeCategory
      );
    });

    visibleTips.forEach(tip => {
      list.appendChild(createCard(tip));
    });

    // Vis "Tips kommer" bare når valgt fane er tom.
    // Dette gjelder også "Alle" hvis ingen tips finnes.
    empty.hidden = visibleTips.length > 0;

    if (!empty.hidden) {
      const message = empty.querySelector("p");

      if (loadFailed) {
        message.textContent = nynorsk
          ? "Kunne ikkje hente tipsa. Prøv igjen seinare."
          : "Kunne ikke hente tipsene. Prøv igjen senere.";
      } else {
        message.textContent = nynorsk
          ? "[Tips kjem.]"
          : "[Tips kommer.]";
      }
    }
  }

  // ==================================================
  // LES TIPS FRA JSON
  // ==================================================

  async function loadTips() {
    try {
      const response = await fetch(DATA_URL, {
        cache: "no-cache"
      });

      if (!response.ok) {
        throw new Error("Kunne ikke hente tips");
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        throw new Error("Ugyldig dataformat");
      }

      tips = data.filter(tip => {
        return (
          tip &&
          typeof tip === "object" &&
          CATEGORIES.includes(tip.category) &&
          typeof tip.name === "string" &&
          tip.name.trim() !== ""
        );
      });

      loadFailed = false;

    } catch (error) {
      console.error("Feil ved lasting av tips:", error);

      tips = [];
      loadFailed = true;
    }

    renderTips();
  }

  // ==================================================
  // MER-MENY
  // ==================================================

  function closeMore() {
    morePanel.classList.remove("open");
    moreBtn.setAttribute("aria-expanded", "false");
  }

  moreBtn.addEventListener("click", event => {
    event.preventDefault();
    event.stopPropagation();

    const open = morePanel.classList.toggle("open");

    moreBtn.setAttribute(
      "aria-expanded",
      String(open)
    );
  });

  document.addEventListener("click", event => {
    if (!event.target.closest(".more")) {
      closeMore();
    }
  });

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeMore();
    }
  });

  // ==================================================
  // SPRÅK
  // ==================================================

  function applyLanguage() {
    document.querySelectorAll("[data-nn]").forEach(element => {
      if (!element.hasAttribute("data-no")) {
        element.setAttribute(
          "data-no",
          element.textContent
        );
      }

      element.textContent = nynorsk
        ? element.getAttribute("data-nn")
        : element.getAttribute("data-no");
    });

    document.documentElement.lang = nynorsk ? "nn" : "no";

    langBtn.textContent = nynorsk
      ? "Bokmål"
      : "Nynorsk";

    renderFilters();
    renderTips();
  }

  langBtn.addEventListener("click", () => {
    nynorsk = !nynorsk;

    try {
      localStorage.setItem(
        "lang",
        nynorsk ? "nn" : "no"
      );
    } catch (error) {}

    applyLanguage();
  });

  // ==================================================
  // SVEIP MELLOM KATEGORIER
  // ==================================================

  const CATEGORY_ORDER = ["Alle", ...CATEGORIES];
  const opplevView = document.querySelector("main");

  let swipeX = null;
  let swipeY = null;

  opplevView.addEventListener("touchstart", event => {
    const touch = event.changedTouches[0];

    swipeX = touch.clientX;
    swipeY = touch.clientY;
  }, { passive: true });

  opplevView.addEventListener("touchend", event => {
    if (swipeX === null) return;

    const touch = event.changedTouches[0];

    const dx = touch.clientX - swipeX;
    const dy = touch.clientY - swipeY;

    swipeX = null;
    swipeY = null;

    // Ignorer korte sveip og vertikal scrolling.
    if (
      Math.abs(dx) < 60 ||
      Math.abs(dx) < Math.abs(dy) * 1.5
    ) {
      return;
    }

    const currentIndex = CATEGORY_ORDER.indexOf(activeCategory);

    const nextIndex = dx < 0
      ? currentIndex + 1
      : currentIndex - 1;

    // Ikke sveip forbi første eller siste kategori.
    if (nextIndex < 0 || nextIndex >= CATEGORY_ORDER.length) {
      return;
    }

    activeCategory = CATEGORY_ORDER[nextIndex];

    renderFilters();
    renderTips();

    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion() ? "instant" : "smooth"
    });

  }, { passive: true });

  // ==================================================
  // START
  // ==================================================

  applyLanguage();
  loadTips();

})();
