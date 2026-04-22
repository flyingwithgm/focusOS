import '@fontsource/sora/400.css';
import '@fontsource/sora/500.css';
import '@fontsource/sora/600.css';
import '@fontsource/sora/700.css';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  LinearScale,
  DoughnutController,
  LineController,
  LineElement,
  Legend,
  PointElement,
  Filler,
  Tooltip,
} from 'chart.js';
import {
  Activity,
  CalendarX2,
  Blocks,
  BookOpenCheck,
  CalendarCheck2,
  CalendarDays,
  CalendarPlus,
  ChartColumn,
  CheckCheck,
  Clock3,
  Gauge,
  House,
  ListChecks,
  ListPlus,
  MoonStar,
  PieChart,
  Quote,
  Sparkles,
  SquareStack,
  Target,
  TimerReset,
  UserRound,
  Zap,
  Search,
  X,
  PanelLeftOpen,
  Radar,
  ChartNoAxesColumn,
  History,
  NotebookPen,
  Database,
  MapPin,
  SlidersHorizontal,
  CalendarHeart,
  SunDim,
  Siren,
  createIcons,
} from 'lucide';
import Fuse from 'fuse.js';
import {
  STORAGE_KEY,
  loadState,
  saveState,
  createTask,
  createEvent,
  createBlock,
} from "./state.js";
import {
  auth,
  isFirebaseConfigured,
  loadUserCloudState,
  onAuthStateChanged,
  saveUserCloudState,
  signInGuestUser,
  signInWithGooglePopup,
  signInWithGoogleRedirect,
  signOutUser,
  trackEvent,
  upgradeAnonymousWithGoogle,
  upgradeAnonymousWithGoogleRedirect,
  resolveRedirectAuthResult,
} from "./firebase.js";
import { featureFlags } from "./featureFlags.js";
import {
  getDerived,
  getSmartInsights,
  hasScheduleConflict,
  buildSmartActions,
  applyAutomationAction,
  applyFocusResult,
} from "./domain.js";
import {
  clampNumber,
  combineDateAndTime,
  findScaleRowByGrade,
  findScaleRowByScore,
  formatDate,
  formatDateTime,
  formatRelativeMinutes,
  formatWeekLabel,
  getRowMidScore,
  getWeekStart,
  parseCustomScale,
} from "./appShared.js";
import {
  applyAuthIdentityToProfile as buildProfileFromAuth,
  formatFirebaseError,
  getAuthModePreference as readAuthModePreference,
  getAuthPendingState as readAuthPendingState,
  getNotificationPermissionState,
  getVisibleAuthState as deriveVisibleAuthState,
  markOnboardingComplete as persistOnboardingComplete,
  setAuthModePreference as writeAuthModePreference,
  setAuthPendingState as writeAuthPendingState,
  shouldShowAuthGate as shouldOpenAuthGate,
  shouldUseRedirectAuth,
} from "./appAuth.js";
import {
  hapticFeedback,
  showConfetti,
  addTooltip,
  contextMenu,
  undoToast,
  renderBadges,
  demoTour,
  generateSampleData,
  smoothThemeToggle,
  initProgressiveDisclosure,
  getWeeklyComparison,
  detectBurnout,
  getStreakRecovery,
  getStudyTips,
  getGoalProgress,
  generateShareableStats,
  detectScheduleConflicts,
  buildEnhancedCommandData,
} from "./enhancements.js";
import { initAllFeatures } from "./integration.js";

Chart.register(
  ArcElement,
  DoughnutController,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Filler,
  CategoryScale,
  LinearScale,
  Tooltip,
  Legend,
);

const app = {
  state: loadState(),
  activeView: "home",
  taskFilter: "all",
  timer: null,
  activeFocus: null,
  charts: {
    tasks: null,
    priority: null,
    weekly: null,
    gpaTrend: null,
  },
  commandFuse: null,
  commandActions: [],
  commandSelectedIndex: 0,
  recentCommandIds: [],
  smartTab: 'overview',
  analyticsTab: 'progress',
  touchStartX: null,
  touchStartY: null,
  undoAction: null,
  undoTimer: null,
  statusTimer: null,
  dayPhaseTimer: null,
  scrollRaf: null,
  navMorphTimer: null,
  screenMorphTimer: null,
  morphNamedNodes: [],
  reminderTimer: null,
  deliveredReminderIds: new Set(),
  authUser: null,
  authReady: false,
  authError: "",
  cloudSyncTimer: null,
  cloudSyncBusy: false,
  gpaWhatIf: {
    courseId: null,
    grade: "",
  },
  timetableWeekOffset: 0,
  timetableSelectedDay: null,
  activeClassDetailId: null,
};

const ONBOARDING_KEY = "focus-os-onboarded-v1";
const ACTIVE_FOCUS_KEY = "focus-os-active-focus-v1";
const AUTH_MODE_KEY = "focus-os-auth-mode-v1";
const AUTH_PENDING_KEY = "focus-os-auth-pending-v1";
const APP_VERSION = typeof __APP_VERSION__ !== "undefined" ? __APP_VERSION__ : "dev";

const viewOrder = ["home", "plan", "calendar", "schedule", "analytics", "smart", "profile"];

function getEnabledViews() {
  return viewOrder.filter((view) => featureFlags[view] !== false);
}

const els = {
  appShell: document.querySelector(".app-shell"),
  overlayRoot: document.querySelector("#overlay-root"),
  statusMessage: document.querySelector("#status-message"),
  statusIndicator: document.querySelector("#status-indicator"),
  statusText: document.querySelector("#status-text"),
  statusUndo: document.querySelector("#status-undo"),
  pageTitle: document.querySelector("#page-title"),
  pageSubtitle: document.querySelector("#page-subtitle"),
  commandShortcut: document.querySelector("#command-shortcut"),
  ambientField: document.querySelector("#ambient-field"),
  views: document.querySelectorAll(".view"),
  navButtons: document.querySelectorAll(".nav-btn"),
  foldCards: document.querySelectorAll(".fold-card"),
  themeToggle: document.querySelector("#theme-toggle"),
  spacesOpen: document.querySelector("#spaces-open"),
  spacesClose: document.querySelector("#spaces-close"),
  spacesDrawer: document.querySelector("#spaces-drawer"),
  drawerBackdrop: document.querySelector("#drawer-backdrop"),
  spaceItems: document.querySelectorAll("[data-space-view]"),
  commandPalette: document.querySelector("#command-palette"),
  commandInput: document.querySelector("#command-input"),
  commandResults: document.querySelector("#command-results"),
  railSummary: document.querySelector("#rail-summary"),
  railItems: document.querySelector("#rail-items"),
  desktopWeekBadge: document.querySelector("#desktop-week-badge"),
  desktopAddCourse: document.querySelector("#desktop-add-course"),
  desktopExportJson: document.querySelector("#desktop-export-json"),
  desktopSettingsLink: document.querySelector("#desktop-settings-link"),
  desktopProfileLink: document.querySelector("#desktop-profile-link"),
  desktopProfileAvatar: document.querySelector("#desktop-profile-avatar"),
  desktopProfileImage: document.querySelector("#desktop-profile-image"),
  desktopProfileName: document.querySelector("#desktop-profile-name"),
  desktopProfileMeta: document.querySelector("#desktop-profile-meta"),
  desktopDoneTasks: document.querySelector("#desktop-done-tasks"),
  desktopPendingTasks: document.querySelector("#desktop-pending-tasks"),
  desktopOverdueTasks: document.querySelector("#desktop-overdue-tasks"),
  desktopFocusSeven: document.querySelector("#desktop-focus-seven"),
  desktopTaskCompletionLabel: document.querySelector("#desktop-task-completion-label"),
  desktopTaskCompletionBar: document.querySelector("#desktop-task-completion-bar"),
  desktopScheduleAdherenceLabel: document.querySelector("#desktop-schedule-adherence-label"),
  desktopScheduleAdherenceBar: document.querySelector("#desktop-schedule-adherence-bar"),
  desktopDeadlineRiskLabel: document.querySelector("#desktop-deadline-risk-label"),
  desktopDeadlineRiskBar: document.querySelector("#desktop-deadline-risk-bar"),
  desktopCourseList: document.querySelector("#desktop-course-list"),
  desktopConsistencyBadge: document.querySelector("#desktop-consistency-badge"),
  desktopConsistencyRing: document.querySelector("#desktop-consistency-ring"),
  desktopConsistencyLabel: document.querySelector("#desktop-consistency-label"),
  desktopConsistencyFocus: document.querySelector("#desktop-consistency-focus"),
  desktopConsistencyTarget: document.querySelector("#desktop-consistency-target"),
  desktopConsistencyStreak: document.querySelector("#desktop-consistency-streak"),
  desktopSmartList: document.querySelector("#desktop-smart-list"),
  desktopTodaySchedule: document.querySelector("#desktop-today-schedule"),
  focusStartForm: document.querySelector("#focus-start-form"),
  focusCta: document.querySelector("#focus-start-form .focus-cta"),
  focusTask: document.querySelector("#focus-task"),
  focusDuration: document.querySelector("#focus-duration"),
  focusActive: document.querySelector("#focus-active"),
  focusStage: document.querySelector("#focus-active .focus-stage"),
  focusRingProgress: document.querySelector("#focus-ring-progress"),
  focusRingLabel: document.querySelector("#focus-ring-label"),
  focusActiveLabel: document.querySelector("#focus-active-label"),
  focusCountdown: document.querySelector("#focus-countdown"),
  focusComplete: document.querySelector("#focus-complete"),
  focusPartial: document.querySelector("#focus-partial"),
  focusReschedule: document.querySelector("#focus-reschedule"),
  focusTogglePause: document.querySelector("#focus-toggle-pause"),
  focusQuality: document.querySelector("#focus-quality"),
  focusReason: document.querySelector("#focus-reason"),
  taskForm: document.querySelector("#task-form"),
  taskTitle: document.querySelector("#task-title"),
  taskPriority: document.querySelector("#task-priority"),
  taskEstimate: document.querySelector("#task-estimate"),
  taskDue: document.querySelector("#task-due"),
  taskCourse: document.querySelector("#task-course"),
  taskList: document.querySelector("#task-list"),
  taskFilters: document.querySelectorAll(".chip"),
  eventForm: document.querySelector("#event-form"),
  eventType: document.querySelector("#event-type"),
  eventDate: document.querySelector("#event-date"),
  eventTitle: document.querySelector("#event-title"),
  eventFormPreview: document.querySelector("#event-form-preview"),
  eventFormChip: document.querySelector("#event-form-chip"),
  eventList: document.querySelector("#event-list"),
  classForm: document.querySelector("#class-form"),
  classCourse: document.querySelector("#class-course"),
  classCreditHours: document.querySelector("#class-credit-hours"),
  classDay: document.querySelector("#class-day"),
  classVenue: document.querySelector("#class-venue"),
  classLecturer: document.querySelector("#class-lecturer"),
  classStartTime: document.querySelector("#class-start-time"),
  classEndTime: document.querySelector("#class-end-time"),
  classReminder: document.querySelector("#class-reminder"),
  classRepeatMode: document.querySelector("#class-repeat-mode"),
  classOneoffDate: document.querySelector("#class-oneoff-date"),
  classOneoffWrap: document.querySelector("#class-oneoff-wrap"),
  classColor: document.querySelector("#class-color"),
  className: document.querySelector("#class-name"),
  classSubmitTop: document.querySelector("#class-submit-top"),
  classSubmitQuick: document.querySelector("#class-submit-quick"),
  classFormPanel: document.querySelector("#class-form-panel"),
  classFormPreview: document.querySelector("#class-form-preview"),
  classReset: document.querySelector("#class-reset"),
  classSave: document.querySelector("#class-save"),
  ttPrevWeek: document.querySelector("#tt-prev-week"),
  ttTodayWeek: document.querySelector("#tt-today-week"),
  ttNextWeek: document.querySelector("#tt-next-week"),
  ttWeekLabel: document.querySelector("#tt-week-label"),
  ttWeeklySummary: document.querySelector("#tt-weekly-summary"),
  ttWarnings: document.querySelector("#tt-warnings"),
  ttSuggestions: document.querySelector("#tt-suggestions"),
  timetableGrid: document.querySelector("#timetable-grid"),
  classList: document.querySelector("#class-list"),
  classListPanel: document.querySelector("#class-list-panel"),
  ttSessionCount: document.querySelector("#tt-session-count"),
  ttCourseState: document.querySelector("#tt-course-state"),
  classDetailSheet: document.querySelector("#class-detail-sheet"),
  classDetailBackdrop: document.querySelector("#class-detail-backdrop"),
  classDetailContent: document.querySelector("#class-detail-content"),
  classDetailClose: document.querySelector("#class-detail-close"),
  calTotal: document.querySelector("#cal-total"),
  calUpcoming: document.querySelector("#cal-upcoming"),
  calPast: document.querySelector("#cal-past"),
  calUrgent: document.querySelector("#cal-urgent"),
  scheduleForm: document.querySelector("#schedule-form"),
  scheduleTask: document.querySelector("#schedule-task"),
  scheduleStart: document.querySelector("#schedule-start"),
  scheduleDuration: document.querySelector("#schedule-duration"),
  scheduleList: document.querySelector("#schedule-list"),
  schTodayCount: document.querySelector("#sch-today-count"),
  schDoneCount: document.querySelector("#sch-done-count"),
  schPlannedMin: document.querySelector("#sch-planned-min"),
  schNextUp: document.querySelector("#sch-next-up"),
  todaySummary: document.querySelector("#today-summary"),
  homeFocusMin: document.querySelector("#home-focus-min"),
  homeStreak: document.querySelector("#home-streak"),
  homeXp: document.querySelector("#home-xp"),
  homeOverdue: document.querySelector("#home-overdue"),
  homeProfileName: document.querySelector("#home-profile-name"),
  homeProfileEmail: document.querySelector("#home-profile-email"),
  homeAvatarLetter: document.querySelector("#home-avatar-letter"),
  homeAvatarImage: document.querySelector("#home-avatar-image"),
  homeStreakPill: document.querySelector("#home-streak-pill"),
  homeLevelMeta: document.querySelector("#home-level-meta"),
  homeLevelProgress: document.querySelector("#home-level-progress"),
  homeSignalCount: document.querySelector("#home-signal-count"),
  signalList: document.querySelector("#signal-list"),
  homeTopTasks: document.querySelector("#home-top-tasks"),
  proactiveList: document.querySelector("#proactive-list"),
  examModePanel: document.querySelector("#exam-mode-panel"),
  examPriorityList: document.querySelector("#exam-priority-list"),
  analytics: {
    scoreBadge: document.querySelector("#a-score-badge"),
    done: document.querySelector("#a-done"),
    pending: document.querySelector("#a-pending"),
    overdue: document.querySelector("#a-overdue"),
    focus7: document.querySelector("#a-focus7"),
    completion: document.querySelector("#a-completion"),
    completionBar: document.querySelector("#a-completion-bar"),
    adherence: document.querySelector("#a-adherence"),
    adherenceBar: document.querySelector("#a-adherence-bar"),
    risk: document.querySelector("#a-risk"),
    riskBar: document.querySelector("#a-risk-bar"),
    taskChart: document.querySelector("#a-task-chart"),
    priorityChart: document.querySelector("#a-priority-chart"),
    weeklyChart: document.querySelector("#a-weekly-chart"),
    sessionHistory: document.querySelector("#a-session-history"),
    insightList: document.querySelector("#a-insight-list"),
    weeklyReview: document.querySelector("#a-weekly-review"),
    generatePlan: document.querySelector("#a-generate-plan"),
    consistencyRing: document.querySelector("#a-consistency-ring"),
    consistencyLabel: document.querySelector("#a-consistency-label"),
    tabs: document.querySelectorAll("[data-analytics-tab]"),
    panels: document.querySelectorAll("[data-analytics-panel]"),
  },
  smartList: document.querySelector("#smart-list"),
  smartPlannerList: document.querySelector("#smart-planner-list"),
  smartWellnessList: document.querySelector("#smart-wellness-list"),
  smartGpaList: document.querySelector("#smart-gpa-list"),
  gpaSetup: document.querySelector("#gpa-setup"),
  gpaScaleSelect: document.querySelector("#gpa-scale-select"),
  gpaTarget: document.querySelector("#gpa-target"),
  gpaCurrent: document.querySelector("#gpa-current"),
  gpaCurrentCredits: document.querySelector("#gpa-current-credits"),
  gpaCustomScale: document.querySelector("#gpa-custom-scale"),
  gpaApplyCustom: document.querySelector("#gpa-apply-custom"),
  gpaCompleteSetup: document.querySelector("#gpa-complete-setup"),
  gpaResetSetup: document.querySelector("#gpa-reset-setup"),
  gpaSummary: document.querySelector("#gpa-summary"),
  gpaScoreChip: document.querySelector("#gpa-score-chip"),
  gpaSemesterName: document.querySelector("#gpa-semester-name"),
  gpaAddSemester: document.querySelector("#gpa-add-semester"),
  gpaSemesterSelect: document.querySelector("#gpa-semester-select"),
  gpaSemesterGpa: document.querySelector("#gpa-semester-gpa"),
  gpaCourseForm: document.querySelector("#gpa-course-form"),
  gpaCourseLink: document.querySelector("#gpa-course-link"),
  gpaCourseName: document.querySelector("#gpa-course-name"),
  gpaCourseCredit: document.querySelector("#gpa-course-credit"),
  gpaGradeMode: document.querySelector("#gpa-grade-mode"),
  gpaGradeScore: document.querySelector("#gpa-grade-score"),
  gpaGradeLetter: document.querySelector("#gpa-grade-letter"),
  gpaWhatifCourse: document.querySelector("#gpa-whatif-course"),
  gpaWhatifGrade: document.querySelector("#gpa-whatif-grade"),
  gpaWhatifResult: document.querySelector("#gpa-whatif-result"),
  gpaTrendChart: document.querySelector("#gpa-trend-chart"),
  wellnessMoodButtons: document.querySelectorAll("[data-mood]"),
  wellnessLastMood: document.querySelector("#wellness-last-mood"),
  smartTabs: document.querySelectorAll("[data-smart-tab]"),
  smartPanels: document.querySelectorAll("[data-smart-panel]"),
  profileForm: document.querySelector("#profile-form"),
  profileName: document.querySelector("#profile-name"),
  profileWeeklyTarget: document.querySelector("#profile-weekly-target"),
  profileAuthIdentity: document.querySelector("#profile-auth-identity"),
  focusModeToggle: document.querySelector("#focus-mode-toggle"),
  breakReminderMin: document.querySelector("#break-reminder-min"),
  saveSettings: document.querySelector("#save-settings"),
  exportData: document.querySelector("#export-data"),
  importDataTrigger: document.querySelector("#import-data-trigger"),
  importDataFile: document.querySelector("#import-data-file"),
  resetData: document.querySelector("#reset-data"),
  courseForm: document.querySelector("#course-form"),
  courseName: document.querySelector("#course-name"),
  courseCreditHours: document.querySelector("#course-credit-hours"),
  courseMeetings: document.querySelector("#course-meetings"),
  courseList: document.querySelector("#course-list"),
  authStatusChip: document.querySelector("#auth-status-chip"),
  authStatusText: document.querySelector("#auth-status-text"),
  authSyncText: document.querySelector("#auth-sync-text"),
  profileAccountCard: document.querySelector(".profile-account-card"),
  authGoogleBtn: document.querySelector("#auth-google-btn"),
  authGuestBtn: document.querySelector("#auth-guest-btn"),
  authSyncBtn: document.querySelector("#auth-sync-btn"),
  authSignoutBtn: document.querySelector("#auth-signout-btn"),
  topAccountChip: document.querySelector("#top-account-chip"),
  topAccountAvatar: document.querySelector("#top-account-avatar"),
  topAccountLabel: document.querySelector("#top-account-label"),
  authGate: document.querySelector("#auth-gate"),
  authGateGoogleBtn: document.querySelector("#auth-gate-google-btn"),
  authGateGuestBtn: document.querySelector("#auth-gate-guest-btn"),
  authGateLocalBtn: document.querySelector("#auth-gate-local-btn"),
  authGateStatus: document.querySelector("#auth-gate-status"),
  quickTiles: document.querySelectorAll("[data-view-jump]"),
  onboardingOverlay: document.querySelector("#onboarding-overlay"),
  onboardingForm: document.querySelector("#onboarding-form"),
  onboardingName: document.querySelector("#onboarding-name"),
  onboardingTarget: document.querySelector("#onboarding-target"),
  onboardingTheme: document.querySelector("#onboarding-theme"),
  onboardingChecklist: document.querySelector("#onboarding-checklist"),
  onboardingProgressLabel: document.querySelector("#onboarding-progress-label"),
  onboardingProgressFill: document.querySelector("#onboarding-progress-fill"),
  onboardingNotifyBtn: document.querySelector("#onboarding-notify-btn"),
  onboardingNotifyStatus: document.querySelector("#onboarding-notify-status"),
  onboardingAuthStatus: document.querySelector("#onboarding-auth-status"),
  onboardingAuthGuestBtn: document.querySelector("#onboarding-auth-guest-btn"),
  onboardingAuthGoogleBtn: document.querySelector("#onboarding-auth-google-btn"),
  bootOverlay: document.querySelector("#boot-overlay"),
  notificationPermissionBtn: document.querySelector("#notification-permission-btn"),
  notificationPermissionStatus: document.querySelector("#notification-permission-status"),
};

function syncResponsiveLayoutMode() {
  const useDesktopShell = window.matchMedia("(min-width: 1024px)").matches;
  document.body.classList.toggle("layout-v2", useDesktopShell);
  if (els.appShell) els.appShell.classList.toggle("layout-v2-shell", useDesktopShell);
}

function mountOverlayRoot() {
  if (!(els.overlayRoot instanceof HTMLElement)) return;
  [
    document.querySelector("#boot-overlay"),
    document.querySelector("#auth-gate"),
    document.querySelector("#onboarding-overlay"),
    document.querySelector("#spaces-drawer"),
    document.querySelector("#drawer-backdrop"),
    document.querySelector("#command-palette"),
    document.querySelector("#focus-active"),
  ].forEach((node) => {
    if (node instanceof HTMLElement && node.parentElement !== els.overlayRoot) {
      els.overlayRoot.appendChild(node);
    }
  });
}

function showStatus(message, options = {}) {
  if (!els.statusMessage) return;
  const tone = String(options.tone || "info");
  const indicatorLabel = {
    info: "INFO",
    success: "DONE",
    warning: "ALERT",
    error: "ERROR",
  }[tone] || "INFO";
  if (els.statusText) {
    els.statusText.textContent = message;
  } else {
    els.statusMessage.textContent = message;
  }
  if (els.statusIndicator) {
    els.statusIndicator.textContent = indicatorLabel;
  }
  els.statusMessage.dataset.tone = tone;
  els.statusMessage.classList.remove("hidden");
  if (app.statusTimer) {
    clearTimeout(app.statusTimer);
  }
  const hideAfterMs = Number(options.durationMs) || (app.undoAction ? 6200 : 2800);
  app.statusTimer = setTimeout(() => {
    els.statusMessage.classList.add("hidden");
  }, hideAfterMs);
}

function setButtonBusy(button, busy, busyLabel, idleLabel = "") {
  if (!(button instanceof HTMLElement)) return;
  if (busy) {
    if (!button.dataset.idleLabel) {
      button.dataset.idleLabel = idleLabel || button.textContent || "";
    }
    button.disabled = true;
    button.classList.add("is-busy");
    button.textContent = busyLabel || "Working...";
    return;
  }
  button.disabled = false;
  button.classList.remove("is-busy");
  button.textContent = idleLabel || button.dataset.idleLabel || button.textContent || "";
  if (button.dataset.idleLabel) delete button.dataset.idleLabel;
}

function getSubmitButton(form) {
  if (!(form instanceof HTMLFormElement)) return null;
  const explicit = form.querySelector('button[type="submit"]');
  return explicit instanceof HTMLButtonElement ? explicit : null;
}

function clearUndoAction() {
  app.undoAction = null;
  if (app.undoTimer) {
    clearTimeout(app.undoTimer);
    app.undoTimer = null;
  }
  if (els.statusUndo) {
    els.statusUndo.classList.add("hidden");
  }
}

function setUndoAction(action) {
  clearUndoAction();
  app.undoAction = action;
  if (els.statusUndo) {
    els.statusUndo.classList.remove("hidden");
  }
  app.undoTimer = setTimeout(() => {
    clearUndoAction();
  }, 6000);
}

function openTimetableComposer() {
  if (els.classFormPanel instanceof HTMLElement && els.classFormPanel.tagName === "DETAILS") {
    els.classFormPanel.open = true;
  }
  syncClassFormState();
  setActiveView("calendar");
  requestAnimationFrame(() => {
    els.classCourse?.focus();
    els.classFormPanel?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

function resetClassFormDefaults() {
  if (!els.classForm) return;
  els.classForm.reset();
  if (els.classColor) els.classColor.value = "#57a3ff";
  if (els.classCreditHours) els.classCreditHours.value = "3";
  if (els.classReminder) els.classReminder.value = "30";
  if (els.classRepeatMode) els.classRepeatMode.value = "weekly";
  syncClassFormState();
}

function updateClassChipState(selector, activeValue, datasetKey) {
  document.querySelectorAll(selector).forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    node.classList.toggle("is-active", String(node.dataset[datasetKey] || "") === String(activeValue));
  });
}

function syncClassFormState() {
  const selectedCourse = app.state.courses.find((course) => course.id === els.classCourse?.value);
  const repeatMode = els.classRepeatMode?.value || "weekly";
  const dayLabel = WEEKDAY_LABELS[Number(els.classDay?.value ?? 1)] || "Monday";
  const startTime = els.classStartTime?.value || "--:--";
  const endTime = els.classEndTime?.value || "--:--";
  const title = els.className?.value?.trim() || selectedCourse?.name || "Class session";
  const venue = els.classVenue?.value?.trim();
  const lecturer = els.classLecturer?.value?.trim();

  if (els.classCreditHours && selectedCourse) {
    els.classCreditHours.value = String(Number(selectedCourse.creditHours) || 3);
  }
  if (els.classOneoffWrap instanceof HTMLElement) {
    const isOneoff = repeatMode === "oneoff";
    els.classOneoffWrap.classList.toggle("hidden", !isOneoff);
    if (els.classOneoffDate) {
      els.classOneoffDate.required = isOneoff;
      if (!isOneoff) {
        els.classOneoffDate.value = "";
      }
    }
  }
  if (els.classSave) {
    els.classSave.textContent = repeatMode === "oneoff" ? "Save One-off Session" : "Save Weekly Class";
  }
  updateClassChipState("[data-class-day]", els.classDay?.value || "1", "classDay");
  updateClassChipState("[data-class-repeat]", repeatMode, "classRepeat");
  updateClassChipState("[data-class-reminder]", els.classReminder?.value || "30", "classReminder");
  updateClassChipState("[data-class-color]", els.classColor?.value || "#57a3ff", "classColor");
  if (els.classFormPreview) {
    const chips = [
      `<span class="class-preview-chip">${dayLabel}</span>`,
      `<span class="class-preview-chip">${startTime} - ${endTime}</span>`,
      venue ? `<span class="class-preview-chip">${venue}</span>` : "",
      lecturer ? `<span class="class-preview-chip">${lecturer}</span>` : "",
      `<span class="class-preview-chip">${repeatMode === "oneoff" ? "One-off" : "Repeats weekly"}</span>`,
    ].filter(Boolean).join("");
    els.classFormPreview.innerHTML = `
      <strong>${title}</strong>
      <small>${selectedCourse?.name || "Choose a course to anchor this session."}</small>
      <div class="class-preview-chips">${chips}</div>
    `;
  }
}

function getNextClassOccurrence(session, now = new Date()) {
  if (!session) return null;
  const repeatMode = session.repeatMode || "weekly";
  if (repeatMode === "oneoff") {
    const when = combineDateAndTime(session.oneoffDate, session.startTime);
    if (!when || when < now) return null;
    return when;
  }
  const targetDay = Number(session.day);
  if (!Number.isFinite(targetDay)) return null;
  const candidate = new Date(now);
  candidate.setSeconds(0, 0);
  const diffDays = (targetDay - candidate.getDay() + 7) % 7;
  candidate.setDate(candidate.getDate() + diffDays);
  const [hours, minutes] = String(session.startTime || "00:00").split(":").map((part) => Number(part) || 0);
  candidate.setHours(hours, minutes, 0, 0);
  if (candidate < now) {
    candidate.setDate(candidate.getDate() + 7);
  }
  return candidate;
}

function collectSignalItems(state, now = new Date()) {
  const items = [];
  const targetMin = Number(state.profile?.weeklyTargetMin) || 300;
  const derived = getDerived(state, now);
  const activeCourses = new Map((state.courses || []).map((course) => [course.id, course]));

  (state.classSessions || []).forEach((session) => {
    const startsAt = getNextClassOccurrence(session, now);
    if (!startsAt) return;
    const minutesUntil = (startsAt.getTime() - now.getTime()) / 60000;
    if (minutesUntil < -5 || minutesUntil > 24 * 60) return;
    const course = activeCourses.get(session.courseId);
    const reminderMin = clampNumber(session.reminderMin, 5, 180, 30);
    items.push({
      id: `class-${session.id}-${startsAt.toISOString().slice(0, 16)}`,
      level: minutesUntil <= reminderMin ? "high" : "medium",
      title: `${session.className || course?.name || "Class"} coming up`,
      detail: `${formatRelativeMinutes(minutesUntil)} • ${session.venue || "Venue not set"} • ${session.startTime}-${session.endTime}`,
      deliverAt: new Date(startsAt.getTime() - reminderMin * 60000),
    });
  });

  (state.events || []).forEach((event) => {
    const when = new Date(event.date);
    if (Number.isNaN(when.getTime())) return;
    const minutesUntil = (when.getTime() - now.getTime()) / 60000;
    if (minutesUntil < -60 || minutesUntil > 72 * 60) return;
    items.push({
      id: `event-${event.id}`,
      level: minutesUntil <= 24 * 60 ? "high" : "medium",
      title: `${event.title}`,
      detail: `${event.type} ${minutesUntil >= 0 ? formatRelativeMinutes(minutesUntil) : "started"} • ${formatDateTime(event.date)}`,
      deliverAt: new Date(when.getTime() - Math.min(180, Math.max(30, Math.round(minutesUntil / 2))) * 60000),
    });
  });

  (state.scheduleBlocks || []).forEach((block) => {
    const when = new Date(block.start);
    if (Number.isNaN(when.getTime())) return;
    const minutesUntil = (when.getTime() - now.getTime()) / 60000;
    if (minutesUntil < -20 || minutesUntil > 12 * 60) return;
    const task = (state.tasks || []).find((item) => item.id === block.taskId);
    items.push({
      id: `block-${block.id}`,
      level: minutesUntil <= 20 ? "medium" : "low",
      title: `${task?.title || "Focus block"} scheduled`,
      detail: `${formatRelativeMinutes(minutesUntil)} • ${block.durationMin || 45}m planned block`,
      deliverAt: new Date(when.getTime() - 15 * 60000),
    });
  });

  const overdueTasks = (state.tasks || []).filter((task) => task.status !== "done" && task.dueDate && new Date(task.dueDate) < now);
  if (overdueTasks.length) {
    items.push({
      id: `overdue-${overdueTasks.length}-${overdueTasks[0]?.id || "x"}`,
      level: "high",
      title: `${overdueTasks.length} overdue task${overdueTasks.length > 1 ? "s" : ""} need rescue`,
      detail: `Start with ${overdueTasks[0]?.title || "your oldest task"} and clear pressure early.`,
      deliverAt: now,
    });
  }

  if (derived.focusLast7 < targetMin && now.getHours() >= 15) {
    items.push({
      id: `target-gap-${new Date(now).toISOString().slice(0, 10)}`,
      level: "medium",
      title: "Weekly target needs a recovery push",
      detail: `${Math.max(0, targetMin - derived.focusLast7)}m still needed this week to stay on pace.`,
      deliverAt: now,
    });
  }

  return items
    .sort((a, b) => {
      const rank = { high: 0, medium: 1, low: 2 };
      if (rank[a.level] !== rank[b.level]) return rank[a.level] - rank[b.level];
      return new Date(a.deliverAt).getTime() - new Date(b.deliverAt).getTime();
    })
    .slice(0, 6);
}

function getAdvancedInsights(now = new Date()) {
  const insights = [];
  const d = getDerived(app.state, now);
  const targetMin = Number(app.state.profile.weeklyTargetMin) || 300;
  const focusByCourseId = getFocusHoursByCourseId();
  const courses = app.state.courses || [];

  const riskyAttendance = (app.state.classSessions || [])
    .map((session) => {
      const logs = session.attendanceLogs || [];
      const missed = logs.filter((log) => log.status === "missed").length;
      const total = logs.length;
      if (!total) return null;
      return {
        name: session.className || courses.find((course) => course.id === session.courseId)?.name || "Class",
        missed,
        total,
        rate: missed / total,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.rate - a.rate)[0];
  if (riskyAttendance && riskyAttendance.rate >= 0.25) {
    insights.push({
      title: "Attendance risk is forming",
      body: `${riskyAttendance.name} is at ${(riskyAttendance.rate * 100).toFixed(0)}% missed classes. Protect that course this week.`,
      level: "high",
    });
  }

  const weakFocusCourse = courses
    .map((course) => ({
      name: course.name,
      focusMin: focusByCourseId[course.id] || 0,
      creditHours: Number(course.creditHours) || 0,
    }))
    .sort((a, b) => (b.creditHours - a.creditHours) || (a.focusMin - b.focusMin))[0];
  if (weakFocusCourse && weakFocusCourse.creditHours >= 3 && weakFocusCourse.focusMin < 120) {
    insights.push({
      title: "High-credit course needs more attention",
      body: `${weakFocusCourse.name} carries ${weakFocusCourse.creditHours} credits but only has ${(weakFocusCourse.focusMin / 60).toFixed(1)}h logged.`,
      level: "medium",
    });
  }

  const next48hLoad = (app.state.events || []).filter((event) => {
    const delta = new Date(event.date).getTime() - now.getTime();
    return delta >= 0 && delta <= 48 * 60 * 60 * 1000;
  }).length + (app.state.tasks || []).filter((task) => {
    if (task.status === "done" || !task.dueDate) return false;
    const delta = new Date(task.dueDate).getTime() - now.getTime();
    return delta >= 0 && delta <= 48 * 60 * 60 * 1000;
  }).length;
  insights.push({
    title: next48hLoad >= 4 ? "Next 48 hours look heavy" : "Next 48 hours look manageable",
    body: next48hLoad >= 4
      ? `${next48hLoad} time-sensitive items are landing soon. Front-load one focus block today.`
      : `${next48hLoad} urgent items are in the next two days. Good moment to build buffer.`,
    level: next48hLoad >= 4 ? "medium" : "low",
  });

  if (d.focusLast7 < targetMin) {
    insights.push({
      title: "Weekly pace is below target",
      body: `${Math.max(0, targetMin - d.focusLast7)}m still needed to hit your weekly focus goal.`,
      level: "medium",
    });
  } else {
    insights.push({
      title: "Weekly pace is healthy",
      body: `You are tracking above target with ${d.focusLast7}m logged in the last 7 days.`,
      level: "low",
    });
  }

  if (app.state.gpa?.setupCompleted) {
    const analysis = computeGpaAnalytics();
    const label = analysis.scale.outputMode === "mark"
      ? `${analysis.requiredAverage.toFixed(1)}% average`
      : `${analysis.requiredAverage.toFixed(2)} GPA average`;
    insights.push({
      title: "Target tracker is live",
      body: `${label} is needed across your remaining credits to hit your target.`,
      level: "medium",
    });
  }

  return insights.slice(0, 4);
}

function renderSignalCenter() {
  if (!els.signalList) return;
  const items = collectSignalItems(app.state);
  if (els.homeSignalCount) {
    els.homeSignalCount.textContent = `${items.length} live`;
  }
  els.signalList.innerHTML = items.length
    ? items.map((item) => `
      <li class="item-row signal-row signal-${item.level}">
        <div class="item-head">
          <strong>${item.title}</strong>
          <span class="priority-chip priority-${item.level === "high" ? "high" : item.level === "medium" ? "medium" : "low"}">${item.level}</span>
        </div>
        <small class="muted">${item.detail}</small>
      </li>
    `).join("")
    : `
      <li class="empty-state guided-empty-state">
        <span class="empty-icon" data-lucide="radar"></span>
        <strong>Signal center is calm</strong>
        <small class="muted">No urgent classes, deadlines, or blocks are pressing right now. This is a good window to create a clean plan.</small>
        <button class="ghost-btn empty-action" data-empty-action="go-plan-create" type="button">Plan the next move</button>
      </li>
    `;
}

function deliverSignal(signal) {
  if (!signal) return;
  if (app.deliveredReminderIds.has(signal.id)) return;
  app.deliveredReminderIds.add(signal.id);
  showStatus(`${signal.title} | ${signal.detail}`);
  if ("Notification" in window && window.Notification.permission === "granted" && app.state.profile.notificationsEnabled !== false) {
    try {
      new window.Notification("FocusOS", { body: `${signal.title} | ${signal.detail}` });
    } catch {
      // Ignore notification failures and keep in-app delivery.
    }
  }
}

function startReminderLoop() {
  if (app.reminderTimer) clearInterval(app.reminderTimer);
  const tick = () => {
    const now = new Date();
    collectSignalItems(app.state, now).forEach((signal) => {
      const deliverAt = new Date(signal.deliverAt);
      if (deliverAt <= now && now.getTime() - deliverAt.getTime() <= 30 * 60 * 1000) {
        deliverSignal(signal);
      }
    });
    renderSignalCenter();
    renderContextRail();
  };
  tick();
  app.reminderTimer = setInterval(tick, 60 * 1000);
}

const WEEKDAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const GPA_SCALES = {
  ug: {
    id: "ug",
    label: "University of Ghana (UG)",
    outputMode: "gpa",
    rows: [
      { min: 80, max: 100, grade: "A", points: 4.0 },
      { min: 75, max: 79, grade: "B+", points: 3.5 },
      { min: 70, max: 74, grade: "B", points: 3.0 },
      { min: 65, max: 69, grade: "C+", points: 2.5 },
      { min: 60, max: 64, grade: "C", points: 2.0 },
      { min: 55, max: 59, grade: "D+", points: 1.5 },
      { min: 50, max: 54, grade: "D", points: 1.0 },
      { min: 0, max: 49, grade: "F", points: 0.0 },
    ],
  },
  knust: {
    id: "knust",
    label: "KNUST",
    outputMode: "mark",
    rows: [
      { min: 80, max: 100, grade: "A", points: 4.0 },
      { min: 75, max: 79, grade: "B+", points: 3.5 },
      { min: 70, max: 74, grade: "B", points: 3.0 },
      { min: 65, max: 69, grade: "C+", points: 2.5 },
      { min: 60, max: 64, grade: "C", points: 2.0 },
      { min: 55, max: 59, grade: "D+", points: 1.5 },
      { min: 50, max: 54, grade: "D", points: 1.0 },
      { min: 0, max: 49, grade: "F", points: 0.0 },
    ],
  },
  "us-4": {
    id: "us-4",
    label: "4.0 Scale (US/Canada)",
    outputMode: "gpa",
    rows: [
      { min: 90, max: 100, grade: "A", points: 4.0 },
      { min: 85, max: 89, grade: "A-", points: 3.7 },
      { min: 80, max: 84, grade: "B+", points: 3.3 },
      { min: 75, max: 79, grade: "B", points: 3.0 },
      { min: 70, max: 74, grade: "B-", points: 2.7 },
      { min: 65, max: 69, grade: "C+", points: 2.3 },
      { min: 60, max: 64, grade: "C", points: 2.0 },
      { min: 55, max: 59, grade: "C-", points: 1.7 },
      { min: 50, max: 54, grade: "D", points: 1.0 },
      { min: 0, max: 49, grade: "F", points: 0.0 },
    ],
  },
  "uk-percentage": {
    id: "uk-percentage",
    label: "UK Percentage",
    outputMode: "gpa",
    rows: [
      { min: 70, max: 100, grade: "First", points: 4.0 },
      { min: 60, max: 69, grade: "Upper Second (2:1)", points: 3.0 },
      { min: 50, max: 59, grade: "Lower Second (2:2)", points: 2.0 },
      { min: 40, max: 49, grade: "Third", points: 1.0 },
      { min: 0, max: 39, grade: "Fail", points: 0.0 },
    ],
  },
};

function getGpaState() {
  if (!app.state.gpa || typeof app.state.gpa !== "object") {
    app.state.gpa = {
      setupCompleted: false,
      scaleId: "ug",
      customScale: [],
      target: 3.5,
      baselineValue: 0,
      baselineCredits: 0,
      semesters: [],
      selectedSemesterId: null,
      courseGrades: {},
    };
  }
  if (!Array.isArray(app.state.gpa.semesters)) app.state.gpa.semesters = [];
  if (typeof app.state.gpa.courseGrades !== "object" || !app.state.gpa.courseGrades) app.state.gpa.courseGrades = {};
  return app.state.gpa;
}

function getScaleConfig() {
  const gpaState = getGpaState();
  if (gpaState.scaleId === "custom" && Array.isArray(gpaState.customScale) && gpaState.customScale.length) {
    return { id: "custom", label: "Custom", outputMode: "gpa", rows: gpaState.customScale };
  }
  return GPA_SCALES[gpaState.scaleId] || GPA_SCALES.ug;
}

function getActiveScale() {
  return getScaleConfig().rows.map((row) => ({ grade: row.grade, points: row.points }));
}

function calculateGpaSummary() {
  const analytics = computeGpaAnalytics();
  return {
    gpa: analytics.cumulativeValue,
    totalCredits: analytics.baselineCredits + analytics.remainingCredits,
    gradedCourses: (analytics.semesterRows || []).reduce((acc, semester) => (
      acc + semester.courses.filter((course) => computeCourseMetrics(course, analytics.scale.rows).points != null).length
    ), 0),
    scale: getActiveScale(),
  };
}

function saveAndRender() {
  saveState(app.state);
  renderAll();
  queueCloudSync("local-update");
}

function hasMeaningfulUserData(state) {
  return Boolean(
    state.tasks?.length
    || state.events?.length
    || state.scheduleBlocks?.length
    || state.focusSessions?.length
    || state.moodLogs?.length
    || state.classSessions?.length
    || state.courses?.length > 1
    || (state.profile?.name || "").trim().toLowerCase() !== "guest",
  );
}

function serializeCloudPayload() {
  return {
    state: app.state,
    updatedAt: app.state.meta?.updatedAt || new Date().toISOString(),
    profile: {
      name: app.state.profile?.name || "Guest",
      theme: app.state.profile?.theme || "dark",
    },
  };
}

function queueCloudSync(_reason = "auto") {
  if (!isFirebaseConfigured || !app.authUser || app.cloudSyncBusy) return;
  if (app.cloudSyncTimer) clearTimeout(app.cloudSyncTimer);
  app.cloudSyncTimer = setTimeout(() => {
    syncCloudState().catch(() => {
      // Keep UI usable even if cloud sync fails.
    });
  }, 500);
}

async function syncCloudState(showFeedback = false) {
  if (!isFirebaseConfigured || !app.authUser || !app.authReady || app.cloudSyncBusy) return;
  app.cloudSyncBusy = true;
  renderProfile();
  try {
    await saveUserCloudState(app.authUser.uid, serializeCloudPayload());
    app.state.meta.cloudLastSyncedAt = new Date().toISOString();
    saveState(app.state);
    trackEvent("cloud_sync", {
      mode: app.authUser.isAnonymous ? "anonymous" : "authenticated",
    });
    if (showFeedback) showStatus("Cloud sync complete.", { tone: "success" });
  } catch {
    if (showFeedback) showStatus("Cloud sync failed. Local data is still safe.", { tone: "error", durationMs: 4200 });
  } finally {
    app.cloudSyncBusy = false;
    renderProfile();
  }
}

function normalizeCloudState(raw) {
  if (!raw || typeof raw !== "object" || !raw.state || typeof raw.state !== "object") return null;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(raw.state));
  return loadState();
}

function applyAuthIdentityToProfile(user, options = {}) {
  app.state.profile = buildProfileFromAuth(app.state.profile, user, options);
}

function getVisibleAuthState() {
  return deriveVisibleAuthState({
    profile: app.state.profile,
    authUser: app.authUser,
    authReady: app.authReady,
  });
}

async function handleAuthStateChanged(user) {
  console.log("[AUTH] handleAuthStateChanged called, user:", user ? { uid: user.uid, displayName: user.displayName, email: user.email, isAnonymous: user.isAnonymous } : null);
  app.authUser = user || null;
  app.authReady = true;
  if (user) {
    setAuthPendingState(false);
    setAuthModePreference("cloud");
    applyAuthIdentityToProfile(user, { forceName: true });
    saveState(app.state);
    console.log("[AUTH] Profile after apply:", { authDisplayName: app.state.profile.authDisplayName, name: app.state.profile.name });
  }
  if (!isFirebaseConfigured) {
    console.log("[AUTH] Firebase not configured, calling renderAll");
    syncAuthGate();
    renderAll();
    return;
  }
  if (!user) {
    applyAuthIdentityToProfile(null);
    if (getAuthPendingState()) {
      console.log("[AUTH] No user, auth pending, calling renderAll");
      syncAuthGate();
      renderAll();
      return;
    }
    console.log("[AUTH] No user, calling renderAll");
    syncAuthGate();
    renderAll();
    return;
  }
  try {
    const cloudDoc = await loadUserCloudState(user.uid);
    const remoteState = normalizeCloudState(cloudDoc);
    const remoteUpdatedAt = remoteState?.meta?.updatedAt ? new Date(remoteState.meta.updatedAt).getTime() : 0;
    const localUpdatedAt = app.state.meta?.updatedAt ? new Date(app.state.meta.updatedAt).getTime() : 0;
    console.log("[AUTH] Cloud sync check, remote updatedAt:", remoteUpdatedAt, "localUpdatedAt:", localUpdatedAt);
    if (remoteState && remoteUpdatedAt > localUpdatedAt) {
      app.state = remoteState;
      applyAuthIdentityToProfile(user, { forceName: true });
      app.state.meta.cloudLastSyncedAt = new Date().toISOString();
      saveState(app.state);
      console.log("[AUTH] Cloud restore, calling renderAll");
      renderAll();
      trackEvent("cloud_restore", {
        mode: user.isAnonymous ? "anonymous" : "authenticated",
      });
      showStatus("Cloud progress loaded.", { tone: "success" });
    } else if (hasMeaningfulUserData(app.state)) {
      console.log("[AUTH] Has meaningful data, syncing cloud");
      await syncCloudState(false);
    }
  } catch (err) {
    console.error("[AUTH] Cloud sync error:", err);
    showStatus("Account connected, but cloud sync needs another try.", { tone: "warning", durationMs: 4200 });
  }
  console.log("[AUTH] After try/catch, calling renderAll");
  syncAuthGate();
  applyAuthIdentityToProfile(user, { forceName: true });
  saveState(app.state);
  renderAll();
}

function renderAuthPanel() {
  if (!els.authStatusChip || !els.authStatusText || !els.authSyncText) return;
  const authView = getVisibleAuthState();
  const setAuthTone = (tone) => {
    els.authStatusChip.dataset.tone = tone;
    if (els.profileAccountCard) els.profileAccountCard.dataset.authTone = tone;
  };
  if (!isFirebaseConfigured) {
    setAuthTone("warning");
    els.authStatusChip.textContent = "Local Mode";
    els.authStatusText.textContent = "FocusOS is running locally. Add Firebase config to enable sign-in and cloud sync.";
    els.authSyncText.textContent = "Waiting for Firebase keys.";
    if (els.authGoogleBtn) els.authGoogleBtn.disabled = true;
    if (els.authGuestBtn) els.authGuestBtn.disabled = true;
    if (els.authSyncBtn) els.authSyncBtn.disabled = true;
    if (els.authSignoutBtn) els.authSignoutBtn.classList.add("hidden");
    return;
  }
  if (!app.authReady) {
    setAuthTone("info");
    els.authStatusChip.textContent = "Loading";
    els.authStatusText.textContent = "Checking account session...";
    els.authSyncText.textContent = "Preparing cloud state.";
    if (els.authGoogleBtn) els.authGoogleBtn.disabled = true;
    if (els.authGuestBtn) els.authGuestBtn.disabled = true;
    if (els.authSyncBtn) els.authSyncBtn.disabled = true;
    if (els.authSignoutBtn) els.authSignoutBtn.classList.add("hidden");
    return;
  }
  if (!authView.hasAccount) {
    setAuthTone(app.authError ? "error" : "warning");
    els.authStatusChip.textContent = "Not Signed In";
    els.authStatusText.textContent = app.authError
      ? `Google auth needs attention. ${app.authError}`
      : "Use Google or guest auth to keep user-level records and sync this FocusOS workspace across sessions.";
    els.authSyncText.textContent = app.authError
      ? "Check Firebase Authentication > Settings > Authorized domains and make sure localhost is allowed."
      : "Local progress is active. Cloud tracking starts after sign-in.";
    if (els.authGoogleBtn) els.authGoogleBtn.disabled = false;
    if (els.authGuestBtn) els.authGuestBtn.disabled = false;
    if (els.authSyncBtn) els.authSyncBtn.disabled = true;
    if (els.authSignoutBtn) els.authSignoutBtn.classList.add("hidden");
    if (els.authGoogleBtn) els.authGoogleBtn.textContent = "Continue With Google";
    return;
  }
  const providerLabel = authView.isRestoring
    ? "Restoring"
    : authView.isAnonymous
      ? "Guest Cloud"
      : "Signed In";
  setAuthTone(authView.isRestoring ? "info" : "success");
  const shortUid = authView.uid?.slice(0, 8) || "unknown";
  els.authStatusChip.textContent = providerLabel;
  els.authStatusText.textContent = authView.isRestoring
    ? `Account details found for ${authView.email || authView.displayName || "your FocusOS profile"}. Session is restoring now.`
    : authView.isAnonymous
    ? `Anonymous account active. UID ${shortUid}. This gives you a trackable user record and can be upgraded to Google.`
    : `Signed in as ${authView.email || authView.displayName || "Google user"}. UID ${shortUid}.`;
  els.authSyncText.textContent = authView.isRestoring
    ? "Stored account details are present. FocusOS is waiting for Firebase to restore the live session."
    : app.cloudSyncBusy
    ? "Syncing FocusOS data to the cloud right now..."
    : app.state.meta?.cloudLastSyncedAt
      ? `Last cloud sync ${new Date(app.state.meta.cloudLastSyncedAt).toLocaleString()}. Everything in this workspace is tied to this account.`
      : "Cloud account connected. First sync ready.";
  if (els.authGoogleBtn) {
    els.authGoogleBtn.disabled = authView.isRestoring || !authView.isAnonymous;
    els.authGoogleBtn.textContent = authView.isAnonymous ? "Upgrade To Google" : "Google Connected";
  }
  if (els.authGuestBtn) els.authGuestBtn.disabled = true;
  if (els.authSyncBtn) els.authSyncBtn.disabled = authView.isRestoring || app.cloudSyncBusy === true;
  if (els.authSignoutBtn) els.authSignoutBtn.classList.toggle("hidden", authView.isRestoring);
}

function renderAccountChrome() {
  const authView = getVisibleAuthState();
  const directName = app.authUser?.displayName || app.authUser?.email?.split("@")[0] || "";
  const name = directName || authView.displayName || app.state.profile.name || "Guest";
  const directEmail = app.authUser?.email || "";
  const email = directEmail || authView.email || "";
  const directPhotoUrl = app.authUser?.photoURL || "";
  const photoUrl = directPhotoUrl || authView.photoUrl || "";
  const isSignedIn = Boolean(app.authUser) || Boolean(authView.hasAccount);
  console.log("[AUTH] renderAccountChrome:", { authView, directName, name, email, isSignedIn, appAuthUser: !!app.authUser, profileAuthDisplayName: app.state.profile.authDisplayName, profileAuthUid: app.state.profile.authUid });

  if (els.homeProfileName) els.homeProfileName.textContent = name;
  if (els.homeProfileEmail) {
    els.homeProfileEmail.textContent = email;
    els.homeProfileEmail.classList.toggle("hidden", !email);
  }
  if (els.homeAvatarLetter) {
    els.homeAvatarLetter.textContent = name[0]?.toUpperCase() || "G";
    els.homeAvatarLetter.classList.toggle("hidden", Boolean(photoUrl));
  }
  if (els.homeAvatarImage) {
    if (photoUrl) {
      els.homeAvatarImage.src = photoUrl;
      els.homeAvatarImage.classList.remove("hidden");
    } else {
      els.homeAvatarImage.classList.add("hidden");
      els.homeAvatarImage.removeAttribute("src");
    }
  }
  if (els.topAccountChip && els.topAccountAvatar && els.topAccountLabel) {
    els.topAccountChip.classList.toggle("hidden", !isSignedIn);
    els.topAccountAvatar.textContent = name[0]?.toUpperCase() || "G";
    els.topAccountLabel.textContent = name + (email ? ` | ${email}` : "");
    els.topAccountChip.title = `${name}${email ? "\n" + email : ""}`;
  }
  if (els.desktopProfileName) els.desktopProfileName.textContent = name;
  if (els.desktopProfileMeta) {
    const meta = app.state.profile.authProvider
      ? `${app.state.profile.authProvider} sync active`
      : email || "Student workspace";
    els.desktopProfileMeta.textContent = meta;
  }
  if (els.desktopProfileAvatar) {
    els.desktopProfileAvatar.textContent = name[0]?.toUpperCase() || "G";
    els.desktopProfileAvatar.classList.toggle("hidden", Boolean(photoUrl));
  }
  if (els.desktopProfileImage) {
    if (photoUrl) {
      els.desktopProfileImage.src = photoUrl;
      els.desktopProfileImage.classList.remove("hidden");
    } else {
      els.desktopProfileImage.classList.add("hidden");
      els.desktopProfileImage.removeAttribute("src");
    }
  }
}

function getWeekNumber(date = new Date()) {
  const current = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = current.getUTCDay() || 7;
  current.setUTCDate(current.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(current.getUTCFullYear(), 0, 1));
  return Math.ceil((((current - yearStart) / 86400000) + 1) / 7);
}

function renderDesktopHomeDashboard() {
  const d = getDerived(app.state);
  if (els.desktopWeekBadge) {
    els.desktopWeekBadge.textContent = `Week ${getWeekNumber(new Date())}`;
  }
  if (els.desktopDoneTasks) els.desktopDoneTasks.textContent = String(d.doneTasks);
  if (els.desktopPendingTasks) els.desktopPendingTasks.textContent = String(d.pendingTasks);
  if (els.desktopOverdueTasks) els.desktopOverdueTasks.textContent = String(d.overdue);
  if (els.desktopFocusSeven) els.desktopFocusSeven.textContent = `${d.focusLast7}m`;

  const riskPercent = Math.max(0, Math.min(100, 100 - d.riskScore));
  if (els.desktopTaskCompletionLabel) els.desktopTaskCompletionLabel.textContent = `${d.completionRate}%`;
  if (els.desktopTaskCompletionBar) els.desktopTaskCompletionBar.style.width = `${d.completionRate}%`;
  if (els.desktopScheduleAdherenceLabel) els.desktopScheduleAdherenceLabel.textContent = `${d.adherenceRate}%`;
  if (els.desktopScheduleAdherenceBar) els.desktopScheduleAdherenceBar.style.width = `${d.adherenceRate}%`;
  if (els.desktopDeadlineRiskLabel) els.desktopDeadlineRiskLabel.textContent = `${riskPercent}%`;
  if (els.desktopDeadlineRiskBar) els.desktopDeadlineRiskBar.style.width = `${riskPercent}%`;

  if (els.desktopCourseList) {
    const courses = (app.state.courses || []).filter((course) => course.name);
    els.desktopCourseList.innerHTML = courses.length
      ? courses.map((course) => `
        <li class="desktop-list-item">
          <div>
            <strong>${course.name}</strong>
            <small>${Number(course.creditHours) || 3} credit hours</small>
          </div>
          <span>${Number(course.meetingsPerWeek) || 2} meetings/week</span>
        </li>
      `).join("")
      : `<li class="desktop-list-empty">No courses yet. Add your first course from Profile.</li>`;
  }

  const overallScore = Math.max(0, Math.min(100, Math.round((d.completionRate + d.adherenceRate + riskPercent) / 3)));
  if (els.desktopConsistencyBadge) els.desktopConsistencyBadge.textContent = `${overallScore}%`;
  if (els.desktopConsistencyLabel) els.desktopConsistencyLabel.textContent = `${overallScore}%`;
  if (els.desktopConsistencyRing) {
    els.desktopConsistencyRing.style.setProperty("--desktop-consistency", `${overallScore}%`);
  }
  if (els.desktopConsistencyFocus) els.desktopConsistencyFocus.textContent = `${d.focusLast7}m`;
  if (els.desktopConsistencyTarget) els.desktopConsistencyTarget.textContent = `${Number(app.state.profile.weeklyTargetMin) || 300}m`;
  if (els.desktopConsistencyStreak) els.desktopConsistencyStreak.textContent = `${d.streak}d`;

  if (els.desktopSmartList) {
    const actions = buildSmartActions(app.state).slice(0, 3);
    els.desktopSmartList.innerHTML = actions.length
      ? actions.map((action) => `
        <li class="desktop-smart-item">
          <div>
            <strong>${action.label}</strong>
            <small>${action.detail}</small>
          </div>
          <button class="ghost-btn desktop-inline-action" data-action="smart-run" data-key="${action.key}" type="button">Run</button>
        </li>
      `).join("")
      : `<li class="desktop-list-empty">No recommendations yet.</li>`;
  }

  if (els.desktopTodaySchedule) {
    const now = new Date();
    const day = now.getDay();
    const items = (app.state.classSessions || [])
      .filter((session) => {
        if ((session.repeatMode || "weekly") === "oneoff") {
          return session.oneoffDate === now.toISOString().slice(0, 10);
        }
        return Number(session.day) === day;
      })
      .sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
    els.desktopTodaySchedule.innerHTML = items.length
      ? items.map((session) => `
        <li class="desktop-schedule-item">
          <span class="desktop-time">${session.startTime}</span>
          <span class="desktop-schedule-dot" style="background:${session.color || "#1D9E75"}"></span>
          <div class="desktop-schedule-copy">
            <strong>${session.className || "Class"}</strong>
            <small>${session.venue || "Room not set"}</small>
          </div>
        </li>
      `).join("")
      : `<li class="desktop-list-empty">No classes scheduled for today.</li>`;
  }
}

async function startGoogleAuthFlow() {
  console.log("[AUTH] startGoogleAuthFlow called, current authUser:", app.authUser ? { uid: app.authUser.uid, isAnonymous: app.authUser.isAnonymous } : null);
  if (app.authUser?.isAnonymous) {
    if (shouldUseRedirectAuth()) {
      setAuthPendingState(true);
      await upgradeAnonymousWithGoogleRedirect(app.authUser);
    } else {
      await upgradeAnonymousWithGoogle(app.authUser);
    }
    trackEvent("account_upgrade", { from: "anonymous", to: "google" });
    return { mode: "upgrade" };
  }
  if (shouldUseRedirectAuth()) {
    setAuthPendingState(true);
    hideAuthGate();
    await signInWithGoogleRedirect();
    trackEvent("login_redirect_started", { method: "google" });
    return { mode: "redirect" };
  }
  await signInWithGooglePopup();
  trackEvent("login", { method: "google" });
  return { mode: "popup" };
}

function persistActiveFocus() {
  if (!app.activeFocus) {
    localStorage.removeItem(ACTIVE_FOCUS_KEY);
    return;
  }
  localStorage.setItem(ACTIVE_FOCUS_KEY, JSON.stringify(app.activeFocus));
}

function restoreActiveFocus() {
  const raw = localStorage.getItem(ACTIVE_FOCUS_KEY);
  if (!raw) return;
  try {
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") {
      localStorage.removeItem(ACTIVE_FOCUS_KEY);
      return;
    }
    const endsAt = Number(parsed.endsAt);
    if (!Number.isFinite(endsAt) || endsAt <= Date.now()) {
      localStorage.removeItem(ACTIVE_FOCUS_KEY);
      return;
    }
    app.activeFocus = {
      ...parsed,
      durationMin: Number(parsed.durationMin) || 25,
      pauseCount: Number(parsed.pauseCount) || 0,
      totalPausedMs: Number(parsed.totalPausedMs) || 0,
      isPaused: Boolean(parsed.isPaused),
      pausedAt: parsed.isPaused ? Number(parsed.pausedAt) || Date.now() : null,
      pausedRemainingMs: parsed.isPaused
        ? clampNumber(parsed.pausedRemainingMs, 0, Number.MAX_SAFE_INTEGER, Math.max(0, endsAt - (Number(parsed.pausedAt) || Date.now())))
        : null,
      autoCompleted: false,
    };
    if (app.timer) clearInterval(app.timer);
    els.focusActive.classList.remove("hidden");
    const task = app.state.tasks.find((t) => t.id === app.activeFocus.taskId);
    els.focusActiveLabel.textContent = task ? `Working on: ${task.title}` : "General session";
    els.focusTogglePause.textContent = app.activeFocus.isPaused ? "Resume" : "Pause";
    els.focusTogglePause.setAttribute("aria-pressed", app.activeFocus.isPaused ? "true" : "false");
    els.focusQuality.value = "focused";
    els.focusReason.value = "";
    if (app.state.profile.focusMode) {
      document.body.classList.add("focus-lock");
    }
    updateTimerDisplay();
    app.timer = setInterval(updateTimerDisplay, 1000);
    showStatus("Restored active focus session.");
  } catch {
    localStorage.removeItem(ACTIVE_FOCUS_KEY);
  }
}

function markOnboardingComplete() {
  persistOnboardingComplete(ONBOARDING_KEY);
}

function getAuthModePreference() {
  return readAuthModePreference(AUTH_MODE_KEY);
}

function setAuthModePreference(mode) {
  writeAuthModePreference(AUTH_MODE_KEY, mode);
}

function getAuthPendingState() {
  return readAuthPendingState(AUTH_PENDING_KEY);
}

function setAuthPendingState(isPending) {
  writeAuthPendingState(AUTH_PENDING_KEY, isPending);
}

function shouldShowAuthGate() {
  return shouldOpenAuthGate({
    isFirebaseConfigured,
    authReady: app.authReady,
    authUser: app.authUser,
    authPending: getAuthPendingState(),
    authMode: getAuthModePreference(),
  });
}

function showAuthGate() {
  if (!els.authGate) return;
  els.authGate.classList.remove("hidden");
  els.authGate.setAttribute("aria-hidden", "false");
  document.body.classList.add("auth-gate-open");
}

function hideAuthGate() {
  if (!els.authGate) return;
  els.authGate.classList.add("hidden");
  els.authGate.setAttribute("aria-hidden", "true");
  document.body.classList.remove("auth-gate-open");
}

function syncAuthGate() {
  if (!els.authGateStatus) return;
  if (!isFirebaseConfigured) {
    hideAuthGate();
    return;
  }
  if (app.authUser) {
    setAuthPendingState(false);
    hideAuthGate();
    return;
  }
  if (shouldShowAuthGate()) {
    showAuthGate();
    els.authGateStatus.textContent = app.authError
      ? app.authError
      : "Your tasks, courses, timetable, and GPA data will stay consistent with the mode you choose.";
  } else {
    hideAuthGate();
  }
}

function syncNotificationControls() {
  const permission = getNotificationPermissionState();
  const enabled = permission === "granted" && app.state.profile.notificationsEnabled !== false;
  if (els.onboardingNotifyStatus) {
    els.onboardingNotifyStatus.textContent = permission === "granted"
      ? "Alerts enabled. FocusOS can now surface live reminders beyond the dashboard."
      : permission === "denied"
        ? "Browser alerts are blocked on this device. FocusOS will keep showing in-app signals."
        : permission === "unsupported"
          ? "This browser does not support notifications. In-app reminders will still work."
          : "Not enabled yet. FocusOS will still work, but live reminders stay in-app only.";
  }
  if (els.onboardingNotifyBtn) {
    els.onboardingNotifyBtn.disabled = permission === "unsupported" || permission === "denied" || enabled;
    els.onboardingNotifyBtn.textContent = permission === "granted"
      ? "Alerts Enabled"
      : permission === "denied"
        ? "Alerts Blocked"
        : permission === "unsupported"
          ? "Alerts Unavailable"
          : "Enable Alerts";
  }
  if (els.notificationPermissionStatus) {
    els.notificationPermissionStatus.textContent = permission === "granted"
      ? "Browser alerts enabled for class reminders, upcoming blocks, and deadline signals."
      : permission === "denied"
        ? "Browser alerts are blocked. FocusOS will continue showing in-app reminders."
        : permission === "unsupported"
          ? "This browser does not support notifications. In-app signals remain active."
          : "In-app signals active. Browser alerts not enabled.";
  }
  if (els.notificationPermissionBtn) {
    els.notificationPermissionBtn.disabled = permission === "unsupported" || permission === "denied" || enabled;
    els.notificationPermissionBtn.textContent = permission === "granted"
      ? "Alerts Enabled"
      : permission === "denied"
        ? "Alerts Blocked"
        : permission === "unsupported"
          ? "Alerts Unavailable"
          : "Enable Alerts";
  }
  if (els.onboardingChecklist) {
    const inputName = String(els.onboardingName?.value || "").trim();
    const storedName = String(app.state.profile.name || "").trim();
    const effectiveName = inputName || storedName;
    const nameReady = Boolean(effectiveName) && effectiveName.toLowerCase() !== "guest";
    const targetReady = clampNumber(els.onboardingTarget?.value || app.state.profile.weeklyTargetMin, 60, 2400, 300) >= 60;
    const themeReady = Boolean((els.onboardingTheme?.value || app.state.profile.theme || "").trim());
    const checklistStates = [nameReady, targetReady, themeReady, permission === "granted"];
    Array.from(els.onboardingChecklist.children).forEach((item, idx) => {
      if (!(item instanceof HTMLElement)) return;
      item.classList.toggle("is-done", Boolean(checklistStates[idx]));
    });
    const completed = checklistStates.filter(Boolean).length;
    if (els.onboardingProgressLabel) {
      els.onboardingProgressLabel.textContent = `${completed} / ${checklistStates.length} ready`;
    }
    if (els.onboardingProgressFill) {
      els.onboardingProgressFill.style.width = `${(completed / checklistStates.length) * 100}%`;
    }
  }
  if (els.onboardingAuthStatus) {
    if (!isFirebaseConfigured) {
      els.onboardingAuthStatus.textContent = "Firebase account mode is not configured yet. FocusOS will open in local-only mode.";
    } else if (!app.authUser) {
      els.onboardingAuthStatus.textContent = "Stay local, continue as guest, or connect Google now. You can upgrade later without losing progress.";
    } else if (app.authUser.isAnonymous) {
      els.onboardingAuthStatus.textContent = "Guest cloud mode is active. You can upgrade this account to Google without losing your data.";
    } else {
      els.onboardingAuthStatus.textContent = `Google account connected as ${app.authUser.email || "signed-in user"}.`;
    }
  }
  if (els.onboardingAuthGuestBtn) {
    els.onboardingAuthGuestBtn.disabled = !isFirebaseConfigured || Boolean(app.authUser);
  }
  if (els.onboardingAuthGoogleBtn) {
    els.onboardingAuthGoogleBtn.disabled = !isFirebaseConfigured || Boolean(app.authUser && !app.authUser.isAnonymous);
    els.onboardingAuthGoogleBtn.textContent = app.authUser?.isAnonymous ? "Upgrade To Google" : "Google";
  }
}

async function requestNotificationPermission(source = "settings") {
  if (!("Notification" in window)) {
    showStatus("Browser notifications are not supported here.", { tone: "warning", durationMs: 3600 });
    syncNotificationControls();
    return "unsupported";
  }
  const permission = await window.Notification.requestPermission();
  app.state.profile.notificationsEnabled = permission === "granted";
  saveState(app.state);
  renderProfile();
  renderSignalCenter();
  renderContextRail();
  if (permission === "granted") {
    showStatus(source === "onboarding" ? "Alerts enabled for your setup." : "Alerts enabled.", { tone: "success" });
  } else if (permission === "denied") {
    showStatus("Browser alerts were blocked. In-app signals still work.", { tone: "warning", durationMs: 3600 });
  } else {
    showStatus("Alert permission skipped for now.", { tone: "info" });
  }
  syncNotificationControls();
  return permission;
}

function hasExistingProgress(state) {
  return Boolean(
    state.tasks.length
    || state.events.length
    || state.scheduleBlocks.length
    || state.focusSessions.length
    || state.moodLogs.length
    || state.courses.length > 1,
  );
}

function shouldShowOnboarding() {
  if (localStorage.getItem(ONBOARDING_KEY) === "true") return false;
  const hasProfileSetup = (app.state.profile.name || "").trim().toLowerCase() !== "guest";
  if (hasProfileSetup || hasExistingProgress(app.state)) {
    markOnboardingComplete();
    return false;
  }
  return true;
}

function showOnboarding() {
  if (!els.onboardingOverlay) return;
  if (shouldShowAuthGate()) return;
  els.onboardingName.value = app.state.profile.name === "Guest" ? "" : app.state.profile.name;
  els.onboardingTarget.value = String(app.state.profile.weeklyTargetMin || 300);
  els.onboardingTheme.value = app.state.profile.theme || "dark";
  els.onboardingOverlay.classList.remove("hidden");
  els.onboardingOverlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("onboarding-open");
  syncNotificationControls();
}

function hideOnboarding() {
  if (!els.onboardingOverlay) return;
  els.onboardingOverlay.classList.add("hidden");
  els.onboardingOverlay.setAttribute("aria-hidden", "true");
  document.body.classList.remove("onboarding-open");
}

function initializeOnboarding() {
  syncAuthGate();
  if (shouldShowOnboarding()) {
    showOnboarding();
    return;
  }
  hideOnboarding();
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  const hostname = String(window.location.hostname || "").toLowerCase();
  const isLocalDev = hostname === "localhost" || hostname === "127.0.0.1";
  window.addEventListener("load", () => {
    if (isLocalDev) {
      navigator.serviceWorker.getRegistrations()
        .then((registrations) => Promise.all(registrations.map((registration) => registration.unregister())))
        .then(() => caches?.keys?.().then((keys) => Promise.all(keys.map((key) => caches.delete(key)))))
        .catch(() => {
          // Ignore cleanup failures in local dev.
        });
      return;
    }
    navigator.serviceWorker.register(`/sw.js?v=${encodeURIComponent(APP_VERSION)}`).catch(() => {
      // Keep failure silent in-app to avoid noisy UX in unsupported contexts.
    });
  });
}

function setShortcutLabel() {
  if (!els.commandShortcut) return;
  const platform = String(navigator.platform || "").toLowerCase();
  const isMac = platform.includes("mac") || platform.includes("iphone") || platform.includes("ipad");
  els.commandShortcut.textContent = isMac ? "Cmd+K" : "Ctrl+K";
}

function updateDayPhase() {
  const hour = new Date().getHours();
  let phase = "night";
  if (hour >= 5 && hour < 12) phase = "morning";
  else if (hour >= 12 && hour < 18) phase = "afternoon";
  else if (hour >= 18 && hour < 22) phase = "evening";
  document.body.dataset.dayphase = phase;
}

function startDayPhaseLoop() {
  updateDayPhase();
  if (app.dayPhaseTimer) clearInterval(app.dayPhaseTimer);
  app.dayPhaseTimer = setInterval(updateDayPhase, 15 * 60 * 1000);
}

function enableScrollParallax() {
  const apply = () => {
    const y = Math.max(0, Math.min(220, window.scrollY || 0));
    document.body.style.setProperty("--scroll-shift", `${y}px`);
    app.scrollRaf = null;
  };
  window.addEventListener("scroll", () => {
    if (app.scrollRaf) return;
    app.scrollRaf = requestAnimationFrame(apply);
  }, { passive: true });
  apply();
}

function enableAmbientMotion() {
  const setAmbient = (x, y) => {
    document.body.style.setProperty("--ambient-x", `${x}%`);
    document.body.style.setProperty("--ambient-y", `${y}%`);
  };

  setAmbient(58, 22);

  window.addEventListener("pointermove", (e) => {
    const x = Math.max(0, Math.min(100, (e.clientX / window.innerWidth) * 100));
    const y = Math.max(0, Math.min(100, (e.clientY / window.innerHeight) * 100));
    setAmbient(x, y);
  }, { passive: true });

  window.addEventListener("pointerleave", () => setAmbient(58, 22));
}

function markAppReady() {
  requestAnimationFrame(() => {
    setTimeout(() => {
      document.body.classList.add("app-ready");
      if (els.bootOverlay) els.bootOverlay.classList.add("is-leaving");
      setTimeout(() => {
        if (els.bootOverlay) els.bootOverlay.classList.add("hidden");
      }, 320);
    }, 260);
  });
}

function applyCardStagger() {
  const activeView = document.querySelector(".view.is-active");
  if (!activeView) return;
  const cards = activeView.querySelectorAll(".card");
  cards.forEach((card, idx) => {
    card.style.setProperty("--card-stagger", `${Math.min(idx, 8) * 38}ms`);
  });
}

function applyListReveal(listEl, stepMs = 48) {
  if (!(listEl instanceof HTMLElement)) return;
  const rows = listEl.querySelectorAll(".item-row, .stat-box, .tt-item");
  rows.forEach((row, idx) => {
    if (!(row instanceof HTMLElement)) return;
    row.classList.add("reveal-item");
    row.style.setProperty("--reveal-delay", `${Math.min(idx, 10) * stepMs}ms`);
  });
}

function applyScreenMicroInteractions() {
  applyListReveal(els.homeTopTasks, 54);
  applyListReveal(els.proactiveList, 62);
  applyListReveal(els.taskList, 44);
  applyListReveal(els.eventList, 44);
  applyListReveal(els.classList, 48);
  applyListReveal(els.scheduleList, 48);
  applyListReveal(els.smartList, 52);
  applyListReveal(els.smartPlannerList, 52);
  applyListReveal(els.smartWellnessList, 52);
  applyListReveal(els.smartGpaList, 50);
  applyListReveal(els.courseList, 46);
  applyListReveal(els.analytics.sessionHistory, 46);
  applyListReveal(els.railItems, 42);
  if (els.focusCta) {
    els.focusCta.classList.toggle("is-idle", !app.activeFocus);
  }
}

function setTabRailState(container, buttons, activeKey) {
  if (!(container instanceof HTMLElement)) return;
  const list = Array.from(buttons || []).filter((btn) => btn instanceof HTMLElement);
  const activeIndex = Math.max(0, list.findIndex((btn) => btn.dataset.smartTab === activeKey || btn.dataset.analyticsTab === activeKey));
  container.style.setProperty("--tab-count", String(Math.max(1, list.length)));
  container.style.setProperty("--tab-index", String(activeIndex < 0 ? 0 : activeIndex));
}

function animatePanelIn(panel, direction) {
  if (!(panel instanceof HTMLElement)) return;
  panel.classList.remove("panel-enter-forward", "panel-enter-backward");
  void panel.offsetWidth;
  panel.classList.add(direction === "backward" ? "panel-enter-backward" : "panel-enter-forward");
}

function clearComponentMorphNames() {
  if (!Array.isArray(app.morphNamedNodes) || !app.morphNamedNodes.length) return;
  app.morphNamedNodes.forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    node.style.viewTransitionName = "";
  });
  app.morphNamedNodes = [];
}

function assignComponentMorphNames(fromViewName, toViewName) {
  clearComponentMorphNames();
  const coarsePointer = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
  const lowCpu = Number(navigator.hardwareConcurrency || 8) <= 4;
  if (coarsePointer || lowCpu) return;
  const fromView = document.querySelector(`#view-${fromViewName}`);
  const toView = document.querySelector(`#view-${toViewName}`);
  if (!(fromView instanceof HTMLElement) || !(toView instanceof HTMLElement)) return;
  const groups = [
    { key: "card", selector: ".card", max: 2 },
    { key: "btn", selector: ".primary-btn", max: 1 },
  ];
  groups.forEach((group) => {
    const fromNodes = Array.from(fromView.querySelectorAll(group.selector))
      .filter((node) => node instanceof HTMLElement && !node.querySelector("canvas"))
      .slice(0, group.max);
    const toNodes = Array.from(toView.querySelectorAll(group.selector))
      .filter((node) => node instanceof HTMLElement && !node.querySelector("canvas"))
      .slice(0, group.max);
    const count = Math.min(fromNodes.length, toNodes.length);
    for (let i = 0; i < count; i += 1) {
      const fromNode = fromNodes[i];
      const toNode = toNodes[i];
      if (!(fromNode instanceof HTMLElement) || !(toNode instanceof HTMLElement)) continue;
      const name = `morph-${group.key}-${i}`;
      fromNode.style.viewTransitionName = name;
      toNode.style.viewTransitionName = name;
      app.morphNamedNodes.push(fromNode, toNode);
    }
  });
}

function _enhanceSelects() {
  const selects = document.querySelectorAll("select");
  selects.forEach((select, _index) => {
    if (!(select instanceof HTMLSelectElement)) return;
    if (select.dataset.enhanced === "true") return;
    const parent = select.parentElement;
    if (!parent) return;
    const shell = document.createElement("span");
    shell.className = "select-shell";
    parent.insertBefore(shell, select);
    shell.appendChild(select);
    const caret = document.createElement("span");
    caret.className = "select-caret";
    caret.setAttribute("aria-hidden", "true");
    caret.textContent = "⌄";
    shell.appendChild(caret);
    select.dataset.enhanced = "true";
    select.addEventListener("focus", () => shell.classList.add("is-focused"));
    select.addEventListener("blur", () => shell.classList.remove("is-focused"));
  });
}
void _enhanceSelects;

function closeCustomSelects(exceptSelectId = null) {
  const shells = document.querySelectorAll(".custom-select-shell");
  shells.forEach((shell) => {
    if (!(shell instanceof HTMLElement)) return;
    const id = shell.dataset.selectId || "";
    const shouldKeepOpen = exceptSelectId && id === exceptSelectId;
    shell.classList.toggle("is-open", Boolean(shouldKeepOpen));
    const trigger = shell.querySelector(".custom-select-trigger");
    if (trigger instanceof HTMLElement) {
      trigger.setAttribute("aria-expanded", shouldKeepOpen ? "true" : "false");
    }
    const panel = shell.querySelector(".custom-select-panel");
    if (panel instanceof HTMLElement) {
      panel.classList.toggle("hidden", !shouldKeepOpen);
    }
  });
}

function enhanceSelectsV2() {
  const selects = document.querySelectorAll("select");
  selects.forEach((select, index) => {
    if (!(select instanceof HTMLSelectElement)) return;
    const parent = select.parentElement;
    if (!parent) return;
    const selectId = select.id || `focus-select-${index + 1}`;
    if (!select.id) select.id = selectId;

    if (parent.classList.contains("select-shell")) {
      const oldShell = parent;
      const host = oldShell.parentElement;
      if (host) host.insertBefore(select, oldShell);
      oldShell.remove();
    }

    const staleShells = Array.from(document.querySelectorAll(".custom-select-shell"))
      .filter((node) => node instanceof HTMLElement && node.dataset.selectId === selectId);
    staleShells.forEach((node) => node.remove());

    const currentParent = select.parentElement;
    if (!currentParent) return;

    const shell = document.createElement("div");
    shell.className = "custom-select-shell";
    shell.dataset.selectId = selectId;

    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "custom-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-controls", `${selectId}-panel`);
    trigger.setAttribute("aria-expanded", "false");
    if (select.disabled) trigger.disabled = true;

    const triggerLabel = document.createElement("span");
    triggerLabel.className = "custom-select-label";
    const current = select.options[select.selectedIndex];
    triggerLabel.textContent = current ? current.textContent || "Select option" : "Select option";

    const triggerCaret = document.createElement("span");
    triggerCaret.className = "custom-select-caret";
    triggerCaret.setAttribute("aria-hidden", "true");
    triggerCaret.textContent = "\u2304";

    trigger.appendChild(triggerLabel);
    trigger.appendChild(triggerCaret);

    const panel = document.createElement("ul");
    panel.className = "custom-select-panel hidden";
    panel.setAttribute("role", "listbox");
    panel.id = `${selectId}-panel`;

    Array.from(select.options).forEach((option, idx) => {
      const item = document.createElement("li");
      item.className = "custom-select-option";
      item.textContent = option.textContent || "";
      item.dataset.value = option.value;
      item.dataset.index = String(idx);
      if (option.disabled) item.classList.add("is-disabled");
      if (idx === select.selectedIndex) item.classList.add("is-selected");
      panel.appendChild(item);
    });

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !shell.classList.contains("is-open");
      closeCustomSelects(willOpen ? selectId : null);
      if (willOpen) {
        shell.classList.add("is-open");
        panel.classList.remove("hidden");
      }
      trigger.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });

    panel.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const optionEl = target.closest(".custom-select-option");
      if (!(optionEl instanceof HTMLElement)) return;
      if (optionEl.classList.contains("is-disabled")) return;
      const value = optionEl.dataset.value ?? "";
      select.value = value;
      select.dispatchEvent(new window.Event("change", { bubbles: true }));
      const selectedOption = select.options[select.selectedIndex];
      triggerLabel.textContent = selectedOption ? selectedOption.textContent || "Select option" : "Select option";
      panel.querySelectorAll(".custom-select-option").forEach((el) => el.classList.remove("is-selected"));
      optionEl.classList.add("is-selected");
      closeCustomSelects();
      trigger.setAttribute("aria-expanded", "false");
    });

    select.addEventListener("change", () => {
      const selectedOption = select.options[select.selectedIndex];
      triggerLabel.textContent = selectedOption ? selectedOption.textContent || "Select option" : "Select option";
      panel.querySelectorAll(".custom-select-option").forEach((el) => {
        el.classList.toggle("is-selected", (el.getAttribute("data-value") ?? "") === select.value);
      });
    });

    select.classList.add("native-select-hidden");
    select.setAttribute("tabindex", "-1");
    shell.appendChild(trigger);
    shell.appendChild(panel);
    select.insertAdjacentElement("afterend", shell);
    select.dataset.enhanced = "true";
  });
}

function setSelectOptions(selectEl, options) {
  if (!(selectEl instanceof HTMLSelectElement)) return;
  const previous = selectEl.value;
  selectEl.textContent = "";
  options.forEach((opt) => {
    const option = document.createElement("option");
    option.value = opt.value;
    option.textContent = opt.label;
    if (opt.disabled) option.disabled = true;
    selectEl.appendChild(option);
  });
  if (Array.from(selectEl.options).some((opt) => opt.value === previous)) {
    selectEl.value = previous;
  }
}

function normalizeImportedState(raw) {
  if (!raw || typeof raw !== "object") return null;
  const next = {
    profile: {
      name: raw.profile?.name || "Guest",
      weeklyTargetMin: Number(raw.profile?.weeklyTargetMin) || 300,
      theme: raw.profile?.theme === "light" ? "light" : "dark",
      focusMode: !!raw.profile?.focusMode,
      breakReminderMin: Number(raw.profile?.breakReminderMin) || 45,
    },
    courses: Array.isArray(raw.courses)
      ? raw.courses.map((course) => ({
        id: course.id || crypto.randomUUID(),
        name: course.name || "General",
        creditHours: Number(course.creditHours) || 3,
        meetingsPerWeek: Number(course.meetingsPerWeek) || 2,
      }))
      : [{ id: crypto.randomUUID(), name: "General", creditHours: 3, meetingsPerWeek: 2 }],
    classSessions: Array.isArray(raw.classSessions) ? raw.classSessions : [],
    gpa: {
      setupCompleted: !!raw.gpa?.setupCompleted,
      scaleId: raw.gpa?.scaleId || "ug",
      customScale: Array.isArray(raw.gpa?.customScale) ? raw.gpa.customScale : [],
      target: Number(raw.gpa?.target) || 3.5,
      baselineValue: Number(raw.gpa?.baselineValue) || Number(raw.gpa?.currentGpa) || 0,
      baselineCredits: Number(raw.gpa?.baselineCredits) || Number(raw.gpa?.currentCredits) || 0,
      semesters: Array.isArray(raw.gpa?.semesters) ? raw.gpa.semesters : [],
      selectedSemesterId: raw.gpa?.selectedSemesterId || null,
      courseGrades: raw.gpa?.courseGrades && typeof raw.gpa.courseGrades === "object" ? raw.gpa.courseGrades : {},
    },
    tasks: Array.isArray(raw.tasks) ? raw.tasks : [],
    events: Array.isArray(raw.events) ? raw.events : [],
    scheduleBlocks: Array.isArray(raw.scheduleBlocks) ? raw.scheduleBlocks : [],
    focusSessions: Array.isArray(raw.focusSessions) ? raw.focusSessions : [],
    moodLogs: Array.isArray(raw.moodLogs) ? raw.moodLogs : [],
  };
  if (!next.courses.length) next.courses.push({ id: crypto.randomUUID(), name: "General", creditHours: 3, meetingsPerWeek: 2 });
  return next;
}

function toggleSpacesDrawer(isOpen) {
  els.spacesDrawer.classList.toggle("hidden", !isOpen);
  els.drawerBackdrop.classList.toggle("hidden", !isOpen);
}

function openCommandPalette() {
  els.commandPalette.classList.remove("hidden");
  els.commandPalette.setAttribute("aria-hidden", "false");
  buildCommandActions();
  els.commandInput.value = "";
  app.commandSelectedIndex = 0;
  renderCommandResults(getDefaultCommandActions());
  setTimeout(() => els.commandInput.focus(), 0);
}

function closeCommandPalette() {
  els.commandPalette.classList.add("hidden");
  els.commandPalette.setAttribute("aria-hidden", "true");
}

function executeCommandById(commandId) {
  const action = app.commandActions.find((a) => a.id === commandId);
  if (!action) return;
  app.recentCommandIds = [commandId, ...app.recentCommandIds.filter((id) => id !== commandId)].slice(0, 6);
  closeCommandPalette();
  action.run();
  showStatus(`Command executed: ${action.title}`);
}

function getDefaultCommandActions() {
  const recent = app.recentCommandIds
    .map((id) => app.commandActions.find((a) => a.id === id))
    .filter(Boolean)
    .map((a) => ({ ...a, group: "Recent" }));
  const remaining = app.commandActions.filter((a) => !app.recentCommandIds.includes(a.id));
  return [...recent, ...remaining];
}

function renderCommandResults(actions) {
  if (!actions.length) {
    els.commandResults.innerHTML = `<li class="command-item muted">No matching command.</li>`;
    return;
  }
  app.commandSelectedIndex = Math.max(0, Math.min(app.commandSelectedIndex, actions.length - 1));
  const groups = actions.reduce((acc, action, idx) => {
    const key = action.group || "Action";
    if (!acc[key]) acc[key] = [];
    acc[key].push({ ...action, _idx: idx });
    return acc;
  }, {});
  const html = Object.entries(groups)
    .map(([group, items]) => {
      const rows = items
        .map((a) => `<li class="command-item${a._idx === app.commandSelectedIndex ? " is-selected" : ""}"><button type="button" data-command-id="${a.id}"><div class="item-head"><strong>${a.title}</strong><span class="command-group">${a.group || "Action"}</span></div><small class="muted">${a.subtitle}</small></button></li>`)
        .join("");
      return `<li class="command-section">${group}</li>${rows}`;
    })
    .join("");
  els.commandResults.innerHTML = html;
}

function rankProactiveItems() {
  const d = getDerived(app.state);
  const results = [];
  if (d.overdue > 0) results.push({ key: "rescue-overdue", text: `${d.overdue} overdue task(s) can break momentum. Rescue now.`, score: 100 });
  if (d.focusTodayMin === 0) results.push({ key: "start-streak-guard", text: "No deep work logged today. Start a 25m lock-in session.", score: 90 });
  if (d.focusLast7 < Number(app.state.profile.weeklyTargetMin) * 0.7) results.push({ key: "add-two-sessions", text: "Weekly pace is low. Auto-plan two catch-up blocks.", score: 80 });
  const urgentCount = app.state.tasks.filter((t) => t.status !== "done" && t.dueDate && new Date(t.dueDate).getTime() - Date.now() < 48 * 60 * 60 * 1000).length;
  if (urgentCount > 0) results.push({ key: "open-urgent-plan", text: `${urgentCount} task(s) due in 48h. Review urgent plan now.`, score: 95 });
  if (!results.length) results.push({ key: "steady", text: "Rhythm is clean. Protect consistency and avoid overload.", score: 10 });
  return results.sort((a, b) => b.score - a.score);
}

function buildCommandActions() {
  const baseActions = [
    { id: "go-home", title: "Go to Home", subtitle: "Navigate to Home OS", group: "Navigation", run: () => setActiveView("home") },
    { id: "go-plan", title: "Go to Plan", subtitle: "Navigate to Study Plan", group: "Navigation", run: () => setActiveView("plan") },
    { id: "go-calendar", title: "Go to Calendar", subtitle: "Navigate to Calendar", group: "Navigation", run: () => setActiveView("calendar") },
    { id: "go-schedule", title: "Go to Schedule", subtitle: "Navigate to Schedule", group: "Navigation", run: () => setActiveView("schedule") },
    { id: "go-analytics", title: "Go to Analytics", subtitle: "Navigate to Stats", group: "Navigation", run: () => setActiveView("analytics") },
    { id: "go-smart", title: "Go to Smart Hub", subtitle: "Navigate to Smart Hub", group: "Navigation", run: () => setActiveView("smart") },
    { id: "go-profile", title: "Go to Profile", subtitle: "Navigate to Profile", group: "Navigation", run: () => setActiveView("profile") },
    { id: "start-focus-25", title: "Start 25m Focus Session", subtitle: "Quick launch a focus sprint", group: "Execution", run: () => { setActiveView("home"); startFocus("", 25); } },
    { id: "new-task", title: "Create New Task", subtitle: "Jump to task form", group: "Execution", run: () => { setActiveView("plan"); els.taskTitle.focus(); } },
    { id: "new-event", title: "Create New Event", subtitle: "Jump to event form", group: "Execution", run: () => { setActiveView("calendar"); els.eventTitle.focus(); } },
    { id: "toggle-theme", title: "Toggle Theme", subtitle: "Switch dark/light mode", group: "Preferences", run: () => { app.state.profile.theme = app.state.profile.theme === "dark" ? "light" : "dark"; saveAndRender(); } },
  ];
  const topPending = app.state.tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      const p = { high: 0, medium: 1, low: 2 };
      if (p[a.priority] !== p[b.priority]) return p[a.priority] - p[b.priority];
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    })
    .slice(0, 3)
    .map((task) => ({
      id: `task-focus-${task.id}`,
      title: `Focus: ${task.title}`,
      subtitle: `${task.priority.toUpperCase()} priority${task.dueDate ? ` - due ${formatDate(task.dueDate)}` : ""}`,
      group: "Task",
      run: () => {
        setActiveView("home");
        startFocus(task.id, Math.min(60, Math.max(25, task.estimateMin || 25)));
      },
    }));
  app.commandActions = baseActions.concat(topPending);
  app.commandFuse = new Fuse(
    app.commandActions.map((a) => ({ id: a.id, title: a.title, subtitle: a.subtitle, group: a.group })),
    { keys: ["title", "subtitle", "group"], threshold: 0.33 },
  );
}

function ensureCharts() {
  const hasAnalyticsCharts = !!(els.analytics.taskChart && els.analytics.priorityChart);

  const chartTheme = {
    plugins: {
      legend: {
        position: "bottom",
        labels: {
          color: "#93a4cb",
          boxWidth: 10,
          usePointStyle: true,
        },
      },
    },
  };

  if (hasAnalyticsCharts && !app.charts.tasks) {
    app.charts.tasks = new Chart(els.analytics.taskChart, {
      type: "doughnut",
      data: {
        labels: ["Done", "Pending"],
        datasets: [{
          data: [0, 0],
          backgroundColor: ["#0be7a4", "#5f75d8"],
          borderWidth: 0,
        }],
      },
      options: { ...chartTheme, cutout: "72%" },
    });
  }

  if (hasAnalyticsCharts && !app.charts.priority) {
    app.charts.priority = new Chart(els.analytics.priorityChart, {
      type: "doughnut",
      data: {
        labels: ["High", "Medium", "Low"],
        datasets: [{
          data: [0, 0, 0],
          backgroundColor: ["#ff617a", "#f2ad46", "#57a3ff"],
          borderWidth: 0,
        }],
      },
      options: { ...chartTheme, cutout: "72%" },
    });
  }

  if (hasAnalyticsCharts && !app.charts.weekly && els.analytics.weeklyChart) {
    app.charts.weekly = new Chart(els.analytics.weeklyChart, {
      type: 'bar',
      data: {
        labels: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
        datasets: [{
          label: 'Focus Minutes',
          data: [0, 0, 0, 0, 0, 0, 0],
          borderRadius: 8,
          backgroundColor: '#0be7a4',
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: '#93a4cb' }, grid: { color: 'rgba(121, 145, 209, 0.08)' } },
          y: { ticks: { color: '#93a4cb' }, grid: { color: 'rgba(121, 145, 209, 0.08)' } },
        },
      },
    });
  }

  if (!app.charts.gpaTrend && els.gpaTrendChart) {
    app.charts.gpaTrend = new Chart(els.gpaTrendChart, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "Cumulative",
          data: [],
          borderColor: "#57a3ff",
          backgroundColor: "rgba(87, 163, 255, 0.18)",
          fill: true,
          tension: 0.35,
          pointRadius: 3,
        }],
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { ticks: { color: "#93a4cb" }, grid: { color: "rgba(121, 145, 209, 0.08)" } },
          y: { ticks: { color: "#93a4cb" }, grid: { color: "rgba(121, 145, 209, 0.08)" } },
        },
      },
    });
  }
}

function renderSelectOptions() {
  const pendingTasks = app.state.tasks.filter((t) => t.status !== "done");
  setSelectOptions(els.focusTask, [
    { value: "", label: "General Session" },
    ...pendingTasks.map((t) => ({ value: t.id, label: t.title })),
  ]);
  setSelectOptions(
    els.scheduleTask,
    pendingTasks.length
      ? pendingTasks.map((t) => ({ value: t.id, label: t.title }))
      : [{ value: "", label: "No pending tasks", disabled: true }],
  );

  setSelectOptions(els.taskCourse, [
    { value: "", label: "General" },
    ...app.state.courses.map((c) => ({ value: c.id, label: c.name })),
  ]);
  
  // Add course selector for class with helpful messaging
  console.log('[RENDER] Courses available:', app.state.courses.length, app.state.courses);
  
  const courseOptions = app.state.courses.length > 1
    ? [{ value: "", label: "Select Course" }, ...app.state.courses.map((c) => ({ value: c.id, label: c.name }))]
    : app.state.courses.length === 1
      ? [{ value: app.state.courses[0].id, label: `${app.state.courses[0].name} (auto-selected)` }]
      : [{ value: "", label: "⚠️ No courses - Add in Profile first!", disabled: true }];
  
  setSelectOptions(els.classCourse, courseOptions);
  
  // Auto-select if only one course exists
  if (app.state.courses.length === 1 && els.classCourse) {
    setTimeout(() => {
      els.classCourse.value = app.state.courses[0].id;
      console.log('[RENDER] Auto-selected course:', els.classCourse.value);
    }, 100);
  }
  
  setSelectOptions(els.gpaCourseLink, [
    { value: "", label: "None" },
    ...app.state.courses.map((c) => ({ value: c.id, label: c.name })),
  ]);
}

function syncCourseSelectors() {
  const prevTask = els.taskCourse?.value || "";
  const prevClass = els.classCourse?.value || "";
  const prevGpa = els.gpaCourseLink?.value || "";
  renderSelectOptions();
  if (els.taskCourse && Array.from(els.taskCourse.options).some((opt) => opt.value === prevTask)) {
    els.taskCourse.value = prevTask;
  }
  if (els.classCourse && Array.from(els.classCourse.options).some((opt) => opt.value === prevClass)) {
    els.classCourse.value = prevClass;
  }
  if (els.gpaCourseLink && Array.from(els.gpaCourseLink.options).some((opt) => opt.value === prevGpa)) {
    els.gpaCourseLink.value = prevGpa;
  }
  enhanceSelectsV2();
}

function renderTaskList() {
  const filtered = app.state.tasks
    .filter((t) => {
      if (app.taskFilter === "all") return true;
      if (app.taskFilter === "done") return t.status === "done";
      return t.priority === app.taskFilter;
    })
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    });

  if (!filtered.length) {
    els.taskList.innerHTML = `
      <li class="empty-state guided-empty-state">
        <span class="empty-icon" data-lucide="target"></span>
        <strong>Your plan space is empty</strong>
        <small class="muted">Start with one concrete study task. Once it exists, FocusOS can schedule it, rescue it, and turn it into a real focus session.</small>
        <button class="ghost-btn empty-action" data-empty-action="go-plan-create" type="button">Create Task</button>
      </li>`;
    return;
  }
  els.taskList.innerHTML = filtered.map((t) => {
    const due = t.dueDate ? `Due ${formatDate(t.dueDate)}` : "No due date";
    return `
      <li class="item-row">
        <div class="item-head">
          <strong>${t.title}</strong>
          <span>${t.priority}</span>
        </div>
        <small class="muted">${due} - ${t.estimateMin}m - ${t.status}</small>
        <div class="item-actions">
          <button data-action="start" data-id="${t.id}" type="button">Start Focus</button>
          <button data-action="schedule" data-id="${t.id}" type="button">Schedule</button>
          ${t.status !== "done" ? `<button data-action="done-task" data-id="${t.id}" type="button">Mark Done</button>` : ""}
          <button data-action="delete-task" data-id="${t.id}" type="button">Delete</button>
        </div>
      </li>
    `;
  }).join("");
}

function renderEvents() {
  const sorted = [...app.state.events].sort((a, b) => new Date(a.date) - new Date(b.date));
  const now = Date.now();
  const total = sorted.length;
  const upcoming = sorted.filter((e) => new Date(e.date).getTime() >= now).length;
  const past = total - upcoming;
  const urgent = sorted.filter((e) => {
    const delta = new Date(e.date).getTime() - now;
    return delta >= 0 && delta <= 48 * 60 * 60 * 1000;
  }).length;
  if (els.calTotal) els.calTotal.textContent = String(total);
  if (els.calUpcoming) els.calUpcoming.textContent = String(upcoming);
  if (els.calPast) els.calPast.textContent = String(past);
  if (els.calUrgent) els.calUrgent.textContent = String(urgent);
  els.eventList.innerHTML = sorted.length
    ? sorted.map((e) => `
      <li class="item-row cal-event-card cal-event-${e.type}">
        <div class="item-head"><strong>${e.title}</strong><span class="tt-day-pill">${e.type}</span></div>
        <div class="tt-session-meta">
          <span class="tt-meta-chip">${formatDate(e.date)}</span>
          <span class="tt-meta-chip">${new Date(e.date).getTime() >= now ? "Upcoming" : "Past"}</span>
        </div>
        <div class="item-actions">
          <button data-action="event-to-task" data-id="${e.id}" type="button">Create Prep Task</button>
        </div>
      </li>`).join("")
    : `
      <li class="empty-state guided-empty-state">
        <span class="empty-icon" data-lucide="calendar-x-2"></span>
        <strong>No events yet</strong>
        <small class="muted">Add deadlines, exams, or milestone dates here so reminders and risk alerts have something real to protect.</small>
        <button class="ghost-btn empty-action" data-empty-action="go-calendar-create" type="button">Add Event</button>
      </li>`;
}

function syncEventFormState() {
  const type = els.eventType?.value || "exam";
  const title = els.eventTitle?.value?.trim() || "Untitled event";
  const date = els.eventDate?.value || "";
  const typeLabel = type.charAt(0).toUpperCase() + type.slice(1);
  document.querySelectorAll("[data-event-type]").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    node.classList.toggle("is-active", String(node.dataset.eventType || "") === type);
  });
  if (els.eventFormChip) {
    els.eventFormChip.textContent = typeLabel;
  }
  if (els.eventFormPreview) {
    const chips = [
      `<span class="class-preview-chip">${typeLabel}</span>`,
      date ? `<span class="class-preview-chip">${formatDate(date)}</span>` : `<span class="class-preview-chip">Pick a date</span>`,
    ].join("");
    els.eventFormPreview.innerHTML = `
      <strong>${title}</strong>
      <small class="muted">${date ? "This card will drop into your calendar list and feed deadline awareness across FocusOS." : "Choose when this should appear in your calendar flow."}</small>
      <div class="class-preview-chips">${chips}</div>
    `;
  }
}

function findStudyGapSuggestions(sessions) {
  const byDay = new Map();
  sessions.forEach((session) => {
    const day = Number(session.day);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(session);
  });
  const suggestions = [];
  byDay.forEach((daySessions, day) => {
    const sorted = [...daySessions].sort((a, b) => String(a.startTime).localeCompare(String(b.startTime)));
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const current = sorted[i];
      const next = sorted[i + 1];
      const endMins = Number(String(current.endTime || "00:00").split(":")[0]) * 60 + Number(String(current.endTime || "00:00").split(":")[1]);
      const nextMins = Number(String(next.startTime || "00:00").split(":")[0]) * 60 + Number(String(next.startTime || "00:00").split(":")[1]);
      const gap = nextMins - endMins;
      if (gap >= 90) {
        suggestions.push({
          day,
          gap,
          from: current.endTime,
          to: next.startTime,
          courseId: current.courseId || next.courseId || "",
        });
      }
    }
  });
  return suggestions.slice(0, 4);
}

function renderTimetable() {
  if (!els.timetableGrid || !els.classList) return;
  
  const now = new Date();
  const todayDay = now.getDay();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const weekStart = getWeekStart(now, app.timetableWeekOffset || 0);
  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 6);

  const sessions = [...(app.state.classSessions || [])].filter((session) => {
    if ((session.repeatMode || "weekly") !== "oneoff") return true;
    if (!session.oneoffDate) return false;
    const d = new Date(session.oneoffDate);
    d.setHours(0, 0, 0, 0);
    return d >= weekStart && d <= weekEnd;
  }).sort((a, b) => {
    if (Number(a.day) !== Number(b.day)) return Number(a.day) - Number(b.day);
    return String(a.startTime || "").localeCompare(String(b.startTime || ""));
  });

  if (els.ttWeekLabel) els.ttWeekLabel.textContent = formatWeekLabel(weekStart);
  if (els.ttSessionCount) {
    els.ttSessionCount.textContent = `${sessions.length} ${sessions.length === 1 ? "class" : "classes"} this week`;
  }
  if (els.ttCourseState) {
    const courseCount = app.state.courses.length;
    els.ttCourseState.textContent = courseCount
      ? `${courseCount} linked ${courseCount === 1 ? "course" : "courses"}`
      : "No linked courses yet";
    els.ttCourseState.classList.toggle("is-empty", courseCount === 0);
  }

  const selectedDayFallback = app.timetableWeekOffset === 0
    ? todayDay
    : sessions[0]?.day ?? 1;
  const selectedDay = WEEKDAY_LABELS.includes(WEEKDAY_LABELS[Number(app.timetableSelectedDay)])
    ? Number(app.timetableSelectedDay)
    : Number(selectedDayFallback);
  app.timetableSelectedDay = selectedDay;

  const dayCards = WEEKDAY_LABELS.map((label, day) => {
    const dayDate = new Date(weekStart);
    dayDate.setDate(weekStart.getDate() + ((day - weekStart.getDay() + 7) % 7));
    const isToday = day === todayDay && app.timetableWeekOffset === 0;
    const daySessions = sessions.filter((session) => Number(session.day) === day);
    const dateLabel = dayDate.toLocaleDateString([], { month: "short", day: "numeric" });
    const isSelected = day === selectedDay;
    const firstClass = daySessions[0]?.startTime || "";
    const stateBadge = isToday ? "Today" : `${daySessions.length} ${daySessions.length === 1 ? "class" : "classes"}`;
    return `
      <button class="tt-day-tab ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}" data-tt-day="${day}" type="button">
        <span class="tt-day-tab-main">
          <strong>${label.slice(0, 3)}</strong>
          <small>${dateLabel}</small>
        </span>
        <span class="tt-day-tab-badge">${stateBadge}</span>
        <span class="tt-day-tab-meta">${firstClass ? `Starts ${firstClass}` : "No class"}</span>
      </button>
    `;
  }).join("");

  const weekBoard = WEEKDAY_LABELS.map((label, day) => {
    const dayDate = new Date(weekStart);
    dayDate.setDate(weekStart.getDate() + ((day - weekStart.getDay() + 7) % 7));
    const daySessions = sessions.filter((session) => Number(session.day) === day);
    const isToday = day === todayDay && app.timetableWeekOffset === 0;
    const isSelected = day === selectedDay;
    const dateLabel = dayDate.toLocaleDateString([], { month: "short", day: "numeric" });
    const rows = daySessions.length
      ? daySessions.map((session) => {
        const course = app.state.courses.find((c) => c.id === session.courseId);
        const displayName = session.className || course?.name || "Class";
        return `
          <button class="tt-board-class" data-tt-day="${day}" data-class-id="${session.id}" type="button" style="--tt-color:${session.color || "#57a3ff"}">
            <strong>${session.startTime || "--:--"}</strong>
            <span>${displayName}</span>
          </button>
        `;
      }).join("")
      : `<div class="tt-board-empty">No class</div>`;
    return `
      <section class="tt-board-day ${isToday ? "is-today" : ""} ${isSelected ? "is-selected" : ""}">
        <header class="tt-board-head">
          <div>
            <strong>${label}</strong>
            <small>${dateLabel}</small>
          </div>
          <span>${daySessions.length}</span>
        </header>
        <div class="tt-board-list">${rows}</div>
      </section>
    `;
  }).join("");

  const selectedDate = new Date(weekStart);
  selectedDate.setDate(weekStart.getDate() + ((selectedDay - weekStart.getDay() + 7) % 7));
  const selectedDayLabel = WEEKDAY_LABELS[selectedDay] || "Day";
  const selectedSessions = sessions.filter((session) => Number(session.day) === selectedDay);
  const selectedIsToday = selectedDay === todayDay && app.timetableWeekOffset === 0;
  const nextUpcoming = selectedIsToday
    ? selectedSessions.find((session) => {
      const [startHour, startMin] = String(session.startTime || "00:00").split(":").map((part) => Number(part) || 0);
      return (startHour * 60 + startMin) > currentMinutes;
    })
    : null;
  const selectedRows = selectedSessions
    .map((session) => {
      const course = app.state.courses.find((c) => c.id === session.courseId);
      const displayName = session.className || course?.name || "Class";
      const timeLabel = session.startTime && session.endTime ? `${session.startTime}-${session.endTime}` : "Time not set";
      const venue = session.venue ? `<span>${session.venue}</span>` : "";
      const lecturer = session.lecturer ? `<span>${session.lecturer}</span>` : "";
      const [startHour, startMin] = String(session.startTime || "00:00").split(":").map((part) => Number(part) || 0);
      const [endHour, endMin] = String(session.endTime || "00:00").split(":").map((part) => Number(part) || 0);
      const startTotal = startHour * 60 + startMin;
      const endTotal = endHour * 60 + endMin;
      const isCurrent = selectedIsToday && currentMinutes >= startTotal && currentMinutes <= endTotal;
      const isNext = selectedIsToday && nextUpcoming?.id === session.id;
      const courseMeta = [venue, lecturer].filter(Boolean).join("");
      return `
        <li class="tt-agenda-item ${isCurrent ? "is-current" : ""} ${isNext ? "is-next" : ""}" data-class-id="${session.id}" style="--tt-color:${session.color || "#57a3ff"}">
          <div class="tt-agenda-time">
            <strong>${session.startTime || "--:--"}</strong>
            <small>${session.endTime || "--:--"}</small>
          </div>
          <div class="tt-agenda-card">
            <div class="tt-agenda-top">
              <strong>${displayName}</strong>
              <span class="tt-agenda-status">${isCurrent ? "Live now" : isNext ? "Next up" : "Scheduled"}</span>
            </div>
            <div class="tt-agenda-sub">
              <span>${timeLabel}</span>
              ${courseMeta}
            </div>
          </div>
        </li>
      `;
    })
    .join("");
  const selectedDateLabel = selectedDate.toLocaleDateString([], { month: "short", day: "numeric" });
  const selectedMinutes = selectedSessions.reduce((sum, session) => {
    const [startHour, startMin] = String(session.startTime || "00:00").split(":").map((part) => Number(part) || 0);
    const [endHour, endMin] = String(session.endTime || "00:00").split(":").map((part) => Number(part) || 0);
    return sum + Math.max(0, (endHour * 60 + endMin) - (startHour * 60 + startMin));
  }, 0);
  const selectedHours = selectedMinutes ? (selectedMinutes / 60).toFixed(selectedMinutes % 60 === 0 ? 0 : 1) : "0";
  const nextBadge = nextUpcoming ? `${nextUpcoming.startTime} next` : selectedIsToday ? "No more today" : `${selectedSessions.length} planned`;

  els.timetableGrid.innerHTML = `
    <div class="tt-day-strip">${dayCards}</div>
    <section class="tt-board-grid">${weekBoard}</section>
    <section class="tt-day-focus ${selectedIsToday ? "is-today" : ""}">
      <div class="tt-day-head">
        <div>
          <h4>${selectedDayLabel}</h4>
          <small class="tt-day-date">${selectedDateLabel}</small>
        </div>
        <span class="${selectedIsToday ? "tt-day-state" : "tt-day-count"}">${selectedIsToday ? "Today" : `${selectedSessions.length} classes`}</span>
      </div>
      <div class="tt-day-stats">
        <span class="tt-day-stat"><strong>${selectedSessions.length}</strong><small>Classes</small></span>
        <span class="tt-day-stat"><strong>${selectedHours}h</strong><small>Scheduled</small></span>
        <span class="tt-day-stat"><strong>${nextBadge}</strong><small>${selectedIsToday ? "Up next" : "Day status"}</small></span>
      </div>
      <ul class="clean-list tt-agenda-list">${selectedRows || `<li class="tt-empty"><small class="muted">No class on ${selectedDayLabel}. Use Add Class Session to build this day.</small></li>`}</ul>
    </section>
  `;

  // Add highlight animation when classes exist
  if (sessions.length > 0) {
    els.timetableGrid.classList.add('has-classes');
    setTimeout(() => els.timetableGrid.classList.remove('has-classes'), 1000);
  }

  const attendedCount = sessions.reduce((sum, session) => sum + ((session.attendanceLogs || []).filter((log) => log.status === "attended").length), 0);
  const missedCount = sessions.reduce((sum, session) => sum + ((session.attendanceLogs || []).filter((log) => log.status === "missed").length), 0);
  const focusByCourseId = getFocusHoursByCourseId();
  if (els.ttWeeklySummary) {
    const studyHours = (Object.values(focusByCourseId).reduce((sum, mins) => sum + Number(mins || 0), 0) / 60).toFixed(1);
    els.ttWeeklySummary.textContent = `${attendedCount} attended • ${missedCount} missed • ${studyHours}h focus logged across courses.`;
  }

  if (els.ttWarnings) {
    const warnings = sessions
      .map((session) => {
        const logs = session.attendanceLogs || [];
        const attended = logs.filter((log) => log.status === "attended").length;
        const missed = logs.filter((log) => log.status === "missed").length;
        const total = attended + missed;
        if (!total) return null;
        const rate = (missed / total) * 100;
        if (rate < 25) return null;
        return `<li><small class="muted">${session.className || "Class"}: missed ${missed}/${total} (${rate.toFixed(0)}%).</small></li>`;
      })
      .filter(Boolean);
    els.ttWarnings.innerHTML = warnings.length ? warnings.join("") : `<li><small class="muted">Attendance looks healthy this week.</small></li>`;
  }

  if (els.ttSuggestions) {
    const gaps = findStudyGapSuggestions(sessions);
    els.ttSuggestions.innerHTML = gaps.length
      ? gaps.map((gap, _idx) => `<li><button data-action="tt-suggest-study" data-day="${gap.day}" data-from="${gap.from}" data-to="${gap.to}" data-course-id="${gap.courseId}" class="ghost-btn" type="button">Use ${WEEKDAY_LABELS[gap.day]} gap (${gap.from}-${gap.to}) for ${Math.min(90, gap.gap - 30)}m study</button></li>`).join("")
      : `<li><small class="muted">No large free gaps detected right now.</small></li>`;
  }

  els.classList.innerHTML = sessions.length
    ? sessions.map((session) => {
      const course = app.state.courses.find((c) => c.id === session.courseId);
      const name = session.className || course?.name || "Class";
      const logs = session.attendanceLogs || [];
      const attended = logs.filter((log) => log.status === "attended").length;
      const missed = logs.filter((log) => log.status === "missed").length;
      const focusHours = ((focusByCourseId[session.courseId] || 0) / 60).toFixed(1);
      const totalLogged = attended + missed;
      const attendanceLabel = totalLogged ? `${attended}/${totalLogged} attended` : "No attendance yet";
      const venueLabel = session.venue || "Venue not set";
      const lecturerLabel = session.lecturer || "Lecturer not set";
      return `
      <li class="item-row tt-session-card">
        <div class="item-head">
          <strong>${name}</strong>
          <span class="tt-day-pill">${WEEKDAY_LABELS[Number(session.day)] || "Day"}</span>
        </div>
        <div class="tt-session-meta">
          <span class="tt-meta-chip">${session.startTime} - ${session.endTime}</span>
          <span class="tt-meta-chip">${session.creditHours || 3} cr</span>
          <span class="tt-meta-chip">${focusHours}h focus</span>
        </div>
        <div class="tt-session-details">
          <small class="muted">${venueLabel}</small>
          <small class="muted">${lecturerLabel}</small>
        </div>
        <div class="tt-session-stats">
          <span class="tt-stat-chip">${attendanceLabel}</span>
          <span class="tt-stat-chip tt-stat-chip-danger">${missed} missed</span>
        </div>
        <div class="item-actions">
          <button data-action="class-attended" data-id="${session.id}" type="button">Attended</button>
          <button data-action="class-missed" data-id="${session.id}" type="button">Missed</button>
          <button data-action="class-recover" data-id="${session.id}" type="button">Recover</button>
          <button data-action="class-start-study" data-id="${session.id}" type="button">Start Study</button>
          <button data-action="delete-class" data-id="${session.id}" type="button">Delete</button>
        </div>
      </li>`;
    }).join("")
    : `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="calendar-days"></span><strong>Your timetable is still blank</strong><small class="muted">Add class sessions here and FocusOS will start tracking attendance, reminders, and study gap suggestions automatically.</small><button class="ghost-btn empty-action" data-empty-action="go-calendar-class" type="button">Add Class Session</button></li>`;
  if (els.classListPanel instanceof HTMLElement && els.classListPanel.tagName === "DETAILS" && !sessions.length) {
    els.classListPanel.open = false;
  }
  renderClassDetailSheet();
}

function getClassDetailSession() {
  if (!app.activeClassDetailId) return null;
  return (app.state.classSessions || []).find((session) => session.id === app.activeClassDetailId) || null;
}

function openClassDetail(sessionId) {
  app.activeClassDetailId = sessionId;
  renderClassDetailSheet();
}

function closeClassDetail() {
  if (!app.activeClassDetailId) return;
  app.activeClassDetailId = null;
  renderClassDetailSheet();
}

function renderClassDetailSheet() {
  if (!els.classDetailSheet || !els.classDetailContent || !els.classDetailBackdrop) return;
  const session = getClassDetailSession();
  const isOpen = Boolean(session);
  els.classDetailSheet.classList.toggle("hidden", !isOpen);
  els.classDetailBackdrop.classList.toggle("hidden", !isOpen);
  els.classDetailSheet.setAttribute("aria-hidden", isOpen ? "false" : "true");
  els.classDetailBackdrop.setAttribute("aria-hidden", isOpen ? "false" : "true");
  document.body.classList.toggle("class-detail-open", isOpen);
  if (!session) {
    els.classDetailContent.innerHTML = "";
    return;
  }

  const course = app.state.courses.find((c) => c.id === session.courseId);
  const code = course?.name?.split(" ")[0] || session.className || "Class";
  const fullName = session.className || course?.name || "Course session";
  const timeLabel = session.startTime && session.endTime ? `${session.startTime} - ${session.endTime}` : "Time not set";
  const venue = session.venue || "Room not set";
  const lecturer = session.lecturer || "Lecturer not set";
  const creditHours = Number(session.creditHours || course?.creditHours || 3);
  const linkedTask = app.state.tasks.find((task) => task.courseId === session.courseId && task.status !== "done");
  const logs = Array.isArray(session.attendanceLogs) ? session.attendanceLogs : [];
  const attendanceSequence = logs.length ? logs.map((log) => log.status === "attended") : new Array(Math.max(4, Number(course?.meetingsPerWeek) || 2)).fill(false);
  const attendedCount = attendanceSequence.filter(Boolean).length;
  const attendancePct = attendanceSequence.length ? Math.round((attendedCount / attendanceSequence.length) * 100) : 0;

  els.classDetailContent.innerHTML = `
    <div class="class-detail-card" style="--tt-color:${session.color || "#57a3ff"}">
      <div class="class-detail-head">
        <div>
          <span class="class-detail-code">${code}</span>
          <h3>${fullName}</h3>
        </div>
        <span class="class-detail-time">${timeLabel}</span>
      </div>
      <div class="class-detail-meta">
        <span><span data-lucide="map-pin"></span>${venue}</span>
        <span><span data-lucide="user-round"></span>${lecturer}</span>
        <span><span data-lucide="book-open-check"></span>${creditHours} credit hours</span>
      </div>
      <div class="class-detail-attendance">
        <div class="class-detail-attendance-head">
          <strong>Attendance</strong>
          <span>${attendancePct}%</span>
        </div>
        <div class="class-detail-dots">
          ${attendanceSequence.map((attended, idx) => `<span class="class-detail-dot ${attended ? "is-attended" : "is-missed"}" title="Session ${idx + 1}: ${attended ? "Attended" : "Missed"}"></span>`).join("")}
        </div>
      </div>
      <div class="class-detail-actions">
        <button class="primary-btn" data-action="class-detail-focus" data-id="${session.id}" type="button">${linkedTask ? "Start Focus Session" : "Start Focus Session"}</button>
      </div>
    </div>
  `;
  createIcons({
    icons: {
      MapPin,
      UserRound,
      BookOpenCheck,
    },
    attrs: {
      width: 16,
      height: 16,
    },
  });
}

function getFocusHoursByCourseId() {
  const map = {};
  (app.state.focusSessions || []).forEach((session) => {
    const task = app.state.tasks.find((t) => t.id === session.taskId);
    if (!task?.courseId) return;
    map[task.courseId] = (map[task.courseId] || 0) + (Number(session.durationMin) || 0);
  });
  return map;
}

function computeCourseMetrics(courseRow, rows) {
  if (!courseRow) return { points: null, score: null, letter: null };
  if (courseRow.gradeMode === "score" && courseRow.score != null && courseRow.score !== "") {
    const row = findScaleRowByScore(courseRow.score, rows);
    return {
      points: row ? Number(row.points) : null,
      score: Number(courseRow.score),
      letter: row?.grade || null,
    };
  }
  if (courseRow.letterGrade) {
    const row = findScaleRowByGrade(courseRow.letterGrade, rows);
    return {
      points: row ? Number(row.points) : null,
      score: row ? getRowMidScore(row) : null,
      letter: courseRow.letterGrade,
    };
  }
  return { points: null, score: null, letter: null };
}

function computeGpaAnalytics() {
  const gpaState = getGpaState();
  const scale = getScaleConfig();
  const focusByCourseId = getFocusHoursByCourseId();
  const baselineCredits = Number(gpaState.baselineCredits) || 0;
  const baselineValue = Number(gpaState.baselineValue) || 0;
  const usesMarkOutput = scale.outputMode === "mark";
  let achievedCredits = baselineCredits;
  let achievedValueWeighted = baselineCredits * baselineValue;
  let plannedCredits = baselineCredits;
  const semesterRows = [];
  const trendPoints = [];

  (gpaState.semesters || []).forEach((semester, idx) => {
    const courses = Array.isArray(semester.courses) ? semester.courses : [];
    let semCredits = 0;
    let semValueWeighted = 0;
    let semMarkWeighted = 0;
    let semMarkCredits = 0;
    courses.forEach((courseRow) => {
      const credits = Number(courseRow.creditHours) || 0;
      plannedCredits += credits;
      const metrics = computeCourseMetrics(courseRow, scale.rows);
      const valueMetric = usesMarkOutput ? metrics.score : metrics.points;
      if (valueMetric != null) {
        semCredits += credits;
        semValueWeighted += credits * valueMetric;
      }
      if (metrics.score != null) {
        semMarkCredits += credits;
        semMarkWeighted += credits * metrics.score;
      }
    });

    const semesterGpa = semCredits ? semValueWeighted / semCredits : 0;
    const semesterMark = semMarkCredits ? semMarkWeighted / semMarkCredits : 0;
    achievedCredits += semCredits;
    achievedValueWeighted += semValueWeighted;
    const cumulative = achievedCredits ? achievedValueWeighted / achievedCredits : 0;
    trendPoints.push({ label: semester.name || `Semester ${idx + 1}`, value: Number(cumulative.toFixed(2)) });
    semesterRows.push({
      id: semester.id,
      name: semester.name || `Semester ${idx + 1}`,
      semesterGpa: Number(semesterGpa.toFixed(2)),
      semesterMark: Number(semesterMark.toFixed(2)),
      courses,
    });
  });

  const cumulativeValue = achievedCredits ? achievedValueWeighted / achievedCredits : 0;
  const target = Number(gpaState.target) || (scale.outputMode === "mark" ? 70 : 3.5);
  const remainingCredits = Math.max(0, plannedCredits - achievedCredits);
  const requiredAverage = remainingCredits
    ? ((target * plannedCredits) - achievedValueWeighted) / remainingCredits
    : target;

  return {
    scale,
    baselineCredits,
    baselineValue,
    semesterRows,
    cumulativeValue: Number(cumulativeValue.toFixed(2)),
    target: Number(target.toFixed(2)),
    remainingCredits: Number(remainingCredits.toFixed(2)),
    requiredAverage: Number(requiredAverage.toFixed(2)),
    trendPoints,
    focusByCourseId,
  };
}

function renderSchedule() {
  const items = [...app.state.scheduleBlocks].sort((a, b) => new Date(a.start) - new Date(b.start));
  const today = new Date();
  const start = new Date(today);
  start.setHours(0, 0, 0, 0);
  const end = new Date(today);
  end.setHours(23, 59, 59, 999);
  const todayBlocks = items.filter((b) => {
    const t = new Date(b.start).getTime();
    return t >= start.getTime() && t <= end.getTime();
  });
  const doneCount = items.filter((b) => b.done).length;
  const plannedMin = todayBlocks.reduce((sum, b) => sum + (b.durationMin || 0), 0);
  const nextUpBlock = items.find((b) => new Date(b.start).getTime() > Date.now());
  if (els.schTodayCount) els.schTodayCount.textContent = String(todayBlocks.length);
  if (els.schDoneCount) els.schDoneCount.textContent = String(doneCount);
  if (els.schPlannedMin) els.schPlannedMin.textContent = String(plannedMin);
  if (els.schNextUp) els.schNextUp.textContent = nextUpBlock ? new Date(nextUpBlock.start).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "None";
  els.scheduleList.innerHTML = items.length
    ? items.map((b) => {
      const task = app.state.tasks.find((t) => t.id === b.taskId);
      return `
        <li class="item-row">
          <div class="item-head">
            <strong>${task ? task.title : "Unknown Task"}</strong>
            <span>${b.done ? "done" : "planned"}</span>
          </div>
          <small class="muted">${formatDateTime(b.start)} - ${b.durationMin}m</small>
          <div class="item-actions">
            ${!b.done ? `<button data-action="start-block" data-id="${b.id}" type="button">Start Now</button>` : ""}
            <button data-action="delete-block" data-id="${b.id}" type="button">Delete</button>
          </div>
        </li>
      `;
    }).join("")
    : `
      <li class="empty-state guided-empty-state">
        <span class="empty-icon" data-lucide="clock-3"></span>
        <strong>No blocks yet</strong>
        <small class="muted">Drop one time block here and FocusOS will start protecting your day before other things take over.</small>
        <button class="ghost-btn empty-action" data-empty-action="go-schedule-create" type="button">Plan Block</button>
      </li>`;
}

function renderHomeAndAnalytics() {
  const d = getDerived(app.state);
  const authName = app.authUser?.displayName || app.authUser?.email?.split("@")[0] || "";
  const greeting = authName || app.state.profile.authDisplayName || app.state.profile.name || "Guest";
  const accountEmail = app.authUser?.email || app.state.profile.authEmail || "";
  const targetLeft = Math.max(0, (Number(app.state.profile.weeklyTargetMin) || 300) - d.focusLast7);
  const level = Math.floor(d.xp / 200) + 1;
  const nextLevelBase = (level - 1) * 200;
  const nextLevelNeed = level * 200;
  const levelProgress = Math.max(
    0,
    Math.min(100, Math.round(((d.xp - nextLevelBase) / (nextLevelNeed - nextLevelBase)) * 100)),
  );

  els.todaySummary.textContent = `${d.pendingTasks} pending tasks, ${d.overdue} overdue, ${targetLeft}m left this week.`;
  els.homeFocusMin.textContent = `${d.focusTodayMin}m`;
  els.homeStreak.textContent = `${d.streak}d`;
  els.homeXp.textContent = `${d.doneTasks}`;
  els.homeOverdue.textContent = `${d.overdue}`;
  els.homeProfileName.textContent = greeting;
  if (els.homeProfileEmail) {
    els.homeProfileEmail.textContent = accountEmail;
    els.homeProfileEmail.classList.toggle("hidden", !accountEmail);
  }
  if (els.homeAvatarLetter) {
    els.homeAvatarLetter.textContent = greeting[0]?.toUpperCase() || "G";
  }
  els.homeStreakPill.textContent = `${d.streak}d`;
  els.homeLevelMeta.textContent = `${d.xp} XP - ${Math.max(0, nextLevelNeed - d.xp)} to next`;
  els.homeLevelProgress.style.width = `${levelProgress}%`;
  if (els.focusCta) els.focusCta.classList.toggle("is-idle", !app.activeFocus);

  const topTasks = app.state.tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      const p = { high: 0, medium: 1, low: 2 };
      if (p[a.priority] !== p[b.priority]) return p[a.priority] - p[b.priority];
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    })
    .slice(0, 3);
  if (els.homeTopTasks) {
    els.homeTopTasks.classList.remove("hidden");
    els.homeTopTasks.innerHTML = topTasks.length
      ? `
        <li class="list-label"><small>Top Tasks</small></li>
        ${topTasks.map((t) => `
          <li class="item-row home-task-row">
            <div class="item-head">
              <strong>${t.title}</strong>
              <span class="priority-chip priority-${t.priority}">${t.priority}</span>
            </div>
            <small class="muted">${t.dueDate ? `Due ${formatDate(t.dueDate)}` : "No due date"} - ${Number(t.estimateMin) || 45}m</small>
          </li>
        `).join("")}
      `
      : `
        <li class="list-label"><small>Top Tasks</small></li>
        <li class="empty-state guided-empty-state">
          <span class="empty-icon" data-lucide="target"></span>
          <strong>No pending tasks right now</strong>
          <small class="muted">That is a clean slate. Capture your next important task so Home can steer your next focus session with real context.</small>
          <button class="ghost-btn empty-action" data-empty-action="go-plan-create" type="button">Add First Task</button>
        </li>
      `;
  }

  els.analytics.done.textContent = d.doneTasks;
  els.analytics.pending.textContent = d.pendingTasks;
  els.analytics.overdue.textContent = d.overdue;
  els.analytics.focus7.textContent = `${d.focusLast7}m`;
  els.analytics.completion.textContent = `Task completion: ${d.completionRate}%`;
  els.analytics.completionBar.style.width = `${d.completionRate}%`;
  els.analytics.adherence.textContent = `Schedule adherence: ${d.adherenceRate}%`;
  els.analytics.adherenceBar.style.width = `${d.adherenceRate}%`;
  const riskPercent = Math.max(0, Math.min(100, 100 - d.riskScore));
  els.analytics.risk.textContent = `Deadline risk score: ${riskPercent}%`;
  els.analytics.riskBar.style.width = `${riskPercent}%`;
  const overallScore = Math.max(0, Math.min(100, Math.round((d.completionRate + d.adherenceRate + (100 - riskPercent)) / 3)));
  els.analytics.scoreBadge.textContent = `Score ${overallScore}%`;
  if (els.analytics.consistencyRing && els.analytics.consistencyLabel) {
    const circumference = 2 * Math.PI * 52;
    els.analytics.consistencyRing.style.strokeDasharray = `${circumference}`;
    els.analytics.consistencyRing.style.strokeDashoffset = `${circumference * (1 - overallScore / 100)}`;
    els.analytics.consistencyLabel.textContent = `${overallScore}%`;
  }
  els.analytics.tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.analyticsTab === app.analyticsTab));
  els.analytics.panels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.analyticsPanel === app.analyticsTab));
  const analyticsTabsContainer = els.analytics.tabs[0]?.closest(".smart-tabs");
  setTabRailState(analyticsTabsContainer, els.analytics.tabs, app.analyticsTab);
  ensureCharts();
  if (app.charts.tasks) {
    app.charts.tasks.data.datasets[0].data = [d.doneTasks, d.pendingTasks];
    app.charts.tasks.update();
  }
  if (app.charts.priority) {
    const high = app.state.tasks.filter((t) => t.status !== "done" && t.priority === "high").length;
    const medium = app.state.tasks.filter((t) => t.status !== "done" && t.priority === "medium").length;
    const low = app.state.tasks.filter((t) => t.status !== "done" && t.priority === "low").length;
    app.charts.priority.data.datasets[0].data = [high, medium, low];
    app.charts.priority.update();
  }
  if (app.charts.weekly) {
    const buckets = [0, 0, 0, 0, 0, 0, 0];
    app.state.focusSessions.forEach((session) => {
      const day = new Date(session.startedAt).getDay();
      buckets[day] += session.durationMin;
    });
    app.charts.weekly.data.datasets[0].data = buckets;
    app.charts.weekly.update();
  }
  const recentSessions = [...app.state.focusSessions]
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
    .slice(0, 5);
  if (els.analytics.sessionHistory) {
    els.analytics.sessionHistory.innerHTML = recentSessions.length
      ? recentSessions.map((s) => `
        <li class="item-row">
          <div class="item-head"><strong>${s.durationMin}m ${s.result}</strong><span>${s.quality}</span></div>
          <small class="muted">${new Date(s.startedAt).toLocaleString()} - pauses ${s.pauseCount || 0}</small>
        </li>`).join("")
      : `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="history"></span><strong>No session history yet</strong><small class="muted">The moment you finish your first focus block, this timeline starts turning effort into visible proof.</small><button class="ghost-btn empty-action" data-empty-action="start-quick-focus" type="button">Start 25m Session</button></li>`;
  }
  if (d.upcomingDeadlinePressure > 0) {
    els.todaySummary.textContent += ` ${d.upcomingDeadlinePressure} deadline(s) due soon.`;
  }
  if (els.analytics.weeklyReview) {
    const winText = d.focusLast7 >= Number(app.state.profile.weeklyTargetMin)
      ? "You hit your weekly focus target."
      : `You are ${Math.max(0, Number(app.state.profile.weeklyTargetMin) - d.focusLast7)}m below target.`;
    const riskText = d.overdue > 0
      ? `${d.overdue} overdue task(s) need rescue.`
      : "No overdue tasks this week.";
    const adherenceText = d.adherenceRate >= 70
      ? "Schedule execution is strong."
      : "Schedule adherence needs tightening.";
    els.analytics.weeklyReview.textContent = `${winText} ${riskText} ${adherenceText}`;
  }
  if (els.analytics.insightList) {
    const insights = getAdvancedInsights();
    els.analytics.insightList.innerHTML = insights.map((insight) => `
      <li class="item-row insight-row insight-${insight.level}">
        <div class="item-head">
          <strong>${insight.title}</strong>
          <span class="priority-chip priority-${insight.level === "high" ? "high" : insight.level === "medium" ? "medium" : "low"}">${insight.level}</span>
        </div>
        <small class="muted">${insight.body}</small>
      </li>
    `).join("");
  }
  const hasPendingTasks = app.state.tasks.some((t) => t.status !== "done");
  if (els.analytics.generatePlan) {
    els.analytics.generatePlan.disabled = !hasPendingTasks;
    els.analytics.generatePlan.textContent = hasPendingTasks
      ? "Generate Next-Week Plan"
      : "Add Tasks to Generate Plan";
  }

  const proactive = rankProactiveItems();
  if (els.proactiveList) {
    els.proactiveList.classList.remove("hidden");
    els.proactiveList.innerHTML = proactive
      .map((p, idx) => `${idx === 0 ? `<li class="list-label"><small>Proactive Suggestions</small></li>` : ""}<li class="item-row proactive-row"><div class="item-head"><strong>Priority ${p.score}</strong><span class="priority-chip priority-high">Auto</span></div><div class="priority-meter"><span style="width:${Math.max(10, Math.min(100, p.score * 10))}%"></span></div><small>${p.text}</small><div class="item-actions"><button data-action="smart-run" data-key="${p.key}" type="button">Run</button></div></li>`)
      .join("");
  }

  renderSignalCenter();

  const urgentExamTasks = app.state.tasks
    .filter((t) => t.status !== "done" && t.dueDate && new Date(t.dueDate).getTime() - Date.now() < 7 * 86400000)
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 4);
  if (els.examModePanel && els.examPriorityList) {
    const isExamMode = urgentExamTasks.length > 0;
    els.examModePanel.classList.toggle("hidden", !isExamMode);
    document.body.dataset.exam = isExamMode ? "on" : "off";
    els.examPriorityList.innerHTML = urgentExamTasks
      .map((t) => `<li class="item-row"><div class="item-head"><strong>${t.title}</strong><span>${t.priority}</span></div><small class="muted">Due ${formatDate(t.dueDate)} - ${t.estimateMin}m</small></li>`)
      .join("");
  }
}

function _renderSmartHubLegacy() {
  const insights = getSmartInsights(app.state);
  const actions = buildSmartActions(app.state);
  const insightRows = insights.map((i) => `<li class="item-row">${i}</li>`).join("");
  const actionRows = actions
    .map(
      (a) => `
      <li class="item-row">
        <div class="item-head"><strong>${a.label}</strong></div>
        <small class="muted">${a.detail}</small>
        <div class="item-actions">
          <button data-action="smart-run" data-key="${a.key}" type="button">Run</button>
        </div>
      </li>`,
    )
    .join("");
  els.smartList.innerHTML = `${insightRows}${actionRows}`;

  const plannerItems = app.state.tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    })
    .slice(0, 4)
    .map((t) => `<li class="item-row"><strong>${t.title}</strong><small class="muted">${t.dueDate ? `Due ${formatDate(t.dueDate)}` : 'No due date'} - ${t.estimateMin}m</small></li>`);
  els.smartPlannerList.innerHTML = plannerItems.length
    ? plannerItems.join('')
    : `<li class="empty-state"><span class="empty-icon" data-lucide="calendar-check-2"></span><strong>Planner clear</strong><small class="muted">No pending tasks. Add goals to create plan suggestions.</small><button class="ghost-btn empty-action" data-empty-action="go-plan-create" type="button">Add First Task</button></li>`;

  const recentQuality = app.state.focusSessions.slice(-5).map((s) => s.quality);
  const distractedCount = recentQuality.filter((q) => q === 'distracted').length;
  const wellness = [];
  if (distractedCount >= 2) wellness.push('Recent sessions show higher distraction. Try 25m cycles and short breaks.');
  if (app.state.focusSessions.slice(-3).some((s) => s.pauseCount >= 2)) wellness.push('High pause count detected. Consider focus mode and phone distance.');
  if (!wellness.length) wellness.push('Focus quality is stable. Keep your current environment and rhythm.');
  els.smartWellnessList.innerHTML = wellness
    .map((w) => `<li class="item-row"><small>${w}</small></li>`)
    .join('');

  if (!app.state.gpa) {
    app.state.gpa = { scaleId: "us-plus", customScale: [], target: 3.5, courseGrades: {} };
  }
  const gpaState = app.state.gpa;
  const scale = getActiveScale();
  if (els.gpaScaleSelect) els.gpaScaleSelect.value = gpaState.scaleId || "us-plus";
  if (els.gpaTarget) els.gpaTarget.value = String(gpaState.target || 3.5);
  if (els.gpaCustomScale) {
    els.gpaCustomScale.value = (gpaState.customScale || [])
      .map((entry) => `${entry.grade}:${entry.points}`)
      .join(", ");
  }
  if (els.smartGpaList) {
    els.smartGpaList.innerHTML = app.state.courses.length
      ? app.state.courses.map((course) => {
        const selected = gpaState.courseGrades?.[course.id] || "";
        const options = [`<option value="">Not graded</option>`]
          .concat(scale.map((entry) => `<option value="${entry.grade}" ${selected === entry.grade ? "selected" : ""}>${entry.grade} (${entry.points.toFixed(1)})</option>`))
          .join("");
        return `
          <li class="item-row">
            <div class="item-head">
              <strong>${course.name}</strong>
              <span>${Number(course.creditHours) || 3}cr • ${Number(course.meetingsPerWeek) || 2}x/wk</span>
            </div>
            <div class="row-wrap">
              <label class="control">
                <span>Grade</span>
                <select data-gpa-grade-course="${course.id}">${options}</select>
              </label>
            </div>
          </li>
        `;
      }).join("")
      : `<li class="empty-state"><span class="empty-icon" data-lucide="book-open-check"></span><strong>No courses yet</strong><small class="muted">Add courses in Profile to unlock GPA insights.</small></li>`;
  }
  const gpaSummary = calculateGpaSummary();
  if (els.gpaSummary) {
    const target = Number(gpaState.target) || 3.5;
    const delta = (gpaSummary.gpa - target).toFixed(2);
    els.gpaSummary.textContent = `${gpaSummary.gradedCourses} graded • ${gpaSummary.totalCredits} credits • ${delta >= 0 ? "+" : ""}${delta} vs target`;
  }
  if (els.gpaScoreChip) {
    els.gpaScoreChip.textContent = `GPA ${gpaSummary.gpa.toFixed(2)}`;
  }

  if (els.wellnessLastMood) {
    const lastMood = [...app.state.moodLogs].sort((a, b) => new Date(b.at) - new Date(a.at))[0];
    els.wellnessLastMood.textContent = lastMood
      ? `Last mood: ${lastMood.mood} (${new Date(lastMood.at).toLocaleDateString()})`
      : "No mood check-in yet.";
  }

  els.smartTabs.forEach((tab) => tab.classList.toggle('is-active', tab.dataset.smartTab === app.smartTab));
  els.smartPanels.forEach((panel) => panel.classList.toggle('is-active', panel.dataset.smartPanel === app.smartTab));
  const smartTabsContainer = els.smartTabs[0]?.closest(".smart-tabs");
  setTabRailState(smartTabsContainer, els.smartTabs, app.smartTab);
}
void _renderSmartHubLegacy;

function renderSmartHubV2() {
  const insights = getSmartInsights(app.state);
  const actions = buildSmartActions(app.state);
  els.smartList.innerHTML = `${insights.map((i) => `<li class="item-row">${i}</li>`).join("")}${actions
    .map((a) => `<li class="item-row"><div class="item-head"><strong>${a.label}</strong></div><small class="muted">${a.detail}</small><div class="item-actions"><button data-action="smart-run" data-key="${a.key}" type="button">Run</button></div></li>`)
    .join("")}`;

  const plannerItems = app.state.tasks
    .filter((t) => t.status !== "done")
    .sort((a, b) => {
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return new Date(a.dueDate) - new Date(b.dueDate);
    })
    .slice(0, 4)
    .map((t) => `<li class="item-row"><strong>${t.title}</strong><small class="muted">${t.dueDate ? `Due ${formatDate(t.dueDate)}` : "No due date"} - ${t.estimateMin}m</small></li>`);
  els.smartPlannerList.innerHTML = plannerItems.length
    ? plannerItems.join("")
    : `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="calendar-check-2"></span><strong>Planner is clear</strong><small class="muted">Add one task and this tab will start surfacing sequencing ideas, due-date pressure, and next-step planning.</small><button class="ghost-btn empty-action" data-empty-action="go-plan-create" type="button">Add First Task</button></li>`;

  const recentQuality = app.state.focusSessions.slice(-5).map((s) => s.quality);
  const distractedCount = recentQuality.filter((q) => q === "distracted").length;
  const wellness = [];
  if (distractedCount >= 2) wellness.push("Recent sessions show higher distraction. Try 25m cycles and short breaks.");
  if (app.state.focusSessions.slice(-3).some((s) => s.pauseCount >= 2)) wellness.push("High pause count detected. Consider focus mode and phone distance.");
  if (!wellness.length) wellness.push("Focus quality is stable. Keep your current environment and rhythm.");
  els.smartWellnessList.innerHTML = wellness.length
    ? wellness.map((w) => `<li class="item-row"><small>${w}</small></li>`).join("")
    : `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="sparkles"></span><strong>No wellness signals yet</strong><small class="muted">Log mood and finish a few focus sessions so FocusOS can start coaching your energy, not just your task list.</small></li>`;

  const gpaState = getGpaState();
  if (!gpaState.selectedSemesterId && gpaState.semesters[0]?.id) {
    gpaState.selectedSemesterId = gpaState.semesters[0].id;
  }
  const analysis = computeGpaAnalytics();
  const activeSemesterId = gpaState.selectedSemesterId || gpaState.semesters[0]?.id || null;
  const activeSemester = gpaState.semesters.find((semester) => semester.id === activeSemesterId) || null;
  if (els.gpaScaleSelect) els.gpaScaleSelect.value = gpaState.scaleId || "ug";
  if (els.gpaTarget) els.gpaTarget.value = String(gpaState.target ?? (analysis.scale.outputMode === "mark" ? 70 : 3.5));
  if (els.gpaCurrent) els.gpaCurrent.value = String(gpaState.baselineValue || 0);
  if (els.gpaCurrentCredits) els.gpaCurrentCredits.value = String(gpaState.baselineCredits || 0);
  if (els.gpaCustomScale) els.gpaCustomScale.value = (gpaState.customScale || []).map((entry) => `${entry.grade}:${entry.min}-${entry.max}:${entry.points}`).join(", ");
  if (els.gpaSetup) els.gpaSetup.classList.toggle("hidden", !!gpaState.setupCompleted);
  if (els.gpaScoreChip) {
    els.gpaScoreChip.textContent = analysis.scale.outputMode === "mark"
      ? `Avg ${analysis.cumulativeValue.toFixed(2)}%`
      : `GPA ${analysis.cumulativeValue.toFixed(2)}`;
  }
  if (els.gpaSummary) {
    const neededLabel = analysis.scale.outputMode === "mark"
      ? `${analysis.requiredAverage.toFixed(2)}% avg needed across ${analysis.remainingCredits} credits`
      : `${analysis.requiredAverage.toFixed(2)} GPA avg needed across ${analysis.remainingCredits} credits`;
    els.gpaSummary.textContent = `${analysis.scale.label} | Target ${analysis.target.toFixed(2)} | ${neededLabel}`;
  }
  if (els.gpaSemesterSelect) {
    els.gpaSemesterSelect.innerHTML = (gpaState.semesters || []).length
      ? gpaState.semesters.map((semester) => `<option value="${semester.id}" ${semester.id === activeSemesterId ? "selected" : ""}>${semester.name}</option>`).join("")
      : `<option value="">No semester yet</option>`;
  }
  if (els.gpaSemesterGpa) {
    if (!activeSemester) {
      els.gpaSemesterGpa.textContent = "Semester --";
    } else {
      const semStats = analysis.semesterRows.find((row) => row.id === activeSemester.id);
      els.gpaSemesterGpa.textContent = analysis.scale.outputMode === "mark"
        ? `Semester ${Number(semStats?.semesterMark || 0).toFixed(2)}%`
        : `Semester ${Number(semStats?.semesterGpa || 0).toFixed(2)}`;
    }
  }
  if (els.gpaCourseLink) {
    els.gpaCourseLink.innerHTML = [`<option value="">None</option>`]
      .concat(app.state.courses.map((course) => `<option value="${course.id}">${course.name}</option>`))
      .join("");
  }
  if (els.gpaGradeLetter) {
    els.gpaGradeLetter.innerHTML = [`<option value="">Select</option>`]
      .concat(analysis.scale.rows.map((row) => `<option value="${row.grade}">${row.grade}</option>`))
      .join("");
  }
  if (els.gpaWhatifCourse) {
    const rows = activeSemester?.courses || [];
    els.gpaWhatifCourse.innerHTML = [`<option value="">Select course</option>`]
      .concat(rows.map((course) => `<option value="${course.id}" ${app.gpaWhatIf.courseId === course.id ? "selected" : ""}>${course.name}</option>`))
      .join("");
  }
  if (els.gpaWhatifGrade) {
    els.gpaWhatifGrade.innerHTML = [`<option value="">Select grade</option>`]
      .concat(analysis.scale.rows.map((row) => `<option value="${row.grade}" ${app.gpaWhatIf.grade === row.grade ? "selected" : ""}>${row.grade}</option>`))
      .join("");
  }
  if (els.smartGpaList) {
    const courses = activeSemester?.courses || [];
    if (!courses.length) {
      els.smartGpaList.innerHTML = `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="book-open-check"></span><strong>No semester courses yet</strong><small class="muted">Create a semester, then link courses so the GPA engine can forecast targets and flag high-impact subjects.</small><button class="ghost-btn empty-action" data-empty-action="go-smart-gpa" type="button">Open GPA Setup</button></li>`;
    } else {
      els.smartGpaList.innerHTML = courses.map((course) => {
        const credits = Number(course.creditHours) || 0;
        const metrics = computeCourseMetrics(course, analysis.scale.rows);
        const focusMins = course.courseId ? (analysis.focusByCourseId[course.courseId] || 0) : 0;
        const focusHours = (focusMins / 60).toFixed(1);
        const impact = credits >= 4 ? "High Impact" : credits >= 3 ? "Medium Impact" : "Low Impact";
        return `<li class="item-row"><div class="item-head"><strong>${course.name}</strong><span>${credits}cr | ${impact}</span></div><small class="muted">Grade ${metrics.letter || (metrics.score != null ? `${metrics.score.toFixed(1)}%` : "Not graded")} | Focus ${focusHours}h</small><div class="item-actions"><button data-action="gpa-delete-course" data-id="${course.id}" type="button">Delete</button></div></li>`;
      }).join("");
    }
  }
  if (els.gpaWhatifResult) {
    const simulatedCourse = activeSemester?.courses?.find((course) => course.id === app.gpaWhatIf.courseId);
    const selectedRow = findScaleRowByGrade(app.gpaWhatIf.grade, analysis.scale.rows);
    if (simulatedCourse && selectedRow && activeSemester) {
      const tempSemesters = gpaState.semesters.map((semester) => (
        semester.id === activeSemester.id
          ? { ...semester, courses: semester.courses.map((course) => course.id === simulatedCourse.id ? { ...course, gradeMode: "letter", letterGrade: selectedRow.grade, score: null } : course) }
          : semester
      ));
      const snapshot = gpaState.semesters;
      gpaState.semesters = tempSemesters;
      const simulatedAnalysis = computeGpaAnalytics();
      gpaState.semesters = snapshot;
      els.gpaWhatifResult.textContent = simulatedAnalysis.scale.outputMode === "mark"
        ? `What-if: cumulative becomes ${simulatedAnalysis.cumulativeValue.toFixed(2)}%`
        : `What-if: cumulative becomes ${simulatedAnalysis.cumulativeValue.toFixed(2)} GPA`;
    } else {
      els.gpaWhatifResult.textContent = "Pick a course and a hypothetical grade to preview impact.";
    }
  }
  if (els.gpaTrendChart) {
    ensureCharts();
    if (app.charts.gpaTrend) {
      app.charts.gpaTrend.data.labels = analysis.trendPoints.map((p) => p.label);
      app.charts.gpaTrend.data.datasets[0].data = analysis.trendPoints.map((p) => p.value);
      app.charts.gpaTrend.update();
    }
  }

  if (els.wellnessLastMood) {
    const lastMood = [...app.state.moodLogs].sort((a, b) => new Date(b.at) - new Date(a.at))[0];
    els.wellnessLastMood.textContent = lastMood
      ? `Last mood: ${lastMood.mood} (${new Date(lastMood.at).toLocaleDateString()})`
      : "No mood check-in yet.";
  }

  els.smartTabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.smartTab === app.smartTab));
  els.smartPanels.forEach((panel) => panel.classList.toggle("is-active", panel.dataset.smartPanel === app.smartTab));
  const smartTabsContainer = els.smartTabs[0]?.closest(".smart-tabs");
  setTabRailState(smartTabsContainer, els.smartTabs, app.smartTab);
}

function renderContextRail() {
  const d = getDerived(app.state);
  const signals = collectSignalItems(app.state);
  const nextEvent = [...app.state.events]
    .filter((e) => new Date(e.date) >= new Date())
    .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
  els.railSummary.textContent = `Today ${d.focusTodayMin}m focus, ${d.pendingTasks} pending, streak ${d.streak}d, ${signals.length} live signals.`;
  const items = [
    `XP: ${d.xp}`,
    `Overdue: ${d.overdue}`,
    signals[0] ? `Now: ${signals[0].title}` : "Signals calm",
    nextEvent ? `Next event: ${nextEvent.title}` : 'No upcoming events',
  ];
  els.railItems.innerHTML = items.map((item) => `<li class="item-row"><small>${item}</small></li>`).join('');
}

function renderProfile() {
  els.profileName.value = app.state.profile.name || "";
  els.profileWeeklyTarget.value = app.state.profile.weeklyTargetMin || 300;
  if (els.profileAuthIdentity) {
    const authView = getVisibleAuthState();
    const hasAuthIdentity = Boolean(authView.hasAccount);
    els.profileAuthIdentity.classList.toggle("hidden", !hasAuthIdentity);
    if (hasAuthIdentity) {
      const providerLabel = authView.isRestoring
        ? "Restoring Session"
        : authView.isAnonymous
          ? "Guest Cloud"
          : "Google Account";
      const emailOrUid = authView.email || `UID ${String(authView.uid || "").slice(0, 8)}`;
      const syncLabel = app.cloudSyncBusy
        ? "Syncing now"
        : app.state.meta?.cloudLastSyncedAt
          ? `Synced ${new Date(app.state.meta.cloudLastSyncedAt).toLocaleString()}`
          : "Ready to sync";
      const avatarText = (authView.displayName || app.state.profile.name || "S")[0]?.toUpperCase() || "S";
      const avatarMarkup = authView.photoUrl
        ? `<img src="${authView.photoUrl}" alt="${authView.displayName || "Account"} avatar" class="profile-auth-avatar-image" />`
        : `<span class="profile-auth-avatar-fallback">${avatarText}</span>`;
      els.profileAuthIdentity.innerHTML = `
        <div class="profile-auth-row">
          <div class="profile-auth-avatar">${avatarMarkup}</div>
          <div class="profile-auth-copy">
            <div class="item-head">
              <strong>${authView.displayName || app.state.profile.name || "Signed In"}</strong>
              <span>${providerLabel}</span>
            </div>
            <small class="muted">${emailOrUid}</small>
          </div>
        </div>
        <div class="profile-auth-meta">
          <span class="profile-auth-pill">${authView.isAnonymous ? "Upgradeable" : "Cloud linked"}</span>
          <span class="profile-auth-pill">${syncLabel}</span>
        </div>
      `;
    } else {
      els.profileAuthIdentity.innerHTML = "";
    }
  }
  if (els.focusModeToggle) {
    const enabled = !!app.state.profile.focusMode;
    els.focusModeToggle.textContent = enabled ? "On" : "Off";
    els.focusModeToggle.classList.toggle("is-active", enabled);
    els.focusModeToggle.setAttribute("aria-pressed", enabled ? "true" : "false");
  }
  if (els.breakReminderMin) els.breakReminderMin.value = String(app.state.profile.breakReminderMin || 45);
  els.courseList.innerHTML = app.state.courses.length
    ? app.state.courses.map((c) => `
    <li class="item-row">
      <div class="item-head"><strong>${c.name}</strong><button data-action="delete-course" data-id="${c.id}" type="button">Delete</button></div>
      <small class="muted">${Number(c.creditHours) || 3} credit hours | ${Number(c.meetingsPerWeek) || 2} meetings/week</small>
    </li>`).join("")
    : `<li class="empty-state guided-empty-state"><span class="empty-icon" data-lucide="book-open-check"></span><strong>No courses yet</strong><small class="muted">Courses are the shared data spine for timetable sync, GPA tracking, and smarter study guidance across FocusOS.</small><button class="ghost-btn empty-action" data-empty-action="go-profile-courses" type="button">Add First Course</button></li>`;
  document.body.dataset.theme = app.state.profile.theme || "dark";
  renderAuthPanel();
}

function renderAll() {
  syncResponsiveLayoutMode();
  mountOverlayRoot();
  renderSelectOptions();
  renderTaskList();
  renderEvents();
  renderTimetable();
  renderSchedule();
  renderHomeAndAnalytics();
  renderSmartHubV2();
  renderProfile();
  renderAccountChrome();
  renderDesktopHomeDashboard();
  renderSignalCenter();
  renderContextRail();
  syncNotificationControls();
  buildCommandActions();
  enhanceSelectsV2();
  applyCardStagger();
  createIcons({
    icons: {
      Activity,
      Blocks,
      BookOpenCheck,
      CalendarCheck2,
      CalendarDays,
  CalendarPlus,
  CalendarHeart,
  ChartColumn,
      CheckCheck,
      Clock3,
      Database,
      Gauge,
      House,
      History,
      ListChecks,
      ListPlus,
      MoonStar,
      NotebookPen,
      PieChart,
      Quote,
      Search,
      SlidersHorizontal,
      Siren,
      Sparkles,
      SquareStack,
      SunDim,
      Target,
      TimerReset,
      CalendarX2,
      X,
      PanelLeftOpen,
      Radar,
      ChartNoAxesColumn,
      MapPin,
      UserRound,
      Zap,
    },
  });
  applyScreenMicroInteractions();
}

function updateTimerDisplay() {
  if (!app.activeFocus) return;
  const now = Date.now();
  const remainingMs = app.activeFocus.isPaused
    ? Number(app.activeFocus.pausedRemainingMs ?? (app.activeFocus.endsAt - app.activeFocus.pausedAt))
    : app.activeFocus.endsAt - now;
  if (remainingMs <= 0) {
    els.focusCountdown.textContent = "00:00";
    document.title = "00:00 • FocusOS";
    if (!app.activeFocus.autoCompleted) {
      app.activeFocus.autoCompleted = true;
      endFocus("done");
    }
    return;
  }
  const sec = Math.floor(remainingMs / 1000);
  const mm = String(Math.floor(sec / 60)).padStart(2, "0");
  const ss = String(sec % 60).padStart(2, "0");
  els.focusCountdown.textContent = `${mm}:${ss}`;
  document.title = `${mm}:${ss} • FocusOS`;
  if (app.activeFocus && els.focusRingProgress) {
    const totalMs = app.activeFocus.durationMin * 60000;
    const remaining = Math.max(0, remainingMs);
    const completedRatio = Math.max(0, Math.min(1, (totalMs - remaining) / totalMs));
    const circumference = 2 * Math.PI * 52;
    els.focusRingProgress.style.strokeDasharray = `${circumference}`;
    els.focusRingProgress.style.strokeDashoffset = `${circumference * (1 - completedRatio)}`;
    els.focusRingLabel.textContent = app.activeFocus.isPaused ? "Paused" : `${Math.round(completedRatio * 100)}%`;
  }
}

function startFocus(taskId, durationMin) {
  if (app.timer) clearInterval(app.timer);
  const task = app.state.tasks.find((t) => t.id === taskId);
  const startedAt = new Date();
  app.activeFocus = {
    taskId: taskId || null,
    startedAt: startedAt.toISOString(),
    durationMin: Number(durationMin),
    endsAt: startedAt.getTime() + Number(durationMin) * 60000,
    isPaused: false,
    pausedAt: null,
    pausedRemainingMs: null,
    totalPausedMs: 0,
    pauseCount: 0,
    autoCompleted: false,
  };
  els.focusActive.classList.remove("hidden");
  requestAnimationFrame(() => els.focusActive.classList.add("is-live"));
  document.body.dataset.focus = "on";
  els.focusActiveLabel.textContent = task ? `Working on: ${task.title}` : "General session";
  els.focusTogglePause.textContent = "Pause";
  els.focusTogglePause.setAttribute("aria-pressed", "false");
  els.focusQuality.value = "focused";
  els.focusReason.value = "";
  if (app.state.profile.focusMode) {
    document.body.classList.add("focus-lock");
  }
  if (els.focusRingLabel) els.focusRingLabel.textContent = "0%";
  persistActiveFocus();
  updateTimerDisplay();
  app.timer = setInterval(updateTimerDisplay, 1000);
}

function toggleFocusPause() {
  if (!app.activeFocus) return;
  if (!app.activeFocus.isPaused) {
    app.activeFocus.isPaused = true;
    app.activeFocus.pausedAt = Date.now();
    app.activeFocus.pausedRemainingMs = Math.max(0, app.activeFocus.endsAt - app.activeFocus.pausedAt);
    app.activeFocus.pauseCount += 1;
    if (els.focusStage) els.focusStage.classList.add("is-paused");
    els.focusTogglePause.textContent = "Resume";
    els.focusTogglePause.setAttribute("aria-pressed", "true");
    persistActiveFocus();
    updateTimerDisplay();
    showStatus("Session paused.", { tone: "info" });
    return;
  }
  const pausedDelta = app.activeFocus.pausedAt ? Date.now() - app.activeFocus.pausedAt : 0;
  app.activeFocus.totalPausedMs += Math.max(0, pausedDelta);
  const pausedRemainingMs = Number(app.activeFocus.pausedRemainingMs) || 0;
  app.activeFocus.endsAt = Date.now() + pausedRemainingMs;
  app.activeFocus.isPaused = false;
  app.activeFocus.pausedAt = null;
  app.activeFocus.pausedRemainingMs = null;
  if (els.focusStage) els.focusStage.classList.remove("is-paused");
  els.focusTogglePause.textContent = "Pause";
  els.focusTogglePause.setAttribute("aria-pressed", "false");
  persistActiveFocus();
  updateTimerDisplay();
  showStatus("Session resumed.", { tone: "success" });
}

function endFocus(result) {
  if (!app.activeFocus) return;
  const now = new Date();
  const nowMs = now.getTime();
  const currentPauseMs = app.activeFocus.isPaused && app.activeFocus.pausedAt
    ? nowMs - app.activeFocus.pausedAt
    : 0;
  const elapsedActiveMs = Math.max(
    60000,
    nowMs - new Date(app.activeFocus.startedAt).getTime() - app.activeFocus.totalPausedMs - currentPauseMs,
  );
  const actualDurationMin = Math.round(elapsedActiveMs / 60000);
  const reason = els.focusReason.value.trim();
  const interruptionReason = result === "done" ? null : (reason || "not_provided");
  app.state = applyFocusResult(app.state, app.activeFocus, result, now, {
    quality: els.focusQuality.value,
    interruptionReason,
    pauseCount: app.activeFocus.pauseCount,
    actualDurationMin,
  });

  app.activeFocus = null;
  clearInterval(app.timer);
  app.timer = null;
  persistActiveFocus();
  if (els.focusStage) els.focusStage.classList.remove("is-paused");
  els.focusActive.classList.remove("is-live");
  document.body.dataset.focus = "off";
  setTimeout(() => {
    if (!app.activeFocus) els.focusActive.classList.add("hidden");
  }, 180);
  document.body.classList.remove("focus-lock");
  els.focusTogglePause.setAttribute("aria-pressed", "false");
  if (els.focusRingLabel) els.focusRingLabel.textContent = "Ready";
  if (els.focusRingProgress) {
    const circumference = 2 * Math.PI * 52;
    els.focusRingProgress.style.strokeDasharray = `${circumference}`;
    els.focusRingProgress.style.strokeDashoffset = `${circumference}`;
  }
  document.title = "FocusOS | Student Operating System";
  saveAndRender();
  let status = `Session logged: ${result}.`;
  if (result === "done") {
    const breakMin = Number(app.state.profile.breakReminderMin) || 45;
    status = `Session logged: done. Great work. Take a ${Math.round(Math.max(5, breakMin / 3))}m break.`;
  }
  showStatus(status, { tone: result === "done" ? "success" : result === "partial" ? "warning" : "info", durationMs: result === "done" ? 4200 : 3200 });
}

function setActiveView(viewName) {
  if (viewName === app.activeView) return;
  const subtitles = {
    home: "Your focus cockpit for today.",
    plan: "Capture and prioritize your real work.",
    calendar: "Deadlines and events that matter.",
    schedule: "Turn intentions into time blocks.",
    analytics: "Progress view with calm performance signals.",
    smart: "Adaptive guidance for your next best move.",
    profile: "Identity, settings, and progress controls.",
  };
  const titles = {
    home: "Home",
    plan: "Plan",
    calendar: "Calendar",
    schedule: "Schedule",
    analytics: "Stats",
    smart: "Smart Hub",
    profile: "Profile",
  };
  const apply = () => {
    const fromView = app.activeView;
    const prevIdx = viewOrder.indexOf(app.activeView);
    const nextIdx = viewOrder.indexOf(viewName);
    const dir = nextIdx >= prevIdx ? "forward" : "backward";
    app.activeView = viewName;
    document.body.dataset.navdir = dir;
    document.body.dataset.fromView = fromView;
    document.body.dataset.toView = viewName;
    const navIndex = Math.max(0, viewOrder.indexOf(viewName));
    document.body.style.setProperty("--active-nav-index", String(navIndex));
    els.views.forEach((v) => {
      const active = v.id === `view-${viewName}`;
      v.classList.toggle("is-active", active);
      v.hidden = !active;
      v.setAttribute("aria-hidden", active ? "false" : "true");
    });
    els.navButtons.forEach((b) => b.classList.toggle("is-active", b.dataset.view === viewName));
    els.pageTitle.textContent = titles[viewName] || (viewName[0].toUpperCase() + viewName.slice(1));
    if (els.pageSubtitle) els.pageSubtitle.textContent = subtitles[viewName] || "";
    document.body.dataset.view = viewName;
    document.body.classList.remove("nav-morph-forward", "nav-morph-backward");
    document.body.classList.add(dir === "backward" ? "nav-morph-backward" : "nav-morph-forward");
    if (app.navMorphTimer) clearTimeout(app.navMorphTimer);
    app.navMorphTimer = setTimeout(() => {
      document.body.classList.remove("nav-morph-forward", "nav-morph-backward");
    }, 320);
    document.body.classList.add("screen-morphing");
    if (app.screenMorphTimer) clearTimeout(app.screenMorphTimer);
    app.screenMorphTimer = setTimeout(() => {
      document.body.classList.remove("screen-morphing");
    }, 520);
    if (viewName === "calendar" || viewName === "smart" || viewName === "plan") {
      syncCourseSelectors();
    }
    if (viewName !== "calendar") {
      closeClassDetail();
    }
    applyCardStagger();
  };
  if (document.startViewTransition) {
    assignComponentMorphNames(app.activeView, viewName);
    const transition = document.startViewTransition(apply);
    transition.finished.finally(() => {
      clearComponentMorphNames();
    });
    return;
  }
  clearComponentMorphNames();
  apply();
}

function syncResponsiveFoldCards() {
  if (!els.foldCards?.length) return;
  const shouldCollapse = window.matchMedia("(min-width: 1200px)").matches;
  els.foldCards.forEach((card) => {
    if (card.dataset.userToggled === "true") return;
    card.dataset.syncing = "true";
    card.open = !shouldCollapse;
    delete card.dataset.syncing;
  });
}

function wireEvents() {
  if (els.statusUndo) {
    els.statusUndo.addEventListener("click", () => {
      if (!app.undoAction) return;
      const action = app.undoAction;
      clearUndoAction();
      action();
    });
  }

  if (els.onboardingForm) {
    els.onboardingForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const submitBtn = getSubmitButton(els.onboardingForm);
      setButtonBusy(submitBtn, true, "Launching...", "Launch FocusOS");
      app.state.profile.name = els.onboardingName.value.trim() || "Guest";
      app.state.profile.weeklyTargetMin = clampNumber(els.onboardingTarget.value, 60, 2400, 300);
      app.state.profile.theme = els.onboardingTheme.value === "light" ? "light" : "dark";
      if (getNotificationPermissionState() === "granted") {
        app.state.profile.notificationsEnabled = true;
      }
      markOnboardingComplete();
      hideOnboarding();
      saveAndRender();
      if (app.state.courses.length <= 1) {
        setActiveView("profile");
        setTimeout(() => els.courseName?.focus(), 0);
        showStatus("FocusOS calibrated. Next move: add your first real course.", { tone: "success", durationMs: 3800 });
      } else {
        setActiveView("home");
        showStatus("FocusOS calibrated.", { tone: "success" });
      }
      setButtonBusy(submitBtn, false, "", "Launch FocusOS");
    });
  }
  [els.onboardingName, els.onboardingTarget, els.onboardingTheme].forEach((input) => {
    input?.addEventListener("input", () => syncNotificationControls());
    input?.addEventListener("change", () => syncNotificationControls());
  });
  if (els.onboardingNotifyBtn) {
    els.onboardingNotifyBtn.addEventListener("click", async () => {
      await requestNotificationPermission("onboarding");
    });
  }
  if (els.onboardingAuthGuestBtn) {
    els.onboardingAuthGuestBtn.addEventListener("click", async () => {
      setButtonBusy(els.onboardingAuthGuestBtn, true, "Creating...", "Guest Cloud");
      try {
        await signInGuestUser();
        setAuthModePreference("cloud");
        trackEvent("login", { method: "anonymous_onboarding" });
        showStatus("Guest cloud account created during setup.", { tone: "success" });
      } catch {
        showStatus("Guest sign-in failed. Check Firebase config.", { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.onboardingAuthGuestBtn, false, "", "Guest Cloud");
      }
    });
  }
  if (els.onboardingAuthGoogleBtn) {
    els.onboardingAuthGoogleBtn.addEventListener("click", async () => {
      setButtonBusy(els.onboardingAuthGoogleBtn, true, "Connecting...", app.authUser?.isAnonymous ? "Upgrade To Google" : "Google");
      try {
        app.authError = "";
        const result = await startGoogleAuthFlow();
        if (result.mode === "upgrade") {
          showStatus("Guest account upgraded to Google.", { tone: "success" });
        } else if (result.mode === "redirect") {
          showStatus("Redirecting to Google sign-in...", { tone: "info", durationMs: 3600 });
        } else {
          trackEvent("login", { method: "google_onboarding" });
          showStatus("Google sign-in complete.", { tone: "success" });
        }
      } catch (error) {
        app.authError = formatFirebaseError(error, "Google account connection failed");
        renderProfile();
        showStatus(formatFirebaseError(error, "Google account connection failed"), { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.onboardingAuthGoogleBtn, false, "", app.authUser?.isAnonymous ? "Upgrade To Google" : "Google");
      }
    });
  }

  els.navButtons.forEach((btn) => {
    if (!featureFlags[btn.dataset.view]) {
      btn.classList.add("hidden");
      return;
    }
    btn.addEventListener("click", () => {
      btn.classList.remove("tap-pop");
      void btn.offsetWidth;
      btn.classList.add("tap-pop");
      setTimeout(() => btn.classList.remove("tap-pop"), 260);
      setActiveView(btn.dataset.view);
    });
  });
  els.foldCards?.forEach((card) => {
    card.addEventListener("toggle", () => {
      if (card.dataset.syncing === "true") return;
      card.dataset.userToggled = "true";
    });
  });
  window.addEventListener("resize", syncResponsiveFoldCards);
  syncResponsiveFoldCards();
  els.quickTiles.forEach((tile) => {
    tile.addEventListener("click", () => {
      setActiveView(tile.dataset.viewJump);
    });
  });

  els.themeToggle.addEventListener("click", () => {
    app.state.profile.theme = app.state.profile.theme === "dark" ? "light" : "dark";
    saveAndRender();
  });
  if (els.commandShortcut) {
    els.commandShortcut.addEventListener("click", () => openCommandPalette());
  }

  els.spacesOpen.addEventListener("click", () => toggleSpacesDrawer(true));
  els.spacesClose.addEventListener("click", () => toggleSpacesDrawer(false));
  els.drawerBackdrop.addEventListener("click", () => toggleSpacesDrawer(false));
  els.spaceItems.forEach((item) => {
    item.addEventListener("click", () => {
      setActiveView(item.dataset.spaceView);
      toggleSpacesDrawer(false);
    });
  });

  els.taskFilters.forEach((f) => {
    f.addEventListener("click", () => {
      app.taskFilter = f.dataset.filter;
      els.taskFilters.forEach((x) => x.classList.toggle("is-active", x === f));
      renderTaskList();
    });
  });

  els.taskForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const submitBtn = getSubmitButton(els.taskForm);
    const title = els.taskTitle.value.trim();
    if (!title) {
      showStatus("Task title is required.", { tone: "warning" });
      els.taskTitle.focus();
      return;
    }
    setButtonBusy(submitBtn, true, "Adding...", "Add Task");
    const task = createTask({
      title,
      priority: els.taskPriority.value,
      estimateMin: clampNumber(els.taskEstimate.value, 10, 600, 45),
      dueDate: els.taskDue.value,
      courseId: els.taskCourse.value,
    });
    app.state.tasks.push(task);
    els.taskForm.reset();
    saveAndRender();
    setButtonBusy(submitBtn, false, "", "Add Task");
    showStatus("Task added to Plan.", { tone: "success" });
  });

  els.eventForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const submitBtn = getSubmitButton(els.eventForm);
    const title = els.eventTitle.value.trim();
    const date = els.eventDate.value;
    if (!title) {
      showStatus("Event title is required.", { tone: "warning" });
      els.eventTitle.focus();
      return;
    }
    if (!date) {
      showStatus("Event date is required.", { tone: "warning" });
      els.eventDate.focus();
      return;
    }
    setButtonBusy(submitBtn, true, "Saving...", "Save Event");
    app.state.events.push(createEvent({
      title,
      type: els.eventType.value,
      date,
    }));
    els.eventForm.reset();
    if (els.eventType) els.eventType.value = "exam";
    syncEventFormState();
    saveAndRender();
    setButtonBusy(submitBtn, false, "", "Save Event");
    showStatus("Event added to Calendar.", { tone: "success" });
  });

  [els.eventType, els.eventDate, els.eventTitle].forEach((field) => {
    field?.addEventListener("input", syncEventFormState);
    field?.addEventListener("change", syncEventFormState);
  });

  els.eventForm.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const chip = target.closest("[data-event-type]");
    if (!(chip instanceof HTMLElement) || !els.eventType) return;
    els.eventType.value = String(chip.dataset.eventType || "exam");
    syncEventFormState();
  });
  syncEventFormState();

  els.eventList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.action !== "event-to-task") return;
    const id = target.dataset.id;
    const event = app.state.events.find((x) => x.id === id);
    if (!event) return;
    const exists = app.state.tasks.some((t) => t.eventId === event.id);
    if (exists) {
      showStatus("Prep task already exists for this event.");
      return;
    }
    app.state.tasks.push(createTask({
      title: `Prep: ${event.title}`,
      priority: "high",
      estimateMin: 60,
      dueDate: event.date,
      courseId: "",
    }));
    app.state.tasks[app.state.tasks.length - 1].eventId = event.id;
    saveAndRender();
    setActiveView("plan");
    showStatus("Prep task created from event.");
  });

  els.scheduleForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const submitBtn = getSubmitButton(els.scheduleForm);
    if (!els.scheduleTask.value) {
      showStatus("Select a task before scheduling.", { tone: "warning" });
      return;
    }
    if (!els.scheduleStart.value) {
      showStatus("Pick a start time.", { tone: "warning" });
      els.scheduleStart.focus();
      return;
    }
    const durationMin = clampNumber(els.scheduleDuration.value, 10, 300, 45);
    if (hasScheduleConflict(app.state.scheduleBlocks, els.scheduleStart.value, durationMin)) {
      showStatus("Schedule conflict detected. Pick a different time.", { tone: "warning", durationMs: 3600 });
      return;
    }
    setButtonBusy(submitBtn, true, "Adding...", "Add Block");
    app.state.scheduleBlocks.push(createBlock({
      taskId: els.scheduleTask.value,
      start: els.scheduleStart.value,
      durationMin,
    }));
    els.scheduleForm.reset();
    saveAndRender();
    setButtonBusy(submitBtn, false, "", "Add Block");
    showStatus("Time block added to Schedule.", { tone: "success" });
  });

  els.focusStartForm.addEventListener("submit", (e) => {
    e.preventDefault();
    startFocus(els.focusTask.value, els.focusDuration.value);
    showStatus("Focus session started.", { tone: "success" });
  });

  els.focusTogglePause.addEventListener("click", () => {
    toggleFocusPause();
  });

  els.focusComplete.addEventListener("click", () => endFocus("done"));
  els.focusPartial.addEventListener("click", () => endFocus("partial"));
  els.focusReschedule.addEventListener("click", () => endFocus("reschedule"));

  els.taskList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const id = target.dataset.id;
    const action = target.dataset.action;
    if (!id || !action) return;
    if (action === "delete-task") {
      const deletedTask = app.state.tasks.find((t) => t.id === id);
      if (!deletedTask) return;
      const relatedBlocks = app.state.scheduleBlocks.filter((b) => b.taskId === id);
      app.state.tasks = app.state.tasks.filter((t) => t.id !== id);
      app.state.scheduleBlocks = app.state.scheduleBlocks.filter((b) => b.taskId !== id);
      setUndoAction(() => {
        app.state.tasks.push(deletedTask);
        if (relatedBlocks.length) {
          app.state.scheduleBlocks.push(...relatedBlocks);
        }
        saveAndRender();
        showStatus("Task restored.", { tone: "success" });
      });
      showStatus("Task deleted. Undo is available for a few seconds.", { tone: "warning", durationMs: 4200 });
    }
    if (action === "done-task") {
      const task = app.state.tasks.find((t) => t.id === id);
      if (task) {
        task.status = "done";
        task.completedAt = new Date().toISOString();
        showStatus("Task marked done.", { tone: "success" });
      }
    }
    if (action === "start") {
      setActiveView("home");
      startFocus(id, 25);
      return;
    }
    if (action === "schedule") {
      setActiveView("schedule");
      els.scheduleTask.value = id;
      showStatus("Task pre-selected in Schedule.", { tone: "info" });
      return;
    }
    saveAndRender();
  });

  els.scheduleList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const id = target.dataset.id;
    const action = target.dataset.action;
    if (!id || !action) return;
    if (action === "delete-block") {
      const deletedBlock = app.state.scheduleBlocks.find((b) => b.id === id);
      if (!deletedBlock) return;
      app.state.scheduleBlocks = app.state.scheduleBlocks.filter((b) => b.id !== id);
      setUndoAction(() => {
        app.state.scheduleBlocks.push(deletedBlock);
        saveAndRender();
        showStatus("Block restored.", { tone: "success" });
      });
      saveAndRender();
      showStatus("Schedule block deleted. Undo is available for a few seconds.", { tone: "warning", durationMs: 4200 });
      return;
    }
    if (action === "start-block") {
      const block = app.state.scheduleBlocks.find((b) => b.id === id);
      if (block) {
        setActiveView("home");
        startFocus(block.taskId, block.durationMin);
        showStatus("Block started in Focus.", { tone: "success" });
      }
    }
  });

  els.profileForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const submitBtn = getSubmitButton(els.profileForm);
    setButtonBusy(submitBtn, true, "Saving...", "Save Profile");
    app.state.profile.name = els.profileName.value.trim() || "Guest";
    app.state.profile.weeklyTargetMin = clampNumber(els.profileWeeklyTarget.value, 60, 2400, 300);
    saveAndRender();
    setButtonBusy(submitBtn, false, "", "Save Profile");
    showStatus("Profile saved.", { tone: "success" });
  });

  if (els.focusModeToggle) {
    els.focusModeToggle.addEventListener("click", () => {
      app.state.profile.focusMode = !app.state.profile.focusMode;
      renderProfile();
    });
  }
  if (els.notificationPermissionBtn) {
    els.notificationPermissionBtn.addEventListener("click", async () => {
      await requestNotificationPermission("settings");
    });
  }
  if (els.authGoogleBtn) {
    els.authGoogleBtn.addEventListener("click", async () => {
      console.log("[AUTH] Profile Google button clicked");
      setButtonBusy(els.authGoogleBtn, true, "Connecting...", "Continue With Google");
      try {
        app.authError = "";
        const result = await startGoogleAuthFlow();
        console.log("[AUTH] Auth flow result:", result);
        if (result.mode === "upgrade") {
          showStatus("Guest account upgraded to Google.", { tone: "success" });
        } else if (result.mode === "redirect") {
          showStatus("Redirecting to Google sign-in...", { tone: "info", durationMs: 3600 });
        } else {
          showStatus("Google sign-in complete.", { tone: "success" });
        }
      } catch (error) {
        console.error("[AUTH] Google auth error:", error);
        app.authError = formatFirebaseError(error, "Google sign-in failed");
        renderProfile();
        showStatus(formatFirebaseError(error, "Google sign-in failed"), { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.authGoogleBtn, false, "", getVisibleAuthState().isAnonymous ? "Upgrade To Google" : "Continue With Google");
      }
    });
  }
  if (els.authGuestBtn) {
    els.authGuestBtn.addEventListener("click", async () => {
      setButtonBusy(els.authGuestBtn, true, "Creating...", "Continue As Guest");
      try {
        await signInGuestUser();
        setAuthModePreference("cloud");
        trackEvent("login", { method: "anonymous" });
        showStatus("Guest cloud account created.", { tone: "success" });
      } catch {
        showStatus("Guest sign-in failed. Check Firebase config.", { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.authGuestBtn, false, "", "Continue As Guest");
      }
    });
  }
  if (els.authSyncBtn) {
    els.authSyncBtn.addEventListener("click", async () => {
      setButtonBusy(els.authSyncBtn, true, "Syncing...", "Sync Now");
      await syncCloudState(true);
      setButtonBusy(els.authSyncBtn, false, "", "Sync Now");
    });
  }
  if (els.authSignoutBtn) {
    els.authSignoutBtn.addEventListener("click", async () => {
      setButtonBusy(els.authSignoutBtn, true, "Signing out...", "Sign Out");
      try {
        await signOutUser();
        setAuthModePreference("");
        trackEvent("sign_out", {});
        syncAuthGate();
        showStatus("Signed out. Local data remains on this device.", { tone: "warning", durationMs: 3600 });
      } catch {
        showStatus("Sign-out failed.", { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.authSignoutBtn, false, "", "Sign Out");
      }
    });
  }
  if (els.authGateGoogleBtn) {
    els.authGateGoogleBtn.addEventListener("click", async () => {
      setButtonBusy(els.authGateGoogleBtn, true, "Connecting...", "Continue with Google");
      try {
        app.authError = "";
        const result = await startGoogleAuthFlow();
        if (result.mode === "redirect") {
          showStatus("Redirecting to Google sign-in...", { tone: "info", durationMs: 3600 });
        } else {
          showStatus("Google sign-in complete.", { tone: "success" });
        }
      } catch (error) {
        app.authError = formatFirebaseError(error, "Google sign-in failed");
        syncAuthGate();
        renderProfile();
        showStatus(app.authError, { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.authGateGoogleBtn, false, "", "Continue with Google");
      }
    });
  }
  if (els.authGateGuestBtn) {
    els.authGateGuestBtn.addEventListener("click", async () => {
      setButtonBusy(els.authGateGuestBtn, true, "Creating...", "Continue as Guest Cloud");
      try {
        app.authError = "";
        await signInGuestUser();
        setAuthModePreference("cloud");
        trackEvent("login", { method: "anonymous_gate" });
        hideAuthGate();
        initializeOnboarding();
        showStatus("Guest cloud account created.", { tone: "success" });
      } catch (error) {
        app.authError = formatFirebaseError(error, "Guest sign-in failed");
        syncAuthGate();
        showStatus(app.authError, { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.authGateGuestBtn, false, "", "Continue as Guest Cloud");
      }
    });
  }
  if (els.authGateLocalBtn) {
    els.authGateLocalBtn.addEventListener("click", () => {
      setAuthModePreference("local");
      hideAuthGate();
      initializeOnboarding();
      showStatus("Continuing in local mode.", { tone: "info" });
    });
  }
  if (els.topAccountChip) {
    els.topAccountChip.addEventListener("click", () => {
      setActiveView("profile");
      showStatus("Account details opened.");
    });
  }
  if (els.desktopProfileLink) {
    els.desktopProfileLink.addEventListener("click", () => {
      setActiveView("profile");
    });
  }
  if (els.desktopSettingsLink) {
    els.desktopSettingsLink.addEventListener("click", () => {
      setActiveView("profile");
      const settingsFold = document.querySelector(".profile-settings-card .fold-card");
      if (settingsFold instanceof HTMLDetailsElement) settingsFold.open = true;
      setTimeout(() => settingsFold?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
    });
  }
  if (els.desktopAddCourse) {
    els.desktopAddCourse.addEventListener("click", () => {
      setActiveView("profile");
      const courseFold = document.querySelector(".profile-course-card .fold-card");
      if (courseFold instanceof HTMLDetailsElement) courseFold.open = true;
      setTimeout(() => els.courseName?.focus(), 50);
    });
  }
  if (els.desktopExportJson) {
    els.desktopExportJson.addEventListener("click", () => {
      els.exportData?.click();
    });
  }
  if (els.saveSettings) {
    els.saveSettings.addEventListener("click", () => {
      setButtonBusy(els.saveSettings, true, "Saving...", "Save Settings");
      app.state.profile.breakReminderMin = clampNumber(els.breakReminderMin.value, 10, 180, 45);
      if (getNotificationPermissionState() === "granted" && app.state.profile.notificationsEnabled == null) {
        app.state.profile.notificationsEnabled = true;
      }
      saveAndRender();
      setButtonBusy(els.saveSettings, false, "", "Save Settings");
      showStatus("Settings saved.", { tone: "success" });
    });
  }
  if (els.exportData) {
    els.exportData.addEventListener("click", () => {
      setButtonBusy(els.exportData, true, "Preparing...", "Export JSON");
      const payload = JSON.stringify(app.state, null, 2);
      const blob = new Blob([payload], { type: "application/json" });
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `focus-os-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
      setButtonBusy(els.exportData, false, "", "Export JSON");
      showStatus("Backup exported. Your current FocusOS state is saved as a JSON file.", { tone: "success", durationMs: 3800 });
    });
  }
  if (els.importDataTrigger && els.importDataFile) {
    els.importDataTrigger.addEventListener("click", () => els.importDataFile.click());
    els.importDataFile.addEventListener("change", async () => {
      const file = els.importDataFile.files?.[0];
      if (!file) return;
      setButtonBusy(els.importDataTrigger, true, "Importing...", "Import JSON");
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const normalized = normalizeImportedState(parsed);
        if (!normalized) {
          showStatus("Import failed: invalid backup format.", { tone: "error", durationMs: 4200 });
          return;
        }
        app.state = normalized;
        clearUndoAction();
        saveAndRender();
        showStatus("Backup imported. FocusOS has been restored from your file.", { tone: "success", durationMs: 3800 });
      } catch {
        showStatus("Import failed: could not parse JSON.", { tone: "error", durationMs: 4200 });
      } finally {
        setButtonBusy(els.importDataTrigger, false, "", "Import JSON");
        els.importDataFile.value = "";
      }
    });
  }
  if (els.resetData) {
    els.resetData.addEventListener("click", () => {
      const ok = window.confirm("This will erase all FocusOS data stored on this browser, including tasks, courses, timetable, GPA records, and sessions. Continue only if you already exported a backup.");
      if (!ok) return;
      localStorage.removeItem(STORAGE_KEY);
      app.state = loadState();
      clearUndoAction();
      saveAndRender();
      showStatus("App data reset. This browser is back to a fresh FocusOS state.", { tone: "warning", durationMs: 4200 });
    });
  }
  els.wellnessMoodButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const mood = btn.dataset.mood;
      if (!mood) return;
      app.state.moodLogs.push({ mood, at: new Date().toISOString() });
      saveAndRender();
      showStatus(`Mood saved: ${mood}.`);
    });
  });

  els.courseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const submitBtn = getSubmitButton(els.courseForm);
    const name = els.courseName.value.trim();
    if (!name) {
      showStatus("Course name is required.", { tone: "warning" });
      return;
    }
    const exists = app.state.courses.some((course) => course.name.trim().toLowerCase() === name.toLowerCase());
    if (exists) {
      showStatus("That course already exists.", { tone: "warning" });
      return;
    }
    setButtonBusy(submitBtn, true, "Adding...", "Add Course");
    app.state.courses.push({
      id: crypto.randomUUID(),
      name,
      creditHours: clampNumber(els.courseCreditHours?.value, 1, 8, 3),
      meetingsPerWeek: clampNumber(els.courseMeetings?.value, 1, 7, 2),
    });
    els.courseForm.reset();
    if (els.courseCreditHours) els.courseCreditHours.value = "3";
    if (els.courseMeetings) els.courseMeetings.value = "2";
    syncCourseSelectors();
    saveAndRender();
    setButtonBusy(submitBtn, false, "", "Add Course");
    showStatus("Course added and synced across FocusOS.", { tone: "success", durationMs: 3600 });
  });

  els.courseList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.action !== "delete-course") return;
    const id = target.dataset.id;
    if (app.state.courses.length <= 1) {
      showStatus("At least one course is required.", { tone: "warning" });
      return;
    }
    const deletedCourse = app.state.courses.find((c) => c.id === id);
    if (!deletedCourse) return;
    const taskCourseSnapshot = app.state.tasks
      .filter((t) => t.courseId === id)
      .map((t) => ({ id: t.id, courseId: t.courseId }));
    const classSnapshot = (app.state.classSessions || []).filter((session) => session.courseId === id);
    const gpaGradeSnapshot = app.state.gpa?.courseGrades?.[id];
    const gpaSemesterSnapshot = (app.state.gpa?.semesters || []).map((semester) => ({
      id: semester.id,
      courses: semester.courses
        .filter((course) => course.courseId === id)
        .map((course) => ({ ...course })),
    }));
    app.state.courses = app.state.courses.filter((c) => c.id !== id);
    app.state.tasks = app.state.tasks.map((t) => t.courseId === id ? { ...t, courseId: null } : t);
    app.state.classSessions = (app.state.classSessions || []).filter((session) => session.courseId !== id);
    if (app.state.gpa?.semesters) {
      app.state.gpa.semesters = app.state.gpa.semesters.map((semester) => ({
        ...semester,
        courses: semester.courses.map((course) => (
          course.courseId === id ? { ...course, courseId: null } : course
        )),
      }));
    }
    if (app.state.gpa?.courseGrades) {
      delete app.state.gpa.courseGrades[id];
    }
    setUndoAction(() => {
      app.state.courses.push(deletedCourse);
      const restoreMap = new Map(taskCourseSnapshot.map((x) => [x.id, x.courseId]));
      app.state.tasks = app.state.tasks.map((t) => (
        restoreMap.has(t.id) ? { ...t, courseId: restoreMap.get(t.id) } : t
      ));
      app.state.classSessions = [...(app.state.classSessions || []), ...classSnapshot];
      if (app.state.gpa?.semesters) {
        app.state.gpa.semesters = app.state.gpa.semesters.map((semester) => {
          const restoreEntry = gpaSemesterSnapshot.find((entry) => entry.id === semester.id);
          if (!restoreEntry || !restoreEntry.courses.length) return semester;
          const merged = [...semester.courses];
          restoreEntry.courses.forEach((course) => {
            const idx = merged.findIndex((existing) => existing.id === course.id);
            if (idx >= 0) merged[idx] = course;
          });
          return { ...semester, courses: merged };
        });
      }
      if (typeof gpaGradeSnapshot === "string" && app.state.gpa?.courseGrades) {
        app.state.gpa.courseGrades[id] = gpaGradeSnapshot;
      }
      saveAndRender();
      showStatus("Course restored.", { tone: "success" });
    });
    saveAndRender();
    syncCourseSelectors();
    showStatus("Course removed. Undo is available for a few seconds.", { tone: "warning", durationMs: 4200 });
  });

  if (els.classForm) {
    if (els.classSubmitTop) {
      els.classSubmitTop.addEventListener("click", () => {
        openTimetableComposer();
        showStatus("Add a class to your timetable.");
      });
    }
    if (els.classSubmitQuick) {
      els.classSubmitQuick.addEventListener("click", () => {
        openTimetableComposer();
        showStatus("Add a class session.");
      });
    }
    if (els.classCourse && els.classCreditHours) {
      els.classCourse.addEventListener("change", () => {
        syncClassFormState();
      });
    }
    if (els.classStartTime && els.classEndTime) {
      els.classStartTime.addEventListener("change", () => {
        const startTime = els.classStartTime?.value || "";
        if (!startTime) return;
        const [hours, minutes] = startTime.split(":").map((part) => Number(part) || 0);
        const suggestedEndTotal = Math.min((hours * 60 + minutes) + 90, 23 * 60 + 59);
        const suggestedHour = String(Math.floor(suggestedEndTotal / 60)).padStart(2, "0");
        const suggestedMinute = String(suggestedEndTotal % 60).padStart(2, "0");
        const suggestedEnd = `${suggestedHour}:${suggestedMinute}`;
        if (!els.classEndTime.value || els.classEndTime.value <= startTime) {
          els.classEndTime.value = suggestedEnd;
        }
        syncClassFormState();
      });
    }
    [
      els.classDay,
      els.classVenue,
      els.classLecturer,
      els.classStartTime,
      els.classEndTime,
      els.classReminder,
      els.classRepeatMode,
      els.classOneoffDate,
      els.classColor,
      els.className,
    ].forEach((field) => {
      field?.addEventListener("input", syncClassFormState);
      field?.addEventListener("change", syncClassFormState);
    });
    if (els.classReset) {
      els.classReset.addEventListener("click", () => {
        resetClassFormDefaults();
        showStatus("Class composer reset.");
      });
    }
    els.classForm.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const dayChip = target.closest("[data-class-day]");
      if (dayChip instanceof HTMLElement && els.classDay) {
        els.classDay.value = String(dayChip.dataset.classDay || "1");
        syncClassFormState();
        return;
      }
      const repeatChip = target.closest("[data-class-repeat]");
      if (repeatChip instanceof HTMLElement && els.classRepeatMode) {
        els.classRepeatMode.value = String(repeatChip.dataset.classRepeat || "weekly");
        syncClassFormState();
        return;
      }
      const reminderChip = target.closest("[data-class-reminder]");
      if (reminderChip instanceof HTMLElement && els.classReminder) {
        els.classReminder.value = String(reminderChip.dataset.classReminder || "30");
        syncClassFormState();
        return;
      }
      const colorChip = target.closest("[data-class-color]");
      if (colorChip instanceof HTMLElement && els.classColor) {
        els.classColor.value = String(colorChip.dataset.classColor || "#57a3ff");
        syncClassFormState();
      }
    });
    els.classForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const submitBtn = getSubmitButton(els.classForm) || els.classSave;
      const courseId = els.classCourse?.value || "";
      if (!courseId) {
        showStatus("Select a course first. Go to Profile to add courses if none exist.", { tone: "warning", durationMs: 3600 });
        els.classCourse?.focus();
        return;
      }
      const startTime = els.classStartTime?.value || "";
      const endTime = els.classEndTime?.value || "";
      if (!startTime || !endTime) {
        showStatus("Set both start AND end times for the class.", { tone: "warning" });
        if (!startTime) els.classStartTime?.focus();
        else els.classEndTime?.focus();
        return;
      }
      if (endTime <= startTime) {
        showStatus(`End time (${endTime}) must be AFTER start time (${startTime}). Set a valid class duration.`, { tone: "warning", durationMs: 3800 });
        els.classEndTime?.focus();
        return;
      }
      const repeatMode = els.classRepeatMode?.value || "weekly";
      const oneoffDate = els.classOneoffDate?.value || null;
      if (repeatMode === "oneoff" && !oneoffDate) {
        showStatus("Pick the exact date for a one-off class session.", { tone: "warning" });
        els.classOneoffDate?.focus();
        return;
      }
      const course = app.state.courses.find((c) => c.id === courseId);
      const dayValue = Number(els.classDay?.value ?? 1);
      const duplicateExists = (app.state.classSessions || []).some((session) => (
        session.courseId === courseId
        && Number(session.day) === dayValue
        && String(session.startTime || "") === startTime
        && String(session.endTime || "") === endTime
        && String(session.repeatMode || "weekly") === repeatMode
        && String(session.oneoffDate || "") === String(oneoffDate || "")
      ));
      if (duplicateExists) {
        showStatus("That class slot already exists in your timetable.", { tone: "warning", durationMs: 3600 });
        return;
      }
      setButtonBusy(submitBtn, true, "Saving...", "Save Class Session");
      const newSession = {
        id: crypto.randomUUID(),
        courseId,
        className: els.className?.value?.trim() || course?.name || "Class",
        creditHours: clampNumber(els.classCreditHours?.value, 1, 8, Number(course?.creditHours) || 3),
        day: dayValue,
        startTime,
        endTime,
        color: els.classColor?.value || "#57a3ff",
        venue: els.classVenue?.value?.trim() || "",
        lecturer: els.classLecturer?.value?.trim() || "",
        reminderMin: clampNumber(els.classReminder?.value, 5, 120, 30),
        repeatMode,
        oneoffDate,
        attendanceLogs: [],
      };

      app.state.classSessions = app.state.classSessions || [];
      app.state.classSessions.push(newSession);

      resetClassFormDefaults();
      if (els.classFormPanel instanceof HTMLElement && els.classFormPanel.tagName === "DETAILS") {
        els.classFormPanel.open = false;
      }
      saveAndRender();
      setButtonBusy(submitBtn, false, "", "Save Class Session");
      showStatus("Class session added to timetable.", { tone: "success" });
      
      // Scroll to timetable after render
      setTimeout(() => {
        if (els.timetableGrid) {
          els.timetableGrid.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
    });
    syncClassFormState();
  }

  if (els.classList) {
    els.classList.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const action = target.dataset.action;
      const id = target.dataset.id;
      if (!action || !id) return;
      const session = (app.state.classSessions || []).find((item) => item.id === id);
      if (!session) return;
      if (action === "delete-class") {
        const deleted = session;
        app.state.classSessions = app.state.classSessions.filter((item) => item.id !== id);
        setUndoAction(() => {
          app.state.classSessions.push(deleted);
          saveAndRender();
          showStatus("Class session restored.", { tone: "success" });
        });
        saveAndRender();
        showStatus("Class session removed. Undo is available for a few seconds.", { tone: "warning", durationMs: 4200 });
        return;
      }
      if (action === "class-attended" || action === "class-missed") {
        session.attendanceLogs = session.attendanceLogs || [];
        session.attendanceLogs.push({
          at: new Date().toISOString(),
          status: action === "class-attended" ? "attended" : "missed",
        });
        if (action === "class-missed") {
          app.state.tasks.push(createTask({
            title: `Recovery: ${session.className || "Class"}`,
            priority: "high",
            estimateMin: 45,
            dueDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
            courseId: session.courseId || "",
          }));
        }
        saveAndRender();
        showStatus(action === "class-attended" ? "Attendance marked: attended." : "Marked missed. Recovery task created.", { tone: action === "class-attended" ? "success" : "warning", durationMs: 3800 });
        return;
      }
      if (action === "class-recover") {
        app.state.tasks.push(createTask({
          title: `Recover: ${session.className || "Class"}`,
          priority: "high",
          estimateMin: 60,
          dueDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
          courseId: session.courseId || "",
        }));
        saveAndRender();
        setActiveView("plan");
        showStatus("Recovery task added to Plan.", { tone: "success" });
        return;
      }
      if (action === "class-start-study") {
        const linkedTask = app.state.tasks.find((task) => task.courseId === session.courseId && task.status !== "done");
        setActiveView("home");
        startFocus(linkedTask?.id || "", 45);
        showStatus("Course-linked focus session started.", { tone: "success" });
      }
    });
  }

  if (els.timetableGrid) {
    els.timetableGrid.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      const classTarget = target.closest("[data-class-id]");
      if (classTarget instanceof HTMLElement && classTarget.dataset.classId) {
        openClassDetail(classTarget.dataset.classId);
        return;
      }
      const button = target.closest("[data-tt-day]");
      if (!(button instanceof HTMLElement)) return;
      app.timetableSelectedDay = Number(button.dataset.ttDay);
      renderTimetable();
    });
  }

  if (els.classDetailBackdrop) {
    els.classDetailBackdrop.addEventListener("click", () => closeClassDetail());
  }

  if (els.classDetailClose) {
    els.classDetailClose.addEventListener("click", () => closeClassDetail());
  }

  if (els.classDetailContent) {
    els.classDetailContent.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.action !== "class-detail-focus") return;
      const id = target.dataset.id;
      const session = (app.state.classSessions || []).find((item) => item.id === id);
      if (!session) return;
      const linkedTask = app.state.tasks.find((task) => task.courseId === session.courseId && task.status !== "done");
      closeClassDetail();
      setActiveView("home");
      startFocus(linkedTask?.id || "", 45);
      showStatus("Course-linked focus session started.", { tone: "success" });
    });
  }

  if (els.ttSuggestions) {
    els.ttSuggestions.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.action !== "tt-suggest-study") return;
      const courseId = target.dataset.courseId || "";
      const linkedTask = app.state.tasks.find((task) => task.courseId === courseId && task.status !== "done");
      if (!linkedTask) {
        app.state.tasks.push(createTask({
          title: "Gap Study Session",
          priority: "medium",
          estimateMin: 60,
          dueDate: "",
          courseId,
        }));
      }
      setActiveView("home");
      startFocus(linkedTask?.id || "", 60);
      saveAndRender();
      showStatus("Gap suggestion launched into focus.", { tone: "success" });
    });
  }

  if (els.ttPrevWeek) {
    els.ttPrevWeek.addEventListener("click", () => {
      app.timetableWeekOffset -= 1;
      app.timetableSelectedDay = null;
      renderTimetable();
    });
  }
  if (els.ttTodayWeek) {
    els.ttTodayWeek.addEventListener("click", () => {
      app.timetableWeekOffset = 0;
      app.timetableSelectedDay = null;
      renderTimetable();
    });
  }
  if (els.ttNextWeek) {
    els.ttNextWeek.addEventListener("click", () => {
      app.timetableWeekOffset += 1;
      app.timetableSelectedDay = null;
      renderTimetable();
    });
  }
  if (els.gpaScaleSelect) {
    els.gpaScaleSelect.addEventListener("change", () => {
      const gpaState = getGpaState();
      gpaState.scaleId = els.gpaScaleSelect.value || "ug";
      saveAndRender();
      showStatus("Grading system updated.", { tone: "success" });
    });
  }

  if (els.gpaTarget) {
    els.gpaTarget.addEventListener("change", () => {
      const gpaState = getGpaState();
      const scale = getScaleConfig();
      gpaState.target = clampNumber(els.gpaTarget.value, 0, scale.outputMode === "mark" ? 100 : 4, scale.outputMode === "mark" ? 70 : 3.5);
      saveAndRender();
      showStatus("Target updated.", { tone: "success" });
    });
  }

  if (els.gpaApplyCustom) {
    els.gpaApplyCustom.addEventListener("click", () => {
      const gpaState = getGpaState();
      const parsed = parseCustomScale(els.gpaCustomScale?.value || "");
      if (parsed.length < 2) {
        showStatus("Custom scale needs grade:range:point rows.", { tone: "warning" });
        return;
      }
      gpaState.customScale = parsed;
      gpaState.scaleId = "custom";
      saveAndRender();
      showStatus("Custom grading scale applied.", { tone: "success" });
    });
  }

  if (els.gpaCompleteSetup) {
    els.gpaCompleteSetup.addEventListener("click", () => {
      setButtonBusy(els.gpaCompleteSetup, true, "Saving...", "Complete GPA Setup");
      const gpaState = getGpaState();
      gpaState.setupCompleted = true;
      gpaState.scaleId = els.gpaScaleSelect?.value || "ug";
      gpaState.target = clampNumber(els.gpaTarget?.value, 0, gpaState.scaleId === "knust" ? 100 : 4, gpaState.scaleId === "knust" ? 70 : 3.5);
      gpaState.baselineValue = clampNumber(els.gpaCurrent?.value, 0, gpaState.scaleId === "knust" ? 100 : 4, 0);
      gpaState.baselineCredits = clampNumber(els.gpaCurrentCredits?.value, 0, 600, 0);
      saveAndRender();
      setButtonBusy(els.gpaCompleteSetup, false, "", "Complete GPA Setup");
      showStatus("GPA setup completed.", { tone: "success" });
    });
  }

  if (els.gpaResetSetup) {
    els.gpaResetSetup.addEventListener("click", () => {
      const gpaState = getGpaState();
      gpaState.setupCompleted = false;
      saveAndRender();
      showStatus("GPA setup reopened.", { tone: "info" });
    });
  }

  if (els.gpaAddSemester) {
    els.gpaAddSemester.addEventListener("click", () => {
      const name = (els.gpaSemesterName?.value || "").trim();
      if (!name) {
        showStatus("Enter semester name.", { tone: "warning" });
        return;
      }
      const gpaState = getGpaState();
      const semester = { id: crypto.randomUUID(), name, courses: [] };
      gpaState.semesters.push(semester);
      gpaState.selectedSemesterId = semester.id;
      if (els.gpaSemesterName) els.gpaSemesterName.value = "";
      saveAndRender();
      showStatus("Semester added.", { tone: "success" });
    });
  }

  if (els.gpaSemesterSelect) {
    els.gpaSemesterSelect.addEventListener("change", () => {
      const gpaState = getGpaState();
      gpaState.selectedSemesterId = els.gpaSemesterSelect.value || null;
      saveAndRender();
    });
  }

  if (els.gpaCourseLink) {
    els.gpaCourseLink.addEventListener("change", () => {
      const selected = app.state.courses.find((course) => course.id === els.gpaCourseLink.value);
      if (!selected) return;
      if (els.gpaCourseName && !els.gpaCourseName.value.trim()) els.gpaCourseName.value = selected.name;
      if (els.gpaCourseCredit) els.gpaCourseCredit.value = String(Number(selected.creditHours) || 3);
    });
  }

  if (els.gpaCourseForm) {
    els.gpaCourseForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const submitBtn = getSubmitButton(els.gpaCourseForm);
      const gpaState = getGpaState();
      const semester = gpaState.semesters.find((item) => item.id === gpaState.selectedSemesterId);
      if (!semester) {
        showStatus("Create/select a semester first.", { tone: "warning" });
        return;
      }
      const linkedCourse = app.state.courses.find((course) => course.id === (els.gpaCourseLink?.value || ""));
      const name = (els.gpaCourseName?.value || "").trim() || linkedCourse?.name || "";
      if (!name) {
        showStatus("Course name is required.", { tone: "warning" });
        return;
      }
      setButtonBusy(submitBtn, true, "Adding...", "Add Course To Semester");
      const gradeMode = els.gpaGradeMode?.value === "letter" ? "letter" : "score";
      const score = gradeMode === "score" ? Number(els.gpaGradeScore?.value) : null;
      const letterGrade = gradeMode === "letter" ? (els.gpaGradeLetter?.value || "") : "";
      semester.courses.push({
        id: crypto.randomUUID(),
        name,
        courseId: linkedCourse?.id || null,
        creditHours: clampNumber(els.gpaCourseCredit?.value, 1, 8, Number(linkedCourse?.creditHours) || 3),
        gradeMode,
        score: Number.isFinite(score) ? score : null,
        letterGrade,
      });
      els.gpaCourseForm.reset();
      if (els.gpaCourseCredit) els.gpaCourseCredit.value = "3";
      saveAndRender();
      setButtonBusy(submitBtn, false, "", "Add Course To Semester");
      showStatus("Course record added to semester.", { tone: "success" });
    });
  }

  if (els.smartGpaList) {
    els.smartGpaList.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.action !== "gpa-delete-course") return;
      const id = target.dataset.id;
      const gpaState = getGpaState();
      const semester = gpaState.semesters.find((item) => item.id === gpaState.selectedSemesterId);
      if (!semester) return;
      semester.courses = semester.courses.filter((course) => course.id !== id);
      saveAndRender();
      showStatus("Course removed from semester.", { tone: "warning", durationMs: 3600 });
    });
  }

  if (els.gpaWhatifCourse) {
    els.gpaWhatifCourse.addEventListener("change", () => {
      app.gpaWhatIf.courseId = els.gpaWhatifCourse.value || null;
      renderSmartHubV2();
    });
  }

  if (els.gpaWhatifGrade) {
    els.gpaWhatifGrade.addEventListener("change", () => {
      app.gpaWhatIf.grade = els.gpaWhatifGrade.value || "";
      renderSmartHubV2();
    });
  }

  els.smartList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.action !== "smart-run") return;
    const key = target.dataset.key;
    if (!key) return;

    if (key === "start-streak-guard") {
      setActiveView("home");
      startFocus("", 25);
      showStatus("Streak guard session started.");
      return;
    }
    if (key === "open-urgent-plan") {
      setActiveView("plan");
      app.taskFilter = "high";
      els.taskFilters.forEach((x) => x.classList.toggle("is-active", x.dataset.filter === "high"));
      renderTaskList();
      showStatus("Showing high-priority tasks.");
      return;
    }
    if (key === "steady") {
      showStatus("No rescue action needed. Keep going.");
      return;
    }

    const result = applyAutomationAction(app.state, key);
    app.state = result.state;
    saveAndRender();
    showStatus(result.message);
  });

  els.smartTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      const prevIndex = Array.from(els.smartTabs).findIndex((x) => x.dataset.smartTab === app.smartTab);
      app.smartTab = tab.dataset.smartTab;
      renderSmartHubV2();
      const nextIndex = Array.from(els.smartTabs).findIndex((x) => x.dataset.smartTab === app.smartTab);
      const direction = nextIndex >= prevIndex ? "forward" : "backward";
      const activePanel = Array.from(els.smartPanels).find((panel) => panel.dataset.smartPanel === app.smartTab);
      animatePanelIn(activePanel, direction);
      createIcons({
        icons: {
          Activity,
          Blocks,
          BookOpenCheck,
          CalendarCheck2,
          CalendarDays,
      CalendarPlus,
      CalendarHeart,
      ChartColumn,
          CheckCheck,
          Clock3,
          Database,
          Gauge,
          House,
          History,
          ListChecks,
          ListPlus,
          MoonStar,
          NotebookPen,
          PieChart,
          Quote,
          Search,
          SlidersHorizontal,
          Siren,
          Sparkles,
          SquareStack,
          SunDim,
          Target,
          TimerReset,
          CalendarX2,
          X,
          PanelLeftOpen,
          Radar,
          ChartNoAxesColumn,
          UserRound,
          Zap,
        },
      });
    });
  });

  els.proactiveList.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.dataset.action !== "smart-run") return;
    const key = target.dataset.key;
    if (!key) return;
    if (key === "start-streak-guard") {
      setActiveView("home");
      startFocus("", 25);
      showStatus("Momentum session started.");
      return;
    }
    if (key === "steady") {
      showStatus("Flow is steady. Keep going.");
      return;
    }
    if (key === "open-urgent-plan") {
      setActiveView("plan");
      app.taskFilter = "high";
      els.taskFilters.forEach((x) => x.classList.toggle("is-active", x.dataset.filter === "high"));
      renderTaskList();
      showStatus("Showing urgent plan.");
      return;
    }
    const result = applyAutomationAction(app.state, key);
    app.state = result.state;
    saveAndRender();
    showStatus(result.message);
  });
  if (els.desktopSmartList) {
    els.desktopSmartList.addEventListener("click", (e) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.dataset.action !== "smart-run") return;
      const key = target.dataset.key;
      if (!key) return;
      if (key === "start-streak-guard") {
        setActiveView("home");
        startFocus("", 25);
        showStatus("Momentum session started.");
        return;
      }
      if (key === "open-urgent-plan") {
        setActiveView("plan");
        app.taskFilter = "high";
        els.taskFilters.forEach((x) => x.classList.toggle("is-active", x.dataset.filter === "high"));
        renderTaskList();
        showStatus("Showing urgent tasks.");
        return;
      }
      if (key === "steady") {
        showStatus("Momentum is stable.");
        return;
      }
      const result = applyAutomationAction(app.state, key);
      app.state = result.state;
      saveAndRender();
      showStatus(result.message);
    });
  }

  if (els.analytics.generatePlan) {
    els.analytics.generatePlan.addEventListener("click", () => {
      const pending = app.state.tasks
        .filter((t) => t.status !== "done")
        .sort((a, b) => {
          const p = { high: 0, medium: 1, low: 2 };
          if (p[a.priority] !== p[b.priority]) return p[a.priority] - p[b.priority];
          if (!a.dueDate) return 1;
          if (!b.dueDate) return -1;
          return new Date(a.dueDate) - new Date(b.dueDate);
        })
        .slice(0, 3);
      if (!pending.length) {
        showStatus("No pending tasks available for next-week planning.");
        return;
      }
      let added = 0;
      pending.forEach((task, idx) => {
        const slot = new Date();
        slot.setDate(slot.getDate() + idx + 1);
        slot.setHours(18, 0, 0, 0);
        const duration = Math.max(25, Math.min(75, task.estimateMin || 45));
        if (!hasScheduleConflict(app.state.scheduleBlocks, slot.toISOString(), duration)) {
          app.state.scheduleBlocks.push(createBlock({
            taskId: task.id,
            start: slot.toISOString().slice(0, 16),
            durationMin: duration,
          }));
          added += 1;
        }
      });
      saveAndRender();
      showStatus(added ? `Generated ${added} next-week session(s).` : "Could not find conflict-free slots.");
    });
  }

  els.analytics.tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const prevIndex = Array.from(els.analytics.tabs).findIndex((x) => x.dataset.analyticsTab === app.analyticsTab);
      app.analyticsTab = tab.dataset.analyticsTab || "progress";
      renderHomeAndAnalytics();
      const nextIndex = Array.from(els.analytics.tabs).findIndex((x) => x.dataset.analyticsTab === app.analyticsTab);
      const direction = nextIndex >= prevIndex ? "forward" : "backward";
      const activePanel = Array.from(els.analytics.panels).find((panel) => panel.dataset.analyticsPanel === app.analyticsTab);
      animatePanelIn(activePanel, direction);
      createIcons({
        icons: {
          Activity,
          Blocks,
          BookOpenCheck,
          CalendarCheck2,
          CalendarDays,
          CalendarPlus,
          CalendarHeart,
          ChartColumn,
          CheckCheck,
          Clock3,
          Database,
          Gauge,
          House,
          History,
          ListChecks,
          ListPlus,
          MoonStar,
          NotebookPen,
          PieChart,
          Quote,
          Radar,
          Search,
          Siren,
          SlidersHorizontal,
          Sparkles,
          SquareStack,
          SunDim,
          Target,
          TimerReset,
          CalendarX2,
          X,
          PanelLeftOpen,
          ChartNoAxesColumn,
          UserRound,
          Zap,
        },
      });
    });
  });

  document.addEventListener("keydown", (e) => {
    const isCmdK = (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k";
    const isSlash = !["input", "textarea", "select"].includes(String(document.activeElement?.tagName || "").toLowerCase()) && e.key === "/";
    const isFocusPanelOpen = !els.focusActive.classList.contains("hidden");
    const activeTag = String(document.activeElement?.tagName || "").toLowerCase();
    const isTypingField = ["input", "textarea", "select"].includes(activeTag);
    if (isFocusPanelOpen && !isTypingField && e.key === " ") {
      e.preventDefault();
      toggleFocusPause();
      return;
    }
    if (isFocusPanelOpen && (e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      endFocus("done");
      return;
    }
    if (isFocusPanelOpen && e.shiftKey && e.key === "Enter") {
      e.preventDefault();
      endFocus("partial");
      return;
    }
    if (isCmdK) {
      e.preventDefault();
      openCommandPalette();
      return;
    }
    if (isSlash) {
      e.preventDefault();
      openCommandPalette();
      return;
    }
    if (e.key === "Escape" && !els.commandPalette.classList.contains("hidden")) {
      closeCommandPalette();
      return;
    }
    if (e.key === "Escape") {
      closeCustomSelects();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && app.undoAction) {
      e.preventDefault();
      const action = app.undoAction;
      clearUndoAction();
      action();
    }
  });

  window.addEventListener("beforeunload", (e) => {
    if (!app.activeFocus || app.activeFocus.isPaused) return;
    e.preventDefault();
    e.returnValue = "";
  });

  document.addEventListener("touchstart", (e) => {
    if (!e.touches || e.touches.length !== 1) return;
    app.touchStartX = e.touches[0].clientX;
    app.touchStartY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    if (app.touchStartX == null || app.touchStartY == null) return;
    const endX = e.changedTouches?.[0]?.clientX;
    const endY = e.changedTouches?.[0]?.clientY;
    if (typeof endX !== "number" || typeof endY !== "number") {
      app.touchStartX = null;
      app.touchStartY = null;
      return;
    }
    const dx = endX - app.touchStartX;
    const dy = endY - app.touchStartY;
    app.touchStartX = null;
    app.touchStartY = null;

    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
    if (Math.abs(dy) > 75) return;
    const activeTag = String(document.activeElement?.tagName || "").toLowerCase();
    if (["input", "textarea", "select"].includes(activeTag)) return;
    if (!els.commandPalette.classList.contains("hidden")) return;
    if (!els.spacesDrawer.classList.contains("hidden")) return;
    if (!els.focusActive.classList.contains("hidden")) return;

    const enabled = getEnabledViews();
    const idx = enabled.indexOf(app.activeView);
    if (idx < 0) return;

    if (dx < 0 && idx < enabled.length - 1) {
      setActiveView(enabled[idx + 1]);
      showStatus(`Switched to ${enabled[idx + 1]}.`);
      return;
    }
    if (dx > 0 && idx > 0) {
      setActiveView(enabled[idx - 1]);
      showStatus(`Switched to ${enabled[idx - 1]}.`);
    }
  }, { passive: true });

  els.commandInput.addEventListener("input", () => {
    const query = els.commandInput.value.trim();
    if (!query) {
      app.commandSelectedIndex = 0;
      renderCommandResults(getDefaultCommandActions());
      return;
    }
    const results = app.commandFuse.search(query).map((r) => app.commandActions.find((a) => a.id === r.item.id)).filter(Boolean);
    app.commandSelectedIndex = 0;
    renderCommandResults(results);
  });

  els.commandInput.addEventListener("keydown", (e) => {
    const query = els.commandInput.value.trim();
    const visible = query
      ? app.commandFuse.search(query).map((r) => app.commandActions.find((a) => a.id === r.item.id)).filter(Boolean)
      : getDefaultCommandActions();
    if (!visible.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      app.commandSelectedIndex = (app.commandSelectedIndex + 1) % visible.length;
      renderCommandResults(visible);
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      app.commandSelectedIndex = (app.commandSelectedIndex - 1 + visible.length) % visible.length;
      renderCommandResults(visible);
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const selected = visible[app.commandSelectedIndex];
      if (selected) executeCommandById(selected.id);
    }
  });

  els.commandResults.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const btn = target.closest("button[data-command-id]");
    if (!btn) return;
    executeCommandById(btn.dataset.commandId);
  });

  document.addEventListener("mousedown", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    if (!els.commandPalette.classList.contains("hidden") && !target.closest(".palette-card")) {
      closeCommandPalette();
    }
    if (!target.closest(".custom-select-shell")) {
      closeCustomSelects();
    }
  });

  document.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const btn = target.closest("[data-empty-action]");
    if (!(btn instanceof HTMLElement)) return;
    const action = btn.dataset.emptyAction;
    if (!action) return;
    if (action === "go-plan-create") {
      setActiveView("plan");
      els.taskTitle.focus();
      showStatus("Capture your next task.");
      return;
    }
    if (action === "go-calendar-create") {
      setActiveView("calendar");
      els.eventTitle.focus();
      showStatus("Add your next event.");
      return;
    }
    if (action === "go-calendar-class") {
      openTimetableComposer();
      showStatus("Build your timetable with a class session.");
      return;
    }
    if (action === "go-schedule-create") {
      setActiveView("schedule");
      els.scheduleStart.focus();
      showStatus("Block time for focus.");
      return;
    }
    if (action === "go-profile-courses") {
      setActiveView("profile");
      els.courseName?.focus();
      showStatus("Add a course to connect the rest of the system.");
      return;
    }
    if (action === "go-smart-gpa") {
      setActiveView("smart");
      app.smartTab = "gpa";
      renderSmartHubV2();
      els.gpaSemesterName?.focus();
      showStatus("GPA workspace ready.");
      return;
    }
    if (action === "start-quick-focus") {
      setActiveView("home");
      startFocus("", 25);
      showStatus("Quick focus session started.");
    }
  });
}

function enforceFeatureFlags() {
  Object.entries(featureFlags).forEach(([key, isEnabled]) => {
    const view = document.querySelector(`#view-${key}`);
    if (view) view.classList.toggle("hidden", !isEnabled);
  });
}

console.log("[AUTH] Init: isFirebaseConfigured =", isFirebaseConfigured, "auth =", !!auth);
if (isFirebaseConfigured && auth) {
  console.log("[AUTH] Firebase configured, setting up auth listener");
  resolveRedirectAuthResult().then((result) => {
    if (result?.user) {
      setAuthPendingState(false);
      setAuthModePreference("cloud");
      app.authError = "";
      trackEvent("login_redirect_complete", {
        method: result.user.isAnonymous ? "anonymous" : "google",
      });
      showStatus(result.user.isAnonymous ? "Guest sign-in restored." : "Google sign-in complete.");
    }
  }).catch((error) => {
    setAuthPendingState(false);
    app.authError = formatFirebaseError(error, "Google sign-in could not complete");
    renderProfile();
    syncAuthGate();
    showStatus(app.authError);
  });
  onAuthStateChanged(auth, (user) => {
    console.log("[AUTH] onAuthStateChanged fired, user:", user ? { uid: user.uid, displayName: user.displayName, email: user.email, isAnonymous: user.isAnonymous } : null);
    handleAuthStateChanged(user).catch((err) => {
      console.error("[AUTH] handleAuthStateChanged error:", err);
      app.authReady = true;
      syncAuthGate();
      renderProfile();
    });
  });
} else {
  app.authReady = true;
  syncAuthGate();
}

enforceFeatureFlags();
setShortcutLabel();
wireEvents();
renderAll();
setActiveView(app.activeView);
syncResponsiveLayoutMode();
window.addEventListener("resize", syncResponsiveLayoutMode);
initializeOnboarding();
registerServiceWorker();
restoreActiveFocus();
startDayPhaseLoop();
enableScrollParallax();
enableAmbientMotion();
startReminderLoop();

// Initialize all new features
try {
  initAllFeatures(app, els, STORAGE_KEY);
} catch (err) {
  console.error('Feature initialization error:', err);
}

markAppReady();
