---
doc-audience: human
status: draft
aliases:
  verification:
    - "the restart should have listed \"{script}\" as running"
---

# Verification: The restart listed the running script

What the restart confirmation said before Jordan confirmed it: the
automations and scripts it will interrupt, with the running script among
them.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-restart-listed-script
operations:
  - call:
      surface: web
      module: config-access
      verb: interruptionListed
    body:
      script: $SCRIPT
    assert:
      - expr: '.data.listed == true'
        check: "the confirmation listed the running script before restarting"
```
