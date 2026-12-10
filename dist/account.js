import { accountConfig } from "./account-config.js";

import { setupLearningProgress } from "./learning-progress.js";
import { setupUsernameAccounts } from "./username-accounts.js";

enableAccounts().catch(() => {
  document.getElementById("account-loading").textContent = "Sign-in is temporarily unavailable.";
  const retry = document.getElementById("account-retry");
  retry.hidden = false;
  retry.addEventListener("click", () => location.reload());
});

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
  setupUsernameAccounts(client);
  const byId = (id) => document.getElementById(id);
  const trigger = byId("open-account");
  const dialog = byId("account-dialog");
  const error = byId("account-error");
  const savedList = byId("saved-guide-list");
  const library = new Map();
  const progress = setupLearningProgress(client, dialog);
  const google = byId("account-google");
  let session = null;
  let saved = new Set();
  let canSave = false;
  let loadNumber = 0;

  function showAccount(focus = false) {
    const signedIn = Boolean(session);
    document.body.toggleAttribute("data-account-locked", !signedIn);
    byId("account-start").hidden = signedIn;
    trigger.hidden = !signedIn;
    byId("account-loading").hidden = true;
    byId("account-options").hidden = signedIn;
    const identity = session?.user.app_metadata?.pace_username ?? session?.user.email;
    byId("account-identity").textContent = identity ? `Signed in as ${identity}` : "";
    if (!focus) return;
    if (!signedIn) {
      byId("account-title").focus();
      return;
    }
    const target = byId(location.hash.slice(1));
    if (target?.matches(".guide-list details")) {
      window.dispatchEvent(new Event("account-unlocked"));
    } else if (target) {
      window.requestAnimationFrame(() => target.scrollIntoView());
    } else {
      byId("main").focus();
    }
  }

  function showSaved() {
    const signedIn = Boolean(session);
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
    if (!account) return;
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
    if (!session) return;
    if (!dialog.open) dialog.showModal();
    void readSaved();
    progress.retry();
  }

  async function toggleGuide(id, button, result) {
    if (!session) return;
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
    progress.addGuide(id, label, slot);
  }

  for (const guide of document.querySelectorAll(".guide-list details[id]")) {
    addSaveButton(guide.id, guide.querySelector("summary span").textContent, guide.querySelector(".steps"));
  }
  addSaveButton("face-help", "How to use FaceTime", byId("save-facetime-slot"));

  trigger.addEventListener("click", openAccount);
  google.addEventListener("click", async () => {
    google.disabled = true;
    error.textContent = "";
    const redirectTo = new URL(window.location.pathname, window.location.origin);
    redirectTo.hash = location.hash;
    try {
      const { error: failure } = await client.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: redirectTo.href, queryParams: { prompt: "select_account" } },
      });
      if (failure) throw failure;
    } catch {
      error.textContent = "Google sign-in could not open. Try again.";
      google.disabled = false;
    }
  });
  byId("close-account").addEventListener("click", () => dialog.close());
  byId("account-sign-out").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await progress.finishSaving();
      const { error: failure } = await client.auth.signOut({ scope: "local" });
      if (failure) throw failure;
    } catch {
      byId("sign-out-error").textContent = "Could not sign out. Reconnect to the internet and try again.";
    } finally {
      button.disabled = false;
    }
  });

  const parameters = new URLSearchParams(location.search);
  if (parameters.has("error")) {
    error.textContent = "Google sign-in didn’t finish. Select Continue with Google to try again.";
    history.replaceState(null, "", location.pathname + location.hash);
  }

  client.auth.onAuthStateChange((event, nextSession) => {
    const accountChanged = session?.user.id !== nextSession?.user.id;
    session = nextSession;
    if (accountChanged) {
      loadNumber += 1;
      saved = new Set();
      canSave = false;
      for (const item of library.values()) item.result.textContent = "";
    }
    if (event === "SIGNED_OUT") {
      if (dialog.open) dialog.close();
      byId("sign-out-error").textContent = "";
    }
    showAccount(accountChanged);
    showSaved();
    const accountId = session?.user.id ?? null;
    // Supabase API calls must run after the auth callback returns.
    window.setTimeout(() => {
      if (accountId !== (session?.user.id ?? null)) return;
      progress.setAccount(accountId);
      if (accountChanged && accountId) void readSaved();
    }, 0);
  });
}
