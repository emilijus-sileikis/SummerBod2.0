# SUMMERBOD — Monochrome Mobile Workout & Progress Tracker

A stark black-and-white, 100% offline **React Native + Expo (TypeScript)** mobile app for Android (and iOS) — zero servers, zero subscriptions, zero hosting fees.

## Highlights
- **Monochrome Obsidian Dark & Stark Light Themes** with tabular numerals and one-handed gym ergonomics
- **Custom Programs & Split Days Builder**: Create unlimited programs, custom split days (weekday-scheduled or rotating), reorderable exercises, target sets/reps/rest, plus 65+ built-in exercises and custom exercise creation
- **Fast Gym-Ready Active Workout Logger**:
  - Keeps your phone screen awake (`expo-keep-awake`) while training
  - Tactile **native haptics & vibration** (`expo-haptics`) on set checks, PRs, and rest timer completion
  - **Ghost "Previous" data** next to every set (1-tap copy), set types (`Normal`, `Warmup`, `Drop`, `Failure`), optional `RPE`, and pinned exercise cues
  - **Auto-starting Floating Rest Timer** (`-15s`, `+15s`, `Skip`)
  - **Live PR Detection** (Weight, Est. 1RM, Set Volume) & visual **Barbell Plate Calculator**
- **Progress, Body Metrics & Tools**:
  - 14-week monochrome consistency heatmap
  - Interactive SVG strength progression curves (`Est. 1RM`, `Max Weight`, `Volume`)
  - 7D / 30D muscle group set balance
  - Bodyweight, waist & body fat check-in tracker + trend chart
  - Epley 1RM percentage table & smart warmup ramp generator
- **100% Free & On-Device**:
  - Saved locally on your phone with `AsyncStorage`
  - Native Android Share Sheet backup for **JSON** and **CSV**, plus 1-tap JSON Restore

## Run on Your Android Phone (Instant with Expo Go)
1. Install **Expo Go** from the Google Play Store on your Android phone.
2. Make sure your phone and PC are on the same Wi-Fi, then run:
   ```bash
   npm start
   ```
3. Scan the QR code in the terminal with **Expo Go**!

## Build a Free Standalone Android APK (No Expo Go Needed)
You can install it as a permanent standalone Android app on your phone for free:
- **Option A (Cloud Free Tier via EAS)**:
  ```bash
  npx eas-cli build -p android --profile preview
  ```
- **Option B (100% Local on your PC if Android Studio is installed)**:
  ```bash
  npx expo prebuild --platform android
  npx expo run:android --variant release
  ```
