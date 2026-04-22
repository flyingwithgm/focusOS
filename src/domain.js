import { createBlock, createSession } from './state.js';

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function getDerived(state, now = new Date()) {
  const today = startOfDay(now);
  const focusTodayMin = state.focusSessions
    .filter((s) => startOfDay(s.startedAt).getTime() === today.getTime())
    .reduce((sum, s) => sum + s.durationMin, 0);
  const doneTasks = state.tasks.filter((t) => t.status === 'done').length;
  const pendingTasks = state.tasks.filter((t) => t.status !== 'done').length;
  const overdue = state.tasks.filter(
    (t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < today,
  ).length;
  const focusLast7 = state.focusSessions
    .filter((s) => new Date(s.startedAt) >= new Date(now.getTime() - 7 * 86400000))
    .reduce((sum, s) => sum + s.durationMin, 0);

  const activeDays = new Set(state.focusSessions.map((s) => startOfDay(s.startedAt).toISOString()));
  let streak = 0;
  let cursor = today;
  while (activeDays.has(cursor.toISOString())) {
    streak += 1;
    cursor = startOfDay(new Date(cursor.getTime() - 86400000));
  }

  const completionRate = state.tasks.length ? Math.round((doneTasks / state.tasks.length) * 100) : 0;
  const blocksDone = state.scheduleBlocks.filter((b) => b.done).length;
  const adherenceRate = state.scheduleBlocks.length
    ? Math.round((blocksDone / state.scheduleBlocks.length) * 100)
    : 0;
  const xp =
    state.focusSessions.reduce(
      (sum, s) => sum + (s.result === 'done' ? 10 : s.result === 'partial' ? 5 : 1),
      0,
    ) +
    doneTasks * 5;
  const weeklyTarget = Number(state.profile.weeklyTargetMin) || 300;
  const upcomingDeadlinePressure = (state.events || []).filter((e) => {
    if (!['exam', 'deadline'].includes(e.type)) return false;
    const diff = new Date(e.date).getTime() - now.getTime();
    return diff >= 0 && diff < 3 * 86400000;
  }).length;
  const riskScore = Math.max(
    0,
    100 -
      completionRate -
      Math.min(35, overdue * 8) -
      Math.min(20, upcomingDeadlinePressure * 6) -
      (weeklyTarget ? Math.max(0, (weeklyTarget - focusLast7) / weeklyTarget) * 30 : 0),
  );

  return {
    now,
    focusTodayMin,
    doneTasks,
    pendingTasks,
    overdue,
    focusLast7,
    streak,
    completionRate,
    adherenceRate,
    xp,
    upcomingDeadlinePressure,
    riskScore: Math.round(riskScore),
  };
}

function getSmartInsights(state, now = new Date()) {
  const d = getDerived(state, now);
  const insights = [];
  if (d.overdue > 0) insights.push(`You have ${d.overdue} overdue tasks. Schedule a 45m rescue block.`);
  if (d.focusTodayMin === 0) insights.push('Streak guard: start a 25m session now.');
  if (d.focusLast7 < Number(state.profile.weeklyTargetMin) * 0.6) {
    insights.push('You are below weekly target pace. Add two sessions this week.');
  }
  const urgent = state.tasks.filter(
    (t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate).getTime() - now.getTime() < 172800000,
  );
  if (urgent.length) insights.push(`${urgent.length} high-risk deadlines in under 48h. Prioritize them first.`);
  if (!insights.length) insights.push('Momentum is stable. Keep your routine and protect your streak.');
  return insights;
}

function hasScheduleConflict(scheduleBlocks, candidateStartIso, durationMin) {
  const start = new Date(candidateStartIso).getTime();
  const end = start + durationMin * 60000;
  return scheduleBlocks.some((b) => {
    const bStart = new Date(b.start).getTime();
    const bEnd = new Date(b.end).getTime();
    return start < bEnd && end > bStart;
  });
}

function buildSmartActions(state, now = new Date()) {
  const d = getDerived(state, now);
  const actions = [];
  const urgent = state.tasks.filter(
    (t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate).getTime() - now.getTime() < 172800000,
  );

  if (d.overdue > 0) {
    actions.push({
      key: 'rescue-overdue',
      label: 'Schedule Rescue Block',
      detail: `${d.overdue} overdue task(s) need recovery time.`,
    });
  }
  if (d.focusTodayMin === 0) {
    actions.push({
      key: 'start-streak-guard',
      label: 'Start 25m Session',
      detail: 'Protect your streak with one focused session.',
    });
  }
  if (d.focusLast7 < Number(state.profile.weeklyTargetMin) * 0.6) {
    actions.push({
      key: 'add-two-sessions',
      label: 'Auto-Plan 2 Sessions',
      detail: 'Catch up to weekly target pace.',
    });
  }
  if (urgent.length > 0) {
    actions.push({
      key: 'open-urgent-plan',
      label: 'Review Urgent Tasks',
      detail: `${urgent.length} item(s) due in under 48h.`,
    });
  }
  const prepNeeded = (state.events || []).filter((e) => {
    if (!['exam', 'deadline'].includes(e.type)) return false;
    return !state.tasks.some((t) => t.eventId === e.id);
  });
  if (prepNeeded.length > 0) {
    actions.push({
      key: 'create-prep-tasks',
      label: 'Generate Prep Tasks',
      detail: `Create study tasks for ${prepNeeded.length} upcoming deadline(s).`,
    });
  }
  if (!actions.length) {
    actions.push({
      key: 'steady',
      label: 'Momentum Stable',
      detail: 'No rescue action needed right now.',
    });
  }
  return actions;
}

function applyAutomationAction(state, actionKey, now = new Date()) {
  const next = {
    ...state,
    scheduleBlocks: [...state.scheduleBlocks],
    tasks: [...state.tasks],
  };

  if (actionKey === 'rescue-overdue') {
    const overdue = next.tasks
      .filter((t) => t.status !== 'done' && t.dueDate && new Date(t.dueDate) < startOfDay(now))
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    if (!overdue.length) return { state: next, message: 'No overdue tasks found.' };
    const task = overdue[0];
    const slot = new Date(now.getTime() + 60 * 60000);
    const duration = Math.max(25, Math.min(60, task.estimateMin || 45));
    if (hasScheduleConflict(next.scheduleBlocks, slot.toISOString(), duration)) {
      return { state: next, message: 'Rescue slot conflicts with another block. Pick a custom time in Schedule.' };
    }
    next.scheduleBlocks.push(
      createBlock({
        taskId: task.id,
        start: slot.toISOString().slice(0, 16),
        durationMin: duration,
      }),
    );
    return { state: next, message: `Rescue block added for "${task.title}".` };
  }

  if (actionKey === 'add-two-sessions') {
    const pending = next.tasks.filter((t) => t.status !== 'done').slice(0, 2);
    if (!pending.length) return { state: next, message: 'No pending tasks available.' };
    let added = 0;
    for (let index = 0; index < pending.length; index += 1) {
      const task = pending[index];
      const slot = new Date(now.getTime() + (index + 1) * 24 * 60 * 60000);
      slot.setHours(18, 0, 0, 0);
      const duration = Math.max(25, Math.min(60, task.estimateMin || 45));
      if (!hasScheduleConflict(next.scheduleBlocks, slot.toISOString(), duration)) {
        next.scheduleBlocks.push(
          createBlock({
            taskId: task.id,
            start: slot.toISOString().slice(0, 16),
            durationMin: duration,
          }),
        );
        added += 1;
      }
    }
    if (!added) return { state: next, message: 'No free slots found for catch-up sessions.' };
    return { state: next, message: `Added ${added} catch-up session(s).` };
  }

  if (actionKey === 'create-prep-tasks') {
    const nowDate = now.getTime();
    const candidates = (next.events || []).filter((e) => {
      if (!['exam', 'deadline'].includes(e.type)) return false;
      const diff = new Date(e.date).getTime() - nowDate;
      return diff >= 0 && diff < 10 * 86400000;
    });
    let added = 0;
    candidates.forEach((e) => {
      const alreadyLinked = next.tasks.some((t) => t.eventId === e.id);
      if (alreadyLinked) return;
      next.tasks.push({
        id: crypto.randomUUID(),
        title: `Prep: ${e.title}`,
        priority: 'high',
        estimateMin: 60,
        dueDate: e.date,
        courseId: null,
        eventId: e.id,
        status: 'todo',
        createdAt: now.toISOString(),
        completedAt: null,
      });
      added += 1;
    });
    if (!added) return { state: next, message: 'No upcoming deadlines need new prep tasks.' };
    return { state: next, message: `Created ${added} prep task(s) from deadlines.` };
  }

  return { state: next, message: 'No automation applied.' };
}

function applyFocusResult(state, activeFocus, result, now = new Date(), meta = {}) {
  if (!activeFocus) return state;
  const next = {
    ...state,
    tasks: [...state.tasks],
    scheduleBlocks: [...state.scheduleBlocks],
    focusSessions: [...state.focusSessions],
  };

  const session = createSession({
    taskId: activeFocus.taskId,
    durationMin: meta.actualDurationMin || activeFocus.durationMin,
    plannedDurationMin: activeFocus.durationMin,
    startedAt: activeFocus.startedAt,
    endedAt: now.toISOString(),
    result,
    quality: meta.quality || 'focused',
    pauseCount: meta.pauseCount || 0,
    interruptionReason: meta.interruptionReason || null,
  });
  next.focusSessions.push(session);

  if (activeFocus.taskId) {
    const task = next.tasks.find((t) => t.id === activeFocus.taskId);
    if (task) {
      if (result === 'done') {
        task.status = 'done';
        task.completedAt = now.toISOString();
      }
      if (result === 'reschedule') {
        const start = new Date(now.getTime() + 24 * 60 * 60000);
        const block = createBlock({
          taskId: task.id,
          start: start.toISOString().slice(0, 16),
          durationMin: Math.max(25, Math.floor(task.estimateMin / 2)),
        });
        next.scheduleBlocks.push(block);
      }
    }
  }

  next.scheduleBlocks = next.scheduleBlocks.map((b) => {
    if (b.taskId === activeFocus.taskId && !b.done) return { ...b, done: result === 'done' };
    return b;
  });
  return next;
}

export {
  startOfDay,
  getDerived,
  getSmartInsights,
  hasScheduleConflict,
  buildSmartActions,
  applyAutomationAction,
  applyFocusResult,
};
