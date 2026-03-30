/**
 * Daily Focus - Premium Productivity App
 * Enhanced with real progress tracking, dark mode, and persistent data storage
 * Fixed timer with accurate timestamp-based timing that works when tab is minimized
 */

class DailyFocusApp {
  constructor() {
    this.tasks = this.getDefaultTasks();
    this.currentTask = null;
    this.timerState = {
      isRunning: false,
      isPaused: false,
      remainingTime: 0,
      totalTime: 0,
      intervalId: null,
      startTimestamp: null,
      endTimestamp: null,
      pausedTime: 0
    };
    this.taskTimerStates = {}; // Store individual task timer states
    this.progressHistory = this.loadProgressHistory();
    this.currentView = 'tasks';
    
    // Initialize app
    this.init();
  }

  /**
   * Default tasks with realistic daily productivity goals
   */
  getDefaultTasks() {
    return [
      {
        id: 1,
        title: "Agency Work / Content Creation",
        description: "Focused deep work including agency work, content creation, and reels.",
        duration: 180, // 3 hours
        icon: "💻",
        color: "orange",
        status: "pending"
      },
      {
        id: 2,
        title: "Anime",
        description: "Watch and enjoy your favorite anime shows.",
        duration: 60, // 1 hour
        icon: "🎬",
        color: "purple",
        status: "pending"
      },
      {
        id: 4,
        title: "Book Reading",
        description: "Read any useful book for growth and knowledge.",
        duration: 60, // 1 hour
        icon: "📚",
        color: "orange",
        status: "pending"
      },
      {
        id: 5,
        title: "Meditation",
        description: "Relax, focus on breathing, and clear your mind.",
        duration: 15, // 1 min
        icon: "🧘‍♂️",
        color: "teal",
        status: "pending"
      },
      {
        id: 6,
        title: "Exercise Walk",
        description: "Take a walk or light exercise for health and energy.",
        duration: 30, // 30 min
        icon: "🚶‍♂️",
        color: "red",
        status: "pending"
      },
      {
        id: 7,
        title: "Gaming",
        description: "Play games to relax and enjoy some entertainment.",
        duration: 60, // 1 hour
        icon: "🎮",
        color: "indigo",
        status: "pending"
      }
    ];
  }

  /**
   * Clear all local storage once to fix cached values
   */
  clearAllStorageOnce() {
    const hasCleared = localStorage.getItem('dailyFocusStorageClearedV2');
    if (!hasCleared) {
      localStorage.removeItem('dailyFocusTasks');
      localStorage.removeItem('dailyFocusTimerState');
      localStorage.removeItem('dailyFocusTaskTimerStates');
      localStorage.removeItem('dailyFocusDate');
      localStorage.removeItem('dailyFocusLastActiveDate');
      localStorage.setItem('dailyFocusStorageClearedV2', 'true');
      console.log('Local storage cleared to fix day rollover');
    }
  }

  /**
   * Initialize the application
   */
  init() {
    // Clear all local storage once to fix meditation duration
    this.clearAllStorageOnce();
    
    // Check day rollover FIRST, then load tasks
    const dayChanged = this.checkAndHandleDayRollover();
    if (!dayChanged) {
      // Only load saved tasks if day didn't change
      this.loadTasksFromStorage();
    }
    
    this.loadTimerStateFromStorage();
    this.initializeDarkMode();
    this.addSampleProgressData(); // Add sample data for yesterday
    this.setupEventListeners();
    this.updateUI();
    this.updateDateTime();
    
    // Update date every minute and check for day rollover
    setInterval(() => {
      this.updateDateTime();
      const dayRolledOver = this.checkAndHandleDayRollover();
      if (dayRolledOver) {
        this.updateUI(); // Refresh UI when day changes
      }
    }, 60000);

    // Start timer UI update loop if timer is running
    if (this.timerState.isRunning) {
      this.startTimerUpdateLoop();
    }
  }

  /**
   * Add sample progress data for yesterday (100% completion)
   */
  addSampleProgressData() {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayString = this.getDateString(yesterday);
    
    // Check if we already have data for yesterday
    const progressHistory = this.loadProgressHistory();
    const existingData = progressHistory.find(entry => entry.date === yesterdayString);
    
    if (!existingData) {
      // Create sample tasks for yesterday with 100% completion
      const sampleTasks = this.getDefaultTasks().map(task => ({
        id: task.id,
        title: task.title,
        completed: true // Mark all as completed for 100% 
      }));
      
      const sampleProgressData = {
        date: yesterdayString,
        tasks: sampleTasks,
        completedCount: sampleTasks.length, // All completed
        totalCount: sampleTasks.length
      };
      
      // Add to progress history
      progressHistory.unshift(sampleProgressData);
      localStorage.setItem('dailyFocusProgressHistory', JSON.stringify(progressHistory));
      this.progressHistory = progressHistory;
    }
  }

  /**
   * Load timer state from localStorage and restore if needed
   */
  loadTimerStateFromStorage() {
    const savedTimerState = localStorage.getItem('dailyFocusTimerState');
    const savedTaskStates = localStorage.getItem('dailyFocusTaskTimerStates');
    
    if (savedTaskStates) {
      this.taskTimerStates = JSON.parse(savedTaskStates);
    }
    
    if (savedTimerState) {
      const stored = JSON.parse(savedTimerState);
      
      // Restore timer state
      this.timerState = {
        ...this.timerState,
        ...stored
      };

      // If timer was running, recalculate remaining time based on current timestamp
      if (this.timerState.isRunning && this.timerState.endTimestamp) {
        const now = Date.now();
        const remaining = Math.max(0, this.timerState.endTimestamp - now);
        
        if (remaining > 0) {
          this.timerState.remainingTime = Math.ceil(remaining / 1000);
          this.startTimerUpdateLoop();
        } else {
          // Timer has completed while away
          this.timerState.remainingTime = 0;
          this.timerState.isRunning = false;
          this.handleTimerCompletion();
        }
      }

      // Restore current task if it exists
      if (stored.currentTaskId) {
        this.currentTask = this.tasks.find(task => task.id === stored.currentTaskId);
      }
    }
  }

  /**
   * Save timer state to localStorage
   */
  saveTimerStateToStorage() {
    const stateToSave = {
      isRunning: this.timerState.isRunning,
      isPaused: this.timerState.isPaused,
      remainingTime: this.timerState.remainingTime,
      totalTime: this.timerState.totalTime,
      startTimestamp: this.timerState.startTimestamp,
      endTimestamp: this.timerState.endTimestamp,
      pausedTime: this.timerState.pausedTime,
      currentTaskId: this.currentTask ? this.currentTask.id : null
    };
    
    localStorage.setItem('dailyFocusTimerState', JSON.stringify(stateToSave));
    
    // Save individual task timer states
    if (this.currentTask) {
      this.taskTimerStates[this.currentTask.id] = {
        remainingTime: this.timerState.remainingTime,
        totalTime: this.timerState.totalTime,
        isRunning: this.timerState.isRunning,
        isPaused: this.timerState.isPaused
      };
      localStorage.setItem('dailyFocusTaskTimerStates', JSON.stringify(this.taskTimerStates));
    }
  }

  /**
   * Clear timer state from localStorage
   */
  clearTimerStateFromStorage() {
    localStorage.removeItem('dailyFocusTimerState');
  }

  /**
   * Initialize dark mode based on stored preference or system preference
   */
  initializeDarkMode() {
    const savedTheme = localStorage.getItem('dailyFocusTheme');
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    const theme = savedTheme || systemTheme;
    
    document.documentElement.setAttribute('data-theme', theme);
    this.updateDarkModeIcon(theme);
  }

  /**
   * Toggle dark mode
   */
  toggleDarkMode() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('dailyFocusTheme', newTheme);
    this.updateDarkModeIcon(newTheme);
    
    // Add a subtle animation effect
    document.body.style.transition = 'all 0.3s ease';
    setTimeout(() => {
      document.body.style.transition = '';
    }, 300);
  }

  /**
   * Update dark mode toggle icon
   */
  updateDarkModeIcon(theme) {
    const sunIcon = document.querySelector('.sun-icon');
    const moonIcon = document.querySelector('.moon-icon');
    
    if (sunIcon && moonIcon) {
      if (theme === 'dark') {
        sunIcon.style.opacity = '0';
        sunIcon.style.transform = 'rotate(180deg) scale(0.5)';
        moonIcon.style.opacity = '1';
        moonIcon.style.transform = 'rotate(0deg) scale(1)';
      } else {
        sunIcon.style.opacity = '1';
        sunIcon.style.transform = 'rotate(0deg) scale(1)';
        moonIcon.style.opacity = '0';
        moonIcon.style.transform = 'rotate(-180deg) scale(0.5)';
      }
    }
  }

  /**
   * Check if the day has changed and handle rollover
   */
  checkAndHandleDayRollover() {
    const today = this.getDateString(new Date());
    const lastActiveDate = localStorage.getItem('dailyFocusLastActiveDate') || localStorage.getItem('dailyFocusDate');
    
    if (lastActiveDate !== today) {
      this.handleDayRollover(lastActiveDate, today);
      localStorage.setItem('dailyFocusLastActiveDate', today);
      return true; // Day changed
    }
    return false; // Day didn't change
  }

  /**
   * Handle day rollover - save yesterday's progress and reset tasks
   */
  handleDayRollover(previousDate, currentDate) {
    // First, load any existing tasks to get the most recent state
    const savedTasks = localStorage.getItem('dailyFocusTasks');
    if (savedTasks) {
      this.tasks = JSON.parse(savedTasks);
    }
    
    // Save previous day's progress with the completed tasks
    if (previousDate && this.tasks) {
      console.log('Saving progress for', previousDate, 'with tasks:', this.tasks);
      this.saveProgressForDate(previousDate, this.tasks);
    }
    
    // Reset tasks for new day
    this.tasks = this.getDefaultTasks();
    
    // Save tasks but don't update today's progress yet (it should start at 0%)
    localStorage.setItem('dailyFocusTasks', JSON.stringify(this.tasks));
    localStorage.setItem('dailyFocusDate', currentDate);
    
    // Clear all timer states on day rollover
    this.clearTimerStateFromStorage();
    this.timerState = {
      isRunning: false,
      isPaused: false,
      remainingTime: 0,
      totalTime: 0,
      intervalId: null,
      startTimestamp: null,
      endTimestamp: null,
      pausedTime: 0
    };
    this.currentTask = null;
    
    // Clear individual task timer states
    this.taskTimerStates = {};
    localStorage.removeItem('dailyFocusTaskTimerStates');
    
    // Now update today's progress with the fresh tasks (should be 0%)
    this.updateTodaysProgress();
  }

  /**
   * Save progress data for a specific date
   */
  saveProgressForDate(dateString, tasks) {
    if (!tasks || tasks.length === 0) return;
    
    const progressData = {
      date: dateString,
      tasks: tasks.map(task => ({
        id: task.id,
        title: task.title,
        completed: task.status === 'completed'
      })),
      completedCount: tasks.filter(task => task.status === 'completed').length,
      totalCount: tasks.length
    };
    
    this.progressHistory = this.loadProgressHistory();
    this.progressHistory = this.progressHistory.filter(entry => entry.date !== dateString);
    this.progressHistory.unshift(progressData);
    this.progressHistory = this.progressHistory.slice(0, 30); // Keep only last 30 days
    
    localStorage.setItem('dailyFocusProgressHistory', JSON.stringify(this.progressHistory));
  }

  /**
   * Load progress history from localStorage
   */
  loadProgressHistory() {
    const stored = localStorage.getItem('dailyFocusProgressHistory');
    return stored ? JSON.parse(stored) : [];
  }

  /**
   * Get date string in YYYY-MM-DD format using local PC timezone
   */
  getDateString(date) {
    // Use local timezone from PC settings instead of UTC
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Load tasks from localStorage or use defaults
   */
  loadTasksFromStorage() {
    const savedTasks = localStorage.getItem('dailyFocusTasks');
    
    if (savedTasks) {
      this.tasks = JSON.parse(savedTasks);
    } else {
      // No saved tasks, use defaults
      this.tasks = this.getDefaultTasks();
      this.saveTasksToStorage();
    }
  }

  /**
   * Save tasks to localStorage
   */
  saveTasksToStorage() {
    localStorage.setItem('dailyFocusTasks', JSON.stringify(this.tasks));
    this.updateTodaysProgress();
  }

  /**
   * Update today's progress in the progress history
   */
  updateTodaysProgress() {
    const today = this.getDateString(new Date());
    this.saveProgressForDate(today, this.tasks);
  }

  /**
   * Setup event listeners
   */
  setupEventListeners() {
    // Single consolidated click handler to avoid conflicts
    document.addEventListener('click', (e) => {
      // Handle tab buttons
      if (e.target.classList.contains('tab-button')) {
        e.preventDefault();
        e.stopPropagation();
        const tab = e.target.getAttribute('data-tab');
        if (tab) {
          this.switchTab(tab);
        }
        return;
      }
      
      // Handle task cards
      const taskCard = e.target.closest('.task-card');
      if (taskCard) {
        e.preventDefault();
        e.stopPropagation();
        const taskId = parseInt(taskCard.getAttribute('data-task-id'));
        this.startTask(taskId);
        return;
      }

      // Handle back button
      if (e.target.closest('#backButton')) {
        e.preventDefault();
        e.stopPropagation();
        this.goBack();
        return;
      }

      // Handle theme toggle
      if (e.target.closest('#themeToggle')) {
        e.preventDefault();
        e.stopPropagation();
        this.toggleDarkMode();
        return;
      }

      // Handle timer controls
      if (e.target.closest('#startPauseTimer')) {
        e.preventDefault();
        e.stopPropagation();
        this.toggleTimer();
        return;
      }

      if (e.target.closest('#resetTimer')) {
        e.preventDefault();
        e.stopPropagation();
        this.resetTimer();
        return;
      }
    });

    // Handle page visibility changes
    document.addEventListener('visibilitychange', () => {
      if (this.timerState.isRunning) {
        this.handleVisibilityChange();
      }
    });

    // Save state before page unload
    window.addEventListener('beforeunload', () => {
      this.saveTimerStateToStorage();
    });
  }

  /**
   * Handle page visibility changes for accurate timing
   */
  handleVisibilityChange() {
    if (document.hidden) {
      // Page is hidden, timer calculations will continue based on timestamps
      console.log('Page hidden, timer will continue with timestamp calculation');
    } else {
      // Page is visible again, recalculate timer based on timestamps
      if (this.timerState.isRunning && this.timerState.endTimestamp) {
        const now = Date.now();
        const remaining = Math.max(0, this.timerState.endTimestamp - now);
        
        if (remaining > 0) {
          this.timerState.remainingTime = Math.ceil(remaining / 1000);
        } else {
          this.timerState.remainingTime = 0;
          this.timerState.isRunning = false;
          this.handleTimerCompletion();
        }
      }
    }
  }

  /**
   * Switch between tabs
   */
  switchTab(tabName) {
    // Stop timer when leaving timer view
    if (this.currentView === 'timer' && tabName !== 'timer') {
      this.saveTimerProgress();
    }

    this.currentView = tabName;
    
    // Update tab buttons
    document.querySelectorAll('.tab-button').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === tabName);
    });
    
    // Update views
    document.querySelectorAll('.view').forEach(view => {
      view.classList.remove('active');
    });
    
    const targetView = document.getElementById(`${tabName}View`);
    if (targetView) {
      targetView.classList.add('active');
    }
    
    // Update UI for the new view
    if (tabName === 'progress') {
      this.renderProgressView();
    } else if (tabName === 'tasks') {
      this.renderTasksView();
    }
    
    // Show/hide back button
    const backButton = document.getElementById('backButton');
    backButton.style.display = (tabName === 'timer') ? 'flex' : 'none';
  }

  /**
   * Save timer progress and stop when going back to main
   */
  saveTimerProgress() {
    if (this.currentTask && this.timerState.totalTime > 0) {
      const timeSpent = this.timerState.totalTime - this.timerState.remainingTime;
      const progress = timeSpent / this.timerState.totalTime;
      
      // If significant progress was made (>10%), mark as partially completed
      if (progress > 0.1) {
        this.currentTask.progress = progress;
        if (progress >= 0.95) { // Nearly complete
          this.currentTask.status = 'completed';
        } else {
          this.currentTask.status = 'in-progress';
        }
        this.saveTasksToStorage();
      }
    }
    
    // Stop the timer
    if (this.timerState.isRunning) {
      this.pauseTimer();
    }
  }

  /**
   * Go back to tasks view
   */
  goBack() {
    this.switchTab('tasks');
  }

  /**
   * Start a task
   */
  startTask(taskId) {
    const task = this.tasks.find(t => t.id === taskId);
    if (!task) return;

    this.currentTask = task;
    
    // Load task timer state if it exists
    const savedState = this.taskTimerStates[taskId];
    if (savedState) {
      this.timerState.remainingTime = savedState.remainingTime;
      this.timerState.totalTime = savedState.totalTime;
      this.timerState.isRunning = savedState.isRunning;
      this.timerState.isPaused = savedState.isPaused;
    } else {
      // Initialize timer for new task
      this.timerState.remainingTime = task.duration * 60; // Convert minutes to seconds
      this.timerState.totalTime = task.duration * 60;
      this.timerState.isRunning = false;
      this.timerState.isPaused = false;
    }
    
    this.switchTab('timer');
    this.updateTimerView();
  }

  /**
   * Toggle timer (start/pause)
   */
  toggleTimer() {
    if (this.timerState.isRunning) {
      this.pauseTimer();
    } else {
      this.startTimer();
    }
  }

  /**
   * Start the timer using timestamp-based calculation
   */
  startTimer() {
    if (this.timerState.remainingTime <= 0) return;
    
    const now = Date.now();
    this.timerState.isRunning = true;
    this.timerState.isPaused = false;
    this.timerState.startTimestamp = now;
    this.timerState.endTimestamp = now + (this.timerState.remainingTime * 1000);
    
    this.startTimerUpdateLoop();
    this.updateTimerView();
    this.saveTimerStateToStorage();
  }

  /**
   * Pause the timer
   */
  pauseTimer() {
    this.timerState.isRunning = false;
    this.timerState.isPaused = true;
    
    if (this.timerState.intervalId) {
      clearInterval(this.timerState.intervalId);
      this.timerState.intervalId = null;
    }
    
    this.updateTimerView();
    this.saveTimerStateToStorage();
  }

  /**
   * Reset the timer
   */
  resetTimer() {
    this.timerState.isRunning = false;
    this.timerState.isPaused = false;
    this.timerState.remainingTime = this.timerState.totalTime;
    this.timerState.startTimestamp = null;
    this.timerState.endTimestamp = null;
    
    if (this.timerState.intervalId) {
      clearInterval(this.timerState.intervalId);
      this.timerState.intervalId = null;
    }
    
    this.updateTimerView();
    this.saveTimerStateToStorage();
  }

  /**
   * Start the timer update loop
   */
  startTimerUpdateLoop() {
    if (this.timerState.intervalId) {
      clearInterval(this.timerState.intervalId);
    }
    
    this.timerState.intervalId = setInterval(() => {
      if (this.timerState.isRunning && this.timerState.endTimestamp) {
        const now = Date.now();
        const remaining = Math.max(0, this.timerState.endTimestamp - now);
        
        if (remaining > 0) {
          this.timerState.remainingTime = Math.ceil(remaining / 1000);
          this.updateTimerView();
        } else {
          this.timerState.remainingTime = 0;
          this.timerState.isRunning = false;
          this.handleTimerCompletion();
        }
      }
    }, 100); // Update every 100ms for smooth countdown
  }

  /**
   * Handle timer completion
   */
  handleTimerCompletion() {
    if (this.timerState.intervalId) {
      clearInterval(this.timerState.intervalId);
      this.timerState.intervalId = null;
    }
    
    if (this.currentTask) {
      this.currentTask.status = 'completed';
      this.saveTasksToStorage();
    }
    
    this.updateTimerView();
    this.clearTimerStateFromStorage();
    
    // Show completion notification
    this.showNotification('Task completed! Great work! 🎉');
  }

  /**
   * Show notification
   */
  showNotification(message) {
    // Simple alert for now - could be enhanced with custom notification UI
    alert(message);
  }

  /**
   * Update the timer view
   */
  updateTimerView() {
    if (!this.currentTask) return;
    
    // Update task info
    document.getElementById('timerTaskIcon').textContent = this.currentTask.icon;
    document.getElementById('timerTaskTitle').textContent = this.currentTask.title;
    document.getElementById('timerTaskDescription').textContent = this.currentTask.description;
    
    // Update timer display
    const timeDisplay = this.formatTime(this.timerState.remainingTime);
    document.getElementById('timerTime').textContent = timeDisplay;
    
    // Update progress circle
    const progress = (this.timerState.totalTime - this.timerState.remainingTime) / this.timerState.totalTime;
    const circumference = 2 * Math.PI * 90; // radius = 90
    const offset = circumference - (progress * circumference);
    
    const progressCircle = document.getElementById('timerProgressCircle');
    progressCircle.style.strokeDasharray = circumference;
    progressCircle.style.strokeDashoffset = offset;
    
    // Update button text
    const startPauseBtn = document.getElementById('startPauseTimer');
    if (this.timerState.isRunning) {
      startPauseBtn.textContent = 'Pause';
      startPauseBtn.classList.remove('btn-primary');
      startPauseBtn.classList.add('btn-secondary');
    } else {
      startPauseBtn.textContent = this.timerState.isPaused ? 'Resume' : 'Start';
      startPauseBtn.classList.remove('btn-secondary');
      startPauseBtn.classList.add('btn-primary');
    }
  }

  /**
   * Format time in MM:SS or HH:MM:SS format
   */
  formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  /**
   * Update the date and time display
   */
  updateDateTime() {
    const now = new Date();
    
    // Update time
    const timeOptions = {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    };
    document.getElementById('currentTime').textContent = now.toLocaleTimeString('en-US', timeOptions);
    
    // Update date
    const dateOptions = {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    };
    document.getElementById('currentDate').textContent = now.toLocaleDateString('en-US', dateOptions);
  }

  /**
   * Update the entire UI
   */
  updateUI() {
    this.renderTasksView();
    this.renderProgressView();
  }

  /**
   * Render the tasks view
   */
  renderTasksView() {
    const tasksGrid = document.getElementById('tasksGrid');
    tasksGrid.innerHTML = '';
    
    this.tasks.forEach(task => {
      const taskCard = document.createElement('div');
      taskCard.className = `task-card ${task.color} ${task.status}`;
      taskCard.setAttribute('data-task-id', task.id);
      
      const progressInfo = this.taskTimerStates[task.id];
      const hasProgress = progressInfo && progressInfo.totalTime > progressInfo.remainingTime;
      
      taskCard.innerHTML = `
        <div class="task-header">
          <div class="task-icon">${task.icon}</div>
          <button class="task-play-button">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polygon points="5,3 19,12 5,21"/>
            </svg>
          </button>
        </div>
        <div class="task-content">
          <h3>${task.title}</h3>
          <p>${task.description}</p>
          <div class="task-duration">${task.duration}m${hasProgress ? ' (In Progress)' : ''}</div>
        </div>
      `;
      
      tasksGrid.appendChild(taskCard);
    });
  }

  /**
   * Render the progress view
   */
  renderProgressView() {
    const progressContainer = document.getElementById('progressContainer');
    progressContainer.innerHTML = '';
    
    // Add today's progress first
    const today = this.getDateString(new Date());
    const todayProgress = {
      date: today,
      tasks: this.tasks.map(task => ({
        id: task.id,
        title: task.title,
        completed: task.status === 'completed'
      })),
      completedCount: this.tasks.filter(task => task.status === 'completed').length,
      totalCount: this.tasks.length
    };
    
    this.renderProgressDay(todayProgress, progressContainer, true);
    
    // Add historical progress
    this.progressHistory.forEach(dayProgress => {
      if (dayProgress.date !== today) {
        this.renderProgressDay(dayProgress, progressContainer, false);
      }
    });
  }

  /**
   * Render a single day's progress
   */
  renderProgressDay(dayProgress, container, isToday = false) {
    const percentage = Math.round((dayProgress.completedCount / dayProgress.totalCount) * 100);
    const date = new Date(dayProgress.date);
    
    // Always show actual dates instead of "Today"/"Yesterday"
    const dateLabel = date.toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric',
      year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
    });
    
    const progressDay = document.createElement('div');
    progressDay.className = 'progress-day';
    
    progressDay.innerHTML = `
      <div class="progress-header">
        <div>
          <div class="progress-date">${dateLabel}</div>
          <div class="progress-label">${dayProgress.completedCount}/${dayProgress.totalCount}</div>
        </div>
        <div class="progress-percentage">${percentage}%</div>
      </div>
      <div class="progress-bar">
        <div class="progress-fill" style="width: ${percentage}%"></div>
      </div>
      <div class="progress-tasks">
        ${dayProgress.tasks.map(task => `
          <div class="progress-task ${task.completed ? 'completed' : ''}">
            <div class="progress-task-icon">
              ${task.completed ? '✓' : ''}
            </div>
            <span>${task.title}</span>
          </div>
        `).join('')}
      </div>
    `;
    
    container.appendChild(progressDay);
  }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  // Set dark theme by default
  document.documentElement.setAttribute('data-theme', 'dark');
  
  // Initialize the app
  window.dailyFocusApp = new DailyFocusApp();
});
