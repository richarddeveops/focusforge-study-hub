const test = require("node:test");
const assert = require("node:assert/strict");
const { sanitizeState, createBackup, readBackup } = require("./data-transfer.js");

const defaults = {
  name: "Student", theme: "light", focusDurationMinutes: 25,
  breakDurationMinutes: 5, notificationsEnabled: false,
  tasks: [{ id: "starter", title: "Review notes", subject: "Study", done: false }],
  completedSessions: {}, focusMinutes: {}, streakDays: []
};

test("exports and restores a versioned backup", () => {
  const state = { ...defaults, name: "Ray", tasks: [{ id: "t1", title: "Study JS", subject: "Web", done: true }], focusMinutes: { "2026-12-03": 50 } };
  const backup = createBackup(state, "2026-12-03T10:00:00.000Z");
  const restored = readBackup(JSON.stringify(backup), defaults);
  assert.equal(backup.app, "FocusForge");
  assert.equal(backup.version, 1);
  assert.equal(restored.name, "Ray");
  assert.equal(restored.tasks[0].title, "Study JS");
  assert.equal(restored.focusMinutes["2026-12-03"], 50);
});

test("rejects unknown app names and backup versions", () => {
  assert.throws(() => readBackup({ app: "Other", version: 1, data: {} }, defaults), /supported FocusForge backup/);
  assert.throws(() => readBackup({ app: "FocusForge", version: 2, data: {} }, defaults), /supported FocusForge backup/);
});

test("sanitizes tasks, duplicate IDs and invalid daily values", () => {
  const state = sanitizeState({
    name: "  Student  ", theme: "dark", tasks: [
      { id: "a", title: "  Read chapter  ", subject: "Web", done: false },
      { id: "a", title: "Duplicate", subject: "Web", done: true },
      { id: "b", title: "", subject: "Math", done: false },
      null
    ],
    focusMinutes: { "2026-12-03": 35, "not-a-date": 20, "2026-12-02": -4, "2026-12-01": 2.5, "2026-99-99": 10 },
    completedSessions: { "2026-12-03": 2 },
    streakDays: ["2026-12-03", "bad", "2026-99-99", "2026-12-03"]
  }, defaults);
  assert.deepEqual(state.tasks, [{ id: "a", title: "Read chapter", subject: "Web", done: false }]);
  assert.deepEqual(state.focusMinutes, { "2026-12-03": 35 });
  assert.deepEqual(state.completedSessions, { "2026-12-03": 2 });
  assert.deepEqual(state.streakDays, ["2026-12-03"]);
  assert.equal(state.theme, "dark");
});

test("does not restore browser notification permission from imported data", () => {
  const state = sanitizeState({ ...defaults, notificationsEnabled: true }, defaults);
  assert.equal(state.notificationsEnabled, false);
});

test("falls back to safe timer durations and default name", () => {
  const state = sanitizeState({ ...defaults, name: " ", focusDurationMinutes: 999, breakDurationMinutes: 0 }, defaults);
  assert.equal(state.name, "Student");
  assert.equal(state.focusDurationMinutes, 25);
  assert.equal(state.breakDurationMinutes, 5);
});
