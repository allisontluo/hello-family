(() => {
  const storageKey = "phone-at-your-pace.display.v1";
  const sizes = [90, 100, 115, 130, 150, 175, 200];
  const themes = ["system", "light", "dark"];
  const root = document.documentElement;
  const systemTheme = window.matchMedia("(prefers-color-scheme: dark)");
  const byId = (id) => document.getElementById(id);
  const dialog = byId("display-settings");
  const trigger = byId("open-display");
  const smaller = byId("text-smaller");
  const larger = byId("text-larger");
  const reset = byId("text-reset");
  const radios = byId("theme-options").querySelectorAll("input");
  let preferences = readPreferences();

  function readPreferences() {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(storageKey));
    } catch {
      // The settings still work for the current visit if storage is unavailable.
    }
    return {
      theme: themes.includes(saved?.theme) ? saved.theme : "system",
      size: sizes.includes(saved?.size) ? saved.size : 100,
    };
  }

  function render() {
    const { theme, size } = preferences;
    root.dataset.theme = theme === "system" ? (systemTheme.matches ? "dark" : "light") : theme;
    root.style.fontSize = `calc(var(--base-font-size) * ${size / 100})`;
    for (const radio of radios) radio.checked = radio.value === theme;
    byId("text-size-status").textContent = `${size}% of the usual size`;
    smaller.setAttribute("aria-disabled", String(size === sizes[0]));
    larger.setAttribute("aria-disabled", String(size === sizes.at(-1)));
    reset.setAttribute("aria-disabled", String(size === 100));
  }

  function update(changes) {
    preferences = { ...preferences, ...changes };
    try {
      localStorage.setItem(storageKey, JSON.stringify(preferences));
    } catch {
      // Apply the chosen values even if the browser cannot remember them.
    }
    render();
  }

  function stepSize(direction) {
    const size = sizes[sizes.indexOf(preferences.size) + direction];
    if (size !== undefined) update({ size });
  }

  trigger.addEventListener("click", () => dialog.showModal());
  byId("close-display").addEventListener("click", () => dialog.close());
  byId("theme-options").addEventListener("change", ({ target }) => {
    if (themes.includes(target.value)) update({ theme: target.value });
  });
  smaller.addEventListener("click", () => stepSize(-1));
  larger.addEventListener("click", () => stepSize(1));
  reset.addEventListener("click", () => {
    if (preferences.size !== 100) update({ size: 100 });
  });
  systemTheme.addEventListener("change", render);
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    preferences = readPreferences();
    render();
  });

  render();
  trigger.hidden = false;
})();
