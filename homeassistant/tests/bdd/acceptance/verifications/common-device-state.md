---
doc-audience: human
status: validated
aliases:
  verification:
    - "the \"{device_name}\" should be {state} in Home Assistant"
---

# Verification: A device's state in Home Assistant

Reads the device the way Home Assistant itself reports it (its REST state,
read-only), not what a card on screen shows. Finds the one entity whose
friendly name is the quoted name, and waits up to 10 s for the state to
match, since a change made in the UI reaches HA's state asynchronously.

| `{state}` as written | Checks |
|---|---|
| `on`, `off`, `open`, `locked`, `cleaning`, ... | the entity's state |
| `15`, `-5` | the numeric state |
| `at 20% brightness` | on, at that brightness (±1 point) |
| `blue at 30 percent` | on, that brightness, that color's hue (±15°) |
| `set to 22 degrees` | a thermostat's target temperature |

A new form goes in `expectationFor` in `drivers/web/home.ts`, not a new
phrase: this phrase already claims every "should be ... in Home Assistant"
step.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: common-device-state
operations:
  - call:
      surface: web
      module: home
      verb: deviceState
    body:
      device: $DEVICE_NAME
      state: $STATE
    assert:
      - expr: '.data.found == true'
        check: exactly one device in Home Assistant has that name
      - expr: '.data.matches == true'
        check: Home Assistant reports the device in the expected state
```
