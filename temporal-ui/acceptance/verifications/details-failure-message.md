---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} sees that it failed with \"{message}\""
---

# Verification: The workflow's page says why it failed

Reads the Result half of the Input and Result block on the workflow's page,
once the page has every answer it asked for. A failed run's result is its
failure, shown as JSON; the check compares the failure's message.

**Fails when:** the result shows no failure, or another message.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: details-failure-message
operations:
  - call:
      surface: web
      module: details
      verb: failure
    assert:
      - expr: '.data.settled == true'
        check: the screen settled
      - expr: '.data.message == $MESSAGE'
        check: the result to show the failure's message
```
