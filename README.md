# MatchIQ Android

Native Android shell for **MatchIQ**, the AI sports predictions platform at
**https://matchiq.cv**.

This repository contains **no product code**. It wraps the live Next.js
application in a Capacitor WebView and adds the few things a browser cannot do:
an installable identity, native push notifications, and (later) deep links.

> **If you are picking this up:** read this file top to bottom before changing
> anything. Three values below are permanent and cannot be changed without
> breaking every existing install.

## How it works

```
APK (this repo)
└── Android WebView ──► https://matchiq.cv  (the real application)
```

`capacitor.config.ts` sets `server.url` to production. The WebView loads the
real site, so cookies, sessions, payments and API routes behave exactly as they
do on the web. There is no duplicated UI and no bundled copy of the app.

Consequences you must know:

- **UI and feature changes ship through Vercel, not through this repo.** Deploy
  the web app and every installed APK picks it up on the next launch.
- **A new APK is only needed when the shell changes**: icon, splash screen,
  permissions, native plugins, Android config, or the server URL.
- The app does not work offline beyond the placeholder in `web/`. MatchIQ needs
  a network connection.

## Permanent identifiers

| Value | Where | Rule |
| --- | --- | --- |
| `cv.matchiq.app` | `capacitor.config.ts`, `android/app/build.gradle` | Cannot change after Play Store publish. Changing it creates a different app and orphans existing users. |
| Signing key | `matchiq-release.p12`, never in this repo | Cannot change. A different key means existing installs cannot update and must be uninstalled. |
| `https://matchiq.cv` | `capacitor.config.ts` | Changing it requires a new APK. |

## Signing key

The release keystore lives **outside this repository**, by default in
`../matchiq-secrets/matchiq-release.p12`, with its password stored separately in
the team password manager.

```bash
node scripts/generate-keystore.mjs
```

The script prints the certificate **SHA-1** and **SHA-256** fingerprints:

- SHA-1 is what Google Cloud needs for the Android OAuth client.
- SHA-256 is what Android App Links will need later.

Rules:

1. Back the `.p12` up in **two** independent places, plus the password.
2. Never commit it, never email it, never upload it to a public artifact.
3. Losing it means every existing user must uninstall and reinstall to receive
   future updates.

## Building

No Android SDK or Android Studio is required on a developer machine. Node and
git are enough.

```bash
npm install
npx cap sync android
```

`cap sync` copies the plugin list and config into `android/`. The APK itself is
built by GitHub Actions:

- Workflow: `.github/workflows/android.yml`
- Trigger: push to `main`, or manual `workflow_dispatch`
- Output: an APK artifact attached to the workflow run

Download the artifact, transfer it to a device, install. Debug builds are signed
with a throwaway key generated on the runner, so a debug install must be
uninstalled before a release-signed APK can replace it.

## Project layout

```
capacitor.config.ts      app id, name, server URL
web/                     local placeholder / offline page (required by Capacitor)
scripts/                 keystore generation
android/                 generated native project (committed on purpose)
.github/workflows/       APK build
```

`android/` is committed so native changes are reviewable and CI builds exactly
what is in git.

## Rules for contributors

1. Never commit the keystore, its password, `google-services.json`, or any
   Google service account file.
2. Never change `applicationId` or the signing key.
3. Never point `server.url` at localhost, a preview URL, or a Vercel preview host.
4. Test on a real Android device. A desktop browser cannot exercise the WebView,
   push notifications, or the hardware back button.
5. Keep native changes small and document them in the pull request.

## Status

- [x] Repository, Capacitor config, CI skeleton
- [ ] Google Cloud project and Android OAuth client
- [ ] Push notifications (FCM)
- [ ] Native Google sign-in with OTP fallback
- [ ] Shell polish: back button, safe areas, WebView version gate
- [ ] Store submission readiness
