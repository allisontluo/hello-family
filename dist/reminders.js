(() => {
  const byId = (id) => document.getElementById(id);
  const list = byId("reminder-list");
  const timeInput = byId("reminder-time");
  const status = byId("reminder-status");
  const notificationStatus = byId("notification-status");
  const enable = byId("enable-reminder-notifications");
  const storageKey = "hello-family.reminders.v1";
  const validTime = (time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time);
  const formatter = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const canNotify = "Notification" in window && "serviceWorker" in navigator;
  let times = readTimes();
  let seen = new Set();
  let seenDate = "";

  function readTimes() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey));
      return Array.isArray(stored) ? [...new Set(stored.filter(validTime))].sort() : [];
    } catch {
      return [];
    }
  }

  function saveTimes(next, message) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      status.textContent = "This browser couldn’t save your reminder. Check that site storage is allowed.";
      return false;
    }
    times = next;
    status.textContent = message;
    render();
    return true;
  }

  function localTime(time, now = new Date()) {
    const [hour, minute] = time.split(":").map(Number);
    const date = new Date(now);
    date.setHours(hour, minute, 0, 0);
    return date;
  }

  function timeLabel(time) {
    return formatter.format(localTime(time));
  }

  function button(label, action, description) {
    const control = document.createElement("button");
    control.type = "button";
    control.className = "outline";
    control.textContent = label;
    control.setAttribute("aria-label", description);
    control.addEventListener("click", action);
    return control;
  }

  function render() {
    list.replaceChildren(...times.map((time) => {
      const row = document.createElement("li");
      const label = document.createElement("strong");
      const actions = document.createElement("div");
      actions.className = "actions";
      const displayTime = timeLabel(time);
      label.textContent = `Every day at ${displayTime}`;
      actions.append(
        button("Download calendar reminder", () => downloadCalendar(time), `Download calendar reminder for ${displayTime}`),
        button("Remove", () => {
          if (saveTimes(times.filter((entry) => entry !== time), "Reminder removed from this browser.")) {
            timeInput.focus();
          }
        }, `Remove reminder for ${displayTime}`),
      );
      row.append(label, actions);
      return row;
    }));
    if (!times.length) {
      const empty = document.createElement("li");
      empty.textContent = "You have no saved reminders.";
      list.append(empty);
    }
  }

  const pad = (value) => String(value).padStart(2, "0");
  const dateKey = (date) => `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
  const minuteKey = (date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;

  function downloadCalendar(time) {
    const now = new Date();
    const start = localTime(time, now);
    if (start <= now) start.setDate(start.getDate() + 1);
    const calendar = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Phone at Your Pace//Reminders//EN",
      "BEGIN:VEVENT", `UID:${crypto.randomUUID()}@phoneatyourpace`,
      `DTSTAMP:${now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "")}`,
      `DTSTART:${dateKey(start)}T${time.replace(":", "")}00`,
      "RRULE:FREQ=DAILY", "SUMMARY:Daily reminder", "BEGIN:VALARM",
      "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:Daily reminder",
      "END:VALARM", "END:VEVENT", "END:VCALENDAR", "",
    ].join("\r\n");
    const url = URL.createObjectURL(new Blob([calendar], { type: "text/calendar;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `daily-reminder-${time.replace(":", "")}.ics`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    notificationStatus.textContent = "Open the downloaded calendar file, add the event, and check that it has an alert.";
  }

  async function notify(message, tag) {
    const registration = await navigator.serviceWorker.register("./reminder-notifications.js");
    const ready = registration.active ? registration : await navigator.serviceWorker.ready;
    await ready.showNotification("Phone at Your Pace", { body: message, tag });
  }

  async function testNotification() {
    if (!canNotify || Notification.permission !== "granted") {
      notificationStatus.textContent = "This is a test reminder on the page. Device notifications are off or unavailable.";
      return;
    }
    try {
      await notify("This is a test reminder.", "reminder-test");
      notificationStatus.textContent = "Test notification sent. Check your device’s notification center.";
    } catch {
      notificationStatus.textContent = "The device notification couldn’t be sent. You can still use your calendar.";
    }
  }

  function checkTime() {
    if (document.body.hasAttribute("data-account-locked")) return;
    const now = new Date();
    const date = dateKey(now);
    if (seenDate !== date) {
      seenDate = date;
      seen = new Set();
    }
    const time = minuteKey(now);
    if (!times.includes(time) || seen.has(time)) return;
    seen.add(time);
    notificationStatus.textContent = `It’s time for your ${timeLabel(time)} reminder.`;
    if (canNotify && Notification.permission === "granted") {
      void notify("It’s time for your daily reminder.", `daily-${date}-${time}`).catch(() => {});
    }
  }

  byId("reminder-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const time = timeInput.value;
    if (!validTime(time)) return;
    if (times.includes(time)) {
      status.textContent = "You already have a reminder for that time.";
      return;
    }
    if (saveTimes([...times, time].sort(), `Daily reminder added for ${timeLabel(time)}.`)) {
      timeInput.value = "";
      checkTime();
    }
  });

  byId("test-reminder").addEventListener("click", testNotification);
  if (canNotify) {
    enable.hidden = Notification.permission === "granted";
    enable.addEventListener("click", async () => {
      try {
        const permission = await Notification.requestPermission();
        enable.hidden = permission === "granted";
        notificationStatus.textContent = enable.hidden
          ? "Notifications are on. Choose Test notification to try one."
          : "Notifications are off. To allow them, check this site’s permissions in your browser.";
      } catch {
        notificationStatus.textContent = "Notifications couldn’t be turned on in this browser.";
      }
    });
  }
  window.addEventListener("storage", (event) => {
    if (event.key !== storageKey && event.key !== null) return;
    times = readTimes();
    render();
  });
  document.addEventListener("visibilitychange", checkTime);
  window.setInterval(checkTime, 10_000);
  render();
  checkTime();
})();
