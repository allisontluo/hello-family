const dialog = document.querySelector("#call");
const form = document.querySelector("#call-form");
const recipient = document.querySelector("#recipient");
const error = document.querySelector("#call-error");

function faceTimeAddress(value) {
  const input = value.normalize("NFKC").replace(/\p{Cf}/gu, "").trim();
  if (/^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(input)) {
    return input;
  }

  const phone = input.replace(/[\s().\p{Pd}−]/gu, "");
  return /^\+?\d{7,15}$/.test(phone) ? phone : null;
}

function clearError() {
  error.hidden = true;
  error.textContent = "";
  recipient.removeAttribute("aria-invalid");
}

document.querySelector("#open-call").addEventListener("click", () => {
  dialog.showModal();
  recipient.focus();
});
document.querySelector("#close-call").addEventListener("click", () => dialog.close());
document.querySelector("#call-help").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  form.reset();
  clearError();
});
recipient.addEventListener("input", clearError);
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const address = faceTimeAddress(recipient.value);
  if (!address) {
    error.textContent = "Check the phone number for letters or missing digits. You can also use a FaceTime email address.";
    error.hidden = false;
    recipient.setAttribute("aria-invalid", "true");
    recipient.focus();
    return;
  }

  clearError();
  window.location.href = "facetime:" + address;
});
