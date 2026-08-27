import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { getConfig, saveConfig, getHistory, getTargetDateInfo } from './store.js';
import { submitForStudents } from './automator.js';
import { initScheduler, reloadScheduler } from './scheduler.js';
import { sendJoinNotification, sendEveningReminder, sendSubmissionConfirmation } from './join.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static frontend assets
app.use(express.static(path.join(rootDir, 'public')));

// Serve Tampermonkey Userscript
app.get('/terraset-bus-autofill.user.js', (req, res) => {
  res.setHeader('Content-Type', 'text/javascript');
  res.sendFile(path.join(rootDir, 'terraset-bus-autofill.user.js'));
});

// Terraset Form Constants
const TEACHERS_LIST = [
  "Argawanon", "Baginda", "Baluzo", "Bender", "Bordovsky", "Callaghan",
  "Carling", "Edwards", "Hale", "Jamborsky", "Johnson", "Judson",
  "Kleiman", "Kolbas", "Leis", "Meder", "Miller", "Nieto",
  "Pfeffer-Hahn", "Rice", "Rivers", "Stosberg", "Tran", "Vallinino",
  "Velez", "Verbiest", "Wiley"
];

const GRADES_LIST = [
  "Pre-K", "Kindergarten", "1st", "2nd", "3rd", "4th", "5th", "6th"
];

const BUSES_LIST = ["1", "2", "3", "4", "5", "6", "7"];

// Track ongoing submission execution to prevent overlapping runs
let isSubmitting = false;

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

/**
 * Get current application config & next date preview
 */
app.get('/api/config', (req, res) => {
  const config = getConfig();
  const nextDate = getTargetDateInfo('tomorrow');
  res.json({
    config,
    nextDate,
    constants: {
      teachers: TEACHERS_LIST,
      grades: GRADES_LIST,
      buses: BUSES_LIST
    }
  });
});

/**
 * Update application config
 */
app.post('/api/config', (req, res) => {
  const newConfig = req.body;
  if (!newConfig || typeof newConfig !== 'object') {
    return res.status(400).json({ error: 'Invalid configuration payload' });
  }

  const success = saveConfig(newConfig);
  if (success) {
    reloadScheduler();
    res.json({ success: true, message: 'Configuration saved successfully' });
  } else {
    res.status(500).json({ error: 'Failed to save configuration' });
  }
});

/**
 * Get submission history
 */
app.get('/api/history', (req, res) => {
  const history = getHistory();
  res.json({ history });
});

/**
 * Get computed target date details
 */
app.get('/api/target-date', (req, res) => {
  const dateStr = req.query.date || 'tomorrow';
  const info = getTargetDateInfo(dateStr);
  res.json(info);
});

/**
 * Primary form submission endpoint
 */
app.post('/api/submit', async (req, res) => {
  if (isSubmitting) {
    return res.status(429).json({ error: 'A submission is currently in progress. Please wait.' });
  }

  const { studentIds = ['all'], date = 'tomorrow', dryRun = false } = req.body;
  const config = getConfig();

  const parent = config.parent || {};
  if (!parent.firstName || !parent.lastName || !parent.phoneNumber || !parent.email) {
    return res.status(400).json({
      error: 'Parent contact information is incomplete. Please update settings first.'
    });
  }

  let studentsToSubmit = [];
  if (studentIds.includes('all') || studentIds.length === 0) {
    studentsToSubmit = config.students || [];
  } else {
    studentsToSubmit = (config.students || []).filter(s => studentIds.includes(s.id));
  }

  if (studentsToSubmit.length === 0) {
    return res.status(400).json({ error: 'No students found for submission.' });
  }

  isSubmitting = true;
  try {
    const automationOpts = {
      ...(config.automation || {}),
      dryRun: !!dryRun
    };
    const batchResult = await submitForStudents(studentsToSubmit, parent, date, automationOpts);

    // If Join is enabled and not a dry run, dispatch a push confirmation
    if (config.join?.enabled && !dryRun) {
      sendSubmissionConfirmation(batchResult).catch(e => console.error('[Server] Join confirmation error:', e));
    }

    res.json(batchResult);
  } catch (err) {
    console.error('[Server] Submission error:', err);
    res.status(500).json({ error: err.message || 'Internal submission error' });
  } finally {
    isSubmitting = false;
  }
});

/**
 * Webhook trigger endpoint for 1-click Join / Tasker / Shortcuts / URL taps
 */
app.get('/api/trigger', async (req, res) => {
  const target = req.query.target || 'all';
  const date = req.query.date || 'tomorrow';
  const config = getConfig();

  const parent = config.parent || {};
  let studentsToSubmit = [];

  if (target === 'all') {
    studentsToSubmit = config.students || [];
  } else {
    studentsToSubmit = (config.students || []).filter(s => s.id === target || s.firstName.toLowerCase() === target.toLowerCase());
  }

  if (studentsToSubmit.length === 0) {
    return res.status(404).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Terraset Bus Form - Error</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
      <body style="font-family: sans-serif; padding: 20px; text-align: center;">
        <h2 style="color: #e53e3e;">Student Not Found</h2>
        <p>No matching student for target "${target}".</p>
        <a href="/" style="display: inline-block; padding: 10px 20px; background: #3182ce; color: white; border-radius: 6px; text-decoration: none;">Open Dashboard</a>
      </body>
      </html>
    `);
  }

  if (isSubmitting) {
    return res.status(429).send(`
      <!DOCTYPE html>
      <html>
      <head><title>Terraset Bus Form - In Progress</title><meta name="viewport" content="width=device-width, initial-scale=1"></head>
      <body style="font-family: sans-serif; padding: 20px; text-align: center;">
        <h2 style="color: #d69e2e;">Submission in Progress</h2>
        <p>Another submission is already running. Please check back in a moment.</p>
        <a href="/" style="display: inline-block; padding: 10px 20px; background: #3182ce; color: white; border-radius: 6px; text-decoration: none;">View Dashboard</a>
      </body>
      </html>
    `);
  }

  isSubmitting = true;
  try {
    const automationOpts = config.automation || {};
    const batchResult = await submitForStudents(studentsToSubmit, parent, date, automationOpts);

    if (config.join?.enabled) {
      sendSubmissionConfirmation(batchResult).catch(e => console.error('[Server] Join confirmation error:', e));
    }

    const targetDateInfo = getTargetDateInfo(date);
    const summaryHtml = batchResult.results
      .map(r => `<li style="margin: 8px 0; font-size: 1.1rem;">${r.success ? '✅' : '❌'} <strong>${r.studentName}</strong>: ${r.success ? 'Bus Form Submitted' : 'Failed'}</li>`)
      .join('');

    res.send(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Terraset Bus Form - Result</title>
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta http-equiv="refresh" content="6;url=/">
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0f172a; color: #f8fafc; padding: 30px 20px; text-align: center; }
          .card { max-width: 480px; margin: 0 auto; background: #1e293b; border-radius: 16px; padding: 24px; box-shadow: 0 10px 25px rgba(0,0,0,0.4); }
          .btn { display: inline-block; margin-top: 20px; padding: 12px 24px; background: #3b82f6; color: white; text-decoration: none; border-radius: 8px; font-weight: 600; }
          ul { list-style: none; padding: 0; }
        </style>
      </head>
      <body>
        <div class="card">
          <div style="font-size: 48px; margin-bottom: 12px;">${batchResult.allSuccess ? '🚌💨' : '⚠️'}</div>
          <h2>${batchResult.allSuccess ? 'Bus Request Completed!' : 'Submission Finished with Warnings'}</h2>
          <p style="color: #94a3b8;">For: <strong>${targetDateInfo.formatted}</strong></p>
          <ul>${summaryHtml}</ul>
          <a class="btn" href="/">Return to Dashboard</a>
          <p style="font-size: 0.8rem; color: #64748b; margin-top: 16px;">Redirecting in 6 seconds...</p>
        </div>
      </body>
      </html>
    `);
  } catch (err) {
    res.status(500).send(`<h2>Error: ${err.message}</h2><a href="/">Back to Dashboard</a>`);
  } finally {
    isSubmitting = false;
  }
});

/**
 * Test Join push notification
 */
app.post('/api/test-join', async (req, res) => {
  const { apiKey, deviceId } = req.body || {};
  const result = await sendJoinNotification({
    title: '🚌 Terraset Bus Form Test',
    text: 'Join notifications are connected successfully!',
    apiKey,
    deviceId
  });
  res.json(result);
});

/**
 * Manually trigger evening reminder
 */
app.post('/api/test-reminder', async (req, res) => {
  const { apiKey, deviceId } = req.body || {};
  const result = await sendEveningReminder({
    apiKey,
    deviceId
  });
  res.json(result);
});

/**
 * Status / Health Check
 */
app.get('/api/status', (req, res) => {
  res.json({
    status: 'online',
    isSubmitting,
    timestamp: new Date().toISOString()
  });
});

// ----------------------------------------------------
// SERVER START
// ----------------------------------------------------
const config = getConfig();
const PORT = config.server?.port || 3000;

app.listen(PORT, () => {
  console.log(`====================================================`);
  console.log(`🚌 Terraset Bus Form Automation Server`);
  console.log(`📍 Web Dashboard: http://localhost:${PORT}`);
  console.log(`====================================================`);
  
  // Initialize cron scheduler
  initScheduler();
});
