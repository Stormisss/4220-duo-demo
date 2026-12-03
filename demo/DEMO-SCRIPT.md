# Demo script - 6 minutes, three acts

Everything runs offline. Nothing to log into, nothing to hide. The key on screen is a published
test vector.

**Before you start**

```bash
cd 4220-duo-demo
node demo/demo-step.mjs        # once, to check Node is installed
```

Open two windows: a terminal (large font, ~18pt) and `demo/demo.html` in a browser. Set the
browser to full screen; press `Ctrl` + `+` once or twice so the digits are readable from the back.

---

## Act 1 - One code, step by step (2 min)

Run:

```bash
node demo/demo-step.mjs
```

Say, in this order:

1. *"This is the whole system. A secret, a counter, and one hash function."*
2. *"Step 1: the secret is stored as base32. That is an encoding, not encryption - anyone can
   decode it. The secrecy is the secret itself, not the format."*
3. *"Step 2: HOTP turns time into a counter. 0, 1, 2, 3 - one step per login. TOTP uses
   time divided by 30 instead. Everything else is identical."*
4. *"Step 3: HMAC-SHA1 mixes the key and the counter into 20 bytes. One-way. You cannot get the
   key back out."*
5. *"Steps 4 and 5: the 20 bytes are too long to type, so the RFC says take 4 of them, chosen by
   the last byte, and clear the sign bit. Then mod a million. That is the six digits."*
6. *"Step 6: the server does not decrypt this. It runs the same five steps and compares."*

Then run the next counter:

```bash
node demo/demo-step.mjs --counter 1
```

*"Same secret, counter 1, completely different code. The digits are a function of the pair
(secret, counter) - nothing else."*

---

## Act 2 - The counter is the hard part (2 min)

Run:

```bash
node demo/demo-window.mjs
```

Walk down the table:

1. *"First login: accepted. The server now remembers counter 0."*
2. *"Same code again: rejected. It is single-use."*
3. *"Counter 1: accepted. Normal."*
4. *"Old code: rejected. The server has moved past it. This is why a client that falls behind
   stops working - and why the counter has to be saved."*
5. *"Jumped ahead by 4: accepted, because the server checks a window ahead of its last counter.
   Skipping forward is free."*
6. *"Jumped ahead by 34: rejected. The window is bounded, otherwise guessing gets easy."*

Close with: *"HOTP is stateless on the server and stateful on the client. That one sentence explains
almost every real-world OTP bug."*

---

## Act 3 - Drift, and the two-code repair (2 min)

Switch to `demo/demo.html`.

1. *"The client holds a counter. The server remembers exactly one number: the last counter it
   accepted. Nothing else is exchanged until login."*
2. Press **Verify** with both at 0.
   *"Accepted at 0 - one code is enough when the two sides agree. Changing a number does nothing
   on its own; only pressing Verify makes the server act."*
3. Type `9` into the server's last-accepted field and `30` into the client's counter.
   *"Now they disagree by 21 steps, which is what a reinstalled app looks like. The strip says
   'not checked', because nothing has been submitted yet."*
4. Press **Verify**.
   *"First line: rejected. 30 is outside [10, 19], the window the server is willing to look at.
   One code can never fix this, because the server does not know whether the client is 21 ahead
   or 21 behind."*
5. Press **Send two codes**. *"Now the pair 026920 + 523596 is found at 30 and 31. Two consecutive
   codes pin the position; one code never could. Both are consumed, so the server adopts 31 and
   expects 32 next."*
6. Point at the strip inside the log card. *"Client 32, server 31, next expected 32 - resynced,
   and the user did nothing except send one more code."*
7. Optional: press **Clear**. *"The log clears; the counters do not. The state lives in the
   server, not in this page."*
8. Optional: raise the verify window to `100`, reset, and repeat step 3.
   *"Widen the window and the same single code is accepted. That is the trade-off: tolerance for
   drift against resistance to guessing."*
9. Point at the green note box.
   *"Nothing on this page decrypts anything. The server recomputes the hash and compares. There is
   no decryption step in an OTP system."*

---

## Act 4 - Optional, if there is time (1 min)

```bash
npm test
```

*"Fifteen checks against the published RFC vectors - not against my own code. The vectors are the
specification's, so this proves the algorithm is the real one."*

---

## Questions you will get, and short answers

**"Can't you just guess 6 digits?"**
A million possibilities per code, but the code dies after one use (or 30 seconds for TOTP) and the
server rate-limits. The attacker also needs the secret, which is 160+ bits.

**"Why not just encrypt something?"**
Because there is no message to send. Both sides derive the same number from the same secret. A
ciphertext would need a channel and a key exchange at every login; OTP needs neither.

**"What if the clocks differ?"**
TOTP: the server checks a window of adjacent time steps (±1 usually). HOTP: no clock involved, but
the counter must be tracked.

**"Is the secret encrypted on the phone?"**
Not by the algorithm. The OS keychain or the hardware element protects it. In a plain file it is
plain text - which is a real weakness, and a good note to end on.

**"Why SHA-1? Isn't it broken?"**
SHA-1 collisions are broken; HMAC-SHA1 is not affected by collision attacks, and RFC 4226 predates
SHA-256 OTPs. Modern systems can use HMAC-SHA256 (RFC 6238 allows it), and the structure is
identical.

**"Where does the QR code fit in?"**
Nowhere in generation. The QR code is the enrolment step: it carries the shared secret from the
server to the device once. After that, it is never used again.

---

## Timing

| Act | Content | Time |
|---|---|---|
| 1 | one code, step by step | 2:00 |
| 2 | counter window | 2:00 |
| 3 | browser: shared secret + TOTP | 1:30 |
| 4 | tests (optional) | 1:00 |

If you only get 3 minutes: Act 1 + Act 3, and say the counter-window sentence out loud instead of
running it.
