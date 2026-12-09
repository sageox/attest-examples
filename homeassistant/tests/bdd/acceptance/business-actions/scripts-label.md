---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} gives the script \"{script}\" the label \"{label}\""
---

# Business Action: Give a script a new label

Editor menu > Settings > Add label, creating the label (tagged per run), then Update.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: scripts-label
operations:
  - call:
      surface: web
      module: scripts
      verb: label
    body:
      script: $SCRIPT
      label: $LABEL
    assert:
      - expr: '.data.labeled == true'
        check: Home Assistant saved the label on the script
```
