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
    // The apex domain 308-redirects to www, and Capacitor sends any navigation
    // to a host outside server.url to the system browser. Loading the apex
    // therefore hands the redirect to Chrome and the app never shows a page.
    // Point at the canonical host so the first request is not a redirect.
    url: "https://www.matchiq.cv",
    androidScheme: "https",
    // Belt and braces: if the site ever emits an apex link, keep it in the
    // WebView instead of escaping to the browser.
    allowNavigation: ["matchiq.cv", "www.matchiq.cv"],
  },

  android: {
    // The site is HTTPS-only. Mixed content would be a downgrade.
    allowMixedContent: false,
    backgroundColor: "#ffffff",
  },
};

export default config;
