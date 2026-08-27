import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const CONFIG_PATH = path.join(rootDir, 'config.json');
const HISTORY_PATH = path.join(rootDir, 'history.json');
const SCREENSHOTS_DIR = path.join(rootDir, 'public', 'screenshots');

export const DEFAULT_CONFIG = {
  parent: {
    firstName: '',
    lastName: '',
    phoneNumber: '',
    email: ''
  },
  students: [],
  join: {
    enabled: false,
    apiKey: '',
    deviceId: 'group.all'
  },
  schedule: {
    enabled: true,
    cronExpression: '0 20 * * 1,3',
    timezone: 'America/New_York'
  },
  server: {
    port: 3000,
    appUrl: 'http://localhost:3000'
  },
  automation: {
    headless: false,
    maxRetries: 3,
    retryDelayMs: 3500,
    navigationTimeoutMs: 30000
  }
};

// Ensure screenshots directory exists
if (!fs.existsSync(SCREENSHOTS_DIR)) {
  fs.mkdirSync(SCREENSHOTS_DIR, { recursive: true });
}

export function getConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const data = fs.readFileSync(CONFIG_PATH, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(data) };
    } else {
      // Auto-create default config.json if not present
      saveConfig(DEFAULT_CONFIG);
      return DEFAULT_CONFIG;
    }
  } catch (err) {
    console.error('Error reading config.json:', err);
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(newConfig) {
  try {
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(newConfig, null, 2), 'utf-8');
    return true;
  } catch (err) {
    console.error('Error saving config.json:', err);
    return false;
  }
}

export function getHistory() {
  try {
    if (fs.existsSync(HISTORY_PATH)) {
      const data = fs.readFileSync(HISTORY_PATH, 'utf-8');
      return JSON.parse(data);
    }
  } catch (err) {
    console.error('Error reading history.json:', err);
  }
  return [];
}

export function addHistoryEntry(entry) {
  try {
    const history = getHistory();
    const newEntry = {
      id: 'sub_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
      timestamp: new Date().toISOString(),
      ...entry
    };
    history.unshift(newEntry);
    
    // Keep last 50 entries
    const trimmed = history.slice(0, 50);
    fs.writeFileSync(HISTORY_PATH, JSON.stringify(trimmed, null, 2), 'utf-8');
    return newEntry;
  } catch (err) {
    console.error('Error saving history entry:', err);
    return null;
  }
}

/**
 * Returns date components (month, day, year, formatted string)
 * If dateStr is provided ('YYYY-MM-DD'), uses that; otherwise computes next school day.
 */
export function getTargetDateInfo(dateStr) {
  let targetDate;
  if (dateStr && dateStr !== 'tomorrow') {
    targetDate = new Date(dateStr + 'T12:00:00');
  } else {
    // Tomorrow by default
    targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + 1);

    // If tomorrow is Saturday (6), skip to Monday
    if (targetDate.getDay() === 6) {
      targetDate.setDate(targetDate.getDate() + 2);
    }
    // If tomorrow is Sunday (0), skip to Monday
    else if (targetDate.getDay() === 0) {
      targetDate.setDate(targetDate.getDate() + 1);
    }
  }

  const month = targetDate.getMonth() + 1; // 1-12
  const day = targetDate.getDate(); // 1-31
  const year = targetDate.getFullYear();
  const dateFormatted = targetDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  return {
    month: String(month),
    day: String(day),
    year: String(year),
    isoDate,
    formatted: dateFormatted
  };
}

export { SCREENSHOTS_DIR, rootDir };
