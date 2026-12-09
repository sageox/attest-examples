---
doc-audience: human
status: validated
aliases:
  verification:
    - "every update in the card that was not skipped should be installed without further prompts"
---

# Verification: Installed without further prompts

Home Assistant reports every demo update except the skipped one installed, and no dialog opened along the way.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: updates-installed-without-prompts
operations:
  - call:
      surface: web
      module: updates
      verb: allButSkippedInstalled
    assert:
      - expr: '.data.othersInstalled == true'
        check: every update that was not skipped is installed
      - expr: '.data.noPrompts == true'
        check: nothing asked anything while they installed
```
