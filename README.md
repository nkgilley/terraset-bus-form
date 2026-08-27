# 🚌 Terraset Bus Form Automation

An automated, mobile-friendly 1-click system to submit the [Terraset Elementary Change in Dismissal/Transportation form](https://terrasetes.fcps.edu/resources/change-dismissaltransportation) for your children.

---

## ✨ Key Features

1. **True 1-Click Submission**:
   * One click to mark all your children (or individual kids) as bus riders for tomorrow.
   * Automatically calculates the next school day (skipping weekends).
2. **Cloudflare Turnstile & Antibot Handling**:
   * Uses native Google Chrome browser automation (Playwright) to load the form, scroll into the Turnstile challenge, and verify the green checkmark.
   * Multi-attempt retry logic to ensure the form submits and detects `"Thank you for your submission!"`.
   * Automatically captures screenshot receipts of each submission.
3. **Responsive Mobile Web UI**:
   * Access from your phone or desktop browser.
   * Add to your Android/iOS home screen for an app-like experience.
   * Full profile editor for kid names, grades, teachers, bus numbers, and parent contact details.
4. **Interactive Android Push Notifications (Join by Joaoapps)**:
   * Automatic reminder every **Monday & Wednesday at 8:00 PM** (configurable).
   * Lock screen notification with action buttons (`[🚌 Both Kids]`, `[👦 Kid 1]`, `[Skip]`) that trigger the submission directly from your notification bar.
   * Sends confirmation push receipts when submission completes.
5. **Tampermonkey / Greasemonkey Userscript**:
   * Direct in-browser autofill widget that pops up right on the FCPS form.
   * 1-click install from your server or file: `terraset-bus-autofill.user.js`.
6. **Background macOS LaunchAgent (Runs on Boot)**:
   * Installed as a native macOS background daemon (`~/Library/LaunchAgents/com.terraset.busform.plist`).
   * Automatically starts when you log in and keeps running 24/7.

---

## 🚀 Quick Access

Open your browser to:
👉 **[http://localhost:3000](http://localhost:3000)** (or `http://<your-lan-ip>:3000` from your phone)

---

## 🔄 Managing the macOS Background Service (LaunchAgent)

The server runs automatically in the background on your Mac and restarts on login/boot.

### Check Status & View Logs
```bash
# View live server output
tail -f /Users/nolan/dev/terraset-bus-form/server.log

# View error log if needed
tail -f /Users/nolan/dev/terraset-bus-form/server-error.log
```

### Restart Server
```bash
launchctl unload ~/Library/LaunchAgents/com.terraset.busform.plist
launchctl load ~/Library/LaunchAgents/com.terraset.busform.plist
```

### Stop Server
```bash
launchctl unload ~/Library/LaunchAgents/com.terraset.busform.plist
```

### Start Server
```bash
launchctl load ~/Library/LaunchAgents/com.terraset.busform.plist
```

---

## ⚙️ Configuration

You can configure everything directly from the **Settings & Kids** tab in the Web UI:

### 1. Parent Contact Info
* First Name, Last Name, Phone Number, Email Address.

### 2. Student Profiles
* Add each of your kids:
  * First & Last Name
  * Grade Level (Pre-K to 6th)
  * Teacher (full Terraset teacher dropdown)
  * Normal Routine (e.g. `Walk/Bike`)
  * Bus Number (`1` to `7`)
  * Optional notes/instructions

### 3. Join (Android Push Notifications)
1. Open the [Join Web Console](https://joinjoaomgc.appspot.com).
2. Copy your **Join API Key**.
3. Paste it into the Settings tab under **Join Notifications** and toggle **Enable Join Push Notifications**.
4. Set your **Server Public / LAN URL** (e.g. `http://192.168.86.137:3000` or a Tailscale IP) so the action buttons on your phone know where to send the trigger.
5. Click **Test Join Push** to verify.

---

## 📁 File Structure

- `config.json`: Stores parent details, kid profiles, Join API settings, and schedule.
- `history.json`: Submission history logs and outcomes.
- `public/screenshots/`: Generated screenshot receipts for each submission / dry run.
- `src/server.js`: Express REST API & static web server.
- `src/automator.js`: Playwright browser automation with native Chrome Turnstile handling.
- `src/join.js`: Join push notification dispatcher.
- `src/scheduler.js`: Cron reminder scheduler (Mon/Wed 8 PM).
- `~/Library/LaunchAgents/com.terraset.busform.plist`: macOS launch daemon definition.

---

## 🤖 Built With

Created with **[Google Gemini](https://deepmind.google/technologies/gemini/)** & **Antigravity**, the advanced agentic AI coding assistant developed by the **Google DeepMind** team.

