---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be on the Home Assistant documentation that About linked to"
---

# Verification: Landed on the Home Assistant documentation

The documentation link led to the Home Assistant website (www.home-
assistant.io), and its page loaded.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: about-on-documentation
operations:
  - call:
      surface: web
      module: about
      verb: onDocumentation
    assert:
      - expr: '.data.onDocumentation == true'
        check: the link led to Home Assistant's documentation
```
