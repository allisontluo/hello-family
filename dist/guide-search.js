(() => {
  const form = document.getElementById("guide-search");
  const query = document.getElementById("guide-query");
  const heading = document.getElementById("guides-title");
  const results = document.getElementById("guide-results");
  const guideList = document.querySelector(".guide-list");
  const titleLinks = new Map([...document.querySelectorAll(".guide-titles a")].map((link) => [link.hash, link]));
  const clear = document.getElementById("clear-guide-search");
  const suggestions = document.getElementById("guide-suggestions");
  const suggestionStatus = document.getElementById("guide-suggestion-status");
  const filler = new Set(["a", "an", "can", "do", "how", "i", "my", "the", "to", "you"]);
  const guides = [...document.querySelectorAll(".guide-list [data-search]")].map((guide) => ({
    guide,
    terms: normalize(guide.textContent + " " + (guide.dataset.search ?? "")),
  }));
  const topics = [
    { label: "Start a FaceTime call", href: "#call-section", terms: "video call facetime ring phone" },
    { label: "Practice a FaceTime call", href: "#practice", terms: "practice video call facetime pretend simulation" },
    ...guides.map(({ guide }) => {
      const label = guide.querySelector?.("span")?.textContent?.trim();
      return {
        label,
        href: guide.getAttribute?.("href") ?? `#${guide.id}`,
        terms: normalize(`${label ?? ""} ${guide.dataset.search ?? ""}`),
      };
    }),
    { label: "Medication reminders", href: "#reminders", terms: "medicine medication pills alerts notifications reminder health" },
  ];

  function normalize(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function searchWords() {
    return normalize(query.value).split(" ").filter((word) => word && !filler.has(word));
  }

  function closeSuggestions() {
    suggestions.hidden = true;
    suggestionStatus.textContent = "";
  }

  function showSuggestions() {
    const words = searchWords();
    if (!words.length) {
      closeSuggestions();
      return;
    }
    const matches = topics.filter(({ label, terms }) => label && words.every((word) => terms.includes(word)));
    suggestions.replaceChildren(...matches.map(({ label, href }) => {
      const link = document.createElement("a");
      link.href = href;
      link.textContent = label;
      const item = document.createElement("li");
      item.append(link);
      return item;
    }));
    suggestions.hidden = !matches.length;
    suggestionStatus.textContent = matches.length ? `${matches.length} matching ${matches.length === 1 ? "topic" : "topics"}.` : "No matching topics.";
  }

  function showMatches() {
    const words = searchWords();
    let matches = 0;

    for (const { guide, terms } of guides) {
      const found = words.every((word) => terms.includes(word));
      guide.hidden = !found;
      if (found) matches += 1;
    }

    if (guideList) guideList.scrollTop = 0;
    clear.hidden = !words.length;
    if (!words.length) {
      results.textContent = "";
    } else if (!matches) {
      results.textContent = "No guides found. Try a different word.";
    } else {
      results.textContent = matches === 1 ? "1 guide found." : `${matches} guides found.`;
    }
  }

  function resetSearch() {
    query.value = "";
    closeSuggestions();
    showMatches();
  }

  function markTitle(guide) {
    for (const [hash, link] of titleLinks) {
      if (hash === `#${guide.id}`) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function openLinkedGuide() {
    if (document.body?.hasAttribute("data-account-locked")) return;
    const match = guides.find(({ guide }) => guide.id && `#${guide.id}` === window.location.hash);
    if (!match) return;
    if (match.guide.hidden) resetSearch();
    match.guide.open = true;
    markTitle(match.guide);
    heading.scrollIntoView({ block: "start" });
    guideList.scrollTop += match.guide.getBoundingClientRect().top - guideList.getBoundingClientRect().top - guideList.clientTop;
    match.guide.querySelector("summary").focus({ preventScroll: true });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    closeSuggestions();
    showMatches();
    if (window.location.hash !== "#guides") window.location.hash = "guides";
    heading.focus();
  });

  query.addEventListener("input", () => {
    showSuggestions();
    if (!query.value) showMatches();
  });
  query.addEventListener("focus", showSuggestions);
  form.addEventListener("focusout", (event) => {
    if (!form.contains(event.relatedTarget)) closeSuggestions();
  });
  form.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || suggestions.hidden) return;
    event.preventDefault();
    query.focus();
    closeSuggestions();
  });
  suggestions.addEventListener("click", (event) => {
    const link = event.target.closest("a");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    closeSuggestions();
    if (link.hash === window.location.hash) openLinkedGuide();
  });

  clear.addEventListener("click", () => {
    resetSearch();
    heading.focus();
  });

  for (const link of document.querySelectorAll('a[href="#guides"]')) {
    link.addEventListener("click", resetSearch);
  }
  guideList.addEventListener("toggle", (event) => {
    const guide = event.target;
    if (!guide.matches("details[data-search]")) return;
    if (guide.open) markTitle(guide);
    else titleLinks.get(`#${guide.id}`)?.removeAttribute("aria-current");
  }, true);
  for (const link of document.querySelectorAll(".topic-link, .nav-dropdown a, .guide-titles a")) {
    link.addEventListener("click", () => {
      if (link.hash === window.location.hash) openLinkedGuide();
    });
  }
  document.getElementById("saved-guide-list")?.addEventListener("click", (event) => {
    if (event.target.closest(".saved-guide-link")?.hash === window.location.hash) openLinkedGuide();
  });
  window.addEventListener("hashchange", openLinkedGuide);
  window.addEventListener("account-unlocked", openLinkedGuide);
  showMatches();
  form.hidden = false;
  openLinkedGuide();
})();
