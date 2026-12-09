---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} pastes a complete automation named \"{automation_name}\""
---

# Business Action: Paste a complete, named automation

Pastes a valid automation whose `alias:` is already set, replacing the
editor's starter YAML. The driver appends a short random tag to the name so a
leftover automation from an earlier run can never satisfy the list check.

```yaml runspec=primary
version: 2
source:
  kind: action
  id: paste-a-named-automation
operations:
  - call:
      surface: web
      module: automations
      verb: pasteNamed
    body:
      name: $AUTOMATION_NAME
    assert:
      - expr: '.data.pasted == true'
        check: the editor accepted the pasted YAML
```
