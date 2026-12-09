import { accountConfig } from "./account-config.js";

if (accountConfig.url && accountConfig.publishableKey) {
  enableAccounts().catch(() => {
    const trigger = document.getElementById("open-account");
    trigger.hidden = false;
    trigger.addEventListener("click", () => {
      const dialog = document.getElementById("account-dialog");
      document.getElementById("account-form").hidden = true;
      document.getElementById("account-options").hidden = true;
      document.getElementById("account-intro").hidden = true;
      document.getElementById("account-error").textContent =
        "Accounts are unavailable right now. You can still use all the guides.";
      dialog.showModal();
    });
    document.getElementById("close-account").addEventListener("click", () => {
      document.getElementById("account-dialog").close();
    });
  });
}

async function loadClient() {
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js";
  script.integrity = "sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV";
  script.crossOrigin = "anonymous";
  await new Promise((resolve, reject) => {
    script.onload = resolve;
    script.onerror = reject;
    document.head.append(script);
  });
  return window.supabase.createClient(accountConfig.url, accountConfig.publishableKey, {
    auth: { flowType: "pkce", persistSession: true, detectSessionInUrl: true },
  });
}

async function enableAccounts() {
  const client = await loadClient();
  const byId = (id) => document.getElementById(id);
  const trigger = byId("open-account");
  const dialog = byId("account-dialog");
  const form = byId("account-form");
  const email = byId("account-email");
  const password = byId("account-password");
  const submit = byId("account-submit");
  const error = byId("account-error");
  const status = byId("account-status");
  const savedList = byId("saved-guide-list");
  const library = new Map();
  let session = null;
  let mode = "signin";
  let saved = new Set();
  let canSave = false;
  let pending = false;
  let loadNumber = 0;

  const modes = {
    signin: ["Sign in", "Sign in"],
    signup: ["Create an account", "Create account"],
    recover: ["Reset your password", "Send reset link"],
    newPassword: ["Choose a new password", "Save new password"],
  };
  const redirect = (recovery = false) => {
    const url = new URL(window.location.pathname, window.location.origin);
    if (recovery) url.searchParams.set("account", "recover");
    return url.href;
  };

  function selectMode(next, focus = true) {
    mode = next;
    status.textContent = "";
    error.textContent = "";
    password.value = "";
    const newPassword = mode === "newPassword";
    const recovering = mode === "recover";
    const creating = mode === "signup" || newPassword;
    byId("account-email-field").hidden = newPassword;
    byId("account-password-field").hidden = recovering;
    byId("account-password-help").hidden = !creating;
    password.setAttribute("aria-describedby", "account-password-help");
    email.required = !newPassword;
    password.required = !recovering;
    password.minLength = creating ? 12 : 0;
    password.autocomplete = creating ? "new-password" : "current-password";
    byId("account-create").hidden = mode !== "signin";
    byId("account-recover").hidden = mode !== "signin";
    byId("account-back").hidden = mode === "signin" || newPassword;
    submit.textContent = modes[mode][1];
    showAccount(focus);
  }

  function showAccount(focus = false) {
    const signedIn = session && mode !== "newPassword";
    trigger.textContent = signedIn ? "My account" : "Sign in";
    byId("account-title").textContent = signedIn ? "My account" : modes[mode][0];
    byId("account-intro").hidden = mode === "newPassword";
    form.hidden = Boolean(signedIn);
    byId("account-options").hidden = Boolean(signedIn) || mode === "newPassword";
    byId("saved-account").hidden = !signedIn;
    byId("account-identity").textContent = signedIn ? `Signed in as ${session.user.email}` : "";
    if (focus && dialog.open) {
      (signedIn ? byId("close-account") : mode === "newPassword" ? password : email).focus();
    }
  }

  function showSaved() {
    const signedIn = session && mode !== "newPassword";
    const entries = [];
    for (const [id, item] of library) {
      const isSaved = saved.has(id);
      item.button.textContent = isSaved ? "Remove saved guide" : "Save guide";
      item.button.setAttribute("aria-label", `${item.button.textContent}: ${item.label}`);
      if (signedIn && isSaved) {
        const link = document.createElement("a");
        link.textContent = item.label;
        link.href = `#${id}`;
        link.addEventListener("click", () => dialog.close());
        link.className = "saved-guide-link";
        const row = document.createElement("li");
        row.append(link);
        entries.push(row);
      }
    }
    savedList.replaceChildren(...entries);
    byId("account-empty").textContent = entries.length
      ? ""
      : canSave ? "Open any guide and choose Save guide." : "Your saved guides could not be loaded yet.";
  }

  async function readSaved() {
    const request = ++loadNumber;
    const account = session?.user.id;
    if (mode === "newPassword" || !account) return;
    try {
      const { data, error: failure } = await client.from("saved_guides").select("guide_id");
      if (request !== loadNumber || account !== session?.user.id) return;
      canSave = !failure;
      if (canSave) saved = new Set(data.map((row) => row.guide_id));
    } catch {
      if (request !== loadNumber || account !== session?.user.id) return;
      canSave = false;
    }
    showSaved();
  }

  function openAccount() {
    if (!dialog.open) dialog.showModal();
    showAccount(true);
    if (session) void readSaved();
  }

  async function toggleGuide(id, button, result) {
    if (!session || mode === "newPassword") {
      openAccount();
      if (mode !== "newPassword") status.textContent = "Sign in or create an account to save this guide.";
      return;
    }
    if (!canSave) {
      await readSaved();
      if (!canSave || !session) {
        result.textContent = "Could not connect to your saved guides. Try again.";
        return;
      }
    }
    const account = session.user.id;
    const removing = saved.has(id);
    button.disabled = true;
    result.textContent = "";
    try {
      const table = client.from("saved_guides");
      const { error: failure } = removing
        ? await table.delete().eq("guide_id", id)
        : await table.insert({ guide_id: id });
      if (account !== session?.user.id) return;
      if (failure && (removing || failure.code !== "23505")) throw failure;
      if (removing) saved.delete(id);
      else saved.add(id);
      showSaved();
      result.textContent = removing ? "Guide removed." : "Guide saved to your account.";
    } catch {
      if (account === session?.user.id) result.textContent = "That change could not be saved. Try again.";
    } finally {
      button.disabled = false;
    }
  }

  function addSaveButton(id, label, slot) {
    const button = document.createElement("button");
    button.className = "outline save-guide";
    button.type = "button";
    const result = document.createElement("p");
    result.setAttribute("role", "status");
    result.className = "save-guide-status";
    button.addEventListener("click", () => toggleGuide(id, button, result));
    slot.append(button, result);
    library.set(id, { label, button, result });
  }

  for (const guide of document.querySelectorAll(".guide-list details[id]")) {
    addSaveButton(guide.id, guide.querySelector("summary span").textContent, guide.querySelector(".steps"));
  }
  addSaveButton("face-help", "How to use FaceTime", byId("save-facetime-slot"));

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending || !form.reportValidity()) return;
    pending = true;
    submit.disabled = true;
    const submittedMode = mode;
    const address = email.value.trim();
    const secret = password.value;
    password.value = "";
    error.textContent = "";
    status.textContent = "Working…";
    try {
      if (submittedMode === "recover") {
        const { error: failure } = await client.auth.resetPasswordForEmail(address, { redirectTo: redirect(true) });
        if (failure && failure.status !== 429) throw failure;
        status.textContent = "If your email has an account, look for a reset link. Open it in this browser.";
      } else if (submittedMode === "newPassword") {
        const { error: failure } = await client.auth.updateUser({ password: secret });
        if (failure) throw failure;
        selectMode("signin");
        status.textContent = "Your password was updated.";
      } else if (submittedMode === "signup") {
        const { error: failure } = await client.auth.signUp({
          email: address, password: secret, options: { emailRedirectTo: redirect() },
        });
        if (failure) throw failure;
        selectMode("signin");
        status.textContent = "Check your email for a confirmation link before signing in.";
      } else {
        const { error: failure } = await client.auth.signInWithPassword({ email: address, password: secret });
        if (failure) throw failure;
        status.textContent = "";
      }
    } catch {
      status.textContent = "";
      error.textContent = {
        signin: "Could not sign in. Check your email and password, or choose Forgot password.",
        signup: "Could not create the account. Check your email and password, then try again.",
        recover: "Could not request a reset link. Try again in a moment.",
        newPassword: "Could not save the new password. Use at least 12 characters, or request a fresh link.",
      }[submittedMode];
    } finally {
      pending = false;
      submit.disabled = false;
    }
  });

  trigger.addEventListener("click", openAccount);
  byId("close-account").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => { password.value = ""; });
  byId("account-create").addEventListener("click", () => selectMode("signup"));
  byId("account-recover").addEventListener("click", () => selectMode("recover"));
  byId("account-back").addEventListener("click", () => selectMode("signin"));
  byId("account-sign-out").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      const { error: failure } = await client.auth.signOut({ scope: "local" });
      if (failure) throw failure;
    } catch {
      error.textContent = "Could not sign out. Reconnect to the internet and try again.";
    } finally {
      button.disabled = false;
    }
  });

  const attemptedRecovery = new URLSearchParams(location.search).get("account") === "recover";
  client.auth.onAuthStateChange((event, nextSession) => {
    const accountChanged = session?.user.id !== nextSession?.user.id;
    session = nextSession;
    if (accountChanged) {
      loadNumber += 1;
      saved = new Set();
      canSave = false;
      for (const item of library.values()) item.result.textContent = "";
    }
    if (event === "PASSWORD_RECOVERY") {
      selectMode("newPassword");
      history.replaceState(null, "", location.pathname);
      openAccount();
    } else if (event === "SIGNED_OUT") {
      form.reset();
      selectMode("signin");
    } else {
      showAccount(accountChanged);
      if (event === "INITIAL_SESSION" && attemptedRecovery && mode !== "newPassword") {
        history.replaceState(null, "", location.pathname);
        if (!session) {
          selectMode("recover");
          openAccount();
          error.textContent = "This reset link could not be opened. Ask for a new link and use the same browser.";
        }
      }
    }
    showSaved();
    if (session && mode !== "newPassword") window.setTimeout(readSaved, 0);
  });
  showAccount();
  showSaved();
  trigger.hidden = false;
}
