---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} copies the YAML of the automation"
---

# Business Action: Copy the automation's YAML

Reopens the automation in YAML and takes its text, as the copy button would.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-copy-the-yaml
operations:
  - call:
      surface: web
      module: automations
      verb: copyYaml
    assert:
      - expr: '.data.copied == true'
        check: the YAML was copied
```
