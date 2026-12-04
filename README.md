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
└── Android WebView ──► https://www.matchiq.cv  (the real application)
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

### Why the URL is `www`

The apex `matchiq.cv` answers with a `308` to `www.matchiq.cv`. Capacitor's
`Bridge.launchIntent` sends any navigation whose host differs from `server.url`
to the system browser via `Intent.ACTION_VIEW`. A redirect counts as navigation,
so pointing `server.url` at the apex made every launch open Chrome instead of
showing the app.

Rules that follow:

1. `server.url` must be the **canonical** host, the one that answers `200`
   directly. Verify with `curl -sI https://<host>` before changing it.
2. Never point it at a host that redirects, at a preview deployment, or at
   localhost.
3. `server.allowNavigation` lists hosts that stay inside the WebView. Keep the
   apex there as a safety net.

## Permanent identifiers

| Value | Where | Rule |
| --- | --- | --- |
| `cv.matchiq.app` | `capacitor.config.ts`, `android/app/build.gradle` | Cannot change after Play Store publish. Changing it creates a different app and orphans existing users. |
| Signing key | `matchiq-release.p12`, never in this repo | Cannot change. A different key means existing installs cannot update and must be uninstalled. |
| `https://www.matchiq.cv` | `capacitor.config.ts` | Changing it requires a new APK. Must be the canonical host — see below. |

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

## Firebase project

Push notifications run on Firebase Cloud Messaging. The config file

```
android/app/google-services.json
```

is **not committed**. It is injected from a secret at build time.

Strictly speaking it is not sensitive: it contains a project id, project
number, package name, and a public API key, all of which ship inside the APK and
are extractable from it. It is kept out of git anyway because the key pattern
trips secret scanners and produces a rejected push, and because a config file
that varies by environment should never be baked into a commit.

The file is stored **base64 encoded** in a secret named `GOOGLE_SERVICES_JSON`:

- GitHub: repository **Settings → Secrets and variables → Actions**
- Codemagic: application **Environment variables** (mark it as secret)

Base64 is used because secrets must not contain raw newlines.

Project: `matchiq-516116` (number `760874218560`).

That project is not arbitrary. It holds the **Web** OAuth client whose id is in
`GOOGLE_CLIENT_ID` on the web app. Native Google sign-in only works when the
Android client and that Web client live in the same project, because Google
returns an ID token whose `aud` claim is the Web client id, and Better Auth
verifies that audience. Registering the app in a different Firebase project
produces tokens the server rejects.

The other secret is the **service account key** used by the server to send push.
It lives in the web repo's environment (`FIREBASE_SERVICE_ACCOUNT` on Vercel),
never here, and is blocked by `service-account*.json` in `.gitignore`.

If the config file is ever regenerated, verify before replacing the secret:

- `project_info.project_number` is `760874218560`
- an `oauth_client` entry has `android_info.certificate_hash` equal to the
  keystore SHA-1, lowercase with colons stripped

## Building

No Android SDK or Android Studio is required on a developer machine. Node and
git are enough.

Builds need **JDK 21**. Capacitor 8 sets `sourceCompatibility JavaVersion.VERSION_21`
in its Gradle files; JDK 17 fails with `invalid source release: 21`.

```bash
npm install
npx cap sync android
```

`cap sync` copies the plugin list and config into `android/`. The APK itself is
built in CI, by either of two pipelines:

| Pipeline | File | Status |
| --- | --- | --- |
| GitHub Actions | `.github/workflows/android.yml` | preferred; currently blocked by an account billing lock, unrelated to this repo |
| Codemagic | `codemagic.yaml` | fallback, 500 free minutes/month |

Both do the same thing: install dependencies, write `google-services.json` from
the `GOOGLE_SERVICES_JSON` secret, run `cap sync`, run `assembleDebug`, upload
the APK.

Codemagic only injects variables that belong to a group listed in
`environment.groups`. This repo expects a group named **`firebase`** holding
`GOOGLE_SERVICES_JSON`.

Download the artifact, transfer it to a device, install. Debug builds are signed
with a throwaway key generated on the runner, so a debug install must be
uninstalled before a release-signed APK can replace it.

## Project layout

```
capacitor.config.ts      app id, name, server URL
web/                     local placeholder / offline page (required by Capacitor)
scripts/                 keystore generation
android/                 generated native project (committed on purpose)
.github/workflows/       GitHub Actions APK build
codemagic.yaml           Codemagic APK build (fallback)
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
- [x] Google Cloud project and Android OAuth client
- [x] Firebase project and `google-services.json`
- [ ] Push notifications (FCM)
- [ ] Native Google sign-in with OTP fallback
- [ ] Shell polish: back button, safe areas, WebView version gate
- [ ] Store submission readiness
