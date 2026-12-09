---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should be told this Home Assistant does not support that My Home Assistant link"
---

# Verification: Told the My link is not supported

Home Assistant says, in words, that this redirect is not supported by this
installation.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: my-links-unsupported
operations:
  - call:
      surface: web
      module: my-links
      verb: unsupportedShown
    assert:
      - expr: '.data.toldUnsupported == true'
        check: Home Assistant said it does not support that link
```
