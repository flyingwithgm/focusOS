import { describe, expect, it } from 'vitest';
import {
  applyAutomationAction,
  applyFocusResult,
  buildSmartActions,
  getDerived,
  getSmartInsights,
  hasScheduleConflict,
} from '../src/domain.js';

function makeState() {
  return {
    profile: { name: 'Guest', weeklyTargetMin: 300, theme: 'dark' },
    courses: [{ id: 'c1', name: 'General' }],
    tasks: [],
    events: [],
    scheduleBlocks: [],
    focusSessions: [],
  };
}

describe('domain metrics', () => {
  it('calculates completion, adherence, and xp from real entities', () => {
    const state = makeState();
    state.tasks = [
      { id: 't1', status: 'done', dueDate: null },
      { id: 't2', status: 'todo', dueDate: null },
    ];
    state.scheduleBlocks = [
      { id: 'b1', done: true },
      { id: 'b2', done: false },
    ];
    state.focusSessions = [
      { startedAt: '2026-04-06T10:00:00.000Z', durationMin: 25, result: 'done' },
      { startedAt: '2026-04-05T10:00:00.000Z', durationMin: 20, result: 'partial' },
    ];

    const d = getDerived(state, new Date('2026-04-06T12:00:00.000Z'));
    expect(d.doneTasks).toBe(1);
    expect(d.pendingTasks).toBe(1);
    expect(d.focusTodayMin).toBe(25);
    expect(d.completionRate).toBe(50);
    expect(d.adherenceRate).toBe(50);
    expect(d.xp).toBe(20);
    expect(d.streak).toBe(2);
  });

  it('counts upcoming deadline pressure from events', () => {
    const state = makeState();
    state.events = [
      { id: 'e1', type: 'exam', date: '2026-04-07T10:00:00.000Z', title: 'Math Midterm' },
      { id: 'e2', type: 'deadline', date: '2026-04-08T10:00:00.000Z', title: 'Essay Due' },
    ];
    const d = getDerived(state, new Date('2026-04-06T12:00:00.000Z'));
    expect(d.upcomingDeadlinePressure).toBe(2);
  });
});

describe('focus results', () => {
  it('marks task done and marks related blocks complete on done', () => {
    const state = makeState();
    state.tasks = [{ id: 't1', status: 'todo', estimateMin: 50 }];
    state.scheduleBlocks = [{ id: 'b1', taskId: 't1', done: false }];
    const activeFocus = {
      taskId: 't1',
      durationMin: 25,
      startedAt: '2026-04-06T10:00:00.000Z',
    };

    const next = applyFocusResult(state, activeFocus, 'done', new Date('2026-04-06T10:30:00.000Z'));
    expect(next.tasks[0].status).toBe('done');
    expect(next.scheduleBlocks[0].done).toBe(true);
    expect(next.focusSessions).toHaveLength(1);
  });

  it('creates a rescue block on reschedule', () => {
    const state = makeState();
    state.tasks = [{ id: 't1', status: 'todo', estimateMin: 60 }];
    const activeFocus = {
      taskId: 't1',
      durationMin: 25,
      startedAt: '2026-04-06T10:00:00.000Z',
    };

    const next = applyFocusResult(
      state,
      activeFocus,
      'reschedule',
      new Date('2026-04-06T10:30:00.000Z'),
    );
    expect(next.scheduleBlocks).toHaveLength(1);
    expect(next.scheduleBlocks[0].taskId).toBe('t1');
  });

  it('stores strict session metadata on completion', () => {
    const state = makeState();
    state.tasks = [{ id: 't1', status: 'todo', estimateMin: 60 }];
    const activeFocus = {
      taskId: 't1',
      durationMin: 45,
      startedAt: '2026-04-06T09:00:00.000Z',
    };

    const next = applyFocusResult(state, activeFocus, 'partial', new Date('2026-04-06T09:35:00.000Z'), {
      quality: 'distracted',
      interruptionReason: 'phone call',
      pauseCount: 2,
      actualDurationMin: 28,
    });
    expect(next.focusSessions[0].durationMin).toBe(28);
    expect(next.focusSessions[0].plannedDurationMin).toBe(45);
    expect(next.focusSessions[0].quality).toBe('distracted');
    expect(next.focusSessions[0].interruptionReason).toBe('phone call');
    expect(next.focusSessions[0].pauseCount).toBe(2);
  });
});

describe('smart recommendations', () => {
  it('returns actionable guidance from overdue and weekly pace', () => {
    const state = makeState();
    state.tasks = [
      { id: 't1', status: 'todo', dueDate: '2026-04-04' },
      { id: 't2', status: 'todo', dueDate: '2026-04-07' },
    ];
    const insights = getSmartInsights(state, new Date('2026-04-06T12:00:00.000Z'));
    expect(insights.length).toBeGreaterThan(0);
    expect(insights.join(' ')).toContain('overdue');
  });
});

describe('automation actions', () => {
  it('detects schedule conflicts', () => {
    const state = makeState();
    state.scheduleBlocks = [
      {
        id: 'b1',
        start: '2026-04-06T10:00:00.000Z',
        end: '2026-04-06T10:45:00.000Z',
      },
    ];
    const hasConflict = hasScheduleConflict(state.scheduleBlocks, '2026-04-06T10:15:00.000Z', 30);
    expect(hasConflict).toBe(true);
  });

  it('builds actionable smart cards', () => {
    const state = makeState();
    state.tasks = [{ id: 't1', status: 'todo', dueDate: '2026-04-04' }];
    const actions = buildSmartActions(state, new Date('2026-04-06T12:00:00.000Z'));
    expect(actions.length).toBeGreaterThan(0);
    expect(actions.some((a) => a.key === 'rescue-overdue')).toBe(true);
  });

  it('offers prep-task generation when deadlines have no linked tasks', () => {
    const state = makeState();
    state.events = [{ id: 'e1', type: 'exam', date: '2026-04-08', title: 'Chem Exam' }];
    const actions = buildSmartActions(state, new Date('2026-04-06T12:00:00.000Z'));
    expect(actions.some((a) => a.key === 'create-prep-tasks')).toBe(true);
  });

  it('applies rescue automation by adding a schedule block', () => {
    const state = makeState();
    state.tasks = [{ id: 't1', status: 'todo', dueDate: '2026-04-04', estimateMin: 45 }];
    const result = applyAutomationAction(state, 'rescue-overdue', new Date('2026-04-06T08:00:00.000Z'));
    expect(result.state.scheduleBlocks).toHaveLength(1);
    expect(result.message).toContain('Rescue block added');
  });

  it('creates prep tasks from upcoming deadlines', () => {
    const state = makeState();
    state.events = [{ id: 'e1', type: 'deadline', date: '2026-04-09', title: 'Lab Report' }];
    const result = applyAutomationAction(state, 'create-prep-tasks', new Date('2026-04-06T10:00:00.000Z'));
    expect(result.state.tasks).toHaveLength(1);
    expect(result.state.tasks[0].eventId).toBe('e1');
  });
});
