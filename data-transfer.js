(function (root) {
  "use strict";

  const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const isDateKey = (value) => {
    if (typeof value !== "string" || !DATE_KEY.test(value)) return false;
    const parsed = new Date(value + "T00:00:00.000Z");
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  };

  function sanitizeDailyMap(value) {
    if (!isRecord(value)) return {};
    return Object.fromEntries(Object.entries(value)
      .filter(([date, count]) => isDateKey(date) && Number.isInteger(count) && count >= 0 && count <= 100000));
  }

  function sanitizeState(candidate, defaults) {
    if (!isRecord(candidate)) throw new TypeError("Backup data must be an object.");
    const base = defaults || {};
    const seen = new Set();
    const tasks = Array.isArray(candidate.tasks)
      ? candidate.tasks.slice(0, 500).filter((task) => {
          if (!isRecord(task) || typeof task.id !== "string" || !task.id.trim() ||
              typeof task.title !== "string" || !task.title.trim() ||
              typeof task.subject !== "string" || typeof task.done !== "boolean") return false;
          if (task.id.length > 80 || task.title.length > 160 || task.subject.length > 50 || seen.has(task.id)) return false;
          seen.add(task.id);
          return true;
        }).map((task) => ({
          id: task.id,
          title: task.title.trim(),
          subject: task.subject.trim(),
          done: task.done
        }))
      : (Array.isArray(base.tasks) ? base.tasks.map((task) => ({ ...task })) : []);

    const validDays = Array.isArray(candidate.streakDays)
      ? [...new Set(candidate.streakDays.filter(isDateKey))].slice(-366)
      : [];

    return {
      ...base,
      name: typeof candidate.name === "string" && candidate.name.trim() ? candidate.name.trim().slice(0, 32) : (base.name || "Student"),
      theme: candidate.theme === "dark" ? "dark" : "light",
      focusDurationMinutes: Number.isInteger(candidate.focusDurationMinutes) && candidate.focusDurationMinutes >= 1 && candidate.focusDurationMinutes <= 180 ? candidate.focusDurationMinutes : (base.focusDurationMinutes || 25),
      breakDurationMinutes: Number.isInteger(candidate.breakDurationMinutes) && candidate.breakDurationMinutes >= 1 && candidate.breakDurationMinutes <= 60 ? candidate.breakDurationMinutes : (base.breakDurationMinutes || 5),
      notificationsEnabled: false,
      tasks,
      completedSessions: sanitizeDailyMap(candidate.completedSessions),
      focusMinutes: sanitizeDailyMap(candidate.focusMinutes),
      streakDays: validDays
    };
  }

  function createBackup(state, exportedAt) {
    if (!isRecord(state)) throw new TypeError("Study state must be an object.");
    return {
      app: "FocusForge",
      version: 1,
      exportedAt: exportedAt || new Date().toISOString(),
      data: JSON.parse(JSON.stringify(state))
    };
  }

  function readBackup(input, defaults) {
    let payload = input;
    if (typeof input === "string") payload = JSON.parse(input);
    if (!isRecord(payload) || payload.app !== "FocusForge" || payload.version !== 1) {
      throw new TypeError("This is not a supported FocusForge backup.");
    }
    return sanitizeState(payload.data, defaults);
  }

  const api = { sanitizeState, createBackup, readBackup };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  root.FocusForgeData = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
