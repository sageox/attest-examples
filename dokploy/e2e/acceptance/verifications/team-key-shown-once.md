---
doc-audience: human
status: draft
aliases:
  verification:
    - "{persona} should be shown the new key once, to copy"
---

# Verification: The key was shown once

Reads the key generated last in this browser.

**Fails when:** the dialog showed no key or no warning that it will not be
shown again, the copied key differs from the one shown, or the key is still
readable on the page after the dialog closed.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: team-key-shown-once
operations:
  - call:
      surface: web
      module: team
      verb: keyShownOnce
    assert:
      - expr: '.data.shownInDialog == true'
        check: the key was shown with a warning to copy it now
      - expr: '.data.copied == true'
        check: Copy to Clipboard copied that key
      - expr: '.data.hiddenAfterwards == true'
        check: the key is not shown again once the dialog closed
```
