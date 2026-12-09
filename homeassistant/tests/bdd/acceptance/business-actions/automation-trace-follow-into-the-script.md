---
doc-audience: human
status: validated
aliases:
  primary:
    - "{persona} follows the step of the automation's trace that ran the script"
---

# Business Action: Follow the trace into the script

In the step that ran the script, follows "View trace of <script>".

```yaml runspec=primary
version: 2
source:
  kind: action
  id: automation-trace-follow-into-the-script
operations:
  - call:
      surface: web
      module: automations
      verb: followScriptStep
    assert:
      - expr: '.data.followed == true'
        check: the script's trace opened
```
