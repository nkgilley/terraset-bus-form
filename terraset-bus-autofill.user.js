// ==UserScript==
// @name         Terraset Bus Form 1-Click Autofill
// @namespace    https://github.com/nkgilley/terraset-bus-form
// @version      1.0.1
// @description  1-Click autofill and submission helper for Terraset Elementary Change in Dismissal/Transportation form.
// @author       Nolan Gilley & Antigravity (Google Gemini)
// @match        https://terrasetes.fcps.edu/resources/change-dismissaltransportation*
// @icon         https://terrasetes.fcps.edu/themes/custom/fcps_theme/favicon.ico
// @grant        none
// ==/UserScript==

(function() {
  'use strict';

  // Default Profiles (can be customized directly or via localStorage)
  const DEFAULT_DATA = {
    parent: {
      firstName: 'Nolan',
      lastName: 'Gilley',
      phoneNumber: '7038614066',
      email: 'nkgilley@gmail.com'
    },
    students: [
      {
        name: 'Lyla Gilley',
        firstName: 'Lyla',
        lastName: 'Gilley',
        gradeLevel: '2nd',
        teacher: 'Edwards',
        normalRoutine: 'Walk/Bike',
        busNumber: '7'
      },
      {
        name: 'Forest Gilley',
        firstName: 'Forest',
        lastName: 'Gilley',
        gradeLevel: 'Kindergarten',
        teacher: 'Jamborsky',
        normalRoutine: 'Walk/Bike',
        busNumber: '7'
      }
    ]
  };

  // Helper: Calculate Target Date (Tomorrow, skipping weekends)
  function getTargetDate() {
    const now = new Date();
    const target = new Date(now);
    target.setDate(target.getDate() + 1);

    // If Saturday -> move to Monday
    if (target.getDay() === 6) target.setDate(target.getDate() + 2);
    // If Sunday -> move to Monday
    if (target.getDay() === 0) target.setDate(target.getDate() + 1);

    return {
      month: String(target.getMonth() + 1),
      day: String(target.getDate()),
      formatted: target.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })
    };
  }

  // Helper: Set value and dispatch change/input events for Drupal
  function setFieldValue(selector, value) {
    const el = document.querySelector(selector);
    if (!el) return false;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  // Fill Form for a Student
  async function fillForm(student, autoSubmit = false) {
    const dateInfo = getTargetDate();
    showToast(`Filling form for ${student.name} (${dateInfo.formatted})...`);

    // 1. Date
    setFieldValue('#edit-date-of-transportation-change-month', dateInfo.month);
    setFieldValue('#edit-date-of-transportation-change-day', dateInfo.day);

    // 2. Student Info
    setFieldValue('#edit-first-name', student.firstName);
    setFieldValue('#edit-last-name', student.lastName);
    setFieldValue('#edit-grade-level', student.gradeLevel);
    setFieldValue('#edit-teacher', student.teacher);

    // 3. Routines
    setFieldValue('#edit-normal-routine', student.normalRoutine || 'Walk/Bike');
    setFieldValue('#edit-how-will-your-child-be-going-home-today-', 'Bus');

    // Wait for dynamic bus select to appear
    await new Promise(r => setTimeout(r, 400));
    setFieldValue('#edit-bus', String(student.busNumber || '7'));

    // 4. Parent Info
    setFieldValue('#edit-parent-guardian-first-name', DEFAULT_DATA.parent.firstName);
    setFieldValue('#edit-parent-guardian-last-name', DEFAULT_DATA.parent.lastName);
    setFieldValue('#edit-phone-number', DEFAULT_DATA.parent.phoneNumber);
    setFieldValue('#edit-parent-guardian-email-address', DEFAULT_DATA.parent.email);

    // 5. Scroll to Turnstile / Submit area
    const submitBtn = document.querySelector('#edit-submit');
    if (submitBtn) {
      submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    showToast(`✅ Form filled for ${student.name}! ${autoSubmit ? 'Waiting for Cloudflare & Submitting...' : 'Check Cloudflare & click Submit.'}`);

    if (autoSubmit) {
      // Poll for Cloudflare Turnstile token
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        const tokenInput = document.querySelector('[name="cf-turnstile-response"]') || document.querySelector('[name="captcha_response"]');
        if (tokenInput && tokenInput.value && tokenInput.value.length > 50) {
          clearInterval(interval);
          showToast(`🚀 Turnstile verified! Submitting form now...`);
          setTimeout(() => {
            submitBtn.click();
          }, 600);
        } else if (attempts > 30) {
          clearInterval(interval);
          showToast(`⚠️ Please check the Turnstile box, then click Submit.`);
        }
      }, 500);
    }
  }

  // Simple Notification Toast
  function showToast(msg) {
    let toast = document.getElementById('terraset-userscript-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'terraset-userscript-toast';
      toast.style.cssText = `
        position: fixed;
        bottom: 90px;
        right: 20px;
        background: #0f172a;
        color: #f8fafc;
        border: 1px solid #334155;
        border-radius: 8px;
        padding: 12px 18px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13.5px;
        font-weight: 500;
        box-shadow: 0 10px 25px rgba(0,0,0,0.3);
        z-index: 999999;
        transition: opacity 0.3s ease;
      `;
      document.body.appendChild(toast);
    }
    toast.innerText = msg;
    toast.style.opacity = '1';
    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
      toast.style.opacity = '0';
    }, 4000);
  }

  // Create Floating Action Widget
  function createUI() {
    if (document.getElementById('terraset-bus-widget')) return;

    const dateInfo = getTargetDate();

    const container = document.createElement('div');
    container.id = 'terraset-bus-widget';
    container.style.cssText = `
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      box-shadow: 0 12px 30px rgba(0,0,0,0.15);
      z-index: 999998;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-width: 220px;
    `;

    const title = document.createElement('div');
    title.style.cssText = 'font-weight: 700; font-size: 13px; color: #0f172a; display: flex; align-items: center; justify-content: space-between;';
    title.innerHTML = `<span>🚌 Bus Form Helper</span><span style="font-size: 11px; font-weight: 500; color: #64748b;">${dateInfo.formatted}</span>`;
    container.appendChild(title);

    DEFAULT_DATA.students.forEach(student => {
      const row = document.createElement('div');
      row.style.cssText = 'display: flex; gap: 6px;';

      const fillBtn = document.createElement('button');
      fillBtn.innerText = `Fill ${student.firstName}`;
      fillBtn.style.cssText = `
        flex: 1;
        padding: 6px 10px;
        background: #f1f5f9;
        color: #1e293b;
        border: 1px solid #cbd5e1;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      `;
      fillBtn.onmouseover = () => fillBtn.style.background = '#e2e8f0';
      fillBtn.onmouseout = () => fillBtn.style.background = '#f1f5f9';
      fillBtn.onclick = (e) => {
        e.preventDefault();
        fillForm(student, false);
      };

      const submitBtn = document.createElement('button');
      submitBtn.innerText = `⚡ Submit`;
      submitBtn.title = `Fill and Auto-Submit for ${student.firstName}`;
      submitBtn.style.cssText = `
        padding: 6px 10px;
        background: #0284c7;
        color: #ffffff;
        border: none;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s ease;
      `;
      submitBtn.onmouseover = () => submitBtn.style.background = '#0369a1';
      submitBtn.onmouseout = () => submitBtn.style.background = '#0284c7';
      submitBtn.onclick = (e) => {
        e.preventDefault();
        fillForm(student, true);
      };

      row.appendChild(fillBtn);
      row.appendChild(submitBtn);
      container.appendChild(row);
    });

    document.body.appendChild(container);
  }

  // Initialize once DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createUI);
  } else {
    createUI();
  }
})();
