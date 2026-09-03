# Deploying PROBE Lab to a shared host

Assets for putting the app on a machine other people reach. Written for the
internal VM (Ubuntu 24.04); nothing here is specific to that host beyond the
paths.

**These files have been deployed once**, to the internal VM on 2026-08-28. The
unit passed `systemd-analyze verify` and the service came up first time; the
steps below are the ones that actually ran, corrected where the original draft
was wrong or too terse to follow.

Two things the first deployment changed in this document, both because they cost
real time: **Node 22 is a prerequisite** (step 0 — Ubuntu 24.04's own package is
too old), and **the named administrators have no memorable password** (the trap
in step 2, which presents as a sign-in that fails while `curl` succeeds).

Still unproven: TLS, restart-after-reboot, and the app under more than a handful
of concurrent users.

## What is here

| File                            | Purpose                                                             |
| ------------------------------- | ------------------------------------------------------------------- |
| `nginx/probe-lab.conf`          | Serves the built SPA, proxies the API, and rate-limits `/api/auth/` |
| `systemd/probe-lab-api.service` | Runs the API as `yieldwerx`, restarts it, confines it               |

## The order that matters

0. **Prerequisites.** The app needs **Node ≥ 22.18**, and Ubuntu 24.04's
   `apt install nodejs` gives you 18.x, which fails. Use NodeSource:

   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt install -y nodejs nginx git
   node -v          # must be >= 22.18
   ```

1. **Clone to `/opt/probe-lab`** and install both trees:

   ```bash
   sudo install -d -o yieldwerx -g yieldwerx /opt/probe-lab
   sudo -u yieldwerx git clone https://github.com/yieldwerx-sc/yieldwerx-probe-lab.git /opt/probe-lab
   cd /opt/probe-lab
   npm install
   npm install --ignore-scripts --include=dev --prefix probe-lab-app
   ```

   `--ignore-scripts` is load-bearing (see the root `CLAUDE.md`), and so is
   `--include=dev`: the service runs `node_modules/.bin/tsx`, and `tsx` is a
   devDependency. Run this in a shell that has already sourced
   `NODE_ENV=production` without it and npm strips `tsx`, leaving
   `ExecStart` pointing at a binary that does not exist — a restart loop under
   `Restart=always`.

2. **Create `/etc/probe-lab.env`**, owned by `yieldwerx`, mode `600`. Generate
   the secret and every password rather than inventing them:

   ```bash
   sudo install -o yieldwerx -g yieldwerx -m 600 /dev/null /etc/probe-lab.env
   {
     echo "NODE_ENV=production"
     echo "YW_AUTH_SECRET=$(openssl rand -hex 32)"
     echo "YW_DB_PATH=/var/lib/probe-lab/practice-probe-db.sqlite"
     echo "YW_TRUST_PROXY=127.0.0.1"
     for v in TAFSEER_HAIDER IRTAZA_SARWAR ADMIN QA DEV VIEWER; do
       echo "YW_SEED_PASSWORD_$v=$(openssl rand -base64 12 | tr -d '/+=')"
     done
   } | sudo -u yieldwerx tee /etc/probe-lab.env >/dev/null
   ```

   `tr -d '/+='` keeps the values alphanumeric, so nothing needs quoting and no
   `=` confuses the `KEY=VALUE` parse. Then read them **once, on this host**, and
   hand each to its owner directly:

   ```bash
   sudo grep SEED_PASSWORD /etc/probe-lab.env
   ```

   > ### The trap that will catch you
   >
   > **`tafseer.haider` and `irtaza.sarwar` have no memorable password, and never
   > had one.** `scripts/setup.ts` gives both `password: null` deliberately, so a
   > working admin credential never lives in the repository. Whatever password
   > was discussed when these accounts were requested does not exist anywhere —
   > the only password either account has is the generated value in this file.
   >
   > Expect to spend time on this. A sign-in that fails with _"Invalid username
   > or password"_ while `curl` against the API returns `200` is almost always
   > this: `curl` read the password from this file and the person did not.
   >
   > Diagnose it by counting the dots in the browser's password field. The
   > generated values are 14–16 characters; a remembered one is usually six.

   **Every account on this host needs its password here.** An earlier draft of
   this file omitted `YW_SEED_PASSWORD_ADMIN`, and the result was an
   `admin`/`admin` account — holding the role that deletes uploads and wafers —
   on a machine the last step tells you to reach from another computer, with the
   credential printed on the sign-in page.

   Three things changed so that cannot recur, and only the third depends on you:

   1. The seed creates a password-equals-username account **only** when
      `--with-demo-accounts` is passed on the command line. No environment
      variable enables it, so nothing you forget can turn it on.
   2. `npm run setup:production` — step 3 — does not pass that flag.
   3. The list above is what makes each account exist at all.

   `YW_AUTH_SECRET` is separately not optional: with `NODE_ENV=production` the
   API refuses to start on the shipped development secret, because that value is
   public in the repository and anyone holding it can sign an admin token.

3. **Seed before anyone can reach the app.** Note the command: `setup:production`,
   not `setup`. The difference is not cosmetic — `setup` passes
   `--with-demo-accounts` and `setup:production` cannot, so this command is
   incapable of creating a password-equals-username account however the
   environment is configured. `set -euo pipefail` means a missing or unreadable
   `/etc/probe-lab.env` stops here rather than seeding with defaults.

   Until the seed runs,
   `tafseer.haider` and `irtaza.sarwar` are unclaimed usernames that anybody
   could register, and the seed will then refuse rather than pretend:

   ```bash
   sudo install -d -o yieldwerx -g yieldwerx /var/lib/probe-lab
   sudo -u yieldwerx bash -euo pipefail -c 'set -a; . /etc/probe-lab.env; set +a; npm run setup:production --prefix /opt/probe-lab/probe-lab-app'
   ```

   The summary line names every account and what happened to it.
   `tafseer.haider/(from YW_SEED_PASSWORD_TAFSEER_HAIDER)` means created;
   **`skipped`** means that variable is missing or empty, so the account does not
   exist. Re-running is safe at any time — it rotates by fixed user id, so
   self-registered accounts are never touched.

4. **Build the web bundle** — `npm run app:build`. nginx serves
   `probe-lab-app/dist/practice-web` and will 404 everything until this exists.
   The "chunks larger than 500 kB" warning is expected; the charting library is
   large and it is not an error.

5. **Install the unit**, verifying before enabling:

   ```bash
   sudo cp deploy/systemd/probe-lab-api.service /etc/systemd/system/
   sudo systemd-analyze verify /etc/systemd/system/probe-lab-api.service
   sudo systemctl daemon-reload
   sudo systemctl enable --now probe-lab-api
   ```

   `systemd-analyze verify` printing nothing means it found no problems. Then
   confirm the service is genuinely up rather than restart-looping — under
   `Restart=always` the two look identical if you check at the wrong moment:

   ```bash
   systemctl show probe-lab-api -p NRestarts -p ActiveState
   curl -s http://127.0.0.1:5000/health; echo
   ```

   `NRestarts=0` and a JSON body. If not,
   `journalctl -u probe-lab-api -n 50 --no-pager`. The two likely causes are
   `tsx` missing (the install dropped devDependencies — step 1) and
   `YW_AUTH_SECRET` still being the shipped default, which `NODE_ENV=production`
   refuses outright.

6. **Install the site:**

   ```bash
   sudo cp deploy/nginx/probe-lab.conf /etc/nginx/sites-available/probe-lab
   sudo ln -sf /etc/nginx/sites-available/probe-lab /etc/nginx/sites-enabled/
   sudo rm -f /etc/nginx/sites-enabled/default
   sudo nginx -t && sudo systemctl reload nginx
   ```

   Removing the default site matters — leave it and it keeps answering `/`.

7. **Verify from another machine**: `http://<host>/` and `http://<host>/health`.
   Not from the VM: a loopback test passes even when a firewall blocks everyone
   else. If it works locally and times out remotely, check `sudo ufw status`.

## Checking a credential without guessing

When somebody cannot sign in, this settles where the fault is in one run. It
reads the passwords from the env file, so nothing is mistyped:

```bash
sudo bash -c 'set -a; . /etc/probe-lab.env; set +a
for u in viewer dev qa admin tafseer.haider irtaza.sarwar; do
  v="YW_SEED_PASSWORD_$(echo "$u" | tr "a-z." "A-Z_")"
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST http://127.0.0.1/api/auth/login \
    -H "content-type: application/json" \
    --data "$(printf "{\"username\":\"%s\",\"password\":\"%s\"}" "$u" "${!v}")")
  echo "$u -> $code"
done'
```

Use port **80**, not 5000 — that is the path a browser takes, and it is the only
one that exercises nginx. Reading the results:

| Result                             | Meaning                                                                                                                                                                            |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| all `200`                          | the accounts and the stack are fine; the person is typing something else — see the trap in step 2                                                                                  |
| `200` on :5000, `429` on :80       | nginx is rate-limiting that address. 30/min with burst 20, and repeated failed attempts plus reloads burn it fast. Wait a minute. `sudo tail /var/log/nginx/error.log` confirms it |
| `200` on :5000, `404`/`502` on :80 | the site is not proxying `/api/auth/`                                                                                                                                              |
| `401`                              | that password genuinely is not the stored one — re-run step 3 after fixing the env file                                                                                            |

## Rotating a secret that has leaked

If `YW_AUTH_SECRET` is ever exposed — pasted into a chat or a ticket, committed,
mailed — rotate everything, not just the passwords. Anyone holding that secret
can sign a valid admin token without needing a password at all.

```bash
sudo install -o yieldwerx -g yieldwerx -m 600 /dev/null /etc/probe-lab.env.new
{
  echo "NODE_ENV=production"
  echo "YW_AUTH_SECRET=$(openssl rand -hex 32)"
  echo "YW_DB_PATH=/var/lib/probe-lab/practice-probe-db.sqlite"
  echo "YW_TRUST_PROXY=127.0.0.1"
  for v in TAFSEER_HAIDER IRTAZA_SARWAR ADMIN QA DEV VIEWER; do
    echo "YW_SEED_PASSWORD_$v=$(openssl rand -base64 12 | tr -d '/+=')"
  done
} | sudo -u yieldwerx tee /etc/probe-lab.env.new >/dev/null
sudo mv /etc/probe-lab.env.new /etc/probe-lab.env

sudo -u yieldwerx bash -euo pipefail -c 'set -a; . /etc/probe-lab.env; set +a; npm run setup:production --prefix /opt/probe-lab/probe-lab-app'
sudo systemctl restart probe-lab-api
```

**The restart is not optional.** `YW_AUTH_SECRET` is read at boot, so until the
service restarts, tokens signed with the exposed secret still verify.

Everyone is signed out, self-registered accounts included — their own passwords
still work, only their tokens die.

To share the state of this file for diagnosis without disclosing it,
`sudo grep -oE '^[A-Z_]+=' /etc/probe-lab.env` lists which variables are set and
no values, which is enough to diagnose almost everything above.

## Rate limiting lives here, and only here

`nginx/probe-lab.conf` limits `/api/auth/` by client address. That is the right
place for volume: a refusal never reaches Node, so it never occupies one of the
four libuv threads that scrypt runs on. Measured on an idle instance, a flood of
200 registrations took a legitimate sign-in from 39 ms to 1268 ms.

**This is the only rate limit in the deployment.** The application carried its
own for several revisions and no longer does — it produced a
username-enumeration oracle, an account lockout and a global denial of
registration across six review passes, and was removed rather than patched a
seventh time. `probe-lab-app/README.md` records why in full.

Two consequences an operator needs to know:

1. **Serving the app without this nginx site removes the only limit there is.**
   A bare `npm start` on a reachable host has none.
2. **There is no per-account brute-force lockout.** Password guessing is bounded
   by the per-address limit below and by nothing else. That is a recorded
   decision, not an oversight.

Adjust `limit_req_zone` here rather than looking for an application setting;
there is no longer one to find.

## Decisions recorded, not defaults inherited

**The site is HTTP-only.** Passwords, the registration payload and every bearer
token cross the network in clear. On an internal network this may be an
acceptable trade; it is a decision, and `nginx/probe-lab.conf` carries the
server block to turn TLS on when it stops being acceptable. If this host ever
becomes reachable from outside the internal network, TLS is not optional.

**The API trusts exactly one proxy hop.** `YW_TRUST_PROXY=127.0.0.1` in the unit
makes `request.ip` the forwarded client rather than nginx itself, so a log line
names the machine that made the request instead of naming nginx every time.
Naming the hop rather than trusting any `X-Forwarded-For` means an outside caller
cannot forge it.

It carries a second meaning worth knowing before you run anything by hand: it is
one of the two signals — the other is a non-loopback `YW_API_HOST` — that tell
the seed and `npm run reset` this host is shared. With either **visible to the
command you type**, `npm run reset` refuses without deleting anything and
`npm run setup --with-demo-accounts` refuses without writing anything.

**Read that qualifier literally.** The guards read the environment of the process
you run, and `Environment=` in the unit is scoped to the service — a login shell
does not inherit it. `npm run reset` typed at a bare shell on this host sees
neither signal and **will delete the database**. Every maintenance command in
this runbook therefore begins the same way, and step 3 above is the pattern:

```bash
set -a; . /etc/probe-lab.env; set +a
```

Source it first, every time, and the guard protects you. Skip it and nothing
does. Rebuilding a deployment's database deliberately: stop the service, move the
file aside yourself, then run `npm run setup:production` with a
`YW_SEED_PASSWORD_*` for each account.

## Two things that will bite

- **Everyone behind one office NAT shares the nginx budget.** If the whole team
  signs up within an hour, or you point the BDD suite at this host — it signs in
  many times per run — raise `rate` in the zone or exempt that address with a
  `geo` block. Do not remove the limit.
- **A rotated demo account needs two variables, not one.** `YW_SEED_PASSWORD_ADMIN`
  changes what the app stores; `E2E_ADMIN_PASSWORD` changes what the suite
  sends. Set only the first and `globalTeardown`, which signs in as `admin` to
  clean up after a run, stops working.
