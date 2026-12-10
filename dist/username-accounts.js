import { accountConfig } from "./account-config.js";

export function setupUsernameAccounts(client) {
  const byId = (id) => document.getElementById(id);
  const dialog = byId("username-dialog");
  const form = byId("username-form");
  const name = byId("username-input");
  const password = byId("username-password");
  const code = byId("username-recovery");
  const newCode = byId("username-new-code");
  const submit = byId("username-submit");
  const message = byId("username-status");
  const controls = [submit, ...dialog.querySelectorAll(".actions button[type=button]")];
  let mode = "signin";
  let pending = false;

  const labels = {
    signin: ["Sign in with a username", "Sign in"],
    create: ["Create a username account", "Create account"],
    recover: ["Reset your password", "Save new password"],
    created: ["Your account is ready", ""],
  };

  function show(next) {
    mode = next;
    const signingIn = mode === "signin";
    const created = mode === "created";
    byId("username-title").textContent = labels[mode][0];
    submit.textContent = labels[mode][1];
    form.hidden = created;
    byId("username-created").hidden = !created;
    byId("username-create").hidden = !signingIn;
    byId("username-reset").hidden = !signingIn;
    const back = byId("username-back");
    back.hidden = signingIn;
    back.textContent = created ? "Continue to sign in" : "Back to sign in";
    byId("username-recovery-field").hidden = mode !== "recover";
    code.required = mode === "recover";
    code.value = "";
    password.autocomplete = signingIn ? "current-password" : "new-password";
    password.minLength = signingIn ? 1 : 12;
    password.value = "";
    message.textContent = signingIn || created ? "" : "Use at least 12 characters for your password.";
    if (!created) newCode.value = "";
    if (dialog.open) (created ? newCode : name).focus();
  }

  byId("account-username").addEventListener("click", () => {
    show("signin");
    dialog.showModal();
  });
  byId("username-create").addEventListener("click", () => show("create"));
  byId("username-reset").addEventListener("click", () => show("recover"));
  byId("username-back").addEventListener("click", () => show("signin"));
  byId("username-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("cancel", (event) => {
    if (pending) event.preventDefault();
  });
  dialog.addEventListener("close", () => {
    password.value = "";
    code.value = "";
    newCode.value = "";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (pending) return;
    pending = true;
    for (const control of controls) control.disabled = true;
    message.textContent = "Working…";
    const action = mode;
    try {
      const reply = await fetch(`${accountConfig.url}/functions/v1/username-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: accountConfig.publishableKey },
        body: JSON.stringify({ action, username: name.value, password: password.value, recoveryCode: code.value }),
      });
      const data = await reply.json();
      if (!dialog.open || mode !== action) return;
      if (!reply.ok) {
        message.textContent = data.message ?? "Could not connect. Try again.";
      } else if (action === "create") {
        newCode.value = data.recoveryCode;
        show("created");
      } else if (action === "recover") {
        show("signin");
        message.textContent = "Your password was reset. Sign in with your new password.";
      } else {
        const { error } = await client.auth.setSession(data);
        if (error) throw error;
        dialog.close();
      }
    } catch {
      if (dialog.open && mode === action) message.textContent = "Could not connect. Try again.";
    } finally {
      pending = false;
      for (const control of controls) control.disabled = false;
    }
  });
}
