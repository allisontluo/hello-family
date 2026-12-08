(() => {
  const bar = document.getElementById("section-bar");
  const nav = bar.querySelector(".site-nav");
  const root = document.documentElement;
  const sections = [...nav.querySelectorAll(".nav")].map((link) => ({
    link,
    target: document.querySelector(link.hash),
  }));
  let currentLink;
  let readingLine = 0;
  let scheduled = false;

  function updateCurrentSection() {
    scheduled = false;
    let current = sections[0];

    for (const section of sections) {
      if (section.target.getBoundingClientRect().top > readingLine) break;
      current = section;
    }

    // On taller screens the last section may never reach the reading line.
    const maxScroll = root.scrollHeight - window.innerHeight;
    if (maxScroll > 0 && window.scrollY >= maxScroll - 2) {
      current = sections.at(-1);
    }

    if (currentLink === current.link) return;
    currentLink?.removeAttribute("aria-current");
    currentLink = current.link;
    currentLink.setAttribute("aria-current", "location");
  }

  function scheduleUpdate() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updateCurrentSection);
  }

  function measureBar() {
    const bounds = bar.getBoundingClientRect();
    const navOffset = nav.getBoundingClientRect().top - bounds.top;
    root.style.setProperty("--section-nav-offset", `${navOffset}px`);
    const visibleHeight = bounds.height + parseFloat(window.getComputedStyle(bar).top);
    root.style.setProperty("--section-bar-height", `${visibleHeight}px`);
    readingLine = visibleHeight + parseFloat(window.getComputedStyle(root).fontSize) / 2 + 2;
    scheduleUpdate();
  }

  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("hashchange", scheduleUpdate);
  window.addEventListener("pageshow", measureBar);
  window.addEventListener("resize", measureBar);
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(measureBar).observe(bar);
  }
  measureBar();
})();
