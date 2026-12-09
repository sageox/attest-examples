---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} tries to restart Home Assistant from the restart menu"
---

# Business Action: Ask for a restart

Settings > System, the power icon, Restart Home Assistant, Restart. What
Home Assistant answers is noted: a refusal, or going away to restart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-try-restart
operations:
  - call:
      surface: web
      module: config-access
      verb: tryRestart
```
