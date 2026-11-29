#!/usr/bin/env node
/**
 * Resynchronisation demo - RFC 4226 section 7.4, and what it costs.
 *
 *   node demo/demo-resync.mjs
 *
 * Problem: the token and the server each keep their own counter. After a
 * device swap they are far apart, and the protocol is one-way, so the server
 * cannot ask the token where it is.
 *
 * Standard fix: the client submits two consecutive codes. The server searches
 * its look-ahead window for that exact pair and moves its counter there.
 *
 * Second half of this demo: the same mechanism is a denial-of-service lever.
 * Anyone holding two valid codes can push the counter forward and lock the
 * real client out. That is why resync must be rate-limited - and why the RFC
 * leaves the policy to the deployment.
 */

import { hotp, base32Decode } from "./otp.mjs";

const KEY = base32Decode("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"); // RFC 4226 test vector
const VERIFY_WINDOW = 10;   // server accepts this many counters ahead
const RESYNC_WINDOW = 100;  // how far back/forward a resync will search

const line = (s = "") => console.log(s);
const rule = (c = "-") => line(c.repeat(66));
const code = (counter) => hotp(KEY, counter);

/** Normal single-code check. Returns the matched counter, or null. */
function verify(codeStr, lastAccepted, window = VERIFY_WINDOW) {
  for (let c = Math.max(0, lastAccepted + 1); c <= lastAccepted + window; c++) {
    if (hotp(KEY, c) === String(codeStr)) return c;
  }
  return null;
}

/** RFC 4226 7.4: find the consecutive pair, then adopt the counter after it. */
function resync(code1, code2, lastAccepted, window = RESYNC_WINDOW) {
  for (let c = Math.max(0, lastAccepted + 1); c < lastAccepted + window; c++) {
    if (hotp(KEY, c) === String(code1) && hotp(KEY, c + 1) === String(code2)) {
      return c + 1;
    }
  }
  return null;
}

/* ───────────── act 1: a client that fell far behind ───────────── */

let server = 3;        // server's last accepted counter
const client = 40;     // client after a reinstall

line();
line("  ACT 1 - resynchronisation (RFC 4226 section 7.4)");
rule("=");
line(`  server: last accepted counter = ${server}`);
line(`  client: its own counter         = ${client}`);
line(`  verify window ${VERIFY_WINDOW}, resync window ${RESYNC_WINDOW}`);
rule();
line();

const one = code(client);
line(`  1) client sends one code      counter ${client}  code ${one}`);
line(`     verify() -> ${verify(one, server) === null ? "REJECT  (counter is outside the window)" : "ACCEPT"}`);
line();

const c1 = code(client), c2 = code(client + 1);
line(`  2) client sends two codes     counter ${client}/${client + 1}`);
line(`     ${c1} + ${c2}`);
const before = server;
const moved = resync(c1, c2, server);
line(`     resync() -> ${moved}`);
if (moved !== null) {
  server = moved;
  line(`     server counter moved ${before} -> ${server}, both codes consumed`);
}
line();

line(`  3) client continues normally  counter ${client + 2}  code ${code(client + 2)}`);
line(`     verify() -> ${verify(code(client + 2), server) === null ? "REJECT" : "ACCEPT"}`);
line();

rule("=");
line(`  server now at counter ${server}. The user did nothing.`);
rule("=");

/* ───────────── act 2: the same mechanism as a DoS lever ───────────── */

line();
line("  ACT 2 - the same mechanism, weaponised");
rule("=");
line(`  legitimate client is now at counter ${server + 1}`);
line();
line("  (a) attacker holds codes for counters 300 and 301");
const far = resync(code(300), code(301), server);
line(`      resync() -> ${far}   ${far === null ? "REFUSED: outside the resync window" : "accepted"}`);
line("      The window therefore bounds how far an attacker can push.");
line();
line("  (b) attacker now uses 130 and 131 - still inside the window");
const atk1 = code(130), atk2 = code(131);
const jumped = resync(atk1, atk2, server);
line(`      ${atk1} + ${atk2}  ->  resync() -> ${jumped}`);
if (jumped !== null) {
  const was = server;
  server = jumped;
  line(`      server counter moved ${was} -> ${server}`);
}
line();
line(`  legitimate client at counter 42 sends ${code(42)}`);
line(`  verify() -> ${verify(code(42), server) === null ? "REJECT  (server is now " + server + ", window is only " + VERIFY_WINDOW + ")" : "ACCEPT"}`);
line();
line("  The legitimate user is locked out until the counter walks forward");
line("  past the attacker's position, or support resets the device.");
line();

rule("=");
line("  What this shows");
rule("=");
line(`
  1. Resync is standard, not a hack: two consecutive codes are enough to
     repair an arbitrarily large drift, with no user action.
  2. But it is a write primitive. Whoever can submit a pair can choose
     where the server's counter lands.
  3. Therefore: rate-limit resync attempts, require re-authentication
     (password / push) before accepting a pair, and log every resync.
     The RFC describes the mechanism, not this policy.
  4. A strictly monotonic counter can only move forward - so the damage
     is always availability, never forgery.
`);
line("  Compare: demo/demo-window.mjs (window behaviour), demo/demo-step.mjs (one code).");
line();
