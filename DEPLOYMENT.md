# Barnyard Bets — Build & Distribution Guide

## 1. One-Time Expo Setup (Free)
Create a free account at https://expo.dev, then link this repo once from your terminal:

```bash
cd ~/repos/barnyard-bets
npx eas-cli login
npx eas-cli init
npx eas-cli update:configure
```

This adds your Expo `projectId` and `updates.url` into `app.json`. Commit and push `app.json` to GitHub after running those commands.

---

## 2. Build & Share the Android APK (Direct Install, No Play Store Needed)
```bash
npm run build:android:apk
```
- When EAS asks to generate a new Android Keystore, press **Y** (EAS manages it safely for you).
- When the cloud build finishes (~5–10 min), EAS prints a download link & QR code.
- Send that link to **The Roosters** — Android users tap it, allow installing from browser if prompted, and **Barnyard Bets** installs right on their home screen.

---

## 3. Push Instant Over-the-Air (OTA) Updates
Whenever you tweak game rules, fix a bug, or update the UI (without adding new native libraries):

```bash
npm run update:preview -- --message "Describe your change"
```

Everyone with the preview APK installed automatically receives the update the next time they open **Barnyard Bets** — no APK reinstall needed!

---

## 4. Automated Builds & OTA Updates from GitHub Actions
1. Go to https://expo.dev/settings/access-tokens and create a new **Access Token**.
2. In your GitHub repo (`Settings → Secrets and variables → Actions`), add a repository secret named **`EXPO_TOKEN`**.
3. You can now trigger builds or OTA updates directly from GitHub's **Actions** tab:
   - **EAS Cloud Build (Android & iOS):** build `android`, `ios`, or `all` on `preview` or `production` (also triggered by pushing a version tag like `v1.0.0`).
   - **EAS OTA Update:** publish instant JS/UI updates to the `preview` or `production` channel.

---

## 5. Adding iOS Later (When You Have an Apple Developer Account)
Once you enroll in the Apple Developer Program ($99/year):

- **TestFlight (easiest for your group):**
  ```bash
  npm run build:ios
  npx eas-cli submit --platform ios
  ```
  Then invite your group by email in App Store Connect → TestFlight.
- **Direct Ad-Hoc Install Link:**
  ```bash
  npx eas-cli device:create
  npx eas-cli build --platform ios --profile preview
  ```
