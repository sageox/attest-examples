---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should see that Assist did not understand the sentence"
---

# Verification: The debug view shows Assist did not understand

The run on screen says Home Assistant answered with an error, and why, for
example "Error code: no_valid_targets" when no device has the name that was
said.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: voice-assistants-not-understood
operations:
  - call:
      surface: web
      module: voice-assistants
      verb: notUnderstood
    assert:
      - expr: '.data.responseType == "error"'
        check: the debug view says Assist answered with an error
      - expr: '.data.notUnderstood == true'
        check: the debug view names why Assist could not act on it
```
