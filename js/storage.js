// Data layer: everything is persisted to localStorage as plain JSON.
// Schema:
// db.plans = [{ id, name, exercises: [{ id, name, targetSets, targetReps, notes }] }]
// db.history = [{ id, planId, planName, dateStarted, dateFinished, exercises: [{ exerciseId, name, sets: [{weight, reps, completed}] }] }]
// db.settings = { unit: 'lb' | 'kg' }
(function () {

const DB_KEY = 'workoutTracker.db.v1';

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function defaultDb() {
  return {
    plans: [],
    history: [],
    settings: { unit: 'lb' },
    activeSession: null,
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (!raw) return defaultDb();
    const parsed = JSON.parse(raw);
    return Object.assign(defaultDb(), parsed);
  } catch (err) {
    console.error('Failed to load DB, resetting.', err);
    return defaultDb();
  }
}

let db = loadDb();

function saveDb() {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

const Storage = {
  uid,

  // ---- Plans ----
  getPlans() {
    return db.plans;
  },
  getPlan(planId) {
    return db.plans.find((p) => p.id === planId) || null;
  },
  createPlan(name) {
    const plan = { id: uid(), name, exercises: [] };
    db.plans.push(plan);
    saveDb();
    return plan;
  },
  updatePlanName(planId, name) {
    const plan = this.getPlan(planId);
    if (!plan) return;
    plan.name = name;
    saveDb();
  },
  deletePlan(planId) {
    db.plans = db.plans.filter((p) => p.id !== planId);
    saveDb();
  },
  reorderPlans(orderedIds) {
    db.plans.sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id));
    saveDb();
  },

  addExercise(planId, { name, targetSets, targetReps, notes }) {
    const plan = this.getPlan(planId);
    if (!plan) return null;
    const exercise = {
      id: uid(),
      name,
      targetSets: targetSets || 3,
      targetReps: targetReps || '',
      notes: notes || '',
    };
    plan.exercises.push(exercise);
    saveDb();
    return exercise;
  },
  updateExercise(planId, exerciseId, updates) {
    const plan = this.getPlan(planId);
    if (!plan) return;
    const ex = plan.exercises.find((e) => e.id === exerciseId);
    if (!ex) return;
    Object.assign(ex, updates);
    saveDb();
  },
  deleteExercise(planId, exerciseId) {
    const plan = this.getPlan(planId);
    if (!plan) return;
    plan.exercises = plan.exercises.filter((e) => e.id !== exerciseId);
    saveDb();
  },
  reorderExercises(planId, orderedIds) {
    const plan = this.getPlan(planId);
    if (!plan) return;
    plan.exercises.sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id));
    saveDb();
  },

  // ---- History ----
  getHistory() {
    return [...db.history].sort((a, b) => b.dateStarted - a.dateStarted);
  },
  getHistoryForPlan(planId) {
    return this.getHistory().filter((h) => h.planId === planId);
  },
  getSession(sessionId) {
    return db.history.find((h) => h.id === sessionId) || null;
  },
  // Most recent completed session for a given plan, used to pre-fill "last time" values.
  getLastSessionForPlan(planId) {
    const sessions = this.getHistoryForPlan(planId).filter((s) => s.dateFinished);
    return sessions[0] || null;
  },
  // Looks up the last logged sets for a specific exercise name within a plan's history.
  getLastSetsForExercise(planId, exerciseName) {
    const sessions = this.getHistoryForPlan(planId).filter((s) => s.dateFinished);
    for (const session of sessions) {
      const ex = session.exercises.find((e) => e.name === exerciseName);
      if (ex && ex.sets.some((s) => s.completed)) {
        return ex.sets.filter((s) => s.completed);
      }
    }
    return null;
  },
  saveSession(session) {
    const idx = db.history.findIndex((h) => h.id === session.id);
    if (idx >= 0) db.history[idx] = session;
    else db.history.push(session);
    saveDb();
  },
  deleteSession(sessionId) {
    db.history = db.history.filter((h) => h.id !== sessionId);
    saveDb();
  },

  // ---- Active (in-progress) session ----
  getActiveSession() {
    return db.activeSession;
  },
  setActiveSession(session) {
    db.activeSession = session;
    saveDb();
  },
  clearActiveSession() {
    db.activeSession = null;
    saveDb();
  },

  // ---- Settings ----
  getSettings() {
    return db.settings;
  },
  updateSettings(updates) {
    Object.assign(db.settings, updates);
    saveDb();
  },

  // ---- Import / Export (backup) ----
  exportAll() {
    return JSON.stringify(db, null, 2);
  },
  importAll(json) {
    const parsed = JSON.parse(json);
    db = Object.assign(defaultDb(), parsed);
    saveDb();
  },
};

window.Storage = Storage;

})();
