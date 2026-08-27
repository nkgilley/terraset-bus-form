import { chromium } from 'playwright';
import path from 'path';
import fs from 'fs';
import { SCREENSHOTS_DIR, addHistoryEntry, getTargetDateInfo, getConfig } from './store.js';

const FORM_URL = 'https://terrasetes.fcps.edu/resources/change-dismissaltransportation';

/**
 * Submits or tests (dry run) the Terraset transportation form for a single student.
 */
export async function submitForStudent(student, parent, targetDateInfo, options = {}) {
  const config = getConfig();
  const automationConfig = config.automation || {};

  const {
    headless = automationConfig.headless !== undefined ? automationConfig.headless : false,
    maxRetries = automationConfig.maxRetries || 3,
    retryDelayMs = automationConfig.retryDelayMs || 3000,
    dryRun = false
  } = options;

  const result = {
    studentId: student.id || `${student.firstName}_${student.lastName}`,
    studentName: `${student.firstName} ${student.lastName}`,
    targetDate: targetDateInfo.formatted,
    isoDate: targetDateInfo.isoDate,
    success: false,
    dryRun: !!dryRun,
    attempts: 0,
    message: '',
    screenshotUrl: null,
    error: null,
    timestamp: new Date().toISOString()
  };

  let browser = null;
  let context = null;

  try {
    // Launch browser (prefers installed Google Chrome for full Cloudflare Turnstile compatibility)
    const launchOptions = {
      headless: headless,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-blink-features=AutomationControlled',
        '--disable-infobars',
        '--disable-dev-shm-usage'
      ]
    };

    try {
      browser = await chromium.launch({ ...launchOptions, channel: 'chrome' });
    } catch {
      browser = await chromium.launch(launchOptions);
    }

    context = await browser.newContext({
      viewport: { width: 1280, height: 1000 },
      deviceScaleFactor: 1
    });

    await context.addInitScript(() => {
      Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
    });

    const page = await context.newPage();
    page.setDefaultTimeout(30000);

    console.log(`[Automator] ${dryRun ? '[DRY RUN] ' : ''}Navigating to ${FORM_URL} for ${result.studentName}...`);
    await page.goto(FORM_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.waitForSelector('#edit-first-name', { timeout: 20000 });

    // Step 1: Fill out the date
    console.log(`[Automator] Setting date: Month ${targetDateInfo.month}, Day ${targetDateInfo.day}`);
    await page.selectOption('#edit-date-of-transportation-change-month', targetDateInfo.month);
    await page.selectOption('#edit-date-of-transportation-change-day', targetDateInfo.day);

    // Step 2: Fill out Student Information
    console.log(`[Automator] Filling student info: ${student.firstName} ${student.lastName}, Grade ${student.gradeLevel}, Teacher ${student.teacher}`);
    await page.fill('#edit-first-name', student.firstName);
    await page.fill('#edit-last-name', student.lastName);
    await page.selectOption('#edit-grade-level', student.gradeLevel);
    await page.selectOption('#edit-teacher', student.teacher);

    // Step 3: Normal routine and transportation change
    const normalRoutine = student.normalRoutine || 'Walk/Bike';
    console.log(`[Automator] Setting normal routine: ${normalRoutine}`);
    await page.selectOption('#edit-normal-routine', normalRoutine);

    console.log(`[Automator] Setting change routine: Bus (Bus #${student.busNumber || '1'})`);
    await page.selectOption('#edit-how-will-your-child-be-going-home-today-', 'Bus');
    
    // Wait for the dynamic bus select dropdown to become visible in the DOM
    await page.waitForSelector('#edit-bus', { state: 'visible', timeout: 5000 });
    await page.selectOption('#edit-bus', String(student.busNumber || '1'));

    // Step 4: Parent / Guardian Contact Information
    console.log(`[Automator] Filling parent info: ${parent.firstName} ${parent.lastName}`);
    await page.fill('#edit-parent-guardian-first-name', parent.firstName);
    await page.fill('#edit-parent-guardian-last-name', parent.lastName);
    await page.fill('#edit-phone-number', parent.phoneNumber);
    await page.fill('#edit-parent-guardian-email-address', parent.email);

    if (student.otherInfo) {
      await page.fill('#edit-other-information-optional-', student.otherInfo);
    }

    // Step 5: Scroll to Captcha & Submit area
    console.log('[Automator] Scrolling to Turnstile challenge...');
    await page.evaluate(() => {
      const submit = document.querySelector('#edit-submit');
      if (submit) submit.scrollIntoView({ behavior: 'smooth', block: 'center' });
      else window.scrollTo(0, document.body.scrollHeight);
    });

    // Wait for Cloudflare Turnstile verification token to populate
    console.log('[Automator] Waiting for Cloudflare Turnstile green checkmark...');
    let turnstileVerified = false;
    for (let i = 0; i < 20; i++) {
      const token = await page.evaluate(() => {
        const el = document.querySelector('[name="cf-turnstile-response"]') || document.querySelector('[name="captcha_response"]');
        return el ? el.value : null;
      });
      if (token && token.length > 50) {
        turnstileVerified = true;
        console.log(`[Automator] Cloudflare Turnstile passed with green checkmark! (Token length: ${token.length})`);
        break;
      }
      await page.waitForTimeout(500);
    }

    const timestampStr = Date.now();

    // --------------------------------------------------
    // DRY RUN MODE: Do NOT click submit, take screenshot of filled form
    // --------------------------------------------------
    if (dryRun) {
      console.log(`[Automator] [DRY RUN] Skipping submit click for ${result.studentName}. Capturing screenshot...`);
      const screenshotFilename = `dryrun_${student.id || 'student'}_${timestampStr}.png`;
      const screenshotPath = path.join(SCREENSHOTS_DIR, screenshotFilename);

      await page.screenshot({ path: screenshotPath, fullPage: false });
      result.screenshotUrl = `/screenshots/${screenshotFilename}`;
      result.success = true;
      result.attempts = 1;
      result.message = `[Dry Run] Form filled for ${result.studentName} (${targetDateInfo.formatted}) & Turnstile ${turnstileVerified ? 'verified green' : 'ready'}. Form was NOT submitted.`;
      
      addHistoryEntry(result);
      return result;
    }

    // --------------------------------------------------
    // LIVE SUBMISSION MODE
    // --------------------------------------------------
    const submitBtn = page.locator('#edit-submit');
    await submitBtn.scrollIntoViewIfNeeded();

    let submittedSuccessfully = false;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      result.attempts = attempt;
      console.log(`[Automator] Submit attempt ${attempt}/${maxRetries} for ${result.studentName}...`);

      // Click submit button
      await submitBtn.click();

      // Check if confirmation message appears
      try {
        const confirmationLocator = page.locator('text="Thank you for your submission!"');
        await confirmationLocator.waitFor({ state: 'visible', timeout: 7000 });
        
        submittedSuccessfully = true;
        console.log(`[Automator] Successfully detected confirmation message on attempt ${attempt}!`);
        break;
      } catch (err) {
        console.warn(`[Automator] Confirmation not detected on attempt ${attempt}. Waiting before potential retry...`);
        
        const bodyText = await page.textContent('body');
        if (bodyText && bodyText.includes('Thank you for your submission!')) {
          submittedSuccessfully = true;
          break;
        }

        if (attempt < maxRetries) {
          await page.waitForTimeout(retryDelayMs);
          await submitBtn.scrollIntoViewIfNeeded();
          await page.waitForTimeout(1000);
        }
      }
    }

    // Capture screenshot of outcome
    const screenshotFilename = `receipt_${student.id || 'student'}_${timestampStr}.png`;
    const screenshotPath = path.join(SCREENSHOTS_DIR, screenshotFilename);

    await page.screenshot({ path: screenshotPath, fullPage: false });
    result.screenshotUrl = `/screenshots/${screenshotFilename}`;

    if (submittedSuccessfully) {
      result.success = true;
      result.message = `Successfully submitted bus request for ${result.studentName} for ${result.targetDate}.`;
    } else {
      result.success = false;
      result.message = `Submission for ${result.studentName} did not receive expected confirmation after ${maxRetries} attempts. Check screenshot.`;
    }

  } catch (err) {
    console.error(`[Automator] Error during submission for ${result.studentName}:`, err);
    result.success = false;
    result.error = err.message;
    result.message = `Error submitting form: ${err.message}`;
  } finally {
    if (context) await context.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
  }

  // Record in history log
  addHistoryEntry(result);
  return result;
}

/**
 * Runs submissions or dry-runs for multiple students sequentially.
 */
export async function submitForStudents(students, parent, targetDateStr = 'tomorrow', options = {}) {
  const targetDateInfo = getTargetDateInfo(targetDateStr);
  const results = [];
  const dryRun = !!options.dryRun;

  console.log(`[Automator] Starting ${dryRun ? '[DRY RUN] ' : ''}batch execution for ${students.length} student(s) for target date: ${targetDateInfo.formatted}`);

  for (const student of students) {
    const res = await submitForStudent(student, parent, targetDateInfo, options);
    results.push(res);
    // Short pause between sequential actions
    await new Promise(r => setTimeout(r, 1500));
  }

  const allSuccess = results.every(r => r.success);
  const someSuccess = results.some(r => r.success);

  return {
    targetDate: targetDateInfo,
    dryRun,
    allSuccess,
    someSuccess,
    results,
    summary: dryRun
      ? `[Dry Run] Filled and verified for ${results.filter(r => r.success).length}/${results.length} student(s). Not submitted.`
      : `${results.filter(r => r.success).length}/${results.length} student(s) submitted successfully.`
  };
}
