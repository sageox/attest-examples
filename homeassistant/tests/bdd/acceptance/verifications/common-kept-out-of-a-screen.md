---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be kept out of {screen} and returned to their dashboard"
---

# Verification: Kept out of a screen and returned to their dashboard

What someone without admin rights experiences when they open a Settings
screen in Home Assistant 2026.11: no message, and the screen never draws; the
frontend sends them to their own dashboard instead. Checked over the whole
attempt, not only at the end: the screen's content must never have appeared
while the open step watched.

`{screen}` is a name from the SCREENS table in `drivers/web/home.ts`, and a
step like "Casey opens Users" must come first.

HA shows a "No access" message only when the person has no dashboard at all;
`noAccessScreen` in the result reports it.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-kept-out-of-a-screen
operations:
  - call:
      surface: web
      module: home
      verb: keptOut
    body:
      screen: $SCREEN
    assert:
      - expr: '.data.contentNeverShown == true'
        check: the screen's content never appeared for someone without admin rights
      - expr: '.data.onDashboard == true'
        check: Home Assistant returned them to their own dashboard
```
