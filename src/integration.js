/**
 * FocusOS Feature Integration Script
 * This file contains all the integration code for new features
 * Import and call initAllFeatures() from app.js to activate everything
 */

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
} from './enhancements.js';

export function initAllFeatures(app, els, STATE_KEY) {
  // Initialize features safely without interfering with existing functionality
  initHapticFeedback();
  initTooltips(app, els);
  initContextMenu(app, els);
  initThemeTransition(app, els);
  initLargerTextMode(app, els);
  initHighContrastMode(app, els);
  initWeeklyComparison(app, els);
  initBurnoutDetection(app, els);
  initStreakRecovery(app, els);
  initStudyTips(app, els);
  initGoalTracking(app, els);
  initAchievementBadges(app, els);
  initShareableStats(app, els);
  initConflictDetection(app, els);
  initEnhancedCommandPalette(app, els, STATE_KEY);
  initSampleDataOption(app, els);
  
  // Make functions available globally for HTML onclick handlers
  window.hapticFeedback = hapticFeedback;
  window.showConfetti = showConfetti;
  window.demoTour = demoTour;
  window.undoToast = undoToast;
}

function initHapticFeedback() {
  // Add haptic feedback to all buttons (only on mobile)
  if ('vibrate' in navigator) {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (btn && !btn.disabled) {
        try {
          navigator.vibrate(5);
        } catch (err) {
          // Ignore vibration errors
        }
      }
    });
  }
}

function initTooltips(app, els) {
  // Add tooltips to analytics metrics
  setTimeout(() => {
    if (els.aCompletion) {
      addTooltip(els.aCompletion, 'Percentage of tasks completed on time');
    }
    if (els.aAdherence) {
      addTooltip(els.aAdherence, 'How well you stick to your scheduled blocks');
    }
    if (els.aRisk) {
      addTooltip(els.aRisk, 'Risk level based on upcoming deadlines');
    }
  }, 500);
}

function initContextMenu(app, els) {
  // Add right-click context menu to task items
  if (els.taskList) {
    els.taskList.addEventListener('contextmenu', (e) => {
      const taskItem = e.target.closest('.item-row');
      if (!taskItem) return;
      
      e.preventDefault();
      const taskId = taskItem.dataset.taskId;
      const task = (app.state.tasks || []).find(t => t.id === taskId);
      if (!task) return;
      
      contextMenu.show([
        { label: 'Start Focus', icon: 'timer', action: () => { if (typeof window.startFocus === 'function') window.startFocus(taskId); } },
        { label: 'Mark Done', icon: 'check', action: () => { if (typeof window.markTaskDone === 'function') window.markTaskDone(taskId); } },
        { label: 'Schedule Block', icon: 'clock', action: () => { if (typeof window.scheduleTask === 'function') window.scheduleTask(taskId); } },
        { label: 'Delete', icon: 'trash', action: () => { if (typeof window.deleteTask === 'function') window.deleteTask(taskId); } },
      ], e.clientX, e.clientY);
    });
  }
}

function initThemeTransition(app, els) {
  // Theme transition is already handled by CSS
  // This function ensures smooth toggling
  if (els.themeToggle) {
    const originalClick = els.themeToggle.onclick;
    els.themeToggle.addEventListener('click', (e) => {
      document.body.classList.add('theme-transitioning');
      setTimeout(() => {
        document.body.classList.remove('theme-transitioning');
      }, 350);
    }, { capture: true });
  }
}

function initLargerTextMode(app, els) {
  // Add larger text mode toggle to settings if it doesn't exist
  const settingsCard = els.saveSettings?.closest('.profile-settings-card');
  if (settingsCard && !document.getElementById('larger-text-toggle')) {
    const largerTextToggle = document.createElement('div');
    largerTextToggle.className = 'settings-row';
    largerTextToggle.innerHTML = `
      <span>Larger Text Mode</span>
      <button id="larger-text-toggle" class="chip" type="button">${document.body.getAttribute('data-larger-text') === 'true' ? 'On' : 'Off'}</button>
    `;
    
    els.saveSettings.parentNode.insertBefore(largerTextToggle, els.saveSettings);
    
    document.getElementById('larger-text-toggle')?.addEventListener('click', () => {
      const isEnabled = document.body.getAttribute('data-larger-text') === 'true';
      document.body.setAttribute('data-larger-text', !isEnabled);
      document.getElementById('larger-text-toggle').textContent = isEnabled ? 'Off' : 'On';
      if ('vibrate' in navigator) {
        try { navigator.vibrate(10); } catch {}
      }
    });
  }
}

function initHighContrastMode(app, els) {
  // Add high contrast mode toggle to settings if it doesn't exist
  const settingsCard = els.saveSettings?.closest('.profile-settings-card');
  if (settingsCard && !document.getElementById('high-contrast-toggle')) {
    const highContrastToggle = document.createElement('div');
    highContrastToggle.className = 'settings-row';
    highContrastToggle.innerHTML = `
      <span>High Contrast Mode</span>
      <button id="high-contrast-toggle" class="chip" type="button">${document.body.getAttribute('data-high-contrast') === 'true' ? 'On' : 'Off'}</button>
    `;
    
    els.saveSettings.parentNode.insertBefore(highContrastToggle, els.saveSettings);
    
    document.getElementById('high-contrast-toggle')?.addEventListener('click', () => {
      const isEnabled = document.body.getAttribute('data-high-contrast') === 'true';
      document.body.setAttribute('data-high-contrast', !isEnabled);
      document.getElementById('high-contrast-toggle').textContent = isEnabled ? 'Off' : 'On';
      if ('vibrate' in navigator) {
        try { navigator.vibrate(10); } catch {}
      }
    });
  }
}

function initWeeklyComparison(app, els) {
  // Add weekly comparison to analytics only if container doesn't exist
  if (document.getElementById('weekly-comparison-container')) return;
  
  const analyticsView = document.getElementById('view-analytics');
  if (!analyticsView) return;
  
  const trendCard = analyticsView.querySelector('.analytics-trend-card');
  if (!trendCard) return;
  
  const comparisonHTML = `
    <article class="card analytics-comparison-card" style="margin-top: 0.75rem;">
      <h2><span class="title-icon" data-lucide="trending-up"></span>Weekly Comparison</h2>
      <div class="weekly-comparison" id="weekly-comparison-container"></div>
    </article>
  `;
  
  trendCard.insertAdjacentHTML('afterend', comparisonHTML);
  
  // Render comparison
  function renderComparison() {
    const container = document.getElementById('weekly-comparison-container');
    if (!container) return;
    
    const comparison = getWeeklyComparison(app.state);
    const deltaSign = comparison.isPositive ? '+' : '';
    const deltaClass = comparison.isPositive ? 'is-positive' : 'is-negative';
    
    container.innerHTML = `
      <div class="comparison-period">
        <h4>This Week</h4>
        <strong>${comparison.currentWeek}m</strong>
      </div>
      <div class="comparison-period">
        <h4>Last Week</h4>
        <strong>${comparison.lastWeek}m</strong>
        <span class="comparison-delta ${deltaClass}">${deltaSign}${Math.abs(comparison.percentage).toFixed(0)}%</span>
      </div>
    `;
  }
  
  renderComparison();
}

function initBurnoutDetection(app, els) {
  // Check for burnout and show warning in Smart Hub
  function checkBurnout() {
    const burnout = detectBurnout(app.state);
    if (!burnout.isAtRisk) return;
    
    const smartList = document.getElementById('smart-list');
    if (!smartList || smartList.querySelector('.burnout-warning')) return;
    
    const warningHTML = `
      <div class="burnout-warning">
        <h4>⚠️ Burnout Risk Detected</h4>
        <p>You've been focusing for ${burnout.totalMinutes} minutes this week. Consider taking a break to avoid burnout.</p>
      </div>
    `;
    
    smartList.insertAdjacentHTML('afterbegin', warningHTML);
    if (typeof window.createIcons === 'function') window.createIcons();
  }
  
  checkBurnout();
}

function initStreakRecovery(app, els) {
  // Show streak recovery suggestion in Smart Hub
  function checkStreakRecovery() {
    const recovery = getStreakRecovery(app.state);
    if (!recovery?.needsRecovery) return;
    
    const smartList = document.getElementById('smart-list');
    if (!smartList || smartList.querySelector('.streak-recovery')) return;
    
    const recoveryHTML = `
      <div class="streak-recovery">
        <h4>🔥 Rebuild Your Streak</h4>
        <p>${recovery.suggestion}</p>
        <button class="primary-btn" type="button" data-recovery-focus="${recovery.recommendedDuration}">
          Start ${recovery.recommendedDuration}min Session
        </button>
      </div>
    `;
    
    smartList.insertAdjacentHTML('afterbegin', recoveryHTML);
    
    // Add click handler for recovery button
    const recoveryBtn = smartList.querySelector('[data-recovery-focus]');
    if (recoveryBtn) {
      recoveryBtn.addEventListener('click', () => {
        if (typeof window.startFocus === 'function') {
          window.startFocus(null, recovery.recommendedDuration);
        }
      });
    }
    
    if (typeof window.createIcons === 'function') window.createIcons();
  }
  
  checkStreakRecovery();
}

function initStudyTips(app, els) {
  // Add study tips to Smart Hub Wellness tab
  function renderStudyTips() {
    const tips = getStudyTips(app.state);
    const wellnessList = document.getElementById('smart-wellness-list');
    if (!wellnessList || wellnessList.querySelector('.study-tips-section')) return;
    
    if (tips.length === 0) return;
    
    const tipsHTML = `
      <div class="study-tips-section" style="margin-top: 0.75rem;">
        <h3 style="font-size: 0.95rem; margin-bottom: 0.5rem;">💡 Study Insights</h3>
        ${tips.map(tip => `
          <li class="item-row" style="margin-bottom: 0.5rem;">
            <div class="item-head">
              <strong>${tip.title}</strong>
              <span class="priority-chip priority-${tip.priority}">${tip.priority}</span>
            </div>
            <small class="muted">${tip.content}</small>
          </li>
        `).join('')}
      </div>
    `;
    
    wellnessList.insertAdjacentHTML('beforeend', tipsHTML);
  }
  
  renderStudyTips();
}

function initGoalTracking(app, els) {
  // Add goal tracking to home view only if it doesn't exist
  if (document.getElementById('goal-tracking-card')) return;
  
  const focusNowCard = document.querySelector('.focus-now-card');
  if (!focusNowCard) return;
  
  const goalHTML = `
    <article class="card" id="goal-tracking-card" style="margin-top: 0.75rem;">
      <h2><span class="title-icon" data-lucide="target"></span>Weekly Goal</h2>
      <div style="display: flex; align-items: center; gap: 1rem;">
        <div class="goal-ring-container">
          <svg viewBox="0 0 120 120" width="100" height="100">
            <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(121, 145, 209, 0.22)" stroke-width="10"/>
            <circle id="goal-ring-progress" cx="60" cy="60" r="52" fill="none" stroke="#0be7a4" stroke-width="10" 
                    stroke-linecap="round" stroke-dasharray="327" stroke-dashoffset="327"/>
          </svg>
          <div class="goal-ring-center">
            <strong id="goal-percentage" style="font-size: 1.2rem;">0%</strong>
          </div>
        </div>
        <div style="flex: 1;">
          <p class="muted" style="margin: 0 0 0.5rem;">
            <span id="goal-current">0</span> / <span id="goal-target">300</span> minutes
          </p>
          <small class="muted" id="goal-remaining">300 minutes remaining</small>
        </div>
      </div>
    </article>
  `;
  
  focusNowCard.insertAdjacentHTML('afterend', goalHTML);
  
  function renderGoal() {
    const goal = getGoalProgress(app.state);
    const ringProgress = document.getElementById('goal-ring-progress');
    const percentage = document.getElementById('goal-percentage');
    const current = document.getElementById('goal-current');
    const target = document.getElementById('goal-target');
    const remaining = document.getElementById('goal-remaining');
    
    if (ringProgress) {
      const offset = 327 - (327 * goal.percentage / 100);
      ringProgress.setAttribute('stroke-dashoffset', offset);
    }
    if (percentage) percentage.textContent = `${Math.min(100, goal.percentage).toFixed(0)}%`;
    if (current) current.textContent = goal.current;
    if (target) target.textContent = goal.target;
    if (remaining) remaining.textContent = `${goal.remaining} minutes remaining`;
  }
  
  renderGoal();
  if (typeof window.createIcons === 'function') window.createIcons();
}

function initAchievementBadges(app, els) {
  // Add badges to profile view only if container doesn't exist
  if (document.getElementById('badges-container')) return;
  
  const profileDataCard = els.resetData?.closest('.profile-data-card');
  if (!profileDataCard) return;
  
  const badgesHTML = `
    <article class="card" style="margin-bottom: 0.75rem;">
      <h2><span class="title-icon" data-lucide="award"></span>Achievements</h2>
      <div id="badges-container"></div>
    </article>
  `;
  
  profileDataCard.insertAdjacentHTML('beforebegin', badgesHTML);
  
  function renderBadgesContainer() {
    const container = document.getElementById('badges-container');
    if (container) {
      renderBadges(container, app.state);
    }
  }
  
  renderBadgesContainer();
  if (typeof window.createIcons === 'function') window.createIcons();
}

function initShareableStats(app, els) {
  // Add share button to analytics review card
  const analyticsReviewCard = document.querySelector('.analytics-review-card');
  if (!analyticsReviewCard || analyticsReviewCard.querySelector('[data-share-stats]')) return;
  
  const shareButton = document.createElement('button');
  shareButton.className = 'primary-btn';
  shareButton.type = 'button';
  shareButton.textContent = '📊 Share Stats';
  shareButton.setAttribute('data-share-stats', 'true');
  shareButton.style.marginTop = '0.5rem';
  shareButton.onclick = () => {
    const stats = generateShareableStats(app.state);
    const shareText = `🎓 FocusOS Stats\n` +
      `🔥 Streak: ${stats.streak} days\n` +
      `⏱️ Focused: ${stats.totalFocusHours}h\n` +
      `✅ Tasks Done: ${stats.tasksCompleted}\n` +
      `📊 Level: ${stats.level}\n` +
      `#FocusOS #StudentProductivity`;
    
    if (navigator.share) {
      navigator.share({ text: shareText }).catch(() => {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(shareText).then(() => {
        if (typeof showStatus === 'function') {
          showStatus('Stats copied to clipboard!');
        }
      }).catch(() => {});
    }
  };
  
  analyticsReviewCard.appendChild(shareButton);
}

function initConflictDetection(app, els) {
  // Check for conflicts when schedule view is rendered
  function checkConflicts() {
    const conflicts = detectScheduleConflicts(app.state);
    if (conflicts.length === 0) return;
    
    const scheduleList = els.scheduleList;
    if (!scheduleList || scheduleList.querySelector('.conflict-warning')) return;
    
    const warningHTML = `
      <div class="conflict-warning">
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
          <path d="M12 9v4"/>
          <path d="M12 17h.01"/>
        </svg>
        <p>${conflicts.length} scheduling conflict${conflicts.length > 1 ? 's' : ''} detected. Please resolve overlapping blocks.</p>
      </div>
    `;
    
    scheduleList.insertAdjacentHTML('afterbegin', warningHTML);
  }
  
  checkConflicts();
}

function initEnhancedCommandPalette(app, els, STATE_KEY) {
  // Enhance command palette is handled by the main app
  // This function can be used to add custom commands in the future
}

function initSampleDataOption(app, els) {
  // Add sample data button to onboarding
  const onboardingForm = document.getElementById('onboarding-form');
  if (!onboardingForm || onboardingForm.querySelector('[data-sample-data]')) return;
  
  const sampleButton = document.createElement('button');
  sampleButton.className = 'ghost-btn';
  sampleButton.type = 'button';
  sampleButton.textContent = '📦 Load Sample Data to Explore';
  sampleButton.setAttribute('data-sample-data', 'true');
  sampleButton.style.marginTop = '0.5rem';
  sampleButton.onclick = () => {
    const sampleData = generateSampleData();
    app.state = { 
      ...app.state, 
      ...sampleData,
      profile: { ...app.state.profile, ...sampleData.profile }
    };
    if (typeof saveState === 'function') saveState(app.state);
    if (typeof renderAll === 'function') renderAll();
    showConfetti();
    if (typeof showStatus === 'function') {
      showStatus('Sample data loaded! Explore the features.');
    }
  };
  
  onboardingForm.appendChild(sampleButton);
}
