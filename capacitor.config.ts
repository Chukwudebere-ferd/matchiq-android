import type { CapacitorConfig } from "@capacitor/cli";

/**
 * MatchIQ Android shell.
 *
 * The app is a WebView pointed at the production site. See README.md for why
 * this is a shell rather than a bundled copy of the application.
 */
const config: CapacitorConfig = {
  appId: "cv.matchiq.app",
  appName: "MatchIQ",
  webDir: "web",

  server: {
    // Production only. Never point this at localhost or a preview deployment:
    // every installed APK would follow it and break.
    url: "https://matchiq.cv",
    androidScheme: "https",
  },

  android: {
    // The site is HTTPS-only. Mixed content would be a downgrade.
    allowMixedContent: false,
    backgroundColor: "#ffffff",
  },
};

export default config;
