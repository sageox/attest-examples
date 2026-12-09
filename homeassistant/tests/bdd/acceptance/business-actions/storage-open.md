---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} opens Storage"
---

# Business Action: Open Storage

Settings > System > Storage on Home Assistant OS, opened at its address. Waits
for the disk chart.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: storage-open
operations:
  - call:
      surface: web
      module: storage
      verb: open
    assert:
      - expr: '.data.opened == true'
        check: the Storage screen opened
```
