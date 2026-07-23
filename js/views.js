(function () {

const { h, fmtDate, fmtRelative, fmtDuration, showToast, confirmDialog } = UI;

const Views = {};

// ============================== HOME ==============================
Views.renderHome = function (app) {
  const plans = Storage.getPlans();
  const active = Storage.getActiveSession();

  const page = h('div', { class: 'page' }, [
    h('div', { class: 'page-header' }, [
      h('h1', {}, 'IronLog'),
      h('button', {
        class: 'btn btn-icon',
        'aria-label': 'New workout',
        onclick: () => App.navigate('#/plan/new'),
      }, iconPlus()),
    ]),
  ]);

  if (plans.length === 0) {
    page.appendChild(
      h('div', { class: 'empty-state' }, [
        h('div', { class: 'big-icon' }, '🏋️'),
        h('h2', {}, 'No workouts yet'),
        h('p', {}, 'Create a workout day and add the exercises you want to track.'),
        h('button', { class: 'btn btn-primary', onclick: () => App.navigate('#/plan/new') }, '+ Create Workout'),
      ])
    );
  } else {
    const list = h('div', { class: 'list' });
    plans.forEach((plan) => {
      const last = Storage.getLastSessionForPlan(plan.id);
      const isActiveHere = active && active.planId === plan.id;
      const metaText = `${plan.exercises.length} exercise${plan.exercises.length === 1 ? '' : 's'}${last ? ' · last ' + fmtRelative(last.dateFinished) : ''}`;

      const startBtn = h('button', {
        class: 'btn ' + (isActiveHere ? 'btn-primary' : 'btn-secondary'),
        onclick: () => App.navigate('#/workout/' + plan.id),
      }, isActiveHere ? 'Resume' : 'Start');

      list.appendChild(
        h('div', { class: 'card plan-card' }, [
          h('div', { class: 'info' }, [
            h('p', { class: 'plan-name' }, plan.name),
            h('p', { class: 'plan-meta' }, metaText),
          ]),
          h('div', { class: 'actions' }, [
            h('button', {
              class: 'btn btn-icon',
              'aria-label': 'Edit ' + plan.name,
              onclick: () => App.navigate('#/plan/' + plan.id),
            }, iconPencil()),
            startBtn,
          ]),
        ])
      );
    });
    page.appendChild(list);
  }

  app.appendChild(page);
};

// ============================== PLAN EDITOR ==============================
Views.renderPlanEditor = function (app, { planId }) {
  let plan = planId ? Storage.getPlan(planId) : null;
  const isNew = !plan;
  if (isNew) {
    plan = { id: null, name: '', exercises: [] };
  }
  let editingExerciseId = null; // null | 'new' | exerciseId

  function rerender() {
    app.innerHTML = '';
    build();
  }

  function build() {
    const page = h('div', { class: 'page' });

    page.appendChild(
      h('div', { class: 'page-header' }, [
        h('button', { class: 'back', onclick: () => App.navigate('#/home') }, '‹ Home'),
        plan.id
          ? h('button', {
              class: 'btn btn-icon',
              'aria-label': 'Delete workout',
              onclick: async () => {
                const ok = await confirmDialog(`Delete "${plan.name}" and all of its exercises? This does not delete past history.`);
                if (ok) {
                  Storage.deletePlan(plan.id);
                  showToast('Workout deleted');
                  App.navigate('#/home');
                }
              },
            }, iconTrash())
          : h('span'),
      ])
    );

    const nameField = h('div', { class: 'field' }, [
      h('label', {}, 'Workout Name'),
      h('input', {
        type: 'text',
        placeholder: 'e.g. Push Day, Upper Body, Workout A',
        value: plan.name,
        oninput: (e) => {
          plan.name = e.target.value;
          if (plan.id) Storage.updatePlanName(plan.id, plan.name);
        },
        onblur: () => commitName(),
      }),
    ]);
    page.appendChild(nameField);

    page.appendChild(h('label', { style: 'display:block;font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px;' }, 'Exercises'));

    if (plan.exercises.length === 0 && editingExerciseId !== 'new') {
      page.appendChild(
        h('div', { class: 'empty-state', style: 'padding:24px 8px;' }, [
          h('p', {}, 'No exercises yet. Add the moves you do in this workout.'),
        ])
      );
    }

    plan.exercises.forEach((ex, idx) => {
      if (editingExerciseId === ex.id) {
        page.appendChild(buildExerciseForm(ex));
      } else {
        page.appendChild(buildExerciseRow(ex, idx));
      }
    });

    if (editingExerciseId === 'new') {
      page.appendChild(buildExerciseForm(null));
    } else if (plan.id || plan.exercises.length > 0 || plan.name) {
      page.appendChild(
        h('button', {
          class: 'btn btn-secondary btn-block fab-row',
          onclick: () => {
            if (!plan.id) {
              const created = commitName();
              if (!created) return;
            }
            editingExerciseId = 'new';
            rerender();
          },
        }, '+ Add Exercise')
      );
    }

    app.appendChild(page);
  }

  function commitName() {
    const name = plan.name.trim();
    if (!name) {
      showToast('Give this workout a name first');
      return false;
    }
    if (!plan.id) {
      const created = Storage.createPlan(name);
      plan = created;
      history.replaceState(null, '', '#/plan/' + plan.id);
    } else {
      Storage.updatePlanName(plan.id, name);
    }
    return true;
  }

  function buildExerciseRow(ex, idx) {
    return h('div', { class: 'exercise-row' }, [
      h('div', { class: 'reorder-btns', style: 'display:flex;flex-direction:column;gap:2px;' }, [
        h('button', {
          class: 'btn-icon',
          style: reorderBtnStyle(idx === 0),
          disabled: idx === 0 ? 'true' : null,
          onclick: () => moveExercise(idx, -1),
        }, '▲'),
        h('button', {
          class: 'btn-icon',
          style: reorderBtnStyle(idx === plan.exercises.length - 1),
          disabled: idx === plan.exercises.length - 1 ? 'true' : null,
          onclick: () => moveExercise(idx, 1),
        }, '▼'),
      ]),
      h('div', { class: 'ex-info', onclick: () => { editingExerciseId = ex.id; rerender(); } }, [
        h('div', { class: 'ex-name' }, ex.name),
        h('div', { class: 'ex-target' }, targetLabel(ex)),
      ]),
      h('button', { class: 'btn btn-icon', 'aria-label': 'Edit', onclick: () => { editingExerciseId = ex.id; rerender(); } }, iconPencil()),
    ]);
  }

  function reorderBtnStyle(disabled) {
    return `background:none;width:32px;height:32px;font-size:12px;color:var(--muted);opacity:${disabled ? 0.25 : 1};padding:0;min-height:unset;display:flex;align-items:center;justify-content:center;`;
  }

  function moveExercise(idx, dir) {
    const target = idx + dir;
    if (target < 0 || target >= plan.exercises.length) return;
    const arr = plan.exercises;
    [arr[idx], arr[target]] = [arr[target], arr[idx]];
    Storage.reorderExercises(plan.id, arr.map((e) => e.id));
    rerender();
  }

  function targetLabel(ex) {
    const parts = [];
    if (ex.targetSets) parts.push(`${ex.targetSets} sets`);
    if (ex.targetReps) parts.push(`${ex.targetReps} reps`);
    return parts.join(' · ') || 'No target set';
  }

  function buildExerciseForm(ex) {
    const isEditing = !!ex;
    const draft = {
      name: ex ? ex.name : '',
      targetSets: ex ? ex.targetSets : 3,
      targetReps: ex ? ex.targetReps : '',
      notes: ex ? ex.notes : '',
    };

    const nameInput = h('input', { type: 'text', placeholder: 'e.g. Bench Press', value: draft.name, oninput: (e) => (draft.name = e.target.value) });
    const setsInput = h('input', { type: 'number', inputmode: 'numeric', min: '1', placeholder: '3', value: draft.targetSets, oninput: (e) => (draft.targetSets = e.target.value) });
    const repsInput = h('input', { type: 'text', placeholder: 'e.g. 8-10', value: draft.targetReps, oninput: (e) => (draft.targetReps = e.target.value) });
    const notesInput = h('textarea', { placeholder: 'Notes (optional) — form cues, machine settings, etc.', oninput: (e) => (draft.notes = e.target.value) }, draft.notes);

    return h('div', { class: 'card' }, [
      h('div', { class: 'field' }, [h('label', {}, 'Exercise Name'), nameInput]),
      h('div', { class: 'field-row' }, [
        h('div', { class: 'field' }, [h('label', {}, 'Target Sets'), setsInput]),
        h('div', { class: 'field' }, [h('label', {}, 'Target Reps'), repsInput]),
      ]),
      h('div', { class: 'field' }, [h('label', {}, 'Notes'), notesInput]),
      h('div', { style: 'display:flex;gap:10px;' }, [
        h('button', {
          class: 'btn btn-ghost',
          onclick: () => { editingExerciseId = null; rerender(); },
        }, 'Cancel'),
        isEditing
          ? h('button', {
              class: 'btn btn-danger',
              onclick: async () => {
                const ok = await confirmDialog(`Remove "${ex.name}" from this workout?`);
                if (ok) {
                  Storage.deleteExercise(plan.id, ex.id);
                  plan = Storage.getPlan(plan.id);
                  editingExerciseId = null;
                  rerender();
                }
              },
            }, 'Remove')
          : null,
        h('button', {
          class: 'btn btn-primary',
          style: 'flex:1;',
          onclick: () => {
            const name = draft.name.trim();
            if (!name) { showToast('Exercise needs a name'); return; }
            if (!plan.id) commitName();
            const payload = {
              name,
              targetSets: parseInt(draft.targetSets, 10) || 0,
              targetReps: draft.targetReps.trim(),
              notes: draft.notes.trim(),
            };
            if (isEditing) Storage.updateExercise(plan.id, ex.id, payload);
            else Storage.addExercise(plan.id, payload);
            plan = Storage.getPlan(plan.id);
            editingExerciseId = null;
            rerender();
          },
        }, 'Save'),
      ]),
    ]);
  }

  build();
};

// ============================== ACTIVE WORKOUT ==============================
Views.renderActiveWorkout = async function (app, { planId }) {
  const plan = Storage.getPlan(planId);
  if (!plan) { App.navigate('#/home'); return; }

  let activeSession = Storage.getActiveSession();

  if (activeSession && activeSession.planId !== planId) {
    const ok = await confirmDialog(`You have an unfinished workout ("${activeSession.planName}"). Discard it and start "${plan.name}" instead?`);
    if (!ok) { App.navigate('#/home'); return; }
    Storage.clearActiveSession();
    activeSession = null;
  }

  let session = activeSession;
  if (!session) {
    session = {
      id: Storage.uid(),
      planId: plan.id,
      planName: plan.name,
      dateStarted: Date.now(),
      dateFinished: null,
      exercises: plan.exercises.map((ex) => buildExerciseLog(plan.id, ex)),
    };
    Storage.setActiveSession(session);
  }

  function buildExerciseLog(pid, ex) {
    const lastSets = Storage.getLastSetsForExercise(pid, ex.name);
    const rows = Math.max(ex.targetSets || 0, lastSets ? lastSets.length : 0, 1);
    const sets = [];
    for (let i = 0; i < rows; i++) {
      const prev = lastSets && lastSets[i];
      sets.push({ weight: prev ? String(prev.weight) : '', reps: prev ? String(prev.reps) : '', completed: false });
    }
    return {
      exerciseId: ex.id,
      name: ex.name,
      targetSets: ex.targetSets,
      targetReps: ex.targetReps,
      notes: ex.notes,
      lastSets: lastSets || null,
      sets,
    };
  }

  function persist() {
    Storage.setActiveSession(session);
  }

  const unit = Storage.getSettings().unit;
  const page = h('div', { class: 'page' });

  page.appendChild(
    h('div', { class: 'page-header' }, [
      h('button', {
        class: 'back',
        onclick: async () => {
          const ok = await confirmDialog('Leave this workout? Your progress is saved and you can resume later.');
          if (ok) App.navigate('#/home');
        },
      }, '‹ Home'),
      h('button', {
        class: 'btn btn-icon',
        'aria-label': 'Cancel workout',
        onclick: async () => {
          const ok = await confirmDialog('Discard this workout entirely? This cannot be undone.');
          if (ok) {
            Storage.clearActiveSession();
            App.navigate('#/home');
          }
        },
      }, iconTrash()),
    ])
  );

  const timerEl = h('span', { class: 'workout-timer' }, '0:00');
  page.appendChild(
    h('div', { class: 'workout-header' }, [
      h('h1', { style: 'font-size:24px;' }, session.planName),
      timerEl,
    ])
  );

  function tickTimer() {
    timerEl.textContent = fmtDuration(Date.now() - session.dateStarted);
  }
  tickTimer();
  const timerInterval = setInterval(tickTimer, 30000);
  App.setCleanup(() => clearInterval(timerInterval));

  session.exercises.forEach((exLog) => {
    page.appendChild(buildExerciseBlock(exLog));
  });

  page.appendChild(
    h('div', { class: 'finish-bar' }, [
      h('button', {
        class: 'btn btn-primary btn-block',
        onclick: () => finishWorkout(),
      }, 'Finish Workout'),
    ])
  );

  function buildExerciseBlock(exLog) {
    const block = h('div', { class: 'exercise-block' });
    block.appendChild(h('p', { class: 'ex-title' }, exLog.name));
    const subParts = [];
    if (exLog.targetSets) subParts.push(`Target: ${exLog.targetSets} sets`);
    if (exLog.targetReps) subParts.push(`${exLog.targetReps} reps`);
    if (exLog.notes) subParts.push(exLog.notes);
    if (subParts.length) block.appendChild(h('p', { class: 'ex-sub' }, subParts.join(' · ')));

    if (exLog.lastSets && exLog.lastSets.length) {
      const summary = exLog.lastSets.map((s) => `${s.weight}${unit}×${s.reps}`).join(', ');
      block.appendChild(h('p', { class: 'ex-sub' }, `Last time: ${summary}`));
    }

    block.appendChild(
      h('div', { class: 'set-table-head' }, [
        h('span', {}, 'Set'),
        h('span', {}, `Weight (${unit})`),
        h('span', {}, 'Reps'),
        h('span', {}, ''),
      ])
    );

    const setsContainer = h('div');
    exLog.sets.forEach((set, i) => setsContainer.appendChild(buildSetRow(exLog, set, i)));
    block.appendChild(setsContainer);

    block.appendChild(
      h('button', {
        class: 'add-set-btn',
        onclick: () => {
          const last = exLog.sets[exLog.sets.length - 1];
          exLog.sets.push({ weight: last ? last.weight : '', reps: last ? last.reps : '', completed: false });
          persist();
          rerenderExercise(exLog, block, setsContainer);
        },
      }, '+ Add Set')
    );

    return block;
  }

  function rerenderExercise(exLog, block, oldSetsContainer) {
    const fresh = h('div');
    exLog.sets.forEach((set, i) => fresh.appendChild(buildSetRow(exLog, set, i)));
    oldSetsContainer.replaceWith(fresh);
  }

  function buildSetRow(exLog, set, i) {
    const checkBtn = h('button', {
      class: 'set-check' + (set.completed ? ' done' : ''),
      'aria-label': 'Mark set complete',
      onclick: () => {
        set.completed = !set.completed;
        checkBtn.classList.toggle('done', set.completed);
        checkBtn.textContent = set.completed ? '✓' : '';
        persist();
      },
    }, set.completed ? '✓' : '');

    return h('div', { class: 'set-row' }, [
      h('span', { class: 'set-num' }, String(i + 1)),
      h('input', {
        type: 'number',
        inputmode: 'decimal',
        placeholder: '0',
        value: set.weight,
        oninput: (e) => { set.weight = e.target.value; persist(); },
      }),
      h('input', {
        type: 'number',
        inputmode: 'numeric',
        placeholder: '0',
        value: set.reps,
        oninput: (e) => { set.reps = e.target.value; persist(); },
      }),
      checkBtn,
    ]);
  }

  async function finishWorkout() {
    const hasAnyData = session.exercises.some((ex) => ex.sets.some((s) => s.weight !== '' || s.reps !== '' || s.completed));
    if (!hasAnyData) {
      const ok = await confirmDialog('No sets were logged. Finish anyway?');
      if (!ok) return;
    }
    session.exercises.forEach((ex) => {
      ex.sets = ex.sets.filter((s) => s.weight !== '' || s.reps !== '' || s.completed);
      delete ex.lastSets;
    });
    session.dateFinished = Date.now();
    Storage.saveSession(session);
    Storage.clearActiveSession();
    showToast('Workout saved');
    App.navigate('#/history/' + session.id);
  }

  app.appendChild(page);
};

// ============================== HISTORY ==============================
Views.renderHistory = function (app) {
  const sessions = Storage.getHistory().filter((s) => s.dateFinished);
  const page = h('div', { class: 'page' });
  page.appendChild(h('div', { class: 'page-header' }, [h('h1', {}, 'History')]));

  if (sessions.length === 0) {
    page.appendChild(
      h('div', { class: 'empty-state' }, [
        h('div', { class: 'big-icon' }, '📈'),
        h('h2', {}, 'No workouts logged yet'),
        h('p', {}, 'Finish a workout and it will show up here.'),
      ])
    );
  } else {
    const list = h('div', { class: 'list' });
    sessions.forEach((s) => {
      const totalSets = s.exercises.reduce((sum, e) => sum + e.sets.length, 0);
      list.appendChild(
        h('div', {
          class: 'card history-item',
          onclick: () => App.navigate('#/history/' + s.id),
        }, [
          h('div', { class: 'info' }, [
            h('p', { class: 'h-name' }, s.planName),
            h('p', { class: 'h-date' }, `${fmtDate(s.dateStarted)} · ${s.exercises.length} exercises · ${totalSets} sets`),
          ]),
          h('span', { class: 'chev' }, '›'),
        ])
      );
    });
    page.appendChild(list);
  }

  app.appendChild(page);
};

Views.renderSessionDetail = function (app, { sessionId }) {
  const session = Storage.getSession(sessionId);
  if (!session) { App.navigate('#/history'); return; }
  const unit = Storage.getSettings().unit;

  const page = h('div', { class: 'page' });
  page.appendChild(
    h('div', { class: 'page-header' }, [
      h('button', { class: 'back', onclick: () => App.navigate('#/history') }, '‹ History'),
      h('button', {
        class: 'btn btn-icon',
        'aria-label': 'Delete session',
        onclick: async () => {
          const ok = await confirmDialog('Delete this workout from your history?');
          if (ok) {
            Storage.deleteSession(session.id);
            showToast('Deleted');
            App.navigate('#/history');
          }
        },
      }, iconTrash()),
    ])
  );

  page.appendChild(h('h1', { style: 'font-size:24px;margin-bottom:2px;' }, session.planName));
  const durationText = session.dateFinished ? ` · ${fmtDuration(session.dateFinished - session.dateStarted)}` : '';
  page.appendChild(h('p', { class: 'subtitle' }, fmtDate(session.dateStarted) + durationText));

  session.exercises.forEach((ex) => {
    const block = h('div', { class: 'card' });
    block.appendChild(h('p', { class: 'ex-title', style: 'font-weight:700;font-size:16px;margin:0 0 8px;' }, ex.name));
    if (ex.sets.length === 0) {
      block.appendChild(h('p', { class: 'text-muted' }, 'No sets logged'));
    } else {
      ex.sets.forEach((s, i) => {
        block.appendChild(
          h('div', { class: 'session-summary-row' }, [
            h('span', {}, `Set ${i + 1}`),
            h('span', {}, `${s.weight || 0} ${unit} × ${s.reps || 0}${s.completed ? '  ✓' : ''}`),
          ])
        );
      });
    }
    page.appendChild(block);
  });

  app.appendChild(page);
};

// ============================== SETTINGS ==============================
Views.renderSettings = function (app) {
  const settings = Storage.getSettings();
  const page = h('div', { class: 'page' });
  page.appendChild(h('div', { class: 'page-header' }, [h('h1', {}, 'Settings')]));

  page.appendChild(h('label', { style: 'display:block;font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px;' }, 'Weight Unit'));
  const seg = h('div', { class: 'segmented' }, [
    h('button', {
      class: settings.unit === 'lb' ? 'active' : '',
      onclick: () => { Storage.updateSettings({ unit: 'lb' }); App.navigate('#/settings'); },
    }, 'lb'),
    h('button', {
      class: settings.unit === 'kg' ? 'active' : '',
      onclick: () => { Storage.updateSettings({ unit: 'kg' }); App.navigate('#/settings'); },
    }, 'kg'),
  ]);
  page.appendChild(h('div', { class: 'card' }, [seg]));

  page.appendChild(h('div', { class: 'mt-16' }));
  page.appendChild(h('label', { style: 'display:block;font-size:13px;font-weight:600;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px;' }, 'Backup'));
  page.appendChild(
    h('div', { class: 'card stack-gap' }, [
      h('button', {
        class: 'btn btn-secondary btn-block',
        onclick: () => {
          const data = Storage.exportAll();
          const blob = new Blob([data], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = h('a', { href: url, download: `ironlog-backup-${new Date().toISOString().slice(0, 10)}.json` });
          document.body.appendChild(a);
          a.click();
          a.remove();
          URL.revokeObjectURL(url);
        },
      }, 'Export Backup'),
      h('label', { class: 'btn btn-secondary btn-block', style: 'display:flex;' }, [
        'Import Backup',
        h('input', {
          type: 'file',
          accept: 'application/json',
          style: 'display:none;',
          onchange: async (e) => {
            const file = e.target.files[0];
            if (!file) return;
            const text = await file.text();
            try {
              const ok = await confirmDialog('Importing will replace all current data. Continue?');
              if (!ok) return;
              Storage.importAll(text);
              showToast('Backup imported');
              App.navigate('#/home');
            } catch (err) {
              showToast('Invalid backup file');
            }
          },
        }),
      ]),
    ])
  );

  page.appendChild(h('div', { class: 'mt-16' }));
  page.appendChild(
    h('button', {
      class: 'btn btn-danger btn-block',
      onclick: async () => {
        const ok = await confirmDialog('Delete ALL workouts, exercises, and history? This cannot be undone.');
        if (ok) {
          Storage.importAll(JSON.stringify({ plans: [], history: [], settings: { unit: settings.unit }, activeSession: null }));
          showToast('All data cleared');
          App.navigate('#/home');
        }
      },
    }, 'Clear All Data')
  );

  page.appendChild(h('p', { class: 'text-muted', style: 'text-align:center;margin-top:24px;font-size:13px;' }, 'IronLog · your data stays on this device'));

  app.appendChild(page);
};

// ============================== ICONS ==============================
function iconPlus() {
  const s = h('span', { style: 'font-size:22px;line-height:1;font-weight:400;' }, '+');
  return s;
}
function iconPencil() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.innerHTML = '<path fill="currentColor" d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25ZM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83Z"/>';
  return svg;
}
function iconTrash() {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '18');
  svg.setAttribute('height', '18');
  svg.innerHTML = '<path fill="currentColor" d="M9 3h6l1 2h4v2H4V5h4l1-2Zm-2 6h10l-1 12H8L7 9Z"/>';
  return svg;
}

window.Views = Views;

})();
