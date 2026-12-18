# Accounts, Sign in with Apple and handover: to-do list

Written 18 Dec 2026. Tick items off here as they are done.

The app currently runs on a personal Apple Developer account, a personal Expo account and a
Firebase project set up by the developer. It will be handed to the owner. Two things are
expected to change: the Apple account, and probably the bundle ID (`com.muhasaba.ibadah` today).

## Decide first

- [ ] **Where the app will live.** Cheapest path: the owner enrols in the Apple Developer
      Program now and adds the developer as an admin, and the app, final bundle ID and keys
      are created there from the start. This avoids the transfer and the user-ID migration
      below. Otherwise, plan for an app transfer later.
- [ ] **The final bundle ID.** A published app's bundle ID can't be changed; a new ID is a new
      store listing. Settle it before the first App Store release.

## Sign in with Apple: now (to test the flow)

- [ ] developer.apple.com → Identifiers → the app's App ID → tick **Sign In with Apple** →
      "Enable as a primary App ID" → save. This does not affect any other app on the account.
- [ ] New iOS build (`eas build --platform ios --profile development`). Let EAS regenerate the
      provisioning profile if it asks.
- [ ] Test on a real iPhone: new user; sign out and back in (same account); an email that
      already has a password account (should show "account exists"); "Hide My Email".
- [ ] Deploy the server so `POST /api/auth/apple` is live.

No key is needed for sign-in itself.

## Sign in with Apple: before App Store submission

Token revocation on account deletion is built (18 Dec 2026). It stays switched off until the
server has the key:

- [ ] developer.apple.com → Keys → create a key with **Sign in with Apple** ticked, tied to the
      app's primary App ID. Download the `.p8` file (it can be downloaded once only).
- [ ] Set three variables on the server: `APPLE_TEAM_ID`, `APPLE_KEY_ID` and `APPLE_PRIVATE_KEY`
      (the text of the `.p8` file; line breaks may be written as `\n`).
- [ ] Test on a real iPhone: sign in with Apple, delete the account, then check on the phone
      under Settings → your name → Sign in with Apple that Muhasaba is gone from the list.

People who signed in with Apple before the key was set have no token stored; they get one the
next time they sign in.

## If the bundle ID changes

- [ ] Enable Sign in with Apple on the new App ID and make a new build.
- [ ] Set `APPLE_BUNDLE_ID` on the server to the new ID. The server accepts one ID only; if old
      and new builds must both work for a while, change it to accept a list first.
- [ ] Same Apple team: existing Apple sign-in users keep their accounts (the user ID is tied to
      the team, not the bundle ID).
- [ ] Register the new bundle ID in Firebase (new iOS app entry and config file) and re-check
      push notifications.

## If the app is transferred to the owner's Apple account

Moves with the app: the app record, bundle ID, store listing, reviews, users. Check after the
transfer that Sign in with Apple is still enabled on the App ID.

- [ ] Check Apple's transfer eligibility list in App Store Connect before planning the date.
- [ ] **Before the transfer:** for every Apple sign-in user, get a transfer ID from Apple using
      the old team's key, and store it. Needs a script (not written yet).
- [ ] **Within 60 days after the transfer:** exchange each transfer ID for the user's new Apple
      user ID using the new team's key, and update the users. After 60 days those users can no
      longer be matched.
- [ ] New Sign in with Apple key on the new team; update the server's key, Key ID and Team ID.
- [ ] New APNs key on the new team; upload it to Firebase; update EAS credentials
      (see `push-notifications.md`).
- [ ] New signing certificates and provisioning profiles (EAS does this on the next build).
- [ ] Re-invite TestFlight testers.

## Expo and Firebase

- [ ] Transfer the Expo project to the owner's organisation. Never recreate it: a new project
      ID invalidates every Expo push token.
- [ ] Give the owner ownership of the Firebase project (or move it), and of the Google sign-in
      OAuth clients.

## Server, not account-related but still open

- [ ] Rotate the credentials that are in git history (GAPS.md, H.1).
- [ ] Deploy `develop` so the account-takeover fix is live (GAPS.md, H.2).
