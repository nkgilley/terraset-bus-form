// Terraset Bus Form Frontend App

let appConfig = null;
let appConstants = { teachers: [], grades: [], buses: [] };
let activeTargetDate = 'tomorrow';
let activeDateDisplay = '';

// DOM Elements
const systemStatusBadge = document.getElementById('systemStatusBadge');
const systemStatusText = document.getElementById('systemStatusText');
const nextDateDisplay = document.getElementById('nextDateDisplay');
const toggleCustomDateBtn = document.getElementById('toggleCustomDateBtn');
const customDateDrawer = document.getElementById('customDateDrawer');
const customDatePicker = document.getElementById('customDatePicker');
const applyDateBtn = document.getElementById('applyDateBtn');
const resetDateBtn = document.getElementById('resetDateBtn');

const allKidsSubtext = document.getElementById('allKidsSubtext');
const submitAllBtn = document.getElementById('submitAllBtn');
const dryRunAllBtn = document.getElementById('dryRunAllBtn');
const individualKidsGrid = document.getElementById('individualKidsGrid');

const submissionProgressCard = document.getElementById('submissionProgressCard');
const progressTitle = document.getElementById('progressTitle');
const progressDetail = document.getElementById('progressDetail');

const latestResultCard = document.getElementById('latestResultCard');
const resultIcon = document.getElementById('resultIcon');
const resultTitle = document.getElementById('resultTitle');
const resultSummary = document.getElementById('resultSummary');
const resultReceiptsGrid = document.getElementById('resultReceiptsGrid');

const historyList = document.getElementById('historyList');
const refreshHistoryBtn = document.getElementById('refreshHistoryBtn');

const parentFirstName = document.getElementById('parentFirstName');
const parentLastName = document.getElementById('parentLastName');
const parentPhone = document.getElementById('parentPhone');
const parentEmail = document.getElementById('parentEmail');

const studentsConfigList = document.getElementById('studentsConfigList');
const addStudentBtn = document.getElementById('addStudentBtn');

const joinEnabled = document.getElementById('joinEnabled');
const joinApiKey = document.getElementById('joinApiKey');
const joinDeviceId = document.getElementById('joinDeviceId');
const serverAppUrl = document.getElementById('serverAppUrl');
const testJoinBtn = document.getElementById('testJoinBtn');
const testReminderBtn = document.getElementById('testReminderBtn');

const scheduleEnabled = document.getElementById('scheduleEnabled');
const cronExpression = document.getElementById('cronExpression');
const cronTimezone = document.getElementById('cronTimezone');

const saveAllSettingsBtn = document.getElementById('saveAllSettingsBtn');
const saveStatusText = document.getElementById('saveStatusText');

const screenshotModal = document.getElementById('screenshotModal');
const modalTitle = document.getElementById('modalTitle');
const modalScreenshotImg = document.getElementById('modalScreenshotImg');
const closeModalBtn = document.getElementById('closeModalBtn');
const toastContainer = document.getElementById('toastContainer');

// ----------------------------------------------------
// INITIALIZATION
// ----------------------------------------------------
document.addEventListener('DOMContentLoaded', async () => {
  setupTabs();
  setupEventListeners();
  await loadAppData();
  await loadHistory();
});

function setupTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      
      tab.classList.add('active');
      const targetPane = document.getElementById(`tab-${tab.dataset.tab}`);
      if (targetPane) targetPane.classList.add('active');

      if (tab.dataset.tab === 'history') {
        loadHistory();
      }
    });
  });
}

function setupEventListeners() {
  // Custom Date
  toggleCustomDateBtn.addEventListener('click', () => {
    customDateDrawer.classList.toggle('hidden');
  });

  applyDateBtn.addEventListener('click', async () => {
    const val = customDatePicker.value;
    if (val) {
      activeTargetDate = val;
      const res = await fetch(`/api/target-date?date=${val}`);
      const info = await res.json();
      activeDateDisplay = info.formatted;
      updateDateHeadings(info.formatted);
      customDateDrawer.classList.add('hidden');
      showToast(`Date set to: ${info.formatted}`);
    }
  });

  resetDateBtn.addEventListener('click', async () => {
    activeTargetDate = 'tomorrow';
    const res = await fetch('/api/target-date?date=tomorrow');
    const info = await res.json();
    activeDateDisplay = info.formatted;
    customDatePicker.value = info.isoDate;
    updateDateHeadings(info.formatted);
    customDateDrawer.classList.add('hidden');
    showToast('Reset to next school day');
  });

  // Submit All Live
  submitAllBtn.addEventListener('click', () => {
    triggerSubmission(['all'], false);
  });

  // Dry Run All (No Submit)
  if (dryRunAllBtn) {
    dryRunAllBtn.addEventListener('click', () => {
      triggerSubmission(['all'], true);
    });
  }

  // History Refresh
  refreshHistoryBtn.addEventListener('click', loadHistory);

  // Add Student Config
  addStudentBtn.addEventListener('click', () => {
    addStudentConfigCard({
      id: 'student-' + Date.now(),
      firstName: '',
      lastName: parentLastName.value || '',
      gradeLevel: 'Kindergarten',
      teacher: appConstants.teachers[0] || 'Johnson',
      normalRoutine: 'Walk/Bike',
      busNumber: '1',
      otherInfo: ''
    });
  });

  // Save Settings
  saveAllSettingsBtn.addEventListener('click', saveAllSettings);

  // Test Join
  testJoinBtn.addEventListener('click', async () => {
    testJoinBtn.disabled = true;
    testJoinBtn.textContent = 'Sending...';
    try {
      const res = await fetch('/api/test-join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: joinApiKey.value.trim(),
          deviceId: joinDeviceId.value.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast('✅ Test push sent to Join!');
      } else {
        showToast('❌ Join test failed: ' + (data.reason || data.error || 'Check API key'));
      }
    } catch (err) {
      showToast('❌ Error: ' + err.message);
    } finally {
      testJoinBtn.disabled = false;
      testJoinBtn.textContent = '🧪 Test Join Push';
    }
  });

  // Test Reminder
  testReminderBtn.addEventListener('click', async () => {
    testReminderBtn.disabled = true;
    testReminderBtn.textContent = 'Dispatching...';
    try {
      const res = await fetch('/api/test-reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          apiKey: joinApiKey.value.trim(),
          deviceId: joinDeviceId.value.trim()
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast('✅ Evening reminder push sent!');
      } else {
        showToast('❌ Reminder failed: ' + (data.reason || data.error || 'Check config'));
      }
    } catch (err) {
      showToast('❌ Error: ' + err.message);
    } finally {
      testReminderBtn.disabled = false;
      testReminderBtn.textContent = '🔔 Send Test Reminder Now';
    }
  });

  // Modal close
  closeModalBtn.addEventListener('click', () => {
    screenshotModal.classList.add('hidden');
  });
  screenshotModal.addEventListener('click', (e) => {
    if (e.target === screenshotModal) {
      screenshotModal.classList.add('hidden');
    }
  });
}

// ----------------------------------------------------
// DATA LOADING & RENDERING
// ----------------------------------------------------
async function loadAppData() {
  try {
    const res = await fetch('/api/config');
    const data = await res.json();
    appConfig = data.config;
    appConstants = data.constants || { teachers: [], grades: [], buses: [] };

    // Dates
    const nextDate = data.nextDate;
    activeDateDisplay = nextDate.formatted;
    customDatePicker.value = nextDate.isoDate;
    updateDateHeadings(nextDate.formatted);

    // Populate Settings Form
    populateSettings(appConfig);

    // Render Dashboard UI
    renderDashboard(appConfig);
  } catch (err) {
    console.error('Failed to load config:', err);
    showToast('Failed to connect to server');
  }
}

function updateDateHeadings(dateFormatted) {
  nextDateDisplay.textContent = dateFormatted;
  document.querySelectorAll('.target-date-inline').forEach(el => {
    el.textContent = dateFormatted;
  });
}

function renderDashboard(config) {
  const students = config.students || [];

  if (students.length === 0) {
    allKidsSubtext.textContent = 'No students configured. Please configure students in Settings.';
    submitAllBtn.disabled = true;
    individualKidsGrid.innerHTML = '<p class="empty-state">No students found. Go to Settings & Kids to add your children.</p>';
    return;
  }

  submitAllBtn.disabled = false;
  const names = students.map(s => s.firstName).join(' & ');
  allKidsSubtext.textContent = `Includes: ${names} (Bus ${students.map(s => '#' + (s.busNumber || '1')).join(', ')})`;

  // Render individual kid cards
  individualKidsGrid.innerHTML = '';
  students.forEach(student => {
    const card = document.createElement('div');
    card.className = 'kid-action-card';
    card.innerHTML = `
      <div>
        <div class="kid-info-header">
          <div class="kid-avatar">🎒</div>
          <div>
            <div class="kid-name">${student.firstName} ${student.lastName}</div>
            <div class="kid-details">Grade: <strong>${student.gradeLevel}</strong> | Teacher: <strong>${student.teacher}</strong></div>
            <div class="kid-details">Bus: <strong>#${student.busNumber || '1'}</strong> (Normal: ${student.normalRoutine || 'Walk/Bike'})</div>
          </div>
        </div>
      </div>
      <div class="kid-actions-btn-group">
        <button class="btn btn-secondary btn-kid-submit" data-student-id="${student.id}">
          🚌 Submit ${student.firstName}
        </button>
        <button class="btn btn-outline-purple btn-kid-dryrun" data-student-id="${student.id}" title="Test fill without submitting">
          🧪 Dry Run
        </button>
      </div>
    `;

    card.querySelector('.btn-kid-submit').addEventListener('click', () => {
      triggerSubmission([student.id], false);
    });

    card.querySelector('.btn-kid-dryrun').addEventListener('click', () => {
      triggerSubmission([student.id], true);
    });

    individualKidsGrid.appendChild(card);
  });
}

function populateSettings(config) {
  const p = config.parent || {};
  parentFirstName.value = p.firstName || '';
  parentLastName.value = p.lastName || '';
  parentPhone.value = p.phoneNumber || '';
  parentEmail.value = p.email || '';

  // Join settings
  const j = config.join || {};
  joinEnabled.checked = !!j.enabled;
  joinApiKey.value = j.apiKey || '';
  joinDeviceId.value = j.deviceId || '';

  // Server URL
  const s = config.server || {};
  serverAppUrl.value = s.appUrl || window.location.origin;

  // Schedule settings
  const sch = config.schedule || {};
  scheduleEnabled.checked = !!sch.enabled;
  cronExpression.value = sch.cronExpression || '0 20 * * 1,3';
  cronTimezone.value = sch.timezone || 'America/New_York';

  // Render student config items
  studentsConfigList.innerHTML = '';
  const students = config.students || [];
  students.forEach(student => {
    addStudentConfigCard(student);
  });
}

function addStudentConfigCard(student) {
  const card = document.createElement('div');
  card.className = 'student-config-card';
  card.dataset.id = student.id || 'student-' + Date.now();

  const gradeOptions = appConstants.grades
    .map(g => `<option value="${g}" ${student.gradeLevel === g ? 'selected' : ''}>${g}</option>`)
    .join('');

  const teacherOptions = appConstants.teachers
    .map(t => `<option value="${t}" ${student.teacher === t ? 'selected' : ''}>${t}</option>`)
    .join('');

  const busOptions = appConstants.buses
    .map(b => `<option value="${b}" ${String(student.busNumber) === b ? 'selected' : ''}>Bus ${b}</option>`)
    .join('');

  card.innerHTML = `
    <div class="student-config-header">
      <span class="student-config-title">Student Profile: ${student.firstName || 'New Student'}</span>
      <button type="button" class="btn btn-danger-sm remove-student-btn">✕ Remove</button>
    </div>
    <div class="form-grid-2">
      <div class="form-group">
        <label>First Name</label>
        <input type="text" class="form-input student-fn" value="${student.firstName || ''}" required placeholder="First Name">
      </div>
      <div class="form-group">
        <label>Last Name</label>
        <input type="text" class="form-input student-ln" value="${student.lastName || ''}" required placeholder="Last Name">
      </div>
    </div>
    <div class="form-grid-2">
      <div class="form-group">
        <label>Grade Level</label>
        <select class="form-select student-grade">${gradeOptions}</select>
      </div>
      <div class="form-group">
        <label>Teacher</label>
        <select class="form-select student-teacher">${teacherOptions}</select>
      </div>
    </div>
    <div class="form-grid-2">
      <div class="form-group">
        <label>Default Bus Number</label>
        <select class="form-select student-bus">${busOptions}</select>
      </div>
      <div class="form-group">
        <label>Normal Routine</label>
        <select class="form-select student-normal">
          <option value="Walk/Bike" ${student.normalRoutine === 'Walk/Bike' ? 'selected' : ''}>Walk/Bike</option>
          <option value="kiss and ride" ${student.normalRoutine === 'kiss and ride' ? 'selected' : ''}>Kiss and Ride</option>
          <option value="Bus" ${student.normalRoutine === 'Bus' ? 'selected' : ''}>Bus</option>
          <option value="SACC" ${student.normalRoutine === 'SACC' ? 'selected' : ''}>SACC</option>
        </select>
      </div>
    </div>
    <div class="form-group">
      <label>Other Information / Notes (optional)</label>
      <input type="text" class="form-input student-notes" value="${student.otherInfo || ''}" placeholder="Optional notes for school">
    </div>
  `;

  card.querySelector('.remove-student-btn').addEventListener('click', () => {
    card.remove();
  });

  studentsConfigList.appendChild(card);
}

// ----------------------------------------------------
// SUBMISSION TRIGGER & PROGRESS HANDLING
// ----------------------------------------------------
async function triggerSubmission(studentIds, dryRun = false) {
  // Check parent contact info
  if (!parentFirstName.value || !parentLastName.value || !parentPhone.value || !parentEmail.value) {
    showToast('⚠️ Please complete Parent Contact info in Settings first.');
    return;
  }

  // Set submitting state
  setSubmittingUI(true, dryRun);
  latestResultCard.classList.add('hidden');

  try {
    const payload = {
      studentIds,
      date: activeTargetDate,
      dryRun: !!dryRun
    };

    console.log('Sending submission payload:', payload);
    const res = await fetch('/api/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || 'Submission failed');
    }

    renderSubmissionResult(data);
    if (dryRun) {
      showToast('🧪 Dry run completed! Form verified & screenshot captured.');
    } else {
      showToast('✅ Form submitted successfully!');
    }
    await loadHistory();
  } catch (err) {
    console.error('Submission error:', err);
    showToast('❌ ' + err.message);
  } finally {
    setSubmittingUI(false);
  }
}

function setSubmittingUI(isSubmitting, dryRun = false) {
  submitAllBtn.disabled = isSubmitting;
  if (dryRunAllBtn) dryRunAllBtn.disabled = isSubmitting;
  document.querySelectorAll('.btn-kid-submit').forEach(b => b.disabled = isSubmitting);
  document.querySelectorAll('.btn-kid-dryrun').forEach(b => b.disabled = isSubmitting);

  if (isSubmitting) {
    systemStatusBadge.classList.add('submitting');
    systemStatusText.textContent = dryRun ? 'Testing (Dry Run)...' : 'Submitting...';
    submissionProgressCard.classList.remove('hidden');
    progressTitle.textContent = dryRun
      ? 'Running Dry Run Test...'
      : 'Submitting Transportation Request...';
    progressDetail.textContent = dryRun
      ? 'Filling form fields, verifying Cloudflare Turnstile, and taking verification screenshot (no submission)...'
      : 'Launching browser, filling form, handling Cloudflare Turnstile & submitting...';
  } else {
    systemStatusBadge.classList.remove('submitting');
    systemStatusText.textContent = 'Ready';
    submissionProgressCard.classList.add('hidden');
  }
}

function renderSubmissionResult(batchResult) {
  latestResultCard.classList.remove('hidden');
  
  if (batchResult.dryRun) {
    latestResultCard.className = 'card result-card' + (batchResult.allSuccess ? '' : ' warning');
    resultIcon.textContent = '🧪';
    resultTitle.textContent = 'Dry Run Test Completed (Not Submitted)';
    resultSummary.textContent = `${batchResult.summary} (Target Date: ${batchResult.targetDate.formatted})`;
  } else {
    latestResultCard.className = 'card result-card' + (batchResult.allSuccess ? '' : ' warning');
    resultIcon.textContent = batchResult.allSuccess ? '✅' : '⚠️';
    resultTitle.textContent = batchResult.allSuccess ? 'Submission Completed!' : 'Submission Finished with Notes';
    resultSummary.textContent = `${batchResult.summary} (Target Date: ${batchResult.targetDate.formatted})`;
  }

  resultReceiptsGrid.innerHTML = '';
  batchResult.results.forEach(r => {
    if (r.screenshotUrl) {
      const btn = document.createElement('button');
      btn.className = 'receipt-thumb-btn';
      btn.innerHTML = r.dryRun ? `📸 View Filled Form: ${r.studentName}` : `📸 View Receipt: ${r.studentName}`;
      btn.addEventListener('click', () => {
        openScreenshotModal(`${r.dryRun ? '[Dry Run] ' : ''}${r.studentName} - ${r.targetDate}`, r.screenshotUrl);
      });
      resultReceiptsGrid.appendChild(btn);
    }
  });
}

// ----------------------------------------------------
// HISTORY & RECEIPTS
// ----------------------------------------------------
async function loadHistory() {
  try {
    const res = await fetch('/api/history');
    const data = await res.json();
    const history = data.history || [];

    if (history.length === 0) {
      historyList.innerHTML = '<p class="empty-state">No submissions recorded yet.</p>';
      return;
    }

    historyList.innerHTML = '';
    history.forEach(item => {
      const div = document.createElement('div');
      div.className = 'history-item';
      const timeStr = new Date(item.timestamp).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
        hour12: true
      });

      let badgeHtml = '';
      if (item.dryRun) {
        badgeHtml = `<span class="history-badge dryrun">🧪 Dry Run</span>`;
      } else if (item.success) {
        badgeHtml = `<span class="history-badge success">Confirmed</span>`;
      } else {
        badgeHtml = `<span class="history-badge fail">Failed</span>`;
      }

      div.innerHTML = `
        <div class="history-left">
          <div class="history-title">${item.studentName} ${item.dryRun ? '🧪 (Dry Run)' : '🚌'}</div>
          <div class="history-sub">Target Date: <strong>${item.targetDate}</strong> | Run: ${timeStr}</div>
          <div class="history-sub" style="color: #64748b;">${item.message}</div>
        </div>
        <div style="display: flex; align-items: center; gap: 8px;">
          ${badgeHtml}
          ${item.screenshotUrl ? `<button class="btn btn-outline-sm view-receipt-btn" data-url="${item.screenshotUrl}" data-title="${item.dryRun ? '[Dry Run] ' : ''}${item.studentName} (${item.targetDate})">Screenshot</button>` : ''}
        </div>
      `;

      const receiptBtn = div.querySelector('.view-receipt-btn');
      if (receiptBtn) {
        receiptBtn.addEventListener('click', () => {
          openScreenshotModal(receiptBtn.dataset.title, receiptBtn.dataset.url);
        });
      }

      historyList.appendChild(div);
    });
  } catch (err) {
    console.error('Failed to load history:', err);
  }
}

function openScreenshotModal(title, url) {
  modalTitle.textContent = title;
  modalScreenshotImg.src = url;
  screenshotModal.classList.remove('hidden');
}

// ----------------------------------------------------
// SAVE SETTINGS
// ----------------------------------------------------
async function saveAllSettings() {
  saveAllSettingsBtn.disabled = true;
  saveStatusText.textContent = 'Saving...';

  // Read Students from DOM
  const students = [];
  const cards = document.querySelectorAll('.student-config-card');
  cards.forEach(card => {
    students.push({
      id: card.dataset.id,
      firstName: card.querySelector('.student-fn').value.trim(),
      lastName: card.querySelector('.student-ln').value.trim(),
      gradeLevel: card.querySelector('.student-grade').value,
      teacher: card.querySelector('.student-teacher').value,
      normalRoutine: card.querySelector('.student-normal').value,
      busNumber: card.querySelector('.student-bus').value,
      otherInfo: card.querySelector('.student-notes').value.trim()
    });
  });

  const updatedConfig = {
    parent: {
      firstName: parentFirstName.value.trim(),
      lastName: parentLastName.value.trim(),
      phoneNumber: parentPhone.value.trim(),
      email: parentEmail.value.trim()
    },
    students,
    join: {
      enabled: joinEnabled.checked,
      apiKey: joinApiKey.value.trim(),
      deviceId: joinDeviceId.value.trim()
    },
    schedule: {
      enabled: scheduleEnabled.checked,
      cronExpression: cronExpression.value.trim(),
      timezone: cronTimezone.value.trim()
    },
    server: {
      port: appConfig?.server?.port || 3000,
      appUrl: serverAppUrl.value.trim() || window.location.origin
    },
    automation: appConfig?.automation || {
      headless: true,
      maxRetries: 3,
      retryDelayMs: 3500,
      navigationTimeoutMs: 30000
    }
  };

  try {
    const res = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updatedConfig)
    });

    const data = await res.json();
    if (data.success) {
      appConfig = updatedConfig;
      renderDashboard(appConfig);
      saveStatusText.textContent = '✅ Saved!';
      showToast('Settings saved successfully!');
      setTimeout(() => { saveStatusText.textContent = ''; }, 3000);
    } else {
      throw new Error(data.error || 'Failed to save');
    }
  } catch (err) {
    saveStatusText.textContent = '❌ Error';
    showToast('Failed to save settings: ' + err.message);
  } finally {
    saveAllSettingsBtn.disabled = false;
  }
}

// ----------------------------------------------------
// TOAST HELPER
// ----------------------------------------------------
function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.remove();
  }, 4000);
}
