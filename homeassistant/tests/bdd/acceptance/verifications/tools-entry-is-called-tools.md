---
doc-audience: human
status: validated
aliases:
  verification:
    - "{persona} should find an entry called Tools, not Developer tools"
---

# Verification: The entry is called Tools

What the person saw on the way in: Settings lists an entry named Tools, and neither Settings nor the sidebar still says Developer tools.

```yaml runspec=verification
version: 2
source:
  kind: verification
  id: tools-entry-is-called-tools
operations:
  - call:
      surface: web
      module: tools
      verb: toolsEntry
    assert:
      - expr: '.data.toolsListed == true'
        check: Settings lists an entry named Tools
      - expr: '.data.developerToolsShown == false'
        check: nothing in Settings or the sidebar is still called Developer tools
      - expr: '.data.onTools == true'
        check: the Tools page is open
```
