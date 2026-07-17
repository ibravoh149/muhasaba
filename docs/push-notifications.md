# Push Notifications Setup

Push notifications in this app use `expo-notifications` with Firebase Cloud Messaging (FCM) on Android and Apple Push Notification service (APNs) on iOS. FCM handles Android delivery directly; iOS always goes through APNs — Firebase just acts as the bridge.

---

## What needs to be done before push notifications work

### 1. Create a Firebase project

1. Go to [console.firebase.google.com](https://console.firebase.google.com)
2. Create a new project (or use an existing one)
3. Add an **Android app** — use the bundle ID `com.muhasaba.ibadah`
4. Add an **iOS app** — same bundle ID `com.muhasaba.ibadah`

---

### 2. Android — google-services.json

1. In the Firebase console, download `google-services.json` from the Android app settings
2. Place it at the root of the project (next to `app.json`)
3. Add the plugin to `app.json`:

```json
{
  "plugins": [
    ["expo-build-properties", {
      "android": {
        "googleServicesFile": "./google-services.json"
      }
    }]
  ]
}
```

Or if using `@react-native-firebase/app`, follow their Expo plugin setup instead.

---

### 3. iOS — APNs key

iOS push notifications always go through APNs. Firebase uses your APNs key to deliver to iOS devices on your behalf.

#### Generate the APNs key

1. Go to [developer.apple.com](https://developer.apple.com) → **Certificates, Identifiers & Profiles** → **Keys**
2. Click **+** to create a new key
3. Give it a name (e.g. `Muhasaba APNs Key`)
4. Check **Apple Push Notifications service (APNs)**
5. Click **Continue** → **Register**
6. **Download the `.p8` file** — you only get one chance to download it. Save it somewhere safe.
7. Note the **Key ID** shown on the page
8. Note your **Team ID** — visible in the top-right of the Apple Developer portal

> ⚠️ Currently using a personal Apple Developer account for development. When the client creates their own Apple Developer account, a new APNs key must be generated from that account and the steps below must be repeated.

#### Upload the APNs key to Firebase

1. In Firebase console → **Project Settings** → **Cloud Messaging** tab
2. Under **Apple app configuration**, find your iOS app
3. Upload the `.p8` file
4. Enter the **Key ID** and **Team ID**

---

### 4. Add google-services.json to EAS builds

In `eas.json`, make sure the file is available during builds:

```json
{
  "build": {
    "development": {
      "android": {
        "googleServicesFile": "./google-services.json"
      }
    },
    "production": {
      "android": {
        "googleServicesFile": "./google-services.json"
      }
    }
  }
}
```

Add `google-services.json` to `.gitignore` — it contains sensitive project credentials.

---

### 5. iOS APNs for EAS builds

For EAS to sign iOS builds with push capability, add your APNs key to EAS:

```bash
eas credentials
```

Select iOS → your app → **Push Notifications (APNs)** → upload the `.p8` file.

---

## How it works in the app

When the user completes setup (or logs in on a new device), the app:

1. Requests notification permission
2. Gets the device push token
3. Sends the token to the backend via `PATCH /users/update-notification-setting` with `push_notification_token`
4. The backend uses this token to send push notifications via FCM/APNs

The token registration code lives in `src/lib/notifications.ts`.

---

## Client account migration

When the client sets up their own Apple Developer account:

1. Register bundle ID `com.muhasaba.ibadah` under their account
2. Generate a new APNs key from their account (Steps 3 above)
3. Update Firebase iOS app with the new APNs key
4. Update EAS credentials with the new key (`eas credentials`)
5. Rebuild the app — no code changes required
