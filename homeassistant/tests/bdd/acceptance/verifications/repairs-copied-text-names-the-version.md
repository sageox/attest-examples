---
doc-audience: human
status: validated
aliases:
  verification:
    - "the copied text should name the version of Home Assistant that is running"
---

# Verification: The copied text names the version

The text Home Assistant put on the clipboard (caught on its way in: the headless browser refuses clipboard reads) names the running Home Assistant version, as a bug report needs.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: repairs-copied-text-names-the-version
operations:
  - call:
      surface: web
      module: repairs
      verb: copiedTextNamesVersion
    assert:
      - expr: '.data.copied == true'
        check: the text reached the clipboard
      - expr: '.data.namesRunningVersion == true'
        check: the copied text names the version that is running
```
