(() => {
  const form = document.getElementById("guide-search");
  const query = document.getElementById("guide-query");
  const heading = document.getElementById("guides-title");
  const results = document.getElementById("guide-results");
  const guideList = document.querySelector(".guide-list");
  const titleLinks = new Map([...document.querySelectorAll(".guide-titles a")].map((link) => [link.hash, link]));
  const clear = document.getElementById("clear-guide-search");
  const filler = new Set(["a", "an", "can", "do", "how", "i", "my", "the", "to", "you"]);
  const guides = [...document.querySelectorAll(".guide-list [data-search]")].map((guide) => ({
    guide,
    terms: normalize(guide.textContent + " " + (guide.dataset.search ?? "")),
  }));

  function normalize(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function showMatches() {
    const search = normalize(query.value);
    const words = search.split(" ").filter((word) => word && !filler.has(word));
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
    showMatches();
    if (window.location.hash !== "#guides") window.location.hash = "guides";
    heading.focus();
  });

  query.addEventListener("input", () => {
    if (!query.value) showMatches();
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
