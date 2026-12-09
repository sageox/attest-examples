---
doc-audience: human
status: validated
aliases:
  verification:
    - "the original switch of the plug \"{name}\" should be hidden"
---

# Verification: The original switch is hidden

The original switch is hidden. Built for the docs scenarios in voice-presence.docs.feature.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-presence-plug-hidden
operations:
  - call:
      surface: web
      module: voice-presence
      verb: plugHidden
    body:
      name: $NAME
    assert:
      - expr: '.data.hidden == true'
        check: the switch is still shown beside its valve
```
