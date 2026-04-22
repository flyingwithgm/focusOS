const STORAGE_KEY = "focus-os-state-v1";

const defaultState = {
  meta: {
    updatedAt: new Date().toISOString(),
    cloudLastSyncedAt: null,
  },
  profile: {
    name: "Guest",
    weeklyTargetMin: 300,
    theme: "dark",
    focusMode: false,
    breakReminderMin: 45,
    notificationsEnabled: false,
    authDisplayName: "",
    authEmail: "",
    authProvider: "",
    authUid: "",
    authPhotoUrl: "",
  },
  moodLogs: [],
  courses: [
    { id: crypto.randomUUID(), name: "General", creditHours: 3, meetingsPerWeek: 2 },
  ],
  classSessions: [],
  gpa: {
    setupCompleted: false,
    scaleId: "ug",
    customScale: [],
    target: 3.5,
    baselineValue: 0,
    baselineCredits: 0,
    semesters: [],
    selectedSemesterId: null,
    courseGrades: {},
  },
  tasks: [],
  events: [],
  scheduleBlocks: [],
  focusSessions: [],
};

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(defaultState);
  try {
    const parsed = JSON.parse(raw);
    return {
      ...structuredClone(defaultState),
      ...parsed,
      meta: { ...defaultState.meta, ...(parsed.meta || {}) },
      profile: { ...defaultState.profile, ...(parsed.profile || {}) },
      courses: parsed.courses?.length ? parsed.courses.map((course) => ({
        id: course.id || crypto.randomUUID(),
        name: course.name || "Untitled Course",
        creditHours: Number(course.creditHours) || 3,
        meetingsPerWeek: Number(course.meetingsPerWeek) || 2,
      })) : structuredClone(defaultState.courses),
      classSessions: parsed.classSessions || [],
      gpa: {
        ...defaultState.gpa,
        ...(parsed.gpa || {}),
        courseGrades: parsed.gpa?.courseGrades || {},
        customScale: Array.isArray(parsed.gpa?.customScale) ? parsed.gpa.customScale : [],
        semesters: Array.isArray(parsed.gpa?.semesters) ? parsed.gpa.semesters : [],
      },
      tasks: parsed.tasks || [],
      events: parsed.events || [],
      scheduleBlocks: parsed.scheduleBlocks || [],
      focusSessions: parsed.focusSessions || [],
      moodLogs: parsed.moodLogs || [],
    };
  } catch {
    return structuredClone(defaultState);
  }
}

function saveState(state) {
  state.meta = {
    ...(state.meta || {}),
    updatedAt: new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createTask(input) {
  return {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    priority: input.priority,
    estimateMin: Number(input.estimateMin) || 45,
    dueDate: input.dueDate || null,
    courseId: input.courseId || null,
    status: "todo",
    createdAt: new Date().toISOString(),
    completedAt: null,
  };
}

function createEvent(input) {
  return {
    id: crypto.randomUUID(),
    title: input.title.trim(),
    type: input.type,
    date: input.date,
    createdAt: new Date().toISOString(),
  };
}

function createBlock(input) {
  const start = new Date(input.start);
  const durationMin = Number(input.durationMin) || 45;
  const end = new Date(start.getTime() + durationMin * 60000);
  return {
    id: crypto.randomUUID(),
    taskId: input.taskId,
    start: start.toISOString(),
    end: end.toISOString(),
    durationMin,
    done: false,
    createdAt: new Date().toISOString(),
  };
}

function createSession(input) {
  return {
    id: crypto.randomUUID(),
    taskId: input.taskId || null,
    durationMin: Number(input.durationMin) || 25,
    plannedDurationMin: Number(input.plannedDurationMin) || Number(input.durationMin) || 25,
    startedAt: input.startedAt,
    endedAt: input.endedAt || new Date().toISOString(),
    result: input.result,
    quality: input.quality || "focused",
    pauseCount: Number(input.pauseCount) || 0,
    interruptionReason: input.interruptionReason || null,
  };
}

export {
  STORAGE_KEY,
  loadState,
  saveState,
  createTask,
  createEvent,
  createBlock,
  createSession,
};
