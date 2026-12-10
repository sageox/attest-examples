---
doc-audience: human
status: draft
aliases:
  primary:
    - "{persona} fixes the typo and starts the script \"{script}\""
---

# Business Action: Fix the typo and start a script

The list of lights closed again (and a YAML script "Night watch" that
waits ten minutes), the scripts reloaded, and the script started from Tools >
Actions, so it is running when Home Assistant is asked to restart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: config-access-fix-typo-start-script
operations:
  - call:
      surface: web
      module: config-access
      verb: fixTypoAndStartScript
    assert:
      - expr: '.data.placed == true'
        check: "the fixed configuration.yaml was written"
      - expr: '.data.reloaded == true'
        check: "Home Assistant reloaded the scripts: the file is valid again"
      - expr: '.data.running == true'
        check: "the script is running"
```
