---
doc-audience: human
status: validated
aliases:
  fast:
    - "{persona} is signed in as a household member without admin rights"
---

# Business Action: Signed in as a household member without admin rights

Pins the scenario to the `ready` slot and signs in through the real login
form as Casey: a person in the household (Settings > People) whose account
has administrator turned off. `scripts/ha.sh up` creates Casey through the
same commands HA's own Add person dialog sends, with credentials generated
per run.

Casey is shared by every scenario on `ready`. A scenario that changes Casey's
own password, name or two-factor setting must add its own household member
instead, or it breaks every other Casey scenario running beside it.

```yaml runspec=fast
version: 2
source:
  kind: action
  id: common-signed-in-as-household-member
operations:
  - call:
      surface: web
      module: home
      verb: use
    body:
      slot: ready
    assert:
      - expr: '.data.slot == "ready"'
        check: the scenario runs on the set-up instance
  - call:
      surface: web
      module: home
      verb: signIn
    body:
      as: member
    assert:
      - expr: '.data.signedIn == true'
        check: the household member reached their dashboard after signing in
      - expr: '.data.isAdmin == false'
        check: Home Assistant treats the household member as someone without admin rights
```
