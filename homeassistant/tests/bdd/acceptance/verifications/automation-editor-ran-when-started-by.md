---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that the automation ran when the \"{device}\" button was pressed"
    - "{persona} should see that the automation ran when the \"{device}\" dropped below 0"
---

# Verification: The automation ran, started by a device

One of the automation's recent runs (its trace timeline) says it was started by that device.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: automation-editor-ran-when-started-by
operations:
  - call:
      surface: web
      module: automations
      verb: ranStartedBy
    body:
      device: $DEVICE
    assert:
      - expr: '.data.found == true'
        check: the automation ran because of that device
```
