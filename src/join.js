import axios from 'axios';
import { getConfig } from './store.js';

// Note: Official Join API host is joinjoaomgcd.appspot.com
const JOIN_API_URL = 'https://joinjoaomgcd.appspot.com/_ah/api/messaging/v1/sendPush';

/**
 * Sends a push notification via Join (joaoapps)
 */
export async function sendJoinNotification({ title, text, url, actions = [], icon, apiKey, deviceId }) {
  const config = getConfig();
  const joinConfig = config.join || {};

  const effectiveApiKey = apiKey || joinConfig.apiKey;
  const effectiveDeviceId = deviceId || joinConfig.deviceId || 'group.all';

  if (!effectiveApiKey) {
    console.log('[Join] Join API key is missing.');
    return { success: false, reason: 'Join API key is required' };
  }

  try {
    const params = {
      apikey: effectiveApiKey,
      deviceId: effectiveDeviceId,
      title: title || 'Terraset Bus Form',
      text: text || '',
      icon: icon || 'https://raw.githubusercontent.com/google/material-design-icons/master/png/maps/directions_bus/materialicons/48dp/2x/baseline_directions_bus_black_48dp.png'
    };

    if (url) {
      params.url = url;
    }

    // Join action buttons format: "Title 1===url1|||Title 2===url2"
    if (actions && actions.length > 0) {
      const actionsFormatted = actions
        .map(a => `${a.title}===${a.url}`)
        .join('|||');
      params.actions = actionsFormatted;
    }

    console.log(`[Join] Dispatching push notification to device "${effectiveDeviceId}"...`);
    const response = await axios.get(JOIN_API_URL, { params, timeout: 10000 });

    if (response.data && response.data.success !== false) {
      console.log('[Join] Notification sent successfully:', response.data);
      return { success: true, data: response.data };
    } else {
      console.warn('[Join] Join response indicated an issue:', response.data);
      return { success: false, data: response.data };
    }
  } catch (err) {
    const errMsg = err.response?.data?.message || err.response?.data?.errorMessage || err.message;
    console.error('[Join] Failed to send Join push notification:', errMsg, err.response?.data || '');
    return { success: false, error: errMsg, details: err.response?.data };
  }
}

/**
 * Dispatches the Mon/Wed evening reminder asking if kids will ride the bus tomorrow
 */
export async function sendEveningReminder(options = {}) {
  const config = getConfig();
  const students = config.students || [];
  const appUrl = (config.server && config.server.appUrl) || `http://localhost:${config.server?.port || 3000}`;

  const studentCount = students.length;
  const title = '🚌 Terraset Bus Reminder';
  const text = studentCount > 1
    ? `Are the kids riding the bus tomorrow? Tap below to submit in 1 click.`
    : `Is ${students[0]?.firstName || 'your child'} riding the bus tomorrow? Tap to submit in 1 click.`;

  const actions = [];

  if (studentCount > 1) {
    actions.push({
      title: '🚌 Both Kids',
      url: `${appUrl}/api/trigger?target=all&date=tomorrow`
    });
    for (const student of students) {
      actions.push({
        title: `👦 ${student.firstName}`,
        url: `${appUrl}/api/trigger?target=${encodeURIComponent(student.id)}&date=tomorrow`
      });
    }
  } else if (studentCount === 1) {
    actions.push({
      title: `🚌 Yes, ${students[0].firstName}`,
      url: `${appUrl}/api/trigger?target=all&date=tomorrow`
    });
  }

  return await sendJoinNotification({
    title,
    text,
    url: appUrl,
    actions,
    ...options
  });
}

/**
 * Sends a confirmation push notification after submission finishes
 */
export async function sendSubmissionConfirmation(batchResult, options = {}) {
  const config = getConfig();
  const appUrl = (config.server && config.server.appUrl) || `http://localhost:${config.server?.port || 3000}`;

  const title = batchResult.allSuccess
    ? '✅ Bus Form Submitted!'
    : (batchResult.someSuccess ? '⚠️ Bus Form Partially Submitted' : '❌ Bus Form Submission Failed');

  const text = batchResult.results
    .map(r => `${r.success ? '✅' : '❌'} ${r.studentName}: ${r.success ? 'Submitted' : 'Failed'}`)
    .join(' | ');

  return await sendJoinNotification({
    title,
    text,
    url: `${appUrl}/#history`,
    ...options
  });
}
