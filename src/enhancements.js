/**
 * FocusOS Enhancements Module
 * Implements all aesthetic and functional improvements
 */

// Haptic Feedback Helper
export function hapticFeedback(pattern = 10) {
  if ('vibrate' in navigator) {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore vibration errors
    }
  }
}

// Confetti Animation
export function showConfetti() {
  const container = document.createElement('div');
  container.className = 'confetti-container';
  document.body.appendChild(container);

  const colors = ['#0be7a4', '#62a0ff', '#ff9f5a', '#ff617a', '#57a3ff', '#f2ad46'];
  
  for (let i = 0; i < 50; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.animationDelay = `${Math.random() * 0.5}s`;
    piece.style.animationDuration = `${2 + Math.random() * 2}s`;
    container.appendChild(piece);
  }

  setTimeout(() => container.remove(), 4000);
}

// Tooltip System
export function initTooltips() {
  // Tooltips are handled via CSS [data-tooltip] attribute
  // This function can be used to dynamically add tooltips
}

export function addTooltip(element, text) {
  if (element) {
    element.setAttribute('data-tooltip', text);
  }
}

// Context Menu System
export class ContextMenu {
  constructor() {
    this.menu = null;
    this.isOpen = false;
  }

  show(items, x, y) {
    this.hide();
    
    this.menu = document.createElement('div');
    this.menu.className = 'context-menu';
    
    items.forEach(item => {
      const button = document.createElement('button');
      button.className = 'context-menu-item';
      button.type = 'button';
      button.innerHTML = `<span data-lucide="${item.icon || 'circle'}"></span><span>${item.label}</span>`;
      button.addEventListener('click', () => {
        item.action();
        this.hide();
      });
      this.menu.appendChild(button);
    });

    this.menu.style.left = `${x}px`;
    this.menu.style.top = `${y}px`;
    document.body.appendChild(this.menu);

    // Trigger icon rendering
    if (window.createIcons) {
      window.createIcons();
    }

    requestAnimationFrame(() => {
      this.menu.classList.add('is-open');
      this.isOpen = true;
    });

    const handleClickOutside = (e) => {
      if (!this.menu.contains(e.target)) {
        this.hide();
      }
    };
    
    setTimeout(() => {
      document.addEventListener('click', handleClickOutside);
    }, 0);
    
    this.cleanup = () => document.removeEventListener('click', handleClickOutside);
  }

  hide() {
    if (this.menu) {
      this.menu.classList.remove('is-open');
      setTimeout(() => {
        if (this.menu && this.menu.parentNode) {
          this.menu.remove();
        }
        this.menu = null;
        this.isOpen = false;
        if (this.cleanup) this.cleanup();
      }, 150);
    }
  }
}

export const contextMenu = new ContextMenu();

// Undo Toast System
export class UndoToast {
  constructor() {
    this.toast = null;
    this.timer = null;
    this.action = null;
  }

  show(message, action, duration = 5000) {
    this.hide();
    
    this.toast = document.createElement('div');
    this.toast.className = 'undo-toast';
    this.toast.innerHTML = `
      <span class="undo-toast-message">${message}</span>
      <button class="undo-toast-action" type="button">Undo</button>
    `;
    
    document.body.appendChild(this.toast);
    
    const actionButton = this.toast.querySelector('.undo-toast-action');
    actionButton.addEventListener('click', () => {
      if (this.action) this.action();
      this.hide();
    });

    requestAnimationFrame(() => {
      this.toast.classList.add('is-visible');
    });

    this.action = action;
    this.timer = setTimeout(() => this.hide(), duration);
  }

  hide() {
    if (this.toast) {
      this.toast.classList.remove('is-visible');
      setTimeout(() => {
        if (this.toast && this.toast.parentNode) {
          this.toast.remove();
        }
        this.toast = null;
        this.action = null;
      }, 250);
    }
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}

export const undoToast = new UndoToast();

// Achievement Badges System
const BADGES = [
  { id: 'first_session', label: 'First Session', icon: 'timer', condition: (stats) => stats.totalSessions >= 1 },
  { id: 'streak_7', label: '7-Day Streak', icon: 'flame', condition: (stats) => stats.streak >= 7 },
  { id: 'streak_30', label: '30-Day Streak', icon: 'flame', condition: (stats) => stats.streak >= 30 },
  { id: 'focus_10h', label: '10h Focused', icon: 'clock', condition: (stats) => stats.totalFocusMinutes >= 600 },
  { id: 'focus_50h', label: '50h Focused', icon: 'clock', condition: (stats) => stats.totalFocusMinutes >= 3000 },
  { id: 'tasks_50', label: '50 Tasks Done', icon: 'check-check', condition: (stats) => stats.tasksDone >= 50 },
  { id: 'tasks_100', label: '100 Tasks Done', icon: 'check-check', condition: (stats) => stats.tasksDone >= 100 },
  { id: 'early_bird', label: 'Early Bird', icon: 'sunrise', condition: (stats) => stats.earlySessions >= 5 },
  { id: 'night_owl', label: 'Night Owl', icon: 'moon', condition: (stats) => stats.lateSessions >= 5 },
  { id: 'week_warrior', label: 'Week Warrior', icon: 'calendar', condition: (stats) => stats.weekendSessions >= 10 },
];

export function getBadges(state) {
  const stats = computeBadgeStats(state);
  return BADGES.map(badge => ({
    ...badge,
    earned: badge.condition(stats),
  }));
}

function computeBadgeStats(state) {
  const sessions = state.focusSessions || [];
  const tasks = state.tasks || [];
  const now = new Date();
  
  return {
    totalSessions: sessions.length,
    streak: state.profile?.streak || 0,
    totalFocusMinutes: sessions.reduce((sum, s) => sum + (s.durationMin || 0), 0),
    tasksDone: tasks.filter(t => t.status === 'done').length,
    earlySessions: sessions.filter(s => {
      const hour = new Date(s.startedAt).getHours();
      return hour >= 5 && hour < 9;
    }).length,
    lateSessions: sessions.filter(s => {
      const hour = new Date(s.startedAt).getHours();
      return hour >= 22 || hour < 5;
    }).length,
    weekendSessions: sessions.filter(s => {
      const day = new Date(s.startedAt).getDay();
      return day === 0 || day === 6;
    }).length,
  };
}

export function renderBadges(container, state) {
  const badges = getBadges(state);
  container.innerHTML = `
    <div class="badge-grid">
      ${badges.map(badge => `
        <div class="badge-item ${badge.earned ? 'is-earned' : 'is-locked'}" 
             data-tooltip="${badge.earned ? badge.label : 'Not yet earned'}">
          <div class="badge-icon">
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" 
                 fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <use href="#icon-${badge.icon}"></use>
            </svg>
          </div>
          <span class="badge-label">${badge.label}</span>
        </div>
      `).join('')}
    </div>
  `;
}

// Demo Tour System
const TOUR_STEPS = [
  {
    target: '#view-home',
    title: 'Focus Cockpit',
    content: 'This is your daily dashboard. Track streaks, XP, and see what to focus on right now.',
  },
  {
    target: '#view-plan',
    title: 'Task Management',
    content: 'Create and organize tasks. Start focus sessions directly from here.',
  },
  {
    target: '#view-calendar',
    title: 'Calendar & Timetable',
    content: 'Manage events, build your weekly timetable, and track attendance.',
  },
  {
    target: '#view-schedule',
    title: 'Time Blocking',
    content: 'Schedule specific tasks into time blocks for better time management.',
  },
  {
    target: '#view-analytics',
    title: 'Analytics & Insights',
    content: 'Track your progress, consistency, and get smart recommendations.',
  },
  {
    target: '#view-smart',
    title: 'Smart Hub',
    content: 'Get AI-like recommendations, mood check-ins, and GPA tracking.',
  },
  {
    target: '#command-shortcut',
    title: 'Command Palette',
    content: 'Press Cmd+K or click here for quick access to all features.',
  },
];

export class DemoTour {
  constructor() {
    this.currentStep = 0;
    this.isActive = false;
    this.tooltip = null;
  }

  start() {
    this.currentStep = 0;
    this.isActive = true;
    this.showStep();
  }

  stop() {
    this.isActive = false;
    this.hideTooltip();
    this.clearHighlight();
  }

  next() {
    this.currentStep++;
    if (this.currentStep >= TOUR_STEPS.length) {
      this.stop();
      return;
    }
    this.showStep();
  }

  showStep() {
    const step = TOUR_STEPS[this.currentStep];
    const target = document.querySelector(step.target);
    
    this.clearHighlight();
    this.hideTooltip();
    
    if (target) {
      target.classList.add('tour-highlight');
      const rect = target.getBoundingClientRect();
      this.showTooltip(rect, step);
    }
  }

  showTooltip(targetRect, step) {
    this.tooltip = document.createElement('div');
    this.tooltip.className = 'tour-tooltip';
    this.tooltip.innerHTML = `
      <h4>${step.title}</h4>
      <p>${step.content}</p>
      <div class="tour-tooltip-actions">
        <button class="ghost-btn" type="button" data-tour-skip>Skip</button>
        <span>${this.currentStep + 1} / ${TOUR_STEPS.length}</span>
        <button class="primary-btn" type="button" data-tour-next>${this.currentStep + 1 === TOUR_STEPS.length ? 'Finish' : 'Next'}</button>
      </div>
    `;
    
    document.body.appendChild(this.tooltip);
    
    const left = Math.min(targetRect.left, window.innerWidth - 340);
    const top = targetRect.bottom + 16;
    
    this.tooltip.style.left = `${left}px`;
    this.tooltip.style.top = `${Math.min(top, window.innerHeight - 200)}px`;
    
    requestAnimationFrame(() => {
      this.tooltip.classList.add('is-active');
    });
    
    this.tooltip.querySelector('[data-tour-next]').addEventListener('click', () => this.next());
    this.tooltip.querySelector('[data-tour-skip]').addEventListener('click', () => this.stop());
  }

  hideTooltip() {
    if (this.tooltip) {
      this.tooltip.classList.remove('is-active');
      setTimeout(() => {
        if (this.tooltip && this.tooltip.parentNode) {
          this.tooltip.remove();
        }
        this.tooltip = null;
      }, 250);
    }
  }

  clearHighlight() {
    document.querySelectorAll('.tour-highlight').forEach(el => {
      el.classList.remove('tour-highlight');
    });
  }
}

export const demoTour = new DemoTour();

// Sample Data Generator
export function generateSampleData() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  
  return {
    tasks: [
      { id: 'task-1', title: 'Study Calculus Chapter 4', priority: 'high', estimate: 60, dueDate: today, courseId: 'course-1', status: 'pending', createdAt: now.toISOString() },
      { id: 'task-2', title: 'Complete Physics Lab Report', priority: 'medium', estimate: 45, dueDate: today, courseId: 'course-2', status: 'pending', createdAt: now.toISOString() },
      { id: 'task-3', title: 'Read English Literature Essay', priority: 'low', estimate: 30, dueDate: today, courseId: 'course-3', status: 'pending', createdAt: now.toISOString() },
      { id: 'task-4', title: 'Review Chemistry Notes', priority: 'high', estimate: 40, dueDate: today, courseId: 'course-4', status: 'done', createdAt: now.toISOString() },
    ],
    events: [
      { id: 'event-1', type: 'exam', date: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(), title: 'Calculus Midterm' },
      { id: 'event-2', type: 'deadline', date: new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000).toISOString(), title: 'Physics Lab Report Due' },
      { id: 'event-3', type: 'class', date: today, title: 'Chemistry Lecture' },
    ],
    classSessions: [
      { id: 'class-1', courseId: 'course-1', className: 'Lecture', day: 1, startTime: '09:00', endTime: '10:30', venue: 'Hall A1', repeatMode: 'weekly', reminderMin: 30, color: '#57a3ff', attendanceLogs: [] },
      { id: 'class-2', courseId: 'course-2', className: 'Lab', day: 3, startTime: '14:00', endTime: '16:00', venue: 'Lab B2', repeatMode: 'weekly', reminderMin: 30, color: '#0be7a4', attendanceLogs: [] },
      { id: 'class-3', courseId: 'course-3', className: 'Tutorial', day: 5, startTime: '11:00', endTime: '12:30', venue: 'Room C3', repeatMode: 'weekly', reminderMin: 30, color: '#ff9f5a', attendanceLogs: [] },
    ],
    scheduleBlocks: [
      { id: 'block-1', taskId: 'task-1', start: new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(), durationMin: 60 },
      { id: 'block-2', taskId: 'task-2', start: new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString(), durationMin: 45 },
    ],
    focusSessions: [
      { id: 'session-1', taskId: 'task-4', durationMin: 40, startedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(), completedAt: new Date(now.getTime() - 24 * 60 * 60 * 1000 + 40 * 60 * 1000).toISOString(), quality: 'focused', outcome: 'done' },
      { id: 'session-2', taskId: 'task-1', durationMin: 60, startedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000).toISOString(), completedAt: new Date(now.getTime() - 2 * 24 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), quality: 'focused', outcome: 'done' },
    ],
    courses: [
      { id: 'course-1', name: 'Calculus I', creditHours: 3, meetingsPerWeek: 2 },
      { id: 'course-2', name: 'Physics', creditHours: 4, meetingsPerWeek: 2 },
      { id: 'course-3', name: 'English Literature', creditHours: 3, meetingsPerWeek: 1 },
      { id: 'course-4', name: 'Chemistry', creditHours: 3, meetingsPerWeek: 2 },
    ],
    profile: {
      name: 'Alex Student',
      weeklyTargetMin: 300,
      theme: 'dark',
      notificationsEnabled: false,
      focusMode: false,
      breakReminderMin: 45,
      streak: 5,
    },
  };
}

// Theme Transition Helper
export function smoothThemeToggle(currentTheme) {
  document.body.classList.add('theme-transitioning');
  
  setTimeout(() => {
    document.body.setAttribute('data-theme', currentTheme);
  }, 50);
  
  setTimeout(() => {
    document.body.classList.remove('theme-transitioning');
  }, 350);
}

// Progressive Disclosure Helper
export function initProgressiveDisclosure() {
  document.querySelectorAll('.form-advanced-toggle').forEach(toggle => {
    toggle.addEventListener('click', () => {
      const targetId = toggle.dataset.toggleTarget;
      const target = document.querySelector(targetId);
      if (target) {
        toggle.classList.toggle('is-expanded');
        target.classList.toggle('is-visible');
      }
      hapticFeedback(5);
    });
  });
}

// Weekly Comparison Calculator
export function getWeeklyComparison(state) {
  const now = new Date();
  const currentWeekStart = new Date(now);
  currentWeekStart.setDate(now.getDate() - now.getDay());
  currentWeekStart.setHours(0, 0, 0, 0);
  
  const lastWeekStart = new Date(currentWeekStart);
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);
  
  const sessions = state.focusSessions || [];
  
  const currentWeekMinutes = sessions
    .filter(s => new Date(s.startedAt) >= currentWeekStart)
    .reduce((sum, s) => sum + (s.durationMin || 0), 0);
    
  const lastWeekMinutes = sessions
    .filter(s => {
      const date = new Date(s.startedAt);
      return date >= lastWeekStart && date < currentWeekStart;
    })
    .reduce((sum, s) => sum + (s.durationMin || 0), 0);
  
  const delta = currentWeekMinutes - lastWeekMinutes;
  const percentage = lastWeekMinutes > 0 ? (delta / lastWeekMinutes) * 100 : 0;
  
  return {
    currentWeek: currentWeekMinutes,
    lastWeek: lastWeekMinutes,
    delta,
    percentage,
    isPositive: delta >= 0,
  };
}

// Burnout Detection
export function detectBurnout(state) {
  const sessions = state.focusSessions || [];
  const now = new Date();
  const last7Days = sessions.filter(s => {
    const date = new Date(s.startedAt);
    return (now.getTime() - date.getTime()) <= 7 * 24 * 60 * 60 * 1000;
  });
  
  const totalMinutes = last7Days.reduce((sum, s) => sum + (s.durationMin || 0), 0);
  const sessionCount = last7Days.length;
  const avgSessionLength = sessionCount > 0 ? totalMinutes / sessionCount : 0;
  
  // Check for long sessions without breaks
  const longSessions = last7Days.filter(s => s.durationMin >= 90);
  
  const riskFactors = [];
  if (totalMinutes > 600) riskFactors.push('High total focus time (10h+) this week');
  if (avgSessionLength > 60) riskFactors.push('Long average session duration');
  if (longSessions.length > 3) riskFactors.push('Multiple extended sessions without breaks');
  
  return {
    isAtRisk: riskFactors.length >= 2,
    riskFactors,
    totalMinutes,
    sessionCount,
    avgSessionLength,
  };
}

// Streak Recovery Suggestions
export function getStreakRecovery(state) {
  const streak = state.profile?.streak || 0;
  const lastSession = state.focusSessions?.[state.focusSessions.length - 1];
  
  if (!lastSession) return null;
  
  const lastSessionDate = new Date(lastSession.startedAt);
  const now = new Date();
  const daysSinceLastSession = Math.floor((now.getTime() - lastSessionDate.getTime()) / (24 * 60 * 60 * 1000));
  
  if (daysSinceLastSession >= 2 && streak > 0) {
    return {
      needsRecovery: true,
      daysSinceLastSession,
      currentStreak: streak,
      suggestion: `Do a quick 15-minute session to rebuild your ${streak}-day streak!`,
      recommendedDuration: 15,
    };
  }
  
  return null;
}

// Study Tips Generator
export function getStudyTips(state) {
  const sessions = state.focusSessions || [];
  const now = new Date();
  const tips = [];
  
  // Analyze best focus times
  const hourDistribution = {};
  sessions.forEach(s => {
    const hour = new Date(s.startedAt).getHours();
    hourDistribution[hour] = (hourDistribution[hour] || 0) + 1;
  });
  
  const bestHour = Object.entries(hourDistribution).sort((a, b) => b[1] - a[1])[0];
  if (bestHour) {
    const hour = parseInt(bestHour[0]);
    const timeLabel = hour >= 12 ? `${hour - 12} PM` : `${hour} AM`;
    tips.push({
      type: 'insight',
      title: 'Your Peak Focus Time',
      content: `You tend to focus best around ${timeLabel}. Schedule your hardest tasks then.`,
      priority: 'high',
    });
  }
  
  // Session quality trends
  const recentSessions = sessions.slice(-10);
  const focusedCount = recentSessions.filter(s => s.quality === 'focused').length;
  const qualityRate = recentSessions.length > 0 ? (focusedCount / recentSessions.length) * 100 : 0;
  
  if (qualityRate < 50 && recentSessions.length >= 3) {
    tips.push({
      type: 'warning',
      title: 'Focus Quality Drop',
      content: 'Your recent sessions show lower focus quality. Try shorter sessions or take more breaks.',
      priority: 'medium',
    });
  }
  
  // General tips
  if (sessions.length === 0) {
    tips.push({
      type: 'suggestion',
      title: 'Get Started',
      content: 'Start with a 25-minute Pomodoro session to build momentum.',
      priority: 'low',
    });
  }
  
  return tips;
}

// Goal Tracking
export function getGoalProgress(state) {
  const target = state.profile?.weeklyTargetMin || 300;
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - now.getDay());
  weekStart.setHours(0, 0, 0, 0);
  
  const sessions = state.focusSessions || [];
  const currentWeekMinutes = sessions
    .filter(s => new Date(s.startedAt) >= weekStart)
    .reduce((sum, s) => sum + (s.durationMin || 0), 0);
  
  return {
    current: currentWeekMinutes,
    target,
    percentage: Math.min(100, (currentWeekMinutes / target) * 100),
    remaining: Math.max(0, target - currentWeekMinutes),
  };
}

// Shareable Stats Generator
export function generateShareableStats(state) {
  const sessions = state.focusSessions || [];
  const tasks = state.tasks || [];
  const streak = state.profile?.streak || 0;
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.durationMin || 0), 0);
  const tasksDone = tasks.filter(t => t.status === 'done').length;
  
  return {
    streak,
    totalFocusHours: Math.round(totalMinutes / 60),
    tasksCompleted: tasksDone,
    level: Math.floor((state.profile?.xp || 0) / 200) + 1,
  };
}

// Conflict Detection
export function detectScheduleConflicts(state) {
  const blocks = state.scheduleBlocks || [];
  const conflicts = [];
  
  for (let i = 0; i < blocks.length; i++) {
    for (let j = i + 1; j < blocks.length; j++) {
      const a = blocks[i];
      const b = blocks[j];
      
      const aStart = new Date(a.start);
      const aEnd = new Date(aStart.getTime() + a.durationMin * 60000);
      const bStart = new Date(b.start);
      const bEnd = new Date(bStart.getTime() + b.durationMin * 60000);
      
      if (aStart < bEnd && bStart < aEnd) {
        conflicts.push({
          blockA: a,
          blockB: b,
          overlap: Math.min(aEnd.getTime(), bEnd.getTime()) - Math.max(aStart.getTime(), bStart.getTime()),
        });
      }
    }
  }
  
  return conflicts;
}

// Enhanced Command Palette Search
export function buildEnhancedCommandData(state) {
  const commands = [];
  
  // Navigation commands
  commands.push(
    { id: 'nav-home', label: 'Go to Home', category: 'Navigation', action: () => window.navigate?.('home'), icon: 'house' },
    { id: 'nav-plan', label: 'Go to Plan', category: 'Navigation', action: () => window.navigate?.('plan'), icon: 'check-check' },
    { id: 'nav-calendar', label: 'Go to Calendar', category: 'Navigation', action: () => window.navigate?.('calendar'), icon: 'calendar-days' },
    { id: 'nav-schedule', label: 'Go to Schedule', category: 'Navigation', action: () => window.navigate?.('schedule'), icon: 'clock-3' },
    { id: 'nav-analytics', label: 'Go to Analytics', category: 'Navigation', action: () => window.navigate?.('analytics'), icon: 'chart-column' },
    { id: 'nav-smart', label: 'Go to Smart Hub', category: 'Navigation', action: () => window.navigate?.('smart'), icon: 'sparkles' },
    { id: 'nav-profile', label: 'Go to Profile', category: 'Navigation', action: () => window.navigate?.('profile'), icon: 'user-round' },
  );
  
  // Task search
  (state.tasks || []).forEach(task => {
    if (task.status !== 'done') {
      commands.push({
        id: `task-${task.id}`,
        label: `Task: ${task.title}`,
        category: 'Tasks',
        action: () => window.startFocus?.(task.id),
        icon: 'circle',
      });
    }
  });
  
  // Event search
  (state.events || []).forEach(event => {
    commands.push({
      id: `event-${event.id}`,
      label: `Event: ${event.title}`,
      category: 'Events',
      action: () => window.navigate?.('calendar'),
      icon: 'calendar',
    });
  });
  
  // Course search
  (state.courses || []).forEach(course => {
    commands.push({
      id: `course-${course.id}`,
      label: `Course: ${course.name}`,
      category: 'Courses',
      action: () => window.navigate?.('profile'),
      icon: 'book-open-check',
    });
  });
  
  return commands;
}
