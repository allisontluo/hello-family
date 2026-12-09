(() => {
  const steps = [
    {
      title: "Open FaceTime",
      instruction: "On your iPhone, open FaceTime and tap New Call or New FaceTime.",
      action: "New practice call",
    },
    {
      title: "Pick someone to call",
      instruction: "In FaceTime, type a name, phone number, or email. Here, choose our sample contact, Alex.",
      action: "Choose Alex",
    },
    {
      title: "Start the video call",
      instruction: "After you choose the person, tap FaceTime for video.",
      action: "Start practice video",
    },
    {
      title: "End the call",
      instruction: "Alex has answered. Try the mute and camera buttons, then tap the red End button.",
      action: "End practice call",
      endsCall: true,
    },
  ];
  const complete = steps.length;
  const names = ["Demo A", "Demo B", "Demo C"];
  const storageKey = "hello-family.practice.v1";
  const byId = (id) => document.getElementById(id);
  const profile = byId("profile");
  const profileButton = byId("open-profile");
  const select = byId("profile-name");
  const practiceStep = byId("practice-step");
  const next = byId("practice-next");
  const back = byId("practice-back");
  const indicators = document.querySelectorAll(".progress-track span");

  const practiceVideo = byId("practice-video");
  const mic = byId("practice-mic");
  const camera = byId("practice-camera");
  let muted = false;
  let cameraOff = false;

  function showVideoControls() {
    mic.setAttribute("aria-pressed", String(muted));
    camera.setAttribute("aria-pressed", String(cameraOff));
    byId("practice-device-state").textContent =
      `Practice microphone ${muted ? "muted" : "on"}. Practice camera ${cameraOff ? "off" : "on"}.`;
  }

  mic.addEventListener("click", () => {
    muted = !muted;
    showVideoControls();
  });
  camera.addEventListener("click", () => {
    cameraOff = !cameraOff;
    showVideoControls();
  });

  const accountMode = Boolean(byId("account-start")?.matches?.(".account-start"));
  let guestStep = 0;
  let canSave = true;
  let state = accountMode ? { active: null, profiles: {} } : loadState();

  function loadState() {
    const loaded = { active: null, profiles: {} };
    let raw;
    try {
      raw = localStorage.getItem(storageKey);
      canSave = true;
    } catch {
      canSave = false;
      return loaded;
    }

    let stored;
    try {
      stored = JSON.parse(raw);
    } catch {
      return loaded;
    }
    for (const name of names) {
      const step = stored?.profiles?.[name];
      if (Number.isInteger(step) && step >= 0 && step <= complete) {
        loaded.profiles[name] = step;
      }
    }
    if (names.includes(stored?.active) && Object.hasOwn(loaded.profiles, stored.active)) {
      loaded.active = stored.active;
    }
    return loaded;
  }

  function saveState() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
      canSave = true;
    } catch {
      canSave = false;
    }
  }

  function currentStep() {
    return state.active ? state.profiles[state.active] : guestStep;
  }

  function showStep() {
    const step = currentStep();
    const finished = step === complete;
    byId("practice-progress").textContent = finished ? "4 of 4 steps complete" : `Step ${step + 1} of ${complete}`;
    indicators.forEach((part, index) => part.classList.toggle("filled", index <= step));
    practiceStep.textContent = finished ? "Practice complete" : steps[step].title;
    byId("practice-instruction").textContent = finished
      ? "When you’re ready, use Start a FaceTime call at the top of this page to call someone you know."
      : steps[step].instruction;
    next.textContent = finished ? "Practice again" : steps[step].action;
    next.classList.toggle("end-call", steps[step]?.endsCall === true);
    practiceVideo.hidden = steps[step]?.endsCall !== true;
    if (practiceVideo.hidden) {
      muted = false;
      cameraOff = false;
    }
    showVideoControls();
    back.hidden = step === 0;
    if (!accountMode) byId("practice-save").textContent = progressMessage();
  }

  function progressMessage() {
    if (!canSave) return "This browser can’t save progress. You can keep practicing on this page.";
    if (state.active) return `Progress saved in this browser for ${state.active}.`;
    return "Use Demo sign-in to save your step for next time.";
  }

  function goToStep(step) {
    if (accountMode) {
      guestStep = step;
      window.dispatchEvent(new CustomEvent("practice-checkpoint", { detail: step }));
    } else if (state.active) {
      state.profiles[state.active] = step;
      saveState();
    } else {
      guestStep = step;
    }
    showStep();
    practiceStep.focus();
  }

  function showProfile() {
    const active = Boolean(state.active);
    profileButton.textContent = state.active ?? "Demo sign-in";
    byId("profile-signed-in").hidden = !active;
    byId("profile-signed-out").hidden = active;
    byId("profile-current").textContent = active ? `Signed in as ${state.active}.` : "";

    const existing = names.filter((name) => Object.hasOwn(state.profiles, name));
    byId("profile-existing").hidden = existing.length === 0;
    byId("profile-list").replaceChildren(...existing.map((name) => {
      const button = document.createElement("button");
      button.className = "outline";
      button.type = "button";
      button.textContent = `Sign in as ${name}`;
      button.addEventListener("click", () => activate(name));
      return button;
    }));

    const available = names.filter((name) => !Object.hasOwn(state.profiles, name));
    byId("profile-create").hidden = available.length === 0;
    select.replaceChildren(...available.map((name) => {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = name;
      return option;
    }));

    const message = byId("profile-message");
    message.hidden = canSave;
    message.textContent = canSave ? "" : "Your demo profile is available until this page closes or reloads.";
  }

  function activate(name) {
    state.active = name;
    saveState();
    showStep();
    showProfile();
    byId("profile-sign-out").focus();
  }

  next.addEventListener("click", () => {
    const step = currentStep();
    goToStep(step === complete ? 0 : step + 1);
  });
  back.addEventListener("click", () => goToStep(Math.max(0, currentStep() - 1)));

  if (accountMode) {
    window.addEventListener("practice-restore", (event) => {
      const step = event.detail;
      if (!Number.isInteger(step) || step < 0 || step > complete) return;
      guestStep = step;
      showStep();
      byId("practice-panel").hidden = false;
    });
    return;
  }

  profileButton.addEventListener("click", () => profile.showModal());
  byId("close-profile").addEventListener("click", () => profile.close());
  byId("profile-create").addEventListener("submit", (event) => {
    event.preventDefault();
    const name = select.value;
    if (!names.includes(name) || Object.hasOwn(state.profiles, name)) return;
    state.profiles[name] = guestStep;
    activate(name);
  });
  byId("profile-sign-out").addEventListener("click", () => {
    state.active = null;
    saveState();
    showStep();
    showProfile();
    byId("profile-list").querySelector("button")?.focus();
  });
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    state = loadState();
    showStep();
    showProfile();
    if (profile.open) byId("close-profile").focus();
  });

  showStep();
  showProfile();
  byId("practice-panel").hidden = false;
  profileButton.hidden = false;
})();
