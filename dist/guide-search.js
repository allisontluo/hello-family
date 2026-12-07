(() => {
  const form = document.getElementById("guide-search");
  const query = document.getElementById("guide-query");
  const heading = document.getElementById("guides-title");
  const results = document.getElementById("guide-results");
  const clear = document.getElementById("clear-guide-search");
  const guides = [...document.querySelectorAll(".guide-list details")].map((detail) => ({
    detail,
    terms: normalize(detail.textContent + " " + (detail.dataset.search ?? "")),
  }));

  function normalize(text) {
    return text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  }

  function showMatches() {
    const search = normalize(query.value);
    const words = search ? search.split(" ") : [];
    let matches = 0;

    for (const { detail, terms } of guides) {
      const found = words.every((word) => terms.includes(word));
      detail.hidden = !found;
      if (found) matches += 1;
    }

    clear.hidden = !words.length;
    if (!words.length) {
      results.textContent = "";
    } else if (!matches) {
      results.textContent = "No guides found. Try a different word.";
    } else {
      results.textContent = matches === 1 ? "1 guide found." : `${matches} guides found.`;
    }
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
    query.value = "";
    showMatches();
    heading.focus();
  });

  showMatches();
  form.hidden = false;
})();
