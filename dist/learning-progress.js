const practiceId = "facetime-practice";

export function setupLearningProgress(client, dialog) {
  const byId = (id) => document.getElementById(id);
  const guides = new Map();
  const practiceStatus = byId("practice-save");
  const finishedList = byId("finished-guide-list");
  let account = null;
  let scores = new Map();
  let pending = Promise.resolve();
  let loaded = false;
  let loading = false;
  let failed = false;

  function render() {
    const step = scores.get(practiceId) ?? 0;
    byId("progress-practice").textContent = !loaded ? "Your practice step is unavailable."
      : step === 4 ? "Practice completed."
      : step > 0 ? `You left off at step ${step + 1} of 4.` : "Ready to start.";
    byId("resume-practice").textContent = step > 0 && step < 4 ? "Resume practice" : "Open practice";

    const rows = [];
    for (const [id, { button, label }] of guides) {
      const finished = scores.get(id) === 1;
      button.textContent = finished ? "Undo finished" : "Mark as finished";
      button.setAttribute("aria-label", `${button.textContent}: ${label}`);
      button.disabled = !loaded;
      if (!finished) continue;
      const link = document.createElement("a");
      link.textContent = label;
      link.href = `#${id}`;
      link.addEventListener("click", () => dialog.close());
      const row = document.createElement("li");
      row.append(link);
      rows.push(row);
    }
    finishedList.replaceChildren(...rows);
    byId("progress-guides-status").textContent = loading ? "Loading your progress…"
      : loaded ? `${rows.length} of ${guides.size} guides finished.`
      : "Your progress could not be loaded. Open My progress again to retry.";
    byId("retry-progress").hidden = !failed;
    byId("retry-practice").hidden = !failed;
    byId("practice-loading").hidden = loaded;
    byId("practice-load-status").textContent = failed
      ? "Your practice step could not be loaded."
      : "Loading your practice step…";
  }

  async function load() {
    if (!account || loading || loaded) return;
    const owner = account;
    loading = true;
    failed = false;
    render();
    try {
      const { data, error } = await client.from("learning_progress").select("lesson_id, step");
      if (error) throw error;
      if (owner !== account) return;
      scores = new Map(data.map(({ lesson_id, step }) => [lesson_id, step]));
      loaded = true;
      practiceStatus.textContent = "Your practice step saves to your account.";
      window.dispatchEvent(new CustomEvent("practice-restore", { detail: scores.get(practiceId) ?? 0 }));
    } catch {
      if (owner === account) failed = true;
    } finally {
      if (owner === account) {
        loading = false;
        render();
      }
    }
  }

  function save(id, step, status) {
    if (!account || !loaded) return;
    const owner = account;
    status.textContent = "Saving…";
    pending = pending.then(async () => {
      if (owner !== account) return;
      try {
        const { error } = await client.from("learning_progress").upsert({
          account_id: owner,
          lesson_id: id,
          step,
        });
        if (error) throw error;
        if (owner !== account) return;
        scores.set(id, step);
        render();
        status.textContent = id === practiceId ? "Practice step saved." : step === 1
          ? "Guide marked as finished." : "Guide marked as unfinished.";
      } catch {
        if (owner !== account) return;
        status.textContent = id === practiceId ? "This step was not saved. Try moving to the next or previous step."
          : "The change could not be saved. Try again.";
      }
    });
    return pending;
  }

  window.addEventListener("practice-checkpoint", (event) => {
    void save(practiceId, event.detail, practiceStatus);
  });
  byId("resume-practice").addEventListener("click", () => dialog.close());
  for (const id of ["retry-progress", "retry-practice"]) {
    byId(id).addEventListener("click", () => { void load(); });
  }

  return {
    addGuide(id, label, slot) {
      const actions = document.createElement("div");
      actions.className = "guide-progress";
      const button = document.createElement("button");
      button.type = "button";
      button.className = "outline";
      button.textContent = "Mark as finished";
      button.disabled = true;
      const status = document.createElement("div");
      status.setAttribute("role", "status");
      button.addEventListener("click", async () => {
        if (button.disabled) return;
        button.disabled = true;
        await save(id, scores.get(id) === 1 ? 0 : 1, status);
        button.disabled = !loaded;
      });
      actions.append(button, status);
      slot.append(actions);
      guides.set(id, { label, button, status });
    },
    setAccount(id) {
      if (account === id) return;
      account = id;
      scores = new Map();
      loaded = false;
      loading = false;
      failed = false;
      byId("practice-panel").hidden = true;
      for (const { status } of guides.values()) status.textContent = "";
      render();
      void load();
    },
    retry() {
      void load();
    },
    finishSaving() {
      return pending;
    },
  };
}
