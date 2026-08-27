import cron from 'node-cron';
import { getConfig } from './store.js';
import { sendEveningReminder } from './join.js';

let activeCronTask = null;

export function initScheduler() {
  const config = getConfig();
  const scheduleConfig = config.schedule || {};

  if (activeCronTask) {
    activeCronTask.stop();
    activeCronTask = null;
    console.log('[Scheduler] Stopped existing cron task.');
  }

  if (!scheduleConfig.enabled) {
    console.log('[Scheduler] Scheduled reminders are currently disabled in config.');
    return;
  }

  const cronExpression = scheduleConfig.cronExpression || '0 20 * * 1,3';
  const timezone = scheduleConfig.timezone || 'America/New_York';

  try {
    if (!cron.validate(cronExpression)) {
      console.error(`[Scheduler] Invalid cron expression: "${cronExpression}"`);
      return;
    }

    activeCronTask = cron.schedule(
      cronExpression,
      async () => {
        console.log(`[Scheduler] Cron triggered at ${new Date().toISOString()} (${cronExpression}). Sending evening reminder...`);
        try {
          await sendEveningReminder();
        } catch (err) {
          console.error('[Scheduler] Error executing reminder job:', err);
        }
      },
      {
        timezone: timezone
      }
    );

    console.log(`[Scheduler] Scheduled reminder active: "${cronExpression}" (Timezone: ${timezone})`);
  } catch (err) {
    console.error('[Scheduler] Failed to initialize cron task:', err);
  }
}

export function reloadScheduler() {
  console.log('[Scheduler] Reloading scheduler configuration...');
  initScheduler();
}
