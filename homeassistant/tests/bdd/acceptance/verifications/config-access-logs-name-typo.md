---
doc-audience: human
status: draft
aliases:
  verification:
    - "the logs should name configuration.yaml and the line of the typo"
---

# Verification: The logs name the file and line

Settings > System > Logs: the entry about the invalid configuration,
opened, names configuration.yaml and the line.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: config-access-logs-name-typo
operations:
  - call:
      surface: web
      module: config-access
      verb: logsNameTypo
    assert:
      - expr: '.data.listed == true'
        check: "the logs list the invalid configuration"
      - expr: '.data.namesFile == true'
        check: "the entry names configuration.yaml"
      - expr: '.data.namesLine == true'
        check: "the entry names the line"
```
