(() => {
  let expanded;

  function show(entry) {
    if (entry === expanded) return;
    if (expanded) {
      expanded.list.hidden = true;
      expanded.link.setAttribute("aria-expanded", "false");
    }
    expanded = entry;
    if (expanded) {
      expanded.list.hidden = false;
      expanded.link.setAttribute("aria-expanded", "true");
    }
  }

  for (const group of document.querySelectorAll(".nav-group")) {
    const link = group.querySelector(".nav");
    const list = group.querySelector(".nav-dropdown");
    const entry = { group, link, list };
    link.setAttribute("aria-expanded", "false");
    link.setAttribute("aria-controls", list.id);

    group.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse") show(entry);
    });
    group.addEventListener("pointerleave", () => {
      const focus = document.activeElement;
      if (expanded === entry && !(group.contains(focus) && focus.matches(":focus-visible"))) show();
    });
    group.addEventListener("focusin", (event) => {
      if (event.target.matches(":focus-visible")) show(entry);
    });
    group.addEventListener("focusout", (event) => {
      if (expanded === entry && !group.contains(event.relatedTarget) && !group.matches(":hover")) show();
    });
    group.addEventListener("click", (event) => {
      const destination = event.target.closest("a");
      if (!destination) return;
      const target = document.getElementById(destination.hash.slice(1));
      if (target?.matches("details") && !target.hidden) target.open = true;
      show();
    });
  }

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !expanded) return;
    if (expanded.list.contains(document.activeElement)) expanded.link.focus();
    show();
  });
})();
