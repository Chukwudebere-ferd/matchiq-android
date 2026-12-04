#!/usr/bin/env node
/**
 * Generate the MatchIQ Android signing key.
 *
 * Uses the OpenSSL that ships with Git for Windows, so no Java or Android SDK
 * is required. The keystore is written OUTSIDE the repository, and the password
 * is never written to disk, logged, or passed as a process argument.
 *
 * Run from the repository root:
 *   node scripts/generate-keystore.mjs
 *
 * The Android signing key is permanent. Losing it means every installed user
 * must uninstall before they can receive an update.
 */

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import process from "node:process";

const APP_ID = "cv.matchiq.app";
const ALIAS = "matchiq";
const VALID_DAYS = "10000";
const OUTPUT_DIR = path.resolve(process.cwd(), "..", "matchiq-secrets");
const P12 = path.join(OUTPUT_DIR, "matchiq-release.p12");
const CERT = path.join(OUTPUT_DIR, "matchiq-release.crt");
const KEY = path.join(OUTPUT_DIR, "matchiq-release.key");

function findOpenSsl() {
  const candidates = [
    process.env.OPENSSL_BIN,
    "openssl",
    "C:/Program Files/Git/usr/bin/openssl.exe",
    "C:/Program Files/Git/bin/openssl.exe",
    "/usr/bin/openssl",
  ].filter(Boolean);

  for (const candidate of candidates) {
    const result = spawnSync(candidate, ["version"], { encoding: "utf8" });
    if (!result.error && result.status === 0) return candidate;
  }
  return null;
}

function run(openssl, args, input) {
  const result = spawnSync(openssl, args, {
    encoding: "utf8",
    input,
  });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout || "openssl failed\n");
    process.exit(1);
  }
  return result.stdout;
}

function promptHidden(question) {
  return new Promise((resolve) => {
    const { stdin, stdout } = process;
    stdout.write(question);
    stdin.resume();
    stdin.setRawMode(true);
    stdin.setEncoding("utf8");

    let value = "";
    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === "\r" || char === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          stdout.write("\n");
          resolve(value);
          return;
        }
        if (char === "\u0003") {
          stdout.write("\n");
          process.exit(130);
        }
        if (char === "\u007f" || char === "\b") {
          if (value.length > 0) {
            value = value.slice(0, -1);
            stdout.write("\b \b");
          }
          continue;
        }
        if (char >= " ") {
          value += char;
          stdout.write("*");
        }
      }
    };
    stdin.on("data", onData);
  });
}

async function readPassword() {
  if (process.env.MATCHIQ_KEYSTORE_PASSWORD) {
    return process.env.MATCHIQ_KEYSTORE_PASSWORD;
  }
  if (!process.stdin.isTTY) {
    console.error(
      "No terminal available. Set MATCHIQ_KEYSTORE_PASSWORD and run again.",
    );
    process.exit(1);
  }
  const first = await promptHidden("Keystore password (min 12 chars): ");
  const second = await promptHidden("Repeat password: ");
  if (first !== second) {
    console.error("\nPasswords do not match. Nothing was created.");
    process.exit(1);
  }
  return first;
}

function fingerprint(openssl, flag) {
  const output = run(openssl, [
    "x509",
    "-in",
    CERT,
    "-noout",
    "-fingerprint",
    `-${flag}`,
  ]);
  const match = output.match(/=([0-9A-F:]+)/i);
  if (!match) {
    console.error(`Could not read the ${flag} fingerprint.`);
    process.exit(1);
  }
  return match[1].toUpperCase();
}

async function main() {
  if (existsSync(P12)) {
    console.error(
      `Refusing to overwrite an existing signing key:\n  ${P12}\n\n` +
        "If this key is already in use, keep it. Replacing it breaks updates " +
        "for every installed user.",
    );
    process.exit(1);
  }

  const openssl = findOpenSsl();
  if (!openssl) {
    console.error(
      "OpenSSL was not found. It normally ships with Git for Windows.\n" +
        "Set OPENSSL_BIN to its full path and run again.",
    );
    process.exit(1);
  }

  const password = await readPassword();
  if (password.length < 12) {
    console.error("Password must be at least 12 characters. Nothing was created.");
    process.exit(1);
  }

  mkdirSync(OUTPUT_DIR, { recursive: true });

  console.log(`\nUsing ${openssl}`);
  console.log(`Creating ${APP_ID} signing key...`);

  run(openssl, [
    "req",
    "-x509",
    "-newkey",
    "rsa:2048",
    "-nodes",
    "-keyout",
    KEY,
    "-out",
    CERT,
    "-days",
    VALID_DAYS,
    "-subj",
    "/O=MatchIQ/CN=cv.matchiq.app",
  ]);

  run(
    openssl,
    [
      "pkcs12",
      "-export",
      "-inkey",
      KEY,
      "-in",
      CERT,
      "-out",
      P12,
      "-name",
      ALIAS,
      "-passout",
      "stdin",
    ],
    `${password}\n`,
  );

  // The private key now lives inside the .p12. Do not leave a loose copy.
  rmSync(KEY, { force: true });

  const sha1 = fingerprint(openssl, "sha1");
  const sha256 = fingerprint(openssl, "sha256");

  console.log(`
Created
  keystore   ${P12}
  cert       ${CERT}
  alias      ${ALIAS}
  app id     ${APP_ID}

Certificates
  SHA-1      ${sha1}
  SHA-256    ${sha256}

Next steps
  1. Back up the .p12 AND its password in two independent places.
  2. Put the SHA-1 into the Google Cloud Android OAuth client.
  3. Never commit the .p12. It is already blocked by .gitignore.
`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
