# DRAFT — Security: `GET /api/account/GetMyProfile` returns the logged-in user's password in plain text

- **Status:** draft, not filed. Waiting for the QA owner's decision.
- **Module / screen:** Web (every page; the call is made by the page shell, seen on SBL/SYL Dashboard)
- **Build:** 4.2.27.22023 (localhost:9090). **Database:** yW_idrees_19_license2
- **Found during:** SBL/SYL Dashboard network capture, 2026-11-26
- **Proposed severity:** high. OWASP 2025 A04 Cryptographic Failures (password stored recoverably) and A01 (sensitive data exposed to the client).
- **Frequency:** every page load (the call fires on load and again after SignalR negotiation).
- **RCA status:** not started.

## Steps to reproduce
1. Log in to the web app and open any page, e.g. Closed Loop Monitoring › SBL/SYL › SBL/SYL Dashboard.
2. Open the browser DevTools › Network, filter XHR, select `api/account/GetMyProfile`.

## Expected
The profile response holds no password (not even a hash). Passwords are stored only as a salted one-way hash, so the server cannot return them.

## Actual
The JSON `model` object includes a `password` field with the user's password **in plain text**, next to user name, e-mail and role.
This shows that (a) the password is stored in a recoverable form, and (b) any script running in the page, any browser extension, proxy log or HAR export receives it.

## Evidence
- `web-modules/gdbn/reports/sbl-syl-recon/dashboard/net.txt`: the capture, **with the password value redacted** (`"password": "[REDACTED]"`). The real value is not reproduced anywhere in the QA artifacts.

## Notes
The value was seen in a tool output during capture and was redacted from the saved file at once. Recommend that the account owner change the password once the fix is in.
