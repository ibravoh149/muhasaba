# Muhasaba — محاسبة

A mobile app for Islamic self-accountability. Track daily acts of worship, stay consistent with your intentions, and reflect on your spiritual journey.

Built with Expo (React Native) for iOS and Android.

---

## Features

- **Auth** — Email/password and social login (Google, Facebook), email verification, password reset
- **Setup flow** — Gender → Location → Goals → Notifications
- **Prayer times** — Accurate times based on device location
- **Deed tracking** — Configure and track daily goals: fard prayers, nawafil, Quran, adhkar, fasting, and more
- **Hijri calendar** — View dates in both Hijri and Gregorian
- **Activity heatmap** — Monthly view of your consistency
- **Notifications** — Daily reminders at a custom time
- **Multilingual** — English, Arabic, German, French

---

## Tech Stack

| Layer | Library |
|---|---|
| Framework | Expo ~56 / React Native 0.85 |
| Navigation | Expo Router v4 (file-based) |
| API client | Axios + TanStack Query v5 |
| Forms | React Hook Form + Zod |
| i18n | i18next + react-i18next |
| Storage | expo-secure-store, AsyncStorage |
| Animations | React Native Reanimated 4 |

---

## Getting Started

### Prerequisites

- Node.js 20+
- Yarn
- Expo CLI (`npm i -g expo`)
- iOS Simulator or Android Emulator (or a physical device)

### Install

```bash
yarn install
```

### Environment

Create a `.env` file at the project root:

```env
EXPO_PUBLIC_API_URL=https://your-api-url.com
```

### Run

```bash
# Start the dev server
yarn start

# iOS
yarn ios

# Android
yarn android

# Android (with port forwarding for physical device)
yarn start:android
```

---

## Project Structure

```
src/
├── app/                  # File-based routes (Expo Router)
│   ├── (auth)/           # Login, register, forgot password, etc.
│   ├── (setup)/          # Onboarding flow
│   ├── (tabs)/           # Main app tabs
│   ├── (screens)/        # Full-screen detail views
│   └── _layout.tsx       # Root layout
├── components/           # Shared UI components
├── constants/            # Theme tokens (colors, spacing, fonts)
├── context/              # Auth and language providers
├── hooks/                # Data-fetching hooks (TanStack Query)
├── i18n/                 # Translations (en, ar, de, fr)
├── lib/                  # API client, error mapper, utilities
└── types/                # Shared TypeScript types
```

---

## Scripts

| Command | Description |
|---|---|
| `yarn start` | Start the Expo dev server |
| `yarn ios` | Run on iOS simulator |
| `yarn android` | Run on Android emulator |
| `yarn lint` | Lint and auto-fix |

---

## i18n

All visible strings must use `t()` from `react-i18next`. Every new key goes into all four locale files: `en`, `ar`, `de`, `fr`. The `ha`, `yo`, and `ig` files are not yet active.

Locale files live in `src/i18n/locales/`.

---

## Bundle ID

`com.muhasaba.ibadah` (iOS & Android)
