---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pastes the copied automation YAML over the empty automation"
---

# Business Action: Paste the copied YAML

Replaces the new automation's YAML with the copied text.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-editor-paste-the-copied-yaml
operations:
  - call:
      surface: web
      module: automations
      verb: pasteCopied
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the pasted YAML
```
